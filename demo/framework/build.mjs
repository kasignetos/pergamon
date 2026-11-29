import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRoutes } from './routes.mjs';
import { renderMarkdown, escapeHtml } from './markdown.mjs';
import { compileTypst, normalizeSvg } from './typst.mjs';
import { compileTypstHtml, extractTypstHtml, renderContentBlock } from './typst-html.mjs';
import { renderPage } from './html.mjs';

const frameworkDir = path.dirname(fileURLToPath(import.meta.url));
const demoDir = path.resolve(frameworkDir, '..');
const workspaceDir = path.resolve(demoDir, '..');
const distDir = path.join(demoDir, 'dist');
const publicDir = path.join(demoDir, 'public');
const pagesDir = path.join(demoDir, 'content', 'pages');
const typstDir = path.join(demoDir, 'content', 'typst');
const blocksDir = path.join(demoDir, 'content', 'blocks');
const resourcesDir = path.join(workspaceDir, 'resources');

function outputPathFor(routePath) {
  return path.join(distDir, `${routePath.replace(/^\//, '')}.html`);
}

function writePage(route, html) {
  const file = outputPathFor(route.path);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return file;
}

function build() {
  if (!fs.existsSync(resourcesDir)) {
    throw new Error(`Missing resources directory: ${resourcesDir}`);
  }

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.cpSync(publicDir, distDir, { recursive: true });

  const { routes, byPath, roots } = loadRoutes(pagesDir);
  const built = [];

  for (const route of routes) {
    let body = '';
    let typstSvg = '';
    let typstCss = '';

    if (route.lab === 'content') {
      const typstHtmlFile = path.join(distDir, 'assets', 'typst-hybrid.html');
      compileTypstHtml({
        source: path.join(typstDir, 'hybrid.typ'),
        output: typstHtmlFile,
        root: demoDir,
        fontPath: resourcesDir,
      });
      const extracted = extractTypstHtml(fs.readFileSync(typstHtmlFile, 'utf8'), {
        blockId: 'typst-hybrid',
      });
      typstCss = extracted.css;

      const markdownSource = fs.readFileSync(path.join(blocksDir, 'content-demo.md'), 'utf8');
      const markdown = renderMarkdown(markdownSource);
      const markdownBlock = renderContentBlock({
        id: 'markdown-content-block',
        backend: 'markdown',
        title: 'Markdown 内容块',
        meta: 'CommonMark → HTML · 与 Typst 块并列，不混排',
        html: `<div class="markdown-flow">${markdown.html}</div>`,
      });
      const typstBlock = renderContentBlock({
        id: 'typst-content-block',
        backend: 'typst',
        title: 'Typst 内容块',
        meta: '语义 HTML + MathML + html.frame 内嵌 SVG',
        html: extracted.html,
      });
      body = `${markdownBlock}\n${typstBlock}`;
    } else {
      const markdown = renderMarkdown(route.raw);
      body = markdown.html;
    }

    if (route.typst) {
      const source = path.join(typstDir, route.typst);
      if (!fs.existsSync(source)) {
        throw new Error(`Route ${route.path} references missing Typst source: ${source}`);
      }
      const slug = route.path.replace(/^\//, '').replaceAll('/', '-');
      const svgFile = path.join(distDir, 'assets', `typst-${slug}.svg`);
      compileTypst({
        source,
        output: svgFile,
        root: demoDir,
        fontPath: resourcesDir,
      });
      const normalized = normalizeSvg(fs.readFileSync(svgFile, 'utf8'), {
        title: `${route.title} · Typst canvas`,
      });
      fs.writeFileSync(svgFile, normalized);
      typstSvg = `<img src="/assets/typst-${slug}.svg" alt="${escapeHtml(`${route.title} · Typst canvas`)}" loading="lazy" decoding="async">`;
    }

    const page = renderPage({ route, routes, byPath, roots, body, typstSvg, typstCss });
    built.push(writePage(route, page));
  }

  const notFoundRoute = {
    path: '/404',
    title: '页面不存在',
    summary: '这个路径没有对应的静态页面。',
    kind: '错误',
    parent: null,
    parentTitle: null,
    depth: 1,
    order: 999,
    siblings: roots.map((route) => route.path),
    children: [],
  };
  const notFoundBody = '<p>URL 没有匹配到路由。回到入口页，或检查路径层级。</p><p><a href="/index" data-nav>返回 /index</a></p>';
  fs.writeFileSync(
    path.join(distDir, '404.html'),
    renderPage({
      route: notFoundRoute,
      routes,
      byPath,
      roots,
      body: notFoundBody,
      typstSvg: '',
    }),
  );

  return { routes, built };
}

try {
  const { routes, built } = build();
  console.log(`Built ${built.length} routes into ${distDir}`);
  for (const route of routes) {
    console.log(`  ${route.path.padEnd(22)} depth=${route.depth} parent=${route.parent ?? '-'} siblings=${route.siblings.join(', ')}`);
  }
} catch (error) {
  console.error(error.stack || error.message);
  process.exitCode = 1;
}
