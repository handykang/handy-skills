import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

export function loadPlaywright() {
  const require = createRequire(path.join(process.cwd(), "package.json"));
  for (const name of ["@playwright/test", "playwright"]) {
    try {
      return require(name);
    } catch {
      continue;
    }
  }
  throw new Error(
    "Playwright not found. Run from a project that has @playwright/test or playwright installed.",
  );
}

export function hasCommand(name) {
  return spawnSync("which", [name], { stdio: "ignore" }).status === 0;
}

export function toWebp(pngPath, outPath, quality = 85) {
  if (!outPath.endsWith(".webp")) {
    if (pngPath !== outPath) {
      fs.copyFileSync(pngPath, outPath);
    }
    return outPath;
  }
  if (!hasCommand("cwebp")) {
    throw new Error(
      "cwebp not found (brew install webp / apt install webp), or pass an --out ending in .png",
    );
  }
  execFileSync(
    "cwebp",
    [
      "-quiet",
      "-q",
      String(quality),
      "-m",
      "6",
      "-sharp_yuv",
      pngPath,
      "-o",
      outPath,
    ],
    { stdio: "inherit" },
  );
  return outPath;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function readTargets(file) {
  const targets = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(targets)) {
    throw new Error(`${file}: expected an array of targets`);
  }
  return targets;
}

export function parseFlags(argv, valueFlags, booleanFlags = []) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (booleanFlags.includes(arg)) {
      options[arg.slice(2)] = true;
    } else if (valueFlags.includes(arg)) {
      index += 1;
      if (argv[index] === undefined) {
        throw new Error(`${arg} needs a value`);
      }
      options[arg.slice(2)] = argv[index];
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}
