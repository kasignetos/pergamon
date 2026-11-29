import {
  container,
  content,
  createDefaultProviders,
  createScene,
  heading,
  htmlContent,
  layer,
  link,
  root,
  route,
  site,
  text,
  type ContentProviderRegistry,
  type IRRoute,
  type IRSite,
  type RouterPort,
} from '../../../../packages/base/src/index.ts';
import { renderSceneMarkup } from '../../../../packages/base/src/render/markup.ts';

export interface AstroEntryLike {
  id: string;
  data: { title: string; description?: string };
  rendered?: { html: string };
  body?: string;
}

export const ASTRO_ROUTE = '/astro/hello';

/** Astro 宿主路由的 RouterPort 适配：链接仍是原生 Astro 导航。 */
export const astroRouterPort: RouterPort = {
  current: () => location.pathname,
  navigate: (path: string) => { window.location.assign(path); },
  subscribe: () => () => {},
};

export function createAstroProviders(): ContentProviderRegistry {
  const registry = createDefaultProviders();
  registry.register({
    id: 'astro',
    render({ node }) {
      const body = node.body as { html?: string } | undefined;
      return `<section class="p-content-block p-content-block--astro" data-astro-entry><div class="p-content-block-body">${String(body?.html ?? '')}</div></section>`;
    },
  });
  return registry;
}

export function buildAstroPage(entry: AstroEntryLike): {
  site: IRSite;
  route: IRRoute;
  rootMarkup: string;
} {
  const routeNode = route({
    path: ASTRO_ROUTE,
    title: entry.data.title,
    description: entry.data.description,
    root: root({
      id: 'astro-root',
      canvas: container({
        id: 'astro-shell',
        position: { size: { minHeight: '100vh' } },
        layers: [
          layer({
            id: 'astro-content-layer',
            layout: { type: 'column' },
            children: [
              container({
                id: 'astro-content',
                layers: [
                  layer({
                    id: 'astro-content-flow',
                    layout: { type: 'column', gap: 24 },
                    children: [
                      heading({ id: 'astro-title', text: entry.data.title, kicker: 'ASTRO · CONTENT COLLECTION', level: 1 }),
                      text({ id: 'astro-description', text: entry.data.description ?? 'Astro entry rendered through the base ContentProvider.' }),
                      content({
                        id: 'astro-entry',
                        provider: 'astro',
                        body: { html: entry.rendered?.html ?? '<p>No rendered HTML.</p>' },
                      }),
                      link({ id: 'astro-home', href: '/astro/', label: '← Astro home', variant: 'nav', actions: [] }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    }),
  });
  const astroSite = site({
    id: 'astro-l3-site',
    title: 'Kasignetes Astro Adapter',
    theme: 'dark',
    routes: [routeNode],
  });
  const scene = createScene(astroSite, routeNode, { providers: createAstroProviders() });
  const rootMarkup = renderSceneMarkup(scene);
  scene.dispose();
  return { site: astroSite, route: routeNode, rootMarkup };
}
