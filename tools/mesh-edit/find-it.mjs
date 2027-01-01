// Find-it acceptance for "Edit meshes" (ADR-309, CLAUDE.md R3), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/mesh-edit/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at 1280 and 390 px. The script writes its own model into <out dir> (a GLB with named nodes:
// "Cabinet" holding "Door" and one unnamed mesh, and a separate "Shelf"; no binary model is committed), imports it
// through Add a piece → My 3D models, opens Edit meshes, picks a mesh by a TAP on the tool's 3D canvas (a grid of taps
// until a mesh is picked; the picked box is drawn orange) and by the list, moves it by a typed value, downloads the
// edited .glb, reads the file back and finds the node's new offset. WebGL in a headless browser needs the software-GL
// launch args below. Not part of `pnpm test`.
// regress-timeout: 600 (software WebGL)
import {
  launchBrowser,
  previewUrl,
  outDir,
  makeChecker,
  finish,
  noSideScroll,
} from '../lib/harness.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });

/** One 0.4 m cube (8 vertices, 12 triangles) as the mesh every node draws. */
const S = 0.4;
const pos = new Float32Array(
  [
    [0, 0, 0],
    [S, 0, 0],
    [S, S, 0],
    [0, S, 0],
    [0, 0, S],
    [S, 0, S],
    [S, S, S],
    [0, S, S],
  ].flat(),
);
const idx = new Uint16Array([
  0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2, 6,
  1, 6, 5,
]);
const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer)]);
const json = {
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0, 3] }],
  nodes: [
    { name: 'Cabinet', children: [1, 2] },
    { name: 'Door', mesh: 0, translation: [0.5, 0, 0] },
    { mesh: 0, translation: [0, 0.5, 0] },
    { name: 'Shelf', mesh: 0, translation: [-0.6, 0, 0] },
  ],
  materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.2, 0.4, 0.8, 1] }, doubleSided: true }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [0, 0, 0], max: [S, S, S] },
    { bufferView: 1, componentType: 5123, count: idx.length, type: 'SCALAR' },
  ],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: pos.byteLength },
    { buffer: 0, byteOffset: pos.byteLength, byteLength: idx.byteLength },
  ],
  buffers: [{ byteLength: bin.length }],
};
const padTo4 = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
const jsonChunk = padTo4(Buffer.from(JSON.stringify(json)), 0x20);
const binChunk = padTo4(bin, 0);
const head = Buffer.alloc(12);
head.writeUInt32LE(0x46546c67, 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binChunk.length, 8);
const chunk = (type, data) => {
  const h = Buffer.alloc(8);
  h.writeUInt32LE(data.length, 0);
  h.writeUInt32LE(type, 4);
  return Buffer.concat([h, data]);
};
const modelFile = `${out}/Cabinet.glb`;
writeFileSync(
  modelFile,
  Buffer.concat([head, chunk(0x4e4f534a, jsonChunk), chunk(0x004e4942, binChunk)]),
);

/** The JSON chunk of a GLB file. */
function glbJson(buf) {
  return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
}
/** A node's offset in metres: three's exporter writes a matrix (translation in 12 to 14) or a translation. */
const offsetOf = (n) => (n.matrix ? n.matrix.slice(12, 15) : (n.translation ?? [0, 0, 0]));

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

