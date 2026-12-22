<!-- github-publish:start -->
## GitHub Auto-Publish Rule (global - all agents, STRICT)

For every project or deliverable you build, fix, create, or change, publish it to the user's GitHub (account: `BilalAjmad`) from the very start and keep updating it. Do not wait for the work to finish.

- **Create the repo first.** Before writing code or making changes, run `git init` (if needed), write a `README.md` with a **Status** section and a `.gitignore` that excludes secrets, commit, and create the repo: `gh repo create <kebab-case-name> --public --source . --push`. If a remote already exists, reuse it. New repos default to public. Use `--private` only when the user explicitly says so.
- **Show the exact completion % in the README.** The README's **Status** section must clearly state how much is complete, e.g. `**Progress: 49% complete** (12 of 25 tasks done)`, plus the checklist: done `- [x]`, remaining `- [ ]`. Even if the project is only half done or a single step is finished, write the real percentage (no rounding up, no stale number).
- **Keep the README status current.** Every push must update the **Status** section and the percentage to match the real state of the work.
- **Push as you go.** After every meaningful step, commit with a clear message and run `git push`. Never wait until the end to publish.
- **Security before every commit:** run `git status` and review the diff. `.gitignore` must exclude every secret and sensitive file: `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, credentials, tokens, API keys, service-account JSON, browser cookies/profiles and password stores. Never print, log, echo, commit or upload a secret. If one ever reached a commit, tell the user and rotate it immediately. Never commit large binaries.
- **Git safety:** never force-push, rewrite shared history, or use `--no-verify`.
- **Ask the user only if something is ambiguous or risky** (unclear repo name, multiple remotes, push conflict, sensitive content). If publishing fails, show the exact error and stop.
- **Report the repo URL** at the start and after major updates.

<!-- github-publish:end -->
