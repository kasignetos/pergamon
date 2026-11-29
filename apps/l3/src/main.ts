import {
  type Control,
  type InspectSnapshot,
  type IRSite,
  type IRRoute,
  ActionRegistry,
  DomRenderer,
  Environment,
  SceneInspector,
  createScene,
  useTimer,
  validateIR,
  type Scene,
} from '../../../packages/base/src/index.ts';
import { buildL3Site, EMPTY_L3_CONTENT, L3_BASE, L3_ROOT_NAV } from './site.ts';
import { createL3Providers } from './providers.ts';
import { InspectorOverlay } from './inspector.ts';

declare global {
  interface Window {
    __SITE_IR__?: IRSite;
    __L3__?: {
      site: IRSite;
      route: IRRoute;
      scene: Scene;
      navigate: (path: string) => Promise<void>;
      getTheme: () => string;
      hydrated: boolean;
      navigationMode: 'initial' | 'hydrate' | 'render';
      navigationCount: number;
      snapshot: () => InspectSnapshot | null;
      toggleInspector: () => void;
    };
  }
}

const hostElement = document.querySelector<HTMLElement>('#app');
if (!hostElement) throw new Error('L3: #app not found');
const host: HTMLElement = hostElement;

const manifest = window.__SITE_IR__;
const validation = manifest ? validateIR(manifest) : null;
const site = validation?.ok && validation.value ? validation.value : buildL3Site(EMPTY_L3_CONTENT);
if (manifest && !validation?.ok) console.warn('L3: invalid embedded IR, rebuilt locally', validation?.errors);

const typstCss = String(site.meta?.typstCss ?? '');
if (typstCss) {
  const style = document.getElementById('l3-typst-css') ?? document.createElement('style');
  style.id = 'l3-typst-css';
  style.textContent = typstCss;
  if (!style.isConnected) document.head.append(style);
}

const renderer = new DomRenderer();
const routeMap = new Map(site.routes.map((route) => [route.path, route]));
const overlay = new InspectorOverlay(document.body);

let currentRoute: IRRoute = routeFor(location.pathname);
let currentScene: Scene | null = null;
let currentRoot: HTMLElement | null = null;
let currentInspector: SceneInspector | null = null;
let stopVisibility: (() => void) | null = null;
let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
let navIndex = Number.isFinite(history.state?.idx) ? Number(history.state.idx) : 0;
let navigationCount = 0;
let navigationSeq = 0;

function normalizePath(path: string): string {
  if (path === '/l3' || path === '/l3/') return `${L3_BASE}/index`;
  return path.replace(/\/+$/, '') || `${L3_BASE}/index`;
}

function routeFor(path: string): IRRoute {
  return routeMap.get(normalizePath(path)) ?? routeMap.get(`${L3_BASE}/index`)!;
}

function readTheme(): string {
  try {
    return localStorage.getItem('l3-theme') || document.documentElement.dataset.theme || site.theme || 'dark';
  } catch {
    return document.documentElement.dataset.theme || site.theme || 'dark';
  }
}

function setTheme(theme: string): void {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('l3-theme', theme); } catch { /* ignore */ }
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

function syncTheme(): void {
  setTheme(document.documentElement.dataset.theme || site.theme || 'dark');
}

function syncMenu(open = false): void {
  if (currentRoot) currentRoot.dataset.menuOpen = String(open);
  if (!currentScene || !currentRoot) return;
  for (const primitive of currentScene.nodes.values()) {
    if (primitive.kind !== 'control') continue;
    const control = primitive as Control;
    if (control.ir.kind !== 'control' || control.ir.type !== 'hamburger') continue;
    control.setState({ open });
    const element = currentRoot.querySelector<HTMLElement>(`[data-p-id="${cssEscape(control.id)}"]`);
    if (element) {
      element.setAttribute('aria-expanded', String(open));
      element.toggleAttribute('data-open', open);
    }
  }
}

function syncCompact(checked = false): void {
  if (currentRoot) currentRoot.dataset.compact = String(checked);
  if (!currentScene || !currentRoot) return;
  for (const primitive of currentScene.nodes.values()) {
    if (primitive.kind !== 'control') continue;
    const control = primitive as Control;
    if (control.ir.kind !== 'control' || control.ir.type !== 'checkbox') continue;
    control.setState({ checked });
    const input = currentRoot.querySelector<HTMLInputElement>(`[data-p-id="${cssEscape(control.id)}"] input[type="checkbox"]`);
    if (input) input.checked = checked;
  }
}

function setTypeScale(value: number): void {
  document.documentElement.style.setProperty('--p-scale', String(Math.max(0.9, Math.min(1.2, value / 100))));
}

