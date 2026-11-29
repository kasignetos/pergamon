import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes as sourceRoutes } from '../three/content/routes.mjs';
import { renderMarkdown } from './markdown.mjs';
import { compileTypstHtml, extractTypstHtml } from './typst-html.mjs';

const frameworkDir = path.dirname(fileURLToPath(import.meta.url));
const demoDir = path.resolve(frameworkDir, '..');
const workspaceDir = path.resolve(demoDir, '..');
const distDir = path.join(demoDir, 'dist');
const threeContent = path.join(demoDir, 'three', 'content');
const threeAssets = path.join(demoDir, 'three', 'assets');
const resourcesDir = path.join(workspaceDir, 'resources');

function jsonForScript(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function build() {
  const outDir = path.join(distDir, 'three');
  const assetDir = path.join(distDir, 'assets', 'three');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.rmSync(assetDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.cpSync(threeAssets, assetDir, { recursive: true });

  const typstFile = path.join(distDir, 'assets', 'three', 'panel.html');
  compileTypstHtml({
    source: path.join(threeContent, 'panel.typ'),
    output: typstFile,
    root: demoDir,
    fontPath: resourcesDir,
  });
  const typst = extractTypstHtml(fs.readFileSync(typstFile, 'utf8'), {
    blockId: 'three-panel',
  });

  const routes = sourceRoutes.map((route) => {
    const blocks = [];
    if (route.md) {
      const markdown = renderMarkdown(fs.readFileSync(path.join(threeContent, route.md), 'utf8'));
      blocks.push({
        backend: 'markdown',
        html: `<div class="markdown-flow">${markdown.html}</div>`,
      });
    }
    if (route.typst) {
      blocks.push({
        backend: 'typst',
        html: typst.html,
      });
    }
    return { ...route, blocks };
  });

  const data = { routes, typstCss: typst.css };
  const html = `<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Kasignetes · three primitives</title>
  <meta name="description" content="控件 / 内容 / 画布：三原语最小原型，Windows 8 风格。">
  <link rel="icon" href="/favicon.ico">
  <link rel="stylesheet" href="/assets/three/style.css">
  <style id="typst-math-css">${typst.css}</style>
  <script>
    (() => {
      try {
        const saved = localStorage.getItem('mc-theme');
        document.documentElement.dataset.theme = saved || 'dark';
      } catch (_) {
        document.documentElement.dataset.theme = 'dark';
      }
    })();
  </script>
</head>
<body>
  <div id="app"></div>
  <noscript><p style="padding:2rem;font-family:monospace">三原语原型需要 JavaScript。</p></noscript>
  <script>window.__THREE_DATA__ = ${jsonForScript(data)};</script>
  <script type="module" src="/assets/three/app.js"></script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'index.html'), html);
  console.log(`Three-primitive demo built: ${path.join(outDir, 'index.html')}`);
  console.log(`Routes: ${routes.map((route) => route.path).join(', ')}`);
}

try {
  build();
} catch (error) {
  console.error(error.stack || error.message);
  process.exitCode = 1;
}
