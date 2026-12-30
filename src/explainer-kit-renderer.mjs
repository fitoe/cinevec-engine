/**
 * @cinevec/engine v49.0 — Pure-Vector Science & Explainer Visual Kit (`explainer-kit-renderer.mjs`)
 *
 * Modular, 100% pure-vector, zero-blur (`0 feGaussianBlur`), deterministic 24fps explainer primitives:
 *   1. `renderDiagramOverlaySvg`    — Auto-layout flowcharts & architecture diagrams + 24fps glowing signal pulses
 *   2. `renderTimelineOverlaySvg`   — Horizontal scrolling milestone timeline with active node spotlight
 *   3. `renderCalloutsOverlaySvg`   — Animated leader-line callout pointers (`target -> elbow -> label pill`)
 *   4. `renderKpiCountersOverlaySvg`— Rolling kinetic KPI number counters with trend arrows & progress bars
 *   5. `renderZoomLoupeOverlaySvg`  — Macro-to-micro magnifying lens cutaway with tangent projection rays
 *   6. `renderScienceSimOverlaySvg` — 24fps deterministic physics simulations (`wave_interference`, `orbital_gravity`, `particle_thermal`, `network_spread`)
 *   7. `renderCompareSplitSvg` / `renderKeyTakeawaySvg` — Explainer shot grammars (`COMPARE_SPLIT`, `KEY_TAKEAWAY`)
 */

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const easeOutCubic = (u) => {
  const x = clamp01(u);
  return 1 - Math.pow(1 - x, 3);
};
const escXml = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const THEMES = {
  cinema_dark: {
    bg: "#0a1120", bgOp: 0.86, border: "#38bdf8", text: "#f1f5f9", sub: "#94a3b8",
    nodeBg: "#132038", accent: "#38bdf8", hi: "#fbbf24", good: "#34d399", bad: "#fb7185",
  },
  warm_paper: {
    bg: "#fbf5e8", bgOp: 0.94, border: "#b88a44", text: "#2b1b14", sub: "#6e5544",
    nodeBg: "#f3e8d2", accent: "#c43c2b", hi: "#d97706", good: "#2d7a4f", bad: "#b91c1c",
  },
  cyber_science: {
    bg: "#060e1a", bgOp: 0.90, border: "#2ef2a8", text: "#e2fff6", sub: "#7dd3c0",
    nodeBg: "#0b2224", accent: "#2ef2a8", hi: "#facc15", good: "#22d3ee", bad: "#f43f5e",
  },
};

function pickTheme(k) {
  return THEMES[k] || THEMES.cinema_dark;
}

/**
 * 1. Auto-Layout Flowchart & Architecture Diagram with 24fps Glowing Signal Pulses (`shot.diagram`)
 */
