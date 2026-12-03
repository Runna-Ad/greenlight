@AGENTS.md

## Database
- Before any ad-hoc `execute_sql`, run one read-only query on
  `information_schema.columns` for the tables you will touch. Never guess a
  column name (e.g. there is no `deleted_at` on these tables).

## Scripts
- A test or helper script that imports project packages (sharp, etc.) lives
  under `scripts/` in the repo (or uses `createRequire` pointed at the repo).
  Scratchpad scripts cannot find `node_modules`. (replay P5 2026-10-22)

## Previews
- To test a branch, open its fixed preview address (the branch alias Vercel
  keeps for every branch), never the address of one single build. A sign-in
  there lasts across pushes. Ask Pedro to sign in only when that address shows
  the login page. (replay P1 2026-12-01)
