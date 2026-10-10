"""Send the same vague meal 3 times and compare the calorie estimates.

Run: cd api && uv run python -m evals.consistency
"""

import asyncio

from evals.common import kcal_for, save

MEALS = ["a big plate of homemade lamb plov", "a chicken burrito bowl from Chipotle"]
RUNS = 3


async def main() -> None:
    out = {}
    for meal in MEALS:
        out[meal] = [(await kcal_for(f"I ate {meal}"))["kcal"] for _ in range(RUNS)]
        lo, hi = min(out[meal]), max(out[meal])
        print(f"{meal:40} {out[meal]}  spread {round((hi - lo) / lo * 100)}%")
    print("saved", save("consistency", {"runs_kcal": out}))


asyncio.run(main())
