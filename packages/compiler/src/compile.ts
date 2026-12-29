import {
  container,
  content,
  heading,
  layer,
  link,
  route,
  site,
  text,
  resolveMotionSpec,
  type IRChildNode,
  type IRContainerCanvas,
  type IRNode,
  type IRRoute,
  type IRSite,
} from '../../base/src/index.ts';
import type { PergamonConfig } from '../../config/src/types.ts';
import { createDefaultRegistry } from './elements.ts';
import {
  layoutToPosition,
  normalizeLifecycle,
  normalizeScope,
  type ElementRegistry,
} from './registry.ts';
import type {
  CompilePergamonOptions,
  CompiledPergamon,
  CompileSources,
  ElementBuildContext,
  ElementRegistryLike,
} from './types.ts';

function slug(routePath: string): string {
  return routePath.replace(/^\/+|\/+$/g, '').replaceAll('/', '-') || 'root';
}

function createContext(
  routePath: string,
  pageId: string,
  sources: CompileSources,
  registry: ElementRegistryLike,
): ElementBuildContext {
  const prefix = `pergamon-${slug(routePath)}`;
  let counter = 0;
  return {
    routePath,
    pageId,
    sources,
    registry: registry as ElementRegistry,
    path: `pages.${pageId}`,
    nextId: (name: string) => `${prefix}-${name}-${counter++}`,
  };
}

function navLink(routePath: string, target: string, config: PergamonConfig, prefix: string, currentRoute: string): IRChildNode {
  const page = config.pages[target];
  return link({
    id: `${prefix}-nav-${slug(routePath)}-${slug(target)}`,
    href: routePath,
    label: page?.nav ?? page?.title ?? target,
    variant: 'nav',
    active: routePath === currentRoute,
    actions: [],
  });
}

function blockChildren(page: PergamonConfig['pages'][string], pageId: string, context: ElementBuildContext): IRChildNode[] {
  const children: IRChildNode[] = [
    heading({
      id: context.nextId('title'),
      text: page.title,
      kicker: `PERGAMON · ${context.routePath}`,
      level: 1,
    }),
  ];
  if (page.description) children.push(text({ id: context.nextId('description'), text: page.description }));
  for (const [index, block] of (page.blocks ?? []).entries()) {
    const source = context.sources[block.content];
    if (!source) throw new Error(`${context.path}.blocks[${index}].content: compiled source "${block.content}" not found`);
    const node = content({
      id: context.nextId('block'),
      provider: source.provider,
      body: { html: source.html },
    });
    if (block.scope !== undefined) node.scope = normalizeScope(block.scope);
    if (block.lifecycle !== undefined) node.lifecycle = normalizeLifecycle(block.lifecycle);
    node.position = layoutToPosition(block.layout);
    if (block.motion) node.motion = resolveMotionSpec(block.motion);
    node.meta = { ...(node.meta ?? {}), configPath: `${context.path}.blocks[${index}]`, source: block.content };
    children.push(node);
  }
  return children;
}

function elementChildren(page: PergamonConfig['pages'][string], pageId: string, context: ElementBuildContext): IRChildNode[] {
  if (!Array.isArray(page.elements)) throw new Error(`${context.path}.elements: array required`);
  const built = context.registry.buildAll(page.elements, {
    ...context,
    path: `${context.path}.elements`,
  });
  for (const node of built) {
    if (node.kind === 'canvas' && node.role === 'layer') {
      throw new Error(`${context.path}.elements: layer canvases must be nested inside a container`);
    }
  }
  return built as IRChildNode[];
}

function buildPage(
  config: PergamonConfig,
  routePath: string,
  pageId: string,
  options: CompilePergamonOptions,
  registry: ElementRegistryLike,
): IRRoute {
  const page = config.pages[pageId];
  if (!page) throw new Error(`route "${routePath}" references missing page "${pageId}"`);
  const context = createContext(routePath, pageId, options.sources, registry);
  const body = Array.isArray(page.elements)
    ? elementChildren(page, pageId, context)
    : blockChildren(page, pageId, context);
  const prefix = `pergamon-${slug(routePath)}`;

  const contentLayer = layer({
    id: `${prefix}-content-layer`,
    layout: { type: 'column' },
    children: [
      container({
        id: `${prefix}-content`,
        layers: [layer({
          id: `${prefix}-content-flow`,
          layout: { type: 'column', gap: 24 },
          children: body,
        })],
      }),
    ],
  });

  const navLayer = layer({
    id: `${prefix}-nav-layer`,
    children: [container({
      id: `${prefix}-nav`,
      layers: [layer({
        id: `${prefix}-nav-row`,
        layout: { type: 'row', gap: 10, align: 'center' },
        children: Object.keys(config.routes).map((routePathKey) => navLink(routePathKey, config.routes[routePathKey], config, prefix, routePath)),
      })],
    })],
  });

  const canvas = container({
    id: `${prefix}-shell`,
    position: { size: { minHeight: '100vh' } },
    layers: [contentLayer, navLayer],
  });

  return route({
    path: routePath,
    title: page.title,
    description: page.description,
    motion: resolveMotionSpec(page.motion),
    root: {
      kind: 'control',
      type: 'root',
      id: `${prefix}-root`,
      canvas,
    },
  });
}

export function compilePergamonSite(
  config: PergamonConfig,
  options: CompilePergamonOptions,
): CompiledPergamon {
  const registry = options.registry ?? createDefaultRegistry();
  const routes: IRRoute[] = Object.entries(config.routes).map(([routePath, pageId]) =>
    buildPage(config, routePath, pageId, options, registry));
  const compiledSite: IRSite = site({
    id: 'pergamon-site',
    title: config.site.title,
    theme: typeof config.theme === 'object' && config.theme && 'id' in config.theme
      ? String((config.theme as Record<string, unknown>).id)
      : 'dark',
    motion: resolveMotionSpec(config.motion),
    routes,
    meta: {
      ...(options.meta ?? {}),
      configVersion: config.pergamon,
      language: config.site.lang,
      baseUrl: config.site.baseUrl,
    },
  });
  return {
    site: compiledSite,
    nodes: routes.flatMap((item) => [item.root]),
  };
}
