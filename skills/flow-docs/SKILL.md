---
name: flow-docs
description: Document user flows as screen cards — Figma | web | app screenshots side by side, entry conditions (who, state, from where, task, what if blocked), and a canvas of screen thumbnails joined by arrows. Renders one standalone HTML page (list + canvas) from a flows.json, captures web (Playwright) and app (iOS Simulator / Android emulator) screens, and makes PR images of changed flows. Use when asked to "document/compare a flow", "flow docs", "screen flow", "플로우 문서", "플로우 그려줘", "웹·앱 화면 비교", to refresh flow screenshots or "최종 확인" dates, to write or check a screen's entry conditions ("진입 조건", "육하원칙", who can reach a screen and how), or when a PR changes a multi-screen user flow. Not for flows without screens (state machines, API sequences, data flow) — use archify for those.
when: "When documenting or checking a multi-screen user flow, a screen's entry conditions, or when a PR changes such a flow."
---

# Flow docs

One flows.json → one HTML page with two views:

- **List**: a card per screen. Columns side by side (Figma original, mobile web, app, desktop …), each with its own "last checked" date (red after 30 days), a shortcut (open the Figma node, open the web page, copy the simulator deep-link command), and a note. Above the columns: who can reach the screen and under which conditions.
- **Canvas**: the same cards as thumbnails on a grid, joined by labelled arrows. Arrows can be shared or belong to one surface (web-only / app-only branch); a "web / app only" toggle hides the other surface. Pan with drag or trackpad, zoom with ⌘/Ctrl + wheel.

Scripts are in `scripts/` next to this file (`${CLAUDE_SKILL_DIR}/scripts` in Claude Code). Node 20.11+. Run them from the repository being documented (Playwright is resolved from there). `cwebp` is needed for `.webp` output (`brew install webp`).

## Two ways to use it

| Mode            | When                                                                             | Output                                                                                                  |
| --------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Living docs** | The project keeps flow docs over time (a docs tab in an admin, an internal site) | flows.json + images in the repo, HTML rendered on build and served as a static page or in an `<iframe>` |
| **PR**          | A PR changes a multi-screen flow and reviewers should see it                     | canvas (and list) PNGs of the changed flows, before and after, in the PR body                           |

## Data — `flows.json`

Full schema with every field: [schema.md](schema.md). A complete small example: [examples/flows.json](examples/flows.json).

```json
{
  "meta": {
    "title": "Example app flows",
    "lang": "en",
    "frame": "phone",
    "columns": [
      { "key": "figma", "label": "Figma", "kind": "figma" },
      { "key": "web", "label": "Mobile web", "short": "Web", "kind": "web" },
      { "key": "app", "label": "App", "short": "App", "kind": "app" }
    ],
    "surfaces": ["web", "app"],
    "audiences": {
      "guest": { "label": "Guest" },
      "member": { "label": "Member", "tone": "sky" }
    }
  },
  "flows": [{ "id": "auth", "title": "A. Sign in", "cards": [], "edges": [] }]
}
```

Rules that keep the docs trustworthy:

1. **Only write what you verified in code or on screen.** Arrows come from real navigation (router calls, links, redirects). Entry conditions come from guards and data checks. Leave a field out rather than guess — the page shows it as "not verified".
2. **Every screenshot has a date.** When you replace an image, set that column's `checkedAt` to today (`touch.mjs`). Never leave an old image under a new date.
3. **No matching design frame → `"figma": null`.** Do not pick a "close enough" frame.
4. **A screen that cannot be reproduced** (payment result, third-party verification) gets no fake capture: remove the card, or set the column's `text` to say why.
5. **Entry conditions** (`access`) answer five questions per screen — who (`who`), in which state (`state`), from where (`from`), doing what (`task`), and what happens if not (`blocked`). Where to find each answer in code and how to write it: [entry-conditions.md](entry-conditions.md).

## Steps — living docs