export function renderDiagramOverlaySvg(spec, localT = 0, dur = 3.0, shotId = "dg") {
  if (!spec || !Array.isArray(spec.nodes) || spec.nodes.length === 0) return "";
  const th = pickTheme(spec.theme);
  const box = spec.box || {};
  const bx = Number.isFinite(Number(box.x)) ? Number(box.x) : 110;
  const by = Number.isFinite(Number(box.y)) ? Number(box.y) : 95;
  const bw = Math.max(300, Number.isFinite(Number(box.w)) ? Number(box.w) : 1060);
  const bh = Math.max(180, Number.isFinite(Number(box.h)) ? Number(box.h) : 500);
  const dir = String(spec.direction || "LR").toUpperCase();
  const isLR = dir !== "TB";
  const nodes = spec.nodes;
  const edges = Array.isArray(spec.edges) ? spec.edges : [];

  // Deterministic topological BFS rank assignment (zero overlapping nodes!)
  const inDeg = new Map(nodes.map((n) => [n.id, 0]));
  const adj = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (adj.has(e.from) && inDeg.has(e.to)) {
      adj.get(e.from).push(e.to);
      inDeg.set(e.to, inDeg.get(e.to) + 1);
    }
  }
  const rank = new Map();
  const queue = [];
  for (const n of nodes) {
    if (inDeg.get(n.id) === 0) {
      rank.set(n.id, 0);
      queue.push(n.id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift();
    const r = rank.get(cur) || 0;
    for (const nxt of adj.get(cur) || []) {
      const nextR = Math.max(rank.get(nxt) ?? 0, r + 1);
      rank.set(nxt, nextR);
      inDeg.set(nxt, inDeg.get(nxt) - 1);
      if (inDeg.get(nxt) <= 0) queue.push(nxt);
    }
  }
  for (const n of nodes) {
    if (!rank.has(n.id)) rank.set(n.id, 0);
  }

  const layers = new Map();
  for (const n of nodes) {
    const r = rank.get(n.id);
    if (!layers.has(r)) layers.set(r, []);
    layers.get(r).push(n);
  }
  const layerKeys = [...layers.keys()].sort((a, b) => a - b);
  const numLayers = Math.max(1, layerKeys.length);
  const maxPerLayer = Math.max(...layerKeys.map((k) => layers.get(k).length));

  const topPad = spec.title ? 66 : 34;
  const padX = 48;
  const innerW = bw - padX * 2;
  const innerH = bh - topPad - 34;
  const nodeW = Math.min(200, Math.max(115, isLR ? (innerW / numLayers) * 0.64 : (innerW / maxPerLayer) * 0.72));
  const nodeH = Math.min(82, Math.max(54, isLR ? (innerH / maxPerLayer) * 0.62 : (innerH / numLayers) * 0.56));

  const pos = new Map();
  layerKeys.forEach((lk, li) => {
    const arr = layers.get(lk);
    arr.forEach((n, ni) => {
      const cx = isLR
        ? padX + ((li + 0.5) / numLayers) * innerW
        : padX + ((ni + 0.5) / arr.length) * innerW;
      const cy = isLR
        ? topPad + ((ni + 0.5) / arr.length) * innerH
        : topPad + ((li + 0.5) / numLayers) * innerH;
      pos.set(n.id, { cx, cy, n, layerIdx: li });
    });
  });

  const safeDur = Math.max(0.5, Number(dur || 3.0));
  const activeLayer = Math.min(numLayers - 1, Math.floor((Math.max(0, localT) / safeDur) * numLayers));
  const uid = `dg_${String(shotId).replace(/[^a-zA-Z0-9_]/g, "")}`;

  // Edges + 24fps glowing signal pulses traveling along cubic Bézier paths
  const edgeParts = edges.map((e, ei) => {
    const a = pos.get(e.from);
    const b = pos.get(e.to);
    if (!a || !b) return "";
    const x1 = isLR ? a.cx + nodeW * 0.5 : a.cx;
    const y1 = isLR ? a.cy : a.cy + nodeH * 0.5;
    const x2 = isLR ? b.cx - nodeW * 0.5 - 6 : b.cx;
    const y2 = isLR ? b.cy : b.cy - nodeH * 0.5 - 6;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const c1x = isLR ? mx : x1, c1y = isLR ? y1 : my;
    const c2x = isLR ? mx : x2, c2y = isLR ? y2 : my;

    // Evaluate point on cubic Bézier at pulse parameter p in [0..1]
    const p = (localT * 0.95 + ei * 0.23) % 1;
    const inv = 1 - p;
    const px = inv * inv * inv * x1 + 3 * inv * inv * p * c1x + 3 * inv * p * p * c2x + p * p * p * x2;
    const py = inv * inv * inv * y1 + 3 * inv * inv * p * c1y + 3 * inv * p * p * c2y + p * p * p * y2;
    const edgeCol = e.color || th.accent;
    const labelSvg = e.label
      ? `<text x="${mx.toFixed(1)}" y="${(my - 8).toFixed(1)}" text-anchor="middle" fill="${th.sub}" font-family="Microsoft YaHei, sans-serif" font-size="12">${escXml(e.label)}</text>`
      : "";
    return `<g>
      <path d="M ${x1.toFixed(1)},${y1.toFixed(1)} C ${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${edgeCol}" stroke-opacity="0.55" stroke-width="2.4" marker-end="url(#${uid}_arr)"/>
      <circle data-signal-pulse="1" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.2" fill="${th.hi}"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.4" fill="#ffffff"/>
      ${labelSvg}
    </g>`;
  }).join("");

  const nodeParts = [...pos.values()].map(({ cx, cy, n, layerIdx }) => {
    const enterU = easeOutCubic(clamp01((localT - layerIdx * 0.14) / 0.35));
    const isActive = layerIdx === activeLayer || Boolean(n.highlight);
    const strokeCol = n.color || (isActive ? th.hi : th.border);
    const nx = cx - nodeW * 0.5;
    const ny = cy - nodeH * 0.5;
    return `<g opacity="${enterU.toFixed(3)}" transform="translate(0, ${((1 - enterU) * 12).toFixed(1)})">
      <rect x="${nx.toFixed(1)}" y="${ny.toFixed(1)}" width="${nodeW.toFixed(1)}" height="${nodeH.toFixed(1)}" rx="12" fill="${th.nodeBg}" stroke="${strokeCol}" stroke-width="${isActive ? 2.8 : 1.7}"/>
      <text x="${cx.toFixed(1)}" y="${(cy + (n.sub ? -4 : 5)).toFixed(1)}" text-anchor="middle" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="15" font-weight="700">${escXml(n.label || n.id)}</text>
      ${n.sub ? `<text x="${cx.toFixed(1)}" y="${(cy + 16).toFixed(1)}" text-anchor="middle" fill="${th.sub}" font-family="Microsoft YaHei, sans-serif" font-size="12">${escXml(n.sub)}</text>` : ""}
    </g>`;
  }).join("");

  const cardSvg = spec.card !== false
    ? `<rect x="0" y="0" width="${bw}" height="${bh}" rx="18" fill="${th.bg}" fill-opacity="${th.bgOp}" stroke="${th.border}" stroke-opacity="0.38" stroke-width="2"/>`
    : "";
  const titleSvg = spec.title
    ? `<text x="28" y="38" fill="${th.accent}" font-family="Microsoft YaHei, sans-serif" font-size="20" font-weight="700">${escXml(spec.title)}</text>`
    : "";

  return `<g data-explainer-diagram="1" transform="translate(${bx}, ${by})">
    <defs>
      <marker id="${uid}_arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
        <path d="M 0,1.5 L 8.5,5 L 0,8.5 Z" fill="${th.accent}"/>
      </marker>
    </defs>
    ${cardSvg}${titleSvg}${edgeParts}${nodeParts}
  </g>`;
}

/**
 * 2. Horizontal Scrolling Milestone Timeline (`shot.timeline`)
 */
export function renderTimelineOverlaySvg(spec, localT = 0, dur = 3.5) {
  if (!spec || !Array.isArray(spec.events) || spec.events.length === 0) return "";
  const th = pickTheme(spec.theme);
  const box = spec.box || { x: 90, y: 185, w: 1100, h: 350 };
  const bx = Number(box.x ?? 90), by = Number(box.y ?? 185), bw = Number(box.w ?? 1100), bh = Number(box.h ?? 350);
  const events = spec.events;
  const u = clamp01(localT / Math.max(0.5, dur * 0.85));
  const eased = easeOutCubic(u);
  const axisY = bh * 0.56;
  const lineW = (bw - 120) * eased;
  const activeIdx = Math.min(events.length - 1, Math.floor(eased * events.length));

  const items = events.map((ev, i) => {
    const frac = events.length > 1 ? i / (events.length - 1) : 0.5;
    const cx = 60 + frac * (bw - 120);
    const revealed = eased >= frac * 0.92;
    const op = revealed ? 1 : 0.25;
    const isAct = i === activeIdx;
    const above = i % 2 === 0;
    const ty = above ? axisY - 52 : axisY + 56;
    const col = ev.color || (isAct ? th.hi : th.accent);
    return `<g opacity="${op}">
      <line x1="${cx.toFixed(1)}" y1="${axisY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(above ? axisY - 26 : axisY + 26).toFixed(1)}" stroke="${col}" stroke-width="2"/>
      ${isAct ? `<circle cx="${cx.toFixed(1)}" cy="${axisY.toFixed(1)}" r="${(13 + Math.sin(localT * 6) * 2.5).toFixed(1)}" fill="none" stroke="${col}" stroke-width="2" opacity="0.65"/>` : ""}
      <circle cx="${cx.toFixed(1)}" cy="${axisY.toFixed(1)}" r="${isAct ? 8 : 5.5}" fill="${col}" stroke="${th.bg}" stroke-width="2"/>
      <text x="${cx.toFixed(1)}" y="${(ty - 14).toFixed(1)}" text-anchor="middle" fill="${col}" font-family="Microsoft YaHei, sans-serif" font-size="17" font-weight="700">${escXml(ev.year || "")}</text>
      <text x="${cx.toFixed(1)}" y="${(ty + 6).toFixed(1)}" text-anchor="middle" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="14" font-weight="700">${escXml(ev.title || "")}</text>
      ${ev.detail ? `<text x="${cx.toFixed(1)}" y="${(ty + 24).toFixed(1)}" text-anchor="middle" fill="${th.sub}" font-family="Microsoft YaHei, sans-serif" font-size="12">${escXml(ev.detail)}</text>` : ""}
    </g>`;
  }).join("");

  return `<g data-explainer-timeline="1" transform="translate(${bx}, ${by})">
    <rect x="0" y="0" width="${bw}" height="${bh}" rx="18" fill="${th.bg}" fill-opacity="${th.bgOp}" stroke="${th.border}" stroke-opacity="0.38" stroke-width="2"/>
    ${spec.title ? `<text x="28" y="38" fill="${th.accent}" font-family="Microsoft YaHei, sans-serif" font-size="20" font-weight="700">${escXml(spec.title)}</text>` : ""}
    <line x1="60" y1="${axisY.toFixed(1)}" x2="${(bw - 60).toFixed(1)}" y2="${axisY.toFixed(1)}" stroke="${th.sub}" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round"/>
    <line x1="60" y1="${axisY.toFixed(1)}" x2="${(60 + lineW).toFixed(1)}" y2="${axisY.toFixed(1)}" stroke="${th.accent}" stroke-width="3.5" stroke-linecap="round"/>
    ${items}
  </g>`;
}

/**
 * 3. Leader-Line Callout Pointers (`shot.callouts[]`)
 */
export function renderCalloutsOverlaySvg(callouts = [], localT = 0) {
  if (!Array.isArray(callouts) || callouts.length === 0) return "";
  return callouts.map((c, idx) => {
    const [tx, ty] = c.target || [640, 360];
    const [lx, ly] = c.labelPos || [tx + 150, ty - 95];
    const col = c.color || "#38bdf8";
    const delay = Number(c.delay ?? idx * 0.22);
    const u = easeOutCubic(clamp01((localT - delay) / 0.45));
    if (u <= 0.01) return "";
    const elbowX = tx + (lx - tx) * 0.45;
    const elbowY = ly;
    const p1x = tx + (elbowX - tx) * Math.min(1, u * 2);
    const p1y = ty + (elbowY - ty) * Math.min(1, u * 2);
    const p2x = elbowX + (lx - elbowX) * clamp01((u - 0.5) * 2);
    const pulseR = (10 + Math.sin(localT * 5.2 + idx) * 3).toFixed(1);
    const alignRight = lx >= tx;
    const boxW = Math.max(150, String(c.title || "").length * 14 + 34);
    const boxX = alignRight ? lx : lx - boxW;
    return `<g data-explainer-callout="1">
      <circle cx="${tx}" cy="${ty}" r="${pulseR}" fill="none" stroke="${col}" stroke-width="1.8" opacity="0.58"/>
      <circle cx="${tx}" cy="${ty}" r="5.2" fill="${col}" stroke="#ffffff" stroke-width="1.6"/>
      <path d="M ${tx},${ty} L ${p1x.toFixed(1)},${p1y.toFixed(1)}${u > 0.5 ? ` L ${p2x.toFixed(1)},${elbowY}` : ""}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      ${u > 0.72 ? `<g opacity="${clamp01((u - 0.72) / 0.28).toFixed(3)}">
        <rect x="${boxX.toFixed(1)}" y="${(ly - 24).toFixed(1)}" width="${boxW}" height="${c.detail ? 52 : 34}" rx="9" fill="#0a1120" fill-opacity="0.88" stroke="${col}" stroke-width="1.8"/>
        <text x="${(boxX + 14).toFixed(1)}" y="${(ly - 2).toFixed(1)}" fill="#f8fafc" font-family="Microsoft YaHei, sans-serif" font-size="15" font-weight="700">${escXml(c.title || "")}</text>
        ${c.detail ? `<text x="${(boxX + 14).toFixed(1)}" y="${(ly + 18).toFixed(1)}" fill="#94a3b8" font-family="Microsoft YaHei, sans-serif" font-size="12">${escXml(c.detail)}</text>` : ""}
      </g>` : ""}
    </g>`;
  }).join("");
}

/**
 * 4. Kinetic Rolling KPI Number Counters (`shot.kpi_counters[]`)
 */
export function renderKpiCountersOverlaySvg(counters = [], localT = 0, dur = 3.0) {
  if (!Array.isArray(counters) || counters.length === 0) return "";
  return counters.map((k, idx) => {
    const th = pickTheme(k.theme);
    const x = Number(k.x ?? 80 + idx * 300), y = Number(k.y ?? 52);
    const w = Number(k.w ?? 270), h = Number(k.h ?? 116);
    const delay = Number(k.delay ?? idx * 0.15);
    const animDur = Math.max(0.35, Number(k.animDuration ?? Math.min(1.6, dur * 0.6)));
    const u = easeOutCubic(clamp01((localT - delay) / animDur));
    const fromVal = Number(k.from ?? 0);
    const toVal = Number(k.to ?? 100);
    const curVal = fromVal + (toVal - fromVal) * u;
    const dec = Number.isInteger(k.decimals) ? k.decimals : (Math.abs(toVal) < 10 && !Number.isInteger(toVal) ? 2 : 0);
    const formatted = curVal.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const col = k.color || th.accent;
    return `<g data-explainer-kpi="1" transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="${w}" height="${h}" rx="14" fill="${th.bg}" fill-opacity="${th.bgOp}" stroke="${col}" stroke-opacity="0.48" stroke-width="1.8"/>
      <text x="18" y="29" fill="${th.sub}" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="600">${escXml(k.label || "")}</text>
      <text x="18" y="76" fill="${col}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="34" font-weight="800">${escXml(k.prefix || "")}${formatted}${escXml(k.unit || "")}</text>
      <rect x="18" y="${h - 20}" width="${w - 36}" height="6" rx="3" fill="${th.sub}" fill-opacity="0.22"/>
      <rect x="18" y="${h - 20}" width="${Math.max(4, (w - 36) * u).toFixed(1)}" height="6" rx="3" fill="${col}"/>
    </g>`;
  }).join("");
}

/**
 * 5. Macro-to-Micro Magnifying Zoom Loupe Cutaway (`shot.zoom_loupe`)
 */
export function renderZoomLoupeOverlaySvg(spec, localT = 0, shotId = "zl") {
  if (!spec || !spec.source || !spec.target) return "";
  const [sx, sy, sr = 36] = spec.source;
  const [tx, ty, tr = 128] = spec.target;
  const accent = spec.accent || "#38bdf8";
  const u = easeOutCubic(clamp01((localT - Number(spec.delay ?? 0.15)) / 0.55));
  if (u <= 0.01) return "";
  const uid = `zl_${String(shotId).replace(/[^a-zA-Z0-9_]/g, "")}`;
  const curTr = tr * u;
  return `<g data-explainer-loupe="1" opacity="${u.toFixed(3)}">
    <defs><clipPath id="${uid}_lens"><circle cx="${tx}" cy="${ty}" r="${Math.max(2, curTr - 4).toFixed(1)}"/></clipPath></defs>
    <line x1="${sx}" y1="${sy - sr}" x2="${tx}" y2="${(ty - curTr).toFixed(1)}" stroke="${accent}" stroke-width="1.6" stroke-dasharray="6 5" opacity="0.65"/>
    <line x1="${sx}" y1="${sy + sr}" x2="${tx}" y2="${(ty + curTr).toFixed(1)}" stroke="${accent}" stroke-width="1.6" stroke-dasharray="6 5" opacity="0.65"/>
    <circle cx="${sx}" cy="${sy}" r="${sr}" fill="none" stroke="${accent}" stroke-width="2.4"/>
    <circle cx="${tx}" cy="${ty}" r="${curTr.toFixed(1)}" fill="#07111f" stroke="${accent}" stroke-width="3.6"/>
    ${spec.contentSvg ? `<g clip-path="url(#${uid}_lens)" transform="translate(${tx}, ${ty}) scale(${u.toFixed(3)})">${spec.contentSvg}</g>` : ""}
    <path d="M ${(tx - curTr * 0.55).toFixed(1)},${(ty - curTr * 0.55).toFixed(1)} A ${(curTr * 0.8).toFixed(1)},${(curTr * 0.8).toFixed(1)} 0 0,1 ${(tx + curTr * 0.25).toFixed(1)},${(ty - curTr * 0.72).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.28" stroke-linecap="round"/>
    ${spec.label ? `<text x="${tx}" y="${(ty + curTr + 26).toFixed(1)}" text-anchor="middle" fill="#f1f5f9" font-family="Microsoft YaHei, sans-serif" font-size="15" font-weight="700">${escXml(spec.label)}</text>` : ""}
  </g>`;
}

/**
 * 6. 24fps Deterministic Science Simulation Primitives (`shot.science_sim`)
 *    Kinds: `"wave_interference"` | `"orbital_gravity"` | `"particle_thermal"` | `"network_spread"`
 */
export function renderScienceSimOverlaySvg(spec, localT = 0, dur = 4.0) {
  if (!spec || !spec.kind) return "";
  const th = pickTheme(spec.theme || "cyber_science");
  const box = spec.box || { x: 140, y: 95, w: 1000, h: 500 };
  const bx = Number(box.x ?? 140), by = Number(box.y ?? 95), bw = Number(box.w ?? 1000), bh = Number(box.h ?? 500);
  const kind = String(spec.kind).toLowerCase();
  const t = Math.max(0, Number(localT || 0));
  let simBody = "";

  if (kind === "wave_interference") {
    const f1 = Number(spec.freq1 ?? 2.2), f2 = Number(spec.freq2 ?? 3.5);
    const amp = bh * 0.14;
    const midY = bh * 0.54;
    const pts1 = [], pts2 = [], ptsSum = [];
    for (let i = 0; i <= 72; i++) {
      const frac = i / 72;
      const x = 44 + frac * (bw - 88);
      const y1 = Math.sin(frac * Math.PI * 2 * f1 - t * 3.8) * amp;
      const y2 = Math.sin(frac * Math.PI * 2 * f2 + t * 2.6) * amp * 0.78;
      pts1.push(`${x.toFixed(1)},${(midY - 95 + y1 * 0.52).toFixed(1)}`);
      pts2.push(`${x.toFixed(1)},${(midY - 95 + y2 * 0.52).toFixed(1)}`);
      ptsSum.push(`${x.toFixed(1)},${(midY + 68 + (y1 + y2) * 0.65).toFixed(1)}`);
    }
    simBody = `
      <line x1="44" y1="${(midY - 95).toFixed(1)}" x2="${bw - 44}" y2="${(midY - 95).toFixed(1)}" stroke="${th.sub}" stroke-opacity="0.22" stroke-width="1.2"/>
      <line x1="44" y1="${(midY + 68).toFixed(1)}" x2="${bw - 44}" y2="${(midY + 68).toFixed(1)}" stroke="${th.sub}" stroke-opacity="0.22" stroke-width="1.2"/>
      <polyline points="${pts1.join(" ")}" fill="none" stroke="${th.accent}" stroke-width="2.4" opacity="0.82"/>
      <polyline points="${pts2.join(" ")}" fill="none" stroke="${th.hi}" stroke-width="2.4" opacity="0.82"/>
      <polyline points="${ptsSum.join(" ")}" fill="none" stroke="#f472b6" stroke-width="3.6" stroke-linecap="round"/>`;
  } else if (kind === "orbital_gravity") {
    const cx = bw * 0.44, cy = bh * 0.54;
    const rx = bw * 0.34, ry = bh * 0.32;
    const theta = t * 1.45;
    const px = cx + Math.cos(theta) * rx;
    const py = cy + Math.sin(theta) * ry;
    const focusX = cx - rx * 0.42;
    simBody = `
      <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="${th.accent}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="8 6"/>
      <line x1="${focusX.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${th.hi}" stroke-opacity="0.65" stroke-width="2"/>
      <circle cx="${focusX.toFixed(1)}" cy="${cy.toFixed(1)}" r="34" fill="#facc15" fill-opacity="0.20"/>
      <circle cx="${focusX.toFixed(1)}" cy="${cy.toFixed(1)}" r="22" fill="#facc15" stroke="#fef08a" stroke-width="2"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="12" fill="${th.accent}" stroke="#ffffff" stroke-width="2"/>`;
  } else if (kind === "particle_thermal") {
    const temp = Number(spec.temperature ?? 1.0) * (0.6 + 0.8 * clamp01(t / Math.max(0.5, dur)));
    const count = Math.min(48, Number(spec.count ?? 28));
    const padX = 54, padY = 74, wIn = bw - padX * 2, hIn = bh - padY - 40;
    const col = temp > 1.05 ? "#fb7185" : temp > 0.8 ? "#fbbf24" : th.accent;
    let dots = `<rect x="${padX}" y="${padY}" width="${wIn}" height="${hIn}" rx="10" fill="#040914" stroke="${col}" stroke-opacity="0.45" stroke-width="2"/>`;
    for (let i = 0; i < count; i++) {
      const vx = ((i * 73 % 11) - 5.5) * 28 * temp;
      const vy = ((i * 41 % 9) - 4.5) * 26 * temp;
      const rawX = Math.abs((((i * 137) % wIn) + vx * t) % (wIn * 2));
      const rawY = Math.abs((((i * 89) % hIn) + vy * t) % (hIn * 2));
      const x = padX + 10 + (rawX > wIn ? wIn * 2 - rawX : rawX) * ((wIn - 20) / wIn);
      const y = padY + 10 + (rawY > hIn ? hIn * 2 - rawY : rawY) * ((hIn - 20) / hIn);
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="${col}" opacity="0.88"/>`;
    }
    simBody = dots;
  } else if (kind === "network_spread") {
    const n = 14;
    const u = clamp01(t / Math.max(0.6, dur * 0.85));
    const infectedWave = u * n;
    const pts = Array.from({ length: n }, (_, i) => {
      const ang = (i / n) * Math.PI * 2;
      const rad = (i === 0 ? 0 : (i % 2 === 0 ? 0.36 : 0.22));
      return { x: bw * 0.5 + Math.cos(ang) * bw * rad, y: bh * 0.54 + Math.sin(ang) * bh * rad };
    });
    let links = "";
    for (let i = 1; i < n; i++) {
      const p0 = pts[i % 2 === 0 ? Math.max(0, i - 1) : 0];
      const p1 = pts[i];
      const hot = i <= infectedWave;
      links += `<line x1="${p0.x.toFixed(1)}" y1="${p0.y.toFixed(1)}" x2="${p1.x.toFixed(1)}" y2="${p1.y.toFixed(1)}" stroke="${hot ? th.bad : th.sub}" stroke-opacity="${hot ? 0.82 : 0.28}" stroke-width="${hot ? 2.6 : 1.5}"/>`;
    }
    const nodesSvg = pts.map((p, i) => {
      const hot = i <= infectedWave;
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i === 0 ? 14 : 10}" fill="${hot ? th.bad : th.accent}" stroke="#ffffff" stroke-width="1.8"/>`;
    }).join("");
    simBody = links + nodesSvg;
  }

  return `<g data-science-sim="${kind}" transform="translate(${bx}, ${by})">
    <rect x="0" y="0" width="${bw}" height="${bh}" rx="18" fill="${th.bg}" fill-opacity="${th.bgOp}" stroke="${th.border}" stroke-opacity="0.4" stroke-width="2"/>
    ${spec.title ? `<text x="28" y="38" fill="${th.accent}" font-family="Microsoft YaHei, sans-serif" font-size="20" font-weight="700">${escXml(spec.title)}</text>` : ""}
    ${simBody}
  </g>`;
}

