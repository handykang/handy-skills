#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  loadPlaywright,
  parseFlags,
  readTargets,
  toWebp,
} from "./lib/tools.mjs";

const USAGE = `usage:
  capture-web.mjs --url <url> --out <file.webp|png> [--viewport 375x812] [--wait-for <selector>] [--storage-state state.json] [--full-page]
  capture-web.mjs --targets targets.json [--base http://localhost:3000] [--viewport 375x812] [--storage-state state.json]
targets.json: [{ "path": "/login", "out": "images/auth/L1-web.webp", "viewport": "375x812", "waitFor": "text=로그인", "fullPage": false }]`;

function parseViewport(text) {
  const [width, height] = text.split("x").map(Number);
  if (!width || !height) {
    throw new Error(`viewport must look like 375x812, got ${text}`);
  }
  return { width, height };
}

async function captureOne(browser, target, defaults) {
  const viewport = parseViewport(target.viewport ?? defaults.viewport);
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: Number(defaults.scale),
    storageState: target.storageState ?? defaults.storageState,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const url =
    target.url ?? `${defaults.base.replace(/\/+$/, "")}${target.path}`;
  await page.goto(url, { waitUntil: "networkidle" });
  if (target.waitFor) {
    await page.locator(target.waitFor).first().waitFor({ timeout: 15_000 });
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(Number(target.settleMs ?? defaults.settle));
  const png = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "flow-docs-")),
    "shot.png",
  );
  await page.screenshot({ path: png, fullPage: Boolean(target.fullPage) });
  await context.close();
  fs.mkdirSync(path.dirname(path.resolve(target.out)), { recursive: true });
  toWebp(png, target.out);
  console.log(`web ${url} → ${target.out}`);
}

async function main() {
  const options = parseFlags(
    process.argv.slice(2),
    [
      "--url",
      "--out",
      "--targets",
      "--base",
      "--viewport",
      "--wait-for",
      "--storage-state",
      "--scale",
      "--settle",
    ],
    ["--full-page"],
  );
  const defaults = {
    base: options.base ?? "http://localhost:3000",
    viewport: options.viewport ?? "375x812",
    storageState: options["storage-state"],
    scale: options.scale ?? "1",
    settle: options.settle ?? "800",
  };
  let targets;
  if (options.targets) {
    targets = readTargets(options.targets);
  } else if (options.url && options.out) {
    targets = [
      {
        url: options.url,
        out: options.out,
        waitFor: options["wait-for"],
        fullPage: options["full-page"],
      },
    ];
  } else {
    throw new Error(USAGE);
  }
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    for (const target of targets) {
      await captureOne(browser, target, defaults);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
