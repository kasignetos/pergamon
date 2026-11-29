---
title: 你好条目
summary: 技术分类下的条目，深度 3。
order: 1
kind: 条目
---

## `/menu/tech/hello`

这是三级路径：根级 `menu` → 分类 `tech` → 条目 `hello`。横滑仍在三级：`hello` ↔ `world`；返回上级回到 `/menu/tech`。

### 纵向滚动

本页故意写得长一点，方便验证：纵向滚动只改变阅读位置，地址栏保持 `/menu/tech/hello` 不变。导航栏保持固定，文章内容从它下方滚过。

### 关于 Typst

本页没有 Typst 块；入口页上的 Typst 画布已经验证了“复杂元素走 SVG canvas”。下一步会把 Typst 的 flow 模式接进来，让数学/表格可以走 HTML + MathML，而网格/海报继续走 canvas。

### 占位段落

Lorem ipsum 不适合这里；用中文继续写几段，确保页面高度足够。这个 demo 的关注点是 URL 与导航状态，不是文章内容本身。真实的文章会由 Markdown 或 Typst 后端渲染，导航与路由不关心正文用哪种后端。
