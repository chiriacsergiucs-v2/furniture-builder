/**
 * The mesh editor's three.js side (ADR-309), loaded only when the tool opens: its own session over a parsed copy of a
 * stored model and its own small canvas, never the project's 3D view (ADR-014). The session reads the file with three's
 * loader (src/persist/gltf.ts), keeps every node's original matrix, applies edits computed by the pure core
 * (src/core/meshEdit.ts) and writes a new binary glTF with GLTFExporter. Nothing is stored and nothing is requested
 * from the network (ADR-002); the stored model's bytes are only read.
 */
import {
  Box3,
  BoxHelper,
  DirectionalLight,
  Euler,
  HemisphereLight,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { t } from '@furniture-builder/i18n';
import { tryEdit, type MeshEdit } from '../core/meshEdit';

/** One node of the model as the list shows it. `index` numbers the nodes from 1 in file order, for unnamed ones. */
interface EditNode {
  id: number;
  index: number;
  name: string;
  depth: number;
  isMesh: boolean;
}

/** A node's position, rotation and scale, assigned back as they were (no matrix round trip). */
interface Trs {
  p: Vector3;
  q: Quaternion;
  s: Vector3;
}

/** One applied edit, kept for Undo and Redo. */
interface Step {
  id: number;
  before: Trs;
  after: Trs;
}

/** What `apply` did: changed the node, found nothing to change, or was refused with the core's problem. */
type ApplyResult =
  { status: 'applied' } | { status: 'same' } | { status: 'problem'; problem: string };

interface MeshSession {
  nodes: EditNode[];
  /** The node's own values: position in mm, Euler rotation in degrees (order YXZ), scale factors. */
  fields(id: number): {
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
  };
  apply(id: number, edit: MeshEdit): ApplyResult;
  undo(): boolean;
  redo(): boolean;
  /** Restores every node's original position, rotation and scale and empties both stacks. */
  reset(): void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The new file, binary with embedded buffers, and what the new file lacks compared with the original. */
  exportGlb(): Promise<{ bytes: ArrayBuffer; lost: string[] }>;
  /** Called after every change of a node, so the canvas can draw again. */
  onChange: (() => void) | undefined;
  /** The parsed model root, for the canvas. */
  readonly root: Object3D;
  idOf(o: Object3D): number | undefined;
  nodeById(id: number): Object3D | undefined;
  /** Frees geometries, materials and textures. */
  dispose(): void;
}

const round = (v: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(v * f) / f || 0;
};

function disposeTree(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const v of Object.values(m as Material & Record<string, unknown>)) {
        const tex = v as { isTexture?: boolean; dispose?: () => void } | null;
        if (tex?.isTexture) tex.dispose?.();
      }
      m.dispose();
    }
  });
}

type Json = {
  nodes?: { name?: unknown }[];
  meshes?: unknown[];
  animations?: unknown[];
  skins?: unknown[];
};

/** The JSON of a .glb or .gltf, or null when it cannot be read. */
function jsonOf(buf: ArrayBuffer): Json | null {
  try {
    const u = new Uint8Array(buf);
    const dv = new DataView(buf);
    const glb = u.byteLength >= 20 && dv.getUint32(0, true) === 0x46546c67;
    const text = new TextDecoder().decode(glb ? u.subarray(20, 20 + dv.getUint32(12, true)) : u);
    return JSON.parse(text) as Json;
  } catch {
    return null;
  }
}

/** What the new file lacks compared with the original: counts of nodes, meshes, animations and skins, and names. */
function lostIn(source: Json | null, made: ArrayBuffer): string[] {
  const out = jsonOf(made);
  if (!source || !out) return [];
  const n = (j: Json, k: 'nodes' | 'meshes' | 'animations' | 'skins') =>
    Array.isArray(j[k]) ? j[k].length : 0;
  const lost: string[] = [];
  if (n(source, 'animations'))
    lost.push(t('Animations are not exported ({n} left out).', { n: n(source, 'animations') }));
  if (n(source, 'skins'))
    lost.push(t('Skins are not exported ({n} left out).', { n: n(source, 'skins') }));
  if (n(source, 'nodes') !== n(out, 'nodes'))
    lost.push(
      t('The new file has {a} nodes; the original has {b}.', {
        a: n(out, 'nodes'),
        b: n(source, 'nodes'),
      }),
    );
  if (n(source, 'meshes') !== n(out, 'meshes'))
    lost.push(
      t('The new file has {a} meshes; the original has {b}.', {
        a: n(out, 'meshes'),
        b: n(source, 'meshes'),
      }),
    );
  const names = new Set((out.nodes ?? []).map((x) => x.name));
  const changed = (source.nodes ?? []).flatMap((x) =>
    typeof x.name === 'string' && x.name && !names.has(x.name) ? [x.name] : [],
  );
  if (changed.length)
    lost.push(
      t('Node names changed by three.js: {list}.', {
        list: changed.slice(0, 5).join(', ') + (changed.length > 5 ? ', …' : ''),
      }),
    );
  return lost;
}

