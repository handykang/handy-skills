# handy-skills

Agent skills I use across repos. Works with Claude Code (plugin) and any agent that reads `SKILL.md` folders (Cursor, Codex, …).

## Skills

| Skill | What it does | Result |
| --- | --- | --- |
| [`pr-screenshots`](skills/pr-screenshots/SKILL.md) | Captures stable before/after screenshots, uploads them to an image-only branch of the same repo, and prints a `Screen \| Figma \| Before \| After \| Diff` table for the PR body. The Diff column has the changed-pixel ratio, a red overlay, and cropped before\|after close-ups. | <img src="docs/pr-screenshots-result.png" width="480" alt="PR body table with Figma, Before, After and Diff columns"> |
| [`flow-docs`](skills/flow-docs/SKILL.md) | Documents user flows as screen cards (Figma \| web \| app side by side, last-checked dates, entry conditions) and a canvas of thumbnails joined by arrows, rendered to one standalone HTML page. Captures web (Playwright) and app (iOS Simulator / Android emulator) screens, and makes before/after flow images for PRs. | <img src="docs/flow-docs-result.png" width="480" alt="Canvas of sign-in screens joined by web-only and app-only arrows"> |
| [`execute`](skills/execute/SKILL.md) | Standard worker loop for dispatched tickets: the coordinator orders only the What, the worker follows the same How: confirm branch and scope (no out-of-scope edits), implement, pass the local hard gate (typecheck, lint, test, `verify`), attach a `pr-screenshots` Before/After table for UI changes, open the PR without merging, and report with a structured `worker_done`. | |
| [`refactor`](skills/refactor/SKILL.md) | Refactors TypeScript/React in small verified steps: start green, typecheck + test after each step, revert on red, keep refactoring and behavior commits apart. | |
| [`component-refactor`](skills/component-refactor/SKILL.md) | Reorders one component file (constants → base types → base component → sub-components → helpers) and splits a base component over 80 lines into same-file sub-components. | |
| [`no-comments`](skills/no-comments/SKILL.md) | Strips comments from a diff or path with a Comment Sicko sub-agent, then fixes what they were apologizing for with names, types, and tests. Warnings become regression tests; external constraints become `docs/constraints/` docs. | |
| [`blast-radius`](skills/blast-radius/SKILL.md) | Before shipping, finds what a change can break outside its diff (API data, double renders, other apps sharing a package, timing) and proves the one fact its safety rests on by running real code, not prose. | |
| [`codebase-gardening`](skills/codebase-gardening/SKILL.md) | Picks one recurring mistake from history (same bug fixed twice, same review comment, growing suppressions), adds the highest-level guard (structure → type → lint → test → docs), proves it fails on a real past case, and opens one PR. Made for scheduled runs. | |
| [`verify`](skills/verify/SKILL.md) | Checks a change with real tools before a PR: detects web / mobile / library, runs Playwright, simulator or emulator, inspects local DB and API state, runs `blast-radius` and `code-review`, and prints one `## Verification` block for the PR body. | |
| [`retro`](skills/retro/SKILL.md) | Ten-minute retro after a ticket: lists what tripped the agent up, sorts one-offs from recurring mistakes, picks the highest-level guard for the recurring ones, and hands off to `codebase-gardening`. | |
| [`shift-left`](skills/shift-left/SKILL.md) | Runs automatically when fixing a bug, CI failure or review comment: finds where the failure was actually caught, picks the leftmost guard layer (structure → types → lint → hook → test → CI gate → docs), proves the guard fails on the pre-fix case, and prints a `## Shift-Left Summary` for the PR body. | |
| [`extract-common`](skills/extract-common/SKILL.md) | Finds one cluster of real duplication, extracts it to the right layer, replaces every call site, and opens one behavior-preserving PR. Refuses thin wrappers, composition repeats and recently handled clusters. Made for scheduled runs. | |
| [`visible-code-diff`](skills/visible-code-diff/SKILL.md) | Renders a plain-text source file into styled Before/After code-card PNG images for articles, blog posts, and slides. Supports `전/후` and `Before/After` badges, syntax highlighting for TypeScript, Python, and shell, and cross-platform Chrome/Chromium rendering. | <img src="docs/visible-code-diff-result.png" width="480" alt="Before and After code cards showing error handling refactored from a silent catch to a named retry function"> |

