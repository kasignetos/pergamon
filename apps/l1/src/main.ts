import {
  type Control,
  type IRSite,
  type IRRoute,
  ActionRegistry,
  DomRenderer,
  Environment,
  createDefaultProviders,
  createScene,
  type Scene,
  validateIR,
} from '../../../packages/base/src/index.ts';
import { buildL1Site, L1_BASE, L1_ROOT_NAV } from './site.ts';

declare global {
  interface Window {
    __SITE_IR__?: IRSite;
    __L1__?: {
      site: IRSite;
      route: IRRoute;
      scene: Scene;
      navigate: (path: string) => void;
      getTheme: () => string;
    };
  }
}

const hostElement = document.querySelector<HTMLElement>('#app');
if (!hostElement) throw new Error('L1: #app not found');
const host: HTMLElement = hostElement;

const manifest = window.__SITE_IR__;
const validation = manifest ? validateIR(manifest) : null;
const site = validation?.ok && validation.value ? validation.value : buildL1Site();
if (manifest && !validation?.ok) console.warn('L1: invalid embedded IR, rebuilt locally', validation?.errors);

const renderer = new DomRenderer();
const routeMap = new Map(site.routes.map((route) => [route.path, route]));

let currentRoute: IRRoute = routeFor(location.pathname);
let currentScene: Scene | null = null;
let currentRoot: HTMLElement | null = null;
let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
let navIndex = Number.isFinite(history.state?.idx) ? Number(history.state.idx) : 0;

function normalizePath(path: string): string {
  if (path === '/l1' || path === '/l1/') return `${L1_BASE}/index`;
  return path.replace(/\/+$/, '') || `${L1_BASE}/index`;
}

function routeFor(path: string): IRRoute {
  return routeMap.get(normalizePath(path)) ?? routeMap.get(`${L1_BASE}/index`)!;
}

function readTheme(): string {
  try {
    return localStorage.getItem('l1-theme') || document.documentElement.dataset.theme || site.theme || 'dark';
  } catch {
    return document.documentElement.dataset.theme || site.theme || 'dark';
  }
}

function applyTheme(theme: string): void {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('l1-theme', theme); } catch { /* ignore */ }
  if (!currentScene) return;
  for (const primitive of currentScene.nodes.values()) {
    if (primitive.kind !== 'control') continue;
    const control = primitive as Control;
    if (control.ir.kind !== 'control' || control.ir.type !== 'switch') continue;
    const checked = theme === 'dark';
    control.setState({ checked });
    const element = currentRoot?.querySelector<HTMLElement>(`[data-p-id="${cssEscape(control.id)}"]`);
    if (element) {
      element.setAttribute('aria-checked', String(checked));
      element.toggleAttribute('data-checked', checked);
    }
  }
}

function syncSwitches(): void {
  applyTheme(document.documentElement.dataset.theme || site.theme || 'dark');
}

