// L4：JSONC 入口 + 引用树 + 显式路由的静态输出验证（无需浏览器）。
const BASE = 'http://127.0.0.1:4321';
const checks = [];
function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  checks.push({ name, ok, actual, expected });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}

try {
  const index = await (await fetch(`${BASE}/l4/index`)).text();
  const menu = await (await fetch(`${BASE}/l4/menu`)).text();
  const about = await (await fetch(`${BASE}/l4/about`)).text();
  const lab = await (await fetch(`${BASE}/l4/lab`)).text();
  const lorem = await (await fetch(`${BASE}/l4/lorem`)).text();
  const ir = JSON.parse(await (await fetch(`${BASE}/assets/l4/ir.json`)).text());
  const css = await (await fetch(`${BASE}/assets/l4/style.css`)).text();

  check('index route content', index.includes('JSONC 是唯一入口'), true);
  check('menu route content', menu.includes('URL 与文件路径已经完全解耦'), true);
  check('about nested block content', about.includes('blocks') && about.includes('about.block.jsonc'), true);
  check('IR page count', ir.routes.length, 5);
  check('IR route paths', ir.routes.map((r) => r.path).join(','), '/l4/index,/l4/menu,/l4/about,/l4/lab,/l4/lorem');
  check('elements tree page', lab.includes('Element Registry') && lab.includes('Toggle theme'), true);
  check('registry controls', ['link','button','switch','checkbox','slider','hamburger'].every((type) => lab.includes(`data-p-type="${type}"`)), true);
  check('registry scope/lifecycle', (() => { const labRoute = ir.routes.find((r) => r.path === '/l4/lab'); const text = JSON.stringify(labRoute); return text.includes('"visibility":"viewport"') && text.includes('"resources":["font"]'); })(), true);
  check('lorem long content', lorem.includes('Lorem ipsum dolor sit amet') && lorem.includes('Long-form stress') && lorem.includes('const sample'), true);
  check('custom control markup', lab.includes('data-p-type="media"') && lab.includes('demo-media-timeline'), true);
  check('opaque control markup', lab.includes('data-p-type="opaque-media"') && lab.includes('data-p-opaque="true"') && lab.includes('data-p-surface'), true);
  check('opaque static fallback', lab.includes('opaque-media-poster') && lab.includes('requires client'), true);
  check('opaque devtools control', lab.includes('data-p-type="devtools"') && lab.includes('Open debug'), true);
  check('content scope preserved', ir.routes[0].root.canvas.layers[0].children[0].layers[0].children.some((node) => node.scope?.visibility === 'viewport'), true);
  check('content lifecycle preserved', ir.routes[0].root.canvas.layers[0].children[0].layers[0].children.some((node) => node.lifecycle?.resources?.includes('font')), true);
  check('theme CSS generated', css.includes('--p-accent: #555500'), true);
  check('no inline script dependency', index.includes('/assets/l4/app.js'), true);
  check('Pergamon Typst wrapper', index.includes('pergamon-svg') && index.includes('pergamon-svg-caption') && index.includes('pergamon-html'), true);

  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} L4 config checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
