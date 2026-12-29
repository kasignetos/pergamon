# @pergamon/devtools

Pergamon 原生调试窗口。

```ts
import { installDevTools } from '@pergamon/devtools';

const debug = installDevTools(document.body, {
  autoOpen: false,
  showLauncher: true,
});
```

也可以作为 opaque 控件挂载：

```ts
const opaqueControls = new OpaqueControlRegistry();
opaqueControls.register(devtoolsOpaque);
```

JSONC：

```jsonc
{ "type": "devtools", "label": "Open debug" }
```

- 优先打开独立窗口；
- 被拦截时回退 `<dialog>`；
- 三标签：Page / Activity / Debug；
- 不进入生产构建的主 runtime。
