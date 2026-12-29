# pergamon

Pergamon 0.1.0 第一版发布包：三原语静态 Web 框架、JSONC 配置、IR 编译、静态 hydration、opaque 控件、动画与 native devtools。

## 安装

```bash
npm install pergamon
```

## 入口

```ts
import { ... } from 'pergamon/base';
import { ... } from 'pergamon/config';
import { ... } from 'pergamon/compiler';
import { ... } from 'pergamon/runtime';
```

- `pergamon/base`：三原语、IR、renderer、内容 provider；
- `pergamon/config`：JSONC 入口/引用树/校验；
- `pergamon/compiler`：ElementRegistry/JSONC → IR；
- `pergamon/runtime`：浏览器静态 HTML hydration 与站内导航；
- `pergamon/devtools`：原生调试窗口/opaque launcher；
- `pergamon/base/extensions`：外部控件 renderer/opaque 类型与注册表；
- `pergamon/base/node`：IR binary；
- `pergamon/schema/pergamon.schema.json`；
- `pergamon/styles/base.css`；
- `pergamon/typst/pergamon.typ`。

## 最小使用

完整可运行样例在仓库 `examples/minimal`：

```bash
npm install
npm run build
```

## 版本

- 0.1.0：第一次发布包，API 仍可能调整；
- 外部控件协议尚未完成，当前 `extensions` 是稳定的接入起点。

## License

UNLICENSED. 当前尚未选择开源许可证。
