// Run-time measurement for the architecture audit (gap G-656, MU-24's first numbers): buildModel and
// buildProjectModel timings, and per store action the store notifications, model rebuilds, DOM update frames and
// long tasks, all in Chromium against the Vite dev server (the source modules are importable there, so the
// measurement uses the app's own store instance). On request only (toggle browser-on-demand); not part of
// `pnpm test`. Writes JSON to stdout and to <out dir>/runtime.json.
//   pnpm exec vite --port 5199 --strictPort &  node tools/perf-measure/measure.mjs http://localhost:5199/furniture-builder/ <out dir>
import { launchBrowser, previewUrl, outDir } from '../lib/harness.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const url = previewUrl('http://localhost:5199/furniture-builder/');
const out = outDir('dist-acceptance/perf-measure');
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(url);
await page.getByRole('button', { name: 'New single piece', exact: true }).click();
await page
  .locator('dialog[open]')
  .getByRole('button', { name: /Chest of drawers/ })
  .first()
  .click();
await page.locator('main.work').waitFor();
await page.waitForTimeout(1500);

const result = await page.evaluate(async (base) => {
  const src = (p) => import(/* @vite-ignore */ `${base}src/${p}`);
  const { useDesign } = await src('store/designStore.ts');
  const { templates } = await src('core/design.ts');
  const { buildModel } = await src('core/build.ts');
  const { buildProjectModel } = await src('core/projectModel.ts');
  const st = () => useDesign.getState();
  const stats = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
    return {
      runs: s.length,
      median: +q(0.5).toFixed(3),
      p95: +q(0.95).toFixed(3),
      max: +s[s.length - 1].toFixed(3),
    };
  };
  const time = (fn, n) => {
    for (let i = 0; i < 5; i++) fn();
    const t = [];
    for (let i = 0; i < n; i++) {
      const a = performance.now();
      fn();
      t.push(performance.now() - a);
    }
    return stats(t);
  };
  const sameStore = st().design?.name === 'Chest of drawers';
  const buildModelMs = {};
  for (const tp of templates) {
    const d = tp.create();
    buildModelMs[tp.id] = { panels: buildModel(d).panels.length, ...time(() => buildModel(d), 40) };
  }
  // Per action: notifications, model rebuilds (new model object), DOM update frames and long tasks until quiet.
  const longTasks = [];
  new PerformanceObserver((l) => longTasks.push(...l.getEntries().map((e) => e.duration))).observe({
    type: 'longtask',
    buffered: false,
  });
  const measure = async (name, run) => {
    let notes = 0,
      models = 0,
      projectModels = 0;
    let prev = st();
    const unsub = useDesign.subscribe((s) => {
      notes++;
      if (s.model !== prev.model) models++;
      if (s.projectModel !== prev.projectModel) projectModels++;
      prev = s;
    });
    const frames = new Set();
    const mo = new MutationObserver(() => frames.add(Math.floor(performance.now() / 16.7)));
    mo.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    longTasks.length = 0;
    const a = performance.now();
    run();
    const syncMs = performance.now() - a;
    await new Promise((r) => setTimeout(r, 600));
    mo.disconnect();
    unsub();
    return {
      action: name,
      storeNotifications: notes,
      modelRebuilds: models,
      projectModelRebuilds: projectModels,
      domUpdateFrames: frames.size,
      syncMs: +syncMs.toFixed(2),
      longTasksMs: longTasks.map((x) => Math.round(x)),
    };
  };
  const actions = [];
  actions.push(
    await measure('piece: updateCabinet height 800', () => st().updateCabinet({ height: 800 })),
  );
  actions.push(
    await measure('piece: updateCabinet height 900', () => st().updateCabinet({ height: 900 })),
  );
  actions.push(await measure('piece: rename', () => st().rename('Measured chest')));
  actions.push(await measure('piece: undo', () => st().undo()));
  // A project of every template, then one more piece and an undo.
  const { newProject } = await src('core/projectDoc.ts');
  st().openProject(newProject('Measured project'));
  const project = st().project;
  const tpl = (id) => templates.find((t) => t.id === id).create();
  if (project) {
    for (const tp of templates) st().addPiece(tp.create());
    actions.push(await measure('project: addPiece chest', () => st().addPiece(tpl('chest'))));
    actions.push(await measure('project: undoProject', () => st().undoProject()));
  }
  const p = st().project;
  const projectMs = p ? { pieces: p.items.length, ...time(() => buildProjectModel(p), 20) } : null;
  return {
    sameStore,
    userAgent: navigator.userAgent,
    buildModelMs,
    buildProjectModelMs: projectMs,
    actions,
  };
}, new URL(url).pathname);

writeFileSync(`${out}/runtime.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
