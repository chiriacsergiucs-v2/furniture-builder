// ADR-326: what the parts screens change: owned parts (ADR-271), a hardware line's product (ADR-161) and the user's
// assembly steps (ADR-207), as the web app's store makes them. No screen code.
import { SCHEMA_VERSION } from '@furniture-builder/core/design';
import { withOwned } from '@furniture-builder/core/owned';
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  projectWithHardwareProduct,
  withHardwareProduct,
} from '@furniture-builder/core/sellers/choices';
import type { AssemblyEdit, Design, HardwareProduct } from '@furniture-builder/core/types';
import type { Subject } from './outputData';
import { pieceEdit, projectDocEdit, type SellerEdit } from './sellerShopping';

/** `marks`: the marks as shown (`OwnedSplit.marks`); 0 clears the key. */
export function ownedEdit(
  subject: Subject,
  key: string,
  count: number,
  marks: Record<string, number>,
): SellerEdit {
  const owned = withOwned(marks, key, count);
  if (subject.kind === 'project') {
    const { ownedParts: _was, ...rest } = subject.project;
    void _was;
    return projectDocEdit(subject.project, owned ? { ...rest, ownedParts: owned } : rest);
  }
  const { ownedParts: _was, ...rest } = subject.design;
  void _was;
  return pieceEdit({
    ...rest,
    schemaVersion: SCHEMA_VERSION,
    ...(owned ? { ownedParts: owned } : {}),
  });
}

const inItem = (project: Project, id: string, change: (d: Design) => Design): SellerEdit =>
  projectDocEdit(project, {
    ...project,
    items: project.items.map((i) => (i.id === id ? { ...i, design: change(i.design) } : i)),
  });

/** `itemId`: only this piece of the project; else every piece. */
export function hardwareEdit(
  subject: Subject,
  key: string,
  hp: HardwareProduct | undefined,
  itemId?: string,
): SellerEdit {
  if (subject.kind === 'piece') return pieceEdit(withHardwareProduct(subject.design, key, hp));
  return itemId
    ? inItem(subject.project, itemId, (d) => withHardwareProduct(d, key, hp))
    : projectDocEdit(subject.project, projectWithHardwareProduct(subject.project, key, hp));
}

/** `edit` undefined: back to the generated steps. */
export function assemblyEdit(
  subject: Subject,
  itemId: string | null,
  edit: AssemblyEdit | undefined,
): SellerEdit | null {
  const change = (d: Design): Design => {
    const { assembly: _was, ...rest } = d;
    void _was;
    return edit ? { ...rest, schemaVersion: SCHEMA_VERSION, assembly: edit } : rest;
  };
  if (subject.kind === 'piece') return pieceEdit(change(subject.design));
  return itemId ? inItem(subject.project, itemId, change) : null;
}
