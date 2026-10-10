# DEVELOPMENT.md

## Prerequisites

- [bun](https://bun.sh) and Node ≥ 22
- [uv](https://docs.astral.sh/uv/) (Python 3.12 is installed automatically)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- [lefthook](https://lefthook.dev) (optional) for pre-commit checks: `lefthook install`

There is no local database: development uses the hosted Supabase project.

## Environment

| File | Variables |
|---|---|
| `api/.env` | `CLERK_JWKS_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `AI_GATEWAY_URL`, `AI_GATEWAY_KEY` (or `ANTHROPIC_API_KEY`), `LLM_MODEL` |
| `web/.env` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |

Each starts from the `.env.example` beside it and is git-ignored. The gateway
lists the models a key may use: `GET https://aiapi-prod.stanford.edu/v1/models`
with `Authorization: Bearer <key>`.

## Running

```bash
cd api && make install && make dev   # FastAPI on :8000
cd web && make install && make dev   # Next.js on :3000, proxies /api/py to :8000
```

## Database changes

Add `supabase/migrations/NNN_name.sql` (see STYLE.md), then:

```bash
supabase db push                                   # apply to the linked project
supabase gen types typescript --linked --schema public > web/types/database.ts
```

## Checks

Each package has `install`, `dev`, `lint`, `format`, `typecheck`, and `test`
Make targets. API tests fake Claude and Supabase (`api/tests/fakes.py`) and
bypass Clerk except in `test_auth.py`, so they need no keys; web tests cover the pure helpers in `web/lib/day.ts`. CI
(`.github/workflows/`) runs the same checks on every push.
