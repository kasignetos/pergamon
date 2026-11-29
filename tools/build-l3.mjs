import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildL3Site } from '../apps/l3/src/site.ts';
import { createL3Providers } from '../apps/l3/src/providers.ts';
import { renderMarkdown } from '../demo/framework/markdown.mjs';
import { compileTypstHtml, extractTypstHtml } from '../demo/framework/typst-html.mjs';
import { createScene } from '../packages/base/src/runtime.ts';
import { renderStaticPage } from '../packages/base/src/render/static.ts';
import { stringifyIR, validateIR } from '../packages/base/src/ir.ts';
import { encodeIRBinary } from '../packages/base/src/node/binary.ts';
import { buildBrowserModules } from './lib/browser-modules.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'demo', 'dist');
const l3Dist = path.join(dist, 'l3');
const assetsDist = path.join(dist, 'assets', 'l3');
const resourcesDir = path.join(root, 'resources');
const baseCss = fs.readFileSync(path.join(root, 'packages/base/styles/base.css'), 'utf8');
const demoCss = fs.readFileSync(path.join(root, 'apps/l3/src/style.css'), 'utf8');

function routeOutput(pathname) {
  if (pathname === '/l3/index') return path.join(l3Dist, 'index.html');
  return path.join(l3Dist, pathname.replace(/^\/l3\//, ''), 'index.html');
}


function build() {
  fs.rmSync(l3Dist, { recursive: true, force: true });
  fs.rmSync(assetsDist, { recursive: true, force: true });
  fs.mkdirSync(assetsDist, { recursive: true });
  fs.writeFileSync(path.join(assetsDist, 'style.css'), `/* base.css */\n${baseCss}\n\n/* l3 theme */\n${demoCss}`);

  const typstFile = path.join(assetsDist, 'typst.html');
  compileTypstHtml({
    source: path.join(root, 'apps/l3/content/panel.typ'),
    output: typstFile,
    root,
    fontPath: resourcesDir,
  });
  const typst = extractTypstHtml(fs.readFileSync(typstFile, 'utf8'), { blockId: 'l3-typst' });

  const read = (name) => renderMarkdown(fs.readFileSync(path.join(root, 'apps/l3/content', name), 'utf8')).html;
  const markdown = {
    index: read('index.md'),
    menu: read('menu.md'),
    about: read('about.md'),
    hello: read('hello.md'),
    gallery: read('gallery.md'),
  };
  const site = buildL3Site({ markdown, typst: { html: typst.html, css: typst.css } });
  const validation = validateIR(site);
  if (!validation.ok) throw new Error(`L3 IR invalid: ${validation.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);

  const modulesDist = path.join(assetsDist, 'modules');
  buildBrowserModules({
    modulesDist,
    roots: [
    { source: path.join(root, 'apps/l3/src'), target: path.join(modulesDist, 'apps/l3/src') },
    { source: path.join(root, 'packages/base/src'), target: path.join(modulesDist, 'packages/base/src') },
    ],
  });
  fs.writeFileSync(path.join(assetsDist, 'app.js'), "// L3 browser entry: Node 26 stripped TS modules.\nimport './modules/apps/l3/src/main.js';\n");

  const head = `<script>try{document.documentElement.dataset.theme=localStorage.getItem('l3-theme')||'dark'}catch(e){}</script><style id="l3-typst-css">${typst.css}</style>`;
  for (const route of site.routes) {
    const scene = createScene(site, route, { providers: createL3Providers() });
    const html = renderStaticPage(scene, {
      site,
      route,
      stylesheet: '/assets/l3/style.css',
      script: '/assets/l3/app.js',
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
  console.log(`L3 built: ${site.routes.length} routes`);
  console.log(`  IR JSON ${Buffer.byteLength(irJSON)} bytes; binary ${fs.statSync(path.join(assetsDist, 'ir.bin')).size} bytes`);
  console.log(`  Typst HTML ${Buffer.byteLength(typst.html)} bytes; CSS ${Buffer.byteLength(typst.css)} bytes`);
}

build();
