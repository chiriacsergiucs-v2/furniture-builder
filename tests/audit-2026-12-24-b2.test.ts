import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseReply } from '@furniture-builder/core/assistant';
import { templates } from '@furniture-builder/core/design';
import { sizeProblem } from '@furniture-builder/core/sizeBudget';
import * as client from '../src/online/client';
import { fakeBackend, fakeServer } from '../src/online/fake';
import { db, saveDesign } from '../src/persist/db';
import { rememberAccount } from '../src/store/accountStore';
import { useAssistant } from '../src/store/assistantStore';
import { useDesign } from '../src/store/designStore';

// Audit 2026-12-24, batch 2: one test per finding (online, assistant, backend, import, privacy).
const redrawn = new Uint8Array([0xff, 0xd8, 0xff, 9]).buffer;
vi.mock('../src/persist/images', async (real) => ({
  ...(await real<typeof import('../src/persist/images')>()),
  encodePicture: async () => ({
    ok: true,
    bytes: redrawn,
    type: 'image/jpeg',
    width: 1,
    height: 1,
    color: '#000000',
  }),
}));

const split = {
  kind: 'split',
  children: Array.from({ length: 300 }, () => ({ kind: 'empty' })),
};

async function signedIn(email = 'a@example.com', server = fakeServer()) {
  const b = fakeBackend(server);
  client.setBackend(b);
  const r = await b.signUp(email, 'secret-123456');
  if (!r.ok) throw new Error(r.error);
  return { b, server, user: r.user };
}
const syncStatus = () => {
  let st!: client.SyncStatus;
  client.onSyncStatus((s) => (st = s))();
  return st;
};

beforeEach(async () => {
  client.stopAutoSync();
  await db.designs.clear();
  await db.images.clear();
  await db.accountLinks.clear();
});
afterEach(() => {
  client.setBackend(null);
  rememberAccount(null);
  vi.unstubAllEnvs();
});

describe('size budget (A24-007, 008, 049)', () => {
  it.each([{ family: { variants: [] } }, { items: [] }, { templates: [] }])(
    'extra container keys %o do not hide a design',
    (extra) => {
      expect(sizeProblem({ product: split, ...extra })).toMatch(/more than 200 parts/);
    },
  );
  it('looks inside a templates file', () => {
    const file = { templates: [{ family: { variants: [{ design: { product: split } }] } }] };
    expect(sizeProblem(file)).toMatch(/more than 200 parts/);
  });
  it('names the file and gives a next step', () => {
    expect(sizeProblem({ product: split }, 'a.json')).toMatch(
      /^“a\.json” was not opened\. .*Split it into smaller parts/,
    );
    expect(sizeProblem({ product: split })).toMatch(/^This was not opened\./);
  });
});

