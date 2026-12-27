/**
 * @cinevec/engine v28.0 — Complete 12-Axis Physical World & Visual Fact-Check Engine
 *
 * Eliminates piecemeal patching by enforcing a universal, story-agnostic 12-axis
 * Pixar/DreamWorks-style Production Continuity & Common-Sense Fact-Check Matrix:
 *
 *   Stage 1 (Deterministic Code Gate — 0 LLM, wired into `cinevec-studio check`):
 *     Axis 1 · FACT-WEATHER-INT : Interior (`INT.`) scenes must clip outdoor snow/rain strictly to `weather_clip` window opening (never snow indoors!).
 *     Axis 2 · FACT-POSTURE     : Script physical posture facts (`坐/坐在`, `跪`, `做针线/绣`) must match actual shot actions (`sit*`, `kneel`, `sew*`) — zero silent fallback to standing!
 *     Axis 3 · FACT-ANATOMY     : Every cast `headKind` must render complete front hairline/cowl coverage (blocks bald regressions!).
 *     Axis 4 · FACT-PROP-SCALE  : Every prop must exist in `PROP_SCALE_REGISTRY` within realistic Head-Unit physical scale bounds (`heart_box >= 0.75H`, etc.).
 *     Axis 5 · FACT-LIPSYNC     : Dialogue speaker IDs must map to valid cast members; narrator cues never flap character mouths.
 *     Axis 6 · FACT-LOCOMOTION  : Walking/running actors must have matching horizontal displacement (`|toX - x| >= 20`) — zero treadmill moonwalking.
 *
 *   Stage 2 (Pixel-Level VLM / Director Visual Fact-Check Rubric — Axes 7..12):
 *     Exported as `VISUAL_FACT_CHECK_RUBRIC` for mandatory inspection of rendered PNGs (`asset-review`, `contact_sheet.html`, live `<DirectorShell>`).
 */
import fs from "node:fs";
import path from "node:path";
import {
  PROP_SCALE_REGISTRY,
  renderHighCraftActorSvg,
  normalizeAction,
} from "./flat-vector-runtime.mjs";
import { computeActorEyeWorldPos } from "./dual-track-spine.mjs";

export const VISUAL_FACT_CHECK_RUBRIC = [
  { id: "AXIS-07-SPATIAL-LAYERING", title: "空间层级与室内外物理", check: "室内（INT.）绝无室外雨雪穿帮；前景石柱/树干/窗棂位于角色身前；长发/手臂绝不遮挡怀抱婴儿或手持道具。" },
  { id: "AXIS-08-PROP-SCALE-3D", title: "道具物理比例与立体感", check: "手持道具相对人物头宽（1H）符合现实常识（如装心木匣 >= 0.8H 3D立体箱体而非卡片，婴儿/猎刀/绣绷清晰可辨）。" },
  { id: "AXIS-09-HAIR-COSTUME", title: "人物发型与服饰完整性", check: "所有角色额头/发际线/头饰完整（无光头、无断颈、无反折手臂、无跨镜换衣变脸）。" },
  { id: "AXIS-10-EMOTION-GAZE", title: "微表情、眼神与 180° 轴线", check: "悲伤/恐惧/愤怒戏绝无违和微笑；视线方向与正反打 180° 轴线严格一致。" },
  { id: "AXIS-11-LIGHT-CONTRAST", title: "光影受光与文字可读性", check: "片头字幕、对白字幕与关键道具在亮暗背景下对比度清晰；角色带有匹配场景的边缘光。" },
  { id: "AXIS-12-LIPSYNC-MOTION", title: "口型同步与锁足运动", check: "说话角色嘴型随真实音节张合、停顿闭唇、旁白时不乱张嘴；走路脚底贴地无打滑，停步站立零冰滑。" },
];

const SEATED_ACTIONS = new Set(["sit", "sit_sew", "sit_prick", "sit_wish"]);
const KNEEL_ACTIONS = new Set(["kneel"]);
const SEW_ACTIONS = new Set(["sew", "sit_sew", "prick_recoil", "sit_prick"]);

function getShotActions(shot) {
  const acts = new Set();
  for (const a of shot.actors || []) {
    if (a.action) acts.add(normalizeAction(a.action));
    for (const b of a.acting_beats || []) {
      if (b.action) acts.add(normalizeAction(b.action));
    }
  }
  return acts;
}

function getShotProps(shot) {
  const props = new Set();
  for (const a of shot.actors || []) {
    if (a.prop) props.add(String(a.prop).toLowerCase());
    for (const b of a.acting_beats || []) {
      if (b.prop) props.add(String(b.prop).toLowerCase());
    }
  }
  return props;
}

/**
 * Run all 6 Deterministic Fact-Check Axes on a compiled `04-director-plan.json` + optional `01-audio-spine.json`.
 */
