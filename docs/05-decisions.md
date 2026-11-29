# 05 · 决策记录与待确认项

> 状态：提案（Proposed），等待作者确认；ADR-004 已用于最小 demo。
> 每条 ADR 记录：背景、决定、后果、备选。确认后可改为 Accepted。

## 1. 架构决策记录（ADR）

### ADR-001 · 以 Astro 7 为底座，而不是自研 SSG

- **背景**：需要一个静态博客框架，支持内容集合、Markdown/MDX、岛屿交互、视图过渡、图片优化、i18n、sitemap/RSS，并能部署到 GitHub Pages。
- **决定**：以 Astro 7 为底座，在其上做一层领域框架（`@kasignetes/*`），而不是从零写生成器。
- **后果**：
  - 内容管线、路由、图片、feed、i18n 直接可用；
  - 需要跟随 Astro 大版本升级；
  - 框架的价值集中在“Panorama 设计系统 + Typst 管线 + 主题令牌”，而不是重复造 SSG。
- **备选**：Hugo（现状，模板/交互弱）、Eleventy（要自己拼）、SvelteKit（hydration 多）、自研 Vite SSG（工期翻倍）。
- **状态**：Proposed。

### ADR-002 · Typst 只在构建期渲染，不在正文运行时加载 WASM

- **背景**：`typst.ts` 能在浏览器编译/渲染 Typst，但 Web compiler WASM 解包后 28 MB，renderer 950 KB，另有字体；版本通常滞后 Typst 一个版本；文本层不是文档流。
- **决定**：正文 Typst 全部在构建期编译；运行时 `typst.ts`/`typst-wasm` 只用于可选的“试验场/实时预览”，懒加载，不影响文章首屏。
- **后果**：
  - 首屏无 WASM/字体下载；
  - 构建时间增加，需要缓存；
  - 无法在浏览器里实时改参数重排（除非打开试验场）。
- **备选**：`typst.ts` 运行时（重、慢、版本滞后）、`typst-wasm`（新、需 COOP/COEP）、PDF.js（UX 不符）。
- **状态**：Proposed。

### ADR-003 · Typst 内容采用 flow-first + canvas fallback

- **背景**：Typst SVG 文本不可提取；Typst HTML 语义好但会忽略分页/布局原语；两者都无法同时满足“可访问”和“像素保真”。
- **决定**：
  - 默认 `flow`：Typst HTML 导出，语义 HTML + MathML，适合散文/数学/表格/代码/脚注/简单图；
  - `canvas`：Typst SVG，适合网格/定位/多栏/海报；
  - 提供双目标组件库（`kasi-callout` 等），让 flow 模式也能有设计感；
  - 图形可用 `html.frame` 在 flow 中保留。
- **后果**：
  - 正文可选中、可搜索、可朗读；
  - 复杂版面需要作者显式选 `canvas`，并写 alt/transcript；
  - Typst HTML 是实验特性，需要固定版本与快照测试。
- **备选**：全 SVG（现状痛点）、全 HTML（复杂版面丢失）、运行时 canvas + 文本层（重）。
- **状态**：Proposed。

### ADR-004 · Panorama MVP 用“路由 + View Transitions”，单文档 Panorama 后置

- **背景**：设计稿的 Windows 8 Panorama 是连续横向长卷；但单文档会把多个页面塞进一个 HTML，影响 SEO、深链接、屏幕阅读器顺序与体积。
- **决定**：
  - MVP：一页一节点；`<ClientRouter />` + `transition:persist` 导航 + `transition:animate="slide"` 内容；swipe/键盘触发导航；
  - 首页保留内部横向“架子”作为宽画布；
  - 单文档 Panorama 作为 P2 之后的增强，先用原型验证“连续拖拽”是否必要。
- **后果**：
  - 静态、可访问、可深链接；
  - 视觉上是“滑入滑出”，不是“手指连续拖拽长卷”；
  - 如果作者坚持连续拖拽，需要额外的交互层与回退路由。
