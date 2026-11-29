import {
  createDefaultProviders,
  type ContentProviderRegistry,
  type ContentProvider,
} from '../../../packages/base/src/index.ts';

function block(html: string, kind: string): string {
  return `<section class="p-content-block p-content-block--${kind}" data-l2-block="${kind}"><div class="p-content-block-body">${html}</div></section>`;
}

export const markdownProvider: ContentProvider = {
  id: 'markdown',
  render({ node }) {
    const body = node.body as { html?: string } | undefined;
    return block(String(body?.html ?? ''), 'markdown');
  },
};

export const typstProvider: ContentProvider = {
  id: 'typst',
  render({ node }) {
    const body = node.body as { html?: string } | undefined;
    return block(String(body?.html ?? ''), 'typst');
  },
};

/** Astro/外部 content host 的桥接占位：具体实现未来提供 resolved HTML/slot。 */
export const astroBridgeProvider: ContentProvider = {
  id: 'astro',
  render({ node }) {
    const body = node.body as { html?: string } | undefined;
    return block(body?.html ?? '<p class="p-provider-placeholder">Astro content bridge placeholder</p>', 'astro');
  },
};

export function createL2Providers(): ContentProviderRegistry {
  const registry = createDefaultProviders();
  registry.register(markdownProvider);
  registry.register(typstProvider);
  registry.register(astroBridgeProvider);
  return registry;
}
