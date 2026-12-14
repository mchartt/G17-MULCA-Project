import sys, typst, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
src = sys.argv[1] if len(sys.argv) > 1 else "src/main.typ"
out = sys.argv[2] if len(sys.argv) > 2 else "output/documentation.pdf"
# optional images produced by other steps: compile without them if missing
inputs = {"hero": "1" if (ROOT / "assets/devices/v2/hero.png").exists() else "0",
          "polimi": "1" if (ROOT / "assets/logos/polimi-white.svg").exists() else "0",
          "i3lab": "1" if (ROOT / "assets/logos/i3lab-white.svg").exists() else "0"}
typst.compile(str(ROOT / src), output=str(ROOT / out),
              font_paths=[str(ROOT / "assets/fonts/v2"), str(ROOT / "assets/fonts/ui")],
              root=str(ROOT), sys_inputs=inputs)
print("built", out)
