/**
 * ADR-161: the seller-agnostic product catalog the app bundles. Each seller's export is converted to this shape by
 * its own script (`tools/sellers/<seller>.mjs`); only values the seller states are kept (ADR-010). Short keys keep
 * the bundled file small; the file itself holds the products by field (`codec.ts`).
 */

/** What a product is to the app; the seller's own category stays in `c`. */
export type ProductKind =
  | 'board'
  | 'worktop'
  | 'edge-band'
  | 'hinge'
  | 'runner'
  | 'push-latch'
  | 'flap-stay'
  | 'shelf-pin'
  | 'wall-bracket'
  | 'handle'
  | 'leg'
  | 'other';

/** What the seller's price is for. */
type SellerUnit = 'piece' | 'm' | 'm2' | 'pack' | 'set';
type SellerStock = 'in' | 'out' | 'order' | 'preorder' | 'online' | 'other';

export interface SellerProduct {
  /** The seller's product id, unique in its catalog. */
  id: string;
  /** Name as the seller writes it. */
  n: string;
  k: ProductKind;
  /** The seller's own category. */
  c: string;
  /** Price in whole minor units (bani, cents), as the seller states it (see `SellerCatalog.priceNote`). */
  p: number;
  u: SellerUnit;
  s: SellerStock;
  /** The seller's article code. */
  code?: string;
  /** Manufacturer. */
  m?: string;
  /** Thickness: whole mm; for edge bands in tenths of a mm (ADR-077). */
  t?: number;
  /** Edge bands: abs, pvc, melamine or other. */
  b?: 'abs' | 'pvc' | 'melamine' | 'other';
  /** Width, length and nominal length (runners), whole mm. */
  w?: number;
  l?: number;
  L?: number;
  /** The seller's specifications as one line. */
  x: string;
  /** Page path on `origin`, and picture path on `imageBase`. */
  a?: string;
  i?: string;
  /** Thumbnail path on `thumbBase` when it differs from `i`; '' = no thumbnail (ADR-162). */
  ti?: string;
  /** 1 when the app ships its own copy of the picture (boards and worktops, ADR-162), under `hostedBase`. */
  h?: 1;
}

export interface SellerCatalog {
  id: string;
  name: string;
  /** https origin of the seller's site: product pages open there, only on a tap. */
  origin: string;
  /** Pictures load from here only when the user switches seller pictures on (ADR-126). */
  imageBase: string;
  /** The seller's smaller thumbnails, same paths as the pictures unless `ti` says otherwise (ADR-162). */
  thumbBase?: string;
  /** The app's own copies of board pictures, relative to the app's base path (ADR-162): `<id><ext>`. */
  hostedBase?: string;
  currency: string;
  priceNote: string;
  /** Date of the seller's export, YYYY-MM-DD. */
  extracted: string;
  products: SellerProduct[];
}
