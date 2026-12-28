// ADR-326: one board's look, labels, sheet, stock, picture, seller product and edge bands (web MaterialsPanel).
import { latest } from './latest';
import {
  bandFromList,
  bandsForBoard,
  bandText,
  KINDS,
  MAKERS,
  type Band,
  type Decor,
} from '@furniture-builder/core/materials';
import { sheetOf } from '@furniture-builder/core/design';
import { isHexColour } from '@furniture-builder/core/guards';
import {
  bandFromOffer,
  bandOffers,
  boardOffers,
  boardPatch,
  type Offer,
  type SellerCatalog,
} from '@furniture-builder/core/sellers';
import { FINISHES, MAX_TILE } from '@furniture-builder/core/surface';
import type { Design, EdgeBand, Material } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useCallback, useState, type ReactNode, useEffect } from 'react';
import { Image, StyleSheet } from 'react-native';
import { BandEditor } from './BandEditor';
import { pickBoardPicture, pictureUri } from './boardPicture';
import { Button } from './Button';
import type { Edit } from './edit';
import { Choice, Commit, Line, Note, Status } from './form';
import { patchBoard, removeBoard, setBand, setDecor, whole } from './pieceSettings';
import { ProductPicker } from './ProductPicker';
import { confirmRemove, Fold, Mm, Picker, type Apply } from './SettingsFields';

const decorText = (d: Decor) =>
  t('{maker} {code} {name}, {n} mm', {
    maker: d.makerText,
    code: d.code,
    name: d.name,
    n: d.thickness,
  });

const bandLabel = (b: Band) => `${b.makerText} ${b.code} ${b.name} · ${bandText(bandFromList(b))}`;

