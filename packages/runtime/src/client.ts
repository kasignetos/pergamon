import {
  ActionRegistry,
  DomRenderer,
  Environment,
  createDefaultProviders,
  createScene,
  type ContentProviderRegistry,
  type ControlRendererRegistry,
  type OpaqueControlRegistry,
  type MotionController,
  type PageDirection,
  type PageTransitionRegistry,
  PageTransitionController,
  type IRRoute,
  type IRSite,
  type Scene,
} from '../../base/src/index.ts';

/** 宿主提供的内容/动作/自定义控件注册；runtime 不隐式读取全局配置。 */
export interface RuntimeEvent {
  type: 'navigation' | 'page-transition';
  at: number;
  from?: string;
  to?: string;
  direction?: PageDirection;
  phase?: 'start' | 'end' | 'cancel';
  token?: string;
}

export interface PergamonRuntimeOptions {
  site: IRSite;
  host: HTMLElement;
  providers?: ContentProviderRegistry;
  actions?: ActionRegistry;
  controlRenderers?: ControlRendererRegistry;
  opaqueControls?: OpaqueControlRegistry;
  motion?: MotionController;
  pageTransitions?: PageTransitionRegistry;
  onScene?: (scene: Scene) => void;
  onEvent?: (event: RuntimeEvent) => void;
  onRoute?: (route: IRRoute) => void;
}

export interface PergamonRuntime {
  navigate(path: string, options?: { push?: boolean; html?: string }): Promise<void>;
  currentRoute(): IRRoute;
  currentScene(): Scene | null;
  dispose(): void;
}

function normalizePath(path: string): string {
  return path.replace(/\/+$/, '') || '/';
}

