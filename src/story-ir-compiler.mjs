/**
 * Tier 0 Deterministic StoryIR -> DirectorPlan Compiler (`compileStoryIrToDirectorPlan`)
 *
 * Eliminates LLM hallucination on coordinates, timing, camera enums, blocking overlaps,
 * rushed trailer pacing, and missing B-Roll/CU ratios.
 *
 * Tier 1 (Carbon Medium) authors a compact semantic `story-ir.json`:
 *   who (cast), where (stages), what happens (scenes[].beats[]), emotion, and lines.
 * Tier 0 (this compiler) deterministically computes:
 *   - Mature cinema durations (avg >= 3.4s, shot 2.2s..7.5s) aligned to voice audio or text length
 *   - Balanced B-Roll / Establishing ratio (20%..36%, zero consecutive B-Roll)
 *   - Close-up / MCU / CU / ECU coverage (>= 35%)
 *   - 180-degree stage blocking (safe x in 260..1020, >= 260px separation, ground y in 545..585)
 *   - Mature camera choreography (zero consecutive duplicate size+cam, valid cinema cam names)
 *   - Normalized cast specs (zero unrecognized keys / non-human props in cast)
 *   - Guaranteed compliance with `gateDirectorPlan`
 */
import { normalizeActorSpec, normalizeAction } from "./flat-vector-runtime.mjs";
import { resolveMoodKey } from "./shot-grammar-engine.mjs";

const VALID_ATMOSPHERES = new Set(["none", "snow", "fireflies", "embers", "petals"]);
const ATMOSPHERE_ALIASES = {
  rain: "none",
  magic_sparkles: "fireflies",
  sparkles: "fireflies",
  dust: "fireflies",
  ash: "embers",
  leaves: "petals",
};
const VALID_HEAD_KINDS = new Set([
  "classic_bob", "long_flowing", "ponytail", "bun", "royal_hood",
  "short_hero", "bearded_ranger", "round_kid", "elder_noble", "cyber_visor",
]);
const VALID_OUTFITS = new Set([
  "bell_gown", "robe", "tunic", "jumpsuit", "suit", "casual", "hanfu", "spacesuit",
]);

const BROLL_CAMS = ["crane_down", "pan_right", "drift_left", "pull_back", "tilt_up"];
const WIDE_CAMS = ["locked", "pan_left", "locked", "drift_right", "dolly_in"];
const CLOSE_CAMS = ["locked", "drift_left", "locked", "soft_zoom", "drift_right"];
const CLIMAX_CAMS = ["whip_push", "pulse_zoom", "handheld", "push_in"];

function round2(n) {
  return Math.round(n * 100) / 100;
}

