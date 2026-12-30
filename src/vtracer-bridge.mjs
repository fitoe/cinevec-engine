/**
 * @cinevec/engine v39.0 — Dual-Channel Cel-Ink Vectorizer, Chroma-Green Despill & Sheet Slicer (`vtracer-bridge.mjs`)
 *
 * Solves the classic single-pass posterization trade-off ("v37 33MB bloat" vs "v38 lost facial eyes/ink lines"):
 *   1. Pass 1 — Flat-Cel Paint Layer (`<g data-cel-layer="paint">`):
 *      Clean 16-20 color cel regions (`palettegen=stats_mode=diff` + `paletteuse=dither=none` + RDP simplification, ~50-85 KB).
 *   2. Pass 2 — High-Resolution Adaptive Ink-Line Layer (`<g data-cel-layer="ink">`):
 *      C-SIMD Difference-of-Gaussian (`gblur` + `grainextract`) dark ink contour & facial-feature extractor traced at 840px
 *      (~12-26 KB of `#1b1210` espresso ink strokes), restoring razor-sharp eyes, brows, noses, fingers, needles & architecture!
 *   3. Nuke-Style Chroma-Green Despill (`despillChromaGreen`):
 *      Suppresses 1px olive-green anti-aliased fringes (`g > max(r,b)`) on `#00FF00` green-screen poses & part-slots into warm umber.
 *   4. Preserves both `--profile lean` (v39 Dual-Channel Cel-Ink default, ~75-130 KB) and `--profile high_craft` (v37 full watercolor).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const DEFAULT_VF_CLI_V40 = "c:\\Users\\imjzq\\Projects\\vectorfilm\\target\\release\\vectorfilm-cli-v40.exe";
const DEFAULT_VF_CLI = "c:\\Users\\imjzq\\Projects\\vectorfilm\\target\\release\\vectorfilm-cli.exe";

export const VECTOR_NATIVE_CEL_STYLE_GUIDE = {
  protocol: "vector_native_ligne_claire_2tone_cel",
  positivePrompt:
    "Vector-native ligne-claire 2-tone hard-cel 2D animation art (Cartoon Saloon Song of the Sea / Wolfwalkers & crisp classic cel background style): " +
    "bold continuous closed dark espresso/charcoal ink outlines around every form, strict 2-tone or 3-tone hard-edge flat cel shading with razor-sharp shadow boundaries, " +
    "clean simplified large architectural & foliage color planes (group leaves into bold graphic silhouettes; suggest stonework with only 3-5 clean accent line seams).",
  negativeVectorPoisons:
    "STRICTLY FORBIDDEN: NO soft airbrush gradients, NO volumetric god-ray fog or mist haze, NO soft radial candle/moon glow gradients, " +
    "NO hundreds of tiny brick grids or noisy grass/leaf speckles, NO bokeh depth-of-field blur, NO dust motes, NO watercolor paper grain.",
};

export function buildVectorNativeCelPrompt(subjectPrompt, kind = "stage") {
  const framing =
    kind === "pose"
      ? "Full-body 2D cel character on solid uniform #00FF00 chroma-key green background, head-to-toe clearly visible with closed dark ink outlines and crisp 2-tone flat cel fills."
      : "Clean 16:9 widescreen 2D animation background plate, completely empty of movable characters/people/text.";
  return `${framing}\n${subjectPrompt}\n${VECTOR_NATIVE_CEL_STYLE_GUIDE.positivePrompt}\n${VECTOR_NATIVE_CEL_STYLE_GUIDE.negativeVectorPoisons}`;
}

export const TRACE_PROFILES = {
  lean: {
    id: "lean",
    label: "v43.3 防碎块丝滑清线+硬边大色块赛璐璐（默认，Lanczos 1:1 无损抽线、零迷彩等高线碎块）",
    celQuantize: true,
    dualInkLayer: true,
    medianRadius: 1,
    colors: 30,
    poseColors: 26,
    partColors: 18,
    maxDim: 920,
    poseMaxDim: 820,
    partMaxDim: 420,
    inkMaxDim: 1120,
    poseInkMaxDim: 920,
    partInkMaxDim: 520,
    inkDarkCeiling: 138,
    inkContrastMin: 11,
    minArea: 34,
    poseMinArea: 14,
    partMinArea: 8,
    simplify: 0.60,
    inlineSimplify: 0.50,
    lineEps: 0.18,
    rdpEps: 0.32,
    step: 0.15,
  },
  high_craft: {
    id: "high_craft",
    label: "v37 高精全彩手绘（保留全细节笔触，~800-1500 KB/幅）",
    celQuantize: false,
    dualInkLayer: false,
    medianRadius: 0,
    colors: 36,
    poseColors: 30,
    partColors: 24,
    maxDim: 780,
    poseMaxDim: 620,
    partMaxDim: 420,
    inkMaxDim: 920,
    poseInkMaxDim: 720,
    partInkMaxDim: 480,
    inkDarkCeiling: 118,
    inkContrastMin: 18,
    minArea: 14,
    poseMinArea: 10,
    partMinArea: 8,
    simplify: 0.72,
    inlineSimplify: 0.68,
    lineEps: 0.28,
    rdpEps: 0.36,
    step: 0.1,
  },
};

export function resolveVectorFilmCli(customPath = "") {
  const candidates = [
    customPath,
    process.env.VECTORFILM_CLI || "",
    DEFAULT_VF_CLI_V40,
    path.resolve(process.cwd(), "../vectorfilm/target/release/vectorfilm-cli-v40.exe"),
    DEFAULT_VF_CLI,
    path.resolve(process.cwd(), "../vectorfilm/target/release/vectorfilm-cli.exe"),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || "";
}

/**
 * Detect residual `#00FF00` / bright chroma-key green islands (enclosed gaps between arm & torso).
 */
