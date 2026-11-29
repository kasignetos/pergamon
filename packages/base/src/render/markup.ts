import type { IRContainerCanvas, IRControlNode, IRLayerCanvas, IRPosition, IRRootControl } from '../ir.ts';
import type { Content, Control, LayerCanvas, SceneNode, Scene } from '../scene-node.ts';
import { anchorStyle, isFlowLayout, layoutStyle, overflowStyle, sizeStyle } from '../layout.ts';
import { appearanceClass, appearanceStyle, styleToCssText } from '../theme.ts';

interface RenderState {
  scene: Scene;
}

export function renderSceneMarkup(scene: Scene): string {
  return renderRootMarkup(scene.root, { scene });
}

function renderRootMarkup(root: Control, state: RenderState): string {
  const rootIR = root.ir as IRRootControl;
  const canvas = (root as unknown as { canvas: SceneNode }).canvas;
  const style = styleToCssText({
    ...sizeStyle(rootIR.position?.size),
    ...(rootIR.position?.anchor ? anchorStyle(rootIR.position) : {}),
    ...appearanceStyle(rootIR.appearance),
  });
  return `<div class="p-root p-control" data-p-root data-p-id="${esc(root.id)}" data-p-kind="control" data-p-type="root"${style ? ` style="${style}"` : ''}>${renderCanvas(canvas, state)}</div>`;
}

function renderCanvas(node: SceneNode, state: RenderState): string {
  const ir = node.ir as IRContainerCanvas | IRLayerCanvas;
  if (ir.role === 'container') {
    const containerIR = ir as IRContainerCanvas;
    const style = styleToCssText({
      ...sizeStyle(containerIR.position?.size),
      ...(containerIR.position?.anchor ? anchorStyle(containerIR.position) : {}),
      ...overflowStyle(containerIR.position),
    });
    const layers = (node as unknown as { layers: LayerCanvas[] }).layers
      .map((layer, index) => renderLayer(layer, index, state))
      .join('');
    return `<div class="p-canvas p-container" data-p-id="${esc(node.id)}" data-p-kind="canvas" data-p-role="container"${style ? ` style="${style}"` : ''}>${layers}</div>`;
  }

  const layerIR = ir as IRLayerCanvas;
  const flow = isFlowLayout(layerIR.layout);
  const style = styleToCssText({
    zIndex: 1,
    ...positionLayerStyle(layerIR.position, flow),
    ...(flow ? layoutStyle(layerIR.layout) : {}),
  });
  const children = (node as unknown as { children: () => SceneNode[] }).children()
    .map((child) => renderSlot(child, flow, state))
    .join('');
  const layoutClass = layerIR.layout ? ` p-layout-${layerIR.layout.type}` : '';
  return `<div class="p-canvas p-layer${flow ? ' p-layer-flow' : ''}${layoutClass}" data-p-id="${esc(node.id)}" data-p-kind="canvas" data-p-role="layer"${style ? ` style="${style}"` : ''}>${children}</div>`;
}

function renderLayer(layer: LayerCanvas, index: number, state: RenderState): string {
  const ir = layer.ir as IRLayerCanvas;
  const flow = isFlowLayout(ir.layout);
  const style = styleToCssText({
    zIndex: index + 1,
    ...positionLayerStyle(ir.position, flow),
    ...(flow ? layoutStyle(ir.layout) : {}),
  });
  const children = layer.children().map((child) => renderSlot(child, flow, state)).join('');
  const layoutClass = ir.layout ? ` p-layout-${ir.layout.type}` : '';
  return `<div class="p-canvas p-layer${flow ? ' p-layer-flow' : ''}${layoutClass}" data-p-id="${esc(layer.id)}" data-p-kind="canvas" data-p-role="layer"${style ? ` style="${style}"` : ''}>${children}</div>`;
}

function positionLayerStyle(position: IRPosition | undefined, flow: boolean): Record<string, string> {
  if (flow) {
    return { position: 'relative', width: '100%' };
  }
  if (!position || (!position.anchor && !position.offset && !position.size)) {
    return { position: 'absolute', inset: '0' };
  }
  return {
    position: 'absolute',
    ...anchorStyle(position),
    ...overflowStyle(position),
  };
}

function renderSlot(node: SceneNode, flow: boolean, state: RenderState): string {
  const position = node.ir.position;
  const style = flow
    ? {
      position: 'relative',
      ...sizeStyle(position?.size),
      ...overflowStyle(position),
    }
    : {
      position: 'absolute',
      ...(position ? anchorStyle(position) : { left: 0, top: 0 }),
      ...overflowStyle(position),
    };
  return `<div class="p-slot" data-p-slot-for="${esc(node.id)}" style="${styleToCssText(style)}">${renderSceneNode(node, state)}</div>`;
}

function renderSceneNode(node: SceneNode, state: RenderState): string {
  if (node.kind === 'canvas') return renderCanvas(node, state);
  if (node.kind === 'content') {
    const content = node as Content;
    return `<div class=\"p-content-host\" data-p-id=\"${esc(content.id)}\" data-p-kind=\"content\" data-p-provider=\"${esc(content.provider)}\" data-p-scope=\"${esc(content.scope.id)}\">${state.scene.providers.render(content)}</div>`;
  }
  return renderControl(node as Control, state);
}

