---
trigger: always_on
description: Task priority, skill selection, handoffs and verification.
---

# Working agreements
- Priority: user > repo > agent-kit > skill. Reply in the user's language. Assess feedback objectively, honor decisions and clarify your interpretation of ambiguous requests before acting.
- Write kit instructions in English. Preserve original wording where accuracy depends on it, including banking terms, legal text, UI labels and exact errors.
- For “what next?”, check the approved plan in the source chat or progress file. Keep item numbers, order and remaining work. For multi-task files, update after each task before switching chats. Hand off the path, ordered list, status, test results and next item. Reread it in the new chat.
- Use one primary skill per task part. Node.js: nodejs. SQL/RLS: postgres. Supabase SDK/Auth: supabase. Choose export tools by target format.
- Use Superpowers brainstorming for design and systematic-debugging for debugging.
- Before writing or changing code, always use superpowers:writing-plans to create or update the implementation plan. Save it in docs/plans/ before coding.
- Immediately after each code addition or edit, update progress in the same Markdown plan. Record changed files, what changed, verification status and the next step.
- Implementation: test-driven-development. Repeat verification-before-completion only if code, environment or scope changed, current evidence is missing or the user asks.
- Test changes and dependencies. Run all tests for shared core, migrations, build/test config, unclear failure impact or on request. Lint and type-check the whole project. Report scope, actual results for the tested version and gaps.
- Keep docs aligned with code. Review reader-facing prose with writing (see Vietnamese prose for Vietnamese). Add no facts. Skip docs/specs/, docs/plans/ and technical chat unless asked.
- For chat installs, ask only about missing choices for private skills (--ca-hai/--chi-chung) and Superpowers (--superpowers/--bo-superpowers).
