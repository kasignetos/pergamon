# 03 · 框架架构设计方案

> 状态：设计稿；最小 demo 见 `../demo/`。
> 前置阅读：`01-requirements.md`（需求）、`02-typst-research.md`（Typst 选型）。
> 工作名：**Kasignetes**（暂定，可改）。包名暂用 `@kasignetes/*`。

## 1. 目标与原则

### 1.1 目标

做一个**面向 Panorama 版式的静态博客框架**，它同时是：

- 一个**可复用框架**：配置、内容模型、主题、Typst 管线、CLI 组成独立包；
- 一个**可运行实例**：本仓库的博客用它构建，内容/资产独立；
- 一个**可定制的设计系统**：logo、图标、字体、背景、纹理、颜色全部是槽位；
- 一个**静态产物**：无服务器、无运行时 Typst、GitHub Pages 可托管。

### 1.2 原则

1. **静态优先**：正文不依赖 JS；交互是渐进增强。
2. **语义优先**：能输出 HTML 就不输出图片；Typst 图形才用 SVG。
3. **令牌驱动**：颜色/字体/间距/动效只有一个来源，同时生成 CSS 与 Typst。
4. **双后端、单版面**：Markdown 与 Typst 共享同一套排版令牌与组件语义。
5. **可降级**：Typst HTML 实验特性出问题时，块级可切到 SVG；框架仍能构建。
6. **可替换**：引擎、渲染器、搜索、部署都是适配器，不深度绑定单一第三方库。
7. **可测试**：交互状态机、Typst 产物、视觉、可访问性都有自动化检查。

---

## 2. 技术选型

### 2.1 底座：Astro 7

选择 Astro，而不是从零写 SSG，理由：

| 需求 | Astro 提供 | 自研成本 |
|---|---|---|
| 内容集合、schema、类型 | Content Layer + `glob()` + Zod | 高 |
| Markdown/MDX 渲染 | 内置 + remark/rehype 生态 | 高 |
| 静态输出 | 默认 SSG | 中 |
| 零 JS 正文 | 默认无 hydration | 低 |
| 局部交互 | Islands + `client:*` | 中 |
| 跨页动画 | `<ClientRouter />` + View Transitions | 高 |
| 图片优化 | `astro:assets` | 高 |
| 多语言 | `i18n` 配置 | 中 |
| Sitemap/RSS | 官方集成 | 低 |
| 部署 | 静态产物，Pages 友好 | 低 |

