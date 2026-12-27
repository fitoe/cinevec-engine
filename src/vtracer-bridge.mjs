/**
 * @cinevec/engine v37.0 — Native Rust `VisionCortex VTracer` Image-to-Pure-Vector Bridge (`vtracer-bridge.mjs`)
 *
 * Bridges AI Visual Concept Art / Pose Sheets (PNG) -> `vectorfilm-cli.exe trace-image` (VisionCortex vtracer + kurbo)
 * -> 100% pure-vector cubic-Bézier SVG stages, hero keyframes, and bottom-pivoted character pose symbols!
 *
 * Eliminates LLM hand-typed geometric `<polygon>` clipart & hardcoded JS capsule-dolls forever,
 * while preserving 100% pure-vector infinite resolution, tiny size, and 24fps scene-graph composability.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const DEFAULT_VF_CLI = "c:\\Users\\imjzq\\Projects\\vectorfilm\\target\\release\\vectorfilm-cli.exe";

export function resolveVectorFilmCli(customPath = "") {
  const candidates = [
    customPath,
    process.env.VECTORFILM_CLI || "",
    DEFAULT_VF_CLI,
    path.resolve(process.cwd(), "../vectorfilm/target/release/vectorfilm-cli.exe"),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || "";
}

function rgbaToHexAndOpacity(rgba) {
  if (!Array.isArray(rgba) || rgba.length < 3) return { fill: "#000000", opacity: 1 };
  const r = Math.max(0, Math.min(255, Math.round(Number(rgba[0]) || 0)));
  const g = Math.max(0, Math.min(255, Math.round(Number(rgba[1]) || 0)));
  const b = Math.max(0, Math.min(255, Math.round(Number(rgba[2]) || 0)));
  const a = rgba.length >= 4 ? Math.max(0, Math.min(255, Number(rgba[3]))) / 255 : 1;
  const hex = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  return { fill: hex, opacity: +a.toFixed(3), r, g, b };
}

/**
 * Detect residual `#00FF00` / bright chroma-key green islands (e.g. enclosed gaps between arm & torso
 * or sword hilt & hip that edge flood-fill could not reach).
 */
export function isChromaGreenColor(r, g, b) {
  return g >= 135 && g > r * 1.42 && g > b * 1.42 && (g - Math.max(r, b)) >= 48;
}

/** Compact verbose 6-decimal Rust f32 SVG coordinates (`-312.40002 -> -312.4`, `18.00 -> 18`) for 5x smaller crisp SVG files */
export function compactSvgPathD(d) {
  if (!d) return "";
  return String(d).replace(/-?\d+\.\d+/g, (numStr) => {
    const rounded = Math.round(Number(numStr) * 10) / 10;
    return String(rounded);
  });
}

/**
 * Convert a `VectorSymbol` JSON emitted by `vectorfilm-cli trace-image` into pure SVG markup!
 *   - `kind === "stage"` or `"hero"` (`canvasCover: "1280x720"`): wraps paths in `<g transform="translate(640,360)">` inside `viewBox="0 0 1280 720"`.
 *   - `kind === "pose"` (`bottomPivot: true, chromaKey: true`): emits an inline-embeddable pure-vector `<g data-traced-pose="...">` group anchored at `(0, 0)` feet!
 */
