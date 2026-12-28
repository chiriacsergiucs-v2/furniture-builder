import { create } from 'zustand';
import { t } from '@furniture-builder/i18n';
import { nextFocusLook, type FocusLook } from '@furniture-builder/core/selectPath';
import type { Answers } from '@furniture-builder/core/wizard/types';
import type { DrawerGroup } from './drawerGroups';
import { readLocal, writeLocal } from '../persist/localPrefs';

/** A closed new-piece wizard's answers, kept in memory for the session only, never stored (ADR-211, G-356). */
/** The app-wide notice under the bar. */
export interface Notice {
  ok: boolean;
  text: string;
  undo?: () => void;
  alt?: { label: string; run: () => void };
}

export interface WizardDraft {
  answers: Answers;
  stepId: string;
  done: string[];
}

/**
 * The two editor modes (ADR-080, was three in ADR-079): what goes where · what you get. What it is made of is in the
 * Settings dialog.
 */
type Mode = 'compose' | 'build';
export const MODES: Mode[] = ['compose', 'build'];
export const MODE_LABEL: Record<Mode, string> = {
  compose: t('Compose'),
  build: t('Cut List'),
};

const KEY = 'fb:mode';
/** A stored mode, or Compose for anything else (missing, unknown, the old `configure`, storage blocked). */
export function parseMode(v: string | null | undefined): Mode {
  return MODES.find((m) => m === v) ?? 'compose';
}
function readMode(): Mode {
  return readLocal(KEY, parseMode, 'compose');
}

interface Ui {
  mode: Mode;
  setMode: (m: Mode) => void;
  /** The print sheet is on screen and the print dialog is open (ADR-020). */
  printing: boolean;
  setPrinting: (v: boolean) => void;
  /**
   * What prints: the cutting sheet, the assembly steps (ADR-174) or the client sheet (ADR-206). Back to the sheet after
   * each print.
   */
  printMode: 'sheet' | 'assembly' | 'client';
  setPrintMode: (printMode: 'sheet' | 'assembly' | 'client') => void;
  /** The last PNG the Render dialog made this session (ADR-068), as an object URL: the client sheet's picture. */
  lastRender: string | null;
  /** The piece or project the last render was made of (ADR-260, user 2026-11-10). */
  lastRenderOf: string | null;
  setLastRender: (url: string | null, of?: string | null) => void;
  /** The picture the client sheet prints (ADR-206), chosen when it is asked for; null = the front view. */
  clientPicture: string | null;
  /** One 3D picture per assembly step for the print (ADR-206), by `<piece>:<step>`; null without the 3D view. */
  stepPictures: Record<string, string> | null;
  /** Print with these pictures; cleared again after each print. */
  printWith: (
    printMode: 'sheet' | 'assembly' | 'client',
    pictures: { client?: string | null; steps?: Record<string, string> | null },
  ) => void;
  /** A one-line result of an import or export started from a menu, shown until dismissed. */
  /** `undo` adds an Undo button: a step done without asking first (flow cost audit 2026-12-08, P10). `alt` adds a
   * button for the other choice of that step (ADR-314: "Put one on each section"). */
  notice: Notice | null;
  setNotice: (n: Notice | null) => void;
  /** The Settings dialog (ADR-080) is open for what is open in the editor. */
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
  /** The Render dialog (ADR-068) is open; opened beside Client sheet (user 2026-12-07). */
  renderOpen: boolean;
  setRenderOpen: (v: boolean) => void;
  /** The Material dialog (ADR-163) is open. */
  materialOpen: boolean;
  setMaterialOpen: (v: boolean) => void;
  /** The Saved data dialog (ADR-133): persistent storage, folder backup and restore for this device. */
  savedDataOpen: boolean;
  setSavedDataOpen: (v: boolean) => void;
  /** The new-piece wizard's draft (ADR-211): kept until the app closes, a piece is created or Start over. */
  wizardDraft: WizardDraft | null;
  setWizardDraft: (d: WizardDraft | null) => void;
  /**
   * A request for the phone Compose sheet's stop (ADR-241): Edit this piece opens it full on the piece's inside, in
   * the project. `n` changes on every request so the same stop can be asked again.
   */
  sheetAsk: { stop: 'peek' | 'half' | 'full'; n: number } | null;
  askSheet: (stop: 'peek' | 'half' | 'full') => void;
  /** Bumped by an empty state's "Add a piece": the editor opens the piece list in Compose. */
  addAsk: number;
  askAddPiece: () => void;
  /** Groups the user opened or closed in the drawer, by group id (ADR-267); memory only, never stored. */
  groupOpen: Record<string, boolean>;
  setGroupOpen: (key: string, open: boolean) => void;
  /** Ids of the splits opened in the structure tree (ADR-268); memory only, never stored. */
  treeOpen: string[];
  setTreeOpen: (id: string, open: boolean) => void;
  /** Open these splits too (the selection's ancestors); no change, no new array, when all are open already. */
  openTree: (ids: string[]) => void;
  /**
   * What a tap would select where the pointer rests (ADR-269): a space id, `null` for the whole piece, `undefined`
   * for nothing. Memory only; never changes the selection or the drawer.
   */
  hoverId: string | null | undefined;
  setHover: (id: string | null | undefined) => void;
  /** The space the drawer is pinned to, and the piece it belongs to (ADR-269); memory only. */
  pinnedId: string | null;
  pinnedDesignId: string | null;
  pin: (id: string, designId: string) => void;
  unpin: () => void;
  /** The divided space edited from inside (ADR-270), and the piece it belongs to; memory only. */
  enteredId: string | null;
  enteredDesignId: string | null;
  enter: (id: string, designId: string) => void;
  exitEntered: () => void;
  /** The piece whose 2D drawing shows its rear (ADR-294), by design id; memory only, so any other piece opens on Front. */
  rearOf: string | null;
  setRearOf: (designId: string | null) => void;
  /** How strongly everything outside the selection fades (ADR-270); memory only, never stored. */
  focusLook: FocusLook;
  cycleFocus: () => void;
  /**
   * The drawer group last opened (ADR-313): it opens again for the next target that has it, else the drawer shows the
   * summary. Null = the summary. Memory only, never stored.
   */
  drawerGroup: DrawerGroup | null;
  setDrawerGroup: (g: DrawerGroup | null) => void;
}

