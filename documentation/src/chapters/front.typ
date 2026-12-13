#import "../theme.typ": *

#let front-title(body) = block(spacing: 0pt, below: 3mm,
  text(font: sans, size: 24pt, weight: 600, fill: ink, tracking: -0.015em, body))
#let front-sub(body) = block(spacing: 0pt, below: 4mm,
  text(font: sans, size: 11pt, weight: 600, fill: ink, body))
#let front-page(body) = page(header: none, footer: none,
  margin: (inside: 22mm, outside: 22mm, top: 22mm, bottom: 18mm), { set par(first-line-indent: 0pt, justify: false); body })

// ---------------- Acknowledgements ----------------
#let pen = "Mrs Saint Delafield"
#front-page[
  #v(40mm)
  #front-title[Acknowledgements]
  #v(6mm)
  #block(width: 128mm, {
    set par(justify: false, leading: 0.78em, spacing: 1.2em)
    set text(font: serif, size: 11pt, fill: ink, hyphenate: false)
    [We want to thank Professor Franca Garzotto for a course that let us build something real, with technologies most of us had never used before. Having designers and engineers in the same team is what we learned most from: the designers got into the way engineers work, and we engineers started thinking about design, about the people who use what we build, and about where a product can go after the exam.]
    parbreak()
    [We also want to thank our tutor, Thomas Schoegje, who followed us all semester, pointed us to a different approach every time we got stuck, and helped us a lot with the Demo Madness.]
  })
  #v(14mm)
  #text(font: serif, size: 10.5pt, style: "italic", fill: ink2)[With gratitude,]
  #v(4mm)
  #set text(hyphenate: false)
  #grid(columns: (62mm, 62mm), column-gutter: 8mm, row-gutter: 5mm,
    ..("Matteo Cesandri", "Francesco Giuseppe Orlando", "Matias Chialva", "Gabriele Nicolò").map(n =>
      text(font: pen, size: 30pt, fill: rgb("#1E2A6B"), n)))
  #v(8mm)
  #text(font: "Caveat", size: 17pt, fill: violet)[#text(fill: rgb("#D6336C"))[♥] #h(3pt) Ctrl+Alt+Design]
]

// ---------------- The team and members' contribution ----------------
#let person(photo, name, role) = block(breakable: false, width: 100%, {
  set par(justify: false, leading: 0.45em, first-line-indent: 0pt)
  set text(hyphenate: false)
  box(width: 24mm, height: 24mm, radius: 12mm, clip: true,
    image("../../assets/team/" + photo, width: 24mm, height: 24mm, fit: "cover"))
  v(3.5mm)
  text(font: sans, size: 9.6pt, weight: 600, fill: ink, name)
  linebreak()
  text(font: sans, size: 7.6pt, fill: ink3, role)
})

// contribution data, as stated by the team (10 Dec 2026)
#let team = (
  ("Matteo Cesandri", c-matteo),
  ("Francesco Giuseppe Orlando", c-francesco),
  ("Matias Chialva", c-mathias),
  ("Gabriele Nicolò", c-gabriele),
)
#let areas = (
  ([Web app as delivered: interface, UX, user flows and scenarios], (100, 0, 0, 0)),
  ([Discord and Slack integration], (20, 0, 40, 40)),
  ([Azure deployment], (60, 0, 20, 20)),
  ([Conversational strategies], (50, 0, 20, 30)),
  ([Figma], (45, 45, 0, 10)),
  ([Design system], (0, 100, 0, 0)),
  ([Demo Madness video], (100, 0, 0, 0)),
  ([Demo Madness slides], (100, 0, 0, 0)),
  ([Demo Madness pitch], (0, 100, 0, 0)),
  ([Slides for the tutoring sessions], (0, 0, 0, 100)),
  ([Final documentation (this document)], (100, 0, 0, 0)),
  ([Final video], (100, 0, 0, 0)),
  ([Final presentation], (100, 0, 0, 0)),
  ([Flipbook (digital book of this document)], (100, 0, 0, 0)),
)
#let bar(split) = {
  let segs = ()
  for (i, p) in split.enumerate() {
    if p > 0 { segs.push((p, team.at(i).at(1))) }
  }
  box(width: 100%, height: 11pt, grid(
    columns: segs.map(s => s.at(0) * 1fr),
    column-gutter: 1.2pt,
    ..segs.enumerate().map(((k, s)) => {
      let first = k == 0
      let last = k == segs.len() - 1
      box(width: 100%, height: 11pt, fill: s.at(1),
        radius: (left: if first { 2pt } else { 0pt }, right: if last { 2pt } else { 0pt }),
        align(left + horizon, pad(left: 5pt,
          text(font: mono, size: 7.2pt, weight: 500, fill: white, str(s.at(0)) + "%"))))
    })))
}

