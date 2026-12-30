---
name: refactor
description: Improve the structure of existing TypeScript/React code without changing behavior, in small verified steps. Use for "refactor", "리팩터링", "extract function", "함수 추출", "rename", "이름 바꾸기", "clean up conditionals", "remove duplication", "중복 제거", "reduce coupling", "code smell", "cleanup", "readability", or when you meet a long function, a god component, or a repeated switch.
when: "When restructuring TypeScript/React code without changing behavior, or when you meet a long function, god component or repeated switch."
---

# refactor

You already know the techniques (extract function, decompose conditional, guard clauses, parameter object, polymorphism or lookup table, discriminated union, …). This skill is about *how* to apply them safely and which textbook advice to skip.

If the repository has its own refactoring rules (for example `.claude/rules/refactoring/`), they win over this file. The companion rules in this plugin are under `rules/refactoring/` (principles, comments, tests).

## Flow

1. **Start green.** Typecheck and tests pass before you touch anything. If the code you will change has no tests, first write tests that pin the current behavior, in their own commit. Do not add new tests in the middle of a refactor.
2. **One small step at a time.** After each step run typecheck and the related tests. On failure, do not patch forward: revert that step. If there is other uncommitted work, revert only the files of this step (`git checkout -- <file>`), never `git reset --hard`.
3. **Separate commits.** Refactoring and behavior changes never share a commit. Scope stays within the files you were asked to change.
4. **Clean up at the end.** Delete dead code, review names once more, and run `/no-comments` on the files you touched.

## Principles that matter most

- When goals conflict: tests pass > no duplication > reveals intent > fewest elements.
- Small named structure (functions, components, hooks) is free. Generalization, extension points, and one-implementation interfaces wait for a second caller.
- Merge similar code on its third appearance; merge same-PR copy-paste at once.
- Names use domain terms, one word per concept.
- Do not store derived values; convert external input once at the boundary; replace boolean flag clusters with discriminated unions; keep calculation logic in pure modules.

## Textbook advice to skip

- "Leave a comment explaining it" / "leave a FIXME": put the explanation into names, types, tests, or the commit message instead.
- "Memoize it": with React Compiler, do not add `useMemo` / `useCallback`; do not add `useEffect` to sync derived state.
- "Add an `index.ts` to tidy imports": no barrel files; import from the real path.

## Gates

Use whatever the repo already enforces; do not let any count go up in the files you touch:

- Lint rules for size and complexity (function length, statements, `complexity`, `max-depth`, `max-params`, `no-magic-numbers`, exhaustive `switch`). If the repo keeps a warning baseline (ratchet), lower it in the same PR when you reduce warnings; never raise it by hand.
- Comment and hook-count ratchets, if present.
- Architecture checks (layer direction, cycles, barrels), if present.

Finish by running the repo's lint, typecheck, and test commands (or its pre-push hook) before reporting done.
