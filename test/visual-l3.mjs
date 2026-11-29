// 固定视口截图哈希回归。更新基线：UPDATE_BASELINE=1 node test/visual-l3.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baselineDir = path.join(root, 'demo', 'screenshots', 'baseline');
const update = process.env.UPDATE_BASELINE === '1';
const cases = [
  { name: 'l3-index', path: '/l3/index', width: 1280, height: 900 },
  { name: 'l3-gallery', path: '/l3/gallery', width: 1280, height: 900 },
  { name: 'l3-mobile', path: '/l3/index', width: 390, height: 844 },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function shoot({ path: route, width, height }) {
  const target = (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + route)}`, { method: 'PUT' })).json();
  const t = await target;
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await sleep(1600);
  await send('Runtime.evaluate', { expression: "try{localStorage.removeItem('l3-theme')}catch(e){}" });
  await send('Page.reload', { ignoreCache: true });
  await sleep(1800);
  await send('Runtime.evaluate', { expression: 'document.fonts.ready' });
  await sleep(500);
  const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  ws.close();
  await fetch(`${CDP}/json/close/${t.id}`);
  return Buffer.from(data, 'base64');
}
try {
  fs.mkdirSync(baselineDir, { recursive: true });
  let failed = 0;
  for (const item of cases) {
    const png = await shoot(item);
    const hash = crypto.createHash('sha256').update(png).digest('hex');
    const file = path.join(baselineDir, `${item.name}.png`);
    if (update || !fs.existsSync(file)) {
      fs.writeFileSync(file, png);
      console.log(`BASELINE  ${item.name} ${hash.slice(0, 16)}`);
      continue;
    }
    const expected = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const ok = hash === expected;
    console.log(`${ok ? 'PASS' : 'FAIL'}      ${item.name} ${hash.slice(0, 16)}${ok ? '' : ` (baseline ${expected.slice(0, 16)})`}`);
    if (!ok) failed += 1;
  }
  console.log(`\n${cases.length - failed}/${cases.length} visual checks passed`);
  process.exit(failed ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
