/**
 * @cinevec/engine v41.0 — 7th Hard Gate: `L4-SPATIAL-ALIGNMENT` (`spatial-alignment-gate.mjs`)
 *
 * Deterministically blocks spatial, perspective & scale-continuity defects before final assembly:
 *   1. `[SPATIAL-ELEVATION-POSE]`: `camera_angle === "low_angle"` shots rendering a `tracedPoses` statue/character
 *      MUST have a matching `tracedPoses.low_angle` perspective pose (never paste an eye-level boot sprite onto an upward shot!).
 *   2. `[SPATIAL-UNIFIED-PEDESTAL]`: All `has_pedestal: true` stages MUST declare a locked `pedestal_elevation`
 *      (`eye_level` | `high_angle` | `low_angle`) from the unified `PedestalRig` contract.
 *   3. `[SPATIAL-AUTO-LANDMARKS]`: Traced poses with stateful props or weeping tears MUST carry verified in-bounds
 *      `autoLandmarks` (0 floating cheek teardrops or orphaned ruby cover dots).
 *   4. `[SPATIAL-SCALE-LOCK]`: Co-starring entity pairs (e.g. `swallow` + `happy_prince`) MUST maintain a consistent
 *      physical scale ratio across shots (`<= 25%` deviation from median ratio).
 */
import fs from "node:fs";
import path from "node:path";
import { analyzePoseSvgLandmarks } from "./pose-landmarks.mjs";

export function runSpatialAlignmentGate(prodDir, planOverride = null) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  const plan = planOverride || (fs.existsSync(planPath) ? JSON.parse(fs.readFileSync(planPath, "utf8")) : null);
  const gate = `L4-SPATIAL-ALIGNMENT:${plan?.project || path.basename(abs)}`;
  if (!plan) {
    return { passed: false, gate, metrics: {}, violations: ["Missing 04-director-plan.json"] };
  }

  const violations = [];
  const cast = plan.cast || {};
  const stages = plan.stages || {};
  const shots = plan.shots || [];

  // 1. Check unified pedestal contract on `has_pedestal: true` stages
  let pedestalStagesChecked = 0;
  for (const [stId, stSpec] of Object.entries(stages)) {
    if (!stSpec?.has_pedestal) continue;
    pedestalStagesChecked++;
    if (!["eye_level", "high_angle", "low_angle"].includes(stSpec.pedestal_elevation)) {
      violations.push(
        `[SPATIAL-UNIFIED-PEDESTAL] Stage '${stId}' has has_pedestal:true but is missing locked pedestal_elevation ('eye_level'|'high_angle'|'low_angle').`
      );
    }
  }

  // 2. Check elevation-matched poses & auto-landmarks on traced characters
  let elevationShotsChecked = 0;
  let landmarksVerified = 0;
  const poseLandmarkCache = new Map();

  for (const [cid, cSpec] of Object.entries(cast)) {
    const tp = cSpec?.tracedPoses;
    if (!tp || typeof tp !== "object") continue;
    for (const [poseKey, relPath] of Object.entries(tp)) {
      const fp = path.resolve(abs, String(relPath));
      if (!fs.existsSync(fp)) continue;
      if (!poseLandmarkCache.has(fp)) {
        poseLandmarkCache.set(fp, analyzePoseSvgLandmarks(fs.readFileSync(fp, "utf8")));
      }
      const lm = poseLandmarkCache.get(fp);
      if (lm) {
        landmarksVerified++;
        if (cSpec.rigType === "statue" && lm.tearAnchors.length === 0) {
          violations.push(`[SPATIAL-AUTO-LANDMARKS] Cast '${cid}' pose '${poseKey}' failed automatic eye/tear socket detection.`);
        }
      }
    }
  }

  for (const s of shots) {
    const isInsert = s.size === "ECU" || s.type === "insert" || s.grammar === "INSERT_ECU" || Boolean(s.svg);
    if (isInsert) continue;
    const stSpec = stages[s.stage_plate || s.stage_id] || {};
    const isLowAngle = s.camera_angle === "low_angle" || stSpec.pedestal_elevation === "low_angle";
    if (!isLowAngle) continue;

    for (const a of s.actors || []) {
      const cSpec = cast[a.cast_id];
      if (!cSpec?.tracedPoses) continue;
      elevationShotsChecked++;
      if (!cSpec.tracedPoses.low_angle) {
        violations.push(
          `[SPATIAL-ELEVATION-POSE] Shot '${s.id}' is low_angle upward perspective, but traced actor '${a.cast_id}' lacks tracedPoses.low_angle (causes upward/downward perspective clash!).`
        );
      }
    }
  }

  // 3. Check physical scale ratio consistency across 2-actor shots
  const pairRatios = new Map();
  for (const s of shots) {
    const isInsert = s.size === "ECU" || s.type === "insert" || s.grammar === "INSERT_ECU" || Boolean(s.svg);
    if (isInsert || !Array.isArray(s.actors) || s.actors.length < 2) continue;
    const sorted = [...s.actors].sort((a, b) => String(a.cast_id).localeCompare(String(b.cast_id)));
    const a0 = sorted[0];
    const a1 = sorted[1];
    const resolveCoPlaneScale = (actor, partner) => {
      const sStart = Number(actor.scale || 1);
      if (!Number.isFinite(Number(actor.toScale))) return sStart;
      const sEnd = Number(actor.toScale);
      const py = Number(partner.y ?? 580);
      const dStart = Math.abs(Number(actor.y ?? 580) - py);
      const dEnd = Math.abs(Number(actor.toY ?? actor.y ?? 580) - py);
      return dEnd <= dStart ? sEnd : sStart;
    };
    const sc0 = resolveCoPlaneScale(a0, a1);
    const sc1 = resolveCoPlaneScale(a1, a0);
    if (sc0 > 0.05 && sc1 > 0.05) {
      const key = `${a0.cast_id}:${a1.cast_id}`;
      if (!pairRatios.has(key)) pairRatios.set(key, []);
      pairRatios.get(key).push({ shotId: s.id, ratio: sc0 / sc1 });
    }
  }

  let scalePairsChecked = 0;
  for (const [pairKey, entries] of pairRatios.entries()) {
    if (entries.length < 2) continue;
    scalePairsChecked += entries.length;
    const sortedR = entries.map((e) => e.ratio).sort((a, b) => a - b);
    const median = sortedR[Math.floor(sortedR.length / 2)];
    for (const e of entries) {
      const relDiff = Math.abs(e.ratio - median) / Math.max(0.001, median);
      if (relDiff > 0.25) {
        violations.push(
          `[SPATIAL-SCALE-LOCK] Shot '${e.shotId}' breaks physical scale ratio for (${pairKey}): ratio=${e.ratio.toFixed(2)} vs median=${median.toFixed(2)} (${Math.round(relDiff * 100)}% jump > 25%).`
        );
      }
    }
  }

  return {
    passed: violations.length === 0,
    gate,
    metrics: {
      pedestalStagesChecked,
      elevationShotsChecked,
      landmarksVerified,
      scalePairsChecked,
    },
    violations,
  };
}
