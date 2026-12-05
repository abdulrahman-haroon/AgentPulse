# ADR-004: On-demand GitHub PR previews

Status: accepted
Date: 2026-12-05

## Context
Users want a quick workspace overview and to inspect a small part of a pull request without leaving the app. Diffs can contain private code.

## Decision
Home reuses the existing local dashboard data and links to other views; it does not fetch another data source. When GitHub activity is enabled, the main window can request a preview for a PR already in its results. The backend validates the repository and PR, reuses the account that read the repository, and requests at most 30 files via the GitHub CLI. Snippets are capped, displayed as plain text and not saved by Jharoka. The widget and notifications never receive them.

## Consequences
Preview snippets are fetched only when requested; separately, opt-in GitHub activity refreshes periodically. A full diff remains available on GitHub. The webview has no network or shell permission.

## Source
https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files