/**
 * 7. Explainer Shot Grammars: `COMPARE_SPLIT` (`shot.compare_split`) & `KEY_TAKEAWAY` (`shot.key_takeaway`)
 */
export function renderCompareSplitOverlaySvg(spec, localT = 0) {
  if (!spec || (!spec.left && !spec.right)) return "";
  const th = pickTheme(spec.theme);
  const u = easeOutCubic(clamp01((localT - 0.08) / 0.45));
  const slide = (1 - u) * 32;
  const isVertical = spec.layout === "vertical";
  if (isVertical) {
    const cw = Number(spec.canvasWidth || 720);
    const ch = Number(spec.canvasHeight || 1280);
    const safe = spec.safe || { left: 36, right: 104, top: 136, bottom: 256 };
    const cardW = cw - safe.left - safe.right;
    const cardH = Math.floor((ch - safe.top - safe.bottom - 52) / 2);
    const drawVSide = (side, y, col, dy) => {
      const items = Array.isArray(side?.points) ? side.points : [];
      return `<g transform="translate(${safe.left}, ${(y + dy).toFixed(1)})" opacity="${u.toFixed(3)}">
        <rect x="0" y="0" width="${cardW}" height="${cardH}" rx="18" fill="${th.bg}" fill-opacity="${th.bgOp}" stroke="${col}" stroke-width="2.4"/>
        <text x="24" y="44" fill="${col}" font-family="Microsoft YaHei, sans-serif" font-size="22" font-weight="800">${escXml(side?.title || "")}</text>
        <line x1="24" y1="60" x2="${cardW - 24}" y2="60" stroke="${col}" stroke-opacity="0.35" stroke-width="2"/>
        ${items.map((pt, i) => `<g transform="translate(24, ${102 + i * 54})"><circle cx="8" cy="-5" r="5" fill="${col}"/><text x="24" y="0" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="16" font-weight="600">${escXml(pt)}</text></g>`).join("")}
      </g>`;
    };
    const midY = safe.top + cardH + 26;
    return `<g data-explainer-compare="1" data-compare-layout="vertical">
      ${drawVSide(spec.left, safe.top, spec.left?.color || th.bad, -slide)}
      ${drawVSide(spec.right, safe.top + cardH + 52, spec.right?.color || th.good, slide)}
      <circle cx="${(safe.left + cardW / 2).toFixed(1)}" cy="${midY}" r="30" fill="${th.bg}" stroke="${th.hi}" stroke-width="3"/>
      <text x="${(safe.left + cardW / 2).toFixed(1)}" y="${midY + 9}" text-anchor="middle" fill="${th.hi}" font-family="Segoe UI, sans-serif" font-size="22" font-weight="900">VS</text>
    </g>`;
  }
  const drawSide = (side, x, col, dx) => {
    const items = Array.isArray(side?.points) ? side.points : [];
    return `<g transform="translate(${(x + dx).toFixed(1)}, 96)" opacity="${u.toFixed(3)}">
      <rect x="0" y="0" width="530" height="515" rx="18" fill="${th.bg}" fill-opacity="${th.bgOp}" stroke="${col}" stroke-width="2.4"/>
      <text x="28" y="48" fill="${col}" font-family="Microsoft YaHei, sans-serif" font-size="24" font-weight="800">${escXml(side?.title || "")}</text>
      <line x1="28" y1="68" x2="502" y2="68" stroke="${col}" stroke-opacity="0.35" stroke-width="2"/>
      ${items.map((pt, i) => `<g transform="translate(28, ${116 + i * 68})"><circle cx="8" cy="-5" r="5" fill="${col}"/><text x="26" y="0" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="18" font-weight="600">${escXml(pt)}</text></g>`).join("")}
    </g>`;
  };
  return `<g data-explainer-compare="1" data-compare-layout="horizontal">
    ${drawSide(spec.left, 72, spec.left?.color || th.bad, -slide)}
    ${drawSide(spec.right, 678, spec.right?.color || th.good, slide)}
    <circle cx="640" cy="354" r="34" fill="${th.bg}" stroke="${th.hi}" stroke-width="3"/>
    <text x="640" y="364" text-anchor="middle" fill="${th.hi}" font-family="Segoe UI, sans-serif" font-size="24" font-weight="900">VS</text>
  </g>`;
}

