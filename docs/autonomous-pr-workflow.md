# Autonomous PR workflow

A 7-step flow for letting agents take a ticket from spec to merged PR, with humans deciding at the start and at the high-risk end. Each step names the skill or rule from this repo (or an upstream one, see [Works well with](../README.md#works-well-with)) that does the work.

```
spec ─▶ decisions ─▶ implement ─▶ verify + review ─▶ PR + babysit ─▶ merge guard ─▶ retro
 1          2            3               4                 5               6           7
```

Humans own steps 1, 2 and the high-risk half of 6. Agents own the rest.

## 1. Spec and ticket breakdown (human + AI)

`grill-with-docs` interviews you against the project docs until the gaps are gone, `to-spec` writes the spec, `to-tickets` splits it.

- **1 GitHub issue = 1 PR.** If a ticket needs two PRs, split the ticket.
- Each issue carries acceptance criteria as a checklist. `verify` and the PR body reuse it verbatim.

## 2. Batch the upfront decisions

Before any code, settle everything a human would otherwise be asked mid-way: copy, which component to use or add, the technical approach, what is out of scope.

- Ask them all in one pass, not one at a time during implementation.
- Record the answers as a **Decisions** comment on the issue. The agent treats it as the source of truth and does not re-ask.
- For user-facing UI, show mockups (including the current screen, more than one option) first, max 2 rounds, then lock or escalate. See [`rules/workflow/ux-and-review.md`](../rules/workflow/ux-and-review.md).
- A decision that comes up late is a retro item (step 7).

## 3. Isolated implementation, TDD and domain hooks

- One git worktree per issue, so tickets run in parallel without touching each other.
- `/implement` the ticket with TDD: a failing test first, then the code. A dispatched worker follows the [`execute`](../skills/execute/SKILL.md) loop: scope check, implement, local hard gate, UI Before/After table, PR without merging, structured `worker_done`.
- A hook loads the domain skill when its files are edited (for example an animation skill for animation files). Template in [`rules/workflow/merge-guard.md`](../rules/workflow/merge-guard.md#hook-load-the-domain-skill-when-its-files-are-edited).
- Keep the code in shape as you go: [`refactor`](../skills/refactor/SKILL.md) for small verified steps, [`component-refactor`](../skills/component-refactor/SKILL.md) for file order, [`no-comments`](../skills/no-comments/SKILL.md) for intent in names, types and tests. The matching [rules](../rules/refactoring/) load automatically.

### Bug and review fixes: `shift-left` triggers here

Any time steps 3 to 5 turn into a fix (a bug, a CI failure, a review change request), [`shift-left`](../skills/shift-left/SKILL.md) runs automatically before the fix is called done: name the escape point, pick the leftmost guard layer, prove it fails on the pre-fix case, and add the guard to the PR or open a guard issue. The always-on rule and reminder hooks are in [`rules/workflow/shift-left.md`](../rules/workflow/shift-left.md). Its `## Shift-Left Summary` goes in the PR body next to `## Verification`, and unresolved guards feed `retro` (step 7) and `codebase-gardening`.

## 4. Real-tool verification and code review

Run [`verify`](../skills/verify/SKILL.md) with `code-review` and [`blast-radius`](../skills/blast-radius/SKILL.md).

- Web: Playwright against the dev server. Mobile: iOS Simulator, Android emulator, Maestro flows.
- UI changes: before/after evidence through [`pr-screenshots`](../skills/pr-screenshots/SKILL.md), flows through [`flow-docs`](../skills/flow-docs/SKILL.md).
- Local DB, API and storage state read directly, not inferred from the UI.
- Output is one `## Verification` block with a result and evidence per acceptance criterion.
- Review with a different model family than the implementer, mid or fast tier only (never a flagship model). Cap review ↔ fix at 2-3 rounds, then escalate. If the review model fails, report the exact error instead of silently falling back. Details in [`rules/workflow/ux-and-review.md`](../rules/workflow/ux-and-review.md).

## 5. Evidence-gated PR and babysitting

Open the PR with the verification block, screenshots and the acceptance checklist.

- A CI check fails the PR when the block is missing or has a ❌ row. Workflow in [`rules/workflow/merge-guard.md`](../rules/workflow/merge-guard.md#evidence).
- The agent then babysits it (`autopilot` or your PR-babysitting loop): reads check results and review comments, fixes what fails or is asked, re-runs `verify` on what changed, and replies on each thread.
- The PR is the agent's until it is ready to merge.

## 6. Risk-tiered merge guard

| Tier | Touches | Merge |
| --- | --- | --- |
| Low / medium | Product code, copy, tests, docs | Agent may merge once required checks pass |
| High | `.github/workflows/**`, `.claude/hooks/**`, git hooks, DB migrations, auth, billing, secrets | Human merges |

A `PreToolUse` hook rejects `gh pr merge` when the PR's files match the high-risk list, and `CODEOWNERS` plus branch protection back it up outside the agent. The hook script is in [`rules/workflow/merge-guard.md`](../rules/workflow/merge-guard.md#hook-block-agent-merges-on-high-risk-paths). The guard files are themselves high-risk, so an agent cannot loosen its own limits.

## 7. Retro and a permanent guard loop

After every ticket run [`retro`](../skills/retro/SKILL.md).

- Look at what actually went wrong: failed CI, review comments, wrong assumptions, flaky checks.
- One-offs are dropped. Mistakes with a second real case are recurring.
- `shift-left` summaries from the ticket's fix cycles are the starting evidence; `retro` does not redo that analysis.
- A recurring mistake gets the highest-level guard that fits (structure → type → lint → hook → test → docs) through a [`codebase-gardening`](../skills/codebase-gardening/SKILL.md) PR, proven to fail on a real past case.

Over time the same mistake cannot happen twice, and steps 3 to 6 get lighter.

## Setup checklist

- [ ] Issue template with acceptance criteria and a Decisions section
- [ ] Worktree per issue
- [ ] Domain-skill hook for the file types that have one
- [ ] `evidence` CI check on PRs
- [ ] Merge-guard hook, `CODEOWNERS` and branch protection for high-risk paths
- [ ] `shift-left` rule and fix-branch hooks ([`rules/workflow/shift-left.md`](../rules/workflow/shift-left.md))
- [ ] UX mockup and cross-model review rule ([`rules/workflow/ux-and-review.md`](../rules/workflow/ux-and-review.md))
- [ ] Scheduled `codebase-gardening` run fed by `retro`
