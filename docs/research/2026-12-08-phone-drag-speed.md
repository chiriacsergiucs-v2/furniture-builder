# Phone drag speed: the first-drag long task (research, 2026-12-08)

Question: why the first 3D orbit drag in `tools/mobile-middle/drag-perf.mjs` (headless Chromium, 390 × 844, 4× CPU
throttle, SwiftShader WebGL) sometimes has one long task of about 55 ms (`firstLongTask`, G-602 in
`docs/adr/GAPS-archive.md:4681`), while the drag's average stays at 50+ fps, and which fix to try first.

Facts taken from the repo, not measured here:

- G-602 note: "The pixel-ratio change at drag start resizes the canvas (11 ms) and the pointerdown raycast takes 13 ms;
  with SwiftShader GPU wait the first drag frame is 52-56 ms in 2 of 3 runs" (`docs/adr/GAPS-archive.md:4685`).
- Quiet-machine re-measure 2026-12-07: 10 runs, drag 4× 51.9 to 56.5 fps, no long task in 8 runs, a 55 ms first-drag
  task in 2 runs (`docs/adr/GAPS-archive.md:4690`). G-602 was closed as acceptable (`docs/adr/GAPS-archive.md:4683`).
- N434: drawing drag frames into a reduced copy instead of lowering the pixel ratio measured no gain, slightly worse
  (`docs/backlog.md:488`, numbers in `docs/adr/GAPS-archive.md:4689`).
- An earlier profile showed each ratio change as a long frame of its own ("MO.setSize 67 ms", `src/viewer/orbiting.ts:141-144`).
- The script drives the drag with the mouse (`tools/mobile-middle/drag-perf.mjs:138-152`) in a context with
  `hasTouch: true` (`tools/mobile-middle/drag-perf.mjs:40`); SwiftShader draws in the GPU process, which CDP throttling
  does not slow down (`tools/mobile-middle/drag-perf.mjs:10-11`).

Nothing in this file was run or profiled; the inventory is read from the code.

## Inventory

What happens, in order, from the press to the first frames of a drag in the plain (non-render) 3D view.

1. **Canvas setup.** The canvas draws on demand (`frameloop="demand"`, `src/viewer/Viewer3D.tsx:247`), with
   `dpr={[1, 2]}` (`src/viewer/Viewer3D.tsx:248`) and shadows only while rendering (`shadows={realistic}`,
   `src/viewer/Viewer3D.tsx:250`). At 390 × 844 with Playwright's default device scale factor the still ratio is 1
   (R3F clamps `window.devicePixelRatio` into `[1, 2]`; the default scale factor of 1 is unverified for this context).
   In the plain view there is no shadow map and no ambient occlusion: `realistic` is `rendering` (`src/viewer/Viewer3D.tsx:90-92`), and `Occlusion` sits inside the `realistic` branch
   behind `!rendering` (`src/viewer/Viewer3D.tsx:261-266`), so it never mounts in the current code; `orbiting.ts` still
   keeps an occlusion budget path.
2. **pointerdown, R3F raycast.** R3F's event manager raycasts every interactive object on each pointer event
   (`handleEvent` → `intersect`, `node_modules/@react-three/fiber/dist/events-e51d7528.esm.js:933-947`), and on
   `onPointerDown` stores the hits (`:950-955`). Every panel mesh has `onPointerDown={onDown}` and `onClick`
   (`src/viewer/ViewerScene.tsx:1491`, `:1505-1506`), so the press raycasts all boards. In a single design (not Move
   mode) the handler itself returns at once (`if (!enabled) return`, `src/viewer/pieceDrag.ts:150`). G-602 puts this
   raycast at 13 ms (`docs/adr/GAPS-archive.md:4685`).
