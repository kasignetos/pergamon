# Pergamon demo

本地验证六组能力：

1. **Panorama 路由规则**：横滑切同级、纵滑不改 URL、点击入口增减 URL 层级。
2. **控件与界面原语**：五种 `RootWidget` 控件 + `RootCanvas` 图层/位置/约束/溢出；导航固定、工具栏延迟出现。
3. **Markdown + Typst 内容块**：Markdown→HTML；Typst 原生 HTML 成分走 HTML，SVG-only 图形用 `html.frame` 内嵌；两者各自成块，暂不混排。
4. **三原语模型**：控件 / 内容 / 画布；根控件 `PanoramaControl` 拥有根画布，手势、路由、页面切换由根控件仲裁。
5. **基础框架 L1/L2/L3 + Pergamon 配置层**：`packages/base` + `packages/config` + `apps/l1`/`l2`/`l3` + `apps/l4` JSONC demo；L3 加入同构导航、ResourceRegistry、Gallery、Astro adapter、A11y/视觉回归，L4 加入入口 JSONC/引用树；`/l4/lorem` 是长文本排版压力页。
6. **视觉资产延续**：e-ink 灰阶 + 橄榄强调色；`Huiwen-mincho` / `Gentium` / `Libertinus Math` / `Google Sans Code`；里拉琴 logo 与 favicon 来自 `resources/`。

## 运行

```bash
cd demo
npm run build
npm start
```

打开 <http://localhost:4321/index>。

构建需要 `typst` 在 PATH 中（本机为 0.15.1）。L1/L2/L3 的浏览器端由 Node 26 的 `module.stripTypeScriptTypes` 逐模块生成 JS；`deno` 只用于可选的类型检查。首次构建 Astro adapter 还需要 `npm --prefix apps/astro-l3 install`。字体由 `server.mjs` 从工作区的 `resources/` 读取，不复制进 `dist`；`Gentium` 位于 `resources/Gentium-7.000/`，服务器做了别名。正式构建应改为复制/子集化。

端口可用 `DEMO_PORT` 覆盖（默认 4321）；监听地址可用 `DEMO_HOST` 覆盖（默认 127.0.0.1）。

端到端检查（需要另一个终端启动带 `--remote-debugging-port=9222` 的 Chromium）：

```bash
node test/e2e.mjs        # 导航/URL 规则，21 项
node test/e2e-labs.mjs   # 控件/画布/Typst 内容块 + 移动端，41 项
node test/e2e-three.mjs  # 三原语原型 + 真实指针/选区，31 项
node ../test/e2e-l1.mjs  # 基础框架 L1 + 静态/IR/真实指针，34 项
node ../test/e2e-l2.mjs  # 基础框架 L2 + provider/scope/hydration/Inspector，49 项
node ../test/e2e-l3.mjs  # 基础框架 L3 + 同构导航/资源，53 项
node ../test/e2e-astro.mjs # Astro content collection adapter，11 项
node ../test/a11y-l3.mjs # A11y，11 项
node ../test/visual-l3.mjs # 固定视口截图哈希，3 项
node ../test/e2e-l4.mjs   # Pergamon JSONC 配置 demo，18 项
node --test ../packages/config/test/*.test.ts # JSONC/schema/诊断，10 项
node --test ../packages/compiler/test/*.test.ts # ElementRegistry/compiler，5 项
node ../test/e2e-l4-runtime.mjs # L4 静态 hydration/导航/自定义控件，38 项
node ../test/e2e-l4-debug.mjs   # Native debug window 树/高亮/过滤/event，14 项
```

## 截图

![首页](screenshots/index.png)

![控件实验室](screenshots/lab-widgets.png)

![画布实验室](screenshots/lab-canvas.png)

![工具栏在主内容结束后出现](screenshots/lab-canvas-bottom.png)

![内容实验室](screenshots/lab-content.png)

![移动端](screenshots/mobile.png)

![三原语原型](screenshots/three-index.png)

![三原语移动端](screenshots/three-mobile.png)

![基础框架 L1](screenshots/l1-index.png)

![基础框架 L1 移动端](screenshots/l1-mobile.png)

![基础框架 L2](screenshots/l2-index.png)

![基础框架 L2 Typst/控件](screenshots/l2-lower.png)

![基础框架 L2 Inspector](screenshots/l2-inspector.png)

![基础框架 L2 移动端](screenshots/l2-mobile.png)

![基础框架 L3](screenshots/l3-index.png)

![基础框架 L3 Inspector](screenshots/l3-inspector.png)

![Pergamon JSONC 配置 demo](screenshots/l4-index.png)

