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
  /** One display-only 3D model is selected in the project. */
  model?: boolean;
  /** The selected space of the open piece: a plain space, a divided one, or none (the whole piece). */
  space: 'leaf' | 'split' | null;
}

/** The groups a selection offers, in the order of the group row; none means the drawer is shown whole. */
export function groupsFor(t: DrawerTarget): DrawerGroup[] {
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
  if (t.pieces > 1) return ['selection', 'materials'];
  if (t.pieces === 1)
    return [
      ...(t.space ? spaceGroups : ['sizing', 'contents']),
      'position',
      'lifecycle',
      'materials',
      'construction',
    ] as DrawerGroup[];
  return ['materials', 'construction', 'results', 'room'];
}

/**
 * The group shown: Room while Room mode is on; else the last one used when the selection offers it, else none (the
 * summary). Room is never kept as the last group once Room mode is off, since Room mode is what it shows.
 */
export function shownGroup(
  last: DrawerGroup | null,
  offered: DrawerGroup[],
  room = false,
): DrawerGroup | null {
  if (room && offered.includes('room')) return 'room';
  return last && last !== 'room' && offered.includes(last) ? last : null;
}