3. **pointerdown, OrbitControls.** drei's `OrbitControls` (three-stdlib 2.36.1) adds `pointermove`/`pointerup` listeners
   on the document and dispatches `start` for a mouse press
   (`node_modules/.pnpm/three-stdlib@2.36.1_three@0.187.0/node_modules/three-stdlib/controls/OrbitControls.js:614-627`,
   `:700-702`). `start` sets `pressed = true` only (`src/viewer/dragGlue.ts:78`, wired at `src/viewer/ViewerScene.tsx:1257-1259`).
   The press tracker records the press (`src/viewer/dragGlue.ts:53-61`, `src/viewer/orbiting.ts:96-98`).
4. **First pointermove, hover raycast skipped.** The canvas's move handler skips R3F's hover raycast while a button is
   down or the view turns (`skipDragMoves`, `src/viewer/dragGlue.ts:26-40`, installed at `src/viewer/Viewer3D.tsx:82`).
5. **First pointermove, OrbitControls `change`.** The rotate handler updates the camera and dispatches `change`, which
   calls `orbitMoved(true)` (`src/viewer/dragGlue.ts:79`). That sets `moving` and `orbiting` and calls `notify()` twice
   (`src/viewer/orbiting.ts:68-78`, `:48-54`). Both are `useSyncExternalStore` stores (`src/viewer/orbiting.ts:114-123`),
   so React re-renders their readers: `OrbitQuality` (`src/viewer/ViewerScene.tsx:1270`) and `FloorShadow`
   (`src/viewer/ViewerScene.tsx:1302`). Whether React flushes this render and its passive effects inside the same
   pointermove task (a sync-lane update from an external store) is unverified; the profile will show it.
6. **Pixel-ratio change and canvas resize.** `OrbitQuality`'s effect computes the drag's start ratio with
   `orbitStartDpr` (`src/viewer/ViewerScene.tsx:1277`). On a coarse pointer, before any drag was measured, the budget
   starts at `MIN_ORBIT_DPR / baseDpr` (`src/viewer/orbiting.ts:268-276`), so with a still ratio of 1 the first drag
   drops to 0.5. It calls `gl.setPixelRatio` straight on the renderer (`src/viewer/ViewerScene.tsx:1279`), which calls
   `setSize` (`node_modules/three/src/renderers/WebGLRenderer.js:642-649`), which assigns `canvas.width` and
   `canvas.height` (`node_modules/three/src/renderers/WebGLRenderer.js:673-690`): the drawing buffer is reallocated and
   cleared. G-602 puts this at 11 ms (`docs/adr/GAPS-archive.md:4685`). Whether Playwright's `hasTouch: true` makes
   `matchMedia('(pointer: coarse)')` match is unverified; if it does not, the first drag starts at the full ratio and the
   resize instead happens later, after the first measured window (`src/viewer/orbiting.ts:198`, `:241-256`). The same
   effect turns off `shadowMap.autoUpdate` (`src/viewer/ViewerScene.tsx:1280`); with shadows off this does nothing visible.
7. **Per-frame ratio changes.** Each drag frame, `useFrame` calls `orbitFrame` and may call `setPixelRatio` again
   (`src/viewer/ViewerScene.tsx:1286-1289`). The first frame after the start is not measured (`src/viewer/orbiting.ts:241-256`);
   a window of 6 frames, or 2 frames averaging over 60 ms, decides a change (`src/viewer/orbiting.ts:137-138`, `:198`);
   `HOLD_WINDOWS` limits the back-and-forth (`src/viewer/orbiting.ts:145`).
8. **Thin edges.** On a coarse pointer the first drag also starts with `thinEdges` (`src/viewer/orbiting.ts:273`), so
   each frame swaps fat `LineSegments2` for plain GL lines (`src/viewer/ViewerScene.tsx:1641-1643`,
   `src/viewer/panelResources.ts:285-290`). The twin's shader and points are already warm: one unseen segment per twin
   is drawn in every still frame (`src/viewer/panelResources.ts:270-281`), and its bounding sphere is computed up front
   (`src/viewer/panelResources.ts:263-264`). No other shader compile on first drag was found in `src/viewer`
   (no `compile`/`compileAsync` call in `src`).
