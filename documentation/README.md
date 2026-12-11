# Cadence documentation workspace

- Source: src/main.typ (Typst). Build: `python scripts/build_pdf.py src/main.typ output/documentation.pdf` (needs the `typst` Python package; fonts in assets/fonts/book).
- Diagrams: diagrams/plantuml/*.puml -> `java -jar plantuml.jar -tsvg -o ../rendered *.puml`; UNG: scripts/diagrams/ung.py.
- Charts: scripts/charts/make_charts.py (data in evaluation/data).
- Channel examples: scripts/channels/make_chats.py. Devices: scripts/devices.py, scripts/cutout.py.
- Flipbook: reader/ (see reader/README.md). `npm ci && npm run build` -> reader/dist, static files for GitHub Pages or Vercel.
- Review: review/*.md.
