---
title: 控件实验室
summary: 五种控件的结构化状态、外观配置、回调注册与跨画布挂载。
order: 1
kind: 实验
lab: widgets
---

## RootWidget

五个控件都是 `RootWidget` 的子类：按键、复选框、开关、滑块/进度条、汉堡菜单。它们共享同一套 `state`、`appearance`、`on(activity, callback)` 接口。

页面下方由模块动态挂载一个 `RootCanvas`：导航预览、内容预览、工具栏预览各放一组控件，验证“控件能被画进任意界面原语”。