export function isChromaGreenColor(r, g, b) {
  return (
    (g >= 115 && g > r * 1.32 && g > b * 1.34 && (g - Math.max(r, b)) >= 34) ||
    (g >= 72 && g > r * 1.40 && g > b * 1.65 && (g - r) >= 22 && (g - b) >= 32)
  );
}

/**
 * v39.0 Nuke/AE-style Chroma-Key Green Despill:
 * Eliminates dark olive-green anti-aliased fringes (`#42541e`) on `#00FF00` green-screen characters
 * by clamping excess green channel `g` above the warm `(r, b)` baseline back to natural umber/gold!
 */
export function despillChromaGreen(r, g, b) {
  const maxRb = Math.max(r, b);
  const warmLimit = Math.round(r * 0.78 + b * 0.22);
  if (g > maxRb + 4 && (g - Math.min(r, b)) >= 12) {
    return [r, Math.min(maxRb, Math.max(Math.min(r, b), warmLimit)), b];
  }
  return [r, g, b];
}

function rgbaToHexAndOpacity(rgba, applyDespill = false) {
  if (!Array.isArray(rgba) || rgba.length < 3) return { fill: "#000000", opacity: 1, r: 0, g: 0, b: 0 };
  let r = Math.max(0, Math.min(255, Math.round(Number(rgba[0]) || 0)));
  let g = Math.max(0, Math.min(255, Math.round(Number(rgba[1]) || 0)));
  let b = Math.max(0, Math.min(255, Math.round(Number(rgba[2]) || 0)));
  const origR = r, origG = g, origB = b;
  if (applyDespill && !isChromaGreenColor(origR, origG, origB)) {
    [r, g, b] = despillChromaGreen(r, g, b);
  }
  const a = rgba.length >= 4 ? Math.max(0, Math.min(255, Number(rgba[3]))) / 255 : 1;
  const hex = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  return { fill: hex, opacity: +a.toFixed(3), r: origR, g: origG, b: origB };
}

function pointLineDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function rdpSimplify(pts, eps) {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let index = 0;
  const [ax, ay] = pts[0];
  const [bx, by] = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointLineDist(pts[i][0], pts[i][1], ax, ay, bx, by);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > eps) {
    const left = rdpSimplify(pts.slice(0, index + 1), eps);
    const right = rdpSimplify(pts.slice(index), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[pts.length - 1]];
}

export function optimizeSvgPathD(d, opts = {}) {
  if (!d) return "";
  const lineEps = Number(opts.lineEps ?? 0.72);
  const rdpEps = Number(opts.rdpEps ?? 0.95);
  const step = Number(opts.step ?? 0.5);
  const snap = (v) => {
    const r = Math.round(v / step) * step;
    const fixed = Math.round(r * 10) / 10;
    return Object.is(fixed, -0) ? 0 : fixed;
  };
  const fmtPt = (x, y) => `${snap(x)},${snap(y)}`;

  const tokens = String(d).match(/[MCLZ]|-?\d+(?:\.\d+)?/gi);
  if (!tokens) return "";

  const out = [];
  let i = 0;
  let curX = 0, curY = 0, startX = 0, startY = 0;
  let lineChain = [];

  const flushLines = () => {
    if (lineChain.length <= 1) {
      lineChain = [];
      return;
    }
    const simplified = rdpSimplify(lineChain, rdpEps);
    for (let k = 1; k < simplified.length; k++) {
      const [lx, ly] = simplified[k];
      out.push(`L${fmtPt(lx, ly)}`);
    }
    lineChain = [];
  };

  while (i < tokens.length) {
    const cmd = tokens[i].toUpperCase();
    if (cmd === "M") {
      flushLines();
      const x = Number(tokens[i + 1] || 0);
      const y = Number(tokens[i + 2] || 0);
      curX = x; curY = y; startX = x; startY = y;
      out.push(`M${fmtPt(x, y)}`);
      i += 3;
    } else if (cmd === "L") {
      const x = Number(tokens[i + 1] || 0);
      const y = Number(tokens[i + 2] || 0);
      if (lineChain.length === 0) lineChain.push([curX, curY]);
      lineChain.push([x, y]);
      curX = x; curY = y;
      i += 3;
    } else if (cmd === "C") {
      const c1x = Number(tokens[i + 1] || 0), c1y = Number(tokens[i + 2] || 0);
      const c2x = Number(tokens[i + 3] || 0), c2y = Number(tokens[i + 4] || 0);
      const x = Number(tokens[i + 5] || 0), y = Number(tokens[i + 6] || 0);
      const segLen = Math.hypot(x - curX, y - curY);
      const d1 = pointLineDist(c1x, c1y, curX, curY, x, y);
      const d2 = pointLineDist(c2x, c2y, curX, curY, x, y);
      if (segLen < 1.35 || (d1 <= lineEps && d2 <= lineEps)) {
        if (lineChain.length === 0) lineChain.push([curX, curY]);
        lineChain.push([x, y]);
      } else {
        flushLines();
        out.push(`C${fmtPt(c1x, c1y)} ${fmtPt(c2x, c2y)} ${fmtPt(x, y)}`);
      }
      curX = x; curY = y;
      i += 7;
    } else if (cmd === "Z") {
      flushLines();
      out.push("Z");
      curX = startX; curY = startY;
      i += 1;
    } else {
      i += 1;
    }
  }
  flushLines();
  return out.join("");
}

export function compactSvgPathD(d) {
  return optimizeSvgPathD(d, { lineEps: 0.65, rdpEps: 0.85, step: 0.5 });
}

function shiftSvgPathY(d, dy) {
  if (!d || Math.abs(dy) < 0.05) return d;
  return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, xs, ys) => {
    const ny = Math.round((Number(ys) + dy) * 10) / 10;
    return `${xs},${ny}`;
  });
}

function extractRawColor(part) {
  const fillObj = part?.shape?.fill;
  return (
    (Array.isArray(fillObj?.color) ? fillObj.color : null) ||
    (Array.isArray(fillObj) ? fillObj : null) ||
    fillObj?.color?.Static ||
    fillObj?.Static ||
    fillObj?.Solid?.color?.Static ||
    (Array.isArray(fillObj?.Solid?.color) ? fillObj.Solid.color : null) ||
    [0, 0, 0, 255]
  );
}

