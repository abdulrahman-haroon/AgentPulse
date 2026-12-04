# Step 4: Scaffold

Goal: create the repository for the chosen design.

1. Create the folder structure and initialise git.
2. Add `AGENTS.md`, `CLAUDE.md`, and `blueprint/` as described in [blueprint-spec.md](blueprint-spec.md).
3. Add a test runner and one real passing test.
4. Add lint and format tooling the stack's community uses.
5. Add `SECURITY.md` with a private way to report vulnerabilities, `.gitignore`, a `LICENSE` the user chose, and a README that says how to run and test.
6. If CI/CD was requested:
   - `.github/workflows/ci.yml`: install from the lockfile (`npm ci` or equivalent), lint, test, build; never `pull_request_target`; least-privilege `permissions`; every action pinned to a full commit SHA with the tag in a comment (resolve with `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`).
   - `.github/dependabot.yml` for the package ecosystem and for GitHub Actions.
   - A release workflow only if the user asked for releases.

7. Run the tests and the build. Fix failures before continuing.

## Rules

- No secrets, personal paths or tokens in any file.
- Do not install global tools without asking.
- Commit in small steps with Conventional Commit messages, each with passing tests.
- Use only the tool versions from the step 2 table. If `gh` is missing, ask the user for the commit SHAs instead of installing it.

## Done when

Tests and build pass locally and the working tree is committed.
