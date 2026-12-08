/**
 * Drawer groups (ADR-313): the drawer shows one category of actions at a time for what is selected. Pure rules only:
 * which groups a selection offers, and which one opens. The UI is in `src/ui/DrawerGroups.tsx`.
 */

/** The categories of actions, each its own drawer content. */
export type DrawerGroup =
  | 'sizing'
  | 'contents'
  | 'divide'
  | 'fronts'
  | 'position'
  | 'selection'
  | 'lifecycle'
  | 'materials'
  | 'construction'
  | 'results'
  | 'room';

/** What the drawer edits, as the group rules need it. */
export interface DrawerTarget {
  /** The piece editor, or a project. */
  where: 'piece' | 'project';
  /** A kit (ADR-298): the drawer shows only its banner. */
  kit?: boolean;
  /** The project's room tools are on (Room mode, N474): the Room group is shown. */
  room?: boolean;
  /** Project pieces selected (0 in the piece editor). */
  pieces: number;
  /** The selected pieces are exactly one group (ADR-148): its Width and Height show under Sizing (P11). */
  group?: boolean;
  /** One display-only 3D model is selected in the project. */
  model?: boolean;
  /** The selected space of the open piece: a plain space, a divided one, or none (the whole piece). */
  space: 'leaf' | 'split' | null;
  /**
   * The outputs (Parts, Sheets, …) are already on screen beside the drawer (a desktop): the Results group would repeat
   * them, so it is not offered (drawer audit 2026-12-08, D2).
   */
  outputsShown?: boolean;
}

/**
 * One fixed order for the group row, whatever is selected, so a group keeps its place (drawer audit 2026-12-08, D17).
 */
const ORDER: readonly DrawerGroup[] = [
  'sizing',
  'contents',
  'divide',
  'fronts',
  'position',
  'lifecycle',
  'selection',
  'materials',
  'construction',
  'results',
  'room',
];

/** The groups a selection offers, in the order of the group row; none means the drawer is shown whole. */
export function groupsFor(t: DrawerTarget): DrawerGroup[] {
  const groups = offeredGroups(t);
  return ORDER.filter((g) => groups.includes(g) && !(g === 'results' && t.outputsShown));
}

function offeredGroups(t: DrawerTarget): DrawerGroup[] {
  if (t.kit) return [];
  // Room (user 2026-12-06, G-677): a project group; while Room mode is on it stays offered whatever is selected.
  if (t.where === 'project' && t.room) return ['materials', 'construction', 'results', 'room'];
  if (t.model) return [];
  const spaceGroups: DrawerGroup[] =
    t.space === 'leaf'
      ? ['sizing', 'contents', 'divide', 'fronts']
      : t.space === 'split'
        ? ['sizing', 'divide', 'fronts']
        : [];
  if (t.where === 'piece')
    return t.space ? spaceGroups : ['sizing', 'construction', 'materials', 'results'];
  // A group's size is its Sizing, as one piece's is (flow cost audit 2026-12-08, P11).
  if (t.pieces > 1)
    return t.group ? ['sizing', 'selection', 'materials'] : ['selection', 'materials'];
  // Inside a project piece, a space is edited: where the piece stands and its copies wait until the whole piece is
  // selected again, so the row fits a phone (drawer audit 2026-12-08, D21).
  if (t.pieces === 1)
    return t.space
      ? [...spaceGroups, 'materials', 'construction']
      : ['sizing', 'contents', 'position', 'lifecycle', 'materials', 'construction'];
  return ['materials', 'construction', 'results', 'room'];
}

/**
 * The group that fits a selection when the last one used is not offered (drawer audit 2026-12-08, D14): Contents for a
 * plain space, Divide for a divided one, Sizing for the whole piece in the piece editor. A project's pieces (one or
 * several, not entered) get none: their summary is the pieces list with Add a piece (G-677), not an empty drawer.
 */
export function fittingGroup(t: DrawerTarget, offered: DrawerGroup[]): DrawerGroup | null {
  const pick: DrawerGroup | null =
    t.space === 'leaf'
      ? 'contents'
      : t.space === 'split'
        ? 'divide'
        : t.where === 'piece'
          ? 'sizing'
          : null;
  return pick && offered.includes(pick) ? pick : null;
}

/**
 * The group shown: Room while Room mode is on; else the last one used when the selection offers it, else the group that
 * fits the selection (`fittingGroup`, D14). Room is never kept as the last group once Room mode is off, since Room mode
 * is what it shows.
 */
export function shownGroup(
  last: DrawerGroup | null,
  offered: DrawerGroup[],
  room = false,
  fitting: DrawerGroup | null = null,
): DrawerGroup | null {
  if (room && offered.includes('room')) return 'room';
  if (last && last !== 'room' && offered.includes(last)) return last;
  return fitting && offered.includes(fitting) ? fitting : null;
}