9. **Floor shadow freeze.** `FloorShadow` sets `frozen` during its render when the camera starts moving
   (`src/viewer/dragGlue.ts:99-100`), reads the shadow signature, a traverse of every visible mesh's matrix, in a layout
   effect (`src/viewer/dragGlue.ts:110-112`, `src/viewer/orbiting.ts:294-301`), and passes `frames={0}` to drei's
   `ContactShadows` (`src/viewer/ViewerScene.tsx:1306`), whose `useFrame` then stops redrawing the depth pass
   (`node_modules/.pnpm/@react-three+drei@10.7.9_…/node_modules/@react-three/drei/core/ContactShadows.js:75-84`).
10. **First drag frame.** With `frameloop="demand"`, the controls' change and `invalidate()` (`src/viewer/ViewerScene.tsx:1282`)
    request a frame; the frame draws the scene at the new ratio into the freshly reallocated buffer. Under SwiftShader
    the main thread then waits on the GPU process (`docs/adr/GAPS-archive.md:4685`).

Summary: on the first drag, the press raycast (step 2), the React re-render and the resize (steps 5-6) and the first
draw at the new size (step 10) all land within the first 300 ms after the press. If steps 2 and 5-6 share a task, or
the resize and the first draw share a frame, together they reach the 55 ms seen (the split into one task is unverified).

## Research

### three.js WebGLRenderer docs: setPixelRatio, setSize, compile, compileAsync

URL: https://threejs.org/docs/pages/WebGLRenderer.html (fetched 2026-12-08)

- `setPixelRatio`: "Sets the given pixel ratio and resizes the canvas if necessary." `setSize`: "Resizes the output canvas
  to (width, height) with device pixel ratio taken into account, and also sets the viewport". Confirmed in the installed
  source: `setPixelRatio` calls `setSize`, which writes `canvas.width/height`
  (`node_modules/three/src/renderers/WebGLRenderer.js:642-690`).
- `compile`: "Compiles all materials in the scene with the camera. This is useful to precompile shaders before the
  first rendering." `compileAsync`: "This method makes use of the `KHR_parallel_shader_compile` WebGL extension. Hence,
  it is recommended to use this version of `compile()` whenever possible", and it resolves "when the given scene can be
  rendered without unnecessary stalling due to shader compilation." The installed three 0.187 has it at
  `node_modules/three/src/renderers/WebGLRenderer.js:1519`.
- Relevance: the drag's ratio change is a canvas resize by design. A warm-up compile only helps if a program is first
  built at drag start; the inventory found none besides the thin twins, which are already warmed (unverified until the
  profile shows no `compileShader`/`linkProgram`/`getProgramParameter` at drag start).

### MDN: WebGL best practices

URL: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices (fetched 2026-12-08)

- Canvas size: "changing the size of a canvas clears it"; the sample resizes only when the size actually differs, and
  suggests "reducing canvas.width and height and keeping canvas.style.width and height at a constant size" to trade
  quality for speed (which is what `OrbitQuality` does). The page gives no number for the cost of reallocation.
- Shaders: "many browsers can compile and link in parallel on background threads"; "querying compile status is a
  synchronous call, which breaks pipelining"; "the KHR_parallel_shader_compile extension provides a _non-blocking_
  `COMPLETION_STATUS` query. Prefer to enable and use this extension."
- Sync calls: "`getShader/ProgramParameter()` … flush + shader compile + round-trip"; such entry points "can cause the
  entire page to jank".
- Relevance: in a profile, a long `getProgramParameter`/`getProgramInfoLog` at drag start would mean a first-use
  compile; a long `set width`/`setSize` would mean the resize.

### React Three Fiber: Scaling performance

URL: https://r3f.docs.pmnd.rs/advanced/scaling-performance (fetched 2026-12-08)

- `frameloop="demand"`: frames render only when needed; `invalidate()` "will not render immediately, it merely requests
  a new frame". The repo already uses it (`src/viewer/Viewer3D.tsx:247`).
