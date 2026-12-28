// ADR-326: the parts of a 3D view that are not boards: the room with its wall and floor backgrounds (ADR-145, ADR-146,
// ADR-208), imported 3D models (ADR-076), and board pictures (ADR-048). Display only: nothing here is picked or edited.
import { invalidate } from '@react-three/fiber/native';
import { useEffect, useMemo, useState } from 'react';
import {
  BufferGeometry,
  ClampToEdgeWrapping,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  type Texture,
} from 'three';
import { boxCentre } from '@furniture-builder/core/geometry';
import { modelYaw, type ModelItem } from '@furniture-builder/core/model3d';
import {
  floorRect,
  roomDisplayBoxes,
  wallFinish,
  type Room,
  type WallRect,
} from '@furniture-builder/core/room';
import type { Box, Material, Panel } from '@furniture-builder/core/types';
import {
  boxSpan,
  pictureRect,
  splitSpan,
  type WallPatch,
} from '@furniture-builder/core/wallPicture';
import { loadModelScene, type ModelScene } from './modelStore';
import { pictureKey, usePictureUris, type Uris } from './pictures';
import type { BoardUv } from './boards3d';
import { boardUv, onWall, wallTurn } from './view3d';

/** One texture per picture file, freed when no view shows it. */
export function useTextures(uris: Uris, repeat: boolean): Map<string, Texture> {
  const textures = useMemo(() => {
    const out = new Map<string, Texture>();
    const loader = new TextureLoader();
    for (const [key, uri] of uris) {
      if (uri === 'missing') continue;
      // Rendered on demand: draw again once the picture has arrived.
      const map = loader.load(uri, () => invalidate());
      map.wrapS = map.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
      map.colorSpace = SRGBColorSpace;
      out.set(key, map);
    }
    return out;
  }, [uris, repeat]);
  useEffect(() => () => textures.forEach((x) => x.dispose()), [textures]);
  return textures;
}

/** Each panel's board picture, by panel id, for the panels whose material has one. */
export function useBoardPictures(panels: readonly Panel[], materials: readonly Material[]) {
  const images = useMemo(() => materials.map((m) => m.image), [materials]);
  const textures = useTextures(usePictureUris(images), true);
  return useMemo(() => {
    const byId = new Map(materials.map((m) => [m.id, m.image]));
    const out = new Map<string, { map: Texture; uv: BoardUv }>();
    for (const p of panels) {
      const img = byId.get(p.materialId);
      const map = img && textures.get(img.id);
      const uv = map && boardUv(p, img);
      if (map && uv) out.set(p.id, { map, uv });
    }
    return out;
  }, [panels, materials, textures]);
}

const WALL = '#c9cdc8';
const FLOOR = '#d9dcd6';
const OBSTACLE = '#b3261e';

function Floor({ room, solid }: { room: Room; solid: boolean }) {
  const f = room.floor;
  const uris = usePictureUris([f?.image]);
  const textures = useTextures(uris, false);
  const map = f?.image ? textures.get(pictureKey(f.image)) : undefined;
  const geometry = useMemo(() => {
    const g = new ShapeGeometry(new Shape(room.outline.map(([x, z]) => new Vector2(x, -z))));
    if (room.floor?.image) {
      const rect = floorRect(room, room.floor.image);
      const at = g.getAttribute('position');
      const uv: number[] = [];
      // Across from the rectangle's left, down from its back edge.
      for (let i = 0; i < at.count; i++)
        uv.push((at.getX(i) - rect.x) / rect.w, 1 - (-at.getY(i) - rect.z) / rect.d);
      g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    }
    return g;
  }, [room]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} geometry={geometry} receiveShadow>
      <meshLambertMaterial
        key={map?.uuid ?? 'plain'}
        color={map ? '#ffffff' : (f?.colour ?? FLOOR)}
        map={map ?? null}
        transparent={!f || !solid}
        opacity={f ? (solid ? 1 : 0.85) : 0.35}
        depthWrite={!!f && solid}
        side={DoubleSide}
      />
    </mesh>
  );
}

function Patch(props: {
  room: Room;
  wall: number;
  patch: WallPatch;
  colour: string;
  map: Texture | undefined;
  solid: boolean;
  tinted: boolean;
}) {
  const { room, wall, patch: p, solid, map } = props;
  const pic = p.picture && map ? p.picture : undefined;
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(p.u1 - p.u0, p.y1 - p.y0);
    if (p.picture) {
      const { s0, s1, t0, t1 } = p.picture;
      // PlaneGeometry's corners: top-left, top-right, bottom-left, bottom-right.
      g.setAttribute('uv', new Float32BufferAttribute([s0, t1, s1, t1, s0, t0, s1, t0], 2));
    }
    return g;
  }, [p]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh
      position={onWall(room, wall, (p.u0 + p.u1) / 2, (p.y0 + p.y1) / 2)}
      rotation={[0, wallTurn(room, wall), 0]}
      geometry={geometry}
    >
      <meshLambertMaterial
        key={pic ? map!.uuid : 'plain'}
        color={pic ? '#ffffff' : props.colour}
        map={pic ? map! : null}
        transparent={!solid}
        opacity={solid ? 1 : props.tinted ? 0.5 : 0.28}
        depthWrite={solid}
        side={solid ? FrontSide : DoubleSide}
      />
    </mesh>
  );
}