- **备选**：单文档 scroll-snap（视觉更像，SEO/可访问性复杂）、纯 CSS 滚动（难以和导航焦点联动）。
- **状态**：Accepted for demo（2026-11-08）。细化后的 URL 规则（横滑同级改最后一级、纵滑不变、入口增减级数）直接选择 A；`demo/` 已按此实现。最终生产模型仍可复核。

### ADR-005 · 令牌是唯一来源，同时生成 CSS 与 Typst 主题

- **背景**：设计稿要求 Markdown/Typst 两种后端版面都“美观舒适”；如果 CSS 与 Typst 各写一套颜色/字体，必然漂移。
- **决定**：`tokens.json` 为唯一来源，生成：
  - CSS 自定义属性（明/暗/预设）；
  - Typst 主题文件 `theme.generated.typ`；
  - OG 模板变量；
  - 对比度/体积检查报告。
- **后果**：
  - 换主题/字体/色相一处改，全局生效；
  - 令牌 schema 需要版本化；
  - Typst 组件库必须只消费令牌，不写死颜色。
- **备选**：CSS 与 Typst 各维护一套（必然漂移）、运行时读取 JSON（复杂/慢）。
- **状态**：Proposed。

### ADR-006 · Typst 默认引擎用固定版本 CLI

- **背景**：`typst.ts` Node compiler 快，但版本滞后；`typst-wasm` 新；CLI 官方、稳定、跨平台。
- **决定**：默认 `CliTypstEngine`，固定 Typst 0.15.x，校验 checksum；`NodeTypstEngine`/`WasmTypstEngine` 作为可选适配器；引擎接口不泄漏到内容层。
- **后果**：
  - 构建机需要安装 Typst 二进制；
  - 每次编译约 110–130 ms 启动开销，需要缓存/并行；
  - 升级 Typst 是显式动作，配 fixtures。
- **备选**：Node compiler（快但滞后）、WASM（无原生依赖但新/需 COOP/COEP）、Docker 镜像（重）。
- **状态**：Proposed。

### ADR-007 · canvas 的暗色模式默认用“纸面”，不做颜色重映射

- **背景**：Typst SVG 颜色是字面量；Typst 0.15 移除了旧 class，现有博客的客户端改色脚本失效；颜色重映射容易误伤。
- **决定**：
  - `canvas` 默认 `paper`：保持浅色纸面，页面暗色；像一张放在暗色桌面上的纸；
  - 可选 `dual`：明/暗各编译一份；
  - 不推荐 `recolor`。
- **后果**：
  - 单份产物、保真、可读；
  - 与页面不完全融合；
  - `dual` 会增加构建时间与体积。
- **备选**：`filter: invert()`（色相破坏）、CSS 变量注入（Typst 不支持）、客户端重映射（脆弱）。
- **状态**：Proposed。

### ADR-008 · 部署继续用 GitHub Pages + GitHub Actions

- **背景**：现有站点在 `kasignetos.github.io`，已有 Actions/secrets；Pages 限制 1 GB、10 分钟部署、无自定义响应头。
- **决定**：继续用 GitHub Pages；Actions 构建 + `upload-pages-artifact`/`deploy-pages`；缓存 Typst；监控 10 分钟与 1 GB；不依赖 COOP/COEP。
- **后果**：
  - 迁移成本低；
  - 构建时间/体积是硬约束；
  - 不能用需要自定义头的运行时 WASM 多线程。
- **备选**：Cloudflare Pages（可设头、构建更快）、Netlify（预览好）、Vercel（生态大）。
- **状态**：Proposed。

### ADR-009 · Markdown 为默认写作格式，Typst 为增强

- **背景**：Typst 排版强，但 Web 语义/搜索/可访问性/工具链仍以 Markdown 为默认更稳；设计稿要求“两种后端”，不是“只用 Typst”。
- **决定**：
  - 日常文章默认 Markdown；
  - 数学/排版密集内容用 Typst flow 块；
  - 海报/固定版式用 Typst canvas 块；
  - 整篇 `.typ` 仍支持，但作为高级用法。
- **后果**：
  - 大多数内容零 Typst 成本；
  - 作者需要理解两种模式的边界；
  - 现有全 Typst 文章可逐步迁移。
