import { RootControl } from './control.js';
import {
  LinkControl,
  ButtonControl,
  SwitchControl,
  CheckboxControl,
  SliderControl,
  HamburgerControl,
} from './control.js';
import { RootCanvas, ShellCanvas, NavCanvas, ContentCanvas, ToolbarCanvas } from './canvas.js';
import { RootContent, HeadingContent, TextContent } from './content.js';

const DEFAULT_THEME = 'dark';

function normalizePath(path) {
  if (!path) return '/three/index';
  let value = String(path).split('?')[0].split('#')[0].replace(/\/+/g, '/');
  if (value.length > 1) value = value.replace(/\/+$/, '');
  if (value === '/three' || value === '/three/') return '/three/index';
  return value || '/three/index';
}

function withSiblings(routes) {
  const groups = new Map();
  for (const route of routes) {
    const key = route.parent ?? '__root__';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(route);
  }
  for (const group of groups.values()) {
    group.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    for (const route of group) route.siblings = group.map((item) => item.path);
  }
  for (const route of routes) {
    route.parentTitle = route.parent ? routes.find((item) => item.path === route.parent)?.title ?? '' : '';
  }
  return groups.get('__root__') ?? [];
}

/* 根控件：视觉树的根。它拥有 RootCanvas，并负责手势、路由与页面切换。 */
export class PanoramaControl extends RootControl {
  static type = 'panorama';

  constructor({ routes = [], ...rest } = {}) {
    super(rest);
    this.routes = routes;
    this.byPath = new Map(routes.map((route) => [route.path, route]));
    this.roots = withSiblings(routes);
    this.currentPath = normalizePath(location.pathname);
    if (!this.byPath.has(this.currentPath)) this.currentPath = '/three/index';
    this.currentIndex = Number.isFinite(history.state?.idx) ? history.state.idx : 0;
    this.drag = null;
    this._suppressClick = false;
    this._onPointerDown = this.onPointerDown.bind(this);
    this._onPointerMove = this.onPointerMove.bind(this);
    this._onPointerUp = this.onPointerUp.bind(this);
    this._onPointerCancel = this.onPointerCancel.bind(this);
    this._onPopState = this.onPopState.bind(this);
    this._onKeyDown = this.onKeyDown.bind(this);
  }

  get currentRoute() {
    return this.byPath.get(this.currentPath) || this.byPath.get('/three/index');
  }

  createElement() {
    const root = this.create('div', {
      class: 'mc-panorama',
      dataset: { primitive: 'control', control: 'panorama' },
    });

    this.shell = new ShellCanvas({
      id: 'shell',
      layout: { minHeight: '100vh' },
      layers: [
        { name: 'shell-bg', zIndex: 0, background: 'var(--mc-bg)' },
        {
          name: 'shell-grid',
          zIndex: 1,
          backgroundImage: 'linear-gradient(to right, color-mix(in srgb, var(--mc-ink) 7%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--mc-ink) 5%, transparent) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          opacity: .22,
        },
      ],
    });

    this.nav = new NavCanvas({
      id: 'nav',
      className: 'mc-nav',
      layout: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        minHeight: '66px',
        padding: '0 clamp(16px, 4vw, 48px)',
        background: 'var(--mc-nav-bg)',
        borderBottom: '2px solid var(--mc-accent)',
      },
      layers: [
        { name: 'nav-accent', zIndex: 0, background: 'color-mix(in srgb, var(--mc-accent) 16%, transparent)' },
        { name: 'nav-texture', zIndex: 1, texture: '/assets/lyre.svg', color: 'var(--mc-accent)', textureOpacity: .05, textureSize: '72px 72px' },
      ],
    });

    this.content = new ContentCanvas({
      id: 'content',
      className: 'mc-content-canvas',
      layout: {
        width: 'min(1180px, 100%)',
        margin: '0 auto',
        padding: 'clamp(34px, 6vw, 72px) clamp(16px, 4vw, 48px) 40px',
      },
      layers: [
        { name: 'content-bg', zIndex: 0, background: 'color-mix(in srgb, var(--mc-bg) 88%, transparent)' },
      ],
    });

