// L1 E2E：Node 提供静态服务，Chromium CDP 发真实鼠标事件。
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
  return waitFor(cdp, `window.__L1__?.route?.path === ${JSON.stringify(path)} && location.pathname === ${JSON.stringify(path)}`);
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
  // 先验证无 JS 的静态 HTML 本身是可读内容，而不是空壳。
  const staticIndex = await (await fetch(`${BASE}/l1/index`)).text();
  const staticMenu = await (await fetch(`${BASE}/l1/menu`)).text();
  check('static index has root markup', staticIndex.includes('data-p-root'), true);
  check('static index has content', staticIndex.includes('INDEX') || staticIndex.includes('Index'), true);
  check('static index embeds IR JSON', staticIndex.includes('window.__SITE_IR__'), true);
  check('static menu route HTML', staticMenu.includes('Menu'), true);

  const irJSON = await (await fetch(`${BASE}/assets/l1/ir.json`)).text();
  const irBinary = new Uint8Array(await (await fetch(`${BASE}/assets/l1/ir.bin`)).arrayBuffer());
  check('IR JSON version', JSON.parse(irJSON).irVersion, '0.1');
  check('IR binary compresses', irBinary.byteLength < new TextEncoder().encode(irJSON).byteLength / 4, true);

  const target = await newTarget('/l1/index');
  const cdp = await connect(target);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(window.__L1__)");
  await sleep(300);

  check('root is a control', await cdp.evaluate("document.querySelector('.p-root[data-p-kind=\"control\"]') !== null"), true);
  check('root owns canvas', await cdp.evaluate("document.querySelector('.p-root > .p-canvas.p-container') !== null"), true);
  check('nav fixed', await cdp.evaluate("getComputedStyle(document.querySelector('[data-p-id$=\"-nav\"]')).position"), 'fixed');
  check('static IR embedded', await cdp.evaluate("Boolean(window.__SITE_IR__?.routes?.length === 4)"), true);

  // 入口真实点击 + 返回 + 历史前进/后退
  check('entry click', await realClick(cdp, '.p-link.p-variant-entry'), true);
  check('entry path', await waitAppPath(cdp, '/l1/index/hello'), true);
  check('back control exists', await cdp.evaluate("Boolean(document.querySelector('[data-p-id$=\"-back\"]'))"), true);
  check('back click', await realClick(cdp, '[data-p-id$="-back"]'), true);
  check('back path', await waitAppPath(cdp, '/l1/index'), true);
  await cdp.evaluate('history.forward()');
  check('history forward', await waitAppPath(cdp, '/l1/index/hello'), true);
  await cdp.evaluate('history.back()');
  check('history back', await waitAppPath(cdp, '/l1/index'), true);

  // 文本选择：内容区不触发换页
  await cdp.evaluate("document.querySelector('.p-html p')?.scrollIntoView({ block: 'center' })");
  await sleep(250);
  const textRect = await rect(cdp, '.p-html p');
  if (textRect) {
    await drag(cdp, textRect.left + 8, textRect.top + 10, textRect.left + Math.min(260, textRect.width - 8), textRect.top + 10);
    check('text selection keeps URL', await cdp.evaluate('location.pathname'), '/l1/index');
    check('text selection non-empty', await cdp.evaluate('window.getSelection().toString().length > 0'), true);
  } else {
    check('text selection target', false, true);
  }

  // 空白画布横滑：切换同级
  await cdp.evaluate('window.scrollTo(0, 0)');
  await sleep(200);
  await drag(cdp, 90, 620, 10, 620);
  check('canvas swipe to menu', await waitAppPath(cdp, '/l1/menu'), true);
  await cdp.evaluate('window.scrollTo(0, 500)');
  await sleep(200);
  check('vertical scroll keeps URL', await cdp.evaluate('location.pathname'), '/l1/menu');
  await cdp.evaluate('window.scrollTo(0, 0)');

  // 开关与按钮
  const themeBefore = await cdp.evaluate('document.documentElement.dataset.theme');
  check('theme switch click', await realClick(cdp, '.p-switch'), true);
  check('theme toggles', await cdp.evaluate('document.documentElement.dataset.theme'), themeBefore === 'dark' ? 'light' : 'dark');
  await cdp.evaluate('window.scrollTo(0, 0)');
  check('button exists', await cdp.evaluate("Boolean(document.querySelector('.p-button'))"), true);
  await cdp.evaluate("document.querySelector('.p-button')?.scrollIntoView({ block: 'center' })");
  await sleep(250);
  check('button click', await realClick(cdp, '.p-button'), true);
  check('button action scrolls top', await waitFor(cdp, 'window.scrollY < 20', 2500), true);

  // 静态直达页 + 移动端
  const direct = await newTarget('/l1/menu');
  const cdpDirect = await connect(direct);
  await cdpDirect.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdpDirect, "document.readyState === 'complete' && Boolean(window.__L1__)");
  await sleep(250);
  check('direct static route', await cdpDirect.evaluate("window.__L1__?.route?.path"), '/l1/menu');
  check('direct static heading', await cdpDirect.evaluate("document.querySelector('.p-heading h1')?.textContent"), 'Menu');
  check('direct console errors', cdpDirect.errors.length, 0);
  await cdpDirect.close();

  const mobile = await newTarget('/l1/index');
  const cdpMobile = await connect(mobile);
  await cdpMobile.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdpMobile, "document.readyState === 'complete' && Boolean(window.__L1__)");
  await sleep(300);
  check('mobile no overflow', await cdpMobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), true);
  check('mobile nav fixed', await cdpMobile.evaluate("getComputedStyle(document.querySelector('[data-p-id$=\"-nav\"]')).position"), 'fixed');
  check('mobile content visible', await cdpMobile.evaluate("Boolean(document.querySelector('.p-heading h1'))"), true);
  check('mobile console errors', cdpMobile.errors.length, 0);
  await cdpMobile.close();

  check('desktop console errors', cdp.errors.length, 0);
  if (cdp.errors.length) console.log(cdp.errors);
  await cdp.close();

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} L1 checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
