# 02 · Typst 网页渲染方案调研

> 状态：调研结论 + 实证测试；最小 demo 见 `../demo/`。
> 测试环境：Typst 0.15.1（Linux x86-64），Node/npm 仅用于查包与解包，未安装运行时依赖。

## 1. 结论先行

1. **不要用 `typst.ts` 作为静态博客正文的主渲染路径。** 它适合在线编辑器、增量预览、动态文档；对静态博客来说，28 MB 的编译器 WASM、字体加载、版本滞后和文本层语义问题都不划算。
2. **正文优先“构建期 HTML”，图形/固定版式用“构建期 SVG”。** 也就是：散文、数学、表格、代码、脚注走 Typst 0.15 的 HTML 导出（语义 HTML + MathML）；海报式、网格/定位/多栏等 HTML 导出不支持的版式走 SVG。
3. **Typst HTML 导出仍是实验特性**，官方明确说不要用于生产。因此必须：固定 Typst 版本、建立快照测试、每个块可单独降级到 SVG、保留 Markdown 作为兜底。
4. **运行时方案只用于可选的“Typst 试验场/实时预览”**，不参与文章首屏；如果未来要做，优先评估 `typst-wasm` 或 `typst.ts`，但不要默认开启。
5. **所有方案都绕不开 CJK 字体体积。** 实测两行中文的 Typst SVG 就有 279 KB；文本型内容用 SVG 在字节、SEO、可访问性上都不合适。

一句话：**Typst 不是 HTML 的替代品；它是一个排版器。静态博客要做的是“让排版器在构建期产出适合 Web 的两种表示”，而不是在浏览器里再跑一遍排版器。**

---

## 2. 问题本质

Typst 的模型是**分页排版（paged layout）**：它知道页面尺寸、边距、分栏、定位、换页，产出的是“每一页的视觉结果”。Web 的模型是**流式排版（flow layout）**：浏览器根据容器宽度、字体、缩放重新断行，产出的是语义 DOM。

两者之间没有无损映射：

