import { ActionRegistry, DomRenderer, Environment, createDefaultProviders, createScene, } from "../base/index.js";
function normalizePath(path) {
    return path.replace(/\/+$/, '') || '/';
}
/** 静态 HTML 为第一等产物；首屏和站内导航都先取 HTML，再 hydrate。 */
export function startPergamonRuntime(options) {
    const { site, host } = options;
    const routeMap = new Map(site.routes.map((route) => [route.path, route]));
    const fallback = site.routes[0];
    if (!fallback)
        throw new Error('Pergamon runtime: site has no routes');
    const providers = options.providers ?? createDefaultProviders();
    const actions = options.actions ?? new ActionRegistry();
    const renderer = new DomRenderer();
    let scene = null;
    let current = routeFor(location.pathname);
    let stopVisibility = null;
    let navigationSeq = 0;
    if (!actions.has('navigate')) {
        actions.register('navigate', (context) => {
            const href = typeof context.params?.href === 'string' ? context.params.href : '';
            if (href)
                void navigate(href);
        });
    }
    if (!actions.has('scrollTop')) {
        actions.register('scrollTop', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    }
    function routeFor(path) {
        return routeMap.get(normalizePath(path)) ?? fallback;
    }
    function makeScene(route) {
        return createScene(site, route, {
            providers,
            actions,
            controlRenderers: options.controlRenderers,
            opaqueControls: options.opaqueControls,
            environment: new Environment(route.path),
        });
    }
    function render(route, fetchedHtml) {
        stopVisibility?.();
        stopVisibility = null;
        scene?.dispose();
        scene = null;
        if (fetchedHtml) {
            const doc = new DOMParser().parseFromString(fetchedHtml, 'text/html');
            const nextApp = doc.querySelector('#app');
            if (nextApp)
                host.replaceChildren(...[...nextApp.childNodes].map((node) => document.importNode(node, true)));
        }
        const staticRoot = host.querySelector('.p-root');
        const nextScene = makeScene(route);
        const root = staticRoot?.dataset.pId === route.root.id
            ? renderer.hydrate(nextScene, host)
            : renderer.render(nextScene, host);
        scene = nextScene;
        stopVisibility = renderer.observeVisibility(nextScene, root);
        root.dataset.runtimeHydrated = 'true';
        current = route;
        document.title = `${route.title} · ${site.title}`;
        options.onRoute?.(route);
    }
    async function fetchApp(path) {
        try {
            const response = await fetch(path, {
                headers: { 'X-Pergamon-Navigation': '1' },
                cache: 'no-store',
                credentials: 'same-origin',
            });
            if (!response.ok)
                return null;
            return await response.text();
        }
        catch {
            return null;
        }
    }
    async function navigate(path, navigateOptions = {}) {
        const next = routeFor(path);
        if (next.path === current.path && !navigateOptions.html)
            return;
        const token = ++navigationSeq;
        const from = current.path;
        const html = navigateOptions.html ?? await fetchApp(next.path);
        if (token !== navigationSeq)
            return;
        render(next, html ?? undefined);
        if (navigateOptions.push !== false) {
            history.pushState({ path: next.path, prev: from }, '', next.path);
        }
        window.scrollTo(0, 0);
    }
    function onClick(event) {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
            return;
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const anchor = target.closest('a[href]');
        if (!anchor)
            return;
        if (anchor.target || anchor.hasAttribute('download'))
            return;
        const url = new URL(anchor.href, location.href);
        if (url.origin !== location.origin)
            return;
        if (!routeMap.has(normalizePath(url.pathname)))
            return;
        event.preventDefault();
        void navigate(url.pathname);
    }
    function onPopState() {
        void navigate(location.pathname, { push: false });
    }
    document.addEventListener('click', onClick);
    window.addEventListener('popstate', onPopState);
    render(current);
    history.replaceState({ path: current.path, prev: null }, '', current.path);
    return {
        navigate,
        currentRoute: () => current,
        currentScene: () => scene,
        dispose() {
            document.removeEventListener('click', onClick);
            window.removeEventListener('popstate', onPopState);
            stopVisibility?.();
            scene?.dispose();
            scene = null;
        },
    };
}
