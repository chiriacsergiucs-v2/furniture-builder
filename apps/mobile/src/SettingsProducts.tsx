// ADR-326: the settings of frames (bed, table, chair, bench, stool, daybed), front-only panels and loose panel sets
// (web src/ui/Editors.tsx and Inspector.tsx).
import { boardChoices } from '@furniture-builder/core/boards';
import { MAX_LOOSE, MAX_UNDER_DRAWERS } from '@furniture-builder/core/design';
import { seatingDefaults, underDefaults } from '@furniture-builder/core/frame';
import { HANDLE_DEPTH_MAX, POSITION_MAX } from '@furniture-builder/core/limits';
import { materialKey } from '@furniture-builder/core/projectModel';
import type {
  Design,
  FrameParams,
  LoosePanel,
  PanelLie,
  PanelParams,
} from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Commit, Heading, Note } from './form';
import {
  addLoosePanel,
  patchFrame,
  patchLoosePanel,
  patchPanel,
  patchPanelSet,
  removeLoosePanel,
  setLoosePanelBoard,
} from './pieceSettings';
import { Fold, Mm, Picker, type Apply } from './SettingsFields';
import { confirm } from './projectFields';

type Props = { design: Design; round: number; apply: Apply };

/** Typical mattress sizes (EU, UK, US). Check the mattress you buy. */
const MATTRESSES: [number, number, () => string][] = [
  [900, 2000, () => t('EU single')],
  [1400, 2000, () => t('EU double')],
  [1600, 2000, () => t('EU queen')],
  [1800, 2000, () => t('EU king')],
  [900, 1900, () => t('UK single')],
  [1350, 1900, () => t('UK double')],
  [1500, 2000, () => t('UK king')],
  [965, 1905, () => t('US twin')],
  [1372, 1905, () => t('US full')],
  [1524, 2032, () => t('US queen')],
  [1930, 2032, () => t('US king')],
];

const frameName = (p: FrameParams) =>
  p.bed
    ? p.bed.tierGap > 0
      ? t('Bunk bed')
      : t('Bed')
    : {
        table: () => t('Table'),
        bench: () => t('Bench'),
        stool: () => t('Stool'),
        chair: () => t('Chair'),
        bed: () => t('Bed'),
      }[p.kind]();

