export const ALL_GROUPS = "all";
export const DEFAULT_STALE_AFTER_DAYS = 30;
export const ACCESS_TEXT_KEYS = ["state", "from", "task", "blocked"];
export const COLUMN_KINDS = ["figma", "web", "app", "image"];
export const FRAMES = ["phone", "desktop"];
export const TONES = ["neutral", "sky", "violet", "emerald", "amber", "rose"];
export const DEFAULT_APP_LINK = 'xcrun simctl openurl booted "{base}{path}"';

const MS_PER_DAY = 86_400_000;

export function daysSince(dateText, now) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText ?? "");
  if (!match) {
    return null;
  }
  const then = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today.getTime() - then.getTime()) / MS_PER_DAY);
}

export function isStale(dateText, now, thresholdDays) {
  const elapsed = daysSince(dateText, now);
  return elapsed !== null && elapsed > thresholdDays;
}

export function figmaNodeUrl(figma, node) {
  return `https://www.figma.com/design/${figma.fileKey}/${encodeURIComponent(figma.fileName ?? "")}?node-id=${node.replace(":", "-")}`;
}

export function joinUrl(base, path) {
  return `${base.replace(/\/+$/, "")}${path}`;
}

export function appLinkCommand(template, base, path) {
  return template
    .replaceAll("{base}", base.replace(/\/+$/, ""))
    .replaceAll("{path}", path);
}

export function nodeCode(card) {
  return card.code ?? card.id;
}

export function canvasTitle(card) {
  return card.title.replace(/^\d+\.\s*/, "");
}

function matchesQuery(card, columns, needle) {
  if (!needle) {
    return true;
  }
  const haystack = [
    card.title,
    card.sub,
    card.keywords,
    ...columns.map((column) => card[column.key]?.path),
    card.access?.state,
    card.access?.from,
    card.access?.task,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

export function filterFlows(flows, columns, { group, query, diffOnly }) {
  const needle = (query ?? "").trim().toLowerCase();
  return flows
    .filter((flow) => group === ALL_GROUPS || flow.group === group)
    .map((flow) => ({
      ...flow,
      cards: flow.cards.filter(
        (card) =>
          (!diffOnly || card.same === false) &&
          matchesQuery(card, columns, needle),
      ),
    }))
    .filter((flow) => flow.cards.length > 0);
}

export function pickFlows(data, { flowIds, cardIds }) {
  const flowSet = flowIds?.length ? new Set(flowIds) : null;
  const cardSet = cardIds?.length ? new Set(cardIds) : null;
  const flows = data.flows
    .filter((flow) => !flowSet || flowSet.has(flow.id))
    .map((flow) => {
      if (!cardSet) {
        return flow;
      }
      const cards = flow.cards.filter((card) => cardSet.has(card.id));
      const kept = new Set(cards.map((card) => card.id));
      return {
        ...flow,
        cards,
        edges: flow.edges?.filter(
          (edge) => kept.has(edge.from) && kept.has(edge.to),
        ),
      };
    })
    .filter((flow) => flow.cards.length > 0);
  return { ...data, flows };
}

export function listGroups(flows) {
  return [...new Set(flows.map((flow) => flow.group).filter(Boolean))];
}

export function countCards(flows) {
  return flows.reduce((sum, flow) => sum + flow.cards.length, 0);
}

export function canvasColumns(meta, card, mode) {
  if (meta.surfaces?.length) {
    if (card.surface) {
      return [card.surface];
    }
    return mode === "both" ? meta.surfaces : [mode];
  }
  return meta.thumbnails ?? meta.columns.map((column) => column.key);
}
