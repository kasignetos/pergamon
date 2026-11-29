# 10 · 基础框架 L0/L1

> 状态：L0 语义冻结 + L1 走通骨架已完成。L2 见 [`11-base-framework-L2.md`](./11-base-framework-L2.md)。
> 入口：`/l1/index`；基础框架：`packages/base/`；具体实现 demo：`apps/l1/`。
> 构建：`node tools/build-l1.mjs`；测试：`node --test packages/base/test/*.test.ts`、`node test/e2e-l1.mjs`。

## 1. 本阶段结论

L1 严格按“基础框架 + 具体实现”两版推进：

- **基础框架 v0.1**：IR、Primitive 树、Container/Layer/Anchor、Appearance/Tokens、DOM renderer、静态 HTML 导出、Message/Action、ResourceScope、ContentProvider 注册表、RouterPort、布局扩展。
- **具体实现 v0.1**：`apps/l1` 的 Windows 8 博客骨架，使用基础框架公开 API，不把博客逻辑写进 base。

L1 的验收不是“视觉完成”，而是证明：

1. 根是控件，拥有根画布；
2. 容器/图层/锚点能工作；
3. 内容 provider 与路由都能通过接口桥接；
4. 控件动作、静态导出、真实点击/选字/横滑同时成立；
5. IR 有 JSON 人类接口和 binary 压缩格式。

## 2. 决策记录

| 决策 | 结论 |
|---|---|
| 内容宿主 | Content 可包装 `ContentProvider`；Markdown/Typst/Astro 都走 provider，base 不内置 |
| 路由 | 路由是消息/动作的副作用；base 只提供 `RouterPort`，具体实现可桥接 Astro/History |
| 高级布局 | `row/column/grid` 作为布局扩展随 base 提供，但不进入 Primitive 核心 |
| 同层遮挡 | 朴素 A：同层元素按插入顺序绘制，不建立 peer z-index；图层之间才有顺序 |
| IR | JSON 是唯一 human interface；binary 只是压缩包装 |
| 运行时 | Node 26 构建/开发；TypeScript strict；无 React/Vue/Svelte |
| 浏览器打包 | Node 26 `module.stripTypeScriptTypes` 逐模块生成 JS；Node 执行构建/服务 |

## 3. 三原语语义（L0 冻结）

### 3.1 角色

- **Control**：可交互、有状态；接收消息并产生动作；唯一可以发出副作用消息的原语。
- **Content**：不可交互、可选择；有语义和 appearance；可以接收消息改变外观，但不产生消息。
- **Canvas**：空间资源；有尺寸/位置；分为 `container` 与 `layer` 两种角色；不处理交互。

### 3.2 树与空间

```text
RootControl
└─ ContainerCanvas
   ├─ LayerCanvas
   │  ├─ Control / Content / ContainerCanvas
   └─ LayerCanvas
```

- `container` 拥有有序图层，后一个图层覆盖前一个；
- `layer` 拥有一个坐标系和按插入顺序排列的元素；
- 同一图层元素不建立 peer z-index；后插入者在绘制顺序上靠后（朴素 A）；
- 每个元素通过 `position.anchor + offset + size` 定位；
- `layer` 不能直接嵌套 `layer`；嵌套必须经过 `container`；
- 任何 Control/Content 都必须属于某个 Canvas。

### 3.3 消息与动作

- `Control` 有 `state`、`appearance`、`actions`；
- `Control.invoke(activity, detail)` 先执行本地 handler，再按 `IRActionBinding` 调用 `ActionRegistry`；
- 动作用 `action` 字符串引用注册表，IR 不序列化函数；
- `Environment` 负责页面级消息；`Message` 含 `type/sourceId/scope/payload`；
- `Content`/`Canvas` 只有 `receive`/`onMessage`，没有 `send`；
- 路由、主题切换、滚动等都由 action 完成，base 不硬编码博客行为。

### 3.4 资源与生命周期

L1 提供 `ResourceScope`：

- 控件/内容/画布卸载时统一释放订阅；
- L2 再把 scope 扩展为“视觉作用域 ∪ 功能作用域”，加入离屏释放、timer/subscription 的显式 `keepAlive`。

L1 的 `Environment` 是页面级最小实现，尚未做跨页面 scope 索引与消息循环检测。

## 4. IR v0.1

### 4.1 人类接口

```json
{
  "irVersion": "0.1",
  "id": "l1-site",
  "title": "Kasignetes L1",
  "theme": "dark",
  "routes": [
    {
      "path": "/l1/index",
      "title": "Index",
      "root": {
        "kind": "control",
        "type": "root",
        "id": "l1-index-root",
        "canvas": {
          "kind": "canvas",
          "role": "container",
          "id": "l1-index-shell",
          "layers": []
        }
      }
    }
  ]
}
```

- JSON 是唯一 human interface；TS builder 只是生成 JSON 的便利层；
- `IRSite`、`IRRoute`、`IRControlNode`、`IRContentNode`、`IRContainerCanvas`、`IRLayerCanvas` 定义在 `packages/base/src/ir.ts`；
- 校验器返回 `{path,message}`，可直接显示给用户；
- IR 不包含函数、类、DOM。

### 4.2 控件/内容/画布的序列化边界