- `performance.regress()`: "Mere calls to `regress()` will not change or affect anything!" The app must read
  `performance.current` (between `min` and `max`, back to the upper bound after `debounce`) and react, for example with
  an adaptive pixel-ratio component that calls `setDpr`. The installed R3F has `performance: { current: 1, min: 0.5, … }`
  and `regress` (`node_modules/@react-three/fiber/dist/events-e51d7528.esm.js:1212-1223`).
- The page does not discuss the cost of a dpr change. R3F's store applies a dpr change with `gl.setPixelRatio` and
  `gl.setSize` (`node_modules/@react-three/fiber/dist/events-e51d7528.esm.js:1349-1356`), the same resize the app does.
- Relevance: R3F's built-in path would resize the canvas too, and through `setDpr` it would also re-render state
  readers, which `OrbitQuality` avoids on purpose (`src/viewer/ViewerScene.tsx:1274-1276`). No gain expected for the
  first-drag task (unverified).

### drei: AdaptiveDpr

URL: https://drei.docs.pmnd.rs/performances/adaptive-dpr (fetched 2026-12-08)

- It will "cut the pixel-ratio on regress", following the canvas's performance min/max; an optional `pixelated` prop
  "applies a pixelated filter" and is "faster still".
- Relevance: same mechanism (a ratio change is a resize), so it does not avoid the first-drag reallocation. Already in
  the dependency tree (drei 10.7.9, MIT); no new dependency needed.

### three.js forum: "Changing pixelratio based on FPS, good or bad idea?"

URL: https://discourse.threejs.org/t/changing-pixelratio-based-on-fps-good-or-bad-idea/34563 (fetched 2026-12-08)

- The poster reports "random black frames when switching pixel ratios" and FPS drops right after a change, which
  skewed the next measurement. A reply: "changing resolution is not always free" because render targets need resizing,
  which "triggers memory re-allocation".
- Advice: change in small steps, judge over 20+ frames, and block further changes for a while if nothing improves;
  or measure once at startup and keep a fixed setting.
- Relevance: matches the repo's own finding (`src/viewer/orbiting.ts:141-144`, `HOLD_WINDOWS`). The "measure once,
  then keep it" advice supports choosing the drag ratio before the first drag, not at its first move. Forum advice, not
  documentation.

### Chrome: Long Animation Frames API

URL: https://developer.chrome.com/docs/web-platform/long-animation-frames (fetched 2026-12-08)

- "A long animation frame is when a rendering update is delayed beyond 50 milliseconds." LoAF catches several smaller
  tasks that together block a frame, which the Long Tasks API misses. Entries carry `scripts` (scripts over 5 ms, with
  attribution), `renderStart`, `styleAndLayoutStart` and `blockingDuration`. Observed with
  `PerformanceObserver` type `long-animation-frame`; shipped in Chrome 123.
- Relevance: `drag-perf.mjs` observes `longtask` only (`tools/mobile-middle/drag-perf.mjs:95-99`). A LoAF observer in
  the first 300 ms would say which script (R3F's pointer handler, the OrbitControls move, React's commit) owns the
  55 ms, and whether the time is script or render (`renderStart`), without a full CPU profile.

### MDN: PerformanceLongTaskTiming

URL: https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongTaskTiming (fetched 2026-12-08)

- "A long task is any uninterrupted period where the main UI thread is busy for 50ms or longer." Attribution names
  only the browsing context ("self", "same-origin" and so on), not the script. MDN marks it experimental and
  non-standard.
- Relevance: `firstLongTask` says that a 55 ms task happened, not what ran in it; the CPU profile or LoAF is needed for
  that.

### Chrome DevTools: CPU throttling, and CDP Emulation.setCPUThrottlingRate

URLs: https://developer.chrome.com/docs/devtools/performance/reference#cpu-throttle (fetched 2026-12-08) and the
protocol definition in https://raw.githubusercontent.com/ChromeDevTools/devtools-protocol/master/json/browser_protocol.json
(fetched 2026-12-08)

