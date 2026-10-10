# ARCHITECTURE.md

| Concern | Choice |
|---|---|
| Web | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, bun |
| API | FastAPI on Vercel, served by Vercel Services under `/api/py` |
| Database | Supabase Postgres |
| LLM | Anthropic Python SDK, via the Stanford AI API Gateway |
| Auth | None in version 1 (all data shared); Clerk planned for version 2 |

## Request flow

```
browser ──POST /api/py/messages──▶ FastAPI (api/) ──▶ Stanford gateway ──▶ Claude
   │                                   └──secret key──▶ Supabase (log_meal)
   └──server actions──▶ Next.js (web/) ──secret key──▶ Supabase (read day, undo, targets)
```

- **Same origin.** `vercel.json` routes `/api/py/*` to the `api` service and
  everything else to `web`. In development, `web/next.config.ts` rewrites
  `/api/py/*` to `localhost:8000`.
- **Server-only database access.** Every table has RLS enabled with no policies
  and grants only to `service_role`, so the publishable key can read nothing.
  Both services use the secret key, which never reaches the browser (no
  `NEXT_PUBLIC_` prefix).

## Meal chat

`POST /api/py/messages {message, eaten_on, local_time}`
(`api/app/services/meals.py`):

1. Load the day's targets, totals and meals from Supabase.
2. One `messages.create` call with the system prompt `meal_system.j2` (rules,
   targets, totals, meals so far) and `output_config.format` set to a JSON
   schema: `{reply, meal_type | null, items[{name, quantity, calories,
   protein_g, carbs_g, fat_g}]}`. Pydantic validates the reply (including
   non-negative numbers, which structured outputs can't express).
3. If there are items, `log_meal()` saves the meal and items in one transaction,
   with the reply, Claude's original output (`ai_estimate`), model, tokens and
   duration. Otherwise nothing is saved and only the reply is returned.

Gateway settings are named `AI_GATEWAY_*` / `LLM_MODEL` because tools such as
Claude Code export `ANTHROPIC_BASE_URL`, which would otherwise override `.env`.

## Data model

| Object | Purpose |
|---|---|
| `targets` | One shared row of daily goals (version 1) |
| `meals` | One logged meal: date, type, the user's text, Claude's reply and raw estimate, usage |
| `meal_items` | The foods of a meal with portion and macros |
| `log_meal()` | Inserts a meal and its items atomically |
| `daily_totals` | View: calories and macros per day |
| `users` | From the template; unused until Clerk is added in version 2 |

## Web

One page (`web/app/page.tsx` → `components/today/TodayView.tsx`). The browser
supplies the date and time so "today" follows the user's time zone. Server
actions in `web/lib/actions/day.ts` read a day, undo a meal, and save targets.
