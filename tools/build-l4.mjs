import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_ELEMENT_TYPES, formatPergamonIssues, loadPergamon } from '../packages/config/src/index.ts';
import {
  createScene, renderStaticPage, stringifyIR, validateIR,
  createDefaultProviders, ControlRendererRegistry, OpaqueControlRegistry,
  DEFAULT_MOTION_TOKENS, MOTION_PROFILE_IDS,
} from '../packages/base/src/index.ts';
import { compilePergamonSite, createDefaultRegistry, defineElement } from '../packages/compiler/src/index.ts';
import { mediaElement, mediaRenderer } from '../apps/l4/custom/media.ts';
import { opaqueMediaDefinition, opaqueMediaElement } from '../apps/l4/custom/opaque-media.ts';
import { devtoolsElement, devtoolsOpaque } from '../packages/devtools/src/index.ts';
import { buildBrowserModules } from './lib/browser-modules.mjs';
import { encodeIRBinary } from '../packages/base/src/node/binary.ts';
import { renderMarkdown } from '../demo/framework/markdown.mjs';
import { compileTypstHtml, extractTypstHtml } from '../demo/framework/typst-html.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demoDir = path.join(rootDir, 'demo');
const dist = path.join(demoDir, 'dist');
const l4Dist = path.join(dist, 'l4');
const assetsDist = path.join(dist, 'assets', 'l4');
const configEntry = path.join(rootDir, 'apps/l4/pergamon.jsonc');

