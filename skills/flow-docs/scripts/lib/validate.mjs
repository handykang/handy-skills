import { ACCESS_TEXT_KEYS, COLUMN_KINDS, FRAMES, TONES } from "./model.mjs";

const CARD_KEYS = new Set([
  "id",
  "code",
  "title",
  "sub",
  "note",
  "keywords",
  "same",
  "surface",
  "position",
  "access",
]);
const COLUMN_FIELDS = new Set([
  "image",
  "checkedAt",
  "path",
  "node",
  "note",
  "text",
]);
const ACCESS_KEYS = new Set(["who", ...ACCESS_TEXT_KEYS]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateMeta(meta, errors) {
  if (!isPlainObject(meta)) {
    errors.push("meta: must be an object");
    return;
  }
  if (typeof meta.title !== "string") {
    errors.push("meta.title: string required");
  }
  if (!FRAMES.includes(meta.frame)) {
    errors.push(`meta.frame: one of ${FRAMES.join(", ")}`);
  }
  if (!Array.isArray(meta.columns) || meta.columns.length === 0) {
    errors.push("meta.columns: at least one column required");
    return;
  }
  const keys = new Set();
  for (const column of meta.columns) {
    if (typeof column.key !== "string" || CARD_KEYS.has(column.key)) {
      errors.push(`meta.columns: reserved or invalid key ${column.key}`);
    }
    if (keys.has(column.key)) {
      errors.push(`meta.columns: duplicate key ${column.key}`);
    }
    keys.add(column.key);
    if (!COLUMN_KINDS.includes(column.kind)) {
      errors.push(
        `meta.columns.${column.key}.kind: one of ${COLUMN_KINDS.join(", ")}`,
      );
    }
    if (typeof column.label !== "string") {
      errors.push(`meta.columns.${column.key}.label: string required`);
    }
  }
  for (const listKey of ["surfaces", "thumbnails"]) {
    for (const key of meta[listKey] ?? []) {
      if (!keys.has(key)) {
        errors.push(`meta.${listKey}: unknown column ${key}`);
      }
    }
  }
  if (meta.columns.some((column) => column.kind === "figma") && !meta.figma) {
    errors.push(
      "meta.figma: fileKey and fileName required when a figma column exists",
    );
  }
  for (const [key, audience] of Object.entries(meta.audiences ?? {})) {
    if (typeof audience.label !== "string") {
      errors.push(`meta.audiences.${key}.label: string required`);
    }
    if (audience.tone !== undefined && !TONES.includes(audience.tone)) {
      errors.push(`meta.audiences.${key}.tone: one of ${TONES.join(", ")}`);
    }
  }
}

function validateColumn(where, column, errors) {
  if (column === null || column === undefined) {
    return;
  }
  if (!isPlainObject(column)) {
    errors.push(`${where}: must be an object or null`);
    return;
  }
  for (const field of Object.keys(column)) {
    if (!COLUMN_FIELDS.has(field)) {
      errors.push(`${where}.${field}: unknown field`);
    }
  }
  if (column.checkedAt !== undefined && !DATE_PATTERN.test(column.checkedAt)) {
    errors.push(`${where}.checkedAt: must be YYYY-MM-DD`);
  }
}

function validateAccess(where, access, audiences, errors) {
  if (access === undefined) {
    return;
  }
  if (!isPlainObject(access)) {
    errors.push(`${where}: must be an object`);
    return;
  }
  for (const field of Object.keys(access)) {
    if (!ACCESS_KEYS.has(field)) {
      errors.push(`${where}.${field}: unknown field`);
    }
  }
  if (!Array.isArray(access.who) || access.who.length === 0) {
    errors.push(`${where}.who: at least one audience required`);
    return;
  }
  for (const who of access.who) {
    if (!(who in audiences)) {
      errors.push(`${where}.who: ${who} is not in meta.audiences`);
    }
  }
}

function validateCard(where, card, meta, errors) {
  const columnKeys = new Set(meta.columns.map((column) => column.key));
  if (typeof card.id !== "string" || typeof card.title !== "string") {
    errors.push(`${where}: id and title required`);
  }
  for (const field of Object.keys(card)) {
    if (!CARD_KEYS.has(field) && !columnKeys.has(field)) {
      errors.push(`${where}.${field}: unknown field`);
    }
  }
  for (const key of columnKeys) {
    validateColumn(`${where}.${key}`, card[key], errors);
  }
  if (card.same !== undefined && ![true, false, null].includes(card.same)) {
    errors.push(`${where}.same: true, false or null`);
  }
  if (card.surface !== undefined && !meta.surfaces?.includes(card.surface)) {
    errors.push(`${where}.surface: ${card.surface} is not in meta.surfaces`);
  }
  if (
    card.position !== undefined &&
    !(
      Number.isInteger(card.position.col) && Number.isInteger(card.position.row)
    )
  ) {
    errors.push(`${where}.position: integer {col, row} required`);
  }
  validateAccess(`${where}.access`, card.access, meta.audiences ?? {}, errors);
}

function validateFlow(flow, meta, errors) {
  const where = `flows.${flow.id}`;
  if (typeof flow.id !== "string" || typeof flow.title !== "string") {
    errors.push(`${where}: id and title required`);
  }
  if (!Array.isArray(flow.cards)) {
    errors.push(`${where}.cards: array required`);
    return;
  }
  const ids = new Set();
  for (const card of flow.cards) {
    if (ids.has(card.id)) {
      errors.push(`${where}: duplicate card id ${card.id}`);
    }
    ids.add(card.id);
    validateCard(`${where}.${card.id}`, card, meta, errors);
  }
  const surfaces = new Set(["both", ...(meta.surfaces ?? [])]);
  for (const edge of flow.edges ?? []) {
    const name = `${where} ${edge.from}→${edge.to}`;
    if (!ids.has(edge.from) || !ids.has(edge.to)) {
      errors.push(`${name}: points to a card that is not in this flow`);
    }
    if (edge.surface !== undefined && !surfaces.has(edge.surface)) {
      errors.push(
        `${name}: surface must be one of ${[...surfaces].join(", ")}`,
      );
    }
  }
}

export function validateFlowDocs(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    return ["top level must be an object"];
  }
  validateMeta(data.meta, errors);
  if (!Array.isArray(data.flows)) {
    errors.push("flows: array required");
  }
  if (errors.length > 0) {
    return errors;
  }
  const flowIds = new Set();
  for (const flow of data.flows) {
    if (flowIds.has(flow.id)) {
      errors.push(`flows: duplicate flow id ${flow.id}`);
    }
    flowIds.add(flow.id);
    validateFlow(flow, data.meta, errors);
  }
  return errors;
}

export function assertFlowDocs(data, sourceName) {
  const errors = validateFlowDocs(data);
  if (errors.length > 0) {
    throw new Error(
      `${sourceName}: ${errors.length} flow-docs schema error(s)\n- ${errors.slice(0, 30).join("\n- ")}`,
    );
  }
}
