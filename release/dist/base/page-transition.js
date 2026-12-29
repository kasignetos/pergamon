export class PageTransitionRegistry {
    definitions = new Map();
    register(definition) {
        this.definitions.set(definition.id, definition);
        return () => {
            if (this.definitions.get(definition.id) === definition)
                this.definitions.delete(definition.id);
        };
    }
    get(id) {
        return this.definitions.get(id);
    }
    has(id) {
        return this.definitions.has(id);
    }
}
function noop() {
    return { play() { }, cancel() { }, dispose() { } };
}
function animations(context, token) {
    const animations = [];
    const start = (target, frames, options) => {
        if (!target || typeof target.animate !== 'function')
            return;
        animations.push(target.animate(frames, { fill: 'both', ...options }));
    };
    const sign = context.direction === 'back' ? -1 : 1;
    if (token === 'motion.page.fade') {
        start(context.outgoing, [{ opacity: '1' }, { opacity: '0' }], { duration: 220, easing: 'ease-out' });
        start(context.incoming, [{ opacity: '0' }, { opacity: '1' }], { duration: 220, easing: 'ease-out' });
    }
    else {
        start(context.outgoing, [{ transform: 'translateX(0)', opacity: '1' }, { transform: `translateX(${-24 * sign}px)`, opacity: '0' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
        start(context.incoming, [{ transform: `translateX(${24 * sign}px)`, opacity: '0' }, { transform: 'translateX(0)', opacity: '1' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    context.incoming.dataset.pPageMotion = token;
    if (context.outgoing)
        context.outgoing.dataset.pPageMotion = token;
    return {
        play: () => Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => undefined),
        cancel: () => animations.forEach((animation) => animation.cancel()),
        dispose: () => animations.forEach((animation) => animation.cancel()),
    };
}
const INSTANT = {
    id: 'motion.page.instant',
    create: () => noop(),
};
const FADE = {
    id: 'motion.page.fade',
    create: (context) => animations(context, 'motion.page.fade'),
};
const SLIDE = {
    id: 'motion.page.slide',
    create: (context) => animations(context, 'motion.page.slide'),
};
export function createDefaultPageTransitionRegistry() {
    const registry = new PageTransitionRegistry();
    for (const definition of [INSTANT, FADE, SLIDE])
        registry.register(definition);
    return registry;
}
function detectReducedMotion() {
    return typeof globalThis.matchMedia === 'function'
        && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export class PageTransitionController {
    registry;
    reducedMotion;
    active = null;
    constructor(registry = createDefaultPageTransitionRegistry(), reducedMotion = detectReducedMotion()) {
        this.registry = registry;
        this.reducedMotion = reducedMotion;
    }
    setReducedMotion(value) {
        this.reducedMotion = value;
    }
    async run(context, token) {
        this.cancel();
        if (this.reducedMotion)
            return;
        const definition = this.registry.get(token);
        if (!definition)
            return;
        const instance = definition.create({ ...context, reducedMotion: this.reducedMotion });
        this.active = instance;
        try {
            await instance.play();
        }
        catch {
            // page transition failure must not block navigation
        }
        finally {
            if (this.active === instance)
                this.active = null;
        }
    }
    cancel() {
        const instance = this.active;
        if (!instance)
            return;
        this.active = null;
        try {
            if (instance.cancel)
                instance.cancel();
            else
                instance.dispose?.();
        }
        catch { /* page cleanup must not block navigation */ }
    }
    dispose() {
        this.cancel();
    }
}