function outputFile(routePath) {
  if (routePath === '/l4/index') return path.join(l4Dist, 'index.html');
  return path.join(l4Dist, routePath.replace(/^\/l4\//, ''), 'index.html');
}

function slugify(routePath) {
  return routePath.replace(/^\/l4\/?/, '').replaceAll('/', '-') || 'index';
}

function themeCss(theme) {
  if (!theme || typeof theme !== 'object') return '';
  const tokens = theme.tokens && typeof theme.tokens === 'object' ? theme.tokens : {};
  const vars = Object.entries(tokens).map(([key, value]) => {
    const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    return `  --p-${name}: ${String(value)};`;
  });
  return vars.length ? `:root {\n${vars.join('\n')}\n}\n` : '';
}

function providersFor() {
  const providers = createDefaultProviders();
  providers.register({
    id: 'markdown',
    render: ({ node }) => `<section class="p-content-block p-content-block--markdown"><div class="p-content-block-body">${String(node.body?.html ?? '')}</div></section>`,
  });
  providers.register({
    id: 'typst',
    render: ({ node }) => `<section class="p-content-block p-content-block--typst"><div class="p-content-block-body">${String(node.body?.html ?? '')}</div></section>`,
  });
  return providers;
}




async function build() {
  const loaded = await loadPergamon(configEntry, {
    providerIds: ['markdown', 'typst', 'html'],
    elementTypes: [...DEFAULT_ELEMENT_TYPES, 'media', 'opaque-media', 'devtools'],
    motionTokens: DEFAULT_MOTION_TOKENS,
    motionProfiles: MOTION_PROFILE_IDS,
    strict: true,
  });
  const errors = loaded.issues.filter((issue) => issue.severity === 'error');
  const warnings = loaded.issues.filter((issue) => issue.severity === 'warning');
  if (warnings.length) console.warn(formatPergamonIssues(warnings));
  if (errors.length) {
    throw new Error(`Pergamon config invalid:\n${formatPergamonIssues(errors)}`);
  }
  const config = loaded.config;
  const contents = {};
  let typstCss = '';
  for (const [id, source] of Object.entries(config.sources)) {
    const file = path.resolve(loaded.rootDir, source.path);
    const relativeToRoot = path.relative(loaded.rootDir, file);
    if (relativeToRoot.startsWith('..') || path.isAbsolute(relativeToRoot)) {
      throw new Error(`source ${id} escapes config root: ${source.path}`);
    }
    if (source.provider === 'markdown') {
      contents[id] = { provider: 'markdown', html: renderMarkdown(fs.readFileSync(file, 'utf8')).html };
    } else if (source.provider === 'typst') {
      const raw = path.join(assetsDist, `${id}.html`);
      fs.mkdirSync(assetsDist, { recursive: true });
      compileTypstHtml({ source: file, output: raw, root: rootDir, fontPath: path.join(rootDir, 'resources') });
      const extracted = extractTypstHtml(fs.readFileSync(raw, 'utf8'), { blockId: `pergamon-l4-${id}` });
      contents[id] = { provider: 'typst', html: extracted.html };
      typstCss += `\n${extracted.css}`;
    } else if (source.provider === 'html') {
      contents[id] = { provider: 'html', html: fs.readFileSync(file, 'utf8') };
    }
  }

  const routePaths = Object.keys(config.routes);
  const elementRegistry = createDefaultRegistry();
  elementRegistry.register('media', defineElement('media', mediaElement).build);
  elementRegistry.register('opaque-media', defineElement('opaque-media', opaqueMediaElement).build);
  elementRegistry.register('devtools', defineElement('devtools', devtoolsElement).build);
  const controlRenderers = new ControlRendererRegistry();
  controlRenderers.register(mediaRenderer);
  const opaqueControls = new OpaqueControlRegistry();
  opaqueControls.register(opaqueMediaDefinition);
  opaqueControls.register(devtoolsOpaque);
  const compiled = compilePergamonSite(config, {
    sources: contents,
    registry: elementRegistry,
    meta: { configEntry: path.relative(rootDir, configEntry), typstCss },
  });
  const site = compiled.site;
  const validation = validateIR(site);
  if (!validation.ok) throw new Error(validation.errors.map((e) => `${e.path}: ${e.message}`).join('; '));

  fs.rmSync(l4Dist, { recursive: true, force: true });
  fs.rmSync(assetsDist, { recursive: true, force: true });
  fs.mkdirSync(assetsDist, { recursive: true });
  const baseCss = fs.readFileSync(path.join(rootDir, 'packages/base/styles/base.css'), 'utf8');
  const demoCss = fs.readFileSync(path.join(rootDir, 'apps/l4/style.css'), 'utf8');
  fs.writeFileSync(path.join(assetsDist, 'style.css'), `${baseCss}\n${themeCss(config.theme)}\n${demoCss}`);
  buildBrowserModules({
    modulesDist: path.join(assetsDist, 'modules'),
    roots: [
      { source: path.join(rootDir, 'apps/l4/src'), target: path.join(assetsDist, 'modules/apps/l4/src') },
      { source: path.join(rootDir, 'apps/l4/custom'), target: path.join(assetsDist, 'modules/apps/l4/custom') },
      { source: path.join(rootDir, 'packages/runtime/src'), target: path.join(assetsDist, 'modules/packages/runtime/src') },
      { source: path.join(rootDir, 'packages/devtools/src'), target: path.join(assetsDist, 'modules/packages/devtools/src') },
      { source: path.join(rootDir, 'packages/base/src'), target: path.join(assetsDist, 'modules/packages/base/src') },
    ],
  });
  fs.writeFileSync(path.join(assetsDist, 'app.js'), "// Pergamon JSONC runtime entry.\nimport './modules/apps/l4/src/main.js';\n");

  for (const routeNode of site.routes) {
    const scene = createScene(site, routeNode, { providers: providersFor(), controlRenderers, opaqueControls });
    const html = renderStaticPage(scene, {
      site,
      route: routeNode,
      stylesheet: '/assets/l4/style.css',
      script: '/assets/l4/app.js',
      head: `<style id="l4-typst-css">${typstCss}</style>`,
    });
    const file = outputFile(routeNode.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    scene.dispose();
  }

  const irJSON = stringifyIR(site);
  fs.writeFileSync(path.join(assetsDist, 'ir.json'), irJSON);
  fs.writeFileSync(path.join(assetsDist, 'ir.bin'), encodeIRBinary(site));
  console.log(`Pergamon L4 built: ${routePaths.length} routes from ${path.relative(rootDir, configEntry)}`);
  console.log(`  files referenced: ${loaded.files.length}`);
  console.log(`  IR JSON ${Buffer.byteLength(irJSON)} bytes; binary ${fs.statSync(path.join(assetsDist, 'ir.bin')).size} bytes`);
}

build();
