# 04 · 实施计划

> 状态：计划稿；最小 demo 见 `../demo/`，尚未进入 P1。
> 前置：`01-requirements.md`、`02-typst-research.md`、`03-architecture.md`。
> 估算口径：1 名熟悉 Astro/TypeScript 的开发者；含测试与文档，不含内容翻译与最终视觉设计。

> 2026-11-08 增量：P2 的控件/画布、P4 的 Typst HTML+SVG 内容块已在 `demo/` 做最小实现；见 `07-widgets-canvases.md` 与 `08-content-backends.md`。

## 1. 计划原则

1. **先纵向切片，再横向铺开**：先用一篇真实文章跑通“内容 → 渲染 → 导航 → 部署”，再补组件与边角。
2. **先降风险，再排功能**：Typst HTML 保真度、Panorama 交互、CJK 字体体积、构建时长是四个高风险点，先用 spike 验证。
3. **先 flow 后 canvas**：正文可访问性是第一优先级；canvas 模式在 flow 跑通后补。
4. **先 route-based 后单文档**：Panorama 的“连续拖拽”是增强，不是 MVP 的阻塞项。
5. **每阶段可演示、可验收**：不接受“最后一起联调”。

---

## 2. 里程碑总览

| 阶段 | 目标 | 关键产出 | 估算 |
|---|---|---|---|
| P0 | 决策与降风险 | 5 个 spike 报告 + ADR | 5–7 天 |
| P1 | 框架骨架与内容管线 | `pnpm dev` 可跑；1 篇 Markdown 文章 | 5–7 天 |
| P2 | Panorama 外壳与导航 | 常驻导航、折叠、焦点、横向切换、首页架子 | 7–10 天 |
| P3 | 大纲与时间轴 | 大纲、时间轴、日历、首页手柄 | 5–7 天 |
| P4 | Typst 管线 | flow/canvas、组件库、缓存、诊断、搜索 | 10–15 天 |
| P5 | 主题与资产系统 | 令牌、资产槽位、字体子集、主题检查 | 5–7 天 |
| P6 | 内容迁移、i18n、SEO、部署 | 旧内容迁移、feeds、sitemap、Actions | 7–10 天 |
| P7 | 切换上线 | 生产部署、验证、回滚预案 | 2–3 天 |
| **合计** | | | **46–66 人日** |

- 全职（5 天/周）：约 **9–13 周**。
- 业余（3 天/周）：约 **15–22 周**。
- **最小可上线版本（MLP）**：P0 + P1 + P2（简化）+ P4（仅 flow）+ P6（简化）≈ **25–32 人日**（全职约 5–6.5 周）；canvas、完整主题系统、i18n 可后置。

---

## 3. P0：决策与降风险（5–7 天）

### S1 · Typst flow/canvas 保真度（2 天）

- 准备 10 个 fixture：中文散文、数学、表格、代码、脚注、参考文献、图片、图注、网格图、海报。
- 分别用 `flow`（HTML）与 `canvas`（SVG）编译；记录：
  - 结构是否正确；
  - 哪些元素被忽略；
  - 体积；
  - 文本可选/可搜；
  - 暗色模式表现。
- 产出：`spikes/typst-fidelity.md` + 决策：默认模式、组件库最小集合、降级规则。
- 验收：能明确回答“哪些块必须 canvas”。

### S2 · Panorama 交互原型（2 天）

- 两个原型：
  - A：路由 + View Transitions（`<ClientRouter />` + slide + persist）；
  - B：单文档横向 scroll-snap。
- 测试：触摸滑动、触控板、键盘、浏览器后退、深链接、屏幕阅读器顺序。
- 产出：`spikes/panorama.md` + 决策：MVP 用 A 还是 B。
- 验收：能明确回答“连续拖拽是否必须”。

### S3 · CJK 字体体积（1 天）

- 用 `pyftsubset`/`subset-font` 对汇文明朝体、Gentium 做子集；测 WOFF2 体积与覆盖率。
- 评估“display 专用 + 正文系统字体”与“全量正文子集”的差异。
- 产出：`spikes/fonts.md` + 字体角色/子集策略。
- 验收：单页字体预算 ≤ 300 KB 的可行方案。

### S4 · 构建与部署（1 天）

- 在 GitHub Actions 上装 Typst 0.15.1，编译 10 个块，测冷/热缓存时间。
- 验证 10 分钟部署上限、1 GB 站点上限、Pages artifact。
- 产出：`spikes/build.md` + CI 草案。
- 验收：10 个块冷构建 < 2 分钟；缓存命中后 < 30 秒。

