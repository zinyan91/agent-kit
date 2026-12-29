# Code progress implementation plan

**Goal:** Keep the active Markdown plan current after every code change.

Use the existing shared rules and Node.js test suite. Stay within 4096 bytes.

The new assertion failed on the old rules as expected. After updating the shared rule and README, all 158 tests passed and `git diff --check` reported no issues. Verified the rule in Codex and Antigravity and directly in Claude hook output. The Claude plugin remains disabled. No steps remain.

- [x] In `tests/luat.test.mjs`, add `assert.match(s, /Immediately after each code addition or edit, update progress in the same Markdown plan/);` and confirm `node --test tests/luat.test.mjs` fails on the old rules.
- [x] Add the tested sentence to `rules/00-cach-lam-viec.md` and explain progress updates in `README.md`.
- [x] Run `npm test` and `git diff --check`, refresh with `node install.mjs --bo-superpowers` and verify Codex, Antigravity and Claude hook output.
