import { RootCanvas } from './root-canvas.js';
import { Button, Checkbox, Switch, Slider, Hamburger } from './controls.js';
import { createWidget } from './root-widget.js';

const host = document.querySelector('#widget-lab');
if (host) init(host);

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function init(mount) {
  const events = [];
  const log = el('pre', 'lab-log');
  log.textContent = '等待控件事件…';

  function record(source, event) {
    const detail = { ...event };
    delete detail.target;
    delete detail.self;
    delete detail.state;
    delete detail.appearance;
    const line = `${new Date().toLocaleTimeString('zh-CN', { hour12: false })}  ${source}.${event.type}  ${JSON.stringify(detail)}`;
    events.unshift(line);
    events.length = Math.min(events.length, 18);
    log.textContent = events.join('\n');
  }

  const track = (name, widget) => {
    widget.on('*', (event) => record(name, event));
    return widget;
  };

  // 根画布：图层 + 可定制布局
  const stage = new RootCanvas({
    id: 'widget-stage',
    spec: {
      layout: {
        display: 'grid',
        gap: '18px',
        width: '100%',
        maxWidth: '1120px',
        margin: '0 auto',
        padding: 'clamp(14px, 2.5vw, 26px)',
        border: '1px solid var(--line)',
        background: 'color-mix(in srgb, var(--panel) 55%, var(--paper))',
      },
      layers: [
        { name: 'base', zIndex: 0, background: 'color-mix(in srgb, var(--accent-soft) 48%, transparent)' },
        {
          name: 'texture',
          zIndex: 1,
          texture: '/assets/lyre.svg',
          color: 'var(--accent)',
          textureOpacity: .02,
          textureSize: '96px 96px',
          texturePosition: 'right top',
        },
      ],
    },
  });
  stage.mount(mount);

  const head = el('div', 'lab-stage-head');
  head.innerHTML = '<span class="section-label">RootCanvas · layers + grid</span><h2>控件可以被画进任意界面原语</h2><p>五个控件都是 RootWidget 的子类；同一套 state / appearance / on() 接口，挂到导航、内容、工具栏三种画布上。</p>';
  stage.add(head);

  /* 1. 导航预览 */
  const nav = new RootCanvas({
    id: 'primitive-nav',
    spec: {
      className: 'lab-nav-preview',
      layout: { display: 'flex', alignItems: 'center', gap: '10px', minHeight: '54px' },
      layers: [{ name: 'bar', zIndex: 0, background: 'var(--panel)' }],
    },
  });
  nav.add(el('span', 'lab-nav-preview__brand', 'Kasignetes'));
  nav.add(el('span', 'lab-nav-preview__spacer'));
  const navButton = track('nav.button', new Button({
    state: { label: '搜索', variant: 'ghost' },
    appearance: {
      size: 'sm',
      icon: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>',
    },
  }));
  nav.add(navButton);
  const navHamburger = track('nav.hamburger', new Hamburger({ state: { label: '导航菜单' } }));
  nav.add(navHamburger);

  const navMenu = el('div', 'lab-nav-menu');
  navMenu.hidden = true;
  navMenu.innerHTML = '<a href="/index">首页</a><a href="/menu">目录</a><a href="/about">关于</a>';
  nav.add(navMenu, { mode: 'absolute', x: 0, y: '100%', width: '100%', zIndex: 20 });
  navHamburger.on('toggle', (event) => {
    navMenu.hidden = !event.open;
    navHamburger.element.setAttribute('aria-controls', 'lab-nav-menu');
  });
  navMenu.id = 'lab-nav-menu';
  stage.add(nav);

  /* 2. 内容预览 */
  const content = new RootCanvas({
    id: 'primitive-content',
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '190px' },
    },
  });
  content.add(el('h3', '', '内容画布'));
  content.add(el('p', '', '复选框与开关可以直接绘制在内容画布中；事件会冒泡到注册的回调。'));
  const check = track('content.checkbox', new Checkbox({ state: { label: '显示网格图层', checked: true } }));
  const themeSwitch = track('content.switch', new Switch({ state: { label: '深色主题', checked: document.documentElement.dataset.theme === 'dark' } }));
  content.add(check);
  content.add(themeSwitch);
  check.on('change', (event) => {
    stage.updateLayer('texture', { textureOpacity: event.checked ? .045 : 0 });
  });
  themeSwitch.on('change', (event) => {
    document.documentElement.dataset.theme = event.checked ? 'dark' : 'light';
    try { localStorage.setItem('kasi-theme', document.documentElement.dataset.theme); } catch (_) { /* ignore */ }
  });

  stage.add(content);

  /* 3. 工具栏预览 */
  const toolbar = new RootCanvas({
    id: 'primitive-toolbar',
    spec: {
      className: 'lab-toolbar-preview',
      layout: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '18px' },
    },
  });
  const volume = track('toolbar.slider', new Slider({ state: { label: '音量', value: 42 } }));
  const progress = track('toolbar.progress', new Slider({
    state: { label: '阅读进度', value: 68, disabled: false },
    appearance: { variant: 'progress', unit: '%' },
  }));
  progress.setState({ disabled: true }, { silent: true });
  progress.render();
  const done = track('toolbar.button', new Button({ state: { label: '完成', variant: 'solid' } }));
  toolbar.add(volume);
  toolbar.add(progress);
  toolbar.add(done);
  stage.add(toolbar);

  /* 4. 控件卡片：五种控件 + 结构化 spec */
  const grid = new RootCanvas({
    id: 'primitive-grid',
    spec: {
      layout: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '16px' },
    },
  });

  const buttonCard = new RootCanvas({
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '12px' },
    },
  });
  buttonCard.add(el('h3', '', '1. 按键控件'));
  buttonCard.add(el('p', '', 'RootWidget → Button；on("activate") 注册回调。'));
  const primary = track('button.primary', new Button({ state: { label: '主操作', variant: 'solid' } }));
  const ghost = track('button.ghost', new Button({ state: { label: '次操作', variant: 'ghost' }, appearance: { size: 'sm' } }));
  const buttonRow = el('div', 'lab-widget-card__stage');
  buttonRow.append(primary.element, ghost.element);
  buttonCard.add(buttonRow);
  grid.add(buttonCard);

  const switchCard = new RootCanvas({
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '12px' },
    },
  });
  switchCard.add(el('h3', '', '2/3. 复选框与开关'));
  switchCard.add(el('p', '', 'Checkbox 使用原生 input；Switch 使用 button[role=switch]。'));
  const specSwitch = track('spec.switch', createWidget({
    type: 'switch',
    id: 'spec-switch',
    state: { label: '结构化 spec', checked: true },
    appearance: { onColor: 'var(--accent)' },
  }));
  const check2 = track('card.checkbox', new Checkbox({ state: { label: '接收更新', checked: false } }));
  switchCard.add(specSwitch);
  switchCard.add(check2);
  grid.add(switchCard);

  const sliderCard = new RootCanvas({
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '12px' },
    },
  });
  sliderCard.add(el('h3', '', '4. 滑块 / 进度条'));
  sliderCard.add(el('p', '', '同一个 Slider 类，appearance.variant 切成 slider 或 progress。'));
  const volume2 = track('card.slider', new Slider({ state: { label: '音量', value: 52 } }));
  const progress2 = track('card.progress', new Slider({
    state: { label: '进度', value: 76, disabled: true },
    appearance: { variant: 'progress' },
  }));
  sliderCard.add(volume2);
  sliderCard.add(progress2);
  grid.add(sliderCard);

  const menuCard = new RootCanvas({
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '12px' },
    },
  });
  menuCard.add(el('h3', '', '5. 汉堡菜单'));
  menuCard.add(el('p', '', 'Hamburger 用 aria-expanded 暴露开合状态。'));
  const burger = track('card.hamburger', new Hamburger({ state: { label: '打开菜单' } }));
  const burgerState = el('code', '', 'open: false');
  burger.on('toggle', (event) => { burgerState.textContent = `open: ${event.open}`; });
  menuCard.add(burger);
  menuCard.add(burgerState);
  grid.add(menuCard);

  stage.add(grid);

  /* 5. 结构化 spec + 事件日志 */
  const lower = new RootCanvas({
    spec: {
      layout: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' },
    },
  });

  const specCard = new RootCanvas({
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '10px' },
    },
  });
  specCard.add(el('h3', '', '结构化数据'));
  specCard.add(el('p', '', '同一个 switch 的 toSpec()；状态变化后会更新。'));
  const specView = el('pre', 'lab-spec');
  specView.textContent = JSON.stringify(specSwitch.toSpec(), null, 2);
  specSwitch.on('state', () => { specView.textContent = JSON.stringify(specSwitch.toSpec(), null, 2); });
  specCard.add(specView);
  lower.add(specCard);

  const logCard = new RootCanvas({
    spec: {
      className: 'lab-widget-card',
      layout: { display: 'flex', flexDirection: 'column', gap: '10px' },
    },
  });
  logCard.add(el('h3', '', '回调日志'));
  logCard.add(el('p', '', '所有控件通过 on(action, callback) 注册；这里用 on("*") 聚合。'));
  logCard.add(log);
  lower.add(logCard);
  stage.add(lower);

  // 主题强调色切换，演示 appearance 可定制
  const accentButton = track('theme.accent', new Button({ state: { label: '切换强调色', variant: 'quiet' }, appearance: { size: 'sm' } }));
  accentButton.on('activate', () => {
    const current = stage.element.style.getPropertyValue('--accent') || '#555500';
    const next = current.trim() === '#555500' ? '#2f5d7c' : '#555500';
    stage.element.style.setProperty('--accent', next);
    record('theme', { type: 'accent', value: next });
  });
  stage.add(accentButton);
}
