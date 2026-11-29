import { RootPrimitive, PRIMITIVE, escapeHtml } from './primitive.js';

let controlUid = 0;

export class RootControl extends RootPrimitive {
  static kind = PRIMITIVE.CONTROL;
  static defaultState = {};
  static defaultAppearance = {};

  constructor({ state = {}, appearance = {}, aria = {}, ...rest } = {}) {
    super(rest);
    this.state = { ...(this.constructor.defaultState || {}), ...state };
    this.appearance = { ...(this.constructor.defaultAppearance || {}), ...appearance };
    this.aria = { label: '', ...aria };
    this.listeners = new Map();
  }

  on(action, callback) {
    const key = typeof action === 'string' ? action : action?.type ?? String(action);
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(callback);
    return () => this.off(key, callback);
  }

  off(action, callback) {
    const key = typeof action === 'string' ? action : action?.type ?? String(action);
    this.listeners.get(key)?.delete(callback);
    return this;
  }

  emit(action, detail = {}) {
    const type = typeof action === 'string' ? action : action?.type ?? String(action);
    const event = {
      type,
      target: this,
      self: this,
      state: { ...this.state },
      appearance: { ...this.appearance },
      ...detail,
    };
    for (const callback of this.listeners.get(type) ?? []) callback(event, this);
    for (const callback of this.listeners.get('*') ?? []) callback(event, this);
    return event;
  }

  setState(patch) {
    const next = typeof patch === 'function' ? patch({ ...this.state }) : patch;
    this.state = { ...this.state, ...next };
    if (this.mounted) this.render();
    this.emit('state', { state: { ...this.state } });
    return this;
  }

  setAppearance(patch) {
    this.appearance = { ...this.appearance, ...patch };
    if (this.mounted) this.render();
    return this;
  }

  focus() {
    this.element?.focus?.();
  }
}

/* 链接控件：入口条、导航标签、Windows 8 磁贴都可以复用它。 */
export class LinkControl extends RootControl {
  static type = 'link';
  static defaultState = {
    label: '',
    href: '#',
    route: null,
    kicker: '',
    meta: '',
    text: '',
    active: false,
    disabled: false,
    variant: 'entry',
    tone: 'paper',
  };

  createElement() {
    const element = this.create('a', {
      class: 'mc-link',
      dataset: { primitive: 'control', control: 'link' },
      href: this.state.href,
    });
    element.addEventListener('click', (event) => {
      if (this.state.disabled) {
        event.preventDefault();
        return;
      }
      this.emit('activate', { href: this.state.href, route: this.state.route });
      if (this.state.route && typeof this.onNavigate === 'function') {
        event.preventDefault();
        this.onNavigate(this.state.route);
      }
    });
    return element;
  }

  render() {
    const { label, href, active, disabled, variant, tone, kicker, meta, text } = this.state;
    this.element.href = href;
    this.element.className = `mc-link mc-link--${variant} mc-tone--${tone} ${active ? 'is-active' : ''} ${disabled ? 'is-disabled' : ''} ${this.className}`.trim();
    this.element.setAttribute('aria-label', this.aria.label || label || meta || '链接');
    if (active) this.element.setAttribute('aria-current', 'page');
    else this.element.removeAttribute('aria-current');
    if (disabled) this.element.setAttribute('aria-disabled', 'true');
    else this.element.removeAttribute('aria-disabled');

    if (variant === 'nav') {
      this.element.innerHTML = `<span class="mc-link__label">${escapeHtml(label)}</span>`;
    } else if (variant === 'tile') {
      this.element.innerHTML = `
        <span class="mc-link__kicker">${escapeHtml(kicker)}</span>
        <span class="mc-link__title">${escapeHtml(label)}</span>
        <span class="mc-link__text">${escapeHtml(text)}</span>
        <span class="mc-link__meta">${escapeHtml(meta)}</span>`;
    } else {
      this.element.innerHTML = `
        <span class="mc-link__kicker">${escapeHtml(kicker)}</span>
        <span class="mc-link__title">${escapeHtml(label)}</span>
        <span class="mc-link__text">${escapeHtml(text)}</span>
        <span class="mc-link__meta">${escapeHtml(meta)}</span>
        <span class="mc-link__arrow" aria-hidden="true">→</span>`;
    }
  }
}

export class ButtonControl extends RootControl {
  static type = 'button';
  static defaultState = { label: '按键', variant: 'solid', disabled: false };

  createElement() {
    const element = this.create('button', {
      type: 'button',
      class: 'mc-button',
      dataset: { primitive: 'control', control: 'button' },
    });
    element.addEventListener('click', () => {
      if (!this.state.disabled) this.emit('activate', { label: this.state.label });
    });
    return element;
  }

  render() {
    this.element.className = `mc-button mc-button--${this.state.variant} ${this.className}`.trim();
    this.element.disabled = Boolean(this.state.disabled);
    this.element.setAttribute('aria-label', this.aria.label || this.state.label);
    this.element.textContent = this.state.label;
  }
}

export class SwitchControl extends RootControl {
  static type = 'switch';
  static defaultState = { label: '开关', checked: false, disabled: false };

