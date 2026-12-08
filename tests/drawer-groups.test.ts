import { describe, expect, it } from 'vitest';
import { fittingGroup, groupsFor, shownGroup, type DrawerTarget } from '../src/store/drawerGroups';

const piece = (space: DrawerTarget['space']): DrawerTarget => ({
  where: 'piece',
  pieces: 0,
  space,
});
const project = (pieces: number, space: DrawerTarget['space'] = null): DrawerTarget => ({
  where: 'project',
  pieces,
  space,
});

describe('drawer groups (ADR-313)', () => {
  it('offers the piece groups for the whole piece, in the one fixed order (audit D17)', () => {
    expect(groupsFor(piece(null))).toEqual(['sizing', 'materials', 'construction', 'results']);
  });
  it('leaves Results out where the outputs are on screen beside the drawer (audit D2)', () => {
    expect(groupsFor({ ...piece(null), outputsShown: true })).toEqual([
      'sizing',
      'materials',
      'construction',
    ]);
    expect(groupsFor({ ...project(0), outputsShown: true })).toEqual([
      'materials',
      'construction',
      'room',
    ]);
  });
  it('offers contents only for a plain space, never for a divided one', () => {
    expect(groupsFor(piece('leaf'))).toEqual(['sizing', 'contents', 'divide', 'fronts']);
    expect(groupsFor(piece('split'))).toEqual(['sizing', 'divide', 'fronts']);
  });
  it('offers the project groups by what is selected', () => {
    expect(groupsFor(project(0))).toEqual(['materials', 'construction', 'results', 'room']);
    expect(groupsFor(project(2))).toEqual(['selection', 'materials']);
    expect(groupsFor(project(1))).toEqual([
      'sizing',
      'contents',
      'position',
      'lifecycle',
      'materials',
      'construction',
    ]);
    // Inside a project piece a space is edited: Position and Piece wait for the whole piece (audit D21).
    expect(groupsFor(project(1, 'leaf'))).toEqual([
      'sizing',
      'contents',
      'divide',
      'fronts',
      'materials',
      'construction',
    ]);
  });
  it('offers none for a kit or a 3D model, so the drawer shows whole', () => {
    expect(groupsFor({ ...piece(null), kit: true })).toEqual([]);
    expect(groupsFor({ ...project(1), model: true })).toEqual([]);
  });
  it('shows Room while Room mode is on, whatever is selected; never keeps it once off (G-677)', () => {
    const on = groupsFor({ ...project(1), room: true });
    expect(on).toEqual(['materials', 'construction', 'results', 'room']);
    expect(shownGroup('materials', on, true)).toBe('room');
    expect(shownGroup('room', groupsFor(project(0)), false)).toBeNull();
    expect(shownGroup('materials', groupsFor(project(0)), false)).toBe('materials');
  });
  it('keeps the last group when the new selection offers it, else the group that fits (audit D14)', () => {
    const fits = (t: DrawerTarget) => fittingGroup(t, groupsFor(t));
    expect(shownGroup('sizing', groupsFor(piece('split')), false, fits(piece('split')))).toBe(
      'sizing',
    );
    expect(shownGroup('contents', groupsFor(piece('split')), false, fits(piece('split')))).toBe(
      'divide',
    );
    expect(shownGroup(null, groupsFor(piece('leaf')), false, fits(piece('leaf')))).toBe('contents');
    expect(fits(piece(null))).toBe('sizing');
    expect(fits(project(1, 'leaf'))).toBe('contents');
    // A project's pieces keep their summary, the pieces list with Add a piece (G-677).
    expect(fits(project(0))).toBeNull();
    expect(fits(project(1))).toBeNull();
    expect(fits(project(2))).toBeNull();
    expect(shownGroup(null, groupsFor(project(0)), false, fits(project(0)))).toBeNull();
  });
});
