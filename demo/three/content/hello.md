## 一篇最小文章

这是 `/three/index/hello`。从入口页点击入口 bar 到达这里；返回上级会回到 `/three/index`。

### 文章内容

文章是一个 `RootContent`，放在 `ContentCanvas` 里。它没有自己的事件；文字可以选择。只有画布空白处和根控件会处理横向手势。

- 横滑：当前层级只有一个子项时不会跳到根级。
- 返回：`← Index` 是 `LinkControl`。
- 纵向滚动：URL 保持 `/three/index/hello`。

### 下一级？

如果再加 `/three/index/hello/part-2`，入口点击会继续增长 URL；当前 demo 只保留两级，验证规则即可。