describe('sync and account (A24-009, 010, 037, 040)', () => {
  it('“Keep on this device only” outlives Delete my account', async () => {
    const { user, server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    await client.setDeviceOnly(user.id, 'designs', d.id, true);
    await client.sync();
    await client.deleteMyAccount(user.id);
    await signedIn('b@example.com', server);
    await client.sync();
    expect(server.records.size).toBe(0);
  });

  it('a refused upload ends the sync failed, naming the item', async () => {
    const { b } = await signedIn();
    await saveDesign({ ...templates[0].create(), name: 'Chest' });
    b.saveRecord = async () => ({ ok: false, error: 'Your account is full.' });
    await client.sync();
    expect(syncStatus()).toMatchObject({
      state: 'error',
      error: '“Chest” did not upload: Your account is full.',
    });
  });

  it('Export my data holds the assistant request counts', async () => {
    const { server } = await signedIn();
    server.assistantUsage = [{ day: '2026-12-24', count: 3 }];
    const z = await client.exportMyData();
    // The zip is stored, not compressed, so the JSON reads as text.
    expect(await z.blob.text()).toContain('"assistantUsage"');
    expect(await z.blob.text()).toContain('2026-12-24');
  });

  it('a picture from the account is checked and drawn again', async () => {
    const { b } = await signedIn();
    const body = (id: string, type: string) => ({
      id,
      name: 'p',
      type,
      width: 1,
      height: 1,
      bytes: { $bytes: '/9j/4AAQ' },
      createdAt: '2026-01-01',
    });
    const { encodeRow } = await import('@furniture-builder/core/backup');
    const pulled = (id: string, type: string) =>
      JSON.parse(
        encodeRow({
          ...body(id, type),
          bytes: new Uint8Array([0xff, 0xd8, 0xff, 1]).buffer,
        }),
      ) as unknown;
    for (const [id, type] of [
      ['pic-good', 'image/jpeg'],
      ['pic-bad', 'image/png'], // its bytes are a JPEG
    ])
      await b.saveRecord({ kind: 'image', name: id, body: pulled(id, type), bodySchema: 1 });
    const d = templates[0].create();
    d.materials[0].image = { id: 'pic-good', name: 'p', tileLength: 100, tileWidth: 100 };
    d.materials[1] = {
      ...d.materials[0],
      id: 'other',
      image: { ...d.materials[0].image, id: 'pic-bad' },
    };
    const saved = await b.saveRecord({ kind: 'design', name: d.name, body: d, bodySchema: 3 });
    if (!saved.ok) throw new Error('save');
    await client.openFromAccount(saved.record);
    expect((await db.images.get('pic-good'))?.bytes).toEqual(redrawn);
    expect(await db.images.get('pic-bad')).toBeUndefined();
  });
});

describe('assistant (A24-011, 021, 069)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_test');
  });
  const line = { role: 'user' as const, text: 'private' };

  it('the chat is cleared on an account change and on opening another document', async () => {
    const { user } = await signedIn();
    rememberAccount(user);
    useAssistant.setState({ lines: [line] });
    rememberAccount(null);
    expect(useAssistant.getState().lines).toEqual([]);
    useAssistant.setState({ lines: [line] });
    useDesign.getState().load(templates[1].create());
    expect(useAssistant.getState().lines).toEqual([]);
  });

  it('consent belongs to the account that gave it', async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => void stored.set(k, v),
      removeItem: (k: string) => void stored.delete(k),
    });
    const { user, server } = await signedIn();
    rememberAccount(user);
    useAssistant.getState().accept();
    const other = await signedIn('b@example.com', server);
    rememberAccount(other.user);
    expect(useAssistant.getState().consented).toBe(false);
    rememberAccount(user);
    expect(useAssistant.getState().consented).toBe(true);
    vi.unstubAllGlobals();
  });

  it.each([
    'I cannot help with that request. Try describing the change differently.',
    'That is too much for one plan. Which part should I start with?',
    'Could you say that differently?',
  ])('the function’s own reply is one the app translates: %s', (text) => {
    const source = readFileSync('supabase/functions/assistant/index.ts', 'utf8');
    expect(source).toContain(`'${text}'`);
    const ru = readFileSync('packages/i18n/src/ru/assistant.ts', 'utf8');
    expect(ru).toContain(`'${text}'`);
    expect(parseReply({ kind: 'question', text })).toEqual({ kind: 'question', text });
  });
});

describe('assistant function lockfile (A24-052)', () => {
  it('locks every npm import of the function, and deploy may not change it', () => {
    const dir = 'supabase/functions/assistant';
    const specifiers = [...readFileSync(`${dir}/index.ts`, 'utf8').matchAll(/from '(npm:[^']+)'/g)];
    const lock = JSON.parse(readFileSync(`${dir}/deno.lock`, 'utf8')) as {
      specifiers: Record<string, string>;
      npm: Record<string, { integrity: string }>;
    };
    expect(specifiers.length).toBeGreaterThan(0);
    for (const [, s] of specifiers) expect(lock.specifiers[s]).toBeTruthy();
    for (const p of Object.values(lock.npm)) expect(p.integrity).toMatch(/^sha512-/);
    expect(JSON.parse(readFileSync(`${dir}/deno.json`, 'utf8'))).toMatchObject({
      lock: { frozen: true },
    });
  });
});
