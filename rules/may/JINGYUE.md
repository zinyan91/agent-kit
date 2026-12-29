---
trigger: always_on
description: Historical machine paths, tools and environment issues.
---

# JINGYUE

Windows was reinstalled on 2026-10-29. The previous hostname was YING.

## Repository snapshot from 2026-10-30

Verify current paths and deployment targets against repo instructions before use.

| Repo | Path | Remote | Deploy |
|---|---|---|---|
| Felix Web | `D:\felix-platform\felix-web` | `zinyan91/felix-platform` | Vercel |
| Felix Admin | `D:\felix-platform\felix-admin` | `zinyan91/felix-admin` | Vercel |
| Felix API (client endpoint) | `D:\felix-platform\felix-api` | `zinyan91/felix-api` | Vercel |
| Felix Desktop (.NET) | `D:\felix-platform\felix-desktop` | `zinyan91/felix-desktop` | R2, via the felix-admin script |
| Felix Partition | `D:\felix-platform\felix-partition` | `zinyan91/felix-partition` | — |
| Felix PDF | `D:\felix-platform\pdf-toolkit` | `zinyan91/Felix-pdf` | Cloudflare Pages |
| Felix Office | `D:\felix-platform\felix-office` | **no remote** | Cloudflare Pages |
| Felix PE | `D:\FelixPE` | `zinyan91/felix-pe` | — |
| CustomerManager | `D:\CustomerManager` | `zinyan91/CustomerManager` | Vercel |
| Shared skills, hooks and rules | `D:\agent-kit` | `zinyan91/agent-kit` | — |
| Epic Sea-Horses | `D:\Projects\Epic Sea-Horses` | no remote | — |

Avoid the old D:\Felix Platform\ directory with a space. It contains duplicate pdf-toolkit and felix-partition copies.
Edit D:\agent-kit\rules and run node D:\agent-kit\install.mjs to refresh Codex and Antigravity.

## Environment issues

- Old Windows SIDs can trigger git dubious ownership errors. Use D:\felix-platform and never set safe.directory to '*'.
- Codex sandbox ACLs can prevent renames and deletion. For permission denied or unable to unlink, check ACLs before assuming a process lock. Do not kill processes for ACL errors. Edit in place, use git rm --cached for untracking and ask the user if removal requires their permissions.
- Check the current branch before branching. Start independent work from origin/main to avoid including unfinished features. Avoid switching between widely divergent branches where ACLs can interrupt checkout.
- Git Bash rewrites slash-prefixed arguments as paths. Use PowerShell for commands with such arguments.
- Configure user.name and user.email locally when no global Git identity exists.
- In Claude Code, loading Supabase, Vercel and Cloudflare MCP together may exhaust subagent context at startup (“Autocompact is thrashing”). Use executing-plans directly instead of subagent-driven-development in that situation. Limit reviews to a single diff with inline instructions.
- Embedded previews may skip CSS animation, IntersectionObserver and smooth scrolling. Hidden tabs may prevent Next hydration and report zero dimensions. Confirm React received the click before diagnosing a code fault.
- Claude TaskStop may stop npm while leaving its Node child listening. Check netstat -ano for the port and verify the child PID before stopping it.
