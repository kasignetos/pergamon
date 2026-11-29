// RootWidget：所有控件的父类。
// 设计目标：
// 1. 状态与外观是结构化数据（state / appearance），可整体序列化为 spec；
// 2. 行为通过 on(activity, callback) 注册，控件只负责 emit；
// 3. 控件可被任意 Canvas 作为子元素挂载（mount(host)）。

let uid = 0;
const registry = new Map();

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function activityKey(action) {
  if (typeof action === 'string') return action;
  if (action && typeof action === 'object') return action.type ?? String(action);
  return String(action);
}

export class RootWidget {
  static type = 'root';
  static Activity = Object.freeze({});
  static defaultState = {};
  static defaultAppearance = {};

  constructor({ id, state = {}, appearance = {}, aria = {}, className = '' } = {}) {
    this.id = id || `${this.constructor.type}-${++uid}`;
    this.state = { ...(this.constructor.defaultState || {}), ...state };
    this.appearance = { ...(this.constructor.defaultAppearance || {}), ...appearance };
    this.aria = { label: '', ...aria };
    this.className = className;
    this.listeners = new Map();
    this.element = null;
    this.host = null;
    this.bound = null;
    this._unsubscribe = null;
    this.element = this.createRoot();
    this.render();
  }

  get type() {
    return this.constructor.type;
  }

  get Activity() {
    return this.constructor.Activity || {};
  }

  createRoot() {
    throw new Error(`${this.constructor.name} must implement createRoot()`);
  }

  render() {
    throw new Error(`${this.constructor.name} must implement render()`);
  }

  mount(host) {
    this.host = host;
    if (this.element && this.element.parentElement !== host) host.append(this.element);
    return this;
  }

  unmount() {
    this.element?.remove();
    this.host = null;
    return this;
  }

  setState(patch, { silent = false } = {}) {
    const next = typeof patch === 'function' ? patch(this.getState()) : patch;
    this.state = { ...this.state, ...next };
    if (!silent) {
      this.render();
      this.emit('state', { state: this.getState() });
    }
    return this;
  }

  getState() {
    return { ...this.state };
  }

  setAppearance(patch) {
    this.appearance = { ...this.appearance, ...patch };
    this.render();
    this.emit('appearance', { appearance: { ...this.appearance } });
    return this;
  }

  setAria(patch) {
    this.aria = { ...this.aria, ...patch };
    this.render();
    return this;
  }

  on(action, callback) {
    const key = activityKey(action);
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(callback);
    return () => this.off(key, callback);
  }

  off(action, callback) {
    const key = activityKey(action);
    this.listeners.get(key)?.delete(callback);
    return this;
  }

  emit(action, detail = {}) {
    const type = activityKey(action);
    const event = {
      type,
      target: this,
      self: this,
      state: this.getState(),
      appearance: { ...this.appearance },
      ...detail,
    };
    for (const callback of this.listeners.get(type) ?? []) callback(event, this);
    for (const callback of this.listeners.get('*') ?? []) callback(event, this);
    return event;
  }

  // 结构化数据绑定：可直接绑一个 spec 对象，或绑一个带 subscribe 的 store。
  bindState(source, map = (value) => value) {
    this._unsubscribe?.();
    this.bound = { source, map };

    if (typeof source?.subscribe === 'function') {
      this._unsubscribe = source.subscribe((value) => {
        this.setState(map(value), { silent: false });
      });
    } else {
      this.setState(map(source), { silent: true });
      this.render();
    }
    return this;
  }

  // 把一个普通对象（spec）应用到控件。
  applySpec(spec = {}) {
    if (spec.state) this.state = { ...this.state, ...spec.state };
    if (spec.appearance) this.appearance = { ...this.appearance, ...spec.appearance };
    if (spec.aria) this.aria = { ...this.aria, ...spec.aria };
    if (spec.className) this.className = spec.className;
    this.render();
    return this;
  }

  toSpec() {
    return {
      type: this.type,
      id: this.id,
      state: this.getState(),
      appearance: { ...this.appearance },
      aria: { ...this.aria },
    };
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

  destroy() {
    this._unsubscribe?.();
    this._unsubscribe = null;
    this.unmount();
    this.listeners.clear();
  }
}

export function defineWidget(type, WidgetClass) {
  registry.set(type, WidgetClass);
  return WidgetClass;
}

export function getWidgetClass(type) {
  return registry.get(type) ?? null;
}

export function createWidget(spec) {
  const WidgetClass = registry.get(spec?.type);
  if (!WidgetClass) throw new Error(`Unknown widget type: ${spec?.type}`);
  return new WidgetClass(spec);
}

export function listWidgets() {
  return Array.from(registry.keys());
}
