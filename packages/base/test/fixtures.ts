import {
  container,
  content,
  layer,
  link,
  root,
  route,
  site,
  type IRSite,
} from '../src/index.ts';

export interface TinySiteOptions {
  duplicateId?: boolean;
}

export function buildTinySite(options: TinySiteOptions = {}): IRSite {
  const tileId = 'tile-a';
  const tileBId = options.duplicateId ? 'tile-a' : 'tile-b';
  const rootNode = root({
    id: 'root-tiny',
    canvas: container({
      id: 'canvas-tiny',
      position: { size: { minHeight: '100vh' } },
      layers: [
        layer({
          id: 'layer-content',
          layout: { type: 'column', gap: 12 },
          children: [
            content({ id: 'heading-content', provider: 'heading', body: { text: 'Tiny', level: 1 } }),
            link({ id: tileId, href: '/child', label: 'A', variant: 'tile' }),
            link({ id: tileBId, href: '/other', label: 'B', variant: 'tile' }),
            content({ id: 'bridge-content', provider: 'bridge', body: 'ok' }),
          ],
        }),
      ],
    }),
  });
  return site({
    id: 'tiny-site',
    title: 'Tiny',
    theme: 'dark',
    routes: [route({ path: '/tiny', title: 'Tiny', root: rootNode })],
  });
}
