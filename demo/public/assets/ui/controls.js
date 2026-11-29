import { RootWidget, defineWidget, escapeHtml } from './root-widget.js';

/* 1. 按键控件 */
export class Button extends RootWidget {
  static type = 'button';
  static Activity = Object.freeze({ Press: 'press', Release: 'release', Activate: 'activate' });
  static defaultState = { label: '按键', disabled: false, variant: 'solid' };
  static defaultAppearance = { size: 'md', icon: '', radius: '0px' };

  createRoot() {
    const element = this.create('button', { type: 'button', class: 'ui-control ui-button' });
    element.addEventListener('pointerdown', () => this.emit('press'));
    element.addEventListener('pointerup', () => this.emit('release'));
    element.addEventListener('click', () => {
      if (!this.state.disabled) this.emit('activate', { label: this.state.label });
    });
    return element;
  }

  render() {
    const { label, disabled, variant } = this.state;
    const { size, icon, radius } = this.appearance;
    this.element.className = `ui-control ui-button ui-button--${variant} ui-button--${size} ${this.className}`.trim();
    this.element.disabled = Boolean(disabled);
    this.element.style.setProperty('--ui-radius', radius);
    this.element.setAttribute('aria-label', this.aria.label || label);
    this.element.innerHTML = `${icon ? `<span class="ui-button__icon" aria-hidden="true">${icon}</span>` : ''}<span class="ui-button__label">${escapeHtml(label)}</span>`;
  }
}

/* 2. 复选框控件 */
export class Checkbox extends RootWidget {
  static type = 'checkbox';
  static Activity = Object.freeze({ Change: 'change', Checked: 'checked', Unchecked: 'unchecked' });
  static defaultState = { label: '复选框', checked: false, indeterminate: false, disabled: false };
  static defaultAppearance = { size: 'md' };

  createRoot() {
    const label = this.create('label', { class: 'ui-control ui-checkbox' });
    const input = this.create('input', { type: 'checkbox', class: 'ui-checkbox__input' });
    const box = this.create('span', { class: 'ui-checkbox__box', 'aria-hidden': 'true' });
    const text = this.create('span', { class: 'ui-checkbox__label' });
    label.append(input, box, text);
    input.addEventListener('change', () => {
      this.setState({ checked: input.checked, indeterminate: input.indeterminate });
      this.emit('change', { checked: input.checked });
      this.emit(input.checked ? 'checked' : 'unchecked', { checked: input.checked });
    });
    this.input = input;
    this.text = text;
    return label;
  }

  render() {
    const { label, checked, indeterminate, disabled } = this.state;
    const { size } = this.appearance;
    this.element.className = `ui-control ui-checkbox ui-checkbox--${size} ${this.className}`.trim();
    this.input.checked = Boolean(checked);
    this.input.indeterminate = Boolean(indeterminate);
    this.input.disabled = Boolean(disabled);
    this.input.setAttribute('aria-label', this.aria.label || label);
    this.text.textContent = label;
  }
}

/* 3. 开关控件 */
export class Switch extends RootWidget {
  static type = 'switch';
  static Activity = Object.freeze({ On: 'on', Off: 'off', Change: 'change' });
  static defaultState = { label: '开关', checked: false, disabled: false };
  static defaultAppearance = { size: 'md', onColor: 'var(--accent)', offColor: 'var(--panel-strong)' };

  createRoot() {
    const button = this.create('button', { type: 'button', role: 'switch', class: 'ui-control ui-switch' });
    const track = this.create('span', { class: 'ui-switch__track', 'aria-hidden': 'true' });
    const thumb = this.create('span', { class: 'ui-switch__thumb', 'aria-hidden': 'true' });
    track.append(thumb);
    const label = this.create('span', { class: 'ui-switch__label' });
    button.append(track, label);
    button.addEventListener('click', () => {
      if (this.state.disabled) return;
      const next = !this.state.checked;
      this.setState({ checked: next });
      this.emit('change', { checked: next });
      this.emit(next ? 'on' : 'off', { checked: next });
    });
    this.track = track;
    this.thumb = thumb;
    this.label = label;
    return button;
  }

  render() {
    const { label, checked, disabled } = this.state;
    const { size, onColor, offColor } = this.appearance;
    this.element.className = `ui-control ui-switch ui-switch--${size} ${checked ? 'is-on' : ''} ${this.className}`.trim();
    this.element.disabled = Boolean(disabled);
    this.element.setAttribute('aria-checked', String(Boolean(checked)));
    this.element.setAttribute('aria-label', this.aria.label || label);
    this.element.style.setProperty('--ui-on', onColor);
    this.element.style.setProperty('--ui-off', offColor);
    this.label.textContent = label;
  }
}

