## 关于 L3

L3 把“可演示”推进到“可接入、可替换、可回归”。

### 同构导航

站内导航读取目标路由的静态 HTML，替换 `#app` 后执行 hydration；失败时才回退到 IR render。

### Scope / Resource

内容 visual scope 离屏失活；`ResourceRegistry` 管理 timer、字体、图片、订阅与 observer。

### 可回归

基础单元测试、真实指针 E2E、A11y 审计、固定视口截图哈希。
