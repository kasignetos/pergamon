import {
  button,
  checkboxControl,
  container,
  grid,
  hamburgerControl,
  heading,
  layer,
  link,
  root,
  route,
  row,
  site,
  sliderControl,
  switchControl,
  text,
  type IRChildNode,
  type IRControlNode,
  type IRContainerCanvas,
  type IRRoute,
  type IRSite,
} from '../../../packages/base/src/index.ts';

export const L3_BASE = '/l3';

export interface L3Content {
  markdown: {
    index: string;
    menu: string;
    about: string;
    hello: string;
    gallery: string;
  };
  typst: {
    html: string;
    css: string;
  };
}

export const EMPTY_L3_CONTENT: L3Content = {
  markdown: {
    index: '<h2>L3</h2><p>Markdown provider placeholder.</p>',
    menu: '<h2>Menu</h2><p>Markdown provider placeholder.</p>',
    about: '<h2>About</h2><p>Markdown provider placeholder.</p>',
    hello: '<h2>Hello</h2><p>Markdown provider placeholder.</p>',
    gallery: '<h2>Gallery</h2><p>Markdown provider placeholder.</p>',
  },
  typst: { html: '<p>Typst provider placeholder.</p>', css: '' },
};

interface NavItem {
  path: string;
  label: string;
}

const ROOT_NAV: NavItem[] = [
  { path: `${L3_BASE}/index`, label: 'Index' },
  { path: `${L3_BASE}/menu`, label: 'Menu' },
  { path: `${L3_BASE}/about`, label: 'About' },
  { path: `${L3_BASE}/gallery`, label: 'Gallery' },
];

const ROUTE_PATHS = [
  `${L3_BASE}/index`,
  `${L3_BASE}/menu`,
  `${L3_BASE}/about`,
  `${L3_BASE}/gallery`,
  `${L3_BASE}/index/hello`,
];

function slug(path: string): string {
  return path.replace(`${L3_BASE}/`, '').replaceAll('/', '-') || 'index';
}

function id(path: string, suffix: string): string {
  return `l3-${slug(path)}-${suffix}`;
}

function navLink(path: string, item: NavItem, active: boolean): IRControlNode {
  return link({
    id: id(path, `nav-${slug(item.path)}`),
    href: item.path,
    label: item.label,
    variant: 'nav',
    active,
    aria: { label: item.label },
  });
}

function drawerCanvas(path: string, activePath: string): IRContainerCanvas {
  return container({
    id: id(path, 'drawer'),
    position: { size: { width: '100%' } },
    layers: [
      layer({
        id: id(path, 'drawer-flow'),
        layout: { type: 'column', gap: 4 },
        children: [
          ...ROOT_NAV.map((item) => link({
            id: id(path, `drawer-${slug(item.path)}`),
            href: item.path,
            label: item.label,
            variant: 'drawer',
            active: item.path === activePath,
          })),
          link({
            id: id(path, 'drawer-close'),
            href: '#close',
            label: '关闭',
            variant: 'drawer',
            actions: [{ activity: 'activate', action: 'toggleMenu', params: { close: true } }],
          }),
        ],
      }),
    ],
  });
}

function navCanvas(path: string, activePath: string): IRContainerCanvas {
  const activeRoot = ROOT_NAV.find((item) => activePath === item.path || activePath.startsWith(`${item.path}/`))?.path ?? activePath;
  const children: IRChildNode[] = [
    link({
      id: id(path, 'brand'),
      href: `${L3_BASE}/index`,
      label: 'Kasignetes',
      variant: 'nav',
      active: activeRoot === `${L3_BASE}/index`,
      aria: { label: 'Kasignetes' },
    }),
    ...ROOT_NAV.map((item) => navLink(path, item, item.path === activeRoot)),
    hamburgerControl({
      id: id(path, 'hamburger'),
      label: '打开导航',
      open: false,
      actions: [{ activity: 'toggle', action: 'toggleMenu' }],
    }),
  ];
  if (activePath.startsWith(`${L3_BASE}/index/`) && activePath !== `${L3_BASE}/index`) {
    children.splice(1, 0, link({
      id: id(path, 'back'),
      href: `${L3_BASE}/index`,
      label: '← Index',
      variant: 'nav',
      aria: { label: '返回 Index' },
    }));
  }
  return container({
    id: id(path, 'nav'),
    layers: [
      layer({
        id: id(path, 'nav-row'),
        layout: row({ gap: 10, align: 'center' }),
        children,
      }),
      layer({
        id: id(path, 'nav-drawer-layer'),
        children: [drawerCanvas(path, activeRoot)],
      }),
    ],
  });
}

