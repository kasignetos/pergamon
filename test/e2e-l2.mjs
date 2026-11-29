// L2 E2E：内容 provider、五控件、hydration、scope、Inspector。
const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = [];

function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}

async function newTarget(path) {
  return (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + path)}`, { method: 'PUT' })).json();
}

async function connect(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id);
      pending.delete(message.id);
      message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails?.text || 'exception');
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve, reject });
    ws.send(JSON.stringify({ id: callId, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'eval failed');
    return result.result.value;
  };
  return {
    send,
    evaluate,
    errors,
    close: async () => {
      ws.close();
      await fetch(`${CDP}/json/close/${target.id}`);
    },
  };
}

async function waitFor(cdp, expression, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await cdp.evaluate(expression)) return true;
    await sleep(80);
  }
  return false;
}

async function waitAppPath(cdp, path) {
  return waitFor(cdp, `window.__L2__?.route?.path === ${JSON.stringify(path)} && location.pathname === ${JSON.stringify(path)}`);
}

async function rect(cdp, selector) {
  return cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, width: r.width, height: r.height };
  })()`);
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
  const staticIndex = await (await fetch(`${BASE}/l2/index`)).text();
  const staticMenu = await (await fetch(`${BASE}/l2/menu`)).text();
  check('static index root', staticIndex.includes('data-p-root'), true);
  check('static index markdown', staticIndex.includes('p-content-block--markdown'), true);
  check('static index typst', staticIndex.includes('p-content-block--typst'), true);
  check('static menu route', staticMenu.includes('Menu'), true);

  const irJSON = await (await fetch(`${BASE}/assets/l2/ir.json`)).text();
  const irBinary = new Uint8Array(await (await fetch(`${BASE}/assets/l2/ir.bin`)).arrayBuffer());
  check('L2 IR version', JSON.parse(irJSON).irVersion, '0.1');
  check('L2 binary smaller', irBinary.byteLength < new TextEncoder().encode(irJSON).byteLength / 4, true);

  const target = await newTarget('/l2/index');
  const cdp = await connect(target);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(window.__L2__)");
  await sleep(900);

  check('hydrated initial page', await cdp.evaluate('window.__L2__.hydrated'), true);
  check('root hydrated marker', await cdp.evaluate("document.querySelector('.p-root')?.dataset.hydrated"), 'true');
  check('markdown rendered', await cdp.evaluate("Boolean(document.querySelector('.p-content-block--markdown h2'))"), true);
  check('typst rendered', await cdp.evaluate("Boolean(document.querySelector('.p-content-block--typst svg'))"), true);
  check('typst math', await cdp.evaluate("Boolean(document.querySelector('.p-content-block--typst math'))"), true);
  check('five controls', await cdp.evaluate("['link','button','switch','checkbox','slider','hamburger'].every((type) => document.querySelector('[data-p-kind=\"control\"][data-p-type=\"'+type+'\"]'))"), true);
  check('content scopes', await cdp.evaluate('window.__L2__.scene.scopes.size >= 5'), true);
  await cdp.evaluate("document.documentElement.style.scrollBehavior='auto'; window.scrollTo(0, document.documentElement.scrollHeight)");
  await sleep(1200);
  check('offscreen scopes deactivate', await cdp.evaluate('window.__L2__.snapshot().scopes.some((scope) => !scope.active)'), true);
  await cdp.evaluate('window.scrollTo(0, 0)');
  await sleep(300);
  check('accessible names', await cdp.evaluate(`([...document.querySelectorAll('.p-control:not([data-p-type="root"])')].every((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().length > 0))`), true);
  check('unique ids', await cdp.evaluate("(() => { const ids=[...document.querySelectorAll('[id]')].map((el)=>el.id); return ids.length === new Set(ids).size; })()"), true);
  check('switch aria state', await cdp.evaluate("document.querySelector('.p-switch')?.getAttribute('aria-checked') !== null"), true);
  check('heading present', await cdp.evaluate("Boolean(document.querySelector('h1'))"), true);

  // entry + back + history
  check('entry click', await realClick(cdp, '.p-link.p-variant-entry'), true);
  check('entry path', await waitAppPath(cdp, '/l2/index/hello'), true);
  check('back exists', await cdp.evaluate("Boolean(document.querySelector('[data-p-id$=\"-back\"]'))"), true);
  await realClick(cdp, '[data-p-id$="-back"]');
  check('back path', await waitAppPath(cdp, '/l2/index'), true);
  await cdp.evaluate('history.forward()');
  check('history forward', await waitAppPath(cdp, '/l2/index/hello'), true);
  await cdp.evaluate('history.back()');
  check('history back', await waitAppPath(cdp, '/l2/index'), true);

  // selection on markdown content
  await cdp.evaluate("document.querySelector('.p-content-block--markdown p')?.scrollIntoView({ block: 'center' })");
  await sleep(250);
  const textRect = await rect(cdp, '.p-content-block--markdown p');
  if (textRect) {
    await drag(cdp, textRect.left + 50, textRect.top + 10, textRect.left + Math.min(260, textRect.width - 8), textRect.top + 10);
    check('selection keeps URL', await cdp.evaluate('location.pathname'), '/l2/index');
    check('selection non-empty', await cdp.evaluate('window.getSelection().toString().length > 0'), true);
  } else {
    check('selection target', false, true);
  }

  // blank canvas swipe
  await cdp.evaluate('window.scrollTo(0, 0)');
  await sleep(200);
  await drag(cdp, 90, 620, 10, 620);
  check('swipe to menu', await waitAppPath(cdp, '/l2/menu'), true);
  await cdp.evaluate('window.scrollTo(0, 500)');
  await sleep(200);
  check('vertical URL stable', await cdp.evaluate('location.pathname'), '/l2/menu');
  // five controls
  await cdp.evaluate("document.querySelector('.p-switch')?.scrollIntoView({ block: 'center' })");
  await sleep(250);
  const themeBefore = await cdp.evaluate('document.documentElement.dataset.theme');
  await realClick(cdp, '.p-switch');
  check('switch theme', await cdp.evaluate('document.documentElement.dataset.theme'), themeBefore === 'dark' ? 'light' : 'dark');

  await realClick(cdp, '.p-checkbox');
  check('checkbox compact', await cdp.evaluate("document.querySelector('.p-root')?.dataset.compact"), 'true');

  await cdp.evaluate(`(() => { const input = document.querySelector('.p-slider-input'); input.value = 110; input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  check('slider value', await cdp.evaluate("document.querySelector('.p-slider-value')?.textContent"), '110%');
  check('slider sets scale', await cdp.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--p-scale').trim()"), '1.1');

  await realClick(cdp, '[data-p-id$="-hamburger"]');
  check('hamburger opens drawer', await cdp.evaluate("document.querySelector('.p-root')?.dataset.menuOpen"), 'true');
  check('drawer visible', await cdp.evaluate("getComputedStyle(document.querySelector('[data-p-id$=\"-drawer\"]')).display !== 'none'"), true);
  await realClick(cdp, '[data-p-id$="-drawer-close"]');
  check('drawer close', await cdp.evaluate("document.querySelector('.p-root')?.dataset.menuOpen"), 'false');

  // inspector
  await cdp.evaluate("document.querySelector('[data-p-id$=\"-inspect-button\"]')?.scrollIntoView({ block: 'center' })");
  await sleep(250);
  await realClick(cdp, '[data-p-id$="-inspect-button"]');
  check('inspector open', await cdp.evaluate("document.querySelector('.l2-inspector')?.hidden === false"), true);
  check('inspector tree', await cdp.evaluate("document.querySelector('.l2-inspector')?.textContent.includes('Tree')"), true);
  check('inspector controls', await cdp.evaluate("document.querySelector('.l2-inspector')?.textContent.includes('Controls')"), true);
  check('inspector scopes', await cdp.evaluate("document.querySelector('.l2-inspector')?.textContent.includes('Scopes')"), true);
  check('snapshot API', await cdp.evaluate('window.__L2__.snapshot()?.nodes > 10'), true);

  // direct static route hydration
  const direct = await newTarget('/l2/menu');
  const cdpDirect = await connect(direct);
  await cdpDirect.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdpDirect, "document.readyState === 'complete' && Boolean(window.__L2__)");
  await sleep(500);
  check('direct route path', await cdpDirect.evaluate('window.__L2__?.route?.path'), '/l2/menu');
  check('direct route hydrated', await cdpDirect.evaluate('window.__L2__?.hydrated'), true);
  check('direct route heading', await cdpDirect.evaluate("document.querySelector('.p-heading h1')?.textContent"), 'Menu');
  check('direct route errors', cdpDirect.errors.length, 0);
  await cdpDirect.close();

  // mobile
  const mobile = await newTarget('/l2/index');
  const cdpMobile = await connect(mobile);
  await cdpMobile.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdpMobile, "document.readyState === 'complete' && Boolean(window.__L2__)");
  await sleep(500);
  check('mobile no overflow', await cdpMobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), true);
  check('mobile nav fixed', await cdpMobile.evaluate("getComputedStyle(document.querySelector('[data-p-id$=\"-nav\"]')).position"), 'fixed');
  check('mobile all controls', await cdpMobile.evaluate("Boolean(document.querySelector('.p-hamburger')) && Boolean(document.querySelector('.p-slider'))"), true);
  check('mobile console errors', cdpMobile.errors.length, 0);
  await cdpMobile.close();

  check('desktop console errors', cdp.errors.length, 0);
  if (cdp.errors.length) console.log(cdp.errors);
  await cdp.close();

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} L2 checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
