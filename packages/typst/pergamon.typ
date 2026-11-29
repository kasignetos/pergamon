// Pergamon 内容包装。early version：本地文件，不打包。
// 作者通过模块限定访问：pergamon.html[...] / pergamon.svg[...]
// 它只描述内容表示，不决定位置、容器或溢出。

#let html-module = html

#let doc(body) = context {
  if target() == "html" {
    html-module.elem("div", attrs: (class: "typst-flow"), body)
  } else {
    body
  }
}

// 语义流内容：标题、段落、表格、公式等。
#let html(body) = context {
  if target() == "html" {
    html-module.elem("div", attrs: (class: "pergamon-html"), body)
  } else {
    body
  }
}

// 图形内容：HTML 中内联 SVG；SVG/PDF 中保持 figure。
#let pergamon-content-width = 12cm

#let svg(
  body,
  caption: none,
  alt: none,
) = context {
  if target() == "html" {
    html-module.elem(
      "figure",
      attrs: (
        class: "pergamon-svg typst-frame",
        role: "group",
        "aria-label": alt,
      ),
    )[
      #html-module.frame(block(width: pergamon-content-width, body))
      #if caption != none {
        html-module.elem(
          "figcaption",
          attrs: (class: "pergamon-svg-caption typst-frame-caption"),
          caption,
        )
      }
    ]
  } else {
    figure(body, caption: caption)
  }
}
