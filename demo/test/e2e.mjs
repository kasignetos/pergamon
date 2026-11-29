// Minimal CDP end-to-end check. Run a Chromium with --remote-debugging-port=9222 first.
// Usage: node test/e2e.mjs

const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createTarget() {
  const response = await fetch(`${CDP}/json/new?${encodeURIComponent(`${BASE}/index`)}`, {
    method: 'PUT',
  });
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
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'Evaluation failed');
    }
    return result.result.value;
  }

  async function path() {
    return evaluate('location.pathname');
  }

  async function waitPath(expected, timeout = 2500) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const value = await path();
      const internal = await evaluate('window.__kasi?.path?.()');
      if (value === expected && internal === expected) return true;
      await sleep(80);
    }
    return false;
  }

  return { socket, send, evaluate, path, waitPath, errors };
}

const checks = [];
function check(name, actual, expected) {
  const ok = actual === expected;
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${actual}${ok ? '' : ` (expected ${expected})`}`);
}

try {
  const target = await createTarget();
  const cdp = await connect(target);

  // Wait for the initial page and app script.
  const start = Date.now();
  while (Date.now() - start < 5000) {
    const ready = await cdp.evaluate('document.readyState');
    const hasApp = await cdp.evaluate('Boolean(window.__kasi)');
    if (ready === 'complete' && hasApp) break;
    await sleep(100);
  }

  check('initial path', await cdp.path(), '/index');
  check('initial depth', await cdp.evaluate("document.querySelector('#page').dataset.depth"), '1');
  check('route count', await cdp.evaluate('window.__kasi.routes().length'), 12);

  await cdp.evaluate("document.querySelector('a[data-nav][href=\"/menu\"]').click()");
  check('horizontal to /menu', await cdp.waitPath('/menu'), true);

  await cdp.evaluate('window.scrollTo(0, 500)');
  await sleep(200);
  check('vertical scroll keeps URL', await cdp.path(), '/menu');
  check('vertical scroll happened', await cdp.evaluate('window.scrollY > 0'), true);

  await cdp.evaluate("document.querySelector('a[data-nav][href=\"/menu/tech\"]').click()");
  check('entry grows to /menu/tech', await cdp.waitPath('/menu/tech'), true);
  check('depth 2', await cdp.evaluate("document.querySelector('#page').dataset.depth"), '2');
  check(
    'back link points to parent',
    await cdp.evaluate("document.querySelector('a[data-back]')?.getAttribute('href')"),
    '/menu',
  );

  await cdp.evaluate("document.querySelector('a[data-back]').click()");
  check('back shortens to /menu', await cdp.waitPath('/menu'), true);

  await cdp.evaluate('window.__kasi.goSibling(1)');
  check('sibling right to /about', await cdp.waitPath('/about'), true);

  await cdp.evaluate('window.__kasi.goSibling(-1)');
  check('sibling left to /menu', await cdp.waitPath('/menu'), true);

  await cdp.evaluate(
    "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }))",
  );
  check('Alt+Right to /about', await cdp.waitPath('/about'), true);

  await cdp.evaluate('history.back()');
  check('browser back to /menu', await cdp.waitPath('/menu'), true);

  await cdp.evaluate("document.querySelector('a[data-nav][href=\"/index\"]').click()");
  check('nav to /index', await cdp.waitPath('/index'), true);

  await cdp.evaluate("document.querySelector('a[data-nav][href=\"/index/hello\"]').click()");
  check('entry grows to /index/hello', await cdp.waitPath('/index/hello'), true);
  check('depth 2 under /index', await cdp.evaluate("document.querySelector('#page').dataset.depth"), '2');

  await cdp.evaluate("document.querySelector('a[data-back]').click()");
  check('back to /index', await cdp.waitPath('/index'), true);

  // Horizontal mouse swipe: from right to left should go to the next sibling.
  await cdp.evaluate('window.scrollTo(0, 0)');
  const size = await cdp.evaluate('({ w: innerWidth, h: innerHeight })');
  const y = Math.round(size.h * 0.55);
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x: Math.round(size.w * 0.72), y, button: 'left', clickCount: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', x: Math.round(size.w * 0.35), y, button: 'left', buttons: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x: Math.round(size.w * 0.35), y, button: 'left', clickCount: 1,
  });
  check('mouse swipe to /menu', await cdp.waitPath('/menu'), true);

  // Horizontal wheel: should move to the next sibling as well.
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseWheel', x: Math.round(size.w / 2), y: Math.round(size.h / 2), deltaX: 160, deltaY: 0,
  });
  check('horizontal wheel to /about', await cdp.waitPath('/about'), true);

  check('console errors', cdp.errors.length, 0);
  if (cdp.errors.length) console.log(cdp.errors);

  cdp.socket.close();
  await fetch(`${CDP}/json/close/${target.id}`);

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