function createActions(): ActionRegistry {
  const actions = new ActionRegistry();
  actions.register('navigate', (context) => {
    const href = typeof context.params?.href === 'string' ? context.params.href : '';
    if (!href) return;
    if (history.state?.prev === href) {
      history.back();
      return;
    }
    navigate(href);
  });
  actions.register('toggleTheme', (context) => {
    const checked = context.params?.checked;
    const next = typeof checked === 'boolean'
      ? (checked ? 'dark' : 'light')
      : (document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    applyTheme(next);
    currentScene?.environment.dispatch({ type: 'theme', payload: next, scope: currentRoute.path });
  });
  actions.register('scrollTop', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  return actions;
}

function navigate(path: string, options: { push?: boolean; direction?: number } = {}): void {
  const next = routeFor(path);
  if (next.path === currentRoute.path) return;
  const fromPath = currentRoute.path;
  const direction = options.direction ?? directionFor(next.path);
  renderRoute(next, direction);
  const push = options.push !== false;
  if (push) {
    navIndex += 1;
    history.pushState({ idx: navIndex, path: next.path, prev: fromPath }, '', next.path);
  }
  window.scrollTo(0, 0);
}

function renderRoute(route: IRRoute, direction = 1): void {
  currentScene?.dispose();
  currentRoute = route;
  const actions = createActions();
  const environment = new Environment(route.path);
  const providers = createDefaultProviders();
  const scene = createScene(site, route, { actions, environment, providers });
  currentScene = scene;
  currentRoot = renderer.render(scene, host);
  attachGesture(currentRoot, scene);
  document.title = `${route.title} · ${site.title}`;
  syncSwitches();
  if (direction !== 0) {
    host.animate(
      [
        { opacity: 0, transform: `translateX(${direction * 18}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
  }
  window.__L1__ = {
    site,
    route,
    scene,
    navigate,
    getTheme: () => document.documentElement.dataset.theme || site.theme,
  };
}

function directionFor(path: string): number {
  const from = currentRoute.path;
  const to = routeFor(path).path;
  if (to.startsWith(`${from}/`)) return 1;
  if (from.startsWith(`${to}/`)) return -1;
  const roots = L1_ROOT_NAV.map((item) => item.path);
  const fromIndex = roots.indexOf(from);
  const toIndex = roots.indexOf(to);
  if (fromIndex >= 0 && toIndex >= 0) return toIndex >= fromIndex ? 1 : -1;
  return 1;
}

function siblingsFor(path: string): string[] {
  const roots = L1_ROOT_NAV.map((item) => item.path);
  if (roots.includes(path)) return roots;
  return [path];
}

function goSibling(step: number): void {
  const siblings = siblingsFor(currentRoute.path);
  const index = siblings.indexOf(currentRoute.path);
  const target = siblings[index + step];
  if (target) navigate(target, { direction: step });
}

function isBlocked(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  const control = target.closest('[data-p-kind="control"]');
  if (control && control !== currentRoot) return true;
  if (target.closest('[data-p-kind="content"], .p-content')) return true;
  if (target.closest('a, button, input, textarea, select, label, [contenteditable]')) return true;
  return false;
}

function attachGesture(root: HTMLElement, scene: Scene): void {
  void scene;
  const contentLayer = root.querySelector<HTMLElement>('[data-p-id$="-content-layer"]');

  const down = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (isBlocked(event.target)) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  };

  const move = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      drag.moved = true;
      root.setPointerCapture(event.pointerId);
      root.classList.add('is-dragging');
    }
    if (!drag.moved) return;
    event.preventDefault();
    if (contentLayer) {
      contentLayer.style.transition = 'none';
      contentLayer.style.transform = `translateX(${dx * 0.22}px)`;
    }
  };

  const finish = (event: PointerEvent, cancelled = false): void => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const moved = drag.moved;
    drag = null;
    root.classList.remove('is-dragging');
    if (contentLayer) {
      contentLayer.style.transition = '';
      contentLayer.style.transform = '';
    }
    if (cancelled || !moved) return;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      goSibling(dx < 0 ? 1 : -1);
    }
  };

  root.addEventListener('pointerdown', down, { passive: true });
  root.addEventListener('pointermove', move, { passive: false });
  root.addEventListener('pointerup', (event) => finish(event));
  root.addEventListener('pointercancel', (event) => finish(event, true));
  root.addEventListener('keydown', (event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    goSibling(event.key === 'ArrowRight' ? 1 : -1);
  });
  root.tabIndex = -1;
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value);
  return value.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}

window.addEventListener('popstate', (event) => {
  const path = normalizePath(location.pathname);
  const route = routeFor(path);
  const index = Number.isFinite(event.state?.idx) ? Number(event.state.idx) : 0;
  const direction = index >= navIndex ? 1 : -1;
  navIndex = index;
  if (route.path === currentRoute.path) return;
  renderRoute(route, direction);
  window.scrollTo(0, 0);
});

document.documentElement.dataset.theme = readTheme();
const initialPath = normalizePath(location.pathname);
const initialRoute = routeFor(initialPath);
if (initialRoute.path !== location.pathname) history.replaceState({ ...history.state, path: initialRoute.path }, '', initialRoute.path);
renderRoute(initialRoute, 0);
history.replaceState({ idx: navIndex, path: initialRoute.path, prev: null }, '', initialRoute.path);
syncSwitches();
