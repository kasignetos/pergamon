import {
  IR_VERSION,
  type IRActionBinding,
  type IRAppearance,
  type IRContainerCanvas,
  type IRContentNode,
  type IRControlNode,
  type IRLayout,
  type IRLayerCanvas,
  type IRPosition,
  type IRRootControl,
  type IRRoute,
  type IRMotionSpec,
  type IRSite,
  type IRChildNode,
} from './ir.ts';

let sequence = 0;

function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${sequence}`;
}

export interface PositionOptions extends IRPosition {}

export interface ContainerOptions {
  id?: string;
  position?: IRPosition;
  appearance?: IRAppearance;
  layers: IRLayerCanvas[];
}

export function container(options: ContainerOptions): IRContainerCanvas {
  return {
    kind: 'canvas',
    role: 'container',
    id: options.id ?? nextId('canvas'),
    position: options.position,
    appearance: options.appearance,
    layers: options.layers,
  };
}

export interface LayerOptions {
  id?: string;
  position?: IRPosition;
  appearance?: IRAppearance;
  layout?: IRLayout;
  children: IRChildNode[];
}

export function layer(options: LayerOptions): IRLayerCanvas {
  return {
    kind: 'canvas',
    role: 'layer',
    id: options.id ?? nextId('layer'),
    position: options.position,
    appearance: options.appearance,
    layout: options.layout,
    children: options.children,
  };
}

export interface RootOptions {
  id?: string;
  canvas: IRContainerCanvas;
  state?: Record<string, unknown>;
  appearance?: IRAppearance;
  actions?: IRActionBinding[];
}

export function root(options: RootOptions): IRRootControl {
  return {
    kind: 'control',
    type: 'root',
    id: options.id ?? nextId('root'),
    state: options.state,
    appearance: options.appearance,
    actions: options.actions,
    canvas: options.canvas,
  };
}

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

export function link(options: LinkOptions): IRControlNode {
  return {
    kind: 'control',
    type: 'link',
    id: options.id ?? nextId('link'),
    position: options.position,
    appearance: { variant: options.variant ?? 'plain', ...options.appearance },
    state: {
      href: options.href,
      label: options.label,
      kicker: options.kicker ?? '',
      text: options.text ?? '',
      meta: options.meta ?? '',
      active: Boolean(options.active),
      disabled: Boolean(options.disabled),
    },
    actions: options.actions ?? [
      { activity: 'activate', action: 'navigate', params: { href: options.href } },
    ],
    aria: options.aria,
  };
}

export interface ButtonOptions {
  id?: string;
  label: string;
  variant?: string;
  disabled?: boolean;
  position?: IRPosition;
  appearance?: IRAppearance;
  actions?: IRActionBinding[];
}

export function button(options: ButtonOptions): IRControlNode {
  return {
    kind: 'control',
    type: 'button',
    id: options.id ?? nextId('button'),
    position: options.position,
    appearance: { variant: options.variant ?? 'solid', ...options.appearance },
    state: { label: options.label, disabled: Boolean(options.disabled) },
    actions: options.actions ?? [],
  };
}

export interface SwitchOptions {
  id?: string;
  label: string;
  checked?: boolean;
  position?: IRPosition;
  appearance?: IRAppearance;
  actions?: IRActionBinding[];
}

export function switchControl(options: SwitchOptions): IRControlNode {
  return {
    kind: 'control',
    type: 'switch',
    id: options.id ?? nextId('switch'),
    position: options.position,
    appearance: { variant: options.appearance?.variant ?? 'default', ...options.appearance },
    state: { label: options.label, checked: Boolean(options.checked) },
    actions: options.actions ?? [],
  };
}

export interface CheckboxOptions {
  id?: string;
  label: string;
  checked?: boolean;
  position?: IRPosition;
  appearance?: IRAppearance;
  actions?: IRActionBinding[];
}

export function checkboxControl(options: CheckboxOptions): IRControlNode {
  return {
    kind: 'control',
    type: 'checkbox',
    id: options.id ?? nextId('checkbox'),
    position: options.position,
    appearance: { variant: options.appearance?.variant ?? 'default', ...options.appearance },
    state: { label: options.label, checked: Boolean(options.checked) },
    actions: options.actions ?? [],
  };
}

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

export function sliderControl(options: SliderOptions): IRControlNode {
  return {
    kind: 'control',
    type: 'slider',
    id: options.id ?? nextId('slider'),
    position: options.position,
    appearance: { variant: options.appearance?.variant ?? 'default', ...options.appearance },
    state: {
      label: options.label,
      value: options.value ?? 50,
      min: options.min ?? 0,
      max: options.max ?? 100,
      step: options.step ?? 1,
    },
    actions: options.actions ?? [],
    aria: { label: options.label },
  };
}

export interface HamburgerOptions {
  id?: string;
  label: string;
  open?: boolean;
  position?: IRPosition;
  appearance?: IRAppearance;
  actions?: IRActionBinding[];
}

export function hamburgerControl(options: HamburgerOptions): IRControlNode {
  return {
    kind: 'control',
    type: 'hamburger',
    id: options.id ?? nextId('hamburger'),
    position: options.position,
    appearance: { variant: options.appearance?.variant ?? 'default', ...options.appearance },
    state: { label: options.label, open: Boolean(options.open) },
    actions: options.actions ?? [],
    aria: { label: options.label },
  };
}

export interface ContentOptions {
  id?: string;
  provider: string;
  body?: unknown;
  role?: string;
  position?: IRPosition;
  appearance?: IRAppearance;
  aria?: IRContentNode['aria'];
}

export function content(options: ContentOptions): IRContentNode {
  return {
    kind: 'content',
    id: options.id ?? nextId('content'),
    provider: options.provider,
    body: options.body,
    role: options.role,
    position: options.position,
    appearance: options.appearance,
    aria: options.aria,
  };
}

export interface HeadingOptions {
  id?: string;
  text: string;
  level?: number;
  kicker?: string;
  position?: IRPosition;
  appearance?: IRAppearance;
}

export function heading(options: HeadingOptions): IRContentNode {
  return content({
    id: options.id,
    provider: 'heading',
    body: { text: options.text, level: options.level ?? 1, kicker: options.kicker },
    position: options.position,
    appearance: options.appearance,
  });
}

export function text(options: Omit<HeadingOptions, 'level' | 'kicker'> & { as?: string }): IRContentNode {
  return content({
    id: options.id,
    provider: 'text',
    body: { text: options.text, as: options.as },
    position: options.position,
    appearance: options.appearance,
  });
}

export function htmlContent(options: Omit<ContentOptions, 'provider'> & { html: string; trusted?: boolean }): IRContentNode {
  return content({
    ...options,
    provider: 'html',
    body: { html: options.html, trusted: options.trusted ?? true },
  });
}

export interface RouteOptions {
  path: string;
  title: string;
  description?: string;
  motion?: IRMotionSpec;
  root: IRRootControl;
}

export function route(options: RouteOptions): IRRoute {
  return {
    path: options.path,
    title: options.title,
    description: options.description,
    motion: options.motion,
    root: options.root,
  };
}

export interface SiteOptions {
  id?: string;
  title: string;
  theme: string;
  motion?: IRMotionSpec;
  routes: IRRoute[];
  meta?: Record<string, unknown>;
}

export function site(options: SiteOptions): IRSite {
  return {
    irVersion: IR_VERSION,
    id: options.id ?? nextId('site'),
    title: options.title,
    theme: options.theme,
    motion: options.motion,
    routes: options.routes,
    meta: options.meta,
  };
}

export function resetBuilderSequence(): void {
  sequence = 0;
}
