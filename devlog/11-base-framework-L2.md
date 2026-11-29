# 11 · 基础框架 L2

> 状态：L2 完成，可评审。
> 入口：`/l2/index`；代码：`packages/base/` + `apps/l2/`。
> 测试：基础单测 14/14，L2 E2E 49/49。

## 1. L2 增量

L2 不再只是“把页面画出来”，而是把下面几条链路接通：

- 五控件 + 状态机：Link / Button / Switch / Checkbox / Slider / Hamburger；
- Markdown/Typst provider；
- 内容离屏 scope 与 keepAlive 规则；
- 首屏 hydration；
- Inspector / 诊断 / 消息记录；
- 具体实现的 Astro content bridge 草案（不接真 Astro）。

## 2. 五控件与状态机

`packages/base/src/state.ts`：

```ts
const switchMachine = {
  initial: 'off',
  transitions: {
    change: { off: 'on', on: 'off' },
  },
};
```

- 控制状态机绑定 Control activity；
- `Control.invoke(activity)` 先做状态转换，再执行本地 handler，再触发 IR action；
- 状态写入 `state.status`，Inspector 可见；
- 五控件行为：
  - Link：`activate → navigate`；
  - Button：`activate → action`；
  - Switch：`change`，更新 `aria-checked`；
  - Checkbox：`change`，原生 input + label；
  - Slider：`input/change`，更新 `output`、fill、`--p-scale`；
  - Hamburger：`toggle`，更新 `aria-expanded` 与 drawer。

`DomRenderer` 同时支持 `render()` 与 `hydrate()`；hydrate 只绑定事件、同步状态，不替换 DOM。

## 3. ContentProvider：Markdown / Typst / Astro 草案

`apps/l2/src/providers.ts`：

| provider | 来源 | 运行时 |
|---|---|---|
| `markdown` | 构建期 Markdown→HTML | 直接插入已编译 HTML |
| `typst` | 构建期 Typst→HTML + CSS | 直接插入已编译 HTML；CSS 注入 head |
| `astro` | `AstroContentPort` 草案 | 占位；真正接入时在构建期解析 |

`packages/base` 不认识 Markdown/Typst/Astro；它只把 `provider` 交给 `ContentProviderRegistry`。

`apps/l2/src/astro-bridge.ts` 定义了：

```ts
interface AstroContentPort {
  id: string;
  render(routePath: string, props: Record<string, unknown>): Promise<string>;
}
```

它刻意不 import Astro；具体宿主负责在构建期取内容并写入 `ContentNode.body.html`。

路由仍由动作请求、具体实现桥接；base 提供 `RouterPort`/`HistoryRouter`/`MemoryRouter`。

## 4. Scope 与生命周期

L2 的 scope 模型：

- `Scope` 树：`page → visual`；控件功能 scope 可 `keepAlive`；
- 内容节点各自拥有 visual scope；
- `DomRenderer.observeVisibility()` 用 IntersectionObserver 观察内容 scope；
- 离屏内容 scope 失活；`Primitive.onMessage()` 的订阅按 scope 过滤；
- `keepAlive` 的功能 scope 不会被离屏失活；
- Inspector 显示 scope 的 active/inactive。

L2 仍是部分实现：还没有把 timer/subscription 的“功能作用域并集”完整建模，也没有离屏内容释放/恢复策略。已在文档中明确为 L3 工作。

## 5. Hydration

`DomRenderer.hydrate(scene, host)`：

- 静态 HTML 已是同一棵 IR 的渲染结果；
- 首屏不替换 DOM，只绑定事件、同步控件状态；
- `root.dataset.hydrated = 'true'`；
- 导航到新页面时仍用 `render()` 重建（L2 只保证首屏 hydration）。

L2 E2E 验证：

- `window.__L2__.hydrated === true`；
- `.p-root[data-hydrated="true"]`；
- 直接打开 `/l2/menu` 也 hydration，标题与内容正确。

## 6. Inspector

`packages/base/src/inspect.ts`：

- `SceneInspector.snapshot()`：route、节点数、tree、controls、scopes、diagnostics、messages；
- `MessageRecorder`：记录页面级消息；
- 诊断：missing provider、inert control、empty canvas；
- `apps/l2/src/inspector.ts`：固定面板，按钮/`F2` 开关，显示 Tree/Controls/Scopes/Diagnostics/Messages。

这是 devtools 的起点，不是最终可视化编辑器。

## 7. 视觉与内容

`/l2/index` 包含：

- Windows 8 深色/亮色主题；
- 三磁贴、入口 bar；
- Markdown 内容块；
- Typst 内容块：HTML 表格/公式/脚注 + `html.frame` 内联 SVG；
- 五控件；
- Inspector。

截图：`demo/screenshots/l2-index.png`、`l2-lower.png`、`l2-inspector.png`、`l2-mobile.png`。

## 8. 验收

- 基础单测：14/14；
- L2 E2E：49/49；
- L1 回归：34/34；
- 旧导航：21/21；实验室：41/41；三原语：31/31。

L2 E2E 覆盖：

- 静态 HTML 中 Markdown/Typst 块；
- IR JSON/binary；
- hydration；
- 五控件；
- 选中文字不换页；
- 空白画布横滑；
- 开关/复选框/滑块/汉堡/按钮；
- Inspector 打开与 snapshot；
- scope 离屏失活；
- 可访问名称、唯一 id；
- 直达路由与移动端。

## 9. 文件

```text
packages/base/src/
├─ state.ts / scope.ts / inspect.ts
├─ primitive.ts / render/dom.ts / render/markup.ts
└─ ...
apps/l2/src/
├─ main.ts / site.ts / providers.ts / inspector.ts / astro-bridge.ts
└─ style.css
apps/l2/content/*.md, panel.typ
tools/build-l2.mjs
test/e2e-l2.mjs
```

## 10. L2 明确未做

- 真正接入 Astro；目前只有 `AstroContentPort` 草案与 provider 占位。
- 完整的 timer/subscription 作用域并集与资源释放。
- 导航后的 hydration（L2 只首屏）。
- 自动 axe/Lighthouse；目前是基础可访问性断言与截图基线。
- 正式包发布、API 文档生成、Storybook/Gallery。
- 可视编辑器。

## 11. L3 建议

- Astro adapter 实接（内容集合 → provider；路由 → RouterPort）；
- 完整 scope/resource/lifecycle；
- 导航 hydration 与同构；
- axe/Lighthouse 自动化 + 视觉回归；
- Gallery/模板与 API 文档；
- 把 base 抽成可发布包。
