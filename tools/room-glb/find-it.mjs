// Find-it acceptance for "Import room from 3D model" with wall pictures and openings (goals/room-glb-images-openings.md,
// check C9), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/room-glb/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at 1280 and 390 px. The script writes its own room into <out dir>: a 4000 x 3000 x 2600 mm
// box room made of separate wall boxes (one wall with a window gap, 900 to 2100 mm high, 1000 to 2000 mm along), a
// floor and no images; no binary model is committed. It imports it through "Import room from 3D model", reads the
// preview, presses "Use this room" and checks that every wall got its picture drawn from the model (the pictures are
// read back from the page: not the clear colour #c9cdc8; a plain wall is one flat colour, the window wall has more) and that the room lists the window. WebGL in a
// headless browser needs the software-GL launch args below. Not part of `pnpm test`.
// With ROOM_GLB=<path> it imports that file instead (G-689: the user's own room) and only logs the checks that hold
// for the box room alone (size, the window and its numbers); the preview, every wall picture, no errors and no remote
// request are still checked.
// regress-timeout: 900 (software WebGL draws each wall slowly)
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { roomMode } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });

/** Eight corners and twelve triangles of the box x0..x1, y0..y1, z0..z1, faces outward. */
function box(x0, x1, y0, y1, z0, z1) {
  const v = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ].flat();
  const i = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2,
    6, 1, 6, 5,
  ];
  return { v, i };
}

/** A GLB with one mesh and one node per part, in one binary buffer (metres, y up). */
function glbOf(parts) {
  const meshes = [],
    nodes = [],
    accessors = [],
    views = [];
  const chunks = [];
  let off = 0;
  const push = (buf) => {
    const pad = (4 - (buf.byteLength % 4)) % 4;
    const b = Buffer.concat([
      Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength),
      Buffer.alloc(pad),
    ]);
    chunks.push(b);
    const at = off;
    off += b.byteLength;
    return [at, buf.byteLength];
  };
  parts.forEach((p, n) => {
    const pos = new Float32Array(p.v);
    const idx = new Uint16Array(p.i);
    const [po, pl] = push(pos);
    const [io, il] = push(idx);
    views.push(
      { buffer: 0, byteOffset: po, byteLength: pl },
      { buffer: 0, byteOffset: io, byteLength: il },
    );
    const xs = p.v.filter((_, k) => k % 3 === 0),
      ys = p.v.filter((_, k) => k % 3 === 1),
      zs = p.v.filter((_, k) => k % 3 === 2);
    accessors.push(
      {
        bufferView: 2 * n,
        componentType: 5126,
        count: p.v.length / 3,
        type: 'VEC3',
        min: [Math.min(...xs), Math.min(...ys), Math.min(...zs)],
        max: [Math.max(...xs), Math.max(...ys), Math.max(...zs)],
      },
      { bufferView: 2 * n + 1, componentType: 5123, count: p.i.length, type: 'SCALAR' },
    );
    meshes.push({
      name: p.name,
      primitives: [{ attributes: { POSITION: 2 * n }, indices: 2 * n + 1, material: 0 }],
    });
    nodes.push({ name: p.name, mesh: n });
  });
  const bin = Buffer.concat(chunks);
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: nodes.map((_, k) => k) }],
      nodes,
      meshes,
      materials: [
        { pbrMetallicRoughness: { baseColorFactor: [0.55, 0.45, 0.35, 1] }, doubleSided: true },
      ],
      accessors,
      bufferViews: views,
      buffers: [{ byteLength: bin.byteLength }],
    }),
  );
  const jpad = Buffer.concat([json, Buffer.alloc((4 - (json.byteLength % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jpad.byteLength + 8 + bin.byteLength, 8);
  const jh = Buffer.alloc(8);
  jh.writeUInt32LE(jpad.byteLength, 0);
  jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(bin.byteLength, 0);
  bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, jpad, bh, bin]);
}

const [W, D, H, T] = [4, 3, 2.6, 0.14];
const parts = [
  // South wall (z 0), window gap x 1..2, y 0.9..2.1: left, right, below, above.
  { name: 'south-left', ...box(-T, 1, 0, H, -T, 0) },
  { name: 'south-right', ...box(2, W + T, 0, H, -T, 0) },
  { name: 'south-below', ...box(1, 2, 0, 0.9, -T, 0) },
  { name: 'south-above', ...box(1, 2, 2.1, H, -T, 0) },
  { name: 'north', ...box(-T, W + T, 0, H, D, D + T) },
  { name: 'west', ...box(-T, 0, 0, H, 0, D) },
  { name: 'east', ...box(W, W + T, 0, H, 0, D) },
  // Floor: a flat quad facing up.
  { name: 'floor', v: [0, 0, 0, 0, 0, D, W, 0, D, W, 0, 0], i: [0, 1, 2, 0, 2, 3] },
];
const own = process.env.ROOM_GLB;
const file = own || `${out}/box-room-window.glb`;
if (!own) writeFileSync(file, glbOf(parts));

const browser = await launchBrowser({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
  ],
});
const results = [];
const { check } = makeChecker(results);
/** A check that holds for the box room alone: logged, not counted, for the user's own file. */
const boxCheck = (w, name, ok, info) =>
  own
    ? console.log(`INFO ${w}px ${name}: ${ok ? 'yes' : 'no'}${info ? ` — ${info}` : ''}`)
    : check(w, name, ok, info);

