#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pickFlows } from "./lib/model.mjs";
import { loadPlaywright, parseFlags } from "./lib/tools.mjs";
import { renderHtml } from "./render.mjs";

const USAGE = `usage: shot.mjs --data flows.json --root <dir images resolve from> --out-dir <dir>
  [--flows id,id] [--cards id,id] [--views canvas,list] [--mode both|web|app] [--viewport 1600x1000] [--prefix after]
Writes <prefix>-canvas-<flow>.png (one per flow) and <prefix>-list.png.`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
};

function serve(root, html) {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, "http://localhost");
    if (url.pathname === "/__flow-docs__.html") {
      response.writeHead(200, { "content-type": MIME[".html"] });
      response.end(html);
      return;
    }
    const file = path.join(root, decodeURIComponent(url.pathname));
    if (
      !file.startsWith(path.resolve(root)) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, {
      "content-type":
        MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function openView(page, origin, query) {
  await page.goto(
    `${origin}/__flow-docs__.html?${new URLSearchParams(query)}`,
    { waitUntil: "networkidle" },
  );
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, {
    timeout: 20_000,
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const pending = [...document.images].map((image) => {
      image.loading = "eager";
      if (image.complete) {
        return null;
      }
      return new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    });
    await Promise.all(pending);
  });
  await page.waitForTimeout(300);
}

async function main() {
  const options = parseFlags(process.argv.slice(2), [
    "--data",
    "--root",
    "--out-dir",
    "--flows",
    "--cards",
    "--views",
    "--mode",
    "--viewport",
    "--prefix",
  ]);
  if (!options.data || !options.root || !options["out-dir"]) {
    throw new Error(USAGE);
  }
  const data = pickFlows(JSON.parse(fs.readFileSync(options.data, "utf8")), {
    flowIds: options.flows?.split(",").filter(Boolean),
    cardIds: options.cards?.split(",").filter(Boolean),
  });
  if (data.flows.length === 0) {
    throw new Error("no cards left after --flows/--cards");
  }
  const views = (options.views ?? "canvas,list").split(",");
  const [width, height] = (options.viewport ?? "1600x1000")
    .split("x")
    .map(Number);
  const prefix = options.prefix ?? "flow";
  const outDir = options["out-dir"];
  fs.mkdirSync(outDir, { recursive: true });

  const html = renderHtml(data, { sourceName: options.data });
  const server = await serve(path.resolve(options.root), html);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const written = [];
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 2,
    });
    if (views.includes("canvas")) {
      for (const flow of data.flows) {
        await openView(page, origin, {
          view: "canvas",
          chrome: "0",
          flow: flow.id,
          mode: options.mode ?? "both",
        });
        const file = path.join(outDir, `${prefix}-canvas-${flow.id}.png`);
        await page.screenshot({ path: file });
        written.push(file);
      }
    }
    if (views.includes("list")) {
      await openView(page, origin, { view: "list", chrome: "0" });
      const file = path.join(outDir, `${prefix}-list.png`);
      await page.screenshot({ path: file, fullPage: true });
      written.push(file);
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(written.join("\n"));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
