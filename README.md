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
- **Advice and patterns** from your own data: "what am I missing to hit my
  macros today?", "how did I do over the last two weeks?", "I want to build
  muscle, how should I adjust my targets?" (Claude sees the last 30 days).
- **Undo** removes a wrongly logged meal.
- **Daily dashboard:** calories, protein, carbs and fat vs. targets, a 7-day
  calorie chart, and previous days via ← Prev / Next →.
- **Targets** per person: edit them, or ask in the chat ("set my targets for
  55 kg").
- **Sign-in** with Clerk (email or Google); everyone sees only their own data.
- Claude's original estimate is stored next to the saved items (`meals.ai_estimate`)
  so edits and accuracy can be evaluated later.

## Accounts and data

Version 2 adds Clerk sign-in (a Clerk *development* instance, because the app
runs on a `*.vercel.app` address; see a-stack PR #1). Every row has an owner and
Supabase row-level security returns only the signed-in user's rows. The web app
and the API act as the user with their Clerk session token; no service uses the
Supabase secret key. Version 1 (no sign-in, shared data) is in the Git history.

## Stack

| Part | Choice |
|---|---|
| Web | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, bun (`web/`) |
| API | FastAPI under `/api/py`, Python 3.12, uv (`api/`) |
| LLM | Claude Opus 5.5 via the Stanford AI API Gateway (Anthropic Messages API, structured JSON output) |
| Auth | Clerk (Supabase third-party auth) |
| Database | Supabase Postgres with RLS (`supabase/migrations/`) |
| Hosting | Vercel Services: web + API in one project (`vercel.json`) |

## Run it locally

Prerequisites: Node ≥ 22, bun, uv, and the Supabase CLI (`brew install node uv
oven-sh/bun/bun supabase/tap/supabase`).

1. **Clerk.** Create an application, activate the Supabase integration
   (<https://clerk.com/setup/supabase>), and note its Frontend API domain.
2. **Database.** Create a Supabase project, add Clerk under Authentication →
   Third-Party Auth, then from the repository root: `supabase login`,
   `supabase link --project-ref <ref>`, `supabase db push`.
3. **Settings.** Copy `api/.env.example` to `api/.env` and `web/.env.example`
   to `web/.env`, and fill them in (Clerk keys and JWKS URL, Supabase URL and
   publishable key, Stanford gateway key or an Anthropic key). These files are
   git-ignored.
4. **Run** the API and the web app in two terminals:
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

**Evals** (`api/evals/`): accuracy on 8 foods with published calories,
consistency of repeated estimates, advice on a sample history, and synthetic
user interviews, with the original results quoted in the report. See
[api/evals/README.md](api/evals/README.md).

## Deploy

Vercel builds both services from `main` on every push. The Vercel project needs
the variables from both `.env` files: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`,
`CLERK_SECRET_KEY` (sensitive), `NEXT_PUBLIC_CLERK_SIGN_IN_URL`,
`NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `CLERK_JWKS_URL`, `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, `AI_GATEWAY_URL`, `AI_GATEWAY_KEY` (sensitive),
`LLM_MODEL`.

## Docs

[AGENTS.md](AGENTS.md) (start here for coding agents) ·
[ARCHITECTURE.md](ARCHITECTURE.md) · [DEVELOPMENT.md](DEVELOPMENT.md) ·
[DESIGN.md](DESIGN.md) · [STYLE.md](STYLE.md)