function createActions(): ActionRegistry {
  const actions = new ActionRegistry();
  actions.register('navigate', (context) => {
    const href = typeof context.params?.href === 'string' ? context.params.href : '';
    if (!href) return;
    syncMenu(false);
    if (history.state?.prev === href) {
      history.back();
      return;
    }
    void navigate(href);
  });
  actions.register('toggleTheme', (context) => {
    const checked = context.params?.checked;
    const next = typeof checked === 'boolean'
      ? (checked ? 'dark' : 'light')
      : (document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    setTheme(next);
    currentScene?.environment.dispatch({ type: 'theme', payload: next, scope: currentRoute.path });
  });
  actions.register('scrollTop', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  actions.register('toggleMenu', (context) => {
    const requested = context.params?.open;
    const close = context.params?.close === true;
    const open = close ? false : typeof requested === 'boolean' ? requested : currentRoot?.dataset.menuOpen !== 'true';
    syncMenu(open);
    currentScene?.environment.dispatch({ type: 'menu', payload: { open }, scope: currentRoute.path });
  });
  actions.register('toggleCompact', (context) => {
    const checked = context.params?.checked === true;
    syncCompact(checked);
    currentScene?.environment.dispatch({ type: 'compact', payload: checked, scope: currentRoute.path });
  });
  actions.register('setTypeScale', (context) => {
    const value = Number(context.params?.value ?? 100);
    setTypeScale(value);
    currentScene?.environment.dispatch({ type: 'scale', payload: value, scope: currentRoute.path });
  });
  actions.register('toggleInspector', () => {
    overlay.toggle();
    overlay.refresh?.();
  });
  return actions;
}

async function navigate(
  path: string,
  options: { push?: boolean; direction?: number; html?: string } = {},
): Promise<void> {
  const next = routeFor(path);
  if (next.path === currentRoute.path) return;
  const token = ++navigationSeq;
  const fromPath = currentRoute.path;
  const direction = options.direction ?? directionFor(next.path);
  syncMenu(false);

  let app: Element | null = null;
  if (options.html) {
    app = appFromHTML(options.html);
  } else {
    app = await fetchApp(next.path);
  }
  if (token !== navigationSeq) return;
  if (app) host.replaceChildren(...[...app.childNodes].map((node) => document.importNode(node, true)));
  navigationCount += 1;
  renderRoute(next, direction, { initial: false, fetched: Boolean(app) });

  if (options.push !== false) {
    navIndex += 1;
    history.pushState({ idx: navIndex, path: next.path, prev: fromPath }, '', next.path);
  }
  window.scrollTo(0, 0);
}

function appFromHTML(html: string): Element | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.querySelector('#app');
}

async function fetchApp(path: string): Promise<Element | null> {
  try {
    const response = await fetch(path, {
      headers: { 'X-L3-Navigation': '1' },
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!response.ok) return null;
    return appFromHTML(await response.text());
  } catch {
    return null;
  }
}

function renderRoute(
  route: IRRoute,
  direction = 1,
  options: { initial?: boolean; fetched?: boolean } = {},
): void {
  const staticRoot = host.querySelector<HTMLElement>('.p-root');
  const canHydrate = (options.initial || options.fetched) && staticRoot?.dataset.pId === route.root.id;
  currentInspector?.dispose();
  currentInspector = null;
  currentScene?.dispose();
  stopVisibility?.();
  stopVisibility = null;
  currentRoute = route;

  const actions = createActions();
  const environment = new Environment(route.path);
  const scene = createScene(site, route, {
    actions,
    environment,
    providers: createL3Providers(),
  });
  currentScene = scene;
  currentRoot = canHydrate ? renderer.hydrate(scene, host) : renderer.render(scene, host);
  currentRoot.dataset.menuOpen = 'false';
  currentRoot.dataset.compact = 'false';
  useTimer(scene.pageScope, 'l3-session-tick', () => {
    if (currentRoot) currentRoot.dataset.clock = new Date().toISOString().slice(11, 19);
  }, 1000);
  attachGesture(currentRoot, scene);
  stopVisibility = renderer.observeVisibility(scene, currentRoot);
  currentInspector = new SceneInspector(scene);
  overlay.bind(currentInspector);
  document.title = `${route.title} · ${site.title}`;
  syncTheme();
  syncMenu(false);
  syncCompact(false);
  setTypeScale(100);

  const mode: 'initial' | 'hydrate' | 'render' = options.initial
    ? (canHydrate ? 'initial' : 'render')
    : (canHydrate ? 'hydrate' : 'render');

  if (direction !== 0) {
    host.animate(
      [
        { opacity: 0, transform: `translateX(${direction * 18}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
  }

  window.__L3__ = {
    site,
    route,
    scene,
    navigate,
    getTheme: () => document.documentElement.dataset.theme || site.theme,
    hydrated: Boolean(currentRoot.dataset.hydrated),
    navigationMode: mode,
    navigationCount,
    snapshot: () => currentInspector?.snapshot() ?? null,
    toggleInspector: () => overlay.toggle(),
  };
  overlay.refresh?.();
}

function directionFor(path: string): number {
  const from = currentRoute.path;
  const to = routeFor(path).path;
  if (to.startsWith(`${from}/`)) return 1;
  if (from.startsWith(`${to}/`)) return -1;
  const roots = L3_ROOT_NAV.map((item) => item.path);
  const fromIndex = roots.indexOf(from);
  const toIndex = roots.indexOf(to);
  if (fromIndex >= 0 && toIndex >= 0) return toIndex >= fromIndex ? 1 : -1;
  return 1;
}

function siblingsFor(path: string): string[] {
  const roots = L3_ROOT_NAV.map((item) => item.path);
  return roots.includes(path) ? roots : [path];
}

function goSibling(step: number): void {
  const siblings = siblingsFor(currentRoute.path);
  const index = siblings.indexOf(currentRoute.path);
  const target = siblings[index + step];
  if (target) void navigate(target, { direction: step });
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
  const route = routeFor(normalizePath(location.pathname));
  const index = Number.isFinite(event.state?.idx) ? Number(event.state.idx) : 0;
  const direction = index >= navIndex ? 1 : -1;
  navIndex = index;
  if (route.path === currentRoute.path) return;
  void navigate(route.path, { push: false, direction });
  window.scrollTo(0, 0);
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'F2') {
    event.preventDefault();
    overlay.toggle();
  }
});

document.documentElement.dataset.theme = readTheme();
const initialPath = normalizePath(location.pathname);
const initialRoute = routeFor(initialPath);
if (initialRoute.path !== location.pathname) history.replaceState({ ...history.state, path: initialRoute.path }, '', initialRoute.path);
renderRoute(initialRoute, 0, { initial: true });
history.replaceState({ idx: navIndex, path: initialRoute.path, prev: null }, '', initialRoute.path);
syncTheme();
