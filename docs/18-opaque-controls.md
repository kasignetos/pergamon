# 18 · Opaque 控件

> 状态：v0.1 原型已实现；L4 `/l4/lab` 同时包含普通 custom control 和 opaque control。
> 测试：L4 static 15/15，L4 runtime 27/27。

## 1. 定义

Opaque 是一个 **Control 叶结点 + 私有 surface**。

- Pergamon 只跟踪 opaque 根控件、slot、scope 和生命周期；
- opaque 内部对象树不进入 `Scene.nodes`、IR 或 Inspector；
- 内部对象由 opaque 实现自己拥有，并假定随根结点 cascade；
- opaque 不是第四原语，也不是一个独立 Canvas 结点。

```text
Pergamon tree:
  layer
    └─ Control (type=opaque-media)     ← tracked
         └─ surface                     ← private, untracked subtree
              ├─ canvas
              ├─ button
              └─ UI library internals
```

## 2. 为什么不是“控件结点 + 画布结点”

如果 canvas 作为 Pergamon 的平级 Canvas 结点：

- 它会被 `Scene.nodes` 跟踪；
- 会被 tree traversal / Inspector 看到；
- 会和 opaque 内部所有权冲突；
- dispose 顺序不确定。

因此 opaque 的 canvas 是 **surface**，不是 `CanvasNode`。  
如果确实需要 IR 级 cluster，也只能让 cluster root 被跟踪，cluster 内部不暴露。

## 3. 接口

定义在 `@pergamon/base/extensions`：

```ts
interface OpaqueControlDefinition {
  type: string;
  staticMarkup?(context): string;
  mount(context: OpaqueMountContext): OpaqueInstance;
}

interface OpaqueMountContext {
  scene: Scene;
  control: Control;
  root: HTMLElement;
  surface: HTMLElement;
  bounds(): DOMRect;
  signal: AbortSignal;
}

interface OpaqueInstance {
  update?(state): void;
  resize?(bounds, dpr): void;
  suspend?(): void;
  resume?(): void;
  dispose(): void;
}
```

## 4. 生命周期

| 阶段 | Pergamon | Opaque |
|---|---|---|
| static build | 输出 wrapper/surface 和 `staticMarkup` | 提供 poster/fallback |
| mount | 创建根、surface、scope、AbortSignal | 创建内部对象、画布、事件 |
| resize | ResizeObserver 观察 surface，传 bounds/dpr | 在边界内重绘 |
| suspend | visual/functional scope 失活 | 暂停 RAF/媒体/订阅 |
| resume | scope 恢复 | 恢复 |
| dispose | Scene cleanup 调用根一次 | 幂等释放内部子树 |

## 5. 跟踪边界

```text
tracked:
  SceneNode root control
  id / scope / actions / state / slot

not tracked:
  surface 内部 DOM
  canvas / video / WebGL context
  UI library component tree
  internal listeners/resources
```

外部对象只能通过根 ID、Control action 和 `Scene` 的受控接口与 Pergamon 联动。

## 6. 静态与 hydration

- `staticMarkup` 保证无 JS 时有 poster/alt/placeholder；
- 客户端 `mount` 接管 surface 内部；
- hydration 根路径与普通控件一致；
- opaque 内部对象不参与 hydration 树。

## 7. 当前限制

- 不做 dangling resource 检查；
- 尚未提供 measure/negotiate intrinsic size；
- 尚无 opaque plugin manifest；
- opaque 内部 A11y/焦点/键盘由控件作者负责；
- opaque 的静态内容不是自动 SVG 快照；
- 外部 UI 库的 CSS/asset 作用域尚未解决；
- 未进入 npm 独立包，当前仍是 L4 原型 + base 扩展入口。

## 8. 原型

- `apps/l4/custom/opaque-media.ts`
- `apps/l4/manifests/lab.page.jsonc`
- `packages/base/src/render/opaque.ts`
- `packages/base/src/extension.ts`

访问：`/l4/lab`。

![Opaque media](../demo/screenshots/l4-opaque.png)  
测试覆盖：

- wrapper `data-p-opaque`；
- surface mount；
- resize；
- seek/play action；
- scope suspend/resume；
- 导航离开时 dispose；
- 静态 poster。
