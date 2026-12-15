# City Salvage: notes for coding agents

Start with [README.md](README.md), [HANDOFF.md](HANDOFF.md) (every design decision) and [GLOSSARY.md](GLOSSARY.md) (the game's terms; use them). Run `npm run scenarios` after any change to the simulation.

## Agent skills

### Issue tracker

Issues, specs and wayfinder maps live in GitHub Issues on jnissenbaum18/city-salvage, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
