import type { Scope } from './scope.ts';
import type { Dispose } from './lifecycle.ts';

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
export class Environment {
  readonly pageScope: string;
  private readonly subscriptions = new Set<MessageSubscription>();

  constructor(pageScope: string) {
    this.pageScope = pageScope;
  }

  subscribe(handler: (message: Message) => void, scope: string | Scope = this.pageScope): MessageSubscription {
    const subscription: MessageSubscription = {
      scope,
      handler,
      dispose: () => {
        this.subscriptions.delete(subscription);
      },
    };
    this.subscriptions.add(subscription);
    return subscription;
  }

  dispatch(message: Message): void {
    const scope = message.scope ?? this.pageScope;
    for (const subscription of [...this.subscriptions]) {
      if (subscription.scope === undefined) {
        subscription.handler(message);
      } else if (typeof subscription.scope === 'string') {
        if (subscription.scope === scope || subscription.scope === this.pageScope) subscription.handler(message);
      } else if (subscription.scope.isActive()) {
        subscription.handler(message);
      }
    }
  }

  dispose(): void {
    for (const subscription of [...this.subscriptions]) subscription.dispose();
  }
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

export class ActionRegistry {
  private readonly handlers = new Map<string, ActionHandler>();
  private readonly traceHandlers = new Set<(trace: ActionTrace) => void>();

  register(name: string, handler: ActionHandler): () => void {
    this.handlers.set(name, handler);
    return () => {
      if (this.handlers.get(name) === handler) this.handlers.delete(name);
    };
  }

  run(name: string, context: Omit<ActionContext, 'action'>): Message | void {
    this.trace(name, context);
    const handler = this.handlers.get(name);
    if (!handler) return undefined;
    return handler({ action: name, ...context });
  }

  has(name: string): boolean {
    return this.handlers.has(name);
  }

  onRun(handler: (trace: ActionTrace) => void): Dispose {
    this.traceHandlers.add(handler);
    return () => this.traceHandlers.delete(handler);
  }

  trace(name: string, context: Omit<ActionContext, 'action'>): void {
    const trace: ActionTrace = {
      action: name,
      sourceId: context.sourceId,
      controlType: context.controlType,
      params: context.params,
      at: Date.now(),
    };
    for (const handler of [...this.traceHandlers]) handler(trace);
  }
}
