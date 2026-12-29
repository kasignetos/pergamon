export type PageDirection = 'forward' | 'back';

export interface PageTransitionContext {
  incoming: HTMLElement;
  outgoing?: HTMLElement;
  direction: PageDirection;
  reducedMotion: boolean;
}

export interface PageTransitionInstance {
  play(): void | Promise<void>;
  cancel?(): void;
  dispose?(): void;
}

export interface PageTransitionDefinition {
  id: string;
  create(context: PageTransitionContext): PageTransitionInstance;
}

export class PageTransitionRegistry {
  private readonly definitions = new Map<string, PageTransitionDefinition>();

  register(definition: PageTransitionDefinition): () => void {
    this.definitions.set(definition.id, definition);
    return () => {
      if (this.definitions.get(definition.id) === definition) this.definitions.delete(definition.id);
    };
  }

  get(id: string): PageTransitionDefinition | undefined {
    return this.definitions.get(id);
  }

  has(id: string): boolean {
    return this.definitions.has(id);
  }
}

function noop(): PageTransitionInstance {
  return { play() {}, cancel() {}, dispose() {} };
}

function animations(context: PageTransitionContext, token: string): PageTransitionInstance {
  const animations: Animation[] = [];
  const start = (target: HTMLElement | undefined, frames: Keyframe[], options: KeyframeAnimationOptions): void => {
    if (!target || typeof target.animate !== 'function') return;
    animations.push(target.animate(frames, { fill: 'both', ...options }));
  };
  const sign = context.direction === 'back' ? -1 : 1;
  if (token === 'motion.page.fade') {
    start(context.outgoing, [{ opacity: '1' }, { opacity: '0' }], { duration: 220, easing: 'ease-out' });
    start(context.incoming, [{ opacity: '0' }, { opacity: '1' }], { duration: 220, easing: 'ease-out' });
  } else {
    start(context.outgoing, [{ transform: 'translateX(0)', opacity: '1' }, { transform: `translateX(${-24 * sign}px)`, opacity: '0' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    start(context.incoming, [{ transform: `translateX(${24 * sign}px)`, opacity: '0' }, { transform: 'translateX(0)', opacity: '1' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  context.incoming.dataset.pPageMotion = token;
  if (context.outgoing) context.outgoing.dataset.pPageMotion = token;
  return {
    play: () => Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => undefined),
    cancel: () => animations.forEach((animation) => animation.cancel()),
    dispose: () => animations.forEach((animation) => animation.cancel()),
  };
}

const INSTANT: PageTransitionDefinition = {
  id: 'motion.page.instant',
  create: () => noop(),
};

const FADE: PageTransitionDefinition = {
  id: 'motion.page.fade',
  create: (context) => animations(context, 'motion.page.fade'),
};

const SLIDE: PageTransitionDefinition = {
  id: 'motion.page.slide',
  create: (context) => animations(context, 'motion.page.slide'),
};

export function createDefaultPageTransitionRegistry(): PageTransitionRegistry {
  const registry = new PageTransitionRegistry();
  for (const definition of [INSTANT, FADE, SLIDE]) registry.register(definition);
  return registry;
}

function detectReducedMotion(): boolean {
  return typeof globalThis.matchMedia === 'function'
    && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class PageTransitionController {
  readonly registry: PageTransitionRegistry;
  private reducedMotion: boolean;
  private active: PageTransitionInstance | null = null;

  constructor(registry: PageTransitionRegistry = createDefaultPageTransitionRegistry(), reducedMotion = detectReducedMotion()) {
    this.registry = registry;
    this.reducedMotion = reducedMotion;
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  async run(context: PageTransitionContext, token: string): Promise<void> {
    this.cancel();
    if (this.reducedMotion) return;
    const definition = this.registry.get(token);
    if (!definition) return;
    const instance = definition.create({ ...context, reducedMotion: this.reducedMotion });
    this.active = instance;
    try {
      await instance.play();
    } catch {
      // page transition failure must not block navigation
    } finally {
      if (this.active === instance) this.active = null;
    }
  }

  cancel(): void {
    const instance = this.active;
    if (!instance) return;
    this.active = null;
    try {
      if (instance.cancel) instance.cancel();
      else instance.dispose?.();
    } catch { /* page cleanup must not block navigation */ }
  }

  dispose(): void {
    this.cancel();
  }
}
