"""States, deployment, data model, two flows and the sequence diagram (DESIGN.md v2)."""
from lib import *


# ---------------------------------------------------------------- states
def states():
    d = D(357)
    # entry
    d.raw(f'<circle cx="178.5" cy="8" r="4" fill="{INK2}"/>')
    pend = d.node(108, 34, 141, "Pending", "dashed card with buttons, in every linked channel", kind="dashed", h=40)
    d.line([(178.5, 12), pend.top()])
    d.label(184, 25, "judge fires, rules pass, valid draft", anchor="start", bg=False)
    outs = [("Applied", "Confirm, I'll take it or an option: the plan changes", "accent", "circle-check"),
            ("Rejected", "a member presses Reject", "plain", "circle-x"),
            ("Snoozed", "Not now: topic silent for 30 minutes", "plain", "clock-pause"),
            ("Expired", "nobody answered in 48 hours", "plain", "hourglass-empty")]
    w = (357 - 3 * 8) / 4
    y = pend.b + 34
    trunk_y = pend.b + 16
    d.line([pend.bottom(), (pend.cx, trunk_y)], arrow=False)
    xs = [i * (w + 8) for i in range(4)]
    d.line([(xs[0] + w / 2, trunk_y), (xs[3] + w / 2, trunk_y)], arrow=False)
    for x, (t, s, k, ic) in zip(xs, outs):
        b = d.node(x, y, w, t, s, ic, kind=k, h=58)
        d.line([(x + w / 2, trunk_y), b.top()], color=VIOLET if k == "accent" else INK2)
    print(d.save("states"))


# ---------------------------------------------------------------- deployment
def deployment():
    d = D(482)
    top = 22
    # columns
    L, LW = 0, 104
    M, MW = 122, 92
    R, RW = 232, 166
    A, AW = 414, 68
    rowh = 40
    ya, yb, yc = top + 10, top + 10 + rowh + 12, top + 10 + 2 * (rowh + 12)
    d.group(L, top - 14, LW, 3 * rowh + 2 * 12 + 30, "Laptop or phone", "device-laptop")
    br = d.node(L + 6, ya + 8, LW - 12, "Browser", None, "browser", h=rowh - 8)
    da = d.node(L + 6, yb + 8, LW - 12, "Discord app", None, "brand-discord", h=rowh - 8)
    sa = d.node(L + 6, yc + 8, LW - 12, "Slack app", None, "brand-slack", h=rowh - 8)
    api = d.node(M, yb + 8, MW, "Discord and Slack APIs", "bot events, buttons, voice", "cloud", h=yc + rowh - yb - 8)
    gR = d.group(R, top - 14, RW, 3 * rowh + 2 * 12 + 30 + 52, "Render, Frankfurt", "brand-docker", "one container")
    sw = 74
    web = d.node(R + 6, ya + 8, sw, "Web app + adapter", None, h=rowh - 2)
    bots = d.node(R + 6, yb + 8, sw, "Discord client, Slack hub", None, h=yc + rowh - yb - 8)
    ms = d.node(R + 6 + sw + 8, ya + 8, RW - sw - 20, "MUCA-Server", "Cadence coordinator: judge, rules, writer, web research, confirm gate", None, h=yc + rowh - ya - 8)
    db = d.node(R + 6, yc + rowh + 14, RW - 12, "SQLite files", "plan, cards, memory", "database", h=34)
    az = d.node(A, ya + 8, AW, "Azure OpenAI", "France Central: models and web search", None, h=yc + rowh - ya - 8)
    sb = d.node(A, yc + rowh + 14, AW, "Supabase Storage", "data copy, files", None, h=44)
    # straight from the browser to the web app: nothing sits in between
    d.line([(br.r, br.cy), (web.x, br.cy)])
    d.label((br.r + web.x) / 2, br.cy - 3, "HTTPS and WebSocket", size=6.6)
    d.line([db.right(), (sb.x, db.cy)])
    d.line([da.right(), (api.x, da.cy)])
    d.line([sa.right(), (api.x, sa.cy)])
    d.line([api.right(), (bots.x, api.cy)])
    d.line([web.right(), (ms.x, web.cy)])
    d.line([bots.right(), (ms.x, bots.cy)])
    d.line([(ms.cx, ms.b), (ms.cx, db.y)])
    d.line([ms.right(0.5), (az.x, ms.y + ms.h * 0.5)])
    d.label((ms.r + az.x) / 2, ms.y + ms.h * 0.5 - 3, "HTTPS", size=6, bg=False)
    # how a new version gets there
    yr = gR.b + 26
    rel = d.group(0, yr, 398, 66, "Every merge into gitlab-dev", "git-merge")
    nh, ny = 34, yr + 25
    vc = d.node(6, ny, 98, "Vercel", "flipbook of this document", "book", h=nh)
    gh = d.node(M, ny, MW, "GitHub", "code and tests", "brand-github", h=nh)
    reg = d.node(R + 6, ny, RW - 12, "Container registry", "image built by GitHub Actions", "package", h=nh)
    d.line([gh.left(), vc.right()], dash="3 2")
    d.line([gh.right(), reg.left()], dash="3 2")
    d.line([reg.top(), (reg.cx, gR.b)], dash="3 2")
    d.label(reg.cx + 4, gR.b + 16, "Render downloads the image", size=6.6, anchor="start", bg=False)
    print(d.save("deployment"))


