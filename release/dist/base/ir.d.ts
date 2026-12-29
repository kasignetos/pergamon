/**
 * 三原语 IR（v0.1）。
 *
 * JSON 是唯一 human interface；binary 只是同一份 JSON 的压缩包装。
 * 这里不包含函数、类或 DOM：所有行为通过 type / action / provider id 引用注册表。
 */
export declare const IR_VERSION: "0.1";
export type NodeKind = 'control' | 'content' | 'canvas';
export type CanvasRole = 'container' | 'layer';
export type AnchorName = 'top-left' | 'top-center' | 'top-right' | 'center-left' | 'center' | 'center-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
export interface IROffset {
    x?: number | string;
    y?: number | string;
}
export interface IRSize {
    width?: number | string;
    height?: number | string;
    minWidth?: number | string;
    maxWidth?: number | string;
    minHeight?: number | string;
    maxHeight?: number | string;
    aspect?: number;
}
export interface IRPosition {
    anchor?: AnchorName;
    offset?: IROffset;
    size?: IRSize;
    overflow?: 'visible' | 'hidden' | 'auto' | 'clip';
    /** 只在该图层内部使用；不参与跨图层 z-index。 */
    inset?: number | string;
}
export interface IRAppearance {
    variant?: string;
    tokens?: Record<string, string | number>;
}
export interface IRAria {
    label?: string;
    role?: string;
    description?: string;
}
export interface IRLayout {
    type: string;
    gap?: number | string;
    align?: string;
    justify?: string;
    columns?: number | string;
    rows?: number | string;
    wrap?: boolean;
    [key: string]: unknown;
}
export type IRActionScope = 'self' | 'container' | 'page' | 'environment';
export interface IRActionBinding {
    activity: string;
    action: string;
    params?: Record<string, unknown>;
    scope?: IRActionScope;
}
export interface IRMotionSpec {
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
export interface IRScopeSpec {
    visibility?: 'page' | 'viewport' | 'persistent' | 'functional';
    keepAlive?: boolean;
    parent?: string;
}
export interface IRLifecycleSpec {
    mount?: 'eager' | 'lazy';
    unmount?: 'dispose' | 'retain';
    resources?: string[];
}
export interface IRBase {
    id: string;
    kind: NodeKind;
    position?: IRPosition;
    appearance?: IRAppearance;
    motion?: IRMotionSpec;
    scope?: IRScopeSpec;
    lifecycle?: IRLifecycleSpec;
    meta?: Record<string, unknown>;
}
export interface IRControlNode extends IRBase {
    kind: 'control';
    type: string;
    state?: Record<string, unknown>;
    actions?: IRActionBinding[];
    aria?: IRAria;
}
export interface IRContentNode extends IRBase {
    kind: 'content';
    provider: string;
    body?: unknown;
    role?: string;
    aria?: IRAria;
}
export interface IRCanvasBase extends IRBase {
    kind: 'canvas';
    role: CanvasRole;
    layout?: IRLayout;
}
export interface IRContainerCanvas extends IRCanvasBase {
    role: 'container';
    layers: IRLayerCanvas[];
}
export interface IRLayerCanvas extends IRCanvasBase {
    role: 'layer';
    children: IRChildNode[];
}
export type IRChildNode = IRControlNode | IRContentNode | IRContainerCanvas;
export type IRNode = IRChildNode | IRLayerCanvas;
export interface IRRootControl extends IRControlNode {
    type: 'root';
    canvas: IRContainerCanvas;
}
export interface IRRoute {
    path: string;
    title: string;
    description?: string;
    motion?: IRMotionSpec;
    root: IRRootControl;
}
export interface IRSite {
    irVersion: typeof IR_VERSION;
    id: string;
    title: string;
    theme: string;
    motion?: IRMotionSpec;
    routes: IRRoute[];
    meta?: Record<string, unknown>;
}
export interface IRValidationError {
    path: string;
    message: string;
}
export interface IRValidationResult {
    ok: boolean;
    errors: IRValidationError[];
    value?: IRSite;
}
export declare function stringifyIR(site: IRSite): string;
export declare function parseIRJSON(text: string): IRSite;
export declare function cloneIR<T>(value: T): T;
export declare function validateIR(input: unknown): IRValidationResult;
