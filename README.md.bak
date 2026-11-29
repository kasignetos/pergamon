# Pergamon

静态博客框架 **Pergamon**（羊皮纸）的设计与实施计划仓库；历史 L1–L3 demo 目录保留原命名。

> 当前状态：**Pergamon 0.1.0 首版发布包已生成；opaque 初版原型已跑通，外部控件插件协议仍在设计阶段**。`packages/base` 提供三原语、IR、静态导出、动作/消息、scope、hydration 与 Inspector；`packages/config` 提供 JSONC 入口/引用树/校验；`apps/l1`–`apps/l4` 是逐版具体实现 demo。现有 Hugo 站点 `../kasignetos` 未改动。

## 第一版发布包

- 发布包：`release/pergamon-0.1.0.tgz`（`pergamon@0.1.0`，JS + `.d.ts` + schema/CSS/Typst）。
- 最小样例：`examples/minimal`（JSONC + HTML + 一个构建脚本）。
- 包结构：[`docs/16-package-structure-and-release.md`](./docs/16-package-structure-and-release.md)。

## 从哪里开始

- 先读 [`docs/README.md`](./docs/README.md)：结论、五个关键判断、文档地图。
- 设计稿：[`design_templates/版式设计.svg`](./design_templates/版式设计.svg)（另有 PNG/PDF）。
- 需求与设计解读：[`docs/01-requirements.md`](./docs/01-requirements.md)。
- 导航模型差异：[`docs/06-navigation-models.md`](./docs/06-navigation-models.md)。
- Typst 方案调研：[`docs/02-typst-research.md`](./docs/02-typst-research.md)。
- 架构设计：[`docs/03-architecture.md`](./docs/03-architecture.md)。
- 实施计划：[`docs/04-plan.md`](./docs/04-plan.md)。
- 决策与待确认项：[`docs/05-decisions.md`](./docs/05-decisions.md)。
- 控件与画布：[`docs/07-widgets-canvases.md`](./docs/07-widgets-canvases.md)。
- Typst/Markdown 内容块：[`docs/08-content-backends.md`](./docs/08-content-backends.md)。
- 三原语原型：[`docs/09-three-primitives.md`](./docs/09-three-primitives.md)。
- 基础框架 L0/L1：[`devlog/10-base-framework-L0.md`](./devlog/10-base-framework-L0.md)。
- 基础框架 L2：[`devlog/11-base-framework-L2.md`](./devlog/11-base-framework-L2.md)。
- 基础框架 L3：[`devlog/12-base-framework-L3.md`](./devlog/12-base-framework-L3.md)。
- Pergamon JSONC 配置层：[`docs/13-pergamon-config.md`](./docs/13-pergamon-config.md)。
- 自定义控件接口：[`docs/14-custom-control-interface.md`](./docs/14-custom-control-interface.md)。
- 外部控件兼容计划：[`docs/15-external-control-compatibility-plan.md`](./docs/15-external-control-compatibility-plan.md)。
- 包结构与首版发布：[`docs/16-package-structure-and-release.md`](./docs/16-package-structure-and-release.md)。
- 历史债务与 opaque 前置条件：[`devlog/17-technical-debt.md`](./devlog/17-technical-debt.md)。
- 开发日志：[`devlog/README.md`](./devlog/README.md)。
- Opaque 控件：[`docs/18-opaque-controls.md`](./docs/18-opaque-controls.md)。

## 最小 demo

```bash
cd demo
npm run build
npm start
# http://localhost:4321/index
```

三根页：`/index`、`/menu`、`/about`；子级示例：`/menu/tech`、`/menu/tech/hello`。横滑只换最后一级，纵滑不改 URL，点击入口增减级数。

实验室：`/menu/lab/widgets`（五种控件 + 三种原语）、`/menu/lab/canvas`（RootCanvas 图层/位置/约束/固定行为）、`/menu/lab/content`（Markdown 块 + Typst HTML/SVG 块）。

三原语原型：`/three/index`（Windows 8 风格；根控件拥有根画布；真实点击/选字/横滑已分离）。

基础框架 L1：`/l1/index`（独立 `packages/base` 基础框架 + `apps/l1` 具体实现 demo；逐路由静态导出）。

基础框架 L2：`/l2/index`（五控件、Markdown/Typst provider、scope、hydration、Inspector）。

基础框架 L3：`/l3/index`（同构导航、scope/resource、Gallery、A11y/视觉回归）。

Pergamon 配置层：`/l4/index`（入口 JSONC、`$file` 引用树、显式 URL 映射）。

Pergamon ElementRegistry：`/l4/lab`（`elements` 树、容器/图层、控件）。L4 由 `@pergamon/runtime` 做静态 hydration 与站内导航。

Astro adapter：`/astro/hello`（Astro content collection → 基础框架 provider）。

旧 `demo/` 仍是零运行时依赖原型，用来验证导航规则与双后端边界；新的 L1–L4 使用 `packages/base`/`packages/config` + `apps/l1`–`apps/l4`，构建时用 Node 26；浏览器端由 Node 26 的 `module.stripTypeScriptTypes` 逐模块生成 JS，不依赖 Deno。Astro 只作为未来具体实现的宿主选项，base 不依赖它。

## 结论摘要

- **基础框架**：TypeScript strict + 原生 DOM；三原语、容器/图层/锚点、Appearance/Token、Message/Action、ContentProvider、RouterPort、DOM renderer、静态 HTML 导出。
- **IR**：JSON 是唯一 human interface；binary 是同一棵树的 raw-deflate 压缩（L1 约 57KB → 3.1KB；L2 含 Typst HTML 约 210KB → 24KB）。
- **具体实现**：`apps/l3` 的同构导航 + `apps/l4` 的 JSONC 配置 demo；五控件、Markdown/Typst provider、scope/offscreen、hydration、Inspector。
- **路由**：动作请求导航，具体实现桥接 History/Astro；base 只提供 `RouterPort`，不硬编码博客路由。
- **内容宿主**：Markdown/Typst/Astro 都实现 `ContentProvider`；base 不知道内容来自哪个静态框架；L3 已实际接入 Astro content collection。
- **布局**：primitive 核心只有锚点；`row/column/grid` 是随 base 提供的布局扩展，不进入原语核心。
- **同层绘制**：朴素 A，按插入顺序；不建立 peer z-index，只有图层之间有序。
- **工具链**：Node 26 执行构建/服务/测试；浏览器端由 Node 26 类型剥离生成模块；Deno 仅可选类型检查。

完整构建包含 L4 JSONC 配置与 Astro adapter；首次运行前执行 `npm --prefix apps/astro-l3 install`。

下一步：开放开发者自定义元素、把 L4 preset/compiler 抽成正式包，并进行代码审计与设计检查。当前 `@pergamon/compiler` 已承载 ElementRegistry 与 `elements` 树编译。