export function BoardFields(props: {
  design: Design;
  material: Material;
  decors: Decor[];
  bands: Band[];
  round: number;
  apply: Apply;
}) {
  const { design, material: m, decors, bands, round, apply } = props;
  const name = tr(m.name);
  const patch = (p: Partial<Material>) => apply(patchBoard(design, m.id, p));
  const sheet = sheetOf(m);
  const { matching, others } = bandsForBoard(bands, m);
  const [front, setFront] = useState(!!m.frontBand);
  const sheetField = (
    label: string,
    key: 'length' | 'width' | 'trim',
    min: number,
    max: number,
  ) => (
    <Mm
      label={label}
      value={sheet[key]}
      min={min}
      max={max}
      round={round}
      apply={apply}
      edit={(v) => patchBoard(design, m.id, { sheet: { ...sheet, [key]: v } })}
    />
  );
  return (
    <Fold title={t('Board {name}', { name })}>
      <Commit
        key={`name:${m.name}:${round}`}
        label={t('Board name')}
        value={name}
        onCommit={(v) => patch({ name: v.trim() })}
      />
      <Commit
        key={`th:${m.thickness}:${round}`}
        label={t('Thickness, mm')}
        value={String(m.thickness)}
        number
        onCommit={(text) => patch({ thickness: whole(text) })}
      />
      <Choice<number>
        label={t('Common thickness (mm)')}
        value={m.thickness}
        options={[16, 18, 22].map((v) => ({ value: v, label: String(v) }))}
        onChange={(thickness) => patch({ thickness })}
      />
      <Commit
        key={`colour:${m.color}:${round}`}
        label={t('{name} colour', { name })}
        value={m.color}
        onCommit={(text) =>
          apply(
            isHexColour(text.trim())
              ? patchBoard(design, m.id, { color: text.trim().toLowerCase() })
              : { ok: false, errors: [t('Enter a colour as #rrggbb.')] },
          )
        }
      />
      <Button
        label={t('Has grain')}
        name={`${t('Has grain')}: ${name}`}
        toggle
        on={m.grain}
        onPress={() => patch({ grain: !m.grain })}
      />
      <Choice
        label={t('Finish')}
        value={m.finish ?? 'matte'}
        options={FINISHES.map((f) => ({ value: f.value, label: tr(f.label) }))}
        onChange={(finish) => patch({ finish })}
      />
      <Choice
        label={t('Manufacturer')}
        value={m.maker ?? ''}
        options={[
          { value: '', label: t('Not set') },
          ...MAKERS.map((x) => ({
            value: x.value,
            label: x.value === 'other' ? t('Other') : x.label,
          })),
        ]}
        onChange={(v) => patch({ maker: v || undefined })}
      />
      <Choice
        label={t('Type')}
        value={m.kind ?? ''}
        options={[
          { value: '', label: t('Not set') },
          ...KINDS.map((k) => ({ value: k.value, label: tr(k.label) })),
        ]}
        onChange={(v) => patch({ kind: v || undefined })}
      />
      {decors.length > 0 && (
        <Picker
          title={t('Decor from your list for {name}', { name })}
          items={decors}
          text={decorText}
          noneLabel={t('Not from the list')}
          onPick={(d) => apply(setDecor(design, m.id, d))}
        />
      )}
      <SellerBoard material={m} patch={patch} />
      {sheetField(t('Sheet length'), 'length', 300, 6000)}
      {sheetField(t('Sheet width'), 'width', 300, 3000)}
      {sheetField(t('Trim each edge'), 'trim', 0, 50)}
      <Mm
        label={t('Sheets in stock')}
        value={sheet.count ?? 0}
        min={0}
        max={999}
        mm={false}
        round={round}
        apply={apply}
        edit={(v) => patchBoard(design, m.id, { sheet: { ...sheet, count: v === 0 ? null : v } })}
      />
      <Note>{t('0 = buy as needed')}</Note>
      <Picture design={design} material={m} round={round} apply={apply} />

      {bands.length > 0 && (
        <Picker
          title={t('Edge band for {name}', { name })}
          items={[...matching, ...others]}
          text={bandLabel}
          noneLabel={t('Not named')}
          onPick={(b) => apply(setBand(design, m.id, b))}
        />
      )}
      <BandEditor
        title={t('Edge band')}
        value={m.band}
        empty={t(
          "Not named: the shopping list puts this board's banding under To choose before buying.",
        )}
        onChange={(band) => patch({ band })}
      />
      <SellerBand material={m} apply={apply} design={design} />
      <Button
        label={t('Fronts banded differently')}
        toggle
        on={front || !!m.frontBand}
        onPress={() => {
          const on = !(front || !!m.frontBand);
          setFront(on);
          if (!on && m.frontBand) patch({ frontBand: undefined });
        }}
      />
      {(front || !!m.frontBand) && (
        <>
          <BandEditor
            title={t('Front edge band')}
            value={m.frontBand}
            empty={t(
              "Doors and drawer fronts of this board use the board's band until this one is complete.",
            )}
            onChange={(frontBand) => patch({ frontBand })}
          />
          <SellerBand material={m} apply={apply} design={design} front />
        </>
      )}
      <Button
        label={t('Remove board')}
        name={`${t('Remove board')}: ${name}`}
        onPress={() =>
          confirmRemove(t('Remove the board “{name}”?', { name }), t('Remove board'), () =>
            apply(removeBoard(design, m.id)),
          )
        }
      />
    </Fold>
  );
}

/** A seller's board (bundled catalogs): its name, thickness, sheet and labels as the seller states them. */
function SellerBoard({
  material: m,
  patch,
}: {
  material: Material;
  patch: (p: Partial<Material>) => void;
}) {
  const [open, setOpen] = useState(false);
  const offers = useCallback((c: SellerCatalog[], q: string) => boardOffers(c, m, q), [m]);
  return (
    <>
      <Button label={t('Product from a seller')} onPress={() => setOpen(true)} />
      {m.product && (
        <>
          <Line>{t('Seller product: {name}', { name: m.product.name })}</Line>
          <Button label={t('Unlink')} onPress={() => patch({ product: undefined })} />
        </>
      )}
      {open && (
        <ProductPicker
          title={t('Product from a seller for {name}', { name: tr(m.name) })}
          hint={t(
            'Boards and worktops, {n} mm first. The pick sets the name, thickness, sheet size and labels; grain and the look stay.',
            { n: m.thickness },
          )}
          offers={offers}
          onClose={() => setOpen(false)}
          onPick={(o: Offer) => {
            setOpen(false);
            patch(boardPatch(o, m));
          }}
        />
      )}
    </>
  );
}

