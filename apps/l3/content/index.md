## L3：同构导航

L3 的页面首先是一份静态 HTML；首屏与站内导航都由静态 HTML 的同一棵 IR **hydration**，而不是从 JSON 重新拼 DOM。

- 五控件、状态机、Inspector；
- Markdown / Typst provider；
- 内容离屏 scope、资源生命周期；
- 导航时 fetch 目标路由的静态 HTML，`#app` 替换后 hydrate。

> 静态 HTML 是第一等产物；JSON 是 IR 的人类接口，binary 是压缩缓存。
