import { beforeEach, describe, expect, it } from 'vitest';
import { FX, setUp, st } from './helpers/storeActions';

// The Hardware tab's product choice (N502): this piece only, or every piece of the project.
const hp = { seller: 'test-seller', id: 'h1', name: 'Hinge 110°', per: 1 };
const linked = () =>
  st().project!.items.map((i) => i.design.hardwareProducts?.['hw:Hinge']?.id ?? null);

describe('a hardware product for one piece or all (N502)', () => {
  beforeEach(() => setUp('project'));
  it('all pieces: every piece of the project gets the product', () => {
    st().setHardwareProductIn('hw:Hinge', hp, 'all');
    expect(linked()).toEqual(['h1', 'h1', 'h1', 'h1']);
  });
  it('this piece: only the selected piece gets it', () => {
    st().selectItem(FX.b);
    st().setHardwareProductIn('hw:Hinge', hp, 'piece');
    expect(linked()).toEqual([null, 'h1', null, null]);
  });
  it('in the piece editor, this piece: only the edited piece', () => {
    st().editItem(FX.c);
    st().setHardwareProductIn('hw:Hinge', hp, 'piece');
    expect(linked()).toEqual([null, null, 'h1', null]);
    expect(st().design.hardwareProducts?.['hw:Hinge']?.id).toBe('h1');
  });
  it('in the piece editor, all pieces: the edited piece and every other', () => {
    st().editItem(FX.a);
    st().setHardwareProductIn('hw:Hinge', hp, 'all');
    expect(linked()).toEqual(['h1', 'h1', 'h1', 'h1']);
    st().backToProject();
    expect(linked()).toEqual(['h1', 'h1', 'h1', 'h1']);
  });
});