/**
 * Parses the model's bytes into an editing session. The reader (`parseGltf`, src/persist/gltf.ts) is passed in by the
 * dialog because src/viewer imports nothing from src/persist (tests/layering.test.ts, G-497). Rejects when three cannot
 * read the file.
 */
export async function openSession(
  bytes: ArrayBuffer,
  parse: (bytes: ArrayBuffer) => Promise<Object3D>,
): Promise<MeshSession> {
  const source = jsonOf(bytes);
  const root = await parse(bytes.slice(0));
  root.updateMatrixWorld(true);
  const objects: Object3D[] = [];
  const nodes: EditNode[] = [];
  const ids = new Map<Object3D, number>();
  const walk = (o: Object3D, depth: number) => {
    for (const c of o.children) {
      const id = objects.length;
      objects.push(c);
      ids.set(c, id);
      // The file's own node name: three gives unnamed nodes (and sanitises named ones) names of its own.
      const own = c.userData?.name;
      nodes.push({
        id,
        index: id + 1,
        name: typeof own === 'string' ? own : '',
        depth,
        isMesh: c instanceof Mesh,
      });
      walk(c, depth + 1);
    }
  };
  walk(root, 0);
  const snap = (o: Object3D): Trs => ({
    p: o.position.clone(),
    q: o.quaternion.clone(),
    s: o.scale.clone(),
  });
  const original = objects.map(snap);
  const done: Step[] = [];
  const undone: Step[] = [];
  const assign = (id: number, v: Trs) => {
    const o = objects[id];
    o.position.copy(v.p);
    o.quaternion.copy(v.q);
    o.scale.copy(v.s);
    o.updateMatrixWorld(true);
  };
  const same = (a: Trs, b: Trs) => a.p.equals(b.p) && a.q.equals(b.q) && a.s.equals(b.s);
  const session: MeshSession = {
    nodes,
    fields(id) {
      const o = objects[id];
      const e = new Euler().setFromQuaternion(o.quaternion, 'YXZ');
      return {
        position: [
          round(o.position.x * 1000, 2),
          round(o.position.y * 1000, 2),
          round(o.position.z * 1000, 2),
        ],
        rotation: [
          round((e.x * 180) / Math.PI, 2),
          round((e.y * 180) / Math.PI, 2),
          round((e.z * 180) / Math.PI, 2),
        ],
        scale: [round(o.scale.x, 4), round(o.scale.y, 4), round(o.scale.z, 4)],
      };
    },
    apply(id, edit) {
      const o = objects[id];
      if (!o) return { status: 'same' };
      o.updateMatrix();
      const r = tryEdit(o.matrix.toArray(), edit);
      if (!r.ok) return { status: 'problem', problem: r.problem };
      const after: Trs = { p: new Vector3(), q: new Quaternion(), s: new Vector3() };
      new Matrix4().fromArray(r.matrix).decompose(after.p, after.q, after.s);
      const before = snap(o);
      // Equal to a rounding error: nothing to record (and the redo stack stays).
      const tiny = (a: number, b: number) => Math.abs(a - b) < 1e-12;
      if (
        tiny(before.p.x, after.p.x) &&
        tiny(before.p.y, after.p.y) &&
        tiny(before.p.z, after.p.z) &&
        tiny(before.s.x, after.s.x) &&
        tiny(before.s.y, after.s.y) &&
        tiny(before.s.z, after.s.z) &&
        tiny(Math.abs(before.q.dot(after.q)), 1)
      )
        return { status: 'same' };
      done.push({ id, before, after });
      undone.length = 0;
      assign(id, after);
      session.onChange?.();
      return { status: 'applied' };
    },
    undo() {
      const s = done.pop();
      if (!s) return false;
      undone.push(s);
      assign(s.id, s.before);
      session.onChange?.();
      return true;
    },
    redo() {
      const s = undone.pop();
      if (!s) return false;
      done.push(s);
      assign(s.id, s.after);
      session.onChange?.();
      return true;
    },
    reset() {
      done.length = 0;
      undone.length = 0;
      original.forEach((v, id) => {
        const o = objects[id];
        if (!same(snap(o), v)) assign(id, v);
      });
      root.updateMatrixWorld(true);
      session.onChange?.();
    },
    get canUndo() {
      return done.length > 0;
    },
    get canRedo() {
      return undone.length > 0;
    },
    async exportGlb() {
      // The root's children, so the file keeps the model's own top-level nodes (no extra "Scene" node); hidden nodes
      // are listed in the tool, so they are exported too.
      const out = await new GLTFExporter().parseAsync(root.children.slice(), {
        binary: true,
        onlyVisible: false,
      });
      if (!(out instanceof ArrayBuffer)) throw new Error('not binary');
      return { bytes: out, lost: lostIn(source, out) };
    },
    onChange: undefined,
    root,
    idOf: (o) => ids.get(o),
    nodeById: (id) => objects[id],
    dispose() {
      session.onChange = undefined;
      disposeTree(root);
    },
  };
  return session;
}

