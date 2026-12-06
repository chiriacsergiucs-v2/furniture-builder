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
  | 'results';

/** What the drawer edits, as the group rules need it. */
export interface DrawerTarget {
  /** The piece editor, or a project. */
  where: 'piece' | 'project';
  /** A kit (ADR-298): the drawer shows only its banner. */
  kit?: boolean;
  /** The project's room tools are on (its own switch): the drawer shows the room. */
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
  if (t.kit || t.room || t.model) return [];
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
  return ['materials', 'construction', 'results'];
}

/** The group shown: the last one used when the selection offers it, else none (the summary). */
export function shownGroup(last: DrawerGroup | null, offered: DrawerGroup[]): DrawerGroup | null {
  return last && offered.includes(last) ? last : null;
}
