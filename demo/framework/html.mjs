import { escapeHtml } from './markdown.mjs';

const SITE = 'Kasignetes demo';

function jsonForScript(value) {
  return JSON.stringify(value ?? null).replaceAll('<', '\\u003c');
}

function navMarkup(route, byPath) {
  const tabs = route.siblings
    .map((path) => {
      const item = byPath.get(path);
      if (!item) return '';
      const active = path === route.path ? ' aria-current="page"' : '';
      return `<a class="tab" data-nav href="${escapeHtml(path)}"${active}>${escapeHtml(item.title)}</a>`;
    })
    .join('');

  const back = route.parent
    ? `<a class="back" data-nav data-back href="${escapeHtml(route.parent)}" title="返回上级">← ${escapeHtml(route.parentTitle)}</a>`
    : '';

  return `<nav class="tabs" aria-label="同级页面">${tabs}</nav>${back}`;
}

function entriesMarkup(route) {
  if (!route.children.length) return '';

  const cards = route.children
    .map((child) => {
      return `<a class="entry" data-nav href="${escapeHtml(child.path)}">
        <span class="entry-kicker">${escapeHtml(child.kind)} · ${child.depth} 级</span>
        <strong>${escapeHtml(child.title)}</strong>
        <span class="entry-summary">${escapeHtml(child.summary)}</span>
        <span class="entry-path">${escapeHtml(child.path)}</span>
        <span class="entry-arrow" aria-hidden="true">进入 →</span>
      </a>`;
    })
    .join('');

  return `<section class="entries" aria-label="下一级入口">
    <p class="section-label">入口 · 点击后 URL 增长一级</p>
    <div class="entry-grid">${cards}</div>
  </section>`;
}

function axisMarkup(route, roots) {
  const links = roots
    .map((item) => {
      const active = item.path === route.path ? ' aria-current="page"' : '';
      return `<a class="axis-node" data-nav href="${escapeHtml(item.path)}"${active}>
        <span class="axis-dot" aria-hidden="true"></span>
        <span>${escapeHtml(item.title)}</span>
        <span class="axis-path">${escapeHtml(item.path)}</span>
      </a>`;
    })
    .join('');

  return `<nav class="axis" aria-label="根级页面">
    <span class="axis-label">逻辑轴</span>
    <div class="axis-line" aria-hidden="true"></div>
    <div class="axis-nodes">${links}</div>
  </nav>`;
}

function metaPanel(route, byPath) {
  const siblings = route.siblings
    .map((path) => byPath.get(path)?.title ?? path)
    .join(' / ');
  const parent = route.parent
    ? `${escapeHtml(route.parentTitle)} <code>${escapeHtml(route.parent)}</code>`
    : '无（根级）';

  return `<aside class="meta-panel" aria-label="当前路由">
    <p class="meta-title">路由状态</p>
    <dl>
      <div><dt>当前</dt><dd><code>${escapeHtml(route.path)}</code></dd></div>
      <div><dt>深度</dt><dd>${route.depth}</dd></div>
      <div><dt>上级</dt><dd>${parent}</dd></div>
      <div><dt>同级</dt><dd>${escapeHtml(siblings)}</dd></div>
    </dl>
    <p class="meta-note">横滑只改最后一级；纵滑不改 URL；入口点击增加一级。</p>
  </aside>`;
}

function typstFigure(svg) {
  if (!svg) return '';
  return `<figure class="typst-figure">
    ${svg}
    <figcaption>Typst 0.15.1 → SVG canvas · 字体来自 resources</figcaption>
  </figure>`;
}

function renderCanvasShell(route) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(route.title)} · ${SITE}</title>
  <meta name="description" content="${escapeHtml(route.summary)}">
  <link rel="icon" href="/favicon.ico">
  <link rel="stylesheet" href="/assets/style.css">
  <link rel="stylesheet" href="/assets/ui.css">
  <script>
    (() => {
      try {
        const saved = localStorage.getItem('kasi-theme');
        const theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.dataset.theme = theme;
      } catch (_) {
        document.documentElement.dataset.theme = 'light';
      }
    })();
  </script>
