## Markdown 后端

这是 Markdown 内容块。它和 Typst 块是**并列的两个块**，不是混排：Markdown 只输出 HTML，Typst 块内部才做 HTML/SVG 双表示。

### 这一段由 Markdown 渲染

- 列表、强调、`inline code` 和 [链接](/menu/lab/content) 都由同一个内容块渲染。
- 内容块本身是主内容画布（`ContentCanvas`）的子元素。
- 可以用显式的排版参数覆盖；这里没有指定，使用站点默认版面。

```js
const block = {
  backend: 'markdown',
  html: renderMarkdown(source).html,
};
```

> 引用：先让简单元素走 HTML，复杂元素再交给 Typst 的 SVG 通道。

### 为什么先不做混排

混排需要解决“HTML 流中的 Typst 块断行、分页、脚注编号、锚点”等一整套问题。当前先把两种后端各自做成完整内容块，保证版面与可访问性，再考虑混排。
