/**
 * @cinevec/engine v48.0 — Apache ECharts Pure-SVG SSR & 24fps Deterministic Video Animation Renderer
 *
 * Brings mature Apache ECharts data visualization (bar, line, pie, radar, scatter, gauge, funnel,
 * sankey, heatmap, treemap, etc.) directly into `@cinevec/engine`'s 100% pure-vector cinema pipeline:
 *   - Uses official ECharts SVG SSR (`renderer: 'svg', ssr: true` -> `renderToSVGString()`) — ZERO browser,
 *     ZERO DOM, ZERO raster `<image>` bitmaps, 100% bit-exact parity across `<DirectorShell>`,
 *     `visual-contact-sheet.png`, and 28-core Rust `resvg` MP4 export!
 *   - Deterministic 24fps frame-progress animation (`grow` | `draw` | `reveal` | `none`) with automatic
 *     axis-bound locking so axes never jitter while bars/lines/pies animate smoothly.
 *   - Automatic `<defs>` ID namespacing & blur-free sanitization (`0 feGaussianBlur`).
 */
import * as echarts from "echarts";

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const easeOutCubic = (u) => {
  const x = clamp01(u);
  return 1 - Math.pow(1 - x, 3);
};

export const ECHARTS_CINEMA_THEMES = {
  cinema_dark: {
    cardBg: "#0a1120",
    cardBgOpacity: 0.84,
    cardBorder: "#38bdf8",
    cardBorderOpacity: 0.35,
    textColor: "#e8eef8",
    subTextColor: "#94a3b8",
    axisLineColor: "#475569",
    splitLineColor: "rgba(148, 163, 184, 0.16)",
    palette: ["#38bdf8", "#fbbf24", "#f472b6", "#34d399", "#a78bfa", "#fb7185", "#2dd4bf", "#f97316"],
  },
  warm_paper: {
    cardBg: "#fbf5e8",
    cardBgOpacity: 0.92,
    cardBorder: "#b88a44",
    cardBorderOpacity: 0.48,
    textColor: "#2b1b14",
    subTextColor: "#6e5544",
    axisLineColor: "#8c725e",
    splitLineColor: "rgba(110, 85, 68, 0.16)",
    palette: ["#c43c2b", "#2a5d8a", "#3d7a5a", "#d49b2a", "#7d4b8c", "#c76838", "#3f7d8c"],
  },
  cyber_science: {
    cardBg: "#060e1a",
    cardBgOpacity: 0.88,
    cardBorder: "#2ef2a8",
    cardBorderOpacity: 0.42,
    textColor: "#e2fff6",
    subTextColor: "#7dd3c0",
    axisLineColor: "#1f5e52",
    splitLineColor: "rgba(46, 242, 168, 0.14)",
    palette: ["#2ef2a8", "#22d3ee", "#e879f9", "#facc15", "#fb7185", "#60a5fa"],
  },
};

function deepClone(obj) {
  return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
}

function extractMaxNumericValue(seriesList) {
  let maxVal = -Infinity;
  for (const s of seriesList) {
    if (!Array.isArray(s?.data)) continue;
    for (const d of s.data) {
      if (typeof d === "number" && Number.isFinite(d)) {
        if (d > maxVal) maxVal = d;
      } else if (Array.isArray(d)) {
        const v = Number(d[1] ?? d[0]);
        if (Number.isFinite(v) && v > maxVal) maxVal = v;
      } else if (d && typeof d === "object") {
        if (Array.isArray(d.value)) {
          for (const v of d.value) {
            if (typeof v === "number" && Number.isFinite(v) && v > maxVal) maxVal = v;
          }
        } else if (typeof d.value === "number" && Number.isFinite(d.value) && d.value > maxVal) {
          maxVal = d.value;
        }
      }
    }
  }
  return Number.isFinite(maxVal) && maxVal > 0 ? maxVal : null;
}

function niceAxisCeiling(v) {
  if (!Number.isFinite(v) || v <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const frac = v / exp;
  const nice = frac <= 1.2 ? 1.2 : frac <= 1.5 ? 1.5 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 3 ? 3 : frac <= 4 ? 4 : frac <= 5 ? 5 : frac <= 6 ? 6 : frac <= 8 ? 8 : 10;
  return Math.ceil(nice * exp);
}

function scaleDatum(d, factor) {
  if (typeof d === "number" && Number.isFinite(d)) {
    return +(d * factor).toFixed(3);
  }
  if (Array.isArray(d)) {
    // Keep category/X index intact, scale Y value
    if (d.length >= 2 && typeof d[1] === "number") {
      return [d[0], +(d[1] * factor).toFixed(3), ...d.slice(2)];
    }
    return d.map((v) => (typeof v === "number" ? +(v * factor).toFixed(3) : v));
  }
  if (d && typeof d === "object") {
    if (Array.isArray(d.value)) {
      return { ...d, value: d.value.map((v) => (typeof v === "number" ? +(v * factor).toFixed(3) : v)) };
    }
    if (typeof d.value === "number") {
      return { ...d, value: +(d.value * factor).toFixed(3) };
    }
  }
  return d;
}

/**
 * Deterministically prepares an ECharts `option` at normalized frame progress `u in [0..1]`.
 * Automatically locks numeric axis ceiling so axes never jump during `"grow"` animations.
 */
export function prepareAnimatedEChartsOption(rawOption, u = 1, animate = "grow", themeKey = "cinema_dark") {
  const opt = deepClone(rawOption || {});
  const th = ECHARTS_CINEMA_THEMES[themeKey] || ECHARTS_CINEMA_THEMES.cinema_dark;
  const prog = clamp01(u);

  // Force deterministic non-animated SSR mode & cinema typography
  opt.animation = false;
  opt.backgroundColor = opt.backgroundColor ?? "transparent";
  if (!opt.color) opt.color = th.palette;
  opt.textStyle = {
    fontFamily: "Microsoft YaHei, PingFang SC, Segoe UI, sans-serif",
    color: th.textColor,
    ...(opt.textStyle || {}),
  };

  if (opt.title) {
    const applyTitle = (tObj) => ({
      ...tObj,
      textStyle: { color: th.textColor, fontWeight: 700, fontSize: 20, ...(tObj.textStyle || {}) },
      subtextStyle: { color: th.subTextColor, fontSize: 13, ...(tObj.subtextStyle || {}) },
    });
    opt.title = Array.isArray(opt.title) ? opt.title.map(applyTitle) : applyTitle(opt.title);
  }
  if (opt.legend) {
    const applyLeg = (lObj) => ({
      ...lObj,
      textStyle: { color: th.subTextColor, fontSize: 13, ...(lObj.textStyle || {}) },
    });
    opt.legend = Array.isArray(opt.legend) ? opt.legend.map(applyLeg) : applyLeg(opt.legend);
  }

  const seriesList = Array.isArray(opt.series) ? opt.series : opt.series ? [opt.series] : [];
  const targetMax = extractMaxNumericValue(seriesList);

  const styleAxis = (ax, isValueFallback = false) => {
    if (!ax || typeof ax !== "object") return ax;
    const out = {
      ...ax,
      axisLabel: { color: th.subTextColor, fontSize: 12, ...(ax.axisLabel || {}) },
      axisLine: { lineStyle: { color: th.axisLineColor }, ...(ax.axisLine || {}) },
      splitLine: { lineStyle: { color: th.splitLineColor }, ...(ax.splitLine || {}) },
    };
    const isValAxis = ax.type === "value" || (!ax.type && isValueFallback && !Array.isArray(ax.data));
    if (isValAxis && out.max === undefined && targetMax !== null && animate === "grow") {
      out.max = niceAxisCeiling(targetMax * 1.05);
    }
    return out;
  };
  if (opt.xAxis) opt.xAxis = Array.isArray(opt.xAxis) ? opt.xAxis.map((a) => styleAxis(a, false)) : styleAxis(opt.xAxis, false);
  if (opt.yAxis) opt.yAxis = Array.isArray(opt.yAxis) ? opt.yAxis.map((a) => styleAxis(a, true)) : styleAxis(opt.yAxis, true);

  if (animate === "grow" && prog < 0.999) {
    opt.series = seriesList.map((s, sIdx) => {
      if (!s || !Array.isArray(s.data)) return s;
      const n = Math.max(1, s.data.length);
      const isPieOrFunnel = s.type === "pie" || s.type === "funnel";
      const nextData = s.data.map((d, i) => {
        if (isPieOrFunnel) {
          // Smooth uniform radial expansion for pie/funnel slices
          return scaleDatum(d, Math.max(0.001, easeOutCubic(prog)));
        }
        const staggerSpan = Math.min(0.45, n * 0.055);
        const startU = n > 1 ? (i / (n - 1)) * staggerSpan + sIdx * 0.05 : 0;
        const localU = clamp01((prog - startU) / Math.max(0.25, 1 - startU));
        return scaleDatum(d, easeOutCubic(localU));
      });
      return { ...s, animation: false, data: nextData };
    });
  } else {
    opt.series = seriesList.map((s) => (s ? { ...s, animation: false } : s));
  }

  return opt;
}

/**
 * Strips outer `<svg ...>` wrapper, namespaces all ECharts `zr*` IDs with `uid`, and strips any `<feGaussianBlur>`.
 */
function sanitizeAndNamespaceEChartsSvg(rawSvg, uid) {
  let inner = String(rawSvg || "")
    .replace(/^<\?xml[^>]*>\s*/i, "")
    .replace(/^<svg\b[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "");

  // Remove any blur filters (strict engine zero-blur compliance)
  inner = inner.replace(/<feGaussianBlur\b[^>]*\/?>/gi, "");

  // Namespace every id="..." and corresponding url(#...) / href="#..."
  const idMap = new Map();
  inner = inner.replace(/\bid=(["'])([^"']+)\1/g, (_, q, idVal) => {
    const nextId = `${uid}_${idVal}`;
    idMap.set(idVal, nextId);
    return `id=${q}${nextId}${q}`;
  });
  if (idMap.size > 0) {
    inner = inner.replace(/url\(#([^)]+)\)/g, (m, idVal) => (idMap.has(idVal) ? `url(#${idMap.get(idVal)})` : m));
    inner = inner.replace(/(\b(?:xlink:)?href=)(["'])#([^"']+)\2/g, (m, attr, q, idVal) =>
      idMap.has(idVal) ? `${attr}${q}#${idMap.get(idVal)}${q}` : m
    );
  }
  return inner;
}

const __ECHARTS_LRU__ = new Map();
const MAX_CACHE_ENTRIES = 180;

function renderOptionToInnerSvg(option, width, height, uid) {
  const chart = echarts.init(null, null, {
    renderer: "svg",
    ssr: true,
    width: Math.max(120, Math.round(width)),
    height: Math.max(100, Math.round(height)),
  });
  try {
    chart.setOption(option, true);
    const svgStr = chart.renderToSVGString();
    return sanitizeAndNamespaceEChartsSvg(svgStr, uid);
  } finally {
    chart.dispose();
  }
}

/**
 * Renders a declarative `shot.echarts` overlay at `(localT, dur)` into 100% pure-vector SVG `<g>` markup
 * suitable for direct inclusion inside `frame-compositor.mjs` (`<DirectorShell>`, Contact Sheet, and Rust `resvg` MP4!).
 *
 * `chartSpec`:
 *   - `option`: standard Apache ECharts option object
 *   - `animate`: `"grow"` (default) | `"draw"` | `"reveal"` | `"none"`
 *   - `theme`: `"cinema_dark"` (default) | `"warm_paper"` | `"cyber_science"`
 *   - `box`: `{ x, y, w, h }` in 1280x720 canvas coords (default `{ x: 140, y: 86, w: 1000, h: 520 }`)
 *   - `card`: boolean (default `true`, renders sleek glassmorphic cinema frame behind chart)
 *   - `delay`: seconds before animation begins (default `0.15`)
 *   - `animDuration`: seconds for animation to reach 100% (default `min(1.8, dur * 0.65)`)
 */
export function renderEChartsOverlaySvg(chartSpec, localT = 0, dur = 3.0, shotId = "ec") {
  if (!chartSpec || typeof chartSpec !== "object" || !chartSpec.option) return "";

  const box = chartSpec.box || {};
  const x = Number.isFinite(Number(box.x)) ? Number(box.x) : 140;
  const y = Number.isFinite(Number(box.y)) ? Number(box.y) : 86;
  const w = Math.max(160, Number.isFinite(Number(box.w)) ? Number(box.w) : 1000);
  const h = Math.max(120, Number.isFinite(Number(box.h)) ? Number(box.h) : 520);
  const animate = String(chartSpec.animate || "grow").toLowerCase();
  const themeKey = String(chartSpec.theme || "cinema_dark");
  const th = ECHARTS_CINEMA_THEMES[themeKey] || ECHARTS_CINEMA_THEMES.cinema_dark;
  const showCard = chartSpec.card !== false;

  const delay = Math.max(0, Number(chartSpec.delay ?? 0.12));
  const animDur = Math.max(0.25, Number(chartSpec.animDuration ?? Math.min(1.8, Math.max(0.6, dur * 0.62))));
  const rawU = animate === "none" ? 1 : clamp01((Number(localT) - delay) / animDur);
  const easedU = easeOutCubic(rawU);

  // Quantize to 24fps bucket so repeated renders hit LRU cache cleanly
  const bucketU = animate === "grow" ? Math.round(rawU * 48) / 48 : 1;
  const uid = `ec_${String(shotId).replace(/[^a-zA-Z0-9_]/g, "")}_${Math.round(bucketU * 1000)}`;
  const cacheKey = `${uid}|${w}x${h}|${themeKey}|${animate}|${JSON.stringify(chartSpec.option)}`;

  let innerSvg = __ECHARTS_LRU__.get(cacheKey);
  if (!innerSvg) {
    const preparedOpt = prepareAnimatedEChartsOption(chartSpec.option, bucketU, animate, themeKey);
    innerSvg = renderOptionToInnerSvg(preparedOpt, w, h, uid);
    if (__ECHARTS_LRU__.size >= MAX_CACHE_ENTRIES) {
      const oldest = __ECHARTS_LRU__.keys().next().value;
      __ECHARTS_LRU__.delete(oldest);
    }
    __ECHARTS_LRU__.set(cacheKey, innerSvg);
  }

  const cardSvg = showCard
    ? `<rect x="0" y="0" width="${w}" height="${h}" rx="18" fill="${th.cardBg}" fill-opacity="${th.cardBgOpacity}" stroke="${th.cardBorder}" stroke-opacity="${th.cardBorderOpacity}" stroke-width="2"/>`
    : "";

  // Wrap according to animation mode
  const enterOp = animate === "none" ? 1 : clamp01(rawU / 0.18);
  const slideY = animate === "reveal" ? (1 - easedU) * 24 : (1 - enterOp) * 10;

  if (animate === "draw" && easedU < 0.999) {
    const clipW = Math.max(1, w * easedU);
    return `<g data-echarts-chart="1" data-echarts-mode="draw" transform="translate(${x.toFixed(1)}, ${(y + slideY).toFixed(1)})" opacity="${enterOp.toFixed(3)}">
      <defs><clipPath id="${uid}_draw"><rect x="0" y="0" width="${clipW.toFixed(1)}" height="${h}"/></clipPath></defs>
      ${cardSvg}
      <g clip-path="url(#${uid}_draw)">${innerSvg}</g>
    </g>`;
  }

  return `<g data-echarts-chart="1" data-echarts-mode="${animate}" transform="translate(${x.toFixed(1)}, ${(y + slideY).toFixed(1)})" opacity="${enterOp.toFixed(3)}">
    ${cardSvg}
    ${innerSvg}
  </g>`;
}

/**
 * Generates a standalone 1280x720 pure-vector SVG document for a static ECharts chart asset (`cinevec-studio render-chart`).
 */
export function renderEChartsToStandaloneSvg(option, opts = {}) {
  const width = Math.max(200, Number(opts.width || 1280));
  const height = Math.max(150, Number(opts.height || 720));
  const themeKey = String(opts.theme || "cinema_dark");
  const th = ECHARTS_CINEMA_THEMES[themeKey] || ECHARTS_CINEMA_THEMES.cinema_dark;
  const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 56;
  const cw = Math.max(160, width - pad * 2);
  const ch = Math.max(120, height - pad * 2);
  const prepared = prepareAnimatedEChartsOption(option, 1, "none", themeKey);
  const inner = renderOptionToInnerSvg(prepared, cw, ch, "ec_static");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="${th.cardBg}"/>
  <g data-echarts-chart="1" transform="translate(${pad}, ${pad})">${inner}</g>
</svg>`;
}