/**
 * Convert a `VectorSymbol` JSON (+ optional high-res `inkPaths` overlay) into ultra-lean pure SVG markup!
 */
export function vectorSymbolToSvg(symbol, opts = {}) {
  const kind = opts.kind || "stage";
  const isInlineFragment = kind === "pose" || kind === "part" || kind === "part_top";
  const stripChromaIslands = Boolean(opts.stripChromaIslands ?? isInlineFragment);
  const despillGreen = Boolean(opts.despillGreen ?? isInlineFragment);
  const livingOverlay = opts.livingOverlaySvg || "";
  const foregroundOverlay = opts.foregroundLayerSvg || "";
  const inkPaths = Array.isArray(opts.inkPaths) ? opts.inkPaths : [];
  const parts = Array.isArray(symbol?.parts) ? symbol.parts : [];
  const targetHeight = Number(opts.targetHeight || 112);

  const optCfg = isInlineFragment
    ? { lineEps: Number(opts.lineEps ?? 0.16), rdpEps: Number(opts.rdpEps ?? 0.28), step: Number(opts.step ?? 0.1) }
    : { lineEps: Number(opts.lineEps ?? 0.20), rdpEps: Number(opts.rdpEps ?? 0.36), step: Number(opts.step ?? 0.15) };

  const pathEls = [];
  for (const part of parts) {
    const rawD = part?.shape?.d;
    if (!rawD || typeof rawD !== "string" || rawD.length < 4) continue;
    const rawColor = extractRawColor(part);
    const { fill, opacity, r, g, b } = rgbaToHexAndOpacity(rawColor, despillGreen);
    if (opacity <= 0.03) continue;
    if (stripChromaIslands && isChromaGreenColor(r, g, b)) continue;
    let d = optimizeSvgPathD(rawD, optCfg);
    if (!d || d.length < 6) continue;
    if (kind === "part_top") d = shiftSvgPathY(d, targetHeight);
    const opAttr = opacity < 0.99 ? ` fill-opacity="${opacity}"` : "";
    pathEls.push(`<path d="${d}" fill="${fill}"${opAttr}/>`);
  }

  const allPaths = inkPaths.length > 0 ? pathEls.concat(inkPaths) : pathEls;

  if (isInlineFragment) {
    const attrName = kind === "pose" ? "data-traced-pose" : "data-traced-part";
    return `<g ${attrName}="${symbol?.id || kind}" stroke="none">${allPaths.join("")}</g>`;
  }

  const width = Number(opts.width || 1280);
  const height = Number(opts.height || 720);
  const cx = +(width * 0.5).toFixed(1);
  const cy = +(height * 0.5).toFixed(1);
  const bgFill = opts.backdropColor || "#0b1326";

  // Keep all static paint + ink `<path>` elements directly inside the single `<g transform="translate(640,360)">`
  // so `loadDeduplicatedSvgPlate` pools BOTH paint and ink together in `<defs>`!
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<rect width="${width}" height="${height}" fill="${bgFill}"/>
<g id="${symbol?.id || "vtraced_art"}" transform="translate(${cx},${cy})">${allPaths.join("")}</g>${foregroundOverlay}${livingOverlay}
</svg>`;
}

/**
 * v40.0 Smooth True-Dark-Ink Cartoon Line Extractor (`extractHighResInkPaths`):
 * Unlike raw Difference-of-Gaussian (which hallucinated messy scratchy flecks across light clouds, cheeks & walls),
 * this strictly gates on GENUINE dark cartoon ink pixels (`Y <= inkDarkCeiling` AND `localMean - Y >= inkContrastMin`),
 * smooths micro-jaggies via edge-preserving `median=radius=1`, and fits flowing cubic Bézier curves!
 */
function extractHighResInkPaths(absInRaw, vfCli, {
  id,
  kind,
  isInline,
  cropPrefix,
  inkMaxDim,
  inkDarkCeiling = 118,
  inkContrastMin = 18,
  targetHeight,
  canvasCover,
  tolerance,
  inkColor = "#2b1b14",
  inkOpacity = 0.88,
}) {
  const uid = `ink_${id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const tmpInkPng = path.join(os.tmpdir(), `cinevec_${uid}.png`);
  const tmpInkJson = path.join(os.tmpdir(), `cinevec_${uid}.symbol.json`);
  const diffGate = 128 + Number(inkContrastMin);
  // Pre-scale with Lanczos inside FFmpeg so `vectorfilm-cli` traces 1:1 (bypassing nearest-neighbor row/column skipping on 1-2px ink lines!)
  const inkScaleExpr = `scale=w='min(${inkMaxDim},iw)':h='min(${inkMaxDim},ih)':force_original_aspect_ratio=decrease:flags=lanczos,`;

  try {
    let fg;
    if (isInline) {
      fg =
        `[0:v]${cropPrefix}${inkScaleExpr}format=rgba,split=2[raw][keysrc];` +
        `[keysrc]colorkey=0x00ff00:0.29:0.0,split=2[fg_ref][fg1];` +
        `color=c=0xd8d8d8:s=16x16[neutral_bg];[neutral_bg][fg_ref]scale=rw:rh[nbg];` +
        `[nbg][fg1]overlay=format=auto,format=gray,split=3[graw][ga][gb];` +
        `[ga]gblur=sigma=2.6[gbl];[gbl][gb]blend=all_mode=grainextract[gdiff];` +
        `[graw][gdiff]blend=all_expr='if(lte(A,${inkDarkCeiling})*gte(B,${diffGate}),16,236)',format=rgb24[ink_rgb];` +
        `[raw]colorkey=0x00ff00:0.29:0.0,alphaextract,format=gray[fg_mask];` +
        `[ink_rgb][fg_mask]alphamerge,split=2[mc_ref][mc];` +
        `color=c=0x00ff00:s=16x16[green_bg];[green_bg][mc_ref]scale=rw:rh[gbg];` +
        `[gbg][mc]overlay=format=auto,format=rgba`;
    } else {
      fg =
        `[0:v]${cropPrefix}${inkScaleExpr}format=gray,split=3[graw][ga][gb];` +
        `[ga]gblur=sigma=2.8[gbl];[gbl][gb]blend=all_mode=grainextract[gdiff];` +
        `[graw][gdiff]blend=all_expr='if(lte(A,${inkDarkCeiling})*gte(B,${diffGate}),16,255)',format=rgba`;
    }

    const conv = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", absInRaw, "-lavfi", fg, "-frames:v", "1", "-update", "1", tmpInkPng], {
      encoding: "utf8",
      timeout: 25000,
    });
    if (conv.status !== 0 || !fs.existsSync(tmpInkPng)) return [];

    const args = [
      "trace-image",
      "--id", `${id}_ink`,
      "--cutout",
      "--colors", isInline ? "4" : "2",
      "--max-dim", String(inkMaxDim),
      "--simplify", isInline ? "0.40" : "0.48",
      "--min-area", isInline ? "2" : "5",
      "--tolerance", String(tolerance),
      "--out", tmpInkJson,
    ];
    if (isInline) {
      args.push("--chroma-key", "--bottom-pivot", "--target-height", String(targetHeight));
    } else {
      args.push("--canvas-cover", canvasCover || "1280x720");
    }
    args.push(tmpInkPng);

    let tr = spawnSync(vfCli, args, { encoding: "utf8", timeout: 45000 });
    if (tr.status !== 0 && args.includes("--cutout")) {
      tr = spawnSync(vfCli, args.filter((a) => a !== "--cutout"), { encoding: "utf8", timeout: 45000 });
    }
    if (tr.status !== 0 || !fs.existsSync(tmpInkJson)) return [];

    const sym = JSON.parse(fs.readFileSync(tmpInkJson, "utf8"));
    const optCfg = isInline
      ? { lineEps: 0.14, rdpEps: 0.24, step: 0.1 }
      : { lineEps: 0.18, rdpEps: 0.30, step: 0.15 };

    const inkEls = [];
    for (const part of sym.parts || []) {
      const rawD = part?.shape?.d;
      if (!rawD || rawD.length < 4) continue;
      const [r, g, b, a = 255] = extractRawColor(part);
      if (a < 20) continue;
      if (isChromaGreenColor(r, g, b)) continue;
      if (r < 95 && g < 95 && b < 95) {
        let d = optimizeSvgPathD(rawD, optCfg);
        if (!d || d.length < 6) continue;
        if (kind === "part_top") d = shiftSvgPathY(d, targetHeight);
        inkEls.push(`<path d="${d}" fill="${inkColor}" fill-rule="evenodd" fill-opacity="${inkOpacity}"/>`);
      }
    }
    return inkEls;
  } finally {
    try { fs.unlinkSync(tmpInkPng); } catch {}
    try { fs.unlinkSync(tmpInkJson); } catch {}
  }
}

