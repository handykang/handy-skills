---
name: verify
description: "Before opening or updating a PR, check the change with real tools instead of prose: detect the project type (web, mobile, library/CLI), run the real runtime (Playwright, iOS Simulator, Android emulator, Maestro, the test runner), capture before/after evidence, inspect local DB/API state, run blast-radius and code-review, and print one verification block for the PR body. Use for \"/verify\", \"verify this PR\", \"검증해줘\", \"PR 올리기 전에 확인\"."
when: "Before opening or updating a PR, to check the change with real tools and produce the Verification block."
---

# Verify

Prove the change works in the real thing before a PR is opened or updated. Passing unit tests is one input, not the verdict. The output is a **verification block** that goes into the PR body, so an evidence check in CI (and a reviewer) can see what was actually run.

## Inputs

Read the repo's own setup first, and let it win over this file: `CLAUDE.md` / `AGENTS.md`, the PR template, and the commands for lint, typecheck, tests, build and dev server. If the issue has acceptance criteria, copy them as the checklist.

## 1. Detect what kind of change this is

Look at the diff (`git diff origin/<base>...HEAD --stat`) and the project, then pick the tools:

| Change | Real check |
| --- | --- |
| Web UI | Run the dev server, drive the flow with Playwright, take before/after with `pr-screenshots` (**required**, see the gate below) |
| Mobile UI | Boot the iOS Simulator (`xcrun simctl`) or Android emulator (`adb`), drive the flow (Maestro if the repo has flows), capture with `flow-docs` |
| API / backend | Call the real endpoint against the local server; check status and body, not just the type |
| DB / state | Query the local DB or storage before and after; confirm rows, migrations apply and roll back |
| Library / CLI | Run the real command or import the built package, not only unit tests |
| Docs / config only | Run the check that consumes it (link check, config load); say so if nothing runs |

If a tool is missing or the app cannot start, say that in the block. Never fill the gap with "should work".

### Screenshot gate (UI PRs)

`pr-screenshots` is **REQUIRED, never optional and never "if convenient"**, whenever the PR changes anything visible: UI, CSS/layout, copy, badges, focus rings, popups, icons, menus, or states. The PR body needs the rendered `Screen | Before | After | Diff` table (or `Screen | Figma | Before | After | Diff`) with images on an image-only branch.

- Do **not** skip it with "e2e passed", "tests pass" or "looks good in local dev". Those are not visual evidence.
- The only exception is a concrete blocker (for example a native device is unavailable). State it under `Not verified` with the exact error. Without that, the PR is not ready.

## 2. Run the project's static checks

Lint, typecheck for each touched app, tests, build. A check that already failed on the base branch is reported as such, not fixed in this PR.

## 3. Exercise the change

- Walk each acceptance criterion in the real runtime. One criterion, one observed result.
- Try the nearest failure path too (empty state, error response, slow network, first run).
- Capture evidence at the same time: screenshots through `pr-screenshots` (mandatory for any visible change) (or `flow-docs` for a flow), test output, or the query result.
- When state matters, read it directly (SQL, `curl`, a storage dump) instead of trusting what the UI shows.

## 4. Look outside the diff

- Run `blast-radius` on anything that touches shared code, data shapes or timing, and keep its proven fact.
- Run `code-review` on the diff. These two do not depend on the runtime checks, so run them in parallel with step 3 when sub-agents are available.
- Fix what they find, then re-run the affected checks. Do not report a stale result.

## 5. Print the verification block

Paste this into the PR body, filled with real results:

```markdown
## Verification

**Change type:** web UI | mobile UI | API | DB | library/CLI | docs
**Environment:** <dev server URL / simulator + OS / local DB>

| Acceptance criterion | Result | Evidence |
| --- | --- | --- |
| <criterion from the issue> | ✅ / ❌ / ⚠️ not run: <why> | <screenshot, command + output, query result> |

**Static checks:** lint ✅ · typecheck ✅ · tests ✅ · build ✅
**Blast radius:** <the fact it rests on and the level reached, or "not needed: <why>">
**Code review:** <findings fixed / none>
**Not verified:** <anything skipped and why, or "none">
```

Rules for the block:

- Every row has a result and evidence. A row without evidence is ⚠️, not ✅.
- Do not mark a PR ready while any row is ❌. Fix it or say why it is out of scope.
- Keep `Not verified` honest. Empty only when it is empty.
- A UI PR with no rendered screenshot table and no blocker listed under `Not verified` is not ready, whatever the other rows say.

## 6. Final answer

- The verification block, or its location in the PR body.
- What failed or was not run, in one line each.