export function renderKeyTakeawayOverlaySvg(spec, localT = 0) {
  if (!spec || !spec.headline) return "";
  const th = pickTheme(spec.theme);
  const u = easeOutCubic(clamp01((localT - 0.08) / 0.5));
  const cw = Number(spec.canvasWidth || 1280);
  const ch = Number(spec.canvasHeight || 720);
  const safe = spec.safe || { left: 160, right: 160, top: 180, bottom: 210 };
  const rx = spec.canvasWidth ? safe.left : 160;
  const rw = spec.canvasWidth ? Math.max(280, cw - safe.left - safe.right) : 960;
  const rh = 330;
  const ry = Math.round((ch - rh) * 0.46);
  const cx = rx + rw * 0.5;
  const lineW = Math.min(420, rw * 0.55) * u;
  const kicker = spec.kicker || spec.badge;
  return `<g data-explainer-takeaway="1" opacity="${u.toFixed(3)}" transform="translate(0, ${((1 - u) * 18).toFixed(1)})">
    <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="22" fill="${th.bg}" fill-opacity="0.90" stroke="${th.accent}" stroke-width="2.4"/>
    ${kicker ? `<text x="${cx.toFixed(1)}" y="${ry + 62}" text-anchor="middle" fill="${th.hi}" font-family="Microsoft YaHei, sans-serif" font-size="18" font-weight="700" letter-spacing="4">${escXml(kicker)}</text>` : ""}
    <text x="${cx.toFixed(1)}" y="${ry + 150}" text-anchor="middle" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="${rw < 640 ? 28 : 38}" font-weight="800">${escXml(spec.headline)}</text>
    <line x1="${(cx - lineW * 0.5).toFixed(1)}" y1="${ry + 182}" x2="${(cx + lineW * 0.5).toFixed(1)}" y2="${ry + 182}" stroke="${th.accent}" stroke-width="4" stroke-linecap="round"/>
    ${spec.sub ? `<text x="${cx.toFixed(1)}" y="${ry + 242}" text-anchor="middle" fill="${th.sub}" font-family="Microsoft YaHei, sans-serif" font-size="${rw < 640 ? 16 : 20}" font-weight="500">${escXml(spec.sub)}</text>` : ""}
  </g>`;
}

/**
 * Unified Shot Explainer Layer Aggregator called by `frame-compositor.mjs`.
 */
export function renderShotExplainerLayersSvg(shot, localT = 0, dur = 3.0) {
  if (!shot) return "";
  let out = "";
  if (shot.diagram) out += renderDiagramOverlaySvg(shot.diagram, localT, dur, shot.id);
  if (shot.timeline) out += renderTimelineOverlaySvg(shot.timeline, localT, dur);
  if (shot.science_sim) out += renderScienceSimOverlaySvg(shot.science_sim, localT, dur);
  if (shot.compare_split) out += renderCompareSplitOverlaySvg(shot.compare_split, localT);
  if (shot.key_takeaway) out += renderKeyTakeawayOverlaySvg(shot.key_takeaway, localT);
  if (shot.zoom_loupe) out += renderZoomLoupeOverlaySvg(shot.zoom_loupe, localT, shot.id);
  if (Array.isArray(shot.callouts)) out += renderCalloutsOverlaySvg(shot.callouts, localT);
  if (Array.isArray(shot.kpi_counters)) out += renderKpiCountersOverlaySvg(shot.kpi_counters, localT, dur);
  return out;
}
