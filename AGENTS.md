# AGENTS.md

Read this file in its entirety before completing any task, and update the
documentation to reflect any changes you make to the repository.

## Project Overview

**Macro Tracker** (MS&E 203 individual prototype, built from the a-stack
template): users log meals by chatting in plain words; one Claude call per
message estimates calories and macros and saves the meal; a one-page dashboard
shows the day's totals vs. targets and the last seven days.

Version 2 adds **Clerk sign-in** (development instance on `*.vercel.app`, per
a-stack PR #1): each user's rows are protected by RLS, and both services act as
the user. Modal and Terraform from the template were removed.

## Repository Structure

```
├── web/          # Next.js app: one page, Clerk, server actions (as the user)
├── api/          # FastAPI service under /api/py: POST /messages (Claude)
├── supabase/     # config.toml, migrations, Makefile
└── vercel.json   # Vercel Services: web + api in one project
```

## Architecture

See [ARCHITECTURE](/ARCHITECTURE.md). Read this before planning.

## Style Guide

See [STYLE](/STYLE.md). Read this before implementing.

## UI/UX Design

See [DESIGN](/DESIGN.md). Read this before planning or implementing anything
that affects UI/UX.

## Development

See [DEVELOPMENT](/DEVELOPMENT.md) for local development, environment
management, and testing.

## CSS and Theming

Every design token is defined in `web/app/globals.css` under Tailwind 4
`@theme`; shadcn's semantic colors map onto them there. Never hardcode colors
or add tokens anywhere else.

## Available Skills

Vendored in `.agents/skills` (symlinked into `.claude/skills`; provenance in
`skills-lock.json`). Use them when relevant:

| Skill | When to use |
|-------|-------------|
| `claude-api` | Anthropic SDK, Agent SDK, model ids, structured outputs |
| `clerk`, `clerk-nextjs-patterns`, `clerk-webhooks`, `clerk-testing`, … | Sign-in, proxy, tokens |
| `supabase-postgres-best-practices` | Schema, migrations, RLS, queries |
| `shadcn` | Adding or modifying UI components |
| `vercel-react-best-practices`, `web-design-guidelines` | React/Next.js code and UI review |
