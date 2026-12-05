# Security Policy

Jharoka reads your coding agents' local logs **read-only** (conversation text only when you read, search or hand off a session, or turn on Keep history), contains no telemetry, and uses the network only for optional update checks, opt-in phone notifications via ntfy, and opt-in GitHub activity through your existing GitHub CLI sign-in. GitHub pull request snippets are fetched only when you request a preview, displayed in the main window and not saved by Jharoka. Phone notifications are generic by default; the end of an agent's reply is sent only with its own opt-in. Updates are signed, and the app refuses any update whose signature doesn't match the public key built into it.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private reporting instead:
**Security tab → "Report a vulnerability"** on this repository.

Include what you found, how to reproduce it, and the impact. You'll get a reply as soon as possible.

## Scope

In scope: anything that lets Jharoka leak log contents, run code it shouldn't, write outside its own data folder (other than the user-approved hook entries in `~/.claude/settings.json`), install an unsigned or tampered update, approve a Claude Code permission request the user didn't approve (or approve a different request than the one shown), or be controlled by another program or website.
