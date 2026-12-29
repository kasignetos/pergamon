export type MotionKind = 'transition' | 'presence' | 'loop';
export type PresencePhase = 'enter' | 'exit';

export interface MotionTransition {
  from: string;
  to: string;
  activity: string;
}

export interface MotionContext {
  target: HTMLElement;
  from?: string;
  to?: string;
  activity?: string;
  phase?: PresencePhase;
  reducedMotion: boolean;
}

export interface MotionTrace {
  kind: MotionKind;
  token: string;
  phase: 'start' | 'stop';
  targetId?: string;
  from?: string;
  to?: string;
  at: number;
}

export interface MotionInstance {
  play?(): void | Promise<void>;
  cancel?(): void;
  finish?(): void;
  dispose?(): void;
}

/**
 * 动画是状态切换的视觉实现，不是元素属性。
 * 自定义 motion 注册这个接口即可；内部实现可以用 class，但注册面保持接口。
 */
export interface MotionDefinition {
  id: string;
  kind: MotionKind;
  create(context: MotionContext): MotionInstance;
}

export class MotionRegistry {
  private readonly definitions = new Map<string, MotionDefinition>();

  register(definition: MotionDefinition): () => void {
    this.definitions.set(definition.id, definition);
    return () => {
      if (this.definitions.get(definition.id) === definition) this.definitions.delete(definition.id);
    };
  }

  get(id: string): MotionDefinition | undefined {
    return this.definitions.get(id);
  }

  has(id: string): boolean {
    return this.definitions.has(id);
  }

  list(): string[] {
    return [...this.definitions.keys()];
  }
}

interface AnimationOptions {
  duration: number;
  easing?: string;
  fill?: FillMode;
}

function noopInstance(): MotionInstance {
  return { play() {}, cancel() {}, finish() {}, dispose() {} };
}

function animateTarget(
  context: MotionContext,
  keyframes: Keyframe[],
  options: AnimationOptions,
): MotionInstance {
  if (context.reducedMotion || typeof context.target.animate !== 'function') {
    return noopInstance();
  }
  let animation: Animation;
  try {
    animation = context.target.animate(keyframes, {
      duration: options.duration,
      easing: options.easing ?? 'linear',
      fill: options.fill ?? 'none',
    });
  } catch {
    return noopInstance();
  }
  return {
    play() {},
    cancel() { animation.cancel(); },
    finish() { try { animation.finish(); } catch { /* already cancelled */ } },
    dispose() { animation.cancel(); },
  };
}

const INSTANT: MotionDefinition = {
  id: 'motion.instant',
  kind: 'transition',
  create: () => noopInstance(),
};

