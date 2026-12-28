import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { t } from '@furniture-builder/i18n';
import { useDesign } from '../store/designStore';
import { useUi } from '../store/uiStore';
import { setRoomMode, useRoomMode } from '../store/useRoomMode';
import { useDrawerGroups } from '../store/useDrawerGroups';
import {
  fittingGroup,
  groupsFor,
  shownGroup,
  type DrawerGroup,
  type DrawerTarget,
} from '../store/drawerGroups';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { Icon } from './icons';
import { findInProduct } from '@furniture-builder/core/design';
import { groupOf, sameIds } from '@furniture-builder/core/selection';

/**
 * Drawer groups (ADR-313): a row of group buttons heads the editor drawer, one per category of actions the selection
 * offers; the drawer then shows only that group's blocks. Blocks say their group with `drawerGroup` on `Section` and
 * `Group`, or inside `InGroup`; a block with none is the summary and always shows. Outside the drawer (the dialogs)
 * and while the flag is off, every block shows, as before.
 */

const GROUP_LABEL: Record<DrawerGroup, () => string> = {
  sizing: () => t('Sizing'),
  contents: () => t('Contents'),
  divide: () => t('Divide'),
  fronts: () => t('Fronts'),
  position: () => t('Position'),
  selection: () => t('Selection'),
  lifecycle: () => t('Piece'),
  materials: () => t('Material'),
  construction: () => t('Construction'),
  results: () => t('Results'),
  room: () => t('Room'),
};

interface Shown {
  /** True inside the drawer while drawer groups are on and the selection offers groups. */
  on: boolean;
  /** The group shown; null = the summary. */
  group: DrawerGroup | null;
}
const ShownCtx = createContext<Shown>({ on: false, group: null });

/** A block's drawer group, or several when it serves each of them. */
export type GroupTag = DrawerGroup | readonly DrawerGroup[];

const matchTag = (g: GroupTag, group: DrawerGroup | null) =>
  !!group && (typeof g === 'string' ? g === group : g.includes(group));

/** Whether a block of group `g` shows here (always, outside a filtering drawer). */
export function useShowGroup(g: GroupTag | undefined): boolean {
  const s = useContext(ShownCtx);
  return !g || !s.on || matchTag(g, s.group);
}

/** True while the drawer filters by group and shows `g`, so a block can show what the full drawer hides. */
export function useGroupOpen(g: GroupTag | undefined): boolean {
  const s = useContext(ShownCtx);
  return !!g && s.on && matchTag(g, s.group);
}

/** True while the drawer shows a group (not the summary). */
export function useAnyGroupOpen(): boolean {
  const s = useContext(ShownCtx);
  return s.on && s.group !== null;
}

/** True while the drawer filters by group (the summary or a group is shown). */
export function useGroupsOn(): boolean {
  return useContext(ShownCtx).on;
}

/** Hides its children in a filtering drawer: Settings blocks that Sizing holds there (ADR-313). */
export function SizeOutsideGroups({ children }: { children: ReactNode }) {
  return useGroupsOn() ? null : <>{children}</>;
}

/** Shows its children only where group `g` shows. */
export function InGroup({ g, children }: { g: GroupTag; children: ReactNode }) {
  return useShowGroup(g) ? <>{children}</> : null;
}

/** What the drawer edits now, from the store (ADR-313). */
function useDrawerTarget(): DrawerTarget {
  const room = useRoomMode();
  const kit = useDesign((s) => !!s.design.catalog?.kit);
  const inProject = useDesign((s) => !!s.project && !s.editingItemId);
  const pieces = useDesign((s) => (inProject ? s.selectedItemIds.length : 0));
  const model = useDesign(
    (s) =>
      inProject &&
      s.selectedItemIds.length === 1 &&
      !!s.project?.models?.some((m) => m.id === s.selectedItemId),
  );
  const group = useDesign((s) => {
    if (!inProject || !s.project || s.selectedItemIds.length < 2) return false;
    const g = groupOf(s.project, s.selectedItemIds[0]);
    return !!g && sameIds(g.itemIds, s.selectedItemIds);
  });
  const pinnedId = useUi((s) => s.pinnedId);
  const space = useDesign((s) => {
    // In a project only the drilled piece's spaces count (ADR-088).
    if (inProject && (s.selectedItemIds.length !== 1 || s.drillItemId !== s.selectedItemId))
      return null;
    const id = pinnedId ?? s.selectedId;
    if (typeof id !== 'string') return null;
    const f = findInProduct(s.design.product, id);
    return f ? (f.space.kind === 'split' ? 'split' : 'leaf') : null;
  });
  // A desktop shows the outputs beside the drawer, so Results is not offered there (drawer audit 2026-12-08, D2).
  const outputsShown = !useMediaQuery(PHONE);
  return {
    where: inProject ? 'project' : 'piece',
    kit,
    room,
    pieces,
    group,
    model,
    space,
    outputsShown,
  };
}

