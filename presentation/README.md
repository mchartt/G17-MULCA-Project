# Final presentation

Cadence, Ctrl+Alt+Design (group 17), Advanced User Interfaces 2026–27.

- `Cadence_G17_Final_Presentation.pptx`: the deck, 26 slides, with the speaker notes (timing for each slide).
- `Cadence_G17_Final_Presentation.pdf`: the same 26 slides as a PDF.
- `Cadence_Logo_Vector.svg`: the Cadence logo.
- `source/`: the HTML the slides are made from.

Slide 21 shows scenario G, a simulated Discord chat written by the team, the same images as figures 4.14–4.17 of the documentation (`documentation/assets/screenshots/channel-examples/crisi29-*.png`).

Slides 13–16 and 18 show the current web app with a simulated group and fixed card text; slide 17 shows captures of the team's own Discord server and Slack workspace; the first two columns of slide 19 come from the live test of 22 December with a simulated group. The sources are the files of the documentation in `documentation/assets/screenshots/`.

## Build

The slides are HTML pages captured at 3840×2160 and placed full-bleed in the PPTX and the PDF.

```bash
cd presentation/source
npm i playwright && npx playwright install chromium   # first time only
node shoot.js 2            # all slides -> out/s01.png … s26.png (add e.g. "21" to capture one slide)
pip install python-pptx pillow
python build.py $(seq 1 26)   # out/*.png -> jpg/, then ../Cadence_G17_Final_Presentation.pptx and .pdf
```

`build.py` converts only the slides passed as arguments and reuses the JPGs already in `jpg/` for the others, so a full build needs all 26 numbers.

## Logos

All logos in the deck are vectors: `source/assets/cadence-mark.svg` (Cadence), `polimi_w.svg` (official file from polimi.it), `i3lab.svg` / `i3lab_w.svg` (vector trace of the logo on i3lab.polimi.it, light and dark), and the tool icons (svg-logos, CC0).
