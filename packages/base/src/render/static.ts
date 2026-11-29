import type { IRSite, IRRoute } from '../ir.ts';
import type { Scene } from '../scene-node.ts';
import { renderSceneMarkup } from './markup.ts';

export interface StaticPageOptions {
  site: IRSite;
  route: IRRoute;
  stylesheet: string;
  script: string;
  initialState?: Record<string, unknown>;
  lang?: string;
  head?: string;
}

export function renderStaticPage(scene: Scene, options: StaticPageOptions): string {
  const rootMarkup = renderSceneMarkup(scene);
  const manifest = jsonForScript(options.site);
  const initial = jsonForScript(options.initialState ?? {});
  const description = options.route.description ?? options.site.title;
  return `<!doctype html>
<html lang="${escapeAttr(options.lang ?? 'zh-CN')}" data-theme="${escapeAttr(options.site.theme)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(options.route.title)} · ${escapeHtml(options.site.title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <link rel="stylesheet" href="${escapeAttr(options.stylesheet)}">
  ${options.head ?? ''}
</head>
<body>
  <div id="app">${rootMarkup}</div>
  <script>window.__SITE_IR__ = ${manifest}; window.__INITIAL_STATE__ = ${initial};</script>
  <script type="module" src="${escapeAttr(options.script)}"></script>
</body>
</html>
`;
}

export function renderStaticFragment(scene: Scene): string {
  return renderSceneMarkup(scene);
}

export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] ?? char));
}

function escapeAttr(value: unknown): string {
  return escapeHtml(value).replace(/`/g, '&#96;');
}