| 字段 | 序列化 | 说明 |
|---|---|---|
| `state` | 是 | 可 JSON 化状态；行为不序列化 |
| `actions` | 是 | `activity → action` 名称 + 参数 |
| `appearance` | 是 | variant + token 覆盖 |
| `provider` | 是 | ContentProvider 注册 id |
| `body` | 是 | provider 自己的 JSON payload |
| `layout` | 是 | 布局扩展 id + 参数 |
| 回调函数 | 否 | 由具体实现注册到 ActionRegistry/ProviderRegistry |

### 4.3 binary

`packages/base/src/node/binary.ts`：

```text
KIR1 | format u8 | uncompressed length u32be | raw-deflate(JSON)
```

- JSON 先规范化/序列化，再 raw deflate；
- 仅 Node 构建/缓存使用；浏览器运行时用 JSON 接口；
- L1 体积：JSON 约 55 KB，binary 约 3.1 KB（同一棵树）。

## 5. 内容托管与桥接

### 5.1 ContentProvider

```ts
interface ContentProvider {
  id: string;
  render(context: { scene: Scene; node: Content }): string;
}
```

L1 内置：`heading`、`text`、`html`。后续：

- `markdown`：Markdown → HTML；
- `typst`：Typst HTML + `html.frame` SVG；
- `astro`：包装 Astro slot / content collection；
- 其他 provider 通过 `ContentProviderRegistry.register()` 注册。

provider 返回 HTML 字符串；base 不关心它来自哪个静态博客框架。高风险 HTML 由 provider 负责消毒，`html` 的 `trusted` 是显式逃生口。

### 5.2 RouterPort

```ts
interface RouterPort {
  current(): string;
  navigate(path: string, options?: { replace?: boolean }): void;
  subscribe(listener: (path: string) => void): () => void;
}
```

L1 demo 用 action + History API 实现导航；base 同时提供 `MemoryRouter`/`HistoryRouter`。未来 Astro 适配器只需实现 `RouterPort`，base 不引入 Astro。

### 5.3 动作绑定示例

```json
{
  "kind": "control",
  "type": "link",
  "state": { "href": "/l1/menu", "label": "目录" },
  "actions": [
    { "activity": "activate", "action": "navigate", "params": { "href": "/l1/menu" } }
  ]
}
```

`navigate` 由具体实现的 `ActionRegistry` 注册；base 只负责在 activate 时调用它。

## 6. 布局扩展

Primitive 核心只认识 `anchor/offset/size/overflow`。`packages/base/src/layout.ts` 额外提供：

- `row()`、`column()`、`grid()`；
- 通过 `IRLayer.layout` 使用；
- 渲染为 flex/grid；不属于 Control/Content/Canvas 类本身；
- 用户仍不写 CSS；扩展可以被替换。

L1 demo 用 `row` 做导航、footer，`column` 做主内容栈，`grid` 做磁贴。

## 7. L1 实现与验收

### 7.1 路由

- `/l1/index`
- `/l1/menu`
- `/l1/about`
- `/l1/index/hello`

行为：

- 入口点击 → `/l1/index/hello`；
- 返回 → `/l1/index`；history 前进/后退可恢复；
- 空白画布横滑 → 同级 `index/menu/about`；
- 纵向滚动 URL 不变；
- 直接打开任意 L1 路由都有对应静态 HTML。

### 7.2 视觉

Windows 8 风格：深色全幅背景、橄榄强调色、平面大字号、直角磁贴、固定导航；字体沿用 `Huiwen-mincho` / `Gentium` / `Google Sans Code`。

### 7.3 测试结果

- 基础单元测试：8/8；
- L1 E2E：34/34；
- 覆盖：静态 HTML、IR/binary、根控件、固定导航、真实入口点击、返回/历史、选字不换页、空白画布横滑、纵向 URL 不变、主题开关、直接路由、移动端无横向溢出。

### 7.4 文件

```text
packages/base/src/
├─ ir.ts / build.ts / theme.ts / layout.ts
├─ message.ts / lifecycle.ts / router.ts
├─ primitive.ts / providers.ts / runtime.ts
├─ render/markup.ts / render/dom.ts / render/static.ts
└─ node/binary.ts
packages/base/styles/base.css
apps/l1/src/site.ts / main.ts / style.css
tools/build-l1.mjs
packages/base/test/base.test.ts
test/e2e-l1.mjs
```

## 8. L1 明确未做

- Markdown/Typst/Astro provider 未接入（接口已留）；
- scope 只有页面级最小实现，未做离屏释放/timer 功能作用域；
- 未做 hydration：静态 HTML 先显示，JS 启动后 `DomRenderer` 重绘；内容不闪烁但会替换 DOM；
- 未做 Inspector/Message log/布局 overlay；
- 未做图片/字体资源生命周期；
- 未做正式包发布/API 文档生成；
- 同层 A 是绘制顺序，不承诺“重叠不遮挡”的严格合成语义。

## 9. 下一阶段 L2

- Markdown/Typst ContentProvider；
- ContentHost 桥接 + Astro 适配草案（不真正接入）；
- 完整消息 scope、资源/lifecycle、离屏策略；
- 五种控件 + 状态机；
- 静态页面 hydration/同构；
- 第一个 Inspector/错误诊断版本；
- 视觉回归与可访问性测试。
