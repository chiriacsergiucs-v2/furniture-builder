import { pieceRailGap } from '../core/railGap';
import { POSITION_MAX } from '../core/limits';
import { sectionsForFronts } from '../core/sectionFronts';
import { KitBanner, KitEditor } from './KitPanel';
import { axesText, isSizeLocked, lockedAxes } from '../core/sizeLock';
import type { SizeAxis } from '../core/project';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  bayLayoutOf,
  changeKind,
  fr,
  makeBays,
  MAX_BAYS,
  MAX_SPLIT_PARTS,
  MAX_LOOSE,
  newId,
  setDrawerCount,
  findInProduct,
  productRoots,
  insideDoors,
  parentOf,
  pedestalRoot,
  splitSpace,
  unsplit,
  holdsSomething,
  usesPedestal,
  DEFAULT_MOUNT_HEIGHT,
} from '../core/design';
import { defaultHandlePosition } from '../core/cabinet';
import { MAX_DRAWERS, MAX_SHELVES } from '../core/counts';
import { t, tr } from '@furniture-builder/i18n';
import { hasRearInfill } from '../core/infill';
import {
  KIND_LABEL,
  spaceKindLabel,
  WHOLE_LABEL as WHOLE,
  nameOfSpace,
  placed,
  spacePlace,
} from '../core/spaceNames';
import { StructureTree } from './StructureTree';
import { openLens } from './drawingTools';
import { DEFAULT_STAGGER_WIDTHS, newSeed } from '../core/stagger';
import { boardChoices } from '../core/boards';
import type { Decor } from '../core/materials';
import { BAR_SPACINGS, materialKey, runHandleFor, type RunHandle } from '../core/project';
import { listDecors } from '../store/libraryStore';
import { type FocusLook, type Selection } from '../core/selectPath';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { usePieceLockHint } from './pieceLockHint';
import type {
  CabinetParams,
  CornerParams,
  DeskParams,
  DeskSupport,
  FrontStyle,
  Handle,
  LoosePanel,
  Material,
  PanelLie,
  PanelSetParams,
  Space,
  SpaceKind,
  SplitSize,
  StaggerRule,
} from '../core/types';
import { useDesign } from '../store/designStore';
import { DimensionField } from './DimensionField';
import { SizeShareField } from './SizeShareField';
import {
  Counter,
  Group,
  GuidanceTip,
  InfoTip,
  MmField,
  revealGroup,
  RowButton,
  Section,
  Segmented,
  Select,
  Steps,
  Toggle,
  type Step,
} from './controls';
import { Icon } from './icons';
import { CountStepper } from './CountStepper';

// In its own module so CountStepper reads it without importing this file (G-485).
export { selectionLabel } from './selectionLabel';
import { PieceSize } from './PieceSize';
import {
  BindButton,
  bindingHint,
  DesignBindButton,
  designBindingHint,
  VariablesPanel,
} from './Variables';
import { askConfirm } from './Confirm';
import { useUi } from '../store/uiStore';
import { useEntered } from '../store/useEntered';
import { tNode } from './i18n';
import {
  ApplianceEditor,
  InfillEditor,
  ChecksGroup,
  FrameEditor,
  FrontEditor,
  LayoutPicker,
  PanelEditor,
  PieceInfo,
} from './Editors';
import {
  InGroup,
  SizeOutsideGroups,
  useGroupOpen,
  useGroupsOn,
  useShowGroup,
} from './DrawerGroups';
import type { DrawerGroup } from '../store/drawerGroups';

/** The Division block serves two drawer groups (ADR-313): its layout under Divide, its part sizes under Sizing. */
const DIVISION_GROUPS: readonly DrawerGroup[] = ['divide', 'sizing'];

/**
 * The space the drawer shows (ADR-269): the pinned space while it exists in this piece, else the selection. A pin whose
 * space is gone, or that belongs to another piece, is dropped.
 */
/** The shown state of an entered space (ADR-270): what is entered and a way out; nothing otherwise. */
function EnteredStatus() {
  const enteredId = useEntered();
  const exitEntered = useUi((s) => s.exitEntered);
  const name = useDesign((s) => (enteredId ? nameOfSpace(s.design.product, enteredId) : null));
  if (!enteredId) return null;
  return (
    <div className="enter-row" role="status">
      <p className="entered-note">{t('Editing inside: {name}', { name: name ?? '' })}</p>
      <button type="button" className="btn outline sm" onClick={exitEntered}>
        {t('Exit')}
      </button>
    </div>
  );
}

const FOCUS_NAME: Record<FocusLook, () => string> = {
  fade: () => t('Fade'),
  strong: () => t('Strong'),
  hide: () => t('Hide'),
};

function useShownId(): Selection {
  const designId = useDesign((s) => s.design.id);
  const selectedId = useDesign((s) => s.selectedId);
  const exists = useDesign((s) => {
    const p = useUi.getState().pinnedId;
    return p ? !!findInProduct(s.design.product, p) : false;
  });
  const pinnedId = useUi((s) => s.pinnedId);
  const pinnedDesignId = useUi((s) => s.pinnedDesignId);
  const unpin = useUi((s) => s.unpin);
  const valid = !!pinnedId && pinnedDesignId === designId && exists;
  useEffect(() => {
    if (pinnedId && !valid) unpin();
  }, [pinnedId, valid, unpin]);
  return valid ? pinnedId : selectedId;
}

/**
 * The piece editor (ADR-079). Compose edits the selected space (contents, doors, divide); `configure` edits the
 * whole piece (size, construction, boards, drawers), whatever is selected, and is shown in Settings (ADR-080),
 * where the dialog title is the h2 and the editor its h3 (ADR-116).
 */
export function Inspector({ mode }: { mode: 'compose' | 'configure' }) {
  const design = useDesign((s) => s.design);
  const shownId = useShownId();
  const prod = design.product;
  const found = shownId ? findInProduct(prod, shownId) : undefined;
  // A kit (ADR-298) shows only its banner (Compose) or its size (Settings); the rest is fixed until unlocked.
  if (design.catalog?.kit) return mode === 'compose' ? <KitBanner /> : <KitEditor />;
  if (mode === 'compose')
    return found ? <SpaceEditor space={found.space} root={found.root} /> : <ComposeStart />;
  const editor =
    prod.kind === 'desk' ? (
      <DeskEditor p={prod.params} deskId={prod.id} materials={design.materials} />
    ) : prod.kind === 'corner' ? (
      <CornerEditor p={prod.params} materials={design.materials} />
    ) : prod.kind === 'panel' ? (
      <PanelEditor p={prod.params} materials={design.materials} />
    ) : prod.kind === 'frame' ? (
      <FrameEditor p={prod.params} />
    ) : prod.kind === 'panels' ? (
      <PanelSetEditor p={prod.params} materials={design.materials} />
    ) : (
      <CabinetEditor p={prod.params} materials={design.materials} />
    );
  return (
    <>
      <SizeLockNote />
      {editor}
      {/* The piece's own variables (ADR-210): its sizes bind to them with the ƒ button beside each size. */}
      <VariablesPanel scope="design" />
    </>
  );
}

const MARK = '\u0001';
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** True when the text is one of the size-lock refusals of `resizeBlocked` (ADR-122, ADR-203), in the shown language. */
function isSizeLockRefusal(text: string): boolean {
  const forms = [
    t('{name} has its size locked — unlock its size to change it.', { name: MARK }),
    t('{name} has its {axes} locked — unlock it to change it.', { name: MARK, axes: MARK }),
    t('{name} sits on {base} and is locked — unlock it to resize {base}.', {
      name: MARK,
      base: MARK,
    }),
  ];
  return forms.some((f) =>
    new RegExp(`^${f.split(MARK).map(escapeRe).join('.*')}$`, 's').test(text),
  );
}

/**
 * A project piece open in the editor with its size locked (ADR-122): says so, and why the last size edit was refused.
 */
function SizeLockNote() {
  const axesKey = useDesign((s) => {
    const id = s.editingItemId ?? s.drillItemId;
    return lockedAxes(s.project?.items.find((i) => i.id === id)).join(',');
  });
  const storeNotice = useDesign((s) => s.notice);
  // The store's notice also carries moves refused and plan notices (G-373): only a size-lock refusal belongs here.
  const notice = storeNotice && isSizeLockRefusal(storeNotice) ? storeNotice : null;
  if (!axesKey && !notice) return null;
  const axes = axesKey.split(',').filter(Boolean) as SizeAxis[];
  return (
    <p className="alert info size-lock-note" role="status">
      {axes.length > 0 && <>{t('{axes} locked — unlock to change', { axes: axesText(axes) })}. </>}
      {notice ?? t('Edits that change its width, height or depth are refused.')}
    </p>
  );
}

/**
 * Inside a project piece, edited without leaving the project editor (ADR-088): the selected space's own panel, or for
 * the whole piece where to tap and its quick counts.
 */
export function InsideEditor() {
  const design = useDesign((s) => s.design);
  const selectedId = useShownId();
  const prod = design.product;
  const found = typeof selectedId === 'string' ? findInProduct(prod, selectedId) : undefined;
  if (found) return <SpaceEditor space={found.space} root={found.root} />;
  return (
    <>
      <EnteredStatus />
      <StructureTree />
      <p className="hint">
        {t('Selected: {name}.', { name: WHOLE[prod.kind] })}{' '}
        <InfoTip label={t('About picking a space')} align="start">
          {t('Tap the piece again to pick a space inside it; each tap goes one level smaller.')}
        </InfoTip>
      </p>
      <InGroup g="contents">
        <CountStepper />
      </InGroup>
    </>
  );
}

/**
 * The title of the piece's build fold: inside the drawer's Construction group it may not repeat the group's name
 * (drawer audit 2026-12-08, D18).
 */
function useBuildTitle(): string {
  return useGroupsOn() ? t('Build details') : t('Construction');
}

