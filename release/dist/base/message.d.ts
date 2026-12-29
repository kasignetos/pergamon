import type { Scope } from './scope.js';
import type { Dispose } from './lifecycle.js';
export type MessageScope = 'self' | 'container' | 'page' | 'environment';
export interface Message<T = unknown> {
    type: string;
    sourceId?: string;
    targetId?: string;
    scope?: string;
    payload?: T;
}
export interface MessageSubscription {
    scope?: string | Scope;
    handler: (message: Message) => void;
    dispose: () => void;
}
/**
 * L1 的最小消息总线。scope 为空表示页面级广播；后续可替换为带路径索引的调度器。
 */
export declare class Environment {
    readonly pageScope: string;
    private readonly subscriptions;
    constructor(pageScope: string);
    subscribe(handler: (message: Message) => void, scope?: string | Scope): MessageSubscription;
    dispatch(message: Message): void;
    dispose(): void;
}
export interface ActionContext {
    action: string;
    sourceId?: string;
    controlType?: string;
    params?: Record<string, unknown>;
    payload?: unknown;
}
export type ActionHandler = (context: ActionContext) => Message | void;
export interface ActionTrace {
    action: string;
    sourceId?: string;
    controlType?: string;
    params?: Record<string, unknown>;
    at: number;
}
export declare class ActionRegistry {
    private readonly handlers;
    private readonly traceHandlers;
    register(name: string, handler: ActionHandler): () => void;
    run(name: string, context: Omit<ActionContext, 'action'>): Message | void;
    has(name: string): boolean;
    onRun(handler: (trace: ActionTrace) => void): Dispose;
    trace(name: string, context: Omit<ActionContext, 'action'>): void;
}
