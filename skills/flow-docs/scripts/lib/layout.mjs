export const NODE_SIZE = {
  phone: { width: 380, height: 560 },
  desktop: { width: 760, height: 390 },
};
export const FLOW_HEADER = 96;
const COL_GAP = 240;
const ROW_GAP = 160;
const FLOW_GAP = 200;
const BACK_LANE_DEPTH = 64;
const PARALLEL_EDGE_SPACING = 84;
const RETURN_EXIT_RATIO = 0.8;

export function isVisibleInMode(surface, mode) {
  return (
    mode === "both" ||
    surface === undefined ||
    surface === "both" ||
    surface === mode
  );
}

export function layoutCanvas(flows, mode, nodeSize) {
  const laidOut = [];
  let top = 0;
  for (const flow of flows) {
    const section = layoutFlow(flow, mode, nodeSize, top);
    laidOut.push(section);
    top += section.height + FLOW_GAP;
  }
  return {
    nodeSize,
    flows: laidOut,
    width: Math.max(nodeSize.width, ...laidOut.map((item) => item.width)),
    height: Math.max(nodeSize.height, top - FLOW_GAP),
  };
}

function layoutFlow(flow, mode, nodeSize, top) {
  const cards = flow.cards.filter((card) =>
    isVisibleInMode(card.surface, mode),
  );
  const nodes = cards.map((card, index) => {
    const { col, row } = card.position ?? { col: index, row: 0 };
    return {
      card,
      x: col * (nodeSize.width + COL_GAP),
      y: FLOW_HEADER + row * (nodeSize.height + ROW_GAP),
    };
  });
  const boxById = new Map(
    nodes.map((node) => [node.card.id, toBox(node, nodeSize)]),
  );
  const hasDrawnEdges = (flow.edges?.length ?? 0) > 0;
  const edges = hasDrawnEdges
    ? routeDrawnEdges(flow.edges, mode, boxById)
    : routeInferredEdges(cards, boxById);
  const right = Math.max(0, ...nodes.map((node) => node.x + nodeSize.width));
  const bottom = Math.max(
    FLOW_HEADER,
    ...nodes.map((node) => node.y + nodeSize.height),
  );
  return {
    flow,
    top,
    width: right,
    height: bottom + BACK_LANE_DEPTH * 2,
    hasDrawnEdges,
    nodes,
    edges,
  };
}

function toBox(node, size) {
  return {
    left: node.x,
    top: node.y,
    right: node.x + size.width,
    bottom: node.y + size.height,
  };
}

function routeDrawnEdges(edges, mode, boxById) {
  const visible = edges.filter(
    (edge) =>
      isVisibleInMode(edge.surface, mode) &&
      boxById.has(edge.from) &&
      boxById.has(edge.to),
  );
  return visible.map((edge, index) => {
    const siblings = visible.filter(
      (other) => other.from === edge.from && other.to === edge.to,
    );
    const fanOut = new Set(
      visible
        .filter((other) => other.from === edge.from)
        .map((other) => other.to),
    ).size;
    const offset =
      (siblings.indexOf(edge) - (siblings.length - 1) / 2) *
      PARALLEL_EDGE_SPACING;
    const route = routeBetween(
      boxById.get(edge.from),
      boxById.get(edge.to),
      offset,
      fanOut > 1,
    );
    return {
      key: `${edge.from}->${edge.to}:${edge.surface ?? "both"}:${index}`,
      surface: edge.surface ?? "both",
      style: route.isBackward ? "backward" : "forward",
      label: edge.label,
      path: route.path,
      labelX: route.labelX,
      labelY: route.labelY,
    };
  });
}

function routeInferredEdges(cards, boxById) {
  return cards.slice(1).map((card, index) => {
    const previous = cards[index];
    const route = routeBetween(
      boxById.get(previous.id),
      boxById.get(card.id),
      0,
      false,
    );
    return {
      key: `${previous.id}->${card.id}:inferred`,
      surface: "both",
      style: "inferred",
      path: route.path,
      labelX: route.labelX,
      labelY: route.labelY,
    };
  });
}

function routeBetween(from, to, offset, labelNearTarget) {
  if (to.left >= from.right) {
    return routeForward(from, to, offset, labelNearTarget);
  }
  if (to.left === from.left && to.top > from.bottom) {
    return routeDown(from, to, offset);
  }
  if (to.left === from.left) {
    return routeUp(from, to, offset);
  }
  if (to.bottom < from.top) {
    return routeUpLeft(from, to, offset);
  }
  return routeUnderLane(from, to, offset);
}

function centerX(box) {
  return (box.left + box.right) / 2;
}

function centerY(box) {
  return (box.top + box.bottom) / 2;
}

function routeForward(from, to, offset, labelNearTarget) {
  const startY = centerY(from) + offset;
  const endY = centerY(to) + offset;
  const bendX = from.right + COL_GAP / 2;
  return {
    path: `M ${from.right} ${startY} H ${bendX} V ${endY} H ${to.left}`,
    labelX: bendX,
    labelY: labelNearTarget ? endY : startY,
    isBackward: false,
  };
}

function routeDown(from, to, offset) {
  const x = centerX(from) + offset;
  return {
    path: `M ${x} ${from.bottom} V ${to.top}`,
    labelX: x,
    labelY: (from.bottom + to.top) / 2,
    isBackward: false,
  };
}

function routeUp(from, to, offset) {
  const x = centerX(from) + offset;
  return {
    path: `M ${x} ${from.top} V ${to.bottom}`,
    labelX: x,
    labelY: (from.top + to.bottom) / 2,
    isBackward: true,
  };
}

function routeUpLeft(from, to, offset) {
  const y = from.top + (from.bottom - from.top) * RETURN_EXIT_RATIO + offset;
  const x = centerX(to) + offset;
  return {
    path: `M ${from.left} ${y} H ${x} V ${to.bottom}`,
    labelX: (from.left + x) / 2,
    labelY: y,
    isBackward: true,
  };
}

function routeUnderLane(from, to, offset) {
  const startX = centerX(from) + offset;
  const endX = centerX(to) + offset;
  const laneY = Math.max(from.bottom, to.bottom) + BACK_LANE_DEPTH + offset;
  return {
    path: `M ${startX} ${from.bottom} V ${laneY} H ${endX} V ${to.bottom}`,
    labelX: (startX + endX) / 2,
    labelY: laneY,
    isBackward: true,
  };
}
