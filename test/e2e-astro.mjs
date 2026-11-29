// Astro adapter E2E：content collection → base ContentProvider。
const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = [];
function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}
async function target(path) {
  return (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + path)}`, { method: 'PUT' })).json();
}
async function connect(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
  let id = 0; const pending = new Map(); const errors = [];
  ws.addEventListener('message', (event) => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.text || 'exception');
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
  return { send, evaluate, errors, close: async () => { ws.close(); await fetch(`${CDP}/json/close/${t.id}`); } };
}
async function waitFor(cdp, expression, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) { if (await cdp.evaluate(expression)) return true; await sleep(80); }
  return false;
}

try {
  const html = await (await fetch(`${BASE}/astro/hello`)).text();
  check('Astro static HTML has root', html.includes('data-p-root'), true);
  check('Astro static HTML has entry content', html.includes('来自 Astro 的内容'), true);
  check('Astro static HTML embeds IR', html.includes('__ASTRO_IR__'), true);

  const t = await target('/astro/hello');
  const cdp = await connect(t);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(window.__ASTRO__)");
  await sleep(400);
  check('Astro hydration marker', await cdp.evaluate("document.querySelector('.p-root')?.dataset.astroHydrated"), 'true');
  check('Astro scene built', await cdp.evaluate('window.__ASTRO__?.scene?.nodes?.size > 5'), true);
  check('Astro heading', await cdp.evaluate("document.querySelector('.p-heading h1')?.textContent"), 'Astro Content');
  check('Astro content provider', await cdp.evaluate("Boolean(document.querySelector('.p-content-block--astro'))"), true);
  check('Astro content collection text', await cdp.evaluate("document.querySelector('.p-content-block--astro')?.textContent.includes('content collection')"), true);
  check('Astro native link', await cdp.evaluate("document.querySelector('[data-p-id=\"astro-home\"]')?.getAttribute('href')"), '/astro/');
  check('Astro console errors', cdp.errors.length, 0);
  if (cdp.errors.length) console.log(cdp.errors);
  await cdp.close();

  const home = await target('/astro/');
  const cdpHome = await connect(home);
  await waitFor(cdpHome, "document.readyState === 'complete'");
  check('Astro home loads', await cdpHome.evaluate('document.title.includes("Astro")'), true);
  await cdpHome.close();

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} Astro adapter checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
