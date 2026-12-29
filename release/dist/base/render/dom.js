import { WaitingIndicator } from "./waiting.js";
import { renderSceneMarkup } from "./markup.js";
export class DomRenderer {
    render(scene, host, options = {}) {
        host.innerHTML = renderSceneMarkup(scene);
        const root = host.querySelector('.p-root');
        if (!root)
            throw new Error('DomRenderer: root markup missing');
        root.dataset.rendered = 'true';
        this.attach(scene, root, options);
        return root;
    }
    /** 静态 HTML 已经是同一棵 IR 的渲染结果；只绑定事件，不替换 DOM。 */
    hydrate(scene, host, options = {}) {
        const root = host.querySelector('.p-root');
        if (!root)
            return this.render(scene, host, options);
        root.dataset.hydrated = 'true';
        this.attach(scene, root, options);
        return root;
    }
    /** 内容离屏时失活视觉 scope；控制器的 keepAlive scope 不会被观察。 */
    observeVisibility(scene, root, rootMargin = '160px 0px') {
        if (typeof IntersectionObserver === 'undefined')
            return () => { };
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                const element = entry.target;
                const scope = scene.scopes.get(element.dataset.pScope ?? '');
                if (!scope)
                    continue;
                if (entry.isIntersecting)
                    scope.activate();
                else
                    scope.deactivate();
            }
        }, { rootMargin });
        root.querySelectorAll('[data-p-scope]').forEach((element) => observer.observe(element));
        return () => observer.disconnect();
    }
    attach(scene, root, options) {
        this.attachControls(scene, root, options);
        this.attachContent(scene, root);
        this.attachPresence(scene, root);
        this.attachWaiting(scene, root);
    }
    attachControls(scene, root, options) {
        for (const primitive of scene.nodes.values()) {
            if (primitive.kind !== 'control' || primitive === scene.root)
                continue;
            const control = primitive;
            const ir = control.ir;
            const element = root.querySelector(`[data-p-id="${cssEscape(control.id)}"]`);
            if (!element)
                continue;
            this.syncControl(control, element);
            if (element.dataset.pBound === 'true') {
                options.onControl?.(control, element);
                continue;
            }
            element.dataset.pBound = 'true';
            if (!scene.opaqueControls?.has(ir.type) && !scene.controlRenderers?.has(ir.type)) {
                control.onTransition((transition) => {
                    element.dataset.pStatus = transition.to;
                    const token = ir.motion?.states?.[transition.to]
                        ?? ir.motion?.transition
                        ?? scene.site.motion?.transition
                        ?? scene.site.motion?.default;
                    if (!token)
                        return;
                    scene.motion.transition(element, transition, token);
                });
            }
            const opaque = scene.opaqueControls?.get(ir.type);
            if (opaque) {
                this.attachOpaque(scene, control, element, opaque);
                options.onControl?.(control, element);
                continue;
            }
            const customRenderer = scene.controlRenderers?.get(ir.type);
            if (customRenderer) {
                const cleanup = customRenderer.hydrate?.({ scene, control, element });
                if (typeof cleanup === 'function')
                    scene.addCleanup(cleanup);
                options.onControl?.(control, element);
                continue;
            }
            if (ir.type === 'link') {
                element.addEventListener('click', (event) => {
                    if (control.state.disabled === true) {
                        event.preventDefault();
                        return;
                    }
                    if (control.actions.length > 0)
                        event.preventDefault();
                    control.invoke('activate', { href: control.state.href });
                });
            }
            else if (ir.type === 'button') {
                element.addEventListener('click', () => {
                    if (control.state.disabled === true)
                        return;
                    control.invoke('activate', { label: control.state.label });
                });
            }
            else if (ir.type === 'switch') {
                element.addEventListener('click', () => {
                    const checked = !(control.state.checked === true);
                    control.setState({ checked });
                    element.setAttribute('aria-checked', String(checked));
                    element.toggleAttribute('data-checked', checked);
                    control.invoke('change', { checked });
                });
            }
            else if (ir.type === 'checkbox') {
                const input = element.querySelector('input[type="checkbox"]');
                input?.addEventListener('change', () => {
                    const checked = input.checked;
                    control.setState({ checked });
                    element.toggleAttribute('data-checked', checked);
                    control.invoke('change', { checked });
                });
            }
            else if (ir.type === 'slider') {
                const input = element.querySelector('input[type="range"]');
                const output = element.querySelector('.p-slider-value');
                const fill = element.querySelector('.p-slider-fill');
                const update = () => {
                    if (!input)
                        return;
                    const value = Number(input.value);
                    control.setState({ value });
                    if (output) {
                        const unit = String(control.appearance?.tokens?.unit ?? '%');
                        output.textContent = `${value}${unit}`;
                    }
                    if (fill) {
                        const percent = percentOf(value, control.state);
                        fill.style.width = `${percent}%`;
                        fill.parentElement?.style.setProperty('--p-slider-progress', `${percent}%`);
                    }
                };
                input?.addEventListener('input', () => {
                    update();
                    control.invoke('input', { value: Number(input.value) });
                });
                input?.addEventListener('change', () => {
                    update();
                    control.invoke('change', { value: Number(input?.value ?? 0) });
                });
            }
            else if (ir.type === 'hamburger') {
                element.addEventListener('click', () => {
                    const open = !(control.state.open === true);
                    control.setState({ open });
                    element.setAttribute('aria-expanded', String(open));
                    element.toggleAttribute('data-open', open);
                    control.invoke('toggle', { open });
                });
            }
            options.onControl?.(control, element);
        }
    }
    attachOpaque(scene, control, element, definition) {
        const surface = element.querySelector('[data-p-surface]');
        if (!surface) {
            element.dataset.pOpaqueError = 'surface-missing';
            return;
        }
        const abort = new AbortController();
        let instance;
        try {
            instance = definition.mount({
                scene,
                control,
                root: element,
                surface,
                bounds: () => surface.getBoundingClientRect(),
                signal: abort.signal,
            });
        }
        catch (error) {
            element.dataset.pOpaqueError = String(error);
            console.error(`Pergamon opaque mount failed: ${control.id}`, error);
            return;
        }
        let disposed = false;
        let observer = null;
        const resize = () => {
            if (disposed)
                return;
            try {
                instance?.resize?.(surface.getBoundingClientRect(), window.devicePixelRatio || 1);
            }
            catch (error) {
                console.error(`Pergamon opaque resize failed: ${control.id}`, error);
            }
        };
        const setActive = (active) => {
            if (disposed)
                return;
            try {
                if (active)
                    instance?.resume?.();
                else
                    instance?.suspend?.();
            }
            catch (error) {
                console.error(`Pergamon opaque scope update failed: ${control.id}`, error);
            }
        };
        const offScope = control.scope.onActiveChange(setActive);
        const offState = control.onStateChange((state) => {
            if (disposed)
                return;
            try {
                instance?.update?.(state);
            }
            catch (error) {
                console.error(`Pergamon opaque update failed: ${control.id}`, error);
            }
        });
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(resize);
            observer.observe(surface);
        }
        queueMicrotask(() => {
            resize();
            if (!control.scope.isActive())
                setActive(false);
        });
        element.dataset.pOpaqueMounted = 'true';
        scene.addCleanup(() => {
            if (disposed)
                return;
            disposed = true;
            observer?.disconnect();
            offScope();
            offState();
            abort.abort();
            try {
                instance?.dispose();
            }
            catch (error) {
                console.error(`Pergamon opaque dispose failed: ${control.id}`, error);
            }
        });
    }
    syncControl(control, element) {
        const ir = control.ir;
        if (ir.type === 'switch') {
            const checked = control.state.checked === true;
            element.setAttribute('aria-checked', String(checked));
            element.toggleAttribute('data-checked', checked);
        }
        else if (ir.type === 'checkbox') {
            const checked = control.state.checked === true;
            const input = element.querySelector('input[type="checkbox"]');
            if (input)
                input.checked = checked;
            element.toggleAttribute('data-checked', checked);
        }
        else if (ir.type === 'slider') {
            const input = element.querySelector('input[type="range"]');
            const output = element.querySelector('.p-slider-value');
            const fill = element.querySelector('.p-slider-fill');
            const value = Number(control.state.value ?? 0);
            if (input)
                input.value = String(value);
            if (output)
                output.textContent = `${value}${String(control.appearance?.tokens?.unit ?? '%')}`;
            if (fill) {
                const percent = percentOf(value, control.state);
                fill.style.width = `${percent}%`;
                fill.parentElement?.style.setProperty('--p-slider-progress', `${percent}%`);
            }
        }
        else if (ir.type === 'hamburger') {
            const open = control.state.open === true;
            element.setAttribute('aria-expanded', String(open));
            element.toggleAttribute('data-open', open);
        }
        if (typeof control.state.status === 'string' && control.state.status) {
            element.setAttribute('data-p-status', control.state.status);
        }
    }
    attachWaiting(scene, root) {
        for (const node of scene.nodes.values()) {
            const token = node.ir.motion?.waiting ?? scene.site.motion?.waiting;
            if (!token)
                continue;
            if (node.kind === 'control') {
                const type = node.ir.type;
                if (scene.opaqueControls?.has(type) || scene.controlRenderers?.has(type))
                    continue;
            }
            const element = root.querySelector(`[data-p-id="${cssEscape(node.id)}"]`);
            if (!element || element.dataset.pWaitingBound === 'true')
                continue;
            element.dataset.pWaitingBound = 'true';
            const indicator = new WaitingIndicator(scene, element, token);
            scene.addCleanup(() => indicator.dispose());
        }
    }
    attachPresence(scene, root) {
        for (const node of scene.nodes.values()) {
            if (node === scene.root)
                continue;
            const ir = node.ir;
            const motion = ir.motion;
            if (!motion || (!motion.enter && !motion.scope))
                continue;
            if (node.kind === 'control') {
                const type = ir.type;
                if (scene.opaqueControls?.has(type) || scene.controlRenderers?.has(type))
                    continue;
            }
            const element = root.querySelector(`[data-p-id="${cssEscape(node.id)}"]`);
            if (!element || element.dataset.pPresenceBound === 'true')
                continue;
            element.dataset.pPresenceBound = 'true';
            const enterToken = motion.enter ?? scene.site.motion?.enter;
            if (enterToken)
                scene.motion.presence(element, 'enter', enterToken);
            if (motion.scope ?? scene.site.motion?.scope) {
                const scopeMotion = motion.scope ?? scene.site.motion?.scope;
                if (node.scope === scene.pageScope)
                    continue;
                const off = node.scope.onActiveChange((active) => {
                    const token = active ? scopeMotion?.enter : scopeMotion?.exit;
                    if (token)
                        scene.motion.presence(element, active ? 'enter' : 'exit', token);
                });
                scene.addCleanup(off);
            }
        }
    }
    attachContent(scene, root) {
        for (const primitive of scene.nodes.values()) {
            if (primitive.kind !== 'content')
                continue;
            const content = primitive;
            const element = root.querySelector(`[data-p-id="${cssEscape(content.id)}"]`);
            if (element && element.dataset.pBound !== 'true') {
                element.dataset.pBound = 'true';
                content.onMessage((message) => {
                    if (message.type === 'theme')
                        element.setAttribute('data-theme-message', String(message.payload ?? ''));
                });
            }
        }
    }
}
function percentOf(value, state) {
    const min = Number(state.min ?? 0);
    const max = Number(state.max ?? 100);
    if (!(max > min))
        return 0;
    return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}
function cssEscape(value) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        return CSS.escape(value);
    return value.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}
