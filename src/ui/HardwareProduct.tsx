import { useCallback, useState } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import type { HardwareItem } from '@furniture-builder/core/types';
import {
  hardwareOffers,
  refOf,
  type Offer,
  type SellerCatalog,
} from '@furniture-builder/core/sellers';
import { hardwareProductKey } from '@furniture-builder/core/shopping';
import { useDesign } from '../store/designStore';
import { useView } from '../store/useView';
import { askChoice } from './Confirm';
import { ProductPicker } from './ProductPicker';

/**
 * A Hardware tab line as a button (N502, user 2026-12-08: "click on an entry and choose a product, choice can be
 * applied to any or all"): it opens the seller product picker of the Shopping tab (ADR-161). In a project the choice
 * goes to this piece only or to every piece; outside a project, to the open piece.
 */
export function HardwareItemCell({ h }: { h: HardwareItem }) {
  const key = hardwareProductKey(h);
  const linked = useView().hardwareProducts?.[key];
  const project = useDesign((s) => s.project);
  const editingItemId = useDesign((s) => s.editingItemId);
  const selectedItemId = useDesign((s) => s.selectedItemId);
  const designName = useDesign((s) => s.design.name);
  const setIn = useDesign((s) => s.setHardwareProductIn);
  const [open, setOpen] = useState(false);
  const offers = useCallback(
    (c: SellerCatalog[], q: string) => hardwareOffers(c, h.kind, h.sizeMm, q),
    [h.kind, h.sizeMm],
  );
  const item = tr(h.label);
  // "This piece" is the piece being edited, or the piece selected in the project view; with none, the whole project.
  const pieceName = !project
    ? null
    : editingItemId
      ? designName
      : (project.items.find((i) => i.id === selectedItemId)?.design.name ?? null);
  const pick = async (o: Offer) => {
    setOpen(false);
    const hp = { ...refOf(o), per: linked?.per ?? 1 };
    if (!project) return setIn(key, hp, 'piece');
    if (!pieceName || project.items.length < 2) return setIn(key, hp, 'all');
    const scope = await askChoice(
      t('Use {product} for {item} in every piece of the project, or only in {piece}?', {
        product: hp.name,
        item,
        piece: pieceName,
      }),
      { confirmLabel: t('All pieces'), altLabel: t('Only this piece') },
    );
    if (scope === 'confirm') setIn(key, hp, 'all');
    else if (scope === 'alt') setIn(key, hp, 'piece');
  };
  return (
    <>
      <button
        type="button"
        className="link hw-pick"
        aria-label={t('Choose a product for {item}', { item })}
        onClick={() => setOpen(true)}
      >
        {item}
        {linked && <small className="hw-product">{linked.name}</small>}
      </button>
      <ProductPicker
        open={open}
        title={t('Product for {item}', { item })}
        hint={t(
          'Products of this kind first (runners of the same length first). The price counts 1 seller unit per item until you change it.',
        )}
        offers={offers}
        onClose={() => setOpen(false)}
        onPick={(o) => void pick(o)}
      />
    </>
  );
}
