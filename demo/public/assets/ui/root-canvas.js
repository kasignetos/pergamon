// RootCanvas：所有界面原语的父类。
// 可定制：图层（背景/底纹）、元素位置、宽高限制、溢出控制、响应式变体。
// 行为由子类硬编码：NavCanvas(fixed) / OutlineCanvas(sticky) / ContentCanvas(flow) /
// ToolbarCanvas(after-content)。

import { RootWidget } from './root-widget.js';

let uid = 0;

const UNITLESS = new Set([
  'opacity', 'zIndex', 'order', 'flex', 'flexGrow', 'flexShrink',
  'lineHeight', 'fontWeight', 'gridColumn', 'gridRow', 'gridArea',
]);

function kebab(value) {
  return String(value).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function cssValue(key, value) {
  if (typeof value === 'number' && !UNITLESS.has(key)) return `${value}px`;
  return String(value);
}

export function applyStyle(element, style = {}) {
  for (const [key, value] of Object.entries(style)) {
    if (value === null || value === undefined || value === '') continue;
    if (key.startsWith('--')) {
      element.style.setProperty(key, String(value));
      continue;
    }
    if (key in element.style) {
      element.style[key] = cssValue(key, value);
    } else {
      element.style.setProperty(kebab(key), cssValue(key, value));
    }
  }
  return element;
}

function makeElement(tag, className, props = {}) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'dataset') Object.assign(element.dataset, value);
    else if (key === 'style') applyStyle(element, value);
    else if (key === 'text') element.textContent = value;
    else if (value === true) element.setAttribute(key, '');
    else element.setAttribute(key, value);
  }
  return element;
}

export class RootCanvas {
  static type = 'canvas';
  static behavior = 'custom';

  constructor({ id, spec = {}, className = '' } = {}) {
    this.id = id || `${this.constructor.type}-${++uid}`;
    this.spec = {
      tag: 'section',
      layout: {},
      layers: [],
      children: [],
      variants: [],
      ...spec,
    };
    this.className = className;
    this.slots = [];
    this.mediaQueries = [];
    this.resizeObserver = null;
    this.destroyed = false;

    this.element = makeElement(this.spec.tag, [
      'ui-canvas',
      `ui-canvas--${this.constructor.type}`,
      this.className,
      this.spec.className || '',
    ].filter(Boolean).join(' '), {
      dataset: { canvas: this.id, behavior: this.constructor.behavior },
    });
    this.element.style.position = 'relative';

    this.layerHost = makeElement('div', 'ui-canvas__layers', { 'aria-hidden': 'true' });
    this.element.append(this.layerHost);

    this.applyBaseLayout();
    this.renderLayers();
    this.setupVariants();
    this.setupResizeObserver();

    for (const child of this.spec.children || []) {
      this.add(child.child ?? child, child.placement || {});
    }
  }

  /* ---------- layout ---------- */

  setLayout(patch = {}) {
    this.spec.layout = { ...this.spec.layout, ...patch };
    this.applyBaseLayout();
    return this;
  }

  setVariants(variants = []) {
    this.spec.variants = variants;
    this.setupVariants();
    this.applyBaseLayout();
    return this;
  }

  applyBaseLayout() {
    applyStyle(this.element, this.spec.layout);
    this.enforceBehavior();
    this.applyVariants();
    this.enforceBehavior();
  }

  // 硬编码行为：子类不能通过 layout 改掉这些语义。
  enforceBehavior() {
    if (this.constructor.behavior === 'fixed') {
      applyStyle(this.element, {
        position: 'fixed',
        top: this.spec.fixedTop ?? 0,
        left: 0,
        right: 0,
        zIndex: this.spec.zIndex ?? 50,
      });
      this.element.dataset.fixed = 'true';
    }
    if (this.constructor.behavior === 'sticky') {
      applyStyle(this.element, {
        position: 'sticky',
        top: this.spec.stickyTop ?? 24,
        alignSelf: 'start',
        zIndex: this.spec.zIndex ?? 2,
      });
    }
    if (this.constructor.behavior === 'after-content') {
      applyStyle(this.element, {
        position: 'sticky',
        bottom: 0,
        zIndex: this.spec.zIndex ?? 30,
      });
    }
  }

