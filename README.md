# agent-autopublish

> One command to make every AI coding agent on your machine (or in one repository) auto-publish its work to GitHub: repo created at the start, README status with the exact completion percentage, and a push after every meaningful step.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-success.svg)

## Status

**v1.0.0: 100% complete** (10 of 10 tasks done) - shipped

- [x] Project scaffold, license, initial README
- [x] Agent registry + auto-detection
- [x] Rule template + install / update / uninstall engine
- [x] Interactive multi-select terminal UI
- [x] CLI commands and flags
- [x] Automated tests
- [x] End-to-end test (temp home + real-machine detection)
- [x] Complete documentation
- [x] Publish public GitHub repo and verify `npx github:` install
- [x] v1.0.0 tag

**v1.1.0: 100% complete** (10 of 10 tasks done) - released

- [x] Security rule: API keys, sensitive files and secrets
- [x] Project-level targets for all 20 agents
- [x] Project scope in install engine
- [x] Project scope in uninstall + status
- [x] `--project [dir]` CLI flag + help
- [x] Tests for the security rule
- [x] Tests for project scope
- [x] README documentation for project mode
- [x] Full verification (tests + real runs)
- [x] v1.1.0 tag

---

## Table of contents

- [What is this?](#what-is-this)
- [The rule it installs](#the-rule-it-installs)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Interactive installer](#interactive-installer)
- [CLI reference](#cli-reference)
- [Examples](#examples)
- [Supported agents](#supported-agents)
- [What gets written to disk](#what-gets-written-to-disk)
- [Verify, update, and uninstall](#verify-update-and-uninstall)
- [Safety](#safety)
- [Testing](#testing)
- [How detection works](#how-detection-works)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## What is this?

`agent-autopublish` is a zero-dependency command-line installer for the **GitHub Auto-Publish Rule** - an instruction block that tells AI coding agents to publish their work to GitHub as it goes.

You run the installer once. It scans your home directory and `PATH`, shows every supported AI coding agent it can find with the detected ones already selected, and lets you toggle any of them before writing the rule. After that, every agent that reads its global instructions follows the same rule in every project.

You can also install the rule into a single repository with `--project`: the same marked block is written into the project's agent files (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/...`, ...) so it travels with the repo and applies to anyone who opens it.

**Why it exists:** AI agents finish a project locally and leave it there. This rule makes the GitHub repo part of the workflow from the very first step, and keeps the README's completion percentage honest at all times - even when a project is only 49% done.

**What it is not:** it does not run an agent for you, does not create repos by itself, and does not upload anything. It installs instructions; your agents do the publishing. It adds no dependencies and makes no network calls except optional `gh` detection for your GitHub username.

---

## The rule it installs

The rule is written between two HTML comment markers so it can be updated or removed cleanly later:

```markdown
<!-- github-publish:start -->
## GitHub Auto-Publish Rule (global - all agents, STRICT)

For every project or deliverable you build, fix, create, or change, publish it to the user's GitHub (account: `<account>`) from the very start and keep updating it. Do not wait for the work to finish.

- **Create the repo first.** Before writing code or making changes, run `git init` (if needed), write a `README.md` with a **Status** section and a `.gitignore` that excludes secrets, commit, and create the repo: `gh repo create <kebab-case-name> --public --source . --push`. If a remote already exists, reuse it. New repos default to public. Use `--private` only when the user explicitly says so.
- **Show the exact completion % in the README.** The README's **Status** section must clearly state how much is complete, e.g. `**Progress: 49% complete** (12 of 25 tasks done)`, plus the checklist: done `- [x]`, remaining `- [ ]`. Even if the project is only half done or a single step is finished, write the real percentage (no rounding up, no stale number).
- **Keep the README status current.** Every push must update the **Status** section and the percentage to match the real state of the work.
- **Push as you go.** After every meaningful step, commit with a clear message and run `git push`. Never wait until the end to publish.
- **Security before every commit:** run `git status` and review the diff. `.gitignore` must exclude every secret and sensitive file: `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, credentials, tokens, API keys, service-account JSON, browser cookies/profiles and password stores. Never print, log, echo, commit or upload a secret. If one ever reached a commit, tell the user and rotate it immediately. Never commit large binaries.
- **Git safety:** never force-push, rewrite shared history, or use `--no-verify`.
- **Ask the user only if something is ambiguous or risky** (unclear repo name, multiple remotes, push conflict, sensitive content). If publishing fails, show the exact error and stop.
- **Report the repo URL** at the start and after major updates.

<!-- github-publish:end -->
```

### What the agent promises to do after installation

1. **Repo first** - initialize git, write a README with a Status section, create a public GitHub repo, and push before writing code.
2. **Exact percentage** - the README Status section always shows real progress such as `**Progress: 49% complete** (12 of 25 tasks done)` with checked and unchecked tasks.
3. **Keep it fresh** - every push updates the Status section and percentage.
4. **Push as you go** - commit and push after every meaningful step instead of waiting for the end.
5. **Stay secure** - keep API keys, tokens, `.env*` files and every other secret out of git (rotating anything that leaked), never commit large binaries, never force-push or rewrite history, and ask the user when something is unclear or risky.
6. **Report the URL** - show the repo URL at the start and after major updates.

The default repo visibility is **public**. Pass `--private` at install time if you want the rule to default to private instead.

---

## How it works

1. **Detect** - `agent-autopublish` looks for each supported agent's global config directory, config file, or executable on your `PATH`.
2. **Select** - in a terminal, an interactive multi-select list shows every supported agent. Detected agents are pre-selected; you can check or uncheck any agent with the keyboard.
3. **Generate** - the rule text is built with your GitHub account (from `--account`, or from `gh api user -q .login`) and your chosen visibility.
4. **Install** - for each selected agent:
   - **Append targets** (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, ...) get the marked block appended, or the existing marked block replaced in place. The rest of the file is never touched. Re-running the installer is idempotent.
   - **Dedicated rule files** (`github-publish.md`, `github-publish.mdc`, ...) are created or overwritten. Cursor `.mdc` files get the required `alwaysApply: true` frontmatter.
5. **Verify** - `agent-autopublish status` shows exactly which agents are detected and which rule files contain the block.

With `--project`, the same logic runs inside a repository instead: detection still comes from your machine, but the rule is written to project-level instruction files under the directory you name. Shared files such as `AGENTS.md` are written once even when several agents are selected.

No files are written until you confirm in the interactive UI (or pass `--yes`, `--agents`, `--all`, or `--dry-run`).

---

## Requirements

- **Node.js 18 or newer** (the CLI is ESM, uses only the standard library, and has zero npm dependencies)
- **git** - used by your agents to publish
- **GitHub CLI (`gh`)** - recommended; your agents use it to create repos, and the installer uses it to detect your GitHub username
  - Install from <https://cli.github.com> and run `gh auth login` once
  - If `gh` is missing or not authenticated, the installer still works; the rule then tells the agent to resolve the account itself with `gh api user -q .login`

Works on Windows, macOS, and Linux.

---

## Quick start

Run directly from GitHub - no global install needed:

```bash
npx github:BilalAjmad/agent-autopublish install
```

You will see a list of agents found on your machine, with the detected ones already checked:

```
agent-autopublish installer
Home: /home/you
GitHub CLI: authenticated as yourname
Detected 6 of 20 supported agents (pre-selected). Toggle any with space.

> [x] OpenCode (opencode)  - detected (~/.config/opencode)
  [x] Claude Code (claude)  - detected (~/.claude)
  [x] OpenAI Codex (codex)  - detected (~/.codex)
  [ ] Cursor (cursor)  - not detected - select to install anyway
  [x] Gemini CLI (gemini)  - detected (~/.gemini)
  up/down move | space toggle | a check all | enter confirm | ctrl+c cancel
```

Press **Enter** to install the rule into every checked agent.

Prefer no prompts? Let it install for everything it detects:

```bash
npx github:BilalAjmad/agent-autopublish install --yes
```

To install into one repository instead of your global agent config:

```bash
cd my-app
npx github:BilalAjmad/agent-autopublish install --project . --yes
```

In project mode all agents are pre-selected, because the generated files are committed with the repo and shared by everyone who opens it. Use `--agents` to narrow it.

Other ways to run it:

```bash
# Clone and run locally
git clone https://github.com/BilalAjmad/agent-autopublish.git
cd agent-autopublish
node bin/agent-autopublish.js install

# Or link it as a global command
npm link
agent-autopublish install
```

---

## Interactive installer

| Key | Action |
| --- | --- |
| `Up` / `Down` or `k` / `j` | Move the cursor |
| `Space` | Toggle the highlighted agent |
| `a` | Check all / uncheck all |
| `Enter` | Confirm and write files |
| `Ctrl+C` or `Esc` | Cancel without changing anything |

If stdin is not a terminal (for example in a script, pipe, or CI), the interactive list is skipped and only the detected agents are installed. Use `--agents` or `--all` to control selection explicitly in that case.

---

## CLI reference

```
agent-autopublish [install] [options]
agent-autopublish status [options]
agent-autopublish uninstall [options]
agent-autopublish list [options]
agent-autopublish help
```

| Command | Description |
| --- | --- |
| `install` (default) | Detect agents, let you pick them, and install the rule |
| `status` | Show detected agents, GitHub CLI authentication, and which rule files are installed |
| `uninstall` | Remove the rule from selected agents (interactive picker by default) |
| `list` | List all supported agents, detection evidence, and their rule targets |
| `help` | Show help |

| Option | Description |
| --- | --- |
| `--agents <ids>` | Comma-separated agent ids to use without prompting, e.g. `--agents claude,cursor,codex` |
| `--all` | Select all 20 supported agents |
| `-y`, `--yes` | Accept the default selection without prompting (detected agents for install, installed agents for uninstall) |
| `--visibility <type>` | Default repo visibility written into the rule: `public` (default) or `private` |
| `--public` | Shorthand for `--visibility public` |
| `--private` | Shorthand for `--visibility private` |
| `--account <user>` | GitHub username written into the rule (default: detected from `gh`) |
| `--home <dir>` | Use a different home directory (for testing or unusual setups) |
| `--project [dir]` | Install project-level rule files inside a repository instead of global agent config. Without a value it uses the current directory. |
| `--dry-run` | Report what would change without writing any files |
| `--json` | Print machine-readable JSON (great for scripts) |
| `-h`, `--help` | Show help |
| `-v`, `--version` | Show the version |

All options can be written as `--name value` or `--name=value`.

Exit codes: `0` success, `1` error (nothing to install, unknown agent, bad option, write failure), `130` cancelled with Ctrl+C.

---

## Examples

```bash
# Interactive install for everything detected (default command)
npx github:BilalAjmad/agent-autopublish

# Non-interactive install for detected agents
npx github:BilalAjmad/agent-autopublish install --yes

# Preview what would be written, without touching any file
npx github:BilalAjmad/agent-autopublish install --yes --dry-run

# Install only for specific agents, with private repos as the default
npx github:BilalAjmad/agent-autopublish install --agents claude,cursor,codex --private --account yourname

# Install for every supported agent, even ones not detected
npx github:BilalAjmad/agent-autopublish install --all --yes

# Check what is detected and installed
npx github:BilalAjmad/agent-autopublish status

# Machine-readable output
npx github:BilalAjmad/agent-autopublish status --json

# Remove the rule from selected agents (interactive)
npx github:BilalAjmad/agent-autopublish uninstall

# Remove from specific agents without prompting
npx github:BilalAjmad/agent-autopublish uninstall --agents cursor

# Install the rule into a repository (all agents, shared files deduped)
npx github:BilalAjmad/agent-autopublish install --project . --yes

# Only the repo's Claude + Cursor files
npx github:BilalAjmad/agent-autopublish install --project . --agents claude,cursor --yes

# Check or remove project-level rules
npx github:BilalAjmad/agent-autopublish status --project .
npx github:BilalAjmad/agent-autopublish uninstall --project . --yes
```

`status --json` returns:

```json
{
  "command": "status",
  "home": "/home/you",
  "github": {
    "ghInstalled": true,
    "authenticated": true,
    "account": "yourname",
    "version": "gh version 2.95.0 (2026-06-17)"
  },
  "agents": [
    {
      "id": "claude",
      "name": "Claude Code",
      "detected": true,
      "reasons": ["~/.claude", "bin claude"],
      "installed": true,
      "targets": [
        { "relPath": ".claude/CLAUDE.md", "path": "/home/you/.claude/CLAUDE.md", "installed": true }
      ]
    }
  ]
}
```

---

## Supported agents

20 agents are supported out of the box. Paths are relative to your home directory.

| Agent | ID | Detected by | Rule target(s) |
| --- | --- | --- | --- |
| OpenCode | `opencode` | `~/.config/opencode`, `~/.opencode`, `opencode` on PATH | append `~/.config/opencode/AGENTS.md` |
| Claude Code | `claude` | `~/.claude`, `claude` on PATH | append `~/.claude/CLAUDE.md` |
| OpenAI Codex | `codex` | `~/.codex`, `codex` on PATH | append `~/.codex/AGENTS.md` |
| Gemini CLI | `gemini` | `~/.gemini`, `gemini` on PATH | append `~/.gemini/GEMINI.md` |
| Google Antigravity | `antigravity` | `~/.gemini/antigravity*`, `~/.antigravity-ide`, `antigravity` on PATH | rule `~/.gemini/rules/github-publish.md` |
| Qwen Code | `qwen` | `~/.qwen`, `qwen` on PATH | append `~/.qwen/AGENTS.md` and `~/.qwen/QWEN.md` |
| GitHub Copilot CLI | `copilot` | `~/.copilot`, `copilot` on PATH | append `~/.copilot/AGENTS.md` |
| Cursor | `cursor` | `~/.cursor`, `~/.cursorrules`, `cursor` on PATH | rule `~/.cursor/rules/github-publish.mdc` |
| Windsurf | `windsurf` | `~/.windsurf`, `~/.codeium/windsurf`, `windsurf` on PATH | append `~/.codeium/windsurf/memories/global_rules.md`, rule `~/.windsurf/rules/github-publish.md` |
| Cline | `cline` | `~/.cline`, `~/.clinerules`, `cline` on PATH | rule `~/.cline/rules/github-publish.md` |
| Roo Code | `roo` | `~/.roo`, `~/.roorules`, `roo` on PATH | rule `~/.roo/rules/github-publish.md` |
| Kilo Code | `kilocode` | `~/.kilocode`, `~/.kilo`, `~/.config/kilo`, `kilo` or `kilocode` on PATH | rule `~/.kilocode/rules/github-publish.md`, rule `~/.kilo/rules/github-publish.md`, append `~/.config/kilo/AGENTS.md` |
| Kiro | `kiro` | `~/.kiro`, `kiro` on PATH | rule `~/.kiro/steering/github-publish.md` |
| Continue | `continue` | `~/.continue`, `cn` on PATH | rule `~/.continue/rules/github-publish.md` |
| Amp | `amp` | `~/.config/amp`, `amp` on PATH | append `~/.config/amp/AGENTS.md` |
| Goose | `goose` | `~/.config/goose`, `goose` on PATH | append `~/.config/goose/AGENTS.md` |
| OpenClaw | `openclaw` | `~/.openclaw`, `openclaw` on PATH | append `~/.openclaw/OPENCLAW.md`, rule `~/.openclaw/rules/github-publish.md` |
| Zed | `zed` | `~/.config/zed`, `zed` on PATH | rule `~/.config/zed/github-publish.md` |
| Factory Droid | `factory` | `~/.factory`, `droid` on PATH | append `~/.factory/AGENTS.md` |
| Trae | `trae` | `~/.trae`, `trae` on PATH | rule `~/.trae/rules/github-publish.md` |

- **append** means the marked rule block is added to an existing instructions file (the file is created if missing).
- **rule** means a dedicated rule file is written (for Cursor, the `.mdc` file includes `alwaysApply: true` frontmatter).

Agent ids are what you pass to `--agents`; run `agent-autopublish list` to see all ids and what was detected on your machine.

### Project-level targets (`--project`)

Inside a repository, each agent gets its conventional project instruction file. Agents without a dedicated project file share `AGENTS.md`, which is written once no matter how many of them are selected.

| Agent | Project target(s) |
| --- | --- |
| Claude Code | `CLAUDE.md` |
| Gemini CLI | `GEMINI.md` |
| Qwen Code | `QWEN.md`, `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md` |
| Cursor | `.cursor/rules/github-publish.mdc` |
| Windsurf | `.windsurf/rules/github-publish.md` |
| Cline | `.clinerules/github-publish.md` |
| Roo Code | `.roo/rules/github-publish.md` |
| Kilo Code | `.kilocode/rules/github-publish.md` |
| Kiro | `.kiro/steering/github-publish.md` |
| Continue | `.continue/rules/github-publish.md` |
| Zed | `.rules` |
| Trae | `.trae/rules/github-publish.md` |
| OpenCode, Codex, Antigravity, Amp, Goose, OpenClaw, Factory Droid | `AGENTS.md` |

Project files use the same `<!-- github-publish:start -->` / `end` markers, so re-running the installer updates in place and `uninstall --project` removes only the block.

---

## What gets written to disk

**Append targets** keep your existing content intact:

```markdown
# Your existing global rules

...your lines stay exactly as they are...

<!-- github-publish:start -->
## GitHub Auto-Publish Rule (global - all agents, STRICT)
...the rule...
<!-- github-publish:end -->
```

- Existing files are read as UTF-8 and written back as UTF-8 without a BOM.
- Installing again replaces only the text between the markers. Other content before and after the block is preserved.
- A block that is already identical is reported as `unchanged` and not rewritten.
- Uninstalling removes the block and its surrounding blank lines; if the file becomes empty, the file is deleted.

**Dedicated rule files** contain only the block (plus frontmatter for Cursor). On update they are rewritten; on uninstall they are deleted.

`--dry-run` runs the same logic without writing or deleting anything.

In project scope (`--project`), the base directory is the repository root instead of your home directory. The same marker rules apply: appended blocks update in place, dedicated rule files are created or deleted, and `status --project .` reports `[x]` / `[ ]` per file.

---

## Verify, update, and uninstall

**Verify:**

```bash
npx github:BilalAjmad/agent-autopublish status
```

This prints a table of every supported agent with `Detected`, `Installed`, and the rule file paths marked `[x]` or `[ ]`, plus GitHub CLI status.

**Update the rule** (for example switch to private repos, change the account, or refresh the wording after a new release):

```bash
npx github:BilalAjmad/agent-autopublish install --yes --private --account yourname
```

The existing marked block is replaced in place for all detected agents; everything else in your files stays untouched.

**Uninstall:**

```bash
# Pick agents interactively (agents with the rule installed are pre-selected)
npx github:BilalAjmad/agent-autopublish uninstall

# Or target specific agents
npx github:BilalAjmad/agent-autopublish uninstall --agents cursor,cline
```

---

## Safety

- **Public by default.** The rule tells agents to create new repositories as public. Use `--private` if that is not what you want.
- **Secret protection by default.** The installed rule tells agents to review the diff and keep every secret and sensitive file out of git before each commit: `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, credentials, tokens, API keys, service-account JSON, browser cookies/profiles and password stores. It also tells them to never print, log, echo, commit or upload a secret, and to tell you and rotate one immediately if it ever reached a commit.
- **No secrets in this tool.** The installer only writes Markdown rule files; it never reads, prints, or uploads your keys.
- **No force-push.** The installed rule explicitly forbids force-pushing, rewriting shared history, and `--no-verify`.
- **Ask when ambiguous.** The rule tells agents to ask you first for unclear repo names, push conflicts, multiple remotes, or sensitive content.
- **No silent overwrite.** Only the text between `<!-- github-publish:start -->` and `<!-- github-publish:end -->` is ever replaced in shared files, and `--dry-run` previews every change.
- **Project scope stays inside the repo.** With `--project <dir>` the installer writes only under the directory you name and never touches global agent config. It refuses a path that does not exist or is not a directory.

---

## Testing

The project has no dependencies, so there is nothing to install:

```bash
npm test
```

Tests use the built-in Node test runner (`node --test`) and cover:

- **Rule generation** (`test/rule.test.js`) - public and private variants, account fallback to `gh api user`, marker upsert/append/update/remove behavior, Cursor frontmatter.
- **Detection** (`test/detect.test.js`) - directories, config files, Windows and Unix `PATH` binaries, nested config dirs, and `gh` states (missing, unauthenticated, authenticated).
- **Install engine** (`test/install.test.js`) - create/append/update/unchanged, idempotency, `--dry-run`, uninstall preserving user content, rejection of unknown agent ids, project-scope targets and shared-file dedupe.
- **Prompt UI** (`test/prompt.test.js`) - cursor wrapping, `j`/`k`, space toggle, check-all toggle, Enter, Ctrl+C/Escape cancel, non-TTY fallback, and simulated TTY keystrokes.
- **CLI end-to-end** (`test/cli.test.js`) - argument parsing (including `--project`), defaults, JSON output, exit codes, error messages, `status`/`list`/`uninstall`, `--project` install + status, help and version.

### Verified results (2026-12-22, Windows, Node v22.23.4, gh 2.95.0)

- `npm test` -> **37 passed, 0 failed** (37 tests).
- Real-machine detection -> **20 of 20 agents detected**; global install refreshed **25 rule targets** across 20 agents (`updated=25`), and `status` reports **Detected: 20 of 20 agents**, **Rule installed: 20 of 20 agents**.
- Project scope in a temp repo (`install --project <tmp> --all --yes`) -> **14 project files created**; `status --project` -> **20 of 20 agents installed**; `uninstall --project` -> **14 deleted**, 0 files left.
- Project install into this repo (`--project . --agents opencode`) -> `AGENTS.md` created.
- `npx --yes github:BilalAjmad/agent-autopublish --version` -> `1.1.0`; `npx ... install --project <tmp> --agents claude,cursor --yes --dry-run --json` -> `CLAUDE.md:created`, `.cursor/rules/github-publish.mdc:created`, **0 files written**.

---

## How detection works

For each supported agent, detection checks:

1. **Config directories** - for example `~/.claude` or `~/.config/opencode`. A directory is enough evidence that the agent has been used on this machine.
2. **Config files** - for example `~/.cursorrules` or `~/.roorules`.
3. **Executables on `PATH`** - the agent's CLI name. On Windows, `.cmd`, `.exe`, `.bat`, and `.ps1` variants are checked as well as the bare name.

Detection is read-only and never inspects your projects, editor settings, or credentials. You can always install for an agent that was not detected by selecting it in the interactive list or passing `--agents <id>`.

---

## Project structure

```
agent-autopublish/
├── bin/
│   └── agent-autopublish.js   # executable entry point
├── src/
│   ├── agents.js              # registry of supported agents, detection hints, rule targets
│   ├── cli.js                 # argument parser, commands, output formatting
│   ├── detect.js              # home directory and PATH detection
│   ├── github.js              # optional gh CLI detection
│   ├── install.js             # install / uninstall / status engine
│   ├── prompt.js              # zero-dependency interactive multi-select UI
│   └── rule.js                # rule template and marker block helpers
├── test/                      # node:test suites
├── package.json
├── LICENSE
└── README.md
```

---

## Troubleshooting

**`No agents detected`** - none of the supported agents matched. Install for everything supported with `--all --yes`, or name agents directly: `--agents claude,cursor`.

**`gh` not authenticated** - run `gh auth login` once. The installer works without it (the rule falls back to `gh api user -q .login`), but your agents need `gh` to create repos.

**`Project directory does not exist`** - the path passed to `--project` is not a directory on this machine. Use `--project .` from inside the repo, or pass its absolute path.

**Nothing was selected in the interactive list** - press `a` to check all, or use `--all --yes`.

**I want a different account in the rule** - pass `--account <username>`; it replaces the detected account in the block.

**The rule is not taking effect in an agent** - run `agent-autopublish status` and check the rule file path for that agent is marked `[x]`. Some agents only load global instructions after a restart.

**A push is rejected** - the rule tells the agent to show the exact error and stop, so it will ask you how to proceed instead of force-pushing.

**`npx` uses an old version** - `npx` caches GitHub specs; clear the cache with `npm cache clean --force` and run the command again.

---

## Contributing

Issues and pull requests are welcome at <https://github.com/BilalAjmad/agent-autopublish/issues>.

To add a new agent:

1. Add an entry to `AGENTS` in `src/agents.js` with `id`, `name`, `detectDirs` / `detectFiles` / `bins`, and `targets` (`append` or `rule`).
2. Add or update tests in `test/`.
3. Run `npm test`.
4. Update the supported agents table in this README.

Please keep the project dependency-free.

---

## License

[MIT](LICENSE) © BilalAjmad