const PRESS: MotionDefinition = {
  id: 'motion.press',
  kind: 'transition',
  create: (context) => animateTarget(context, [
    { transform: 'scale(1)' },
    { transform: 'scale(0.965)' },
    { transform: 'scale(1)' },
  ], { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' }),
};

const SPRING: MotionDefinition = {
  id: 'motion.spring',
  kind: 'transition',
  create: (context) => animateTarget(context, [
    { transform: 'scale(0.96)' },
    { transform: 'scale(1.018)' },
    { transform: 'scale(1)' },
  ], { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1.12)' }),
};

const FADE: MotionDefinition = {
  id: 'motion.fade',
  kind: 'transition',
  create: (context) => animateTarget(context, [
    { opacity: '0.35' },
    { opacity: '1' },
  ], { duration: 180, easing: 'ease-out' }),
};

const LINEAR: MotionDefinition = {
  id: 'motion.linear',
  kind: 'transition',
  create: (context) => animateTarget(context, [
    { opacity: '1', transform: 'translateY(0)' },
    { opacity: '0.65', transform: 'translateY(4px)' },
    { opacity: '1', transform: 'translateY(0)' },
  ], { duration: 160, easing: 'linear' }),
};

const PRESENCE_INSTANT: MotionDefinition = {
  id: 'motion.presence.instant',
  kind: 'presence',
  create: () => noopInstance(),
};

const PRESENCE_FADE: MotionDefinition = {
  id: 'motion.presence.fade',
  kind: 'presence',
  create: (context) => animateTarget(context, context.phase === 'exit'
    ? [{ opacity: '1' }, { opacity: '0' }]
    : [{ opacity: '0' }, { opacity: '1' }], { duration: 180, easing: 'ease-out' }),
};

const PRESENCE_FADE_UP: MotionDefinition = {
  id: 'motion.presence.fade-up',
  kind: 'presence',
  create: (context) => animateTarget(context, context.phase === 'exit'
    ? [{ opacity: '1', transform: 'translateY(0)' }, { opacity: '0', transform: 'translateY(8px)' }]
    : [{ opacity: '0', transform: 'translateY(8px)' }, { opacity: '1', transform: 'translateY(0)' }], { duration: 220, easing: 'ease-out' }),
};

const PRESENCE_SLIDE: MotionDefinition = {
  id: 'motion.presence.slide',
  kind: 'presence',
  create: (context) => animateTarget(context, context.phase === 'exit'
    ? [{ transform: 'translateX(0)', opacity: '1' }, { transform: 'translateX(-12px)', opacity: '0' }]
    : [{ transform: 'translateX(12px)', opacity: '0' }, { transform: 'translateX(0)', opacity: '1' }], { duration: 220, easing: 'ease-out' }),
};

const LOOP_SPINNER: MotionDefinition = {
  id: 'motion.loop.spinner',
  kind: 'loop',
  create: ({ target }) => {
    target.classList.add('is-p-waiting');
    return {
      play() {},
      cancel() { target.classList.remove('is-p-waiting'); },
      dispose() { target.classList.remove('is-p-waiting'); },
    };
  },
};

const LOOP_PULSE: MotionDefinition = {
  id: 'motion.loop.pulse',
  kind: 'loop',
  create: ({ target }) => {
    target.classList.add('is-p-pulsing');
    return {
      play() {},
      cancel() { target.classList.remove('is-p-pulsing'); },
      dispose() { target.classList.remove('is-p-pulsing'); },
    };
  },
};

const LOOP_SKELETON: MotionDefinition = {
  id: 'motion.loop.skeleton',
  kind: 'loop',
  create: ({ target }) => {
    target.classList.add('is-p-skeleton');
    return {
      play() {},
      cancel() { target.classList.remove('is-p-skeleton'); },
      dispose() { target.classList.remove('is-p-skeleton'); },
    };
  },
};

export const MOTION_PROFILES: Record<string, import('./ir.ts').IRMotionSpec> = {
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
export function resolveMotionSpec(spec: import('./ir.ts').IRMotionSpec | undefined): import('./ir.ts').IRMotionSpec | undefined {
  if (!spec) return undefined;
  const profile = spec.profile ? MOTION_PROFILES[spec.profile] : undefined;
  if (!profile) return spec;
  return {
    ...profile,
    ...spec,
    page: { ...(profile.page ?? {}), ...(spec.page ?? {}) },
    scope: { ...(profile.scope ?? {}), ...(spec.scope ?? {}) },
    profile: spec.profile,
  };
}

export function createDefaultMotionRegistry(): MotionRegistry {
  const registry = new MotionRegistry();
  for (const definition of [
    INSTANT, PRESS, SPRING, FADE, LINEAR,
    PRESENCE_INSTANT, PRESENCE_FADE, PRESENCE_FADE_UP, PRESENCE_SLIDE,
    LOOP_SPINNER, LOOP_PULSE, LOOP_SKELETON,
  ]) registry.register(definition);
  return registry;
}

function detectReducedMotion(): boolean {
  return typeof globalThis.matchMedia === 'function'
    && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scene 级动画控制器：解析 token、取消旧动画、按目标跟踪实例。
 * 只接受 DOM target；没有 DOM 的 canvas/opaque 内部动画由实现自己负责。
 */
export class MotionController {
  readonly registry: MotionRegistry;
  private reducedMotion: boolean;
  private readonly active = new Map<HTMLElement, Map<MotionKind, MotionInstance>>();
  private readonly traceHandlers = new Set<(trace: MotionTrace) => void>();

  constructor(registry: MotionRegistry = createDefaultMotionRegistry(), reducedMotion = detectReducedMotion()) {
    this.registry = registry;
    this.reducedMotion = reducedMotion;
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  onTrace(handler: (trace: MotionTrace) => void): () => void {
    this.traceHandlers.add(handler);
    return () => this.traceHandlers.delete(handler);
  }

  private trace(trace: Omit<MotionTrace, 'at'>): void {
    const event = { ...trace, at: Date.now() };
    for (const handler of [...this.traceHandlers]) handler(event);
  }

  transition(target: HTMLElement, transition: MotionTransition, token: string): void {
    if (this.reducedMotion) return;
    const definition = this.registry.get(token);
    if (!definition || definition.kind !== 'transition') return;
    this.cancelKind(target, 'transition');
    this.mark(target, token, transition.from, transition.to);
    let instance: MotionInstance;
    try {
      instance = definition.create({
        target,
        from: transition.from,
        to: transition.to,
        activity: transition.activity,
        reducedMotion: this.reducedMotion,
      });
    } catch {
      return;
    }
    this.store(target, 'transition', instance);
    this.play(target, 'transition', instance);
    this.trace({ kind: 'transition', token, phase: 'start', targetId: target.dataset?.pId, from: transition.from, to: transition.to });
  }

  presence(target: HTMLElement, phase: PresencePhase, token: string): void {
    if (this.reducedMotion) return;
    const definition = this.registry.get(token);
    if (!definition || definition.kind !== 'presence') return;
    this.cancelKind(target, 'presence');
    this.mark(target, token, phase === 'enter' ? 'absent' : 'present', phase === 'enter' ? 'present' : 'absent');
    let instance: MotionInstance;
    try {
      instance = definition.create({
        target,
        phase,
        reducedMotion: this.reducedMotion,
      });
    } catch {
      return;
    }
    this.store(target, 'presence', instance);
    this.play(target, 'presence', instance);
    this.trace({ kind: 'presence', token, phase: 'start', targetId: target.dataset?.pId, from: phase, to: phase });
  }

  loop(target: HTMLElement, active: boolean, token: string): void {
    if (!active) {
      this.cancelKind(target, 'loop');
      this.trace({ kind: 'loop', token, phase: 'stop', targetId: target.dataset?.pId });
      return;
    }
    if (this.reducedMotion) return;
    const definition = this.registry.get(token);
    if (!definition || definition.kind !== 'loop') return;
    this.cancelKind(target, 'loop');
    this.mark(target, token, 'idle', 'waiting');
    let instance: MotionInstance;
    try {
      instance = definition.create({ target, reducedMotion: this.reducedMotion });
    } catch {
      return;
    }
    this.store(target, 'loop', instance);
    this.play(target, 'loop', instance);
    this.trace({ kind: 'loop', token, phase: 'start', targetId: target.dataset?.pId });
  }

  private mark(target: HTMLElement, token: string, from: string, to: string): void {
    if (!target.dataset) return;
    target.dataset.pMotion = token;
    target.dataset.pMotionFrom = from;
    target.dataset.pMotionTo = to;
  }

  private store(target: HTMLElement, kind: MotionKind, instance: MotionInstance): void {
    let bucket = this.active.get(target);
    if (!bucket) {
      bucket = new Map();
      this.active.set(target, bucket);
    }
    bucket.set(kind, instance);
  }

  private play(target: HTMLElement, kind: MotionKind, instance: MotionInstance): void {
    try {
      void instance.play?.();
    } catch {
      this.cancelKind(target, kind);
    }
  }

  private cancelKind(target: HTMLElement, kind: MotionKind): void {
    const bucket = this.active.get(target);
    const instance = bucket?.get(kind);
    if (!instance) return;
    bucket?.delete(kind);
    if (bucket && bucket.size === 0) this.active.delete(target);
    try {
      if (instance.cancel) instance.cancel();
      else instance.dispose?.();
    } catch { /* animation cleanup must not break UI */ }
  }

  cancel(target: HTMLElement): void {
    const bucket = this.active.get(target);
    if (!bucket) return;
    for (const kind of [...bucket.keys()]) this.cancelKind(target, kind);
  }


  dispose(): void {
    for (const target of [...this.active.keys()]) this.cancel(target);
    this.active.clear();
  }
}
