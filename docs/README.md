# Pergamon · 静态博客框架设计与实施计划

> 状态：**Pergamon 0.1.0 首版发布包；opaque 初版原型已实现；外部控件插件协议仍在设计阶段**。
> 说明：`01`–`09` 是早期研究与设计记录；`10`–`12`、`17` 已移到 [`../devlog/`](../devlog/README.md)；`13`–`18` 是当前 Pergamon 文档。
> 版本基线：Typst 0.15.1、Astro 7.4.7、`typst.ts` 0.7.0（0.8.0-rc3 跟进 0.15.0-rc.1）、`astro-typst` 0.12.4、`typst-wasm` 1.0.0、Pagefind 1.6.0。版本会变，实施前需重新核对。
> 设计依据：[`design_templates/版式设计.svg`](../design_templates/版式设计.svg)（另有 PNG/PDF）
> 现有站点：[`kasignetos`](../../kasignetos)（Hugo + Typst→SVG，位于工作区上一级）

## 一句话结论

用 **Astro 7 做一层领域框架**，在构建期把 Typst 渲染成 **flow（语义 HTML + MathML）** 与 **canvas（SVG）** 两种表示；**不把 `typst.ts` 放进正文运行时**。Panorama 交互先用**路由 + View Transitions** 落地，单文档连续长卷作为后续增强；主题用**令牌 + 资产槽位**同时驱动 CSS 与 Typst。

## 五个关键判断

1. **框架底座**：Astro 7 + pnpm monorepo，本地框架包 + 博客实例。自研 SSG 的工期是它的 2–3 倍，收益不成比例。
2. **Typst 接入**：构建期编译，默认 `flow`（HTML），复杂版面 `canvas`（SVG）。Typst 官方明确说 SVG 文本不可提取；HTML 是唯一原生可访问路径，但仍是实验特性，需要固定版本 + 快照测试 + 块级降级。
3. **`typst.ts` 的定位**：适合在线编辑器/实时预览，不适合静态博客正文。其 Web compiler WASM 解包后 28 MB，renderer 950 KB，且版本通常滞后一个 Typst 版本。
4. **导航模型**：MVP 用“一页一节点 + `<ClientRouter />` + slide + persist”，保 SEO/深链接/可访问性；首页保留内部横向“架子”。单文档 Panorama 先做原型再决定。
5. **主题与资产**：`tokens.json` 是唯一来源，生成 CSS 变量与 `theme.generated.typ`；logo/图标/字体/纹理/背景/OG 都是可替换槽位；设计稿里的黄绿蓝是释图色，不是品牌色。

## 文档地图

> `01`–`09` 是早期研究/设计记录；`10`–`12` 与 `17` 已移到 [`../devlog/`](../devlog/README.md)。当前 API 文档见 `13`–`18`。