### S5 · 主题令牌生成（1 天）

- 从 `tokens.json` 生成 CSS 变量与 `theme.generated.typ`；做一个导航 + 一个 Typst 块。
- 验证明/暗切换、Typst 颜色/字体同步。
- 产出：`spikes/tokens.md` + 令牌 schema 初稿。
- 验收：改一个色相，导航、正文、Typst 块同时变化。

### P0 出口条件

- 四项高风险（Typst 保真、Panorama、CJK 字体、构建时长）都有明确结论；
- 令牌生成（S5）通过验证；
- `05-decisions.md` 的 ADR 被确认；
- 没有“等实现时再说”的阻塞项。

---

## 4. P1：框架骨架与内容管线（5–7 天）

### 任务

1. **工作区**：pnpm workspace；`apps/blog` + `packages/{core,astro,panorama,typst,cli}`；TypeScript strict；Biome/ESLint + Prettier；Vitest；Playwright。
2. **配置**：`defineKasignetes` schema；`site`/`theme`/`content`/`typst`/`nav`/`deploy` 校验。
3. **内容**：`src/content.config.ts`；`glob()` loaders；文章/页面 schema；slug/日期/语言规范化。
4. **导航图**：从 `nav.ts` + 内容生成 `NavNode` 树；同级/父级/排序；循环/孤儿检测。
5. **Markdown**：remark/rehype；Shiki；标题 slug；脚注；外链；图片；TOC。
6. **基础布局**：HTML 壳、`<head>`、主题令牌 CSS、字体、跳过链接、主题切换、404。
7. **SEO 骨架**：title/description/canonical/OG 基础；sitemap/RSS 占位。
8. **首篇迁移**：选一篇 Markdown 文章（`title_0`）跑通。

### 验收

- `pnpm dev` 可访问首页、关于、文章；
- `pnpm build` 生成静态产物；
- 正文无 JS 可读；
- 标题层级/锚点/外链正确；
- Lighthouse 可访问性 ≥ 95（基线）；
- 单测覆盖 schema/导航/slug。

---

## 5. P2：Panorama 外壳与导航（7–10 天）

### 任务

1. **NavBar**：logo、纹理、同级标签、返回上级、工具按钮；Metro/Sailfish 两种焦点风格。
2. **路由过渡**：`<ClientRouter />`；`transition:persist` 导航；`transition:animate="slide"` 内容；方向感知。
3. **手势**：横向 swipe 阈值触发 `navigate()`；键盘 `Alt+←/→`；边缘提示。
4. **折叠**：文章页下滑折叠、上滑/点击展开；`aria-expanded`；焦点管理。
5. **首页**：半透明面板、卡片、内部横向架子、边缘渐隐。
6. **响应式**：桌面/平板/手机；移动菜单/sheet。
7. **动效**：motion tokens；reduced motion。
8. **测试**：E2E 导航/后退/深链接；视觉截图。

### 验收

- 同级切换可用按钮、键盘、触摸完成；
- 导航在横向/纵向滚动时保持位置；
- 折叠后可唤起，焦点不丢失；
- 浏览器前进/后退/深链接正确；
- 无 CLS；移动端无横向溢出陷阱；
- reduced motion 下无动画。

---

## 6. P3：大纲与时间轴（5–7 天）

### 任务

1. **Outline**：标题层级、缩进、当前项、点击跳转、焦点管理。
2. **退场**：时间轴 sentinel → 侧栏折叠；保留目录按钮。
3. **TimeAxis**：横向/纵向；拖动、键盘、ARIA slider；预览。
4. **Calendar**：dialog、月网格、键盘、焦点陷阱、禁用无文章日期。
5. **首页纵向手柄**：拖动预览、释放定位。
6. **渐进展开**：进入视口从简到全；CSS scroll-driven + JS 回退。
7. **测试**：拖拽/键盘/日历/移动端；axe。

### 验收

- 时间轴可拖动定位文章，点击日期打开日历并跳转；
- 大纲随滚动高亮，接近时间轴时退场；
- 键盘可完成全部操作；
- 触摸拖动不触发页面滚动；
- 屏幕阅读器可理解 slider/日历。

---

## 7. P4：Typst 管线（10–15 天）

### 任务

