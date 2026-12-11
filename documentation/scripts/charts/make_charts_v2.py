"""Charts for the documentation. Data: evaluation/data/*.csv (copied from the
server's docs/coordinator/CONVERSATION_EVAL.md). Output: evaluation/charts/*.svg"""
import csv, pathlib
import matplotlib
matplotlib.use("Agg")
from matplotlib import font_manager as fm, pyplot as plt
ROOT = pathlib.Path(__file__).resolve().parents[2]
for f in (ROOT / "assets/fonts/v2").glob("IBMPlexSans-*.ttf"):
    fm.fontManager.addfont(str(f))
plt.rcParams.update({"font.family": "IBM Plex Sans", "svg.fonttype": "path",
                     "axes.spines.top": False, "axes.spines.right": False})
INK, INK2, INK3, LINE = "#0F1222", "#3D4456", "#6B7385", "#D5D9E2"
BEFORE, AFTER = "#C3C8D3", "#4C35C9"
OUT = ROOT / "evaluation/charts"; OUT.mkdir(parents=True, exist_ok=True)

def rows(name):
    with open(ROOT / "evaluation/data" / name) as fh:
        return list(csv.DictReader(fh))

def cs7():
    r = rows("cs7_w1.csv")
    dev_b, dev_a = r[0], r[1]
    panels = [
        ("False cards on negative cases", [int(dev_b["false_cards"]) / 26 * 100, int(dev_a["false_cards"]) / 26 * 100],
         ["4 of 26", "1 of 26"], "%"),
        ("Invalid model answers per call", [42 / 70 * 100, 0.0], ["42 of 70", "0 of 48"], "%"),
        ("Median latency of a card draft", [9.85, 3.85], ["9.8–9.9 s", "3.7–4.0 s"], "s"),
    ]
    fig, axes = plt.subplots(1, 3, figsize=(7.4, 2.05), dpi=200)
    for ax, (title, vals, labels, unit) in zip(axes, panels):
        y = [1, 0]
        ax.barh(y, vals, height=0.56, color=[BEFORE, AFTER], edgecolor="white", linewidth=2)
        top = max(vals) * 1.55 or 1
        for yi, v, lab in zip(y, vals, labels):
            ax.text(v + top * 0.025, yi, lab, va="center", ha="left", fontsize=8, color=INK)
        ax.set_xlim(0, top); ax.set_yticks(y, ["Before", "CS7-W1"], fontsize=8, color=INK2)
        ax.set_title(title, fontsize=8.6, color=INK, loc="left", fontweight="semibold", pad=6)
        ax.tick_params(axis="x", labelsize=7, colors=INK3, length=0)
        ax.tick_params(axis="y", length=0)
        ax.spines["left"].set_color(LINE); ax.spines["bottom"].set_visible(False)
        ax.xaxis.set_visible(False)
    fig.tight_layout(w_pad=2.2)
    fig.savefig(OUT / "v2" / "cs7_w1.svg", transparent=True)

def stability():
    labels = ["Before (16ddf50)", "After, run 1", "After, run 2"]
    dev = [(5, 10), (13, 13), None]; hold = [(8, 12), (13, 14), (27, 28)]
    fig, ax = plt.subplots(figsize=(3.6, 2.1), dpi=200)
    xs = range(3)
    for x, d, h in zip(xs, dev, hold):
        if d: ax.plot(x - 0.12, d[0] / d[1] * 100, "o", ms=7, color=AFTER, mec="white", mew=1.5)
        if d: ax.annotate(f"{d[0]}/{d[1]}", (x - 0.12, d[0] / d[1] * 100), xytext=(-8, 0), textcoords="offset points", ha="right", va="center", fontsize=7.4, color=INK)
        ax.plot(x + 0.12, h[0] / h[1] * 100, "s", ms=7, color="#0E7C86", mec="white", mew=1.5)
        ax.annotate(f"{h[0]}/{h[1]}", (x + 0.12, h[0] / h[1] * 100), xytext=(8, 0), textcoords="offset points", ha="left", va="center", fontsize=7.4, color=INK)
    ax.set_xticks(list(xs), labels, fontsize=7.4, color=INK2); ax.set_ylim(40, 105); ax.set_xlim(-0.6, 2.6)
    ax.set_ylabel("Cases passed (%)", fontsize=7.4, color=INK2)
    ax.tick_params(labelsize=7, colors=INK3, length=0); ax.spines["left"].set_color(LINE); ax.spines["bottom"].set_color(LINE)
    ax.grid(axis="y", color=LINE, lw=0.5); ax.set_axisbelow(True)
    ax.plot([], [], "o", color=AFTER, label="dev cases"); ax.plot([], [], "s", color="#0E7C86", label="holdout cases")
    ax.legend(frameon=False, fontsize=7.2, loc="lower right")
    fig.tight_layout(); fig.savefig(OUT / "v2" / "stability.svg", transparent=True)

cs7(); stability(); print("charts ok")