![Pergamon elements 树](screenshots/l4-lab.png)

![Pergamon 自绘媒体控件](screenshots/l4-media.png)

![Pergamon opaque 控件](screenshots/l4-opaque.png)

![Pergamon Lorem 排版压力页](screenshots/l4-lorem.png)

![Pergamon native debug window](screenshots/l4-debug-events.png)

## 路由与 URL 规则

| 操作 | URL | 深度 |
|---|---|---|
| 打开入口 | `/index` | 1 |
| 横滑到目录 | `/menu` | 1 |
| 横滑到关于 | `/about` | 1 |
| 点击目录卡片“技术” | `/menu/tech` | 2 |
| 技术页横滑到生活 | `/menu/life` | 2 |
| 点击技术页条目“Hello” | `/menu/tech/hello` | 3 |
| 返回上级 | `/menu/tech` | 2 |
| 纵向滚动 | 不变 | 不变 |

根级三页：`index`、`menu`、`about`。子页用于验证入口点击的增长/缩短。

## 三个实验室

| URL | 验证 |
|---|---|
| `/menu/lab/widgets` | 五种控件；结构化 state/appearance；`on()` 回调；挂进导航/内容/工具栏三种原语 |
| `/menu/lab/canvas` | `NavCanvas` 固定、`OutlineCanvas` 粘性、`ContentCanvas` 流式、`ToolbarCanvas` 主内容结束后出现；图层/绝对定位/宽高/溢出可调 |
| `/menu/lab/content` | Markdown 内容块 + Typst 内容块（语义 HTML + MathML + `html.frame` 内联 SVG） |

实验室页面同样是普通路由，横滑/返回规则不变。`/menu/lab/canvas` 使用独立的画布外壳（无站点顶栏），以验证整页原语。

### 三原语原型

`/three/index` 是独立于实验室的原型：

- 根是 `PanoramaControl`（控件），拥有 `ShellCanvas`（根画布）；
- 导航、内容、工具栏都是它下面的画布；
- 横滑手势只在空白画布/导航空白处生效；控件和内容优先；
- 入口 bar 是 `LinkControl`，真实点击可跳转；正文拖选文字不会换页；
- Windows 8 风格瓦片，沿用橄榄色与现有字体。

路由：`/three/index`、`/three/menu`、`/three/about`、`/three/index/hello`。

## 文件

```text
demo/
├─ content/pages/          # Markdown + frontmatter
├─ content/typst/          # Typst canvas 源
├─ framework/
│  ├─ build.mjs            # 主 demo 静态构建
│  ├─ build-three.mjs      # 三原语原型构建
│  ├─ routes.mjs           # 路由树：parent/siblings/children/depth
│  ├─ markdown.mjs         # 最小 Markdown 渲染
│  ├─ typst.mjs            # Typst→SVG 图片
│  ├─ typst-html.mjs       # Typst HTML 提取 / ID 命名空间 / 内容块
│  └─ html.mjs             # 页面模板 / 导航 / 逻辑轴
├─ content/typst/          # kasi.typ 自定义库 + hybrid.typ 双表示示例
├─ content/blocks/         # 内容实验室的 Markdown 块
├─ three/                  # 三原语原型：model / content / style
├─ public/assets/ui/       # RootWidget / 控件 / RootCanvas / 实验室模块
├─ public/assets/ui.css    # 控件、画布、内容块样式
├─ server.mjs              # 本地静态服务器
└─ dist/                   # 构建产物
```

## 已知边界

- 横滑是“过阈值后切换 + 位移动画”，不是 1:1 跟手的长卷；后者属于单文档 Panorama 模型。
- Typst/Markdown 暂不混排；一个内容块只走一种后端。
- Typst HTML 仍是实验特性；固定 0.15.1，正式构建需要快照测试。
- 内容块的大纲/搜索/跨块脚注编号尚未接入。
- 控件/画布是零依赖 DOM 运行时，还没有完整主题令牌与虚拟 DOM 复用。
- 三原语原型是单壳 SPA；直接 URL 依赖服务器回落到 `three/index.html`，不是每页独立静态 HTML。
- 正文内联 `<a>` 是 Content 的“内联控件例外”；严格模型下应转成 `LinkControl`。
- 字体未子集化；`Huiwen-mincho` 24 MB，本地演示可接受，正式站必须处理。
- 图标只用了 `GameIconsLyre.svg` 与 favicon；完整图标集尚未接入。

## 文档

- [`../docs/07-widgets-canvases.md`](../docs/07-widgets-canvases.md)
- [`../docs/08-content-backends.md`](../docs/08-content-backends.md)
