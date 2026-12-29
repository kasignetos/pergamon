# 14 · 自定义完全自绘控件接口

> 状态：原型已验证。L4 的 `/l4/lab` 有一个完全自绘的媒体控件。
> 测试：L4 static 18/18，L4 runtime 38/38（含自定义控件 seek/play）。

## 1. 问题

要求实现并注册一个完全自绘、仅通过 Pergamon 接口接入的控件：

- 视频窗口；
- 自绘进度条；
- 播放/暂停；
- 拖动/点击 seek；
- 不经过内置 `link/button/slider` 的 DOM 结构。

原型控件：`apps/l4/custom/media.ts`，类型名 `media`。

![自绘媒体控件](../demo/screenshots/l4-media.png)

## 2. 需要的接口

### 2.1 JSONC 元素 → IR

开发者用 `ElementRegistry` 注册自定义元素：

```ts
const registry = createDefaultRegistry();
registry.register('media', defineElement('media', mediaElement).build);
```

`mediaElement` 只返回 `IRControlNode`：

```ts
{
  kind: 'control',
  type: 'media',
  id,
  state: { title, progress, playing },
  actions: [...],
  aria: {...}
}
```

它不创建 DOM，也不生成 HTML。

### 2.2 控件渲染

`ControlRendererRegistry`：

```ts
const renderers = new ControlRendererRegistry();
renderers.register(mediaRenderer);
```

`ControlRenderer` 提供：

```ts
interface ControlRenderer {
  type: string;
  render(context): string;           // 只返回控件内部 HTML
  hydrate?(context): void | (() => void); // 绑定画布/事件，返回清理函数
}
```

外层 `.p-control`、`data-p-id`、`data-p-type`、slot 定位和 scope 元数据由 base 统一包，不由控件作者重复实现。

### 2.3 交互

自定义控件直接使用 `Control`：

- `control.setState({ progress })`；
- `control.invoke('seek', { progress })`；
- `control.invoke('togglePlay', { playing })`；
- 通过 `ActionRegistry` 接收 `mediaSeek` / `mediaPlay`；
- `hydrate` 返回的清理函数通过 `Scene.addCleanup()` 在场景销毁时执行。

### 2.4 静态和运行时的注册一致性

同一套渲染器需要同时交给：

- 构建时 `createScene(..., { controlRenderers })`；
- 浏览器 `startPergamonRuntime({ controlRenderers })`。

否则静态 HTML 与客户端 hydration 的控件形态不一致。

## 3. 原型实现

`media` 控件返回内部结构：

```html
<div class="demo-media">
  <canvas class="demo-media-video"></canvas>
  <canvas class="demo-media-timeline"></canvas>
  <button class="demo-media-play">Play</button>
</div>
```

- `render` 返回这个内部结构；
- `hydrate` 用 Canvas 2D 自绘视频窗口帧；
- 进度条完全由 Canvas 绘制；
- `pointerdown/pointermove` 计算进度并 `control.invoke('seek')`；
- 播放按钮切换 `playing`，`requestAnimationFrame` 推进进度；
- 清理时取消 RAF、移除事件监听。

页面 JSONC：

```jsonc
{
  "type": "media",
  "title": "自绘视频窗口 / 进度条",
  "progress": 0.36,
  "actions": [
    { "activity": "seek", "action": "mediaSeek" },
    { "activity": "togglePlay", "action": "mediaPlay" }
  ]
}
```

这证明：自定义元素字段、作用域、生命周期、布局、动作、静态渲染、hydration、清理都能走接口，而不需要修改内置控件。

## 4. 已验证的覆盖

- 自定义元素 → IR；
- 自定义 markup；
- 静态首屏；
- 浏览器 hydration；
- 自绘 Canvas；
- 指针 seek；
- 播放/暂停；
- 自定义 action；
- 场景清理；
- `scope/lifecycle/layout` 由 registry 统一附加；
- 配置校验允许额外元素类型；
- schema 有自定义元素 fallback。

## 5. 不能直接满足的部分

这套接口能实现控件，但还不是一个成熟的“外部控件/UI 库协议”：

1. **注册清单没有序列化**
   - 构建和 runtime 必须由宿主各自注册相同 renderer；
   - 没有 `pergamon.control.json` 式的 manifest，也没有自动校验。

2. **自定义字段没有强 schema**
   - `ElementRegistry` 接受任意字段；
   - `validatePergamon` 对自定义类型跳过字段校验；
   - JSON Schema 只有兜底 `elementVariantCustom`，不能提示 `title/progress`。

3. **没有自定义状态机注册**
   - `machineFor()` 对未知类型返回 idle 空状态机；
   - 媒体控件自己维护进度/播放状态，没有声明式 transition；
   - 官方 API 应允许注册 `StateMachineDefinition`。

4. **没有自动重绘/差异更新**
   - 自绘控件拥有自己的 DOM 和绘制循环；
   - base 不会在 state 改变时自动调用 renderer；
   - 这对 Canvas/UI 库是合理的，但需要约定 `update()`。

5. **没有标准资源/尺寸接口**
   - 视频元素、ResizeObserver、音频上下文、WebGL 上下文由控件自己管理；
   - `hydrate` 清理函数只能覆盖一部分生命周期；
   - 需要正式的 `mount/update/resize/dispose` 接口。

6. **静态首屏没有真实画面**
   - Canvas 需要浏览器 hydrate 后才绘制；
   - 静态 HTML 只有占位 canvas；
   - 需要 `render` 阶段的 poster/SVG/服务端快照接口。

7. **没有资产/CSS 隔离**
   - 自定义控件 CSS 仍是页面全局 CSS；
   - 没有 shadow DOM/样式作用域约定；
   - 外部 UI 库可能污染样式。

8. **没有安全边界**
   - 自定义 renderer 是构建期受信代码；
   - `render` 返回 HTML 字符串，若直接接入外部内容需 sanitization/CSP 协议。

9. **可访问性靠控件自己**
   - 进度条需自己提供 `role="slider"`、`aria-valuenow`、键盘控制；
   - base 没有自定义控件的 A11y 生成器。

10. **还不是发布包**
    - 目前是源码包；
    - 外部 UI 库需要稳定的版本、类型、注册入口和兼容策略。

## 6. 结论

**能实现。** 视频窗口 + 自绘进度条已经通过接口完成，并且静态 HTML、hydration、动作和清理都跑通。

但当前 API 的定位仍是“内部扩展接口”，不是“外部控件生态协议”。若要正式允许外部 UI 库自绘画布，下一层需要补：

- 控件 manifest / renderer 注册协议；
- 自定义元素 schema 扩展（字段、必填、类型）；
- 自定义状态机与 update/resize/dispose；
- 静态占位/poster 协议；
- CSS/asset 作用域；
- A11y 和 action schema；
- 版本化发布。

在这之前，原型可以作为接口覆盖面的回归测试：任何新增扩展点都应能通过这个媒体控件验证。
