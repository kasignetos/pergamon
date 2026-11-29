// 三原语模型的公共基类。
// 视觉树只有三种角色：control（可交互）、content（不可交互）、canvas（容器）。
let uid = 0;

export const PRIMITIVE = Object.freeze({
  CONTROL: 'control',
  CONTENT: 'content',
  CANVAS: 'canvas',
});

export class RootPrimitive {
  static kind = 'primitive';

  constructor({ id, spec = {}, className = '' } = {}) {
    this.id = id || `${this.constructor.kind}-${++uid}`;
    this.spec = { ...spec };
    this.className = className;
    this.element = null;
    this.host = null;
    this.mounted = false;
  }

  get kind() {
    return this.constructor.kind;
  }

  createElement() {
    throw new Error(`${this.constructor.name} must implement createElement()`);
  }

  render() {}

  mount(host) {
    this.host = host;
    if (!this.element) this.element = this.createElement();
    if (this.element.parentElement !== host) host.append(this.element);
    this.mounted = true;
    this.render();
    return this;
  }

  unmount() {
    this.element?.remove();
    this.host = null;
    this.mounted = false;
  }

  create(tag, props = {}, children = []) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') element.className = value;
      else if (key === 'html') element.innerHTML = value;
      else if (key === 'text') element.textContent = value;
      else if (key === 'dataset') Object.assign(element.dataset, value);
      else if (key === 'style' && typeof value === 'object') {
        for (const [property, styleValue] of Object.entries(value)) {
          if (styleValue === null || styleValue === undefined) continue;
          if (property.startsWith('--')) element.style.setProperty(property, styleValue);
          else element.style[property] = styleValue;
        }
      } else if (key.startsWith('on') && typeof value === 'function') {
        element.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (value === true) element.setAttribute(key, '');
      else element.setAttribute(key, value);
    }
    for (const child of children) {
      if (child === null || child === undefined) continue;
      element.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return element;
  }
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
