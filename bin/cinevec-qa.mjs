#!/usr/bin/env node
/**
 * Physical Anti-Laziness VF02 Quality Gate (`scripts/vf-quality-gate.mjs`)
 *
 * Inspects ANY `.vf` (VF02) binary directly by unpacking its real header, cover,
 * compressed scene JSON, and media pool. Hard-blocks (exit 1) any shortcutted /
 * flattened-PPT / static-image / zero-VFX / blank-cover film BEFORE publishing!
 *
 * Usage:
 *   node scripts/vf-quality-gate.mjs <path-to-film.vf>
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export const REQUIRED_LIMBS = [
  "arm_back",
  "arm_front",
  "leg_back",
  "leg_front",
  "foot_back",
  "foot_front",
];

/**
 * Lock 9 — Anatomical Limb-Completeness Gate:
 * Inspects a `.tsx` / `.svg` character file (or directory of character files) to verify
 * that every full-body puppet either uses `@cinevec/engine`'s `<FullBodyRig>` OR explicitly
 * renders all 6 required limbs (`arm_back`, `arm_front`, `leg_back`, `leg_front`, `foot_back`, `foot_front`).
 */
export function auditRigCompleteness(targetPath) {
  const stat = fs.statSync(targetPath);
  const files = [];
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
      const full = path.join(targetPath, entry.name);
      if (entry.isFile() && /\.(tsx|jsx|svg)$/i.test(entry.name)) files.push(full);
    }
  } else {
    files.push(targetPath);
  }

  const failures = [];
  const checked = [];
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const usesEngineRig = /<FullBodyRig\b/.test(src);
    const missing = REQUIRED_LIMBS.filter((limb) => !new RegExp(`data-limb=["']${limb}["']`).test(src));
    const isExplicitCloseup = /@rig-allow-closeup|framing=["'](MCU|CU|ECU)["']/.test(src);

    // Seamless two-pass limb check: manual data-limb groups must NOT stack multiple <line> segments
    // (which causes visible dark cap seams at elbows/knees). Use continuous <polyline> or <path>!
    const segmentedLimbs = [];
    if (!usesEngineRig && missing.length === 0) {
      const limbBlocks = src.match(/<g[^>]*data-limb=["'][^"']+["'][^>]*>[\s\S]*?<\/g>/g) || [];
      for (const blk of limbBlocks) {
        const limbName = (blk.match(/data-limb=["']([^"']+)["']/) || [])[1] || "limb";
        const lineCount = (blk.match(/<line\b/g) || []).length;
        const hasContinuous = /<(polyline|path)\b/.test(blk);
        if (lineCount >= 4 && !hasContinuous) {
          segmentedLimbs.push(limbName);
        }
      }
    }

    // Dialogue facing check: forbid explicit action="talk" + view="front" unless directToCamera is opted in
    const badFrontDialogue =
      /<FullBodyRig\b[^>]*action=["']talk["'][^>]*view=["']front["'][^>]*>/g.test(src) &&
      !/directToCamera/.test(src);

    const passed =
      (usesEngineRig || missing.length === 0 || isExplicitCloseup) &&
      segmentedLimbs.length === 0 &&
      !badFrontDialogue;
    checked.push({ file: path.basename(file), usesEngineRig, missing, segmentedLimbs, badFrontDialogue, passed });
    if (missing.length > 0 && !usesEngineRig && !isExplicitCloseup) {
      failures.push(
        `LIMB_INCOMPLETE_FAIL (${path.basename(file)}): missing [${missing.join(", ")}]. Use <FullBodyRig> from "@cinevec/engine" or render all 6 required limbs!`
      );
    }
    if (segmentedLimbs.length > 0) {
      failures.push(
        `LIMB_SEGMENTED_SEAM_FAIL (${path.basename(file)}): [${segmentedLimbs.join(", ")}] use multi-<line> segments causing elbow/knee seams. Use continuous two-pass <polyline> or <path>!`
      );
    }
    if (badFrontDialogue) {
      failures.push(
        `DIALOGUE_FRONT_VIEW_FAIL (${path.basename(file)}): action="talk" with view="front" without directToCamera! Use view="three_quarter" or pass lookAtX.`
      );
    }
  }
  return { passed: failures.length === 0, failures, checked };
}

