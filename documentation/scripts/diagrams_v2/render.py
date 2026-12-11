"""Render diagrams/v2/*.svg to 2x PNG previews through Typst (same SVG engine and fonts as the PDF)."""
import pathlib, sys, typst, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[2]
names = sys.argv[1:] or [p.stem for p in (ROOT / "diagrams/v2").glob("*.svg")]
for n in names:
    src = ROOT / "diagrams/v2" / f"{n}.svg"
    doc = f'#set page(width: auto, height: auto, margin: 0pt)\n#image("/diagrams/v2/{n}.svg")\n'
    t = ROOT / "scripts/diagrams_v2/_r.typ"; t.write_text(doc)
    typst.compile(str(t), output=str(ROOT / "diagrams/v2" / f"{n}.png"), format="png", ppi=288,
                  font_paths=[str(ROOT / "assets/fonts/v2")], root=str(ROOT))
    t.unlink(); print("png", n)
