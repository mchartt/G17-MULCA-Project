# Cadence documentation — design system v2 (10 Dec 2026)

Replaces v1 (night violet + gold foil + topo lines + Newsreader/Schibsted), which the team rejected as childish and generic.

## Direction: "engineering report"
Precise, calm, trustworthy. Think of a well-made technical annual report from a serious software company: white paper, a strict grid, one deep ink colour, one violet accent taken from the app, real product imagery, no decoration that does not carry information. Confidence comes from alignment, measured whitespace and exact numbers, not from ornaments.

## Type (Google Fonts, OFL) — assets/fonts/v2
- IBM Plex Sans (300/400/500/600/700): headings, captions, tables, labels, diagrams, UI chrome.
- Source Serif 4 (300/400/600, italic 400): running body text 10 pt, leading 1.45; ledes in italic 12 pt.
- IBM Plex Mono (400/500/600): numbers in tables, figure numbers, code, chapter numbers.
Rules: sentence case everywhere; no all-caps labels; no letter-spaced eyebrows; numbers tabular.

## Colour
- ink #0F1222 (text, cover background)
- ink-2 #3D4456 (secondary text)
- ink-3 #6B7385 (captions, meta)
- rule #D5D9E2 (hairlines 0.5 pt)
- mist #F4F5F8 (panel fill, table header fill if any)
- paper #FFFFFF
- violet #4C35C9 (the app's action colour: accent, links, highlights, one per figure at most)
- violet-soft #ECE9FB (accent fill)
- positive #17803D, warning #9A5A00, negative #C0322B (only in data)
- member colours (team chart): Matteo #4C35C9, Francesco #0E7C86, Mathias #C2410C, Gabriele #5B6478
- persona colours in scenarios stay those of the app (m1 #B84E00, m2 #0072B2, m3 #00785A, m4 #A8477F, m5 #7A5F00)

## Shapes
Radius 3 pt on frames and panels (screens 4 pt). Hairline 0.5 pt rule. No shadows in the PDF except on device mockups. No gradients, no textures, no glass.

## Diagrams
White background, Plex Sans 9–10 pt, boxes with 0.75 pt ink-3 stroke and 3 pt radius, white or mist fill; the one element the diagram is about in violet-soft with violet stroke. Orthogonal connectors 0.75 pt ink-2, never crossing, never overlapping text; arrowheads small and solid. Icons: Tabler Icons (MIT), outline 1.5 px stroke, ink-2, 14–16 px, used only to identify actors/systems (user, Discord, Slack, server, database, model, browser, cloud). Legends only when needed.

## Imagery
Real screenshots only, cropped to the element being discussed, framed with a 0.5 pt rule, radius 4 pt. Device mockups (MacBook Pro, iPhone with Dynamic Island) drawn by us, photographic quality, transparent background, soft contact shadow.

## Page
A4, mirrored margins (inner 22 mm, outer 62 mm with a 42 mm side column for notes), body column ~126 mm. Chapters start on a new page (no blank filler pages, no full-bleed openers): Plex Mono number in violet, Plex Sans 30 pt title, Source Serif italic lede, a hairline. Running header Plex Sans 7.5 pt ink-3. Page numbers Plex Mono.
