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
export declare class PageTransitionRegistry {
    private readonly definitions;
    register(definition: PageTransitionDefinition): () => void;
    get(id: string): PageTransitionDefinition | undefined;
    has(id: string): boolean;
}
export declare function createDefaultPageTransitionRegistry(): PageTransitionRegistry;
export declare class PageTransitionController {
    readonly registry: PageTransitionRegistry;
    private reducedMotion;
    private active;
    constructor(registry?: PageTransitionRegistry, reducedMotion?: boolean);
    setReducedMotion(value: boolean): void;
    run(context: PageTransitionContext, token: string): Promise<void>;
    cancel(): void;
    dispose(): void;
}
