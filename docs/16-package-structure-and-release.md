# 16 · 包结构与第一版发布包

> 状态：第一版发布包已生成；`pergamon@0.1.0`，未上传 npm。
> 发布物：`release/pergamon-0.1.0.tgz`。
> 最小样例：`examples/minimal`。

## 1. 源码包结构

```text
packages/
├─ base/       @pergamon/base       三原语、IR、渲染、内容 provider
├─ config/     @pergamon/config     JSONC 入口、引用树、schema/诊断
├─ compiler/   @pergamon/compiler   ElementRegistry、JSONC → IR
├─ runtime/    @pergamon/runtime    浏览器 hydration/站内导航
├─ devtools/   @pergamon/devtools   原生调试窗口/opaque launcher
└─ typst/      pergamon.typ         Typst 内容包装

apps/
├─ l1/ l2/ l3/                      历史/同构导航 demo
├─ l4/                              JSONC + ElementRegistry + 自定义控件
└─ astro-l3/                        Astro adapter demo

examples/
└─ minimal/                         发布包最小样例

tools/
├─ build-l1..l4.mjs
├─ build-release.mjs                生成发布包
└─ release-README.md
```

## 2. 第一版发布包

第一版采用**单包多入口**，避免在 API 尚未冻结时维护多个 npm 包：

```text
pergamon
├─ pergamon/base
├─ pergamon/base/extensions
├─ pergamon/base/node
├─ pergamon/config
├─ pergamon/compiler
├─ pergamon/runtime
├─ pergamon/devtools
├─ pergamon/schema/pergamon.schema.json
├─ pergamon/styles/base.css
└─ pergamon/typst/pergamon.typ
```

`pergamon` 根入口等同 `pergamon/base`。  
以后若 API 稳定，可拆成 `@pergamon/*` 独立包，子路径保持兼容。

构建：

```bash
npm run build:release
cd release && npm pack
```

构建使用本地 TypeScript 编译器；`TSC` 和 `TYPE_ROOTS` 可覆盖默认路径。发布包包含 JS、`.d.ts`、schema、CSS、Typst 和 README。

## 3. 最小样例

`examples/minimal` 只有：

```text
pergamon.jsonc
hello.html
build.mjs
style.css
README.md
```

使用：

```js
import { loadPergamon } from 'pergamon/config';
import { compilePergamonSite } from 'pergamon/compiler';
import { createScene, renderStaticPage } from 'pergamon/base';
```

它比 L4 更小：没有主题、Typst、runtime、ElementRegistry 自定义控件。

## 4. 外部控件结构

外部控件未来以独立包 + manifest 接入，计划见：

[`15-external-control-compatibility-plan.md`](./15-external-control-compatibility-plan.md)

当前稳定接入点：

- `pergamon/compiler` 的 `ElementRegistry`；
- `pergamon/base/extensions` 的 `ControlRendererRegistry` / `ControlPlugin`；
- `pergamon/base` 的 IR/Control/Scene/Action API。

当前发布包已包含这些入口，但尚未包含插件 manifest 加载、schema 合并、resize/dispose/poster 协议。

## 5. 目录边界

- **base**：不依赖 Node、JSONC、编译器或浏览器全局之外的东西；
- **config**：Node 构建期；不进入浏览器包；
- **compiler**：Node/构建期；输出 IR；
- **runtime**：浏览器；只消费 IR 和静态 HTML；
- **apps/**：具体实现，不发布；
- **examples/**：发布包用户示例，不发布；
- **release/**：生成产物，包含 tarball。

## 6. 验证

```bash
npm run check
npm run test:base
npm run test:config
npm run test:compiler
npm run test:l4
npm run test:runtime
npm run test:release
```

发布包最小样例检查：9/9。
