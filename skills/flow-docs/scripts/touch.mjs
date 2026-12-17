#!/usr/bin/env node
import fs from "node:fs";

const USAGE =
  "usage: touch.mjs --data flows.json <cardId|all> [columnKey|all] [YYYY-MM-DD]";

function today() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function touchChecked(data, { cardId, columnKey, date }) {
  const columnKeys =
    columnKey === "all"
      ? data.meta.columns.map((column) => column.key)
      : [columnKey];
  for (const key of columnKeys) {
    if (!data.meta.columns.some((column) => column.key === key)) {
      throw new Error(`unknown column ${key}`);
    }
  }
  let touched = 0;
  for (const flow of data.flows) {
    for (const card of flow.cards) {
      if (cardId !== "all" && card.id !== cardId) {
        continue;
      }
      for (const key of columnKeys) {
        if (card[key]) {
          card[key].checkedAt = date;
          touched += 1;
        }
      }
    }
  }
  if (touched === 0) {
    throw new Error(`nothing to touch for ${cardId} ${columnKey}`);
  }
  return touched;
}

function main() {
  const argv = process.argv.slice(2);
  const dataIndex = argv.indexOf("--data");
  if (dataIndex === -1 || !argv[dataIndex + 1]) {
    throw new Error(USAGE);
  }
  const file = argv[dataIndex + 1];
  const [cardId, columnKey = "all", date = today()] = argv.filter(
    (_, index) => index !== dataIndex && index !== dataIndex + 1,
  );
  if (!cardId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(USAGE);
  }
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const touched = touchChecked(data, { cardId, columnKey, date });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`flow-docs: ${touched} column(s) checked ${date}`);
}

if (process.argv[1]?.endsWith("touch.mjs")) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