export function auditVfBinary(vfPath) {
  const b = fs.readFileSync(vfPath);
  const failures = [];
  const metrics = {};

  if (b.length < 22 || b.slice(0, 4).toString("ascii") !== "VF02") {
    return { passed: false, failures: ["Invalid VF02 magic header"], metrics };
  }

  const flags = b[4];
  const width = b.readUInt16LE(6);
  const height = b.readUInt16LE(8);
  const payloadLen = b.readUInt32LE(16);
  let off = 20;
  let coverBytes = 0;

  if ((flags & 0x02) !== 0) {
    const mlen = b[off++];
    off += mlen;
    coverBytes = b.readUInt32LE(off);
    off += 4 + coverBytes;
  }

  const rawPayload = (flags & 0x01) !== 0
    ? zlib.inflateSync(b.subarray(off, off + payloadLen))
    : b.subarray(off, off + payloadLen);
  const doc = JSON.parse(rawPayload.toString("utf8"));

  const mediaOff = off + payloadLen;
  const mediaCount = mediaOff + 2 <= b.length ? b.readUInt16LE(mediaOff) : 0;

  const shots = doc.shots || [];
  let totalLayers = 0;
  let vfxLayers = 0;
  let animatedShots = 0;
  let skeletalAnimLayers = 0;
  let silentShots = 0;
  let badGradientCount = 0;
  let extremeZoomShots = 0;
  const durations = [];
  const checkFillSchema = (fill) => {
    if (!fill || typeof fill !== "object") return;
    if (fill.kind === "radial_gradient" && ("color_start" in fill || "color_end" in fill || (!fill.color_inner && !fill.stops?.length))) {
      badGradientCount++;
    }
    if (fill.kind === "linear_gradient" && ("color_inner" in fill || "color_outer" in fill)) {
      badGradientCount++;
    }
  };

  for (const s of shots) {
    durations.push(Number(s.duration || 0));
    const layers = s.layers || [];
    totalLayers += layers.length;

    const isAnimField = (v) =>
      (v && typeof v === "object" && Array.isArray(v.keyframes) && v.keyframes.length > 1) ||
      (Array.isArray(v) && typeof v[0] === "object");

    let shotHasMotion = false;
    if (s.camera) {
      if (isAnimField(s.camera.zoom) || isAnimField(s.camera.position)) shotHasMotion = true;
      const zVals = isAnimField(s.camera.zoom)
        ? s.camera.zoom.keyframes.map((k) => Number(k[1] || 1))
        : [Number(s.camera.zoom || 1)];
      if (Math.max(...zVals) >= 3.2) extremeZoomShots++;
    }
    let shotHasText = false;
    for (const l of layers) {
      checkFillSchema(l.vector_shape?.fill || l.fill);
      if (l.text && l.text.content) shotHasText = true;
      if (l.fx || l.particles || l.blend_mode || (l.id && /vfx|glow|particle|rain|snow|spark|light|beam|ring|dust|vig|weather/i.test(l.id))) {
        vfxLayers++;
      }
      const tr = l.transform || {};
      const hasPathMorph = Array.isArray(l.vector_shape?.path_keyframes) && l.vector_shape.path_keyframes.length > 1;
      const hasRotAnim = isAnimField(tr.rotation);
      if (hasPathMorph || hasRotAnim) skeletalAnimLayers++;
      if (isAnimField(tr.position) || isAnimField(tr.scale) || hasRotAnim || hasPathMorph) shotHasMotion = true;
    }
    if (shotHasMotion) animatedShots++;
    if (!shotHasText) silentShots++;
  }

  // Also check if any VectorSymbol has multi-frame path_keyframes OR articulated sub-layers with rotation/duration
  let morphingSymbols = 0;
  let articulatedSymbols = 0;
  for (const sym of doc.symbols || []) {
    if ((sym.parts || []).some((p) => (p.shape?.path_keyframes?.length || 0) > 1)) {
      morphingSymbols++;
    }
    for (const l of sym.layers || []) checkFillSchema(l.vector_shape?.fill || l.fill);
    if (Number(sym.duration || 0) > 0 && (sym.layers || []).length >= 4) {
      articulatedSymbols++;
    }
  }
  if (morphingSymbols > 0) animatedShots = Math.max(animatedShots, morphingSymbols);

  const avgLayers = shots.length ? +(totalLayers / shots.length).toFixed(1) : 0;
  const animRatio = shots.length ? +(animatedShots / shots.length).toFixed(2) : 0;
  const silentRatio = shots.length ? +(silentShots / shots.length).toFixed(2) : 0;
  const minDur = durations.length ? Math.min(...durations) : 0;
  const maxDur = durations.length ? Math.max(...durations) : 0;

  Object.assign(metrics, {
    resolution: `${width}x${height}`,
    durationSec: +Number(doc.duration || 0).toFixed(1),
    shots: shots.length,
    totalLayers,
    avgLayersPerShot: avgLayers,
    vfxLayers,
    animatedShots,
    animRatio,
    skeletalAnimLayers,
    articulatedSymbols,
    silentShots,
    silentRatio,
    durRangeSec: `${minDur.toFixed(1)}s..${maxDur.toFixed(1)}s`,
    coverKB: +(coverBytes / 1024).toFixed(1),
    embeddedAudioCount: mediaCount,
    badGradientCount,
    extremeZoomShots,
  });

  // === HARD NON-BYPASSABLE ANTI-LAZINESS RULES ===
  if (avgLayers < 6.0) {
    failures.push(`ANTI_FLATTEN_FAIL: avgLayersPerShot=${avgLayers} (< 6.0 min). Flattened static-image-per-shot detected!`);
  }
  if (vfxLayers < Math.max(3, Math.floor(shots.length * 0.5))) {
    failures.push(`VFX_DENSITY_FAIL: vfxLayers=${vfxLayers} (< ${Math.max(3, Math.floor(shots.length * 0.5))} min). Missing atmosphere/lighting/particles!`);
  }
  if (animatedShots < Math.max(2, Math.floor(shots.length * 0.25))) {
    failures.push(`STATIC_PPT_FAIL: animatedShots=${animatedShots}/${shots.length}. Film has zero/insufficient real animation or camera motion!`);
  }
  // Lock 6: Require TRUE Skeletal / Articulated Character Animation (ban frozen sliding cutouts!)
  if (skeletalAnimLayers === 0 && morphingSymbols === 0 && articulatedSymbols === 0) {
    failures.push(`SKELETAL_MOTION_FAIL: 0 articulated bone/limb layers and 0 path-morphing characters! Sliding frozen cutouts is banned.`);
  }
  // Lock 4: Anti-PPT pacing variety (must have silent visual beats & duration contrast)
  if (shots.length >= 6 && maxDur - minDur < 2.0) {
    failures.push(`ROBOTIC_PACING_FAIL: shot duration range ${metrics.durRangeSec} too uniform (< 2.0s spread).`);
  }
  // Lock 5: Non-blank embedded poster cover check
  if (coverBytes > 0 && coverBytes < 6000) {
    failures.push(`BLANK_COVER_FAIL: embedded cover is only ${metrics.coverKB} KB (< 6.0 KB) — likely blank/broken render!`);
  }
  // Lock 7: Strict JS <-> Rust Gradient Schema Check (prevent silent white-blob radial_gradient fallback!)
  if (badGradientCount > 0) {
    failures.push(`SCHEMA_GRADIENT_FAIL: ${badGradientCount} layer(s) use mismatched radial/linear gradient color keys (e.g. color_start on radial_gradient)!`);
  }
  // Lock 8: Safe Optical Framing Check (prevent 4.5x decapitation fake ECUs!)
  if (shots.length >= 10 && extremeZoomShots / shots.length > 0.1) {
    failures.push(`EXTREME_ZOOM_FAIL: ${extremeZoomShots}/${shots.length} shots exceed 3.2x zoom — risk of head cropping!`);
  }

  return { passed: failures.length === 0, failures, metrics };
}

if (process.argv[1] && /(vf-quality-gate|cinevec-qa)\.mjs$/.test(process.argv[1])) {
  if (process.argv[2] === "--rig") {
    const target = process.argv[3];
    if (!target) {
      console.error("Usage: cinevec-qa --rig <puppet.tsx|svg|dir>");
      process.exit(1);
    }
    const res = auditRigCompleteness(target);
    console.log(`\n[CINEVEC-QA · RIG-LOCK] ${res.passed ? "PASSED ✅" : "BLOCKED ❌"} -> ${target}`);
    console.log("  Checked:", JSON.stringify(res.checked));
    if (!res.passed) {
      for (const f of res.failures) console.error("  ❌", f);
      process.exit(1);
    }
    process.exit(0);
  }
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: cinevec-qa <film.vf> | cinevec-qa --rig <puppet.tsx|svg|dir>");
    process.exit(1);
  }
  const res = auditVfBinary(target);
  console.log(`\n[VF-QUALITY-GATE] ${res.passed ? "PASSED ✅" : "BLOCKED ❌"} -> ${target}`);
  console.log("  Metrics:", JSON.stringify(res.metrics));
  if (!res.passed) {
    for (const f of res.failures) console.error("  ❌", f);
    process.exit(1);
  }
}
