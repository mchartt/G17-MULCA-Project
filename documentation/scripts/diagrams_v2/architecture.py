"""Functional architecture: channels -> MULCA adapters -> MUCA-Server coordinator -> Azure."""
from lib import *
d = D(482)
GUT, RX = 80, 474
CW = RX - GUT
c3 = (CW - 2 * 16) / 3
col3 = [GUT + i * (c3 + 16) for i in range(3)]
c4 = (CW - 3 * 12) / 4
col4 = [GUT + i * (c4 + 12) for i in range(4)]
# tier 1
t1 = band(d, 0, 10 + 40 + 10, "Where the group talks")
ch = [d.node(col3[0], 10, c3, "Web app", "React 19 + TypeScript, on Vercel", "app-window", h=40),
      d.node(col3[1], 10, c3, "Discord server", "channel linked with /coordinator link", "brand-discord", h=40),
      d.node(col3[2], 10, c3, "Slack workspace", "channel linked with /coordinator link", "brand-slack", h=40)]
# tier 2
y2 = t1.b + 14
ad_h, lk_h = 32, 30
t2 = band(d, y2, 10 + ad_h + 18 + lk_h + 10, "MULCA", "channel adapters, Python, on Render")
ad = [d.node(col3[0], y2 + 10, c3, "Web adapter", "rooms, accounts, invites", h=ad_h),
      d.node(col3[1], y2 + 10, c3, "Discord client", "embeds and buttons", h=ad_h),
      d.node(col3[2], y2 + 10, c3, "Slack hub", "Block Kit cards", h=ad_h)]
lk = d.node(GUT, y2 + 10 + ad_h + 18, CW, "Links and mirror", "one project for every linked channel", "arrows-join", h=lk_h)
for a, b in zip(ch, ad):
    d.line([a.bottom(), b.top()])
for a in ad:
    d.line([a.bottom(), (a.cx, lk.y)])
# tier 3
y3 = t2.b + 14
rh, rgap, top = 56, 24, 22
t3 = band(d, y3, top + rh + rgap + rh + 10, "MUCA-Server", "lab base and Cadence coordinator, FastAPI and WebSocket")
ra, rb = y3 + top, y3 + top + rh + rgap
conv = d.node(col4[0], ra, c4, "Conversation", "one lab session for each channel", "messages", h=rh)
judge = d.node(col4[1], ra, c4, "Intervention judge", "picks one strategy or stays silent", "brain", h=rh)
bridge = d.node(col4[2], ra, c4, "Proactive bridge", "rules R1–R12, kept in code", "filter", h=rh)
store = d.node(col4[0], rb, c4, "SQLite store", "plan, decisions, cards, memory", "database", h=rh)
gate = d.node(col4[1], rb, c4, "Confirm gate", "first valid click wins, then the change is saved", "lock", kind="accent", h=rh)
writer = d.node(col4[2], rb, c4, "Card writer", "strict JSON schema, one retry", "file-description", h=rh)
az = d.node(col4[3], ra, c4, "Azure OpenAI", "France Central\njudge: gpt-realtime-\n2.1-mini\nwriter: gpt-6.1-sol", "cloud", h=rb + rh - ra)
d.line([(conv.cx, lk.b), conv.top()])
d.label(conv.cx + 4, lk.b + 14.5, "chat turns", anchor="start", bg=False)
d.line([conv.right(), judge.left()])
d.line([judge.right(), bridge.left()])
d.line([bridge.bottom(), writer.top()])
d.label(bridge.cx + 4, bridge.b + rgap / 2 + 2.5, "draft", anchor="start", bg=False)
d.line([writer.left(), gate.right()])
d.line([gate.left(), store.right()], color=VIOLET)
d.line([writer.right(), (az.x, writer.cy)], dash="3 2")
ytop = y3 + 11
d.line([judge.top(), (judge.cx, ytop), (az.cx, ytop), az.top()], dash="3 2")
d.label(az.cx - 4, ytop - 3, "model calls", anchor="end", bg=False)
print(d.save("architecture"))
