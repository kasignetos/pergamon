import {
  NavCanvas,
  OutlineCanvas,
  ContentCanvas,
  ToolbarCanvas,
  RootCanvas,
} from './root-canvas.js';
import { Button, Checkbox, Slider, Switch, Hamburger } from './controls.js';

const host = document.querySelector('#canvas-lab');
if (host) init(host);

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function section(id, title, lead) {
  const node = el('section', 'lab-canvas-section');
  node.id = id;
  const heading = el('h2', '', title);
  node.append(heading);
  if (lead) node.append(el('p', '', lead));
  return node;
}

function configRow(label, control) {
  const row = el('div', 'lab-config__row');
  row.append(el('span', '', label), control.element);
  return row;
}

function init(mount) {
  const page = document.createElement('div');
  page.className = 'lab-canvas-page';
  mount.append(page);

  /* ---------- NavCanvas: 固定语义由子类写死 ---------- */
  const nav = new NavCanvas({
    id: 'lab-nav',
    spec: {
      className: 'lab-canvas-nav',
      layout: { minHeight: 72 },
      layers: [{ name: 'nav-base', zIndex: 0, background: 'color-mix(in srgb, var(--paper) 94%, transparent)' }],
    },
  });
  nav.mount(page);

  const navInner = el('div', 'lab-canvas-nav__inner');
  const brand = el('a', 'lab-canvas-nav__brand');
  brand.href = '/menu/lab';
  brand.innerHTML = '<img src="/assets/lyre.svg" alt="" width="30" height="30"><span>Kasignetes · Canvas Lab</span>';
  navInner.append(brand);

  const tabs = el('nav', 'lab-canvas-nav__tabs');
  tabs.setAttribute('aria-label', '实验室页面');
  const tabItems = [
    ['/menu/lab/widgets', '控件'],
    ['/menu/lab/canvas', '画布'],
    ['/menu/lab/content', '内容'],
    ['/menu/lab', '返回实验室'],
  ];
  for (const [href, label] of tabItems) {
    const link = el('a', 'lab-canvas-nav__tab', label);
    link.href = href;
    if (href === '/menu/lab/canvas') link.setAttribute('aria-current', 'page');
    tabs.append(link);
  }
  navInner.append(tabs);

  const actions = el('div', 'lab-canvas-nav__actions');
  const configButton = new Button({ state: { label: '配置', variant: 'ghost' }, appearance: { size: 'sm' } });
  const navBurger = new Hamburger({ state: { label: '工具菜单' } });
  actions.append(configButton.element, navBurger.element);
  navInner.append(actions);
  nav.add(navInner);

  const navDrawer = el('div', 'lab-nav-drawer');
  navDrawer.hidden = true;
  navDrawer.innerHTML = '<a href="/menu/lab/widgets">控件实验室</a><a href="/menu/lab/content">内容实验室</a><a href="/menu/lab">返回实验室</a>';
  nav.add(navDrawer, { mode: 'absolute', x: 0, y: '100%', width: '100%', zIndex: 20 });
  navBurger.on('toggle', (event) => { navDrawer.hidden = !event.open; navBurger.element.setAttribute('aria-controls', 'lab-nav-drawer'); });
  navDrawer.id = 'lab-nav-drawer';

  /* ---------- workspace: RootCanvas 组合原语 ---------- */
  const workspace = new RootCanvas({
    id: 'lab-workspace',
    spec: {
      className: 'lab-canvas-workspace',
      layout: {
        display: 'grid',
        gridTemplateColumns: 'minmax(170px, 220px) minmax(0, 1fr)',
        gap: 'clamp(22px, 4vw, 48px)',
        alignItems: 'start',
        width: 'min(1240px, 100%)',
        margin: '0 auto',
        padding: '34px clamp(16px, 4vw, 48px) 80px',
      },
      variants: [
        { query: '(max-width: 900px)', layout: { gridTemplateColumns: '1fr' } },
      ],
    },
  });
  workspace.mount(page);

  const outline = new OutlineCanvas({
    id: 'lab-outline',
    spec: {
      className: 'lab-canvas-outline',
      stickyTop: 96,
      layers: [{ name: 'outline-texture', zIndex: 0, texture: '/assets/lyre.svg', color: 'var(--accent)', textureOpacity: .035, textureSize: '72px 72px' }],
    },
  });
  outline.add(el('h2', '', '本页原语'));
  const outlineList = el('ol');
  const anchors = [
    ['nav-fixed', '固定导航'],
    ['layers', '图层与位置'],
    ['constraints', '宽高与溢出'],
    ['toolbar-reveal', '底部工具栏'],
  ];
  for (const [id, label] of anchors) {
    const item = el('li');
    const link = el('a', '', label);
    link.href = `#${id}`;
    item.append(link);
    outlineList.append(item);
  }
  outline.add(outlineList);
  workspace.add(outline);

  const content = new ContentCanvas({
    id: 'lab-content',
    spec: {
      className: 'lab-canvas-content',
      layers: [
        { name: 'content-base', zIndex: 0, background: 'color-mix(in srgb, var(--paper) 70%, transparent)' },
        {
          name: 'grid',
          zIndex: 1,
          backgroundImage: 'linear-gradient(to right, color-mix(in srgb, var(--line) 10%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--line) 8%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          opacity: .28,
        },
        { name: 'texture', zIndex: 2, texture: '/assets/lyre.svg', color: 'var(--accent)', textureOpacity: .035, textureSize: '120px 120px', texturePosition: 'right top' },
      ],
    },
  });
  content.setLayout({ maxWidth: '92%' });
  workspace.add(content);

  /* Hero */
  const hero = el('section', 'lab-canvas-section');
  hero.innerHTML = '<p class="eyebrow">ROOTCANVAS LAB · FIXED NAV / STICKY OUTLINE / AFTER-CONTENT TOOLBAR</p><h1>界面原语可以被定制，行为不可以被改坏</h1><p>固定导航、粘性大纲、内容画布、底部工具栏都由 RootCanvas 派生。图层、位置、宽高、溢出可配置；固定/粘性/延迟出现的行为由子类写死。</p><a class="lab-canvas-back" href="/menu/lab">← 返回实验室</a>';
  content.add(hero);

  /* Fixed nav section */
  const navSection = section('nav-fixed', '1. 固定导航栏', 'NavCanvas 继承 RootCanvas，但 position:fixed 是硬编码行为。你可以换图层、换内部布局，但不能让它在页面里滚走。');
  navSection.append(el('p', '', '向下滚动时会看到：导航栏始终在屏幕顶部；大纲栏在桌面端保持粘性；内容画布正常滚动。'));
  content.add(navSection);

  /* Layers / placement demo */
  const layersSection = section('layers', '2. 图层、位置、响应式变体', '这个嵌套画布有三层：底色、网格、logo 底纹；两个面板一个走文档流，一个绝对定位。');
  const demoStage = new RootCanvas({
    id: 'demo-stage',
    spec: {
      layout: {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
        gap: '14px',
        minHeight: '220px',
        padding: '18px',
        border: '1px solid var(--line)',
        overflow: 'hidden',
        background: 'var(--paper)',
      },
      variants: [
        { query: '(max-width: 620px)', layout: { gridTemplateColumns: '1fr' } },
      ],
      layers: [
        { name: 'stage-base', zIndex: 0, background: 'color-mix(in srgb, var(--accent-soft) 55%, transparent)' },
        {
          name: 'stage-grid',
          zIndex: 1,
          backgroundImage: 'linear-gradient(to right, color-mix(in srgb, var(--accent) 16%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--accent) 12%, transparent) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          opacity: .32,
        },
        { name: 'stage-texture', zIndex: 2, texture: '/assets/lyre.svg', color: 'var(--accent)', textureOpacity: .05, textureSize: '84px 84px' },
      ],
    },
  });

  const panelA = el('div', 'lab-box');
  panelA.innerHTML = '<strong>HTML 流式面板</strong><p>这个面板在 grid 流里，宽度随列变化；内部有一个可交互按钮。</p>';
  const panelButton = new Button({ state: { label: '面板按钮', variant: 'ghost' }, appearance: { size: 'sm' } });
  panelA.append(panelButton.element);
  demoStage.add(panelA);

  const panelB = el('div', 'lab-box lab-box--accent');
  panelB.innerHTML = '<strong>绝对定位面板</strong><p>left: 57%, top: 24px, width: 36%。窗口变窄时仍由父级的 overflow 决定是否裁切。</p>';
  demoStage.add(panelB, { mode: 'absolute', x: '52%', y: 24, width: '30%', zIndex: 4, minWidth: 0 });

  const panelC = el('div', 'lab-box lab-box--tall');
  panelC.innerHTML = '<strong>溢出面板</strong><p>这里放一段较高的内容，用于观察父画布的 overflow:hidden 与高度限制。</p><p>第二段：内容可以比父级高。</p><p>第三段：高度受限时会被裁切或出现滚动。</p>';
  demoStage.add(panelC, { maxHeight: 120, overflow: 'auto' });
  demoStage.setLayout({ height: 240 });

  layersSection.append(demoStage.element);
  content.add(layersSection);

  /* Config panel */
  const configSection = section('constraints', '3. 宽高限制、图层与溢出', '用下面五个控件调整嵌套画布；它们本身也是 RootWidget。');
  const config = el('div', 'lab-config');

  const widthSlider = new Slider({ state: { label: '内容最大宽度', value: 92 }, appearance: { unit: '%' } });
  widthSlider.on('input', (event) => content.setLayout({ maxWidth: `${event.value}%` }));

  const heightSlider = new Slider({ state: { label: '嵌套画布高度', value: 240, min: 120, max: 360, step: 10 }, appearance: { unit: 'px' } });
  heightSlider.on('input', (event) => demoStage.setLayout({ height: event.value }));

  const textureSlider = new Slider({ state: { label: '底纹透明度', value: 5, min: 0, max: 20 }, appearance: { unit: '%' } });
  textureSlider.on('input', (event) => {
    demoStage.updateLayer('stage-texture', { textureOpacity: event.value / 100 });
    updateSpec();
  });

  const overflowSwitch = new Switch({ state: { label: '裁切溢出', checked: true } });
  overflowSwitch.on('change', (event) => demoStage.setLayout({ overflow: event.checked ? 'hidden' : 'visible' }));

  const gridCheck = new Checkbox({ state: { label: '显示网格图层', checked: true } });
  gridCheck.on('change', (event) => demoStage.updateLayer('stage-grid', { opacity: event.checked ? .32 : 0 }));

  const resetButton = new Button({ state: { label: '重置画布', variant: 'solid' } });
  resetButton.on('activate', () => {
    widthSlider.setState({ value: 92 });
    heightSlider.setState({ value: 240 });
    textureSlider.setState({ value: 5 });
    overflowSwitch.setState({ checked: true });
    gridCheck.setState({ checked: true });
    content.setLayout({ maxWidth: '92%' });
    demoStage.setLayout({ height: 240, overflow: 'hidden' });
    demoStage.updateLayer('stage-texture', { textureOpacity: .05 });
    demoStage.updateLayer('stage-grid', { opacity: .32 });
    updateSpec();
  });

  config.append(
    configRow('布局', widthSlider),
    configRow('高度', heightSlider),
    configRow('图层', textureSlider),
    configRow('溢出', overflowSwitch),
    configRow('网格', gridCheck),
    configRow('复位', resetButton),
  );
  const specView = el('pre', 'lab-spec');
  const updateSpec = () => {
    specView.textContent = JSON.stringify({
      layout: demoStage.spec.layout,
      layers: demoStage.spec.layers,
      placement: {
        panelB: demoStage.slots.find((slot) => slot.child === panelB)?.placement,
        panelC: demoStage.slots.find((slot) => slot.child === panelC)?.placement,
      },
    }, null, 2);
  };
  updateSpec();
  configSection.append(config, specView);
  content.add(configSection);

  /* Long content to make the toolbar reveal */
  for (let index = 1; index <= 4; index += 1) {
    const long = section(`long-${index}`, `${index + 3}. 长内容 ${index}`, '向下滚动，主内容结束后底部工具栏才会出现；它出现后继续停留在屏幕底部。');
    long.append(el('p', '', '这段内容用于撑开滚动高度。工具栏画布本身就在内容之后，但它通过 sticky + sentinel 被延迟显示。'));
    long.append(el('p', '', 'RootCanvas 的图层和 placement 可以任意组合；但 NavCanvas / ToolbarCanvas 的行为是固定的。'));
    content.add(long);
  }

  const sentinel = el('div', 'lab-canvas-sentinel');
  sentinel.setAttribute('aria-hidden', 'true');
  content.add(sentinel);

  /* ---------- ToolbarCanvas: after-content behavior ---------- */
  const toolbar = new ToolbarCanvas({
    id: 'lab-toolbar',
    spec: {
      className: 'lab-canvas-toolbar',
      layout: { minHeight: 58 },
      layers: [{ name: 'toolbar-base', zIndex: 0, background: 'color-mix(in srgb, var(--paper) 94%, transparent)' }],
    },
  });
  const toolbarInner = el('div', 'lab-canvas-toolbar__inner');
  const toolbarLabel = el('span', 'section-label', 'ToolbarCanvas');
  const scrollProgress = new Slider({
    state: { label: '滚动进度', value: 0, disabled: true },
    appearance: { variant: 'progress', unit: '%' },
  });
  const backButton = new Button({ state: { label: '回到顶部', variant: 'ghost' }, appearance: { size: 'sm' } });
  backButton.on('activate', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  const hint = el('span', 'lab-canvas-toolbar__hint', '主内容结束后继续滚动才出现');
  toolbarInner.append(toolbarLabel, scrollProgress.element, backButton.element, hint);
  toolbar.add(toolbarInner);
  toolbar.mount(page);
  toolbar.observeSentinel(sentinel.element ?? sentinel);

  scrollProgress.element.style.maxWidth = '260px';
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? Math.round((window.scrollY / max) * 100) : 0;
    scrollProgress.setState({ value }, { silent: true });
    scrollProgress.render();
  }, { passive: true });

  configButton.on('activate', () => {
    document.querySelector('#constraints')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // 让导航/工具栏按钮也有回调日志（在控制台可见）。
  panelButton.on('activate', () => console.info('[canvas-lab] panel button activated'));
  widthSlider.on('change', updateSpec);
  heightSlider.on('change', updateSpec);
  overflowSwitch.on('change', updateSpec);
  gridCheck.on('change', updateSpec);

  // 初始 spec 更新，确保滑动后 JSON 可见。
  widthSlider.on('state', () => updateSpec?.());
}
