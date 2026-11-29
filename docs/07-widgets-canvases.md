# 07 · 控件层与界面原语层

> 状态：已实现最小运行时 + 三个实验室页面。
> 代码：`demo/public/assets/ui/`；样式：`demo/public/assets/ui.css`。
> 实验室：`/menu/lab/widgets`、`/menu/lab/canvas`。

## 1. 本轮需求

### 1.1 控件

- 把设计稿定义的五种控件抽象出来：**按键、复选框、开关、滑块/进度条、汉堡菜单**；
- 控件可以被绘制进任意**界面原语**（导航栏、内容画布、工具栏画布等）；
- 留一个**根控件**作为所有控件的父类；
- 外观与行为可定制：参考**结构化数据绑定**与**注册回调函数**；
- 参考 `design_templates/模块设计.pseudocode` 的 `RootWidget` / `on(action, callback)` / `State` 结构，但不照抄接口。

### 1.2 界面原语

- 参考设计稿定义：**导航栏、大纲栏、主内容画布、工具栏画布**；
- 留一个**根画布**作为所有原语的父类；
- 可定制：图层（背景/底纹）、元素位置、宽度/高度限制、自动溢出控制、响应式变体；
- 行为写死：
  - 导航栏的屏幕位置不变；
  - 底部工具栏只在主内容结束后继续滑动时出现；
  - 根画布本身可以任意定制。

---

## 2. 控件层：RootWidget

### 2.1 结构映射

| 伪代码 | 实现 |
|---|---|
| `RootWidget` | `class RootWidget`（`root-widget.js`） |
| `Activity` | 每个控件类的 `static Activity` 常量对象 |
| `State` / `Appearance` | 实例的 `state` / `appearance` 普通对象 |
| `on(action, callback)` | 实例方法，返回取消订阅函数 |
| `virtual function` | 子类实现 `createRoot()` / `render()` |
| `member function(self, action)` | 回调收到 `(event, self)`；`event.target` 即控件 |

### 2.2 公共接口

```js
const button = new Button({
  state: { label: '主操作', variant: 'solid' },
  appearance: { size: 'md', icon: '<svg>…</svg>' },
  aria: { label: '执行主操作' },
});

const off = button.on('activate', (event, self) => {
  console.log(self.id, event.type);
});

button.setState({ disabled: true });
button.setAppearance({ size: 'lg' });
button.bindState(store, (value) => ({ label: value.label }));
button.mount(document.querySelector('#host'));
off();
```

- **结构化数据绑定**：
  - `applySpec(spec)` 把 `{ state, appearance, aria }` 应用到一个控件；
  - `toSpec()` 导出可序列化的结构；
  - `createWidget(spec)` 按 `type` 从注册表创建实例；
  - `defineWidget(type, Class)` 注册自定义控件；
  - `bindState(source, map)` 支持普通对象或带 `subscribe()` 的 store。
- **回调注册**：
  - `on(activity, callback)` / `off`；
  - `on('*', callback)` 聚合所有 activity；
  - 回调收到 `{ type, target, self, state, appearance, ...detail }` 与控件本身。

### 2.3 五种控件

| 控件 | 类 | Activity | 结构化状态 | 关键可定制项 |
|---|---|---|---|---|
| 按键 | `Button` | `press` / `release` / `activate` | `label`、`variant`、`disabled` | 尺寸、圆角、图标、变体 |
| 复选框 | `Checkbox` | `change` / `checked` / `unchecked` | `label`、`checked`、`indeterminate`、`disabled` | 尺寸 |
| 开关 | `Switch` | `on` / `off` / `change` | `label`、`checked`、`disabled` | 尺寸、开/关颜色 |
| 滑块/进度条 | `Slider` | `input` / `change` | `label`、`value`、`min`、`max`、`step`、`disabled` | `variant: slider \| progress`、单位、显示值 |
| 汉堡菜单 | `Hamburger` | `open` / `close` / `toggle` | `label`、`open`、`disabled` | 尺寸 |

实现细节：

- **Button** 使用原生 `<button>`；`disabled` 直接映射。
- **Checkbox** 使用原生 `<input type=checkbox>`，视觉层是自定义 box；键盘/屏幕阅读器走原生语义。
- **Switch** 使用 `<button role="switch" aria-checked>`；Space/Enter 由原生 button 处理。
- **Slider** 使用原生 `<input type="range">`，视觉 track/thumb 自绘；`variant: progress` 时只读，`aria-readonly`。
- **Hamburger** 使用 `<button aria-expanded>`；三条线在打开时变 X。
- 所有控件共享 `:focus-visible`、禁用态、主题变量（`--accent` 等）。

### 2.4 自定义控件

```js
import { RootWidget, defineWidget } from '/assets/ui/root-widget.js';

class Badge extends RootWidget {
  static type = 'badge';
  static Activity = { Activate: 'activate' };
  static defaultState = { label: 'Badge' };
  static defaultAppearance = {};

  createRoot() {
    const element = this.create('button', { type: 'button', class: 'ui-control' });
    element.addEventListener('click', () => this.emit('activate'));
    return element;
  }

  render() {
    this.element.textContent = this.state.label;
    this.element.className = `ui-control ${this.className}`.trim();
  }
}

defineWidget('badge', Badge);
```

---

## 3. 界面原语层：RootCanvas

### 3.1 结构映射