function renderControl(control: Control, state: RenderState): string {
  const ir = control.ir as IRControlNode;
  const stateData = control.state;
  const variant = ir.appearance?.variant ?? 'default';
  const classes = ['p-control', `p-${ir.type}`, `p-control-${ir.type}`, appearanceClass(ir.appearance)];
  if (stateData.active === true) classes.push('is-active');
  if (stateData.disabled === true) classes.push('is-disabled');
  const status = typeof stateData.status === 'string' ? stateData.status : '';
  const tokens = styleToCssText(appearanceStyle(ir.appearance));
  const common = `class="${classes.join(' ')}" data-p-id="${esc(control.id)}" data-p-kind="control" data-p-type="${esc(ir.type)}"${status ? ` data-p-status="${esc(status)}"` : ''}${tokens ? ` style="${tokens}"` : ''}`;
  const aria = ir.aria;
  const ariaLabel = aria?.label ? ` aria-label="${esc(aria.label)}"` : '';
  const ariaRole = aria?.role ? ` role="${esc(aria.role)}"` : '';

  const opaque = state.scene.opaqueControls?.get(ir.type);
  if (opaque) {
    const staticContent = opaque.staticMarkup?.({ scene: state.scene, control }) ?? '';
    return `<div ${common}${ariaLabel}${ariaRole} data-p-opaque="true" data-p-scope="${esc(control.scope.id)}"><div class="p-opaque-surface" data-p-surface>${staticContent}</div></div>`;
  }

  const customRenderer = state.scene.controlRenderers?.get(ir.type);
  if (customRenderer) {
    return `<div ${common}${ariaLabel}${ariaRole} data-p-custom="true">${customRenderer.render({ scene: state.scene, control })}</div>`;
  }

  if (ir.type === 'link') {
    const label = str(stateData.label);
    const href = str(stateData.href || '#');
    const active = stateData.active === true;
    const disabled = stateData.disabled === true;
    const kicker = str(stateData.kicker);
    const meta = str(stateData.meta);
    const text = str(stateData.text);
    const inner = variant === 'nav' || variant === 'dot'
      ? `<span class="p-link-label">${esc(label)}</span>`
      : `<span class="p-link-kicker">${esc(kicker)}</span><span class="p-link-title">${esc(label)}</span><span class="p-link-text">${esc(text)}</span><span class="p-link-meta">${esc(meta)}</span><span class="p-link-arrow" aria-hidden="true">→</span>`;
    return `<a ${common} href="${esc(href)}"${ariaLabel}${ariaRole}${active ? ' aria-current="page"' : ''}${disabled ? ' aria-disabled="true" tabindex="-1"' : ''}>${inner}</a>`;
  }

  if (ir.type === 'button') {
    return `<button type="button" ${common}${ariaLabel}${ariaRole}${stateData.disabled === true ? ' disabled' : ''}>${esc(str(stateData.label))}</button>`;
  }

  if (ir.type === 'switch') {
    const checked = stateData.checked === true;
    return `<button type="button" role="switch" aria-checked="${checked ? 'true' : 'false'}" ${common}${ariaLabel}${checked ? ' data-checked="true"' : ''}><span class="p-switch-track" aria-hidden="true"><span class="p-switch-thumb"></span></span><span class="p-switch-label">${esc(str(stateData.label))}</span></button>`;
  }

  if (ir.type === 'checkbox') {
    const checked = stateData.checked === true;
    const disabled = stateData.disabled === true;
    return `<label ${common}><input type="checkbox" class="p-checkbox-input"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}${ariaLabel}><span class="p-checkbox-box" aria-hidden="true"></span><span class="p-checkbox-label">${esc(str(stateData.label))}</span></label>`;
  }

  if (ir.type === 'slider') {
    const value = Number(stateData.value ?? 0);
    const min = Number(stateData.min ?? 0);
    const max = Number(stateData.max ?? 100);
    const step = Number(stateData.step ?? 1);
    const unit = str(ir.appearance?.tokens?.unit ?? '%');
    const percent = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
    const disabled = stateData.disabled === true;
    return `<div ${common}><div class="p-slider-head"><span class="p-slider-label">${esc(str(stateData.label))}</span><output class="p-slider-value">${esc(String(value))}${esc(unit)}</output></div><div class="p-slider-track" style="--p-slider-progress:${percent}%"><span class="p-slider-fill" style="width:${percent}%"></span><input type="range" class="p-slider-input" min="${min}" max="${max}" step="${step}" value="${value}"${disabled ? ' disabled' : ''}${ariaLabel}></div></div>`;
  }

  if (ir.type === 'hamburger') {
    const open = stateData.open === true;
    return `<button type="button" ${common}${ariaLabel} aria-expanded="${open ? 'true' : 'false'}"${open ? ' data-open="true"' : ''}><span class="p-hamburger-line" aria-hidden="true"></span><span class="p-hamburger-line" aria-hidden="true"></span><span class="p-hamburger-line" aria-hidden="true"></span></button>`;
  }

  return `<div ${common}>Unknown control: ${esc(ir.type)}</div>`;
}

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char] ?? char));
}

function str(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}