1. **Lay out the flow**: list the screens in order, then read the code for each transition (router pushes, guards, redirects) and write `cards` with `position {col,row}` and `edges`. Branches that differ by surface get `surface: "web" | "app"` on the edge; a screen that exists on one surface only gets `surface` on the card.
2. **Capture** (see below) into the project's image folder, `.webp`.
3. **Write entry conditions** for each card from the code, following [entry-conditions.md](entry-conditions.md).
4. **Fill columns**: `image`, `path` (web path / app route), `node` (Figma node id like `1:234`), `checkedAt`, `note` (difference between this column and the others). Set `same` on the card: `true` all columns match, `false` they differ (explain in the card `note`), `null` not compared.
5. **Render and check**: `node scripts/render.mjs --data flows.json --out public/flows.html`, open it, check both views. `render.mjs` validates the schema and fails with a list of problems.
6. **Serve it**: put the HTML where the app serves static files and show it in a page (`<iframe src="/flows.html?view=canvas">`). Render on build so the page never drifts from the data. Query parameters: `view=list|canvas`, `group`, `q` (search), `diff=true`, `mode=both|<surface>`, `flow=<id>` (focus one flow on the canvas), `chrome=0` (hide toolbars).

If the project already builds its cards from other sources (markdown, several JSON files), keep that build step and make it output this schema — then call `renderHtml(data)` from `scripts/render.mjs` instead of the CLI.

## Steps — PR mode

1. Pick the flows (and optionally cards) the PR changes. Write or update them in flows.json (a PR-only file in a scratch folder is fine; it is not committed).
2. Capture the changed screens on the PR branch (After) and on the base branch (Before) with the same viewport and data.
3. Make the images, once with the base data and once with the PR data:

   ```bash
   node scripts/shot.mjs --data before.json --root <dir image paths resolve from> --out-dir shots --flows rfq --prefix before
   node scripts/shot.mjs --data after.json  --root <dir image paths resolve from> --out-dir shots --flows rfq --prefix after
   ```

   This writes `<prefix>-canvas-<flow>.png` per flow (canvas, toolbars hidden, 1600×1000 at 2×) and `<prefix>-list.png` (cards, full page). `--views canvas` for the canvas only, `--mode app` for one surface.

4. Upload and build the table with the **pr-screenshots** skill (same image-only branch convention): one row per flow, `--row "Flow · Sign in (canvas)" shots/before-canvas-auth.png shots/after-canvas-auth.png`, plus a row for the list image. A new flow has no Before: pass `-`.
5. Put the table under `## Flow` in the PR body, with one line per changed arrow or entry condition.

## Capturing screens

**Web** (Playwright, from the project):

```bash
node scripts/capture-web.mjs --url http://localhost:3000/login --out images/auth/login-web.webp --viewport 375x812
node scripts/capture-web.mjs --targets web-targets.json --base http://localhost:3000 --storage-state .auth/member.json
```

`web-targets.json`: `[{ "path": "/login", "out": "images/auth/login-web.webp", "viewport": "375x812", "waitFor": "text=Sign in" }]`. Signed-in screens: save a Playwright storage state once per account and pass `--storage-state` (per target via `storageState`). Screens that need clicks or mocked APIs: write a short Playwright script and save a PNG, then convert with `cwebp`.

**App** (cold launch per screen — the app is stopped, opened on the deep link, waited for, then captured; opening links into a running app stacks screens):

```bash
node scripts/capture-app.mjs --platform ios --app host.exp.Exponent --link "exp://localhost:8081/--{path}" --path /login --out images/auth/login-app.webp --wait 12
node scripts/capture-app.mjs --platform android --app com.example.app --link "example:/{path}" --targets app-targets.json --device emulator-5554
```

iOS uses `xcrun simctl` (booted simulator or `--device <udid>`), Android uses `adb`. Increase `--wait` (or per-target `wait`) for slow screens, WebViews or first loads. Screens behind taps: open the closest deep link, tap with your simulator tool, then `xcrun simctl io booted screenshot` / `adb exec-out screencap -p` and convert.

## Dates

```bash
node scripts/touch.mjs --data flows.json <cardId|all> [columnKey|all] [YYYY-MM-DD]
```

Projects whose cards are built from other sources keep their own touch command; the rule is the same.

## Boundary with archify

Flows with screens (user journeys, cross-platform comparisons, entry conditions per screen) → this skill. Flows without screens (state machines, API call order, data flow, module dependencies) → archify.
