# Macro Tracker

Log what you eat by chatting in plain words ("2 scrambled eggs with butter and
a slice of toast"). Claude estimates each food's calories, protein, carbs and
fat, saves the meal, and the dashboard shows the day's totals against your
targets plus the last seven days.

MS&E 203 individual prototype, built from
[henryrobbins/a-stack](https://github.com/henryrobbins/a-stack).

## What it does

- **Chat to log meals.** Each message is one Claude call that returns a short
  reply and, when the message describes food, a list of items with portions and
  macros. Food is saved as a meal; questions ("how much protein do I still
  need?") are answered from today's totals and nothing is saved.
- **Undo** removes a wrongly logged meal.
- **Daily dashboard:** calories, protein, carbs and fat vs. targets, a 7-day
  calorie chart, and previous days via ← Prev / Next →.
- **Editable targets** (shared in version 1).
- Claude's original estimate is stored next to the saved items (`meals.ai_estimate`)
  so edits and accuracy can be evaluated later.

## Version 1 scope

No sign-in: everyone who opens the site shares one log and one set of targets.
Only server code touches the database (with the Supabase secret key), so the
browser never has database access. Version 2 adds Clerk sign-in and per-user
data; photo logging may follow.

## Stack

| Part | Choice |
|---|---|
| Web | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, bun (`web/`) |
| API | FastAPI under `/api/py`, Python 3.12, uv (`api/`) |
| LLM | Claude Opus 5.5 via the Stanford AI API Gateway (Anthropic Messages API, structured JSON output) |
| Database | Supabase Postgres (`supabase/migrations/`) |
| Hosting | Vercel Services: web + API in one project (`vercel.json`) |

## Run it locally

Prerequisites: Node ≥ 22, bun, uv, and the Supabase CLI (`brew install node uv
oven-sh/bun/bun supabase/tap/supabase`).

1. **Database.** Create a Supabase project, then from the repository root:
   `supabase login`, `supabase link --project-ref <ref>`, `supabase db push`.
2. **Settings.** Copy `api/.env.example` to `api/.env` and `web/.env.example`
   to `web/.env`, and fill them in (Supabase URL and secret key; Stanford
   gateway key, or an Anthropic key). These files are git-ignored.
3. **Run** the API and the web app in two terminals:
   ```bash
   cd api && make install && make dev     # http://localhost:8000
   cd web && make install && make dev     # http://localhost:3000
   ```

## Tests

```bash
cd api && uv run pytest tests/ -v     # Claude and Supabase are faked; no keys needed
cd web && bun run test                # date and totals helpers
```

`make lint`, `make typecheck` (and `make format`) in each package run the code
checks that CI also runs on every push.

## Deploy

Vercel builds both services from `main` on every push. The Vercel project needs
these environment variables: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
`AI_GATEWAY_URL`, `AI_GATEWAY_KEY`, `LLM_MODEL`.

## Docs

[AGENTS.md](AGENTS.md) (start here for coding agents) ·
[ARCHITECTURE.md](ARCHITECTURE.md) · [DEVELOPMENT.md](DEVELOPMENT.md) ·
[DESIGN.md](DESIGN.md) · [STYLE.md](STYLE.md)
