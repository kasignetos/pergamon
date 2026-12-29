export class MotionRegistry {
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
    list() {
        return [...this.definitions.keys()];
    }
}
function noopInstance() {
    return { play() { }, cancel() { }, finish() { }, dispose() { } };
}
function animateTarget(context, keyframes, options) {
    if (context.reducedMotion || typeof context.target.animate !== 'function') {
        return noopInstance();
    }
    let animation;
    try {
        animation = context.target.animate(keyframes, {
            duration: options.duration,
            easing: options.easing ?? 'linear',
            fill: options.fill ?? 'none',
        });
    }
    catch {
        return noopInstance();
    }
    return {
        play() { },
        cancel() { animation.cancel(); },
        finish() { try {
            animation.finish();
        }
        catch { /* already cancelled */ } },
        dispose() { animation.cancel(); },
    };
}
const INSTANT = {
    id: 'motion.instant',
    kind: 'transition',
    create: () => noopInstance(),
};
const PRESS = {
    id: 'motion.press',
    kind: 'transition',
    create: (context) => animateTarget(context, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.965)' },
        { transform: 'scale(1)' },
    ], { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' }),
};
const SPRING = {
    id: 'motion.spring',
    kind: 'transition',
    create: (context) => animateTarget(context, [
        { transform: 'scale(0.96)' },
        { transform: 'scale(1.018)' },
        { transform: 'scale(1)' },
    ], { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1.12)' }),
};
const FADE = {
    id: 'motion.fade',
    kind: 'transition',
    create: (context) => animateTarget(context, [
        { opacity: '0.35' },
        { opacity: '1' },
    ], { duration: 180, easing: 'ease-out' }),
};
const LINEAR = {
    id: 'motion.linear',
    kind: 'transition',
    create: (context) => animateTarget(context, [
        { opacity: '1', transform: 'translateY(0)' },
        { opacity: '0.65', transform: 'translateY(4px)' },
        { opacity: '1', transform: 'translateY(0)' },
    ], { duration: 160, easing: 'linear' }),
};
const PRESENCE_INSTANT = {
    id: 'motion.presence.instant',
    kind: 'presence',
    create: () => noopInstance(),
};
const PRESENCE_FADE = {
    id: 'motion.presence.fade',
    kind: 'presence',
    create: (context) => animateTarget(context, context.phase === 'exit'
        ? [{ opacity: '1' }, { opacity: '0' }]
        : [{ opacity: '0' }, { opacity: '1' }], { duration: 180, easing: 'ease-out' }),
};
const PRESENCE_FADE_UP = {
    id: 'motion.presence.fade-up',
    kind: 'presence',
    create: (context) => animateTarget(context, context.phase === 'exit'
        ? [{ opacity: '1', transform: 'translateY(0)' }, { opacity: '0', transform: 'translateY(8px)' }]
        : [{ opacity: '0', transform: 'translateY(8px)' }, { opacity: '1', transform: 'translateY(0)' }], { duration: 220, easing: 'ease-out' }),
};
const PRESENCE_SLIDE = {
    id: 'motion.presence.slide',
    kind: 'presence',
    create: (context) => animateTarget(context, context.phase === 'exit'
        ? [{ transform: 'translateX(0)', opacity: '1' }, { transform: 'translateX(-12px)', opacity: '0' }]
        : [{ transform: 'translateX(12px)', opacity: '0' }, { transform: 'translateX(0)', opacity: '1' }], { duration: 220, easing: 'ease-out' }),
};
const LOOP_SPINNER = {
    id: 'motion.loop.spinner',
    kind: 'loop',
    create: ({ target }) => {
        target.classList.add('is-p-waiting');
        return {
            play() { },
            cancel() { target.classList.remove('is-p-waiting'); },
            dispose() { target.classList.remove('is-p-waiting'); },
        };
    },
};
const LOOP_PULSE = {
    id: 'motion.loop.pulse',
    kind: 'loop',
    create: ({ target }) => {
        target.classList.add('is-p-pulsing');
        return {
            play() { },
            cancel() { target.classList.remove('is-p-pulsing'); },
            dispose() { target.classList.remove('is-p-pulsing'); },
        };
    },
};
const LOOP_SKELETON = {
    id: 'motion.loop.skeleton',
    kind: 'loop',
    create: ({ target }) => {
        target.classList.add('is-p-skeleton');
        return {
            play() { },
            cancel() { target.classList.remove('is-p-skeleton'); },
            dispose() { target.classList.remove('is-p-skeleton'); },
        };
    },
};
export const MOTION_PROFILES = {
    'motion.profile.metro': {
        transition: 'motion.press',
        enter: 'motion.presence.fade-up',
        exit: 'motion.presence.fade',
        waiting: 'motion.loop.spinner',
        page: { forward: 'motion.page.slide', back: 'motion.page.slide' },
    },
    'motion.profile.quiet': {
        transition: 'motion.instant',
        enter: 'motion.presence.instant',
        exit: 'motion.presence.instant',
        waiting: 'motion.presence.instant',
        page: { forward: 'motion.page.instant', back: 'motion.page.instant' },
    },
};
export const MOTION_PROFILE_IDS = Object.keys(MOTION_PROFILES);
export const DEFAULT_MOTION_TOKENS = [
    'motion.instant', 'motion.press', 'motion.spring', 'motion.fade', 'motion.linear',
    'motion.presence.instant', 'motion.presence.fade', 'motion.presence.fade-up', 'motion.presence.slide',
    'motion.loop.spinner', 'motion.loop.pulse', 'motion.loop.skeleton',
    'motion.page.instant', 'motion.page.fade', 'motion.page.slide',
];
/** 合并 profile 与局部覆盖；局部 token 优先。 */
export function resolveMotionSpec(spec) {
    if (!spec)
        return undefined;
    const profile = spec.profile ? MOTION_PROFILES[spec.profile] : undefined;
    if (!profile)
        return spec;
    return {
        ...profile,
        ...spec,
        page: { ...(profile.page ?? {}), ...(spec.page ?? {}) },
        scope: { ...(profile.scope ?? {}), ...(spec.scope ?? {}) },
        profile: spec.profile,
    };
}
export function createDefaultMotionRegistry() {
    const registry = new MotionRegistry();
    for (const definition of [
        INSTANT, PRESS, SPRING, FADE, LINEAR,
        PRESENCE_INSTANT, PRESENCE_FADE, PRESENCE_FADE_UP, PRESENCE_SLIDE,
        LOOP_SPINNER, LOOP_PULSE, LOOP_SKELETON,
    ])
        registry.register(definition);
    return registry;
}
function detectReducedMotion() {
    return typeof globalThis.matchMedia === 'function'
        && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
/**
 * Scene 级动画控制器：解析 token、取消旧动画、按目标跟踪实例。
 * 只接受 DOM target；没有 DOM 的 canvas/opaque 内部动画由实现自己负责。
 */
export class MotionController {
    registry;
    reducedMotion;
    active = new Map();
    traceHandlers = new Set();
    constructor(registry = createDefaultMotionRegistry(), reducedMotion = detectReducedMotion()) {
        this.registry = registry;
        this.reducedMotion = reducedMotion;
    }
    setReducedMotion(value) {
        this.reducedMotion = value;
    }
    onTrace(handler) {
        this.traceHandlers.add(handler);
        return () => this.traceHandlers.delete(handler);
    }
    trace(trace) {
        const event = { ...trace, at: Date.now() };
        for (const handler of [...this.traceHandlers])
            handler(event);
    }
    transition(target, transition, token) {
        if (this.reducedMotion)
            return;
        const definition = this.registry.get(token);
        if (!definition || definition.kind !== 'transition')
            return;
        this.cancelKind(target, 'transition');
        this.mark(target, token, transition.from, transition.to);
        let instance;
        try {
            instance = definition.create({
                target,
                from: transition.from,
                to: transition.to,
                activity: transition.activity,
                reducedMotion: this.reducedMotion,
            });
        }
        catch {
            return;
        }
        this.store(target, 'transition', instance);
        this.play(target, 'transition', instance);
        this.trace({ kind: 'transition', token, phase: 'start', targetId: target.dataset?.pId, from: transition.from, to: transition.to });
    }
    presence(target, phase, token) {
        if (this.reducedMotion)
            return;
        const definition = this.registry.get(token);
        if (!definition || definition.kind !== 'presence')
            return;
        this.cancelKind(target, 'presence');
        this.mark(target, token, phase === 'enter' ? 'absent' : 'present', phase === 'enter' ? 'present' : 'absent');
        let instance;
        try {
            instance = definition.create({
                target,
                phase,
                reducedMotion: this.reducedMotion,
            });
        }
        catch {
            return;
        }
        this.store(target, 'presence', instance);
        this.play(target, 'presence', instance);
        this.trace({ kind: 'presence', token, phase: 'start', targetId: target.dataset?.pId, from: phase, to: phase });
    }
    loop(target, active, token) {
        if (!active) {
            this.cancelKind(target, 'loop');
            this.trace({ kind: 'loop', token, phase: 'stop', targetId: target.dataset?.pId });
            return;
        }
        if (this.reducedMotion)
            return;
        const definition = this.registry.get(token);
        if (!definition || definition.kind !== 'loop')
            return;
        this.cancelKind(target, 'loop');
        this.mark(target, token, 'idle', 'waiting');
        let instance;
        try {
            instance = definition.create({ target, reducedMotion: this.reducedMotion });
        }
        catch {
            return;
        }
        this.store(target, 'loop', instance);
        this.play(target, 'loop', instance);
        this.trace({ kind: 'loop', token, phase: 'start', targetId: target.dataset?.pId });
    }
    mark(target, token, from, to) {
        if (!target.dataset)
            return;
        target.dataset.pMotion = token;
        target.dataset.pMotionFrom = from;
        target.dataset.pMotionTo = to;
    }
    store(target, kind, instance) {
        let bucket = this.active.get(target);
        if (!bucket) {
            bucket = new Map();
            this.active.set(target, bucket);
        }
        bucket.set(kind, instance);
    }
    play(target, kind, instance) {
        try {
            void instance.play?.();
        }
        catch {
            this.cancelKind(target, kind);
        }
    }
    cancelKind(target, kind) {
        const bucket = this.active.get(target);
        const instance = bucket?.get(kind);
        if (!instance)
            return;
        bucket?.delete(kind);
        if (bucket && bucket.size === 0)
            this.active.delete(target);
        try {
            if (instance.cancel)
                instance.cancel();
            else
                instance.dispose?.();
        }
        catch { /* animation cleanup must not break UI */ }
    }
    cancel(target) {
        const bucket = this.active.get(target);
        if (!bucket)
            return;
        for (const kind of [...bucket.keys()])
            this.cancelKind(target, kind);
    }
    dispose() {
        for (const target of [...this.active.keys()])
            this.cancel(target);
        this.active.clear();
    }
}
