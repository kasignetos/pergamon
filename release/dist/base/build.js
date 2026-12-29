import { IR_VERSION, } from "./ir.js";
let sequence = 0;
function nextId(prefix) {
    sequence += 1;
    return `${prefix}-${sequence}`;
}
export function container(options) {
    return {
        kind: 'canvas',
        role: 'container',
        id: options.id ?? nextId('canvas'),
        position: options.position,
        appearance: options.appearance,
        layers: options.layers,
    };
}
export function layer(options) {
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
export function root(options) {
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
export function link(options) {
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
export function button(options) {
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
export function switchControl(options) {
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
export function checkboxControl(options) {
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
export function sliderControl(options) {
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
export function hamburgerControl(options) {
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
export function content(options) {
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
export function heading(options) {
    return content({
        id: options.id,
        provider: 'heading',
        body: { text: options.text, level: options.level ?? 1, kicker: options.kicker },
        position: options.position,
        appearance: options.appearance,
    });
}
export function text(options) {
    return content({
        id: options.id,
        provider: 'text',
        body: { text: options.text, as: options.as },
        position: options.position,
        appearance: options.appearance,
    });
}
export function htmlContent(options) {
    return content({
        ...options,
        provider: 'html',
        body: { html: options.html, trusted: options.trusted ?? true },
    });
}
export function route(options) {
    return {
        path: options.path,
        title: options.title,
        description: options.description,
        motion: options.motion,
        root: options.root,
    };
}
export function site(options) {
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
export function resetBuilderSequence() {
    sequence = 0;
}
