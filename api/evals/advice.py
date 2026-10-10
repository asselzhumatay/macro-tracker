"""Ask advice questions against a made-up 12-day history (low protein, high carbs).

The history is sample data, not a real user. Read the replies: they should use
specific numbers from the history, suggest concrete foods, note unlogged days,
and not change targets unless asked.
Run: cd api && uv run python -m evals.advice
"""

import asyncio
from datetime import timedelta

from evals.common import DAY, kcal_for, save
from tests.fakes import FakeSupabase

DAYS = [(1650, 62, 240, 52), (1900, 70, 270, 60), (1500, 55, 210, 50), (2100, 75, 300, 70),
        (1700, 60, 250, 55), (1800, 68, 260, 58), (2300, 80, 320, 80), (1600, 58, 230, 52),
        (1750, 66, 245, 57), (1950, 72, 280, 62), (1550, 54, 225, 50), (1850, 70, 265, 60)]
FOODS = ["white rice"] * 9 + ["pasta"] * 6 + ["banana"] * 8 + ["oatmeal"] * 7 + ["chicken breast"] * 3 + ["latte"] * 10
QUESTIONS = [
    "what am I missing to hit my macros today?",
    "how did I do over the last two weeks? any patterns?",
    "I want to build muscle and go to the gym 4 times a week, how should I adjust my targets?",
]


def history() -> FakeSupabase:
    db = FakeSupabase()
    db.tables["targets"] = [{"calories": 1850, "protein_g": 100, "carbs_g": 228, "fat_g": 60}]
    db.tables["daily_totals"] = [
        {"eaten_on": (DAY - timedelta(days=13 - i)).isoformat(),
         "calories": k, "protein_g": p, "carbs_g": c, "fat_g": f}
        for i, (k, p, c, f) in enumerate(DAYS)
    ]
    db.tables["meals"] = [{"meal_type": "breakfast", "description": "oatmeal with banana and honey"}]
    db.tables["meal_items"] = [{"name": n} for n in FOODS]
    return db


async def main() -> None:
    rows = []
    for q in QUESTIONS:
        r = await kcal_for(q, history())
        rows.append({"question": q, "logged_kcal": r["kcal"], "reply": r["reply"]})
        print(f"\nQ: {q}\nA: {r['reply']}")
    print("\nsaved", save("advice", {"note": "Sample 12-day history (made up).", "rows": rows}))


asyncio.run(main())
