## 目录

磁贴是画布中的元素：有的是 `LinkControl`（可点击），有的是 `RootContent`（不可点击）。它们共享同一套布局，不共享交互语义。

- 横滑：在 `/three/index`、`/three/menu`、`/three/about` 之间切换，URL 只换最后一级。
- 点击磁贴：进入子级或同级页面，由 `LinkControl` 的 activate 回调完成。
- 纵向滚动：只改变阅读进度，URL 不变。
