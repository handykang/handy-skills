const TEXT = {
  ko: {
    list: "리스트",
    canvas: "캔버스",
    group: "그룹",
    all: "전체",
    search: "검색",
    searchPlaceholder: "제목·경로",
    diffOnly: "차이만",
    webBase: "웹 기준 주소",
    appBase: "앱 기준 주소",
    cardCount: (count) => `카드 ${count}개`,
    empty: "조건에 맞는 카드가 없습니다.",
    same: "동일",
    different: "차이 있음",
    checked: "최종 확인",
    stale: " (오래됨)",
    noFigma: "대응하는 Figma 프레임 없음",
    noImage: "이미지 없음",
    noCapture: "캡처 없음",
    openFigma: "Figma 열기",
    openWeb: "웹 바로가기",
    copyApp: "앱 이동 명령 복사",
    copied: "시뮬레이터 이동 명령을 복사했습니다.",
    accessUnverified: "진입 조건 미확인",
    unverified: "미확인",
    access: {
      state: "상태",
      from: "어디서",
      task: "무엇을",
      blocked: "막히면",
    },
    fitAll: "전체 보기",
    both: "모두",
    only: (label) => `${label}만`,
    onlyBadge: (label) => `${label} 전용`,
    compare: "비교",
    unrouted: "분기 미정리",
    legendBoth: "공통",
    legendMove: "화면 이동",
    legendSurface: (label) => `${label} 분기`,
    legendInferred: "순서만(분기 미정리)",
  },
  en: {
    list: "List",
    canvas: "Canvas",
    group: "Group",
    all: "All",
    search: "Search",
    searchPlaceholder: "Title or path",
    diffOnly: "Differences only",
    webBase: "Web base URL",
    appBase: "App base URL",
    cardCount: (count) => `${count} cards`,
    empty: "No cards match.",
    same: "Same",
    different: "Different",
    checked: "Checked",
    stale: " (stale)",
    noFigma: "No matching Figma frame",
    noImage: "No image",
    noCapture: "No capture",
    openFigma: "Open Figma",
    openWeb: "Open web",
    copyApp: "Copy app link command",
    copied: "Copied the simulator command.",
    accessUnverified: "Entry not verified",
    unverified: "Not verified",
    access: {
      state: "State",
      from: "From",
      task: "Task",
      blocked: "If blocked",
    },
    fitAll: "Fit all",
    both: "All",
    only: (label) => `${label} only`,
    onlyBadge: (label) => `${label} only`,
    compare: "Compare",
    unrouted: "Not routed",
    legendBoth: "Shared",
    legendMove: "Navigation",
    legendSurface: (label) => `${label} branch`,
    legendInferred: "Order only (not routed)",
  },
};

const MIN_SCALE = 0.05;
const MAX_SCALE = 1.5;
const VIEW_PADDING = 24;
const SURFACE_TONES = ["sky", "violet", "amber", "rose", "emerald"];

const data = window.__FLOW_DOCS__;
const meta = data.meta;
const t = TEXT[meta.lang] ?? TEXT.en;
const columns = meta.columns;
const columnByKey = new Map(columns.map((column) => [column.key, column]));
const staleAfterDays = meta.staleAfterDays ?? DEFAULT_STALE_AFTER_DAYS;
const appLinkTemplate = meta.appLink ?? DEFAULT_APP_LINK;
const now = new Date();
const params = new URLSearchParams(location.search);

const state = {
  view: params.get("view") === "canvas" ? "canvas" : "list",
  group: params.get("group") ?? ALL_GROUPS,
  query: params.get("q") ?? "",
  diffOnly: params.get("diff") === "true",
  mode: params.get("mode") ?? "both",
  webBase: meta.defaults?.webBase ?? meta.webBases?.[0]?.value ?? "",
  appBase: meta.defaults?.appBase ?? "",
  chrome: params.get("chrome") !== "0",
  focusFlow: params.get("flow"),
  canvasView: { x: 24, y: 24, scale: 0.2 },
};

function surfaceTone(key) {
  const index = (meta.surfaces ?? []).indexOf(key);
  return SURFACE_TONES[index % SURFACE_TONES.length] ?? "neutral";
}

function shortLabel(key) {
  const column = columnByKey.get(key);
  return column?.short ?? column?.label ?? key;
}

function h(tag, attrs, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (value === undefined || value === null || value === false) {
      continue;
    }
    if (name.startsWith("on")) {
      element.addEventListener(name.slice(2).toLowerCase(), value);
    } else if (name === "style" && typeof value === "object") {
      Object.assign(element.style, value);
    } else {
      element.setAttribute(name, value === true ? "" : String(value));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    element.append(child instanceof Node ? child : String(child));
  }
  return element;
}

