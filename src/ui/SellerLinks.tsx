import { useCallback, useRef, useState } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import {
  bandFromOffer,
  bandOffers,
  boardOffers,
  boardPatch,
  hostedPicture,
  type Offer,
} from '@furniture-builder/core/sellers';
import type { SellerCatalog } from '@furniture-builder/core/sellers';
import type { Material, ProductRef } from '@furniture-builder/core/types';
import { importImage } from '../persist/images';
import { useDesign } from '../store/designStore';
import { ProductPicker } from './ProductPicker';
import { ErrorAlert } from './controls';
import { Icon } from './icons';

/** "Seller product: <name>" with a way to drop the link (the board or band keeps its values). */
function Linked({ product, onUnlink }: { product?: ProductRef; onUnlink: () => void }) {
  if (!product) return null;
  return (
    <p className="hint seller-linked">
      {t('Seller product: {name}', { name: product.name })}{' '}
      <button type="button" className="btn sm ghost" onClick={onUnlink}>
        {t('Unlink')}
      </button>
    </p>
  );
}

/**
 * The seller's picture of a product as a board's look (colour = its average), or the text that says why the board keeps
 * its look. The app's own copy when it ships one (ADR-162), else the seller's site (ADR-161).
 */
export async function sellerPicture(
  o: Offer,
): Promise<{ color: string; image: NonNullable<Material['image']> } | { text: string }> {
  if (!o.p.i)
    return { text: t('The seller has no picture of this product; the board keeps its look.') };
  const hosted = hostedPicture(o);
  const { fetchSellerPicture } = await import('../online/sellerPictureFile');
  const file = await fetchSellerPicture(
    hosted ? import.meta.env.BASE_URL + hosted : o.seller.imageBase + o.p.i,
    `${o.p.code ?? o.p.id}.jpg`,
  );
  const r = file ? await importImage(file) : null;
  if (!r?.ok)
    return {
      text: t(
        'The seller’s picture could not be used (offline, or the seller’s site does not allow it); the board keeps its look.',
      ),
    };
  return { color: r.color, image: r.image };
}

/**
 * ADR-161, ADR-162: take a board from a seller. Boards and worktops of the board's thickness come first; the pick sets the
 * name, thickness, sheet size and labels the seller states, then the seller's picture becomes the board's picture
 * (colour = its average) when the seller's site allows the download; otherwise the look stays and the user is told.
 */
export function BoardProduct({ m }: { m: Material }) {
  const update = useDesign((s) => s.updateMaterial);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ busy: boolean; text: string } | null>(null);
  const offers = useCallback((cats: SellerCatalog[], q: string) => boardOffers(cats, m, q), [m]);
  // A late picture applies only to the latest pick, on the same design and board, while the product is still linked.
  const request = useRef(0);
  const takePicture = async (o: Offer, productId: string | undefined) => {
    const id = ++request.current;
    const designId = useDesign.getState().design.id;
    setStatus(o.p.i ? { busy: true, text: t('Loading the seller’s picture…') } : null);
    const r = await sellerPicture(o);
    if (id !== request.current) return;
    const { design } = useDesign.getState();
    const now = design.materials.find((x) => x.id === m.id);
    if (design.id !== designId || !now || now.product?.id !== productId) return setStatus(null);
    if ('text' in r) return setStatus({ busy: false, text: r.text });
    update(m.id, r);
    setStatus(null);
  };
  return (
    <div className="seller-row">
      <button type="button" className="btn sm outline" onClick={() => setOpen(true)}>
        <Icon name="search" className="sm" />
        {t('Product from a seller')}
      </button>
      <Linked product={m.product} onUnlink={() => update(m.id, { product: undefined })} />
      {status && (
        <p className={status.busy ? 'hint' : 'alert info'} role="status">
          {!status.busy && <Icon name="info" className="sm" />}
          <span>{status.text}</span>
        </p>
      )}
      <ProductPicker
        open={open}
        title={t('Product from a seller for {name}', { name: tr(m.name) })}
        hint={t(
          'Boards and worktops, {n} mm first. The pick sets the name, thickness, sheet size, labels and the seller’s picture as the board’s look; grain stays.',
          { n: m.thickness },
        )}
        offers={offers}
        onClose={() => setOpen(false)}
        onPick={(o: Offer) => {
          const patch = boardPatch(o, m);
          update(m.id, patch);
          setOpen(false);
          void takePicture(o, patch.product?.id);
        }}
      />
    </div>
  );
}

/** ADR-161: take a board's edge band (or its front band) from a seller; bands at least as wide as the board. */
export function BandProduct({ m, front }: { m: Material; front?: boolean }) {
  const update = useDesign((s) => s.updateMaterial);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const band = front ? m.frontBand : m.band;
  const offers = useCallback((cats: SellerCatalog[], q: string) => bandOffers(cats, m, q), [m]);
  return (
    <div className="seller-row">
      <button type="button" className="btn sm outline" onClick={() => setOpen(true)}>
        <Icon name="search" className="sm" />
        {front ? t('Front band from a seller') : t('Band from a seller')}
      </button>
      {band?.product && (
        <Linked
          product={band.product}
          onUnlink={() => {
            const { product: _drop, ...rest } = band;
            void _drop;
            update(m.id, front ? { frontBand: rest } : { band: rest });
          }}
        />
      )}
      <ErrorAlert message={msg} />
      <ProductPicker
        open={open}
        title={t('Edge band from a seller for {name}', { name: tr(m.name) })}
        hint={t(
          'Bands at least {n} mm wide, the same decor code first. The pick sets type, thickness, width and code.',
          { n: m.thickness },
        )}
        offers={offers}
        onClose={() => setOpen(false)}
        onPick={(o: Offer) => {
          const b = bandFromOffer(o, band);
          setMsg(b ? null : t('The seller states no thickness or width for this band.'));
          if (b) update(m.id, front ? { frontBand: b } : { band: b });
          setOpen(false);
        }}
      />
    </div>
  );
}