/** UI-only state shared by the shell and the editors; nothing here is part of a design (remembered per device only). */
export const useUi = create<Ui>((set) => ({
  mode: readMode(),
  setMode: (mode) => {
    writeLocal(KEY, mode); // Storage blocked: the mode still changes for this visit.
    set({ mode });
  },
  printing: false,
  setPrinting: (printing) =>
    set(
      printing
        ? { printing }
        : { printing, printMode: 'sheet', clientPicture: null, stepPictures: null },
    ),
  printMode: 'sheet',
  setPrintMode: (printMode) => set({ printMode }),
  lastRender: null,
  lastRenderOf: null,
  setLastRender: (lastRender, of = null) =>
    set((s) => {
      if (s.lastRender && s.lastRender !== lastRender) URL.revokeObjectURL(s.lastRender);
      return { lastRender, lastRenderOf: lastRender ? of : null };
    }),
  clientPicture: null,
  stepPictures: null,
  printWith: (printMode, pictures) =>
    set({
      printMode,
      printing: true,
      clientPicture: pictures.client ?? null,
      stepPictures: pictures.steps ?? null,
    }),
  notice: null,
  setNotice: (notice) => set({ notice }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  renderOpen: false,
  setRenderOpen: (renderOpen) => set({ renderOpen }),
  materialOpen: false,
  setMaterialOpen: (materialOpen) => set({ materialOpen }),
  savedDataOpen: false,
  setSavedDataOpen: (savedDataOpen) => set({ savedDataOpen }),
  wizardDraft: null,
  setWizardDraft: (wizardDraft) => set({ wizardDraft }),
  sheetAsk: null,
  askSheet: (stop) => set((s) => ({ sheetAsk: { stop, n: (s.sheetAsk?.n ?? 0) + 1 } })),
  addAsk: 0,
  askAddPiece: () => set((s) => ({ addAsk: s.addAsk + 1 })),
  groupOpen: {},
  setGroupOpen: (key, open) =>
    set((s) => (s.groupOpen[key] === open ? s : { groupOpen: { ...s.groupOpen, [key]: open } })),
  treeOpen: [],
  setTreeOpen: (id, open) =>
    set((s) =>
      s.treeOpen.includes(id) === open
        ? s
        : { treeOpen: open ? [...s.treeOpen, id] : s.treeOpen.filter((x) => x !== id) },
    ),
  openTree: (ids) =>
    set((s) => {
      const add = ids.filter((id) => !s.treeOpen.includes(id));
      return add.length ? { treeOpen: [...s.treeOpen, ...add] } : s;
    }),
  hoverId: undefined,
  setHover: (id) => set((s) => (s.hoverId === id ? s : { hoverId: id })),
  pinnedId: null,
  pinnedDesignId: null,
  pin: (id, designId) => set({ pinnedId: id, pinnedDesignId: designId }),
  unpin: () => set((s) => (s.pinnedId === null ? s : { pinnedId: null, pinnedDesignId: null })),
  enteredId: null,
  enteredDesignId: null,
  enter: (id, designId) => set({ enteredId: id, enteredDesignId: designId }),
  exitEntered: () =>
    set((s) => (s.enteredId === null ? s : { enteredId: null, enteredDesignId: null })),
  rearOf: null,
  setRearOf: (rearOf) => set({ rearOf }),
  focusLook: 'fade',
  cycleFocus: () => set((s) => ({ focusLook: nextFocusLook(s.focusLook) })),
  drawerGroup: null,
  setDrawerGroup: (drawerGroup) => set({ drawerGroup }),
}));

/**
 * Set by the phone sheet's peek row actions (ADR-160): the selection they make (a duplicate) leaves the sheet closed.
 * Not reactive: taken (read and cleared) once by the editor when the selection changes.
 */
let keepSheetClosed = false;
export const keepSheetClosedOnce = () => {
  keepSheetClosed = true;
};
export const takeKeepSheetClosed = () => {
  const v = keepSheetClosed;
  keepSheetClosed = false;
  return v;
};