interface Tile {
  label: string;
  href: string;
  kicker: string;
  text: string;
}

function tilesCanvas(path: string, tiles: Tile[]): IRContainerCanvas {
  return container({
    id: id(path, 'tiles'),
    layers: [
      layer({
        id: id(path, 'tiles-grid'),
        layout: grid(3, { gap: 12 }),
        children: tiles.map((tile, index) => link({
          id: id(path, `tile-${index}`),
          href: tile.href,
          label: tile.label,
          kicker: tile.kicker,
          text: tile.text,
          meta: tile.href,
          variant: 'tile',
          appearance: { tokens: { tileTone: 'var(--p-accent)' } },
        })),
      }),
    ],
  });
}

function controlsPanel(path: string): IRContainerCanvas {
  return container({
    id: id(path, 'controls'),
    layers: [
      layer({
        id: id(path, 'controls-flow'),
        layout: row({ gap: 20, align: 'center', wrap: true }),
        children: [
          checkboxControl({
            id: id(path, 'compact'),
            label: '紧凑模式',
            checked: false,
            actions: [{ activity: 'change', action: 'toggleCompact' }],
          }),
          sliderControl({
            id: id(path, 'scale'),
            label: '字号',
            value: 100,
            min: 90,
            max: 120,
            step: 5,
            appearance: { tokens: { unit: '%' } },
            actions: [{ activity: 'input', action: 'setTypeScale' }],
          }),
        ],
      }),
    ],
  });
}

function footerCanvas(path: string): IRContainerCanvas {
  return container({
    id: id(path, 'footer'),
    layers: [
      layer({
        id: id(path, 'footer-row'),
        layout: row({ gap: 18, align: 'center', wrap: true }),
        children: [
          switchControl({
            id: id(path, 'theme-switch'),
            label: '暗色主题',
            checked: true,
            actions: [{ activity: 'change', action: 'toggleTheme' }],
          }),
          button({
            id: id(path, 'inspect-button'),
            label: 'Inspector',
            variant: 'ghost',
            actions: [{ activity: 'activate', action: 'toggleInspector' }],
          }),
          button({
            id: id(path, 'top-button'),
            label: '回到顶部',
            variant: 'ghost',
            actions: [{ activity: 'activate', action: 'scrollTop' }],
          }),
        ],
      }),
    ],
  });
}

function providerContent(path: string, kind: 'markdown' | 'typst', html: string): IRChildNode {
  return {
    kind: 'content',
    id: id(path, kind),
    provider: kind,
    body: { html },
  };
}

function contentFor(
  path: string,
  title: string,
  lede: string,
  children: IRChildNode[],
  showControls: boolean,
): IRContainerCanvas {
  const stack: IRChildNode[] = [
    heading({
      id: id(path, 'title'),
      text: title,
      kicker: `L3 · ${path}`,
      level: 1,
    }),
    text({ id: id(path, 'lede'), text: lede }),
    ...children,
    ...(showControls ? [controlsPanel(path)] : []),
    footerCanvas(path),
  ];
  return container({
    id: id(path, 'content'),
    layers: [
      layer({
        id: id(path, 'content-flow'),
        layout: { type: 'column', gap: 24 },
        children: stack,
      }),
    ],
  });
}

interface PageOptions {
  path: string;
  title: string;
  description?: string;
  lede: string;
  tiles?: Tile[];
  entry?: { label: string; href: string; kicker: string; text: string };
  markdown: string;
  typst?: string;
  showControls?: boolean;
}

