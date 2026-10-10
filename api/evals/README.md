# Evals

Small tests of the meal chat, used for the individual prototype report. Each
script calls the app's real code (`app/services/meals.py`: same prompt, JSON
schema and model, settings from `api/.env`) but with a fake database
(`tests/fakes.py`), so nothing is read from or written to Supabase.

Each run calls the model through the Stanford gateway (a few cents in total)
and, because outputs vary, can give slightly different numbers from the
originals.

| Script | What it checks | Original result (2026-10-10, claude-opus-5-5) |
|---|---|---|
| `accuracy.py` | "I ate <food>" for 8 foods with published calories (brand pages, USDA) vs. the published value | 8/8 within ±20%, 7/8 within 2% (eggs +9%); median 6.6 s per call |
| `consistency.py` | The same vague meal sent 3 times | Chipotle bowl 660, 660, 770 kcal; homemade plov 905, 975, 945 kcal |
| `advice.py` | Three advice questions on a made-up 12-day history (low protein, high carbs) | Specific, numbers-based answers; no meal logged, targets unchanged |
| `synthetic_users.py` | Four personas react to the product (hypotheses, not real users) | See `results/2026-10-10-synthetic-users.json` |

## Run

From `api/` (needs `api/.env` with the gateway settings):

```bash
uv run python -m evals.accuracy
uv run python -m evals.consistency
uv run python -m evals.advice
uv run python -m evals.synthetic_users
```

Results are written to `results/latest-<name>.json`; the dated files in
`results/` are the originals quoted in the report.

## Limits

8 familiar branded foods, one run each, is the easy case: it shows the
approach works, not accuracy on home cooking. Times include the network trip to
the gateway. The reference values are the brands' standard US published
figures; check them before relying on the exact numbers.