- **SVG/PDF/PNG** 是“视觉表示”。Typst 为了保证跨设备一致，SVG 会把字形转成轮廓，文本不能被复制、搜索或屏幕阅读器读取。Typst 官方 [SVG 文档](https://typst.app/docs/reference/svg/)写得很直接：需要可访问文本时，请导出 PDF 或 HTML。
- **HTML** 是“结构表示”。Typst 0.15 的 [HTML 导出](https://typst.app/docs/reference/html/)会输出语义标签、MathML、脚注、参考文献、目录；但它**不输出站点级 CSS**（只带 MathML 的内部样式），并且会忽略大量分页排版原语（`page`、`grid`、`place`、`columns`、`align`、`stack`、`box` 的视觉样式等）。它追求的是“结构正确”，不是“像素一致”。
- **Typst 的“文本层”** 可以由 `typst.ts` 的 canvas 渲染器生成（绝对定位的 HTML 语义层），但那是“在画布上盖一层可选的文字”，不是文档流，SEO 与屏幕阅读器语义仍然有限。

因此，选型不是“哪个库能把 Typst 渲染到网页”，而是“**这篇内容更需要视觉保真，还是更需要 Web 语义**”。

---

## 3. 方案地图

| 方案 | 产物 | 文本可选/SEO | 视觉保真 | 运行时开销 | 版本稳定性 | 适用 |
|---|---|---|---|---|---|---|
| A. 构建期 SVG（Typst CLI） | SVG | ❌ 字形轮廓 | ★★★★★ | 0 | ★★★★★ 官方 | 图形、海报、固定版式 |
| B. 构建期 HTML（Typst CLI） | 语义 HTML + MathML | ✅ | ★★★☆☆ 布局原语丢失 | 0 | ★★☆☆☆ 实验特性 | 散文、数学、表格、代码 |
| C. `typst.ts` 运行时 | Canvas/SVG + 文本层 | ◐ 文本层 | ★★★★★ | 28 MB WASM + 950 KB 渲染器 + 字体 | ★★★☆☆ 跟随 Typst | 在线编辑器、实时预览 |
| D. `typst-wasm` | HTML/SVG/PDF 等 | ✅/◐ 取决于格式 | ★★★☆☆ | WASM + COOP/COEP | ★★☆☆☆ 新项目 | 多运行时/边缘渲染 |
| E. PDF + pdf.js | PDF | ✅ | ★★★★★ | 中 | ★★★★★ | 论文、打印稿 |
| F. PNG | 位图 | ❌ | ★★★☆☆ 固定分辨率 | 低 | ★★★★★ | 缩略图、社交图 |
| G. Markdown + KaTeX/MathJax | HTML | ✅ | ★★★★☆ 数学 | 小 | ★★★★★ | 数学散文 |
| H. `astro-typst` | SVG/HTML | SVG ❌ / HTML ✅ | ★★★★☆ | 0 | ★★★☆☆ | Astro 快速集成 |
| I. `shiroa`/`typst-book` | 整站 HTML | ✅ | ★★★☆☆ | 0 | ★★★☆☆ | Typst 原生书籍 |

> ★ 为主观评级，用于横向比较；具体打分见第 12 节。

---

## 4. 方案 A：构建期 SVG（Typst CLI）

### 4.1 做法

```bash
typst compile \
  --root . \
  --font-path theme/fonts/typst \
  --ignore-system-fonts \
  --format svg \
  content/post/main.typ \
  .cache/typst/post.svg
```

现有博客就是这么做的（`typst/render.sh`），只是把产物放在文章目录，再由客户端 `fetch` 注入。

### 4.2 优点

- 官方、稳定、与 Typst 版本同步；没有第三方版本滞后。
- 视觉结果与 Typst 预览一致，支持全部 Typst 能力（分页、网格、定位、多栏、图形）。
- 构建期完成，浏览器零运行时；GitHub Pages 可直接托管。
- 字体在构建期使用，不需要把 24 MB 字体发给读者（前提是不做文本层）。

### 4.3 缺点

- **文本不可提取**。Typst 官方 [SVG 文档](https://typst.app/docs/reference/svg/)明确说明 SVG 选择字形轮廓，复制/搜索/屏幕阅读器都拿不到文本；需要可访问文本时请导出 PDF 或 HTML。
- **固定断行**。编译宽度决定换行；容器变窄只能整体缩放，字号会跟着变小。
- **体积大**。实测两行中文 SVG 279 KB；现有 C++ 文章 467 KB；`public/typst` 23 MB。
- **暗色模式困难**。颜色是字面量；Typst 0.15 移除了 `typst-text`/`typst-shape` class，现有博客靠 class 改色的脚本会失效。
- **无法做锚点**。标题没有 DOM 锚点，大纲只能近似滚动或另建索引。

### 4.4 适用

图形、示意图、海报式版面、需要精确分页的“印刷品”块。**不适合作为长篇正文的默认表示。**

---

## 5. 方案 B：构建期 HTML（Typst 0.15 实验特性）

### 5.1 做法

```bash
typst compile \
  --root . \
  --features html \
  --format html \
  content/post/main.typ \
  .cache/typst/post.html
```

### 5.2 官方状态

Typst [HTML 文档](https://typst.app/docs/reference/html/)明确写着：HTML 导出“仍在积极开发中，特性还不完整，仅在 feature flag 后可实验，**不要用于生产**”。它输出单个 HTML 文件，不输出站点级 CSS（MathML 的内部样式除外）；片段（fragment）输出还在计划中；[`bundle` 目标](https://typst.app/docs/reference/bundle/)也是实验性的。

Typst 0.15 的[更新日志](https://typst.app/docs/changelog/0.15.0/)包括：数学公式自动导出为 MathML；段落分组修正；`target()` 可在无 feature flag 时使用；HTML/SVG/PDF 默认压缩。

### 5.3 实测保真度

用 Typst 0.15.1 编译一个“厨房水槽”样本，结果如下。

**保留良好：**

- 标题：`<h2 id="loc-1">`、`<h3 id="loc-2">`（实测 Typst 1 级标题输出为 `<h2>`；`<h1>` 留给文档标题）。
- 段落、粗体、强调、链接、有序/无序列表。
- 代码块：`<pre><code data-lang="rust">`，带 Typst 语法高亮的行内颜色。
- 表格：`<table><tr><td>`。
- 图片：`<img>`，但默认是 **data URI**，带 `width`/`height`。
- 图注：`<figure><figcaption>`。
- 脚注：`<sup role="doc-noteref">` + `<section role="doc-endnotes">` + 回链。
- 参考文献：`<section role="doc-bibliography">` + `role="doc-biblioref"`。
- 目录：`<nav role="doc-toc">`。
- 数学：`<math>` + MathML（0.15 起）。
- 链接：`#link("...")[...]` 正常输出 `<a href>`。

> 迁移注意：Typst 源码不是 Markdown。`[文字](url)` 不会变成链接，必须用 `#link("url")[文字]`；`> 引用` 也不会变成 `blockquote`，必须用 `#quote(...)`。从 Markdown/Hugo 迁移时不要直接搬运语法。

**会被忽略/丢弃：**

- `set page(...)`：忽略（HTML 没有页面概念）。
- `grid`、`place`、`columns`、`align`、`stack`：忽略，且**内容可能直接丢失**。
- `rect`：忽略；除非用 `html.frame(...)` 包起来，才会变成内联 SVG。
- `box(fill/inset...)`：只留 `<span style="display: inline-block">`，视觉样式丢失。
- `text(fill: ...)`：颜色丢失。
- `quote`：默认变成带弯引号的 `<p>`，块引用语义丢失（需要自己用 `html.elem("blockquote", ...)`）。
- `html.frame` 之外的图形/装饰：不可见。

**可控点：**

- `html.elem("div", attrs: (class: "kasi-typst"), body)` 可以给整块加作用域 class；这是后续用 CSS 定制的前提。
- `html.frame(body)` 可以把不支持的图形包成内联 SVG，兼顾语义与保真。
- `typst eval 'query(heading).map(it => (level: it.level, body: it.body))' --in file.typ` 可以提取标题层级与文本，用于大纲。
- HTML 导出会在 `<head>` 里放一段数学/MathML 的 `<style>`；嵌入片段时需要提取并去重，否则公式排版会退化。
- 标题 id 是 `loc-1`、`loc-2` 这种位置 ID；多个块各自编译时会在页面内重复，必须按块加前缀。

### 5.4 优点

- 文本可选、可复制、可搜索、可被屏幕阅读器读取；SEO 友好。
- MathML 原生语义；脚注、参考文献、目录都是语义结构。
- 输出小：同一份样本 SVG 97 KB，HTML 2.4 KB（该样本的矩形图在 HTML 中被忽略，因此不是完全等价对比；但文本/数学/表格的体积差距仍成立）。
- 响应式：浏览器按容器重新断行；不需要按宽度编译多份。
- 与 CSS 设计系统天然融合：字体、颜色、间距都由站点控制。

### 5.5 缺点

- 实验特性，行为可能变；官方不建议生产使用。
- 只给结构，不给样式；要自己写 CSS，且无法完全还原 Typst 的视觉。
- 布局原语丢失；复杂版面必须走 SVG 或 `html.frame`。
- 图片默认 data URI，会膨胀 HTML；需要后处理成文件。
- 代码高亮颜色是 Typst 内置主题，和站点主题可能冲突。
- 标题 id、数学 CSS、脚注 id 都需要后处理。

### 5.6 适用

散文、数学、表格、代码、脚注、参考文献、简单图注——也就是博客正文的绝大多数内容。**这是本方案推荐的默认模式。**

---

## 6. 方案 C：`typst.ts` 运行时

### 6.1 它是什么

`typst.ts` 是 Myriad-Dreamin 维护的“[在 JavaScript 世界跑 Typst](https://github.com/Myriad-Dreamin/typst.ts)”的项目，提供 `typst::World` 实现与多种导出器。README 把使用方式分为三类：

1. **Form 1**：服务端渲染 SVG，作为高质量矢量图嵌入 HTML。
2. **Form 2**：服务端预处理成自定义 vector artifact，客户端渲染；适合响应式、增量、主题切换。
3. **Form 3**：完全在客户端编译并操作 canvas；适合在线编辑器。

它还提供 React/Angular 封装、Web compiler WASM、Renderer WASM、Node compiler（N-API）等包。

### 6.2 版本与体积

- npm 最新稳定：[`@myriaddreamin/typst.ts@0.7.0`](https://www.npmjs.com/package/@myriaddreamin/typst.ts)，对应 Typst 0.14.2。
- [`0.8.0-rc3`](https://github.com/Myriad-Dreamin/typst.ts/releases) 已跟进 Typst 0.15.0-rc.1；稳定版尚未跟进 0.15.1。
- 实测包体积：`typst-ts-web-compiler` 的 WASM 解包后 **28 MB**（压缩包 11 MB）；`typst-ts-renderer` 的 WASM **950 KB**；核心库 332 KB。
- 这还不含字体。CJK 字体按 10–30 MB 计。

### 6.3 能力与限制

- **能力**：增量编译、canvas/SVG 渲染、按视口渲染、来源定位、语义层（`renderTextLayer` 注入 `htmlSemantics`）、可做实时预览。
- **限制**：
  - 文本层是绝对定位的 HTML 片段，不是文档流；复制/搜索可能可用，但语义结构、响应式重排、SEO 仍不如原生 HTML。
  - 版本跟随 Typst，但通常滞后一个版本；与最新 Typst 语法/包可能不兼容。
  - 浏览器端需要加载 WASM + 字体，首屏成本高；移动端 CPU/电量不友好。
  - 某些后端依赖 `SharedArrayBuffer`/COOP/COEP；GitHub Pages 不能设置响应头。
- **适合**：在线编辑器、Typst 预览器、需要“改参数即时重排”的交互文档；**不适合**作为静态博客正文的默认渲染。

### 6.4 与 `astro-typst` 的关系

`astro-typst` 是 Astro 集成，基于 `typst.ts` 的 **Node compiler** 在构建期编译，支持 SVG 与 HTML 两种 target（[仓库](https://github.com/OverflowCat/astro-typst)、[npm](https://www.npmjs.com/package/astro-typst)）：

- 支持 Typst 0.13/0.14（README 徽章），peer 依赖 `typst.ts >= 0.6.1-rc2`；最新 `0.12.4`。
- 支持内容集合、frontmatter（`#metadata(...)<frontmatter>`）、本地包/图片、系统字体、字体文件。
- 静态 SVG 路径本质上仍是 Typst SVG：文本是轮廓；README 里的“selectable, clickable text layer”应理解为 HTML target 或浏览器渲染组件的特性，而不是静态 SVG 自带文本层。
- “Responsive SVGs”和“Paged output”在 README 中仍未勾选。

它验证了“Astro + 构建期 Typst”的可行性，但也说明：**要可选文本，最终仍要落到 HTML；要响应式，最终仍要落到 HTML 或按宽度多版本。**

---

## 7. 方案 D：`typst-wasm`

### 7.1 它是什么

`typst-wasm` 是 2026 年出现的新项目（[GitHub](https://github.com/typst-wasm/typst-wasm)，MIT，2026-02 创建，截至调研 43 stars），提供“在尽可能多的 JS 运行时里用 WASM 编译 Typst”的 Promise API：

- 运行时：浏览器、Node、Deno、Bun、Cloudflare Workers。
- 格式：HTML、SVG、PDF、PNG、bundle。
- 后端：JSPI 或 Web Worker。
- 配套 `@typst-wasm/vite-plugin-typst`，把 `.typ?typst=html` 编译成 HTML 模块（目前只支持 HTML 输出）。

### 7.2 限制

- 很新，生态与生产案例少；API 仍可能变化。
- 浏览器 Worker 后端需要 **跨源隔离**（COOP/COEP + `SharedArrayBuffer`）；GitHub Pages 不能设置响应头，只能用 service worker 技巧，脆弱且影响第三方资源。
- Vite 插件目前只输出 HTML。
- 没有 `typst.ts` 那样的文本层/增量预览生态。

### 7.3 适用

边缘/多运行时渲染、Vite 内构建期 HTML、实验性项目。**不建议作为本博客的唯一主路径**；可以作为一个未来可插拔的 `TypstEngine` 适配器。

---

## 8. 方案 E/F：PDF + pdf.js、PNG

- **PDF + pdf.js**：保真、可选文本、可搜索，但阅读器 UX 与博客差异大；移动端体验差；包体大；不适合作为正文。
- **PNG**：实现最简单，但不可选、不可缩放、不可搜索；只适合缩略图、社交分享图。

---

## 9. 方案 G：Markdown + KaTeX/MathJax

这不是“Typst 方案”，但必须放进比较：

- 散文用 Markdown，数学用 KaTeX（快）或 MathJax（保真、可访问性更好）。
- 文本天然可选、可搜索、响应式；构建简单；生态成熟。
- 代价是放弃 Typst 的排版能力与统一源码。

对本博客的意义：**Markdown 应该是默认写作格式；Typst 是“需要排版能力时”的增强，而不是唯一入口。** 这也符合设计稿“两种后端”的要求。

---

## 10. 先例与可借鉴之处

| 项目 | 做法 | 可借鉴 | 不适合照搬 |
|---|---|---|---|
| [`astro-typst`](https://github.com/OverflowCat/astro-typst) | Astro 集成，构建期 SVG/HTML，内容集合、frontmatter、字体 | 构建期编译、frontmatter 约定、HTML target、字体参数 | 静态 SVG 无文本层；Typst 0.15 支持滞后 |
| [`shiroa`](https://github.com/Myriad-Dreamin/shiroa) | 纯 Typst 写在线书，输出 HTML/主题 | HTML 输出的导航/主题组织；Typst 作为唯一源 | 它是“书”，不是“博客 + 框架” |
| [`hexo-renderer-typst`](https://www.npmjs.com/package/hexo-renderer-typst) | Hexo 的 Typst 渲染插件 | 博客集成的边界；渲染器接口 | 依赖 typst.ts，运行时/构建期耦合 |
| `typst-preview` / Tinymist | 增量预览 | 开发期体验；增量/视口渲染 | 需要常驻服务，不是静态产物 |
| `typst-book` | Typst 写书 | 目录/章节组织 | 与博客的信息架构不同 |

共同结论：**“构建期 + 双表示（HTML/SVG）”是静态博客最稳的组合；“运行时渲染”只在需要交互/编辑时才有价值。**

---

## 11. 实证测试记录

### 11.1 环境

- Typst 0.15.1（`/usr/bin/typst`）。
- Linux x86-64；字体使用系统 `Noto Sans CJK SC` 与现有博客的 `Huiwen-mincho`。
- 所有测试为本地单机、冷启动 CLI，不含缓存；不是严格 benchmark。

### 11.2 样本与结果

| 样本 | 内容 | SVG | HTML |
|---|---|---|---|
| `sample.typ` | 中文段落、公式、表格、图注、链接 | 97 KB | 2.4 KB |
| `fonttest.typ` | 两行中文，汇文明朝体 | 279 KB | — |
| `kitchen.typ` | 标题、列表、代码、图片、图注、grid/place/columns、目录、表格 | — | 1.9 KB |
| 现有博客 `title_0` | 空 closure 盒 | 8.7 KB | — |
| 现有博客 C++ | 代码块 + closure 盒 | 467 KB | — |

> 注：`sample.typ` 的 HTML 版本忽略了矩形图，因此 97 KB 对 2.4 KB 不是严格等价的“同一内容”对比；它说明的是“文本型内容”的量级差异。

### 11.3 保真度矩阵

| Typst 特性 | HTML 导出 | SVG 导出 | 建议 |
|---|---|---|---|
| 段落/强调/链接 | ✅ | ✅ 视觉 | HTML |
| 标题 | ✅ `<h2>` + `loc-N` | ✅ 视觉 | HTML（可加锚点） |
| 列表 | ✅ | ✅ | HTML |
| 表格 | ✅ | ✅ | HTML |
| 代码块 | ✅ 行内高亮 | ✅ | HTML（可覆写配色） |
| 图片 | ✅ data URI | ✅ | HTML（后处理成文件） |
| 图注 | ✅ `<figure>` | ✅ | HTML |
| 数学 | ✅ MathML | ✅ 轮廓 | HTML |
| 脚注 | ✅ 语义 + 回链 | ✅ 视觉 | HTML |
| 参考文献 | ✅ 语义 | ✅ 视觉 | HTML |
| 目录 | ✅ `<nav role="doc-toc">` | ✅ 视觉 | HTML |
| `page` | ❌ 忽略 | ✅ | SVG |
| `grid` | ❌ 忽略/丢内容 | ✅ | SVG |
| `place` | ❌ 忽略/丢内容 | ✅ | SVG |
| `columns` | ❌ 忽略/丢内容 | ✅ | SVG |
| `align` | ❌ 忽略 | ✅ | SVG |
| `stack` | ❌ 忽略/丢内容 | ✅ | SVG |
| `rect`/图形 | ❌ 除非 `html.frame` | ✅ | SVG 或 `html.frame` |
| `box` 的 fill/inset | ❌ 样式丢失 | ✅ | 组件化 |
| `text(fill)` | ❌ 颜色丢失 | ✅ | 组件化 |
| `quote` 块语义 | ◐ 默认变 `<p>` | ✅ 视觉 | 组件化 |

### 11.4 编译耗时

- 单次小文档：0.11–0.13 s。
- 连续 10 次：1.29 s（约 129 ms/次）。
- 结论：块级编译可以接受；100 个块约 13 s 串行，配合缓存/并行可压在数秒级。大文档/复杂图会显著更慢，需要缓存与超时。

### 11.5 对现有博客的直接结论

- 现有 `typst-loader.html` 依赖 `typst-text`/`typst-shape` class；Typst 0.15 已移除，升级即失效。
- 现有整篇 SVG 方案在中文内容上体积不可接受（两行 279 KB），且没有文本。
- 现有 `closure` 盒子是 Typst 视觉组件，HTML 导出会丢样式；迁移时必须重写为双目标组件，或继续用 SVG。

---

## 12. 决策矩阵

权重按本项目优先级设定：可访问/SEO 25%、静态托管 20%、视觉保真 20%、运行时 15%、版本稳定 10%、构建复杂度 10%。评分为 1–5。

| 方案 | 静态 | 可访问/SEO | 保真 | 运行时 | 稳定 | 构建 | 加权分 | 结论 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| A. 构建期 SVG | 5 | 1 | 5 | 5 | 5 | 4 | **3.90** | 图形专用 |
| B. 构建期 HTML | 5 | 5 | 3 | 5 | 2 | 4 | **4.20** | 正文默认 |
| C. `typst.ts` 运行时 | 4 | 3 | 5 | 1 | 3 | 3 | 3.30 | 预览/编辑器 |
| D. `typst-wasm` | 4 | 4 | 3 | 2 | 2 | 3 | 3.20 | 实验/边缘 |
| E. PDF.js | 5 | 4 | 5 | 2 | 5 | 5 | 4.30 | 论文阅读 |
| F. PNG | 5 | 1 | 3 | 4 | 5 | 5 | 3.45 | 缩略图 |
| G. Markdown + KaTeX | 5 | 5 | 4 | 4 | 5 | 5 | **4.65** | 散文默认 |

> 加权分只用于排序，不代表精确度量。B 的“稳定”低分是实验特性的代价；G 不是 Typst 方案，但它是“正文默认”的强竞争者。

**推荐组合：G（Markdown 散文）+ B（Typst 流式块）+ A（Typst 图形块）。**

---

## 13. 推荐架构

### 13.1 两种 Typst 模式

| 模式 | 引擎 | 产物 | 默认用于 | 文本 | 视觉 |
|---|---|---|---|---|---|
| `flow` | Typst HTML | 语义 HTML + MathML | 散文、数学、表格、代码、脚注、简单图 | ✅ | 由 CSS/组件库控制 |
| `canvas` | Typst SVG | SVG | 图形、海报、网格/定位/多栏、固定版式 | ❌（需 alt/transcript） | ✅ Typst 原样 |

块级选择：

```yaml
---
blocks:
  - type: markdown
    body: |
      这是一段普通正文。
  - type: typst
    mode: flow
    src: blocks/derivation.typ
  - type: typst
    mode: canvas
    src: blocks/poster.typ
    alt: 一张展示实验流程的排版图
---
```

### 13.2 引擎适配器

不要把手头绑死在某个库上。定义一个最小接口：

```ts
export interface TypstEngine {
  readonly version: string;
  compile(input: TypstInput): Promise<TypstOutput>;
}

export type TypstOutput =
  | { kind: 'html'; html: string; css: string; outline: Heading[]; assets: Asset[] }
  | { kind: 'svg'; svg: string; width: number; height: number; outline: Heading[] };

export interface TypstInput {
  source: string;
  root: string;
  mode: 'flow' | 'canvas';
  tokens: ThemeTokens;
  fonts: string[];
  lang: string;
  measure: number;
  cacheKey: string;
}
```

默认实现：`CliTypstEngine`（spawn 固定版本 `typst`）。可选：`NodeTypstEngine`（`@myriaddreamin/typst-ts-node-compiler`）、`WasmTypstEngine`（`typst-wasm`）。这样即使 `typst.ts` 或 HTML 导出出问题，也能换实现而不改内容层。

### 13.3 双目标 prelude

用 `context target()` 分支，让同一份源码在两种模式下都能工作：

```typ
// kasignetes/prelude.typ（示意）
#let kasi-theme = (
  ink: rgb("#1c1b16"),
  paper: rgb("#f7f4e8"),
  accent: rgb("#6b6b12"),
  font-body: ("Huiwen-mincho", "Gentium"),
  size: 11pt,
)

#let kasi-block(body) = context {
  let t = target()
  set text(font: kasi-theme.font-body, size: kasi-theme.size, lang: "zh", region: "cn")
  if t == "html" {
    html.elem("div", attrs: (class: "kasi-typst"), body)
  } else {
    set page(width: 16cm, height: auto, margin: 0, fill: none)
    body
  }
}
```

### 13.4 双目标组件库

这是迁移现有 `closure`/`sourcecode` 的关键。组件在 HTML 模式输出带 class 的语义元素，在 SVG 模式输出 Typst 视觉块：

```typ
#let kasi-callout(title: none, tone: "note", body) = context {
  if target() == "html" {
    html.elem("aside", attrs: (class: "kasi-callout kasi-callout-" + tone), {
      if title != none { html.elem("p", attrs: (class: "kasi-callout-title"), title) }
      body
    })
  } else {
    block(
      fill: kasi-theme.accent.lighten(90%),
      stroke: kasi-theme.accent,
      inset: 12pt,
      radius: 4pt,
      width: 100%,
      body,
    )
  }
}
```

### 13.5 后处理清单

HTML 模式：

1. 从完整 HTML 中取出 `<body>` 与 `<head>` 里的数学 `<style>`；CSS 去重后注入页面一次。
2. 给所有 `id="loc-N"`、`href="#loc-N"` 加块前缀（如 `b12-loc-1`），避免多块冲突。
3. 给标题加稳定 slug（保留 `loc-N` 作为内部锚点），并生成大纲。
4. 把 data URI 图片抽成文件，重写 `src`；或改用组件库的 `kasi-image` 直接输出站点路径。
5. 包裹 `.kasi-typst` 作用域，重写外链 `rel`，补 `aria`/`lang`。
6. 提取标题、脚注、参考文献、目录，合并到文章级模型。

SVG 模式：

1. 移除固定 `width`/`height`，保留 `viewBox`，设 `width="100%"`/`height="auto"`。
2. 加 `role="img"`、`<title>`、`<desc>`、`aria-label`；可选 transcript。
3. 加 `class="kasi-typst-canvas"`、`focusable="false"`。
4. 按主题生成 `paper` 版本（默认浅色纸面）或 dual 版本（明/暗各一份）。
5. 大文件外链、`loading="lazy"`、`content-visibility`；小文件内联。
6. 可选 SVGO 优化（注意不要破坏 `use`/`symbol` 引用）。

### 13.6 缓存

缓存键至少包含：

```
hash(source + prelude + tokens + font list + typst version + mode + measure + output format)
```

Typst CLI 每次进程启动约 130 ms；缓存命中直接读产物。GitHub Actions 缓存 `.cache/typst` 与 Typst 包缓存 `~/.cache/typst`。

### 13.7 诊断

- 编译失败：输出 Typst 诊断（文件、行、列、消息），映射回文章/块 ID；构建失败，除非显式 `allowTypstErrors`。
- HTML 模式：把“ignored during HTML export”警告升级为框架警告，提示作者改用 `canvas` 或 `html.frame`。
- 源码 lint：检测 `grid(`、`place(`、`columns(`、`stack(` 等，在 `flow` 模式下提示。

---

## 14. 风险与缓解

| 风险 | 概率 | 影响 | 缓解 |
|---|---|---|---|
| Typst HTML 导出行为变化/破坏 | 高 | 高 | 固定 0.15.x；快照测试；逐块 `canvas` 降级；引擎适配器 |
| SVG 文本不可访问/不可搜 | 高 | 高 | 正文默认 HTML；canvas 提供 alt/transcript；搜索索引只收 HTML |
| CJK 字体体积 | 高 | 高 | 子集化；标题专用；系统字体回退；预算 |
| 运行时 WASM 过重 | 中 | 中 | 不做正文运行时；playground 懒加载 |
| GitHub Pages 无自定义头 | 中 | 中 | 不用依赖 COOP/COEP 的 Worker 后端；构建期完成 |
| 多块 ID 冲突 | 高 | 中 | 统一加块前缀 |
| 数学 CSS 丢失 | 高 | 中 | 提取/去重注入 |
| 图片 data URI 膨胀 | 高 | 中 | 抽取成文件 |
| Typst 版本升级 | 中 | 中 | 版本锁定 + fixtures + 升级指南 |
| 第三方集成滞后 | 中 | 中 | 自己的薄适配器；不深度绑定 `astro-typst` |

---

## 15. 如果只能选一个

- **要可访问、可搜索、响应式的正文**：选 B（HTML），接受“实验特性 + 样式自己写”。
- **要像素级 Typst 版面**：选 A（SVG），接受“文本不可选 + 体积大”。
- **要在线编辑/实时重排**：选 C（`typst.ts`），接受“重 + 版本滞后”。
- **要最快落地、最少风险**：选 G（Markdown + KaTeX），Typst 只做图形块。

本方案的选择是：**G 为默认写作格式，B 为 Typst 正文模式，A 为 Typst 图形模式；C/D 只做可选的预览/试验场。**

---

## 16. 参考来源

**Typst 官方**

- [SVG 导出：文本以字形轮廓嵌入，不可提取](https://typst.app/docs/reference/svg/)
- [HTML 导出：实验特性、feature flag、不输出 CSS、单文件](https://typst.app/docs/reference/html/)
- [Bundle 导出目标（实验）](https://typst.app/docs/reference/bundle/)
- [Typst 0.15.0 更新日志：MathML、bundle、SVG class 移除](https://typst.app/docs/changelog/0.15.0/)
- [Typst 0.15.1 更新日志](https://typst.app/docs/changelog/0.15.1/)

**typst.ts**

- [仓库与 README（Form 1/2/3、包列表）](https://github.com/Myriad-Dreamin/typst.ts)
- [Releases（0.7.0 对应 Typst 0.14.2；0.8.0-rc3 对应 0.15.0-rc.1）](https://github.com/Myriad-Dreamin/typst.ts/releases)
- [npm `@myriaddreamin/typst.ts`](https://www.npmjs.com/package/@myriaddreamin/typst.ts)

**astro-typst**

- [仓库与 README（特性、限制、Typst 0.13/0.14）](https://github.com/OverflowCat/astro-typst)
- [npm `astro-typst`](https://www.npmjs.com/package/astro-typst)

**typst-wasm**

- [仓库](https://github.com/typst-wasm/typst-wasm)
- [文档首页](https://typst-wasm.github.io/typst-wasm/)
- [浏览器部署要求（COOP/COEP、SharedArrayBuffer）](https://typst-wasm.github.io/typst-wasm/packages/typst-wasm/deployment/browser-requirements/)

**先例**

- [shiroa：纯 Typst 写在线书](https://github.com/Myriad-Dreamin/shiroa)
- [hexo-renderer-typst](https://www.npmjs.com/package/hexo-renderer-typst)
- [Typst Preview（Tinymist 的增量预览）](https://github.com/Myriad-Dreamin/tinymist)

**Web 平台**

- [Astro Content Collections](https://docs.astro.build/en/guides/content-collections/)
- [Astro View Transitions](https://docs.astro.build/en/guides/view-transitions/)
- [Pagefind 多语言/中文分词](https://pagefind.app/docs/multilingual/)
- [GitHub Pages 限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [GitHub Pages 自定义响应头讨论](https://github.com/orgs/community/discussions/54257)
- [MDN：CSS 滚动驱动动画](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations)
