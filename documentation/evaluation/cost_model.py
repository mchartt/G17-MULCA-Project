"""
Cost estimate of chapter 9: list prices of December 2026 and unit costs logged
by the server, times an assumed week. Not read from an Azure bill.

Usage: python cost_model.py
"""
# USD per 1M tokens: input, output (OpenAI list prices; Azure Global Standard taken as equal).
SOL = (2.00, 10.00)             # gpt-6.2-sol
LUNA = (0.10, 0.50)             # gpt-6-luna
MINI_IN, FULL_IN = 0.60, 4.00   # gpt-realtime-2.1-mini, gpt-realtime-2.1 (text input)
TRANSCRIBE_MINUTE = 0.006       # gpt-4o-transcribe
BING_SEARCH = 14 / 1000         # one search request on Azure


def tokens(price, given, written):
    return (given * price[0] + written * price[1]) / 1e6


JUDGE_SMALL = 0.0005                            # logged on 15 Nov 2026 with gpt-realtime-2.1-mini
JUDGE_LIVE = JUDGE_SMALL * FULL_IN / MINI_IN    # the live site runs gpt-realtime-2.1
CARD = 0.0035                                   # logged: 0.0027 to 0.0039
WEB = 48 / 17 * BING_SEARCH + 365_313 / 17 * SOL[0] / 1e6   # 17 measured searches: 48 calls, 365,313 tokens
FILE = tokens(SOL, 8_000, 600)                  # 20,000 characters, plan and instructions; one answer with cards
RECAP = tokens(LUNA, 5_000, 500)

WEEK = [  # what one busy group does in a week (assumed)
    ("Judge, 300 messages", 300, None),
    ("Card drafts, 10", 10, CARD),
    ("Direct answers, 15", 15, CARD),
    ("Web searches, 3", 3, WEB),
    ("Files and photos, 3", 3, FILE),
    ("Catch-ups and reflection, 5", 5, RECAP),
    ("Voice, one 30-minute call", 30, TRANSCRIBE_MINUTE),
]


def week(judge):
    return [(name, n * (unit or judge)) for name, n, unit in WEEK]


if __name__ == "__main__":
    small, live = week(JUDGE_SMALL), week(JUDGE_LIVE)
    for (name, a), (_, b) in zip(small, live):
        print(f"{name:32}{a:8.3f}{b:8.3f}")
    ts, tl = sum(v for _, v in small), sum(v for _, v in live)
    print(f"{'Group-week':32}{ts:8.2f}{tl:8.2f}")
    print(f"{'Seven weeks':32}{ts * 7:8.2f}{tl * 7:8.2f}")
    print(f"{'30 groups, seven weeks':32}{ts * 210:8.0f}{tl * 210:8.0f}")
    hosting = 2 * (25 + 0.25 + 25)   # two months: Render 1 CPU / 2 GB, 1 GB disk, Supabase Pro
    print(f"{'  with hosting for two months':32}{ts * 210 + hosting:8.0f}{tl * 210 + hosting:8.0f}")
    print(f"{'  per student, four in a group':32}{(ts * 210 + hosting) / 120:8.2f}{(tl * 210 + hosting) / 120:8.2f}")
    print(f"\nunit costs: judge {JUDGE_SMALL:.4f} / {JUDGE_LIVE:.4f}, web search {WEB:.3f}, file {FILE:.3f}, recap {RECAP:.4f}")