| 文档 | 内容 | 适合谁读 |
|---|---|---|
| [`01-requirements.md`](./01-requirements.md) | 设计稿语义、现有博客审计、需求/约束/成功标准 | 作者、设计、产品 |
| [`02-typst-research.md`](./02-typst-research.md) | Typst 网页渲染方案全景、`typst.ts`/`typst-wasm`/HTML/SVG 对比、实证测试、推荐架构 | 技术负责人、Typst 使用者 |
| [`03-architecture.md`](./03-architecture.md) | 技术选型、仓库结构、内容模型、导航/路由、Typst 子系统、主题系统、交互、a11y、SEO、性能、部署 | 实现者 |
| [`04-plan.md`](./04-plan.md) | P0–P7 里程碑、任务、验收、首个垂直切片、测试、迁移、风险、估算、DoD | 项目负责人、实现者 |
| [`05-decisions.md`](./05-decisions.md) | ADR、待确认问题、默认假设 | 作者、决策者 |
| [`06-navigation-models.md`](./06-navigation-models.md) | 路由/多文档 vs 单文档 Panorama 的差异、URL 规则判定、demo 映射 | 作者、实现者 |
| [`07-widgets-canvases.md`](./07-widgets-canvases.md) | RootWidget 五种控件、RootCanvas 四个原语、图层/位置/约束/溢出、固定行为 | 实现者、设计 |
| [`08-content-backends.md`](./08-content-backends.md) | Typst HTML + html.frame SVG、Markdown 内容块、自定义 Typst 库与后处理 | 实现者、Typst 使用者 |
| [`09-three-primitives.md`](./09-three-primitives.md) | 三原语模型、根控件拥有根画布、手势仲裁、Windows 8 原型 | 作者、实现者 |
| [`10-base-framework-L0.md`](../devlog/10-base-framework-L0.md) | 基础框架 L0/L1：语义冻结、IR/binary、ContentProvider/RouterPort、静态导出与验收 | 框架实现者 |
| [`11-base-framework-L2.md`](../devlog/11-base-framework-L2.md) | L2：五控件/状态机、Markdown/Typst provider、scope、hydration、Inspector | 框架实现者 |
| [`12-base-framework-L3.md`](../devlog/12-base-framework-L3.md) | L3：同构导航、ResourceRegistry/ScopeUnion、Astro adapter、Gallery、A11y/视觉回归 | 框架实现者、审计者 |
| [`13-pergamon-config.md`](./13-pergamon-config.md) | Pergamon JSONC 入口/引用树、scope/lifecycle/layout、L4 配置 demo | 作者、框架实现者 |
| [`14-custom-control-interface.md`](./14-custom-control-interface.md) | 自定义完全自绘控件接口与媒体控件原型 | 框架实现者、外部 UI 库作者 |
| [`15-external-control-compatibility-plan.md`](./15-external-control-compatibility-plan.md) | 外部控件兼容性开发计划与插件协议 | 框架实现者、生态作者 |
| [`16-package-structure-and-release.md`](./16-package-structure-and-release.md) | 包结构、发布入口与最小样例 | 框架实现者、使用者 |
| [`17-technical-debt.md`](../devlog/17-technical-debt.md) | 历史债务清点、已处理项与 opaque 前置条件 | 框架实现者 |
| [`18-opaque-controls.md`](./18-opaque-controls.md) | Opaque 控件边界、RAII、scope/surface 与 L4 原型 | 框架实现者、外部控件作者 |
| [`19-animation-design-and-plan.md`](./19-animation-design-and-plan.md) | 动画情景、正交要素、Motion 接口与分阶段开发计划 | 框架实现者、设计 |
| [`20-devtools.md`](./20-devtools.md) | Native Debug Window、三标签、Action/Motion trace 与 SceneInspector 增强 | 框架实现者 |

## 当前最小 demo

`demo/` 已按“路由/多文档”模型跑通三根页、两级入口，以及三个实验室：

```bash
cd demo
npm run build
npm start
# http://localhost:4321/index
```

实验室：`/menu/lab/widgets`（控件）、`/menu/lab/canvas`（画布）、`/menu/lab/content`（Typst/Markdown 内容块）。

三原语原型：`/three/index`（Windows 8 风格，根控件拥有根画布）。

基础框架 L1：`/l1/index`（`packages/base` + `apps/l1`；JSON/binary IR、静态逐路由导出）。

基础框架 L2：`/l2/index`（五控件、Markdown/Typst provider、scope、hydration、Inspector）。

基础框架 L3：`/l3/index`（同构导航、scope/resource、Gallery、A11y/视觉回归）；Astro adapter：`/astro/hello`。

Pergamon JSONC 配置层：`/l4/index`（入口 JSONC、引用树、显式路由映射）；ElementRegistry：`/l4/lab`。

实现说明见 [`demo/README.md`](../demo/README.md)。

## 建议的下一步

1. **确认 5 件事**（见 `05-decisions.md` 第 3 节）：框架范围、Typst 默认、导航模型、视觉/字体许可证、部署/URL。
2. **验收 demo 的导航模型**：横滑/纵滑/入口/返回是否符合预期；若接受，A 作为生产模型。
3. **把 demo 抽成框架包**：内容 schema、路由图、主题令牌、Typst 引擎；正式壳换成 Astro 7 + `<ClientRouter />`。
4. **跑 P0 剩余 spike**（3–5 天）：Typst flow/canvas 保真度、CJK 字体体积、GitHub Actions 构建、令牌生成。
5. 再铺 P2–P6，不要一次性开工。

## 本方案明确不做的

- 不在浏览器里跑 Typst 编译器来渲染正文。
- 不把整篇文章做成一张 SVG 图片。
- 不把设计稿的黄色/绿色/蓝色当成最终主题色。
- 不把 `demo/` 当成最终框架；它只验证导航与双后端主链路。
- 不承诺 Typst HTML 导出的长期稳定性；方案里保留了 canvas 与 Markdown 两条降级路径。