function svg(tag, attrs, ...children) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (value !== undefined && value !== null) {
      element.setAttribute(name, String(value));
    }
  }
  element.append(...children);
  return element;
}

function syncUrl() {
  const next = new URLSearchParams(location.search);
  const set = (key, value, fallback) => {
    if (value === fallback || value === "") {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
  };
  set("view", state.view, "list");
  set("group", state.group, ALL_GROUPS);
  set("q", state.query, "");
  set("diff", state.diffOnly ? "true" : "", "");
  set("mode", state.mode, "both");
  const search = next.toString();
  history.replaceState(null, "", search ? `?${search}` : location.pathname);
}

function toast(message) {
  const element = h("div", { class: "toast" }, message);
  document.body.append(element);
  setTimeout(() => element.remove(), 1800);
}

function openLightbox(src, caption) {
  const overlay = h(
    "div",
    { class: "overlay lightbox", onclick: () => overlay.remove() },
    h("img", { src, alt: caption }),
    h("p", null, caption),
  );
  document.body.append(overlay);
}

function openCardModal(card) {
  const overlay = h(
    "div",
    {
      class: "overlay modal",
      onclick: (event) => {
        if (event.target === overlay) {
          overlay.remove();
        }
      },
    },
    h("div", { class: "modal-body" }, renderCard(card)),
  );
  document.body.append(overlay);
}

function audienceChips(access, large) {
  const size = large ? "chip chip-lg" : "chip";
  if (!access) {
    return h("span", { class: `${size} chip-dashed` }, t.accessUnverified);
  }
  return access.who.map((key) => {
    const audience = meta.audiences?.[key];
    return h(
      "span",
      { class: `${size} tone-${audience?.tone ?? "neutral"}` },
      audience?.label ?? key,
    );
  });
}

function accessDetails(access) {
  return h(
    "dl",
    { class: "access" },
    ACCESS_TEXT_KEYS.map((key) => [
      h("dt", null, t.access[key]),
      h(
        "dd",
        { class: access[key] ? null : "muted" },
        access[key] ?? t.unverified,
      ),
    ]),
  );
}

function columnShortcut(column, value) {
  if (column.kind === "figma" && value.node && meta.figma) {
    return h(
      "button",
      {
        class: "btn btn-xs",
        onclick: () =>
          window.open(
            figmaNodeUrl(meta.figma, value.node),
            "_blank",
            "noopener,noreferrer",
          ),
      },
      t.openFigma,
    );
  }
  if (column.kind === "web" && value.path && state.webBase) {
    const features =
      meta.frame === "phone"
        ? "popup,width=390,height=844"
        : "popup,width=1440,height=900";
    return h(
      "button",
      {
        class: "btn btn-xs",
        onclick: () =>
          window.open(
            joinUrl(state.webBase, value.path),
            "flow-web-preview",
            features,
          ),
      },
      t.openWeb,
    );
  }
  if (column.kind === "app" && value.path) {
    return h(
      "button",
      {
        class: "btn btn-xs",
        onclick: () => {
          void navigator.clipboard.writeText(
            appLinkCommand(appLinkTemplate, state.appBase, value.path),
          );
          toast(t.copied);
        },
      },
      t.copyApp,
    );
  }
  return null;
}

function renderColumn(card, column) {
  const value = card[column.key];
  const stale = value?.checkedAt
    ? isStale(value.checkedAt, now, staleAfterDays)
    : false;
  const caption = `${card.title} · ${column.label}`;
  return h(
    "div",
    { class: "column" },
    h(
      "div",
      { class: "column-head" },
      h("span", { class: "column-label" }, column.label),
      value?.checkedAt
        ? h(
            "span",
            { class: stale ? "checked stale" : "checked" },
            `${t.checked} ${value.checkedAt}${stale ? t.stale : ""}`,
          )
        : null,
    ),
    value?.image
      ? h(
          "button",
          {
            class: `shot frame-${meta.frame}`,
            onclick: () => openLightbox(value.image, caption),
          },
          h("img", { src: value.image, alt: caption, loading: "lazy" }),
        )
      : h(
          "div",
          { class: `placeholder frame-${meta.frame}` },
          value?.text ?? (column.kind === "figma" ? t.noFigma : t.noImage),
        ),
    value ? columnShortcut(column, value) : null,
    value?.note ? h("p", { class: "column-note" }, value.note) : null,
  );
}

function renderCard(card) {
  return h(
    "article",
    { class: "card", "data-card": card.id },
    h(
      "header",
      { class: "card-head" },
      h("h3", null, card.title),
      card.same === true
        ? h("span", { class: "badge tone-emerald" }, t.same)
        : null,
      card.same === false
        ? h("span", { class: "badge tone-amber" }, t.different)
        : null,
      audienceChips(card.access, false),
      card.sub ? h("span", { class: "muted small" }, card.sub) : null,
    ),
    card.access ? accessDetails(card.access) : null,
    h(
      "div",
      { class: "columns" },
      columns.map((column) => renderColumn(card, column)),
    ),
    card.note ? h("p", { class: "card-note" }, card.note) : null,
  );
}

function renderList(flows) {
  return flows.map((flow) =>
    h(
      "section",
      { class: "flow", "data-flow": flow.id },
      h(
        "h2",
        null,
        flow.title,
        flow.subtitle ? h("span", { class: "subtitle" }, flow.subtitle) : null,
      ),
      h(
        "div",
        { class: `cards cards-${meta.frame}` },
        flow.cards.map((card) => renderCard(card)),
      ),
    ),
  );
}

function canvasNode(node, nodeSize) {
  const { card } = node;
  const keys = canvasColumns(meta, card, state.mode).filter(
    (key) => card[key] !== null,
  );
  const labeled = keys.length > 1;
  return h(
    "article",
    {
      class: "node",
      "data-card": card.id,
      style: {
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${nodeSize.width}px`,
        height: `${nodeSize.height}px`,
      },
    },
    h(
      "header",
      { class: "node-head" },
      h("span", { class: "node-code" }, nodeCode(card)),
      card.surface
        ? h(
            "span",
            { class: `node-only tone-${surfaceTone(card.surface)}` },
            t.onlyBadge(shortLabel(card.surface)),
          )
        : null,
      h("h3", null, canvasTitle(card)),
      h(
        "button",
        { class: "btn btn-sm", onclick: () => openCardModal(card) },
        t.compare,
      ),
    ),
    h(
      "div",
      { class: "node-shots" },
      keys.map((key) => {
        const value = card[key];
        const label = shortLabel(key);
        return h(
          "figure",
          null,
          labeled ? h("figcaption", null, label) : null,
          value?.image
            ? h(
                "div",
                { class: `node-frame frame-${meta.frame}` },
                h("img", {
                  src: value.image,
                  alt: `${card.title} ${label}`,
                  loading: "lazy",
                  draggable: "false",
                }),
              )
            : h(
                "div",
                { class: `node-placeholder frame-${meta.frame}` },
                value?.text ?? t.noCapture,
              ),
          value?.path ? h("p", { class: "node-path" }, value.path) : null,
        );
      }),
    ),
    h(
      "div",
      { class: "node-foot" },
      h("div", { class: "chips" }, audienceChips(card.access, true)),
      card.access?.state
        ? h(
            "p",
            { class: "node-state" },
            h("b", null, t.access.state),
            card.access.state,
          )
        : null,
    ),
  );
}

function edgeTone(edge) {
  if (edge.style === "inferred") {
    return "inferred";
  }
  return edge.surface === "both" ? "both" : surfaceTone(edge.surface);
}

const EDGE_DASH = { forward: null, backward: "14 10", inferred: "4 10" };
const EDGE_TONES = ["both", "inferred", ...SURFACE_TONES];

function canvasEdges(section) {
  const markerId = (tone) => `arrow-${section.flow.id}-${tone}`;
  const showSurface = Boolean(meta.surfaces?.length) && state.mode === "both";
  const layer = svg(
    "svg",
    { class: "edges", width: section.width, height: section.height },
    svg(
      "defs",
      null,
      ...EDGE_TONES.map((tone) =>
        svg(
          "marker",
          {
            id: markerId(tone),
            viewBox: "0 0 10 10",
            refX: 9,
            refY: 5,
            markerWidth: 7,
            markerHeight: 7,
            orient: "auto-start-reverse",
          },
          svg("path", { d: "M 0 0 L 10 5 L 0 10 z", class: `fill-${tone}` }),
        ),
      ),
    ),
    ...section.edges.map((edge) =>
      svg("path", {
        d: edge.path,
        fill: "none",
        "stroke-width": 4,
        "stroke-linejoin": "round",
        "stroke-dasharray": EDGE_DASH[edge.style],
        "marker-end": `url(#${markerId(edgeTone(edge))})`,
        class: `stroke-${edgeTone(edge)}`,
      }),
    ),
  );
  const labels = section.edges
    .filter((edge) => edge.label)
    .map((edge) =>
      h(
        "span",
        {
          class: `edge-label label-${edgeTone(edge)}`,
          style: { left: `${edge.labelX}px`, top: `${edge.labelY}px` },
        },
        showSurface && edge.surface !== "both"
          ? `${shortLabel(edge.surface)} · `
          : "",
        edge.label,
      ),
    );
  return [layer, ...labels];
}

function legendItems() {
  const line = (tone) =>
    svg(
      "svg",
      { width: 20, height: 6 },
      svg("line", {
        x1: 0,
        y1: 3,
        x2: 20,
        y2: 3,
        "stroke-width": 3,
        "stroke-dasharray": tone === "inferred" ? "2 3" : null,
        class: `stroke-${tone}`,
      }),
    );
  const items = meta.surfaces?.length
    ? [
        ["both", t.legendBoth],
        ...meta.surfaces.map((key) => [
          surfaceTone(key),
          t.legendSurface(shortLabel(key)),
        ]),
      ]
    : [["both", t.legendMove]];
  items.push(["inferred", t.legendInferred]);
  return items.map(([tone, label]) =>
    h("span", { class: "legend" }, line(tone), label),
  );
}

function renderCanvas(flows) {
  const mode = meta.surfaces?.length ? state.mode : "both";
  const layout = layoutCanvas(flows, mode, NODE_SIZE[meta.frame]);
  const stage = h("div", { class: "stage" });
  const viewport = h("div", { class: "viewport" }, stage);
  const zoomLabel = h("span", { class: "muted small" });

  const apply = () => {
    const { x, y, scale } = state.canvasView;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  };
  const clamp = (scale) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
  const fitRect = ({ left, top, width, height }) => {
    const scale = clamp(
      Math.min(
        (viewport.clientWidth - VIEW_PADDING * 2) / width,
        (viewport.clientHeight - VIEW_PADDING * 2) / height,
      ),
    );
    state.canvasView = {
      x: VIEW_PADDING - left * scale,
      y: VIEW_PADDING - top * scale,
      scale,
    };
    apply();
  };
  const fitAll = () =>
    fitRect({ left: 0, top: 0, width: layout.width, height: layout.height });
  const focus = (section) =>
    fitRect({
      left: 0,
      top: section.top,
      width: Math.max(section.width, 1),
      height: section.height,
    });
  const zoomBy = (factor) => {
    state.canvasView = {
      ...state.canvasView,
      scale: clamp(state.canvasView.scale * factor),
    };
    apply();
  };

  for (const section of layout.flows) {
    stage.append(
      h(
        "section",
        {
          class: "canvas-flow",
          "data-flow": section.flow.id,
          style: {
            top: `${section.top}px`,
            width: `${section.width}px`,
            height: `${section.height}px`,
          },
        },
        h(
          "h2",
          { style: { height: `${FLOW_HEADER}px` } },
          section.flow.title,
          section.flow.subtitle
            ? h("span", { class: "subtitle" }, section.flow.subtitle)
            : null,
          section.hasDrawnEdges
            ? null
            : h("span", { class: "unrouted" }, t.unrouted),
        ),
        canvasEdges(section),
        section.nodes.map((node) => canvasNode(node, layout.nodeSize)),
      ),
    );
  }

  let drag = null;
  viewport.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a")) {
      return;
    }
    drag = { x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener("pointermove", (event) => {
    if (!drag) {
      return;
    }
    const { x, y, scale } = state.canvasView;
    state.canvasView = {
      scale,
      x: x + event.clientX - drag.x,
      y: y + event.clientY - drag.y,
    };
    drag = { x: event.clientX, y: event.clientY };
    apply();
  });
  viewport.addEventListener("pointerup", () => {
    drag = null;
  });
  viewport.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const prev = state.canvasView;
      if (event.ctrlKey || event.metaKey) {
        const scale = clamp(prev.scale * Math.exp(-event.deltaY * 0.01));
        const ratio = scale / prev.scale;
        state.canvasView = {
          scale,
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
        };
      } else {
        state.canvasView = {
          ...prev,
          x: prev.x - event.deltaX,
          y: prev.y - event.deltaY,
        };
      }
      apply();
    },
    { passive: false },
  );

  const modeButtons = meta.surfaces?.length
    ? [
        h("span", { class: "divider" }),
        [
          ["both", t.both],
          ...meta.surfaces.map((key) => [key, t.only(shortLabel(key))]),
        ].map(([value, label]) =>
          h(
            "button",
            {
              class: state.mode === value ? "btn btn-xs active" : "btn btn-xs",
              onclick: () => {
                state.mode = value;
                render();
              },
            },
            label,
          ),
        ),
      ]
    : [];

  const toolbar = state.chrome
    ? h(
        "div",
        { class: "panel canvas-toolbar" },
        h(
          "div",
          { class: "row" },
          h("button", { class: "btn btn-xs", onclick: fitAll }, t.fitAll),
          h(
            "button",
            {
              class: "btn btn-xs",
              "aria-label": "+",
              onclick: () => zoomBy(1.25),
            },
            "+",
          ),
          h(
            "button",
            {
              class: "btn btn-xs",
              "aria-label": "-",
              onclick: () => zoomBy(0.8),
            },
            "−",
          ),
          zoomLabel,
          modeButtons,
          h("span", { class: "divider" }),
          legendItems(),
        ),
        h(
          "div",
          { class: "row" },
          layout.flows.map((section) =>
            h(
              "button",
              { class: "btn btn-ghost btn-xs", onclick: () => focus(section) },
              section.flow.title,
            ),
          ),
        ),
      )
    : null;

  requestAnimationFrame(() => {
    const target = layout.flows.find(
      (section) => section.flow.id === state.focusFlow,
    );
    if (target) {
      focus(target);
    } else {
      fitAll();
    }
    document.body.dataset.ready = "1";
  });
  return [toolbar, viewport];
}