function page(options: PageOptions): IRRoute {
  const { path } = options;
  const children: IRChildNode[] = [];
  if (options.tiles?.length) children.push(tilesCanvas(path, options.tiles));
  if (options.entry) {
    children.push(link({
      id: id(path, 'entry'),
      href: options.entry.href,
      label: options.entry.label,
      kicker: options.entry.kicker,
      text: options.entry.text,
      meta: options.entry.href,
      variant: 'entry',
    }));
  }
  children.push(providerContent(path, 'markdown', options.markdown));
  if (options.typst) children.push(providerContent(path, 'typst', options.typst));

  const rootNode = root({
    id: id(path, 'root'),
    canvas: container({
      id: id(path, 'shell'),
      position: { size: { minHeight: '100vh' } },
      layers: [
        layer({
          id: id(path, 'content-layer'),
          layout: { type: 'column' },
          children: [contentFor(path, options.title, options.lede, children, Boolean(options.showControls))],
        }),
        layer({
          id: id(path, 'nav-layer'),
          children: [navCanvas(path, path)],
        }),
      ],
    }),
  });

  return route({
    path,
    title: options.title,
    description: options.description,
    root: rootNode,
  });
}

export function buildL3Site(content: L3Content = EMPTY_L3_CONTENT): IRSite {
  const routes: IRRoute[] = [
    page({
      path: `${L3_BASE}/index`,
      title: 'Index',
      lede: 'L3：同构导航、五控件、Markdown/Typst provider、scope/resource 与 Inspector。',
      tiles: [
        { label: '目录', href: `${L3_BASE}/menu`, kicker: 'PANORAMA', text: '同级切换与 URL 规则。' },
        { label: '关于', href: `${L3_BASE}/about`, kicker: 'META', text: '两层框架与内容宿主桥接。' },
        { label: '文章入口', href: `${L3_BASE}/index/hello`, kicker: 'ENTRY', text: '点击入口 bar，URL 增长一级。' },
      ],
      entry: {
        label: '点击文章入口 bar',
        href: `${L3_BASE}/index/hello`,
        kicker: 'ENTRY · CONTROL',
        text: 'LinkControl 发出 navigate 动作；根控件只处理空白画布手势。',
      },
      markdown: content.markdown.index,
      typst: content.typst.html,
      showControls: true,
    }),
    page({
      path: `${L3_BASE}/gallery`,
      title: 'Gallery',
      lede: '所有基础控件、内容 provider 与状态在同一个页面里。',
      markdown: content.markdown.gallery,
      showControls: true,
    }),
    page({
      path: `${L3_BASE}/menu`,
      title: 'Menu',
      lede: '目录页：同一套导航、画布与控件。',
      tiles: [
        { label: '入口', href: `${L3_BASE}/index`, kicker: 'ROOT', text: '回到 L3 入口。' },
        { label: '关于', href: `${L3_BASE}/about`, kicker: 'ROOT', text: '继续横滑到关于页。' },
        { label: '文章', href: `${L3_BASE}/index/hello`, kicker: 'CHILD', text: '入口点击增长 URL 级数。' },
      ],
      markdown: content.markdown.menu,
      showControls: true,
    }),
    page({
      path: `${L3_BASE}/about`,
      title: 'About',
      lede: 'L3 把内容、作用域、控件状态与 Inspector 接到基础框架上。',
      markdown: content.markdown.about,
    }),
    page({
      path: `${L3_BASE}/index/hello`,
      title: 'Hello',
      lede: '这是 index 的子级；返回上级使用真实链接/动作。',
      markdown: content.markdown.hello,
    }),
  ];

  return site({
    id: 'l3-site',
    title: 'Kasignetes L3',
    theme: 'dark',
    meta: { typstCss: content.typst.css },
    routes,
  });
}

export const L3_ROUTE_PATHS = ROUTE_PATHS;
export const L3_ROOT_NAV = ROOT_NAV;