#front-page[
  #front-title[The team]
  #block(width: 130mm, spacing: 0pt, text(font: serif, size: 10.5pt, fill: ink2)[Group 17, Ctrl+Alt+Design. Four students of the Advanced User Interfaces course at Politecnico di Milano, tutored by Thomas Schoegje in the Wednesday 14:30 lab.])
  #v(5mm)
  #grid(columns: (1fr,) * 4, column-gutter: 6mm,
    person("matteo-cesandri.jpg", "Matteo Cesandri", [Computer Science and Engineering, EIT Digital track in Data Science]),
    person("francesco-orlando.jpg", "Francesco Giuseppe Orlando", [Interaction & Product Designer]),
    person("mathias-chialva.jpg", "Matias Chialva", [Computer Science and Engineering]),
    person("gabriele-nicolo.jpg", "Gabriele Nicolò", [Computer Science and Engineering]),
  )
  #v(5mm)
  #line(length: 100%, stroke: 0.5pt + rule-c)
  #v(4mm)
  #front-title[Members' contribution]
  #block(width: 140mm, spacing: 0pt, text(font: serif, size: 10pt, fill: ink2)[Share of the work on each part of the project, as agreed by the four of us. The paragraphs on the next page list, for each member, the parts they were responsible for and the parts they contributed to.])
  #v(4mm)
  // legend
  #{
    set text(font: sans, size: 7.8pt, fill: ink2)
    for (name, c) in team {
      box(baseline: 1pt, rect(width: 8pt, height: 8pt, radius: 1.5pt, fill: c))
      h(4pt); name; h(14pt)
    }
  }
  #v(4mm)
  #grid(columns: (58mm, 1fr), column-gutter: 6mm, row-gutter: 1.8mm, align: (left + horizon, left + horizon),
    ..areas.map(((label, split)) => (text(font: sans, size: 8.2pt, fill: ink, label), bar(split))).flatten())
]

#let member(name, color, resp, contrib) = (
  text(font: sans, size: 10pt, weight: 600, fill: ink, {
    box(baseline: 1pt, rect(width: 8pt, height: 8pt, radius: 1.5pt, fill: color)); h(5pt); name }),
  {
    set par(justify: false, first-line-indent: 0pt, leading: 0.62em)
    set text(font: serif, size: 10pt, fill: ink)
    [#text(font: sans, size: 8pt, weight: 600, fill: violet)[RESPONSIBLE] #h(3pt) #resp]
    if contrib != none { v(1.6mm); [#text(font: sans, size: 8pt, weight: 600, fill: ink2)[CONTRIBUTOR] #h(3pt) #contrib] }
  },
)

#front-page[
  #front-title[Who did what]
  #v(5mm)
  #table(columns: (42mm, 1fr), inset: (x: 0pt, y: 4mm), column-gutter: 5mm, align: (left + top, left + top),
    stroke: (x, y) => (top: if y == 0 { none } else { 0.5pt + rule-c }, bottom: none, left: none, right: none),
    table.header(text(font: sans, size: 8pt, weight: 600, fill: ink2)[MEMBER], text(font: sans, size: 8pt, weight: 600, fill: ink2)[TASKS]),
    ..member("Matteo Cesandri", c-matteo,
      [the web app as delivered (interface, UX, user flows and scenarios, chapter 4 and section 5 on the web app); the conversational strategies (section 4.5); the Azure deployment; the Demo Madness video and slides; the final documentation (this document) and its flipbook edition; the final video; the final presentation. Figma together with Francesco.],
      [the Discord and Slack integration.]),
    ..member("Francesco Giuseppe Orlando", c-francesco,
      [the design system; the Figma work together with Matteo, including the UNG model (figure 2.1) and the design files of the app; the Demo Madness pitch.],
      none),
    ..member("Matias Chialva", c-mathias,
      [the Discord and Slack integration, together with Gabriele (section 5 on Discord, Slack and voice).],
      [the conversational strategies; the Azure deployment.]),
    ..member("Gabriele Nicolò", c-gabriele,
      [the Discord and Slack integration, together with Matias; the slides for the tutoring sessions.],
      [the conversational strategies; the Azure deployment; Figma.]),
  )
]

// ---------------- Contents ----------------
#front-page[
  #front-title[Contents]
  #v(5mm)
  #set block(spacing: 0.22em)
  #show outline.entry.where(level: 1): it => {
    v(5pt)
    link(it.element.location(), grid(columns: (11mm, 1fr, auto), align: (left + bottom, left + bottom, right + bottom),
      text(font: mono, size: 9pt, weight: 500, fill: violet,
        if it.element.numbering != none { str(counter(heading).at(it.element.location()).first()) }),
      text(font: sans, size: 10.5pt, weight: 600, fill: ink, it.element.body),
      text(font: mono, size: 9pt, fill: ink, it.page())))
  }
  #show outline.entry.where(level: 2): it => link(it.element.location(),
    pad(left: 11mm, top: 0pt, grid(columns: (1fr, auto),
      text(font: sans, size: 8.8pt, weight: 400, fill: ink2, it.element.body),
      text(font: mono, size: 8pt, fill: ink3, it.page()))))
  #columns(2, gutter: 10mm, outline(title: none, depth: 2))
]
