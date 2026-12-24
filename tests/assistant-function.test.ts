import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The assistant's server function (ADR-239) run as it is deployed, with Deno, the account service and the model
// provider replaced by stand-ins: no network, no key.
const model = vi.hoisted(() => ({ create: vi.fn(), left: 10 as number }));
vi.mock('npm:@anthropic-ai/sdk@1.11.0', () => {
  class APIError extends Error {
    status = 500;
  }
  class RateLimitError extends APIError {}
  return {
    default: class {
      static APIError = APIError;
      static RateLimitError = RateLimitError;
      beta = { messages: { create: model.create } };
    },
  };
});
vi.mock('npm:@supabase/supabase-js@2.121.0', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    rpc: async () => ({ data: model.left, error: null }),
  }),
}));

let handler: (req: Request) => Promise<Response>;
const request = (over: Record<string, unknown> = {}) => ({
  message: 'Make it 900 wide',
  history: [],
  document: { kind: 'design', value: { name: 'Chest' } },
  selection: { itemIds: [], spaceId: null },
  actions: [],
  ...over,
});
const ask = async (body: unknown, headers: Record<string, string> = { Authorization: 'x' }) => {
  const res = await handler(
    new Request('https://x.test', { method: 'POST', headers, body: JSON.stringify(body) }),
  );
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
const plan = { type: 'tool_use', name: 'propose_plan', input: { summary: 'Wider', calls: [] } };

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: () => undefined },
    serve: (h: typeof handler) => void (handler = h),
  });
  // By a computed path: the function is Deno code, outside this project's type check.
  const file = '../supabase/functions/assistant/index.ts';
  await import(/* @vite-ignore */ file);
});
beforeEach(() => {
  model.create.mockReset();
  model.left = 10;
});

describe('assistant function', () => {
  it('returns the plan the model proposes', async () => {
    model.create.mockResolvedValue({ stop_reason: 'tool_use', content: [plan] });
    expect(await ask(request())).toEqual({
      status: 200,
      body: { kind: 'plan', summary: 'Wider', calls: [] },
    });
  });
  it('a plan cut off at the token limit is asked about, never offered', async () => {
    model.create.mockResolvedValue({ stop_reason: 'max_tokens', content: [plan] });
    expect((await ask(request())).body.kind).toBe('question');
  });
  it('an oversized document is too large (413), not a bad request, and costs no allowance', async () => {
    const value = { name: 'x'.repeat(570_000) };
    expect((await ask(request({ document: { kind: 'design', value } }))).status).toBe(413);
    expect(model.create).not.toHaveBeenCalled();
  });
  it('refuses no session, a bad body and a used-up allowance', async () => {
    expect((await ask(request(), {})).status).toBe(401);
    expect((await ask(request({ message: '' }))).status).toBe(400);
    model.left = -1;
    expect((await ask(request())).status).toBe(429);
    expect(model.create).not.toHaveBeenCalled();
  });
  it('says when it is the whole project’s budget that is used up (A24-020)', async () => {
    model.left = -2;
    expect(await ask(request())).toEqual({
      status: 429,
      body: { error: 'Daily limit reached.', code: 'budget' },
    });
  });
});
