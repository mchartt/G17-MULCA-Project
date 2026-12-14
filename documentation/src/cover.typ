#import "theme.typ": *

// Cover. White institutional band on top (logos), the Cadence mark on ink,
// then title, members with emails and the abstract, as the course asks.
#let cv-muted = rgb("#A4A9C2")
#let cv-rule = rgb("#2C3050")

#let logo-slot(key, file, label, h) = if sys.inputs.at(key, default: "0") == "1" {
  image(file, height: h)
} else {
  text(font: sans, size: 9pt, weight: 600, fill: white, label)
}

#let cover(abstract: [], members: ()) = {
  page(margin: 0pt, header: none, footer: none,
    // The Cadence mark is the vector logo placed over its glow in the background.
    background: {
      image("../assets/cover/cover-bg.jpg", width: 100%, height: 100%)
      place(top + left, dx: 77.73mm, dy: 72.10mm,
        image("../assets/brand/cadence-mark.svg", width: 51.24mm))
    })[
    #set par(first-line-indent: 0pt, justify: false)
    // institutional band
    #place(top + left, dx: 26mm, dy: 0mm, box(width: 158mm, height: 30mm, align(horizon,
      grid(columns: (auto, auto, 1fr, auto), column-gutter: 7mm, align: horizon,
        logo-slot("polimi", "../assets/logos/polimi-white.svg", [Politecnico di Milano], 10.5mm),
        logo-slot("i3lab", "../assets/logos/i3lab-white.svg", [i3Lab], 12mm),
        [],
        align(right, {
          set par(leading: 0.5em)
          text(font: sans, size: 7.6pt, weight: 600, fill: white, [Advanced User Interfaces])
          linebreak()
          text(font: sans, size: 7.2pt, fill: cv-muted, [Academic year 2026–27])
        })))))
    #place(top + left, dx: 26mm, dy: 30mm, line(length: 158mm, stroke: 0.5pt + cv-rule))
    // title block
    #place(top + center, dy: 141mm, stack(dir: ttb, spacing: 0pt,
      align(center, text(font: mono, size: 7.4pt, weight: 500, fill: rgb("#9C94F0"), tracking: 0.14em,
        [PROJECT DOCUMENTATION])),
      v(6mm),
      align(center, text(font: sans, size: 60pt, weight: 600, fill: white, tracking: -0.035em,
        top-edge: "cap-height", bottom-edge: "baseline", "Cadence")),
      v(6.5mm),
      align(center, text(font: serif, size: 13.5pt, style: "italic", fill: rgb("#D6D8E8"),
        [A proactive coordinator for project groups of peers])),
      v(6mm),
      align(center, text(font: sans, size: 8.4pt, fill: cv-muted,
        [Ctrl+Alt+Design #h(5pt) · #h(5pt) Group 17 #h(5pt) · #h(5pt) December 2026])),
    ))
    // members and abstract
    #place(top + left, dx: 26mm, dy: 203mm, block(width: 158mm, {
      line(length: 100%, stroke: 0.5pt + cv-rule)
      v(4mm)
      grid(columns: (1fr,) * 4, column-gutter: 3mm, row-gutter: 1.5mm,
        ..members.map(m => text(font: sans, size: 8.6pt, weight: 600, fill: white, hyphenate: false, m.at(0))),
        ..members.map(m => text(font: sans, size: 6.9pt, fill: cv-muted, m.at(2))))
      v(4mm)
      line(length: 100%, stroke: 0.5pt + cv-rule)
      v(5mm)
      grid(columns: (26mm, 1fr), column-gutter: 6mm,
        text(font: sans, size: 7.6pt, weight: 600, fill: white, [Abstract]),
        {
          set par(justify: true, leading: 0.56em)
          text(font: serif, size: 8.2pt, fill: rgb("#C9CDDC"), abstract)
        })
    }))
    #place(bottom + left, dx: 26mm, dy: -12mm, block(width: 158mm,
      grid(columns: (1fr, 1fr), text(font: sans, size: 7pt, fill: rgb("#6E7393"), [Politecnico di Milano · i3Lab]),
        align(right, text(font: sans, size: 7pt, fill: rgb("#6E7393"), [Tutor: Thomas Schoegje])))))
  ]
}
