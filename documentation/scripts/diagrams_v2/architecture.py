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
ch = [d.node(col3[0], 10, c3, "Web app", "React 19 and TypeScript", "app-window", h=40),
      d.node(col3[1], 10, c3, "Discord server", "text channel and voice call", "brand-discord", h=40),
      d.node(col3[2], 10, c3, "Slack workspace", "linked channel", "brand-slack", h=40)]
# tier 2
y2 = t1.b + 14
ad_h, lk_h = 32, 40
t2 = band(d, y2, 10 + ad_h + 18 + lk_h + 10, "MULCA", "channel adapters, Python")
ad = [d.node(col3[0], y2 + 10, c3, "Web adapter", "rooms, accounts, invites", h=ad_h),
      d.node(col3[1], y2 + 10, c3, "Discord client", "embeds, buttons, voice", h=ad_h),
      d.node(col3[2], y2 + 10, c3, "Slack hub", "Block Kit cards", h=ad_h)]
yl = y2 + 10 + ad_h + 18
half = (CW - 16) / 2
lk = d.node(GUT, yl, half, "Links and mirror", "one project for every linked channel", "arrows-join", h=lk_h)
fl = d.node(GUT + half + 16, yl, half, "Files and photos", "text extracted, photos made small, originals kept for the Library", "paperclip", h=lk_h)
for a, b in zip(ch, ad):
    d.line([a.bottom(), b.top()])
yb = ad[0].b + 9
d.line([(ad[0].cx, yb), (ad[2].cx, yb)], arrow=False)
for a in ad:
    d.line([a.bottom(), (a.cx, yb)], arrow=False)
for b in (lk, fl):
    d.line([(b.cx, yb), b.top()])
# tier 3
y3 = t2.b + 14
rh, rgap, top = 56, 24, 22
t3 = band(d, y3, top + 3 * rh + 2 * rgap + 10, "MUCA-Server", "lab base and Cadence coordinator, FastAPI and WebSocket")
ra, rb, rc = (y3 + top + i * (rh + rgap) for i in range(3))
conv = d.node(col4[0], ra, c4, "Conversation", "one lab session for each channel", "messages", h=rh)
judge = d.node(col4[1], ra, c4, "Intervention judge", "picks one strategy or stays silent", "brain", h=rh)
bridge = d.node(col4[2], ra, c4, "Proactive bridge", "rules R1–R15, kept in code", "filter", h=rh)
store = d.node(col4[0], rb, c4, "SQLite store", "plan, decisions, cards, memory", "database", h=rh)
gate = d.node(col4[1], rb, c4, "Confirm gate", "first valid click wins, then the change is saved", "lock", kind="accent", h=rh)
writer = d.node(col4[2], rb, c4, "Writer", "cards and answers, strict JSON", "file-description", h=rh)
obj = d.node(col4[0], rc, c4, "Object store", "Library files, copy of the data", "cloud-upload", h=rh)
web = d.node(col4[1], rc, col4[2] + c4 - col4[1], "Web research", "no private data in the question, only pages that were found are cited, answers kept up to 7 days", "world-search", h=rh)
az = d.node(col4[3], ra, c4, "Azure OpenAI", "judge: gpt-realtime-\n2.1\n \nwriter and web search: gpt-6.2-sol\n \nsummaries: gpt-6-luna\n \nvoice: gpt-4o-transcribe", "cloud", h=rc + rh - ra)
d.line([(conv.cx, lk.b), conv.top()])
d.label(conv.cx + 4, lk.b + 14.5, "chat turns, voice lines", anchor="start", bg=False)
d.line([conv.right(), judge.left()])
d.line([judge.right(), bridge.left()])
d.line([bridge.bottom(), writer.top()])
d.label(bridge.cx + 4, bridge.b + rgap / 2 + 2.5, "draft", anchor="start", bg=False)
# a member who calls Cadence by name skips the judge
yd = conv.b + rgap / 2
d.line([conv.bottom(0.75), (conv.x + conv.w * 0.75, yd), (writer.x + 22, yd), (writer.x + 22, writer.y)])
d.label((judge.x + judge.r) / 2, yd - 3, "“Cadence, …”", bg=False)
d.line([writer.left(), gate.right()])
d.line([gate.left(), store.right()], color=VIOLET)
d.line([writer.right(), (az.x, writer.cy)], dash="3 2")
d.line([writer.bottom(), (writer.cx, web.y)])
d.label(writer.cx + 4, writer.b + rgap / 2 + 2.5, "public fact", anchor="start", bg=False)
d.line([web.right(), (az.x, web.cy)], dash="3 2")
d.line([store.bottom(), obj.top()])
d.label(store.cx + 4, store.b + rgap / 2 + 2.5, "every minute", anchor="start", bg=False)
ytop = y3 + 11
d.line([judge.top(), (judge.cx, ytop), (az.cx, ytop), az.top()], dash="3 2")
d.label(az.cx - 4, ytop - 3, "model calls", anchor="end", bg=False)
print(d.save("architecture"))
