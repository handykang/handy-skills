---
name: component-refactor
description: "Reorders a single React component file top to bottom: constants, base component types, base component, sub-components (each with its types right above), then file-private helpers. Splits a base component over 80 lines into same-file sub-components. Only the target file is modified."
when: "When you create or edit a React component file, or a base component grows past 80 lines."
---

# Component file order

Modify **only the target file**. Shared modules may be imported but are not edited.

## Order (top to bottom)

1. **Directives and imports** stay at the very top (`"use client"`, imports).
2. **Constants**: magic numbers and static `const` values used only by this component (`const TABS = [...]`, option lists, named numbers and strings).
3. **Base component types**: the `type` / `interface` for the file's entry point (default export or the exported main component), e.g. `ProgramDetailPageProps`.
4. **Base component** implementation.
5. **Sub-components** used by the base component, top to bottom in order of use. Each one's own `type` / `interface` sits right above it: `SectionHeaderProps` → `function SectionHeader(...)`.
6. **File-private helpers** at the bottom: pure functions for formatting, validation, mapping.

```
[ directives / imports ]

[ constants ]
[ BaseProps ]
[ Base ]

[ SubAProps ]
[ SubA ]
[ SubBProps ]
[ SubB ]

[ helpers ]
```

## Split a base component over 80 lines

Count from the start of the exported function body to its end. Over 80 lines, do more than reorder:

1. Find meaningful sections in the JSX (header, filters, list, sidebar, summary card, …).
2. Extract each into a sub-component **in the same file**, placed below the base component per step 5.
3. The base component keeps state and handlers and passes down only the props each section needs.
4. Do not create or move files. Reusable-looking UI is still extracted into a same-file sub-component.

The goal: the base component only owns state and composes the layout; details live in the sub-components.

## Keep behavior

Exports, import paths, and the behavior of every component and function stay the same. Only order and declaration placement change.