function renderFilters(shownCount) {
  const viewButton = (value, label) =>
    h(
      "button",
      {
        class: state.view === value ? "btn btn-sm active" : "btn btn-sm",
        onclick: () => {
          state.view = value;
          render();
        },
      },
      label,
    );
  const field = (label, control) =>
    h("label", { class: "field" }, h("span", null, label), control);
  const groups = listGroups(data.flows);
  return h(
    "div",
    { class: "panel filters" },
    h(
      "div",
      { class: "row" },
      viewButton("list", t.list),
      viewButton("canvas", t.canvas),
    ),
    groups.length > 1
      ? field(
          t.group,
          h(
            "select",
            {
              onchange: (event) => {
                state.group = event.target.value;
                render();
              },
            },
            [ALL_GROUPS, ...groups].map((value) =>
              h(
                "option",
                { value, selected: value === state.group },
                value === ALL_GROUPS ? t.all : value,
              ),
            ),
          ),
        )
      : null,
    field(
      t.search,
      h("input", {
        type: "search",
        value: state.query,
        placeholder: t.searchPlaceholder,
        onchange: (event) => {
          state.query = event.target.value;
          render();
        },
      }),
    ),
    h(
      "label",
      { class: "check" },
      h("input", {
        type: "checkbox",
        checked: state.diffOnly,
        onchange: (event) => {
          state.diffOnly = event.target.checked;
          render();
        },
      }),
      t.diffOnly,
    ),
    meta.webBases?.length
      ? field(
          t.webBase,
          h(
            "select",
            {
              onchange: (event) => {
                state.webBase = event.target.value;
              },
            },
            meta.webBases.map((item) =>
              h(
                "option",
                { value: item.value, selected: item.value === state.webBase },
                item.label,
              ),
            ),
          ),
        )
      : null,
    columns.some((column) => column.kind === "app")
      ? field(
          t.appBase,
          h("input", {
            value: state.appBase,
            onchange: (event) => {
              state.appBase = event.target.value;
            },
          }),
        )
      : null,
    h("p", { class: "count muted small" }, t.cardCount(shownCount)),
  );
}

function render() {
  syncUrl();
  delete document.body.dataset.ready;
  const flows = filterFlows(data.flows, columns, {
    group: state.group,
    query: state.query,
    diffOnly: state.diffOnly,
  });
  const root = document.getElementById("app");
  let content;
  if (flows.length === 0) {
    content = h("p", { class: "muted" }, t.empty);
  } else if (state.view === "canvas") {
    content = renderCanvas(flows);
  } else {
    content = renderList(flows);
  }
  root.replaceChildren(
    ...[state.chrome ? renderFilters(countCards(flows)) : null, content]
      .flat()
      .filter(Boolean),
  );
  root.className = state.view === "canvas" ? "view-canvas" : "view-list";
  if (state.view !== "canvas") {
    document.body.dataset.ready = "1";
  }
}

document.title = meta.title;
render();
