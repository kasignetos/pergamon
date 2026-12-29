# 19 · 动画模型与开发计划

> 状态：Phase 1–7 已实现；发布包按用户要求暂不重新打包。
> 前置结论：动画是状态切换的视觉表示；动画属于 motion 层，不进入每个元素的属性。

## 1. 目标

- 统一描述 control/page/scope/opaque 的动画；
- JSONC 只引用 token，不内联代码、关键帧或表达式；
- 默认提供线性、弹簧、spinner 等 motion；
- 自定义 motion 通过注册接口接入；
- 不要求所有对象实现动画属性；
- 支持中断、静态 fallback、reduced-motion。

## 2. 所有对象与动画情景

| 对象/目标 | 情景 | 触发 | 典型动画 |
|---|---|---|---|
| Control（内置） | 状态切换 | activity / state transition | press、toggle、knob |
| Control（custom/opaque） | 状态切换或内部动画 | 控件自身 | 由控件决定 |
| Content | 出现/消失 | mount / provider ready | fade、skeleton |
| ContainerCanvas / LayerCanvas | 进出场景/层级切换 | route / mount | presence |
| Scope（visual/functional） | 进入/离开 viewport | IntersectionObserver | enter only |
| Route / Page | 前进/后退/替换 | RouterPort / runtime | slide、crossfade |
| Persistent nav / overlay | 打开/关闭 | action / route | slide、fade |
| Waiting 状态 | 加载开始/结束 | provider/action | loop spinner |
| Theme | 主题切换 | action | crossfade |
| Opaque surface | mount/resize/dispose | base lifecycle | 由 opaque 内部实现 |

### 不是动画对象的东西

- Wait/loading 不是独立对象；它是目标上的一个状态。
- Canvas 本身通常没有 DOM；动画作用在它的可见 target/wrapper 上。
- Content provider 的 Typst/HTML 内部动画不在 Pergamon 责任范围。
- Opaque 内部对象树不在 Pergamon 责任范围。

## 3. 正交要素

动画配置必须拆成这些独立维度：

1. **Cue / Trigger**：什么事件触发；
2. **Target**：哪个 scene node/DOM/scope/page；
3. **Phase**：enter / exit / transition / loop；
4. **State pair**：from → to，或 present/absent；
5. **Pattern**：fade / slide / scale / knob / spinner / skeleton；
6. **Channels**：opacity / transform / clip / color；
7. **Curve**：linear / standard / spring；
8. **Timing**：duration / delay / stagger；
9. **Direction**：forward/back/up/down；
10. **Interruption**：cancel / reverse / retarget；
11. **A11y**：reduced-motion / focus / aria-busy；
12. **Fallback**：CSS/no-JS/instant；
13. **Ownership**：Pergamon / app / opaque；
14. **Registration/version**：built-in / external token。

“动画 token”是这些维度的命名组合，不是单个元素属性。

## 4. Motion 分类

不要只分“切换对象/等待对象”，建议三层：

```text
Motion
├─ Transition   有限状态切换（off→on, idle→active）
├─ Presence     进入/离开（mount/unmount/route/scope）
└─ Loop         持续状态（waiting/spinner/skeleton）
```

`PageTransition` 是 Presence/Transition 的页面级 driver，不是第四套概念。

## 5. 接口设计

### 5.1 定义/实例

```ts
type MotionKind = 'transition' | 'presence' | 'loop';

interface MotionDefinition {
  id: string;
  kind: MotionKind;
  create(context: MotionContext): MotionInstance;
}

interface MotionContext {
  target: HTMLElement;
  from?: string;
  to?: string;
  direction?: 'forward' | 'back';
  reducedMotion: boolean;
  tokens: Record<string, string | number>;
}

interface MotionInstance {
  play?(): void | Promise<void>;
  cancel?(): void;
  finish?(): void;
  dispose?(): void;
}
```

`loop` 可以有：

```ts
interface LoopMotion extends MotionInstance {
  start(): void;
  stop(): void;
  running: boolean;
}
```

### 5.2 Registry

```ts
class MotionRegistry {
  register(definition: MotionDefinition): Dispose;
  get(id: string): MotionDefinition | undefined;
}
```

- 编译器与 runtime 必须共享同一组 token 或 manifest；
- 未知 token 报诊断，不静默降级；
- 自定义 token 用命名空间，如 `myui.spring`。

### 5.3 Controller

```ts
class MotionController {
  transition(target, from, to, token): void;
  presence(target, phase, token): void;
  loop(target, active, token): void;
  cancel(target): void;
  dispose(): void;
}
```

