# Planning Before Code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Require Superpowers planning before writing or changing code.

**Architecture:** Keep the requirement in the shared working agreements. Use the existing installer to distribute the rule.

**Tech Stack:** Markdown, Node.js, node:test.

**Spec:** User request in this chat to use Superpowers to plan before coding.

## Global Constraints

Write rules in English. Keep shared rules within 4096 bytes and preserve local installation choices.

### Task 1: Require planning across tools

- [x] Add `assert.match(s, /Before writing or changing code, always use superpowers:writing-plans/);` to the skill phase test in `tests/luat.test.mjs`. Run `node --test tests/luat.test.mjs` and confirm the optional rule fails.
- [x] Replace optional planning in `rules/00-cach-lam-viec.md` with “Before writing or changing code, always use superpowers:writing-plans to create or update the implementation plan.” Document this in `README.md`.
- [x] Run `npm test` and `git diff --check`. Refresh via `node install.mjs --bo-superpowers` and check the new text in Codex, Antigravity and Claude hook output.

All 158 tests passed. The Claude hook was checked directly because the plugin was disabled.