  createElement() {
    const element = this.create('button', {
      type: 'button',
      role: 'switch',
      class: 'mc-switch',
      dataset: { primitive: 'control', control: 'switch' },
    });
    const track = this.create('span', { class: 'mc-switch__track', 'aria-hidden': 'true' });
    const thumb = this.create('span', { class: 'mc-switch__thumb', 'aria-hidden': 'true' });
    track.append(thumb);
    const label = this.create('span', { class: 'mc-switch__label' });
    element.append(track, label);
    element.addEventListener('click', () => {
      if (this.state.disabled) return;
      const checked = !this.state.checked;
      this.setState({ checked });
      this.emit('change', { checked });
    });
    this.labelElement = label;
    return element;
  }

  render() {
    this.element.className = `mc-switch ${this.state.checked ? 'is-on' : ''} ${this.className}`.trim();
    this.element.disabled = Boolean(this.state.disabled);
    this.element.setAttribute('aria-checked', String(Boolean(this.state.checked)));
    this.element.setAttribute('aria-label', this.aria.label || this.state.label);
    this.labelElement.textContent = this.state.label;
  }
}

export class CheckboxControl extends RootControl {
  static type = 'checkbox';
  static defaultState = { label: '复选框', checked: false, disabled: false };

  createElement() {
    const label = this.create('label', {
      class: 'mc-checkbox',
      dataset: { primitive: 'control', control: 'checkbox' },
    });
    const input = this.create('input', { type: 'checkbox', class: 'mc-checkbox__input' });
    const box = this.create('span', { class: 'mc-checkbox__box', 'aria-hidden': 'true' });
    const text = this.create('span', { class: 'mc-checkbox__label' });
    label.append(input, box, text);
    input.addEventListener('change', () => {
      this.setState({ checked: input.checked });
      this.emit('change', { checked: input.checked });
    });
    this.input = input;
    this.text = text;
    return label;
  }

  render() {
    this.input.checked = Boolean(this.state.checked);
    this.input.disabled = Boolean(this.state.disabled);
    this.input.setAttribute('aria-label', this.aria.label || this.state.label);
    this.text.textContent = this.state.label;
    this.element.className = `mc-checkbox ${this.className}`.trim();
  }
}

export class SliderControl extends RootControl {
  static type = 'slider';
  static defaultState = { label: '滑块', value: 50, min: 0, max: 100, step: 1, disabled: false };
  static defaultAppearance = { unit: '%', variant: 'slider' };

  createElement() {
    const root = this.create('div', {
      class: 'mc-slider',
      dataset: { primitive: 'control', control: 'slider' },
    });
    const head = this.create('div', { class: 'mc-slider__head' });
    const label = this.create('span', { class: 'mc-slider__label' });
    const output = this.create('output', { class: 'mc-slider__value' });
    head.append(label, output);
    const track = this.create('div', { class: 'mc-slider__track' });
    const fill = this.create('span', { class: 'mc-slider__fill', 'aria-hidden': 'true' });
    const input = this.create('input', { type: 'range', class: 'mc-slider__input' });
    track.append(fill, input);
    root.append(head, track);
    input.addEventListener('input', () => {
      if (this.state.disabled) return;
      this.setState({ value: Number(input.value) });
      this.emit('input', { value: Number(input.value) });
    });
    this.input = input;
    this.fill = fill;
    this.labelElement = label;
    this.output = output;
    return root;
  }

  render() {
    const { value, min, max, step, disabled, label } = this.state;
    const percent = max > min ? ((Number(value) - Number(min)) / (Number(max) - Number(min))) * 100 : 0;
    this.element.className = `mc-slider mc-slider--${this.appearance.variant} ${this.className}`.trim();
    this.input.min = String(min);
    this.input.max = String(max);
    this.input.step = String(step);
    this.input.value = String(value);
    this.input.disabled = Boolean(disabled);
    this.input.setAttribute('aria-label', this.aria.label || label);
    this.input.setAttribute('aria-valuetext', `${value}${this.appearance.unit}`);
    const safePercent = Math.max(0, Math.min(100, percent));
    this.fill.style.width = `${safePercent}%`;
    this.element.style.setProperty('--mc-progress', `${safePercent}%`);
    this.output.textContent = `${value}${this.appearance.unit}`;
    this.labelElement.textContent = label;
  }
}

export class HamburgerControl extends RootControl {
  static type = 'hamburger';
  static defaultState = { label: '菜单', open: false };

  createElement() {
    const element = this.create('button', {
      type: 'button',
      class: 'mc-hamburger',
      dataset: { primitive: 'control', control: 'hamburger' },
    });
    for (let index = 0; index < 3; index += 1) {
      element.append(this.create('span', { class: 'mc-hamburger__line', 'aria-hidden': 'true' }));
    }
    element.addEventListener('click', () => {
      const open = !this.state.open;
      this.setState({ open });
      this.emit('toggle', { open });
    });
    return element;
  }

  render() {
    this.element.className = `mc-hamburger ${this.state.open ? 'is-open' : ''} ${this.className}`.trim();
    this.element.setAttribute('aria-label', this.aria.label || this.state.label);
    this.element.setAttribute('aria-expanded', String(Boolean(this.state.open)));
  }
}
