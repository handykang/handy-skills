# flows.json schema

`render.mjs` and `shot.mjs` validate this and fail with a list of problems. Unknown fields are errors, so typos do not silently disappear.

## `meta`

| Field            | Required                     | Meaning                                                                                                                                                                                                                                                                   |
| ---------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`          | yes                          | Page title                                                                                                                                                                                                                                                                |
| `lang`           | no                           | UI language: `ko` or `en` (default `en`)                                                                                                                                                                                                                                  |
| `frame`          | yes                          | `phone` (tall screenshots, 380×560 canvas nodes) or `desktop` (16:9, 760×390 nodes)                                                                                                                                                                                       |
| `columns`        | yes                          | Ordered columns: `{ key, label, short?, kind }`. `kind`: `figma` (shortcut opens the node), `web` (opens `webBase + path`), `app` (copies the deep-link command), `image` (image only). `short` is used on the canvas and arrow labels. Keys must not be card field names |
| `surfaces`       | no                           | Column keys that are separate surfaces of the same product (e.g. `["web", "app"]`). Enables per-surface arrows, surface-only cards and the canvas "only" toggle. Without it the canvas shows `thumbnails`                                                                 |
| `thumbnails`     | no                           | Column keys shown in canvas nodes when `surfaces` is not set (default: all columns)                                                                                                                                                                                       |
| `figma`          | when a `figma` column exists | `{ fileKey, fileName }`                                                                                                                                                                                                                                                   |
| `webBases`       | no                           | `[{ label, value }]` choices for the web shortcut base URL                                                                                                                                                                                                                |
| `defaults`       | no                           | `{ webBase, appBase }`                                                                                                                                                                                                                                                    |
| `appLink`        | no                           | Command template for the app shortcut. `{base}` and `{path}` are replaced. Default `xcrun simctl openurl booted "{base}{path}"`. Expo Go: `xcrun simctl openurl booted "{base}/--{path}"`                                                                                 |
| `audiences`      | when cards use `access`      | `{ key: { label, tone? } }`. `tone`: `neutral`, `sky`, `violet`, `emerald`, `amber`, `rose`                                                                                                                                                                               |
| `staleAfterDays` | no                           | Days before a `checkedAt` turns red (default 30)                                                                                                                                                                                                                          |

## `flows[]`

| Field      | Required | Meaning                                                                                          |
| ---------- | -------- | ------------------------------------------------------------------------------------------------ |
| `id`       | yes      | Unique id (used by `?flow=` and `--flows`)                                                       |
| `title`    | yes      | Shown as the section heading                                                                     |
| `subtitle` | no       | One line under/after the title                                                                   |
| `group`    | no       | Groups for the group filter                                                                      |
| `cards`    | yes      | Screens, in reading order                                                                        |
| `edges`    | no       | Arrows. Without edges the canvas draws grey dotted "order only" arrows between consecutive cards |

## `cards[]`

| Field          | Required | Meaning                                                              |
| -------------- | -------- | -------------------------------------------------------------------- |
| `id`           | yes      | Unique within the flow                                               |
| `title`        | yes      | A leading `1. ` is dropped on the canvas                             |
| `code`         | no       | Short code on the canvas badge (default `id`)                        |
| `sub`          | no       | One line next to the title                                           |
| `note`         | no       | Difference between columns, or anything a reviewer must know         |
| `keywords`     | no       | Extra text for search                                                |
| `same`         | no       | `true` columns match, `false` they differ, `null` not compared       |
| `surface`      | no       | This screen exists on one surface only (one of `meta.surfaces`)      |
| `position`     | no       | `{ col, row }` grid cell on the canvas (default: next column, row 0) |
| `access`       | no       | Entry conditions, below                                              |
| `<column key>` | no       | Column value, below, or `null` when the column does not apply        |

### Column value

| Field       | Meaning                                                               |
| ----------- | --------------------------------------------------------------------- |
| `image`     | Image URL or path, as the page will load it                           |
| `checkedAt` | `YYYY-MM-DD` the image was last captured / compared                   |
| `path`      | Web path or app route for the shortcut                                |
| `node`      | Figma node id (`1:234`)                                               |
| `note`      | Note for this column only                                             |
| `text`      | Text shown instead of an image ("Not on web", "Needs a real payment") |

### `access`

| Field     | Meaning                                               |
| --------- | ----------------------------------------------------- |
| `who`     | Required. Keys of `meta.audiences`                    |
| `state`   | Account/data state needed to see the screen           |
| `from`    | Where users come from (button, menu, push, deep link) |
| `task`    | What users do on this screen                          |
| `blocked` | What happens when the conditions are not met          |

How to find and write each one: [entry-conditions.md](entry-conditions.md).

## `edges[]`

| Field        | Meaning                                    |
| ------------ | ------------------------------------------ |
| `from`, `to` | Card ids in the same flow                  |
| `label`      | The action, e.g. `"Sign in"` button text   |
| `surface`    | `both` (default) or one of `meta.surfaces` |

Arrows to the right are solid. Arrows going back (up or left) are dashed and routed under the cards. Several arrows between the same two cards are spread apart.
