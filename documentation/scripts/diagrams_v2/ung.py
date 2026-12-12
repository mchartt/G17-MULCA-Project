"""UNG diagram (Lesson 2 notation: stakeholder -has-> need, goal -satisfies-> need,
context and constraints attached to goals). Deterministic layout; needs and goals
are ordered so every N->G edge is monotone and no two lines cross or overlap.
Content: FigJam PRESENTATION section 01 (UNG), checked 24 Nov 2026."""
import pathlib
from PIL import ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[2]
F = {w: ImageFont.truetype(str(ROOT / f"assets/fonts/v2/IBMPlexSans-{ {"Regular":400,"SemiBold":600,"Bold":700}[w] }.ttf"), 100) for w in ("Regular", "SemiBold", "Bold")}
def tw(s, size, w="Regular"): return F[w].getlength(s) * size / 100
def wrap(s, size, width, w="Regular"):
    out, cur = [], ""
    for word in s.split():
        t = (cur + " " + word).strip()
        if tw(t, size, w) <= width or not cur: cur = t
        else: out.append(cur); cur = word
    out.append(cur); return out
esc = lambda s: s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
INK, INK2, INK3, LINE, ACT, IRIS, IRISBG, ACTS, CAN = "#0F1222", "#3D4456", "#6B7385", "#D5D9E2", "#4C35C9", "#4C35C9", "#ECE9FB", "#ECE9FB", "#F4F5F8"
svg = []
def box(x, y, w, h, fill, stroke, dash=False, r=3, sw=0.75):
    d = ' stroke-dasharray="4 3"' if dash else ""
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
def text(x, y, s, size, w="Regular", fill=INK, anchor="start"):
    fw = {"Regular": 400, "SemiBold": 600, "Bold": 700}[w]
    svg.append(f'<text x="{x}" y="{y}" font-family="IBM Plex Sans" font-weight="{fw}" font-size="{size}" fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')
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
# needs column: measure first, place later, so goals and needs can be aligned
nh, gapn = {}, 9
for tag, title, _ in NEEDS:
    lines = wrap(title, 9.2, wn - 14 - tw(tag, 9.2, "Bold") - 5)
    nh[tag] = 14 + len(lines) * 9.2 * 1.25
order = [t for t, _, _ in NEEDS]
ny, y = {}, top
for t in order:
    ny[t] = y; y += nh[t] + gapn
gy, gh = {}, {}
prev = top - 20
for g in GORDER:
    mine = [t for t, _, gs in NEEDS if g in gs]
    lines = wrap(GOALS[g], 9.2, wgoal - 14 - tw(g, 9.2, "Bold") - 5)
    h = 14 + len(lines) * 9.2 * 1.25
    def frac(t):  # where on need t this goal's arrow lands: top or bottom when two goals share it
        gl = [gg for tt, _, gs2 in NEEDS if tt == t for gg in gs2]
        return 0.5 if len(gl) == 1 else (0.22 if gl.index(g) == 0 else 0.78)
    want = sum(ny[t] + nh[t] * frac(t) for t in mine) / len(mine) - h / 2
    if want < prev + 8:  # goal would overlap the one above: move its needs (and all below) down
        d = prev + 8 - want
        for t in order[order.index(mine[0]):]:
            ny[t] += d
        want += d
    gy[g], gh[g] = want, h
    prev = want + h
for tag, title, _ in NEEDS:
    label_box(xn, ny[tag], wn, tag, title)
for g in GORDER:
    label_box(xg, gy[g], wgoal, g, GOALS[g], fill=IRISBG, stroke="#4C35C9", tagfill=IRIS)
need_bottom = ny[order[-1]] + nh[order[-1]]
# goal -> need edges ("satisfies"): one trunk per goal on a single shared channel.
# Needs and goals are in the same order, so the trunks of two goals never overlap.
mid = (xn + wn + xg) / 2
for gi, g in enumerate(GORDER):
    # neighbouring goals use two channels, so two trunks never meet on one line
    cx = mid - 11 if gi % 2 else mid + 11
    gc = gy[g] + gh[g] / 2
    targets = [t for t, _, gs in NEEDS if g in gs]
    ports = []
    for t in targets:
        lo, hi = ny[t] + 6, ny[t] + nh[t] - 6
        if len(targets) == 1:
            ports.append(min(max(gc, lo), hi))  # straight line whenever the boxes overlap
        else:
            gs_of_t = [gg for tt, _, gl in NEEDS if tt == t for gg in gl]
            k, n = gs_of_t.index(g), len(gs_of_t)
            ports.append(ny[t] + nh[t] * ((0.22 if k == 0 else 0.78) if n > 1 else 0.5))
    if len(targets) == 1 and abs(ports[0] - gc) < 0.5:
        path([(xg, gc), (xn + wn + 1, gc)], arrow=True)
        continue
    path([(xg, gc), (cx, gc)])
    path([(cx, min(ports + [gc])), (cx, max(ports + [gc]))])
    for y1 in ports:
        path([(cx, y1), (xn + wn + 1, y1)], arrow=True)
text((xn + wn + xg) / 2 + 2, 52, "satisfies", 8, "SemiBold", INK3, "middle")
# general need box + decomposition bus
gn_y = (top + need_bottom) / 2 - 40
lines = wrap("Coordinate a group project among equals, with nobody in charge", 9.6, wg_need - 16, "SemiBold")
gnh = 16 + len(lines) * 12
box(xg_need, gn_y, wg_need, gnh, ACTS, ACT)
for i, l in enumerate(lines): text(xg_need + 8, gn_y + 18 + i * 12, l, 9.6, "SemiBold", "#0F1222")
bus_x = xn - 14
path([(xg_need + wg_need, gn_y + gnh / 2), (bus_x, gn_y + gnh / 2)])
path([(bus_x, ny["N1"] + nh["N1"] / 2), (bus_x, ny["N8"] + nh["N8"] / 2)])
for t, _, _ in NEEDS: path([(bus_x, ny[t] + nh[t] / 2), (xn - 1, ny[t] + nh[t] / 2)], arrow=True)
text(bus_x - 4, ny["N1"] + nh["N1"] / 2 - 5, "sub-need", 7.4, "SemiBold", INK3, "end")
# stakeholders
def stake(y, kind, name, desc, color=INK):
    lines = wrap(desc, 8.2, ws_st - 16)
    h = 38 + len(lines) * 10.3
    box(xs_st, y, ws_st, h, "#FFFFFF", LINE)
    text(xs_st + 8, y + 14, kind, 7.6, "SemiBold", INK3)
    text(xs_st + 8, y + 27, name, 9.4, "Bold", color)
    for i, l in enumerate(lines): text(xs_st + 8, y + 40 + i * 10.3, l, 8.2, "Regular", INK2)
    return h
h1 = stake(gn_y - 8, "Primary end user", "Students in a project group", "3 to 5 peers from the same course with different backgrounds; a graded project with fixed dates.", "#0F1222")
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
    ("Resource", "Azure for Students credits: each model call has to be worth it (a card draft costs under $0.005)."),
    ("Technology", "built on the lab's MUCA-Server and MULCA; the lab's voice path untouched (Discord call transcripts are added on top); free hosting that sleeps."),
    ("Other", "every change needs a member's click; no scores or rankings of people; chat excerpts go to the model provider.")])
H = max(e1, e2) + 10
head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H:.0f}" viewBox="0 0 {W} {H:.0f}"><defs><marker id="ah" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 z" fill="{INK2}"/></marker></defs>'
out = ROOT / "diagrams/v2/ung.svg"
out.write_text(head + "".join(svg) + "</svg>")
print(out, H)
