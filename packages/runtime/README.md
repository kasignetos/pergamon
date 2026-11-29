# @pergamon/runtime

Pergamon 浏览器 runtime（v0.1）：

- 首屏读取静态 HTML，调用 `DomRenderer.hydrate()`；
- 站内链接拦截 → fetch 目标路由静态 HTML → 替换 `#app` → hydrate；
- 不把内容从 JSON 重拼；
- 使用 `@pergamon/base` 的 Scene/Provider/Action 架构。

```ts
import { startPergamonRuntime } from '@pergamon/runtime';

const runtime = startPergamonRuntime({
  site: window.__SITE_IR__,
  host: document.querySelector('#app')!,
  providers,
});
```

当前不包含页面手势（L3 的根控件手势属于具体实现），也不负责构建。
