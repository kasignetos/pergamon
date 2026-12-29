export type ScopeVisibility = 'page' | 'viewport' | 'persistent' | 'functional';
export interface ScopeConfig {
    visibility?: ScopeVisibility;
    keepAlive?: boolean;
    parent?: string;
}
export interface LifecycleConfig {
    mount?: 'eager' | 'lazy';
    unmount?: 'dispose' | 'retain';
    resources?: string[];
}
export interface MotionConfig {
    profile?: string;
    default?: string;
    transition?: string;
    states?: Record<string, string>;
    enter?: string;
    exit?: string;
    waiting?: string;
    hint?: string;
    scope?: {
        enter?: string;
        exit?: string;
    };
    page?: {
        forward?: string;
        back?: string;
    };
}
export interface LayoutConfig {
    mode?: 'anchor' | 'row' | 'column' | 'grid';
    anchor?: string;
    offset?: {
        x?: number | string;
        y?: number | string;
    };
    size?: {
        width?: number | string;
        height?: number | string;
        minWidth?: number | string;
        maxWidth?: number | string;
        minHeight?: number | string;
        maxHeight?: number | string;
    };
    width?: number | string;
    maxWidth?: number | string;
    overflow?: 'visible' | 'hidden' | 'auto' | 'clip';
    responsive?: Array<Record<string, unknown>>;
    gap?: number | string;
    wrap?: boolean;
    columns?: number | string;
    rows?: number | string;
    align?: string;
    justify?: string;
    layer?: number;
    order?: number;
}
export interface BlockConfig {
    content: string;
    scope?: ScopeVisibility | ScopeConfig;
    lifecycle?: LifecycleConfig;
    layout?: LayoutConfig;
    motion?: MotionConfig;
}
export interface ElementConfig {
    type: string;
    id?: string;
    role?: string;
    source?: string;
    content?: string;
    scope?: ScopeVisibility | ScopeConfig;
    lifecycle?: LifecycleConfig;
    layout?: LayoutConfig;
    motion?: MotionConfig;
    children?: ElementConfig[];
}
export interface SourceConfig {
    provider: string;
    path: string;
    options?: Record<string, unknown>;
}
export interface PageConfig {
    title: string;
    description?: string;
    layout?: string | Record<string, unknown>;
    blocks?: BlockConfig[];
    elements?: ElementConfig[];
    nav?: string;
    order?: number;
    motion?: MotionConfig;
    meta?: Record<string, unknown>;
}
export interface SiteConfig {
    title: string;
    baseUrl?: string;
    lang?: string;
    description?: string;
}
export interface PergamonConfig {
    pergamon: 1 | number;
    site: SiteConfig;
    theme?: string | Record<string, unknown>;
    motion?: MotionConfig;
    sources: Record<string, SourceConfig>;
    pages: Record<string, PageConfig>;
    routes: Record<string, string>;
    build?: Record<string, unknown>;
}
export interface PergamonIssue {
    code: string;
    severity: 'error' | 'warning';
    path: string;
    message: string;
}
export interface PergamonValidationOptions {
    providerIds?: string[];
    motionTokens?: string[];
    motionProfiles?: string[];
    elementTypes?: string[];
    strict?: boolean;
}
