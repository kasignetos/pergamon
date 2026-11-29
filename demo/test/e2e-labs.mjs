// Lab checks: RootWidget controls, RootCanvas primitives, Typst HTML+SVG content blocks.
// Requires Chromium with --remote-debugging-port=9222 and the demo server on 4321.

const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = [];

function check(name, actual, expected) {
  const ok = actual === expected;
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${actual}${ok ? '' : ` (expected ${expected})`}`);
}

async function createTarget(path) {
  const response = await fetch(`${CDP}/json/new?${encodeURIComponent(`${BASE}${path}`)}`, { method: 'PUT' });
  if (!response.ok) throw new Error(`Cannot create target: ${response.status}`);
  return response.json();
}

async function connect(target) {
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  const errors = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails?.text || 'Runtime exception');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send('Page.enable');
  await send('Runtime.enable');
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Evaluation failed');
    return result.result.value;
  }
  async function waitFor(expression, timeout = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await evaluate(expression)) return true;
      await sleep(80);
    }
    return false;
  }
  async function close() {
    socket.close();
    await fetch(`${CDP}/json/close/${target.id}`);
  }
  return { send, evaluate, waitFor, errors, close };
}

async function withPage(path, fn, width = 1440, height = 1000) {
  const target = await createTarget(path);
  const cdp = await connect(target);
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false,
    });
    await cdp.waitFor("document.readyState === 'complete'");
    await fn(cdp);
  } finally {
    await cdp.close();
  }
}

try {
  await withPage('/menu/lab/canvas', async (cdp) => {
    check('canvas lab: no site topbar', await cdp.evaluate("Boolean(document.querySelector('.topbar'))"), false);
    check('canvas lab: nav mounted', await cdp.waitFor("Boolean(document.querySelector('.ui-canvas--nav'))"), true);
    check('canvas lab: toolbar mounted', await cdp.evaluate("Boolean(document.querySelector('.ui-canvas--toolbar'))"), true);
    check('canvas lab: nav position fixed', await cdp.evaluate("getComputedStyle(document.querySelector('.ui-canvas--nav')).position"), 'fixed');
    check('canvas lab: toolbar initially hidden', await cdp.evaluate("document.querySelector('.ui-canvas--toolbar').dataset.revealed"), 'false');
    check('canvas lab: outline sticky', await cdp.evaluate("getComputedStyle(document.querySelector('.ui-canvas--outline')).position"), 'sticky');

    await cdp.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await sleep(450);
    check('canvas lab: toolbar revealed at end', await cdp.evaluate("document.querySelector('.ui-canvas--toolbar').dataset.revealed"), 'true');
    check('canvas lab: toolbar opacity', await cdp.evaluate("getComputedStyle(document.querySelector('.ui-canvas--toolbar')).opacity"), '1');
    check('canvas lab: nav still fixed after scroll', await cdp.evaluate("getComputedStyle(document.querySelector('.ui-canvas--nav')).position"), 'fixed');

    await cdp.evaluate('window.scrollTo(0, 0)');
    await sleep(450);
    check('canvas lab: toolbar hides at top', await cdp.evaluate("document.querySelector('.ui-canvas--toolbar').dataset.revealed"), 'false');
    check('canvas lab: console errors', cdp.errors.length, 0);
    if (cdp.errors.length) console.log(cdp.errors);
  });

  await withPage('/menu/lab/widgets', async (cdp) => {
    check('widgets: lab mounted', await cdp.waitFor("Boolean(document.querySelector('#widget-lab .ui-canvas'))"), true);
    await sleep(250);
    check('widgets: five control types', await cdp.evaluate(`(() => {
      const root = document.querySelector('#widget-lab');
      return ['.ui-button', '.ui-checkbox', '.ui-switch', '.ui-slider', '.ui-hamburger'].every((selector) => root.querySelector(selector));
    })()`), true);
    check('widgets: content primitive present', await cdp.evaluate("Boolean(document.querySelector('#widget-lab [data-canvas=\"primitive-content\"]'))"), true);
    check('widgets: spec view present', await cdp.evaluate("document.querySelector('.lab-spec')?.textContent.includes('\\\"type\\\": \\\"switch\\\"')"), true);

    const beforeMenu = await cdp.evaluate("document.querySelector('.lab-nav-menu').hidden");
    await cdp.evaluate("document.querySelector('#widget-lab .ui-hamburger').click()");
    await sleep(120);
    check('widgets: hamburger toggles menu', await cdp.evaluate("document.querySelector('.lab-nav-menu').hidden"), !beforeMenu);

    const beforeTheme = await cdp.evaluate("document.documentElement.dataset.theme");
    await cdp.evaluate("document.querySelector('#widget-lab .ui-switch').click()");
    await sleep(120);
    check('widgets: switch toggles theme', await cdp.evaluate("document.documentElement.dataset.theme"), beforeTheme === 'dark' ? 'light' : 'dark');

    await cdp.evaluate(`(() => {
      const input = document.querySelector('#widget-lab .ui-slider__input');
      input.value = 80;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(120);
    check('widgets: slider updates value', await cdp.evaluate("document.querySelector('#widget-lab .ui-slider__value').textContent"), '80%');
    check('widgets: event log updated', await cdp.evaluate("document.querySelector('.lab-log').textContent.includes('.')"), true);
    check('widgets: console errors', cdp.errors.length, 0);
    if (cdp.errors.length) console.log(cdp.errors);
  });

  await withPage('/menu/lab/content', async (cdp) => {
    check('content: canvas mounted', await cdp.waitFor("Boolean(document.querySelector('#content-lab .ui-canvas--content'))"), true);
    check('content: two blocks', await cdp.evaluate("document.querySelectorAll('#content-lab [data-content-block]').length"), 2);
    check('content: markdown block', await cdp.evaluate("Boolean(document.querySelector('[data-backend=\"markdown\"] pre'))"), true);
    check('content: typst inline svg', await cdp.evaluate("Boolean(document.querySelector('[data-backend=\"typst\"] svg'))"), true);
    check('content: typst math', await cdp.evaluate("Boolean(document.querySelector('[data-backend=\"typst\"] math'))"), true);
    check('content: typst table', await cdp.evaluate("Boolean(document.querySelector('[data-backend=\"typst\"] table'))"), true);
    check('content: typst aside', await cdp.evaluate("Boolean(document.querySelector('[data-backend=\"typst\"] aside'))"), true);
    check('content: math css injected', await cdp.evaluate("Boolean(document.querySelector('#typst-math-css'))"), true);
    check('content: console errors', cdp.errors.length, 0);
    if (cdp.errors.length) console.log(cdp.errors);
  });

  await withPage('/menu/lab/canvas', async (cdp) => {
    await sleep(250);
    check('mobile canvas: no horizontal overflow', await cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), true);
    check('mobile canvas: nav fixed', await cdp.evaluate("getComputedStyle(document.querySelector('.ui-canvas--nav')).position"), 'fixed');
    check('mobile canvas: outline static', await cdp.evaluate("getComputedStyle(document.querySelector('.ui-canvas--outline')).position"), 'static');
    check('mobile canvas: console errors', cdp.errors.length, 0);
  }, 390, 844);

  await withPage('/menu/lab/widgets', async (cdp) => {
    check('mobile widgets: mounted', await cdp.waitFor("Boolean(document.querySelector('#widget-lab .ui-canvas'))"), true);
    await sleep(250);
    check('mobile widgets: no horizontal overflow', await cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), true);
    check('mobile widgets: five control types', await cdp.evaluate(`(() => {
      const root = document.querySelector('#widget-lab');
      return ['.ui-button', '.ui-checkbox', '.ui-switch', '.ui-slider', '.ui-hamburger'].every((selector) => root.querySelector(selector));
    })()`), true);
    check('mobile widgets: console errors', cdp.errors.length, 0);
  }, 390, 844);

  await withPage('/menu/lab/content', async (cdp) => {
    check('mobile content: blocks', await cdp.waitFor("document.querySelectorAll('#content-lab [data-content-block]').length === 2"), true);
    await sleep(250);
    check('mobile content: no horizontal overflow', await cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), true);
    check('mobile content: typst svg', await cdp.evaluate("Boolean(document.querySelector('[data-backend=\"typst\"] svg'))"), true);
    check('mobile content: console errors', cdp.errors.length, 0);
  }, 390, 844);

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} lab checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
