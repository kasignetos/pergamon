---
title: 世界条目
summary: 技术分类下的另一个条目，与 Hello 同级。
order: 2
kind: 条目
---

## `/menu/tech/world`

与 `hello` 同级。横滑从 `hello` 到 `world`，URL 最后一段变化，深度仍是 3。

### 同级标签

顶部标签现在显示“Hello 条目 / World 条目”，而不是根级的三个页面。这是设计稿“标签显示同组内容”的最小实现：同组来自导航图的 `parent`，而不是手写菜单。

### 返回

“← 技术”回到 `/menu/tech`；浏览器后退也会回到上一页，但历史栈里可能还有 `hello`，两者不是同一件事。
