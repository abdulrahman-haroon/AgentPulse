# ADR-003: Starting agents for a new project

Status: accepted
Date: 2026-12-04

## Context
The New project wizard must start Claude Code, Codex or Copilot in a new folder. User-written text must never reach a shell, and permission checks must stay on.

## Decision
Jharoka writes the playbook and the user's answers into a brief file in the new folder, then starts the agent by fixed program name with one fixed instruction: read the brief. No user text is passed as an argument. No permission-bypass flag is ever passed. The folder must be new or empty, local, and have a plain name.

## Alternatives considered
Passing the whole prompt as an argument: rejected because Windows `.cmd` shims go through the command interpreter, and long arguments hit the 32k limit.

## Consequences
The brief stays in the folder until the agent deletes it at the end of step 5. Codex and Copilot argument forms are unverified on this machine; Copy prompt always works.

## Source
https://learn.microsoft.com/en-us/windows/win32/procthread/process-creation-flags
