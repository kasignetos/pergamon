# 20 · @pergamon/devtools

> 状态：第一版 native debug window 已接入 L4。
> Demo：`/l4/lab?debug=1`（优先独立窗口，失败回退 `<dialog>`）
> 测试：L4 debug 14/14。

## 1. 设计选择

不使用 canvas/自绘 UI。调试窗口由原生 DOM 控件组成：

- `<button>` / `<select>` / `<input>` / `<dialog>`；
- 优先 `window.open` 独立窗口；
- 弹窗被拦截时回退到原生 `<dialog>`；
- 仍可通过浏览器 DevTools 调试调试器本身。

这样即使 Pergamon 主页面渲染、动画或 opaque 出问题，调试器仍有较独立的回退路径。

## 2. 三个标签页

### 页面

- active tree；
- scope active/off；
- resources 数；
- opaque boundary；
- 节点详情；
- 点击节点高亮主页面 DOM 并滚动到可见位置；
- DOM highlight 使用页面级 `p-debug-highlight`。

### 活动

- active controls/state/actions；
- scopes 与 resources；
- opaque 根列表；
- 明确标记：opaque root 被跟踪，内部子树不跟踪。

### 调试

- 带类型过滤和文本过滤的日志；
- clear / reset filter；
- diagnostics；
- 日志类型：
  - action
  - message
  - motion
  - page-transition
  - navigation
  - scene。

## 3. 基础设施

### Action trace

`ActionRegistry.onRun()`：action、sourceId、controlType、params、at。

### SceneInspector 增强

节点增加：

- `scopeId`
- `scopeActive`
- `resources`
- `opaque`

Snapshot 增加 `actions`。

### Motion trace

`MotionController.onTrace()`：

- transition start
- presence start
- loop start/stop
- token/target/phase。

### Runtime hooks

`startPergamonRuntime()`：

- `onScene(scene)`；
- `onEvent(event)`：navigation / page-transition start/end。

## 4. 打开方式

```text
/l4/lab?debug=1        # 自动尝试独立窗口，失败回退 dialog
/l4/lab?debug=dialog   # 强制 dialog，便于测试/无弹窗环境
Shift+D                # 切换
```

页面右下角在 debug 模式下提供 `DEBUG` 启动按钮。

## 5. Opaque launcher

`packages/devtools` 还导出：

- `devtoolsElement`：JSONC 元素 builder；
- `devtoolsOpaque`：opaque 定义；
- `installDevTools()`：宿主安装 singleton；
- `getInstalledDevTools()`。

页面中可以放：

```jsonc
{ "type": "devtools", "label": "Open debug" }
```

它只渲染一个原生按钮；点击后打开同一 debug window。L4 已接入该形式。

## 6. 浏览器互动调试

浏览器页面不能可靠地程序化打开/控制 DevTools：

- 没有跨浏览器的“Reveal in Elements”API；
- `debugger` 语句只在 DevTools 已打开时有效；
- Chrome DevTools Protocol 只适合测试宿主，不适合作为页面 API。

因此当前采用稳妥替代：

- Page 标签高亮目标 DOM；
- 节点 ID/selector 可读；
- Action/Motion/Page 事件日志；
- 用户可以回到浏览器 DevTools 的 Elements/Animations 面板继续。

## 7. 动画打断是否有必要调试？

当前判断：**不优先做完整的时间轴/逐步打断调试器。**

原因：

- motion 层已经记录 start/stop；
- 浏览器 DevTools 已能检查 Web Animations；
- 博客场景下，复杂争抢打断不是主要故障源；
- 全时间轴/暂停/单步 的成本高、收益低。

更值得后续补的是：

- Activity 标签显示 active motion；
- “cancel all motions” 开发按钮；
- page transition 双 Scene 视图。

## 8. 当前边界

- 旧 Scene 只在 page event 日志出现，不在 active tree；
- 无 pause/step；
- 无 IR JSON 查看；
- 无生产构建自动剥离；
- debug window 仍由宿主显式创建；
- `window.open` 被拦截时依赖 dialog 回退；
- `@pergamon/devtools` 已分离并包含在本次 0.1.0 发布包中。

## 9. Demo

![Native debug window](../demo/screenshots/l4-debug-events.png)
