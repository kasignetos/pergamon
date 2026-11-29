---
title: 实验室
summary: 控件、画布与内容后端的可交互实验。
order: 3
kind: 实验
---

## 三个最小实验

这里放三块能力验证，它们都挂在 `/menu` 下，不改变根级三页的导航规则。

- **控件实验室**：五个控件与 RootWidget 的状态/外观/回调。
- **画布实验室**：RootCanvas 的图层、位置、宽高、溢出，以及 NavCanvas / ToolbarCanvas 的固定行为。
- **内容实验室**：Markdown 内容块与 Typst HTML + html.frame SVG 内容块并列渲染。

另外还有一个独立的三原语原型：[`/three/index`](/three/index)，用于验证“根控件拥有根画布”的手势/路由模型。

新的基础框架 L1 原型：[`/l1/index`](/l1/index)，包含 IR JSON/binary、ContentProvider/RouterPort 和逐路由静态导出。

L2 扩展：[`/l2/index`](/l2/index)，五控件、Markdown/Typst provider、scope、hydration 与 Inspector。

L3 扩展：[`/l3/index`](/l3/index)，同构导航、scope/resource、Gallery、A11y/视觉回归。

Astro adapter：[`/astro/hello`](/astro/hello)，Astro content collection → 基础框架 ContentProvider。

Pergamon JSONC 配置层：[`/l4/index`](/l4/index)，入口 JSONC、引用树与显式路由映射。

Pergamon ElementRegistry：[`/l4/lab`](/l4/lab)，`elements` 树与五控件。

这些页面用于验证框架能力，不是最终博客内容。