# ---------------------------------------------------------------- data model
def entity(d, x, y, w, name, attrs, accent=False):
    hh = 16 + len(attrs) * 10 + 6
    d.rect(x, y, w, hh, PAPER, VIOLET if accent else STROKE)
    d.rect(x, y, w, 16, VSOFT if accent else MIST, None, r=3)
    d.raw(f'<line x1="{x}" y1="{y+16}" x2="{x+w}" y2="{y+16}" stroke="{VIOLET if accent else STROKE}" stroke-width="0.75"/>')
    d.text(x + 6, y + 11.2, name, 7.2, 600, INK, family="IBM Plex Mono")
    for i, a in enumerate(attrs):
        d.text(x + 6, y + 27 + i * 10, a, 7.2, 400, INK2)
    return Box(x, y, w, hh)


def datamodel():
    d = D(482)
    w, g = 105.5, 20
    cx = [i * (w + g) for i in range(4)]
    r1, r2, r3 = 0, 84, 176
    ch = entity(d, cx[0], r1, w, "coord_charter", ["goal, deliverables", "confirmed_by, confirmed_at"])
    mi = entity(d, cx[1], r1, w, "coord_milestone", ["milestone_id", "title, due_date"])
    entity(d, cx[2], r1, w, "coord_document", ["document_id, name, text", "added_by, added_at, file"])
    entity(d, cx[3], r1, w, "web_answer", ["question, answer", "found_at, until"])
    me = entity(d, cx[0], r2, w, "coord_member", ["member_id, display_name", "discipline, skills", "weekly_hours"])
    ta = entity(d, cx[1], r2, w, "coord_task", ["task_id, title", "owner_id, due_date", "status, progress"])
    de = entity(d, cx[2], r2, w, "coord_task_dependency", ["task_id, depends_on", "source: card, chat line"])
    ck = entity(d, cx[3], r2, w, "coord_progress_checkin", ["task_id, due_date", "asked_at, answer"])
    dc = entity(d, cx[0], r3, w, "coord_decision", ["decision_id, question", "choice, reason, source", "reopened_at, reopened_by"])
    pr = entity(d, cx[1], r3, w, "coord_proposal", ["proposal_id, kind, status", "payload, rationale", "expires_at, resolved_by"], accent=True)
    sn = entity(d, cx[2], r3, w, "coord_snooze", ["strategy_id, topic_key", "until"])
    fb = entity(d, cx[3], r3, w, "coord_feedback", ["proposal_id, member_id", "at"])
    d.line([ch.right(0.55), (mi.x, ch.y + ch.h * 0.55)])
    d.line([me.right(0.35), (ta.x, me.y + me.h * 0.35)])
    d.line([ta.right(0.35), (de.x, ta.y + ta.h * 0.35)])
    d.line([ta.top(), (ta.cx, r2 - 12), (ck.cx, r2 - 12), ck.top()])
    d.line([me.bottom(0.3), (me.x + me.w * 0.3, dc.y)])
    gy = (me.b + pr.y) / 2
    d.line([me.bottom(0.75), (me.x + me.w * 0.75, gy), (pr.cx, gy), pr.top()])
    d.line([pr.right(0.4), (sn.x, pr.y + pr.h * 0.4)], dash="3 2")
    d.line([pr.bottom(), (pr.cx, pr.b + 12), (fb.cx, pr.b + 12), fb.bottom()])
    # legend
    d.text(0, pr.b + 28, "Each arrow: one row to many rows. Dashed: a Not now on a card silences a topic.", 7, 400, INK3)
    print(d.save("datamodel"))


# ---------------------------------------------------------------- flows
def lanes(d, names, top, height, xs, ws, icons):
    for n, x, w, ic in zip(names, xs, ws, icons):
        d.rect(x, top, w, height, MIST, None, r=4)
        d.icon(ic, x + 8, top + 6, 12, INK2)
        d.text(x + 25, top + 15.5, n, 8, 600, INK2)


def step(d, x, y, w, text, kind="plain"):
    return d.node(x, y, w, text, None, kind=kind, size=7.6, pad=6, h=None)


