---
name: no-comments
description: "Remove comments from a scope (default: the current branch's diff against the default branch) with a Comment Sicko sub-agent, then fix the code the comments were apologizing for with names, extraction, types, and tests. Use before a PR, or for \"remove comments\", \"주석 지워\", \"/no-comments [path]\"."
when: "Before opening a PR, or when asked to strip comments from a diff or path and move intent into names, types and tests."
---

# No comments

Comments are not written; intent lives in names, types, and tests (see `rules/refactoring/comments.md` in this plugin, or the repo's own comment rule, which wins). This skill sends a Comment Sicko sub-agent to strip a scope, then applies the fixes it marks.

Adapted from pstack `no-comments` (MIT, see `LICENSE-pstack.txt`).

## Scope

Files or directories the caller passes. Otherwise: `git diff --name-only origin/<default-branch>...HEAD` plus working-tree changes, limited to `*.{ts,tsx,js,jsx,mjs,cjs}`.

Given a path (e.g. `/no-comments src/features/withdrawal`), existing comments under it are cleaned too. Work in batches of about 30 files. Leave out files that other open PRs touch, to avoid conflicts.

## Steps

1. Spawn a sub-agent with the prompt in `comment-sicko.md` (next to this file; `${CLAUDE_SKILL_DIR}/comment-sicko.md` in Claude Code) and pass only the scope. Do not re-explain the rules.
2. Review its report and diff. Revert: application-code edits, files outside the scope, deleted directives (`eslint-disable -- reason`, `@ts-expect-error`, `/// <reference>`, license) or constraint pointers, false `MUST KILL` reasons, our own code's circumstances moved into external-constraint docs (`docs/constraints/` is only for constraints we cannot change), warning comments deleted without a `GUARD`. Do not resurrect deleted "why" comments; if the content is truly needed, move it into code in step 3. Re-run a rejected report once with the reason; if it is rejected again, report it as open.
3. Fix trivial accepted `MUST KILL` marks right away: rename, explaining variable, extract function, delete dead paths, use the real API. A constraint whose reason must not be lost (ordering, external API quirk) goes into a name or type, or a test if a name cannot carry it. Anything that needs structural change stays open.
4. For each `GUARD` (warning comment), pin the constraint in a regression test whose name states it, then delete the comment. If that is not possible now, or it is `GUARD (unverified)`, keep the comment and report it as open.
5. Check any new `docs/constraints/*.md` has source, symptom, our handling, how to verify, and removal condition. Unknown source → "needs confirmation", reported as open.
6. If a suppression of a correctness rule (`react/exhaustive-deps`, …) is marked, see whether the code can be fixed. If not in this scope, keep the suppression and report it as open.
7. Verify: the repo's comment ratchet if any (lower its baseline, never raise it), lint, typecheck, and tests if step 3 changed code.

Do not change behavior. Comment removal and refactoring go in separate commits (`refactor(comments): …` / `refactor(<scope>): …`).

## Report

Comments removed and ratchet `before → after`, pointers created and new `docs/constraints/` docs, `GUARD`s moved into tests, remaining warning comments, restored directives, re-runs, `MUST KILL` fixed and still open, remaining correctness suppressions.