| 伪代码 | 实现 |
|---|---|
| `RootCanvas` | `class RootCanvas`（`root-canvas.js`） |
| `Shape` | `spec.layers` + `spec.children` |
| `Position` | `placement: { mode, x, y, area, column, row, … }` |
| `Layout` | `spec.layout` + `spec.variants` |
| 行为写死 | 子类 `static behavior`，`enforceBehavior()` 在布局后强制 |

### 3.2 可定制项

```js
const canvas = new RootCanvas({
  spec: {
    layout: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
      gap: '16px',
      maxWidth: '1120px',
      minHeight: '220px',
      overflow: 'hidden',
    },
    layers: [
      { name: 'base', zIndex: 0, background: 'var(--paper)' },
      { name: 'texture', zIndex: 1, texture: '/assets/lyre.svg', color: 'var(--accent)', textureOpacity: .02 },
      { name: 'grid', zIndex: 2, backgroundImage: '…', backgroundSize: '24px 24px', opacity: .2 },
    ],
    variants: [
      { query: '(max-width: 900px)', layout: { gridTemplateColumns: '1fr' } },
    ],
  },
});
```

- **图层**：`addLayer` / `updateLayer` / `removeLayer`，支持背景、渐变、纹理（CSS mask）、透明度、混合模式。
- **位置**：`mode: 'absolute'` + `x/y`；或 grid 的 `area`/`column`/`row`。
- **宽高限制**：`width`、`height`、`minWidth`、`maxWidth`、`minHeight`、`maxHeight`。
- **溢出**：`overflow`、`overflowX`、`overflowY`；根级或单个 slot。
- **响应式**：`variants` 用 `matchMedia` 叠加布局；`ResizeObserver` 输出 `data-size`（xs/sm/md/lg）与 `--canvas-width`。
- **挂载子项**：`add(widgetOrCanvasOrNode, placement)`；控件和子画布都通过同一入口。

### 3.3 行为写死的四个原语

| 原语 | 类 | `behavior` | 固定语义 |
|---|---|---|---|
| 导航栏 | `NavCanvas` | `fixed` | `position: fixed; top: 0; left/right: 0`，不能随页面滚走 |
| 大纲栏 | `OutlineCanvas` | `sticky` | `position: sticky; top: 96px`（可调 `stickyTop`） |
| 主内容画布 | `ContentCanvas` | `flow` | 正常文档流 |
| 工具栏画布 | `ToolbarCanvas` | `after-content` | 初始隐藏；哨兵进入视口后 `is-revealed`；`position: sticky; bottom: 0` |

`enforceBehavior()` 在 `applyBaseLayout()` 与 `applyVariants()` 之后调用，所以自定义 `layout` 不能把固定导航改成 `static`，也不能让工具栏提前出现。

`ToolbarCanvas` 的“主内容结束后出现”实现：

```js
const sentinel = document.querySelector('.sentinel-after-content');
toolbar.observeSentinel(sentinel);
```

- `IntersectionObserver` 监听哨兵；
- 哨兵进入视口或已滚过 → `is-revealed`；
- 滚回主内容上方 → 隐藏；
- 初始 `inert` + `aria-hidden="true"`，出现后移除；
- 无 `IntersectionObserver` 时退化为直接显示。

---

## 4. 实验室

### 4.1 控件实验室 `/menu/lab/widgets`

- 五个控件全部可见；
- 三种原语预览：导航、内容、工具栏；
- 结构化 `spec` 与 `toSpec()` 实时显示；
- `on('*')` 事件日志；
- 汉堡菜单开合、开关切主题、滑块更新、复选框切图层。

### 4.2 画布实验室 `/menu/lab/canvas`

- `NavCanvas` 固定顶部；
- `OutlineCanvas` 粘性左栏；
- `ContentCanvas` 主内容；
- `ToolbarCanvas` 在长内容末尾才出现；
- 嵌套 `RootCanvas` 演示图层、绝对定位、宽度/高度限制、`overflow`；
- 用五个控件调整布局参数并实时更新 spec。

---

## 5. 文件与测试

```text
demo/public/assets/ui/
├─ root-widget.js     # RootWidget / defineWidget / createWidget / bindState
├─ controls.js        # Button / Checkbox / Switch / Slider / Hamburger
├─ root-canvas.js     # RootCanvas / NavCanvas / OutlineCanvas / ContentCanvas / ToolbarCanvas
├─ lab-widgets.js     # 控件实验室
├─ lab-canvas.js      # 画布实验室
└─ lab-content.js     # 内容实验室：把内容块挂进 ContentCanvas
```

测试：

```bash
cd demo
node test/e2e-labs.mjs   # 29 项桌面/交互 + 12 项移动端检查（共 41）
```

覆盖：控件存在性、汉堡开合、开关主题、滑块值、spec、事件日志、固定导航、粘性大纲、工具栏延迟出现/隐藏、内容块、移动端无横向溢出。

---

## 6. 边界

- 当前是零依赖 DOM 运行时，不是虚拟 DOM 框架；控件数量大时需要增量渲染/复用。
- `RootCanvas` 的响应式变体只覆盖 `layout` 与 `className`，不覆盖每个 placement；复杂布局可以写多个 canvas 或用 CSS。
- 控件外观主要走 CSS 变量与少量 `appearance`；还没有完整的主题 schema/设计令牌生成。
- 画布实验室的 `NavCanvas` 是整页固定；在站点普通页面里复用需要处理与站点顶栏的关系。
- 拖拽/滑动只覆盖横向阈值切换；不是 1:1 Panorama 长卷。
