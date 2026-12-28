// @vitest-environment jsdom
// Audit 2026-12-26 (docs/research/2026-12-26-fc4-audit.md), store and UI fixes. The backend is the in-memory one.
import 'fake-indexeddb/auto';
import { cleanup, configure, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { findFamily } from '@furniture-builder/core/catalog';
import { shadowOf, type LocalTemplate } from '@furniture-builder/core/catalog/local';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import * as client from '../src/online/client';
import { fakeBackend, fakeServer, type FakeServer } from '../src/online/fake';
import {
  db,
  listTemplates,
  saveDesign,
  saveFastener,
  savePrice,
  saveTemplate,
} from '../src/persist/db';
import { createAccount, signOut } from '../src/store/accountActions';
import { useAccount } from '../src/store/accountStore';
import { useDesign } from '../src/store/designStore';
import { useFastenerList } from '../src/store/fastenerStore';
import { usePrices } from '../src/store/priceStore';
import { useTemplates } from '../src/store/templatesStore';
import { ConfirmHost } from '../src/ui/Confirm';
import { leavingTemplate } from '../src/ui/leaveTemplate';
import { AppBoundary } from '../src/ui/LoadBoundary';
import { SharedItemFor } from '../src/ui/ShareDialogs';

configure({ asyncUtilTimeout: 10000 });

beforeAll(() => {
  const d = HTMLDialogElement.prototype;
  d.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  d.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

let server: FakeServer;
beforeEach(async () => {
  server = fakeServer();
  client.stopAutoSync();
  client.setBackend(fakeBackend(server));
  localStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const piece = (id = 'base-door') => templates.find((x) => x.id === id)!.create();

describe('A-UI-2: lists follow a direct write (restore, account open)', () => {
  it('templates, prices and fasteners already read show the new rows', async () => {
    void useTemplates.getState().refresh();
    usePrices.getState().load();
    useFastenerList.getState().load();
    await waitFor(() => {
      expect(useTemplates.getState().loaded).toBe(true);
      expect(usePrices.getState().state).toBe('ready');
      expect(useFastenerList.getState().ready).toBe(true);
    });
    expect(useTemplates.getState().locals).toEqual([]);

    const tpl = shadowOf(findFamily('sideboard')!);
    await saveTemplate(tpl);
    await waitFor(() => expect(useTemplates.getState().locals.map((t) => t.id)).toEqual([tpl.id]));

    await savePrice({ id: 'board:PAL', unit: 'sheet', amount: 100 });
    await waitFor(() =>
      expect(usePrices.getState().prices.map((p) => p.id)).toContain('board:PAL'),
    );

    await saveFastener({ joint: 'shelf-pin', name: 'My pin', per: 4 });
    await waitFor(() => expect(useFastenerList.getState().choices).toHaveLength(1));
  });
});

describe('A-UI-1: a template edit never stays over another document', () => {
  const startEdit = () => {
    const tpl = shadowOf(findFamily('sideboard')!);
    const variant = tpl.family.variants.find((v) => v.design)!;
    useDesign.getState().editTemplateVariant(tpl, variant.id);
    expect(useDesign.getState().templateEdit).toBeTruthy();
    return tpl;
  };

  it('store load and openProject end templateEdit', () => {
    startEdit();
    const other = piece();
    useDesign.getState().load(other);
    expect(useDesign.getState().templateEdit).toBeNull();
    expect(useDesign.getState().design.id).toBe(other.id);

    startEdit();
    let p = newProject('Other');
    p = { ...p, items: [makeItem(p, piece())] };
    useDesign.getState().openProject(p);
    expect(useDesign.getState().templateEdit).toBeNull();
    expect(useDesign.getState().project?.id).toBe(p.id);
  });

  it('Stay keeps the edit; Leave opens the other piece and the template is unchanged', async () => {
    const user = userEvent.setup();
    useDesign.getState().load(piece());
    const tpl = shadowOf(findFamily('sideboard')!);
    await saveTemplate(tpl);
    const stored = JSON.stringify(await listTemplates());
    const variant = tpl.family.variants.find((v) => v.design)!;
    useDesign.getState().editTemplateVariant(tpl, variant.id);
    useDesign.getState().rename('Changed in the editor');
    render(<ConfirmHost />);
    const other = piece('base-door');
    const open = vi.fn(() => useDesign.getState().load(other));

    leavingTemplate(open);
    await user.click(await screen.findByRole('button', { name: 'Stay in the template' }));
    expect(open).not.toHaveBeenCalled();
    expect(useDesign.getState().templateEdit).toBeTruthy();
    expect(useDesign.getState().design.name).toBe('Changed in the editor');

    leavingTemplate(open);
    await user.click(await screen.findByRole('button', { name: 'Leave and drop changes' }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(useDesign.getState().templateEdit).toBeNull();
    expect(useDesign.getState().design.id).toBe(other.id);
    expect(JSON.stringify(await listTemplates())).toBe(stored);
  });
});

describe('A-UI-3: the copy of a shared edited built-in template', () => {
  const openCopy = async (template: LocalTemplate) => {
    const user = userEvent.setup();
    server.records.set('r1', {
      id: 'r1',
      owner: 'someone',
      kind: 'template',
      name: 'Shared',
      body: template,
      bodySchema: 1,
      revision: 1,
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    } as never);
    server.shares.set('s1', {
      id: 's1',
      recordId: 'r1',
      createdAt: new Date().toISOString(),
      stoppedAt: null,
      owner: 'someone',
    } as never);
    render(<SharedItemFor opening="s1" onOpened={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Open a copy' }));
    await waitFor(async () => expect(await listTemplates()).toHaveLength(1));
    return (await listTemplates())[0];
  };

  it('gets its own family id and no longer shadows the built-in', async () => {
    const tpl = shadowOf(findFamily('sideboard')!);
    const copy = await openCopy(tpl);
    expect(copy.id).not.toBe(tpl.id);
    expect(copy.shadows).toBeUndefined();
    expect(copy.family.id).toMatch(/^own-/);
  });

  it('keeps the id of a family that was already its own', async () => {
    const tpl = shadowOf(findFamily('sideboard')!);
    const own = { ...tpl, shadows: undefined, family: { ...tpl.family, id: 'own-abc' } };
    expect((await openCopy(own)).family.id).toBe('own-abc');
  });
});

describe('A-UI-4: sign out and remove copies', () => {
  const signedInWithOpenPiece = async () => {
    useAccount.setState({ configured: true, user: null, sync: null });
    expect(await createAccount('me@example.com', 'pw-123456')).toBe(true);
    const d = piece();
    await saveDesign(d);
    await client.sync();
    await waitFor(async () => expect(await client.remoteIdOf('designs', d.id)).toBeTruthy());
    useDesign.getState().load(d, { fromStorage: true });
    return d;
  };

  it('closes the open piece that was removed', async () => {
    const d = await signedInWithOpenPiece();
    await signOut(true);
    expect(await db.designs.get(d.id)).toBeUndefined();
    expect(useDesign.getState().design.id).not.toBe(d.id);
  });

  it('leaves it open when the copies are kept', async () => {
    const d = await signedInWithOpenPiece();
    await signOut(false);
    expect(await db.designs.get(d.id)).toBeTruthy();
    expect(useDesign.getState().design.id).toBe(d.id);
  });
});

describe('A-ARCH-2: root error boundary', () => {
  it('shows the message and Reload on a render error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = (): never => {
      throw new Error('boom');
    };
    render(
      <AppBoundary>
        <Broken />
      </AppBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'The app stopped because of an error. Reload it to continue.',
    );
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  });
});