  setupVariants() {
    for (const entry of this.mediaQueries) entry.media.removeEventListener('change', this._onVariantChange);
    this.mediaQueries = [];

    if (typeof window === 'undefined' || !window.matchMedia) return;
    this._onVariantChange = () => this.applyVariants();
    for (const variant of this.spec.variants || []) {
      if (!variant.query) continue;
      const media = window.matchMedia(variant.query);
      this.mediaQueries.push({ variant, media });
      media.addEventListener('change', this._onVariantChange);
    }
  }

  applyVariants() {
    // 先恢复基础 layout，再叠加命中的变体。
    applyStyle(this.element, this.spec.layout);
    for (const { variant, media } of this.mediaQueries) {
      if (!media.matches) continue;
      applyStyle(this.element, variant.layout || {});
      if (variant.className) this.element.classList.add(variant.className);
    }
  }

  setupResizeObserver() {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      this.element.dataset.canvasWidth = String(width);
      this.element.dataset.size = width < 520 ? 'xs' : width < 760 ? 'sm' : width < 1100 ? 'md' : 'lg';
      this.element.style.setProperty('--canvas-width', `${width}px`);
    });
    this.resizeObserver.observe(this.element);
  }

  /* ---------- layers ---------- */

  renderLayers() {
    this.layerHost.replaceChildren();
    for (const layer of this.spec.layers || []) {
      const element = makeElement('div', `ui-canvas__layer ${layer.className || ''}`.trim(), {
        dataset: { layer: layer.name || '' },
      });
      applyStyle(element, {
        position: 'absolute',
        inset: layer.inset ?? 0,
        zIndex: layer.zIndex ?? 0,
        background: layer.background,
        backgroundColor: layer.backgroundColor,
        backgroundImage: layer.backgroundImage,
        backgroundSize: layer.backgroundSize,
        backgroundPosition: layer.backgroundPosition,
        backgroundRepeat: layer.backgroundRepeat,
        opacity: layer.opacity,
        mixBlendMode: layer.blendMode,
        filter: layer.filter,
        borderRadius: layer.borderRadius,
        border: layer.border,
        pointerEvents: 'none',
      });

      if (layer.texture) {
        const texture = makeElement('span', 'ui-canvas__texture');
        const textureStyle = {
          position: 'absolute',
          inset: layer.textureInset ?? 0,
          backgroundColor: layer.color || 'var(--accent)',
          opacity: layer.textureOpacity ?? layer.opacity ?? 1,
          maskImage: `url("${layer.texture}")`,
          webkitMaskImage: `url("${layer.texture}")`,
          maskSize: layer.textureSize ?? '78px 78px',
          webkitMaskSize: layer.textureSize ?? '78px 78px',
          maskRepeat: layer.textureRepeat ?? 'repeat',
          webkitMaskRepeat: layer.textureRepeat ?? 'repeat',
          maskPosition: layer.texturePosition ?? 'right center',
          webkitMaskPosition: layer.texturePosition ?? 'right center',
          maskMode: layer.maskMode,
          mixBlendMode: layer.blendMode,
        };
        applyStyle(texture, textureStyle);
        element.append(texture);
      }

      if (layer.html) element.innerHTML = layer.html;
      this.layerHost.append(element);
    }
  }

  addLayer(layer) {
    this.spec.layers = [...(this.spec.layers || []), layer];
    this.renderLayers();
    return this;
  }

  updateLayer(name, patch) {
    this.spec.layers = (this.spec.layers || []).map((layer) =>
      layer.name === name ? { ...layer, ...patch } : layer,
    );
    this.renderLayers();
    return this;
  }

  removeLayer(name) {
    this.spec.layers = (this.spec.layers || []).filter((layer) => layer.name !== name);
    this.renderLayers();
    return this;
  }

  /* ---------- children ---------- */

  add(child, placement = {}) {
    const slot = makeElement('div', `ui-canvas__slot ${placement.className || ''}`.trim());
    this.applyPlacement(slot, placement);

    if (child instanceof RootCanvas || child instanceof RootWidget) {
      child.mount(slot);
    } else if (child instanceof Node) {
      slot.append(child);
    } else if (child !== null && child !== undefined) {
      slot.textContent = String(child);
    }

    this.element.append(slot);
    this.slots.push({ slot, child, placement });
    return child;
  }

  applyPlacement(slot, placement = {}) {
    const style = {
      position: placement.mode === 'absolute' ? 'absolute' : 'relative',
      left: placement.mode === 'absolute' ? placement.x ?? 0 : undefined,
      top: placement.mode === 'absolute' ? placement.y ?? 0 : undefined,
      right: placement.right,
      bottom: placement.bottom,
      inset: placement.inset,
      gridArea: placement.area,
      gridColumn: placement.column,
      gridRow: placement.row,
      width: placement.width,
      height: placement.height,
      minWidth: placement.minWidth,
      maxWidth: placement.maxWidth,
      minHeight: placement.minHeight,
      maxHeight: placement.maxHeight,
      overflow: placement.overflow,
      overflowX: placement.overflowX,
      overflowY: placement.overflowY,
      zIndex: placement.zIndex,
      order: placement.order,
      alignSelf: placement.alignSelf,
      justifySelf: placement.justifySelf,
    };
    applyStyle(slot, style);
    if (placement.span) slot.style.gridColumn = `span ${placement.span}`;
  }

  setPlacement(child, patch) {
    const entry = this.slots.find((item) => item.child === child);
    if (!entry) return this;
    entry.placement = { ...entry.placement, ...patch };
    this.applyPlacement(entry.slot, entry.placement);
    return this;
  }

  mount(host) {
    host.append(this.element);
    return this;
  }

  destroy() {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    for (const { media } of this.mediaQueries) {
      media.removeEventListener('change', this._onVariantChange);
    }
    this.element.remove();
  }
}

