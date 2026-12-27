/**
 * CineVec Studio — Platform-Agnostic Deterministic Fail-Closed Quality Gates
 *
 * Zero LLM / zero platform dependency. Physically blocks lazy outputs at every stage:
 *  - Gate 1 (L3 Scene Script): >=4 beats, conflict/turn, B-Roll + close-up reaction required
 *  - Gate 2 (L4 Director Plan): >=20% B-Roll, >=30% CU/ECU/OTS, no consecutive duplicate framing/cam, full-bleed, no corner HUD
 *  - Gate 3 (L4.5 Vector Asset): SVG path complexity floor, no hard-edged solid glow circles, tonal depth required
 *  - Gate 4 (VLM Critic Rubric): 5-axis score >= 8/10 across composition, art_detail, motion, camera, style_cohesion
 */

export interface GateResult {
  passed: boolean;
  gate: string;
  violations: string[];
  metrics: Record<string, number | string | boolean>;
}

export interface SceneBeat {
  id: string;
  type: string;
  note?: string;
  line?: string;
}

export interface SceneScriptSpec {
  scene_id: string;
  title: string;
  scene_goal?: string;
  conflict?: string;
  turn?: string;
  beats?: SceneBeat[];
}

export interface DirectorShotSpec {
  id: string;
  start: number;
  end: number;
  size: string;
  type: string;
  cam: string;
  scene: string;
  stage_id?: string;
  dissolve_in?: number;
  actors?: Array<{ cast_id?: string; spec?: unknown; x?: number; y?: number; scale?: number }>;
}

export interface DirectorPlanSpec {
  project: string;
  total_duration_sec: number;
  cast?: Record<string, unknown>;
  canvas?: {
    width?: number;
    height?: number;
    full_bleed?: boolean;
    corner_badges?: boolean;
    subtitle_style?: string;
  };
  shots?: DirectorShotSpec[];
}

export interface CriticRubric {
  composition: number;
  art_detail: number;
  motion: number;
  camera: number;
  style_cohesion: number;
  issues?: string[];
}

const BROLL_SIZES = new Set(["EWS", "BROLL"]);
const BROLL_TYPES = new Set(["broll", "montage", "establishing_broll"]);
const CLOSEUP_SIZES = new Set(["ECU", "CU", "MCU", "OTS"]);
const STATIC_CAMS = new Set(["static", "locked", "none", "fixed", ""]);
const VALID_CAM_REGEX = /crane_down|crane_up|whip_pan|whip_push|punch|pulse_zoom|snap_push|dolly_in|push|pull_back|pan_right|pan_left|track|tilt_down|tilt_up|handheld|macro|soft_zoom|drift_right|drift_left/i;
const VALID_ATMOSPHERES = new Set(["none", "snow", "petals", "fireflies", "embers"]);
const VALID_HEAD_KINDS = new Set([
  "snow_white", "queen", "mother", "prince", "huntsman",
  "classic_bob", "long_flowing", "ponytail", "bun", "royal_hood", "short_hero", "bearded_ranger",
]);
const VALID_OUTFITS = new Set([
  "bell_gown", "robe", "tunic", "jumpsuit", "suit", "casual", "hanfu", "spacesuit",
]);

export function gateSceneScript(scene: SceneScriptSpec): GateResult {
  const violations: string[] = [];
  const beats = Array.isArray(scene.beats) ? scene.beats : [];

  if (!scene.scene_goal || scene.scene_goal.trim().length < 10) {
    violations.push("Missing or overly brief `scene_goal` (must be >= 10 chars).");
  }
  if (!scene.conflict || scene.conflict.trim().length < 10) {
    violations.push("Missing or overly brief `conflict` (every scene needs real dramatic tension).");
  }
  if (!scene.turn || scene.turn.trim().length < 10) {
    violations.push("Missing or overly brief `turn` (every scene must shift emotional/plot state).");
  }
  if (beats.length < 4) {
    violations.push(`Too few beats (${beats.length} < 4). Rejecting 1-line stub.`);
  }

  const hasBroll = beats.some((b) => /broll|establishing|match_cut/i.test(b.type || ""));
  const hasCloseup = beats.some((b) => /ecu|cu|reaction|insert/i.test(b.type || ""));
  if (!hasBroll) violations.push("Scene lacks a silent/atmospheric B-Roll or establishing beat.");
  if (!hasCloseup) violations.push("Scene lacks a close-up reaction or ECU insert beat.");

  return {
    passed: violations.length === 0,
    gate: `L3-SCENE:${scene.scene_id || "unknown"}`,
    violations,
    metrics: { beatCount: beats.length, hasBroll, hasCloseup },
  };
}

