# 15 · 外部控件兼容性开发计划

> 状态：计划；当前只完成接口原型，不在本版本实现完整外部插件协议。
> 基线原型：[`14-custom-control-interface.md`](./14-custom-control-interface.md)。
> Opaque 初版契约已实现：[`18-opaque-controls.md`](./18-opaque-controls.md)。

## 1. 目标

让第三方控件/UI 库可以：

- 用 JSONC `type` 注册完全自绘控件；
- 自绘画布、视频、WebGL 或任意 UI 库内容；
- 通过 action/state/scope/lifecycle 与 Pergamon 交互；
- 在静态构建和浏览器 hydration 中使用同一份实现；
- 获得 schema、诊断、可访问性和版本兼容保障。

## 2. 不在本版本实现

- 运行时从网络动态加载第三方代码；
- 用户 JSONC 直接执行 JavaScript；
- 允许任意 CSS/HTML 注入绕过构建期信任；
- 跨版本自动迁移第三方控件；
- 完整的可视化控件编辑器。

## 3. 当前基础

已经存在：

- `@pergamon/compiler` 的 `ElementRegistry`：JSONC type → IR；
- `@pergamon/base/extensions` 的 `ControlRendererRegistry`；
- `ControlPlugin` 类型与 `defineControlPlugin()`；
- L4 的 `media` 原型：Canvas 视频窗口、自绘进度条、自定义 action、hydration、清理。

当前缺口：

- 没有控件 manifest；
- 自定义元素字段没有强 schema；
- 没有统一插件装配；
- 没有自定义状态机；
- 没有标准 resize/dispose/poster；
- 没有 CSS/asset 隔离与 A11y 协议；
- 没有第三方包兼容测试矩阵。

## 4. 建议的插件结构

```text
pergamon-control-media/
├─ package.json
├─ control.json           # 声明 type/version/schema/actions/assets
├─ src/element.ts         # JSONC → IR
├─ src/renderer.ts        # render/hydrate
├─ src/schema.json        # 该 type 的字段 schema
└─ src/style.css
```

`control.json` 只声明，不执行代码：

```jsonc
{
  "name": "media",
  "version": "0.1.0",
  "entry": "./dist/index.js",
  "schema": "./dist/schema.json",
  "actions": ["seek", "togglePlay"],
  "capabilities": ["canvas", "static-placeholder", "hydrate"]
}
```

宿主在构建期读取 manifest，完成：

```text
manifest + element builder → ElementRegistry
manifest + renderer       → ControlRendererRegistry
manifest + schema         → JSONC 校验器/编辑器
manifest + actions        → 配置诊断
```

## 5. 分阶段计划

### Phase 0：接口冻结（本版本前）

- 固定 `ControlPlugin` 最小字段；
- 固定 `ControlRenderer` 的 `render` / `hydrate` 契约；
- 明确“render 返回内部 HTML，外层由 base 包装”；
- 明确 `hydrate` 返回清理函数。

### Phase 1：Manifest 与注册

- 新增 `pergamon.control.json` 规范；
- `defineControlPackage()` 聚合 element/renderer/schema；
- 构建器和 runtime 使用同一 manifest；
- 未注册类型给出来源清晰的诊断。

### Phase 2：构建/runtime 装配

- `compilePergamonSite()` 接受插件列表；
- 自动构建 element registry 与 renderer registry；
- 检查同 type 冲突、版本不匹配、schema 缺失；
- 可选预加载/延迟加载，不执行 JSONC 代码。

### Phase 3：生命周期

统一接口：

```ts
interface ControlLifecycle {
  mount?(context): void;
  update?(state): void;
  resize?(size): void;
  dispose?(): void;
  renderStaticPlaceholder?(): string;
}
```

覆盖：

- 尺寸变化；
- Canvas/WebGL 上下文恢复；
- 视频/音频资源释放；
- RAF/interval/ResizeObserver 清理；
- SSR/静态 poster。

### Phase 4：Schema 与诊断

- 每个控件提供 JSON Schema 片段；
- 合并到 `pergamon.schema.json`；
- 字段必填/类型/枚举诊断；
- 编辑器自动补全；
- 错误路径包含插件名。

### Phase 5：CSS、资产与 A11y

- 控件样式作用域或 shadow DOM 约定；
- 字体/图片/媒体资产声明；
- 自定义控件 ARIA 模板；
- 键盘/焦点/减少动画；
- CSP/HTML 注入边界。

### Phase 6：兼容性测试与发布

- 固定测试控件包（本仓库的 media 原型）；
- 在 Node 26、Chromium、Firefox、WebKit 跑静态 + hydration；
- 插件 ABI/版本矩阵；
- 发布包包含 API 类型、schema 和示例。

## 6. 计划中的 API 方向

```ts
import { defineControlPackage } from 'pergamon/extensions';
import { mediaElement } from './element.js';
import { mediaRenderer } from './renderer.js';

export default defineControlPackage({
  name: 'media',
  version: '0.1.0',
  element: { type: 'media', build: mediaElement },
  renderer: mediaRenderer,
  schema: mediaSchema,
  actions: ['seek', 'togglePlay'],
});
```

## 7. 验收标准

- 第三方包无需修改 Pergamon 源码即可注册；
- JSONC 可引用自定义 type；
- 静态 HTML 与浏览器 hydration 一致；
- 自定义 action 可触发宿主行为；
- 自定义控件可访问、可清理、可 resize；
- schema/诊断能报出具体字段路径；
- 两种不同 UI 库控件通过同一测试 harness；
- 发布包版本兼容策略明确。

## 8. 当前结论

媒体原型证明“完全自绘 + 仅接口接入”在技术上可行。  
本计划把原型能力提升为外部生态协议；当前版本只完成 Phase 0 的一部分，不声称已完成外部插件兼容。