/** The whole piece's width, height and depth, with its locks (ADR-122, ADR-171). */
function WholePieceSize() {
  const prod = useDesign((s) => s.design.product);
  const resize = useDesign((s) => s.resizePiece);
  // A project piece drilled into with its size locked (ADR-122): its size fields are off.
  const sizeLocked = useDesign((s) =>
    isSizeLocked(s.project?.items.find((i) => i.id === (s.editingItemId ?? s.drillItemId))),
  );
  // Sizes locked one by one (ADR-171), as a stable key so the selector returns the same reference.
  const lockedKeysText = useDesign((s) =>
    lockedAxes(s.project?.items.find((i) => i.id === (s.editingItemId ?? s.drillItemId))).join(),
  );
  const lockedKeys = useMemo(
    () => (lockedKeysText ? (lockedKeysText.split(',') as SizeAxis[]) : []),
    [lockedKeysText],
  );
  return <PieceSize product={prod} onChange={resize} locked={sizeLocked} lockedKeys={lockedKeys} />;
}

/** Compose with nothing selected: where to tap, or a way into each space tree. */
function ComposeStart() {
  const prod = useDesign((s) => s.design.product);
  const select = useDesign((s) => s.select);
  const whole = useDesign((s) => s.selectedId === null);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  // Drawer groups (ADR-313): Sizing shows the piece's size whatever is selected.
  const sizingOpen = useGroupOpen('sizing');
  const groupsOn = useGroupsOn();
  const roots = productRoots(prod);
  return (
    <div className="inspector compose-start">
      <header className="insp-head">
        <div className="info-row">
          <h2>{t('Compose')}</h2>
          {roots.length > 0 && (
            <InfoTip label={t('About compose')} align="start">
              {t(
                'Tap the drawing: the first tap selects the whole piece, each further tap at the same spot one space smaller. Fill a space with shelves, drawers or hanging, add doors, or divide it.',
              )}
            </InfoTip>
          )}
        </div>
        {whole && (
          <p className="selected-whole">{t('Selected: {name}', { name: WHOLE[prod.kind] })}</p>
        )}
        {!roots.length && !groupsOn && (
          <p className="hint">
            {t('This piece has no spaces to fill. Its sizes and boards are under Settings.')}
          </p>
        )}
      </header>
      <EnteredStatus />
      {!groupsOn && <StructureTree />}
      {(whole || sizingOpen) && (
        <InGroup g="sizing">
          <WholePieceSize />
          {prod.kind === 'panels' && <PanelSizes p={prod.params} />}
        </InGroup>
      )}
      {roots.map((r) => (
        <RowButton
          key={r.root.id}
          onClick={() => select(r.root.id)}
          icon="grid"
          heading={t('Edit the {name}', { name: tr(r.label).toLowerCase() })}
          sub={insideSummary([r.root])}
        />
      ))}
      {groupsOn && <StructureTree />}
      {/* With drawer groups the Construction button above is Settings; a second way to it in a dialog went (D4). */}
      {!roots.length && !groupsOn && (
        <button type="button" className="btn outline" onClick={() => setSettingsOpen(true)}>
          <Icon name="sliders" className="sm" />
          {t('Open Settings')}
        </button>
      )}
    </div>
  );
}

const matName = (materials: Material[], id: string) =>
  tr(materials.find((m) => m.id === id)?.name ?? '—');

/** One line about what a space tree holds, for the steps rail: "4 drawers", "2 shelves, 1 door", "Empty". */
function insideSummary(roots: Space[]): string {
  let drawers = 0,
    shelves = 0,
    hanging = 0,
    doors = 0,
    empty = 0;
  const walk = (s: Space) => {
    if (s.front) doors += s.front.count;
    if (s.kind === 'split') s.children.forEach(walk);
    else if (s.kind === 'drawers') drawers += s.count;
    else if (s.kind === 'shelves') {
      if (s.count) shelves += s.count;
      else empty++;
    } else if (s.kind === 'hanging') hanging++;
    else empty++;
  };
  roots.forEach(walk);
  const parts: string[] = [];
  if (drawers) parts.push(t('{n|# drawer|# drawers}', { n: drawers }));
  if (shelves) parts.push(t('{n|# shelf|# shelves}', { n: shelves }));
  if (hanging) parts.push(t('hanging'));
  if (doors) parts.push(t('{n|# door|# doors}', { n: doors }));
  if (!parts.length) return t('Empty');
  if (empty) parts.push(t('empty space'));
  return parts.join(', ');
}

const FRONT_LABEL: Record<FrontStyle, string> = {
  overlay: t('Overlay'),
  half: t('Half overlay'),
  inset: t('Inset'),
};

/**
 * Steps rail above a whole-piece editor: a map of the stages (size → inside → build → boards → cut) with the state
 * of each. Nothing is gated; each entry jumps to its section, so the frequent paths stay as short as before.
 */
function EditorRail({ steps, inside }: { steps: Step[]; inside?: () => void }) {
  // In the drawer the group row is the way around (drawer audit 2026-12-08, D8): the rail's Size and Boards led
  // nowhere there, and Inside repeated the "Edit the …" rows.
  const groupsOn = useGroupsOn();
  const diags = useDesign((s) => s.model.diagnostics);
  const setTab = useDesign((s) => s.setTab);
  const setMode = useUi((s) => s.setMode);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const errors = diags.filter((d) => d.severity === 'error').length;
  const warnings = diags.length - errors;
  const cut: Step = {
    id: 'cut',
    label: t('Cut'),
    done: !errors,
    meta: errors
      ? t('{n|# problem|# problems}', { n: errors })
      : warnings
        ? t('{n} to check', { n: warnings })
        : t('Ready'),
    tone: errors ? 'error' : warnings ? 'warn' : 'ok',
  };
  const go = (id: string) => {
    if (id === 'size')
      document.querySelector('.settings-body .inspector')?.scrollIntoView({ block: 'start' });
    else if (id === 'inside') {
      // The spaces are edited in Compose, on the drawing: Settings steps aside.
      setSettingsOpen(false);
      setMode('compose');
      inside?.();
    } else if (id === 'cut') {
      setTab(errors || warnings ? 'checks' : 'parts');
      setSettingsOpen(false);
      setMode('build');
    } else revealGroup(`g-${id}`);
  };
  if (groupsOn) return null;
  return (
    <div className="rail">
      <Steps label={t('Stages of this piece')} steps={[...steps, cut]} onSelect={go} />
    </div>
  );
}

/**
 * The drawer head (ADR-267): title and size stay at the top while the body scrolls. A change of `name` plays a
 * one-off tint (CSS, off under reduced motion) and, 150 ms after the last change, a status line says what is now
 * selected, so fast tapping announces only the last selection. It never moves focus.
 */
function DrawerHead({ name, children }: { name: string; children: ReactNode }) {
  const [said, setSaid] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setSaid(t('Selection changed to {name}', { name })), 150);
    return () => clearTimeout(id);
  }, [name]);
  return (
    <div className="insp-sticky">
      <span key={name} className="cue-bar" aria-hidden="true" />
      {children}
      <p className="sr-only" role="status" aria-atomic="true">
        {said}
      </p>
    </div>
  );
}

