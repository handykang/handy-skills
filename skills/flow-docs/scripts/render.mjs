#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pickFlows } from "./lib/model.mjs";
import { assertFlowDocs } from "./lib/validate.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_DIR = path.join(SCRIPT_DIR, "../template");
const BROWSER_MODULES = ["lib/model.mjs", "lib/layout.mjs"];

function toBrowserScript(source) {
  return source
    .replace(/^import[\s\S]*?from\s+["'][^"']+["'];\s*$/gm, "")
    .replace(/^export\s+/gm, "");
}

function escapeForScript(json) {
  return json.replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028");
}

export function renderHtml(data, { sourceName = "flow-docs data" } = {}) {
  assertFlowDocs(data, sourceName);
  const modules = BROWSER_MODULES.map((file) =>
    toBrowserScript(fs.readFileSync(path.join(SCRIPT_DIR, file), "utf8")),
  ).join("\n");
  const app = fs.readFileSync(path.join(TEMPLATE_DIR, "app.js"), "utf8");
  const css = fs.readFileSync(path.join(TEMPLATE_DIR, "style.css"), "utf8");
  const lang = data.meta.lang ?? "en";
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${data.meta.title.replaceAll("<", "&lt;")}</title>
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
<script>
window.__FLOW_DOCS__ = ${escapeForScript(JSON.stringify(data))};
</script>
<script>
(() => {
${modules}
${app}
})();
</script>
</body>
</html>
`;
}

function parseArgs(argv) {
  const args = { flowIds: [], cardIds: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      index += 1;
      if (argv[index] === undefined) {
        throw new Error(`${arg} needs a value`);
      }
      return argv[index];
    };
    if (arg === "--data") {
      args.data = next();
    } else if (arg === "--out") {
      args.out = next();
    } else if (arg === "--flows") {
      args.flowIds = next().split(",").filter(Boolean);
    } else if (arg === "--cards") {
      args.cardIds = next().split(",").filter(Boolean);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!args.data || !args.out) {
    throw new Error(
      "usage: render.mjs --data flows.json --out flows.html [--flows id,id] [--cards id,id]",
    );
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const full = JSON.parse(fs.readFileSync(args.data, "utf8"));
  const data = pickFlows(full, args);
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  fs.writeFileSync(args.out, renderHtml(data, { sourceName: args.data }));
  const cards = data.flows.reduce((sum, flow) => sum + flow.cards.length, 0);
  console.log(
    `flow-docs: ${data.flows.length} flows, ${cards} cards → ${args.out}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
