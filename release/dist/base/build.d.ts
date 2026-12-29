import { type IRActionBinding, type IRAppearance, type IRContainerCanvas, type IRContentNode, type IRControlNode, type IRLayout, type IRLayerCanvas, type IRPosition, type IRRootControl, type IRRoute, type IRMotionSpec, type IRSite, type IRChildNode } from './ir.js';
export interface PositionOptions extends IRPosition {
}
export interface ContainerOptions {
    id?: string;
    position?: IRPosition;
    appearance?: IRAppearance;
    layers: IRLayerCanvas[];
}
export declare function container(options: ContainerOptions): IRContainerCanvas;
export interface LayerOptions {
    id?: string;
    position?: IRPosition;
    appearance?: IRAppearance;
    layout?: IRLayout;
    children: IRChildNode[];
}
export declare function layer(options: LayerOptions): IRLayerCanvas;
export interface RootOptions {
    id?: string;
    canvas: IRContainerCanvas;
    state?: Record<string, unknown>;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
}
export declare function root(options: RootOptions): IRRootControl;
export interface LinkOptions {
    id?: string;
    href: string;
    label: string;
    variant?: string;
    kicker?: string;
    text?: string;
    meta?: string;
    active?: boolean;
    disabled?: boolean;
    position?: IRPosition;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
    aria?: IRControlNode['aria'];
}
export declare function link(options: LinkOptions): IRControlNode;
export interface ButtonOptions {
    id?: string;
    label: string;
    variant?: string;
    disabled?: boolean;
    position?: IRPosition;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
}
export declare function button(options: ButtonOptions): IRControlNode;
export interface SwitchOptions {
    id?: string;
    label: string;
    checked?: boolean;
    position?: IRPosition;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
}
export declare function switchControl(options: SwitchOptions): IRControlNode;
export interface CheckboxOptions {
    id?: string;
    label: string;
    checked?: boolean;
    position?: IRPosition;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
}
export declare function checkboxControl(options: CheckboxOptions): IRControlNode;
export interface SliderOptions {
    id?: string;
    label: string;
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    position?: IRPosition;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
}
export declare function sliderControl(options: SliderOptions): IRControlNode;
export interface HamburgerOptions {
    id?: string;
    label: string;
    open?: boolean;
    position?: IRPosition;
    appearance?: IRAppearance;
    actions?: IRActionBinding[];
}
export declare function hamburgerControl(options: HamburgerOptions): IRControlNode;
export interface ContentOptions {
    id?: string;
    provider: string;
    body?: unknown;
    role?: string;
    position?: IRPosition;
    appearance?: IRAppearance;
    aria?: IRContentNode['aria'];
}
export declare function content(options: ContentOptions): IRContentNode;
export interface HeadingOptions {
    id?: string;
    text: string;
    level?: number;
    kicker?: string;
    position?: IRPosition;
    appearance?: IRAppearance;
}
export declare function heading(options: HeadingOptions): IRContentNode;
export declare function text(options: Omit<HeadingOptions, 'level' | 'kicker'> & {
    as?: string;
}): IRContentNode;
export declare function htmlContent(options: Omit<ContentOptions, 'provider'> & {
    html: string;
    trusted?: boolean;
}): IRContentNode;
export interface RouteOptions {
    path: string;
    title: string;
    description?: string;
    motion?: IRMotionSpec;
    root: IRRootControl;
}
export declare function route(options: RouteOptions): IRRoute;
export interface SiteOptions {
    id?: string;
    title: string;
    theme: string;
    motion?: IRMotionSpec;
    routes: IRRoute[];
    meta?: Record<string, unknown>;
}
export declare function site(options: SiteOptions): IRSite;
export declare function resetBuilderSequence(): void;
