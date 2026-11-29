// 三原语原型端到端测试。需要 Chromium（--remote-debugging-port=9222）与 demo server。
const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = [];
function check(name, actual, expected) {
  const ok = actual === expected;
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${actual}${ok ? '' : ` (expected ${expected})`}`);
}
async function newTarget(path) {
  return (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + path)}`, { method: 'PUT' })).json();
}
async function connect(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
  let id = 0; const pending = new Map(); const errors = [];
  ws.addEventListener('message', (event) => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.text || 'exception');
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const callId = ++id; pending.set(callId, { resolve, reject }); ws.send(JSON.stringify({ id: callId, method, params }));
  });
  await send('Page.enable'); await send('Runtime.enable');
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'eval failed');
    return result.result.value;
  };
  return { send, evaluate, errors, close: async () => { ws.close(); await fetch(`${CDP}/json/close/${target.id}`); } };
}
async function waitFor(cdp, expression, timeout = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await cdp.evaluate(expression)) return true;
    await sleep(80);
  }
  return false;
}
async function rect(cdp, selector) {
  return cdp.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, width: r.width, height: r.height }; })()`);
}
async function waitAppPath(cdp, path) {
  return waitFor(cdp, `location.pathname === ${JSON.stringify(path)} && window.__mc?.panorama?.currentPath === ${JSON.stringify(path)}`);
}
async function realClick(cdp, selector) {
  const r = await rect(cdp, selector);
  if (!r) return false;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(650);
  return true;
}
async function drag(cdp, x1, y1, x2, y2) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: (x1 + x2) / 2, y: (y1 + y2) / 2, button: 'left', buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x2, y: y2, button: 'left', buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 });
  await sleep(700);
}

try {
  const t1 = await newTarget('/three/index');
  const c1 = await connect(t1);
  await c1.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(c1, "document.readyState === 'complete' && Boolean(window.__mc)");
  await sleep(300);

  check('root is control', await c1.evaluate("document.querySelector('[data-primitive=\"control\"][data-control=\"panorama\"]') !== null"), true);
  check('root owns canvas', await c1.evaluate("document.querySelector('.mc-panorama > .mc-canvas--shell') !== null"), true);
  check('nav fixed', await c1.evaluate("getComputedStyle(document.querySelector('.mc-nav')).position"), 'fixed');
  check('markdown block', await c1.evaluate("Boolean(document.querySelector('.mc-content-block--markdown'))"), true);
  check('typst block', await c1.evaluate("Boolean(document.querySelector('.mc-content-block--typst svg'))"), true);
  check('typst math', await c1.evaluate("Boolean(document.querySelector('.mc-content-block--typst math'))"), true);
  check('typst table', await c1.evaluate("Boolean(document.querySelector('.mc-content-block--typst table'))"), true);

  // 入口 bar 真实点击
  check('entry click', await realClick(c1, '.mc-link--entry'), true);
  check('entry path', await waitAppPath(c1, '/three/index/hello'), true);
  check('child has back', await c1.evaluate("Boolean(document.querySelector('.mc-nav__back'))"), true);
  await realClick(c1, '.mc-nav__back');
  check('back to index', await waitAppPath(c1, '/three/index'), true);
  await c1.evaluate('history.forward()');
  check('history forward to child', await waitAppPath(c1, '/three/index/hello'), true);
  await c1.evaluate('history.back()');
  check('history back to index', await waitAppPath(c1, '/three/index'), true);

  // 控件：汉堡/开关/复选框/滑块（在 index 的 control tile 上）
  await realClick(c1, '.mc-hamburger');
  check('hamburger opens drawer', await c1.evaluate("document.querySelector('.mc-nav__drawer')?.classList.contains('is-open')"), true);
  await realClick(c1, '.mc-hamburger');
  check('hamburger closes drawer', await c1.evaluate("document.querySelector('.mc-nav__drawer')?.classList.contains('is-open')"), false);

  const themeBefore = await c1.evaluate("document.documentElement.dataset.theme");
  await realClick(c1, '.mc-control-tile .mc-switch');
  check('switch toggles theme', await c1.evaluate("document.documentElement.dataset.theme"), themeBefore === 'dark' ? 'light' : 'dark');

  const checkboxBefore = await c1.evaluate("document.querySelector('.mc-control-tile .mc-checkbox__input').checked");
  await c1.evaluate(`(() => { const input = document.querySelector('.mc-control-tile .mc-checkbox__input'); input.checked = !input.checked; input.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  check('checkbox changes state', await c1.evaluate("document.querySelector('.mc-control-tile .mc-checkbox__input').checked"), !checkboxBefore);

  await c1.evaluate(`(() => { const input = document.querySelector('.mc-control-tile .mc-slider__input'); input.value = 110; input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  check('slider updates value', await c1.evaluate("document.querySelector('.mc-control-tile .mc-slider__value').textContent"), '110%');

  // 文本选择：不换页（先把目标滚进视口）
  await c1.evaluate("document.querySelector('.mc-content-block--markdown p')?.scrollIntoView({ block: 'center' })");
  await sleep(250);
  const textRect = await rect(c1, '.mc-content-block--markdown p');
  if (textRect) {
    await drag(c1, textRect.left + 8, textRect.top + 10, textRect.left + Math.min(260, textRect.width - 8), textRect.top + 10);
    check('text selection path unchanged', await c1.evaluate("location.pathname"), '/three/index');
    await sleep(100);
    check('text selection non-empty', await c1.evaluate("window.getSelection().toString().length > 0"), true);
  } else {
    check('text selection found', false, true);
  }

  await c1.evaluate('window.scrollTo(0, 0)');
  await sleep(200);

  // 空白画布横滑：换同级
  await drag(c1, 90, 620, 10, 620);
  check('canvas swipe to menu', await waitAppPath(c1, '/three/menu'), true);
  await c1.evaluate('window.scrollTo(0, 500)');
  await sleep(200);
  check('vertical scroll keeps URL', await c1.evaluate('location.pathname'), '/three/menu');
  await c1.evaluate('window.scrollTo(0, 0)');

  await c1.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
  await sleep(500);
  check('toolbar revealed', await c1.evaluate("document.querySelector('.mc-toolbar')?.classList.contains('is-revealed')"), true);
  check('console errors', c1.errors.length, 0);
  if (c1.errors.length) console.log(c1.errors);
  await c1.close();

  const tDirect = await newTarget('/three/menu');
  const cDirect = await connect(tDirect);
  await cDirect.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(cDirect, "document.readyState === 'complete' && Boolean(window.__mc)");
  await sleep(250);
  check('direct route /three/menu', await cDirect.evaluate("document.querySelector('.mc-heading__title')?.textContent"), 'Menu');
  check('direct route nav active', await cDirect.evaluate("document.querySelector('.mc-nav .mc-link.is-active')?.textContent.trim()"), 'Menu');
  check('direct route errors', cDirect.errors.length, 0);
  await cDirect.close();

  const t2 = await newTarget('/three/index');
  const c2 = await connect(t2);
  await c2.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await waitFor(c2, "document.readyState === 'complete' && Boolean(window.__mc)");
  await sleep(300);
  check('mobile no overflow', await c2.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), true);
  check('mobile nav fixed', await c2.evaluate("getComputedStyle(document.querySelector('.mc-nav')).position"), 'fixed');
  check('mobile controls present', await c2.evaluate("Boolean(document.querySelector('.mc-switch')) && Boolean(document.querySelector('.mc-checkbox')) && Boolean(document.querySelector('.mc-slider'))"), true);
  check('mobile console errors', c2.errors.length, 0);
  if (c2.errors.length) console.log(c2.errors);
  await c2.close();

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} three-primitive checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