export function vectorSymbolToSvg(symbol, opts = {}) {
  const kind = opts.kind || "stage";
  const stripChromaIslands = Boolean(opts.stripChromaIslands ?? (kind === "pose"));
  const livingOverlay = opts.livingOverlaySvg || "";
  const foregroundOverlay = opts.foregroundLayerSvg || "";
  const parts = Array.isArray(symbol?.parts) ? symbol.parts : [];

  const pathEls = [];
  for (const part of parts) {
    const rawD = part?.shape?.d;
    if (!rawD || typeof rawD !== "string" || rawD.length < 4) continue;
    const fillObj = part?.shape?.fill;
    const rawColor =
      (Array.isArray(fillObj?.color) ? fillObj.color : null) ||
      (Array.isArray(fillObj) ? fillObj : null) ||
      fillObj?.color?.Static ||
      fillObj?.Static ||
      fillObj?.Solid?.color?.Static ||
      (Array.isArray(fillObj?.Solid?.color) ? fillObj.Solid.color : null) ||
      [0, 0, 0, 255];
    const { fill, opacity, r, g, b } = rgbaToHexAndOpacity(rawColor);
    if (opacity <= 0.03) continue;
    if (stripChromaIslands && isChromaGreenColor(r, g, b)) continue;
    const d = compactSvgPathD(rawD);
    const opAttr = opacity < 0.99 ? ` fill-opacity="${opacity}"` : "";
    pathEls.push(`<path d="${d}" fill="${fill}"${opAttr}/>`);
  }

  if (kind === "pose") {
    return `<g data-traced-pose="${symbol?.id || "pose"}" stroke="none">${pathEls.join("")}</g>`;
  }

  const width = Number(opts.width || 1280);
  const height = Number(opts.height || 720);
  const cx = +(width * 0.5).toFixed(1);
  const cy = +(height * 0.5).toFixed(1);
  const bgFill = opts.backdropColor || "#0b1326";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="${bgFill}"/>
  <g id="${symbol?.id || "vtraced_art"}" transform="translate(${cx},${cy})">
    ${pathEls.join("\n    ")}
  </g>
  ${foregroundOverlay}
  ${livingOverlay}
</svg>`;
}

/**
 * Trace any raster PNG image into a pure-vector SVG file (or inline pose fragment) via `vectorfilm-cli.exe trace-image`.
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

  const kind = opts.kind || "stage"; // "stage" | "hero" | "pose"
  const id = opts.id || path.basename(outSvgPath || inputImagePath, path.extname(outSvgPath || inputImagePath));
  const colors = Number(opts.colors ?? (kind === "pose" ? 26 : 32));
  const maxDim = Number(opts.maxDim ?? (kind === "pose" ? 560 : 760));
  const simplify = Number(opts.simplify ?? (kind === "pose" ? 0.68 : 0.72));
  const minArea = Number(opts.minArea ?? (kind === "pose" ? 12 : 16));
  const tolerance = Number(opts.tolerance ?? 56);

  // Pre-clean JPEG/brush micro-speckle via FFmpeg spatial cel-smoother (`hqdn3d`) -> lossless PNG for crisp VTracer regions!
  const tmpPng = path.join(os.tmpdir(), `cinevec_in_${id}_${Date.now()}.png`);
  const vfFilter = opts.denoise === false ? "null" : "hqdn3d=5:4:7:6";
  const conv = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", absInRaw, "-vf", vfFilter, tmpPng], { encoding: "utf8", timeout: 20000 });
  if (conv.status !== 0 || !fs.existsSync(tmpPng)) {
    throw new Error(`ffmpeg PNG conversion failed for ${absInRaw}: ${conv.stderr}`);
  }
  const absIn = tmpPng;

  const tmpSymbolJson = path.join(os.tmpdir(), `cinevec_vtrace_${id}_${Date.now()}.symbol.json`);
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

  if (kind === "pose") {
    args.push("--chroma-key", "--bottom-pivot");
    const targetHeight = Number(opts.targetHeight ?? 242);
    args.push("--target-height", String(targetHeight));
  } else {
    const cover = opts.canvasCover || "1280x720";
    args.push("--canvas-cover", cover);
  }
  args.push(absIn);

  try {
    const res = spawnSync(vfCli, args, { encoding: "utf8", timeout: 60000 });
    if (res.status !== 0 || !fs.existsSync(tmpSymbolJson)) {
      throw new Error(`vectorfilm-cli trace-image failed (code=${res.status}): ${res.stderr || res.stdout}`);
    }
    const symbol = JSON.parse(fs.readFileSync(tmpSymbolJson, "utf8"));
    const svg = vectorSymbolToSvg(symbol, {
      kind,
      stripChromaIslands: opts.stripChromaIslands ?? (kind === "pose"),
      livingOverlaySvg: opts.livingOverlaySvg || "",
      foregroundLayerSvg: opts.foregroundLayerSvg || "",
      backdropColor: opts.backdropColor || "#0b1326",
    });

    if (outSvgPath) {
      const absOut = path.resolve(outSvgPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      fs.writeFileSync(absOut, svg, "utf8");
    }
    return {
      symbolId: symbol.id,
      regionCount: (symbol.parts || []).length,
      svgBytes: Buffer.byteLength(svg, "utf8"),
      outSvgPath: outSvgPath ? path.resolve(outSvgPath) : null,
      svg,
    };
  } finally {
    try { fs.unlinkSync(tmpSymbolJson); } catch {}
    if (tmpPng) { try { fs.unlinkSync(tmpPng); } catch {} }
  }
}
