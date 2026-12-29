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
export declare class MotionRegistry {
    private readonly definitions;
    register(definition: MotionDefinition): () => void;
    get(id: string): MotionDefinition | undefined;
    has(id: string): boolean;
    list(): string[];
}
export declare const MOTION_PROFILES: Record<string, import('./ir.js').IRMotionSpec>;
export declare const MOTION_PROFILE_IDS: string[];
export declare const DEFAULT_MOTION_TOKENS: string[];
/** 合并 profile 与局部覆盖；局部 token 优先。 */
export declare function resolveMotionSpec(spec: import('./ir.js').IRMotionSpec | undefined): import('./ir.js').IRMotionSpec | undefined;
export declare function createDefaultMotionRegistry(): MotionRegistry;
/**
 * Scene 级动画控制器：解析 token、取消旧动画、按目标跟踪实例。
 * 只接受 DOM target；没有 DOM 的 canvas/opaque 内部动画由实现自己负责。
 */
export declare class MotionController {
    readonly registry: MotionRegistry;
    private reducedMotion;
    private readonly active;
    private readonly traceHandlers;
    constructor(registry?: MotionRegistry, reducedMotion?: boolean);
    setReducedMotion(value: boolean): void;
    onTrace(handler: (trace: MotionTrace) => void): () => void;
    private trace;
    transition(target: HTMLElement, transition: MotionTransition, token: string): void;
    presence(target: HTMLElement, phase: PresencePhase, token: string): void;
    loop(target: HTMLElement, active: boolean, token: string): void;
    private mark;
    private store;
    private play;
    private cancelKind;
    cancel(target: HTMLElement): void;
    dispose(): void;
}
