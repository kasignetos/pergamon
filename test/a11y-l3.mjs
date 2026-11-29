// L3 基础可访问性审计：不依赖 axe，覆盖结构、名称、输入标签、焦点与基础对比度。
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
  const t = await (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + '/l3/index')}`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
  return { send, evaluate, close: async () => { ws.close(); await fetch(`${CDP}/json/close/${t.id}`); } };
}
try {
  const cdp = await connect();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await sleep(1800);
  check('document language', await cdp.evaluate('document.documentElement.lang'), 'zh-CN');
  check('document title', await cdp.evaluate('document.title.length > 0'), true);
  check('single h1', await cdp.evaluate("document.querySelectorAll('h1').length"), 1);
  check('unique ids', await cdp.evaluate("(() => { const ids=[...document.querySelectorAll('[id]')].map((e)=>e.id); return ids.length === new Set(ids).size; })()"), true);
  check('named controls', await cdp.evaluate("([...document.querySelectorAll('.p-control:not([data-p-type=\"root\"])')].every((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().length > 0))"), true);
  check('slider labelled', await cdp.evaluate("Boolean(document.querySelector('.p-slider-input')?.getAttribute('aria-label'))"), true);
  check('switch state', await cdp.evaluate("document.querySelector('.p-switch')?.getAttribute('aria-checked') !== null"), true);
  check('focusable controls', await cdp.evaluate("document.querySelectorAll('a[href], button, input').length >= 8"), true);
  check('no focusable hidden controls', await cdp.evaluate("([...document.querySelectorAll('[aria-hidden=\"true\"] a, [aria-hidden=\"true\"] button, [aria-hidden=\"true\"] input')].length === 0)"), true);
  const contrast = await cdp.evaluate(`(() => {
    const parse = (value) => { const m = value.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const parts = m[1].split(',').map(Number); return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 }; };
    const lum = ({r,g,b}) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055) ** 2.4; }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
    const ratio = (a,b) => { const l1=lum(a), l2=lum(b); return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); };
    const body = parse(getComputedStyle(document.body).backgroundColor);
    const text = document.querySelector('.p-text');
    const heading = document.querySelector('.p-heading h1');
    return { text: ratio(parse(getComputedStyle(text).color), body), heading: ratio(parse(getComputedStyle(heading).color), body) };
  })()`);
  check('body text contrast', contrast.text >= 3, true);
  check('heading contrast', contrast.heading >= 3, true);
  await cdp.close();
  const failed = checks.filter((x) => !x.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} A11y checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
