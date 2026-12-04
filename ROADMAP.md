# Jharoka roadmap

A *jharoka* (Urdu جھروکا) is the carved balcony window of Mughal buildings, built to look out over everything below. That's the idea: one window over every AI coding agent and every repo you work on.

Jharoka already **watches** your agents (see the [README](README.md)). Next it will help you **start** projects the right way, **see** how each project is built and who is working on it, and later **orchestrate** agents without giving up control.

Nothing on this page is built yet unless it's marked ✅. Ideas and feedback are welcome: [open a feature request](../../issues/new?template=feature_request.yml).

---

## Principles

These don't change as features are added.

1. **Any agent.** Claude Code, Codex, GitHub Copilot, and anything else that reads a Markdown file. Nothing Jharoka creates is locked to one vendor.
2. **Your agents do the thinking.** Jharoka never calls an AI model itself. Research, planning and code come from the agent you already use, on your own subscription. Jharoka has no AI bill and no API keys.
3. **Local first.** No accounts, no telemetry, no servers, no open ports. The network is used only for features you turn on.
4. **You stay in control.** Nothing is ever auto-approved, and Jharoka never starts an agent with permission checks turned off.
5. **Read before write.** Jharoka reads your repos to show them. Changes to your code come from your agent, under that agent's own permission prompts.
6. **Open playbook.** The best practices Jharoka uses are plain Markdown files in this repo. Anyone can read them, and the community can improve them with a pull request.

---

## 1. Start: new projects done right ⏳ next

AI tooling changes every month. Starting a project shouldn't mean pasting the same long prompt, guessing which tools are current, and hand-writing CI files again.

### New project wizard

Click **New project** and answer a few questions:

- **Idea:** one or two sentences about what you're building.
- **Platform:** web, desktop, mobile, API, CLI or library.
- **Your experience:** what you already know (for example strong backend, new to mobile), so suggestions fit you.
- **Folder:** where the project should live.
- **Extras:** CI/CD, tests, release pipeline, project notes.
- **Agent:** Claude Code, Codex or Copilot (started for you), or **Copy prompt** to paste into any other tool.

The agent then:

1. **Researches now, not from memory.** It checks current versions and official docs, and every choice cites a source and a date.
2. **Proposes 2 or 3 designs** with honest trade-offs (cost, complexity, how well it fits your experience), and you pick one.
3. **Sets up the repo:** folder structure, a living blueprint (below), tests, lint, GitHub Actions pinned to exact versions, Dependabot, a release workflow and a security policy.
4. **Writes down why.** Every choice gets a short decision record, so you and the next agent know why it was made.

The project shows up in Jharoka immediately, so you watch it being built.

### The playbook

The wizard is driven by a **playbook**: Markdown files in a `playbook/` folder of this repo (arriving with the wizard) that describe *how* to start a project well (interview, research, propose, scaffold, record), not a frozen list of "best tools of 2026". Because the agent researches at run time, the playbook doesn't go stale. Because it's plain Markdown in a public repo, anyone can suggest improvements. The same playbook will also ship as a Claude Code plugin, so terminal users can run it without the app.

### The living blueprint

Every project started with Jharoka gets a **blueprint**, plain files every agent understands:

```
AGENTS.md              rules for any agent, including "keep the blueprint up to date"
CLAUDE.md              one line: read AGENTS.md
blueprint/
  architecture.md      components, connections and data flow, with diagrams
  stack.md             each tool, its version, why it was chosen, source and date
  decisions/           one short record per important choice
.github/workflows/     CI/CD, actions pinned to exact versions
```

**What makes it different:** Jharoka creates the blueprint, whichever agent works on the repo keeps it current (because `AGENTS.md` tells it to), and Jharoka draws it. Your architecture diagram stays true without anyone redrawing it.

---

## 2. See: every repo, end to end ⏳ planned

Open a repo (a local folder, or **Clone from GitHub**) and see the whole thing on one screen.

### System design view

- **Architecture diagram** drawn from the blueprint: components, how they connect, where data flows.
- **Stack and decisions:** what the project uses and why, linked to each decision record.
- **Docs map:** every Markdown file in the repo (README, AGENTS.md, notes, decision records) as a linked map you can read inside the app, safely, as plain formatted text.

### Map this repo

Repos without a blueprint get a **Map this repo** button. Your chosen agent reads the code and writes the blueprint, and from then on the view stays current. Before that, Jharoka sketches a rough picture from files it can read safely: `package.json`, `Cargo.toml`, `docker-compose.yml`, workflow files and similar.

### Agents in this repo

A live tree of everything working on the project:

```
my-app
├─ Claude · "Add login page"        ● working     sub-agents: 2
│    ├─ Explore                      ✓ done
│    └─ Plan                         ● working
├─ Copilot (VS Code) · "Fix CI"     ◐ needs you   [Allow once] [Deny] [Open]
├─ Team "release" · tasks 4 of 7    2 blocked
└─ ⚠ 2 agents are editing src/auth.ts
```

It includes sessions from terminals, VS Code and Visual Studio, sub-agents, Claude Code agent teams and their task lists, and background sessions, with cost, approvals and quick actions on each row.

### Workspace: all your repos

Connect several repos and get one map of your whole system: each repo as a card, lines where one depends on another (a shared package, an API), and on each card the live agents, today's cost and anything waiting for you.

---

## 3. Orchestrate: run agents without losing control ⏳ later

Other orchestrators start their own agents and only see those. Jharoka already sees every agent on your machine, so it can coordinate across all of them.

| Feature | What it does |
|---|---|
| **Dispatch** | Start a task in a background agent, in its own git worktree, from the repo view. You choose the permission mode for each task; "bypass permissions" is never offered. |
| **Limit-aware queue** | "Run this when my 5-hour window resets" or "run tonight". Jharoka already knows your plan usage and forecasts when a limit fills up, and it respects quiet hours. |
| **Limit failover** | Claude hits its plan limit mid-task? Jharoka offers to hand the work to Codex or Copilot with a brief of where it stopped. |
| **Done means done** | A task only counts as finished when the project's check passes (tests, build, lint). Claude Code's `TaskCompleted` hook can send it back to work if it doesn't. |
| **Collision check** | Before a task starts, Jharoka warns if another agent (any vendor) is editing the same files. |
| **Approvals inbox** | Every permission request from every agent in one queue: full command, Allow once, Deny. Never "always allow". |
| **Flight recorder** | A local, per-task record of what each agent ran and changed, for trust, debugging and review. |
| **Cost per outcome** | What a finished task cost, not just what tokens cost. |

---

## 4. Everywhere ⏳ planned

- **macOS and Linux** builds.
- Support for more agents as they appear (Gemini CLI and others), read from their local logs.

---

## Already shipped ✅

Live board for every agent, sub-agents, plan usage for Claude Code, Codex and Copilot, approvals from the app, quick reply, session search and handoff, graph view, projects, recap, alerts and quiet hours, phone notifications, floating widget with hotkeys, signed in-app updates. See the [README](README.md) and [CHANGELOG](CHANGELOG.md).
