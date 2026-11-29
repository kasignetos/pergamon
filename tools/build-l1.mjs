import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildL1Site } from '../apps/l1/src/site.ts';
import { createScene } from '../packages/base/src/runtime.ts';
import { renderStaticPage } from '../packages/base/src/render/static.ts';
import { stringifyIR, validateIR } from '../packages/base/src/ir.ts';
import { encodeIRBinary } from '../packages/base/src/node/binary.ts';
import { buildBrowserModules } from './lib/browser-modules.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'demo', 'dist');
const l1Dist = path.join(dist, 'l1');
const assetsDist = path.join(dist, 'assets', 'l1');
const baseCss = fs.readFileSync(path.join(root, 'packages/base/styles/base.css'), 'utf8');
const demoCss = fs.readFileSync(path.join(root, 'apps/l1/src/style.css'), 'utf8');

function routeOutput(pathname) {
  if (pathname === '/l1/index') return path.join(l1Dist, 'index.html');
  return path.join(l1Dist, pathname.replace(/^\/l1\//, ''), 'index.html');
}


function build() {
  const site = buildL1Site();
  const validation = validateIR(site);
  if (!validation.ok) {
    throw new Error(`L1 IR invalid: ${validation.errors.map((error) => `${error.path}: ${error.message}`).join('; ')}`);
  }

  fs.rmSync(l1Dist, { recursive: true, force: true });
  fs.rmSync(assetsDist, { recursive: true, force: true });
  fs.mkdirSync(assetsDist, { recursive: true });

  fs.writeFileSync(path.join(assetsDist, 'style.css'), `/* base.css */\n${baseCss}\n\n/* l1 theme */\n${demoCss}`);

  const modulesDist = path.join(assetsDist, 'modules');
  buildBrowserModules({
    modulesDist,
    roots: [
    { source: path.join(root, 'apps/l1/src'), target: path.join(modulesDist, 'apps/l1/src') },
    { source: path.join(root, 'packages/base/src'), target: path.join(modulesDist, 'packages/base/src') },
    ],
  });
  fs.writeFileSync(
    path.join(assetsDist, 'app.js'),
    "// L1 browser entry: Node 26 stripped TS modules.\nimport './modules/apps/l1/src/main.js';\n",
  );

  const head = `<script>try{document.documentElement.dataset.theme=localStorage.getItem('l1-theme')||'dark'}catch(e){}</script>`;
  for (const route of site.routes) {
    const scene = createScene(site, route);
    const html = renderStaticPage(scene, {
      site,
      route,
      stylesheet: '/assets/l1/style.css',
      script: '/assets/l1/app.js',
      head,
    });
    const file = routeOutput(route.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    scene.dispose();
  }

  const irJSON = stringifyIR(site);
  fs.writeFileSync(path.join(assetsDist, 'ir.json'), irJSON);
  fs.writeFileSync(path.join(assetsDist, 'ir.bin'), encodeIRBinary(site));

  console.log(`L1 built: ${site.routes.length} routes`);
  console.log(`  ${path.join(l1Dist, 'index.html')}`);
  console.log(`  ${path.join(assetsDist, 'app.js')}`);
  console.log(`  ${path.join(assetsDist, 'ir.json')}`);
  console.log(`  ${path.join(assetsDist, 'ir.bin')}`);
  console.log(`  IR JSON ${Buffer.byteLength(irJSON)} bytes; binary ${fs.statSync(path.join(assetsDist, 'ir.bin')).size} bytes`);
}

build();
