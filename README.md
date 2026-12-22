# agent-autopublish

> One command to make every AI coding agent on your machine auto-publish its work to GitHub: repo created at the start, README status with the exact completion percentage, and a push after every meaningful step.

## Status

**Progress: 50% complete** (5 of 10 tasks done)

- [x] Project scaffold, license, initial README
- [x] Agent registry + auto-detection
- [x] Rule template + install / update / uninstall engine
- [ ] Interactive multi-select terminal UI
- [x] CLI commands and flags
- [ ] Automated tests
- [ ] End-to-end test (temp home + real-machine detection)
- [ ] Complete documentation
- [ ] Publish public GitHub repo and verify `npx github:` install
- [ ] v1.0.0 tag

## What is this?

`agent-autopublish` is a zero-dependency command-line installer. Run it once on your machine and it adds a global rule to every AI coding agent it detects (OpenCode, Claude Code, Codex, Gemini CLI, Cursor, Windsurf, Cline, Roo Code, Kilo Code, Kiro, Continue, Copilot CLI, Amp, Goose, OpenClaw, Zed, and more).

After installation, every agent that reads its global instructions follows the **GitHub Auto-Publish Rule**:

1. **Create the repo first** — before writing code, initialize git, write a README with a Status section, create a public GitHub repo, and push.
2. **Show the exact completion % in the README** — e.g. `**Progress: 49% complete** (12 of 25 tasks done)`, with a done/remaining checklist.
3. **Keep the README status current** — every push updates the Status section and the percentage.
4. **Push as you go** — after every meaningful step, commit and `git push`; never wait until the end.
5. **Stay safe** — never commit secrets or large binaries, never force-push, and ask the user when something is ambiguous or risky.

## Quick start

```bash
npx github:BilalAjmad/agent-autopublish install
```

The installer scans your machine, shows every supported agent with the detected ones pre-selected, lets you toggle any of them, and writes the rule files after you press Enter.

## Commands (planned)

| Command | What it does |
| --- | --- |
| `agent-autopublish install` | Detect agents, pick them interactively, install the rule |
| `agent-autopublish status` | Show detected agents, GitHub CLI auth, and rule status |
| `agent-autopublish uninstall` | Remove the rule from selected agents |
| `agent-autopublish list` | List all supported agents and what is detected |

More documentation is coming as the build progresses.