export function gateDirectorPlan(plan: DirectorPlanSpec): GateResult {
  const violations: string[] = [];
  const shots = Array.isArray(plan.shots) ? plan.shots : [];

  if (shots.length < 6) {
    violations.push(`Too few shots (${shots.length} < 6) — looks like a PPT slideshow.`);
  }

  const canvas = plan.canvas || {};
  if (canvas.full_bleed !== true) violations.push("Canvas must enforce `full_bleed: true` (zero letterbox bars).");
  if (canvas.corner_badges !== false) violations.push("Canvas must enforce `corner_badges: false` (zero corner HUD).");
  if (canvas.subtitle_style !== "borderless_shadow") {
    violations.push("Subtitle style must be `borderless_shadow` (no boxed subtitle panels).");
  }

  let brollCount = 0;
  let cuCount = 0;
  let staticCamCount = 0;
  let consecutiveDupes = 0;
  let missingActorShots = 0;
  const hasCastMap = Boolean(plan.cast && Object.keys(plan.cast).length > 0);
  const NARRATIVE_TYPES = new Set(["master", "dialogue", "action", "entrance", "reaction"]);

  // Cast schema enum gate: prevents LLM from inventing unrecognized headKind/outfit/color keys or putting inanimate props into human cast!
  if (hasCastMap && plan.cast) {
    for (const [cid, raw] of Object.entries(plan.cast)) {
      const sp = raw as Record<string, any>;
      if (!sp || typeof sp !== "object") continue;
      const isNonHumanoidEntity = sp.rigType === "statue" || sp.rigType === "prop_rig" || sp.rigType === "flyer";
      const hasTracedArtwork = Boolean(sp.tracedPoses || sp.poseSvgs);
      if (!isNonHumanoidEntity && !hasTracedArtwork && /artifact|prop|mirror|weapon|object/i.test(`${cid} ${sp.genre || ""}`)) {
        violations.push(`Cast '${cid}' looks like a non-human prop/artifact — keep props in stage/shot SVGs, not in human cast.`);
      }
      if (sp.headKind && !VALID_HEAD_KINDS.has(sp.headKind)) {
        violations.push(`Cast '${cid}' uses unknown headKind '${sp.headKind}'. Allowed: ${[...VALID_HEAD_KINDS].join(", ")}.`);
      }
      if (sp.outfit && !VALID_OUTFITS.has(sp.outfit)) {
        violations.push(`Cast '${cid}' uses unknown outfit '${sp.outfit}'. Allowed: ${[...VALID_OUTFITS].join(", ")}.`);
      }
      if (!isNonHumanoidEntity && !hasTracedArtwork) {
        const cols = sp.colors || {};
        if (!cols.top && !cols.primary) violations.push(`Cast '${cid}' missing colors.top.`);
        if (!cols.bottom && !cols.secondary && !cols.bot) violations.push(`Cast '${cid}' missing colors.bottom.`);
      }
    }
  }

  let totalShotDur = 0;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const dur = Number(s.end) - Number(s.start);
    totalShotDur += Math.max(0, dur);
    const minDur = (s.size === "ECU" || s.grammar === "INSERT_ECU" || s.grammar === "EYES_ECU") ? 0.55 : 0.85;
    if (!(dur >= minDur && dur <= 12.5)) {
      violations.push(`Shot ${s.id} has rushed/invalid duration ${dur.toFixed(2)}s (expected ${minDur}s..12.5s for cinema montage & long takes).`);
    }
    const isBroll = BROLL_SIZES.has(s.size) || BROLL_TYPES.has(s.type);
    if (isBroll) brollCount++;
    if (CLOSEUP_SIZES.has(s.size)) cuCount++;
    const camStr = (s.cam || "").trim();
    if (STATIC_CAMS.has(camStr.toLowerCase())) staticCamCount++;
    else if (!VALID_CAM_REGEX.test(camStr)) {
      violations.push(`Shot ${s.id} uses unrecognized cam '${camStr}' (will silently fall back to static).`);
    }
    const atm = (s as any).atmosphere;
    if (atm !== undefined && !VALID_ATMOSPHERES.has(String(atm))) {
      violations.push(`Shot ${s.id} uses unsupported atmosphere '${atm}'. Allowed: ${[...VALID_ATMOSPHERES].join(", ")}.`);
    }

    // Actor-presence guard: when declarative `cast` is used, narrative shots MUST have valid actors (prevents empty-stage bug!)
    if (hasCastMap && NARRATIVE_TYPES.has(s.type)) {
      const acts = Array.isArray(s.actors) ? s.actors : [];
      if (acts.length === 0) {
        missingActorShots++;
        violations.push(`Narrative shot ${s.id} (${s.type}) has NO actors[] — prevents empty-room dialogue bug.`);
      } else {
        const xs: number[] = [];
        for (const a of acts) {
          if (a.cast_id && !(a.cast_id in (plan.cast || {}))) {
            violations.push(`Shot ${s.id} references unknown cast_id '${a.cast_id}' not found in plan.cast.`);
          }
          const actorRig = (a as any).rigType || (plan.cast?.[a.cast_id] as any)?.rigType || "humanoid";
          const isFlyer = actorRig === "flyer";
          if (typeof a.x === "number") {
            const minX = isFlyer ? 10 : 70;
            const maxX = isFlyer ? 1270 : 1210;
            if (a.x < minX || a.x > maxX) {
              violations.push(`Shot ${s.id} places actor '${a.cast_id || "?"}' off-screen (x=${a.x}).`);
            }
            if (!isFlyer) {
              for (const ox of xs) {
                if (Math.abs(ox - a.x) < 110) {
                  violations.push(`Shot ${s.id} overlaps two actors horizontally (x=${ox} & ${a.x}).`);
                }
              }
              xs.push(a.x);
            }
          }
          const stageKey = (s as any).stage_plate || s.stage_id || "";
          const stageGroundY = Number((plan as any).stages?.[stageKey]?.ground_y);
          const minGroundY = Number.isFinite(stageGroundY) ? Math.min(430, stageGroundY - 24) : 430;
          const maxGroundY = Number.isFinite(stageGroundY) ? Math.min(695, Math.max(635, stageGroundY + 28)) : 635;
          if (!isFlyer && typeof a.y === "number" && (s.size === "WS" || s.size === "MS") && (a.y < minGroundY || a.y > maxGroundY)) {
            violations.push(`Shot ${s.id} (${s.size}) places full-body actor at unnatural ground y=${a.y} (expected ${minGroundY}..${maxGroundY}).`);
          }
        }
      }
    }

    if (i > 1) {
      const prev1 = shots[i - 1];
      const prev2 = shots[i - 2];
      const prev1IsBroll = BROLL_SIZES.has(prev1.size) || BROLL_TYPES.has(prev1.type);
      const prev2IsBroll = BROLL_SIZES.has(prev2.size) || BROLL_TYPES.has(prev2.type);
      // Allow authentic 2-shot cinema opening/transition B-Roll montages, but still block >=3 consecutive empty shots!
      if (prev2IsBroll && prev1IsBroll && isBroll) {
        violations.push(`3+ consecutive empty/B-Roll shots ${prev2.id}->${prev1.id}->${s.id} disrupt narrative continuity.`);
      }
    }
    if (i > 0) {
      const prev = shots[i - 1];
      const sameAngle = ((prev as any).stage_plate || prev.stage_id || "") === ((s as any).stage_plate || s.stage_id || "") &&
        ((prev as any).grammar || "") === ((s as any).grammar || "") &&
        ((prev as any).svg || "") === ((s as any).svg || "");
      if (prev.size === s.size && prev.cam === s.cam && sameAngle) {
        consecutiveDupes++;
        violations.push(`Consecutive shots ${prev.id}->${s.id} repeat identical size+cam+plate (${s.size}/${s.cam}).`);
      }
    }
  }

  const brollRatio = shots.length ? brollCount / shots.length : 0;
  const cuRatio = shots.length ? cuCount / shots.length : 0;
  const staticRatio = shots.length ? staticCamCount / shots.length : 1;

  const avgShotDur = shots.length ? totalShotDur / shots.length : 0;
  if (avgShotDur < 2.25) {
    violations.push(`Average shot duration too rushed (${avgShotDur.toFixed(2)}s < 2.25s) — feels like a fast-forward trailer instead of a mature film.`);
  }
  if (brollRatio < 0.2) {
    violations.push(`B-Roll / establishing ratio too low (${(brollRatio * 100).toFixed(1)}% < 20%).`);
  }
  if (brollRatio > 0.38) {
    violations.push(`Too many empty/B-Roll shots (${(brollRatio * 100).toFixed(1)}% > 38%) — story lacks character presence.`);
  }
  if (cuRatio < 0.3) {
    violations.push(`Close-up / OTS / ECU ratio too low (${(cuRatio * 100).toFixed(1)}% < 30%).`);
  }
  if (staticRatio > 0.55) {
    violations.push(`Too many static cameras (${(staticRatio * 100).toFixed(1)}% > 55%).`);
  }

  return {
    passed: violations.length === 0,
    gate: `L4-DIRECTOR:${plan.project || "unknown"}`,
    violations,
    metrics: {
      shotCount: shots.length,
      avgShotDur: Number(avgShotDur.toFixed(2)),
      brollPct: Number((brollRatio * 100).toFixed(1)),
      closeupPct: Number((cuRatio * 100).toFixed(1)),
      consecutiveDupes,
    },
  };
}

