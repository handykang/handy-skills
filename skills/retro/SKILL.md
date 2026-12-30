---
name: retro
description: "Lightweight retrospective after each ticket: list what tripped the agent up (failed CI, review comments, wrong assumptions, flaky checks), sort each item into one-off or recurring, and for recurring ones pick the highest-level guard and hand it to codebase-gardening or a targeted guard issue. Use for \"/retro\", \"retro\", \"회고\", \"이번 티켓에서 뭐가 막혔지\", after a PR merges or is handed off."
when: "After a ticket merges or is handed off, to sort what tripped the agent up into one-off and recurring mistakes."
---

# Retro

Ten minutes after a ticket, not a meeting. The goal is to stop the **same** mistake from costing time twice. Most items are one-offs and should be dropped; a few are recurring and deserve a guard.

## 1. Collect what went wrong

Read the evidence, not memory. For the ticket's PR (and issue):

```bash
gh pr view <n> --json commits,reviews,comments,statusCheckRollup
gh api repos/<owner>/<repo>/pulls/<n>/comments
gh run list --branch <branch> --status failure --limit 10
git log origin/<base>..HEAD --format='%h %s'
```

Look for:

- CI runs that failed, and what fixed them.
- Review comments, and which ones asked for a change.
- Assumptions that turned out wrong (a prop, an API shape, a path the agent guessed).
- Flaky or slow checks that were re-run.
- `fix:` / `revert` commits on the branch, and rework after the first "done".
- Decisions asked late that should have been settled on the issue before coding.

## 2. Classify each item

| Class | Test | Action |
| --- | --- | --- |
| One-off | Specific to this ticket; nothing like it in recent history | Drop it. Do not write a rule for it |
| Recurring | Same kind of mistake in an earlier PR, review comment or fix commit (find at least one other real case) | Guard it (step 3) |
| Process | Missing upfront decision, unclear acceptance criterion | Note it for the next ticket's issue template or spec |

Search history before calling something recurring: `git log --grep`, closed PR review comments, earlier retro notes. "Feels familiar" is not a second case.

## 3. Pick the guard for each recurring item

Escape-point analysis and guard placement for a single bug or review comment belong to [`shift-left`](../shift-left/SKILL.md). Run it for each recurring item (or reuse its `## Shift-Left Summary` if the fix PR already has one) instead of redoing the analysis here.

Choose the **highest** level that works, in this order:

1. **Structure** — remove the wrong path so only one remains.
2. **Type** — make the wrong state unrepresentable.
3. **Lint** — a rule whose message names what to use instead.
4. **Hook** — an agent or git hook for things only visible at edit or merge time (see `rules/workflow/merge-guard.md`).
5. **Test** — a test that fails when the behavior breaks.
6. **Docs** — a rule file, only when judgment is needed.

For each, write down: the weed, two real cases (commit, PR, `file:line`), the chosen level, and the failing past case that would prove the guard.

## 4. Hand off

- One or two recurring items: run `codebase-gardening` on the top one, passing the cases and level you picked. Or open a guard issue with the same fields when the repo wants a human to schedule it.
- Several items: take the one with the most damage; list the rest as candidates in the issue. One guard per PR.
- Nothing recurring: say so. That is a normal result.

## 5. Final answer

- Items found, each as one line with its class.
- For each recurring item: the guard level and where it was handed off (PR or issue link).
- Process notes for the next ticket, if any.
