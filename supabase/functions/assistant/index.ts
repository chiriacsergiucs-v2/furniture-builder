// The assistant's server side (ADR-239): a Supabase Edge Function (Deno). It checks the caller's session, takes one
// request from the account's daily allowance, sends the request to the model provider with the key kept here as a
// secret, and returns either a question or a plan of catalog calls. It stores no chat and no design. A call the provider
// did not answer gives the request back (G-732).
//
// Deploy: `supabase functions deploy assistant` and `supabase secrets set ANTHROPIC_API_KEY=...`; optional secrets
// ASSISTANT_MODEL (default claude-opus-5-5), ASSISTANT_DAILY_CAP (default 50) and ASSISTANT_ALLOWED_ORIGIN. The project-wide daily budget is
// `assistant_budget.daily_cap` in the database (migration 20261223000000).
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { DEFAULT_MODEL, EFFORT, MAX_TOKENS, openingTurns, SYSTEM, TOOLS } from './prompt.ts';
import { checkedRequest, documentTooLarge } from './validate.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const MODEL = Deno.env.get('ASSISTANT_MODEL') ?? DEFAULT_MODEL;
const CAP = Math.max(1, Number(Deno.env.get('ASSISTANT_DAILY_CAP') ?? '50') || 50);
const ORIGIN = Deno.env.get('ASSISTANT_ALLOWED_ORIGIN') ?? 'https://chiriacsergiucs-v2.github.io';
/** The largest request body accepted, in characters (a big project is well under this). */
const MAX_BODY = 600_000;
const HISTORY_SENT = 20;

const cors = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};
/** The body as text, or null once it is over `max` bytes: the rest is not read, declared length or not. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  if (!req.body) return '';
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > max) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

/** The Android app's page has this origin on every phone (ADR-322). Signing in is still what lets a request through. */
const APP_ORIGIN = 'https://localhost';
Deno.serve(async (req) => {
  const res = await answer(req);
  if (req.headers.get('Origin') === APP_ORIGIN)
    res.headers.set('Access-Control-Allow-Origin', APP_ORIGIN);
  return res;
});

async function answer(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });

  const auth = req.headers.get('Authorization');
  if (!auth) return json(401, { error: 'Sign in first.' });
  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: who } = await asUser.auth.getUser();
  if (!who.user) return json(401, { error: 'Sign in first.' });

  // Refuse a declared oversized body before reading it; the length of what was read is checked again below.
  const declared = Number(req.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > MAX_BODY) return json(413, { error: 'Too large.' });
  // A character is at most 3 UTF-8 bytes, so this limit refuses nothing the character limit allows.
  const text = await readCapped(req, MAX_BODY * 3);
  if (text === null || text.length > MAX_BODY) return json(413, { error: 'Too large.' });
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return json(400, { error: 'Not JSON.' });
  }
  if (documentTooLarge(parsed)) return json(413, { error: 'Too large.' });
  const body = checkedRequest(parsed);
  if (!body) return json(400, { error: 'Not an assistant request.' });

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const takenAt = new Date().toISOString();
  const { data: left, error: capError } = await admin.rpc('assistant_take', {
    uid: who.user.id,
    cap: CAP,
  });
  if (capError) return json(500, { error: 'Usage could not be counted.' });
  // -2 = the budget of the whole project (A24-020), -1 = this account's own cap.
  if (typeof left === 'number' && left < 0)
    return json(429, {
      error: 'Daily limit reached.',
      ...(left === -2 ? { code: 'budget' } : {}),
    });

  const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
  const messages = [
    ...openingTurns(body.document, body.selection, body.actions),
    ...body.history.slice(-HISTORY_SENT).map((h) => ({ role: h.role, content: h.text })),
    { role: 'user' as const, content: body.message },
  ];

  // Refusal fallbacks on by default (server-side, routed by the API).
  const params = {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: EFFORT },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    tools: TOOLS,
    tool_choice: { type: 'auto' },
    messages,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  };
  let res;
  try {
    res = await client.beta.messages.create(
      params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming,
    );
  } catch (e) {
    // No answer came back, so the request is not spent. An answer of any kind below (a refusal, a cut-off plan, no
    // usable block) used the model and stays counted. A server without the 20261228000000 migration has no
    // `assistant_give`: the error is only logged and the request stays counted.
    const { error: giveError } = await admin.rpc('assistant_give', {
      uid: who.user.id,
      taken_at: takenAt,
    });
    if (giveError) console.warn('assistant_give failed', giveError.code);
    if (e instanceof Anthropic.RateLimitError)
      return json(503, { error: 'The model is busy. Try again.' });
    if (e instanceof Anthropic.APIError) return json(502, { error: `Model error ${e.status}.` });
    return json(502, { error: 'The model could not be reached.' });
  }
  if (res.stop_reason === 'refusal')
    return json(200, {
      kind: 'question',
      text: 'I cannot help with that request. Try describing the change differently.',
    });

  // A plan cut off at the token limit is not the whole plan: it is never offered.
  if (res.stop_reason === 'max_tokens')
    return json(200, {
      kind: 'question',
      text: 'That is too much for one plan. Which part should I start with?',
    });

  for (const block of res.content) {
    if (block.type !== 'tool_use') continue;
    const input = block.input as Record<string, unknown>;
    if (block.name === 'ask_question' && typeof input.question === 'string')
      return json(200, { kind: 'question', text: input.question });
    if (block.name === 'propose_plan')
      return json(200, {
        kind: 'plan',
        summary: String(input.summary ?? ''),
        calls: input.calls ?? [],
      });
  }
  const said = res.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as { text: string }).text)
    .join('\n')
    .trim();
  return json(200, { kind: 'question', text: said || 'Could you say that differently?' });
}