for (const width of [1280, 390]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const errors = [];
  const remote = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.origin !== new URL(url).origin) remote.push(r.url());
  });
  const btn = (name, exact = true) => page.getByRole('button', { name, exact });
  const sheet = async (open) => {
    const peek = page.locator('.sheet-peek');
    if (phone && (await peek.isVisible().catch(() => false)))
      if ((await peek.getAttribute('aria-expanded')) === String(!open)) await peek.click();
    await page.waitForTimeout(300);
  };
  await page.goto(url);
  const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  check(width, 'Chromium has WebGL here', webgl);
  if (!webgl) {
    await ctx.close();
    continue;
  }
  await btn('Create a new project').click();
  await btn('Create project').click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await sheet(true);
  // The room's tools, its import included, show only in Room mode (N474).
  await roomMode(page, true);

  const importBtn = btn('Import room from 3D model');
  check(
    width,
    '"Import room from 3D model" is found',
    await importBtn.isVisible().catch(() => false),
  );
  await page.getByLabel('3D model file for the room').setInputFiles(file);
  const preview = page.getByRole('group', { name: 'Room from the 3D model' });
  await preview.waitFor({ timeout: 60000 }).catch(() => {});
  const text = await preview.innerText().catch(() => '');
  console.log(`PREVIEW ${width}px: ${text.replace(/\n+/g, ' | ')}`);
  boxCheck(
    width,
    'the preview shows the measured size',
    /4000 × 3000 × 2600 mm/.test(text),
    text.slice(0, 80),
  );
  boxCheck(
    width,
    'the preview names the window found',
    /0 doors and 1 window found in the model\./.test(text),
  );
  check(
    width,
    'the preview says pictures come from shapes and colours',
    /drawn from the shapes and colours of the model/.test(text),
  );

  await preview.getByRole('button', { name: 'Use this room' }).click();
  const done = page.getByText(/\d+ of \d+ wall pictures drawn\./).first();
  await done.waitFor({ timeout: 300000 }).catch(() => {});
  const doneText = await done.innerText().catch(() => '');
  console.log(`NOTICE ${width}px: ${doneText}`);
  const [, drawn, total] = /(\d+) of (\d+) wall pictures drawn/.exec(doneText) ?? [];
  check(width, 'every wall picture was drawn', !!total && drawn === total, doneText);

  await sheet(true);
  // Room mode shows the room as a plain block (N474; the closed fold it opened before is gone there).
  await roomMode(page, true);
  await page.waitForTimeout(500);
  const summary = await page
    .locator('.room-sum')
    .first()
    .innerText()
    .catch(() => '');
  console.log(`ROOM ${width}px: ${summary.replace(/\n+/g, ' | ')}`);
  boxCheck(width, 'the room lists the window (1 item)', /\b1 item\b/.test(summary), summary);
  boxCheck(
    width,
    'the room lists "Window 1" among its doors and windows',
    (await page.locator('input[value="Window 1"]').count()) > 0 ||
      (await page.getByText('Window 1', { exact: true }).count()) > 0,
  );

  const n = Number(total) || 0;
  console.log(`WALLS ${width}px: ${n}`);
  const stats = [];
  for (let w = 1; w <= n; w++) {
    const img = page.getByRole('img', { name: `Picture on Wall ${w}` }).first();
    const has = await img.count();
    let px = null;
    if (has) {
      await img.scrollIntoViewIfNeeded().catch(() => {});
      px = await img
        .evaluate(async (el) => {
          await el.decode();
          const c = document.createElement('canvas');
          c.width = el.naturalWidth;
          c.height = el.naturalHeight;
          const x = c.getContext('2d');
          x.drawImage(el, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height).data;
          let clear = 0;
          const buckets = new Set();
          for (let i = 0; i < d.length; i += 4) {
            if (
              Math.abs(d[i] - 0xc9) <= 2 &&
              Math.abs(d[i + 1] - 0xcd) <= 2 &&
              Math.abs(d[i + 2] - 0xc8) <= 2
            )
              clear++;
            buckets.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
          }
          return { w: c.width, h: c.height, clear: clear / (d.length / 4), buckets: buckets.size };
        })
        .catch(() => null);
    }
    stats.push(px);
    console.log(`WALL ${width}px ${w}: picture=${has > 0} ${px ? JSON.stringify(px) : ''}`);
    check(
      width,
      `Wall ${w} has a picture that is not all the clear colour`,
      has > 0 && !!px && px.clear < 0.99,
      px ? `clear ${px.clear.toFixed(3)}, ${px.buckets} colours, ${px.w}x${px.h}` : 'no picture',
    );
  }
  // The window wall is the one whose picture shows the gap (clear colour) and has the most colours.
  const windowWall =
    stats.reduce((best, s, k) => (s && s.buckets > (stats[best]?.buckets ?? -1) ? k : best), 0) + 1;
  const plain = stats.filter((_, k) => k + 1 !== windowWall && stats[k]);
  boxCheck(
    width,
    'the window wall picture has more colours than every plain wall, and shows the gap',
    plain.length > 0 &&
      plain.every((s) => stats[windowWall - 1].buckets > s.buckets) &&
      stats[windowWall - 1].clear > 0.05,
    `Wall ${windowWall}: ${stats[windowWall - 1]?.buckets} colours, clear ${stats[windowWall - 1]?.clear?.toFixed(3)}`,
  );
  // The window's numbers as the room editor shows them: wall, 1000 along (or 2000 when the wall runs the other way),
  // width 1000, sill 900, height 1200 mm.
  const win = page.getByRole('group', { name: 'Window 1' });
  const field = async (label) =>
    Number(
      await win
        .getByLabel(label, { exact: true })
        .inputValue()
        .catch(() => NaN),
    );
  const on = await win
    .getByLabel('On', { exact: true })
    .evaluate((e) => e.options[e.selectedIndex].text)
    .catch(() => '');
  const [from, width_, sill, height] = [
    await field("From the wall's start"),
    await field('Width'),
    await field('Sill height'),
    await field('Height'),
  ];
  console.log(
    `WINDOW ${width}px: on=${on} from=${from} width=${width_} sill=${sill} height=${height}`,
  );
  boxCheck(
    width,
    'Window 1 is on the wall whose picture shows the gap',
    on === `Wall ${windowWall}`,
    on,
  );
  boxCheck(
    width,
    'Window 1 numbers: from 1000 or 2000, width 1000, sill 900, height 1200',
    [1000, 2000].includes(from) && width_ === 1000 && sill === 900 && height === 1200,
    `${from}, ${width_}, ${sill}, ${height}`,
  );
  await page.screenshot({ path: `${out}/room-glb-${width}.png`, fullPage: !phone }).catch(() => {});
  check(
    width,
    'no horizontal page scroll',
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  );
  check(width, 'no request leaves the device', remote.length === 0, remote.slice(0, 3).join(' '));
  check(width, 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
