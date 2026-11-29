import { ContentProviderRegistry, type ContentProvider } from './scene-node.ts';

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char] ?? char));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/**
 * Content host 的默认实现只认识 text/heading/html。
 * Markdown、Typst、Astro 等都是同一接口的 provider，由具体框架注册；base 不依赖它们。
 */
export const textProvider: ContentProvider = {
  id: 'text',
  render({ node }) {
    const body = asRecord(node.body);
    const tag = body.as === 'span' ? 'span' : body.as === 'div' ? 'div' : 'p';
    const cls = body.className ? ` ${escapeHtml(body.className)}` : '';
    return `<${tag} class="p-content p-text${cls}">${escapeHtml(body.text)}</${tag}>`;
  },
};

export const headingProvider: ContentProvider = {
  id: 'heading',
  render({ node }) {
    const body = asRecord(node.body);
    const level = Math.max(1, Math.min(6, Number(body.level ?? 1)));
    const kicker = body.kicker
      ? `<p class="p-heading-kicker">${escapeHtml(body.kicker)}</p>`
      : '';
    return `<header class="p-content p-heading p-heading-${level}">${kicker}<h${level}>${escapeHtml(body.text)}</h${level}></header>`;
  },
};

export const htmlProvider: ContentProvider = {
  id: 'html',
  render({ node }) {
    const body = asRecord(node.body);
    const trust = body.trusted !== false;
    if (!trust) {
      return `<div class="p-content p-html">${escapeHtml(body.html)}</div>`;
    }
    // trusted HTML 是显式逃生口；调用方负责消毒。Typst/Markdown adapter 应在这里产出已消毒内容。
    return `<div class="p-content p-html">${String(body.html ?? '')}</div>`;
  },
};

export function createDefaultProviders(): ContentProviderRegistry {
  const registry = new ContentProviderRegistry();
  registry.register(textProvider);
  registry.register(headingProvider);
  registry.register(htmlProvider);
  return registry;
}