/**
 * The room: see-through walls, or with `solid` opaque ones seen only from inside, so the walls between the camera and
 * the pieces drop away. `live` is a wall picture being dragged.
 */
export function RoomShell({
  room,
  solid,
  live,
}: {
  room: Room;
  solid: boolean;
  live?: { wall: number; rect: WallRect };
}) {
  const boxes = useMemo(() => roomDisplayBoxes(room), [room]);
  const images = useMemo(() => (room.walls ?? []).map((f) => f.image), [room]);
  const uris = usePictureUris(images);
  const textures = useTextures(uris, false);
  const patches = useMemo(
    () =>
      boxes.walls.flatMap((box, i) => {
        const wall = boxes.wallOf[i]!;
        const img = wallFinish(room, wall)?.image;
        const map = img && textures.get(pictureKey(img));
        const rect = !map ? null : live?.wall === wall ? live.rect : pictureRect(room, wall, img);
        return splitSpan(boxSpan(room, wall, box), rect).map((patch, k) => ({
          key: `${i}-${k}`,
          wall,
          patch,
          map,
        }));
      }),
    [boxes, room, textures, live],
  );
  return (
    <>
      {boxes.walls.length > 0 && <Floor room={room} solid={solid} />}
      {patches.map((p) => {
        const f = wallFinish(room, p.wall);
        return (
          <Patch
            key={p.key}
            room={room}
            wall={p.wall}
            patch={p.patch}
            colour={f?.colour ?? WALL}
            tinted={!!f}
            map={p.map}
            solid={solid}
          />
        );
      })}
      {boxes.obstacles.map((b, i) => (
        <Volume key={i} box={b} colour={OBSTACLE} opacity={0.35} />
      ))}
    </>
  );
}

/** A translucent box, turned as the model turns it. */
export function Volume({ box, colour, opacity }: { box: Box; colour: string; opacity: number }) {
  const c = boxCentre(box);
  const mesh = (
    <mesh position={[c.x, c.y, c.z]}>
      <boxGeometry args={[box.w, box.h, box.d]} />
      <meshBasicMaterial color={colour} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
  const yaw = box.yaw;
  if (!yaw) return mesh;
  return (
    <group position={[yaw.cx, 0, yaw.cz]} rotation={[0, (yaw.deg * Math.PI) / 180, 0]}>
      <group position={[-yaw.cx, 0, -yaw.cz]}>{mesh}</group>
    </group>
  );
}

/** A thin line round a box, drawn over everything. */
export function BoxLines({ box, colour }: { box: Box; colour: string }) {
  const geometry = useMemo(() => {
    const at = (i: number) =>
      new Vector3(
        box.x + (i & 1 ? box.w : 0),
        box.y + (i & 2 ? box.h : 0),
        box.z + (i & 4 ? box.d : 0),
      );
    const points: Vector3[] = [];
    for (let i = 0; i < 8; i++)
      for (const bit of [1, 2, 4]) if (!(i & bit)) points.push(at(i), at(i | bit));
    return new BufferGeometry().setFromPoints(points);
  }, [box]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={colour} depthTest={false} />
    </lineSegments>
  );
}

/** One imported model stretched to its size and turned in its box; a plain box while loading or when not here. */
export function ModelMesh({ item, box, lit }: { item: ModelItem; box: Box; lit?: boolean }) {
  const [loaded, setLoaded] = useState<{ id: string; model: ModelScene | null }>();
  useEffect(() => {
    let live = true;
    void loadModelScene(item.modelId).then((model) => {
      if (!live) return;
      setLoaded({ id: item.modelId, model });
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [item.modelId]);
  const model = loaded?.id === item.modelId ? loaded.model : null;
  const clone = useMemo(() => {
    const scene = model?.scene.clone(true);
    if (lit)
      scene?.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
    return scene;
  }, [model, lit]);
  const { w, h, d } = item.size;
  if (!model || !clone) return <Volume box={box} colour="#9aa3a0" opacity={0.45} />;
  // Stretched on each axis to fill its box (ADR-102); a flat side takes the scale of the longest.
  const native = model.size,
    mm = [w, h, d];
  const long = native.indexOf(Math.max(...native));
  const even = native[long]! > 0 ? mm[long]! / native[long]! : 1;
  const scale = [0, 1, 2].map((i) => (native[i]! > 0 ? mm[i]! / native[i]! : even)) as [
    number,
    number,
    number,
  ];
  const c = boxCentre(box);
  return (
    <group position={[c.x, c.y, c.z]} rotation={[0, (modelYaw(item) * Math.PI) / 180, 0]}>
      <group scale={scale}>
        <group position={[-model.center[0], -model.center[1], -model.center[2]]}>
          <primitive object={clone} />
        </group>
      </group>
    </group>
  );
}
