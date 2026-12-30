---
name: execute
description: "Standard worker execution loop: the coordinator orders only the What (ticket, scope, acceptance criteria) and the worker follows the same How every time: confirm branch and scope, implement inside the scope, pass the local hard gate, attach a pr-screenshots Before/After table for UI changes, open the PR without merging, and report with a structured worker_done. Use for \"/execute\", \"execute this ticket\", \"티켓 구현해서 PR 올려\", or whenever a coordinator dispatches an implementation task to a worker."
when: "A coordinator dispatches an implementation task (ticket, scope, acceptance criteria) to a worker that must deliver a PR."
---

# Execute

The coordinator says **what** to build. This skill fixes **how** the worker builds it, so every worker delivers the same shape of PR and the same shape of report. The worker opens the PR; a human or the coordinator merges it.

## Input (the What)

Take these from the task. If one is missing and cannot be derived from the repo, ask the coordinator once, then continue.

- Goal and acceptance criteria
- Allowed scope: files, directories or modules that may change
- Base branch and the PR target

## Loop

### 1. Confirm branch and scope

- Check `git status` and the current branch. Work on the branch the task names (or a new `<owner>/<topic>` branch off the base), never on the default branch.
- Write down the allowed scope. **Do not edit files outside it.** If the goal needs an out-of-scope change, stop and ask the coordinator instead of widening the scope yourself.
- Never touch high-risk paths (workflows, hooks, migrations, auth, billing, secrets) unless the task names them. See `rules/workflow/merge-guard.md`.

### 2. Implement

- Smallest change that meets the acceptance criteria. TDD where the repo has tests: failing test first.
- Follow the repo's own rules and the matching skills (`refactor`, `component-refactor`, `no-comments`). When the work is a fix, `shift-left` runs before you call it done.
- Save work in small steps with the repo's commit style.

### 3. Local hard gate

Run every check the repo defines, in this order, and fix until all pass: `typecheck`, `lint`, `test`, then the `verify` skill. Read the commands from `package.json` scripts, `Makefile` or CI config; do not invent new ones.

- A failing check is fixed, never skipped, silenced or weakened.
- If a check cannot run (missing tool, no script), say so in the report instead of claiming a pass.
- Keep the `## Verification` block that `verify` prints for the PR body.

### 4. UI gate: Before/After table

If the diff touches UI files (`.tsx`, `.jsx`, `.css`, `.scss`, `.astro`, `.vue`, `.svelte`, templates or anything else a user sees), run the `pr-screenshots` skill and put its `Screen | Figma | Before | After | Diff` table in the PR body. A UI PR without the table is not ready.

### 5. Open the PR, do not merge

- Push the branch and open the PR (draft if the task says so) with: summary, acceptance checklist, `## Verification` block, screenshot table (UI only).
- **Never merge**, enable auto-merge, or approve your own PR. Merging belongs to the owner or the coordinator after review.
- Do not wait on CI or review. Report what is still pending.

### 6. Report: structured `worker_done`

Send exactly one `worker_done` to the coordinator with three parts:

1. **Done**: what changed and the PR link.
2. **Evidence**: which gate checks passed (typecheck, lint, test, verify), whether the screenshot table is attached, and anything that could not run.
3. **Left**: pending CI or review, out-of-scope findings, follow-up tickets.

If you could not finish, report `failed` with the blocker rather than a partial success.

## Checklist before reporting

- [ ] Only in-scope files changed (diff stat against the base)
- [ ] typecheck, lint, test, verify all green, or the gap is stated
- [ ] UI change has the Before/After table
- [ ] PR is open and unmerged
- [ ] `worker_done` has Done, Evidence and Left
