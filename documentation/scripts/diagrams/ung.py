"""UNG diagram (Lesson 2 notation: stakeholder -has-> need, goal -satisfies-> need,
context and constraints attached to goals). Deterministic layout; needs and goals
are ordered so every N->G edge is monotone and no two lines cross or overlap.
Content: FigJam PRESENTATION section 01 (UNG), checked 24 Nov 2026."""
import pathlib
from PIL import ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[2]
F = {w: ImageFont.truetype(str(ROOT / f"assets/fonts/book/SchibstedGrotesk-{w}.ttf"), 100) for w in ("Regular", "SemiBold", "Bold")}
def tw(s, size, w="Regular"): return F[w].getlength(s) * size / 100
def wrap(s, size, width, w="Regular"):
    out, cur = [], ""
    for word in s.split():
        t = (cur + " " + word).strip()
        if tw(t, size, w) <= width or not cur: cur = t
        else: out.append(cur); cur = word
    out.append(cur); return out
esc = lambda s: s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
INK, INK2, INK3, LINE, ACT, IRIS, IRISBG, ACTS, CAN = "#15181E", "#4A5361", "#667080", "#C9CFDA", "#4C35C9", "#6140E8", "#F3F0FE", "#EEEBFD", "#F6F7F9"
svg = []
def box(x, y, w, h, fill, stroke, dash=False, r=8, sw=1):
    d = ' stroke-dasharray="4 3"' if dash else ""
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
def text(x, y, s, size, w="Regular", fill=INK, anchor="start"):
    fw = {"Regular": 400, "SemiBold": 600, "Bold": 700}[w]
    svg.append(f'<text x="{x}" y="{y}" font-family="Schibsted Grotesk" font-weight="{fw}" font-size="{size}" fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')
def label_box(x, y, w, tag, title, size=9.2, fill="#FFFFFF", stroke=LINE, tagfill=ACT, dash=False, pad=7):
    lines = wrap(title, size, w - 2 * pad - tw(tag, size, "Bold") - 5)
    h = pad * 2 + len(lines) * size * 1.25
    box(x, y, w, h, fill, stroke, dash)
    text(x + pad, y + pad + size * 0.92, tag, size, "Bold", tagfill)
    tx = x + pad + tw(tag, size, "Bold") + 5
    for i, l in enumerate(lines): text(tx, y + pad + size * 0.92 + i * size * 1.25, l, size, "Regular", INK)
    return h
def path(pts, color=INK2, dash=False, arrow=False, sw=1.1):
    d = " ".join(("M" if i == 0 else "L") + f"{x:.1f} {y:.1f}" for i, (x, y) in enumerate(pts))
    da = ' stroke-dasharray="4 3"' if dash else ""
    ah = ' marker-end="url(#ah)"' if arrow else ""
    svg.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}"{da}{ah}/>')
def pill(x, y, s, color=INK2):
    w = tw(s, 7.4, "SemiBold") + 10
    box(x - w / 2, y - 7, w, 14, "#FFFFFF", LINE, r=7, sw=0.8)
    text(x, y + 2.6, s, 7.4, "SemiBold", color, "middle")

W = 760
NEEDS = [("N1", "Read the assignment the same way", ["G1"]),
         ("N2", "Know who is doing what, and by when", ["G2"]),
         ("N6", "Share the organising", ["G2", "G7"]),
         ("N7", "Get help without being told what to do", ["G7", "G6"]),
         ("N3", "Find out early if my part waits for someone else's", ["G3"]),
         ("N4", "Decide once, and remember why", ["G4"]),
         ("N5", "Keep up without reading every message", ["G5"]),
         ("N8", "See how we are working as a group, without scores", ["G5"])]
GOALS = {"G1": "Turns the assignment into a charter the group confirms",
         "G2": "Spots tasks without an owner or a date and proposes them",
         "G7": "Speaks only when it helps; members can say whether it did",
         "G6": "Changes nothing without a member's click, and says why it stepped in",
         "G3": "Checks links between tasks and deadlines on its own, warns in time",
         "G4": "Offers to close open choices, keeps the reason, recalls it",
         "G5": "Sums up what changed and what is open; shows how the group works"}
GORDER = ["G1", "G2", "G7", "G6", "G3", "G4", "G5"]
top = 70
# column x
xs_st, ws_st = 10, 150
xg_need, wg_need = 180, 120
xn, wn = 330, 175
xg, wgoal = 560, 190
# headers
for x, s in [(xs_st, "Stakeholders"), (xg_need, "General need"), (xn, "Needs (properties of the users)"), (xg, "Goals (properties of Cadence)")]:
    text(x, 22, s, 10, "Bold", INK)
svg.append(f'<line x1="10" y1="32" x2="{W-10}" y2="32" stroke="{INK}" stroke-width="0.9"/>')
# needs column
ny, nh, gapn = {}, {}, 9
y = top
for tag, title, _ in NEEDS:
    h = label_box(xn, y, wn, tag, title)
    ny[tag] = y; nh[tag] = h; y += h + gapn
need_bottom = y - gapn
# goal y = mean centre of its needs; then push down to avoid overlap
gy, gh = {}, {}
prev = top - 20
for g in GORDER:
    cs = [ny[t] + nh[t] / 2 for t, _, gs in NEEDS if g in gs]
    lines = wrap(GOALS[g], 9.2, wgoal - 14 - tw(g, 9.2, "Bold") - 5)
    h = 14 + len(lines) * 9.2 * 1.25
    yy = max(sum(cs) / len(cs) - h / 2, prev + 8)
    label_box(xg, yy, wgoal, g, GOALS[g], fill=IRISBG, stroke="#9680F4", tagfill=IRIS)
    gy[g] = yy; gh[g] = h; prev = yy + h