def connect(d, a, b, color=INK2):
    if abs(a.cx - b.cx) < 1:
        d.line([a.bottom(), b.top()], color=color)
    else:
        my = (a.b + b.y) / 2
        d.line([a.bottom(), (a.cx, my), (b.cx, my), b.top()], color=color)


def flow_join():
    d = D(482)
    names = ["Creator (Sara)", "Invited member (Luca)", "Cadence"]
    lw = (482 - 2 * 8) / 3
    xs = [i * (lw + 8) for i in range(3)]
    seq = [(0, "Open the site, create an account, accept the data notice"),
           (0, "Create a space and write a short profile"),
           (0, "Share the invite link (room code as fallback)"),
           (1, "Open the link; log in, or create an account"),
           (1, "Land in the right group and write a profile"),
           (0, "Paste the assignment in the brief dialog"),
           (2, "Draft a charter card: goal, deliverables, milestones"),
           (1, "Confirm the charter (any member can)"),
           (2, "Ask once how the group wants to plan the work"),
           (2, "From here: listen to the chat, step in only with a reason")]
    sw = lw - 20
    y = 32
    boxes = []
    lanes_placeholder = len(d.el)
    for lane, t in seq:
        kind = "accent" if lane == 2 else "plain"
        b = step(d, xs[lane] + 10, y, sw, t, kind)
        boxes.append(b)
        y = b.b + 14
    H = y + 2
    body = d.el[lanes_placeholder:]
    d.el = d.el[:lanes_placeholder]
    lanes(d, names, 0, H, xs, [lw] * 3, ["user", "user-plus", "message-chatbot"])
    d.el += body
    for a, b in zip(boxes, boxes[1:]):
        connect(d, a, b, VIOLET if b.x > xs[2] else INK2)
    print(d.save("flow-join"))


def diamond(d, cx, y, w, h, lines):
    d.raw(f'<path d="M{cx} {y} L{cx + w / 2} {y + h / 2} L{cx} {y + h} L{cx - w / 2} {y + h / 2} Z" fill="{PAPER}" stroke="{INK2}" stroke-width="0.75"/>')
    for i, l in enumerate(lines):
        d.text(cx, y + h / 2 - (len(lines) - 1) * 4.6 + 2.6 + i * 9.2, l, 7, 600, INK, "middle")
    return Box(cx - w / 2, y, w, h)


def flow_intervention():
    d = D(482)
    gw, cw = 150, 482 - 150 - 8
    gx, cx0 = 0, 158
    body_start = len(d.el)
    talk = step(d, gx + 12, 32, gw - 24, "Members talk as usual in the web app, Discord or Slack")
    dcx = cx0 + 110
    q1 = diamond(d, dcx, talk.b + 16, 196, 52, ["A coordination gap?", "owner, dependency, open choice"])
    s1 = step(d, cx0 + cw - 78, q1.y + 12, 70, "Stay silent")
    q2 = diamond(d, dcx, q1.b + 22, 196, 52, ["Do the rules allow a card?", "cooldown, duplicates, Not now"])
    s2 = step(d, cx0 + cw - 78, q2.y + 12, 70, "Stay silent")
    post = step(d, dcx - 80, q2.b + 22, 160, "Post one card: “Stepping in because…” with the evidence", "accent")
    ow = (482 - 2 * 8) / 3
    choose = diamond(d, ow / 2, post.b + 18, 132, 42, ["What does", "a member do?"])  # on the axis of its first outcome
    oy = choose.b + 30
    o1 = d.node(0, oy, ow, "Confirm or I'll take it", "the plan or decision log changes; the card turns solid everywhere", "circle-check", kind="accent")
    o2 = d.node(ow + 8, oy, ow, "Not now", "the topic stays silent for 30 minutes", "clock-pause", h=o1.h)
    o3 = d.node(2 * (ow + 8), oy, ow, "Reject, or no answer in 48 h", "nothing changes", "circle-x", h=o1.h)
    H = o1.b + 8
    body = d.el[body_start:]
    d.el = d.el[:body_start]
    lanes(d, ["Group", "Cadence"], 0, choose.b + 12, [gx, cx0], [gw, cw], ["users", "message-chatbot"])
    d.el += body
    my = (talk.b + q1.y) / 2
    d.line([talk.bottom(), (talk.cx, my), (q1.cx, my), q1.top()])
    d.line([(q1.r, q1.cy), (s1.x, q1.cy)]); d.label((q1.r + s1.x) / 2, q1.cy - 3, "no", size=6.8)
    d.line([q1.bottom(), q2.top()]); d.label(q1.cx + 9, q1.b + 13, "yes", size=6.8, anchor="start", bg=False)
    d.line([(q2.r, q2.cy), (s2.x, q2.cy)]); d.label((q2.r + s2.x) / 2, q2.cy - 3, "no", size=6.8)
    d.line([q2.bottom(), post.top()], color=VIOLET); d.label(q2.cx + 9, q2.b + 13, "yes", size=6.8, anchor="start", bg=False)
    d.line([post.left(), (choose.cx, post.cy), choose.top()])
    by = choose.b + 15
    d.line([choose.bottom(), (choose.cx, by)], arrow=False)
    d.line([(o1.cx, by), (o3.cx, by)], arrow=False)
    for o in (o1, o2, o3):
        d.line([(o.cx, by), o.top()], color=VIOLET if o is o1 else INK2)
    print(d.save("flow-intervention"))


