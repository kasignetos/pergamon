// L4 debug window：native dialog fallback / tabs / highlight / filters / events。
const CDP = 'http://127.0.0.1:9222';
const BASE = 'http://127.0.0.1:4321';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = [];
function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}
try {
  const target = await (await fetch(`${CDP}/json/new?${encodeURIComponent(BASE + '/l4/lab?debug=dialog')}`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
  let id = 0; const pending = new Map(); const errors = [];
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const item = pending.get(message.id); pending.delete(message.id);
      message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails?.text ?? 'exception');
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id; pending.set(requestId, { resolve, reject });
    ws.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await sleep(1800);
  check('native dialog open', await evaluate("document.querySelector('dialog.p-debug-dialog')?.open"), true);
  check('three tabs', await evaluate("Array.from(document.querySelectorAll('.p-debug-tabs [data-tab]')).map((b) => b.textContent).join(',')"), '页面,活动,调试');
  check('tree has opaque boundary', await evaluate("document.querySelector('.p-debug-dialog')?.textContent.includes('opaque boundary')"), true);

  await evaluate("document.querySelector('[data-tab=\\\"page\\\"]')?.click()");
  await evaluate("document.querySelector('[data-node=\\\"pergamon-l4-lab-button-5\\\"]')?.click()");
  await sleep(250);
  check('node selected', await evaluate("document.querySelector('.p-debug-detail')?.textContent.includes('pergamon-l4-lab-button-5')"), true);
  check('dom highlighted', await evaluate("document.querySelector('[data-p-id=\\\"pergamon-l4-lab-button-5\\\"]')?.classList.contains('p-debug-highlight')"), true);

  await evaluate("document.querySelector('[data-tab=\\\"activity\\\"]')?.click()");
  check('activity controls', await evaluate("document.querySelector('.p-debug-activity')?.textContent.includes('Active controls')"), true);
  check('activity opaque', await evaluate("document.querySelector('.p-debug-activity')?.textContent.includes('Opaque boundaries')"), true);

  await evaluate("document.querySelector('[data-tab=\\\"debug\\\"]')?.click()");
  check('debug diagnostics', await evaluate("document.querySelector('.p-debug-diagnostics')?.textContent.includes('Diagnostics')"), true);
  await evaluate("document.querySelector('button.p-button')?.click()");
  await sleep(700);
  check('action log', await evaluate("document.querySelector('.p-debug-logs')?.textContent.includes('toggleTheme')"), true);
  await evaluate("(() => { const input = document.querySelector('[data-filter-kind]'); input.value = 'action'; input.dispatchEvent(new Event('change', { bubbles: true })); })()");
  check('log filter', await evaluate("document.querySelector('.p-debug-logs')?.textContent.includes('toggleTheme')"), true);
  await evaluate("document.querySelector('[data-action=\"reset\"]')?.click()");
  await sleep(200);
  await evaluate("window.__PERGAMON__.runtime.navigate('/l4/menu')");
  await sleep(900);
  check('page event', await evaluate("document.querySelector('.p-debug-logs')?.textContent.includes('page')"), true);
  check('route updated', await evaluate("document.querySelector('.p-debug-head .route')?.textContent.startsWith('/l4/menu')"), true);
  await evaluate("window.__PERGAMON__.runtime.navigate('/l4/lab')"); await sleep(700);
  await evaluate("document.querySelector('.p-debug-dialog [data-action=\"close\"]')?.click()");
  await evaluate("document.querySelector('.p-devtools-trigger')?.click()"); await sleep(300);
  check('opaque devtools launcher', await evaluate("document.querySelector('dialog.p-debug-dialog')?.open"), true);
  check('runtime errors', errors.length, 0);
  ws.close(); await fetch(`${CDP}/json/close/${target.id}`);
  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} L4 debug window checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