</head>
<body class="lab-canvas-body" data-path="${escapeHtml(route.path)}">
  <a class="skip-link" href="#canvas-lab">跳到画布实验室</a>
  <div id="canvas-lab"></div>
  <noscript><p class="lab-canvas-fallback">画布实验室需要 JavaScript 才能挂载 RootCanvas。</p></noscript>
  <script type="module" src="/assets/ui/lab-canvas.js"></script>
</body>
</html>`;
}

export function renderPage({ route, routes, byPath, roots, body, typstSvg, typstCss = '' }) {
  if (route.lab === 'canvas') return renderCanvasShell(route);

  const navData = {
    routes: routes.map((item) => ({
      path: item.path,
      title: item.title,
      parent: item.parent,
      parentTitle: item.parentTitle,
      depth: item.depth,
      kind: item.kind,
      order: item.order,
      siblings: item.siblings,
      children: item.children.map((child) => child.path),
    })),
  };

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(route.title)} · ${SITE}</title>
  <meta name="description" content="${escapeHtml(route.summary)}">
  <link rel="icon" href="/favicon.ico">
  <link rel="stylesheet" href="/assets/style.css">
  <link rel="stylesheet" href="/assets/ui.css">
  ${typstCss ? `<style id="typst-math-css">${typstCss}</style>` : ''}
  <script>
    (() => {
      try {
        const saved = localStorage.getItem('kasi-theme');
        const theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.dataset.theme = theme;
      } catch (_) {
        document.documentElement.dataset.theme = 'light';
      }
    })();
  </script>
</head>
<body data-path="${escapeHtml(route.path)}">
  <a class="skip-link" href="#page">跳到正文</a>
  <div class="progress" id="progress" aria-hidden="true"></div>

  <header class="topbar">
    <a class="brand" data-nav href="/index" aria-label="返回首页">
      <img src="/assets/lyre.svg" alt="" width="34" height="34">
      <span>Kasignetes</span>
    </a>
    <div class="nav-slot" id="nav-slot">${navMarkup(route, byPath)}</div>
    <button class="icon-button" id="theme-toggle" type="button" aria-label="切换明暗主题">
      <svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      <svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>
    </button>
  </header>

  <main id="panorama">
    <div id="page" data-path="${escapeHtml(route.path)}" data-depth="${route.depth}" tabindex="-1">
      <div class="page-inner">
        <header class="page-head">
          <p class="eyebrow">${escapeHtml(route.kind)} · depth ${route.depth}</p>
          <h1>${escapeHtml(route.title)}</h1>
          <p class="summary">${escapeHtml(route.summary)}</p>
        </header>

        ${route.lab === 'content'
          ? `<div id="content-lab" class="lab-mount">${body}</div>`
          : `<div class="content-grid">
          <div class="prose">${body}</div>
          ${metaPanel(route, byPath)}
        </div>
        ${route.lab === 'widgets' ? '<div id="widget-lab" class="lab-mount" data-lab="widgets"></div>' : ''}`}

        ${typstFigure(typstSvg)}
        ${entriesMarkup(route)}
        ${axisMarkup(route, roots)}

        <footer class="page-foot">
          <span>URL 深度 ${route.depth} · <code>${escapeHtml(route.path)}</code></span>
          <span>纵滑不改 URL · <kbd>Alt</kbd> + <kbd>←</kbd>/<kbd>→</kbd> 横滑</span>
        </footer>
      </div>
    </div>
  </main>

  <p class="sr-only" id="live" aria-live="polite"></p>

  <script>window.__NAV__ = ${jsonForScript(navData)};</script>
  <script>window.__ROUTE__ = ${jsonForScript(navData.routes.find((item) => item.path === route.path) ?? { path: route.path, title: route.title, parent: route.parent, depth: route.depth, kind: route.kind, siblings: route.siblings, children: [] })};</script>
  ${route.lab === 'widgets' ? '<script type="module" src="/assets/ui/lab-widgets.js"></script>' : ''}
  ${route.lab === 'content' ? '<script type="module" src="/assets/ui/lab-content.js"></script>' : ''}
  <script src="/assets/app.js" defer></script>
</body>
</html>`;
}