/** The groups offered now and the one shown, or `on: false` when the flag is off or nothing is offered. */
export function useDrawerGroupState(): Shown & {
  offered: DrawerGroup[];
  fitting: DrawerGroup | null;
} {
  const [flag] = useDrawerGroups();
  const target = useDrawerTarget();
  const last = useUi((s) => s.drawerGroup);
  const offered = flag ? groupsFor(target) : [];
  const fitting = fittingGroup(target, offered);
  return {
    on: offered.length > 0,
    group: shownGroup(last, offered, target.room, fitting),
    offered,
    fitting,
  };
}

/**
 * Opens group `g` in the drawer when the selection offers it (the app bar's Settings and Material, ADR-313); false
 * when it does not, so the caller opens its dialog as before.
 */
export function openDrawerGroup(g: DrawerGroup, offered: DrawerGroup[]): boolean {
  if (!offered.includes(g) || useUi.getState().mode !== 'compose') return false;
  useUi.getState().setDrawerGroup(g);
  useUi.getState().askSheet('full');
  return true;
}

/** The drawer's group row and the filter for its blocks (ADR-313). */
export function DrawerGroupsFrame({ children }: { children: ReactNode }) {
  const { on, group, offered, fitting } = useDrawerGroupState();
  const setGroup = useUi((s) => s.setDrawerGroup);
  const phone = useMediaQuery(PHONE);
  const desktopProject = useDesign((s) => !!s.project && !s.editingItemId) && !phone;
  // The drawer head sticks under this row, not behind it (mobile review 2026-12-09, F1): the row's height, as a CSS
  // variable on the scrolling body.
  const rowRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = rowRef.current;
    const host = row?.parentElement;
    if (!row || !host) return;
    const put = () => host.style.setProperty('--groups-h', `${row.offsetHeight}px`);
    put();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(put);
    ro?.observe(row);
    return () => {
      ro?.disconnect();
      host.style.removeProperty('--groups-h');
    };
  }, [on]);
  return (
    <ShownCtx.Provider value={{ on, group }}>
      {on && (
        <div
          ref={rowRef}
          className="drawer-groups segmented small"
          role="toolbar"
          aria-label={t('What to change')}
        >
          {offered.map((g) => (
            <button
              key={g}
              type="button"
              className={group === g ? 'on' : ''}
              aria-pressed={group === g}
              onClick={() => {
                // Pressing the shown group keeps it where the summary would be near empty (drawer audit 2026-12-08,
                // D14); a project's pieces have no fitting group, and their summary is the pieces list (G-677), so
                // there it still goes back. Room is Room mode (N474): picking it turns the room tools on,
                // anything else, or Room again, turns them off.
                const next = group === g && (g === 'room' || !fitting) ? null : g;
                setRoomMode(next === 'room');
                setGroup(next);
              }}
            >
              {GROUP_LABEL[g]()}
            </button>
          ))}
        </div>
      )}
      {/* A desktop project's group says its name and closes back to the pieces. */}
      {on && desktopProject && group && (group === 'room' || !fitting) && (
        <div className="group-head">
          <h3 className="list-head">{GROUP_LABEL[group]()}</h3>
          <button
            type="button"
            className="btn icon ghost sm"
            aria-label={t('Close {name}', { name: GROUP_LABEL[group]() })}
            onClick={() => {
              setRoomMode(false);
              setGroup(null);
            }}
          >
            <Icon name="x" className="sm" />
          </button>
        </div>
      )}
      {children}
    </ShownCtx.Provider>
  );
}
