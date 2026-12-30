---
name: codebase-gardening
description: "Pull one weed: find a kind of mistake that keeps recurring in a codebase (the same bug fixed twice, the same review comment, a copied workaround, growing suppressions), then add the highest-level guard that stops it coming back (structure, type, lint, test, and docs last), prove the guard fails on a real past case, and open one PR. Built to run on a schedule; empty runs are normal. Use for \"codebase gardening\", \"가드닝\", \"반복되는 실수 막기\", \"/codebase-gardening\"."
when: "On a scheduled run, or when the same bug, review comment or workaround keeps recurring and needs a permanent guard."
---

# Codebase gardening

Each run picks **one** recurring kind of mistake (a weed) and adds a guard so the same weed cannot grow back. At most one PR per run. Finding nothing is a normal result.

Scope is split with two neighbors: the `refactor` skill (or a complexity ratchet) reduces complexity inside a file, `extract-common` removes duplication between files. This skill makes **mistakes** stop repeating.

## Inputs

Read the repo's own setup first, and let it win over this file:

- Agent instructions (`CLAUDE.md`, `AGENTS.md`) and the rule index if there is one.
- Its PR rules: base branch, draft or not, title and commit format, screenshot rules.
- Its check commands: lint, typecheck, architecture check, unused-code check, tests, ratchets, build.

A scheduled task that runs this skill usually adds: branch name (e.g. `garden/YYYY-MM-DD`), commit prefix (e.g. `chore(garden): …`), the PR language, and files never to touch (deploy and env settings).

## 1. Go / No-Go

Use the GitHub REST API (`gh api`) for lookups.

- If **two or more** open gardening PRs are waiting (by branch prefix or label), do nothing and finish with "gardening PRs waiting for review: <links>".
- Read recent merged and closed gardening PRs and list the weeds already handled. Do not pick the same kind again. A PR closed without merging means the owner rejected that kind; do not pick it for 14 days.
- Drop candidates whose files overlap heavily with other open refactoring PRs.

## 2. Find a weed

Read about three months of history and the code. Only a mistake that happened **at least twice** is a candidate.

```bash
git log origin/<base> --since="3 months ago" --no-merges --format='%h %ad %s' --date=short | head -400
git log origin/<base> --since="3 months ago" --no-merges --grep='^fix' --format='%h %s'
gh api "repos/<owner>/<repo>/pulls?state=closed&base=<base>&per_page=100&page=1" --jq '.[] | select(.merged_at) | "#\(.number) \(.title)"'
```

Where to look:

- `fix` commits that undo the same kind of bug (the same API called without a token, the same cache key missing, the same layout breaking).
- Review comments that keep saying the same thing: `gh api repos/<owner>/<repo>/pulls/<n>/comments`.
- Copied workarounds, and comments that explain a workaround.
- Growing suppressions: `eslint-disable`, `oxlint-disable`, `@ts-expect-error`, `@ts-ignore`, `any`, `as unknown as`.
- Helpers that do the same job in different places, but only when the duplication **caused a repeated bug**. Plain duplication belongs to `extract-common`.
- Rules the repo enforces only by documentation.

For each candidate write down at least two real cases (commit hash, PR number, `file:line`). Pick one by damage: production errors > data or security > wasted developer time. With no candidate, finish with "no weed to pull this run".

## 3. Guard at the highest level

1. **Remove it with structure.** Delete the wrong path and leave one supported path. Make the wrong import fail with an architecture check or package `exports`.
2. **Block it with types.** Make the wrong state unrepresentable.
3. **Block it with lint.** The error message names the file, function or rule doc to use instead. Prefer the existing linter's built-in rules (`no-restricted-imports`, `no-restricted-syntax`, …), then a custom rule. If the pattern is already common, add a ratchet (a baseline file) that fails only when the count grows.
4. **Pin it with a test.** A test that fails when the behavior breaks, not one that restates the implementation.
5. **Docs last.** Only when judgment is needed: a rule file with a description and the paths it applies to, plus a line in the rule index.

Keep to:

- Comments are weeds too. Delete comments that repeat code; move a meaningful one's constraint into a type, check or test.
- Never pass a new rule by adding a suppression.
- If there are too many existing violations to fix in one PR, ship the rule with a baseline so that only growth fails, and put the remaining count in the PR body.
- Keep the diff under about 400 lines. If it is bigger, ship the rule only and leave the cleanup for the next run.

## 4. Prove the guard catches a real past mistake

Before trusting a new check, show it **failing** on one of the past cases from step 2.

```bash
git worktree add /tmp/garden-before <commit-before-the-fix>
# copy the new lint config, test or script into that worktree and run it; keep the failing output
git worktree remove --force /tmp/garden-before
```

- If the check cannot run on the old commit as is, put a minimal reproduction of the old mistake into the current tree, watch it fail, and revert.
- Paste the failing command and a few lines of its output into the PR body. A check you could not prove does not go in the PR.

## 5. Verify

Run every check the repo has (lint, typecheck for each touched app, architecture, unused code, tests, ratchets, build). Fix failures; if one was already failing on the base branch, say so in the PR body. Add before/after screenshots only if something users see changed.

## 6. PR

Draft, against the repo's base branch, never merged by this skill. Rule additions and cleanup of existing violations go in separate commits.

PR body sections:

- **Weed** — the recurring mistake and its cases (commit and PR links, `file:line`).
- **Guard** — which level (structure, type, lint, test, docs) and the error message.
- **Evidence** — the command and output of the guard failing on a past case.
- **Remaining violations** — count held by the baseline (omit if none).
- **Verification** — commands run and results.
- **Next candidates** — weeds found but not picked this time, and why.

## 7. Final answer

- The PR link, the weed, and the guard.
- Candidates found but not picked, and why (the same list as the PR's "Next candidates").
- Or one line: no weed to pull.