export function gateVectorAssetSvg(
  svgCode: string,
  kind: "character" | "stage" | "prop_ecu",
  assetId = "asset"
): GateResult {
  const violations: string[] = [];
  const pathCount = (svgCode.match(/<path\b/gi) || []).length;
  const shapeCount = (svgCode.match(/<(path|polygon|ellipse|rect|circle)\b/gi) || []).length;
  const gradientCount = (svgCode.match(/<(linearGradient|radialGradient)\b/gi) || []).length;

  const minPaths = kind === "character" ? 8 : 4;
  if (pathCount < minPaths) {
    violations.push(`Asset '${assetId}' (${kind}) has only ${pathCount} <path> elements (min ${minPaths}); reject crude geometric placeholder.`);
  }
  if (shapeCount < minPaths + 2) {
    violations.push(`Asset '${assetId}' has too few total vector primitives (${shapeCount}).`);
  }
  if ((kind === "stage" || kind === "prop_ecu") && gradientCount < 1) {
    violations.push(`Asset '${assetId}' (${kind}) lacks gradient/tonal lighting (<linearGradient>/<radialGradient>).`);
  }

  // Detect hard-edged solid-opacity giant glow circles (r >= 90 with fill="#..." instead of url(#...))
  const hardHaloRegex = /<circle\b[^>]*\br=["'](\d+(?:\.\d+)?)["'][^>]*\bfill=["']#[^"']+["'][^>]*\bopacity=["']0\.[0-5]\d*["']/gi;
  let m: RegExpExecArray | null;
  while ((m = hardHaloRegex.exec(svgCode)) !== null) {
    if (Number(m[1]) >= 90) {
      violations.push(`Hard-edged solid glow circle detected (r=${m[1]}). Use soft <radialGradient> instead.`);
    }
  }

  return {
    passed: violations.length === 0,
    gate: `L4.5-ASSET:${assetId}`,
    violations,
    metrics: { pathCount, shapeCount, gradientCount },
  };
}

