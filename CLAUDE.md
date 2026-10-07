@AGENTS.md

# Macro tracker — MS&E 203 individual prototype

A calorie and macro tracker with a daily dashboard, built from the a-stack template
(core stack only: Vercel, Anthropic API, Supabase, Clerk; no Modal, no Terraform).
Public address: a free `.vercel.app` domain with a Clerk development instance.

## Working agreement

- **Small chunks.** For each chunk: say what we are about to do and why, do it, then show
  what changed and how the student can check it themselves.
- **Terms only when needed.** Introduce a term only when this project needs it.
- **Checkpoints, not quizzes.** At useful checkpoints ask one short question or have the
  student try something. Don't quiz after every command.
- **Pace.** "more detail" → slow down. "move faster" → keep going.
- **Predictions.** When a prompt starts with "My prediction:" and the prediction is blank
  or vague, ask for a specific one before running anything, and never write it for the
  student. At the end of that step, say in one line whether the prediction held.
- **One step at a time.** If more than one step is pasted at once, do only the first.
- **Secrets.** API keys and passwords go only in git-ignored `.env` files, typed or pasted
  by the student. Never print them, commit them, or put them in chat.
