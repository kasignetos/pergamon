# 08 · Typst / Markdown 内容块集成

> 状态：已实现最小构建链路 + 内容实验室。
> 代码：`demo/framework/typst-html.mjs`、`demo/content/typst/kasi.typ`、`demo/content/typst/hybrid.typ`。
> 实验室：`/menu/lab/content`。

## 1. 本轮需求

- Scope：**界面原语的主内容画布**，以及**自定义 Typst 库**。
- Goal：
  1. Typst 文档中，**原生支持 HTML 导出的成分以 HTML 导出**；
  2. **只支持 SVG 的部分嵌入在前述 HTML 中**；
  3. 整体渲染在一个“内容块”内；
  4. Markdown 内容也可以渲染到内容块；
  5. **暂不要求混排**（一个块要么是 Markdown，要么是 Typst）。

---

## 2. 方案

### 2.1 自定义 Typst 库 `kasi.typ`

三个入口：

| 函数 | HTML target | 非 HTML target |
|---|---|---|
| `kasi-doc(body)` | `html.elem("div", class: "typst-flow", body)` | 原样返回 |
| `kasi-canvas(body, caption, width)` | `html.frame(block(width: width, body))` + `<figure>/<figcaption>` | `figure(body, caption)` |
| `kasi-note(body)` | `html.elem("aside", class: "typst-note", body)` | Typst 视觉 block |

关键点：

- 用 `context target()` 分支，而不是为两种 target 维护两份源码；
- `html.frame` 把只有 SVG 能表达的 `grid` / `rect` / `place` 等图形包成内联 `<svg>`；
- `html.frame` 的布局宽度需要显式给出（默认 `14cm`），否则 `grid(columns: (1fr, …))` 会按自然宽度塌缩；
- 原生 HTML 成分（标题、段落、表格、公式、脚注、链接、列表、代码）保持语义输出，不经过 `html.frame`。

示意：

```typ
#let kasi-canvas(body, caption: none, width: 14cm) = context {
  if target() == "html" {
    html.elem("figure", attrs: (class: "typst-frame"), {
      html.frame(block(width: width, body))
      if caption != none {
        html.elem("figcaption", attrs: (class: "typst-frame-caption"), caption)
      }
    })
  } else {
    figure(body, caption: caption)
  }
}
```

### 2.2 示例 `hybrid.typ`

同一份源码包含：

- 原生 HTML：`= 标题`、段落、`*粗体*`、`` `code` ``、`#link(...)`、脚注、公式、表格、引用块；
- SVG-only：`kasi-canvas` 中的 `grid` + `rect` 图形；
- 自定义 note：`kasi-note` → `<aside>`。

编译：

```bash
typst compile \
  --root demo \
  --font-path resources \
  --ignore-system-fonts \
  --features html \
  --format html \
  demo/content/typst/hybrid.typ \
  demo/dist/assets/typst-hybrid.html
```

### 2.3 后处理 `typst-html.mjs`

Typst HTML 输出是一个完整文档；嵌入内容块前需要：

1. **提取 `<body>`**，丢弃 `<html>/<head>` 外壳；
2. **提取 `<head>` 中的 `<style>`**（MathML 排版样式），按页去重注入；
3. **命名空间 ID**：`loc-1` → `typst-hybrid-loc-1`，同步 `href="#loc-…"`、`aria-labelledby`、`aria-describedby`，避免多个 Typst 块冲突；
4. **给标题加稳定 ID**，生成大纲（本轮只用于结构，尚未接侧栏）；
5. 交给 `renderContentBlock()` 包裹成内容块。

### 2.4 内容块

```html
<section class="content-block content-block--typst"
         data-content-block data-backend="typst">
  <header class="content-block__head">
    <span class="content-block__kicker">Typst backend</span>
    <h2 class="content-block__title">Typst 内容块</h2>
    <p class="content-block__meta">语义 HTML + MathML + html.frame 内嵌 SVG</p>
  </header>
  <div class="content-block__body">
    <div class="typst-flow">…Typst HTML…</div>
  </div>
</section>
```

Markdown 块使用同一个外壳，只是 `data-backend="markdown"`，body 是 `<div class="markdown-flow">…</div>`。

### 2.5 挂进主内容画布

`lab-content.js`：

- 读取服务端渲染的 `[data-content-block]`；
- 创建 `ContentCanvas`（带底色、网格、底纹图层）；
- 把两个内容块作为 `RootCanvas` 子项挂进去；
- 没有 JS 时，内容块仍然直接可读（渐进增强）。

---

## 3. 实测输出

`/menu/lab/content` 构建产物检查：

| 检查项 | 结果 |
|---|---|
| 内容块数量 | 2（Markdown + Typst） |
| Typst 块语义标签 | `<h2>`、`<p>`、`<table>`、`<math>`、`<aside>`、`<section role="doc-endnotes">` |
| Typst 块内嵌 SVG | 1（`html.frame` 的 grid/rect 图） |
| MathML | 1 |
| 数学 CSS | `#typst-math-css` 注入 |
| Markdown 块 | `<pre>`、列表、链接、引用 |
| 多块 ID 冲突 | 已加块前缀 |

页面结构：Markdown 块在上，Typst 块在下；两者是并列的内容块，不是混排。

---

## 4. 为什么先不做混排

真正混排需要解决：

- HTML 流中的 Typst 块如何断行、分页、跨页；
- 脚注/参考文献编号在多块之间如何连续；
- 锚点、目录、搜索文本如何合并；
- Typst 的 `page`/`grid` 与浏览器的 flow 布局如何互相让位。

当前把两种后端各自做成完整内容块，先保证：

- Typst 内部 HTML 部分可选中、可搜索、可朗读；
- 只有图形走 SVG；
- Markdown 块零特殊处理；
- 版面、脚注、表格、公式各自完整。

---

## 5. 文件

```text
demo/
├─ content/typst/kasi.typ        # 自定义 Typst 库
├─ content/typst/hybrid.typ      # 同一份源码的 HTML + SVG 示例
├─ content/blocks/content-demo.md# Markdown 内容块示例
├─ framework/typst-html.mjs      # 编译、提取、命名空间、内容块
├─ framework/build.mjs           # 构建期生成两个内容块
├─ public/assets/ui/lab-content.js
└─ public/assets/ui.css          # .content-block / .typst-flow / .markdown-flow
```

---

## 6. 边界与下一步

- Typst HTML 导出仍是实验特性；固定 Typst 0.15.1，构建产物要快照测试。
- `html.frame` 内的 `grid` 需要显式宽度；库默认 `14cm`，更复杂的图可以传入其它宽度。
- 数学 CSS 目前按页注入；多个 Typst 块需要按 hash 去重（当前 demo 只有一个 Typst 块）。
- 图片仍可能以 data URI 输出；正式构建要抽成文件。
- 内容块还没有接入大纲侧栏、搜索索引、脚注跨块编号。
- 下一步：Typst flow 块的 `ContentBlock` 接入 `ContentCanvas` 的大纲/搜索，并补上 Markdown 表格/脚注的等价能力。