export function gateRigAndCameraCompliance(sourceCode: string, fileLabel = "scene"): GateResult {
  const violations: string[] = [];
  const usesLockedPose = /evaluateFlatVectorPose|FlatVectorActor|flat-vector-runtime/.test(sourceCode);
  const usesSnappyCam = /evaluateSnappyCamera|easeOutQuart|easeOut/.test(sourceCode);
  if (!usesLockedPose) {
    violations.push(
      `${fileLabel} does not use locked @cinevec/engine rig (evaluateFlatVectorPose / FlatVectorActor). Hand-coding ad-hoc character limbs is forbidden.`
    );
  }
  if (!usesSnappyCam) {
    violations.push(
      `${fileLabel} does not use snappy cinema camera curves (evaluateSnappyCamera / easeOutQuart). Avoid sluggish linear/easeInOut drift.`
    );
  }
  return {
    passed: violations.length === 0,
    gate: `L5-RIG-CAM:${fileLabel}`,
    violations,
    metrics: { usesLockedPose, usesSnappyCam },
  };
}

export function gateVisualCriticScore(rubric: CriticRubric, minScore = 8): GateResult {
  const violations: string[] = [];
  const axes: Array<keyof Omit<CriticRubric, "issues">> = [
    "composition",
    "art_detail",
    "motion",
    "camera",
    "style_cohesion",
  ];
  for (const ax of axes) {
    const val = Number(rubric[ax]);
    if (!Number.isFinite(val) || val < minScore) {
      violations.push(`Critic axis '${ax}' scored ${val}/${10} (minimum required: ${minScore}/10).`);
    }
  }
  if (Array.isArray(rubric.issues) && rubric.issues.length > 0 && violations.length === 0) {
    // Advisory notes allowed only if all scores >= minScore
  }
  return {
    passed: violations.length === 0,
    gate: "L5-CRITIC-RUBRIC",
    violations,
    metrics: {
      composition: rubric.composition,
      art_detail: rubric.art_detail,
      motion: rubric.motion,
      camera: rubric.camera,
      style_cohesion: rubric.style_cohesion,
    },
  };
}