Controller 负责：

- token 解析；
- 取消/反转；
- 生命周期清理；
- reduced-motion；
- 静态 fallback。

**Controller 不要求对象实现动画属性**；renderer 提供 target adapter 即可。

## 6. 状态切换基础设施

当前 `StateMachine` 只返回状态，没有 transition 事件。需要补：

```ts
interface ControlTransition {
  from: string;
  to: string;
  activity: string;
  interrupted: boolean;
}
```

- `Control.onTransition(handler)`；
- DOM 同步 `data-p-status`；
- MotionController 监听 transition；
- 新 transition 到来时 cancel/retarget 旧 motion。

Control 本身不持有 animation 字段；动画 token 来自 IR/JSONC。

## 7. JSONC 形状

### 7.1 全局 profile

```jsonc
{
  "motion": {
    "profile": "motion.metro",
    "default": "motion.standard",
    "reducedMotion": "motion.instant"
  }
}
```

### 7.2 Control 状态

```jsonc
{
  "type": "switch",
  "label": "夜间模式",
  "motion": {
    "states": {
      "on": "motion.spring",
      "off": "motion.spring"
    }
  }
}
```

可选的精确 pair：

```jsonc
"motion": {
  "transitions": [
    { "from": "off", "to": "on", "token": "motion.spring" },
    { "from": "on", "to": "off", "token": "motion.spring" }
  ]
}
```

### 7.3 Presence

```jsonc
"motion": {
  "enter": "motion.presence.fade-up",
  "exit": "motion.presence.fade"
}
```

### 7.4 Scope

```jsonc
"motion": {
  "scope": {
    "enter": "motion.presence.fade",
    "exit": "motion.presence.instant"
  }
}
```

默认 `exit: instant`，避免离屏后继续跑动画。

### 7.5 Page/Route

```jsonc
"motion": {
  "page": {
    "forward": "motion.page-slide-left",
    "back": "motion.page-slide-right"
  }
}
```

### 7.6 Waiting

```jsonc
"motion": {
  "waiting": "motion.loop.spinner"
}
```

Waiting 是目标状态上的 loop，不是额外对象。

### 7.7 Opaque

Opaque 内部动画不由 Pergamon 强制：

```jsonc
"motion": {
  "hint": "motion.presence.fade"
}
```

base 可把 hint 传给 mount context；opaque 可以选择忽略。

## 8. 默认 motion

```text
motion.instant               transition，无动画
motion.linear                transition，线性
motion.spring                transition，近似弹簧
motion.presence.instant      presence，无动画
motion.presence.fade         presence，淡入淡出
motion.presence.fade-up      presence，淡入上移
motion.presence.slide        presence，横向滑入
motion.page-slide            page（待实现）
motion.loop.spinner           loop，等待旋转
motion.loop.pulse             loop，呼吸/骨架
```

曲线和 pattern 是正交的；不要把所有 token 都命名为“动画对象”。

## 9. 各对象接入方式

| 对象 | 接入 |
|---|---|
| Control | `onTransition` + DOM target |
| Content | mount/unmount + `data-p-scope` |
| Canvas/Layer | target wrapper；不要逐个 child 动画 |
| Scope | `onActiveChange` |
| Page | runtime page driver（双 root/view transition） |
| Waiting | 目标 `data-p-waiting`/`aria-busy` |
| Opaque | 仅可选 hint；内部自管 |
| Custom control | 可选实现 transition hook；由 renderer 暴露 target |

## 10. 开发阶段

### Phase 0：冻结语义与 schema

- 定稿 `MotionDefinition/Registry/Controller`；
- 定稿 `motion` JSONC 词表；
- 定稿 token 命名、reduced-motion、静态 fallback；
- 暂不实现视觉。

验收：ADR + schema + 诊断错误码。

### Phase 1：核心 motion engine

- `MotionRegistry`、`MotionController`；
- linear/standard/spring 曲线；
- `instant`、取消/反转；
- 无 DOM 单测。

验收：token 解析、未知 token、打断、reduced-motion。

### Phase 2：Control 状态切换

- `Control.onTransition`；
- DOM `data-p-status` 同步；
- press/toggle/knob 预设；
- 中断和 retarget；
- L4 控件动画回归。

### Phase 3：Presence 与 scope

- Content mount/unmount；
- Layer/container enter/exit；
- Scope active/inactive；
- 进入动画；离屏默认 instant；
- 静态/no-JS fallback。

### Phase 4：Waiting/Loop

- `data-p-waiting`、`aria-busy`；
- spinner/pulse/skeleton；
- start/stop/dispose；
- reduced-motion 静态指示。