/* 4. 滑块 / 进度条控件 */
export class Slider extends RootWidget {
  static type = 'slider';
  static Activity = Object.freeze({ Input: 'input', Change: 'change' });
  static defaultState = { label: '滑块', value: 36, min: 0, max: 100, step: 1, disabled: false };
  static defaultAppearance = { variant: 'slider', showValue: true, unit: '%' };

  createRoot() {
    const root = this.create('div', { class: 'ui-control ui-slider' });
    const head = this.create('div', { class: 'ui-slider__head' });
    const label = this.create('span', { class: 'ui-slider__label' });
    const output = this.create('output', { class: 'ui-slider__value' });
    head.append(label, output);
    const track = this.create('div', { class: 'ui-slider__track' });
    const fill = this.create('span', { class: 'ui-slider__fill', 'aria-hidden': 'true' });
    const input = this.create('input', { type: 'range', class: 'ui-slider__input' });
    track.append(fill, input);
    root.append(head, track);
    input.addEventListener('input', () => {
      if (this.state.disabled) return;
      this.setState({ value: Number(input.value) }, { silent: true });
      this.renderTrack();
      this.emit('input', { value: Number(input.value) });
    });
    input.addEventListener('change', () => {
      if (this.state.disabled) return;
      this.emit('change', { value: Number(input.value) });
    });
    this.input = input;
    this.fill = fill;
    this.label = label;
    this.output = output;
    this.track = track;
    return root;
  }

  renderTrack() {
    const { value, min, max, disabled } = this.state;
    const { variant, showValue, unit } = this.appearance;
    const percent = max > min ? ((Number(value) - Number(min)) / (Number(max) - Number(min))) * 100 : 0;
    this.element.className = `ui-control ui-slider ui-slider--${variant} ${disabled ? 'is-disabled' : ''} ${this.className}`.trim();
    this.input.min = String(min);
    this.input.max = String(max);
    this.input.step = String(this.state.step);
    this.input.value = String(value);
    this.input.disabled = Boolean(disabled);
    this.input.setAttribute('aria-label', this.aria.label || this.state.label);
    this.input.setAttribute('aria-valuetext', `${value}${unit}`);
    this.input.setAttribute('aria-readonly', variant === 'progress' ? 'true' : 'false');
    this.input.tabIndex = variant === 'progress' ? -1 : 0;
    const safePercent = Math.min(100, Math.max(0, percent));
    this.fill.style.width = `${safePercent}%`;
    this.element.style.setProperty('--ui-progress', `${safePercent}%`);
    this.output.textContent = showValue ? `${value}${unit}` : '';
    this.output.hidden = !showValue;
    this.label.textContent = this.state.label;
    this.track.dataset.variant = variant;
  }

  render() {
    this.renderTrack();
  }
}

/* 5. 汉堡菜单控件 */
export class Hamburger extends RootWidget {
  static type = 'hamburger';
  static Activity = Object.freeze({ Open: 'open', Close: 'close', Toggle: 'toggle' });
  static defaultState = { label: '菜单', open: false, disabled: false };
  static defaultAppearance = { size: 'md' };

  createRoot() {
    const button = this.create('button', { type: 'button', class: 'ui-control ui-hamburger' });
    for (let index = 0; index < 3; index += 1) {
      button.append(this.create('span', { class: 'ui-hamburger__line', 'aria-hidden': 'true' }));
    }
    button.addEventListener('click', () => {
      if (this.state.disabled) return;
      const next = !this.state.open;
      this.setState({ open: next });
      this.emit('toggle', { open: next });
      this.emit(next ? 'open' : 'close', { open: next });
    });
    return button;
  }

  render() {
    const { label, open, disabled } = this.state;
    const { size } = this.appearance;
    this.element.className = `ui-control ui-hamburger ui-hamburger--${size} ${open ? 'is-open' : ''} ${this.className}`.trim();
    this.element.disabled = Boolean(disabled);
    this.element.setAttribute('aria-label', this.aria.label || label);
    this.element.setAttribute('aria-expanded', String(Boolean(open)));
  }
}

defineWidget('button', Button);
defineWidget('checkbox', Checkbox);
defineWidget('switch', Switch);
defineWidget('slider', Slider);
defineWidget('hamburger', Hamburger);
