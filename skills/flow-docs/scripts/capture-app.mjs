#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  hasCommand,
  parseFlags,
  readTargets,
  sleep,
  toWebp,
} from "./lib/tools.mjs";

const USAGE = `usage:
  capture-app.mjs --platform ios|android --app <bundle id | package> --link <template> --path /login --out images/auth/L1-app.webp [--device booted] [--wait 12]
  capture-app.mjs --platform ios|android --app <id> --link <template> --targets targets.json [--device booted] [--wait 12]
--link is the deep link template; {path} is replaced with the path as given (leading slash kept):
  "exp://localhost:8081/--{path}" (Expo Go), "myapp:/{path}" (custom scheme)
targets.json: [{ "path": "/login", "out": "images/auth/L1-app.webp", "wait": 15 }]`;

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    stdio: ["ignore", "pipe", "inherit"],
    ...options,
  });
}

const PLATFORMS = {
  ios: {
    tool: "xcrun",
    stop: (device, app) => {
      try {
        run("xcrun", ["simctl", "terminate", device, app]);
      } catch {
        return;
      }
    },
    open: (device, url) => run("xcrun", ["simctl", "openurl", device, url]),
    screenshot: (device, png) =>
      run("xcrun", ["simctl", "io", device, "screenshot", png]),
  },
  android: {
    tool: "adb",
    stop: (device, app) =>
      run("adb", [...serial(device), "shell", "am", "force-stop", app]),
    open: (device, url) =>
      run("adb", [
        ...serial(device),
        "shell",
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        `'${url}'`,
      ]),
    screenshot: (device, png) =>
      fs.writeFileSync(
        png,
        run("adb", [...serial(device), "exec-out", "screencap", "-p"]),
      ),
  },
};

function serial(device) {
  return device && device !== "booted" ? ["-s", device] : [];
}

async function captureOne(platform, target, options) {
  const url = options.link.replaceAll("{path}", target.path);
  platform.stop(options.device, options.app);
  await sleep(1000);
  platform.open(options.device, url);
  await sleep(Number(target.wait ?? options.wait) * 1000);
  const png = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "flow-docs-")),
    "shot.png",
  );
  platform.screenshot(options.device, png);
  fs.mkdirSync(path.dirname(path.resolve(target.out)), { recursive: true });
  toWebp(png, target.out);
  console.log(`app ${url} → ${target.out}`);
}

async function main() {
  const options = parseFlags(process.argv.slice(2), [
    "--platform",
    "--app",
    "--link",
    "--path",
    "--out",
    "--targets",
    "--device",
    "--wait",
  ]);
  const platform = PLATFORMS[options.platform];
  if (!platform || !options.app || !options.link) {
    throw new Error(USAGE);
  }
  if (!hasCommand(platform.tool)) {
    throw new Error(`${platform.tool} not found`);
  }
  const settings = {
    ...options,
    device: options.device ?? "booted",
    wait: options.wait ?? "12",
  };
  let targets;
  if (options.targets) {
    targets = readTargets(options.targets);
  } else if (options.path && options.out) {
    targets = [{ path: options.path, out: options.out }];
  } else {
    throw new Error(USAGE);
  }
  for (const target of targets) {
    await captureOne(platform, target, settings);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