1. **Engine**：`CliTypstEngine`；版本安装脚本；`--root`/字体/格式/超时；诊断解析。
2. **Prelude**：令牌生成；`context target()`；flow/canvas 分支；语言/栏宽。
3. **Flow**：HTML 编译；提取 body/CSS；ID 命名空间；标题 slug；脚注/参考文献；图片 data URI 抽取。
4. **Canvas**：SVG 编译；尺寸/`viewBox`；title/desc/aria；paper/dual 暗色策略。
5. **组件库**：`kasi-callout`、`kasi-figure`、`kasi-image`、`kasi-quote`、`kasi-code`、`kasi-table`、`kasi-badge`；迁移 `closure`/`sourcecode`。
6. **块渲染器**：Markdown 的 `typst` 围栏块；frontmatter `blocks`；整篇 `.typ`。
7. **大纲/搜索**：flow 标题；canvas alt/transcript；Pagefind 索引。
8. **缓存**：键/存储/失效；CI 缓存。
9. **诊断**：错误映射；忽略警告升级；lint。
10. **测试**：10+ fixtures；快照；CJK；数学；表格；脚注；暗色；性能。

### 验收

- 一篇真实文章的 Typst 块在构建期渲染；
- flow 文本可选中、可搜索、可朗读；
- canvas 有 alt/title，页面无重复 ID；
- 数学 MathML 正常；
- 缓存命中后构建显著加速；
- Typst 编译失败有清晰诊断，不产生半成品；
- 10 个块冷构建 < 30 秒（本地）。

---

## 8. P5：主题与资产系统（5–7 天）

### 任务

1. **令牌**：schema、OKLCH、明/暗、预设（kasignetes/metro/eink）。
2. **生成**：CSS 变量、Typst 主题文件、OG 模板变量。
3. **资产槽位**：logo、logo-mark、texture、background、favicon、icons、fonts、og。
4. **纹理**：CSS mask、主题色、渐隐、侧栏延伸、回退。
5. **图标**：内置集合 + 覆盖机制 + 控件组件。
6. **字体**：角色、WOFF2 子集、Typst TTF、许可证清单。
7. **Theme doctor**：缺失资产、对比度、字体体积、许可证字段、图标 viewBox。
8. **文档**：主题指南 + 示例。

### 验收

- 改一个色相/字体/logo，导航、正文、Typst 块同步变化；
- 明/暗/自动无 FOUC；
- 对比度检查通过；
- 单页字体 ≤ 300 KB；
- 缺失资产有明确报错；
- 三个预设可切换。

---

## 9. P6：内容迁移、i18n、SEO、部署（7–10 天）

### 任务

1. **迁移**：2 篇文章 + About + 首页；frontmatter 映射；Typst 模板改造。
2. **URL**：保留 `/posts/<slug>/`；旧链接 meta-refresh；404。
3. **i18n**：zh-cn/en/la 路由；语言切换；`hreflang`；回退。
4. **SEO**：canonical、OG、JSON-LD、sitemap、RSS/Atom、robots。
5. **搜索**：Pagefind；中文分词；UI。
6. **部署**：GitHub Actions；缓存；artifact；Pages；预览。
7. **测试**：链接、HTML、Lighthouse、视觉回归、跨浏览器。
8. **文档**：迁移报告、部署指南、回滚。

### 验收

- 旧 URL 全部可用或重定向；
- 三种语言路由可访问；
- feeds/sitemap 校验通过；
- 搜索中文可用；
- Actions 构建 < 10 分钟；
- Lighthouse 性能 ≥ 90、可访问性/SEO ≥ 95；
- 移动端通过。

---

## 10. P7：切换上线（2–3 天）

### 任务

1. 冻结旧站内容；
2. 生产构建与部署；
3. 逐页验证（首页/关于/文章/标签/404/feed）；
4. 监控 404/带宽/构建；
5. 回滚演练；
6. 更新 README/文档。

### 验收

- 生产 URL 与旧站一致或重定向；
- 无 console 错误；
- 搜索/主题/时间轴可用；
- 回滚步骤可在 10 分钟内完成；
- 作者确认。

---

## 11. 首个垂直切片（2 周）

目标：用一篇真实文章跑通端到端，不追求完整框架。

