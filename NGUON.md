# Skill sources

## Third-party adaptations

These condensed skills are maintained independently. Review new upstream revisions and port relevant changes manually.

| Skill | Source | Revision | License | Changes |
|---|---|---|---|---|
| `ui-design` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) (skills/taste-skill, tasteskill v2) and community frontend-design from [davila7/claude-code-templates](https://github.com/davila7/claude-code-templates) at c3a74d3 | 6010f91a9935f1c167dfc500fb1a475681892e6b | MIT, taste-skill LICENSE included | Condensed lint.mjs, inspect.mjs and lib/. Removed direction.json, scroll scenes, film, motion quotas, stock assets, draw.mjs, assets.mjs, scenes.mjs, library/ and evals/. Added --allow for lint and .tmp/ui-design/ output. |
| `ui-design/catalog` | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), imported from ~/.agents/skills/ui-ux-pro-max on 2026-12-07 | — | MIT, LICENSE included | Integrated lookup guidance into ui-design within the 250-line limit. Removed Chinese text, the stale Quick Reference and --persist instructions. Preserved data and Python scripts. |
| `writing` | [blader/humanizer](https://github.com/blader/humanizer) v3.1.0 | 8c307f367c91bd974002f10f2be2965d642c13df | MIT, LICENSE included | Original Vietnamese prose section by agent-kit. |
| `postgres` | Supabase postgres-best-practices, imported 2026-09-29 | — | — | Combined 30 rule files and added non-destructive migrations. |
| `nodejs` | Community nodejs-best-practices, imported 2026-09-29 | — | — | Condensed and aligned with kit architecture and secret handling. |

Removed pdf-processing-pro because seven of eight referenced scripts were missing and Claude already provided a PDF skill.

## Local imports

| Skill | Source | Date |
|---|---|---|
| tin-dung, document-formatting | `D:\CustomerManager\.agents\skills` (identical tin-dung copy under .claude/skills) | 2026-09-29 |
| codex-with-chatgpt | `~/.codex/skills` | 2026-09-29 |

The fp skill combined ~/.claude/commands/fp.md and ~/.codex/prompts/fp.md on 2026-09-29. It was retired on 2026-10-30 when Family Photos on JINGYUE no longer included ~/.fp/xem.ps1. The installer also stopped deleting those two command files.

The nha-anh-chatgpt skill came from ~/.codex/skills on 2026-09-29. It was retired on 2026-12-27 when that Family Photos workflow fell out of use.