### Phase 5：Page/Route transition

- page driver；
- forward/back；
- persistent nav；
- 无闪烁 swap；
- 滚动/history；
- L3 导航接入。

### Phase 6：配置与注册

- JSONC schema/diagnostics；
- profile/default；
- 自定义 token 注册；
- build/runtime 一致性；
- opaque hint。

### Phase 7：发布与回归

- A11y/视觉回归；
- 性能检查（transform/opacity，无布局抖动）；
- release package；
- 文档。

## 11. 各阶段验收

- 所有动画可通过 token 描述/覆盖；
- 不要求元素实现动画字段；
- control/page/scope 各自使用正确 driver；
- 中断不会卡死；
- reduced-motion 生效；
- static/no-JS 有合理 fallback；
- opaque 不被框架强行接管内部动画；
- 未知 token 有配置诊断；
- 页面切换不破坏 history/滚动/持久层。

## 12. 非目标

- JSONC 内联 JavaScript；
- 任意 keyframes/表达式；
- 完整时间轴编辑器；
- 物理引擎；
- 自动为所有元素生成动画；
- 接管 opaque 内部 UI 库动画。

## 13. 实施建议

先做 Phase 1–2，只覆盖 control transition；  
再做 Phase 3–4；  
最后做 Phase 5 页面转场。  
不要一开始同时改 router、DOM renderer、scope 和 JSONC schema，否则难以定位回归。


## 14. 当前实现（Phase 1/2）

已实现：

- `packages/base/src/motion.ts`
  - `MotionRegistry`
  - `MotionController`
  - 默认 `motion.instant` / `motion.press` / `motion.spring` / `motion.fade` / `motion.linear`
  - 取消/打断、reduced-motion、未注册 token no-op
- `Control.onTransition` 事件；
- `DomRenderer` 将 control transition 接到 DOM target；
- JSONC `motion` 字段：
  - `transition`
  - `states`
  - schema/validation 已开始支持
- L4：
  - button 使用 `motion.press`
  - switch 使用 `motion.spring`
  - content 使用 `motion.presence.fade-up` 和 `motion.scope`；
  - 运行时验证 `data-p-motion`。

Phase 3 额外实现：

- `motion.presence.instant` / `.fade` / `.fade-up` / `.slide`；
- Content/Canvas 节点的 `motion.enter`；
- 有独立 scope 的节点，在 scope activate/deactivate 时播放 `motion.scope.enter/exit`；
- 初始 mount 的 enter 播放；
- custom/opaque 控件跳过框架 presence，内部自管；
- unmount/exit 的页面级退场留给 Phase 5。

Phase 4 已实现：

- `motion.loop.spinner` / `motion.loop.pulse` / `motion.loop.skeleton`；
- `MotionController.loop()`；
- `WaitingIndicator`：监听 `data-p-waiting`，同步 `aria-busy`；
- Waiting 仍然是既有 target 的状态，不是新对象；
- CSS spinner/pulse/skeleton 与 reduced-motion 处理；
- L4 content 使用 `motion.waiting`。

Phase 5 基础实现：

- `PageTransitionRegistry` / `PageTransitionController`；
- `motion.page.instant` / `motion.page.fade` / `motion.page.slide`；
- runtime 旧页面 clone overlay + 新页面 enter；
- forward/back 方向和 history index；
- page motion 在 page JSONC 中配置；
- L4 四页使用 `motion.page.slide`；
- 取消/清理旧页面和 scene。

Phase 6 已实现：

- site-level `motion.profile` / `motion.default`；
- `MOTION_PROFILES` 与 `resolveMotionSpec()`；
- 构建期 motion token/profile 诊断；
- 自定义 token 可由 `motionTokens` 注册集合校验；
- page fallback 从 site motion 读取；
- 页面退场 clone `aria-hidden` + `inert`；
- forward/back 滚动位置恢复。

Phase 7 已完成：

- outgoing clone 设置 `aria-hidden` + `inert`；
- forward/back 滚动位置恢复；
- 基础/配置/编译器/L4/L3/A11y/视觉回归全部通过；
- 发布包按用户要求暂不重新打包。

尚未实现：

- 持久导航层独立于页面动画；
- 页面滚动位置恢复与双 root 的 View Transition 变体；
- Loop 的更多资源策略（视频/网络取消）；
- 自定义 token 注册的构建期诊断；
- motion profile/default 配置；
- 完整 CSS fallback/A11y 回归。

测试：

```text
基础单测    32/32
配置单测     9/9
L4 静态    18/18
L4 runtime 38/38
```
