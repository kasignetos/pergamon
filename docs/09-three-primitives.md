# 09 · 三原语模型原型

> 状态：已实现最小原型并本地验证。
> 入口：`/three/index`（本地 `http://localhost:4321/three/index`）。
> 代码：`demo/three/`；构建：`demo/framework/build-three.mjs`；测试：`demo/test/e2e-three.mjs`。

## 1. 为什么做这个原型

上一版 demo 把横滑手势挂在 `document`/`#panorama` 上，导致两个问题：

- `<a>` 入口 bar 被 pointer capture 抢走，真实点击不跳转；
- 正文拖选文字被判定为横滑，选区被清空并触发换页。

三原语模型把这个问题从“补丁”上升为结构：

- **控件**：可交互。包括链接、按钮、开关、复选框、滑块、汉堡菜单，以及**根本身**——手势与页面切换也是控件能力。
- **内容**：不可交互、可选择。标题、段落、Markdown 块、Typst 块。
- **画布**：唯一容器。图层、位置、宽高/溢出、响应式。

关键决定：**整个网页视觉渲染树的根是一个控件 `PanoramaControl`，它拥有一个 `RootCanvas`。** 这样手势不需要一个覆盖全屏的隐形层，也不会和内容/子控件争夺指针。

## 2. 模型

```text
RootPrimitive
├─ RootControl    可交互、可聚焦、有 state/appearance/on()
│  ├─ PanoramaControl   根控件：拥有 RootCanvas，处理手势与路由
│  ├─ LinkControl       入口 bar / 导航标签 / 瓦片
│  ├─ ButtonControl
│  ├─ SwitchControl
│  ├─ CheckboxControl
│  ├─ SliderControl
│  └─ HamburgerControl
├─ RootContent    不可交互、可选择、有 semantic HTML
│  ├─ HeadingContent
│  ├─ TextContent
│  └─ RootContent（Markdown/Typst 渲染结果）
└─ RootCanvas     容器：layers / placement / children
   ├─ ShellCanvas      根画布
   ├─ NavCanvas        固定导航
   ├─ ContentCanvas    主内容
   └─ ToolbarCanvas    主内容结束后出现的工具栏
```

### 2.1 容器规则

| 父级 | 允许子级 |
|---|---|
| Canvas | Control / Content / Canvas |
| Control | Content（标签/图标）；根控件可拥有 Canvas |
| Content | Content；正文内联 `<a>` 作为“内联控件例外”保留原生语义 |

`RootCanvas` 不处理手势；`RootControl` 不负责布局；`RootContent` 不注册事件。边界清楚，事件仲裁才有可能。

### 2.2 根控件的手势仲裁

`PanoramaControl.isGestureBlocked(target)`：

1. 目标是**子控件**（`[data-primitive=control]` 且不是根控件）→ 不启动拖拽；
2. 目标是 `a/button/input/textarea/select/label/[contenteditable]` → 不启动；
3. 目标是 `[data-primitive=content]` / `.mc-content` / `.mc-content-block` / `.typst-flow` → 不启动；
4. 只有画布空白处、导航背景、逻辑轴、工具栏背景等才进入手势判定。

`pointerdown` 不 capture；只有横向移动超过 14px、确认是横向拖拽后才 `setPointerCapture` 并 `preventDefault`。因此：

- 点击 `LinkControl` → 正常 activate/navigate；
- 选中正文 → 原生选区，不换页；
- 在空白画布横滑 → 根控件切换同级；
- 控件点击 → 控件自己处理，不冒泡成手势。

### 2.3 路由

- 横滑：同级 sibling 之间切换，URL 只换最后一级；深度不变。
- 纵滑：URL 不变。
- 入口点击：`LinkControl` 增长一级。
- 返回上级：`LinkControl` 优先 `history.back()`（若上一页就是父级），否则导航到父级。
- 直接打开 `/three/menu`、`/three/index/hello` 都能渲染；服务器回落到同一个壳。

## 3. 视觉

参考 Windows 8：

- 深色全幅背景、直角瓦片、大字号、平面化；
- 橄榄强调色 `#555500`；深/浅主题；
- 字体延续 `Huiwen-mincho` / `Gentium` / `Google Sans Code` / `Libertinus Math`；
- 导航固定、瓦片网格、逻辑轴页面指示；
- 内容块使用纸质/亮色面板，Typst SVG 嵌入其中。

## 4. 内容

首页同时包含：

- Markdown 内容块；
- Typst 内容块：原生 HTML 标题/段落/表格/公式/脚注 + `html.frame` 内联 SVG。

两者是并列内容块，仍不混排。完整说明见 [`08-content-backends.md`](./08-content-backends.md)。

## 5. 文件

```text
demo/three/
├─ assets/
│  ├─ app.js
│  ├─ style.css
│  └─ model/
│     ├─ primitive.js    # RootPrimitive / kind
│     ├─ control.js      # RootControl + 六种控件
│     ├─ content.js      # RootContent / HeadingContent / TextContent
│     ├─ canvas.js       # RootCanvas + Shell/Nav/Content/Toolbar
│     └─ panorama.js     # PanoramaControl：根控件、手势、路由
├─ content/
│  ├─ routes.mjs
│  ├─ index.md / menu.md / about.md / hello.md
│  └─ panel.typ
└─ ...
demo/framework/build-three.mjs
demo/test/e2e-three.mjs
```

## 6. 验证

`demo/test/e2e-three.mjs` **31/31 通过**：

- 根是控件、拥有根画布；导航 `position: fixed`；
- 入口 bar 真实鼠标点击 → `/three/index/hello`；
- 返回上级 → `/three/index`；浏览器前进/后退；
- 正文选字 → 路径不变、选区非空；
- 空白画布横滑 → `/three/menu`；纵滑 URL 不变；
- 汉堡/开关/复选框/滑块/按钮；
- Typst 块含 SVG、MathML、表格；Markdown 块；
- 工具栏在主内容结束后出现；
- 移动端无横向溢出、无控制台错误。

## 7. 边界

- 仍是单壳 SPA；直接 URL 依赖服务器回落到 `three/index.html`，不是每页独立静态 HTML。
- 根控件/内容/画布的类还是 demo 级，没有正式包、schema、序列化版本。
- 正文内联 `<a>` 是 Content 的“内联控件例外”；严格模型下应包成 `LinkControl`。
- 手势只支持阈值切换，不是 1:1 长卷。
- 工具栏/逻辑轴的细节仍是最小实现。
- 下一步才是把 `demo/three/assets/model` 抽成正式框架包，并让静态构建为每条路由生成独立 HTML。