- **备选**：全 Typst（可访问性/工具链风险）、全 Markdown（放弃 Typst 排版）。
- **状态**：Proposed。

### ADR-010 · 搜索用 Pagefind，不引入运行时搜索服务

- **背景**：静态博客，中文内容，需要离线可构建的索引。
- **决定**：Pagefind 1.6+；中文用 extended release 的分词；只索引 flow HTML + canvas 的 alt/transcript；首次打开搜索才加载索引。
- **后果**：
  - 无服务、无 API key；
  - 索引在构建后生成，需要 CI 步骤；
  - canvas 内容只能搜 alt，不能搜全文。
- **备选**：Orama/Fuse + 自建 JSON（可控但要自己分词/排序）、Algolia（第三方服务）。
- **状态**：Proposed。

---

### ADR-011 · UI 层用零依赖 DOM 运行时（RootWidget / RootCanvas）

- **背景**：需要把五种控件与四种界面原语抽象出来，支持结构化状态、回调注册、图层/位置/约束/溢出；同时不想在最小 demo 里引入 React/Vue 的 hydration 与构建链。
- **决定**：
  - `RootWidget` 作为控件父类：`state` / `appearance` / `on(activity, callback)` / `applySpec` / `toSpec` / `bindState`；
  - `RootCanvas` 作为原语父类：`layers` / `placement` / `constraints` / `overflow` / `variants`；
  - 固定行为由子类 `behavior` + `enforceBehavior()` 写死；外观走 CSS 变量；
  - 控件/画布都是普通 DOM 类，可被任意容器挂载。
- **后果**：小、可移植、无框架依赖；更新是手动 DOM 操作，复杂场景需要增量渲染/复用；正式 Astro 壳可以直接把这些类放进 island。
- **备选**：React/Vue（体积/构建重）、Web Components（封装好但样式/组合成本高）、Lit（仍要构建）。
- **状态**：Accepted for demo（2026-11-08）。

### ADR-012 · Typst 内容块用 HTML target + `html.frame` 内嵌 SVG

- **背景**：需求要求“原生支持 HTML 的成分走 HTML，只支持 SVG 的嵌入 HTML”，并暂时不做 Markdown/Typst 混排。
- **决定**：
  - 自定义 `kasi.typ`，用 `context target()` 分支；
  - `kasi-doc` 输出语义 HTML；`kasi-canvas` 用 `html.frame(block(width: …))` 把网格/图形变成内联 SVG；
  - 构建期编译 `--features html`，提取 `<body>` 与数学 CSS，命名空间化 `loc-N`，包裹成 `content-block--typst`；
  - Markdown 走独立 `content-block--markdown`；两者并列、不混排。
- **后果**：Text/MathML 可选可搜，图形保留 Typst 版面；Typst HTML 仍是实验特性，需固定 0.15.1 与快照测试；`html.frame` 需要显式宽度。
- **备选**：全 SVG（无文本）、全 HTML（复杂版面丢失）、运行时 `typst.ts`（重、版本滞后）。
- **状态**：Accepted for demo（2026-11-08）。

### ADR-013 · 三原语模型 + 根控件拥有根画布

- **背景**：上一版 demo 的全局手势层抢走了 `<a>` 的 click 与正文选区；如果把交互继续放在 document/覆盖层上，会持续与控件/内容争夺指针。
- **决定**：
  - 视觉树只保留三种角色：`RootControl` / `RootContent` / `RootCanvas`；
  - 根是 `PanoramaControl`（控件），它拥有 `ShellCanvas`（根画布）；
  - 手势、路由、页面切换属于根控件；子控件与内容优先，空白画布才启动横滑；
  - 根控件在确认横向拖拽后才 capture，pointerdown 不 capture；
  - 视觉参考 Windows 8，沿用橄榄色与现有字体。
- **后果**：
  - 入口 bar 真实点击、正文选字不换页；
  - 画布空白处仍可横滑；
  - 三原语的容器/内联控件边界需要持续约束，避免退化成普通 DOM。
- **备选**：全局手势覆盖层（会重现当前 bug）、每个画布各自处理手势（根级切换会碎片化）。
- **状态**：Accepted for prototype（2026-11-08）。见 `09-three-primitives.md` 与 `/three/index`。

