## 关于引用树

`about.page.jsonc` 的 `blocks` 里又引用了一个 `about.block.jsonc`。解析器按“当前文件所在目录”解析相对路径，并检测循环、越界和非法 `$file` 节点。

这样配置文件可以拆小，但入口仍然只有一个。
