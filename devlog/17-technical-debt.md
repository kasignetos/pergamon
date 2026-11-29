# 17 · 历史债务清点与处理

> 目的：在开始 opaque 施工前，区分“会污染对象/扩展 API 的债务”和“可以延后的产品债务”。
> 原则：先清理对象树和扩展边界，不为了整洁重写已经稳定的 demo/测试。

## 1. 本次已处理

| 债务 | 处理 | 影响 |
|---|---|---|
| `Primitive` 基类名称与“三原语是概念”冲突 | 改为 `SceneNode`；`CanvasPrimitive` 改为 `CanvasNode`；`PrimitiveKind` 改为 `NodeKind` | opaque 的根结点/子树 API 不再建立在一个错误命名的类型上 |
| 文件 `primitive.ts` 继续暗示错误概念 | 改为 `packages/base/src/scene-node.ts` | 源码结构与 API 一致 |
| L1–L4 四份浏览器模块构建器重复 | 抽取 `tools/lib/browser-modules.mjs` | 后续 opaque/外部控件示例只需复用一套构建逻辑 |
| `actionsFrom` 在 compiler/base 之间重复 | 下沉到 `packages/base/src/actions.ts`，compiler 复用 | 外部控件不必依赖 compiler 才能处理 actions |
| 外部控件入口分散在 base 内部路径 | 增加 `@pergamon/base/extensions`，集中 `ControlPlugin` / `ControlRendererRegistry` | opaque/外部控件有稳定入口 |
| compiler/runtime 的包依赖没有声明 | 在 source package.json 补 `@pergamon/base` / `@pergamon/config` 依赖 | 朝可拆分发布前进，避免隐式依赖 |
| demo/Astro 仍是 Kasignetes 包名与日志 | `pergamon-demo`、`pergamon-astro-adapter`、Pergamon 日志 | 可运行入口不再使用旧品牌 |
| 发布包在代码重构后可能过期 | 重新生成 `pergamon-0.1.0.tgz` | 发布包与源码一致 |

## 2. 有意保留的历史债务

这些不影响 opaque 施工，暂时不处理：

| 债务 | 原因 | 后续 |
|---|---|---|
| `docs/01`–`docs/12` 中仍有 Kasignetes/Primitive 叙述 | 它们是研究/阶段记录，不是当前 API 文档 | 在文档地图标记为历史，不批量改写 |
| L1–L3 demo 的文案、品牌、旧构建结构 | 它们是回归测试和历史验证资产 | 只保持可构建，不追新品牌 |
| `demo/dist/` 与旧 demo 页面 | 生成物/原型 | 不纳入发布包 |
| `apps/l4/custom/media.ts` 与 L4 耦合 | 它是接口覆盖测试，不是正式 external package | 外部控件协议稳定后迁移到 `examples/` 或独立包 |
| source packages 内部仍使用相对路径 | 当前通过单包 `pergamon` 发布 | API 稳定后再拆 `@pergamon/*` 独立包 |
| release build 依赖本机 TypeScript 缓存 | 保证当前可离线构建 | 增加 vendored toolchain 或 CI 固定版本 |
| 没有正式 CLI | 当前用宿主脚本构建 | 发布稳定后做 `pergamon build/dev` |
| JSON Schema 只服务编辑器，没有运行时 validator | 代码内已有语义校验 | 以后可引入 AJV 或自研校验 |
| 没有 dangling resource 检查 | 初版接受 opaque 自己 cascade | 见外部控件计划 Phase 3/6 |
| E2E 依赖本地 server/CDP | 现有测试方式 | 后续容器化/CI 化 |

## 3. 与 opaque 直接相关的边界债

以下问题必须在 opaque 实现前定稿，而不是施工中临时决定：

1. **一个根结点还是两个结点**
   - 结论：opaque 是一个控件结点 + 私有 surface，不能把 canvas 作为平级 tracked node。
2. **根是否被跟踪**
   - 结论：根结点必须在 `Scene` 中用于布局/scope/dispose；内部子树不跟踪。
3. **叶子约束**
   - 结论：opaque 是 Pergamon 树的叶子，内部不得混入 Pergamon 子对象。
4. **RAII 合同**
   - 结论：`dispose` 必须幂等；`suspend/resume/resize/update` 可选但推荐；初版不做 dangling 检查。
5. **静态 fallback**
   - 结论：必须允许 `staticMarkup`/poster；否则博客首屏/无 JS 没有内容。
6. **动作与消息**
   - 结论：只通过根 ID 的 action/message/port 联动；内部对象没有 Pergamon ID。

## 4. 当前已知风险

- `ControlRendererRegistry` 与 opaque 的关系尚未定稿：应把 opaque 作为更严格的 renderer 形态，还是独立注册表？
- `Scene.nodes` 目前索引所有 tracked 结点；opaque 需要显式“只注册根、不遍历内部”的语义。
- `Scene.dispose()` 只处理 tracked 根和 `addCleanup`；opaque 根必须进入同一清理路径。
- `ResourceScope` 已有错误隔离，但 opaque 内部资源不可见；需要明确“错误只记录，不阻止兄弟清理”。
- 历史文档中的 `Primitive` 仍可能误导新读者，但当前发布 API 已不使用该名称。

## 5. 验收

- `npm run check`
- `npm run test:unit`
- `npm run test:release`
- L1–L4 构建仍通过
- 发布包 `.d.ts` 不再出现 `Primitive`
- 浏览器构建四条链路都使用共享 builder

## 6. 结论

本轮清掉的是**对象命名、扩展入口、重复构建逻辑和包名噪声**。  
opaque 真正需要的边界语义（单根、叶子、RAII、静态 fallback、action/message 端口）已经记录为施工前置条件；不在本轮伪造实现。