## 2. 待确认问题

| # | 问题 | 建议默认 | 如果不同，影响 |
|---|---|---|---|
| Q1 | 框架范围：Astro 上的领域框架，还是完全自研 SSG？ | Astro 领域框架 | 自研会让工期翻倍，需重排 P1–P4 |
| Q2 | 导航模型：路由 + View Transitions，还是单文档 Panorama？ | 路由 + View Transitions（MVP） | 单文档会改变路由/SEO/可访问性方案 |
| Q3 | Typst 默认：flow 还是 canvas？ | flow | canvas 默认会牺牲可访问性/搜索 |
| Q4 | 视觉方向：延续橄榄色 `#555500` + 汇文明朝体，还是换新主题？ | 先做橄榄/纸色默认，再换 | 影响令牌、字体、OG、对比度 |
| Q5 | 汇文明朝体的许可证是否允许 Web 子集化/嵌入？ | 需作者确认 | 不允许则换 Noto Serif CJK/LXGW 等 |
| Q6 | 是否需要运行时 Typst 试验场/在线编辑器？ | 暂不做，留接口 | 会增加 WASM/COOP/COEP/体积工作 |
| Q7 | 多语言：en/la 是否要真正维护内容？ | 保留路由，内容回退中文 | 需要翻译/校对成本 |
| Q8 | URL：是否保留 `/posts/<slug>/`，中文 slug 是否转拼音/英文？ | 保留旧路径；新文章用英文 slug | 影响重定向与 SEO |
| Q9 | 部署：继续 `kasignetos.github.io` 用户站，还是自定义域名/项目页？ | 继续用户站 | 影响 `base`、CNAME、Actions |
| Q10 | 移动端优先级：首发就要完整触摸 Panorama，还是先保证可读？ | 首发响应式可读 + 基础 swipe | 完整手势需要更多测试/打磨 |
| Q11 | 浏览器基线：是否接受 Firefox 无滚动驱动动画的降级？ | 接受，JS 回退 | 不接受则要换实现 |
| Q12 | 统计/分析：是否需要隐私友好的访问统计？ | 默认不加 | 加则涉及第三方/CSP/隐私 |
| Q13 | 内容范围：是否只有文章/关于，还是要短记/系列/标签页？ | 先文章/关于/归档/标签 | 影响导航图与时间轴数据 |
| Q14 | 设计稿的“内容1/2/3”是否就是根级页面？ | 是，先放首页/关于/归档 | 影响导航树与标签数量 |

---

## 3. 需要你确认的 5 件事

如果只回答 5 个问题，建议是：

1. **框架范围**：接受“Astro 上的领域框架”，还是坚持完全自研？
2. **Typst 默认**：接受“flow 为默认、canvas 为图形/海报”，还是要求所有 Typst 都像素保真？
3. **导航模型**：接受“路由 + View Transitions”的 MVP，还是首发就要单文档连续 Panorama？
4. **视觉/字体**：是否延续 `#555500` + 汇文明朝体？汇文明朝体的许可证是否允许子集化/Web 嵌入？
5. **部署/URL**：继续 `kasignetos.github.io` 并保留 `/posts/<slug>/`，还是换域名/路径？

确认后，下一步按 `04-plan.md` 的 P0 开始 spike，不需要一次性把整个框架写完。

---

## 4. 默认假设（未确认时按此执行）

- 站点继续部署在 `https://kasignetos.github.io/`，根路径。
- 默认语言 `zh-cn`，`en`/`la` 保留路由，内容可回退。
- 旧文章 URL `/posts/<slug>/` 保留；中文 slug 提供英文别名并做重定向。
- 主题色从 `#555500` 派生；默认浅色纸面 + 暗色。
- 显示字体汇文明朝体；正文 Gentium + 系统中文字体；数学 Libertinus Math；代码 Google Sans Code。
- Typst 0.15.x；flow 默认；canvas 仅图形/海报。
- 不加统计、不加第三方 CDN、不加评论系统。
- 先做 MLP，再补 canvas、完整 i18n、单文档 Panorama。