/* ---------- 硬编码行为的界面原语 ---------- */

export class NavCanvas extends RootCanvas {
  static type = 'nav';
  static behavior = 'fixed';
}

export class OutlineCanvas extends RootCanvas {
  static type = 'outline';
  static behavior = 'sticky';
}

export class ContentCanvas extends RootCanvas {
  static type = 'content';
  static behavior = 'flow';
}

export class ToolbarCanvas extends RootCanvas {
  static type = 'toolbar';
  static behavior = 'after-content';

  constructor(options = {}) {
    super({
      ...options,
      spec: {
        className: 'ui-toolbar',
        ...options.spec,
      },
    });
    this.element.classList.add('ui-toolbar');
    this.revealed = false;
    this.observer = null;
    this.setRevealed(false);
  }

  setRevealed(revealed) {
    this.revealed = Boolean(revealed);
    this.element.dataset.revealed = String(this.revealed);
    this.element.classList.toggle('is-revealed', this.revealed);
    this.element.toggleAttribute('inert', !this.revealed);
    this.element.setAttribute('aria-hidden', String(!this.revealed));
    return this;
  }

  observeSentinel(sentinel) {
    if (!sentinel) return this;
    if (typeof IntersectionObserver === 'undefined') {
      this.setRevealed(true);
      return this;
    }
    this.observer?.disconnect();
    this.observer = new IntersectionObserver(
      ([entry]) => {
        // 哨兵进入视口，或已经滚过哨兵 -> 出现；回到主内容上方 -> 隐藏。
        const visible = entry.isIntersecting || entry.boundingClientRect.top < 0;
        this.setRevealed(visible);
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    );
    this.observer.observe(sentinel);
    return this;
  }

  destroy() {
    this.observer?.disconnect();
    super.destroy();
  }
}