# ---------------------------------------------------------------- sequence
def sequence():
    d = D(482)
    parts = [("Luca", "any channel", "user"), ("Channel adapter", "MULCA", "plug-connected"),
             ("Conversation", "and judge", "brain"), ("Proactive bridge", "rules", "filter"),
             ("Card writer", "model", "file-description"), ("Confirm gate", None, "lock"),
             ("Store", "SQLite", "database"), ("Sara", "any channel", "user")]
    n = len(parts)
    pw = 54
    gap = (482 - n * pw) / (n - 1)
    X = [i * (pw + gap) + pw / 2 for i in range(n)]
    for (t, s, ic), x in zip(parts, X):
        acc = t == "Confirm gate"
        d.rect(x - pw / 2, 0, pw, 38, VSOFT if acc else PAPER, VIOLET if acc else STROKE)
        d.icon(ic, x - 6.5, 4, 13, VIOLET if acc else INK2)
        d.text(x, 25, t if len(t) < 14 else t.split()[0], 7, 600, INK, "middle")
        sub = s if len(t) < 14 else " ".join(t.split()[1:])
        if sub:
            d.text(x, 33.5, sub, 6.4, 400, INK3, "middle")
    msgs = [("m", 0, 1, "“nobody has taken it yet”"),
            ("m", 1, 2, "chat turn"),
            ("s", 2, "judge picks owner-and-date, or stays silent"),
            ("m", 2, 3, "offer"),
            ("s", 3, "rules R1–R5, R8, R10, R13"),
            ("alt", "if a rule says no: no card, stop here"),
            ("m", 3, 4, "draft request"),
            ("s", 4, "strict JSON, server check, one retry"),
            ("r", 4, 3, "draft or nothing"),
            ("s", 3, "rules R6, R7, R9, R14 on the draft"),
            ("m", 3, 6, "save card, pending for 48 h"),
            ("m", 3, 1, "card to every linked channel"),
            ("r", 1, 7, "dashed card: “Stepping in because…”"),
            ("m", 7, 1, "Confirm"),
            ("m", 1, 5, "click(member, card)"),
            ("m", 5, 6, "one transaction: check, apply", VIOLET),
            ("r", 5, 1, "confirmed, plan updated"),
            ("r", 1, 0, "same card, now solid")]
    y = 56
    rows = []
    for m in msgs:
        rows.append((y, m))
        y += 22 if m[0] != "s" else 24
    H = y + 4
    for x in X:
        d.raw(f'<line x1="{x:.2f}" y1="38" x2="{x:.2f}" y2="{H:.2f}" stroke="{RULE}" stroke-width="0.75"/>')
    for y, m in rows:
        k = m[0]
        if k in ("m", "r"):
            a, b, lab = m[1], m[2], m[3]
            col = m[4] if len(m) > 4 else INK2
            x1, x2 = X[a], X[b]
            sgn = 1 if x2 > x1 else -1
            d.line([(x1, y), (x2 - sgn * 1.5, y)], color=col, dash="3 2" if k == "r" else None)
            d.label((x1 + x2) / 2, y - 3.2, lab, size=6.6, fill=INK2)
        elif k == "s":
            a, lab = m[1], m[2]
            ww = tw(lab, 6.6) + 10
            x0 = min(max(X[a] - ww / 2, 0), 482 - ww)
            d.rect(x0, y - 9, ww, 13, MIST, STROKE, r=2)
            d.text(x0 + ww / 2, y, lab, 6.6, 400, INK2, "middle")
        elif k == "alt":
            lab = m[1]
            ww = tw(lab, 6.6) + 10
            x0 = X[3] - ww / 2
            d.rect(x0, y - 9, ww, 13, PAPER, VIOLET, r=2, dash="3 2")
            d.text(x0 + ww / 2, y, lab, 6.6, 500, VIOLET, "middle")
    d.H = H
    print(d.save("sequence"))


if __name__ == "__main__":
    import sys
    for f in (sys.argv[1:] or ["states", "deployment", "datamodel", "flow_join", "flow_intervention", "sequence"]):
        globals()[f]()
