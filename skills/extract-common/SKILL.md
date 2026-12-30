---
name: extract-common
description: "Find one cluster of real duplication (the same function body, schema, label map or UI block copied across files, or one name with two implementations), extract it into a shared module at the right layer, replace every call site, and open one behavior-preserving refactoring PR. Refuses thin wrappers, composition repeats and re-extractions of recent clusters. Built to run on a schedule; empty runs are normal. Use for \"extract common\", \"중복 추출\", \"공용 모듈로 빼\", \"/extract-common\"."
when: "On a scheduled run, or when the same function, schema, label map or UI block is copied across files."
---

# Extract common

Find duplicated logic, schemas or UI and extract **one** cluster into a shared module. At most one PR per run, and the PR changes no behavior. Finding nothing worth extracting is a normal result.

## Inputs

Read the repo's own setup first, and let it win over this file:

- Agent instructions (`CLAUDE.md`, `AGENTS.md`), the layering rules (e.g. Feature-Sliced Design: `app → widgets → features → entities → shared`), and whether barrel `index.ts` files are allowed.
- Existing shared hooks and utils, so you extend them instead of adding new ones.
- PR rules: base branch, title format, labels, screenshot rules, comment rules.

A scheduled task that runs this skill usually adds: the label that marks these PRs (e.g. `Extract Common`), branch name (`refactor/extract-<cluster>`), and the directories to inventory.

## Run limits

- One PR = **one cluster** = one logical unit (e.g. "number formatting", "quotation schema"). Never mix unrelated extractions.
- With **two or more** open extraction PRs waiting, make no new PR; report "review backlog" and stop.
- If the only candidates are thin-wrapper sized (one label, one format call used in two places), stop with "no meaningful duplication".

### History

Use the labelled PRs on GitHub as memory:

- **Completed**: merged extraction PRs.
- **Rejected**: extraction PRs closed without merging.
- **Deferred**: the "Deferred" list in recent extraction PR bodies; look at these first when picking.

## 1. Inventory (read only)

1. List the shared layers (`shared/`, `entities/*/lib`, `entities/*/ui`, shared packages).
2. Look for duplication:
   - The same or similar **function body** twice or more.
   - The same schema or type twice or more.
   - Similar UI blocks twice or more (same layout, different data).
   - The same label map or enum-to-text table twice or more.
   - **The same name with different implementations** (fix this first).
3. Check whether an existing shared module can absorb it. Extending an existing module beats a new file.
4. Do not pick by grep hit count. Open every hit and tell **inline implementation** apart from **calls to an already extracted function**.

## 2. Dedup against recent work (before deciding)

After picking a candidate, check all of the following. If any one applies, it is **No-Go**: move it to Deferred and pick another.

1. **History overlap** with Completed or Rejected clusters, by cluster name (and synonyms), target module path, or call-site files.
2. **Recent refactoring PRs** (about the last 30 merged and 20 open with refactoring labels or titles). Treat as the same cluster if it extends the same target file, overlaps **50% or more** of call-site files, or has the same domain with the same input → output.
3. **Call sites already canonical.** If call sites import an existing shared function and only repeat 1–3 lines of composition, it is a composition repeat. If the new function would only call two or fewer existing functions in order, it is a thin wrapper.

| Kind | What it is | Extract? |
| --- | --- | --- |
| Implementation duplicate | The same logic copy-pasted into several files | Go |
| Composition repeat | Extracted util A then B called in sequence at call sites | No-Go |
| Thin wrapper | `doX()` = `a()` + `b()` and nothing else | No-Go |
| Same-cluster extension | Extends the target file of a recent PR | No-Go (pick another cluster) |

Not a separate cluster: a wrapper over already extracted pure utils, an alias that only changes the import path, removing 2–3 lines of call-site boilerplate (fewer than three call sites for a util), revisiting files a recent PR already migrated.

## 3. Go / No-Go

**Go** if **two or more** hold:

- Reuse: 2+ call sites (3+ for a util).
- Purity: no side effects or API calls (a hook only if it is used across features).
- Stability: one edit updates every use.
- Independence: needs nothing from a higher layer.
- Simple props (UI): domain data plus 0–2 handlers.

**No-Go** if any holds: used in one place, absorbs variants with 3+ boolean props, couples features to each other, has mutations / global state / router side effects, has no call sites yet, needs a barrel file, or is one of the dedup cases above.

Priority: name collision > identical schema > 3+ call sites > UI with 2 call sites. A dedup No-Go wins over priority.

## 4. Placement

Follow the repo's layering. For Feature-Sliced Design:

| What | Where |
| --- | --- |
| Domain-free pure util | `shared/utils/` |
| Infrastructure helper | `shared/lib/` |
| Hook used across features | `shared/hooks/` |
| Generic UI | `shared/ui/` |
| Read-only domain logic used by 2+ features | `entities/<entity>/lib/` |
| Domain presentational UI | `entities/<entity>/ui/` |
| Composition of several entities or features | `widgets/` |
| Pure function used by several apps | a shared package, with tests |

Import from the real path. Lower layers never import higher ones.

## 5. Implement

1. Branch, then create the shared module or extend an existing one.
2. Replace **every** call site and delete the duplicated function bodies.
3. When a module moves, update every import; do not leave a re-export behind.
4. A new shared UI component gets a story if the repo uses Storybook.
5. Follow the repo's UI rules (button components, color tokens).
6. **No behavior change.** No features, no bug fixes. If you find a bug, report it.
7. If the cluster touches UI, capture before screenshots before changing code.

## 6. Before opening the PR

- Strip comments from the diff (`no-comments` skill, or the repo's comment rule). Do not leave comments on the extracted module or the changed call sites.
- Fill in this checklist in the PR body. If any item is ❌, do not open the PR.

```markdown
## Cluster dedup check

- [ ] No overlap with Completed / Rejected clusters
- [ ] No target or call-site overlap with refactoring PRs merged or open in the last 14 days
- [ ] Call sites are not canonical-import + composition only
- [ ] The new code is not a thin or composition wrapper
- [ ] What was removed were duplicated function bodies (not just import cleanup)
- [ ] Visual evidence done (UI) or N/A with a reason (non-UI)

### Overlap with recent PRs

| PR | Target | Call-site overlap | Decision |
| --- | --- | --- | --- |
```

## 7. Screenshots (when UI is affected)

If shared, entity, feature or widget UI, rendered markup, strings or conditional rendering changed: pick 1–3 representative routes, capture before (old code) and after (new code) with the same route, account and viewport, and add a before/after table (the `pr-screenshots` skill does this). Never commit images to the working branch. A refactor should look identical; if before and after differ, check for a regression first. Pure util, schema or store changes: one line, `N/A — <reason>`.

## 8. Verify and open the PR

Run the repo's checks (or let its pre-push hook run them; never skip hooks). Open the PR against the base branch with the repo's labels, and do not merge it.

PR body:

- **Summary** — what was extracted, N call sites → 1, which layer and why.
- **Extraction report** — table of Kind | Sites | Target | Action.
- **Cluster dedup check** — the checklist above.
- **Screenshots** — the table, or `N/A — <reason>`.
- **Deferred** — 1–3 No-Go or out-of-scope candidates for next time.

## Never

- Commit `.env` files, secrets or tokens.
- Loosen lint settings.
- Mix in unrelated changes or large test additions.
- Push to the default production branch.