/** 静态 HTML 为第一等产物；首屏和站内导航都先取 HTML，再 hydrate。 */
export function startPergamonRuntime(options: PergamonRuntimeOptions): PergamonRuntime {
  const { site, host } = options;
  const routeMap = new Map(site.routes.map((route) => [route.path, route]));
  const fallback = site.routes[0];
  if (!fallback) throw new Error('Pergamon runtime: site has no routes');
  const providers = options.providers ?? createDefaultProviders();
  const actions = options.actions ?? new ActionRegistry();
  const renderer = new DomRenderer();
  const pageTransition = new PageTransitionController(options.pageTransitions);
  let scene: Scene | null = null;
  let current = routeFor(location.pathname);
  let stopVisibility: (() => void) | null = null;
  let navigationSeq = 0;
  let historyIndex = Number(history.state?.index ?? 0);
  let pendingScene: Scene | null = null;
  let pendingOutgoing: HTMLElement | null = null;
  let hostPosition: string | null = null;
  const scrollPositions = new Map<string, number>();

  if (!actions.has('navigate')) {
    actions.register('navigate', (context) => {
      const href = typeof context.params?.href === 'string' ? context.params.href : '';
      if (href) void navigate(href);
    });
  }
  if (!actions.has('scrollTop')) {
    actions.register('scrollTop', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  function routeFor(path: string): IRRoute {
    return routeMap.get(normalizePath(path)) ?? fallback;
  }

  function emit(event: Omit<RuntimeEvent, 'at'>): void {
    options.onEvent?.({ ...event, at: Date.now() });
  }

  function makeScene(route: IRRoute): Scene {
    return createScene(site, route, {
      providers,
      actions,
      controlRenderers: options.controlRenderers,
      opaqueControls: options.opaqueControls,
      motion: options.motion,
      environment: new Environment(route.path),
    });
  }

  function render(route: IRRoute, fetchedHtml?: string): { previous: Scene | null; incoming: HTMLElement; outgoing: HTMLElement | null } {
    stopVisibility?.();
    stopVisibility = null;
    const previous = scene;
    scene = null;
    const outgoing = host.querySelector<HTMLElement>('.p-root')?.cloneNode(true) as HTMLElement | null;

    if (fetchedHtml) {
      const doc = new DOMParser().parseFromString(fetchedHtml, 'text/html');
      const nextApp = doc.querySelector('#app');
      if (nextApp) host.replaceChildren(...[...nextApp.childNodes].map((node) => document.importNode(node, true)));
    }

    const staticRoot = host.querySelector<HTMLElement>('.p-root');
    const nextScene = makeScene(route);
    const root = staticRoot?.dataset.pId === route.root.id
      ? renderer.hydrate(nextScene, host)
      : renderer.render(nextScene, host);
    scene = nextScene;
    options.onScene?.(nextScene);
    stopVisibility = renderer.observeVisibility(nextScene, root);
    root.dataset.runtimeHydrated = 'true';
    current = route;
    document.title = `${route.title} · ${site.title}`;
    options.onRoute?.(route);
    return { previous, incoming: root, outgoing };
  }

  function pageToken(route: IRRoute, direction: PageDirection): string | undefined {
    const local = direction === 'back' ? route.motion?.page?.back : route.motion?.page?.forward;
    const fallback = direction === 'back' ? site.motion?.page?.back : site.motion?.page?.forward;
    return local ?? fallback;
  }

  function cleanupPageTransition(): void {
    pageTransition.cancel();
    pendingOutgoing?.remove();
    pendingOutgoing = null;
    pendingScene?.dispose();
    pendingScene = null;
    if (hostPosition !== null) {
      host.style.position = hostPosition;
      hostPosition = null;
    }
  }


  async function fetchApp(path: string): Promise<string | null> {
    try {
      const response = await fetch(path, {
        headers: { 'X-Pergamon-Navigation': '1' },
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!response.ok) return null;
      return await response.text();
    } catch {
      return null;
    }
  }

  async function navigate(
    path: string,
    navigateOptions: { push?: boolean; html?: string; direction?: PageDirection; index?: number } = {},
  ): Promise<void> {
    const next = routeFor(path);
    if (next.path === current.path && !navigateOptions.html) return;
    const token = ++navigationSeq;
    const from = current.path;
    const html = navigateOptions.html ?? await fetchApp(next.path);
    if (token !== navigationSeq) return;
    cleanupPageTransition();
    const direction = navigateOptions.direction ?? 'forward';
    emit({ type: 'navigation', from, to: next.path, direction });
    scrollPositions.set(from, window.scrollY);
    const rendered = render(next, html ?? undefined);
    const motionToken = pageToken(next, direction);
    if (motionToken && rendered.outgoing) {
      pendingScene = rendered.previous;
      pendingOutgoing = rendered.outgoing;
      if (getComputedStyle(host).position === 'static') {
        hostPosition = host.style.position;
        host.style.position = 'relative';
      }
      pendingOutgoing.style.position = 'absolute';
      pendingOutgoing.style.inset = '0';
      pendingOutgoing.style.pointerEvents = 'none';
      pendingOutgoing.style.zIndex = '20';
      pendingOutgoing.setAttribute('aria-hidden', 'true');
      pendingOutgoing.setAttribute('inert', '');
      host.appendChild(pendingOutgoing);
      const outgoing = pendingOutgoing;
      emit({ type: 'page-transition', phase: 'start', token: motionToken, from, to: next.path, direction });
      void pageTransition.run({
        incoming: rendered.incoming,
        outgoing,
        direction,
        reducedMotion: false,
      }, motionToken).finally(() => {
        emit({ type: 'page-transition', phase: 'end', token: motionToken, from, to: next.path, direction });
        if (pendingOutgoing === outgoing) cleanupPageTransition();
      });
    } else {
      rendered.previous?.dispose();
    }
    if (navigateOptions.push !== false) {
      historyIndex = navigateOptions.index ?? historyIndex + 1;
      history.pushState({ path: next.path, prev: from, index: historyIndex }, '', next.path);
    } else if (navigateOptions.index !== undefined) {
      historyIndex = navigateOptions.index;
    }
    window.scrollTo(0, 0);
  }


  function onClick(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest<HTMLAnchorElement>('a[href]');
    if (!anchor) return;
    if (anchor.target || anchor.hasAttribute('download')) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    if (!routeMap.has(normalizePath(url.pathname))) return;
    event.preventDefault();
    void navigate(url.pathname);
  }

  function onPopState(event: PopStateEvent): void {
    const nextIndex = Number(event.state?.index ?? historyIndex - 1);
    const direction = nextIndex < historyIndex ? 'back' : 'forward';
    void navigate(location.pathname, { push: false, direction, index: nextIndex });
  }

  document.addEventListener('click', onClick);
  window.addEventListener('popstate', onPopState);
  render(current);
  history.replaceState({ path: current.path, prev: null, index: historyIndex }, '', current.path);

  return {
    navigate,
    currentRoute: () => current,
    currentScene: () => scene,
    dispose() {
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', onPopState);
      cleanupPageTransition();
      pageTransition.dispose();
      stopVisibility?.();
      scene?.dispose();
      scene = null;
    },
  };
}
