import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { layoutCanvas, NODE_SIZE } from "./lib/layout.mjs";
import {
  canvasColumns,
  daysSince,
  filterFlows,
  isStale,
  pickFlows,
} from "./lib/model.mjs";
import { validateFlowDocs } from "./lib/validate.mjs";
import { renderHtml } from "./render.mjs";
import { touchChecked } from "./touch.mjs";

const EXAMPLE = path.join(import.meta.dirname, "../examples/flows.json");

function example() {
  return JSON.parse(fs.readFileSync(EXAMPLE, "utf8"));
}

test("example data passes validation", () => {
  assert.deepEqual(validateFlowDocs(example()), []);
});

test("validation reports unknown audiences, edges and fields", () => {
  const data = example();
  const flow = data.flows[0];
  flow.cards[0].access = { who: ["admin"] };
  flow.cards[0].web.image2 = "x.webp";
  flow.edges.push({ from: flow.cards[0].id, to: "missing" });
  const errors = validateFlowDocs(data);
  assert.ok(
    errors.some((error) => error.includes("admin is not in meta.audiences")),
  );
  assert.ok(errors.some((error) => error.includes("image2: unknown field")));
  assert.ok(errors.some((error) => error.includes("not in this flow")));
});

test("filterFlows keeps differing cards and matches paths", () => {
  const data = example();
  const diff = filterFlows(data.flows, data.meta.columns, {
    group: "all",
    query: "",
    diffOnly: true,
  });
  assert.ok(
    diff.every((flow) => flow.cards.every((card) => card.same === false)),
  );
  const byPath = filterFlows(data.flows, data.meta.columns, {
    group: "all",
    query: "/signup/verify",
    diffOnly: false,
  });
  assert.deepEqual(
    byPath.flatMap((flow) => flow.cards.map((card) => card.id)),
    ["verify"],
  );
});

test("pickFlows drops edges whose cards were dropped", () => {
  const data = pickFlows(example(), { cardIds: ["login", "home"] });
  const edges = data.flows.flatMap((flow) => flow.edges ?? []);
  assert.ok(edges.every((edge) => ["login", "home"].includes(edge.from)));
  assert.ok(edges.every((edge) => ["login", "home"].includes(edge.to)));
});

test("layout places cards on the grid and routes a branch per surface", () => {
  const data = example();
  const both = layoutCanvas(data.flows, "both", NODE_SIZE.phone);
  const appOnly = layoutCanvas(data.flows, "app", NODE_SIZE.phone);
  const surfaces = (layout) =>
    layout.flows[0].edges.map((edge) => edge.surface);
  assert.ok(surfaces(both).includes("web"));
  assert.ok(!surfaces(appOnly).includes("web"));
  const login = both.flows[0].nodes.find((node) => node.card.id === "login");
  assert.equal(login.x, 0);
});

test("canvasColumns follows surfaces and mode", () => {
  const { meta } = example();
  assert.deepEqual(canvasColumns(meta, {}, "both"), ["web", "app"]);
  assert.deepEqual(canvasColumns(meta, {}, "app"), ["app"]);
  assert.deepEqual(canvasColumns(meta, { surface: "web" }, "app"), ["web"]);
  assert.deepEqual(
    canvasColumns(
      { ...meta, surfaces: undefined, thumbnails: ["figma"] },
      {},
      "both",
    ),
    ["figma"],
  );
});

test("stale dates are counted in whole days", () => {
  const now = new Date(2026, 11, 17);
  assert.equal(daysSince("2026-12-10", now), 7);
  assert.equal(isStale("2026-11-16", now, 30), true);
  assert.equal(isStale("2026-11-17", now, 30), false);
  assert.equal(daysSince("not a date", now), null);
});

test("touchChecked updates only existing columns", () => {
  const data = example();
  const touched = touchChecked(data, {
    cardId: "login",
    columnKey: "all",
    date: "2026-12-17",
  });
  const login = data.flows[0].cards.find((card) => card.id === "login");
  assert.equal(login.web.checkedAt, "2026-12-17");
  assert.equal(
    touched,
    ["figma", "web", "app"].filter((key) => login[key]).length,
  );
  assert.throws(() =>
    touchChecked(data, {
      cardId: "login",
      columnKey: "tv",
      date: "2026-12-17",
    }),
  );
});

test("renderHtml inlines data safely", () => {
  const data = example();
  data.flows[0].cards[0].note = "</script><b>x</b>";
  const html = renderHtml(data);
  assert.ok(!html.includes("</script><b>"));
  assert.ok(html.includes("window.__FLOW_DOCS__"));
  assert.ok(!/^\s*(import|export)\s/m.test(html));
});
