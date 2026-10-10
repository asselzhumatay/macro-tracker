# ARCHITECTURE.md

| Concern | Choice |
|---|---|
| Web | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, bun |
| API | FastAPI on Vercel, served by Vercel Services under `/api/py` |
| Database | Supabase Postgres with row-level security |
| LLM | Anthropic Python SDK, via the Stanford AI API Gateway |
| Auth | Clerk 7 (development instance); Supabase trusts Clerk session tokens (third-party auth) |

## Request flow

```
browser ──POST /api/py/messages + Clerk token──▶ FastAPI (api/) ──▶ Stanford gateway ──▶ Claude
   │                                               └──user token──▶ Supabase (RLS)
   └──server actions──▶ Next.js (web/) ──user token──▶ Supabase (RLS)
```

- **Same origin.** `vercel.json` routes `/api/py/*` to the `api` service and
  everything else to `web`. In development, `web/next.config.ts` rewrites
  `/api/py/*` to `localhost:8000`.
- **Sign-in.** `web/proxy.ts` requires a Clerk session on every page except
  `/sign-in` and `/sign-up`. FastAPI verifies the bearer token against Clerk's
  JWKS (`api/app/auth.py`); `/api/py/health` is the only open route.
- **Pass-through auth.** Both services forward the user's Clerk token to
  Supabase with the publishable key, so every read and write is under RLS.
  Nothing uses the secret key.
- **Ownership.** `meals`, `meal_items` and `targets` have `user_id`
  (default `current_app_user_id()`); policies compare it with the caller.
  `ensure_app_user()` creates the `users` row and default targets on first
  visit, so the Clerk webhook is not needed.

## Meal chat

`POST /api/py/messages {message, eaten_on, local_time}`
(`api/app/services/meals.py`):

1. `ensure_app_user()`, then load the day's targets, totals and meals, plus the
   past 30 days (daily totals, averages, ten most frequent foods) so Claude can
   answer questions about patterns and give advice.
2. One `messages.create` call with the system prompt `meal_system.j2` (rules,
   targets, totals, meals so far) and `output_config.format` set to a JSON
   schema: `{reply, meal_type | null, items[{name, quantity, calories,
   protein_g, carbs_g, fat_g}], targets | null}`. Pydantic validates the reply (including
   non-negative numbers, which structured outputs can't express).
3. If there are items, `log_meal()` saves the meal and items in one transaction,
   with the reply, Claude's original output (`ai_estimate`), model, tokens and
   duration. If the user asked to change their targets, the reply's `targets`
   are saved to their row. Otherwise nothing is saved and only the reply is
   returned.

Gateway settings are named `AI_GATEWAY_*` / `LLM_MODEL` because tools such as
Claude Code export `ANTHROPIC_BASE_URL`, which would otherwise override `.env`.

## Data model

| Object | Purpose |
|---|---|
| `users` | Clerk user id → internal id (`current_app_user_id()`) |
| `targets` | Daily goals, one row per user |
| `meals` | One logged meal: date, type, the user's text, Claude's reply and raw estimate, usage |
| `meal_items` | The foods of a meal with portion and macros |
| `log_meal()` | Inserts a meal and its items atomically |
| `daily_totals` | View: calories and macros per user per day (caller's RLS) |
| `ensure_app_user()` | First visit: creates the users row and default targets |
| `claim_unowned_rows()` | One-off (secret key): gave the version 1 rows to an account |

## Web

One page (`web/app/page.tsx` → `components/today/TodayView.tsx`). The browser
supplies the date and time so "today" follows the user's time zone. Server
actions in `web/lib/actions/day.ts` read a day, undo a meal, and save targets,
as the signed-in user (`web/lib/supabase/server.ts`).
