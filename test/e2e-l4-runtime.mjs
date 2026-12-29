// L4 runtime：静态 HTML 首屏 hydration + 站内静态导航。
const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = [];
function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}
async function connect() {
  const t = await (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + '/l4/index')}`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(); const errors = [];
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.text || 'exception'); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ')); });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
  return { send, evaluate, errors, close: async () => { ws.close(); await fetch(`${CDP}/json/close/${t.id}`); } };
}
async function click(cdp, selector) {
  const r = await cdp.evaluate(`(() => { const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(1000);
}
try {
  const cdp = await connect();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await sleep(1800);
  check('runtime started', await cdp.evaluate('Boolean(window.__PERGAMON__)'), true);
  check('initial route', await cdp.evaluate('window.__PERGAMON__.runtime.currentRoute().path'), '/l4/index');
  check('initial hydrated', await cdp.evaluate("document.querySelector('.p-root')?.dataset.runtimeHydrated"), 'true');
  await click(cdp, 'a[href="/l4/menu"]');
  check('navigation route', await cdp.evaluate('window.__PERGAMON__.runtime.currentRoute().path'), '/l4/menu');
  check('navigation hydrated', await cdp.evaluate("document.querySelector('.p-root')?.dataset.runtimeHydrated"), 'true');
  check('navigation heading', await cdp.evaluate("document.querySelector('.p-heading h1')?.textContent"), 'Menu');
  check('page transition token', await cdp.evaluate("document.querySelector('.p-root')?.dataset.pPageMotion"), 'motion.page.slide');
  check('page transition cleanup', await cdp.evaluate("document.querySelectorAll('.p-root').length"), 1);
  await cdp.evaluate('history.back()'); await sleep(1000);
  check('history back', await cdp.evaluate('window.__PERGAMON__.runtime.currentRoute().path'), '/l4/index');
  await click(cdp, 'a[href="/l4/lab"]');
  check('lab route', await cdp.evaluate('window.__PERGAMON__.runtime.currentRoute().path'), '/l4/lab');
  await click(cdp, 'button.p-button');
  check('button action theme', await cdp.evaluate('document.documentElement.dataset.theme'), 'dark');
  check('control motion token runs', await cdp.evaluate("document.querySelector('button.p-button')?.dataset.pMotion"), 'motion.press');
  await click(cdp, 'label.p-checkbox');
  check('checkbox action compact', await cdp.evaluate("document.querySelector('.p-root')?.dataset.compact"), 'true');
  await cdp.evaluate(`(() => { const input = document.querySelector('.p-slider input'); input.value = '110'; input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(200);
  check('slider action scale', await cdp.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--p-scale').trim()"), '1.1');
  await click(cdp, 'button.p-hamburger');
  check('hamburger action menu', await cdp.evaluate("document.querySelector('.p-root')?.dataset.menuOpen"), 'true');
  await cdp.evaluate("document.querySelector('[data-p-type=\"media\"]')?.scrollIntoView({block:'center'})");
  await sleep(300);
  const mediaId = await cdp.evaluate("document.querySelector('[data-p-type=\"media\"]')?.dataset.pId");
  check('custom control rendered', typeof mediaId === 'string' && mediaId.length > 0, true);
  const point = await cdp.evaluate("(() => { const r=document.querySelector('.demo-media-timeline').getBoundingClientRect(); return {x:r.left+r.width*0.6,y:r.top+r.height/2}; })()");
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await sleep(300);
  check('custom control seek action', await cdp.evaluate("Boolean(document.querySelector('.p-root')?.dataset.mediaSeek)"), true);
  check('custom control state seek', await cdp.evaluate(`(() => { const c = window.__PERGAMON__.runtime.currentScene().find(${JSON.stringify(mediaId)}); return c && Number(c.state.progress) > 0.45; })()`), true);
  await click(cdp, '.demo-media-play');
  check('custom control play action', await cdp.evaluate("document.querySelector('.p-root')?.dataset.mediaPlaying"), 'true');
  check('custom control canvas hydrated', await cdp.evaluate("document.querySelector('[data-p-type=\"media\"] canvas.demo-media-timeline')?.width > 0"), true);
  await cdp.evaluate("document.querySelector('[data-p-type=\"opaque-media\"]')?.scrollIntoView({block:'center'})");
  await sleep(400);
  check('opaque root tracked', await cdp.evaluate("document.querySelector('[data-p-type=\"opaque-media\"]')?.dataset.pOpaque"), 'true');
  check('opaque surface mounted', await cdp.evaluate("document.querySelector('[data-p-surface]')?.dataset.opaqueMounted"), 'true');
  check('opaque resize called', await cdp.evaluate("Number(document.querySelector('[data-p-surface]')?.dataset.opaqueResize) > 0"), true);
  const opaqueId = await cdp.evaluate("document.querySelector('[data-p-type=\"opaque-media\"]')?.dataset.pId");
  const opaquePoint = await cdp.evaluate("(() => { const r=document.querySelector('.opaque-media-progress').getBoundingClientRect(); return {x:r.left+r.width*0.7,y:r.top+r.height/2}; })()");
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: opaquePoint.x, y: opaquePoint.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: opaquePoint.x, y: opaquePoint.y, button: 'left', clickCount: 1 });
  await sleep(250);
  check('opaque seek action', await cdp.evaluate("Boolean(document.querySelector('.p-root')?.dataset.opaqueSeek)"), true);
  check('opaque seek state', await cdp.evaluate(`(() => { const c = window.__PERGAMON__.runtime.currentScene().find(${JSON.stringify(opaqueId)}); return c && Number(c.state.progress) > 0.55; })()`), true);
  await click(cdp, '.opaque-media-play');
  check('opaque play action', await cdp.evaluate("document.querySelector('.p-root')?.dataset.opaquePlaying"), 'true');
  await cdp.evaluate(`(() => { const c = window.__PERGAMON__.runtime.currentScene().find(${JSON.stringify(opaqueId)}); c?.scope.deactivate(); })()`); await sleep(100);
  check('opaque scope suspend', await cdp.evaluate("document.querySelector('[data-p-surface]')?.dataset.opaqueSuspended"), 'true');
  await cdp.evaluate(`(() => { const c = window.__PERGAMON__.runtime.currentScene().find(${JSON.stringify(opaqueId)}); c?.scope.activate(); })()`); await sleep(100);
  check('opaque scope resume', await cdp.evaluate("document.querySelector('[data-p-surface]')?.dataset.opaqueSuspended"), 'false');
  await cdp.evaluate("window.__PERGAMON__.runtime.navigate('/l4/menu')"); await sleep(800);
  check('opaque disposed on navigation', await cdp.evaluate("Number(window.__OPAQUE_DISPOSED__ ?? 0) > 0"), true);
  await cdp.evaluate("window.__PERGAMON__.runtime.navigate('/l4/lab')"); await sleep(900);
  await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.scrollIntoView({block:'center'})");
  await sleep(300);
  check('presence motion token', await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.dataset.pMotion?.startsWith('motion.presence.')"), true);
  await cdp.evaluate(`(() => { const host = document.querySelector('.p-content-host[data-p-motion]'); const c = window.__PERGAMON__.runtime.currentScene().find(host?.dataset.pId); c?.scope.deactivate(); })()`);
  await sleep(100);
  check('scope motion token', await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.dataset.pMotion"), 'motion.presence.fade');
  await cdp.evaluate(`(() => { const host = document.querySelector('.p-content-host[data-p-motion]'); const c = window.__PERGAMON__.runtime.currentScene().find(host?.dataset.pId); c?.scope.activate(); })()`);
  await sleep(100);
  check('scope resume motion', await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.dataset.pMotion"), 'motion.presence.fade');
  await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.setAttribute('data-p-waiting', 'true')");
  await sleep(200);
  check('waiting aria-busy', await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.getAttribute('aria-busy')"), 'true');
  check('waiting loop class', await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.classList.contains('is-p-waiting')"), true);
  await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.setAttribute('data-p-waiting', 'false')");
  await sleep(150);
  check('waiting stop', await cdp.evaluate("document.querySelector('.p-content-host[data-p-motion]')?.classList.contains('is-p-waiting')"), false);
  await cdp.evaluate("document.querySelector('a[href=\"/l4/lorem\"]')?.click()"); await sleep(900);
  check('lorem route', await cdp.evaluate('window.__PERGAMON__.runtime.currentRoute().path'), '/l4/lorem');
  check('lorem heading', await cdp.evaluate("document.querySelector('.p-heading h1')?.textContent"), 'Lorem Ipsum');

  check('runtime errors', cdp.errors.length, 0);
  await cdp.close();
  const failed = checks.filter((x) => !x.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} L4 runtime checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
