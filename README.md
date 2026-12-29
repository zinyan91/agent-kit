# agent-kit

Version 1.3.0

Edit shared skills, rules and hooks here. Claude Code, Codex and Antigravity use the same source.
Write instructions in English and reply in the user's language. Preserve exact wording for banking definitions, legal terms, examples, UI labels and errors when translation could change the meaning.

| | Source machine | Client machine |
|---|---|---|
| Working copy | `D:\agent-kit` for edits and commits | Read-only clone in `%USERPROFILE%\.agent-kit` |
| `~/.agent-kit` | Junction to the working copy | Clone directory |
| Updates | Linked skills refresh next session. Regenerate installed rules after edits. | Claude checks for updates on startup at most once every six hours. |

## Install on a client machine

Use Windows, Node 18 or later, Git and an account with read access to this private GitHub repository. Sign in with `gh auth login` or Git Credential Manager. If local software inspects HTTPS, use `NODE_OPTIONS=--use-system-ca` on supported Node versions.

```powershell
npx -y github:zinyan91/agent-kit
```

This clones the kit, links skills, installs rules and Git hooks, and sets up the Claude plugin if the CLI is present. For common skills only, run `npx -y github:zinyan91/agent-kit --chi-chung`. Rerun npx to update machines that never start Claude. Failed updates surface the original error in the next Claude session and leave the clone intact.

The optional UI inspection scripts require Node 22 and Chrome or Edge. You can still read the skill without them.

## Installation choices

In chat, ask only for missing choices and pass both flags to npx or install.mjs. In an interactive terminal, press Enter to accept each default. A new installation skips both optional groups by default.

| Choice | Include | Skip | Persistence |
|---|---|---|---|
| Private skills (`tin-dung` and `document-formatting`) | `--ca-hai` | `--chi-chung` | Saved in `%USERPROFILE%\.agent-kit-may.json` and reused on updates |
| Superpowers | `--superpowers` | `--bo-superpowers` | Current run only. Background updates skip it. |

The installer uses the official Claude Code and Codex marketplaces and the Superpowers repository via `agy` for Antigravity. It reports missing CLIs and skips those tools. Codex App users can install from Plugins. Each tool manages updates and removal. See the [Superpowers installation guide](https://github.com/obra/superpowers#installation).

## Maintain the source machine

```powershell
node D:\agent-kit\install.mjs
node D:\agent-kit\install.mjs --kiem
```

The installer runs without administrator privileges. It preserves unmanaged files, reports conflicts and saves replaced copies in `%TEMP%\agent-kit-luu\`. Rerunning with the same choices is safe. Clients receive only pushed changes.

| Command | Effect |
|---|---|
| `node install.mjs` | Link the kit and skills, refresh rules, configure Git hooks and install the Claude plugin |
| `node install.mjs --kiem` | Check links, stale rules, hooks, plugin status and the 200-line budget without changing anything |
| `node install.mjs --go` | Remove kit-managed integrations and keep `~/.agent-kit` |
| `npm test` | Run the full suite in isolated test environments |

## Choose skills by task

Before writing or changing code, always use `superpowers:writing-plans` to create or update the implementation plan in `docs/plans/`. Include the files to change, implementation steps and verification commands. Install Superpowers on tools used for coding.

Immediately after each code addition or edit, update progress in the same Markdown plan. List the files changed, summarize the change and identify the next step. Mark pending checks as pending and record their results when available.

Follow [the shared rules](rules/00-cach-lam-viec.md). User instructions take priority over repository rules, then kit rules, then skills. During brainstorming and planning, load only the relevant process skills. Save implementation skills for implementation.

- Use `ui-design` for screens, including Tailwind and shadcn projects. Consult its embedded ui-ux-pro-max catalog only for gaps. Use `ui-styling` for library setup or migration and `design-system` for shared tokens or specifications. Disable duplicate skills by path in Codex to preserve other tools' copies.
- Use one primary skill per part. Use `nodejs` for API code, `postgres` for SQL or RLS, and `supabase` for SDK, authentication, Storage or Realtime. Avoid duplicate best-practices skills. Use `codex-with-chatgpt` only for explicit C2C requests.
- In CustomerManager, use `tin-dung` for business rules and `document-formatting` for print layout. Review changed prose once with `writing`, including its Vietnamese section when relevant. Preserve content during conversion. Choose one output tool or use live Excel for an open workbook.

## Tool integration

| Tool | Skill junction | Rules | Hooks |
|---|---|---|---|
| Claude Code | `~/.claude/skills/<name>` | Plugin loads rules at session start | Plugin and Git |
| Codex | `~/.codex/skills/<name>` | Managed block in `~/.codex/AGENTS.md` | Git |
| Antigravity | `~/.gemini/config/skills/<name>` | Generated `~/.gemini/config/rules` with a .agent-kit marker | Git |

## Add a skill or rule

Create `skills/<name>/SKILL.md` with a kebab-case frontmatter name matching its directory. In `kit.json`, use `chiVao` to restrict tools and `nhomRieng` for private skills. Read third-party sources in full, adapt them and record attribution in [NGUON.md](NGUON.md). Run `node install.mjs` to link new skills and remove obsolete junctions.

Keep `trigger: always_on` in rule frontmatter. Shared rules live in `rules/*.md`. Machine rules live in `rules/may/<HOSTNAME>.md` and require an exact uppercase hostname match. Other machines receive shared rules only. Keep the combined rules within 200 lines. Claude loads changes next session. Refresh Codex and Antigravity with the installer or a client update.

## Hooks and plugin updates

The global Git hooks path points to `git-hooks/`. The pre-push hook scans outgoing commits for secrets and runs `npm run build` or, when absent, `npm run check` if available. Append `secret-scan-ok` only to a verified false-positive line. The hook also calls the repository's own .git/hooks/pre-push. A local core.hooksPath override such as Husky takes precedence.

The Claude plugin loads rules, updates client clones and blocks destructive MCP SQL, Git hook bypasses and hooksPath changes. It locates the kit through AGENT_KIT_DIR or ~/.agent-kit. When changing plugin scripts, bump both plugin/.claude-plugin/plugin.json and .claude-plugin/marketplace.json. Client machines update on version changes. On the source machine run the following commands.

```powershell
claude plugin marketplace update agent-kit
claude plugin update agent-kit@agent-kit
```

See [design records](docs/specs/) and [implementation plans](docs/plans/).
