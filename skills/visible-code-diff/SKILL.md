---
name: visible-code-diff
description: Render code into styled card images (PNG) for articles and slides. Use for "code card image", "code capture", "before/after code image", "코드 이미지", "코드 카드", "코드 캡처", "전/후 코드", or "/visible-code-diff".
when: "When an article, blog post or slide needs a Before/After code image rendered from a source file."
---

# visible-code-diff

Turns a plain-text source file into one or two styled code-card PNG images — a Before card, an After card, or a single unlabelled card — ready to drop into an article, blog post, or slide deck.

## When to use

| Content type | Approach |
| --- | --- |
| Articles, tech blogs — all code | Card images |
| Blog posts — before/after comparisons | Card images |
| Blog posts — code the reader types or copies | Fenced code blocks |

## Source format

Write a `.txt` source file, then render it. The script refuses to overwrite an existing image unless you pass `--force`, so the source file is the single source of truth.

```
lang: ts
@@ Before | Title of the before card
 unchanged line (leading space)
-removed line (leading minus)
@@ After | Title of the after card
 unchanged line
+added line (leading plus)
```

**First line** — `lang:` followed by one of `ts`, `py`, `sh`, `text`. JS, JSX, and TSX all use `ts`.

**Card header** — `@@` followed by an optional badge (`Before`, `After`, `전`, `후`), a `|`, and a title. For a single unlabelled card use `@@ | Title`.

**Code lines** — the first character is a display marker, not part of the code:
- ` ` (space) — unchanged, no highlight
- `-` — removed, red background
- `+` — added, green background

Tabs are not allowed. Keep each card to 18 lines or fewer and each line to 98 columns or fewer (CJK characters count as 1.66).

## Usage

```bash
python3 path/to/skills/visible-code-diff/scripts/render.py SOURCE.txt OUTPUT.png
python3 path/to/skills/visible-code-diff/scripts/render.py SOURCE.txt OUTPUT.png --force
```

Chrome (or Chromium) must be reachable. The script checks common macOS and Linux paths in order. Override with the `CHROME` environment variable:

```bash
CHROME=/snap/bin/chromium python3 render.py source.txt output.png
```

## Rules

- Keep each card to around 15 lines of the most essential code.
- Only changed lines get colour; unchanged context lines stay white.
- If you shorten or rename anything from the original, say so in the image caption.
- Never put secrets, internal paths, or company names in the source file.
- To update an image, edit the `.txt` source and re-run with `--force`.

## See also

`examples/` — two ready-to-render source files.
