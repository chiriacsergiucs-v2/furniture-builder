// ADR-326: draws a three scene off the screen, on a graphics context with no view, into a PNG file: a straightened
// wall photo (ADR-146) and a wall of an imported 3D model. The web app uses a canvas for both.
import '@react-three/fiber/native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
  WebGLRenderTarget,
  Matrix3,
  type Camera,
} from 'three';
import { newId } from '@furniture-builder/core/design';
import type { Pt } from '@furniture-builder/core/outline';
import { fitWithin } from '@furniture-builder/core/surface';
import { straightenMap } from '@furniture-builder/core/wallPicture';
import { cacheFile } from './pictures';
import { encodePng } from './png';

/** The picture of `scene`, `width` × `height` pixels, as a PNG file of the cache. Throws when it cannot be drawn. */
export async function renderToFile(
  scene: Scene,
  camera: Camera,
  width: number,
  height: number,
  clear: string,
): Promise<string> {
  const gl: ExpoWebGLRenderingContext = await GLView.createContextAsync();
  let renderer: WebGLRenderer | undefined;
  let target: WebGLRenderTarget | undefined;
  try {
    const canvas = {
      width,
      height,
      style: {},
      clientHeight: height,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    renderer = new WebGLRenderer({
      canvas: canvas as unknown as HTMLCanvasElement,
      context: gl as unknown as WebGL2RenderingContext,
    });
    target = new WebGLRenderTarget(width, height);
    target.texture.colorSpace = SRGBColorSpace;
    renderer.setRenderTarget(target);
    renderer.setClearColor(clear, 1);
    renderer.render(scene, camera);
    const pixels = new Uint8Array(width * height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    return cacheFile(`fb-drawn-${newId()}.png`, encodePng(pixels, width, height, true));
  } finally {
    target?.dispose();
    renderer?.dispose();
    await GLView.destroyContextAsync(gl);
  }
}

/** The photo's part inside its four wall corners, straightened into a rectangle (ADR-146). */
export async function straightenPicture(
  src: string,
  size: { width: number; height: number },
  corners: [Pt, Pt, Pt, Pt],
): Promise<string> {
  const m = straightenMap(corners);
  if (!m) throw new Error('corners');
  // About the photo's own detail: the corners' mean width and height in photo pixels.
  const [bl, br, tr, tl] = corners.map(([x, y]) => [
    (x / 1e4) * size.width,
    (y / 1e4) * size.height,
  ]) as [number, number][] as [Pt, Pt, Pt, Pt];
  const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const { w, h } = fitWithin(
    Math.max(1, (dist(bl, br) + dist(tl, tr)) / 2),
    Math.max(1, (dist(bl, tl) + dist(br, tr)) / 2),
  );
  const map = await new TextureLoader().loadAsync(src);
  map.colorSpace = SRGBColorSpace;
  const material = new ShaderMaterial({
    uniforms: { photo: { value: map }, toPhoto: { value: new Matrix3().set(...m) } },
    vertexShader:
      'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // `at` runs up from the bottom; the map takes the picture's top-left as 0, 0, and so does the photo.
    fragmentShader: `uniform sampler2D photo; uniform mat3 toPhoto; varying vec2 at;
      void main() {
        vec3 p = toPhoto * vec3(at.x, 1.0 - at.y, 1.0);
        vec2 q = p.xy / p.z;
        gl_FragColor = texture2D(photo, vec2(q.x, 1.0 - q.y));
      }`,
  });
  const quad = new PlaneGeometry(2, 2);
  const scene = new Scene();
  scene.add(new Mesh(quad, material));
  try {
    return await renderToFile(scene, new OrthographicCamera(), w, h, '#000000');
  } finally {
    quad.dispose();
    material.dispose();
    map.dispose();
  }
}
