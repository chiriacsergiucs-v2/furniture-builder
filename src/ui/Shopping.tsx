import { hasErrors } from '@furniture-builder/core/build';
import {
  useCallback,
  useId,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  CURRENCY_ID,
  formatMoney,
  linePrice,
  ownEntry,
  parseMoney,
  parsePricesCsv,
  priceSource,
  pricesCsv,
  unitPrice,
  unitsFor,
  type PriceEntry,
  type SellerLookup,
  type UnitPer,
} from '@furniture-builder/core/prices';
import {
  anyOffers,
  hardwareOffers,
  refOf,
  runPartOffers,
  type Offer,
  type SellerCatalog,
} from '@furniture-builder/core/sellers';
import type { HardwareProduct } from '@furniture-builder/core/types';
import { escapeHtml } from '@furniture-builder/core/escapeHtml';
import { validPer } from '@furniture-builder/core/design';
import { notCountedPrint } from '@furniture-builder/core/fasteners';
import { ProductPicker } from './ProductPicker';
import { download, fileName } from './shell/files';
import {
  NOT_COUNTED,
  shopSectionPrint,
  shoppingCsvRo,
  UNIT_PRINT,
  unitPricePrint,
  type ShopLine,
  type ShopSection,
  type ShopUnit,
} from '@furniture-builder/core/shopping';
import { formatNumber, t, tr } from '@furniture-builder/i18n';
import { MAX_IMPORT_BYTES } from './shell/importFile';
import { pt } from '@furniture-builder/i18n/print';
import { printPieceName } from '@furniture-builder/core/catalog/printName';
import { savePrices } from '../store/libraryStore';
import { useDesign } from '../store/designStore';
import { usePrices } from '../store/priceStore';
import { useEstimate } from './useEstimate';
import { escapeRestores, GuidanceTip, InfoTip } from './controls';
import { Icon } from './icons';
import { useView } from '../store/useView';
import { platform } from '../shared/platform';

const SECTIONS: { id: ShopSection; title: string }[] = [
  { id: 'boards', title: 'Boards' },
  { id: 'banding', title: 'Edge banding' },
  { id: 'hardware', title: 'Hardware' },
  { id: 'run', title: 'Run parts' },
  { id: 'choose', title: 'To choose before buying' },
];
/** The section titles on screen, in the app's language (ADR-154); the printed list uses the print language (ADR-181). */
const SECTION_TITLE: Record<ShopSection, string> = {
  boards: t('Boards'),
  banding: t('Edge banding'),
  hardware: t('Hardware'),
  run: t('Run parts'),
  choose: t('To choose before buying'),
};
const UNIT_SHOWN: Record<Exclude<ShopUnit, 'sheet'>, string> = {
  m2: t('m²'),
  m: t('m'),
  piece: t('pcs'),
};
/** What a unit price is per, under a row's total (ADR-181). */
const UNIT_ONE: Record<UnitPer, string> = {
  sheet: t('sheet'),
  m2: t('m²'),
  m: t('m'),
  piece: t('piece'),
  worktop: t('worktop board'),
};
const PER: Record<ShopUnit, string> = {
  sheet: t('per sheet'),
  m2: t('per m²'),
  m: t('per m'),
  piece: t('per piece'),
};

/** Typed values commit on Enter (the blur does it) and Escape restores the stored one. */
function commitKeys(e: ReactKeyboardEvent<HTMLInputElement>, restored?: () => void) {
  const el = e.currentTarget;
  if (e.key === 'Enter') el.blur();
  else
    escapeRestores(e, el.value !== el.defaultValue, () => {
      el.value = el.defaultValue;
      restored?.();
    });
}

/**
 * Shopping list (ADR-064) with the cost estimate from the user's own prices (ADR-062): boards in sheets from the
 * layout (or m²), banding, hardware, run parts, and what is still to choose. Saved prices stay on this device.
 */
