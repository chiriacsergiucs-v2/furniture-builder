// The photo render (ADR-068, ADR-208) without a GPU: only the renderers and path tracers are stand-ins. What is checked
// is the copy of the scene handed to the tracer, and when the job reports, finishes, cancels and fails.
import {
  BoxGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  ShadowMaterial,
} from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  captureStill,
  hasStill,
  setCapture,
  setStage,
  SHADOW_CATCHER,
} from '../src/viewer/renderBridge';
import { startRender } from '../src/viewer/pathtrace';

const gpu = vi.hoisted(() => ({
  /** What the engines did, in order. */
  log: [] as string[],
  scene: null as unknown,
  camera: null as unknown,
  /** Samples added by one WebGL sample pass. */
  perPass: 1,
  samples: 0,
  failSetScene: false,
  failSample: false,
  png: {} as Blob | null,
  /** WebGPU read-backs of the sample count, in order; an Error rejects. */
  counts: [] as (number | Error)[],
  lost: null as null | ((e: unknown) => void),
  canvasEvents: new Map<string, () => void>(),
}));

function fakeCanvas() {
  return {
    addEventListener: (type: string, f: () => void) => gpu.canvasEvents.set(type, f),
    toBlob: (done: (b: Blob | null) => void) => done(gpu.png),
  };
}

const { Tracer } = vi.hoisted(() => {
  class Tracer {
    setScene(scene: unknown, camera: unknown) {
      if (gpu.failSetScene) throw new Error('no memory');
      gpu.scene = scene;
      gpu.camera = camera;
    }
    renderSample() {
      if (gpu.failSample) throw new Error('GPU error');
      gpu.samples += gpu.perPass;
    }
    get samples() {
      return gpu.samples;
    }
    getSampleCountsAsync() {
      const next = gpu.counts.shift() ?? 0;
      return next instanceof Error ? Promise.reject(next) : Promise.resolve({ min: next });
    }
    dispose() {
      gpu.log.push('tracer disposed');
    }
  }
  return { Tracer };
});

vi.mock('three', async (original) => {
  const real = await original<typeof import('three')>();
  return {
    ...real,
    WebGLRenderer: class {
      domElement = fakeCanvas();
      setPixelRatio() {}
      setSize(w: number, h: number) {
        gpu.log.push(`size ${w}x${h}`);
      }
      dispose() {
        gpu.log.push('renderer disposed');
      }
      forceContextLoss() {
        gpu.log.push('context dropped');
      }
    },
  };
});

vi.mock('three-gpu-pathtracer', () => ({
  GradientEquirectTexture: class {
    topColor = { set() {} };
    bottomColor = { set() {} };
    update() {}
  },
  WebGLPathTracer: class extends Tracer {},
}));
vi.mock('three-gpu-pathtracer/webgpu', () => ({ WebGPUPathTracer: class extends Tracer {} }));
vi.mock('three/webgpu', () => ({
  ACESFilmicToneMapping: 4,
  SRGBColorSpace: 'srgb',
  WebGPURenderer: class {
    domElement = fakeCanvas();
    onDeviceLost: (e: unknown) => void = () => gpu.log.push('default lost handler');
    constructor() {
      gpu.lost = (e) => this.onDeviceLost(e);
    }
    init() {
      return Promise.resolve();
    }
    setPixelRatio() {}
    setSize() {}
    dispose() {
      gpu.log.push('renderer disposed');
    }
  },
}));

let frames: (() => void)[] = [];
/** Runs the next animation frame and lets the promises it started settle. */
async function frame() {
  frames.splice(0).forEach((f) => f());
  await new Promise((r) => setTimeout(r, 0));
}

function liveScene() {
  const scene = new Scene();
  const piece = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
  piece.name = 'piece';
  piece.position.set(2, 0.5, 1);
  // A room wall: display only (its own raycast), so it does not widen what the sun aims at.
  const wall = new Mesh(new BoxGeometry(20, 3, 0.1), new MeshStandardMaterial());
  wall.name = 'wall';
  wall.raycast = () => {};
  const floor = new Mesh(new BoxGeometry(8, 0.01, 8), new ShadowMaterial());
  floor.name = SHADOW_CATCHER;
  scene.add(piece, wall, floor, new HemisphereLight(), new DirectionalLight());
  return { scene, camera: new PerspectiveCamera(32, 1) };
}

const lights = (s: Scene) => {
  const out: DirectionalLight[] = [];
  s.traverse((o) => {
    if ('isLight' in o) out.push(o as DirectionalLight);
  });
  return out;
};

async function start(more: { engine?: 'WebGPU'; samples?: number } = {}) {
  const progress: number[] = [];
  const job = startRender({
    width: 800,
    height: 400,
    samples: more.samples ?? 3,
    engine: more.engine,
    onProgress: (n) => progress.push(n),
  });
  // Awaited below: the rejection is the caller’s to see, not an unhandled one.
  job.catch(() => {});
  // The two frames the viewer gets to redraw before the scene is copied.
  await new Promise((r) => setTimeout(r, 0));
  await frame();
  await frame();
  return { job: await job, progress };
}

beforeEach(() => {
  Object.assign(gpu, {
    log: [],
    scene: null,
    camera: null,
    perPass: 1,
    samples: 0,
    failSetScene: false,
    failSample: false,
    png: new Blob(['png']),
    counts: [],
    lost: null,
  });
  gpu.canvasEvents.clear();
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
});
afterEach(() => {
  setStage(null);
  vi.unstubAllGlobals();
});

describe('startRender', () => {
  it('needs an open 3D view', async () => {
    await expect(
      startRender({ width: 1, height: 1, samples: 1, onProgress: () => {} }),
    ).rejects.toThrow('Open the 3D view first.');
  });

  it('traces a copy of the scene with one sun on the furniture and a real floor', async () => {
    const live = liveScene();
    setStage(live);
    await start();
    const traced = gpu.scene as Scene;
    expect(traced).not.toBe(live.scene);
    const [sun, ...rest] = lights(traced);
    expect(rest).toHaveLength(0);
    // Aimed at the piece, not the middle of the 20 m wall.
    expect(sun.target.position.toArray()).toEqual([2, 0.5, 1]);
    const floor = traced.getObjectByName(SHADOW_CATCHER) as Mesh;
    expect(floor.material).toBeInstanceOf(MeshStandardMaterial);
    expect((gpu.camera as PerspectiveCamera).aspect).toBe(2);
    // The live view keeps its own lights, floor and camera.
    expect(lights(live.scene)).toHaveLength(2);
    expect((live.scene.getObjectByName(SHADOW_CATCHER) as Mesh).material).toBeInstanceOf(
      ShadowMaterial,
    );
    expect(live.camera.aspect).toBe(1);
  });

  it('WebGL: reports each sample, gives the PNG and frees the GPU on dispose', async () => {
    setStage(liveScene());
    const { job, progress } = await start();
    await frame();
    await frame();
    await frame();
    await expect(job.done).resolves.toBe(gpu.png);
    expect(progress).toEqual([1, 2, 3]);
    expect(frames).toHaveLength(0);
    job.dispose();
    expect(gpu.log).toEqual([
      'size 800x400',
      'tracer disposed',
      'renderer disposed',
      'context dropped',
    ]);
  });

  it('WebGL: cancel resolves with no picture and stops sampling', async () => {
    setStage(liveScene());
    const { job, progress } = await start();
    await frame();
    job.cancel();
    await frame();
    await expect(job.done).resolves.toBeNull();
    expect(progress).toEqual([1]);
  });

  it('WebGL: a lost context, a failing sample and a missing PNG are failures, not cancels', async () => {
    setStage(liveScene());
    const lost = await start();
    gpu.canvasEvents.get('webglcontextlost')!();
    lost.job.cancel();
    await expect(lost.job.done).rejects.toThrow('The render failed.');

    frames = [];
    const sample = await start();
    gpu.failSample = true;
    const failed = expect(sample.job.done).rejects.toThrow('GPU error');
    await frame();
    await failed;

    gpu.failSample = false;
    gpu.samples = 0;
    gpu.png = null;
    const png = await start({ samples: 1 });
    const none = expect(png.job.done).rejects.toThrow('The render failed.');
    await frame();
    await none;
  });

  it('WebGL: a scene the GPU refuses rejects the start and frees what was made', async () => {
    setStage(liveScene());
    gpu.failSetScene = true;
    await expect(start()).rejects.toThrow('no memory');
    expect(gpu.log).toContain('tracer disposed');
    expect(gpu.log).toContain('renderer disposed');
  });

  it('WebGPU: reads the count back now and then, passing over a failed read', async () => {
    setStage(liveScene());
    gpu.counts = [1, new Error('busy'), 4];
    const { job, progress } = await start({ engine: 'WebGPU', samples: 4 });
    for (let i = 0; i < 8; i++) await frame();
    await expect(job.done).resolves.toBe(gpu.png);
    expect(progress).toEqual([1, 0, 4]);
    job.dispose();
    expect(gpu.log).toContain('tracer disposed');
    expect(gpu.log).toContain('renderer disposed');
  });

  it('WebGPU: several failed reads in a row are a GPU error', async () => {
    setStage(liveScene());
    gpu.counts = Array.from({ length: 5 }, () => new Error('device error'));
    const { job } = await start({ engine: 'WebGPU', samples: 10 });
    const failed = expect(job.done).rejects.toThrow('device error');
    for (let i = 0; i < 20; i++) await frame();
    await failed;
    expect(frames).toHaveLength(0);
  });

  it('WebGPU: a lost device fails the job; cancel resolves with no picture', async () => {
    setStage(liveScene());
    const lost = await start({ engine: 'WebGPU' });
    const failed = expect(lost.job.done).rejects.toThrow('The render failed.');
    gpu.lost!({});
    await failed;
    expect(gpu.log).toContain('default lost handler');

    frames = [];
    const cancelled = await start({ engine: 'WebGPU' });
    cancelled.job.cancel();
    await expect(cancelled.job.done).resolves.toBeNull();
  });

  it('WebGPU: a scene the GPU refuses rejects the start', async () => {
    setStage(liveScene());
    gpu.failSetScene = true;
    await expect(start({ engine: 'WebGPU' })).rejects.toThrow('no memory');
    expect(gpu.log).toContain('renderer disposed');
  });
});

describe('the still of the 3D view (ADR-206)', () => {
  it('is null with no view open and when drawing throws', () => {
    expect(hasStill()).toBe(false);
    expect(captureStill()).toBeNull();
    setCapture(() => 'data:image/png;base64,AAAA');
    expect(hasStill()).toBe(true);
    expect(captureStill()).toBe('data:image/png;base64,AAAA');
    setCapture(() => {
      throw new Error('context lost');
    });
    expect(captureStill()).toBeNull();
    setCapture(null);
  });
});
