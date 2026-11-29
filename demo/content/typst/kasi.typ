// Kasignetes Typst 组件库（最小版）
// 目标：同一份源码在 HTML target 输出语义 HTML；仅 SVG 能表达的图形用 html.frame 内嵌。

#let kasi-accent = rgb("#555500")
#let kasi-ink = rgb("#303030")

#let kasi-doc(body) = context {
  if target() == "html" {
    html.elem("div", attrs: (class: "typst-flow"), body)
  } else {
    body
  }
}

#let kasi-canvas(body, caption: none, width: 14cm) = context {
  if target() == "html" {
    html.elem("figure", attrs: (class: "typst-frame"), {
      html.frame(block(width: width, body))
      if caption != none {
        html.elem("figcaption", attrs: (class: "typst-frame-caption"), caption)
      }
    })
  } else {
    figure(body, caption: caption)
  }
}

#let kasi-note(body) = context {
  if target() == "html" {
    html.elem("aside", attrs: (class: "typst-note"), body)
  } else {
    block(fill: kasi-accent.lighten(92%), stroke: kasi-accent, inset: 10pt, radius: 3pt, body)
  }
}