/** A tap moves less than this many pixels between pointer down and up; more is a drag of the camera. */
const TAP_PX = 6;

interface MeshCanvas {
  /** Highlights a node (null: none). */
  select(id: number | null): void;
  dispose(): void;
}

/**
 * Draws the session in `host`: a fixed-light scene, orbit by drag, a tap on a mesh calls `onPick` with its node and a
 * box marks the picked one. Returns null when WebGL is not available (the list still works).
 */
export function mountCanvas(
  host: HTMLElement,
  session: MeshSession,
  onPick: (id: number) => void,
): MeshCanvas | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.touchAction = 'none';
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));

  const stage = new Scene();
  stage.add(new HemisphereLight('#ffffff', '#9aa09a', 2));
  const sun = new DirectionalLight('#ffffff', 1.5);
  sun.position.set(2, 4, 3);
  stage.add(sun);
  stage.add(session.root);

  const box = new Box3().setFromObject(session.root);
  const centre = box.isEmpty() ? new Vector3() : box.getCenter(new Vector3());
  const radius = box.isEmpty() ? 1 : Math.max(box.getSize(new Vector3()).length() / 2, 1e-3);
  const cam = new PerspectiveCamera(32, 1, radius / 100, radius * 100);
  const dist = radius / Math.sin((16 * Math.PI) / 180);
  cam.position.copy(centre).addScaledVector(new Vector3(0.55, 0.35, 0.85).normalize(), dist);
  cam.lookAt(centre);
  const controls = new OrbitControls(cam, canvas);
  controls.target.copy(centre);
  controls.update();

  let helper: BoxHelper | null = null;
  let frame = 0;
  const draw = () => {
    frame = 0;
    helper?.update();
    renderer.render(stage, cam);
  };
  const later = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const size = () => {
    const w = Math.max(host.clientWidth, 1);
    const h = Math.round(Math.min(Math.max(w * 0.7, 220), 420));
    renderer.setSize(w, h, false);
    canvas.style.height = `${h}px`;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    later();
  };
  size();
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
  resize?.observe(host);
  controls.addEventListener('change', later);
  session.onChange = later;

  let down: { x: number; y: number } | null = null;
  const ray = new Raycaster();
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    const d = down;
    down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_PX) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    ray.setFromCamera(
      new Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -(((e.clientY - r.top) / r.height) * 2 - 1),
      ),
      cam,
    );
    const hit = ray
      .intersectObjects(session.root.children, true)
      .find((h) => session.idOf(h.object) !== undefined);
    const id = hit && session.idOf(hit.object);
    if (id !== undefined) onPick(id);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  later();

  return {
    select(id) {
      if (helper) {
        stage.remove(helper);
        helper.geometry.dispose();
        (helper.material as Material).dispose();
        helper = null;
      }
      const o = id === null ? undefined : session.nodeById(id);
      if (o) {
        helper = new BoxHelper(o, '#ff8a00');
        stage.add(helper);
      }
      later();
    },
    dispose() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      resize?.disconnect();
      controls.dispose();
      if (session.onChange === later) session.onChange = undefined;
      stage.remove(session.root);
      if (helper) {
        helper.geometry.dispose();
        (helper.material as Material).dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
