## 关于 L2

L2 的增量不是“更多组件”，而是把 **内容宿主、作用域、状态机和 Inspector** 接进基础框架。

### 内容宿主

`ContentProvider` 只要求返回 HTML；Markdown、Typst、Astro bridge 都是同一接口。

### 作用域

内容离屏时视觉 scope 失活；控制器的功能 scope 仍可保活。Inspector 可以观察这一状态。

### 同层规则

同层元素仍按插入顺序绘制，朴素 A；没有 peer z-index。
