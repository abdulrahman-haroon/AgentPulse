# Blueprint specification

The blueprint is plain files any agent can read and Jharoka can draw. Version 1.

```
AGENTS.md
CLAUDE.md
blueprint/
  architecture.md
  stack.md
  decisions/ADR-NNN-short-title.md
```

## AGENTS.md

Rules for any agent working in the repo. It must contain this section verbatim:

```
## Blueprint
Keep `blueprint/` true. In the same change that adds a component, tool or data flow,
update `blueprint/architecture.md`, `blueprint/stack.md` and add a decision record.
```

## CLAUDE.md

One line: `Read AGENTS.md.`

## blueprint/architecture.md

A short description followed by exactly one fenced `mermaid` block holding a `flowchart`. Jharoka reads only this subset:

- First line: `flowchart TD`, `flowchart TB`, `flowchart LR` or `flowchart RL`.
- Node: `id[Label]`, `id(Label)` or `id[(Label)]` for a data store. `id` is letters, digits and `_`.
- Edge: `a --> b` or `a -->|label| b`.
- Group: `subgraph id[Title]` ... `end`, one level deep.
- A node declared `external_name[Label]:::external` marks something outside the repo.

Everything else is ignored by the app and still renders on GitHub. Labels are plain text, at most 60 characters.

## blueprint/stack.md

A single table:

| Tool | Version | Why | Source | Date |
|---|---|---|---|---|

`Source` is a URL. `Date` is `YYYY-MM-DD`, the day the fact was checked.

## blueprint/decisions/ADR-NNN-short-title.md

```
# ADR-NNN: Title

Status: accepted | superseded by ADR-MMM
Date: YYYY-MM-DD

## Context
## Decision
## Alternatives considered
## Consequences
## Source
```

`NNN` is zero-padded and never reused.