function SpaceEditor({ space, root }: { space: Space; root: Space }) {
  const update = useDesign((s) => s.updateSpace);
  const select = useDesign((s) => s.select);
  const designId = useDesign((s) => s.design.id);
  const pinned = useUi((s) => s.pinnedId === space.id);
  const pin = useUi((s) => s.pin);
  const unpin = useUi((s) => s.unpin);
  const enteredId = useEntered();
  const enter = useUi((s) => s.enter);
  const focusLook = useUi((s) => s.focusLook);
  const cycleFocus = useUi((s) => s.cycleFocus);
  const opening = useDesign((s) => s.model.spaces.find((o) => o.nodeId === space.id));
  const allDiags = useDesign((s) => s.model.diagnostics);
  const diags = useMemo(() => allDiags.filter((d) => d.nodeId === space.id), [allDiags, space.id]);
  const set = (fn: (s: Space) => Space) => update(space.id, fn);
  // The Divide block goes away once the space is split: the canvas card follows to Division and shows the drawing,
  // or it fell back to the overview and the split looked like nothing happened (Android report 2026-11-22).
  const divide = (axis: 'x' | 'y') => {
    set((s) => splitSpace(s, axis, 2));
    openLens({ tab: t('Division'), showDrawing: true });
  };
  const parent = parentOf(root, space.id);
  // A run handle reaching this project piece (ADR-125) sets its handles: shown read-only (ADR-203, G-211).
  const project = useDesign((s) => s.project);
  const pieceId = useDesign((s) => s.editingItemId ?? s.drillItemId);
  const runHandle = useMemo(
    () => (project && pieceId ? runHandleFor(project, pieceId) : undefined),
    [project, pieceId],
  );
  // Doors and handles go on the outside only: a space inside other doors gets none (N109).
  const behindDoors = insideDoors(root, space.id);
  let doorsHolder = behindDoors ? parentOf(root, space.id) : undefined;
  while (doorsHolder && !doorsHolder.front) doorsHolder = parentOf(root, doorsHolder.id);
  // A divided space whose sections each have a front (N501): the first one, for the handles of them all (P8).
  const fronted = sectionsForFronts(space);
  const eachSection =
    !space.front && fronted.length > 0 && fronted.every((c) => !!c.front) ? fronted[0] : null;

  // What goes here (ADR-312): on a phone the first block of the sheet, right under the title, so a tapped space is one
  // more tap from Shelves or Drawers; on a desktop it stays after Divide.
  const phone = useMediaQuery(PHONE);
  // Drawer groups (ADR-313): sizes show only under Sizing, so the drawer heights leave Contents there.
  const groupsOn = useGroupsOn();
  const sizingOpen = useGroupOpen('sizing');
  // A cabinet's whole interior: its equal bays sit under Divide in the drawer, not in Construction (audit D10).
  const isCabinetInterior = useDesign(
    (s) => s.design.product.kind === 'cabinet' && s.design.product.params.interior.id === space.id,
  );
  const updateCabinet = useDesign((s) => s.updateCabinet);
  const contents =
    space.kind === 'split' ? null : (
      <Section title={t('Contents')} drawerGroup="contents">
        <Segmented<SpaceKind>
          label={t('What goes here')}
          value={space.kind}
          options={(['empty', 'shelves', 'drawers', 'hanging'] as const).map((k) => ({
            value: k,
            label: KIND_LABEL[k],
          }))}
          onChange={(k) => {
            // A change of contents resets them: done at once, with Undo in the notice instead of a question first
            // (flow cost audit 2026-12-08, P10; was asked first, ADR-246).
            const lost = space.kind !== 'empty' && k !== space.kind ? space.kind : null;
            set((s) => changeKind(s, k));
            if (lost)
              useUi.getState().setNotice({
                ok: true,
                text: t('The {what} settings of this space were reset.', {
                  what: KIND_LABEL[lost].toLowerCase(),
                }),
                undo: () => {
                  const st = useDesign.getState();
                  if (st.project && !st.editingItemId) st.undoProject();
                  else st.undo();
                },
              });
          }}
        />
        {space.kind === 'shelves' && (
          <Counter
            label={t('Shelves')}
            value={space.count}
            min={0}
            max={MAX_SHELVES}
            onChange={(v) => set((s) => ({ ...s, count: v }) as Space)}
          />
        )}
        {space.kind === 'shelves' && space.count > 0 && (
          <Toggle
            label={t('Adjustable, on shelf pins')}
            checked={!!space.adjustable}
            onChange={(v) => set((s) => ({ ...s, adjustable: v }) as Space)}
          />
        )}
        {space.kind === 'drawers' && (
          <Counter
            label={t('Drawers')}
            value={space.count}
            min={1}
            max={MAX_DRAWERS}
            onChange={(v) => set((s) => setDrawerCount(s, v))}
          />
        )}
        {space.kind === 'drawers' && space.count > 1 && !groupsOn && (
          <DrawerHeights space={space} onChange={set} />
        )}
        {space.kind === 'drawers' && !space.front && (
          <Toggle
            label={t('Top drawer is a fixed front (sink false front)')}
            checked={!!space.fixedTop}
            onChange={(v) =>
              set((s) => (s.kind === 'drawers' ? { ...s, fixedTop: v || undefined } : s))
            }
          />
        )}
        {space.kind === 'drawers' && (
          <Toggle
            label={t('Top drawer cut around a sink trap')}
            checked={!!space.uCut}
            onChange={(v) =>
              set((s) =>
                s.kind === 'drawers' ? { ...s, uCut: v ? { width: 250, depth: 200 } : null } : s,
              )
            }
          />
        )}
        {space.kind === 'drawers' && space.uCut && (
          <div className="dims2">
            <MmField
              label={t('Notch width')}
              value={space.uCut.width}
              min={50}
              max={1000}
              onChange={(v) =>
                set((s) =>
                  s.kind === 'drawers' && s.uCut ? { ...s, uCut: { ...s.uCut, width: v } } : s,
                )
              }
            />
            <MmField
              label={t('Notch depth')}
              value={space.uCut.depth}
              min={50}
              max={800}
              onChange={(v) =>
                set((s) =>
                  s.kind === 'drawers' && s.uCut ? { ...s, uCut: { ...s.uCut, depth: v } } : s,
                )
              }
              hint={t('Measure your trap and pipes')}
            />
          </div>
        )}
        {space.kind === 'hanging' && (
          <MmField
            label={t('Rail below top')}
            value={space.railDrop}
            min={0}
            max={500}
            step={10}
            onChange={(v) => set((s) => ({ ...s, railDrop: v }) as Space)}
          />
        )}
        {space.kind === 'empty' && <InfillEditor space={space} onChange={set} />}
        {space.kind === 'empty' && <ApplianceEditor space={space} onChange={set} />}
      </Section>
    );
  // The same order rule as the project panel (ADR-160): no card frames, Divide right under the title, Layouts folded.
  const title = placed(
    spacePlace(root, space.id),
    space.kind === 'split' ? t('Divided space') : spaceKindLabel(space),
  );
  return (
    <div className="inspector space-editor">
      <DrawerHead name={title}>
        <header className="insp-head">
          <div className="info-row">
            <h2>{title}</h2>
            <InfoTip label={t('About selecting')} align="start">
              {t(
                'A tap goes one space in. Ctrl or Cmd and a click jumps to the innermost space. Shift+Enter or Esc goes one level up.',
              )}
            </InfoTip>
            <button
              type="button"
              className={`btn outline sm pin-btn${pinned ? ' on' : ''}`}
              aria-pressed={pinned}
              onClick={() => (pinned ? unpin() : pin(space.id, designId))}
            >
              {t('Pin the drawer')}
            </button>
          </div>
          {pinned && <p className="pinned-note">{t('Pinned: {name}', { name: title })}</p>}
          <div className="enter-row">
            {space.kind === 'split' && enteredId !== space.id && (
              <button
                type="button"
                className="btn outline sm"
                onClick={() => {
                  enter(space.id, designId);
                }}
              >
                {t('Edit inside this space')}
              </button>
            )}
            <button type="button" className="btn outline sm" onClick={cycleFocus}>
              {t('Focus: {mode}', { mode: FOCUS_NAME[focusLook]() })}
            </button>
          </div>
          <EnteredStatus />
          {opening && (
            <p className="measure">
              {tNode('{w} wide × {h} high × {d} deep inside', {
                w: <span>{opening.box.w}</span>,
                h: <span>{opening.box.h}</span>,
                d: <span>{opening.box.d}</span>,
              })}
            </p>
          )}
        </header>
      </DrawerHead>

      {phone && contents}

      {sizingOpen && <SpaceSize space={space} parent={parent} onChange={set} onSelect={select} />}

      {/* In the drawer the tree closes every group, so a group's own block is always first (audit D15). */}
      {!groupsOn && <StructureTree />}

      {diags.length > 0 && (
        <ul className="inline-diags">
          {diags.map((d, i) => (
            <li key={i} className={`alert ${d.severity}`}>
              <Icon
                name={d.severity === 'error' ? 'alert-circle' : 'alert-triangle'}
                className="sm"
              />
              <span>{tr(d.message)}</span>
            </li>
          ))}
        </ul>
      )}

      {space.kind !== 'split' && (
        <Section title={t('Divide this space')} drawerGroup="divide">
          <div className="split-actions">
            <button type="button" className="btn outline" onClick={() => divide('x')}>
              {t('Side by side')}
            </button>
            <button type="button" className="btn outline" onClick={() => divide('y')}>
              {t('Stacked')}
            </button>
          </div>
        </Section>
      )}
      {space.kind === 'split' ? (
        <Section
          // Under Sizing it holds the part sizes only: its own title, unlike Divide's (audit D13).
          title={sizingOpen ? t('Part sizes') : t('Division')}
          drawerGroup={DIVISION_GROUPS}
        >
          <SplitEditor space={space} onChange={set} onSelect={select} />
        </Section>
      ) : (
        !phone && contents
      )}

      <Section
        title={t('Doors and handles')}
        drawerGroup="fronts"
        info={
          space.kind === 'drawers' &&
          space.front && (
            <InfoTip label={t('About drawers behind doors')} align="start">
              {t('Drawers behind doors are built as internal drawers without their own fronts.')}
            </InfoTip>
          )
        }
      >
        {behindDoors && !space.front && !space.handle ? (
          <>
            <p className="hint">
              {t(
                'This space is inside the doors of the space around it. Doors and handles go on the outside only.',
              )}
            </p>
            {/* One tap to the space that holds the doors (mobile review 2026-12-09, F2). */}
            {doorsHolder && (
              <button type="button" className="btn outline" onClick={() => select(doorsHolder.id)}>
                {t('Edit the doors around it')}
              </button>
            )}
          </>
        ) : (
          <>
            {behindDoors && (
              <p className="hint">
                {t('This space is inside other doors. Set its front and handles to None.')}
              </p>
            )}
            <FrontEditor space={space} onChange={set} />
            {runHandle && (space.front || (space.kind === 'drawers' && !behindDoors)) ? (
              <RunHandleNote handle={runHandle.handle} />
            ) : eachSection ? (
              // Each section has its own front: their handles are set here for all of them at once, read from the
              // first (flow cost audit 2026-12-08, P8); a section selected alone still sets its own.
              <HandleEditor
                space={eachSection}
                onChange={(fn) =>
                  set((s) =>
                    s.kind === 'split'
                      ? {
                          ...s,
                          children: s.children.map((c) =>
                            c.kind !== 'drawers' && c.front ? { ...c, handle: fn(c).handle } : c,
                          ),
                        }
                      : s,
                  )
                }
              />
            ) : space.front || space.handle || (space.kind === 'drawers' && !behindDoors) ? (
              <HandleEditor space={space} onChange={set} />
            ) : (
              <p className="hint">{t('Handles appear once there are doors or drawers.')}</p>
            )}
          </>
        )}
      </Section>

      <Group title={t('Layouts')} defaultOpen={false} drawerGroup="divide">
        <LayoutPicker space={space} onChange={set} />
      </Group>
      {groupsOn && isCabinetInterior && (
        <InGroup g="divide">
          <BaysGroup interior={space} onChange={(interior) => updateCabinet({ interior })} />
        </InGroup>
      )}
      {groupsOn && <StructureTree />}
    </div>
  );
}