export function runDeterministicFactCheck(plan, spine = null) {
  const violations = [];
  const warnings = [];
  const shots = Array.isArray(plan?.shots) ? plan.shots : [];
  const cast = plan?.cast || {};
  const voices = plan?.audio_tracks?.voices || [];
  const cues = spine?.cues || [];

  const sceneHeadingByScene = new Map();
  for (const c of cues) {
    if (c.scene && c.scene_heading && !sceneHeadingByScene.has(c.scene)) {
      sceneHeadingByScene.set(c.scene, c.scene_heading);
    }
  }

  // Axis 1 · FACT-WEATHER-INT: Interior scenes must clip outdoor snow/rain to `weather_clip`!
  let interiorWeatherChecked = 0;
  for (const s of shots) {
    const heading = sceneHeadingByScene.get(s.scene) || "";
    const isInterior = s.interior === false
      ? false
      : (s.interior === true ||
         /^INT\./i.test(heading) ||
         /(window|hall|room|cottage|study|palace|throne|chamber|tavern|office)/i.test(`${s.stage_id || ""} ${s.stage_preset || ""}`));
    const isOutdoorWeather = s.atmosphere === "snow" || s.atmosphere === "rain";
    if (isInterior && isOutdoorWeather && s.size !== "ECU" && s.type !== "insert" && s.grammar !== "PORTRAIT_CU") {
      interiorWeatherChecked++;
      if (!s.weather_clip) {
        violations.push(`[FACT-WEATHER-INT] Shot ${s.id} (${s.stage_id}) is an INTERIOR scene with outdoor '${s.atmosphere}' but lacks 'weather_clip' — causes snow/rain inside the room!`);
      }
    }
  }

  // Axis 2 · FACT-POSTURE: Script physical posture facts (坐/坐在, 跪, 做针线) must match visual shot actions!
  let postureFactsChecked = 0;
  for (const v of voices) {
    const line = String(v.line || "");
    const overlapping = shots.filter(
      (s) => Math.min(Number(s.end), Number(v.start) + Number(v.duration)) - Math.max(Number(s.start), Number(v.start)) > 0.25
        && (s.actors || []).length > 0
    );
    if (overlapping.length === 0) continue;

    if (/(坐在|坐着|坐于|sitting|seated)/i.test(line)) {
      postureFactsChecked++;
      const hasSeated = overlapping.some((s) => [...getShotActions(s)].some((act) => SEATED_ACTIONS.has(act)));
      if (!hasSeated) {
        violations.push(`[FACT-POSTURE] Script cue ${v.id} ("${line}") requires a SEATED posture, but overlapping shots (${overlapping.map((s) => s.id).join(",")}) show standing characters!`);
      }
    }
    if (/(跪下|跪在|kneel)/i.test(line)) {
      postureFactsChecked++;
      const hasKneel = overlapping.some((s) => [...getShotActions(s)].some((act) => KNEEL_ACTIONS.has(act)));
      if (!hasKneel) {
        violations.push(`[FACT-POSTURE] Script cue ${v.id} ("${line}") requires a KNEELING posture, but overlapping shots lack 'kneel'!`);
      }
    }
    if (/(做针线|缝衣|绣花|sewing|needle)/i.test(line)) {
      postureFactsChecked++;
      const hasSew = overlapping.some((s) => [...getShotActions(s)].some((act) => SEW_ACTIONS.has(act)) || getShotProps(s).has("embroidery"));
      if (!hasSew) {
        violations.push(`[FACT-POSTURE] Script cue ${v.id} ("${line}") describes sewing, but overlapping shots lack 'sew'/'sit_sew' action or 'embroidery' prop!`);
      }
    }
  }

  // Axis 3 · FACT-ANATOMY & FACT-ENTITY-SPECIES: Validate rig anatomy and prevent non-human characters (birds/statues) from using humanoid boy/girl dolls!
  let castChecked = 0;
  for (const [cid, spec] of Object.entries(cast)) {
    castChecked++;
    const rigType = spec.rigType || "humanoid";
    const nameRoleHint = `${cid} ${spec.name || ""} ${spec.role || ""}`.toLowerCase();
    if (rigType === "humanoid" && /(燕子|小鸟|白鸽|乌鸦|雄鹰|swallow|sparrow|dove|raven|bird)/.test(nameRoleHint)) {
      violations.push(`[FACT-ENTITY-SPECIES] Cast '${cid}' (${spec.name || cid}) is an avian/bird character but uses humanoid rigType — set rigType: 'flyer'!`);
      continue;
    }
    if (rigType === "humanoid" && /(雕像|铜像|石像|金像|statue)/.test(`${spec.role || ""}`)) {
      violations.push(`[FACT-ENTITY-SPECIES] Cast '${cid}' (${spec.name || cid}) is a statue but uses breathing/blinking humanoid rigType — set rigType: 'statue'!`);
      continue;
    }
    const sampleSvg = renderHighCraftActorSvg({ x: 640, y: 580, scale: 1, view: "three_quarter", facing: 1, action: rigType === "flyer" ? "perch" : "idle", spec });
    if (rigType === "flyer" || rigType === "statue" || rigType === "prop_rig") {
      if (!sampleSvg || sampleSvg.length < 250 || sampleSvg.includes("NaN")) {
        violations.push(`[FACT-ANATOMY] Non-humanoid cast '${cid}' (rigType=${rigType}) failed clean SVG rendering.`);
      }
    } else {
      const hasForeheadCoverage = /M -4[02],-16|M -36,-2[02]|M -42,-16|hatSvg|#234730|#23103c/.test(sampleSvg);
      if (!hasForeheadCoverage) {
        violations.push(`[FACT-ANATOMY] Cast '${cid}' (headKind=${spec.headKind || "default"}) appears missing forehead hairline/cowl coverage (bald-head regression).`);
      }
    }
  }

  // Axis 4 · FACT-PROP-SCALE: Every referenced prop must be registered with physically valid Head-Unit scale!
  let propsChecked = 0;
  for (const s of shots) {
    for (const propName of getShotProps(s)) {
      propsChecked++;
      const reg = PROP_SCALE_REGISTRY[propName];
      if (!reg) {
        violations.push(`[FACT-PROP-SCALE] Shot ${s.id} uses unregistered prop '${propName}' (no Head-Unit physical scale calibration).`);
      } else if (reg.scaleInHeads < reg.minH || reg.scaleInHeads > reg.maxH) {
        violations.push(`[FACT-PROP-SCALE] Prop '${propName}' scale ${reg.scaleInHeads}H is outside physically realistic bounds [${reg.minH}H..${reg.maxH}H].`);
      }
    }
  }

  // Axis 5 · FACT-LIPSYNC: Dialogue speaker cast IDs must exist in plan.cast, never silently drop to narrator, and carry real 24fps waveform `env`!
  const spineCueById = new Map((spine?.cues || []).map((c) => [c.id, c]));
  for (const v of voices) {
    const sc = spineCueById.get(v.id);
    const rawLabel = String(sc?.speaker_label || v.speaker_label || "").trim();
    const isNarratorLabel = !rawLabel || /^(narrator|旁白|narration)$/i.test(rawLabel);
    if (!isNarratorLabel && !v.speaker_cast_id) {
      violations.push(
        `[FACT-LIPSYNC] Dialogue cue ${v.id} (speaker_label='${rawLabel}') has empty speaker_cast_id — character dialogue silently fell back to narrator with ZERO lip-sync!`
      );
    }
    if (v.speaker_cast_id) {
      if (!(v.speaker_cast_id in cast)) {
        violations.push(`[FACT-LIPSYNC] Voice cue ${v.id} references unknown speaker_cast_id '${v.speaker_cast_id}'.`);
      }
      if (Array.isArray(v.env) && v.env.length === 0) {
        violations.push(`[FACT-LIPSYNC] Spoken dialogue cue ${v.id} ('${v.speaker_cast_id}') has empty 24fps waveform envelope env[]!`);
      }
    }
  }

  // Axis 6 · FACT-LOCOMOTION: Walking/running shots must have horizontal displacement (zero treadmill moonwalking!)
  let locoChecked = 0;
  for (const s of shots) {
    for (const a of s.actors || []) {
      const hasWalkBeat = Array.isArray(a.acting_beats)
        ? a.acting_beats.some((b) => { const act = normalizeAction(b.action); return act === "walk" || act === "run"; })
        : (normalizeAction(a.action) === "walk" || normalizeAction(a.action) === "run");
      if (hasWalkBeat) {
        locoChecked++;
        const dx = a.toX !== undefined ? Math.abs(Number(a.toX) - Number(a.x)) : 0;
        const dy = a.toY !== undefined ? Math.abs(Number(a.toY) - Number(a.y)) : 0;
        const travelPx = Math.hypot(dx, dy);
        if (travelPx < 20) {
          violations.push(`[FACT-LOCOMOTION] Shot ${s.id} actor '${a.cast_id}' has walk/run action with travel ${Math.round(travelPx)}px (< 20px) — causes treadmill moonwalking in place!`);
        } else {
          const shotDur = Math.max(0.5, Number(s.end || 0) - Number(s.start || 0));
          const isPureWalkOrRun = !Array.isArray(a.acting_beats) || a.acting_beats.every((b) => {
            const act = normalizeAction(b.action);
            return act === "walk" || act === "run";
          });
          if (isPureWalkOrRun && s.start !== undefined && s.end !== undefined) {
            const speed = travelPx / shotDur;
            const normAct = normalizeAction(a.action);
            const minSpd = normAct === "run" ? 100 : 45;
            if (speed < minSpd) {
              violations.push(`[FACT-LOCOMOTION] Shot ${s.id} actor '${a.cast_id}' ${normAct} speed ${Math.round(speed)}px/s (< ${minSpd}px/s) — distance-locked cycle looks like slow-motion!`);
            }
          }
        }
      } else if (
        (a.rigType || cast[a.cast_id]?.rigType || "humanoid") === "humanoid"
        && !/fly|glide|land|takeoff|hover/.test(String(a.action || ""))
        && a.toX !== undefined && Math.abs(Number(a.toX) - Number(a.x)) >= 5
      ) {
        locoChecked++;
        violations.push(`[FACT-LOCOMOTION] Shot ${s.id} standing actor '${a.cast_id}' has horizontal toX (${a.x}->${a.toX}) without walk/run action — causes foot-sliding!`);
      }
    }
  }

  // Axis 6B · FACT-POSTURE-CONTINUITY: Same actor in consecutive shots (no time-skip B-Roll between) must NOT teleport seated <-> standing!
  const lastPostureByActor = new Map();
  let lastScene = null;
  for (const s of shots) {
    if (s.scene !== lastScene) {
      lastPostureByActor.clear();
      lastScene = s.scene;
    }
    if ((s.actors || []).length === 0) {
      // Atmospheric time-skip B-Roll resets posture continuity; ECU prop insert preserves continuity!
      if (s.type === "broll" || s.size === "EWS") lastPostureByActor.clear();
      continue;
    }
    for (const a of s.actors || []) {
      const beatStates = Array.isArray(a.acting_beats) && a.acting_beats.length > 0
        ? a.acting_beats.map((b) => SEATED_ACTIONS.has(normalizeAction(b.action)))
        : [SEATED_ACTIONS.has(normalizeAction(a.action))];
      // Check intra-shot teleportation between seated & standing
      for (let bi = 1; bi < beatStates.length; bi++) {
        if (beatStates[bi] !== beatStates[bi - 1]) {
          violations.push(`[FACT-POSTURE-CONTINUITY] Shot ${s.id} actor '${a.cast_id}' teleports between seated and standing mid-shot!`);
        }
      }
      const prevState = lastPostureByActor.get(a.cast_id);
      if (prevState !== undefined && prevState !== beatStates[0]) {
        violations.push(`[FACT-POSTURE-CONTINUITY] Shot ${s.id} actor '${a.cast_id}' jumps from ${prevState ? "seated" : "standing"} to ${beatStates[0] ? "seated" : "standing"} without a cut/time-skip!`);
      }
      lastPostureByActor.set(a.cast_id, beatStates[beatStates.length - 1]);
    }
    lastScene = s.scene;
  }

  // Axis 6C · FACT-FOURTH-WALL: Solo actor must NOT wave at the camera like a stage play!
  for (const s of shots) {
    const acts = s.actors || [];
    if (acts.length === 1 && !s.allow_fourth_wall) {
      const a = acts[0];
      const hasSoloWave = normalizeAction(a.action) === "wave" ||
        (a.acting_beats || []).some((b) => normalizeAction(b.action) === "wave");
      if (hasSoloWave) {
        violations.push(`[FACT-FOURTH-WALL] Shot ${s.id} solo actor '${a.cast_id}' performs 'wave' to nobody/camera (breaks cinematic fourth wall like a stage play!).`);
      }
    }
  }

  // Axis 6D · FACT-JUMP-CUT (30-Degree Rule): Prevent jarring consecutive cuts on identical plate + grammar + size + actor!
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1];
    const cur = shots[i];
    if (prev.scene !== cur.scene) continue;
    const prevActor = prev.actors?.[0]?.cast_id || "";
    const curActor = cur.actors?.[0]?.cast_id || "";
    const samePlate = (prev.stage_plate || prev.stage_id) === (cur.stage_plate || cur.stage_id);
    if (prevActor && prevActor === curActor && samePlate && prev.grammar === cur.grammar && prev.size === cur.size) {
      violations.push(`[FACT-JUMP-CUT] Consecutive shots ${prev.id}->${cur.id} cut on identical plate/grammar/size (${cur.stage_plate || cur.stage_id}/${cur.size}) for '${curActor}' — violates 30-degree rule!`);
    }
  }

  // Axis 6E · FACT-COLOR-SCRIPT: Prevent jarring intra-scene color-grade flickering (excluding inserts/EYES_ECU/MIRROR_POV)
  const sceneGradeFlips = new Map();
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1];
    const cur = shots[i];
    if (prev.scene !== cur.scene) continue;
    const isAccent = (s) => Boolean(s.svg) || s.grammar === "EYES_ECU" || s.grammar === "MIRROR_POV";
    if (!isAccent(prev) && !isAccent(cur) && prev.grade && cur.grade && prev.grade !== cur.grade) {
      const k = cur.scene || "sc01";
      sceneGradeFlips.set(k, (sceneGradeFlips.get(k) || 0) + 1);
    }
  }
  for (const [sc, flips] of sceneGradeFlips.entries()) {
    if (flips > 4) {
      violations.push(`[FACT-COLOR-SCRIPT] Scene '${sc}' flips color grade ${flips} times (> 4) on standard shots — lock a unified scene color script!`);
    } else if (flips > 2) {
      warnings.push(`[FACT-COLOR-SCRIPT] Scene '${sc}' flips color grade ${flips} times; consider locking a steadier primary grade.`);
    }
  }

  // Axis 6F · FACT-NO-ZOOM-PINGPONG: Prevent lazy fake-camera "zoom in / zoom out" ping-pong on identical stage_plate + actor + view!
  let zoomPingPongCount = 0;
  const pingPongByScene = new Map();
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1];
    const cur = shots[i];
    if (prev.scene !== cur.scene) continue;
    if (prev.svg || cur.svg) continue;
    const pa = prev.actors || [];
    const ca = cur.actors || [];
    if (pa.length === 1 && ca.length === 1) {
      const samePlate = (prev.stage_plate || prev.stage_id) === (cur.stage_plate || cur.stage_id);
      const sameActor = pa[0].cast_id === ca[0].cast_id;
      const sameAngle = (pa[0].view || "three_quarter") === (ca[0].view || "three_quarter")
        && (pa[0].facing ?? 1) === (ca[0].facing ?? 1);
      const isSpecialAngle = prev.grammar === "MIRROR_POV" || cur.grammar === "MIRROR_POV" || cur.allow_zoom_cut;
      if (samePlate && sameActor && sameAngle && !isSpecialAngle) {
        zoomPingPongCount++;
        const sc = cur.scene || "sc01";
        pingPongByScene.set(sc, (pingPongByScene.get(sc) || 0) + 1);
      }
    }
  }
  for (const [sc, cnt] of pingPongByScene.entries()) {
    if (cnt >= 3) {
      violations.push(`[FACT-NO-ZOOM-PINGPONG] Scene '${sc}' has ${cnt} same-angle zoom ping-pong cuts on the same plate & actor view — use multi-angle coverage, cutaways, or reverse angles instead of zooming in/out!`);
    } else if (cnt > 0) {
      warnings.push(`[FACT-NO-ZOOM-PINGPONG] Scene '${sc}' has ${cnt} same-angle zoom cut(s); consider alternating camera perspective.`);
    }
  }

  // Axis 6G · FACT-SCENE-BEAT-SYNC: Voice cues from scene X must NOT play over shots belonging to a different scene Y (> 1.2s overlap)!
  let sceneSyncChecked = 0;
  if (cues.length > 0 && voices.length > 0) {
    const cueSceneById = new Map(cues.map((c) => [c.id, c.scene]));
    for (const v of voices) {
      const cueScene = cueSceneById.get(v.id);
      if (!cueScene) continue;
      const vStart = Number(v.start || 0);
      const vEnd = vStart + Number(v.duration || 0);
      for (const s of shots) {
        if (!s.scene || s.scene === cueScene) continue;
        const overlap = Math.min(Number(s.end || 0), vEnd) - Math.max(Number(s.start || 0), vStart);
        if (overlap > 1.2) {
          sceneSyncChecked++;
          violations.push(`[FACT-SCENE-BEAT-SYNC] Voice cue ${v.id} (scene '${cueScene}': "${String(v.line || "").slice(0, 18)}...") drifts ${overlap.toFixed(1)}s onto shot ${s.id} (scene '${s.scene}') — bind shot cut_at to the cue's own scene!`);
        }
      }
    }
  }

  // Axis 6H · FACT-MONTAGE-RHYTHM: Measure pacing contrast (min/max shot duration spread)
  const durs = shots.map((s) => Number(s.end || 0) - Number(s.start || 0)).filter((d) => d > 0);
  const minShotDur = durs.length ? Math.round(Math.min(...durs) * 100) / 100 : 0;
  const maxShotDur = durs.length ? Math.round(Math.max(...durs) * 100) / 100 : 0;
  if (shots.length >= 15 && (maxShotDur - minShotDur) < 1.5) {
    warnings.push(`[FACT-MONTAGE-RHYTHM] Shot durations are metronomic (${minShotDur}s..${maxShotDur}s); vary pacing with long takes (4.5-6s) and fast impact cuts (0.6-1.2s).`);
  }

  // Axis 6I · FACT-GROUND-CONTACT & DOUBLE-PEDESTAL (v34.0): Verify grounded actors match stage architectural ground_y & pedestal flags!
  const stages = plan?.stages || {};
  let groundContactChecked = 0;
  for (const s of shots) {
    const stKey = s.stage_plate || s.stage_id;
    const stSpec = (stKey && stages[stKey]) || stages[s.stage_id] || null;
    if (!stSpec) continue;
    for (const a of s.actors || []) {
      const cSpec = cast[a.cast_id] || {};
      const rigType = a.rigType || cSpec.rigType || "humanoid";
      const effectivePedestal = a.hasPedestal !== undefined ? a.hasPedestal : cSpec.hasPedestal;
      if (rigType === "statue" && stSpec.has_pedestal && effectivePedestal === true) {
        violations.push(`[FACT-DOUBLE-PEDESTAL] Shot ${s.id} statue '${a.cast_id}' renders built-in mini-pedestal (hasPedestal=true) on stage '${stKey}' which already paints a marble pedestal!`);
      }
      if (Number.isFinite(stSpec.ground_y) && !a.lock_y && !Number.isFinite(a.toScale)) {
        const act = normalizeAction(a.action);
        if (rigType !== "flyer" && !SEATED_ACTIONS.has(act)) {
          groundContactChecked++;
          const dy = Math.abs(Number(a.y) - Number(stSpec.ground_y));
          if (dy > 8) {
            violations.push(`[FACT-GROUND-CONTACT] Shot ${s.id} actor '${a.cast_id}' stands at y=${a.y} while stage '${stKey}' plinth/floor is ground_y=${stSpec.ground_y} (drift ${dy.toFixed(1)}px > 8px)!`);
          }
        }
      }
    }
  }

  // Axis 6I.2 · FACT-NO-STATIC-SLIDE (v44.0): Block single static standing cutouts (`tracedPoses` without multi-frame walk cycle or `partSlots` legs) from sliding across the floor!
  for (const s of shots) {
    for (const a of s.actors || []) {
      const cSpec = cast[a.cast_id] || {};
      const rigType = a.rigType || cSpec.rigType || "humanoid";
      if (rigType === "flyer" || rigType === "statue" || rigType === "prop_rig") continue;
      const dx = Number.isFinite(a.toX) && Number.isFinite(a.x) ? Math.abs(Number(a.toX) - Number(a.x)) : 0;
      if (dx <= 24) continue;
      const hasProceduralLegs = Boolean(cSpec.partSlots && Object.keys(cSpec.partSlots).length > 0) || !cSpec.tracedPoses;
      if (hasProceduralLegs) continue;
      const tp = cSpec.tracedPoses || {};
      const act = normalizeAction(a.action);
      const isRun = /\brun\b|flee|sprint/.test(act);
      const hasWalkFrames = Boolean(tp.walk_0 && tp.walk_1);
      const hasRunFrames = Boolean((tp.run_0 && tp.run_1) || (tp.run && tp.walk_0));
      if ((isRun && !hasRunFrames) || (!isRun && !hasWalkFrames)) {
        violations.push(
          `[FACT-NO-STATIC-SLIDE] Shot ${s.id} translates '${a.cast_id}' by ${dx.toFixed(0)}px (x=${a.x}->${a.toX}, action='${a.action}') using a single static tracedPose without multi-frame walk_0/walk_1 cycle or biomechanical legs (causes cardboard ice-skating)!`
        );
      }
    }
  }
  const isPureZoomPush = (s) => {
    const c = String(s.cam || "").toLowerCase();
    if (/(dolly_in|push|snap_push|punch|whip_push)/.test(c)) return true;
    const kf = s.cam_keyframes;
    if (kf && kf.from && kf.to) {
      const ds = Number(kf.to.scale ?? 1) - Number(kf.from.scale ?? 1);
      const dx = Math.abs(Number(kf.to.cx ?? 640) - Number(kf.from.cx ?? 640));
      const dy = Math.abs(Number(kf.to.cy ?? 360) - Number(kf.from.cy ?? 360));
      if (ds >= 0.09 && dx < 42 && dy < 42) return true;
    }
    return false;
  };
  let zoomPushCount = 0;
  let maxConsecutiveZoomPush = 0;
  let curZoomRun = 0;
  let runEndId = "";
  for (const s of shots) {
    if (isPureZoomPush(s)) {
      zoomPushCount++;
      curZoomRun++;
      if (curZoomRun > maxConsecutiveZoomPush) {
        maxConsecutiveZoomPush = curZoomRun;
        runEndId = s.id;
      }
    } else {
      curZoomRun = 0;
    }
  }
  if (maxConsecutiveZoomPush >= 4) {
    violations.push(`[FACT-CAMERA-DISCIPLINE] ${maxConsecutiveZoomPush} consecutive zoom-in push shots ending at ${runEndId} (>= 4) — causes Ken-Burns zoom fatigue! Alternate composed 'locked' tripod holds, lateral pans/tracks, tilts, and pull-backs.`);
  }
  if (shots.length >= 15 && zoomPushCount / shots.length > 0.50) {
    violations.push(`[FACT-CAMERA-DISCIPLINE] Too many zoom-in push shots (${zoomPushCount}/${shots.length} = ${((zoomPushCount / shots.length) * 100).toFixed(1)}% > 50%) — reserve dolly_in for true emotional turns and let internal 24fps animation breathe on composed tripod lenses!`);
  }

  // Axis 6K · FACT-EYELINE-AXIS (v35.0): Prevent back-to-back conversations & reversed speaker gaze!
  let eyelineChecked = 0;
  const TRAVEL_ACTIONS = new Set(["walk", "run", "fly", "glide", "takeoff", "flee"]);
  for (const s of shots) {
    const acts = s.actors || [];
    if (acts.length !== 2 || s.allow_back_turned) continue;
    if (!["dialogue", "reaction", "master"].includes(String(s.type || "dialogue"))) continue;
    const [a0, a1] = acts;
    if (TRAVEL_ACTIONS.has(normalizeAction(a0.action)) || TRAVEL_ACTIONS.has(normalizeAction(a1.action))) continue;
    const dx = Math.abs(Number(a0.x) - Number(a1.x));
    if (dx < 16) continue;
    eyelineChecked++;
    const left = Number(a0.x) <= Number(a1.x) ? a0 : a1;
    const right = left === a0 ? a1 : a0;
    const lf = left.facing === -1 ? -1 : 1;
    const rf = right.facing === -1 ? -1 : 1;
    if (lf === -1 && rf === 1 && left.view !== "front" && right.view !== "front") {
      violations.push(`[FACT-EYELINE-AXIS] Shot ${s.id} places '${left.cast_id}' (x=${left.x}, facing=-1) and '${right.cast_id}' (x=${right.x}, facing=+1) BACK-TO-BACK during conversation!`);
      continue;
    }
    if (!s.allow_away_monologue) {
      const shotSpk = voices.find(
        (v) => v.speaker_cast_id && Math.min(Number(s.end), Number(v.start) + Number(v.duration)) - Math.max(Number(s.start), Number(v.start)) > 0.35
      )?.speaker_cast_id;
      if (shotSpk === left.cast_id && left.view !== "front" && lf === -1) {
        violations.push(`[FACT-EYELINE-AXIS] Shot ${s.id} speaker '${left.cast_id}' (x=${left.x}) faces LEFT (-1) away from listener '${right.cast_id}' (x=${right.x})!`);
      } else if (shotSpk === right.cast_id && right.view !== "front" && rf === 1) {
        violations.push(`[FACT-EYELINE-AXIS] Shot ${s.id} speaker '${right.cast_id}' (x=${right.x}) faces RIGHT (+1) away from listener '${left.cast_id}' (x=${left.x})!`);
      }
    }
  }

  // Axis 6L · FACT-HERO-UNIQUENESS (v35.0): Prevent flashing the exact same bespoke SVG card twice in one scene!
  const seenHeroByScene = new Map();
  for (const s of shots) {
    if (!s.svg) continue;
    const key = `${s.scene || "sc01"}::${s.svg}`;
    if (seenHeroByScene.has(key)) {
      violations.push(`[FACT-HERO-UNIQUENESS] Scene '${s.scene || "sc01"}' reuses identical hero/ECU SVG '${s.svg}' in both ${seenHeroByScene.get(key)} and ${s.id} — paint a distinct complementary angle!`);
    } else {
      seenHeroByScene.set(key, s.id);
    }
  }

  // Axis 6M · FACT-CU-HEADROOM (v36.0): Close-Up shots must frame character eyes on Rule-of-Thirds (never sunken near bottom or chopped at top)!
  let cuHeadroomChecked = 0;
  for (const s of shots) {
    if (s.svg || s.grammar === "INSERT_ECU") continue;
    const isCu = s.grammar === "PORTRAIT_CU" || s.size === "CU";
    if (!isCu) continue;
    const subj = (s.actors || []).find((a) => !s.ots_actor || a.cast_id !== s.ots_actor) || (s.actors || [])[0];
    if (!subj) continue;
    cuHeadroomChecked++;
    const eyePos = computeActorEyeWorldPos(subj, cast[subj.cast_id] || {});
    const kf = s.cam_keyframes;
    const midSc = kf && kf.from && kf.to
      ? 0.5 * (Number(kf.from.scale ?? 1.76) + Number(kf.to.scale ?? 1.76))
      : (s.size === "CU" ? 1.76 : 1.56);
    const midCyRaw = kf && kf.from && kf.to
      ? 0.5 * (Number(kf.from.cy ?? kf.from.y ?? 368) + Number(kf.to.cy ?? kf.to.y ?? 368))
      : Number(s.focus_y ?? 368);
    const halfH = 360 / Math.max(1, midSc);
    const clampedCy = Math.max(halfH, Math.min(720 - halfH, midCyRaw));
    const screenEyeY = 360 + (eyePos.y - clampedCy) * midSc;
    if (screenEyeY > 410 || screenEyeY < 145) {
      violations.push(`[FACT-CU-HEADROOM] Close-up shot ${s.id} frames '${subj.cast_id}' eyes at screenY=${Math.round(screenEyeY)}px (expected Rule-of-Thirds 145..410px) — causes dead ceiling headroom or chopped forehead!`);
    }
  }

  // Axis 6N · FACT-DIALOGUE-COVERAGE (v36.0): Multi-character dialogue films (>= 25 shots, >= 8 spoken dialogue cues) must include OTS shot/reverse-shot coverage!
  const spokenSpeakers = new Set(voices.map((v) => v.speaker_cast_id).filter(Boolean));
  const spokenCueCount = voices.filter((v) => Boolean(v.speaker_cast_id)).length;
  const otsShotCount = shots.filter((s) => s.grammar === "OTS_REVERSE" || s.size === "OTS" || Boolean(s.ots_actor)).length;
  if (shots.length >= 25 && spokenSpeakers.size >= 2 && spokenCueCount >= 8 && otsShotCount < 2) {
    violations.push(`[FACT-DIALOGUE-COVERAGE] Dialogue film has ${spokenCueCount} spoken lines across ${spokenSpeakers.size} characters but only ${otsShotCount} Over-The-Shoulder (OTS_REVERSE) shots (< 2) — relies solely on flat side-by-side 2-shots instead of theatrical shot/reverse-shot depth!`);
  }

  return {
    passed: violations.length === 0,
    gate: `L4-FACT-CHECK:${plan?.project || "unknown"}`,
    violations,
    warnings,
    metrics: {
      interiorWeatherChecked,
      postureFactsChecked,
      castChecked,
      propsChecked,
      locoChecked,
      zoomPingPongCount,
      sceneSyncChecked,
      groundContactChecked,
      eyelineChecked,
      cuHeadroomChecked,
      otsShotCount,
      zoomPushCount,
      maxConsecutiveZoomPush,
      pacingRangeSec: `${minShotDur}..${maxShotDur}`,
      visualRubricAxes: VISUAL_FACT_CHECK_RUBRIC.length,
    },
    visualRubric: VISUAL_FACT_CHECK_RUBRIC,
  };
}

