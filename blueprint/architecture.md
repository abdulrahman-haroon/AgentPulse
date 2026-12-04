# Architecture

Jharoka watches agent logs and hook events on this computer and shows them in a tray app. Nothing leaves the machine except the updater and opt-in phone push.

```mermaid
flowchart LR
subgraph agents[Agents]
claude[Claude Code]
codex[Codex CLI]
copilot[Copilot CLI]
end
hooks[Hook scripts]
logs[(Agent logs)]
events[(events.jsonl)]
subgraph app[Jharoka]
rust[Rust backend]
ui[React dashboard]
widget[Floating widget]
end
github[GitHub Releases]:::external
ntfy[ntfy server]:::external
claude --> hooks
hooks -->|append| events
claude --> logs
codex --> logs
copilot --> logs
logs -->|read only| rust
events --> rust
rust -->|typed commands| ui
rust --> widget
rust -->|updates| github
rust -->|opt-in push| ntfy
```

## Rules that shape the design
- Only the Rust backend reads agent logs; the UI gets typed command results.
- Hooks talk to the app through a file, never a port.
- Only `hooks.rs` writes outside the app data folder, and only on a user click.
