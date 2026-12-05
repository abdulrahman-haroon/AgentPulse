# ADR-006: Activity overview and diagram interaction

Status: accepted
Date: 2026-12-05

## Context
Users need a quick visual overview and a way to explore architecture without confusing local agent usage with GitHub activity.

## Decision
Home combines existing local dashboard and session-history data in simple SVG charts. Home, History and Insights reuse the existing opt-in GitHub stats command for locally detected repositories; account and repository filters apply only to GitHub activity. Counts cover PRs and issues opened in the selected period, subject to existing fetch limits. Accounts indicate which sign-in read a repository, not the author.

Project diagrams retain the existing local layout and add zoom, scroll/drag panning, keyboard-selectable nodes and a connection inspector. No additional project reads, network access or dependencies are required.

## Consequences
GitHub results can be incomplete when additional accounts are disabled, repositories are unreadable, or fetch caps apply. Local usage cannot be attributed reliably to GitHub accounts. The diagram remains usable without dragging through scrollbars and keyboard controls.

## Source
https://carbondesignsystem.com/data-visualization/simple-charts/
