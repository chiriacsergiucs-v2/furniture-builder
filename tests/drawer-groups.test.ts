import { describe, expect, it } from 'vitest';
import { groupsFor, shownGroup, type DrawerTarget } from '../src/store/drawerGroups';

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
  it('offers the piece groups for the whole piece', () => {
    expect(groupsFor(piece(null))).toEqual(['sizing', 'construction', 'materials', 'results']);
  });
  it('offers contents only for a plain space, never for a divided one', () => {
    expect(groupsFor(piece('leaf'))).toEqual(['sizing', 'contents', 'divide', 'fronts']);
    expect(groupsFor(piece('split'))).toEqual(['sizing', 'divide', 'fronts']);
  });
  it('offers the project groups by what is selected', () => {
    expect(groupsFor(project(0))).toEqual(['materials', 'construction', 'results']);
    expect(groupsFor(project(2))).toEqual(['selection', 'materials']);
    expect(groupsFor(project(1))).toEqual([
      'sizing',
      'contents',
      'position',
      'lifecycle',
      'materials',
      'construction',
    ]);
    expect(groupsFor(project(1, 'leaf')).slice(0, 4)).toEqual([
      'sizing',
      'contents',
      'divide',
      'fronts',
    ]);
  });
  it('offers none for a kit, the room tools or a 3D model, so the drawer shows whole', () => {
    expect(groupsFor({ ...piece(null), kit: true })).toEqual([]);
    expect(groupsFor({ ...project(1), room: true })).toEqual([]);
    expect(groupsFor({ ...project(1), model: true })).toEqual([]);
  });
  it('keeps the last group when the new selection offers it, else shows the summary', () => {
    expect(shownGroup('sizing', groupsFor(piece('split')))).toBe('sizing');
    expect(shownGroup('contents', groupsFor(piece('split')))).toBeNull();
    expect(shownGroup(null, groupsFor(piece('leaf')))).toBeNull();
  });
});
