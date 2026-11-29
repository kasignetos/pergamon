import {
  button,
  checkboxControl,
  container,
  content,
  hamburgerControl,
  heading,
  layer,
  link,
  sliderControl,
  switchControl,
  text,
  type IRChildNode,
  type IRContainerCanvas,
  type IRLayerCanvas,
} from '../../base/src/index.ts';
import {
  ElementRegistry,
  actionsFrom,
  isRecord,
  layoutToIRLayout,
  layoutToPosition,
} from './registry.ts';
import type { ElementBuilder, ElementBuildContext } from './types.ts';

function idOf(node: Record<string, unknown>, context: ElementBuildContext, prefix: string): string {
  return typeof node.id === 'string' && node.id ? node.id : context.nextId(prefix);
}

function requireString(node: Record<string, unknown>, key: string, context: ElementBuildContext): string {
  const value = node[key];
  if (typeof value !== 'string' || !value) throw new Error(`${context.path}.${key}: string required`);
  return value;
}

function contentElement(node: Record<string, unknown>, context: ElementBuildContext): IRChildNode {
  const sourceId = typeof node.source === 'string' ? node.source : undefined;
  if (!sourceId) throw new Error(`${context.path}.source: source id required`);
  const source = context.sources[sourceId];
  if (!source) throw new Error(`${context.path}.source: compiled source "${sourceId}" not found`);
  return content({
    id: idOf(node, context, 'content'),
    provider: source.provider,
    body: { html: source.html },
    appearance: isRecord(node.appearance) ? node.appearance as any : undefined,
  });
}

function canvasElement(role: 'container' | 'layer'): ElementBuilder {
  return (node, context) => {
    const id = idOf(node, context, role);
    const position = layoutToPosition(node.layout);
    if (role === 'container') {
      if (!Array.isArray(node.children) || node.children.length === 0) {
        throw new Error(`${context.path}.children: container requires layer children`);
      }
      const layers = context.registry.buildAll(node.children, { ...context, path: `${context.path}.children` });
      for (const item of layers) {
        if (item.kind !== 'canvas' || item.role !== 'layer') {
          throw new Error(`${context.path}.children: container children must be layer canvases`);
        }
      }
      return container({
        id,
        position,
        layers: layers as IRLayerCanvas[],
      }) as IRContainerCanvas;
    }
    const built = node.children === undefined ? [] : context.registry.buildAll(node.children, { ...context, path: `${context.path}.children` });
    if (built.some((item) => item.kind === 'canvas' && item.role === 'layer')) {
      throw new Error(`${context.path}.children: a layer cannot contain another layer directly`);
    }
    return layer({
      id,
      position,
      layout: layoutToIRLayout(node.layout),
      children: built as any,
    }) as IRLayerCanvas;
  };
}

export const headingElement: ElementBuilder = (node, context) => heading({
  id: idOf(node, context, 'heading'),
  text: requireString(node, 'text', context),
  level: typeof node.level === 'number' ? node.level : undefined,
  kicker: typeof node.kicker === 'string' ? node.kicker : undefined,
  appearance: isRecord(node.appearance) ? node.appearance as any : undefined,
});

export const textElement: ElementBuilder = (node, context) => text({
  id: idOf(node, context, 'text'),
  text: requireString(node, 'text', context),
  appearance: isRecord(node.appearance) ? node.appearance as any : undefined,
});

export const linkElement: ElementBuilder = (node, context) => {
  const href = requireString(node, 'href', context);
  const actions = actionsFrom(node.actions);
  if (node.navigate === true && actions.length === 0) {
    actions.push({ activity: 'activate', action: 'navigate', params: { href } });
  }
  return link({
    id: idOf(node, context, 'link'),
    href,
    label: requireString(node, 'label', context),
    variant: typeof node.variant === 'string' ? node.variant : undefined,
    kicker: typeof node.kicker === 'string' ? node.kicker : undefined,
    text: typeof node.text === 'string' ? node.text : undefined,
    meta: typeof node.metaText === 'string' ? node.metaText : undefined,
    active: node.active === true,
    disabled: node.disabled === true,
    actions,
  });
};

export const buttonElement: ElementBuilder = (node, context) => button({
  id: idOf(node, context, 'button'),
  label: requireString(node, 'label', context),
  variant: typeof node.variant === 'string' ? node.variant : undefined,
  disabled: node.disabled === true,
  actions: actionsFrom(node.actions),
});

export const switchElement: ElementBuilder = (node, context) => switchControl({
  id: idOf(node, context, 'switch'),
  label: requireString(node, 'label', context),
  checked: node.checked === true,
  actions: actionsFrom(node.actions),
});

export const checkboxElement: ElementBuilder = (node, context) => checkboxControl({
  id: idOf(node, context, 'checkbox'),
  label: requireString(node, 'label', context),
  checked: node.checked === true,
  actions: actionsFrom(node.actions),
});

export const sliderElement: ElementBuilder = (node, context) => sliderControl({
  id: idOf(node, context, 'slider'),
  label: requireString(node, 'label', context),
  value: typeof node.value === 'number' ? node.value : undefined,
  min: typeof node.min === 'number' ? node.min : undefined,
  max: typeof node.max === 'number' ? node.max : undefined,
  step: typeof node.step === 'number' ? node.step : undefined,
  actions: actionsFrom(node.actions),
});

export const hamburgerElement: ElementBuilder = (node, context) => hamburgerControl({
  id: idOf(node, context, 'hamburger'),
  label: requireString(node, 'label', context),
  open: node.open === true,
  actions: actionsFrom(node.actions),
});

export function createDefaultRegistry(): ElementRegistry {
  const registry = new ElementRegistry();
  registry
    .register('container', canvasElement('container'))
    .register('layer', canvasElement('layer'))
    .register('canvas', (node, context) => canvasElement(node.role === 'container' ? 'container' : 'layer')(node, context))
    .register('content', contentElement)
    .register('heading', headingElement)
    .register('text', textElement)
    .register('link', linkElement)
    .register('button', buttonElement)
    .register('switch', switchElement)
    .register('checkbox', checkboxElement)
    .register('slider', sliderElement)
    .register('hamburger', hamburgerElement);
  return registry;
}
