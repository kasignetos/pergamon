# @pergamon/base

三原语基础框架（v0.1，源码包，尚未发布 npm）。

## 公开面

```ts
import {
  // IR
  IRSite, IRRoute, IRContainerCanvas, IRControlNode, validateIR, stringifyIR,

  // builder
  site, route, root, container, layer,
  link, button, switchControl, checkboxControl, sliderControl, hamburgerControl,
  heading, text, htmlContent,

  // runtime
  Scene, createScene, Control, Content, RootControl,
  Environment, ActionRegistry, StateMachine,
  Scope, ScopeUnion, ResourceRegistry, useTimer,

  // content
  ContentProvider, ContentProviderRegistry, createDefaultProviders,

  // routing
  RouterPort, MemoryRouter, HistoryRouter,

  // rendering
  DomRenderer, renderSceneMarkup, renderStaticPage,

  // inspector
  SceneInspector, MessageRecorder,
} from '@pergamon/base';
```

Node-only binary:

```ts
import { encodeIRBinary, decodeIRBinary } from '@pergamon/base/node';
```

样式：`@pergamon/base/styles/base.css`。

## 边界

- base 不包含 Markdown/Typst/Astro；它们通过 `ContentProvider` 注册。
- base 不包含博客路由；路由是 action，具体实现提供 `RouterPort` 或原生宿主路由。
- 布局扩展 `row/column/grid` 不进入 SceneNode 类；它们是 `layout.ts` 的扩展。
- `IR` 的 JSON 是唯一 human interface；binary 只是压缩缓存。
- 同层元素按插入顺序绘制；没有 peer z-index。
- `DomRenderer.hydrate()` 要求静态 HTML 是同一棵 IR 的产物。

## 源文件

- `src/ir.ts`：IR + 校验 + JSON
- `src/build.ts`：builder
- `src/scene-node.ts` / `src/runtime.ts`：SceneNode 树、Scene、Control/Content/Canvas
- `src/state.ts`：控件状态机
- `src/scope.ts` / `src/lifecycle.ts`：作用域、资源、timer
- `src/message.ts`：Environment、ActionRegistry
- `src/providers.ts`：text/heading/html provider
- `src/router.ts`：RouterPort、Memory/History
- `src/render/`：markup、DOM、静态导出
- `src/inspect.ts`：Inspector snapshot/diagnostics
- `src/node/binary.ts`：IR binary

测试：`node --test packages/base/test/*.test.ts`。

## 自定义控件渲染器

`ControlRendererRegistry` 允许不修改内置控件实现，注册完全自绘控件：

```ts
const renderers = new ControlRendererRegistry();
renderers.register({
  type: 'media',
  render: ({ control }) => '<canvas class="media-canvas"></canvas>',
  hydrate: ({ control, element }) => {
    // 自绘、事件、control.setState / control.invoke
    return () => { /* cleanup */ };
  },
});
```

`render` 返回控件内部 HTML；外层 `.p-control`、`data-p-id`、slot、scope 由 base 统一处理。


## Opaque controls

`@pergamon/base/extensions` 还导出 `OpaqueControlRegistry` / `OpaqueMountContext`：
opaque 根控件由 Scene 跟踪，私有 surface 内部对象树不注册。生命周期、scope 和
dispose 由 base 调用。详见 [`docs/18-opaque-controls.md`](../../docs/18-opaque-controls.md)。
