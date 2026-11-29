# Minimal Pergamon

比 `apps/l4` 更小的独立样例：一个 JSONC、一个 HTML 片段、一个构建脚本。

```bash
npm install
npm run build
```

输出：`dist/index.html`。

它只使用发布包入口：

```js
import { loadPergamon } from 'pergamon/config';
import { compilePergamonSite } from 'pergamon/compiler';
import { createScene, renderStaticPage } from 'pergamon/base';
```

不需要主题、Typst、客户端 runtime 或自定义控件。
