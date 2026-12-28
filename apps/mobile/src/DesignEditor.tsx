// ADR-326: the drawing editor for any design. It holds what is on screen (selection, zoom, view); the design and its
// undo and redo belong to the caller, so a saved piece, a template and a project piece use the same editor.
import { buildModel } from '@furniture-builder/core/build';
import { countSubject } from '@furniture-builder/core/counts';
import { boxCentre } from '@furniture-builder/core/geometry';
import { unlockKit } from '@furniture-builder/core/kit';
import {
  findInProduct,
  parentOf as spaceParent,
  productRoots,
} from '@furniture-builder/core/design';
import { limitZoom, zoomRect, type Zoom } from '@furniture-builder/core/drawingZoom';
import { hasRearView, rearView } from '@furniture-builder/core/rearView';
import {
  drill,
  drillIn,
  nextFocusLook,
  parentOf as levelUp,
  selectionBox,
  type FocusLook,
  type Selection,
} from '@furniture-builder/core/selectPath';
import { nameOfSpace, spaceWording, WHOLE_LABEL } from '@furniture-builder/core/spaceNames';
import type { Design, SpaceOpening } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { Button } from './Button';
import { useCommitted } from './commitFirst';
import { Diagnostics } from './Diagnostics';
import { DividerButtons } from './Dividers';
import { Drawing, drawingBase, type SizeTag } from './Drawing';
import { dividersOf, moveDivider, setSize, type Edit } from './edit';
import type { Editor, InProject } from './editorParts';
import { checked } from './pieceSettings';
import { QuickCounts } from './QuickCounts';
import { SizeFields, type Problem } from './SizeFields';
import { SpaceActions } from './SpaceActions';
import { StructureTree } from './StructureTree';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** What a space is called: its kind (and count) and its size. */
function spaceLabel(design: Design, s: SpaceOpening): string {
  const space = findInProduct(design.product, s.nodeId)?.space;
  const count = space?.kind === 'shelves' || space?.kind === 'drawers' ? space.count : 0;
  const closed = space?.kind === 'empty' && !!space.infill;
  const what = spaceWording(s.kind, count, closed) || t('Divided');
  return t('{what} space, {w} by {h} mm', { what, w: s.box.w, h: s.box.h });
}

const sizeOfBox = (e: LayoutChangeEvent) => ({
  w: e.nativeEvent.layout.width,
  h: e.nativeEvent.layout.height,
});

const lookName = (look: FocusLook) =>
  look === 'fade' ? t('Fade') : look === 'strong' ? t('Strong') : t('Hide');

