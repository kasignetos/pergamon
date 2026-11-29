import {
  button,
  container,
  content,
  grid,
  heading,
  htmlContent,
  layer,
  link,
  root,
  route,
  row,
  site,
  switchControl,
  text,
  type IRChildNode,
  type IRControlNode,
  type IRContainerCanvas,
  type IRRoute,
  type IRSite,
} from '../../../packages/base/src/index.ts';

export const L1_BASE = '/l1';

interface NavItem {
  path: string;
  label: string;
}

const ROOT_NAV: NavItem[] = [
  { path: `${L1_BASE}/index`, label: 'Index' },
  { path: `${L1_BASE}/menu`, label: 'Menu' },
  { path: `${L1_BASE}/about`, label: 'About' },
];

const ROUTE_PATHS = [
  `${L1_BASE}/index`,
  `${L1_BASE}/menu`,
  `${L1_BASE}/about`,
  `${L1_BASE}/index/hello`,
];

function slug(path: string): string {
  return path.replace(`${L1_BASE}/`, '').replaceAll('/', '-') || 'index';
}

function id(path: string, suffix: string): string {
  return `l1-${slug(path)}-${suffix}`;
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

function navCanvas(path: string, activePath: string): IRContainerCanvas {
  const activeRoot = ROOT_NAV.find((item) => activePath === item.path || activePath.startsWith(`${item.path}/`))?.path ?? activePath;
  const children: IRChildNode[] = [
    link({
      id: id(path, 'brand'),
      href: `${L1_BASE}/index`,
      label: 'Kasignetes',
      variant: 'nav',
      active: activeRoot === `${L1_BASE}/index`,
      aria: { label: 'Kasignetes' },
    }),
    ...ROOT_NAV.map((item) => navLink(path, item, item.path === activeRoot)),
  ];
  if (activePath.startsWith(`${L1_BASE}/index/`) && activePath !== `${L1_BASE}/index`) {
    children.push(link({
      id: id(path, 'back'),
      href: `${L1_BASE}/index`,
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
    ],
  });
}

interface Tile {
  label: string;
  href: string;
  kicker: string;
  text: string;
  tone?: string;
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

function contentFor(path: string, title: string, lede: string, children: IRChildNode[]): IRContainerCanvas {
  const stack: IRChildNode[] = [
    heading({
      id: id(path, 'title'),
      text: title,
      kicker: `L1 · ${path}`,
      level: 1,
    }),
    text({ id: id(path, 'lede'), text: lede }),
    ...children,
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
  html?: string;
  back?: boolean;
}

function page(options: PageOptions): IRRoute {
  const { path } = options;
  const contentChildren: IRChildNode[] = [];
  if (options.tiles?.length) contentChildren.push(tilesCanvas(path, options.tiles));
  if (options.entry) {
    contentChildren.push(link({
      id: id(path, 'entry'),
      href: options.entry.href,
      label: options.entry.label,
      kicker: options.entry.kicker,
      text: options.entry.text,
      meta: options.entry.href,
      variant: 'entry',
    }));
  }
  if (options.html) {
    contentChildren.push(htmlContent({
      id: id(path, 'body'),
      html: options.html,
      position: undefined,
    }));
  }

  const rootNode = root({
    id: id(path, 'root'),
    canvas: container({
      id: id(path, 'shell'),
      position: { size: { minHeight: '100vh' } },
      layers: [
        layer({
          id: id(path, 'content-layer'),
          layout: { type: 'column' },
          children: [contentFor(path, options.title, options.lede, contentChildren)],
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

export function buildL1Site(): IRSite {
  const routes: IRRoute[] = [
    page({
      path: `${L1_BASE}/index`,
      title: 'Index',
      lede: 'L1 骨架：三原语、根控件、容器/图层/锚点、消息与静态导出。',
      tiles: [
        { label: '目录', href: `${L1_BASE}/menu`, kicker: 'PANORAMA', text: '横滑或点击进入同级页面。' },
        { label: '关于', href: `${L1_BASE}/about`, kicker: 'META', text: '基础框架与具体实现的分层。' },
        { label: '文章入口', href: `${L1_BASE}/index/hello`, kicker: 'ENTRY', text: '点击入口 bar，URL 增长一级。' },
      ],
      entry: {
        label: '点击文章入口 bar',
        href: `${L1_BASE}/index/hello`,
        kicker: 'ENTRY · CONTROL',
        text: 'LinkControl 发出 navigate 动作；根控件只处理空白画布手势。',
      },
      html: '<h2>三原语，不是三层嵌套</h2><p>控件接收并产生动作，内容只传达语义，画布提供空间。L1 只实现骨架，Markdown/Typst 留给内容适配器。</p><ul><li>根是 <code>RootControl</code>，它拥有根画布。</li><li>图层内元素按插入顺序绘制，不建立 z-index。</li><li>高级 <code>row/column/grid</code> 是布局扩展，不在原语核心。</li></ul>',
    }),
    page({
      path: `${L1_BASE}/menu`,
      title: 'Menu',
      lede: '目录页：同一套导航、画布与控件。',
      tiles: [
        { label: '入口', href: `${L1_BASE}/index`, kicker: 'ROOT', text: '回到 L1 入口。' },
        { label: '关于', href: `${L1_BASE}/about`, kicker: 'ROOT', text: '继续横滑到关于页。' },
        { label: '文章', href: `${L1_BASE}/index/hello`, kicker: 'CHILD', text: '入口点击增长 URL 级数。' },
      ],
      html: '<h2>同层顺序</h2><p>同一图层的元素按插入顺序绘制；L1 不引入额外 z-index。</p>',
    }),
    page({
      path: `${L1_BASE}/about`,
      title: 'About',
      lede: 'L1 是基础框架的走通骨架，不是最终视觉稿。',
      html: '<h2>两层框架</h2><p>基础框架负责三原语、布局、消息、作用域、渲染与导出；具体博客框架负责导航、内容适配器、主题和路由。L1 的 demo 是后者的第一版。</p><h3>内容宿主桥接</h3><p><code>ContentProvider</code> 是唯一内容入口；Markdown、Typst、Astro 都通过 provider 注册，不进入原语核心。</p>',
    }),
    page({
      path: `${L1_BASE}/index/hello`,
      title: 'Hello',
      lede: '这是 index 的子级；返回上级使用真实链接/动作。',
      html: '<h2>文章内容</h2><p>L1 的内容仍是 HTML provider；Markdown/Typst provider 在 L2 接入。手势、点击和选字的仲裁逻辑已经独立于内容后端。</p>',
    }),
  ];

  return site({
    id: 'l1-site',
    title: 'Kasignetes L1',
    theme: 'dark',
    routes,
  });
}

export const L1_ROUTE_PATHS = ROUTE_PATHS;
export const L1_ROOT_NAV = ROOT_NAV;
