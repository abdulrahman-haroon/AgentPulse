# Step 5: Record why

Goal: let the next person or agent know why each choice was made.

For every important choice in the chosen design write `blueprint/decisions/ADR-NNN-short-title.md` using the template in [blueprint-spec.md](blueprint-spec.md): context, decision, alternatives considered, consequences, source and date.

Then fill `blueprint/stack.md` from the step 2 table (only tools actually used) and `blueprint/architecture.md` with the component diagram.

Commit the records with the code they explain.

## Keeping it true

`AGENTS.md` tells every future agent to update the blueprint in the same change as the code. A change that adds a component, tool or data flow without updating the blueprint is incomplete.

## Done when

Each tool in `stack.md` links to a decision, and the diagram matches the code.
