"""Dialogue diagrams for chapter 4.5 (course item: conversational interaction).
Turn by turn: who speaks, an example utterance, and the branches the server allows."""
from lib import *
from others import lanes, diamond

W = 482
MW, CX0 = 196, 204
CW = W - CX0


def turn(d, lane, y, title, sub, kind=None, w=None, x=None):
    if lane == 0:
        x = 10 if x is None else x
        w = w or MW - 20
        kind = kind or "plain"
    else:
        x = CX0 + 10 if x is None else x
        w = w or CW - 20
        kind = kind or "accent"
    return d.node(x, y, w, title, sub, kind=kind, size=7.8, subsize=7, pad=6)


def down(d, a, b, color=INK2, label=None):
    if abs(a.cx - b.cx) < 1:
        d.line([a.bottom(), b.top()], color=color)
    else:
        my = (a.b + b.y) / 2
        d.line([a.bottom(), (a.cx, my), (b.cx, my), b.top()], color=color)
    if label:
        d.label((a.cx + b.cx) / 2, (a.b + b.y) / 2 - 3, label, size=6.6)


def kickoff():
    d = D(W)
    start = len(d.el)
    m1 = turn(d, 0, 30, "Paste the assignment", "“@Cadence here is the brief: a 20-minute talk on …”")
    c1 = turn(d, 1, m1.b + 18, "Charter card, waiting for a click", "goal, deliverables, milestones", "dashed")
    q1 = diamond(d, MW / 2, c1.b + 18, 120, 40, ["A member", "confirms?"])
    r1 = turn(d, 0, q1.b + 14, "Reject: no charter is saved", "the brief can be pasted again later", "mist")
    c2 = turn(d, 1, q1.b + 14, "Plan opener, asked once", "“How do you want to plan the work?” No reminder if nobody answers.")
    m2 = turn(d, 0, c2.b + 18, "Members answer in the chat", "“we split it by parts and check in on Mondays”")
    c3 = turn(d, 1, m2.b + 18, "Approach card", "sums up the answers; a decision card if members proposed different ways; nothing if nobody spoke of planning", "dashed")
    m3 = turn(d, 0, c3.b + 18, "Confirm, then list the tasks", "“/planning slides; handout; chart”")
    c4 = turn(d, 1, m3.b + 18, "Plan card", "one suggested owner per task, with the profile line behind it", "dashed")
    m4 = turn(d, 0, c4.b + 18, "Confirm: tasks and owners enter the plan", "from here Cadence listens and steps in only with a reason (figure 4.2)", "accent")
    H = m4.b + 10
    body = d.el[start:]
    d.el = d.el[:start]
    lanes(d, ["Members", "Cadence"], 0, H, [0, CX0], [MW, CW], ["users", "message-chatbot"])
    d.el += body
    down(d, m1, c1, VIOLET)
    d.line([c1.bottom(), (c1.cx, c1.b + 9), (q1.cx, c1.b + 9), q1.top()])
    d.line([q1.bottom(), r1.top()]); d.label(q1.cx + 6, q1.b + 9, "no", size=6.6, anchor="start", bg=False)
    d.line([(q1.r, q1.cy), (c2.cx, q1.cy), c2.top()], color=VIOLET); d.label((q1.r + c2.cx) / 2, q1.cy - 3, "yes", size=6.6)
    down(d, c2, m2)
    down(d, m2, c3, VIOLET)
    down(d, c3, m3)
    down(d, m3, c4, VIOLET)
    down(d, c4, m4)
    d.H = H
    print(d.save("dialogue-kickoff"))


def ask():
    d = D(W)
    start = len(d.el)
    m1 = turn(d, 0, 30, "A member writes", "“Cadence, what is still open before Wednesday?”")
    qx = CX0 + CW / 2 - 50
    q1 = diamond(d, qx, m1.b + 10, 128, 44, ["Is the message", "for Cadence?"])
    sx = CX0 + CW - 102
    s1 = d.node(sx, q1.y - 6, 92, "No reply", "a question to the group: “what do you all think?”", kind="mist", size=7.4, subsize=6.6, pad=5)
    s2 = d.node(sx, s1.b + 6, 92, "Maybe", "the name in mid-sentence: the model may stay silent", kind="mist", size=7.4, subsize=6.6, pad=5)
    q2 = diamond(d, qx, q1.b + 26, 128, 44, ["Question or", "change?"])
    aw = (CW - 30) / 2
    a1 = turn(d, 1, q2.b + 22, "Answer from the plan", "cites tasks, dates and the decision log; “why did we choose X?” quotes the saved reason", "accent", w=aw)
    a2 = turn(d, 1, q2.b + 22, "Card to confirm", "“add the rehearsal as a task” becomes a card, never a silent edit", "dashed", w=aw, x=CX0 + 20 + aw)
    hh = max(a1.h, a2.h)
    m2 = turn(d, 0, max(a1.b, a2.b) + 14, "Confirm: the plan changes", "Reject or no answer in 48 h: nothing changes")
    H = m2.b + 10
    body = d.el[start:]
    d.el = d.el[:start]
    lanes(d, ["Members", "Cadence"], 0, H, [0, CX0], [MW, CW], ["users", "message-chatbot"])
    d.el += body
    d.line([m1.right(), (q1.x, m1.cy)] if abs(m1.cy - q1.cy) < 1 else [m1.right(), (q1.cx, m1.cy), q1.top()])
    xm = (q1.r + sx) / 2  # one straight trunk between the diamond tip and the two boxes
    d.line([(q1.r, q1.cy), (xm, q1.cy)], arrow=False)
    d.line([(xm, s1.cy), (xm, s2.cy)], arrow=False)
    d.line([(xm, s1.cy), (sx, s1.cy)])
    d.line([(xm, s2.cy), (sx, s2.cy)])
    d.line([q1.bottom(), q2.top()], color=VIOLET)
    d.label(q1.cx - 6, q1.b + 10, "yes: name first,", size=6.6, anchor="end", bg=False)
    d.label(q1.cx - 6, q1.b + 18, "a mention or a greeting", size=6.6, anchor="end", bg=False)
    by = q2.b + 11
    d.line([q2.bottom(), (q2.cx, by)], arrow=False)
    d.line([(a1.cx, by), (a2.cx, by)], arrow=False)
    d.line([(a1.cx, by), a1.top()], color=VIOLET); d.label(a1.cx - 4, by - 3, "question", size=6.6, anchor="end", bg=False)
    d.line([(a2.cx, by), a2.top()]); d.label(a2.cx + 4, by - 3, "change", size=6.6, anchor="start", bg=False)
    d.line([a2.bottom(), (a2.cx, m2.cy), m2.right()])
    d.H = H
    print(d.save("dialogue-ask"))


if __name__ == "__main__":
    kickoff(); ask()