- "Throttling is relative to your computer's capabilities"; "DevTools can't truly simulate the CPUs of mobile devices";
  a Calibrate option sets presets against a real device.
- The protocol: `setCPUThrottlingRate` "Enables CPU throttling to emulate slow CPUs", rate "as a slowdown factor (1 is no
  throttle, 2 is 2x slowdown, etc)".
- Relevance: a 4× rate on a loaded, shared machine is not a fixed phone (G-602 notes load average 6.6-8.6 on
  2026-11-27 against 0.4-0.9 on 2026-12-07, `docs/adr/GAPS-archive.md:4689-4690`). That the throttle does not slow
  SwiftShader's GPU process is stated by the repo (`tools/mobile-middle/drag-perf.mjs:10-11`) and not confirmed by
  these pages (unverified). A 55 ms task in 2 of 10 runs is near the noise of this setup.

## Comparison

Expected effects are qualitative; no number below was measured.

| Candidate fix | Expected effect on the first-drag long task | Risk | Effort |
| --- | --- | --- | --- |
| A. Set the touch drag ratio before the first drag: apply `orbitStartDpr` at `pointerdown` (or when the view mounts on a coarse pointer, before any input) instead of at the first `change` | Moves the 11 ms resize out of the first move; at mount it leaves the first drag entirely | Low-medium at press (a tap that never moves resizes for nothing and must restore and `invalidate()` on release, or `frameloop="demand"` leaves a blank frame, since a resize clears the canvas; the cost moves into the press task, which already holds the 13 ms raycast). At mount the still view would draw at 0.5, which changes the still look (ADR-295 decision 9 keeps the still view unchanged), so press-time is the safe form | S |
| B. Keep the resize but split it from the first draw: resize in the press task, draw on the next frame | Spreads the resize and the first draw over two tasks, each under 50 ms if neither is near 50 alone | Low | S (same change as A at press) |
| C. Cheaper press raycast: give R3F's raycast a bounding-box first pass, or set `raycast` only on what needs a press in the current mode | Cuts part of the 13 ms pointerdown task | Medium: selection and Move-mode drags depend on the press hits (`src/viewer/ViewerScene.tsx:1491`, `src/viewer/pieceDrag.ts:147-160`); a missed hit is a wrong selection | M |
| D. Warm-up compile (`gl.compileAsync(scene, camera)`) after the scene mounts | Helps only if the profile shows a shader compile or link at drag start; the inventory found none (thin twins already warm) | Low | S |
| E. Draw drag frames into a fixed-size render target (N434) | Measured no gain, slightly worse (`docs/adr/GAPS-archive.md:4689`) | Known worse | Done, reverted |
| F. R3F `performance.regress` + drei `AdaptiveDpr` instead of `OrbitQuality` | None expected: it also resizes the canvas, and `setDpr` re-renders state readers | Medium (replaces a measured, tested budget) | M |
| G. Keep the code, fix the measurement: add a LoAF observer to `drag-perf.mjs`, run on a quiet machine or a real phone (G-596) | No change to the task; tells which of A-D applies, or that it is noise | None | S |

## Recommendation

Try first (written before the profile; see `## Profile` for what was done: G built, A not needed while no first-drag
long task shows):

1. **A at press time (with B).** Apply the touch start ratio in the `pointerdown` capture listener that already exists
   (`src/viewer/dragGlue.ts:53-61`) rather than in the effect that runs after the first `change`
   (`src/viewer/ViewerScene.tsx:1277-1279`), and restore the still ratio if the press ends without turning. This takes
   the resize out of the first move and off the first drag frame, with no change to the still view.
2. **G alongside it.** Add a `long-animation-frame` observer to `tools/mobile-middle/drag-perf.mjs` for the first 300 ms,
   so each run names the script behind `firstLongTask`.

How to tell from the CPU profile (`drag-perf.mjs --profile <file>`) which one applies, by the long task's call tree in
the first 300 ms after the press:

