/**
 * The assistant as the UI sees it (ADR-239, ADR-240): the switch and the consent kept on this device, the chat, the
 * preview and Apply / Discard. No network here: the request goes through the online chunk, loaded with `import()`
 * only when a message is sent (ADR-126).
 */
import { create } from 'zustand';
import {
  parseReply,
  type AssistantRequest,
  type ChatTurn,
} from '@furniture-builder/core/assistant';
import { t } from '@furniture-builder/i18n';
import { backendConfigured, online, useAccount } from './accountStore';
import { actionSpecs } from './assistantActions';
import { applyPlan, previewPlan, type Preview } from './assistantRun';
import { useDesign } from './designStore';
import { readLocal, writeLocal } from '../persist/localPrefs';

/** The assistant function's limits (supabase/functions/assistant/index.ts): the newest turns it reads, and the longest text. */
const ASSISTANT_HISTORY_TURNS = 20;
export const ASSISTANT_MAX_TEXT = 8000;

const ON_KEY = 'fb:assistant';
/** The consent is per account (A24-069): who is shown what is sent, and to whom, is the person signed in. */
const consentKey = (userId: string) => `fb:assistant-consent:${userId}`;
const readFlag = (k: string) => readLocal(k, (v) => v === '1', false);
// A browser that keeps nothing: the switch lasts for this visit only.
const writeFlag = (k: string, on: boolean) => void writeLocal(k, on ? '1' : null);

const consentOf = (userId: string | undefined) => !!userId && readFlag(consentKey(userId));

/** Raised when the chat is reset, so a reply still on its way is dropped. */
let chat = 0;

interface ChatLine {
  role: 'user' | 'assistant' | 'error';
  text: string;
}

interface AssistantState {
  /** The switch (More › Assistant); off by default. */
  enabled: boolean;
  /** The signed-in account accepted the consent text on this device. */
  consented: boolean;
  open: boolean;
  lines: ChatLine[];
  busy: boolean;
  preview: Preview | null;
  /** The summary of the plan being previewed. */
  summary: string;
  setEnabled: (on: boolean) => void;
  accept: () => void;
  setOpen: (open: boolean) => void;
  send: (text: string) => Promise<void>;
  apply: () => void;
  discard: () => void;
}

/** What is sent for the open document (ADR-239): its JSON and the selection, never geometry or pictures. */
function assistantRequest(message: string, history: ChatTurn[]): AssistantRequest {
  const s = useDesign.getState();
  return {
    message,
    history,
    document: s.project
      ? { kind: 'project', value: s.project }
      : { kind: 'design', value: s.design },
    selection: { itemIds: s.selectedItemIds, spaceId: s.selectedId },
    actions: actionSpecs(),
  };
}

export const useAssistant = create<AssistantState>((set, get) => ({
  enabled: readFlag(ON_KEY),
  consented: consentOf(useAccount.getState().user?.id),
  open: false,
  lines: [],
  busy: false,
  preview: null,
  summary: '',
  setEnabled: (on) => {
    writeFlag(ON_KEY, on);
    set({ enabled: on, open: on ? get().open : false });
  },
  accept: () => {
    const user = useAccount.getState().user;
    if (!user) return;
    writeFlag(consentKey(user.id), true);
    set({ consented: true });
  },
  setOpen: (open) => set({ open }),
  send: async (raw) => {
    const text = raw.trim();
    const st = get();
    if (!text || st.busy) return;
    // Nothing is sent while switched off, without a backend, signed out or before the consent (ADR-239).
    if (!st.enabled || !backendConfigured()) return;
    const say = (line: ChatLine) => set((s) => ({ lines: [...s.lines, line] }));
    if (!useAccount.getState().user) {
      say({ role: 'error', text: t('Sign in to use the assistant.') });
      return;
    }
    if (!st.consented) return;
    const history: ChatTurn[] = st.lines
      .filter((l) => l.role !== 'error' && l.text.trim())
      .slice(-ASSISTANT_HISTORY_TURNS)
      .map((l) => ({
        role: l.role as ChatTurn['role'],
        text: l.text.slice(0, ASSISTANT_MAX_TEXT),
      }));
    say({ role: 'user', text });
    set({ busy: true, preview: null, summary: '' });
    const mine = chat;
    try {
      const { askAssistant } = await online();
      const res = await askAssistant(assistantRequest(text, history));
      if (mine !== chat) return;
      if (!res.ok) {
        say({ role: 'error', text: res.error });
        return;
      }
      const reply = parseReply(res.reply);
      if (!reply) {
        say({
          role: 'error',
          text: t('The assistant gave an answer the app cannot read. Nothing changed.'),
        });
        return;
      }
      if (reply.kind === 'question') {
        say({ role: 'assistant', text: reply.text });
        return;
      }
      const run = previewPlan(reply.calls);
      if (!run.ok) {
        say({
          role: 'error',
          text: t('The assistant’s plan was rejected, nothing changed: {why}', {
            why: run.problems.slice(0, 3).join('; '),
          }),
        });
        return;
      }
      say({ role: 'assistant', text: reply.summary });
      set({ preview: run.preview, summary: reply.summary });
    } catch {
      if (mine === chat) say({ role: 'error', text: t('Check your connection and try again.') });
    } finally {
      if (mine === chat) set({ busy: false });
    }
  },
  apply: () => {
    const p = get().preview;
    if (!p) return;
    const why = applyPlan(p);
    set((s) => ({
      preview: null,
      summary: '',
      lines: [
        ...s.lines,
        why === 'changed'
          ? {
              role: 'error' as const,
              text: t('The design changed since this preview, so it was not applied. Ask again.'),
            }
          : why
            ? { role: 'error' as const, text: t('The change could not be applied: {why}', { why }) }
            : { role: 'assistant' as const, text: t('Applied. Undo takes it back in one step.') },
      ],
    }));
  },
  discard: () =>
    set((s) => ({
      preview: null,
      summary: '',
      lines: [...s.lines, { role: 'assistant', text: t('Discarded. Nothing changed.') }],
    })),
}));

/** The conversation belongs to one account and one open document (A24-011): a change of either starts it afresh. */
const resetChat = () => {
  chat++;
  useAssistant.setState({ lines: [], preview: null, summary: '', busy: false });
};
useAccount.subscribe((s, before) => {
  if (s.user?.id === before.user?.id) return;
  resetChat();
  useAssistant.setState({ consented: consentOf(s.user?.id) });
});
const documentId = (s: ReturnType<typeof useDesign.getState>) => s.project?.id ?? s.design.id;
useDesign.subscribe((s, before) => {
  if (documentId(s) !== documentId(before)) resetChat();
});