export function ShoppingList() {
  const view = useView();
  const design = useDesign((s) => s.design);
  const shownProject = useDesign((s) => (s.project && !s.editingItemId ? s.project : undefined));
  const projectView = !!shownProject;
  const addSellerItem = useDesign((s) => s.addSellerItem);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // The lines, prices and estimate are the header chip's too (ADR-172): one number everywhere.
  const { lines, prices, priceState, seller, est, currency } = useEstimate();
  const reloadPrices = usePrices((s) => s.reload);
  const storePrice = usePrices((s) => s.setPrice);
  const dropPrice = usePrices((s) => s.removePrice);
  // A device that refused the price list says so until another message replaces it.
  const shown =
    msg ?? (priceState === 'failed' ? t('Prices could not be read from this browser.') : null);
  const map = useMemo(() => new Map(prices.map((p) => [p.id, p])), [prices]);
  const any = useCallback((c: SellerCatalog[], q: string) => anyOffers(c, q), []);
  const removePrice = (id: string) => {
    void dropPrice(id).catch(() => setMsg(t('The price could not be saved on this device.')));
  };
  const setPrice = (e: PriceEntry) => {
    void storePrice(e).catch(() => setMsg(t('The price could not be saved on this device.')));
  };
  const importCsv = async (f: File) => {
    // A read or save the device refuses is said here (ADR-260), never an unhandled rejection.
    try {
      await importPrices(f);
    } catch {
      setMsg(t('The prices could not be saved on this device.'));
    }
  };
  const importPrices = async (f: File) => {
    if (f.size > MAX_IMPORT_BYTES) {
      setMsg(t('That file is too large to import (over 20 MB).'));
      return;
    }
    const r = parsePricesCsv(await f.text());
    if (!r.prices.length) {
      setMsg(
        `${t('No prices imported.')} ${r.problems
          .slice(0, 3)
          .map((p) => tr(p))
          .join(' ')}`,
      );
      return;
    }
    await savePrices(r.prices);
    await reloadPrices();
    setMsg(
      `${t('{n|# price|# prices} imported', { n: r.prices.length })}${
        r.problems.length
          ? t(', {n|# row|# rows} skipped: {list}', {
              n: r.problems.length,
              list: r.problems
                .slice(0, 3)
                .map((p) => tr(p))
                .join(' '),
            })
          : ''
      }.`,
    );
  };
  const printList = () => {
    const rowsHtml = SECTIONS.map((s) => {
      const ls = lines.filter((l) => l.section === s.id);
      return ls.length
        ? `<h2>${escapeHtml(shopSectionPrint(s.id))}</h2><table><tr><th>${escapeHtml(pt('Cantitate'))}</th><th>${escapeHtml(pt('Articol'))}</th><th>${escapeHtml(pt('Detalii'))}</th><th>${escapeHtml(pt('Preț'))}</th><th>${escapeHtml(pt('Preț unitar'))}</th></tr>${ls
            .map((l) => {
              const p = linePrice(l, map, seller);
              const u = unitPrice(l, map, seller);
              return `<tr><td>${String(l.quantity).replace('.', ',')} ${escapeHtml(pt(UNIT_PRINT[l.unit]))}</td><td>${escapeHtml(l.printLabel ?? tr(l.label))}</td><td>${escapeHtml(l.printDetail ?? tr(l.detail))}</td><td>${p === null ? '' : `${formatMoney(p)} ${escapeHtml(currency)}`}</td><td>${u ? escapeHtml(unitPricePrint(u, currency)) : ''}</td></tr>`;
            })
            .join('')}</table>`
        : '';
    }).join('');
    // A single piece's title follows the print language (ADR-212, ADR-202); a project name prints as typed.
    const name =
      view.mode === 'design' && view.title === design.name ? printPieceName(design) : view.title;
    const title = escapeHtml(pt('Listă de cumpărături — {name}', { name }));
    // The estimate line in the print language too (ADR-181, ADR-260): a print never mixes languages.
    const estimate = escapeHtml(
      pt('Estimare: {total} {currency}', { total: formatMoney(est.total), currency }) +
        (est.missing.length
          ? pt(' — {n|# preț lipsă|# prețuri lipsă}', { n: est.missing.length })
          : '') +
        (est.fromSeller
          ? pt(' (prețurile tale; {n|# linie|# linii} la prețuri de vânzător: {sellers})', {
              n: est.fromSeller,
              sellers: est.sellers.join('; '),
            })
          : pt(' (prețurile tale)')),
    );
    const opened = platform().printHtml(
      title,
      `<!doctype html><meta charset="utf-8"><title>${title}</title><style>body{font:12px sans-serif;margin:16px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:3px 6px;text-align:left}h2{font-size:14px;margin:14px 0 4px}</style><h1>${title}</h1>${rowsHtml}<p>${escapeHtml(notCountedPrint())}</p><p>${estimate}</p>`,
    );
    if (!opened)
      setMsg(t('The print window was blocked. Allow pop-ups for this site, then print again.'));
  };
  const blocked = hasErrors(view);
  // ADR-008: errors block every export, like Parts CSV and Print cutting sheet.
  const blockedTitle = blocked ? t('Fix the problems listed under Checks first') : undefined;
  return (
    <div className="shopping">
      {blocked && (
        <p className="alert error blocked">
          <Icon name="alert-circle" className="sm" />
          <span>
            {t(
              'Fix the problems under Checks first; sheets are counted only for a valid design. Boards are shown in m² until then.',
            )}
          </span>
        </p>
      )}
      <div className="info-row">
        <p className="estimate" role="status">
          <strong>
            {t('Estimate: {amount} {currency}', { amount: formatMoney(est.total), currency })}
          </strong>
          {est.missing.length ? (
            <span className="warn">
              {' '}
              {t('— {n|# price|# prices} missing (incomplete)', { n: est.missing.length })}
            </span>
          ) : est.priced ? (
            <span>{t(' — every line priced')}</span>
          ) : null}
          {est.fromSeller > 0 && (
            <span className="note">
              {' '}
              {t('{n|# line|# lines} at seller prices: {sellers}', {
                n: est.fromSeller,
                sellers: est.sellers.join('; '),
              })}
            </span>
          )}
        </p>
        <InfoTip label={t('About the estimate')}>
          {t(
            'Your prices, saved on this device, come first. Otherwise a linked seller product’s price is used, as the seller published it on the date shown.',
          )}
        </InfoTip>
        <GuidanceTip topic={t('what is not counted')} align="end">
          {tr(NOT_COUNTED)}
        </GuidanceTip>
      </div>
      <div className="split-actions">
        <button
          type="button"
          className="btn sm"
          aria-pressed={editing}
          onClick={() => setEditing((v) => !v)}
        >
          <Icon name="pencil" className="sm" />
          {editing ? t('Done with prices') : t('Prices')}
        </button>
        <button
          type="button"
          className="btn sm"
          disabled={blocked}
          title={blockedTitle ?? t('Download the shopping list as CSV')}
          onClick={() =>
            download(
              `${fileName(view.title)}-shopping.csv`,
              shoppingCsvRo(
                lines,
                (l) => linePrice(l, map, seller),
                currency,
                (l) => unitPrice(l, map, seller),
              ),
              'text/csv;charset=utf-8',
            )
          }
        >
          <Icon name="download" className="sm" />
          {t('Shopping list CSV')}
        </button>
        <button
          type="button"
          className="btn sm"
          disabled={blocked}
          title={blockedTitle ?? t('Print the shopping list or save it as PDF')}
          onClick={printList}
        >
          <Icon name="printer" className="sm" />
          {t('Print shopping list')}
        </button>
        <button type="button" className="btn sm" onClick={() => setAdding(true)}>
          <Icon name="plus" className="sm" />
          {t('Add seller product')}
        </button>
      </div>
      <ProductPicker
        open={adding}
        title={t('Add seller product')}
        hint={
          projectView
            ? t('Any product of a seller, added to this project’s shopping list.')
            : t('Any product of a seller, added to this piece’s shopping list.')
        }
        offers={any}
        onClose={() => setAdding(false)}
        onPick={(o: Offer) => {
          addSellerItem({ ...refOf(o), quantity: 1 });
          setAdding(false);
        }}
      />
      {editing && (
        <div className="price-tools">
          <label className="field">
            <span>{t('Currency')}</span>
            <input
              // Remounts on a new stored value (an import), so a blur never saves the old one.
              key={currency}
              defaultValue={currency}
              onKeyDown={commitKeys}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v) setPrice({ id: CURRENCY_ID, unit: 'piece', amount: 0, text: v });
                // An emptied box shows the stored currency again: there is always one.
                else e.target.value = currency;
              }}
            />
          </label>
          <button
            type="button"
            className="btn sm"
            onClick={() => download('my-prices.csv', pricesCsv(prices), 'text/csv;charset=utf-8')}
            disabled={!prices.length}
          >
            <Icon name="download" className="sm" />
            {t('Export prices')}
          </button>
          <label className="btn sm file-btn">
            <Icon name="upload" className="sm" />
            {t('Import prices')}
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importCsv(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      )}
      {shown && (
        <p className="hint" role="status">
          {shown}
        </p>
      )}
      {SECTIONS.map((s) => {
        const ls = lines.filter((l) => l.section === s.id);
        if (!ls.length) return null;
        return (
          <section key={s.id} aria-label={SECTION_TITLE[s.id]}>
            <h3 className="list-head">{SECTION_TITLE[s.id]}</h3>
            <table className="cut shop">
              <thead>
                <tr>
                  <th scope="col" className="num">
                    {t('Qty')}
                  </th>
                  <th scope="col">{t('Item')}</th>
                  <th scope="col">{t('Details')}</th>
                  {s.id !== 'choose' && (
                    <th scope="col" className="num">
                      {t('Price')}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {ls.map((l, i) => (
                  <Line
                    key={`${l.label}-${i}`}
                    l={l}
                    map={map}
                    currency={currency}
                    editing={editing}
                    onPrice={setPrice}
                    onRemove={removePrice}
                    seller={seller}
                    projectView={projectView}
                  />
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>
  );
}

function Line({
  l,
  map,
  currency,
  editing,
  onPrice,
  onRemove,
  seller,
  projectView,
}: {
  l: ShopLine;
  map: Map<string, PriceEntry>;
  currency: string;
  editing: boolean;
  onPrice: (e: PriceEntry) => void;
  onRemove: (id: string) => void;
  seller?: SellerLookup;
  projectView: boolean;
}) {
  const e = ownEntry(l, map);
  const units = unitsFor(l);
  const storedUnit = e?.unit && units.includes(e.unit) ? e.unit : undefined;
  const [unit, setUnit] = useState<ShopUnit>(storedUnit ?? units[0]);
  const [bad, setBad] = useState(false);
  // The unit follows the stored price when it changes (first load, CSV import).
  const [seenUnit, setSeenUnit] = useState(storedUnit);
  if (seenUnit !== storedUnit) {
    setSeenUnit(storedUnit);
    if (storedUnit) setUnit(storedUnit);
  }
  const badId = useId();
  const p = linePrice(l, map, seller);
  const u = unitPrice(l, map, seller);
  const fromSeller = p !== null && priceSource(l, map, seller) === 'seller';
  // Run parts show a price once their own product prices them (ADR-206); otherwise their board's line does.
  const priced = l.section !== 'choose';
  const sellerRow =
    l.productKey !== undefined || l.itemIndex !== undefined || l.runKey !== undefined;
  return (
    <>
      <tr className={sellerRow ? 'has-seller' : undefined}>
        <td className="num">
          {l.unit === 'sheet' || l.unit === 'piece' ? l.quantity : formatNumber(l.quantity, 2)}{' '}
          {l.unit === 'sheet' ? t('{n|sheet|sheets}', { n: l.quantity }) : UNIT_SHOWN[l.unit]}
        </td>
        <td>{tr(l.label)}</td>
        <td className="note">{tr(l.detail)}</td>
        {priced && (
          <td className="num">
            {editing && l.priceKey ? (
              <span className="price-edit">
                <input
                  // Remounts on a new unit or stored price, so a blur never saves the old amount.
                  key={`${l.priceKey}|${unit}|${e?.unit}|${e?.amount}`}
                  aria-label={t('Price of {item}', { item: tr(l.label) })}
                  inputMode="decimal"
                  // The comma of the totals, without a thousands separator, which the reader refuses.
                  defaultValue={
                    e && e.unit === unit ? (e.amount / 100).toFixed(2).replace('.', ',') : ''
                  }
                  className={bad ? 'bad' : undefined}
                  // A wrong price is named, not only coloured (ADR-260).
                  aria-invalid={bad || undefined}
                  aria-describedby={bad ? badId : undefined}
                  title={bad ? t('An amount, for example 12.50') : undefined}
                  onKeyDown={(e) => commitKeys(e, () => setBad(false))}
                  onBlur={(ev) => {
                    const a = parseMoney(ev.target.value);
                    setBad(ev.target.value.trim() !== '' && a === null);
                    if (a !== null) onPrice({ id: l.priceKey!, unit, amount: a });
                    // An emptied box removes the price it showed; a unit without a price of its own shows none.
                    else if (!ev.target.value.trim() && e?.unit === unit) onRemove(e.id);
                  }}
                />
                {units.length > 1 ? (
                  <select
                    aria-label={t('Price unit of {item}', { item: tr(l.label) })}
                    value={unit}
                    onChange={(ev) => {
                      setUnit(ev.target.value as ShopUnit);
                      setBad(false);
                    }}
                  >
                    {units.map((u) => (
                      <option key={u} value={u}>
                        {u === 'piece' && l.worktop ? t('per worktop board') : PER[u]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span>{PER[unit]}</span>
                )}
                {bad && (
                  <span className="field-error" id={badId}>
                    {t('An amount, for example 12.50')}
                  </span>
                )}
              </span>
            ) : p === null && l.section === 'run' ? (
              <span className="hint">{t('with its board')}</span>
            ) : p === null ? (
              <span className="hint">
                {l.priceKey &&
                e &&
                (e.unit === 'sheet' || (e.unit === 'piece' && l.worktop)) &&
                l.sheets == null
                  ? t('sheets not laid out')
                  : '—'}
              </span>
            ) : (
              <>
                {`${formatMoney(p)} ${currency}`}
                {fromSeller && <span className="note"> {t('seller price')}</span>}
                {u && (
                  <div className="hint unit-price">
                    {t('{price} {currency} / {unit}', {
                      price: formatMoney(u.amount),
                      currency,
                      unit: UNIT_ONE[u.per],
                    })}
                  </div>
                )}
              </>
            )}
          </td>
        )}
      </tr>
      {sellerRow && (
        <tr className="seller-row">
          <td colSpan={priced ? 4 : 3}>
            <LineProduct l={l} projectView={projectView} />
          </td>
        </tr>
      )}
    </>
  );
}

/**
 * ADR-161: the seller product of a hardware line (the line's kind first) with the seller units bought per item, or
 * an added item's quantity. Boards and bands are linked under Materials.
 */
function LineProduct({ l, projectView }: { l: ShopLine; projectView: boolean }) {
  const setLineProduct = useDesign((s) => s.setHardwareProduct);
  const setRunProduct = useDesign((s) => s.setRunProduct);
  const setQuantity = useDesign((s) => s.setSellerItemQuantity);
  const setProjectQuantity = useDesign((s) => s.setProjectSellerItemQuantity);
  const project = useDesign((s) => s.project);
  const [open, setOpen] = useState(false);
  const [bad, setBad] = useState(false);
  const [badQty, setBadQty] = useState(false);
  const [seen, setSeen] = useState({ quantity: l.quantity, per: l.per });
  if (seen.quantity !== l.quantity || seen.per !== l.per) {
    setSeen({ quantity: l.quantity, per: l.per });
    setBad(false);
    setBadQty(false);
  }
  const { hardwareKind, sizeMm, runKey } = l;
  // A run part (ADR-206) is linked in the project; a hardware or fastener line in the design (ADR-161, ADR-206).
  const productKey = runKey ?? l.productKey;
  const worktop = /worktop/i.test(l.label);
  const setHardwareProduct = (key: string, hp: HardwareProduct | undefined) =>
    runKey ? setRunProduct(key, hp) : setLineProduct(key, hp);
  const offers = useCallback(
    (c: SellerCatalog[], q: string) =>
      runKey ? runPartOffers(c, worktop, q) : hardwareOffers(c, hardwareKind, sizeMm, q),
    [hardwareKind, sizeMm, runKey, worktop],
  );
  if (l.itemIndex !== undefined) {
    // In the project view only the project's own items change here (ADR-210); a piece's are changed in the piece.
    const p = l.product;
    const own =
      projectView && p && project
        ? project.sellerItems?.find((x) => x.seller === p.seller && x.id === p.id)
        : undefined;
    if (
      projectView &&
      (!own ||
        !p ||
        project?.items.some((it) =>
          it.design.sellerItems?.some((x) => x.seller === p.seller && x.id === p.id),
        ))
    )
      return null;
    const i = l.itemIndex;
    const change = (v: number) =>
      own && p ? setProjectQuantity(p.seller, p.id, v) : setQuantity(i, v);
    return (
      <span className="seller-line">
        <label className="field inline">
          <span>{t('Quantity')}</span>
          <input
            type="number"
            min={0}
            max={9999}
            step={1}
            aria-label={t('Quantity of {item}', { item: tr(l.label) })}
            // Remounts on a new stored quantity (undo), so a blur never saves the old one.
            key={l.quantity}
            defaultValue={l.quantity}
            // A wrong quantity is said, not dropped in silence (ADR-008, ADR-260).
            aria-invalid={badQty || undefined}
            aria-describedby={badQty ? `qty-${i}-err` : undefined}
            onKeyDown={(e) => commitKeys(e, () => setBadQty(false))}
            onBlur={(e) => {
              // An empty box is not 0: 0 removes the product.
              const v = e.target.value.trim() === '' ? NaN : Number(e.target.value);
              const ok = Number.isInteger(v) && v >= 0 && v <= 9999;
              setBadQty(!ok);
              if (ok) change(v);
            }}
          />
        </label>
        {badQty && (
          <span className="field-error" id={`qty-${i}-err`}>
            {t('Whole number from {min} to {max}.', { min: 0, max: 9999 })}
          </span>
        )}
        <button type="button" className="btn sm ghost" onClick={() => change(0)}>
          {t('Remove')}
        </button>
      </span>
    );
  }
  if (!productKey) return null;
  const item = tr(l.label);
  return (
    <span className="seller-line">
      {l.product && (
        <span className="note">{t('Seller product: {name}', { name: l.product.name })}</span>
      )}
      <button
        type="button"
        className="btn sm outline"
        aria-label={t('Product for {item}', { item })}
        onClick={() => setOpen(true)}
      >
        <Icon name="search" className="sm" />
        {t('Product')}
      </button>
      {l.product && (
        <>
          <label className="field inline">
            <span>{t('Seller units per item')}</span>
            <input
              inputMode="decimal"
              aria-label={t('Seller units per item for {item}', { item })}
              key={l.per}
              defaultValue={String(l.per ?? 1)}
              className={bad ? 'bad' : undefined}
              aria-invalid={bad || undefined}
              aria-describedby={bad ? `per-${productKey}-err` : undefined}
              onKeyDown={(e) => commitKeys(e, () => setBad(false))}
              onBlur={(e) => {
                const v = Number(e.target.value.trim().replace(',', '.'));
                const ok = validPer(v);
                setBad(!ok);
                if (ok && l.product) setHardwareProduct(productKey, { ...l.product, per: v });
              }}
            />
          </label>
          {bad && (
            <span className="field-error" id={`per-${productKey}-err`}>
              {t('A number above 0, for example 1 or 0.5.')}
            </span>
          )}
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => setHardwareProduct(productKey, undefined)}
          >
            {t('Unlink')}
          </button>
        </>
      )}
      <ProductPicker
        open={open}
        title={t('Product for {item}', { item })}
        hint={
          runKey
            ? t(
                'Boards and worktops first. A product priced per piece or per metre prices this part instead of its board.',
              )
            : t(
                'Products of this kind first (runners of the same length first). The price counts 1 seller unit per item until you change it.',
              )
        }
        offers={offers}
        onClose={() => setOpen(false)}
        onPick={(o: Offer) => {
          setHardwareProduct(productKey, { ...refOf(o), per: l.per ?? 1 });
          setOpen(false);
        }}
      />
    </span>
  );
}
