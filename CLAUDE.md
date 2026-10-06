@AGENTS.md

## Claude Code specifics

- Skills in `.claude/skills/`: `add-event` (new event type end to end), `add-feature` (vertical slice
  with tests), `backup-restore` (snapshot and restore drill). Use them instead of improvising.
- Subagents in `.claude/agents/`: `test-writer` writes the failing tests first; `durability-reviewer`
  reviews a diff for any way the count could be lost. Ask `durability-reviewer` before finishing any
  change to `packages/domain`, `packages/api/src/eventStore.ts` or `packages/api/src/service.ts`.
- A hook formats edited files with Prettier. Do not fight it.
- To see the app: `npm run seed` once, then `npm run dev`, then open http://localhost:5173.
