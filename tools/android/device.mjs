// The Android side of the app for a browser: Capacitor's own `native-bridge.js` in the page, as the app injects it, and
// a stand-in for `DevicePlugin.java` here in Node. It answers in the plugin's shapes and remembers every call, so a
// script can check what the page asked the phone to do. It proves the page, not the phone.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const BRIDGE = `${root}packages/android-bridge/node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js`;
const METHODS =
  'startState setBackHandled beginFile appendFile saveFile shareFile openFile shareText openUrl print readIncoming pickFolder useFolder folderAllowed listFolder makeFolder readFolderFile writeFolderFile deleteFolderFile haptic setFullScreen'.split(
    ' ',
  );

/** Serves `dist-android` as Capacitor does: at the root of its own origin. */
export async function serve() {
  const dir = join(root, 'dist-android');
  if (!existsSync(join(dir, 'index.html')))
    throw new Error('dist-android is missing: run "pnpm android:web" first.');
  const TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.txt': 'text/plain',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.json': 'application/json',
  };
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const file = join(dir, path === '/' ? 'index.html' : path);
    if (!file.startsWith(dir) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://localhost:${server.address().port}/`, close: () => server.close() };
}

/** Puts the phone behind every page of the context; call before the first page opens. */
export async function phone(ctx, { restored = false, folder = {} } = {}) {
  const device = {
    calls: [],
    backHandled: false,
    fullScreen: false,
    restored,
    /** The safety copy and chosen folders: `uri` → `dir/file` → text. */
    folders: { 'app:safety-copy': { ...folder } },
    files: new Map(),
    /** What the user answers in Android's own screens. */
    saves: true,
    picks: null,
    listeners: {},
    of: (method) => device.calls.filter((c) => c.method === method),
    async send(page, event, data = {}) {
      await page.evaluate(
        ([id, d]) => window.androidBridge.onmessage({ data: JSON.stringify(d) }) ?? id,
        [
          0,
          {
            callbackId: device.listeners[event],
            pluginId: 'Device',
            methodName: 'addListener',
            success: true,
            save: true,
            data,
          },
        ],
      );
    },
  };
  let next = 1;
  const inDir = (uri, dir) => {
    const f = (device.folders[uri] ??= {});
    const at = dir ? `${dir}/` : '';
    const names = new Map();
    for (const [p, text] of Object.entries(f)) {
      if (!p.startsWith(at)) continue;
      const [name, ...more] = p.slice(at.length).split('/');
      if (name) names.set(name, { name, directory: more.length > 0, size: text.length });
    }
    return [...names.values()];
  };
  const answer = (m, o) => {
    switch (m) {
      case 'startState':
        return { restored: device.restored };
      case 'setBackHandled':
        device.backHandled = o.on;
        return {};
      case 'setFullScreen':
        device.fullScreen = o.on;
        return {};
      case 'beginFile': {
        const id = String(next++);
        device.files.set(id, { name: o.name, bytes: Buffer.alloc(0) });
        return { id };
      }
      case 'appendFile': {
        const f = device.files.get(o.id);
        f.bytes = Buffer.concat([f.bytes, Buffer.from(o.data, 'base64')]);
        return {};
      }
      case 'saveFile':
        return { saved: device.saves };
      case 'shareFile':
      case 'openFile':
        return { shared: true };
      case 'readIncoming':
        return { data: device.files.get(o.file).bytes.toString('base64') };
      case 'pickFolder':
        return device.picks ?? { cancelled: true };
      case 'folderAllowed':
        return { allowed: true };
      case 'listFolder':
        return { entries: inDir(o.uri, o.dir) };
      case 'makeFolder':
        (device.folders[o.uri] ??= {})[`${o.dir}/`] = '';
        return {};
      case 'readFolderFile':
        return { text: device.folders[o.uri][`${o.dir}/${o.file}`] };
      case 'writeFolderFile':
        device.folders[o.uri][`${o.dir}/${o.file}`] = o.text;
        return {};
      case 'deleteFolderFile':
        delete device.folders[o.uri][`${o.dir}/${o.file}`];
        return {};
      default:
        return {};
    }
  };
  await ctx.exposeFunction('__device', (json) => {
    const c = JSON.parse(json);
    if (c.pluginId !== 'Device') return null;
    if (c.methodName === 'addListener') {
      device.listeners[c.options.eventName] = c.callbackId;
      return null;
    }
    device.calls.push({ method: c.methodName, ...c.options });
    const base = { callbackId: c.callbackId, pluginId: c.pluginId, methodName: c.methodName };
    try {
      return JSON.stringify({ ...base, success: true, data: answer(c.methodName, c.options) });
    } catch (e) {
      return JSON.stringify({ ...base, success: false, error: { message: e.message } });
    }
  });
  const headers = [
    {
      name: 'Device',
      methods: [
        { name: 'addListener', rtype: 'callback' },
        { name: 'removeListener', rtype: 'callback' },
        ...METHODS.map((name) => ({ name, rtype: 'promise' })),
      ],
    },
  ];
  await ctx.addInitScript({
    content: `if (window.top === window) {
window.WEBVIEW_SERVER_URL = location.origin;
window.androidBridge = {
  postMessage: (json) => void window.__device(json).then((r) => r && window.androidBridge.onmessage({ data: r })),
};
window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} };
${readFileSync(BRIDGE, 'utf8')}
window.Capacitor.PluginHeaders = ${JSON.stringify(headers)};
}`,
  });
  return device;
}

/** Fingers, as Chromium's own input events (Playwright's touchscreen only taps). */
export async function fingers(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });
  const wait = (ms) => page.waitForTimeout(ms);
  const path = async (from, to, steps, rest = 0) => {
    await send('touchStart', from);
    if (rest) await wait(rest);
    for (let i = 1; i <= steps; i++) {
      await send(
        'touchMove',
        from.map(([x, y], n) => [
          x + ((to[n][0] - x) * i) / steps,
          y + ((to[n][1] - y) * i) / steps,
        ]),
      );
      await wait(16);
    }
  };
  return {
    drag: async (from, to, { steps = 10, before, rest = 0 } = {}) => {
      await path([from], [to], steps, rest);
      await before?.();
      await send('touchEnd', []);
      await wait(150);
    },
    pinch: async ([x, y], from, to, [dx, dy] = [0, 0]) => {
      await path(
        [
          [x - from / 2, y],
          [x + from / 2, y],
        ],
        [
          [x + dx - to / 2, y + dy],
          [x + dx + to / 2, y + dy],
        ],
        12,
      );
      await send('touchEnd', []);
      await wait(200);
    },
    hold: async (at, ms = 700) => {
      await send('touchStart', [at]);
      await wait(ms);
      await send('touchEnd', []);
      await wait(200);
    },
  };
}