- **Resize (A/B):** self time under `setPixelRatio` → `setSize` (minified, e.g. the `MO.setSize` seen before,
  `src/viewer/orbiting.ts:143`), under a React effect from `OrbitQuality`, and a following frame whose draw call
  (`drawElements`/`drawArrays`, or GPU wait time) is longer than later frames. If this is the bulk, A applies.
- **Press raycast (C):** time in R3F's `handleEvent` → `intersect` → `Mesh.raycast` / `Ray.intersectTriangle` /
  `Box3`/`Sphere` tests inside the `pointerdown` task. If this is the bulk, C applies.
- **Shader compile (D):** `compileShader`, `linkProgram`, `getProgramParameter` or `getProgramInfoLog` in the drag's
  first frame. If present, D applies; the inventory expects none (unverified).
- **React work:** time in React's commit (`commitRoot`, passive effects) inside the pointermove task points at the
  re-render from `notify()` (`src/viewer/orbiting.ts:48-54`); that cost moves with A only if the re-render also moves.
- **None of these, mostly idle or `(program)` with GPU wait:** SwiftShader and machine noise (CDP caveats above); no
  code change, wait for a real phone GPU (G-596).

## Profile

Measured 2026-12-08 in the cloud sandbox (4 cores, load average 1.05 to 2.28) on fresh production builds served by
`tools/mobile-middle/with-preview.sh`.

**Ten runs before any change** (`drag-perf.mjs --json`, then `--assert`, origin/main): met the target in **10 of 10**.
Drag 4× fps: 58, 56.9, 55.5, 57.4, 54.1, 55.8, 55.1, 54.6, 56.5, 52.5; longest task 0 ms and `firstLongTask` 0 ms in
every run. The 55 ms first-drag task recorded in G-602 did not show in any run.

**CPU profile of the throttled drag** (`drag-perf.mjs --profile`, one run, target met). Self time, top entries:

| Function                       | Self ms |
| ------------------------------ | ------: |
| (idle)                         |   748.8 |
| `WebGLRenderer.setSize` (`B3.setSize`) |    50.1 |
| (anonymous)                    |    37.5 |
| three.js render list (`EP`)    |    15.9 |
| `evaluate`                     |    15.7 |
| `requestAnimationFrame`        |    14.5 |
| `drawElements`                 |    14.4 |
| `uniformMatrix4fv`             |    12.0 |
| `clear`                        |    11.2 |
| `renderBufferDirect`           |    10.1 |

No `compileShader`, `linkProgram` or `getProgramParameter` entry appears, so no first-use shader compile. The
largest non-idle entry is `setSize`: the pixel-ratio drop during the drag (Inventory, `orbiting.ts`). Spread over the
whole drag, it made no task longer than 50 ms in any of the ten timed runs (the profile run reports the target met but
no longest-task value). This profile covers the whole 3-second drag, not only its first 300 ms, and does not show
when the `setSize` calls ran; R3F's own resize path also calls `setSize`, so their source is not proven.

**First 300 ms, by script** (fix G, built in this goal: `drag-perf.mjs` now reports `firstFrames`, the long animation
frames over 50 ms in the first 300 ms of the drag with their longest scripts). Three runs at load average 1.10 to 1.40:
drag 4× at 57.1, 57.1 and 57.5 fps, longest task 0 ms, `firstFrames` empty in all three: no slow frame at the start of
the drag.

**Load:** the first ten runs started at load average 2.28 and ended near 1.9, just over the goal's threshold of 2 at
the start. The ten C2 runs of the goal report and the three `firstFrames` runs ran below 2.

**Decision:** no app code change in this goal; fix G (the measurement) is built. The target already holds in 10 of 10 runs, and moving the resize to the
press (fix A) would move the `setSize` cost, not remove it, with nothing failing to show the gain. Fix A stays the
first thing to try if a later run shows a first-drag long task again, and `firstFrames` will name its script. The
cause of the 55 ms task seen on 2026-12-07 stays unexplained: the target is met by margin in these runs, not by a
change, and ten runs of 10 against 8 of 10 the day before is within run-to-run noise.
