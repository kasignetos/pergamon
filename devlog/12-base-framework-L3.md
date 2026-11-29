# 12 · 基础框架 L3

> 状态：L3 完成，准备进入代码审计与设计检查。
> 入口：`/l3/index`；Astro adapter：`/astro/hello`。
> 测试：基础单测 20/20，L3 E2E 53/53，Astro adapter 11/11。

## 1. L3 的目标

L2 已经能演示三原语、五控件、provider、scope、hydration 和 Inspector。L3 把“可演示”推进到：

- **同构导航**：站内导航不再从 JSON 重建，而是 fetch 目标路由的静态 HTML，替换 `#app` 后 hydrate；
- **完整资源生命周期**：ResourceRegistry、ScopeUnion、timer/font/image/subscription 资源；
- **真实 Astro adapter**：Astro content collection → 基础框架 ContentProvider；Astro 路由 → 具体实现；
- **Gallery**：所有基础控件与状态在一个页面；
- **可回归**：A11y 审计 + 固定视口截图哈希；
- **可发布包结构**：base 的公开 API/README 边界。

## 2. 同构导航

L3 的静态页面由 `tools/build-l3.mjs` 为每条路由生成：

```text
/l3/index
/l3/gallery
/l3/menu
/l3/about
/l3/index/hello
```

导航流程：

1. `LinkControl` 发出 `navigate` action；
2. 具体实现 `fetch` 目标 URL；
3. `DOMParser` 取目标 HTML 的 `#app`；
4. 替换当前 `#app`；
5. 为当前路由创建 Scene；
6. `DomRenderer.hydrate()` 只绑定事件、同步状态；
7. `pushState` / 动画 / 滚动。

首屏与站内导航都是静态 HTML + hydration；fetch 失败才回退 IR `render()`。

`window.__L3__` 暴露：

```ts
navigationMode: 'initial' | 'hydrate' | 'render'
navigationCount: number
hydrated: boolean
```

测试验证 `navigationMode === 'hydrate'`，且 `data-rendered` 不存在。

## 3. Scope / Resource

新增 `ResourceRegistry`：

- `acquire(kind, id, value, release)`；
- `release(id)`；
- `snapshot()`；
- `dispose()`；
- kind：timer / font / image / subscription / observer / network / custom。

`Scope` 持有 ResourceRegistry；`useTimer(scope, id, callback, ms)` 注册 interval，scope 释放时清除。

`ScopeUnion` 合并视觉/功能 scope；`keepAlive` 功能 scope 不随离屏失活。

L3 demo 每页注册一个 `l3-session-tick` timer；Inspector 的 Scopes 区显示 `resources` 数量。内容离屏时 visual scope 失活，timer 作为功能性资源仍存活到路由销毁。

## 4. Astro adapter（实际接入）

`apps/astro-l3` 是真实的 Astro 7.4.7 静态应用：

- `src/content.config.ts`：`astro:content` + `glob` loader；
- `src/content/blog/hello.md`：Astro content collection 条目；
- `src/pages/[...slug].astro`：Astro 静态路由；
- `src/lib/astro-page.ts`：把 `entry.rendered.html` 注入基础框架 `astro` provider；
- `src/scripts/hydrate.ts`：首屏 hydration；
- 输出由 `astro build` 生成到 `demo/dist/astro/`，由同一个本地 server 提供。

访问：`/astro/hello`。

边界：

- base 不 import Astro；
- Astro 只作为具体实现的宿主；
- 路由由 Astro 提供；基础框架的 `RouterPort` 是替换点；
- 这个 demo 只有一页内容集合，不是完整博客迁移。

## 5. Gallery

`/l3/gallery`：

- 五种控件；
- 主题/紧凑/字号状态；
- Inspector；
- 内容 provider 说明。

它是后续组件 Gallery 的起点。

## 6. A11y 与视觉回归

`test/a11y-l3.mjs`：11 项基础审计：

- `lang`、title、单一 h1；
- 唯一 id；
- 可访问名称；
- slider/switch 状态；
- 焦点控件；
- 隐藏区域无可聚焦元素；
- 正文/标题基础对比度。

`test/visual-l3.mjs`：固定视口截图 SHA-256 基线：

- `/l3/index` 1280×900；
- `/l3/gallery` 1280×900；
- `/l3/index` 390×844。

更新基线：

```bash
UPDATE_BASELINE=1 node test/visual-l3.mjs
```

基线：`demo/screenshots/baseline/`。

## 7. 验收

```text
基础单测        20/20
L3 E2E          53/53
Astro adapter   11/11
A11y            11/11
Visual          3/3
L2 回归         49/49
L1 回归         34/34
旧导航          21/21
实验室          41/41
三原语          31/31
```

L3 E2E 覆盖：静态 HTML、IR JSON/binary、初始 hydration、同构导航（entry/gallery/back/history）、选字、横滑、五控件、timer resource、scope 离屏、Inspector、A11y 名称、直达路由、移动端。

## 8. 构建

```bash
cd demo
npm run build        # 主 demo + L1/L2/L3 + Astro adapter
npm start
```

首次构建 Astro adapter 需要安装其依赖：

```bash
npm --prefix apps/astro-l3 install
```

Astro 构建会写入 `demo/dist/astro/`；`ASTRO_TELEMETRY_DISABLED=1` 已内置到构建脚本。

## 9. 包结构

```text
packages/base/
├─ src/                # TypeScript source，无运行时依赖
├─ styles/base.css
├─ README.md           # API 边界
└─ test/
apps/l3/
apps/astro-l3/
tools/build-l3.mjs
test/e2e-l3.mjs
test/a11y-l3.mjs
test/visual-l3.mjs
test/e2e-astro.mjs
test/a11y-l3.mjs
test/visual-l3.mjs
```

## 10. L3 未完成 / 审计点

- 固定视口截图哈希依赖字体/浏览器版本；跨机器需要容器化或像素阈值。
- Astro adapter 只覆盖一个 collection/一页；尚未接真实博客内容集合、i18n、feed。
- `ScopeUnion` 已有类型和测试，但 timer 的“功能作用域并集”仍不是完整的跨页面调度器。
- 未生成 npm 发布产物（JS + d.ts）；当前是源码包。
- 未做自动 Lighthouse；A11y 是规则子集。
- 导航 fetch 依赖本地静态服务器/同源部署。
- 同层绘制仍为朴素 A。

## 11. 下一步

先做代码审计与设计检查，重点：

1. base/具体实现边界是否泄漏；
2. Scope/Resource 语义是否可扩展；
3. 同构导航的失败/竞态/可访问性；
4. Astro adapter 是否可扩展到完整博客；
5. 包 API 与发布形态。

审计后再进入 L4（博客迁移/生产化）。
