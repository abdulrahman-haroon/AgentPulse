# ADR-002: Local only

Status: accepted
Date: 2026-11-22

## Context
Agent logs contain source code and conversations.

## Decision
No telemetry, accounts or listeners. The network is used only by the updater and the opt-in phone push, from the Rust side.

## Alternatives considered
A hosted dashboard: rejected because it would receive private code.

## Consequences
Features that need a server stay opt-in or do not ship.

## Source
Maintainer decision.