for (const width of [1280, 390]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    serviceWorkers: 'block',
    acceptDownloads: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  const remote = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => {
    if (!r.url().startsWith(new URL(url).origin) && !/^(data|blob):/.test(r.url()))
      remote.push(r.url());
  });
  const click = async (loc) => {
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    // A real click must work: no fallback that fires the event by script.
    await loc.click({ timeout: 5000 });
  };

  // 1. Bare app → new project → Add a piece → My 3D models → import the file.
  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project', exact: true }).click();
  await page.locator('dialog[open] input').fill(`Meshes ${width}`);
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: 'Create project', exact: true })
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  const add = page.getByRole('button', { name: 'Add a piece', exact: true }).first();
  if (!(await add.isVisible().catch(() => false))) await page.locator('.sheet-peek').click();
  await click(add);
  const lib = page.getByRole('dialog', { name: 'Add a piece' });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    click(lib.getByRole('button', { name: 'Import 3D model', exact: true })),
  ]);
  await chooser.setFiles(modelFile);
  await lib.getByText('Imported Cabinet.').waitFor({ timeout: 30000 });
  const edit = lib.getByRole('button', { name: 'Edit meshes', exact: true });
  check(width, '"Edit meshes" is found on the imported model', await edit.isVisible());
  check(width, 'no horizontal page scroll (My 3D models)', await noSideScroll(page));

  // 2. The tool: the node list and the 3D canvas.
  await click(edit);
  const dlg = page.getByRole('dialog', { name: 'Edit meshes: Cabinet' });
  const list = dlg.getByRole('list', { name: 'Nodes of the model' });
  await list.waitFor({ timeout: 30000 });
  const names = await list.getByRole('button').allTextContents();
  check(
    width,
    'the list shows the named nodes and numbers the unnamed one',
    JSON.stringify(names) === JSON.stringify(['Cabinet', 'Door', 'Node 3', 'Shelf']),
    names.join(', '),
  );
  const canvas = dlg.locator('.mesh-canvas canvas');
  await canvas.waitFor({ timeout: 30000 });
  check(width, 'the tool draws its own 3D canvas', await canvas.isVisible());
  check(
    width,
    'no horizontal page scroll (Edit meshes)',
    (await noSideScroll(page)) &&
      (await dlg.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)),
  );

  // 3. Pick a mesh by a tap on the canvas: tap a grid until a "Picked: …" heading appears.
  const picked = dlg.getByRole('heading', { name: /^Picked: / });
  const box = await canvas.boundingBox();
  let tapped = '';
  scan: for (const fy of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
    for (const fx of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
      if (await picked.isVisible().catch(() => false)) {
        tapped = ((await picked.textContent()) ?? '').replace(/^Picked: /, '');
        break scan;
      }
    }
  }
  check(
    width,
    'a tap on the canvas picks a mesh',
    ['Door', 'Node 3', 'Shelf'].includes(tapped),
    tapped || 'nothing picked',
  );
  const listed = await list.getByRole('button', { name: tapped, exact: true }).first();
  check(
    width,
    'the list follows the tap (the node is pressed)',
    (await listed.getAttribute('aria-pressed')) === 'true',
  );
  // The picked mesh is outlined orange (#ff8a00) in the canvas.
  const orange = async () => {
    const png = await canvas.screenshot({ timeout: 60000 }).catch(() => null);
    if (!png) return 0;
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i] > 200 && d[i + 1] > 100 && d[i + 1] < 190 && d[i + 2] < 60) n++;
      return n;
    }, png.toString('base64'));
  };
  let orangePixels = 0;
  for (let i = 0; i < 10 && orangePixels < 10; i++) {
    orangePixels = await orange();
    if (orangePixels < 10) await page.waitForTimeout(500);
  }
  check(
    width,
    'the picked mesh is highlighted in the canvas',
    orangePixels >= 10,
    `${orangePixels}`,
  );

  // 4. Pick another node from the list; the canvas box follows (the heading names it).
  const other = tapped === 'Shelf' ? 'Door' : 'Shelf';
  await click(list.getByRole('button', { name: other, exact: true }));
  check(
    width,
    'a node picked from the list is the picked one',
    (await picked.textContent()) === `Picked: ${other}`,
  );
  // Back to the mesh that was tapped, so the move below is on a mesh picked by tap.
  await click(list.getByRole('button', { name: tapped, exact: true }));

  // 5. Move it by a typed value: Move x 100 mm.
  const readout = dlg.getByText(/^Position: /);
  const read = async () => {
    const m = /^Position: (-?[\d.]+), (-?[\d.]+), (-?[\d.]+) mm/.exec(
      (await readout.textContent()) ?? '',
    );
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const start = await read();
  await dlg.getByLabel('Move x').fill('100');
  await dlg.getByRole('button', { name: 'Apply', exact: true }).click();
  const moved = await read();
  check(
    width,
    'Apply moves the picked mesh by the typed 100 mm along x',
    !!start && !!moved && Math.abs(moved[0] - (start[0] + 100)) < 0.01 && moved[1] === start[1],
    `${start} -> ${moved}`,
  );
  await dlg.getByLabel('Move y').fill('abc');
  check(
    width,
    'a bad value shows its problem',
    await dlg.getByRole('alert').filter({ hasText: 'whole number' }).isVisible(),
  );
  await dlg.getByLabel('Move y').fill('');

  // Undo restores the original position exactly, Redo applies the move again (read from the fields).
  await dlg.getByRole('button', { name: 'Undo', exact: true }).click();
  const undone = await read();
  check(
    width,
    'Undo restores the original position',
    !!start && !!undone && undone.every((v, k) => v === start[k]),
    `${undone}`,
  );
  await dlg.getByRole('button', { name: 'Redo', exact: true }).click();
  const redone = await read();
  check(
    width,
    'Redo applies the move again',
    !!moved && !!redone && redone.every((v, k) => v === moved[k]),
    `${redone}`,
  );

  // 6. Download the edited file, read it back and find the node's offset.
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    dlg.getByRole('button', { name: 'Download edited .glb', exact: true }).click(),
  ]);
  const savedTo = `${out}/downloaded-${width}.glb`;
  await download.saveAs(savedTo);
  check(
    width,
    'the file is named <model>-edited.glb',
    download.suggestedFilename() === 'Cabinet-edited.glb',
    download.suggestedFilename(),
  );
  const buf = readFileSync(savedTo);
  const magic = buf.readUInt32LE(0) === 0x46546c67 && buf.readUInt32LE(4) === 2;
  check(width, 'the download is a binary glTF 2.0 file', magic);
  const nodes = magic ? glbJson(buf).nodes : [];
  const want = start ? [(start[0] + 100) / 1000, start[1] / 1000, start[2] / 1000] : [NaN, 0, 0];
  const near = (o) => !!o && o.every((v, k) => Math.abs(v - want[k]) < 1e-4);
  // A node is found by its name; the unnamed one is exported under a name three.js made up, so it is found by offset.
  const node =
    tapped === 'Node 3'
      ? nodes.find((n) => near(offsetOf(n)))
      : nodes.find((n) => n.name === tapped);
  const off = node ? offsetOf(node) : null;
  check(
    width,
    `the downloaded "${tapped}" is 100 mm further along x`,
    near(off),
    `${off} want ${want}`,
  );
  // The file keeps every node, and the nodes that were not edited keep their transform (no rotation or scale added).
  const srcOffsets = json.nodes.map((n) => n.translation ?? [0, 0, 0]);
  const wantAll = srcOffsets.map((o) =>
    start && o.every((v, k) => Math.abs(v - start[k] / 1000) < 1e-6) ? want : o,
  );
  const gotAll = nodes.map(offsetOf);
  const key = (o) => JSON.stringify(o.map((v) => Math.round(v * 1e6) / 1e6));
  check(
    width,
    'the file keeps all 4 nodes',
    nodes.length === json.nodes.length,
    `${nodes.length} of ${json.nodes.length}`,
  );
  check(
    width,
    'the nodes that were not picked keep their offsets',
    JSON.stringify(wantAll.map(key).sort()) === JSON.stringify(gotAll.map(key).sort()),
    `${gotAll.map(key).sort()} vs ${wantAll.map(key).sort()}`,
  );
  check(
    width,
    'no node got a rotation or scale it did not have',
    nodes.every(
      (n) =>
        !n.rotation &&
        !n.scale &&
        (!n.matrix ||
          [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0].every((v, k) => Math.abs(n.matrix[k] - v) < 1e-9)),
    ),
  );
  check(
    width,
    'the saved note is shown',
    await dlg.getByText('Download started: Cabinet-edited.glb.').isVisible(),
  );
  await page.screenshot({ path: `${out}/mesh-edit-${width}.png` }).catch(() => {});

  // 6b. Replace with panel (G-633): the picked mesh becomes a box in the canvas; Undo brings its shape back.
  const toPanel = dlg.getByRole('button', { name: 'Replace with panel' });
  check(width, '"Replace with panel" is found on the picked mesh', await toPanel.isVisible());
  await click(toPanel);
  const replaced = dlg.getByRole('button', { name: 'Replaced with a panel' });
  check(
    width,
    'the button reads "Replaced with a panel" and is disabled',
    await replaced.isDisabled().catch(() => false),
  );
  await click(dlg.getByRole('button', { name: 'Undo' }));
  check(width, 'Undo brings "Replace with panel" back', await toPanel.isVisible());

  // 7. Close. A change made since the last download is asked about first; after a download, Close leaves at once.
  await dlg.getByLabel('Move x').fill('100');
  await dlg.getByRole('button', { name: 'Apply', exact: true }).click();
  await click(dlg.getByRole('button', { name: 'Close' }).last());
  const ask = page
    .locator('dialog.confirm[open]')
    .filter({ hasText: 'Discard the changes to this model?' });
  await ask.waitFor({ timeout: 5000 }).catch(() => {});
  check(width, 'Close with changes not downloaded asks first', await ask.isVisible());
  await click(ask.getByRole('button', { name: 'Cancel', exact: true }));
  check(width, 'Cancel keeps the tool open', await dlg.isVisible());
  await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    dlg.getByRole('button', { name: 'Download edited .glb', exact: true }).click(),
  ]);
  await click(dlg.getByRole('button', { name: 'Close' }).last());
  await dlg.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  check(width, 'Close leaves the tool', (await dlg.count()) === 0);
  check(width, 'no request leaves the device', remote.length === 0, remote.slice(0, 3).join(' '));
  check(width, 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

await finish(browser, results);