    this.rail = new RootCanvas({
      id: 'rail',
      className: 'mc-rail',
      layout: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        width: 'min(1180px, 100%)',
        margin: '0 auto',
        padding: '0 clamp(16px, 4vw, 48px) 18px',
      },
      layers: [
        { name: 'rail-bg', zIndex: 0, background: 'var(--mc-bg)' },
      ],
    });

    this.toolbar = new ToolbarCanvas({
      id: 'toolbar',
      className: 'mc-toolbar-canvas',
      layout: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '18px',
        minHeight: '62px',
        padding: '10px clamp(16px, 4vw, 48px)',
        background: 'var(--mc-toolbar-bg)',
        borderTop: '2px solid var(--mc-accent)',
      },
      layers: [
        { name: 'toolbar-base', zIndex: 0, background: 'var(--mc-toolbar-bg)' },
      ],
    });

    this.buildToolbar();
    this.shell.add(this.nav);
    this.shell.add(this.content);
    this.shell.add(this.rail);
    this.shell.add(this.toolbar);
    this.shell.mount(root);

    root.addEventListener('pointerdown', this._onPointerDown, { passive: true });
    root.addEventListener('pointermove', this._onPointerMove, { passive: false });
    root.addEventListener('pointerup', this._onPointerUp);
    root.addEventListener('pointercancel', this._onPointerCancel);
    root.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('popstate', this._onPopState);

    return root;
  }

  buildToolbar() {
    const label = new TextContent({
      text: 'TOOLBAR CANVAS',
      className: 'mc-toolbar__label',
      tag: 'span',
    });
    this.themeSwitch = new SwitchControl({
      state: {
        label: '暗色',
        checked: (document.documentElement.dataset.theme || DEFAULT_THEME) === 'dark',
      },
    });
    this.themeSwitch.on('change', (event) => {
      document.documentElement.dataset.theme = event.checked ? 'dark' : 'light';
      try { localStorage.setItem('mc-theme', event.checked ? 'dark' : 'light'); } catch (_) { /* ignore */ }
    });

    this.scaleSlider = new SliderControl({
      state: { label: '字号', value: 100, min: 90, max: 120, step: 5 },
      appearance: { unit: '%' },
    });
    this.scaleSlider.on('input', (event) => {
      document.documentElement.style.setProperty('--mc-scale', String(event.value / 100));
    });

    this.topButton = new ButtonControl({ state: { label: '回到顶部', variant: 'ghost' } });
    this.topButton.on('activate', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    const spacer = this.create('span', { class: 'mc-toolbar__spacer' });
    const hint = new TextContent({ text: '主内容结束后出现', tag: 'span', className: 'mc-toolbar__hint' });

    this.toolbar.add(label);
    this.toolbar.add(this.themeSwitch);
    this.toolbar.add(this.scaleSlider, { className: 'mc-toolbar__slider' });
    this.toolbar.add(spacer);
    this.toolbar.add(this.topButton);
    this.toolbar.add(hint);
  }

  render() {
    history.replaceState(
      { idx: this.currentIndex, path: this.currentPath, prev: history.state?.prev ?? null },
      '',
      this.currentPath,
    );
    this.renderRoute(this.currentPath, { initial: true });
  }

  renderRoute(path, { initial = false } = {}) {
    const route = this.byPath.get(path);
    if (!route) return;

    this.renderNav(route);
    this.renderRail(route);
    this.renderContent(route, { initial });
    document.title = `${route.title} · Kasignetes three-primitive`;
  }

  renderNav(route) {
    this.nav.clear();
    const logo = new LinkControl({
      state: {
        label: 'Kasignetes',
        href: '/three/index',
        route: '/three/index',
        variant: 'nav',
        active: route.path === '/three/index',
      },
      className: 'mc-nav__logo',
    });
    logo.onNavigate = (target) => this.navigate(target);
    this.nav.add(logo);

    const siblings = route.siblings ?? [];
    for (const siblingPath of siblings) {
      const sibling = this.byPath.get(siblingPath);
      if (!sibling) continue;
      const link = new LinkControl({
        state: {
          label: sibling.title,
          href: sibling.path,
          route: sibling.path,
          variant: 'nav',
          active: sibling.path === route.path,
        },
      });
      link.onNavigate = (target) => this.navigate(target);
      this.nav.add(link);
    }

    if (route.parent) {
      const parent = this.byPath.get(route.parent);
      const back = new LinkControl({
        state: {
          label: `← ${parent?.title ?? '返回'}`,
          href: route.parent,
          route: route.parent,
          variant: 'nav',
          tone: 'accent',
        },
        className: 'mc-nav__back',
      });
      back.onNavigate = (target) => {
        if (history.state?.prev === target) history.back();
        else this.navigate(target);
      };
      this.nav.add(back);
    }

    this.nav.add(this.create('span', { class: 'mc-nav__spacer' }));

    this.navBurger = new HamburgerControl({ state: { label: '导航菜单' } });
    this.navDrawer = new RootCanvas({
      id: 'nav-drawer',
      className: 'mc-nav__drawer',
      layout: {
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        padding: '8px',
        background: 'var(--mc-nav-drawer-bg)',
        border: '2px solid var(--mc-accent)',
      },
    });
    for (const root of this.roots) {
      const link = new LinkControl({
        state: { label: root.title, href: root.path, route: root.path, variant: 'nav', active: root.path === route.path },
      });
      link.onNavigate = (target) => this.navigate(target);
      this.navDrawer.add(link);
    }
    this.navBurger.on('toggle', (event) => {
      this.navDrawer.element.classList.toggle('is-open', event.open);
      this.navDrawer.element.setAttribute('aria-hidden', String(!event.open));
      this.navBurger.element.setAttribute('aria-controls', 'nav-drawer');
    });
    this.nav.add(this.navBurger);
    this.nav.add(this.navDrawer, { mode: 'absolute', x: 0, y: '100%', width: '100%', zIndex: 20 });
    this.navDrawer.element.classList.remove('is-open');
    this.navDrawer.element.setAttribute('aria-hidden', 'true');
  }

  renderRail(route) {
    this.rail.clear();
    const label = new TextContent({ text: 'PANORAMA', tag: 'span', className: 'mc-rail__label' });
    this.rail.add(label);
    for (const root of this.roots) {
      const dot = new LinkControl({
        state: {
          label: root.title,
          href: root.path,
          route: root.path,
          variant: 'dot',
          active: root.path === route.path,
        },
      });
      dot.onNavigate = (target) => this.navigate(target);
      this.rail.add(dot);
    }
    const hint = new TextContent({ text: '横滑画布切换同级 · 选字不换页', tag: 'span', className: 'mc-rail__hint' });
    this.rail.add(hint);
  }

  renderContent(route, { initial = false } = {}) {
    this.content.clear();
    this.toolbar?.setRevealed(false);

    const heading = new HeadingContent({
      level: 1,
      kicker: `${route.kind ?? '页面'} · ${route.path}`,
      text: route.title,
    });
    this.content.add(heading);

    if (route.lede) {
      const lede = new RootContent({
        html: `<p>${route.lede}</p>`,
        className: 'mc-lede',
        backend: 'lede',
      });
      this.content.add(lede);
    }

    if (route.tiles?.length) {
      const tiles = new RootCanvas({
        id: `${route.path.replaceAll('/', '-')}-tiles`,
        className: 'mc-tiles',
        layout: {
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
        },
        variants: [{ query: '(max-width: 620px)', layout: { gridTemplateColumns: '1fr' } }],
      });
      for (const tile of route.tiles) {
        if (tile.route) {
          const link = new LinkControl({
            state: {
              label: tile.label,
              href: tile.route,
              route: tile.route,
              kicker: tile.kicker ?? '入口',
              text: tile.text ?? '',
              meta: tile.meta ?? tile.route,
              variant: 'tile',
              tone: tile.tone ?? 'accent',
            },
          });
          link.onNavigate = (target) => this.navigate(target);
          tiles.add(link);
        } else {
          const info = new RootContent({
            html: `<span class="mc-tile__kicker">${tile.kicker ?? '信息'}</span><strong>${tile.label}</strong><span>${tile.text ?? ''}</span>`,
            className: `mc-tile mc-tone--${tile.tone ?? 'paper'}`,
            backend: 'tile',
          });
          tiles.add(info);
        }
      }
      this.content.add(tiles);
    }

    if (route.entry) {
      const entry = new LinkControl({
        state: {
          label: route.entry.label,
          href: route.entry.route,
          route: route.entry.route,
          kicker: route.entry.kicker ?? '文章入口',
          text: route.entry.text ?? '',
          meta: route.entry.route,
          variant: 'entry',
          tone: route.entry.tone ?? 'ink',
        },
      });
      entry.onNavigate = (target) => this.navigate(target);
      this.content.add(entry);
    }

    if (route.showControls) {
      const panel = new RootCanvas({
        id: 'control-tile',
        className: 'mc-control-tile',
        layout: { display: 'grid', gap: '14px' },
        layers: [{ name: 'control-bg', zIndex: 0, background: 'var(--mc-paper)' }],
      });
      panel.add(new TextContent({ text: '控件也是页面的一部分，但它们不属于手势层。', tag: 'p', className: 'mc-control-tile__lead' }));
      const row = new RootCanvas({
        id: 'control-row',
        className: 'mc-control-row',
        layout: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' },
      });
      const gridCheck = new CheckboxControl({ state: { label: '显示网格层', checked: true } });
      gridCheck.on('change', (event) => {
        this.shell.updateLayer('shell-grid', { opacity: event.checked ? .22 : 0 });
      });
      const theme = new SwitchControl({ state: { label: '暗色主题', checked: (document.documentElement.dataset.theme || DEFAULT_THEME) === 'dark' } });
      theme.on('change', (event) => {
        document.documentElement.dataset.theme = event.checked ? 'dark' : 'light';
        try { localStorage.setItem('mc-theme', event.checked ? 'dark' : 'light'); } catch (_) { /* ignore */ }
        this.themeSwitch.setState({ checked: event.checked });
      });
      const scale = new SliderControl({ state: { label: '阅读字号', value: 100, min: 90, max: 120, step: 5 }, appearance: { unit: '%' } });
      scale.on('input', (event) => {
        document.documentElement.style.setProperty('--mc-scale', String(event.value / 100));
        this.scaleSlider.setState({ value: event.value });
      });
      const action = new ButtonControl({ state: { label: '记录一次点击', variant: 'solid' } });
      const note = new TextContent({ text: '等待控件事件…', tag: 'span', className: 'mc-control-row__note' });
      action.on('activate', () => { note.element.textContent = '事件已到达 ButtonControl'; });
      row.add(gridCheck);
      row.add(theme);
      row.add(scale);
      row.add(action);
      row.add(note);
      panel.add(row);
      this.content.add(panel);
    }

    if (route.blocks?.length) {
      for (const block of route.blocks) {
        const content = new RootContent({
          html: block.html,
          backend: block.backend,
          className: `mc-content-block mc-content-block--${block.backend}`,
        });
        this.content.add(content);
      }
    }

    const sentinel = this.create('div', { class: 'mc-sentinel', 'aria-hidden': 'true' });
    this.content.add(sentinel);
    this.toolbar.observeSentinel(sentinel);

  }

  prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  isGestureBlocked(target) {
    if (!(target instanceof Element)) return true;
    // 根控件本身是视觉树的根，不能把自己当成“子控件”而拒绝手势。
    const control = target.closest('[data-primitive="control"]');
    if (control && control !== this.element) return true;
    if (target.closest('a, button, input, textarea, select, label, [contenteditable]')) return true;
    if (target.closest('[data-primitive="content"], .mc-content, .mc-content-block, .typst-flow')) return true;
    return false;
  }

  onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (this.isGestureBlocked(event.target)) return;
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }

  onPointerMove(event) {
    if (!this.drag || event.pointerId !== this.drag.id) return;
    const dx = event.clientX - this.drag.x;
    const dy = event.clientY - this.drag.y;
    if (!this.drag.moved && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      this.drag.moved = true;
      this.element.setPointerCapture(event.pointerId);
      this.element.classList.add('is-dragging');
    }
    if (this.drag.moved) {
      event.preventDefault();
      this.content.element.style.transform = `translateX(${dx * 0.22}px)`;
      this.content.element.style.transition = 'none';
    }
  }

  onPointerUp(event) {
    if (!this.drag || event.pointerId !== this.drag.id) return;
    const dx = event.clientX - this.drag.x;
    const dy = event.clientY - this.drag.y;
    const moved = this.drag.moved;
    this.drag = null;
    this.element.classList.remove('is-dragging');
    this.content.element.style.transform = '';
    this.content.element.style.transition = '';
    if (!moved) return;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      this.goSibling(dx < 0 ? 1 : -1);
    }
  }

  onPointerCancel(event) {
    if (!this.drag || event.pointerId !== this.drag.id) return;
    this.drag = null;
    this.element.classList.remove('is-dragging');
    this.content.element.style.transform = '';
    this.content.element.style.transition = '';
  }

  onKeyDown(event) {
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    this.goSibling(event.key === 'ArrowRight' ? 1 : -1);
  }

  goSibling(step) {
    const route = this.currentRoute;
    const siblings = route?.siblings ?? [];
    const index = siblings.indexOf(this.currentPath);
    const target = siblings[index + step];
    if (target) this.navigate(target, { direction: step });
  }

  directionFor(targetPath) {
    const from = this.currentRoute;
    const to = this.byPath.get(targetPath);
    if (!from || !to) return 1;
    if (to.parent === from.path) return 1;
    if (from.parent === to.path) return -1;
    if (from.parent === to.parent) {
      const fromIndex = (from.siblings ?? []).indexOf(from.path);
      const toIndex = (from.siblings ?? []).indexOf(to.path);
      return toIndex >= fromIndex ? 1 : -1;
    }
    return 1;
  }

  navigate(targetPath, { direction = null, historyMode = 'push' } = {}) {
    const path = normalizePath(targetPath);
    const route = this.byPath.get(path);
    if (!route || path === this.currentPath) return;
    const dir = direction ?? this.directionFor(path);
    const fromPath = this.currentPath;
    const animate = !this.prefersReducedMotion();

    const swap = () => {
      this.currentPath = path;
      this.content.element.style.transform = `translateX(${-24 * dir}px)`;
      this.renderRoute(path);
      this.content.element.style.transform = '';
      window.scrollTo(0, 0);
      if (historyMode === 'push') {
        this.currentIndex += 1;
        history.pushState({ idx: this.currentIndex, path, prev: fromPath }, '', path);
      } else if (historyMode === 'replace') {
        history.replaceState({ idx: this.currentIndex, path, prev: history.state?.prev ?? null }, '', path);
      }
    };

    if (!animate) {
      swap();
      return;
    }

    const animation = this.content.element.animate(
      [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-26 * dir}px)` },
      ],
      { duration: 150, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    );
    animation.finished.catch(() => {}).then(() => {
      animation.cancel();
      swap();
      this.content.element.animate(
        [
          { opacity: 0, transform: `translateX(${26 * dir}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ],
        { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    });
  }

  onPopState(event) {
    const path = normalizePath(location.pathname);
    if (!this.byPath.has(path)) return;
    const nextIndex = Number.isFinite(event.state?.idx) ? event.state.idx : 0;
    const direction = nextIndex >= this.currentIndex ? 1 : -1;
    this.currentIndex = nextIndex;
    this.navigate(path, { direction, historyMode: 'none' });
  }
}