# need -> goal edges ("satisfy"), orthogonal with private channels
edges = [(t, g) for t, _, gs in NEEDS for g in gs]
outs = {t: [g for tt, g in edges if tt == t] for t, _, _ in NEEDS}
ins = {g: [t for t, gg in edges if gg == g] for g in GORDER}
def port(y0, h, k, n): return y0 + h * (k + 1) / (n + 1)
chan_x = {}
for i, (t, g) in enumerate(edges):
    y1 = port(ny[t], nh[t], outs[t].index(g), len(outs[t]))
    y2 = port(gy[g], gh[g], ins[g].index(t), len(ins[g]))
    if abs(y1 - y2) < 0.5: path([(xg, y2), (xn + wn + 1, y1)], arrow=True)
    else:
        cx = xn + wn + 12 + (i % 3) * 13
        path([(xg, y2), (cx, y2), (cx, y1), (xn + wn + 1, y1)], arrow=True)
text((xn + wn + xg) / 2 + 2, 52, "satisfies", 8, "SemiBold", INK3, "middle")
# general need box + decomposition bus
gn_y = (top + need_bottom) / 2 - 40
lines = wrap("Coordinate a group project among equals, with nobody in charge", 9.6, wg_need - 16, "SemiBold")
gnh = 16 + len(lines) * 12
box(xg_need, gn_y, wg_need, gnh, ACTS, ACT)
for i, l in enumerate(lines): text(xg_need + 8, gn_y + 18 + i * 12, l, 9.6, "SemiBold", "#33228F")
bus_x = xn - 14
path([(xg_need + wg_need, gn_y + gnh / 2), (bus_x, gn_y + gnh / 2)])
path([(bus_x, ny["N1"] + nh["N1"] / 2), (bus_x, ny["N8"] + nh["N8"] / 2)])
for t, _, _ in NEEDS: path([(bus_x, ny[t] + nh[t] / 2), (xn - 1, ny[t] + nh[t] / 2)], arrow=True)
text(bus_x - 4, ny["N1"] + nh["N1"] / 2 - 5, "sub-need", 7.4, "SemiBold", INK3, "end")
# stakeholders
def stake(y, kind, name, desc, color=INK):
    lines = wrap(desc, 8.2, ws_st - 16)
    h = 32 + len(lines) * 10.3
    box(xs_st, y, ws_st, h, "#FFFFFF", LINE)
    text(xs_st + 8, y + 14, kind, 7.6, "SemiBold", INK3)
    text(xs_st + 8, y + 27, name, 9.4, "Bold", color)
    for i, l in enumerate(lines): text(xs_st + 8, y + 40 + i * 10.3, l, 8.2, "Regular", INK2)
    return h
h1 = stake(gn_y - 8, "Primary end user", "Students in a project group", "3 to 5 peers from the same course with different backgrounds; a graded project with fixed dates.", "#33228F")
path([(xs_st + ws_st, gn_y + gnh / 2), (xg_need - 1, gn_y + gnh / 2)], arrow=True)
text((xs_st + ws_st + xg_need) / 2, gn_y + gnh / 2 - 5, "has", 7.6, "SemiBold", INK3, "middle")
ysec = gn_y + h1 + 40
h2 = stake(ysec, "Secondary stakeholder", "Professor and tutors", "Set the assignment, the dates and the grade. Never see the chat; Cadence never reports on people.")
h3 = stake(ysec + h2 + 14, "External system", "Azure OpenAI", "Receives chat excerpts with the instructions; its data policy is a privacy constraint.")
# context + constraints under goals
cy = max(need_bottom, prev, ysec + h2 + 14 + h3) + 34
svg.append(f'<line x1="10" y1="{cy-14}" x2="{W-10}" y2="{cy-14}" stroke="{LINE}" stroke-width="0.8"/>')
def block(x, y, w, title, items):
    text(x, y, title, 10, "Bold", INK)
    yy = y + 14
    for k, v in items:
        lines = wrap(v, 8.2, w - tw(k, 8.2, "SemiBold") - 6)
        text(x, yy, k, 8.2, "SemiBold", INK)
        for i, l in enumerate(lines): text(x + tw(k, 8.2, "SemiBold") + 6, yy + i * 10.4, l, 8.2, "Regular", INK2)
        yy += len(lines) * 10.4 + 4
    return yy
e1 = block(xs_st, cy, 330, "Context (where the needs appear)", [
    ("Physical", "own laptops and phones, mostly from home, inside the group chat (web app, Discord or Slack)."),
    ("Social", "classmates with the same say and different jargons; they read the chat at different times."),
    ("Organizational", "a graded course project with fixed milestones set by the professor."),
    ("Time", "3 to 8 weeks, mostly evenings, with rushes before deadlines.")])
e2 = block(xn + 30, cy, W - xn - 40, "Constraints (what we cannot change)", [
    ("Time", "course dates are fixed; Cadence never moves a milestone."),
    ("Resource", "Azure for Students credits: each model call has to be worth it (a card costs about one cent)."),
    ("Technology", "built on the lab's MUCA-Server and MULCA; text only, the lab's voice path untouched; free hosting that sleeps."),
    ("Other", "every change needs a member's click; no scores or rankings of people; chat excerpts go to the model provider.")])
H = max(e1, e2) + 10
head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H:.0f}" viewBox="0 0 {W} {H:.0f}"><defs><marker id="ah" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 z" fill="{INK2}"/></marker></defs>'
out = ROOT / "diagrams/rendered/ung.svg"
out.write_text(head + "".join(svg) + "</svg>")
print(out, H)
