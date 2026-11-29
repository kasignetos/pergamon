---
title: 技术
summary: menu 的第一个分类；同级是“生活”。
order: 1
kind: 分类
---

## 技术分类

从 `/menu` 点击“技术”进入这里。URL 深度为 2，顶部标签显示同级分类“技术 / 生活”，并出现“返回上级”。

### 横滑的边界

在这里向左横滑会到 `/menu/life`，向右会回到 `/menu/tech` 的起点；不会横滑到 `/index`，因为 `index` 不是同一个父级下的同级页面。

### 子条目

下面有两个条目：`hello` 与 `world`。点击它们，URL 会继续增长到 `/menu/tech/hello` 或 `/menu/tech/world`，深度变为 3。进入后再横滑，只在 `hello` 与 `world` 之间切换。