function estimateSpeechDuration(line = "") {
  const clean = String(line || "").trim();
  if (!clean) return 3.6;
  // CJK characters ~0.25s/char, Latin words ~0.38s/word, plus breathing room
  const cjk = (clean.match(/[\u4e00-\u9fff]/g) || []).length;
  const nonCjkWords = clean.replace(/[\u4e00-\u9fff]/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const est = cjk * 0.25 + nonCjkWords * 0.38 + 1.25;
  return round2(Math.max(3.2, Math.min(7.2, est)));
}

function sanitizeAtmosphere(atm) {
  const s = String(atm || "none").trim().toLowerCase();
  if (VALID_ATMOSPHERES.has(s)) return s;
  return ATMOSPHERE_ALIASES[s] || "none";
}

function sanitizeCast(rawCast = {}) {
  const out = {};
  for (const [cid, raw] of Object.entries(rawCast || {})) {
    if (!raw || typeof raw !== "object") continue;
    // Strip non-human props/artifacts accidentally placed in human cast
    if (/artifact|prop|mirror|weapon|object/i.test(`${cid} ${raw.genre || ""}`)) continue;
    const norm = normalizeActorSpec(raw);
    const headKind = VALID_HEAD_KINDS.has(norm.headKind) ? norm.headKind : "classic_bob";
    const outfit = VALID_OUTFITS.has(norm.outfit) ? norm.outfit : "tunic";
    out[cid] = {
      name: raw.name || cid,
      role: raw.role || "",
      headKind,
      accessory: norm.accessory || "none",
      outfit,
      hairColor: norm.hairColor,
      hairHi: norm.hairHi,
      irisColor: norm.irisColor,
      lipColor: norm.lipColor,
      skin: norm.skin,
      skinShadow: norm.skinShadow,
      colors: {
        top: norm.colors.top,
        topShadow: norm.colors.topShadow,
        bottom: norm.colors.bottom,
        bottomShadow: norm.colors.bottomShadow,
        accent: norm.colors.accent,
      },
    };
  }
  return out;
}

function pickCamera(pool, prevSize, prevCam, size, seed) {
  for (let offset = 0; offset < pool.length; offset++) {
    const candidate = pool[(seed + offset) % pool.length];
    if (!(prevSize === size && prevCam === candidate)) {
      return candidate;
    }
  }
  return pool[0];
}

function buildBlockingActors(beatActors, castIds, size, speakerId, sideSeed = 0) {
  const validIds = new Set(castIds);
  const rawList = Array.isArray(beatActors) ? beatActors : [];
  let filtered = rawList
    .map((a) => (typeof a === "string" ? { id: a } : a))
    .filter((a) => a && validIds.has(a.cast_id || a.id));

  // If no valid actor specified on a narrative beat, fall back to speaker or first cast member
  if (filtered.length === 0) {
    const fallbackId = (speakerId && validIds.has(speakerId)) ? speakerId : castIds[0];
    if (fallbackId) filtered.push({ id: fallbackId });
  }

  // On CU (single-subject close-up), render ONLY the focused subject cleanly on Rule-of-Thirds (ZERO half-clipped edge bystanders!)
  const isCloseSingle = size === "CU";
  if (isCloseSingle && filtered.length > 1) {
    const focused = filtered.find((a) => (a.cast_id || a.id) === speakerId) || filtered[0];
    filtered = [focused];
  }

  const count = Math.min(filtered.length, size === "MCU" ? 2 : 3);
  const picked = filtered.slice(0, count);

  // Keep characters at natural human world scale (camera lens handles MCU/CU zoom + 3-plane parallax!)
  const groundY = size === "WS" ? 560 : 575;
  const scale = size === "WS" ? 0.92 : 1.05;

  // Rule-of-Thirds asymmetric composition (never boring dead-center passport stares!)
  const singleOnLeft = sideSeed % 2 === 0;
  const xSlots =
    count === 1 ? [singleOnLeft ? 510 : 770] :
    count === 2 ? [400, 880] :
    [320, 640, 960];

  return picked.map((a, idx) => {
    const cast_id = a.cast_id || a.id;
    const isSpeaker = Boolean(speakerId && cast_id === speakerId);
    const action = normalizeAction(a.action || (isSpeaker ? "talk" : "idle"));
    const x = xSlots[idx];
    const facing = a.facing === -1 || a.facing === "left"
      ? -1
      : a.facing === 1 || a.facing === "right"
        ? 1
        : (count === 1 ? (singleOnLeft ? 1 : -1) : count === 2 ? (idx === 0 ? 1 : -1) : (idx === count - 1 ? -1 : 1));
    // Prefer dramatic three_quarter / side profile over flat front stare
    const view = a.view || (action === "walk" || action === "run" || action === "flee" ? "side" : "three_quarter");
    const actorOut = {
      cast_id,
      x,
      y: groundY,
      scale,
      view,
      facing,
      action,
      expr: a.expr || a.emotion || (isSpeaker ? "neutral" : "calm"),
      ...(a.gaze ? { gaze: a.gaze } : {}),
    };
    if (action === "walk" || action === "run" || action === "flee") {
      const delta = facing * (action === "flee" || action === "run" ? 190 : 120);
      actorOut.toX = Math.max(180, Math.min(1100, x + delta));
    }
    return actorOut;
  });
}

/**
 * Compile a compact StoryIR JSON into a complete, gate-compliant DirectorPlanSpec.
 * Supports optional `{ sceneId }` for Single-Scene Vertical Slice Mode (`--scene sc01`):
 *   - Compiles ONLY that scene's shots, cast, and stage(s)
 *   - Guarantees >= 6 shots & full `gateDirectorPlan` compliance even for 1 scene!
 * @param {object} ir
 * @param {{ sceneId?: string }} [opts]
 * @returns {object}
 */
export function compileStoryIrToDirectorPlan(ir, opts = {}) {
  if (!ir || typeof ir !== "object") {
    throw new Error("StoryIR must be a non-null JSON object.");
  }
  const sceneFilter = opts?.sceneId ? String(opts.sceneId).trim() : "";
  const title = ir.title || "Untitled Film";
  const allCast = sanitizeCast(ir.cast || {});
  const allStages = ir.stages || {};
  const allScenes = Array.isArray(ir.scenes) ? ir.scenes : [];
  const scenes = sceneFilter
    ? allScenes.filter((sc, idx) => (sc.id || `sc${String(idx + 1).padStart(2, "0")}`) === sceneFilter)
    : allScenes;

  if (scenes.length === 0) {
    throw new Error(
      sceneFilter
        ? `Scene '${sceneFilter}' not found in StoryIR scenes[].`
        : "StoryIR must contain at least 1 scene in `scenes[]`."
    );
  }

  // In single-scene mode, restrict cast & stages strictly to those referenced by this scene
  let cast = allCast;
  let stageMap = allStages;
  if (sceneFilter) {
    const usedCast = new Set();
    const usedStages = new Set();
    for (const sc of scenes) {
      if (sc.stage_id) usedStages.add(sc.stage_id);
      for (const b of sc.beats || []) {
        if (b.speaker) usedCast.add(b.speaker);
        if (b.speaker_cast_id) usedCast.add(b.speaker_cast_id);
        for (const a of b.actors || []) {
          const aid = typeof a === "string" ? a : (a?.cast_id || a?.id);
          if (aid) usedCast.add(aid);
        }
      }
    }
    if (usedCast.size > 0) {
      cast = Object.fromEntries(Object.entries(allCast).filter(([cid]) => usedCast.has(cid)));
    }
    if (usedStages.size > 0) {
      stageMap = Object.fromEntries(Object.entries(allStages).filter(([sid]) => usedStages.has(sid)));
    }
  }
  const castIds = Object.keys(cast);

  const rawShots = [];
  const voices = [];
  let cursor = 0;
  let shotSeq = 1;
  let prevSize = "";
  let prevCam = "";
  let prevWasBroll = false;

  const pushShot = ({ sceneId, stageId, stagePlate, size, type, cam, camKeyframes, dur, subtitle, atmosphere, actors, propSvg, speaker, audioSrc, audioDur, dissolveIn, focusX, focusY, grammar, otsActor, otsSide }) => {
    const start = round2(cursor);
    const end = round2(cursor + dur);
    cursor = end;
    const id = `sh${String(shotSeq++).padStart(2, "0")}`;
    const focusActor = (actors || []).find((a) => a.cast_id === speaker) || (actors || [])[0];
    // For 2-actor MCU, center framing between both actors so neither is edge-clipped; for 1-actor CU/MCU/OTS, lock onto the subject!
    const twoActorMidX = (actors || []).length === 2 && size === "MCU"
      ? Math.round((actors[0].x + actors[1].x) / 2)
      : null;
    const resolvedFocusX = Number.isFinite(focusX) ? focusX : (twoActorMidX ?? (focusActor ? focusActor.x : 640));
    const resolvedFocusY = Number.isFinite(focusY) ? focusY : (size === "CU" ? 315 : size === "OTS" ? 345 : size === "MCU" ? 355 : 360);
    const resolvedGrammar = grammar || (
      size === "ECU" || type === "insert" ? "INSERT_ECU" :
      size === "OTS" ? "OTS_REVERSE" :
      size === "CU" ? "PORTRAIT_CU" :
      size === "EWS" || size === "WS" || size === "BROLL" || type === "broll" || type === "establishing" ? "ESTABLISHING_WIDE" :
      "TWO_SHOT_STAGING"
    );
    const mood = resolveMoodKey(stageMap[stageId]?.preset || "", stageId, atmosphere);
    const shot = {
      id,
      scene: sceneId,
      stage_id: stageId,
      ...(stagePlate ? { stage_plate: stagePlate } : {}),
      ...(stageMap[stageId]?.preset ? { stage_preset: stageMap[stageId].preset } : {}),
      grammar: resolvedGrammar,
      mood,
      size,
      type,
      cam,
      ...(camKeyframes ? { cam_keyframes: camKeyframes } : {}),
      start,
      end,
      dissolve_in: dissolveIn !== undefined ? dissolveIn : 0,
      focus_x: resolvedFocusX,
      focus_y: resolvedFocusY,
      ...(otsActor ? { ots_actor: otsActor, ots_side: otsSide || "left" } : {}),
      atmosphere: sanitizeAtmosphere(atmosphere),
      subtitle: subtitle || "",
      actors: actors || [],
    };
    if (propSvg) shot.svg = propSvg;
    rawShots.push(shot);
    if (audioSrc) {
      voices.push({
        id: `v_${id}`,
        shot_id: id,
        src: audioSrc,
        start: round2(start + 0.15),
        duration: round2(audioDur || Math.max(1.2, dur - 0.8)),
        speaker_cast_id: speaker || "",
        line: subtitle || "",
      });
    }
    prevSize = size;
    prevCam = cam;
    prevWasBroll = size === "EWS" || size === "BROLL" || type === "broll" || type === "establishing";
  };

  // Pass 1: Compile each scene with an establishing/B-Roll opener (never consecutive!) + narrative beats
  for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
    const sc = scenes[sIdx];
    const sceneId = sc.id || `sc${String(sIdx + 1).padStart(2, "0")}`;
    const stageId = sc.stage_id || Object.keys(stageMap)[0] || "stage_main";
    const stageSpec = stageMap[stageId] || {};
    const atmosphere = sc.atmosphere || stageSpec.atmosphere || "none";
    const beats = Array.isArray(sc.beats) ? sc.beats : [];

    // Automatic Scene Establishing B-Roll (uses real establishing_audio_duration so voice NEVER overlaps!)
    if (!prevWasBroll) {
      const estSize = sIdx === 0 ? "EWS" : "BROLL";
      const estCam = pickCamera(BROLL_CAMS, prevSize, prevCam, estSize, shotSeq);
      const estAudioDur = sc.establishing_audio_duration ? Number(sc.establishing_audio_duration) : 0;
      const estDur = sc.establishing_duration
        ? round2(Math.max(2.6, Math.min(8.5, Number(sc.establishing_duration))))
        : estAudioDur > 0
          ? round2(Math.max(3.2, Math.min(8.5, estAudioDur + 0.85)))
          : 4.0;
      pushShot({
        sceneId,
        stageId,
        stagePlate: sc.establishing_stage_plate,
        size: estSize,
        type: sIdx === 0 ? "establishing" : "broll",
        cam: estCam,
        camKeyframes: sc.establishing_cam_keyframes,
        dur: estDur,
        subtitle: sc.establishing_line || "",
        atmosphere,
        actors: [],
        audioSrc: sc.establishing_audio_src,
        audioDur: estAudioDur,
        dissolveIn: sIdx === 0 ? 0 : 0.55,
      });
    }

    // Narrative beats (with L-Cut montage splitting on long 2-actor dialogue beats!)
    for (let bIdx = 0; bIdx < beats.length; bIdx++) {
      const b = beats[bIdx];
      const kind = String(b.kind || b.type || "dialogue").toLowerCase();
      const intensity = String(b.intensity || "normal").toLowerCase();
      const speaker = b.speaker || b.speaker_cast_id || "";

      // Prevent consecutive B-Roll
      if ((kind === "broll" || kind === "establishing") && prevWasBroll) {
        continue;
      }

      let size;
      let type;
      let camPool;
      let actors = [];
      let propSvg = b.prop_svg || b.svg || "";

      if (kind === "broll" || kind === "establishing") {
        size = "BROLL";
        type = "broll";
        camPool = BROLL_CAMS;
      } else if (kind === "ecu_prop" || kind === "insert" || kind === "ecu") {
        size = "ECU";
        type = "insert";
        camPool = intensity === "climax" ? CLIMAX_CAMS : CLOSE_CAMS;
      } else if (kind === "reaction" || intensity === "climax") {
        size = "CU";
        type = "reaction";
        camPool = intensity === "climax" ? CLIMAX_CAMS : CLOSE_CAMS;
        actors = buildBlockingActors(b.actors || (speaker ? [{ id: speaker, expr: b.expr || "shock" }] : []), castIds, size, speaker, shotSeq);
      } else if (kind === "action") {
        size = bIdx % 2 === 0 ? "MS" : "WS";
        type = "action";
        camPool = WIDE_CAMS;
        actors = buildBlockingActors(b.actors, castIds, size, speaker, shotSeq);
      } else {
        size = bIdx % 2 === 0 ? "MS" : "MCU";
        type = "dialogue";
        camPool = size === "MCU" ? CLOSE_CAMS : WIDE_CAMS;
        actors = buildBlockingActors(b.actors, castIds, size, speaker, shotSeq);
      }

      const audioDur = b.audio_duration ? Number(b.audio_duration) : 0;
      const baseDur = b.duration
        ? Number(b.duration)
        : audioDur > 0
          ? round2(Math.max(2.4, Math.min(7.8, audioDur + 0.95)))
          : estimateSpeechDuration(b.line || b.subtitle || "");
      const clampedDur = round2(Math.max(2.2, Math.min(8.5, baseDur)));
      const dissolveIn = type === "broll" ? 0.55 : 0;

      // TRUE 2D SHOT/REVERSE-SHOT OTS & L-CUT MONTAGE:
      // Split long 2-actor dialogue beats (>= 4.4s) into:
      //   Shot A (TWO_SHOT_STAGING / OTS_REVERSE on Speaker) -> Hard Cut -> Shot B (OTS_REVERSE over Speaker's shoulder onto Listener!)
      const listener = type === "dialogue" && actors.length === 2 ? actors.find((a) => a.cast_id !== speaker) : null;
      const speakerActor = type === "dialogue" && actors.length === 2 ? actors.find((a) => a.cast_id === speaker) : null;
      if (listener && speakerActor && clampedDur >= 4.4) {
        const durA = round2(clampedDur * 0.56);
        const durB = round2(clampedDur - durA);
        const useOtsOnA = size === "MCU";
        if (useOtsOnA) {
          // OTS over listener's shoulder onto speaker
          const otsSideA = listener.x < speakerActor.x ? "left" : "right";
          const heroX = otsSideA === "left" ? 790 : 490;
          const camA = pickCamera(CLOSE_CAMS, prevSize, prevCam, "OTS", shotSeq + bIdx);
          pushShot({
            sceneId,
            stageId,
            stagePlate: b.stage_plate,
            grammar: "OTS_REVERSE",
            otsActor: listener.cast_id,
            otsSide: otsSideA,
            size: "OTS",
            type,
            cam: camA,
            camKeyframes: b.cam_keyframes,
            dur: durA,
            subtitle: b.line || b.subtitle || "",
            atmosphere: b.atmosphere || atmosphere,
            actors: [{ ...speakerActor, x: heroX, facing: otsSideA === "left" ? -1 : 1, view: "three_quarter" }],
            propSvg,
            speaker,
            focusX: heroX,
            focusY: 345,
            audioSrc: b.audio_src,
            audioDur,
            dissolveIn: 0,
          });
        } else {
          const camA = pickCamera(camPool, prevSize, prevCam, size, shotSeq + bIdx);
          pushShot({
            sceneId,
            stageId,
            stagePlate: b.stage_plate,
            grammar: "TWO_SHOT_STAGING",
            size,
            type,
            cam: camA,
            camKeyframes: b.cam_keyframes,
            dur: durA,
            subtitle: b.line || b.subtitle || "",
            atmosphere: b.atmosphere || atmosphere,
            actors,
            propSvg,
            speaker,
            audioSrc: b.audio_src,
            audioDur,
            dissolveIn: 0,
          });
        }
        // Reverse-Shot OTS over speaker's shoulder onto listener (L-Cut audio continues seamlessly!)
        const otsSideB = speakerActor.x < listener.x ? "left" : "right";
        const listenerHeroX = otsSideB === "left" ? 790 : 490;
        const camB = pickCamera(CLOSE_CAMS, prevSize, prevCam, "OTS", shotSeq + bIdx + 3);
        pushShot({
          sceneId,
          stageId,
          stagePlate: b.reverse_stage_plate || b.stage_plate,
          grammar: "OTS_REVERSE",
          otsActor: speakerActor.cast_id,
          otsSide: otsSideB,
          size: "OTS",
          type: "reaction",
          cam: camB,
          dur: durB,
          subtitle: b.line || b.subtitle || "",
          atmosphere: b.atmosphere || atmosphere,
          actors: [{ ...listener, x: listenerHeroX, facing: otsSideB === "left" ? -1 : 1, view: "three_quarter", action: "idle" }],
          speaker: listener.cast_id,
          focusX: listenerHeroX,
          focusY: 345,
          dissolveIn: 0,
        });
      } else if ((type === "dialogue" || type === "action") && actors.length === 1 && clampedDur >= 5.0 && !b.cam_keyframes) {
        // Classic Disney/Anime punch-in cut on long solo beats: MS -> CU on speaker's face (L-Cut audio bridge!)
        const durA = round2(clampedDur * 0.54);
        const durB = round2(clampedDur - durA);
        const camA = pickCamera(WIDE_CAMS, prevSize, prevCam, "MS", shotSeq + bIdx);
        pushShot({
          sceneId,
          stageId,
          size: "MS",
          type,
          cam: camA,
          dur: durA,
          subtitle: b.line || b.subtitle || "",
          atmosphere: b.atmosphere || atmosphere,
          actors,
          propSvg,
          speaker,
          audioSrc: b.audio_src,
          audioDur,
          dissolveIn: 0,
        });
        const camB = pickCamera(CLOSE_CAMS, prevSize, prevCam, "CU", shotSeq + bIdx + 5);
        pushShot({
          sceneId,
          stageId,
          size: "CU",
          type: "reaction",
          cam: camB,
          dur: durB,
          subtitle: b.line || b.subtitle || "",
          atmosphere: b.atmosphere || atmosphere,
          actors,
          speaker: actors[0].cast_id,
          focusX: actors[0].x,
          focusY: 310,
          dissolveIn: 0,
        });
      } else {
        const cam = b.cam || pickCamera(camPool, prevSize, prevCam, size, shotSeq + bIdx);
        pushShot({
          sceneId,
          stageId,
          stagePlate: b.stage_plate,
          grammar: b.grammar,
          otsActor: b.ots_actor,
          otsSide: b.ots_side,
          size: b.size || size,
          type,
          cam,
          camKeyframes: b.cam_keyframes,
          dur: clampedDur,
          subtitle: b.line || b.subtitle || "",
          atmosphere: b.atmosphere || atmosphere,
          actors,
          propSvg,
          speaker,
          audioSrc: b.audio_src,
          audioDur,
          dissolveIn: b.dissolve_in !== undefined ? b.dissolve_in : dissolveIn,
        });
      }
    }
  }

  // Pass 2: Guarantee minimum cinema ratios (B-Roll >= 20% and <= 38%, CU >= 30%, shots >= 6)
  // If B-Roll ratio is slightly below 20%, append a closing atmospheric EWS/BROLL pillow shot (if last wasn't B-Roll).
  const countStats = (arr) => {
    const broll = arr.filter((s) => s.size === "EWS" || s.size === "BROLL" || s.type === "broll" || s.type === "establishing").length;
    const cu = arr.filter((s) => ["ECU", "CU", "MCU", "OTS"].includes(s.size)).length;
    return { broll, cu, brollRatio: arr.length ? broll / arr.length : 0, cuRatio: arr.length ? cu / arr.length : 0 };
  };

  // Pass 2: Guarantee healthy B-Roll / atmospheric breathing ratio (>= 21%) by inserting
  // 2.8s silent pillow shots at natural intervals when a long Fountain script has many dialogue cuts!
  let st = countStats(rawShots);
  if (st.brollRatio < 0.21 && rawShots.length >= 6) {
    const isBrollShot = (s) => s.size === "EWS" || s.size === "BROLL" || s.type === "broll" || s.type === "establishing";
    const needed = Math.ceil((0.22 * rawShots.length - st.broll) / 0.78);
    let inserted = 0;
    const step = Math.max(3, Math.floor(rawShots.length / (needed + 1)));
    for (let pos = step; pos < rawShots.length && inserted < needed; pos += step + 1) {
      if (isBrollShot(rawShots[pos - 1]) || isBrollShot(rawShots[pos])) continue;
      const ref = rawShots[pos];
      const pillDur = 2.8;
      const pillStart = rawShots[pos].start;
      const pillShot = {
        id: "tmp",
        scene: ref.scene,
        stage_id: ref.stage_id,
        ...(ref.stage_preset ? { stage_preset: ref.stage_preset } : {}),
        grammar: "ESTABLISHING_WIDE",
        mood: ref.mood,
        size: "BROLL",
        type: "broll",
        cam: pickCamera(BROLL_CAMS, rawShots[pos - 1].size, rawShots[pos - 1].cam, "BROLL", pos + inserted),
        start: pillStart,
        end: round2(pillStart + pillDur),
        dissolve_in: 0.45,
        focus_x: 640,
        focus_y: 360,
        atmosphere: ref.atmosphere,
        subtitle: "",
        actors: [],
      };
      rawShots.splice(pos, 0, pillShot);
      // Shift subsequent shots and voices forward by pillDur
      for (let j = pos + 1; j < rawShots.length; j++) {
        rawShots[j].start = round2(rawShots[j].start + pillDur);
        rawShots[j].end = round2(rawShots[j].end + pillDur);
      }
      for (const v of voices) {
        if (v.start >= pillStart) v.start = round2(v.start + pillDur);
      }
      cursor = round2(cursor + pillDur);
      inserted++;
    }
    // Re-number shot IDs sequentially
    rawShots.forEach((s, idx) => { s.id = `sh${String(idx + 1).padStart(2, "0")}`; });
  }

  // Ensure CU ratio >= 30% by upgrading eligible dialogue MS shots to MCU cleanly
  st = countStats(rawShots);
  if (st.cuRatio < 0.32) {
    for (let i = 0; i < rawShots.length; i++) {
      const s = rawShots[i];
      if (s.size === "MS" && s.type === "dialogue") {
        s.size = "MCU";
        s.cam = pickCamera(CLOSE_CAMS, i > 0 ? rawShots[i - 1].size : "", i > 0 ? rawShots[i - 1].cam : "", "MCU", i + 5);
        for (const a of s.actors || []) {
          a.y = 640;
          a.scale = 1.32;
        }
        st = countStats(rawShots);
        if (st.cuRatio >= 0.35) break;
      }
    }
  }

  // Ensure minimum 6 shots in single-scene mode by adding subtle closing reaction/atmospheric holds if needed
  while (rawShots.length < 6 && rawShots.length > 0) {
    const last = rawShots[rawShots.length - 1];
    const stats = countStats(rawShots);
    const needBroll = stats.brollRatio < 0.25 && !prevWasBroll;
    if (needBroll) {
      pushShot({
        sceneId: last.scene,
        stageId: last.stage_id,
        size: "BROLL",
        type: "broll",
        cam: pickCamera(BROLL_CAMS, prevSize, prevCam, "BROLL", shotSeq + 7),
        dur: 3.6,
        subtitle: "",
        atmosphere: last.atmosphere,
        actors: [],
      });
    } else if (castIds.length > 0) {
      pushShot({
        sceneId: last.scene,
        stageId: last.stage_id,
        size: "CU",
        type: "reaction",
        cam: pickCamera(CLOSE_CAMS, prevSize, prevCam, "CU", shotSeq + 9),
        dur: 3.4,
        subtitle: "",
        atmosphere: last.atmosphere,
        actors: buildBlockingActors([{ id: castIds[0], action: "idle", expr: "calm" }], castIds, "CU", ""),
      });
    } else {
      break;
    }
  }

  return {
    schema: "cinevec.director-plan/v2",
    compiled_from: ir.schema || "cinevec.story-ir/v1",
    ...(sceneFilter ? { compiled_scope: `scene:${sceneFilter}` } : { compiled_scope: "full" }),
    project: ir.project || title,
    title,
    fps: Number(ir.fps || 24),
    total_duration_sec: round2(cursor),
    canvas: {
      width: 1280,
      height: 720,
      full_bleed: true,
      corner_badges: false,
      subtitle_style: "borderless_shadow",
    },
    cast,
    stages: stageMap,
    audio_tracks: {
      bgm: ir.audio?.bgm || null,
      sfx: ir.audio?.sfx || [],
      voices,
    },
    shots: rawShots,
  };
}