Every skill has a one-line `when:` trigger in its frontmatter. [`SKILL_TRIGGERS.md`](SKILL_TRIGGERS.md) lists them all; regenerate it with `node scripts/generate-triggers.mjs` (`--check` fails when it is stale).

## Works well with

External skills I use next to these. They are maintained upstream, so install them from their source instead of copying them here.

| Skill | Source | Used for |
| --- | --- | --- |
| `archify`, `archify-pr` | [archify.si](https://archify.si) (`npx skills add archify.si`) | Architecture, flow and sequence diagrams as standalone HTML, and diagrams for PR bodies |
| `grill-with-docs`, `to-spec`, `to-tickets` | Matt Pocock's skills ([`mattpocock/skills`](https://github.com/mattpocock/skills)) | Step 1 of the [autonomous PR workflow](docs/autonomous-pr-workflow.md): interview against the docs, write the spec, split it into one-issue-one-PR tickets |
| `make-interfaces-feel-better` | Emil Kowalski (see his site or GitHub for the install command) | Animation and interface polish; the example domain skill in the [merge guard](rules/workflow/merge-guard.md) hook |
| `code-review`, `autopilot` | Bundled with Claude Code / your agent (availability varies) | Review before the PR, and checks-and-reviews babysitting after it |

The full 7-step flow that ties these together is in [`docs/autonomous-pr-workflow.md`](docs/autonomous-pr-workflow.md).

## Rules

`rules/` holds always-on guidance that the skills build on. Plugins cannot install rules, so copy them into your repo:

| Rule | Loaded for | What it says |
| --- | --- | --- |
| [`refactoring/principles.md`](rules/refactoring/principles.md) | `**/*.{ts,tsx}` | 10 refactoring principles and 5 judgments a linter cannot make |
| [`refactoring/comments.md`](rules/refactoring/comments.md) | `**/*.{ts,tsx,js,jsx,mjs,cjs}` | No comments; names, types, tests instead. Directives and `docs/constraints/` pointers only |
| [`workflow/merge-guard.md`](rules/workflow/merge-guard.md) | `.github/**`, `.claude/**`, migrations | Risk tiers for agent merges, evidence gate for PRs, and hook templates (block merges on high-risk paths, load domain skills) |
| [`workflow/shift-left.md`](rules/workflow/shift-left.md) | `.claude/**`, `.github/**` | Run `shift-left` before calling any bug, CI or review fix done; hook templates that remind on fix branches and block finishing without a summary |
| [`workflow/ux-and-review.md`](rules/workflow/ux-and-review.md) | `.claude/**`, `.github/**` | UI mockups before building (max 2 rounds), cross-model review at mid/fast tier (never flagship), 2-3 round review-fix cap, no silent model fallback |
| [`refactoring/tests.md`](rules/refactoring/tests.md) | test and E2E files | How to write the tests refactoring relies on (Vitest / Testing Library / Playwright) |

```bash
mkdir -p .claude/rules && cp -r <handy-skills>/rules/refactoring <handy-skills>/rules/workflow .claude/rules/
```

Claude Code loads a rule when you work on files matching its `paths`. Repo-specific rules you already have take precedence.

## Install

**Claude Code (plugin)**

```
/plugin marketplace add handykang/handy-skills
/plugin install handy-skills@handy-skills
```

Then ask for "before/after screenshots for this PR" or "refactor this", or run `/handy-skills:<skill>`.

**Any agent (`skills` CLI)** — copies the skill into the current repo:

```bash
npx skills add handykang/handy-skills
```

**Manual** — copy the folders under `skills/` into `.claude/skills/` (or your agent's skills folder).

## Requirements (flow-docs)

- Node 20.11+
- Playwright in the project for web captures and PR images
- `cwebp` for `.webp` images (`brew install webp`)
- `xcrun simctl` (Xcode) or `adb` for app captures

## Requirements (pr-screenshots)

- Node 20.11+ and git
- Playwright in the project (or globally) for capturing
- `sharp` and `pixelmatch` install themselves into the skill's `scripts/node_modules` on first run (already gitignored)

## Develop

```bash
cd skills/pr-screenshots/scripts
npm install
npm test
cd ../../flow-docs/scripts
npm test
```

## License

MIT