| 天 | 任务 | 产出 |
|---|---|---|
| 1–2 | 脚手架、令牌、基础布局 | `pnpm dev` 可跑 |
| 3–4 | 导航 + 一个文章路由 + View Transition | 可横向切换 |
| 5–6 | Markdown 文章 + 大纲 | 文章可读、目录可用 |
| 7–8 | Typst flow 块 + prelude | Typst 内容可读、可选中 |
| 9–10 | 时间轴静态版 + 样式 | 文末索引可见 |
| 11–12 | 构建、预览部署、测试 | 预览 URL + 报告 |

**切片验收：**

- 一篇真实文章（含 Markdown + 一个 Typst flow 块）可访问；
- 导航、目录、时间轴可用；
- 正文无 JS 可读；
- 移动端可用；
- 构建 < 3 分钟；
- 截图与设计稿布局对齐。

---

## 12. 工作分解（按包）

| 包 | P1 | P2 | P3 | P4 | P5 | P6 |
|---|---|---|---|---|---|---|
| `core` | 配置/schema/导航/令牌 | 路由辅助 | 时间轴数据 | 文档模型 | 令牌生成 | URL/redirect |
| `astro` | loader/integration | View Transitions | — | Typst 插件/缓存 | 资产管线 | feeds/sitemap |
| `panorama` | 基础布局 | 导航/首页/响应式 | 大纲/时间轴/日历 | 块样式 | 控件/图标/纹理 | 移动端打磨 |
| `typst` | — | — | — | 引擎/prelude/后处理/组件库 | 字体/Typst 主题 | 迁移适配 |
| `cli` | 脚手架 | — | — | 诊断 | theme doctor | migrate |
| `apps/blog` | 内容/页面 | 首页 | 文章页 | Typst 内容 | 主题资产 | 迁移/i18n |

---

## 13. 测试计划

| 阶段 | 门禁 |
|---|---|
| 本地提交 | 类型检查、lint、单测 |
| PR | 单测 + 集成 + E2E 冒烟 + 视觉快照 |
| 合并前 | axe、Lighthouse、链接检查、HTML 校验 |
| 发布前 | 全量 E2E、跨浏览器、移动端、构建预算 |
| 上线后 | 404 监控、构建时长、带宽 |

**关键用例：**

- 导航：按钮/键盘/触摸/后退/深链接；
- 折叠：下滑/上滑/点击/Esc/焦点恢复；
- 时间轴：拖动/键盘/日历/禁用日期/触摸；
- 大纲：滚动高亮/跳转/折叠/抽屉；
- Typst：flow/canvas/CJK/数学/表格/脚注/失败降级；
- 主题：明/暗/自动/预设/缺失资产；
- i18n：语言切换/回退/`hreflang`；
- 性能：首屏/字体/图片/JS 预算。

---

## 14. 迁移与切换

### 14.1 迁移清单

- [ ] 盘点旧站 URL、内容、图片、字体、feed、sitemap。
- [ ] 映射 frontmatter（TOML → YAML）。
- [ ] 迁移 2 篇文章；`main.typ` 保留，套新 prelude。
- [ ] `closure` → `kasi-callout`；`sourcecode` → `kasi-code`。
- [ ] 字体许可证确认；子集化；Typst 字体目录。
- [ ] 旧 URL 重定向/保留；404。
- [ ] GitHub Actions/secrets/仓库确认。
- [ ] 预览环境验证。
- [ ] 生产切换；回滚 tag。

### 14.2 URL 映射示例

| 旧 | 新 | 处理 |
|---|---|---|
| `/` | `/` | 保留 |
| `/about/` | `/about/` | 保留 |
| `/posts/title_0/` | `/posts/title_0/` | 保留 |
| `/posts/我的第一个现代 C++ 实践/` | `/posts/my-first-modern-cpp/` | 301/meta-refresh |
| `/tags/funny/` | `/tags/funny/` | 保留 |
| `/index.xml` | `/rss.xml` | meta-refresh 或保留别名 |

### 14.3 回滚

- 保留旧 Hugo 仓库与最新 tag；
- Pages 部署保留上一版 artifact；
- DNS/自定义域名不改或可快速切回；
- 回滚步骤写入 `docs/deploy.md`。

---

## 15. 风险登记