export function DesignEditor(props: {
  design: Design;
  /** Stores an edited design as one undo step. */
  update: (next: Design) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Given when the caller needs the selection too (Android back); else the editor keeps its own. */
  selection?: { value: Selection; set: (next: Selection) => void };
  /** Set for a project piece. */
  inProject?: InProject;
  /** Given when the caller shares "Show inside" with another view. */
  inside?: { value: boolean; set: (next: boolean) => void };
}) {
  const { design } = props;
  const { styles } = useTheme();
  const screen = useWindowDimensions();
  const wide = screen.width > screen.height || screen.width >= 700;
  const [wrap, setWrap] = useState({ w: 0, h: 0 });
  const [frame, setFrame] = useState({ w: 0, h: 0 });
  const [keyboard, setKeyboard] = useState(false);
  const panel = useRef<ScrollViewInstance>(null);
  const [ownSelection, setOwnSelection] = useState<Selection>(undefined);
  const [ownInside, setOwnInside] = useState(false);
  const selection = props.selection ?? { value: ownSelection, set: setOwnSelection };
  const inside = props.inside ?? { value: ownInside, set: setOwnInside };
  const [rearOn, setRearOn] = useState(false);
  const [look, setLook] = useState<FocusLook>('fade');
  const [zoomed, setZoom] = useState<Zoom | null>(null);
  const [pinned, setPinned] = useState<string>();
  const [entered, setEntered] = useState<string>();
  const [view, setView] = useState(false);
  const [tree, setTree] = useState(false);
  const [pin, setPin] = useState<string>();
  const [focus, setFocus] = useState<{ key: string; n: number }>();
  const [sizing, setSizing] = useState(false);
  // What was refused or also done belongs to the design it was said about.
  const [said, setSaid] = useState<{ problem?: Problem; notes: string[]; over: Design }>();
  const problem = said?.over === design ? said.problem : undefined;
  // Not after a refused save: then the design is not the one they were said about.
  const notes = said?.over === design ? said.notes : [];
  useAnnounce(problem?.messages.join('. ') ?? '', said);
  useAnnounce(notes.join(' '), said);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  // The piece's size fields and their errors are last in the panel.
  useEffect(() => {
    if (!(keyboard && sizing) && !problem?.field) return;
    const id = setTimeout(() => panel.current?.scrollToEnd(), 100);
    return () => clearTimeout(id);
  }, [keyboard, sizing, problem]);

  const built = useMemo(() => buildModel(design), [design]);
  const canRear = hasRearView(design.product);
  const rear = rearOn && canRear;
  const model = useMemo(() => (rear ? rearView(built) : built), [rear, built]);
  const base = drawingBase(model.bounds);
  const zoom = limitZoom(base, zoomed);

  // A space that is gone (undo, a removed part) is no longer selected or pinned.
  const exists = (id: string) => !!findInProduct(design.product, id);
  const selected =
    typeof selection.value === 'string' && !exists(selection.value) ? undefined : selection.value;
  const pinnedId = pinned !== undefined && exists(pinned) ? pinned : undefined;
  // The panel stays on the pinned space while the drawing's selection moves (ADR-269).
  const shown = pinnedId ?? selected;
  const spaces = model.spaces.filter((s) => s.leaf && s.view !== 'side');
  const at = spaces.findIndex((s) => s.nodeId === shown);

  const apply = (make: (d: Design) => Edit, extra: string[] = []) => {
    const edit = make(design);
    if (!edit.ok)
      return setSaid({
        problem: { field: edit.field, messages: edit.errors },
        notes: [],
        over: design,
      });
    // Nothing changed: nothing to save or to undo.
    const same = JSON.stringify(edit.design) === JSON.stringify(design);
    const next = same ? design : { ...edit.design, updatedAt: new Date().toISOString() };
    setSaid({ notes: [...extra], over: next });
    if (!same) props.update(next);
  };
  // What the edit being made says it also did.
  const collected = useRef<string[]>([]);
  // For buttons: a field still being typed is applied first.
  const run = useCommitted((make: (d: Design) => Edit) => {
    collected.current = [];
    apply(make, collected.current);
  });
  const select = useCommitted((id: Selection) => {
    setPin(undefined);
    setFocus(undefined);
    selection.set(id);
  });
  const undo = useCommitted(() => props.undo());
  const redo = useCommitted(() => props.redo());
  const edit: Editor = {
    design,
    run,
    set: apply,
    note: (text) => {
      collected.current.push(text);
    },
    select: (id) => select(id),
    inProject: props.inProject,
  };

  /** The space entered for edits (ADR-270): taps stay inside it, and it ends when it is gone. */
  const enteredId = entered !== undefined && exists(entered) ? entered : undefined;
  /** A tap goes one level in per tap, as the web drawing does (ADR-314). */
  const tapSpace = (leaf: string) => {
    const box = model.spaces.find((s) => s.nodeId === leaf && s.view !== 'side')?.box;
    if (!box) return select(leaf);
    const at = boxCentre(box);
    const x = Math.round(at.x);
    const y = Math.round(at.y);
    select(enteredId ? drillIn(model, x, y, selected, enteredId) : drill(model, x, y, selected));
  };
  const kitted = !!design.catalog?.kit;
  const unlock = () =>
    Alert.alert(
      t('Unlock this kit? The piece becomes a normal design. You can undo this.'),
      undefined,
      [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Unlock'), onPress: () => run((d) => checked(d, unlockKit(d))) },
      ],
    );

  const move = (by: 1 | -1) => {
    const next = spaces[(at + by + spaces.length) % spaces.length];
    if (next) select(next.nodeId);
  };
  const dividers = useMemo(
    () => dividersOf(design, model.spaces, shown ?? undefined),
    [design, model, shown],
  );
  const words = new Map(
    spaces.map((s) => {
      const space = findInProduct(design.product, s.nodeId)?.space;
      return [
        s.nodeId,
        {
          count: space?.kind === 'shelves' || space?.kind === 'drawers' ? space.count : 0,
          closed: space?.kind === 'empty' && !!space.infill,
        },
      ];
    }),
  );
  const b = model.bounds;
  const fronts = model.panels.some((p) => p.role === 'door' || p.role === 'drawer-front');
  const found = typeof shown === 'string' ? findInProduct(design.product, shown) : undefined;
  const parent = found ? spaceParent(found.root, found.space.id) : undefined;
  const openBox = model.spaces.find((s) => s.nodeId === shown && s.view !== 'side');
  const name =
    shown === null
      ? WHOLE_LABEL[design.product.kind]
      : openBox?.leaf
        ? spaceLabel(design, openBox)
        : typeof shown === 'string'
          ? (nameOfSpace(design.product, shown) ?? '') +
            (openBox ? `, ${openBox.box.w} × ${openBox.box.h}` : '')
          : '';
  useAnnounce(name ? t('Selection changed to {name}', { name }) : '', shown, true);

  const size = (tag: SizeTag) => {
    setFocus({ key: tag.key, n: (focus?.n ?? 0) + 1 });
  };
  const zoomBy = (k: number) => {
    const r = zoomRect(base, zoom);
    setZoom(limitZoom(base, { k: (zoom?.k ?? 1) * k, cx: r.x + r.w / 2, cy: r.y + r.h / 2 }));
  };
  const pan = (dx: number, dy: number) => {
    if (!zoom) return;
    const r = zoomRect(base, zoom);
    setZoom(
      limitZoom(base, { ...zoom, cx: zoom.cx + (dx * r.w) / 3, cy: zoom.cy + (dy * r.h) / 3 }),
    );
  };
  useAnnounce(zoom ? t('Zoom {n}×', { n: Math.round(zoom.k * 10) / 10 }) : '', undefined, true);
  const height = Math.min(
    (Math.max(wrap.w - 32, 0) * base.h) / base.w,
    wrap.h * (keyboard ? 0.25 : 0.5),
  );
  const pinDiags = pin === undefined ? [] : model.diagnostics.filter((d) => d.nodeId === pin);

  return (
    <View style={[styles.wrap, wide && styles.wide]} onLayout={(e) => setWrap(sizeOfBox(e))}>
      <View style={wide ? styles.beside : [styles.above, { height }]}>
        <View style={styles.wrap} onLayout={(e) => setFrame(sizeOfBox(e))}>
          <Drawing
            model={model}
            rear={rear}
            inside={inside.value}
            frame={frame}
            selected={typeof selected === 'string' ? selected : undefined}
            keep={selectionBox(model, enteredId ?? selected)}
            look={look}
            pinned={pinnedId ? selectionBox(model, pinnedId) : undefined}
            partAxis={parent?.kind === 'split' && shown === selected ? parent.axis : undefined}
            zoom={zoom}
            onZoom={setZoom}
            base={base}
            dividers={kitted ? [] : dividers}
            label={(s) => spaceLabel(design, s)}
            words={words}
            onSelect={tapSpace}
            onSize={size}
            onPin={setPin}
            onDrop={(from, to) => run((d) => moveDivider(d, from, to))}
          />
        </View>
      </View>
      <ScrollView
        ref={panel}
        style={styles.wrap}
        contentContainerStyle={styles.panelRows}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.size}>
          {fronts
            ? t('With fronts: {w} × {h} × {d} mm', { w: b.w, h: b.h, d: b.d })
            : t('{w} × {h} × {d} mm', { w: b.w, h: b.h, d: b.d })}
        </Text>
        {pinDiags.length > 0 && (
          <View style={styles.callout}>
            <Text accessibilityRole="header" style={styles.headingText}>
              {t('Problem and repairs')}
            </Text>
            {pinDiags.map((d, i) => (
              <Text key={i} style={d.severity === 'error' ? styles.error : styles.warning}>
                {d.message}
              </Text>
            ))}
            <View style={styles.row}>
              <Button label={t('Select it')} onPress={() => select(pin)} />
              <Button label={t('Close')} onPress={() => setPin(undefined)} />
            </View>
          </View>
        )}
        {kitted && (
          <View style={styles.callout}>
            <Text accessibilityRole="header" style={styles.headingText}>
              {t('Kit: {name}', { name: tr(design.catalog?.origin?.productName ?? design.name) })}
            </Text>
            <Text style={styles.size}>
              {t('Size and boards can be changed. Unlock all edits to change the rest.')}
            </Text>
            <Button label={t('Unlock all edits')} onPress={unlock} />
          </View>
        )}
        {enteredId && (
          <View style={styles.row}>
            <Text accessibilityLiveRegion="polite" style={styles.size}>
              {t('Editing inside: {name}', {
                name: nameOfSpace(design.product, enteredId) ?? '',
              })}
            </Text>
            <Button label={t('Exit')} onPress={() => setEntered(undefined)} />
          </View>
        )}
        <Diagnostics model={built} />
        {notes.map((line, i) => (
          <Text key={i} accessibilityLiveRegion="polite" style={styles.warning}>
            {line}
          </Text>
        ))}
        <View style={styles.row}>
          <Button label={t('Undo')} disabled={!props.canUndo} onPress={() => undo()} />
          <Button label={t('Redo')} disabled={!props.canRedo} onPress={() => redo()} />
          <Button
            label={t('Show inside')}
            toggle
            on={inside.value}
            onPress={() => inside.set(!inside.value)}
          />
          {shown === undefined && spaces.length > 0 && (
            <Button label={t('Next space')} onPress={() => move(1)} />
          )}
        </View>
        {shown === undefined ? (
          <Text style={styles.size}>{t('Tap a space on the drawing to change it')}</Text>
        ) : (
          <View style={styles.heading}>
            <Button label="‹" name={t('Previous space')} onPress={() => move(-1)} />
            <Text accessibilityRole="header" style={[styles.headingText, styles.wrap]}>
              {name}
            </Text>
            <Button label="›" name={t('Next space')} onPress={() => move(1)} />
          </View>
        )}
        {!kitted && found?.space.kind === 'split' && enteredId !== found.space.id && (
          <Button label={t('Edit inside this space')} onPress={() => setEntered(found.space.id)} />
        )}
        {!kitted && typeof shown === 'string' && (
          <SpaceActions
            key={shown}
            edit={edit}
            model={built}
            id={shown}
            focusSize={focus?.key === 'part' ? focus.n : undefined}
          />
        )}
        {!kitted && shown === null && <WholeActions edit={edit} onSelect={(id) => select(id)} />}
        {!kitted && <DividerButtons dividers={dividers} run={run} />}
        <View style={styles.row}>
          {shown !== undefined && shown !== null && (
            <Button
              label={t('Up one level')}
              onPress={() => {
                setPinned(undefined);
                select(levelUp(model, shown));
              }}
            />
          )}
          <Button
            label={t('Select the whole piece')}
            on={shown === null}
            onPress={() => {
              setPinned(undefined);
              select(null);
            }}
          />
          {typeof shown === 'string' && (
            <Button
              label={t('Pin the drawer')}
              toggle
              on={!!pinnedId}
              onPress={() => setPinned(pinnedId ? undefined : shown)}
            />
          )}
          {productRoots(design.product).length > 0 && (
            <Button
              label={t('Structure')}
              on={tree}
              expanded={tree}
              onPress={() => setTree(!tree)}
            />
          )}
          <Button
            label={t('View options')}
            on={view}
            expanded={view}
            onPress={() => setView(!view)}
          />
        </View>
        {view && (
          <View style={styles.row}>
            {canRear && (
              <Button label={t('Rear view')} toggle on={rear} onPress={() => setRearOn(!rear)} />
            )}
            <Button
              label={t('Focus: {mode}', { mode: lookName(look) })}
              onPress={() => setLook(nextFocusLook(look))}
            />
            <Button label={t('Zoom in')} onPress={() => zoomBy(1.5)} />
            <Button label={t('Zoom out')} disabled={!zoom} onPress={() => zoomBy(1 / 1.5)} />
            <Button label={t('Whole drawing')} disabled={!zoom} onPress={() => setZoom(null)} />
            {zoom && (
              <>
                <Button label="←" name={t('Pan left')} onPress={() => pan(-1, 0)} />
                <Button label="→" name={t('Pan right')} onPress={() => pan(1, 0)} />
                <Button label="↑" name={t('Pan up')} onPress={() => pan(0, -1)} />
                <Button label="↓" name={t('Pan down')} onPress={() => pan(0, 1)} />
              </>
            )}
          </View>
        )}
        {pinnedId && (
          <Text style={styles.size}>
            {t('Pinned: {name}', { name: nameOfSpace(design.product, pinnedId) ?? '' })}
          </Text>
        )}
        {tree && (
          <StructureTree
            design={design}
            model={built}
            selected={shown}
            onSelect={(id) => {
              setPinned(undefined);
              select(id);
            }}
          />
        )}
        {!problem?.field &&
          problem?.messages.map((message) => (
            <Text
              key={message}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.error}
            >
              {message}
            </Text>
          ))}
        <SizeFields
          design={design}
          problem={problem}
          focus={focus}
          onFocus={() => setSizing(true)}
          onSet={(key, text) => {
            setSizing(false);
            apply((d) => setSize(d, key, text));
          }}
          onClear={() => setSaid(undefined)}
        />
      </ScrollView>
    </View>
  );
}

/** The whole piece selected: its counts and a way into each of its space trees. */
function WholeActions({ edit, onSelect }: { edit: Editor; onSelect: (id: string) => void }) {
  const { design } = edit;
  const subject = countSubject(design.product, null);
  const { styles } = useTheme();
  return (
    <View style={styles.rows}>
      {subject && (
        <QuickCounts
          edit={edit}
          id={subject}
          keys={['vdiv', 'hdiv', 'shelves', 'drawers', 'doors', 'sliding']}
        />
      )}
      {productRoots(design.product).map((r) => (
        <Button
          key={r.root.id}
          label={t('Edit the {name}', { name: tr(r.label).toLowerCase() })}
          onPress={() => onSelect(r.root.id)}
        />
      ))}
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    wrap: { flex: 1 },
    wide: { flexDirection: 'row' },
    beside: { flex: 1, padding: 8 },
    above: { marginHorizontal: 16 },
    panelRows: { padding: 16, gap: 10 },
    rows: { gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    callout: {
      gap: 8,
      padding: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
    },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headingText: { textAlign: 'center', fontSize: 16, fontWeight: '700', color: colours.ink },
    size: { textAlign: 'center', fontSize: 15, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
    warning: { fontSize: 14, color: colours.warn },
  }),
}));