当前 npm 上 Astro 最新为 7.x（调研时 7.4.7）。本方案按 Astro 7 的 Content Layer API 设计：`src/content.config.ts`、`defineCollection()`、`glob()`、`getCollection()`、`<ClientRouter />`、`transition:animate` / `transition:persist`。参考 [Astro Content Collections](https://docs.astro.build/en/guides/content-collections/) 与 [View Transitions](https://docs.astro.build/en/guides/view-transitions/)。

**备选与不选的理由：**

| 方案 | 优点 | 不选/慎选 |
|---|---|---|
| Hugo（现状） | 快、单二进制 | Go 模板难做 Panorama 交互与设计系统；Typst 集成弱 |
| Eleventy | 简单、灵活 | 组件/岛屿/视图过渡要自己拼；Typst 集成要自己写 |
| SvelteKit static | 交互强 | 默认 hydration 多；内容管线不如 Astro 直接 |
| Nuxt/Next static | 生态大 | 对静态博客偏重；JS 基线高 |
| Vite + 自研 SSG | 完全可控 | 路由/内容/图片/feed/i18n 全部重写，工期翻倍 |
| Astro + 自研框架层 | 兼顾控制力与生态 | **推荐** |

### 2.2 语言与运行时

- TypeScript strict；Node 22 LTS（Astro 7 要求现代 Node）。
- pnpm workspace；锁定版本；CI 用 `pnpm install --frozen-lockfile`。
- 默认不引入 React/Vue/Svelte；交互用 Astro 组件 + 原生 TS 岛。需要复杂状态时再引入 Preact（体积小）。
- CSS：原生 CSS + `@layer` + 自定义属性；不引入 Bootstrap；Tailwind 可选但不作为默认（设计令牌更适合原生 CSS）。

### 2.3 Typst

- 构建期编译；默认引擎为固定版本的 Typst CLI。
- 两种模式：`flow`（HTML）与 `canvas`（SVG）。
- 详见 `02-typst-research.md`。

---

## 3. 总体架构

```mermaid
flowchart LR
  A["content/<br/>*.md / *.mdx / *.typ"] --> B["Content Loader<br/>glob + Zod"]
  B --> C["Normalizer<br/>frontmatter + blocks"]
  C --> D{"Block Router"}
  D -->|markdown| E["Markdown Pipeline<br/>remark/rehype + Shiki"]
  D -->|typst flow| F["Typst Engine<br/>HTML + MathML"]
  D -->|typst canvas| G["Typst Engine<br/>SVG"]
  E --> H["Post-process<br/>IDs / links / assets"]
  F --> H
  G --> H
  H --> I["Document Model<br/>outline / text / assets / timeline"]
  I --> J["Astro Pages + Islands"]
  J --> K["Static Output<br/>HTML / CSS / JS / fonts / SVG"]
  K --> L["GitHub Pages"]
```

数据流的核心是**一个统一的文档模型**：

```ts
interface RenderedDocument {
  meta: ArticleMeta;
  blocks: RenderedBlock[];
  outline: Heading[];
  text: string;          // 供搜索索引使用
  assets: AssetRef[];
  links: LinkRef[];
  timeline: TimelineItem | null;
}

interface RenderedBlock {
  id: string;
  kind: 'markdown' | 'typst-flow' | 'typst-canvas' | 'figure' | 'callout' | 'component';
  html: string;          // 已净化、已重写
  css?: string;          // 块级 CSS（Typst 数学样式等）
  outline?: Heading[];
  assets?: AssetRef[];
  a11y: { role?: string; label?: string; transcript?: string };
}
```

Astro 页面只消费这个模型，不直接接触 Typst CLI 或 Markdown 解析器。

---

## 4. 仓库结构

### 4.1 推荐：pnpm monorepo

```text
kasignetos2/
├─ apps/
│  └─ blog/                      # 博客实例：内容、配置、页面
│     ├─ content/
│     │  ├─ articles/
│     │  ├─ pages/
│     │  └─ data/
│     ├─ theme/                  # 实例主题：tokens + assets
│     ├─ src/
│     │  ├─ content.config.ts
│     │  ├─ pages/
│     │  └─ layouts/
│     ├─ astro.config.ts
│     └─ package.json
├─ packages/
│  ├─ core/                      # 配置、schema、导航图、令牌、文档模型
│  ├─ astro/                     # Astro integration、loaders、Vite 插件
│  ├─ panorama/                  # 设计系统：组件、CSS、交互岛
│  ├─ typst/                     # 引擎、prelude、后处理、缓存
│  └─ cli/                       # create-kasignetes / theme doctor / migrate
├─ docs/
├─ design_templates/
├─ pnpm-workspace.yaml
└─ package.json
```

### 4.2 简化版（如果不想维护 monorepo）

```text
kasignetos2/
├─ framework/                    # 本地包：core + panorama + typst
├─ site/                         # 博客实例
├─ docs/
└─ design_templates/
```

两种都可以。推荐 monorepo，因为“框架/实例”边界清晰，未来可把 `packages/*` 发布到 npm；如果只自用，简化版更省事。

### 4.3 包职责

| 包 | 职责 | 不做什么 |
|---|---|---|
| `@kasignetes/core` | 配置 schema、主题令牌、导航图、文档模型、URL 规则 | 不渲染 HTML，不调 Typst |
| `@kasignetes/astro` | Astro integration、content loader、Vite 插件、路由辅助 | 不实现设计系统 |
| `@kasignetes/panorama` | 布局组件、导航、时间轴、大纲、控件、CSS | 不解析内容 |
| `@kasignetes/typst` | CLI/Node/WASM 引擎、prelude、组件库、后处理、缓存 | 不决定页面布局 |
| `@kasignetes/cli` | 脚手架、主题检查、迁移辅助、构建诊断 | 不参与运行时 |

依赖方向：`apps/blog` → `astro` → `core` / `typst` / `panorama`。`panorama` 不依赖 `typst`；它只消费 `RenderedBlock`。

> 命名说明：站点名是 `kasignetos`，框架工作名是 `Kasignetes`，只差一个字母。如果担心混淆，实施时可统一简写为 `@kasi/*` 或换成中性名；本文暂用 `@kasignetes/*`。

---

## 5. 配置 API

实例通过一个配置文件描述站点、主题、内容、Typst、导航、部署：

```ts
// apps/blog/kasignetes.config.ts
import { defineKasignetes } from '@kasignetes/core';

export default defineKasignetes({
  site: {
    title: 'γραφόμενα κασίγνετου',
    description: 'πάντα τελέσθην',
    url: 'https://kasignetos.github.io',
    base: '/',
    locales: { default: 'zh-cn', supported: ['zh-cn', 'en', 'la'] },
  },
  theme: {
    extends: '@kasignetes/theme-panorama',
    tokens: './theme/tokens.json',
    assets: './theme/assets',
    colorMode: 'auto',
  },
  content: {
    articles: './content/articles',
    pages: './content/pages',
    renderers: ['markdown', 'typst'],
  },
  typst: {
    engine: 'cli',
    version: '0.15.1',
    binary: './tools/typst',
    fonts: './theme/fonts/typst',
    defaultMode: 'flow',
    darkMode: 'paper',           // paper | dual | recolor
    measure: { desktop: 760, mobile: 380 },
    cache: '.cache/typst',
    allowErrors: false,
  },
  nav: './content/nav.ts',
  search: { provider: 'pagefind' },
  deploy: { target: 'github-pages' },
});
```

约束：

- 配置在构建期求值，不进入浏览器。
- 所有路径相对 `apps/blog`，由 core 解析为绝对路径。
- 配置 schema 用 Zod 校验；错误信息带字段路径。
- 主题令牌可以被页面/文章局部覆盖，但必须经过对比度检查。

---

## 6. 内容模型

### 6.1 集合

| 集合 | 用途 | 来源 |
|---|---|---|
| `articles` | 长文 | `content/articles/**/index.{md,mdx}` |
| `pages` | 首页、关于、归档、404 文案 | `content/pages/*.{md,mdx}` |
| `notes` | 短记/碎片（可选） | `content/notes/*.md` |
| `data` | 导航、社交链接、站点元数据 | `content/data/*.{json,yaml,ts}` |

### 6.2 文章 frontmatter

```yaml
---
title: 我的第一个现代 C++ 实践
date: 2025-12-03T16:43:56+08:00
updated: 2026-01-10
lang: zh-cn
slug: my-first-modern-cpp
summary: 一次 C++23 模块与 chrono 的练习。
tags: [cpp, chrono]
series: cpp-notes
cover: ./cover.png
draft: false
format: mixed            # markdown | typst | mixed
typst:
  src: main.typ
  mode: flow             # flow | canvas
toc: { depth: 3 }
timeline: { show: true }
layout:
  measure: normal        # narrow | normal | wide | full
  tone: paper
theme:
  accent: "#6b6b12"
blocks:
  - type: markdown
    body: |
      如题。
  - type: typst
    mode: flow
    src: blocks/chrono.typ
  - type: typst
    mode: canvas
    src: blocks/poster.typ
    alt: 一张展示 C++ chrono 时间线的排版图
---
```

### 6.3 块类型

| 类型 | 字段 | 渲染 |
|---|---|---|
| `markdown` | `body` 或文件 | remark/rehype |
| `typst` | `src`/`code`、`mode`、`width`、`alt`、`title`、`caption`、`layout` | Typst 引擎 |
| `figure` | `src`、`alt`、`caption`、`credit` | Astro 图片 + `<figure>` |
| `callout` | `tone`、`title`、`body` | 设计系统组件 |
| `component` | `name`、`props` | 组件注册表 |

### 6.4 兼容现有 Hugo 内容

现有文章是 `index.md` frontmatter + `main.typ`。迁移时保留这个形状：

```text
content/articles/my-first-modern-cpp/
├─ index.md          # frontmatter + 可选 Markdown 正文
├─ main.typ          # format: typst / mixed 时使用
├─ cover.png
└─ blocks/           # 可选的 Typst 片段
```

`index.md` 的 frontmatter 映射：

| Hugo | 新模型 |
|---|---|
| `title` | `title` |
| `date` | `date` |
| `draft` | `draft` |
| `tags` | `tags` |
| `typst_source` | `typst.src` |
| `+++` TOML | 统一为 YAML（迁移脚本转换） |

### 6.5 文档模型与大纲

- Markdown：`rehype-slug` 生成稳定 id；遍历 `h1..h6` 得大纲。
- Typst flow：解析 HTML 的 `h2..h6`，保留 `loc-N` 作为内部锚点，另加 slug；级别按“文章标题是 h1”校准。
- Typst canvas：默认没有大纲；要求作者在 frontmatter 提供 `toc` 条目，或改用 flow。
- 大纲是 `{ id, depth, text, href }[]`，供侧栏、锚点、搜索摘要复用。

---

## 7. 导航与路由

### 7.1 导航图

导航不是扁平菜单，而是一棵树：

```ts
type NavNode = {
  id: string;
  kind: 'page' | 'collection' | 'article' | 'external';
  title: LocalizedString;
  href: string;
  parent?: string;
  order: number;
  icon?: IconName;
  children?: NavNode[];
  meta?: { date?: string; tags?: string[]; summary?: LocalizedString };
};
```

派生规则：

- **同级标签** = `siblings(active)`，按 `order` 排序。
- **返回上级** = `parent(active)`。
- **焦点** = 当前路由对应的节点；滚动联动时取“离视口中心最近的节点”。
- **时间轴** = 当前集合按日期排序的节点。

### 7.2 路由

| 路由 | 页面 | 导航层级 |
|---|---|---|
| `/` | 首页 | 根 |
| `/about/` | 关于 | 根 |
| `/archive/` | 归档/索引 | 根 |
| `/posts/` | 文章列表 | 首页的子级（逻辑），保留顶层 URL |
| `/posts/<slug>/` | 文章 | 文章列表的子级 |
| `/tags/<tag>/` | 标签页 | 列表的子级或根级工具页 |
| `/series/<series>/` | 系列页 | 同上 |
| `/en/...`、`/la/...` | 非默认语言 | 同级 |

> URL 是规范地址，导航树是逻辑关系；两者不必完全同构。这样既能保留 `/posts/<slug>/` 的旧链接，又能表达“首页 → 文章列表 → 文章”的纵向关系。

### 7.3 横向导航：MVP 用路由 + View Transitions

推荐 **Model A：一页一节点**：

- 每个同级节点是独立静态页面；
- `<ClientRouter />` 拦截导航；
- 导航栏 `transition:persist`，内容区 `transition:animate="slide"`；
- 左滑/右滑手势在阈值处调用 `navigate()`；键盘 `Alt+←/→` 同理；
- 浏览器前进/后退、深链接、prefetch 都工作；
- 无需把多个页面塞进一个 HTML，SEO/可访问性最好。

> 2026-11-08 细化：URL 规则确定为“横滑只换最后一级、纵滑不变、入口点击增减级数”。这正对应 Model A 的路由树；`demo/` 已按此实现。详细对照见 `06-navigation-models.md`。

**Model B：单文档 Panorama**（把同级页面并排放在一个文档里，滚动切换）视觉上更接近 Windows 8，但会带来：

- 单页 HTML 过大；
- 深链接要用 hash/history 兼容；
- 屏幕阅读器顺序与视觉顺序不一致；
- 重复内容/SEO 处理复杂。

因此：**MVP 用 Model A；Model B 作为 P2 之后的交互增强，先用原型验证“连续拖拽”是否真的必要。** 如果要做，保留独立静态路由作为无 JS/爬虫回退。

### 7.4 首页的内部横向“架子”

设计稿的首页是宽画布。Model A 下，首页可以有一个**内部横向滚动架**（featured/recent cards），与根级页面切换分开：

- 架子使用 `scroll-snap-type: x mandatory`；
- 指针在架子内时，横向拖拽滚动架子；
- 到达架子边缘继续拖拽，才触发根级页面切换；
- 键盘/按钮优先，触摸手势作为增强；
- 桌面显示“继续向右”的边缘提示。

这是对设计稿“宽画布 + 常驻导航”的一个务实解释；如果作者要求整页连续 Panorama，再切到 Model B。

---

## 8. 渲染管线

```mermaid
sequenceDiagram
  participant C as Content
  participant N as Normalizer
  participant R as Renderer
  participant P as Post-process
  participant D as Document
  participant A as Astro

  C->>N: frontmatter + blocks
  N->>N: Zod 校验、slug、日期、语言
  N->>R: 逐块渲染
  R->>R: Markdown / Typst flow / Typst canvas
  R->>P: HTML / SVG + 元数据
  P->>P: ID 命名空间、锚点、图片、CSS、链接
  P->>D: RenderedDocument
  D->>A: 页面/组件消费
  A-->>C: 静态 HTML
```

### 8.1 渲染器接口

```ts
interface BlockRenderer<Input = unknown> {
  type: string;
  render(input: Input, ctx: RenderContext): Promise<RenderedBlock>;
}

interface RenderContext {
  article: ArticleMeta;
  tokens: ThemeTokens;
  typst: TypstEngine;
  assets: AssetPipeline;
  base: string;
  locale: string;
}
```

注册表允许实例覆盖/追加渲染器：

```ts
defineKasignetes({
  renderers: [
    markdownRenderer(),
    typstRenderer({ defaultMode: 'flow' }),
    myCustomRenderer(),
  ],
});
```

### 8.2 后处理

统一在 `RenderedDocument` 之前完成：

- 标题 slug + 锚点链接；
- 外链 `rel="noopener noreferrer"` + 外链图标（可选）；
- 图片 `srcset`/`sizes`/`width`/`height`/`loading`/`decoding`；
- 代码块语言 class、复制按钮（可选，渐进增强）；
- 脚注/参考文献回链；
- `lang`/`dir` 属性；
- HTML 净化（仅对不可信内容）；
- 搜索文本提取。

---

## 9. Typst 子系统

### 9.1 模块

```text
packages/typst/
├─ src/
│  ├─ engine/
│  │  ├─ cli.ts            # 默认
│  │  ├─ node.ts           # 可选
│  │  └─ wasm.ts           # 实验
│  ├─ prelude/
│  │  ├─ prelude.typ
│  │  └─ components.typ
│  ├─ postprocess/
│  │  ├─ html.ts
│  │  ├─ svg.ts
│  │  └─ ids.ts
│  ├─ cache.ts
│  └─ diagnostics.ts
└─ test/fixtures/
```

### 9.2 引擎

- `CliTypstEngine`：spawn 固定版本二进制；参数 `--root`、`--font-path`、`--ignore-system-fonts`、`--features html`、`--format html|svg`；超时/重试；诊断解析。
- `NodeTypstEngine`：`@myriaddreamin/typst-ts-node-compiler`，减少进程启动；需锁定与 Typst 对应的版本。
- `WasmTypstEngine`：`typst-wasm`，用于无原生二进制的环境；实验。
- 选择顺序：CLI（默认）→ Node（构建机可装）→ WASM（受限环境）。

### 9.3 双目标 prelude

- 由主题令牌生成 `theme.generated.typ`：颜色、字体、字号、行距、栏宽、语言。
- `prelude.typ` 用 `context target()` 分支：
  - `html`：设置文本/段落，不设 `page`；用 `html.elem` 包作用域；用 `html.frame` 包图形。
  - `svg`：设置 `page(width, height: auto, margin: 0, fill: none)`；用 Typst 视觉原语。
- 作者不写任何模板代码；块默认套 prelude。

### 9.4 组件库

`components.typ` 提供双目标组件，保证“两种后端版面都好看”：

| 组件 | flow（HTML） | canvas（SVG） |
|---|---|---|
| `kasi-callout` | `<aside class="kasi-callout">` + CSS | `block(fill/stroke/inset/radius)` |
| `kasi-card` | `<div class="kasi-card">` | 同左的视觉块 |
| `kasi-figure` | `<figure>` + `<figcaption>`；图形用 `html.frame` | `figure()` |
| `kasi-image` | `<img src="/assets/...">` | `image()` |
| `kasi-quote` | `<blockquote>` | `quote(block: true)` |
| `kasi-code` | `<pre><code>` + 站点高亮 class | `raw()` |
| `kasi-table` | `<table>` + 站点 class | `table()` |
| `kasi-badge` | `<span class="kasi-badge">` | `box()` |
| `kasi-columns` | 仅 canvas（HTML 不支持） | `columns()` |

迁移现有 `closure` → `kasi-callout`，`sourcecode` → `kasi-code`。

### 9.5 模式选择

- 默认 `flow`。
- `canvas` 用于：`grid`、`place`、`columns`、`stack`、自定义海报、需要精确分页的文档。
- `auto`（可选）：源码 lint 检测到不支持的原语时，构建警告并建议 `canvas`；不自动切换，避免意外改变语义。
- 整篇 Typst：`flow` 优先；如果需要分页/海报，`canvas` + paged reader 或 PDF 下载。

### 9.6 后处理

**HTML：**

1. 提取 `<body>`；提取 `<head>` 的数学 `<style>`，按 hash 去重，注入页面一次。
2. 命名空间：`loc-N` → `<blockId>-loc-N`；同步 `href="#loc-N"`。
3. 标题：加 slug id，保留 loc id；提取大纲。
4. 图片：把 `data:` URI 抽成文件（哈希命名），重写 `src`；或组件库直接输出站点路径。
5. 链接：外链加 `rel`；内链加 `base`；脚注/参考文献保留 role。
6. 包裹 `.kasi-typst`；补 `lang`；可选加 `data-typst-block`。

**SVG：**

1. 移除固定 `width`/`height`，保留 `viewBox`，设 `width="100%"`、`height="auto"`。
2. 加 `role="img"`、`<title>`、`<desc>`、`aria-label`、`focusable="false"`。
3. 加 `class="kasi-typst-canvas"`。
4. 主题：默认 `paper`（浅色纸面）；可选 `dual`（明/暗两份）或 `recolor`（后处理颜色映射，不推荐）。
5. 大文件外链 + `loading="lazy"`；小文件内联。
6. 可选 SVGO；先跑快照测试，确认 `use`/`symbol` 未被破坏。

### 9.7 缓存

- 键：`hash(source + prelude + tokens + fonts + typstVersion + mode + measure + format)`。
- 存储：`.cache/typst/<key>.<ext>` + 元数据 JSON。
- CI：`actions/cache` 缓存 `.cache/typst` 与 `~/.cache/typst`。
- 失效：主题令牌/字体/预置变更时整体失效；单块源码变更只失效该块。

### 9.8 诊断

- 编译错误：文件/行/列/消息，映射到块 ID；默认构建失败。
- HTML 忽略警告：升级为框架警告，提示 `canvas` 或 `html.frame`。
- 超时：单块 30 s，整篇 120 s；可配置。
- 源 lint：不支持的布局原语、缺失字体、缺失图片、循环 import。

### 9.9 可访问性

- flow：语义 HTML、MathML、脚注、参考文献；标题层级；`lang`。
- canvas：必须有 `alt`；建议 `transcript`；`role="img"`；不要把整篇文章做成 canvas。
- 搜索：只索引 flow 文本 + canvas 的 alt/transcript。
- 打印：flow 直接打印；canvas 提供 PDF/高分辨率下载。

### 9.10 暗色模式

| 策略 | 做法 | 优点 | 缺点 |
|---|---|---|---|
| `paper`（默认） | canvas 保持浅色纸面，页面暗色 | 保真、单份产物、可读 | 与页面不完全融合 |
| `dual` | 明/暗各编译一份 | 融合 | 构建/体积翻倍 |
| `recolor` | 后处理映射颜色 | 单份产物 | 脆弱，易误伤；不推荐 |

flow 模式天然继承 CSS 变量，无需特殊处理。

---

## 10. 主题与资产系统

### 10.1 令牌

```ts
interface ThemeTokens {
  color: {
    hue: number;              // 主题色相
    paper: string;            // 页面底色
    surface: { base: string; raised: string; overlay: string };
    ink: { primary: string; secondary: string; muted: string };
    accent: { base: string; soft: string; strong: string };
    line: string;
    focus: string;
  };
  typography: {
    display: FontRole;
    body: FontRole;
    mono: FontRole;
    math: FontRole;
    scale: number[];          // 字号阶梯
    leading: { tight: number; normal: number; loose: number };
  };
  space: number[];
  radius: { sm: number; md: number; lg: number; pill: number };
  border: { thin: number; thick: number };
  motion: { fast: number; base: number; slow: number; easing: string };
  texture: { src: string; opacity: number; scale: number; repeat: string; tint: 'accent' | 'ink' };
}
```

约束：

- 颜色用 OKLCH 生成；提供对比度检查（正文 4.5:1、大字 3:1、焦点 3:1）。
- 字体角色包含 `family`、`weights`、`fallback`、`web`（woff2）、`typst`（ttf/otf）、`license`。
- 所有尺寸用 `rem`/`px` 令牌，不写魔法数。

### 10.2 资产槽位

```text
apps/blog/theme/
├─ tokens.json
├─ assets/
│  ├─ logo.svg               # 主 logo（可含主题色）
│  ├─ logo-mark.svg          # 单色 mark，用于纹理/favicon
│  ├─ texture.svg            # 单色纹理，CSS mask 用
│  ├─ background.svg         # 页面背景（可选）
│  ├─ favicon.svg
│  ├─ og-template.svg        # OG 模板（可选）
│  └─ icons/                 # 覆盖内置图标
├─ fonts/
│  ├─ web/                   # woff2（子集）
│  └─ typst/                 # ttf/otf（构建期）
└─ manifest.json             # 资产清单 + 许可证 + 署名
```

`manifest.json` 记录每个资产的来源、许可证、作者、是否允许修改/子集化；`theme doctor` 检查缺失与不合规。

### 10.3 令牌生成

```text
tokens.json
  ├─> CSS 变量（:root / [data-theme="dark"]）
  ├─> Typst 主题文件（theme.generated.typ）
  ├─> OG 模板变量
  └─> 主题检查报告（对比度、字体、资产）
```

CSS 变量命名：`--kasi-color-accent`、`--kasi-font-body`、`--kasi-space-4`、`--kasi-radius-md`、`--kasi-motion-base`。

### 10.4 预设

| 预设 | 气质 | 用途 |
|---|---|---|
| `kasignetes`（默认） | 橄榄/纸色/墨色，衬线正文 | 现有博客的延续 |
| `metro` | 钴蓝/白/高对比 | Windows 8 参考 |
| `eink` | 黑白/低饱和 | 阅读/打印 |

预设只是令牌文件，不是组件分支。

### 10.5 纹理

- 单色 SVG → CSS `mask-image`；背景色 = `var(--kasi-color-accent)`；`opacity`/`mask-size`/`mask-position` 由令牌控制。
- 导航右侧的 MS Office 风格：纹理定位在右侧，`mask-image: linear-gradient(...)` 渐隐。
- 侧栏底纹：同一纹理，纵向延伸；接近时间轴时 `opacity` 过渡到 0。
- 回退：不支持 `mask-image` 时用 `background-image` + `opacity` 伪元素。

### 10.6 图标

- 内置一套最小 Metro 风格图标：导航、返回、搜索、日历、主题、关闭、外链、复制、箭头。
- 24 px 网格，1.5–2 px 描边，`currentColor`。
- 实例可通过 `theme/assets/icons/<name>.svg` 覆盖；组件按名字取。
- 控件（按钮/开关/滑块/复选框/汉堡）是独立可访问组件，不是图标。

### 10.7 字体

- Web：WOFF2 子集；`font-display: swap`；只 preload 正文字体；CJK 用 `unicode-range` 分片或按页子集。
- Typst：TTF/OTF；`--font-path` + `--ignore-system-fonts`；字体名与 Web 一致。
- 角色：display（标题/导航）、body（正文）、mono（代码）、math（数学）。
- 现有汇文明朝体 24 MB：建议只做 display，子集到实际用字；正文用 Gentium + 系统中文字体，或换更小的开源 CJK 字体。**需确认许可证与子集化权限。**

---

## 11. 交互设计

### 11.1 状态机

| 状态 | 触发 | 结果 |
|---|---|---|
| `browse` | 首页/列表 | 导航展开、架子可横向滚 |
| `read` | 文章页 | 导航可折叠、正文纵向滚 |
| `nav.expanded` | 默认/上滑/点击 | 导航完整显示 |
| `nav.collapsed` | 下滑超过阈值 | 导航收起，保留把手 |
| `timeline.idle` | 默认 | 时间轴静态 |
| `timeline.scrubbing` | 拖动手柄 | 预览文章，暂停跳转 |
| `timeline.calendar` | 点击日期 | 日历弹窗 |
| `outline.expanded` | 默认 | 侧栏可见 |
| `outline.collapsed` | 接近时间轴 | 侧栏淡出，保留切换按钮 |

用一个小型 FSM（TypeScript）管理，事件来自滚动、指针、键盘、路由；每个状态有对应的 `data-*` 属性，CSS 负责表现。

### 11.2 导航栏

- 结构：logo + 同级标签 + 返回上级 + 工具按钮（搜索/主题/菜单）。
- 焦点：字重/颜色/下划线/图标填充；变量字体用 `font-variation-settings`，否则用颜色+字重。
- 焦点联动：路由切换时用 View Transition 类/伪元素过渡标签的字重/颜色；首页架子滚动时用 scroll-driven + JS 回退计算最近卡片，映射到标签；不要在 scroll 事件里直接改布局。连续“焦点随窗口位置渐变”的完整效果需要 Model B；MVP 用路由切换 + 架子内联动近似。
- 折叠：`position: sticky`；`transform: translateY(calc(-100% + 12px))`；把手可见；`aria-expanded`。
- 纹理：右侧渐隐；`aria-hidden`。
- 键盘：Tab 顺序 = 视觉顺序；`Alt+←/→` 切同级；`Esc` 折叠/关闭弹窗。
- 移动端：当前标题 + 菜单按钮；标签进 sheet/drawer。

### 11.3 大纲侧栏

- 桌面：sticky 左栏，宽度 `clamp(180px, 18vw, 260px)`；层级缩进；当前项高亮。
- 当前项：IntersectionObserver（`rootMargin: '-20% 0px -70% 0px'`）；回退到滚动计算。
- 退场：时间轴 sentinel 进入视口 → `data-collapsed="true"`；宽度/透明度过渡；保留一个“目录”按钮。
- 底纹退场：侧栏底纹的 `opacity` 与时间轴进入进度绑定（scroll-driven + JS 回退），到 sentinel 时归零。
- 移动端：抽屉/dialog；焦点陷阱；Esc 关闭；打开时锁定背景滚动。
- 可访问性：`<nav aria-label="文章目录">`；当前项 `aria-current="location"`；跳转后焦点移到标题。

### 11.4 时间轴

- 组件：`<TimeAxis orientation="horizontal|vertical" items={...} value={...} onScrub onPick />`。
- 指针：`pointerdown` + `setPointerCapture`；`pointermove` 映射到索引/日期；`pointerup` 提交；`pointercancel` 回滚。
- 键盘：`role="slider"`，`aria-valuemin/max/now/text`；方向键、Home/End、PageUp/PageDown；Enter 打开日历。
- 日历：`<dialog>` + 月网格；方向键移动；Enter 选择；Esc 关闭；焦点返回触发者。
- 渐进展开：进入视口时从“点”变为“点 + 日期 + 标题”；CSS `animation-timeline: view()` 优先，JS 回退（参考 [MDN 滚动驱动动画](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations)）。
- 首页纵向手柄：左侧 scrubber；拖动更新预览卡（标题/日期）；释放后滚动到对应卡片或导航。
- 性能：拖动时用 `requestAnimationFrame` 节流；不要在 `pointermove` 里做布局读取。

### 11.5 首页

- 半透明面板叠加：CSS grid + 负 margin/transform；`z-index` 令牌；`backdrop-filter` 可选（注意性能）。
- 卡片：封面、标题、摘要、日期、标签；`content-visibility: auto`；图片懒加载。
- 纵向时间手柄 + “发布时间”标签 + 当前时间线。
- 边缘提示：右侧渐隐 + 箭头；键盘可聚焦。

### 11.6 移动端

- 根级横向切换保留（swipe），但文章正文只纵向滚。
- 导航折叠为“当前标题 + 菜单”；标签进 sheet。
- 大纲进抽屉；时间轴在文末变为紧凑条，点击展开为底部 sheet。
- 触摸：正文 `touch-action: pan-y`；架子 `pan-x`；避免嵌套横向滚动。
- 安全区：`env(safe-area-inset-*)`。
- 360 px 起可用；200% 缩放不横向溢出。

### 11.7 动效

- 令牌：`fast 120ms`、`base 200ms`、`slow 320ms`；缓动 `cubic-bezier(.2,.8,.2,1)`。
- View Transition：横向 slide 320ms；返回反向；`prefers-reduced-motion` 下 fade/none。
- 折叠/展开：transform + opacity；不做高度动画（避免布局抖动）。
- 时间轴：`transform`/`opacity`；不动画 `left/top`。

---

## 12. 响应式与布局

| 断点 | 布局 |
|---|---|
| `< 640px` | 单列；导航紧凑；大纲抽屉；时间轴底部条 |
| `640–900px` | 单列 + 可选侧栏；标签可横向滚 |
| `900–1200px` | 双列（大纲 + 正文）；首页架子 |
| `> 1200px` | 双列 + 更宽留白；导航完整 |

- 流式字号：`clamp()`。
- 容器查询：卡片/内容块按容器宽度调整，而不是只看视口。
- 网格：`grid-template-columns: minmax(0, 1fr) minmax(0, 46rem) minmax(0, 1fr)` 之类；避免 `1fr` 撑破。
- 横向滚动容器：`overscroll-behavior-x: contain`；`scrollbar-gutter: stable`。
- 打印：隐藏导航/时间轴/大纲；正文单栏；展开链接 URL。

---

## 13. 可访问性

目标 WCAG 2.2 AA。

- **语义**：`header/nav/main/article/aside/footer`；标题层级；`lang`；跳过链接。
- **导航**：页面导航用链接 + `aria-current="page"`，不要滥用 `role="tab"`；如果做面板切换，才用 tab 语义。
- **焦点**：可见焦点环；折叠导航不能把焦点留在屏幕外；用 `inert` 管理收起区域。
- **键盘**：所有交互可键盘完成；快捷键可发现、可关闭；避免单字符快捷键干扰输入。
- **时间轴**：slider 语义；`aria-valuetext` 用日期；日历 dialog 焦点陷阱。
- **大纲**：当前项 `aria-current="location"`；跳转后焦点移到标题。
- **Typst**：flow 语义；canvas `role="img"` + title/desc + transcript；数学 MathML。
- **动效**：`prefers-reduced-motion`；不自动播放；视差可关。
- **对比度**：令牌检查；焦点 3:1；正文 4.5:1；非文本 3:1。
- **缩放/重排**：200% 不横向滚动；320 px 宽可用。
- **测试**：axe-core + 手动键盘 + 屏幕阅读器 smoke（VoiceOver/NVDA）。

---

## 14. SEO、搜索与 i18n

### 14.1 SEO

- 每页 `title`/`description`/canonical/OG/Twitter。
- `hreflang`（zh-cn/en/la + x-default）。
- `sitemap.xml`、`robots.txt`、RSS/Atom。
- JSON-LD：`BlogPosting`、`WebSite`、`BreadcrumbList`。
- 语义标题；文章标题 h1；Typst flow 标题从 h2 起。
- 旧 URL 用 meta-refresh 重定向（Pages 无服务端重定向）。
- 404 页面带导航与搜索。

### 14.2 搜索

- [Pagefind 1.6+](https://pagefind.app/docs/multilingual/)；中文用 extended release 的分词（`npx pagefind` 默认）。
- 索引：Markdown HTML + Typst flow HTML + canvas 的 alt/transcript。
- UI：`Cmd/Ctrl+K` 打开 modal；键盘导航；主题化；首次打开才加载索引。
- 回退：如果 Pagefind 中文效果不佳，改用 Orama/Fuse + 构建期 JSON 索引。

### 14.3 i18n

- Astro i18n：默认 `zh-cn`，`en`/`la` 加前缀。
- 导航/UI 文案用字典；文章按 `lang` 过滤；缺失翻译回退到默认语言并标注。
- 日期/数字用 `Intl`；Typst 传 `lang`/`region`。
- 语言切换保留当前路径；翻译不存在时给明确提示。
- 字体：拉丁文/中文的行高与字距分开令牌。

---

## 15. 性能

### 15.1 预算

| 指标 | 目标 |
|---|---|
| LCP | < 2.5 s（4G） |
| CLS | < 0.1 |
| INP | < 200 ms |
| 核心 JS | < 50 KB gzip |
| CSS | < 40 KB gzip（首屏） |
| 字体 | < 300 KB/页（子集） |
| HTML | < 150 KB/页（不含图） |
| 单页请求 | < 40 |

### 15.2 策略

- **零 JS 正文**：文章内容静态输出；交互岛按需加载。
- **岛**：导航折叠、时间轴、日历、大纲、搜索、主题切换；能用原生 JS 就不引框架。
- **CSS**：`@layer`；关键 CSS 内联；非关键延后；避免大框架。
- **图片**：Astro `<Image>`；AVIF/WebP；`srcset`/`sizes`；宽高；懒加载；模糊占位。
- **字体**：子集；preload 一种；`font-display: swap`；CJK 分片/按页。
- **Typst**：flow 优先；canvas 外链 + 懒加载；缓存；不要 data URI。
- **HTML**：避免重复内联 SVG；大 SVG 外链。
- **缓存**：哈希文件名；`immutable`；Pages 默认缓存。
- **构建**：并行、缓存、增量；监控 10 分钟上限。

---

## 16. 构建与部署

### 16.1 本地

```bash
pnpm install
pnpm dev            # Astro dev + Typst watch
pnpm build          # 静态构建
pnpm preview        # 预览产物
pnpm test           # 单元 + E2E
pnpm theme:doctor   # 主题/资产检查
```

### 16.2 GitHub Actions

```yaml
name: deploy
on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 10 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - name: Cache Typst
        uses: actions/cache@v4
        with:
          path: |
            .cache/typst
            ~/.cache/typst
          key: typst-${{ hashFiles('**/*.typ', '**/tokens.json', 'theme/fonts/**') }}
      - name: Install Typst
        run: ./scripts/install-typst.sh 0.15.1
      - run: pnpm build
      - uses: actions/upload-pages-artifact@v3
        with: { path: apps/blog/dist }
  deploy:
    needs: build
    permissions: { pages: write, id-token: write }
    environment: github-pages
    steps:
      - uses: actions/deploy-pages@v4
```

### 16.3 约束

- Pages：[站点 ≤ 1 GB；部署 ≤ 10 分钟；软带宽 100 GB/月](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)。
- 无自定义响应头：不做依赖 COOP/COEP 的运行时 WASM。
- `base`：支持项目页子路径；用户站根路径。
- 回滚：保留上一版 artifact/分支；DNS 记录；Hugo 站点保留 tag。

---

## 17. 安全与隐私

- **Typst**：`--root` 限定；禁网；包版本固定；缓存校验；不执行不受信插件。
- **Markdown**：作者可信；如果未来开放投稿，`rehype-sanitize` + CSP。
- **CSP**：通过 `<meta http-equiv="Content-Security-Policy">`（Pages 不能设头）；限制 `script-src 'self'` + hash；`img-src 'self' data:`；`style-src 'self' 'unsafe-inline'`（Astro 内联样式；后续可改 hash）。
- **第三方**：默认无 CDN、无 Google Fonts、无统计；如需要，显式配置并披露。
- **依赖**：锁文件、最小依赖、定期 audit；第三方包评估维护状态与许可证。

---

## 18. 扩展性

- **块渲染器**：注册表；实例可追加。
- **主题**：令牌 + 资产槽位；预设继承。
- **导航**：`nav.ts` 或从内容自动生成；支持外部链接/分组。
- **时间轴**：provider 接口，可换成系列/标签/手动顺序。
- **搜索**：provider 接口（Pagefind/Orama/Fuse）。
- **部署**：adapter 接口（GitHub Pages/Cloudflare Pages/Netlify）。
- **Hooks**：`beforeBuild`、`transformDocument`、`transformHtml`、`afterBuild`。
- **插件清单**：名称、版本、兼容的框架版本、权限（读文件/网络）。

---

## 19. 测试与质量

| 层级 | 工具 | 覆盖 |
|---|---|---|
| 单元 | Vitest | 令牌、schema、导航、URL、缓存键、ID 命名空间 |
| 集成 | Vitest + Astro container | Markdown/Typst 渲染、后处理、大纲 |
| E2E | Playwright | 导航、折叠、时间轴、日历、搜索、深链接、后退 |
| 视觉 | Playwright screenshot | 1440/1024/390，明/暗，reduced motion |
| 可访问性 | axe-core + 手动 | 键盘、焦点、对比度、屏幕阅读器 |
| 性能 | Lighthouse CI | LCP/CLS/INP、JS/CSS/字体预算 |
| 链接 | lychee | 内链/外链 |
| HTML | html-validate | 语义/嵌套/ARIA |
| Typst | fixtures + snapshot | flow/canvas 产物、CJK、数学、表格、脚注 |
| 字体 | 脚本 | 子集覆盖、体积、许可证清单 |
| 构建 | CI | 10 分钟上限、缓存命中、产物大小 |

---

## 20. 文档

- `README.md`：框架是什么、如何跑。
- `docs/getting-started.md`：10 分钟建站。
- `docs/config.md`：配置参考。
- `docs/theme.md`：令牌/资产/字体/图标。
- `docs/content.md`：Markdown/Typst 写作。
- `docs/typst.md`：flow/canvas、组件库、限制。
- `docs/deploy.md`：GitHub Pages/自定义域名。
- `docs/migration.md`：Hugo → Kasignetes。
- `docs/adr/`：架构决策记录。

---

## 21. 取舍与已否决方案

| 方案 | 为什么不选 |
|---|---|
| 从零写 SSG | 路由/内容/图片/feed/i18n 全部重写，工期翻倍；Astro 已覆盖 |
| 运行时 `typst.ts` 渲染正文 | 28 MB WASM + 字体 + 版本滞后；首屏/移动端不可接受 |
| 整篇 SVG | 文本不可选、不可搜、体积大；现有博客的痛点 |
| PDF.js 作为正文 | 阅读器 UX 与博客不符；移动端差 |
| 单文档 Panorama（MVP） | SEO/可访问性/深链接复杂；先用路由 + View Transitions |
| Bootstrap/Tailwind | 设计令牌 + 原生 CSS 更可控；避免框架样式覆盖 |
| 引入 React/Vue | 交互量不大；原生 TS 岛足够；减少 JS |
| 自动 `auto` 模式 | 自动切换 flow/canvas 容易意外改变语义；默认 flow + lint 提示 |
| data URI 图片 | HTML 膨胀、不可缓存；后处理成文件 |
| 运行时搜索服务 | 静态博客不需要；Pagefind 足够 |

---

## 22. 增量实现：控件 / 画布 / 内容块（2026-11-08）

本轮把以下能力先落在 `demo/` 的零依赖运行时里，作为正式框架的参考实现：

- **控件层**：`RootWidget` + 五种控件（Button / Checkbox / Switch / Slider / Hamburger），支持 `state`、`appearance`、`on(activity, callback)`、`applySpec`、`toSpec`、`bindState`；
- **画布层**：`RootCanvas` + `NavCanvas` / `OutlineCanvas` / `ContentCanvas` / `ToolbarCanvas`；图层、placement、宽高约束、overflow、响应式 variants；固定/粘性/延迟出现的行为由子类写死；
- **内容层**：自定义 Typst 库 `kasi.typ`，HTML target 输出语义 HTML，`html.frame` 内嵌 SVG-only 图形；构建期提取 body/CSS、命名空间化 `loc-N`，包裹成 `content-block--typst`；Markdown 独立成 `content-block--markdown`，暂不混排。

详细 API 与验收：

- [`07-widgets-canvases.md`](./07-widgets-canvases.md)
- [`08-content-backends.md`](./08-content-backends.md)

对应实验室：

- `/menu/lab/widgets`
- `/menu/lab/canvas`
- `/menu/lab/content`

三原语原型（根控件拥有根画布）：`/three/index`，见 [`09-three-primitives.md`](./09-three-primitives.md)。
