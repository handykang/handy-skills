---
name: shift-left
description: "Runs automatically whenever you fix a bug, resolve a GitHub/Linear issue, fix a CI failure, or address a PR review comment that caught a mistake: find where the failure was actually caught (production, QA, review, CI, local test, editor), pick the leftmost guard layer that could have blocked it (structure, types, lint, hook, test, CI gate, docs last), prove the guard fails on the pre-fix case, then add it to the fix PR or hand it off. Use for \"/shift-left\", \"shift left\", \"버그 수정\", \"리뷰 코멘트 반영\", \"왜 이게 여기서 잡혔지\", before saying a fix is done."
when: "Automatically whenever you fix a bug, CI failure, issue or review comment, before saying the fix is done."
---

# Shift left

A fix that only patches the symptom lets the same mistake come back. This skill runs **on one specific bug, issue or review comment** and pushes detection as far left (earlier) as it can go.

Roles next to it:

| Skill | When | Scope |
| --- | --- | --- |
| `grill-with-docs` / `to-spec` | Before coding | Upfront spec |
| `verify` | Before the PR | Real-tool check of this change |
| `codebase-gardening` | Scheduled | One recurring weed from history, one guard PR |
| `shift-left` | While fixing a specific bug or after a review comment | Move detection of **this** escape earlier |

## 1. Diagnose the escape point

Say where the failure was actually caught, from evidence (issue, review thread, CI log), not memory:

`production` → `QA` → `PR review` → `CI` → `local test` → `editor`

The further right it was caught, the more a guard is worth. If it was caught in the editor or a local test, stop here: it already shifted left.

## 2. Pick the leftmost guard layer

Choose the earliest layer that could have blocked this exact mistake:

1. **Structure / design** — remove the wrong path so it cannot be written.
2. **Types** — make the wrong state unrepresentable.
3. **Lint / ratchet** — a rule whose message names what to use instead.
4. **Hook / pre-commit** — for things visible only at edit, commit or merge time (see `rules/workflow/merge-guard.md`).
5. **Unit / integration test** — fails when the behavior breaks.
6. **CI gate** — a required check for what only the whole repo can see.
7. **Docs** — last resort, only when it needs judgment.

Write one line on why each higher layer does not fit before settling on a lower one.

## 3. Prove it fails before you fix

Run the guard (or regression test) against the **pre-fix** code, for example on a stash-free checkout of the parent commit or with the fix reverted, and see it fail for the right reason. Then apply the fix and see it pass.

If the mistake is genuinely one-off (specific data, a one-time migration, an external outage), write that as a reason instead of inventing a guard. Do not mark something one-off just to skip the work: look for a second real case first (`git log --grep`, closed review comments).

## 4. Apply and wire forward

- **Small and scoped** (a type, a lint rule, a test): add the guard in the fix PR, in its own commit.
- **Large or cross-cutting**: open a focused guard issue with the escape point, the layer, and the failing case, and hand it to `codebase-gardening`.
- Update `verify` checks or `rules/` only if the guard changes how others should work.
- `retro` calls this skill for escape-point analysis, so do not redo that analysis there.

## Shift-Left Summary

Put this in the PR body (or the issue comment when there is no PR):

```markdown
## Shift-Left Summary

- **Escape point:** <production | QA | PR review | CI | local test | editor> — <link or one line of evidence>
- **Guard layer:** <structure | types | lint | hook | test | CI gate | docs> — <why no higher layer fits>
- **Proof:** <command and output showing the guard fails on the pre-fix case, passes after>
- **One-off:** <omit if a guard was added; otherwise the reason no automated guard fits>
- **Follow-up:** <guard issue/PR link, or "none">
```
