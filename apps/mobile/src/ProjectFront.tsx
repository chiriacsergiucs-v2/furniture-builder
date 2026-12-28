// ADR-326: the room from the front (ADR-058): the ceiling, the back wall's doors and windows and background, the pieces
// and models, with sizes. A tap chooses a piece and its spaces for the quick counts (ADR-084); a wall unit is dragged
// higher, with buttons too (ADR-205). Every place comes from the shared model (ADR-004).
import { t, tr } from '@furniture-builder/i18n';
import { useId, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  Line,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { buildModel } from '@furniture-builder/core/build';
import {
  dragHeight,
  heightDraggable,
  heightLabel,
  snapWallHeight,
} from '@furniture-builder/core/height';
import { DRAWER_BOX_ROLES, FRONT_ROLES } from '@furniture-builder/core/panelRoles';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { pieceBoxToRoom, roomToPiece } from '@furniture-builder/core/projectPlace';
import { roomFrontView, wallFinish } from '@furniture-builder/core/room';
import { drill, parentOf, selectionBox, type Selection } from '@furniture-builder/core/selectPath';
import { aabbOf } from '@furniture-builder/core/shape';
import { pictureRect } from '@furniture-builder/core/wallPicture';
import { Button } from './Button';
import { pictureKey, usePictureUris } from './pictures';
import { hangPiece, type Change } from './projectEdit';
import { useProjectTheme } from './projectFields';
import { countPiece } from './projectMedia';
import { QuickCounts, selectionName } from './SelectionCounts';
import { useAnnounce } from './useAnnounce';

export function ProjectFront(props: {
  project: Project;
  model: ProjectModel;
  change: (c: Change) => boolean;
}) {
  const { colours, styles } = useProjectTheme();
  const { project, model, change } = props;
  const [picked, setPicked] = useState<string>();
  const [space, setSpace] = useState<Selection>(undefined);
  const [fronts, setFronts] = useState(true);
  const [snap, setSnap] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [lift, setLift] = useState<{ height: number; hint: string | null }>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [start, setStart] = useState<{ y: number; height: number }>();
  const clip = useId();
  const room = project.room;
  const rv = useMemo(() => (room ? roomFrontView(room) : null), [room]);
  const images = useMemo(() => (room?.walls ?? []).map((f) => f.image), [room]);
  const uris = usePictureUris(images);
  const item = project.items.find((i) => i.id === picked);
  const own = useMemo(() => (item ? buildModel(item.design) : undefined), [item]);
  const sel =
    typeof space === 'string' && !own?.spaces.some((s) => s.nodeId === space) ? undefined : space;

  const b = model.extent;
  const x0 = Math.min(0, b.x, rv?.x0 ?? 0),
    x1 = Math.max(b.x + b.w, rv?.x1 ?? 0),
    top = Math.max(b.y + b.h, rv?.height ?? 0);
  const span = Math.max(x1 - x0, top, 1000);
  const pad = span * 0.1;
  const view = { x: x0 - pad, y: -top - pad, w: x1 - x0 + pad * 2, h: top + pad * 2 };
  const scale = Math.min(size.width / view.w, size.height / view.h) || 1;
  // 13 screen points, as the drawing of one piece.
  const font = 13 / scale;
  /** The room x and height under a point of the drawing, in screen points. */
  const at = (px: number, py: number) => ({
    x: view.x + view.w / 2 + (px - size.width / 2) / scale,
    y: -(view.y + view.h / 2 + (py - size.height / 2) / scale),
  });

  const parts = model.pieces.flatMap((pc) =>
    pc.panels.filter((p) => !DRAWER_BOX_ROLES.has(p.role)),
  );
  // Painted back to front so nearer panels cover the ones behind them.
  const structure = parts
    .filter((p) => !FRONT_ROLES.has(p.role))
    .sort((a, c) => a.box.z + a.box.d - (c.box.z + c.box.d));
  const drawn = fronts
    ? [...structure, ...parts.filter((p) => FRONT_ROLES.has(p.role))]
    : structure;
  const colourOf = new Map(model.materials.map((m) => [m.id, m.color]));
  const piece = model.pieces.find((p) => p.item.id === picked);
  const chosen = item && sel !== undefined ? selectionName(item.design.product, sel) : '';
  useAnnounce(chosen, sel, true);
  const hung = item?.placement?.kind === 'wall' ? heightLabel(item.placement.height) : '';
  useAnnounce(hung, undefined, true);
  const spaceBox = item && own && sel !== undefined ? selectionBox(own, sel) : undefined;
  const marked = item && own && spaceBox && pieceBoxToRoom(item, own, spaceBox);
  const liftable = !!item && heightDraggable(project, item.id) && item.placement?.kind === 'wall';
  const height = item?.placement?.kind === 'wall' ? item.placement.height : 0;

  const under = (x: number, y: number) =>
    // The piece in front wins.
    [...model.pieces]
      .sort((a, c) => c.bounds.z + c.bounds.d - (a.bounds.z + a.bounds.d))
      .find(
        (p) =>
          x >= p.bounds.x &&
          x <= p.bounds.x + p.bounds.w &&
          y >= p.bounds.y &&
          y <= p.bounds.y + p.bounds.h,
      );
  const tap = (px: number, py: number) => {
    const p = at(px, py);
    const hit = under(p.x, p.y);
    const tapped = hit?.item;
    if (!tapped || tapped.id !== picked) {
      setPicked(tapped?.id);
      setSpace(undefined);
      setDragging(false);
      return;
    }
    // A piece turned a quarter shows its side: the whole piece is selected.
    if (tapped.rotationY % 180 !== 0) return setSpace(null);
    const inner = buildModel(tapped.design);
    const local = roomToPiece(tapped, {
      x: Math.round(p.x),
      y: Math.round(p.y),
      z: tapped.position.z,
    });
    setSpace(drill(inner, local.x, local.y, sel === undefined ? null : sel));
  };
  const hang = (h: number) => item && change(hangPiece(project, item.id, h));
  const moveTo = (py: number) => {
    if (!start || !item) return;
    const free = dragHeight(start.height, (start.y - py) / scale);
    setLift(
      snap ? snapWallHeight(project, model.pieces, item.id, free) : { height: free, hint: null },
    );
  };

  return (
    <>
      <View
        style={local.plan}
        onLayout={(e) => setSize(e.nativeEvent.layout)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('Front view. Pieces: {names}', {
          names: model.pieces.map((p) => tr(p.item.design.name)).join(', ') || '—',
        })}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          pointerEvents="none"
        >
          {rv &&
            room &&
            rv.walls.map((w) => {
              const f = wallFinish(room, w.wall);
              if (!f) return null;
              const uri = f.image && uris.get(pictureKey(f.image));
              const r = f.image && pictureRect(room, w.wall, f.image);
              return (
                <G key={w.wall}>
                  <Rect x={w.x} y={-rv.height} width={w.w} height={rv.height} fill={f.colour} />
                  {r && uri && uri !== 'missing' && (
                    <>
                      <Defs>
                        <ClipPath id={`${clip}-${w.wall}`}>
                          <Rect x={w.x} y={-rv.height} width={w.w} height={rv.height} />
                        </ClipPath>
                      </Defs>
                      <SvgImage
                        href={{ uri }}
                        x={w.x + r.x}
                        y={-(r.y + r.h)}
                        width={r.w}
                        height={r.h}
                        preserveAspectRatio="none"
                        clipPath={`url(#${clip}-${w.wall})`}
                      />
                    </>
                  )}
                </G>
              );
            })}
          <Line x1={x0} x2={x1} y1={0} y2={0} stroke={colours.ink} strokeWidth={span / 400} />
          {rv && (
            <Line
              x1={rv.x0}
              x2={rv.x1}
              y1={-rv.height}
              y2={-rv.height}
              stroke={colours.muted}
              strokeWidth={span / 600}
              strokeDasharray={`${span / 80} ${span / 120}`}
            />
          )}
          {rv?.features.map((f) => (
            <Rect
              key={f.id}
              x={f.x}
              y={-(f.y + f.h)}
              width={f.w}
              height={f.h}
              fill={colours.line}
              fillOpacity={0.6}
              stroke={colours.muted}
              strokeWidth={span / 600}
            />
          ))}
          {drawn.map((p) => {
            const box = aabbOf(p);
            return (
              <Rect
                key={p.id}
                x={box.x}
                y={-(box.y + box.h)}
                width={box.w}
                height={box.h}
                fill={colourOf.get(p.materialId) ?? colours.board}
                fillOpacity={FRONT_ROLES.has(p.role) ? 0.85 : 1}
                stroke={colours.ink}
                strokeWidth={span / 900}
              />
            );
          })}
          {model.models.map(({ item: m, box }) => (
            <G key={m.id}>
              <Rect
                x={box.x}
                y={-(box.y + box.h)}
                width={box.w}
                height={box.h}
                fill="none"
                stroke={colours.muted}
                strokeWidth={span / 500}
                strokeDasharray={`${span / 100} ${span / 150}`}
              />
              <SvgText
                x={box.x + box.w / 2}
                y={-(box.y + box.h / 2)}
                fontSize={font * 0.85}
                textAnchor="middle"
                fill={colours.ink}
              >
                {m.name}
              </SvgText>
            </G>
          ))}
          {piece && (
            <>
              <Rect
                x={piece.bounds.x}
                y={-(piece.bounds.y + piece.bounds.h)}
                width={piece.bounds.w}
                height={piece.bounds.h}
                fill="none"
                stroke={colours.accent}
                strokeWidth={span / 200}
              />
              <SvgText
                x={piece.bounds.x + piece.bounds.w / 2}
                y={-(piece.bounds.y + piece.bounds.h) - font / 3}
                fontSize={font}
                textAnchor="middle"
                fill={colours.accent}
              >
                {`${piece.bounds.w} × ${piece.bounds.h}`}
              </SvgText>
            </>
          )}
          {marked && (
            <Rect
              x={marked.x}
              y={-(marked.y + marked.h)}
              width={marked.w}
              height={marked.h}
              fill="none"
              stroke={colours.warn}
              strokeWidth={span / 250}
            />
          )}
          {lift && piece && (
            <Rect
              x={piece.bounds.x}
              y={-(lift.height + piece.bounds.h)}
              width={piece.bounds.w}
              height={piece.bounds.h}
              fill={colours.accent}
              fillOpacity={0.2}
              stroke={colours.accent}
              strokeWidth={span / 300}
            />
          )}
          {b.w > 0 && (
            <SvgText
              x={b.x + b.w / 2}
              y={font * 1.3}
              fontSize={font}
              textAnchor="middle"
              fill={colours.muted}
            >
              {t('{w} mm wide', { w: b.w })}
            </SvgText>
          )}
          {top > 0 && (
            <SvgText
              x={x0 - font / 2}
              y={-top / 2}
              fontSize={font}
              textAnchor="middle"
              fill={colours.muted}
              rotation={-90}
              origin={`${x0 - font / 2}, ${-top / 2}`}
            >
              {rv ? t('Room height {h}', { h: rv.height }) : t('{h} mm high', { h: top })}
            </SvgText>
          )}
        </Svg>
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => !dragging}
          onResponderGrant={(e) => {
            const { locationX, locationY, pageY } = e.nativeEvent;
            const p = at(locationX, locationY);
            const grabs = dragging && liftable && under(p.x, p.y)?.item.id === picked;
            setStart(grabs ? { y: pageY, height } : undefined);
          }}
          onResponderMove={(e) => moveTo(e.nativeEvent.pageY)}
          onResponderRelease={(e) => {
            if (lift) {
              if (lift.height !== height) hang(lift.height);
            } else tap(e.nativeEvent.locationX, e.nativeEvent.locationY);
            setLift(undefined);
            setStart(undefined);
          }}
          onResponderTerminate={() => {
            setLift(undefined);
            setStart(undefined);
          }}
        />
      </View>
      {lift && (
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          {[heightLabel(lift.height), lift.hint].filter(Boolean).join(' · ')}
        </Text>
      )}
      <View style={styles.wrap}>
        <Button
          label={t('Doors and fronts')}
          toggle
          on={fronts}
          onPress={() => setFronts(!fronts)}
        />
        <Button label={t('Snap')} toggle on={snap} onPress={() => setSnap(!snap)} />
      </View>
      <View style={styles.wrap}>
        {model.pieces.map((p, i) => (
          <Button
            key={p.item.id}
            label={`${i + 1}. ${tr(p.item.design.name)}`}
            on={p.item.id === picked}
            onPress={() => {
              setPicked(p.item.id === picked ? undefined : p.item.id);
              setSpace(undefined);
              setDragging(false);
            }}
          />
        ))}
      </View>
      {!model.pieces.length && (
        <Text style={styles.note}>{t('This project has no pieces yet.')}</Text>
      )}
      {item && liftable && (
        <>
          <Text style={styles.note}>{heightLabel(height)}</Text>
          <View style={styles.wrap}>
            <Button
              label={t('Drag height')}
              toggle
              on={dragging}
              onPress={() => setDragging(!dragging)}
            />
            {[10, 100].map((n) => (
              <Button
                key={`up${n}`}
                label={t('Raise {n} mm', { n })}
                onPress={() => hang(height + n)}
              />
            ))}
            {[10, 100].map((n) => (
              <Button
                key={`down${n}`}
                label={t('Lower {n} mm', { n })}
                disabled={height < n}
                onPress={() => hang(height - n)}
              />
            ))}
          </View>
        </>
      )}
      {item && own && (
        <>
          {!!chosen && <Text style={styles.note}>{chosen}</Text>}
          <View style={styles.wrap}>
            <Button
              label={t('Select the whole piece')}
              on={sel === null}
              onPress={() => setSpace(null)}
            />
            <Button
              label={t('Next space')}
              disabled={!own.spaces.length}
              onPress={() => {
                const spaces = own.spaces.filter((s) => s.view !== 'side');
                const i = spaces.findIndex((s) => s.nodeId === sel);
                setSpace(spaces[(i + 1) % spaces.length]?.nodeId);
              }}
            />
            <Button
              label={t('Up one level')}
              disabled={sel === undefined}
              onPress={() => setSpace(parentOf(own, sel))}
            />
          </View>
          {sel !== undefined && (
            <QuickCounts
              product={item.design.product}
              selected={sel}
              onStep={(key, delta) => change(countPiece(project, item.id, sel, key, delta))}
            />
          )}
        </>
      )}
    </>
  );
}

const local = StyleSheet.create({ plan: { height: 320 } });