/**
 * Trace any raster image into a pure-vector SVG via v39 Dual-Channel Cel-Ink (or v37 `high_craft`) + `vectorfilm-cli.exe`.
 */
export function tracePngToPureVectorSvg(inputImagePath, outSvgPath, opts = {}) {
  const vfCli = resolveVectorFilmCli(opts.vfCliPath);
  if (!vfCli) {
    throw new Error("vectorfilm-cli.exe not found. Build `vectorfilm` (`cargo build --release`) or set VECTORFILM_CLI.");
  }
  const absInRaw = path.resolve(inputImagePath);
  if (!fs.existsSync(absInRaw)) {
    throw new Error(`Input image not found: ${absInRaw}`);
  }

  const kind = opts.kind || "stage"; // "stage" | "hero" | "pose" | "part" | "part_top"
  const isPart = kind === "part" || kind === "part_top";
  const isInline = kind === "pose" || isPart;
  const id = opts.id || path.basename(outSvgPath || inputImagePath, path.extname(outSvgPath || inputImagePath));

  const profileKey = opts.profile === "high_craft" || opts.profile === "v37" ? "high_craft" : "lean";
  const prof = TRACE_PROFILES[profileKey];
  const preserveAccents = Boolean(opts.preserveAccents);
  const colors = Number(opts.colors ?? (preserveAccents ? Math.max(30, prof.colors) : isPart ? prof.partColors : kind === "pose" ? prof.poseColors : prof.colors));
  const paletteColors = Number(opts.paletteColors ?? Math.min(48, colors + 8));
  const maxDim = Number(opts.maxDim ?? (preserveAccents ? Math.max(640, prof.maxDim) : isPart ? prof.partMaxDim : kind === "pose" ? prof.poseMaxDim : prof.maxDim));
  const simplify = Number(opts.simplify ?? (isInline ? prof.inlineSimplify : prof.simplify));
  const minArea = Number(opts.minArea ?? (preserveAccents ? Math.min(14, prof.minArea) : isPart ? prof.partMinArea : kind === "pose" ? prof.poseMinArea : prof.minArea));
  const tolerance = Number(opts.tolerance ?? 36);
  const targetHeight = Number(opts.targetHeight ?? (kind === "part" ? 58 : kind === "part_top" ? 112 : 248));
  const dualInk = opts.dualInkLayer !== undefined ? Boolean(opts.dualInkLayer) : prof.dualInkLayer;

  const uid = `${id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const tmpPng = path.join(os.tmpdir(), `cinevec_cel_${uid}.png`);
  const cropPrefix = opts.cropFilter ? `${opts.cropFilter},` : "";
  // Pre-scale with Lanczos inside FFmpeg (`<= maxDim`) so Rust `trace_image` runs at `scale = 1.0` without nearest-neighbor aliasing!
  const paintScaleExpr = `scale=w='min(${maxDim},iw)':h='min(${maxDim},ih)':force_original_aspect_ratio=decrease:flags=lanczos,`;
  const celQuantize = !preserveAccents && (opts.celQuantize !== undefined ? Boolean(opts.celQuantize) : prof.celQuantize);
  const ffArgs = ["-v", "error", "-y", "-i", absInRaw];
  if (celQuantize) {
    // Use `stats_mode=full` (NOT GIF frame-diff `stats_mode=diff`!) + gentle 1px median denoise to keep flat cel regions cohesive without camouflage banding!
    const medFilter = prof.medianRadius ? `median=radius=${prof.medianRadius},` : "";
    const fg = `[0:v]${cropPrefix}${paintScaleExpr}${medFilter}hqdn3d=4:3:6:4,split[s0][s1];[s0]palettegen=max_colors=${paletteColors}:stats_mode=full[p];[s1][p]paletteuse=dither=none`;
    ffArgs.push("-lavfi", fg, tmpPng);
  } else {
    const medFilter = isInline ? "median=radius=1," : "median=radius=1,";
    const vf = `${cropPrefix}${paintScaleExpr}${opts.denoise === false ? "null" : `${medFilter}hqdn3d=4:3:6:4`}`;
    ffArgs.push("-vf", vf, tmpPng);
  }

  const conv = spawnSync("ffmpeg", ffArgs, { encoding: "utf8", timeout: 25000 });
  if (conv.status !== 0 || !fs.existsSync(tmpPng)) {
    throw new Error(`ffmpeg cel-quantize failed for ${absInRaw}: ${conv.stderr}`);
  }

  const tmpSymbolJson = path.join(os.tmpdir(), `cinevec_vtrace_${uid}.symbol.json`);
  const args = [
    "trace-image",
    "--id", id,
    "--colors", String(colors),
    "--max-dim", String(maxDim),
    "--simplify", String(simplify),
    "--min-area", String(minArea),
    "--tolerance", String(tolerance),
    "--out", tmpSymbolJson,
  ];

  if (isInline) {
    args.push("--chroma-key", "--bottom-pivot", "--target-height", String(targetHeight));
  } else {
    const cover = opts.canvasCover || "1280x720";
    args.push("--canvas-cover", cover);
  }
  args.push(tmpPng);

  try {
    const res = spawnSync(vfCli, args, { encoding: "utf8", timeout: 60000 });
    if (res.status !== 0 || !fs.existsSync(tmpSymbolJson)) {
      throw new Error(`vectorfilm-cli trace-image failed (code=${res.status}): ${res.stderr || res.stdout}`);
    }
    const symbol = JSON.parse(fs.readFileSync(tmpSymbolJson, "utf8"));

    const inkPaths = dualInk
      ? extractHighResInkPaths(absInRaw, vfCli, {
          id,
          kind,
          isInline,
          cropPrefix,
          inkMaxDim: Number(opts.inkMaxDim ?? (isPart ? prof.partInkMaxDim : kind === "pose" ? prof.poseInkMaxDim : prof.inkMaxDim)),
          inkDarkCeiling: Number(opts.inkDarkCeiling ?? prof.inkDarkCeiling ?? 74),
          inkContrastMin: Number(opts.inkContrastMin ?? prof.inkContrastMin ?? 14),
          targetHeight,
          canvasCover: opts.canvasCover || "1280x720",
          tolerance,
          inkColor: opts.inkColor || "#2b1b14",
          inkOpacity: Number(opts.inkOpacity ?? 0.88),
        })
      : [];

    const svg = vectorSymbolToSvg(symbol, {
      kind,
      targetHeight,
      inkPaths,
      stripChromaIslands: opts.stripChromaIslands ?? isInline,
      despillGreen: opts.despillGreen ?? isInline,
      livingOverlaySvg: opts.livingOverlaySvg || "",
      foregroundLayerSvg: opts.foregroundLayerSvg || "",
      backdropColor: opts.backdropColor || "#0b1326",
      lineEps: opts.lineEps ?? prof.lineEps,
      rdpEps: opts.rdpEps ?? prof.rdpEps,
      step: opts.step ?? prof.step,
    });

    if (outSvgPath) {
      const absOut = path.resolve(outSvgPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      fs.writeFileSync(absOut, svg, "utf8");
    }
    const pathCount = (svg.match(/<path\b/g) || []).length;
    return {
      symbolId: symbol.id,
      profile: profileKey,
      regionCount: pathCount,
      inkPathCount: inkPaths.length,
      svgBytes: Buffer.byteLength(svg, "utf8"),
      svgKB: +(Buffer.byteLength(svg, "utf8") / 1024).toFixed(1),
      outSvgPath: outSvgPath ? path.resolve(outSvgPath) : null,
      svg,
    };
  } finally {
    try { fs.unlinkSync(tmpSymbolJson); } catch {}
    try { fs.unlinkSync(tmpPng); } catch {}
  }
}

export function probeImageDimensions(imagePath) {
  const res = spawnSync(
    "ffprobe",
    ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", path.resolve(imagePath)],
    { encoding: "utf8", timeout: 10000 }
  );
  const m = String(res.stdout || "").trim().match(/^(\d+)x(\d+)/);
  if (!m) throw new Error(`Unable to probe dimensions of ${imagePath}: ${res.stderr || res.stdout}`);
  return { width: Number(m[1]), height: Number(m[2]) };
}

export function traceGridSheetToSvgs(sheetImagePath, opts = {}) {
  const absSheet = path.resolve(sheetImagePath);
  const { width, height } = probeImageDimensions(absSheet);
  const cols = Math.max(1, Number(opts.cols || 2));
  const rows = Math.max(1, Number(opts.rows || 2));
  const marginPct = Number(opts.trimMarginPct ?? 0.024);

  const cellW = width / cols;
  const cellH = height / rows;
  const cells = Array.isArray(opts.cells) && opts.cells.length > 0
    ? opts.cells
    : Array.from({ length: cols * rows }, (_, idx) => ({
        index: idx,
        id: `${opts.baseId || path.basename(absSheet, path.extname(absSheet))}_${idx}`,
        kind: opts.kind || "hero",
        outSvgPath: opts.outDir ? path.join(opts.outDir, `${opts.baseId || "cell"}_${idx}.svg`) : null,
      }));

  const results = [];
  cells.forEach((cell, idx) => {
    if (!cell || cell.skip) return;
    const cIdx = Number.isFinite(Number(cell.index)) ? Number(cell.index) : idx;
    const col = Number.isFinite(Number(cell.col)) ? Number(cell.col) : (cIdx % cols);
    const row = Number.isFinite(Number(cell.row)) ? Number(cell.row) : Math.floor(cIdx / cols);
    const mx = Math.round(cellW * (cell.trimMarginPct ?? marginPct));
    const my = Math.round(cellH * (cell.trimMarginPct ?? marginPct));
    const x = Math.round(col * cellW) + mx;
    const y = Math.round(row * cellH) + my;
    const cw = Math.max(16, Math.round(cellW) - mx * 2);
    const ch = Math.max(16, Math.round(cellH) - my * 2);
    const cropFilter = `crop=${cw}:${ch}:${x}:${y}`;

    const outSvg = cell.outSvgPath || cell.out || (opts.outDir ? path.join(opts.outDir, `${cell.id || `cell_${cIdx}`}.svg`) : null);
    const traced = tracePngToPureVectorSvg(absSheet, outSvg, {
      ...opts,
      ...cell,
      id: cell.id || (outSvg ? path.basename(outSvg, ".svg") : `cell_${cIdx}`),
      cropFilter,
    });
    results.push({ index: cIdx, col, row, ...traced });
  });

  return {
    sheetImagePath: absSheet,
    cols,
    rows,
    panelCount: results.length,
    totalKB: +results.reduce((s, r) => s + r.svgKB, 0).toFixed(1),
    results,
  };
}