function SellerBand(props: { design: Design; material: Material; apply: Apply; front?: boolean }) {
  const { design, material: m, apply, front } = props;
  const [open, setOpen] = useState(false);
  const band = front ? m.frontBand : m.band;
  const offers = useCallback((c: SellerCatalog[], q: string) => bandOffers(c, m, q), [m]);
  const put = (b: EdgeBand) =>
    apply(patchBoard(design, m.id, front ? { frontBand: b } : { band: b }));
  return (
    <>
      <Button
        label={front ? t('Front band from a seller') : t('Band from a seller')}
        onPress={() => setOpen(true)}
      />
      {band?.product && (
        <>
          <Line>{t('Seller product: {name}', { name: band.product.name })}</Line>
          <Button
            label={t('Unlink')}
            name={`${t('Unlink')}: ${front ? t('Front edge band') : t('Edge band')}`}
            onPress={() => {
              const { product: _drop, ...rest } = band;
              void _drop;
              put(rest);
            }}
          />
        </>
      )}
      {open && (
        <ProductPicker
          title={t('Edge band from a seller for {name}', { name: tr(m.name) })}
          hint={t(
            'Bands at least {n} mm wide, the same decor code first. The pick sets type, thickness, width and code.',
            { n: m.thickness },
          )}
          offers={offers}
          onClose={() => setOpen(false)}
          onPick={(o: Offer) => {
            setOpen(false);
            const b = bandFromOffer(o, band);
            if (b) put(b);
            else
              apply({
                ok: false,
                errors: [t('The seller states no thickness or width for this band.')],
              });
          }}
        />
      )}
    </>
  );
}

function Picture(props: { design: Design; material: Material; round: number; apply: Apply }) {
  const { design, material: m, round, apply } = props;
  const img = m.image;
  const name = tr(m.name);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const uri = img ? pictureUri(img.id) : undefined;
  // The piece may be edited while the picture is prepared.
  const [now] = useState(() => latest<Design>());
  useEffect(() => now.set(design));
  const pick = async () => {
    setBusy(true);
    setProblem(undefined);
    const r = await pickBoardPicture();
    setBusy(false);
    if (!r) return;
    if (!r.ok)
      return setProblem(
        `${r.problem} ${img ? t('The board keeps its current picture.') : t('The board keeps its plain colour.')}`,
      );
    apply(
      patchBoard(now.get() ?? design, m.id, {
        color: r.color,
        image: { ...r.image, turn: img?.turn },
      }),
    );
  };
  const tile = (label: string, key: 'tileLength' | 'tileWidth'): ReactNode => (
    <Mm
      label={label}
      value={img![key]}
      min={1}
      max={MAX_TILE}
      round={round}
      apply={apply}
      edit={(v): Edit => patchBoard(design, m.id, { image: { ...img!, [key]: v } })}
    />
  );
  return (
    <>
      {uri && (
        <Image
          source={{ uri }}
          style={styles.thumb}
          accessibilityLabel={t('Picture of {name}', { name })}
        />
      )}
      {img && !uri && (
        <Note>
          {t(
            'The picture {name} is not on this device. The plain colour is shown; add the picture again to see it.',
            { name: img.name },
          )}
        </Note>
      )}
      <Button
        label={busy ? t('Preparing picture…') : img ? t('Replace picture') : t('Add a picture')}
        name={
          img ? t('Replace picture for {name}', { name }) : t('Add a picture for {name}', { name })
        }
        disabled={busy}
        onPress={() => void pick()}
      />
      <Status text={problem} error />
      {img && (
        <>
          <Button
            label={t('Remove picture')}
            onPress={() =>
              confirmRemove(
                t('Remove the picture from {name}?', { name }),
                t('Remove picture'),
                () => apply(patchBoard(design, m.id, { image: undefined })),
              )
            }
          />
          {tile(t('One picture covers, along the grain'), 'tileLength')}
          {tile(t('One picture covers, across'), 'tileWidth')}
          <Button
            label={t('Turn picture 90°')}
            toggle
            on={!!img.turn}
            onPress={() => apply(patchBoard(design, m.id, { image: { ...img, turn: !img.turn } }))}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({ thumb: { width: 96, height: 96, borderRadius: 8 } });