export function FrameSettings({ design, round, apply }: Props) {
  if (design.product.kind !== 'frame') return null;
  const p = design.product.params;
  const b = p.bed;
  const set = (patch: Partial<FrameParams>) => apply(patchFrame(design, patch));
  const mm = (
    key: string,
    label: string,
    value: number,
    min: number,
    max: number,
    patch: (v: number) => Partial<FrameParams>,
    unit = true,
  ) => (
    <Mm
      key={`${design.id}:${key}`}
      label={label}
      value={value}
      min={min}
      max={max}
      mm={unit}
      round={round}
      apply={apply}
      edit={(v) => patchFrame(design, patch(v))}
    />
  );
  const bed = (patch: Partial<NonNullable<FrameParams['bed']>>) => ({ bed: { ...b!, ...patch } });
  const side = (value: 'left' | 'right') => value;
  return (
    <>
      <Heading>{frameName(p)}</Heading>
      <Note>
        {t(
          'Legs, rails and slats are solid timber listed by length; tops and boards come from sheets.',
        )}
      </Note>
      {b ? (
        <>
          {mm('mw', t('Mattress width'), b.mattress.w, 300, 2200, (w) =>
            bed({ mattress: { ...b.mattress, w } }),
          )}
          {mm('ml', t('Mattress length'), b.mattress.l, 600, 2300, (l) =>
            bed({ mattress: { ...b.mattress, l } }),
          )}
          <Picker
            title={t('Mattress size')}
            items={MATTRESSES.map(([w, l, name]) => ({ id: `${w}x${l}`, w, l, name }))}
            text={(x) => `${x.name()} ${x.w} × ${x.l}`}
            noneLabel={t('Keep {size}', { size: `${b.mattress.w} × ${b.mattress.l}` })}
            onPick={(x) => x && set(bed({ mattress: { w: x.w, l: x.l } }))}
          />
          <Note>{t('Typical sizes; check the mattress you buy.')}</Note>
          {mm('cl', t('Clearance each side'), b.clearance, 0, 50, (clearance) =>
            bed({ clearance }),
          )}
          {mm('dh', t('Slats top above floor'), b.deckHeight, 150, 900, (deckHeight) =>
            bed({ deckHeight }),
          )}
          {mm('rh', t('Side rail height'), b.railHeight, 100, 500, (railHeight) =>
            bed({ railHeight }),
          )}
          {mm('hh', t('Headboard height'), b.headboardHeight, 200, 2000, (headboardHeight) =>
            bed({ headboardHeight }),
          )}
          {mm('fh', t('Footboard height'), b.footboardHeight, 0, 2000, (footboardHeight) =>
            bed({ footboardHeight }),
          )}
          <Note>{t('0 = just above the rails')}</Note>
          {mm('sh', t('Side panel height'), b.sidePanelHeight, 0, 1500, (sidePanelHeight) =>
            bed({ sidePanelHeight }),
          )}
          <Note>{t('0 = none (daybed back)')}</Note>
          {b.sidePanelHeight > 0 && (
            <Choice<'left' | 'right'>
              label={t('Side panel end')}
              value={b.sidePanelEnd ?? 'left'}
              options={[
                { value: side('left'), label: t('Left') },
                { value: side('right'), label: t('Right') },
              ]}
              onChange={(v) => {
                // ADR-207: absent = left.
                const { sidePanelEnd: _e, ...rest } = b;
                void _e;
                set({ bed: v === 'right' ? { ...rest, sidePanelEnd: 'right' } : rest });
              }}
            />
          )}
        </>
      ) : (
        <>
          <Choice<'panel' | 'slats'>
            label={p.kind === 'table' ? t('Top@@table') : t('Seat')}
            value={p.top}
            options={[
              { value: 'panel', label: t('One board') },
              { value: 'slats', label: t('Slats') },
            ]}
            onChange={(top) => set({ top })}
          />
          {(p.kind === 'chair' || p.kind === 'bench') && (
            <Seating design={design} round={round} apply={apply} />
          )}
          <Fold title={t('Legs, rails and stretchers')}>
            {mm('lw', t('Leg width'), p.leg.w, 15, 200, (w) => ({ leg: { ...p.leg, w } }))}
            {mm('ld', t('Leg depth'), p.leg.d, 15, 200, (d) => ({ leg: { ...p.leg, d } }))}
            {mm('li', t('Legs set in'), p.legInset, 0, 300, (legInset) => ({ legInset }))}
            {mm('ah', t('Rail height'), p.apron.height, 0, 300, (height) => ({
              apron: { ...p.apron, height },
            }))}
            <Note>{t('0 = no rails')}</Note>
            {mm('at', t('Rail thickness'), p.apron.thickness, 10, 60, (thickness) => ({
              apron: { ...p.apron, thickness },
            }))}
            <Choice<FrameParams['stretchers']>
              label={t('Stretchers')}
              value={p.stretchers}
              options={[
                { value: 'none', label: t('None') },
                { value: 'box', label: t('All round') },
                { value: 'h', label: t('H') },
              ]}
              onChange={(stretchers) => set({ stretchers })}
            />
            {p.stretchers !== 'none' &&
              mm('sh2', t('Stretchers above floor'), p.stretcherHeight, 50, 800, (v) => ({
                stretcherHeight: v,
              }))}
            {p.kind === 'table' && (
              <Button
                label={t('Lower shelf')}
                toggle
                on={!!p.shelf}
                onPress={() => set({ shelf: p.shelf ? null : { height: 150 } })}
              />
            )}
            {p.shelf &&
              mm('ls', t('Shelf top above floor'), p.shelf.height, 50, 800, (height) => ({
                shelf: { height },
              }))}
          </Fold>
        </>
      )}
      {mm('slw', t('Slat width'), p.slats.width, 20, 200, (width) => ({
        slats: { ...p.slats, width },
      }))}
      {mm('slt', t('Slat thickness'), p.slats.thickness, 8, 60, (thickness) => ({
        slats: { ...p.slats, thickness },
      }))}
      {mm('slg', t('Slat gap'), p.slats.gap, 0, 200, (gap) => ({ slats: { ...p.slats, gap } }))}
      {(p.kind === 'bed' || p.kind === 'table') && (
        <>
          <Button
            label={tr('Drawers under')}
            toggle
            on={!!p.under}
            onPress={() => set({ under: p.under ? undefined : underDefaults(p) })}
          />
          {p.under && (
            <>
              {mm(
                'un',
                t('Drawers'),
                p.under.drawers,
                1,
                MAX_UNDER_DRAWERS,
                (drawers) => ({ under: { ...p.under!, drawers } }),
                false,
              )}
              {mm('uh', t('Cabinet height'), p.under.height, 80, 800, (height) => ({
                under: { ...p.under!, height },
              }))}
              {mm('ud', t('Cabinet depth'), p.under.depth, 200, 900, (depth) => ({
                under: { ...p.under!, depth },
              }))}
              {p.kind === 'bed' && (
                <Choice<'left' | 'right'>
                  label={t('Opening side')}
                  value={p.under.side ?? 'right'}
                  options={[
                    { value: 'left', label: t('Left') },
                    { value: 'right', label: t('Right') },
                  ]}
                  onChange={(v) => {
                    const { side: _s, ...rest } = p.under!;
                    void _s;
                    set({ under: v === 'left' ? { ...rest, side: 'left' } : rest });
                  }}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

/** Back, reclining, footrest, arm rests, lifting backrest and base of a chair or bench. */
function Seating({ design, round, apply }: Props) {
  if (design.product.kind !== 'frame') return null;
  const p = design.product.params;
  const set = (patch: Partial<FrameParams>) => apply(patchFrame(design, patch));
  const mm = (
    key: string,
    label: string,
    value: number,
    min: number,
    max: number,
    patch: (v: number) => Partial<FrameParams>,
    unit = true,
  ) => (
    <Mm
      key={`${design.id}:${key}`}
      label={label}
      value={value}
      min={min}
      max={max}
      mm={unit}
      round={round}
      apply={apply}
      edit={(v) => patchFrame(design, patch(v))}
    />
  );
  return (
    <>
      <Button
        label={t('Back@@chair')}
        toggle
        on={!!p.back}
        onPress={() =>
          set({
            back: p.back
              ? null
              : {
                  seatHeight: Math.min(460, p.height - 300),
                  style: 'slats',
                  count: 4,
                  railHeight: 60,
                  angleDeg: 8,
                },
          })
        }
      />
      {p.back && (
        <>
          {mm('seat', t('Seat height'), p.back.seatHeight, 200, 900, (seatHeight) => ({
            back: { ...p.back!, seatHeight },
          }))}
          <Choice<'slats' | 'panel'>
            label={t('Back of')}
            value={p.back.style}
            options={[
              { value: 'slats', label: t('Slats') },
              { value: 'panel', label: t('A panel') },
            ]}
            onChange={(style) => set({ back: { ...p.back!, style } })}
          />
          {p.back.style === 'slats' &&
            mm(
              'count',
              t('Back slats'),
              p.back.count,
              1,
              12,
              (count) => ({ back: { ...p.back!, count } }),
              false,
            )}
          {!p.recline &&
            mm(
              'rake',
              t('Back rake, degrees'),
              p.back.angleDeg ?? 0,
              0,
              25,
              (angleDeg) => ({ back: { ...p.back!, angleDeg } }),
              false,
            )}
          {!p.recline && <Note>{t('Leans back from upright; 8° is typical')}</Note>}
          {p.recline && (
            <Choice<number>
              label={t('Reclining position shown')}
              value={p.recline.at}
              options={p.recline.positions.map((a, i) => ({ value: i, label: `${a}°` }))}
              onChange={(at) => set({ recline: { ...p.recline!, at } })}
            />
          )}
          <Button
            label={t('Reclining back (bought mechanism)')}
            toggle
            on={!!p.recline}
            onPress={() => set({ recline: p.recline ? null : seatingDefaults(p.width).recline })}
          />
          {p.recline && (
            <Button
              label={t('Footrest')}
              toggle
              on={!!p.recline.footrest}
              onPress={() =>
                set({
                  recline: {
                    ...p.recline!,
                    footrest: p.recline!.footrest
                      ? null
                      : seatingDefaults(p.width, undefined, p.recline!.positions).footrest,
                  },
                })
              }
            />
          )}
          <Button
            label={t('Arm rests')}
            toggle
            on={!!p.arms}
            onPress={() =>
              set({ arms: p.arms ? null : seatingDefaults(p.width, p.back?.seatHeight).arms })
            }
          />
        </>
      )}
      {p.arms &&
        mm('arms', t('Arm rest top above floor'), p.arms.height, 200, 1500, (height) => ({
          arms: { height },
        }))}
      {p.kind === 'bench' && !p.back && p.top === 'slats' && (
        <Button
          label={t('Lifting backrest (bought prop)')}
          toggle
          on={!!p.backrest}
          onPress={() => set({ backrest: p.backrest ? null : seatingDefaults(p.width).backrest })}
        />
      )}
      {p.backrest && (
        <>
          {mm('brl', t('Backrest length'), p.backrest.length, 100, 2000, (length) => ({
            backrest: { ...p.backrest!, length },
          }))}
          <Choice<number>
            label={t('Backrest position shown')}
            value={p.backrest.at}
            options={p.backrest.positions.map((a, i) => ({ value: i, label: `${a}°` }))}
            onChange={(at) => set({ backrest: { ...p.backrest!, at } })}
          />
          <Choice<'left' | 'right'>
            label={t('Backrest end')}
            value={p.backrest.end ?? 'left'}
            options={[
              { value: 'left', label: t('Left') },
              { value: 'right', label: t('Right') },
            ]}
            onChange={(v) => {
              // ADR-207: absent = left.
              const { end: _e, ...rest } = p.backrest!;
              void _e;
              set({ backrest: v === 'right' ? { ...rest, end: 'right' } : rest });
            }}
          />
        </>
      )}
      {p.kind === 'chair' && (
        <Choice<'legs' | 'bought'>
          label={t('Stands on')}
          value={p.base ?? 'legs'}
          options={[
            { value: 'legs', label: t('Legs') },
            { value: 'bought', label: t('Bought base (gas lift)') },
          ]}
          onChange={(base) => set({ base })}
        />
      )}
    </>
  );
}

const PURPOSE: Record<PanelParams['purpose'], () => string> = {
  dishwasher: () => t('Dishwasher front'),
  fridge: () => t('Fridge door'),
  cover: () => t('Cover panel'),
  filler: () => t('Filler'),
};

/** A front with no carcass behind it. */
export function PanelSettings({ design, round, apply }: Props) {
  if (design.product.kind !== 'panel') return null;
  const p = design.product.params;
  const set = (patch: Partial<PanelParams>) => apply(patchPanel(design, patch));
  const boards = design.materials.filter((m) => m.stock !== 'solid');
  const handle = p.handle?.kind === 'bar' || p.handle?.kind === 'knob' ? p.handle.kind : 'none';
  return (
    <>
      <Heading>{PURPOSE[p.purpose]()}</Heading>
      <Note>{t('A front with no carcass behind it.')}</Note>
      <Note>
        {t(
          "Line it up with the neighbouring fronts; the fixing kit and its positions come from the appliance's installation drawing.",
        )}
      </Note>
      <Choice<PanelParams['purpose']>
        label={t('Used as')}
        value={p.purpose}
        options={(Object.keys(PURPOSE) as PanelParams['purpose'][]).map((k) => ({
          value: k,
          label: PURPOSE[k](),
        }))}
        onChange={(purpose) => set({ purpose })}
      />
      <Mm
        label={t('Width')}
        value={p.width}
        min={20}
        max={3000}
        round={round}
        apply={apply}
        edit={(width) => patchPanel(design, { width })}
      />
      <Mm
        label={t('Height')}
        value={p.height}
        min={50}
        max={3000}
        round={round}
        apply={apply}
        edit={(height) => patchPanel(design, { height })}
      />
      <Choice
        label={t('Board')}
        value={p.materialId}
        options={boards.map((m) => ({ value: m.id, label: `${tr(m.name)}, ${m.thickness}` }))}
        onChange={(materialId) => set({ materialId })}
      />
      {(p.purpose === 'dishwasher' || p.purpose === 'fridge') && (
        <Choice<'none' | 'bar' | 'knob'>
          label={t('Handle')}
          value={handle}
          options={[
            { value: 'none', label: t('None') },
            { value: 'bar', label: t('Bar') },
            { value: 'knob', label: t('Knob') },
          ]}
          onChange={(v) =>
            set({ handle: v === 'none' ? null : { kind: v, holeSpacing: 128, position: 'top' } })
          }
        />
      )}
      {(p.purpose === 'dishwasher' || p.purpose === 'fridge') && handle !== 'none' && (
        <>
          <Mm
            key={`${design.id}:hd`}
            label={t('Handle depth')}
            value={p.handle?.depth ?? 0}
            min={0}
            max={HANDLE_DEPTH_MAX}
            round={round}
            apply={apply}
            edit={(v) => patchPanel(design, { handle: { ...p.handle!, depth: v || undefined } })}
          />
          <Note>{t('How far the handle stands out. 0 = not set.')}</Note>
        </>
      )}
    </>
  );
}

const LIES: [PanelLie, () => string][] = [
  ['flat-x', () => t('Flat, length left to right')],
  ['flat-z', () => t('Flat, length front to back')],
  ['edge-x', () => t('On edge, length left to right')],
  ['edge-z', () => t('On edge, length front to back')],
  ['up-x', () => t('Upright, facing the front')],
  ['up-z', () => t('Upright, facing the side')],
];

/** Loose panels (ADR-041): a list of cut sizes, and the screwed joints between the placed ones. */
export function PanelSetSettings({ design, round, apply }: Props) {
  const [decors] = useState(() => phone.decors());
  if (design.product.kind !== 'panels') return null;
  const p = design.product.params;
  const choices = boardChoices(null, design, decors).filter((c) => c.board.stock !== 'solid');
  const keyOf = (id: string) => {
    const m = design.materials.find((x) => x.id === id);
    return m ? materialKey(m) : '';
  };
  const panel = (lp: LoosePanel) => {
    const name = lp.name || t('Panel');
    const change = (patch: Partial<LoosePanel>) => apply(patchLoosePanel(design, lp.id, patch));
    const size = (key: 'length' | 'width' | 'quantity', label: string, max: number, mm = true) => (
      <Mm
        label={label}
        value={lp[key]}
        min={1}
        max={max}
        mm={mm}
        round={round}
        apply={apply}
        edit={(v) => patchLoosePanel(design, lp.id, { [key]: v })}
      />
    );
    const at = (key: 'x' | 'y' | 'z', label: string) => (
      <Mm
        label={label}
        value={lp.place![key]}
        min={0}
        max={POSITION_MAX}
        round={round}
        apply={apply}
        edit={(v) => patchLoosePanel(design, lp.id, { place: { ...lp.place!, [key]: v } })}
      />
    );
    return (
      <Fold
        key={lp.id}
        title={`${name} — ${lp.length} × ${lp.width}${lp.quantity > 1 ? ` ×${lp.quantity}` : ''}`}
      >
        <Commit
          key={`${lp.name}:${round}`}
          label={t('Name')}
          value={lp.name}
          onCommit={(v) => change({ name: v.trim() })}
        />
        {size('length', t('Length'), 5000)}
        {size('width', t('Width'), 3000)}
        {size('quantity', t('Quantity'), MAX_LOOSE, false)}
        <Choice
          label={t('Board')}
          value={keyOf(lp.materialId)}
          options={choices.map((c) => ({ value: c.key, label: c.label }))}
          onChange={(key) => {
            const c = choices.find((x) => x.key === key);
            if (c) apply(setLoosePanelBoard(design, lp.id, c.board));
          }}
        />
        <Button
          label={t('Placed in the assembly')}
          toggle
          on={!!lp.place}
          onPress={() =>
            change(
              lp.place
                ? { place: undefined }
                : { place: { x: 0, y: 0, z: 0, lie: 'flat-x' }, quantity: 1 },
            )
          }
        />
        {lp.place && (
          <>
            <Choice<PanelLie>
              label={t('Lies')}
              value={lp.place.lie}
              options={LIES.map(([value, label]) => ({ value, label: label() }))}
              onChange={(lie) => change({ place: { ...lp.place!, lie } })}
            />
            {at('x', t('x (from left)'))}
            {at('y', t('y (from floor)'))}
            {at('z', t('z (from back)'))}
          </>
        )}
        <Button
          label={t('Remove panel')}
          name={`${t('Remove panel')}: ${name}`}
          disabled={p.panels.length < 2}
          onPress={() =>
            confirm(t('Remove the panel “{name}”?', { name }), t('Remove panel'), () =>
              apply(removeLoosePanel(design, lp.id)),
            )
          }
        />
      </Fold>
    );
  };
  return (
    <>
      <Heading>{t('Loose panels')}</Heading>
      <Note>
        {t(
          'Parts known by their cut sizes. They go to the cut list and sheets. Parts with a known place are built where they sit; the rest lie in a pile beside them.',
        )}
      </Note>
      {p.note && <Note>{p.note}</Note>}
      {p.panels.map(panel)}
      <Button
        label={t('Add panel')}
        disabled={p.panels.length >= MAX_LOOSE}
        onPress={() => apply(addLoosePanel(design))}
      />
      <Joints design={design} round={round} apply={apply} />
    </>
  );
}

/** Screwed joints between placed panels; screws are the user's choice. */
function Joints({ design, apply }: Props) {
  const [a, setA] = useState(''),
    [b, setB] = useState('');
  if (design.product.kind !== 'panels') return null;
  const p = design.product.params;
  const placed = p.panels.filter((lp) => lp.place);
  const joints = p.joints ?? [];
  if (placed.length < 2 && !joints.length) return null;
  const name = (id: string) => p.panels.find((lp) => lp.id === id)?.name ?? id;
  const opts = placed.map((lp) => ({ value: lp.id, label: lp.name }));
  // A chosen panel that has since been removed gives way to the default.
  const choose = (id: string, i: number) =>
    opts.some((o) => o.value === id) ? id : (opts[i]?.value ?? '');
  const from = choose(a, 0),
    to = choose(b, 1);
  return (
    <>
      <Heading>{t('Screwed joints')}</Heading>
      <Note>
        {t('Screw type, length and count are your choice for the board (guidance only).')}
      </Note>
      {!joints.length && <Note>{t('No joints yet.')}</Note>}
      {joints.map((j, i) => (
        <Button
          key={`${j.a}-${j.b}-${i}`}
          label={t('Remove joint: {a} to {b}', { a: name(j.a), b: name(j.b) })}
          onPress={() =>
            confirm(
              t('Remove the joint of {a} and {b}?', { a: name(j.a), b: name(j.b) }),
              t('Remove'),
              () => apply(patchPanelSet(design, { joints: joints.filter((_, k) => k !== i) })),
            )
          }
        />
      ))}
      <Choice label={t('Panel')} value={from} options={opts} onChange={setA} />
      <Choice label={t('Screwed to')} value={to} options={opts} onChange={setB} />
      <Button
        label={t('Add screwed joint')}
        disabled={opts.length < 2 || from === to}
        onPress={() =>
          apply(patchPanelSet(design, { joints: [...joints, { a: from, b: to, kind: 'screwed' }] }))
        }
      />
    </>
  );
}
