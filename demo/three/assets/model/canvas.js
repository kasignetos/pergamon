import { RootPrimitive, PRIMITIVE } from './primitive.js';

let canvasUid = 0;

function kebab(value) {
  return String(value).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function cssValue(key, value) {
  if (typeof value === 'number' && !['opacity', 'zIndex', 'order', 'lineHeight'].includes(key)) {
    return `${value}px`;
  }
  return String(value);
}

export function applyStyle(element, style = {}) {
  for (const [key, value] of Object.entries(style)) {
    if (value === null || value === undefined || value === '') continue;
    if (key.startsWith('--')) {
      element.style.setProperty(key, String(value));
    } else if (key in element.style) {
      element.style[key] = cssValue(key, value);
    } else {
      element.style.setProperty(kebab(key), cssValue(key, value));
    }
  }
  return element;
}

/* 画布：唯一容器。负责图层、placement、宽高/溢出、响应式变体。
   画布本身不处理手势；手势属于根控件。 */
export class RootCanvas extends RootPrimitive {
  static kind = PRIMITIVE.CANVAS;
  static behavior = 'flow';

  constructor({ tag = 'div', layers = [], layout = {}, children = [], variants = [], ...rest } = {}) {
    super(rest);
    this.tag = tag;
    this.layers = layers;
    this.layout = layout;
    this.variants = variants;
    this.children = [];
    this.media = [];

    if (!this.element) {
      // 子项可能在 mount 前通过 add() 加入。
    }
    for (const child of children) this.add(child.child ?? child, child.placement || {});
  }

  createElement() {
    const element = this.create(this.tag, {
      class: `mc-canvas mc-canvas--${this.constructor.type || 'canvas'} ${this.className}`.trim(),
      dataset: {
        primitive: 'canvas',
        behavior: this.constructor.behavior,
        canvas: this.id,
      },
    });
    element.style.position = 'relative';
    this.layerHost = this.create('div', { class: 'mc-canvas__layers', 'aria-hidden': 'true' });
    element.append(this.layerHost);
    return element;
  }

  mount(host) {
    this.host = host;
    if (!this.element) this.element = this.createElement();
    if (this.element.parentElement !== host) host.append(this.element);
    this.mounted = true;
    this.render();
    for (const entry of this.children) this.mountChild(entry);
    this.setupResponsive();
    return this;
  }

  add(child, placement = {}) {
    const entry = { child, placement };
    this.children.push(entry);
    if (this.mounted) this.mountChild(entry);
    return child;
  }

  mountChild(entry) {
    const slot = this.create('div', {
      class: `mc-canvas__slot ${entry.placement.className || ''}`.trim(),
    });
    this.applyPlacement(slot, entry.placement);
    if (entry.child instanceof RootPrimitive) entry.child.mount(slot);
    else if (entry.child instanceof Node) slot.append(entry.child);
    else if (entry.child !== undefined && entry.child !== null) slot.textContent = String(entry.child);
    entry.slot = slot;
    this.element.append(slot);
  }

  clear() {
    for (const entry of this.children) entry.child?.unmount?.();
    this.children = [];
    this.element?.querySelectorAll(':scope > .mc-canvas__slot').forEach((slot) => slot.remove());
    return this;
  }

  applyPlacement(slot, placement = {}) {
    applyStyle(slot, {
      position: placement.mode === 'absolute' ? 'absolute' : 'relative',
      left: placement.mode === 'absolute' ? placement.x ?? 0 : undefined,
      top: placement.mode === 'absolute' ? placement.y ?? 0 : undefined,
      right: placement.right,
      bottom: placement.bottom,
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
    });
    if (placement.span) slot.style.gridColumn = `span ${placement.span}`;
  }

  applyLayout() {
    applyStyle(this.element, this.layout);
    this.enforceBehavior();
    this.applyVariants();
    this.enforceBehavior();
  }

  enforceBehavior() {
    if (this.constructor.behavior === 'fixed') {
      applyStyle(this.element, {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
      });
    } else if (this.constructor.behavior === 'sticky') {
      applyStyle(this.element, {
        position: 'sticky',
        top: 88,
        alignSelf: 'start',
        zIndex: 2,
      });
    } else if (this.constructor.behavior === 'after-content') {
      applyStyle(this.element, {
        position: 'sticky',
        bottom: 0,
        zIndex: 30,
      });
    }
  }

  setupResponsive() {
    for (const { media } of this.media) media.removeEventListener('change', this._onMedia);
    this.media = [];
    this._onMedia = () => this.applyLayout();
    for (const variant of this.variants) {
      if (!variant.query) continue;
      const media = window.matchMedia(variant.query);
      this.media.push({ variant, media });
      media.addEventListener('change', this._onMedia);
    }
  }

  applyVariants() {
    for (const { variant, media } of this.media) {
      if (media.matches) applyStyle(this.element, variant.layout || {});
    }
  }

  renderLayers() {
    if (!this.layerHost) return;
    this.layerHost.replaceChildren();
    for (const layer of this.layers) {
      const element = this.create('div', {
        class: `mc-canvas__layer ${layer.className || ''}`.trim(),
        dataset: { layer: layer.name || '' },
      });
      applyStyle(element, {
        position: 'absolute',
        inset: layer.inset ?? 0,
        zIndex: layer.zIndex ?? 0,
        background: layer.background,
        backgroundImage: layer.backgroundImage,
        backgroundSize: layer.backgroundSize,
        opacity: layer.opacity,
        mixBlendMode: layer.blendMode,
      });
      if (layer.texture) {
        const texture = this.create('span', { class: 'mc-canvas__texture' });
        applyStyle(texture, {
          position: 'absolute',
          inset: 0,
          backgroundColor: layer.color || 'var(--accent)',
          opacity: layer.textureOpacity ?? 1,
          maskImage: `url("${layer.texture}")`,
          webkitMaskImage: `url("${layer.texture}")`,
          maskSize: layer.textureSize || '96px 96px',
          webkitMaskSize: layer.textureSize || '96px 96px',
          maskRepeat: 'repeat',
          webkitMaskRepeat: 'repeat',
          maskPosition: layer.texturePosition || 'right center',
          webkitMaskPosition: layer.texturePosition || 'right center',
        });
        element.append(texture);
      }
      this.layerHost.append(element);
    }
  }

  addLayer(layer) {
    this.layers.push(layer);
    this.renderLayers();
    return this;
  }

  updateLayer(name, patch) {
    this.layers = this.layers.map((layer) => (layer.name === name ? { ...layer, ...patch } : layer));
    this.renderLayers();
    return this;
  }

  render() {
    this.renderLayers();
    this.applyLayout();
  }
}

export class ShellCanvas extends RootCanvas {
  static type = 'shell';
}

export class NavCanvas extends RootCanvas {
  static type = 'nav';
  static behavior = 'fixed';
}

export class ContentCanvas extends RootCanvas {
  static type = 'content';
  static behavior = 'flow';
}

export class ToolbarCanvas extends RootCanvas {
  static type = 'toolbar';
  static behavior = 'after-content';

  constructor(options = {}) {
    super({ ...options, className: `mc-toolbar ${options.className || ''}`.trim() });
    this.revealed = false;
  }

  mount(host) {
    super.mount(host);
    this.element.classList.add('mc-toolbar');
    this.setRevealed(false);
    return this;
  }

  setRevealed(revealed) {
    this.revealed = Boolean(revealed);
    this.element.classList.toggle('is-revealed', this.revealed);
    this.element.toggleAttribute('inert', !this.revealed);
    this.element.setAttribute('aria-hidden', String(!this.revealed));
    return this;
  }

  observeSentinel(sentinel) {
    if (typeof IntersectionObserver === 'undefined') {
      this.setRevealed(true);
      return this;
    }
    this.observer?.disconnect();
    this.observer = new IntersectionObserver(([entry]) => {
      const visible = entry.isIntersecting || entry.boundingClientRect.top < 0;
      this.setRevealed(visible);
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    this.observer.observe(sentinel);
    return this;
  }
}
