# ADR-005: Session credit usage

Status: accepted
Date: 2026-12-05

## Context
Users need to see credit usage alongside individual sessions without confusing it with estimated dollar cost or account-wide plan usage.

## Decision
Sum Copilot's reported AI credits per session from the existing local log cache, deduplicating requests as before. The dashboard and session-history commands return this aggregate to the main window and widget. A missing credit field is not zero; totals with missing records are marked partial. Old saved rows remain readable with credits unavailable.

The UI also shows the USD equivalent at $0.01 per credit, separately from API-cost totals. It is labelled as credit value, not a charge; included plan credits can cover it. The widget abbreviates credits as `cr` and retains full accessible labels and explanatory tooltips.

## Consequences
Totals cover available recent local logs, at most 30 days, and may differ from account-wide billing. Claude and Codex do not report comparable session credits, so their dollar estimates remain unchanged.

## Source
https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing
