/**
 * @cinevec/engine v49.0 — MathJax Pure-SVG SSR LaTeX Formula & Step-by-Step Derivation Renderer
 *
 * Converts standard LaTeX equations (`E = mc^2`, Transformer Attention, Maxwell equations, etc.)
 * into 100% pure-vector `<svg>` paths via `mathjax-full` (`TeX` + `SVG` + `liteAdaptor`) —
 * ZERO browser, ZERO DOM, ZERO raster bitmaps, ZERO `<feGaussianBlur>`, 100% bit-exact across
 * `<DirectorShell>`, Visual Contact Sheet, and Rust `resvg` MP4 export!
 */
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import { AllPackages } from "mathjax-full/js/input/tex/AllPackages.js";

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

export const MATH_THEMES = {
  cinema_dark: {
    cardBg: "#0a1120",
    cardBgOp: 0.86,
    border: "#38bdf8",
    borderOp: 0.42,
    ink: "#f1f5f9",
    accent: "#38bdf8",
    highlight: "#fbbf24",
    subText: "#94a3b8",
  },
  warm_paper: {
    cardBg: "#fbf5e8",
    cardBgOp: 0.94,
    border: "#b88a44",
    borderOp: 0.52,
    ink: "#2b1b14",
    accent: "#c43c2b",
    highlight: "#d97706",
    subText: "#6e5544",
  },
  cyber_science: {
    cardBg: "#060e1a",
    cardBgOp: 0.90,
    border: "#2ef2a8",
    borderOp: 0.48,
    ink: "#e2fff6",
    accent: "#2ef2a8",
    highlight: "#facc15",
    subText: "#7dd3c0",
  },
};

let __mjDoc = null;
let __mjAdaptor = null;
const __MATH_CACHE__ = new Map();

function getMathJaxDocument() {
  if (__mjDoc) return { doc: __mjDoc, adaptor: __mjAdaptor };
  __mjAdaptor = liteAdaptor();
  RegisterHTMLHandler(__mjAdaptor);
  const tex = new TeX({ packages: AllPackages });
  const svg = new SVG({ fontCache: "local" });
  __mjDoc = mathjax.document("", { InputJax: tex, OutputJax: svg });
  return { doc: __mjDoc, adaptor: __mjAdaptor };
}

/**
 * Compiles a LaTeX string into raw inner SVG paths + intrinsic `(vbW, vbH)` viewBox dimensions.
 * Replaces `currentColor` with `inkColor` and namespaces all glyph IDs with `uid`.
 */
export function compileLatexToSvgPaths(latex, inkColor = "#f1f5f9", uid = "mj") {
  const key = `${latex}||${inkColor}||${uid}`;
  if (__MATH_CACHE__.has(key)) return __MATH_CACHE__.get(key);

  const { doc, adaptor } = getMathJaxDocument();
  const node = doc.convert(String(latex || ""), { display: true });
  const html = adaptor.innerHTML(node);
  const svgMatch = html.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
  if (!svgMatch) {
    return { inner: "", vbX: 0, vbY: 0, vbW: 1000, vbH: 500 };
  }
  const attrs = svgMatch[1] || "";
  let inner = svgMatch[2] || "";
  const vbM = attrs.match(/viewBox=["']\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*["']/i);
  const vbX = vbM ? Number(vbM[1]) : 0;
  const vbY = vbM ? Number(vbM[2]) : -750;
  const vbW = vbM ? Math.max(10, Number(vbM[3])) : 1000;
  const vbH = vbM ? Math.max(10, Number(vbM[4])) : 1000;

  // Replace currentColor with explicit pure-vector fill & stroke so resvg renders crisp ink!
  inner = inner.replace(/currentColor/g, inkColor);
  inner = inner.replace(/<feGaussianBlur\b[^>]*\/?>/gi, "");

  // Namespace glyph IDs so multiple formulas on one frame never collide
  const idMap = new Map();
  inner = inner.replace(/\bid=(["'])([^"']+)\1/g, (_, q, idVal) => {
    const nextId = `${uid}_${idVal}`;
    idMap.set(idVal, nextId);
    return `id=${q}${nextId}${q}`;
  });
  if (idMap.size > 0) {
    inner = inner.replace(/(\b(?:xlink:)?href=)(["'])#([^"']+)\2/g, (m, attr, q, idVal) =>
      idMap.has(idVal) ? `${attr}${q}#${idMap.get(idVal)}${q}` : m
    );
    inner = inner.replace(/url\(#([^)]+)\)/g, (m, idVal) => (idMap.has(idVal) ? `url(#${idMap.get(idVal)})` : m));
  }

  const result = { inner, vbX, vbY, vbW, vbH };
  if (__MATH_CACHE__.size >= 200) {
    __MATH_CACHE__.delete(__MATH_CACHE__.keys().next().value);
  }
  __MATH_CACHE__.set(key, result);
  return result;
}

/**
 * Renders declarative `shot.math` (single LaTeX formula or multi-step derivation `steps[]`)
 * at `(localT, dur)` into pure-vector SVG `<g data-math-formula="1">`.
 *
 * `mathSpec`:
 *   - `latex`: LaTeX string (for single equation)
 *   - `steps`: `[{ latex, label?, highlight?: [xFrac, wFrac] }]` (for step-by-step derivation!)
 *   - `title`: optional header label
 *   - `animate`: `"draw"` (default) | `"reveal"` | `"steps"` | `"none"`
 *   - `theme`: `"cinema_dark"` | `"warm_paper"` | `"cyber_science"`
 *   - `box`: `{ x, y, w, h }` (default `{ x: 180, y: 170, w: 920, h: 320 }`)
 *   - `highlight`: optional `[xFrac, wFrac]` (`0..1`) glowing highlight band on part of the equation
 *   - `card`: boolean (default `true`)
 */
export function renderMathFormulaOverlaySvg(mathSpec, localT = 0, dur = 3.0, shotId = "m") {
  if (!mathSpec || typeof mathSpec !== "object") return "";
  const steps = Array.isArray(mathSpec.steps) && mathSpec.steps.length > 0
    ? mathSpec.steps
    : mathSpec.latex
    ? [{ latex: mathSpec.latex, label: mathSpec.label || "", highlight: mathSpec.highlight }]
    : [];
  if (steps.length === 0) return "";

  const box = mathSpec.box || {};
  const x = Number.isFinite(Number(box.x)) ? Number(box.x) : 180;
  const y = Number.isFinite(Number(box.y)) ? Number(box.y) : 170;
  const w = Math.max(220, Number.isFinite(Number(box.w)) ? Number(box.w) : 920);
  const h = Math.max(120, Number.isFinite(Number(box.h)) ? Number(box.h) : 320);
  const themeKey = String(mathSpec.theme || "cinema_dark");
  const th = MATH_THEMES[themeKey] || MATH_THEMES.cinema_dark;
  const animate = String(mathSpec.animate || (steps.length > 1 ? "steps" : "draw")).toLowerCase();
  const showCard = mathSpec.card !== false;
  const safeDur = Math.max(0.4, Number(dur || 3.0));
  const t = Math.max(0, Number(localT || 0));

  // Select active step for multi-step derivation
  const stepDur = safeDur / steps.length;
  const stepIdx = Math.min(steps.length - 1, Math.floor(t / Math.max(0.2, stepDur)));
  const stepLocalT = t - stepIdx * stepDur;
  const step = steps[stepIdx];

  const animDur = Math.max(0.25, Number(mathSpec.animDuration ?? Math.min(1.3, stepDur * 0.65)));
  const rawU = animate === "none" ? 1 : clamp01((stepLocalT - 0.08) / animDur);
  const easedU = easeOutCubic(rawU);

  const uid = `mj_${String(shotId).replace(/[^a-zA-Z0-9_]/g, "")}_s${stepIdx}`;
  const compiled = compileLatexToSvgPaths(step.latex, th.ink, uid);

  const titleOffset = mathSpec.title ? 46 : 18;
  const footerOffset = step.label || steps.length > 1 ? 48 : 20;
  const padX = 44;
  const availW = Math.max(80, w - padX * 2);
  const availH = Math.max(60, h - titleOffset - footerOffset);
  const fitScale = Math.min(availW / compiled.vbW, availH / compiled.vbH, 0.085);
  const drawW = compiled.vbW * fitScale;
  const drawH = compiled.vbH * fitScale;
  const fx = (w - drawW) * 0.5;
  const fy = titleOffset + (availH - drawH) * 0.5;

  const cardSvg = showCard
    ? `<rect x="0" y="0" width="${w}" height="${h}" rx="18" fill="${th.cardBg}" fill-opacity="${th.cardBgOp}" stroke="${th.border}" stroke-opacity="${th.borderOp}" stroke-width="2"/>`
    : "";
  const titleSvg = mathSpec.title
    ? `<text x="28" y="34" fill="${th.accent}" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="18" font-weight="700" letter-spacing="1">${escXml(mathSpec.title)}</text>`
    : "";

  // Optional step indicator dots + step explanation label
  const stepDotsSvg = steps.length > 1
    ? steps
        .map((_, idx) => {
          const dx = w - 28 - (steps.length - 1 - idx) * 18;
          return `<circle cx="${dx}" cy="28" r="${idx === stepIdx ? 5.2 : 3.4}" fill="${idx === stepIdx ? th.accent : th.subText}" opacity="${idx === stepIdx ? 1 : 0.45}"/>`;
        })
        .join("")
    : "";
  const labelSvg = step.label
    ? `<text x="${(w * 0.5).toFixed(1)}" y="${(h - 18).toFixed(1)}" text-anchor="middle" fill="${th.subText}" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="15" font-weight="500">${escXml(step.label)}</text>`
    : "";

  // Optional glowing highlight box over a specific fractional term of the equation
  let hlSvg = "";
  if (Array.isArray(step.highlight) && step.highlight.length >= 2 && easedU > 0.35) {
    const [hfX, hfW] = step.highlight;
    const hlOp = clamp01((easedU - 0.35) / 0.35);
    const hx = fx + drawW * clamp01(hfX) - 8;
    const hw = Math.max(18, drawW * clamp01(hfW) + 16);
    hlSvg = `<rect data-math-highlight="1" x="${hx.toFixed(1)}" y="${(fy - 10).toFixed(1)}" width="${hw.toFixed(1)}" height="${(drawH + 20).toFixed(1)}" rx="10" fill="${th.highlight}" fill-opacity="${(0.18 * hlOp).toFixed(3)}" stroke="${th.highlight}" stroke-opacity="${(0.85 * hlOp).toFixed(3)}" stroke-width="2.2"/>`;
  }

  const eqTransform = `translate(${fx.toFixed(1)}, ${fy.toFixed(1)}) scale(${fitScale.toFixed(5)}) translate(${(-compiled.vbX).toFixed(1)}, ${(-compiled.vbY).toFixed(1)})`;
  const enterOp = animate === "none" ? 1 : clamp01(rawU / 0.22);
  const slideY = animate === "reveal" || animate === "steps" ? (1 - easedU) * 14 : 0;

  let formulaGroup;
  if (animate === "draw" && easedU < 0.999) {
    const clipW = Math.max(1, drawW * easedU + 12);
    formulaGroup = `<defs><clipPath id="${uid}_clip"><rect x="${(fx - 6).toFixed(1)}" y="${(fy - 18).toFixed(1)}" width="${clipW.toFixed(1)}" height="${(drawH + 36).toFixed(1)}"/></clipPath></defs>
      <g clip-path="url(#${uid}_clip)"><g transform="${eqTransform}" fill="${th.ink}" stroke="${th.ink}">${compiled.inner}</g></g>`;
  } else {
    formulaGroup = `<g transform="translate(0, ${slideY.toFixed(1)})" opacity="${enterOp.toFixed(3)}"><g transform="${eqTransform}" fill="${th.ink}" stroke="${th.ink}">${compiled.inner}</g></g>`;
  }

  return `<g data-math-formula="1" data-math-step="${stepIdx}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
    ${cardSvg}
    ${titleSvg}
    ${stepDotsSvg}
    ${hlSvg}
    ${formulaGroup}
    ${labelSvg}
  </g>`;
}

/**
 * Generates a standalone 1280x720 pure-vector SVG document for a LaTeX equation (`cinevec-studio render-math`).
 */
export function renderMathToStandaloneSvg(latex, opts = {}) {
  const width = Math.max(240, Number(opts.width || 1280));
  const height = Math.max(160, Number(opts.height || 720));
  const themeKey = String(opts.theme || "cinema_dark");
  const th = MATH_THEMES[themeKey] || MATH_THEMES.cinema_dark;
  const overlay = renderMathFormulaOverlaySvg(
    {
      latex,
      title: opts.title || "",
      label: opts.label || "",
      theme: themeKey,
      animate: "none",
      box: { x: 80, y: 110, w: width - 160, h: height - 220 },
    },
    1,
    1,
    "static"
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="${th.cardBg}"/>
  ${overlay}
</svg>`;
}