| 风险 | 概率 | 影响 | 缓解 | 负责人 |
|---|---|---|---|---|
| Typst HTML 导出行为变化 | 高 | 高 | 固定 0.15.x；快照；canvas 降级；适配器 | 前端/构建 |
| flow 模式丢布局/内容 | 高 | 中 | lint + 警告；组件库；canvas | Typst 管线 |
| SVG 文本不可访问 | 高 | 高 | flow 默认；alt/transcript；搜索只收 HTML | 内容/前端 |
| CJK 字体体积 | 高 | 高 | 子集；display 专用；预算 | 设计/构建 |
| Panorama 可访问性/复杂度 | 高 | 高 | route-based MVP；键盘；原型 | 前端 |
| 构建超 10 分钟 | 中 | 高 | 缓存；并行；预编译；监控 | 构建 |
| Pages 体积/带宽 | 中 | 中 | 优化；外链 SVG；字体子集 | 构建 |
| 字体许可证 | 中 | 高 | 审计；替代字体；署名 | 作者 |
| 设计歧义（导航模型） | 高 | 中 | 原型；ADR；确认 | 作者/前端 |
| 第三方库滞后/停更 | 中 | 中 | 薄适配器；pin；fork 预案 | 前端 |
| Astro 升级破坏 | 低 | 中 | pin；升级指南；测试 | 前端 |
| 暗色 canvas 不融合 | 中 | 低 | paper 默认；dual 可选 | 设计 |
| i18n 内容缺失 | 中 | 低 | 回退；标注；后续翻译 | 作者 |
| 内容迁移遗漏 | 低 | 中 | 清单；链接检查；对比 | 作者 |

---

## 16. 估算与节奏

| 阶段 | 乐观 | 保守 | 说明 |
|---|---:|---:|---|
| P0 | 5 | 7 | spike 可能发现新问题 |
| P1 | 5 | 7 | Astro 7 熟悉度影响 |
| P2 | 7 | 10 | Panorama 交互是不确定性最大处 |
| P3 | 5 | 7 | 时间轴/日历细节多 |
| P4 | 10 | 15 | Typst HTML 后处理是最大工作量 |
| P5 | 5 | 7 | 字体/资产检查 |
| P6 | 7 | 10 | 迁移/i18n/SEO |
| P7 | 2 | 3 | 切换/验证 |
| **合计** | **46** | **66** | 全职 9–13 周；业余 15–22 周 |

**建议节奏：**

- 第 1 周：P0；
- 第 2–3 周：P1 + P2 前半；
- 第 4 周：P2 后半 + P3；
- 第 5–7 周：P4；
- 第 8 周：P5；
- 第 9–10 周：P6 + P7。

如果只有业余时间，按每周 2–3 天计，约 15–22 周；建议先做 MLP（5–6.5 周全职当量），上线后再补 canvas、完整 i18n 和单文档 Panorama。

---

## 17. Definition of Done

### 功能

- [ ] 首页/关于/列表/文章/404；
- [ ] 常驻导航、同级标签、返回上级；
- [ ] 折叠/唤起/焦点；
- [ ] 大纲/时间轴/日历；
- [ ] Markdown + Typst flow/canvas；
- [ ] 主题/资产/明暗；
- [ ] i18n/搜索/feeds/sitemap/OG；
- [ ] 旧 URL 兼容。

### 非功能

- [ ] 正文无 JS 可读；
- [ ] Lighthouse 性能 ≥ 90、可访问性/SEO ≥ 95；
- [ ] LCP < 2.5 s、CLS < 0.1、核心 JS < 50 KB；
- [ ] 单页字体 < 300 KB；
- [ ] 构建 < 10 分钟；
- [ ] 键盘/屏幕阅读器/减弱动效通过；
- [ ] 跨浏览器通过。

### 工程

- [ ] 单测/集成/E2E/视觉/axe/链接/HTML 校验；
- [ ] Typst fixtures 快照；
- [ ] 文档/ADR/迁移报告；
- [ ] CI 绿；
- [ ] 回滚演练。

### 交付

- [ ] 框架包；
- [ ] 博客实例；
- [ ] 主题/资产示例；
- [ ] 文档站点或 `docs/`；
- [ ] 预览与生产 URL；
- [ ] 作者验收。

---

## 18. 交付物清单

1. `packages/{core,astro,panorama,typst,cli}` 源码与测试。
2. `apps/blog` 实例：内容、主题、配置、页面。
3. 设计令牌与默认主题（含占位 logo/图标/纹理）。
4. Typst prelude + 组件库 + fixtures。
5. GitHub Actions 工作流 + 部署/回滚文档。
6. 文档：getting started、config、theme、content、typst、deploy、migration。
7. 迁移报告与 URL 映射表。
8. 预览站点与生产站点。