/** The run handle's kind and hole spacing, read-only: the run sets them, the piece's own stay in its design (ADR-203). */
function RunHandleNote({ handle }: { handle: RunHandle['handle'] }) {
  const kind =
    handle.kind === 'bar' ? t('Bar') : handle.kind === 'knob' ? t('Knob') : t('Push to open');
  return (
    <div className="run-handle-note">
      <p className="hint">{t('Set by Handles for this run')}</p>
      <dl className="dims2">
        <div>
          <dt>{t('Handles')}</dt>
          <dd>{kind}</dd>
        </div>
        {handle.kind === 'bar' && (
          <div>
            <dt>{t('Hole centres')}</dt>
            <dd>{t('{n} mm', { n: handle.holeSpacing ?? 128 })}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function HandleEditor({
  space,
  onChange,
}: {
  space: Space;
  onChange: (fn: (s: Space) => Space) => void;
}) {
  const h = space.handle;
  const kind = h?.kind ?? 'none';
  const setH = (patch: Partial<Handle> | null) =>
    onChange((s) => ({
      ...s,
      handle: patch === null ? null : ({ kind: 'bar', ...(s.handle ?? {}), ...patch } as Handle),
    }));
  return (
    <>
      <Segmented<'none' | Handle['kind']>
        label={space.front ? t('Handles on the doors') : t('Handles on the drawers')}
        value={kind}
        options={[
          { value: 'none', label: t('None') },
          { value: 'bar', label: t('Bar') },
          { value: 'knob', label: t('Knob') },
          { value: 'push', label: t('Push to open') },
        ]}
        onChange={(v) => setH(v === 'none' ? null : { kind: v })}
      />
      {h && h.kind !== 'push' && (
        <div className="dims2">
          {h.kind === 'bar' && (
            <Select
              label={t('Hole centres')}
              value={String(h.holeSpacing ?? 128)}
              // The value the model uses is always an option, also when it is not in the list (ADR-256).
              options={[
                ...BAR_SPACINGS,
                ...(BAR_SPACINGS.includes(h.holeSpacing ?? 128) ? [] : [h.holeSpacing ?? 128]),
              ].map((v) => ({
                value: String(v),
                label: t('{n} mm', { n: v }),
              }))}
              onChange={(v) => setH({ holeSpacing: Number(v) })}
            />
          )}
          <Select<'top' | 'centre' | 'bottom'>
            label={t('Position')}
            value={h.position ?? defaultHandlePosition(space.front)}
            options={[
              { value: 'top', label: t('Near the top') },
              { value: 'centre', label: t('Middle') },
              { value: 'bottom', label: t('Near the bottom') },
            ]}
            onChange={(v) => setH({ position: v })}
          />
        </div>
      )}
    </>
  );
}

function DrawerHeights({
  space,
  onChange,
}: {
  space: Extract<Space, { kind: 'drawers' }>;
  onChange: (fn: (s: Space) => Space) => void;
}) {
  const panels = useDesign((s) => s.model.panels);
  const fronts = useMemo(
    () =>
      panels
        .filter((p) => p.nodeId === space.id && p.role === 'drawer-front')
        .sort((a, b) => b.box.y - a.box.y),
    [panels, space.id],
  );
  const custom = !!space.heights;
  const heights = space.heights ?? Array.from({ length: space.count }, () => fr());
  const setH = (i: number, z: SplitSize) =>
    onChange((s) =>
      s.kind === 'drawers' ? { ...s, heights: heights.map((h, j) => (j === i ? z : h)) } : s,
    );
  return (
    <>
      <Segmented<'equal' | 'custom'>
        label={t('Drawer heights')}
        info={
          custom && (
            <InfoTip label={t('About drawer heights')} align="start">
              {t(
                'Top to bottom. Heights are front heights; a share splits whatever the fixed drawers leave.',
              )}
            </InfoTip>
          )
        }
        value={custom ? 'custom' : 'equal'}
        options={[
          { value: 'equal', label: t('Equal') },
          { value: 'custom', label: t('Choose') },
        ]}
        onChange={(v) =>
          onChange((s) => {
            if (s.kind !== 'drawers') return s;
            if (v === 'equal') {
              const { heights: _drop, ...rest } = s;
              void _drop;
              return rest;
            }
            return { ...s, heights: Array.from({ length: s.count }, () => fr()) };
          })
        }
      />
      {custom && (
        <ul className="parts-sizes">
          {heights.map((z, i) => (
            <li key={i}>
              <span className="part-name static">{t('Drawer {n}', { n: i + 1 })}</span>
              <select
                aria-label={t('Drawer {n} sizing', { n: i + 1 })}
                value={z.mode}
                onChange={(e) =>
                  setH(
                    i,
                    e.target.value === 'mm'
                      ? { mode: 'mm', value: fronts[i]?.box.h ?? 150 }
                      : { mode: 'fr', value: 1 },
                  )
                }
              >
                <option value="fr">{t('Share')}</option>
                <option value="mm">{t('Fixed')}</option>
              </select>
              <SizeShareField
                label={
                  z.mode === 'mm'
                    ? t('Drawer {n} front height in mm', { n: i + 1 })
                    : t('Drawer {n} share', { n: i + 1 })
                }
                mode={z.mode}
                value={z.value}
                key={`${i}-${z.mode}`}
                onChange={(v) => setH(i, { mode: z.mode, value: v } as SplitSize)}
              />
              <span className="result">
                {fronts[i] ? t('{n} mm', { n: fronts[i].box.h }) : '—'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * A space's own size, in its drawer's Sizing group (ADR-313): the size row of its part in the split around it (a part's
 * size lives in its parent's Division), and its drawer heights. The same controls the Division block and Contents
 * show, editing the same values.
 */
function SpaceSize({
  space,
  parent,
  onChange,
  onSelect,
}: {
  space: Space;
  parent: Space | undefined;
  onChange: (fn: (s: Space) => Space) => void;
  onSelect: (id: Selection) => void;
}) {
  const update = useDesign((s) => s.updateSpace);
  const drawers = space.kind === 'drawers' && space.count > 1;
  const groupsOn = useGroupsOn();
  return (
    <Section title={t('Size of this space')}>
      {parent?.kind === 'split' ? (
        <SplitEditor
          space={parent}
          only={space.id}
          onChange={(fn) => update(parent.id, fn)}
          onSelect={onSelect}
        />
      ) : (
        <>
          <p className="hint">
            {t('This space fills the whole piece: change the size of the piece.')}
          </p>
          {/* In the drawer the piece's size is right here, not one selection away (drawer audit 2026-12-08, D12). */}
          {groupsOn ? (
            <WholePieceSize />
          ) : (
            <button type="button" className="btn outline sm" onClick={() => onSelect(null)}>
              {t('Select the whole piece')}
            </button>
          )}
        </>
      )}
      {drawers && <DrawerHeights space={space} onChange={onChange} />}
    </Section>
  );
}

function SplitEditor({
  space,
  onChange,
  onSelect,
  only,
}: {
  space: Extract<Space, { kind: 'split' }>;
  onChange: (fn: (s: Space) => Space) => void;
  onSelect: (id: string) => void;
  /** Only this part's size row (a space's own size in its drawer's Sizing group, ADR-313). */
  only?: string;
}) {
  const openings = useDesign((s) => s.model.spaces);
  // Drawer groups (ADR-313): the layout (direction, parts, stagger, remove) under Divide, the sizes under Sizing.
  const showLayout = useShowGroup('divide') && !only;
  const showSizes = useShowGroup('sizing') || !!only;
  // In a project (ADR-166): a fixed size can follow a variable; the ƒ button binds it.
  const project = useDesign((s) => s.project);
  const drillId = useDesign((s) => s.drillItemId);
  const drilled = project?.items.find((i) => i.id === drillId);
  const bound = (childId: string, i: number) =>
    project && drilled ? bindingHint(project, drilled, `split:${childId}:${i}`) : undefined;
  const setSize = (i: number, size: SplitSize) =>
    onChange((s) =>
      s.kind === 'split' ? { ...s, sizes: s.sizes.map((z, j) => (j === i ? size : z)) } : s,
    );
  const n = space.children.length;
  const setCount = async (k: number) => {
    // Fewer parts drop the last ones: asked first when one holds something (ADR-246).
    if (
      k < space.children.length &&
      space.children.slice(k).some(holdsSomething) &&
      !(await askConfirm(t('Remove the last parts and what is in them?'), {
        confirmLabel: t('Remove'),
        danger: true,
        cancelFirst: true,
      }))
    )
      return;
    onChange((s) => {
      if (s.kind !== 'split') return s;
      if (k > s.children.length) {
        const extra = splitSpace(
          { id: 'tmp', kind: 'shelves', count: 2 },
          s.axis,
          k - s.children.length + 1,
        );
        const add = extra.kind === 'split' ? extra.children.slice(1) : [];
        return {
          ...s,
          children: [...s.children, ...add],
          sizes: [...s.sizes, ...add.map(() => ({ mode: 'fr', value: 1 }) as SplitSize)],
        };
      }
      return { ...s, children: s.children.slice(0, k), sizes: s.sizes.slice(0, k) };
    });
  };
  const across = space.axis === 'x';
  const middle = (i: number) => (n > 3 ? t('Middle {n}', { n: i }) : t('Middle'));
  const names = across
    ? (i: number) =>
        n === 2
          ? [t('Left'), t('Right')][i]
          : i === 0
            ? t('Left')
            : i === n - 1
              ? t('Right')
              : middle(i)
    : (i: number) =>
        n === 2
          ? [t('Top'), t('Bottom')][i]
          : i === 0
            ? t('Top')
            : i === n - 1
              ? t('Bottom')
              : middle(i);
  return (
    <>
      {showLayout && (
        <>
          <Segmented<'x' | 'y'>
            label={t('Direction')}
            value={space.axis}
            options={[
              { value: 'x', label: t('Side by side') },
              { value: 'y', label: t('Stacked') },
            ]}
            onChange={(a) => onChange((s) => (s.kind === 'split' ? { ...s, axis: a } : s))}
          />
          <Counter
            label={t('Parts@@split')}
            value={n}
            min={2}
            max={MAX_SPLIT_PARTS}
            onChange={(k) => void setCount(k)}
          />
        </>
      )}
      {showSizes && (
        <div className="field">
          <span className="field-label">
            {only
              ? across
                ? t('Width of this space')
                : t('Height of this space')
              : across
                ? t('Width of each part')
                : t('Height of each part')}
          </span>
          <ul className="parts-sizes">
            {space.children.map((c, i) => {
              if (only && c.id !== only) return null;
              const z = space.sizes[i];
              const actual = openings.find((o) => o.nodeId === c.id)?.box;
              // The selected part's own size, typed in mm like the piece's: it becomes a Fixed size on the split
              // around it (flow cost audit 2026-12-08, P7). Share stays in the Division block.
              if (only)
                return (
                  <li key={c.id} data-part-id={c.id}>
                    <MmField
                      label={across ? t('Width') : t('Height')}
                      value={
                        actual ? (across ? actual.w : actual.h) : z.mode === 'mm' ? z.value : 0
                      }
                      min={1}
                      max={POSITION_MAX}
                      disabled={!!bound(c.id, i)}
                      hint={bound(c.id, i)}
                      onChange={(v) => setSize(i, { mode: 'mm', value: v })}
                    />
                    {drilled && <BindButton itemId={drilled.id} target={`split:${c.id}:${i}`} />}
                  </li>
                );
              return (
                // data-part-id: a size tag on the drawing focuses this part's size (ADR-284).
                <li key={c.id} data-part-id={c.id}>
                  <button type="button" className="part-name" onClick={() => onSelect(c.id)}>
                    {names(i)}
                  </button>
                  <select
                    aria-label={t('{name} sizing', { name: names(i) })}
                    value={z.mode}
                    onChange={(e) =>
                      setSize(
                        i,
                        e.target.value === 'mm'
                          ? {
                              mode: 'mm',
                              value: actual ? (space.axis === 'x' ? actual.w : actual.h) : 300,
                            }
                          : { mode: 'fr', value: 1 },
                      )
                    }
                  >
                    <option value="fr">{t('Share')}</option>
                    <option value="mm">{t('Fixed')}</option>
                  </select>
                  <SizeShareField
                    label={
                      z.mode === 'mm'
                        ? across
                          ? t('{name} width in mm', { name: names(i) })
                          : t('{name} height in mm', { name: names(i) })
                        : t('{name} share', { name: names(i) })
                    }
                    mode={z.mode}
                    value={z.value}
                    key={`${c.id}-${z.mode}`}
                    disabled={z.mode === 'mm' && !!bound(c.id, i)}
                    title={bound(c.id, i)}
                    onChange={(v) => setSize(i, { mode: z.mode, value: v } as SplitSize)}
                  />
                  <span className="result">
                    {actual ? t('{n} mm', { n: space.axis === 'x' ? actual.w : actual.h }) : '—'}
                  </span>
                  {drilled && <BindButton itemId={drilled.id} target={`split:${c.id}:${i}`} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {showLayout && space.axis === 'y' && <StaggerEditor space={space} onChange={onChange} />}
      {showLayout && (
        <button
          type="button"
          className="danger-link"
          onClick={async () => {
            // One space again with the first part's contents (ADR-246); the other parts' contents go, asked first.
            if (
              space.children.slice(1).some(holdsSomething) &&
              !(await askConfirm(
                t('Remove the dividers? Only the first part keeps what is in it.'),
                {
                  confirmLabel: t('Remove'),
                  danger: true,
                  cancelFirst: true,
                },
              ))
            )
              return;
            onChange(unsplit);
          }}
        >
          {t('Remove dividers')}
        </button>
      )}
    </>
  );
}

/**
 * Staggered rows (ADR-282): each row of a stacked split divided with spans of three widths, the dividers of
 * neighbouring rows not lining up. The rows are written by the store from the rule; a row kept by hand is left alone.
 */
function StaggerEditor({
  space,
  onChange,
}: {
  space: Extract<Space, { kind: 'split' }>;
  onChange: (fn: (s: Space) => Space) => void;
}) {
  const rule = space.stagger;
  const setRule = (patch: Partial<StaggerRule> | null) =>
    onChange((s) => {
      if (s.kind !== 'split') return s;
      if (!patch) {
        const { stagger: _off, ...rest } = s;
        void _off;
        return rest;
      }
      return {
        ...s,
        stagger: {
          widths: [...DEFAULT_STAGGER_WIDTHS],
          seed: newSeed(),
          ...s.stagger,
          ...patch,
        },
      };
    });
  if (!rule)
    return (
      <div className="field">
        <button type="button" className="btn outline" onClick={() => setRule({})}>
          {t('Stagger the rows')}
        </button>
      </div>
    );
  const kept = rule.kept ?? [];
  const setWidth = (i: number, v: number) =>
    setRule({ widths: rule.widths.map((w, j) => (j === i ? v : w)) as StaggerRule['widths'] });
  return (
    <Group title={t('Staggered rows')}>
      {rule.widths.map((w, i) => (
        <MmField
          key={i}
          label={t('Span width {n}', { n: i + 1 })}
          value={w}
          min={50}
          max={2000}
          onChange={(v) => setWidth(i, v)}
        />
      ))}
      <button type="button" className="btn" onClick={() => setRule({ seed: newSeed() })}>
        {t('Randomize')}
      </button>
      {space.children.map((c, i) => (
        <Toggle
          key={c.id}
          label={t('Row {n}: set by hand', { n: i + 1 })}
          checked={kept.includes(i)}
          onChange={(on) =>
            setRule({
              kept: on ? [...kept, i].sort((a, b) => a - b) : kept.filter((k) => k !== i),
            })
          }
        />
      ))}
      <button type="button" className="danger-link" onClick={() => setRule(null)}>
        {t('Stop staggering')}
      </button>
    </Group>
  );
}

/**
 * The whole piece's size in the Settings editors: in the drawer's Construction group it is left out, since Sizing holds
 * it (ADR-313).
 */
function PieceDims({ children }: { children: ReactNode }) {
  return useGroupsOn() ? null : <div className="dims3">{children}</div>;
}

/** A piece given a back loses its rear infill panels (ADR-293): the edit runs, then a notice says so, with Undo. */
const sayRearRemoved =
  <T,>(update: (patch: T) => void) =>
  (patch: T) => {
    const rear = () => hasRearInfill(useDesign.getState().design.product.params);
    const had = rear();
    update(patch);
    if (!had || rear()) return;
    useUi.getState().setNotice({
      ok: true,
      text: t('The closed panels on the rear were removed: the piece now has a back.'),
      undo: () => {
        const st = useDesign.getState();
        if (st.project && !st.editingItemId) st.undoProject();
        else st.undo();
      },
    });
  };

function CabinetEditor({ p, materials }: { p: CabinetParams; materials: Material[] }) {
  const set = sayRearRemoved(useDesign((s) => s.updateCabinet));
  // The gap a wall-hung back is set in by (ADR-318): the piece's list's, the project's, else 18 mm.
  const railGap = useDesign((s) => pieceRailGap(s.project, s.editingItemId ?? s.selectedItemId));
  const constructionLock = usePieceLockHint('construction');
  const buildTitle = useBuildTitle();
  // Bound to the piece's own variable (ADR-210): the field is off and says what it follows.
  const mountBound = useDesign((s) => designBindingHint(s.design, 'mountHeight'));
  const select = useDesign((s) => s.select);
  const inside = insideSummary([p.interior]);
  const steps: Step[] = [
    { id: 'size', label: t('Size'), meta: `${p.width}×${p.height}×${p.depth}`, done: true },
    {
      id: 'inside',
      label: t('Inside'),
      meta: inside,
      done: inside !== t('Empty'),
      tone: inside === t('Empty') ? 'warn' : undefined,
    },
    { id: 'build', label: t('Build'), meta: FRONT_LABEL[p.frontStyle ?? 'overlay'], done: true },
    { id: 'boards', label: t('Boards'), meta: matName(materials, p.bodyMaterialId), done: true },
  ];
  return (
    <div className="inspector">
      <EditorRail steps={steps} inside={() => select(p.interior.id)} />
      <header className="insp-head">
        <div className="info-row">
          <h3>{t('Whole cabinet')}</h3>
          <InfoTip label={t('About the whole cabinet')} align="start">
            {t('Sizes, construction and boards. Fill or divide the spaces under Compose.')}
          </InfoTip>
        </div>
      </header>
      <PieceInfo />
      <PieceDims>
        <DimensionField
          axis="width"
          label={t('Width')}
          value={p.width}
          min={100}
          max={4000}
          onChange={(v) => set({ width: v })}
        />
        <DimensionField
          axis="height"
          label={t('Height')}
          value={p.height}
          min={100}
          max={3000}
          onChange={(v) => set({ height: v })}
        />
        <DimensionField
          axis="depth"
          label={t('Depth')}
          value={p.depth}
          min={100}
          max={1200}
          onChange={(v) => set({ depth: v })}
        />
      </PieceDims>
      {/* The drawer's summary has "Edit the interior" already (D8). */}
      <SizeOutsideGroups>
        <button type="button" className="link" onClick={() => select(p.interior.id)}>
          {t('Edit the interior')}
        </button>
      </SizeOutsideGroups>
      {/* In the drawer the bays sit under the interior's Divide group (D10). */}
      <SizeOutsideGroups>
        <BaysGroup interior={p.interior} onChange={(interior) => set({ interior })} />
      </SizeOutsideGroups>
      <Segmented<'floor' | 'wall'>
        label={t('Stands on')}
        value={p.mount ?? 'floor'}
        options={[
          { value: 'floor', label: t('The floor') },
          { value: 'wall', label: t('Wall brackets') },
        ]}
        onChange={(v) =>
          // Wall brackets hang the piece on the rail with its back set in by the rail gap (ADR-318).
          set(
            v === 'wall'
              ? {
                  mount: v,
                  mountHeight: p.mountHeight ?? DEFAULT_MOUNT_HEIGHT,
                  back: 'inset',
                  backInset: railGap,
                }
              : { mount: v },
          )
        }
      />
      {p.mount === 'wall' && (
        <MmField
          label={t('Underside above the floor')}
          value={p.mountHeight ?? DEFAULT_MOUNT_HEIGHT}
          min={0}
          max={2500}
          onChange={(v) => set({ mountHeight: v })}
          disabled={!!mountBound}
          hint={
            mountBound ??
            t(
              'Position only; the back is set in by the rail gap, and brackets and a rail are added to the hardware list.',
            )
          }
          trailing={<DesignBindButton target="mountHeight" />}
        />
      )}
      <Group title={buildTitle} id="g-build" locked={constructionLock}>
        {p.topKind !== 'none' && (
          <Segmented
            label={t('Top@@panel')}
            value={p.top}
            options={[
              { value: 'over', label: t('On the sides') },
              { value: 'between', label: t('Between sides') },
            ]}
            onChange={(v) => set({ top: v })}
          />
        )}
        <Segmented<'panel' | 'rails' | 'none'>
          label={t('Top made of')}
          value={p.topKind ?? 'panel'}
          options={[
            { value: 'panel', label: t('A full panel') },
            { value: 'rails', label: t('Two rails') },
            // No top under a separate worktop (ADR-321): the sides run the full height.
            { value: 'none', label: t('None') },
          ]}
          // Two rails take a single top (user 2026-11-10, ADR-254): a doubled one becomes single in the same step.
          onChange={(v) =>
            set(
              v !== 'panel' && (p.topLayers ?? 1) > 1
                ? { topKind: v, topLayers: 1 }
                : { topKind: v },
            )
          }
        />
        {(p.topKind ?? 'panel') === 'panel' && (
          <Segmented<1 | 2>
            label={t('Top layers')}
            value={p.topLayers ?? 1}
            options={[
              { value: 1, label: t('Single') },
              {
                value: 2,
                label: t('Doubled'),
                title: t('Two panels glued, the second under the top'),
              },
            ]}
            onChange={(v) => set({ topLayers: v })}
          />
        )}
        {p.topKind === 'rails' && (
          <MmField
            label={t('Rail depth')}
            value={p.railDepth ?? 100}
            min={30}
            max={300}
            step={5}
            onChange={(v) => set({ railDepth: v })}
            hint={t('Under a worktop or a sink.')}
          />
        )}
        <Segmented<'between' | 'under' | 'none'>
          label={t('Bottom')}
          value={p.bottom ?? 'between'}
          options={[
            { value: 'between', label: t('Between sides') },
            { value: 'under', label: t('Under the sides') },
            { value: 'none', label: t('None') },
          ]}
          onChange={(v) => set({ bottom: v })}
        />
        <Segmented<CabinetParams['back'] | 'both'>
          label={t('Back@@panel')}
          value={p.twoFaced ? 'both' : p.back}
          options={[
            { value: 'applied', label: t('Nailed on') },
            { value: 'inset', label: t('Set in') },
            { value: 'none', label: t('None') },
            {
              value: 'both',
              label: t('Open both sides'),
              title: t('No back; rear edges banded too, for a room divider'),
            },
          ]}
          onChange={(v) =>
            set(v === 'both' ? { back: 'none', twoFaced: true } : { back: v, twoFaced: undefined })
          }
        />
        {p.back === 'inset' && (
          <MmField
            label={t('Back set in from rear')}
            value={p.backInset}
            min={0}
            max={100}
            step={1}
            onChange={(v) => set({ backInset: v })}
          />
        )}
        {p.mount !== 'wall' && (
          <MmField
            label={t('Plinth height')}
            value={p.plinthHeight}
            min={0}
            max={250}
            onChange={(v) => set({ plinthHeight: v })}
            hint={t('0 for no plinth')}
          />
        )}
        {p.mount !== 'wall' && p.plinthHeight > 0 && (
          <MmField
            label={t('Plinth set back')}
            value={p.plinthSetback}
            min={0}
            max={200}
            step={5}
            onChange={(v) => set({ plinthSetback: v })}
          />
        )}
        <Segmented<FrontStyle>
          label={t('Doors and drawer fronts')}
          value={p.frontStyle ?? 'overlay'}
          options={[
            { value: 'overlay', label: t('Overlay') },
            { value: 'half', label: t('Half overlay') },
            { value: 'inset', label: t('Inset') },
          ]}
          onChange={(v) => set({ frontStyle: v })}
        />
        <MmField
          label={
            (p.frontStyle ?? 'overlay') === 'inset'
              ? t('Gap around fronts')
              : t('Gap between fronts')
          }
          value={p.frontGap}
          min={0}
          max={10}
          step={1}
          onChange={(v) => set({ frontGap: v })}
        />
        <MmField
          label={t('Shelf set back')}
          value={p.shelfSetback}
          min={0}
          max={100}
          step={5}
          onChange={(v) => set({ shelfSetback: v })}
        />
        <div className="dims2">
          <MmField
            label={t('Adjustable shelf gap, each side')}
            value={p.shelfClearance ?? 1}
            min={0}
            max={5}
            step={1}
            onChange={(v) => set({ shelfClearance: v })}
          />
          <MmField
            label={t('Pin rows from edges')}
            value={p.pinRowSetback ?? 37}
            min={20}
            max={100}
            step={1}
            onChange={(v) => set({ pinRowSetback: v })}
          />
        </div>
      </Group>
      <DrawerSettingsGroup value={p.drawers} onChange={(d) => set({ drawers: d })} />
      <ChecksGroup />
    </div>
  );
}

function DrawerSettingsGroup({
  value: d,
  onChange,
}: {
  value: CabinetParams['drawers'];
  onChange: (v: CabinetParams['drawers']) => void;
}) {
  return (
    <Group title={t('Drawers and runners')} defaultOpen={false} id="g-drawers">
      <MmField
        label={t('Runner clearance each side')}
        value={d.sideClearance}
        min={0}
        max={40}
        step={1}
        onChange={(v) => onChange({ ...d, sideClearance: v })}
        hint={t("Check your runner's datasheet; 12.5–13 mm is common for side-mount runners.")}
      />
      <MmField
        label={t('Height clearance')}
        value={d.verticalClearance}
        min={0}
        max={100}
        step={1}
        onChange={(v) => onChange({ ...d, verticalClearance: v })}
      />
      <MmField
        label={t('Space behind runner')}
        value={d.rearClearance}
        min={0}
        max={100}
        step={1}
        onChange={(v) => onChange({ ...d, rearClearance: v })}
      />
      <Toggle
        label={t('Box has an inner front')}
        checked={d.innerFront !== false}
        onChange={(v) => onChange({ ...d, innerFront: v ? undefined : false })}
        info={
          <InfoTip label={t('About the inner front')} align="start">
            {t('Off: the drawer front closes the box, as on many flat-pack drawers.')}
          </InfoTip>
        }
      />
      <RunnerLengths
        lengths={d.runnerLengths}
        onChange={(runnerLengths) => onChange({ ...d, runnerLengths })}
      />
    </Group>
  );
}

/**
 * Runner lengths you can buy: saved only when every entry is a positive whole number; otherwise the text stays, marked,
 * with the reason (ADR-254, ADR-008: nothing is dropped without a word).
 */
function RunnerLengths({
  lengths,
  onChange,
}: {
  lengths: readonly number[];
  onChange: (v: number[]) => void;
}) {
  const [text, setText] = useState(lengths.join(', '));
  const [seen, setSeen] = useState(lengths.join(','));
  if (seen !== lengths.join(',')) {
    setSeen(lengths.join(','));
    setText(lengths.join(', '));
  }
  const parts = text.split(/[,\s]+/).filter(Boolean);
  const valid = parts.length > 0 && parts.every((x) => /^\d+$/.test(x) && Number(x) > 0);
  return (
    <div className="field">
      <div className="label-row">
        <label htmlFor="runner-lengths">{t('Runner lengths you can buy')}</label>
        <InfoTip label={t('About runner lengths')} align="start">
          {t('The longest one that fits the depth is chosen.')}
        </InfoTip>
      </div>
      <input
        id="runner-lengths"
        value={text}
        aria-invalid={!valid || undefined}
        aria-describedby={!valid ? 'runner-lengths-err' : undefined}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setText(lengths.join(', '));
        }}
        onBlur={() => {
          if (!valid) return;
          const v = [...new Set(parts.map(Number))].sort((a, b) => a - b);
          if (v.join(',') !== lengths.join(',')) onChange(v);
        }}
      />
      {!valid && (
        <p className="field-error" id="runner-lengths-err">
          {t('Whole numbers in mm, separated by commas. Not saved until they are.')}
        </p>
      )}
    </div>
  );
}

/** A loose panel's name: an empty name is said and not saved (ADR-254); Escape restores the saved one. */
function LoosePanelName({
  id,
  name,
  onChange,
}: {
  id: string;
  name: string;
  onChange: (v: string) => void;
}) {
  const [text, setText] = useState(name);
  const [seen, setSeen] = useState(name);
  if (seen !== name) {
    setSeen(name);
    setText(name);
  }
  const empty = !text.trim();
  return (
    <div className="field">
      <label htmlFor={id}>{t('Name')}</label>
      <input
        id={id}
        className="mat-name"
        value={text}
        maxLength={200}
        aria-invalid={empty || undefined}
        aria-describedby={empty ? `${id}-err` : undefined}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setText(name);
        }}
        onBlur={() => {
          const v = text.trim();
          if (v && v !== name) onChange(v);
        }}
      />
      {empty && (
        <p className="field-error" id={`${id}-err`}>
          {t('Enter a name. Not saved until there is one.')}
        </p>
      )}
    </div>
  );
}

function CornerEditor({ p, materials }: { p: CornerParams; materials: Material[] }) {
  const set = sayRearRemoved(useDesign((s) => s.updateCorner));
  // The gap a wall-hung back is set in by (ADR-318): the piece's list's, the project's, else 18 mm.
  const railGap = useDesign((s) => pieceRailGap(s.project, s.editingItemId ?? s.selectedItemId));
  const constructionLock = usePieceLockHint('construction');
  const buildTitle = useBuildTitle();
  const select = useDesign((s) => s.select);
  const blind = p.variant === 'blind',
    diagonal = p.variant === 'diagonal';
  const inside = insideSummary(blind || diagonal ? [p.interior] : [p.interior, p.wingInterior]);
  const steps: Step[] = [
    { id: 'size', label: t('Size'), meta: `${p.width}×${p.height}×${p.depth}`, done: true },
    {
      id: 'inside',
      label: t('Inside'),
      meta: inside,
      done: inside !== t('Empty'),
      tone: inside === t('Empty') ? 'warn' : undefined,
    },
    {
      id: 'build',
      label: t('Build'),
      meta: blind ? t('Blind corner') : diagonal ? t('Diagonal') : t('L-shaped'),
      done: true,
    },
    { id: 'boards', label: t('Boards'), meta: matName(materials, p.bodyMaterialId), done: true },
  ];
  return (
    <div className="inspector">
      <EditorRail steps={steps} inside={() => select(p.interior.id)} />
      <header className="insp-head">
        <div className="info-row">
          <h3>{t('Corner unit')}</h3>
          <InfoTip label={t('About the corner unit')} align="start">
            {blind
              ? t('A blind section the neighbouring cabinet covers, joined to a normal cabinet.')
              : diagonal
                ? t(
                    'Five-sided: the same width along both walls, a return at each end and the door across the diagonal at 45°. Bottom, top and shelves are cut to a template.',
                  )
                : t(
                    'Two wings open to each other at the corner, with a folding door pair. The front view shows the back-wall wing.',
                  )}
          </InfoTip>
        </div>
      </header>
      <PieceInfo />
      <Segmented<CornerParams['variant']>
        label={t('Type')}
        value={p.variant}
        options={[
          { value: 'blind', label: t('Blind corner') },
          { value: 'l-shape', label: t('L-shaped') },
          { value: 'diagonal', label: t('Diagonal') },
        ]}
        onChange={async (v) => {
          // A diagonal holds shelves only: replacing other contents asks first (ADR-254, as ADR-246).
          if (
            v === 'diagonal' &&
            p.interior.kind !== 'shelves' &&
            !(await askConfirm(
              t(
                'A diagonal corner holds shelves only. Replace what is inside with one shelf and a door?',
              ),
              { confirmLabel: t('Replace'), danger: true, cancelFirst: true },
            ))
          )
            return;
          set(
            v === 'diagonal' && p.interior.kind !== 'shelves'
              ? {
                  variant: v,
                  interior: {
                    id: p.interior.id,
                    kind: 'shelves',
                    count: 1,
                    front: { kind: 'doors', count: 1 },
                  },
                }
              : { variant: v },
          );
        }}
      />
      <Segmented<'left' | 'right'>
        label={t('Corner on the')}
        value={p.side}
        options={[
          { value: 'left', label: t('Left') },
          { value: 'right', label: t('Right') },
        ]}
        onChange={(v) => set({ side: v })}
      />
      <PieceDims>
        <DimensionField
          axis="width"
          label={blind ? t('Width') : diagonal ? t('Along each wall') : t('Back wing')}
          value={p.width}
          min={300}
          max={3000}
          onChange={(v) => set({ width: v })}
        />
        <DimensionField
          axis="height"
          label={t('Height')}
          value={p.height}
          min={300}
          max={2500}
          onChange={(v) => set({ height: v })}
        />
        <DimensionField
          axis="depth"
          label={t('Depth')}
          value={p.depth}
          min={200}
          max={900}
          onChange={(v) => set({ depth: v })}
        />
      </PieceDims>
      {diagonal ? null : blind ? (
        <MmField
          label={t('Blind section')}
          value={p.blindWidth}
          min={100}
          max={1500}
          onChange={(v) => set({ blindWidth: v })}
          hint={t("About the neighbour's depth + 50 mm ({n}) keeps doors and handles clear.", {
            n: p.depth + 50,
          })}
        />
      ) : (
        <MmField
          label={t('Side wing (incl. corner)')}
          value={p.wingWidth}
          min={300}
          max={3000}
          onChange={(v) => set({ wingWidth: v })}
        />
      )}
      {/* The drawer's summary has "Edit the …" rows for each wing already (D8). */}
      <SizeOutsideGroups>
        <div className="field">
          <span className="field-label">{t('Inside')}</span>
          <div className="split-actions">
            <button type="button" className="btn outline" onClick={() => select(p.interior.id)}>
              {blind
                ? t('Edit usable section')
                : diagonal
                  ? t('Edit shelves and doors')
                  : t('Edit back-wall wing')}
            </button>
            {!blind && !diagonal && (
              <button
                type="button"
                className="btn outline"
                onClick={() => select(p.wingInterior.id)}
              >
                {t('Edit side-wall wing')}
              </button>
            )}
          </div>
        </div>
      </SizeOutsideGroups>
      <Segmented<'floor' | 'wall'>
        label={t('Stands on')}
        value={p.mount ?? 'floor'}
        options={[
          { value: 'floor', label: t('The floor') },
          { value: 'wall', label: t('Wall brackets') },
        ]}
        onChange={(v) =>
          // Wall brackets hang the piece on the rail with its back set in by the rail gap (ADR-318).
          set(
            v === 'wall'
              ? {
                  mount: v,
                  mountHeight: p.mountHeight ?? DEFAULT_MOUNT_HEIGHT,
                  back: 'inset',
                  backInset: railGap,
                }
              : { mount: v },
          )
        }
      />
      {p.mount === 'wall' && (
        <MmField
          label={t('Underside above the floor')}
          value={p.mountHeight ?? DEFAULT_MOUNT_HEIGHT}
          min={0}
          max={2500}
          onChange={(v) => set({ mountHeight: v })}
          hint={t(
            'Position only; the back is set in by the rail gap and the hardware list asks you to choose the hanging brackets.',
          )}
        />
      )}
      <Group title={buildTitle} id="g-build" locked={constructionLock}>
        <Segmented
          label={t('Top@@panel')}
          value={p.top}
          options={[
            { value: 'over', label: t('On the sides') },
            { value: 'between', label: t('Between sides') },
          ]}
          onChange={(v) => set({ top: v })}
        />
        <Segmented<1 | 2>
          label={t('Top layers')}
          value={p.topLayers ?? 1}
          options={[
            { value: 1, label: t('Single') },
            {
              value: 2,
              label: t('Doubled'),
              title: t('Two panels glued, the second under the top'),
            },
          ]}
          onChange={(v) => set({ topLayers: v })}
        />
        <Segmented
          label={t('Back@@panel')}
          value={p.back}
          options={[
            { value: 'applied', label: t('Nailed on') },
            { value: 'inset', label: t('Set in') },
            { value: 'none', label: t('None') },
          ]}
          onChange={(v) => set({ back: v })}
        />
        {p.mount !== 'wall' && (
          <MmField
            label={t('Plinth height')}
            value={p.plinthHeight}
            min={0}
            max={250}
            onChange={(v) => set({ plinthHeight: v })}
            hint={t('0 for no plinth')}
          />
        )}
        <MmField
          label={t('Gap between fronts')}
          value={p.frontGap}
          min={0}
          max={10}
          step={1}
          onChange={(v) => set({ frontGap: v })}
        />
      </Group>
      <ChecksGroup />
    </div>
  );
}

/** Panel set (ADR-041): a list of cut sizes. No assembly, so no inside and no construction choices. */
/**
 * Loose panels' sizes in the drawer's Sizing group (drawer audit 2026-12-08, D3): each panel's length, width and
 * quantity, which Construction held alone before.
 */
function PanelSizes({ p }: { p: PanelSetParams }) {
  const set = useDesign((s) => s.updatePanelSet);
  const change = (id: string, patch: Partial<LoosePanel>) =>
    set({ panels: p.panels.map((lp) => (lp.id === id ? { ...lp, ...patch } : lp)) });
  return (
    <>
      {p.panels.map((lp) => (
        <section key={lp.id} className="section" aria-label={lp.name || t('Panel')}>
          <div className="card-title">
            <span>{lp.name || t('Panel')}</span>
          </div>
          <div className="dims3">
            <MmField
              label={t('Length')}
              value={lp.length}
              min={1}
              max={5000}
              step={1}
              onChange={(v) => change(lp.id, { length: v })}
            />
            <MmField
              label={t('Width')}
              value={lp.width}
              min={1}
              max={3000}
              step={1}
              onChange={(v) => change(lp.id, { width: v })}
            />
            <Counter
              label={t('Quantity')}
              value={lp.quantity}
              min={1}
              max={MAX_LOOSE}
              onChange={(v) => change(lp.id, { quantity: v })}
            />
          </div>
        </section>
      ))}
    </>
  );
}

function PanelSetEditor({ p, materials }: { p: PanelSetParams; materials: Material[] }) {
  const set = useDesign((s) => s.updatePanelSet);
  const setBoard = useDesign((s) => s.setLoosePanelBoard);
  // Each part's board: the project's (or this piece's) boards, then the decor list (ADR-164).
  const project = useDesign((s) => s.project);
  const design = useDesign((s) => s.design);
  const [decors, setDecors] = useState<Decor[]>([]);
  useEffect(() => {
    listDecors()
      .then(setDecors)
      .catch(() => setDecors([]));
  }, []);
  const choices = useMemo(
    () => boardChoices(project, design, decors).filter((c) => c.board.stock !== 'solid'),
    [project, design, decors],
  );
  const keyOf = (id: string) => {
    const m = materials.find((x) => x.id === id);
    return m ? materialKey(m) : '';
  };
  const count = p.panels.reduce((n, lp) => n + lp.quantity, 0);
  const steps: Step[] = [
    {
      id: 'size',
      label: t('Panels'),
      meta: t('{n|# part|# parts}', { n: count }),
      done: count > 0,
      tone: count ? undefined : 'error',
    },
  ];
  const change = (id: string, patch: Partial<LoosePanel>) =>
    set({ panels: p.panels.map((lp) => (lp.id === id ? { ...lp, ...patch } : lp)) });
  const add = () =>
    set({
      panels: [
        ...p.panels,
        {
          id: newId(),
          name: `Panel ${p.panels.length + 1}`,
          length: 600,
          width: 300,
          materialId: p.panels.at(-1)?.materialId ?? materials[0].id,
          quantity: 1,
        },
      ],
    });
  return (
    <div className="inspector">
      <EditorRail steps={steps} />
      <header className="insp-head">
        <div className="info-row">
          <h3>{t('Loose panels')}</h3>
          <InfoTip label={t('About loose panels')} align="start">
            {t(
              'Parts known by their cut sizes. They go to the cut list and sheets. Parts with a known place are built where they sit; the rest lie in a pile beside them.',
            )}
          </InfoTip>
        </div>
        {p.note && <p className="hint">{p.note}</p>}
      </header>
      {p.panels.map((lp) => (
        <Group
          key={lp.id}
          title={`${lp.name || t('Panel')} — ${lp.length} × ${lp.width}${lp.quantity > 1 ? ` ×${lp.quantity}` : ''}`}
          defaultOpen={false}
        >
          <LoosePanelName
            id={`name-${lp.id}`}
            name={lp.name}
            onChange={(name) => change(lp.id, { name })}
          />
          <PieceDims>
            <MmField
              label={t('Length')}
              value={lp.length}
              min={1}
              max={5000}
              step={1}
              onChange={(v) => change(lp.id, { length: v })}
            />
            <MmField
              label={t('Width')}
              value={lp.width}
              min={1}
              max={3000}
              step={1}
              onChange={(v) => change(lp.id, { width: v })}
            />
            <Counter
              label={t('Quantity')}
              value={lp.quantity}
              min={1}
              max={MAX_LOOSE}
              onChange={(v) => change(lp.id, { quantity: v })}
            />
          </PieceDims>
          <Select
            label={t('Board')}
            value={keyOf(lp.materialId)}
            options={choices.map((c) => ({ value: c.key, label: c.label }))}
            onChange={(v) => {
              const c = choices.find((x) => x.key === v);
              if (c) setBoard(lp.id, c.board);
            }}
          />
          <Toggle
            label={t('Placed in the assembly')}
            checked={!!lp.place}
            onChange={(on) =>
              change(
                lp.id,
                on
                  ? { place: { x: 0, y: 0, z: 0, lie: 'flat-x' }, quantity: 1 }
                  : { place: undefined },
              )
            }
          />
          {lp.place && (
            <>
              <Select
                label={t('Lies')}
                value={lp.place.lie}
                options={LIE_OPTIONS}
                onChange={(v) => change(lp.id, { place: { ...lp.place!, lie: v } })}
              />
              <div className="dims3">
                <MmField
                  label={t('x (from left)')}
                  value={lp.place.x}
                  min={0}
                  max={POSITION_MAX}
                  step={1}
                  onChange={(v) => change(lp.id, { place: { ...lp.place!, x: v } })}
                />
                <MmField
                  label={t('y (from floor)')}
                  value={lp.place.y}
                  min={0}
                  max={POSITION_MAX}
                  step={1}
                  onChange={(v) => change(lp.id, { place: { ...lp.place!, y: v } })}
                />
                <MmField
                  label={t('z (from back)')}
                  value={lp.place.z}
                  min={0}
                  max={POSITION_MAX}
                  step={1}
                  onChange={(v) => change(lp.id, { place: { ...lp.place!, z: v } })}
                />
              </div>
            </>
          )}
          <button
            type="button"
            className="btn outline"
            disabled={p.panels.length < 2}
            onClick={() =>
              set({
                panels: p.panels.filter((x) => x.id !== lp.id),
                joints: (p.joints ?? []).filter((j) => j.a !== lp.id && j.b !== lp.id),
              })
            }
          >
            {t('Remove panel')}
          </button>
        </Group>
      ))}
      <button
        type="button"
        className="btn outline"
        disabled={p.panels.length >= MAX_LOOSE}
        onClick={add}
      >
        {t('Add panel')}
      </button>
      <JointsEditor p={p} />
    </div>
  );
}

const LIE_OPTIONS: { value: PanelLie; label: string }[] = [
  { value: 'flat-x', label: t('Flat, length left to right') },
  { value: 'flat-z', label: t('Flat, length front to back') },
  { value: 'edge-x', label: t('On edge, length left to right') },
  { value: 'edge-z', label: t('On edge, length front to back') },
  { value: 'up-x', label: t('Upright, facing the front') },
  { value: 'up-z', label: t('Upright, facing the side') },
];

/** Screwed joints between placed panels (ADR-041 amendment); screws are the user's choice. */
function JointsEditor({ p }: { p: PanelSetParams }) {
  const set = useDesign((s) => s.updatePanelSet);
  const placed = p.panels.filter((lp) => lp.place);
  const [a, setA] = useState(''),
    [b, setB] = useState('');
  const name = (id: string) => p.panels.find((lp) => lp.id === id)?.name ?? id;
  const joints = p.joints ?? [];
  if (placed.length < 2 && !joints.length) return null;
  const opts = placed.map((lp) => ({ value: lp.id, label: lp.name }));
  return (
    <Section
      title={t('Screwed joints')}
      info={
        <GuidanceTip topic={t('screwed joints')}>
          {t('Screw type, length and count are your choice for the board (guidance only).')}
        </GuidanceTip>
      }
    >
      {joints.length ? (
        <ul className="plain-list">
          {joints.map((j, i) => (
            <li key={`${j.a}-${j.b}-${i}`}>
              {name(j.a)} — {name(j.b)}{' '}
              <button
                type="button"
                className="btn sm ghost"
                onClick={() => set({ joints: joints.filter((_, k) => k !== i) })}
              >
                {t('Remove')}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{t('No joints yet.')}</p>
      )}
      <div className="dims2">
        <Select
          label={t('Panel')}
          value={a || opts[0]?.value || ''}
          options={opts}
          onChange={setA}
        />
        <Select
          label={t('Screwed to')}
          value={b || opts[1]?.value || ''}
          options={opts}
          onChange={setB}
        />
      </div>
      <button
        type="button"
        className="btn outline"
        disabled={opts.length < 2 || (a || opts[0]?.value) === (b || opts[1]?.value)}
        onClick={() =>
          set({
            joints: [...joints, { a: a || opts[0].value, b: b || opts[1].value, kind: 'screwed' }],
          })
        }
      >
        {t('Add screwed joint')}
      </button>
    </Section>
  );
}

const SUPPORT_LABEL: Record<DeskSupport, string> = {
  gables: t('On panels'),
  'pedestal-left': t('Unit left'),
  'pedestal-right': t('Unit right'),
  'two-pedestals': t('Two units'),
};

function DeskEditor({
  p,
  deskId,
  materials,
}: {
  p: DeskParams;
  deskId: string;
  materials: Material[];
}) {
  const select = useDesign((s) => s.select);
  const set = useDesign((s) => s.updateDesk);
  const constructionLock = usePieceLockHint('construction');
  const buildTitle = useBuildTitle();
  const ped = p.support !== 'gables';
  const groupsOn = useGroupsOn();
  const sides = (['left', 'right'] as const).filter((sd) => usesPedestal(p, sd));
  const steps: Step[] = [
    { id: 'size', label: t('Size'), meta: `${p.width}×${p.height}×${p.depth}`, done: true },
    {
      id: 'inside',
      label: t('Units'),
      meta: ped
        ? insideSummary(sides.map((sd) => pedestalRoot(p, sd, deskId)))
        : t('No drawer units'),
      done: true,
      disabled: !ped,
    },
    { id: 'build', label: t('Build'), meta: SUPPORT_LABEL[p.support], done: true },
    { id: 'boards', label: t('Boards'), meta: matName(materials, p.topMaterialId), done: true },
  ];
  return (
    <div className="inspector">
      <EditorRail
        steps={steps}
        inside={() => {
          if (sides[0]) select(pedestalRoot(p, sides[0], deskId).id);
        }}
      />
      <header className="insp-head">
        <h3>{t('Desk')}</h3>
      </header>
      <PieceInfo />
      <PieceDims>
        <DimensionField
          axis="width"
          label={t('Width')}
          value={p.width}
          min={400}
          max={3000}
          onChange={(v) => set({ width: v })}
        />
        <DimensionField
          axis="height"
          label={t('Height')}
          value={p.height}
          min={400}
          max={1200}
          onChange={(v) => set({ height: v })}
        />
        <DimensionField
          axis="depth"
          label={t('Depth')}
          value={p.depth}
          min={300}
          max={1200}
          onChange={(v) => set({ depth: v })}
        />
      </PieceDims>
      <Segmented<DeskSupport>
        label={t('Supports')}
        value={p.support}
        onChange={(v) => set({ support: v })}
        options={[
          { value: 'gables', label: t('Panels') },
          { value: 'pedestal-left', label: t('Drawers left') },
          { value: 'pedestal-right', label: t('Drawers right') },
          { value: 'two-pedestals', label: t('Both') },
        ]}
      />
      {ped && (
        <div className="dims2">
          <MmField
            label={t('Drawer unit width')}
            value={p.pedestal.width}
            min={250}
            max={900}
            onChange={(v) => set({ pedestal: { ...p.pedestal, width: v } })}
          />
        </div>
      )}
      {/* The drawer's summary has "Edit the … drawer unit" rows already (D8). */}
      {ped && !groupsOn && (
        <div className="field">
          <div className="label-row">
            <span className="field-label">{t('Inside the drawer units')}</span>
            <InfoTip label={t('About the drawer units')} align="start">
              {t('Or tap a drawer unit in the front view. Each unit is laid out on its own.')}
            </InfoTip>
          </div>
          <div className="split-actions">
            {sides.map((sd) => (
              <button
                key={sd}
                type="button"
                className="btn outline"
                onClick={() => select(pedestalRoot(p, sd, deskId).id)}
              >
                {sd === 'left' ? t('Edit left unit') : t('Edit right unit')}
              </button>
            ))}
          </div>
        </div>
      )}
      <Group title={buildTitle} id="g-build" locked={constructionLock}>
        <MmField
          label={t('Top overhang at the front')}
          value={p.frontOverhang}
          min={0}
          max={300}
          step={5}
          onChange={(v) => set({ frontOverhang: v })}
        />
        <Toggle
          label={t('Modesty panel at the back')}
          checked={p.modesty.enabled}
          onChange={(v) => set({ modesty: { ...p.modesty, enabled: v } })}
        />
        {p.modesty.enabled && (
          <div className="dims2">
            <MmField
              label={t('Panel height')}
              value={p.modesty.height}
              min={50}
              max={800}
              onChange={(v) => set({ modesty: { ...p.modesty, height: v } })}
            />
            <MmField
              label={t('Set in from rear')}
              value={p.modesty.setback}
              min={0}
              max={400}
              onChange={(v) => set({ modesty: { ...p.modesty, setback: v } })}
            />
          </div>
        )}
      </Group>
      {ped && <DrawerSettingsGroup value={p.drawers} onChange={(d) => set({ drawers: d })} />}
      <ChecksGroup />
    </div>
  );
}

/** Quick layout for the whole inside: bays side by side, the same shelves and doors in each (core `makeBays`). */
function BaysGroup({ interior, onChange }: { interior: Space; onChange: (s: Space) => void }) {
  const layout = bayLayoutOf(interior);
  const cur = layout ?? { bays: 1, shelves: 0, doors: 0 as const };
  const apply = async (patch: Partial<typeof cur>) => {
    if (
      !layout &&
      !(await askConfirm(t('The inside has its own layout. Replace it with equal bays?'), {
        confirmLabel: t('Replace'),
      }))
    )
      return;
    onChange(makeBays({ ...cur, ...patch }, interior));
  };
  return (
    <Group title={t('Bays and shelves')} id="g-bays">
      {!layout && (
        <p className="hint">
          {t('The inside is laid out space by space. Changing these replaces it with equal bays.')}
        </p>
      )}
      <Counter
        label={t('Bays (divided by uprights)')}
        info={
          layout &&
          layout.bays > 1 && (
            <InfoTip label={t('About bays')} align="start">
              {t('Tap a bay in the front view to give it its own width, shelves or drawers.')}
            </InfoTip>
          )
        }
        value={cur.bays}
        min={1}
        max={MAX_BAYS}
        onChange={(v) => apply({ bays: v })}
      />
      <Counter
        label={t('Shelves in each bay')}
        value={cur.shelves}
        min={0}
        max={MAX_SHELVES}
        onChange={(v) => apply({ shelves: v })}
      />
      <Segmented<0 | 1 | 2>
        label={t('Doors on each bay')}
        value={cur.doors}
        options={[
          { value: 0, label: t('None'), ariaLabel: t('Bay doors: None') },
          { value: 1, label: t('One'), ariaLabel: t('Bay doors: One') },
          { value: 2, label: t('Pair'), ariaLabel: t('Bay doors: Pair') },
        ]}
        onChange={(v) => apply({ doors: v })}
      />
    </Group>
  );
}
