# ADR-002: Local only

Status: accepted
Date: 2026-11-22

## Context
Agent logs contain source code and conversations.

## Decision
No telemetry, Jharoka accounts or listeners. The network is used only for updates, opt-in phone push and opt-in read-only GitHub activity. PR snippets are fetched on request; see ADR-004.

## Alternatives considered
A hosted dashboard: rejected because it would receive private code.

## Consequences
Features that need a server stay opt-in or do not ship.

## Source
Maintainer decision.
