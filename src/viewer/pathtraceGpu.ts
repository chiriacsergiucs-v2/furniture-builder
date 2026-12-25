import { ACESFilmicToneMapping, SRGBColorSpace, WebGPURenderer } from 'three/webgpu';
import { WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu';
import { renderResult, type RenderEngine } from './pathtrace';

/**
 * The WebGPU path tracer (ADR-208, G-022): `WebGPUPathTracer` from three-gpu-pathtracer 0.0.27 (MIT) on
 * `three/webgpu`, used when the device has a WebGPU adapter. Loaded only when a render starts with it. The denoiser
 * and upscaler stay off (they need weight files from elsewhere, ADR-002).
 */
export const webgpuEngine: RenderEngine = async (
  scene,
  camera,
  { width, height, samples, onProgress },
) => {
  const renderer = new WebGPURenderer({ antialias: false });
  let tracer: WebGPUPathTracer | null = null;
  try {
    await renderer.init();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.outputColorSpace = SRGBColorSpace;
    tracer = new WebGPUPathTracer(renderer);
    tracer.renderDelay = 0;
    tracer.fadeDuration = 0;
    tracer.minSamples = 0;
    tracer.dynamicLowRes = false;
    tracer.maxBounces = 5;
    tracer.maxSamples = samples;
    tracer.setScene(scene, camera);
  } catch (e) {
    tracer?.dispose();
    renderer.dispose();
    throw e;
  }
  const pt = tracer;
  let stopped = false;
  let frames = 0;
  let unread = 0;
  const { done, finish, fail, png } = renderResult();
  const stopWith = (e?: unknown) => {
    if (stopped) return;
    stopped = true;
    fail(e);
  };
  const onLost = renderer.onDeviceLost;
  renderer.onDeviceLost = (info) => {
    onLost.call(renderer, info);
    stopWith();
  };
  const tick = async () => {
    if (stopped) return;
    try {
      pt.renderSample();
      // The sample count is read back from the GPU; every few frames is enough for the progress line.
      if (++frames % 4 === 0 || frames === 1) {
        // One failed read-back is passed over; several in a row are a GPU error.
        const counts = await pt.getSampleCountsAsync().catch((e: unknown) => {
          if (++unread >= 5) throw e;
          return null;
        });
        if (stopped) return;
        if (counts) unread = 0;
        const n = Math.min(samples, Math.floor(counts?.min ?? 0));
        onProgress(n);
        if (n >= samples) {
          stopped = true;
          // Drawn and copied in the same task, so the canvas still holds the picture.
          pt.renderSample();
          renderer.domElement.toBlob(png, 'image/png');
          return;
        }
      }
      requestAnimationFrame(() => void tick());
    } catch (e) {
      // Also after `stopped` was set for the last picture: `done` must still settle.
      stopped = true;
      fail(e);
    }
  };
  requestAnimationFrame(() => void tick());
  return {
    canvas: renderer.domElement,
    done,
    cancel: () => {
      if (stopped) return;
      stopped = true;
      finish(null);
    },
    dispose: () => {
      stopped = true;
      finish(null);
      pt.dispose();
      renderer.dispose();
    },
  };
};