export function runFactCheckOnDir(prodDir) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) {
    return { passed: false, gate: "L4-FACT-CHECK", violations: ["Missing 04-director-plan.json"], warnings: [], metrics: {} };
  }
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const spinePath = path.join(abs, "01-audio-spine.json");
  const spine = fs.existsSync(spinePath) ? JSON.parse(fs.readFileSync(spinePath, "utf8")) : null;
  const res = runDeterministicFactCheck(plan, spine);

  const biblePath = path.join(abs, "00-creative-bible.json");
  const bible = fs.existsSync(biblePath) ? JSON.parse(fs.readFileSync(biblePath, "utf8")) : null;
  const lockedArtQuality = String(
    bible?.art_direction?.default_art_quality || bible?.art_direction?.artQuality || ""
  ).toLowerCase();
  const requireHighCraftVectors = lockedArtQuality === "high";

  // v34.0 + v43.2 SVG Asset Hygiene & High-Craft Art Density Gates:
  //   1. FACT-CLEAN-STAGE : stages/*.svg must be pure architectural/environmental plates (zero baked `hc*` runtime paper-doll rigs!)
  //   2. FACT-HERO-BESPOKE: shots/*.svg hero/ECU keyframes must be true bespoke artwork (zero dumped `hc*` paper-doll rigs!)
  //   3. FACT-ART-DENSITY : when L0 bible locks `default_art_quality: "high"`, block 5-10KB LLM hand-coded geometric stick-SVGs & 2KB procedural paper-dolls!
  const RASTER_BITMAP_RE = /<image\b|data:image\/(?:png|jpeg|jpg|webp|gif)/i;
  const DUMPED_RIG_RE = /\bhc\d+_(top|bot|skin|hair|blush)\b/;
  let stagesScanned = 0;
  let heroShotsScanned = 0;
  let foreground25dStages = 0;
  const stagesDir = path.join(abs, "stages");
  if (fs.existsSync(stagesDir)) {
    for (const f of fs.readdirSync(stagesDir).filter((x) => x.endsWith(".svg")).sort()) {
      stagesScanned++;
      const fp = path.join(stagesDir, f);
      const svg = fs.readFileSync(fp, "utf8");
      if (RASTER_BITMAP_RE.test(svg)) {
        res.violations.push(`[FACT-NO-RASTER-BITMAP] Stage SVG 'stages/${f}' embeds a raster bitmap (<image> / data:image/*)! 100% pure-vector geometry is mandatory.`);
      }
      if (DUMPED_RIG_RE.test(svg)) {
        res.violations.push(`[FACT-CLEAN-STAGE] Stage SVG 'stages/${f}' bakes a dumped runtime paper-doll character rig (hc*_*) into the background plate! Stages must contain pure environment/architecture only.`);
      }
      if (/data-layer=["']foreground["']/i.test(svg)) foreground25dStages++;
      if (requireHighCraftVectors) {
        const bytes = Buffer.byteLength(svg, "utf8");
        const vecElemCount = (svg.match(/<(?:path|polygon|polyline|circle|ellipse|rect|line)\b/gi) || []).length;
        const subpathCount = (svg.match(/[Mm]\s*[-+0-9.]/g) || []).length;
        if (bytes < 9500 || (subpathCount < 28 && vecElemCount < 45)) {
          res.violations.push(
            `[FACT-ART-DENSITY] Stage 'stages/${f}' is only ${(bytes / 1024).toFixed(1)}KB (${vecElemCount} vector elements, ${subpathCount} subpaths) — below high-craft multi-layer pure-vector threshold (>= 9.5KB & >= 45 vector elements)!`
          );
        }
      }
    }
  }
  const shotsDir = path.join(abs, "shots");
  if (fs.existsSync(shotsDir)) {
    for (const f of fs.readdirSync(shotsDir).filter((x) => x.endsWith(".svg")).sort()) {
      heroShotsScanned++;
      const fp = path.join(shotsDir, f);
      const svg = fs.readFileSync(fp, "utf8");
      if (RASTER_BITMAP_RE.test(svg)) {
        res.violations.push(`[FACT-NO-RASTER-BITMAP] Hero/ECU SVG 'shots/${f}' embeds a raster bitmap (<image> / data:image/*)! 100% pure-vector geometry is mandatory.`);
      }
      if (DUMPED_RIG_RE.test(svg)) {
        res.violations.push(`[FACT-HERO-BESPOKE] Hero/ECU SVG 'shots/${f}' dumps a raw runtime paper-doll humanoid rig (hc*_*) instead of bespoke vector keyframe artwork!`);
      }
      if (requireHighCraftVectors) {
        const bytes = Buffer.byteLength(svg, "utf8");
        const vecElemCount = (svg.match(/<(?:path|polygon|polyline|circle|ellipse|rect|line)\b/gi) || []).length;
        const subpathCount = (svg.match(/[Mm]\s*[-+0-9.]/g) || []).length;
        if (bytes < 6500 || (subpathCount < 25 && vecElemCount < 32)) {
          res.violations.push(
            `[FACT-ART-DENSITY] Hero/ECU 'shots/${f}' is only ${(bytes / 1024).toFixed(1)}KB (${vecElemCount} vector elements, ${subpathCount} subpaths) — below high-craft pure-vector threshold (>= 6.5KB & >= 32 vector elements)!`
          );
        }
      }
    }
  }
  const posesDir = path.join(abs, "poses");
  if (fs.existsSync(posesDir)) {
    for (const f of fs.readdirSync(posesDir).filter((x) => x.endsWith(".svg")).sort()) {
      const svg = fs.readFileSync(path.join(posesDir, f), "utf8");
      if (RASTER_BITMAP_RE.test(svg)) {
        res.violations.push(`[FACT-NO-RASTER-BITMAP] Pose SVG 'poses/${f}' embeds a raster bitmap (<image> / data:image/*)! 100% pure-vector geometry is mandatory.`);
      }
    }
  }
  res.metrics.stagesScanned = stagesScanned;
  res.metrics.heroShotsScanned = heroShotsScanned;
  res.metrics.foreground25dStages = foreground25dStages;
  res.passed = res.violations.length === 0;
  return res;
}
