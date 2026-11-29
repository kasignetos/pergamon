import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildL2Site } from '../apps/l2/src/site.ts';
import { createL2Providers } from '../apps/l2/src/providers.ts';
import { renderMarkdown } from '../demo/framework/markdown.mjs';
import { compileTypstHtml, extractTypstHtml } from '../demo/framework/typst-html.mjs';
import { createScene } from '../packages/base/src/runtime.ts';
import { renderStaticPage } from '../packages/base/src/render/static.ts';
import { stringifyIR, validateIR } from '../packages/base/src/ir.ts';
import { encodeIRBinary } from '../packages/base/src/node/binary.ts';
import { buildBrowserModules } from './lib/browser-modules.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'demo', 'dist');
const l2Dist = path.join(dist, 'l2');
const assetsDist = path.join(dist, 'assets', 'l2');
const resourcesDir = path.join(root, 'resources');
const baseCss = fs.readFileSync(path.join(root, 'packages/base/styles/base.css'), 'utf8');
const demoCss = fs.readFileSync(path.join(root, 'apps/l2/src/style.css'), 'utf8');

function routeOutput(pathname) {
  if (pathname === '/l2/index') return path.join(l2Dist, 'index.html');
  return path.join(l2Dist, pathname.replace(/^\/l2\//, ''), 'index.html');
}


function build() {
  fs.rmSync(l2Dist, { recursive: true, force: true });
  fs.rmSync(assetsDist, { recursive: true, force: true });
  fs.mkdirSync(assetsDist, { recursive: true });

  fs.writeFileSync(path.join(assetsDist, 'style.css'), `/* base.css */\n${baseCss}\n\n/* l2 theme */\n${demoCss}`);

  const typstFile = path.join(assetsDist, 'typst.html');
  compileTypstHtml({
    source: path.join(root, 'apps/l2/content/panel.typ'),
    output: typstFile,
    root,
    fontPath: resourcesDir,
  });
  const typst = extractTypstHtml(fs.readFileSync(typstFile, 'utf8'), { blockId: 'l2-typst' });

  const markdown = {
    index: renderMarkdown(fs.readFileSync(path.join(root, 'apps/l2/content/index.md'), 'utf8')).html,
    menu: renderMarkdown(fs.readFileSync(path.join(root, 'apps/l2/content/menu.md'), 'utf8')).html,
    about: renderMarkdown(fs.readFileSync(path.join(root, 'apps/l2/content/about.md'), 'utf8')).html,
    hello: renderMarkdown(fs.readFileSync(path.join(root, 'apps/l2/content/hello.md'), 'utf8')).html,
  };

  const site = buildL2Site({ markdown, typst: { html: typst.html, css: typst.css } });
  const validation = validateIR(site);
  if (!validation.ok) {
    throw new Error(`L2 IR invalid: ${validation.errors.map((error) => `${error.path}: ${error.message}`).join('; ')}`);
  }

  const modulesDist = path.join(assetsDist, 'modules');
  buildBrowserModules({
    modulesDist,
    roots: [
    { source: path.join(root, 'apps/l2/src'), target: path.join(modulesDist, 'apps/l2/src') },
    { source: path.join(root, 'packages/base/src'), target: path.join(modulesDist, 'packages/base/src') },
    ],
  });
  fs.writeFileSync(
    path.join(assetsDist, 'app.js'),
    "// L2 browser entry: Node 26 stripped TS modules.\nimport './modules/apps/l2/src/main.js';\n",
  );

  const head = `<script>try{document.documentElement.dataset.theme=localStorage.getItem('l2-theme')||'dark'}catch(e){}</script><style id="l2-typst-css">${typst.css}</style>`;
  for (const route of site.routes) {
    const scene = createScene(site, route, { providers: createL2Providers() });
    const html = renderStaticPage(scene, {
      site,
      route,
      stylesheet: '/assets/l2/style.css',
      script: '/assets/l2/app.js',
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

  console.log(`L2 built: ${site.routes.length} routes`);
  console.log(`  ${path.join(l2Dist, 'index.html')}`);
  console.log(`  ${path.join(assetsDist, 'app.js')}`);
  console.log(`  ${path.join(assetsDist, 'ir.json')}`);
  console.log(`  ${path.join(assetsDist, 'ir.bin')}`);
  console.log(`  IR JSON ${Buffer.byteLength(irJSON)} bytes; binary ${fs.statSync(path.join(assetsDist, 'ir.bin')).size} bytes`);
  console.log(`  Typst HTML ${Buffer.byteLength(typst.html)} bytes; CSS ${Buffer.byteLength(typst.css)} bytes; outline ${typst.outline.length}`);
}

build();
