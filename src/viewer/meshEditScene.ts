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
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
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
import { parseGltf } from '../persist/gltf';
import { applyEdit, type MeshEdit } from '../core/meshEdit';

/** One node of the model as the list shows it. `index` numbers the nodes from 1 in file order, for unnamed ones. */
interface EditNode {
  id: number;
  index: number;
  name: string;
  depth: number;
  isMesh: boolean;
}

/** One applied edit, kept for Undo and Redo. */
interface Step {
  id: number;
  before: number[];
  after: number[];
}

interface MeshSession {
  nodes: EditNode[];
  /** The node's local translation in whole-number-friendly millimetres, turn about y in degrees and scale factors. */
  fields(id: number): {
    move: [number, number, number];
    turnDeg: number;
    scale: [number, number, number];
  };
  /** Applies one edit to the node's matrix; false when the node is unknown. */
  apply(id: number, edit: MeshEdit): boolean;
  undo(): boolean;
  redo(): boolean;
  /** Restores every node's original matrix and empties both stacks. */
  reset(): void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly edits: number;
  /** The new file, binary with embedded buffers. */
  exportGlb(): Promise<ArrayBuffer>;
  /** Called after every change of a matrix, so the canvas can draw again. */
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

/** Parses the model's bytes into an editing session. Rejects when three cannot read the file. */
export async function openSession(bytes: ArrayBuffer): Promise<MeshSession> {
  const root = await parseGltf(bytes.slice(0));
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
  const local = (o: Object3D) => {
    o.updateMatrix();
    return o.matrix.toArray();
  };
  const original = objects.map(local);
  const done: Step[] = [];
  const undone: Step[] = [];
  const set = (id: number, m: number[]) => {
    const o = objects[id];
    o.matrix.fromArray(m);
    o.matrix.decompose(o.position, o.quaternion, o.scale);
    o.updateMatrixWorld(true);
    session.onChange?.();
  };
  const session: MeshSession = {
    nodes,
    fields(id) {
      const o = objects[id];
      return {
        move: [
          round(o.position.x * 1000, 2),
          round(o.position.y * 1000, 2),
          round(o.position.z * 1000, 2),
        ],
        turnDeg: round((o.rotation.y * 180) / Math.PI, 2),
        scale: [round(o.scale.x, 4), round(o.scale.y, 4), round(o.scale.z, 4)],
      };
    },
    apply(id, edit) {
      if (!objects[id]) return false;
      const before = local(objects[id]);
      const after = applyEdit(before, edit);
      done.push({ id, before, after });
      undone.length = 0;
      set(id, after);
      return true;
    },
    undo() {
      const s = done.pop();
      if (!s) return false;
      undone.push(s);
      set(s.id, s.before);
      return true;
    },
    redo() {
      const s = undone.pop();
      if (!s) return false;
      done.push(s);
      set(s.id, s.after);
      return true;
    },
    reset() {
      done.length = 0;
      undone.length = 0;
      original.forEach((m, id) => {
        const o = objects[id];
        o.matrix.fromArray(m);
        o.matrix.decompose(o.position, o.quaternion, o.scale);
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
    get edits() {
      return done.length;
    },
    async exportGlb() {
      // The root's children, so the file keeps the model's own top-level nodes (no extra "Scene" node).
      const out = await new GLTFExporter().parseAsync(root.children.slice(), { binary: true });
      if (!(out instanceof ArrayBuffer)) throw new Error('not binary');
      return out;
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
