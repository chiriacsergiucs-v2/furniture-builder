// ADR-326: the seller choices of the shopping list (ADR-161, ADR-206, ADR-210), as the web app's store makes them.
// No screen code and no phone module.
import { validateDesign } from '@furniture-builder/core/design';
import type { Offer } from '@furniture-builder/core/sellers';
import type { ProductKind } from '@furniture-builder/core/sellers/types';
import {
  projectSellerItemQuantity,
  projectWithHardwareProduct,
  projectWithSellerItem,
  withHardwareProduct,
  withSellerItem,
  withSellerItemQuantity,
} from '@furniture-builder/core/sellers/choices';
import type { ShopLine } from '@furniture-builder/core/shopping';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { Design, HardwareProduct, SellerItem } from '@furniture-builder/core/types';
import { tr } from '@furniture-builder/i18n';
import type { OutputData, Subject } from './outputData';
import { commit } from './projectEdit';

export type SellerEdit =
  | { kind: 'piece'; design: Design }
  | { kind: 'project'; project: Project }
  | { kind: 'refused'; errors: string[] };

/** A line linked to a product or added as one needs the catalogs: they are loaded only then. */
export const needsCatalogs = (data: OutputData): boolean =>
  !!data.runProducts ||
  Object.keys(data.hardwareProducts ?? {}).length > 0 ||
  !!data.sellerItems?.length ||
  data.rows.some((r) => r.band?.product) ||
  [...data.materials, ...(data.runParts ?? []).map((r) => r.material)].some(
    (m) => m.product || m.band?.product || m.frontBand?.product,
  );

/** A piece that would not load again is not saved (ADR-011). */
export function pieceEdit(design: Design): SellerEdit {
  const problems = validateDesign(design);
  return problems.length
    ? { kind: 'refused', errors: problems.map((p) => tr(p)) }
    : { kind: 'piece', design };
}

export function projectDocEdit(base: Project, next: Project): SellerEdit {
  const change = commit(base, next);
  return change.ok
    ? { kind: 'project', project: change.project }
    : { kind: 'refused', errors: change.errors };
}

export const addProduct = (subject: Subject, item: SellerItem): SellerEdit =>
  subject.kind === 'piece'
    ? pieceEdit(withSellerItem(subject.design, item))
    : projectDocEdit(subject.project, projectWithSellerItem(subject.project, item));

/** Links a hardware or run part line to a product; undefined unlinks. */
export function linkProduct(
  subject: Subject,
  line: ShopLine,
  hp: HardwareProduct | undefined,
): SellerEdit | null {
  if (line.runKey) {
    if (subject.kind !== 'project') return null;
    const next = { ...subject.project.runProducts };
    if (hp) next[line.runKey] = hp;
    else delete next[line.runKey];
    return projectDocEdit(subject.project, {
      ...subject.project,
      runProducts: Object.keys(next).length ? next : undefined,
    });
  }
  if (!line.productKey) return null;
  return subject.kind === 'piece'
    ? pieceEdit(withHardwareProduct(subject.design, line.productKey, hp))
    : projectDocEdit(
        subject.project,
        projectWithHardwareProduct(subject.project, line.productKey, hp),
      );
}

/**
 * Whether an added item's quantity changes here: in a project only the project's own items do (ADR-210); a piece's are
 * changed in the piece.
 */
export function ownsItem(subject: Subject, line: ShopLine): boolean {
  if (line.itemIndex === undefined) return false;
  if (subject.kind === 'piece') return true;
  const p = line.product;
  if (!p) return false;
  const same = (x: SellerItem) => x.seller === p.seller && x.id === p.id;
  return (
    !!subject.project.sellerItems?.some(same) &&
    !subject.project.items.some((i) => i.design.sellerItems?.some(same))
  );
}

/** 0 removes the item. */
export function setQuantity(subject: Subject, line: ShopLine, quantity: number): SellerEdit | null {
  if (!ownsItem(subject, line)) return null;
  if (subject.kind === 'piece')
    return pieceEdit(withSellerItemQuantity(subject.design, line.itemIndex!, quantity));
  const { seller, id } = line.product!;
  return projectDocEdit(
    subject.project,
    projectSellerItemQuantity(subject.project, seller, id, quantity),
  );
}

/** The product kinds in a list, in the order they first appear. */
export const offerKinds = (offers: Offer[]): ProductKind[] => [
  ...new Set(offers.map((o) => o.p.k)),
];
