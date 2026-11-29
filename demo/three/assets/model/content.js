import { RootPrimitive, PRIMITIVE, escapeHtml } from './primitive.js';

// Content：不可交互的视觉元素。可以是 Markdown/Typst 渲染结果、标题、图片、表格等。
// 正文里的原生 <a> 视为“内联控件例外”：内容本身不处理手势，但链接保持原生可点击。
export class RootContent extends RootPrimitive {
  static kind = PRIMITIVE.CONTENT;

  constructor({ html = '', tag = 'article', role = 'article', backend = 'html', ...rest } = {}) {
    super(rest);
    this.html = html;
    this.tag = tag;
    this.role = role;
    this.backend = backend;
  }

  createElement() {
    const element = this.create(this.tag, {
      class: `mc-content ${this.className}`.trim(),
      dataset: { primitive: 'content', backend: this.backend },
      role: this.role,
    });
    return element;
  }

  render() {
    this.element.innerHTML = this.html;
  }
}

export class HeadingContent extends RootContent {
  constructor({ level = 1, text = '', kicker = '', ...rest } = {}) {
    super(rest);
    this.level = level;
    this.text = text;
    this.kicker = kicker;
  }

  createElement() {
    const element = this.create('header', {
      class: `mc-heading ${this.className}`.trim(),
      dataset: { primitive: 'content', backend: 'heading' },
    });
    return element;
  }

  render() {
    this.element.innerHTML = `
      ${this.kicker ? `<p class="mc-heading__kicker">${escapeHtml(this.kicker)}</p>` : ''}
      <h${this.level} class="mc-heading__title">${escapeHtml(this.text)}</h${this.level}>`;
  }
}

export class TextContent extends RootContent {
  constructor({ text = '', tag = 'p', ...rest } = {}) {
    super(rest);
    this.text = text;
    this.tag = tag;
  }

  createElement() {
    return this.create(this.tag, {
      class: `mc-text ${this.className}`.trim(),
      dataset: { primitive: 'content', backend: 'text' },
    });
  }

  render() {
    this.element.textContent = this.text;
  }
}
