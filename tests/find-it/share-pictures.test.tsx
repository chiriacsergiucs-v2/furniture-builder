// @vitest-environment jsdom
// ADR-325 in jsdom (ADR-108): a share link's board pictures on another device, wrong picture bytes, and a server
// without `open_share_pictures`. The backend is the in-memory one (`src/online/fake.ts`); jsdom has no canvas, so the
// redraw of a picture keeps its bytes.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Design } from '@furniture-builder/core/types';
import { renderApp, WIDTHS } from './setup';

vi.mock('../../src/persist/images', async (real) => ({
  ...(await real<typeof import('../../src/persist/images')>()),
  encodePicture: async (bytes: ArrayBuffer, type: string) => ({
    ok: true,
    bytes,
    type,
    width: 1,
    height: 1,
    color: '#000000',
  }),
}));

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_test');
});
afterEach(() => vi.unstubAllEnvs());

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const NOT_PNG = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
const SHARE = 'abcdefghijklmnopqrstuv';
const picture = (bytes: Uint8Array) => ({
  id: 'img-oak',
  name: 'oak.png',
  type: 'image/png' as const,
  width: 1,
  height: 1,
  bytes: bytes.slice().buffer,
  createdAt: '2026-12-26T00:00:00.000Z',
});

/** The first sideboard, its first board with the picture. */
async function pictured(): Promise<Design> {
  const { templates } = await import('@furniture-builder/core/design');
  const d = templates[0].create();
  const image = { id: 'img-oak', name: 'oak.png', tileLength: 1000, tileWidth: 1000 };
  return { ...d, materials: d.materials.map((m, i) => (i ? m : { ...m, image })) };
}

async function account() {
  const { fakeBackend, fakeServer } = await import('../../src/online/fake');
  const client = await import('../../src/online/client');
  const server = fakeServer();
  const backend = fakeBackend(server);
  client.setBackend(backend);
  const res = await backend.signUp('a@example.com', 'long-password-1');
  if (!res.ok) throw new Error('sign up');
  return { server, backend, client };
}

/** A link made on another device: the account holds the item and its picture; this device holds neither. */
async function linkFrom(kind: 'design' | 'template', bytes: Uint8Array) {
  const a = await account();
  const { encodeRow } = await import('@furniture-builder/core/backup');
  const { templateFromDesign } = await import('@furniture-builder/core/catalog/local');
  const d = await pictured();
  const body =
    kind === 'design'
      ? d
      : templateFromDesign(d, { name: 'Shared oak', function: 'storage', rooms: ['living'] });
  const save = async (k: 'design' | 'template' | 'image', value: unknown) => {
    const r = await a.backend.saveRecord({
      kind: k,
      name: 'Shared oak',
      body: value,
      bodySchema: 1,
    });
    if (!r.ok) throw new Error('save');
    return r.record.id;
  };
  await save('image', JSON.parse(encodeRow(picture(bytes))));
  await a.backend.createShare(await save(kind, body), SHARE);
  await a.backend.signOut();
  return a;
}

async function openCopy(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  window.location.hash = `#share=${SHARE}`;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  const dlg = within(await screen.findByRole('dialog', { name: 'Shared oak' }));
  await user.click(await dlg.findByRole('button', { name: 'Open a copy' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Shared oak' })).toBeNull());
}

const MISSED = /1 board picture did not come with the link/;

describe.each(WIDTHS)('share links with board pictures at %ipx (ADR-325)', (width) => {
  it.each(['design', 'template'] as const)(
    'a %s opened on another device brings its picture',
    async (kind) => {
      const { user } = await renderApp(width);
      await linkFrom(kind, PNG);
      const { db } = await import('../../src/persist/db');
      expect(await db.images.count()).toBe(0);
      await openCopy(user);
      await waitFor(async () =>
        expect(await (kind === 'design' ? db.designs : db.templates).count()).toBe(1),
      );
      const stored = await db.images.get('img-oak');
      expect(new Uint8Array(stored!.bytes)).toEqual(PNG);
      expect(screen.queryByText(MISSED)).toBeNull();
    },
  );

  it('a picture with wrong bytes is not stored and the copy still opens', async () => {
    const { user } = await renderApp(width);
    await linkFrom('design', NOT_PNG);
    const { db } = await import('../../src/persist/db');
    await openCopy(user);
    expect(await screen.findByText(MISSED)).toBeTruthy();
    expect(await db.images.count()).toBe(0);
    expect(await db.designs.count()).toBe(1);
  });

  it('on a server without pictures the copy opens and says they are left out', async () => {
    const { user } = await renderApp(width);
    const { server } = await linkFrom('design', PNG);
    server.noSharePictures = true;
    const { db } = await import('../../src/persist/db');
    await openCopy(user);
    expect(await screen.findByText(MISSED)).toBeTruthy();
    expect(await db.images.count()).toBe(0);
    expect(await db.designs.count()).toBe(1);
  });

  it('on a server without pictures the Share link dialog says so and still makes the link', async () => {
    const { user } = await renderApp(width);
    const { server, client } = await account();
    server.noSharePictures = true;
    const { saveDesign, saveImage } = await import('../../src/persist/db');
    const d = await pictured();
    await saveImage(picture(PNG));
    await saveDesign(d);
    await client.sync();
    const { useAccount } = await import('../../src/store/accountStore');
    useAccount.getState().set({ shareFor: { table: 'designs', id: d.id, name: 'Oak' } });
    const dlg = within(await screen.findByRole('dialog', { name: 'Share link: Oak' }));
    expect(await dlg.findByText(/board pictures do not go with the link yet/)).toBeTruthy();
    await user.click(dlg.getByRole('button', { name: 'Make a link' }));
    expect(await dlg.findByLabelText('Share link')).toBeTruthy();
  });
});
