"""Calories for 8 foods with published nutrition vs. the published value.

Reference values: brand nutrition pages (McDonald's, Coca-Cola, Starbucks,
Chick-fil-A, Clif Bar) and USDA FoodData Central (banana, eggs).
Run: cd api && uv run python -m evals.accuracy
"""

import asyncio
import statistics

from evals.common import kcal_for, save

REFERENCE = [
    ("a McDonald's Big Mac", 590),
    ("a medium McDonald's french fries", 320),
    ("a 12 oz can of Coca-Cola", 140),
    ("a grande Starbucks caffe latte with 2% milk", 190),
    ("a Chick-fil-A chicken sandwich", 420),
    ("a Clif Bar, chocolate chip", 250),
    ("a medium banana", 105),
    ("2 large eggs, hard boiled", 143),
]


async def main() -> None:
    rows = []
    for food, ref in REFERENCE:
        r = await kcal_for(f"I ate {food}")
        rows.append({"food": food, "reference": ref, "estimate": r["kcal"],
                     "error_pct": round((r["kcal"] - ref) / ref * 100, 1),
                     "seconds": r["seconds"], "tokens": r["tokens"]})
        print(f"{food:48} ref {ref:4}  est {r['kcal']:4}  {rows[-1]['error_pct']:+6.1f}%  {r['seconds']} s")
    within20 = sum(abs(r["error_pct"]) <= 20 for r in rows)
    within2 = sum(abs(r["error_pct"]) <= 2 for r in rows)
    median_s = statistics.median(r["seconds"] for r in rows)
    print(f"\nwithin 20%: {within20}/{len(rows)}  within 2%: {within2}/{len(rows)}  median {median_s} s")
    print("saved", save("accuracy", {"rows": rows}))


asyncio.run(main())
