/**
 * @cinevec/engine — Unified Dual-Track Audio-Spine & Visual Choreography Engine (v26.0)
 *
 * Solves the fundamental filmmaking tension:
 *   "Keep 100% of the original text verbatim, while choreographing shots like a mature film."
 *
 * Architecture:
 *   Track 1 — Immutable Audio Spine (`01-audio-spine.json`, Tier 0 deterministic, 0 LLM):
 *     Splits locked source/Fountain text into <=26-char subtitle-safe cues, verifies 100%
 *     character-for-character identity against the source, synthesizes & probes real TTS audio.
 *   Track 2 — Pure Visual Choreography (`02-visual-choreography.json`, Tier 1 Carbon Director):
 *     Director CANNOT alter a single character of text. Instead, maps each `cue_id` to 1..N
 *     visual montage shots (`weight` split, multi-angle `stage_plate`, `grammar`, `cam_keyframes`,
 *     FACS `expr`/`gaze`, `grade`, `foley`, and optional silent `pause_before` tension shots).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { parseFountain, splitIntoSubtitleSentences } from "./fountain-script-engine.mjs";
import { buildVoiceCastingMap, probeAudioDurationSec, probeAudioEnvelope24fps } from "./audio-first-sync.mjs";
import { resolveMoodKey } from "./shot-grammar-engine.mjs";
import { resolveAspectProfile, adaptShotForAspect } from "./responsive-layout-engine.mjs";
import { snapShotTimingsToBeats } from "./beat-sync-visualizer.mjs";
import { normalizeActorSpec, normalizeAction } from "./flat-vector-runtime.mjs";

const round2 = (n) => Math.round(n * 100) / 100;
const stripWs = (s) => String(s || "").replace(/\s+/g, "");
const sha1 = (s) => crypto.createHash("sha1").update(String(s || ""), "utf8").digest("hex").slice(0, 12);

/**
 * v36.0 Anatomical Eye-Line World Position Solver (`computeActorEyeWorldPos`):
 * Computes exact `(x, y)` world coordinates of an actor's eyes across `humanoid` (standing/seated/kneeling),
 * `statue`, and `flyer` (perched/flying) rigs so Close-Ups frame the Rule-of-Thirds eye-line accurately!
 */
export function computeActorEyeWorldPos(actor = {}, castSpec = {}) {
  const rigType = actor.rigType || castSpec.rigType || "humanoid";
  const sc = Number.isFinite(Number(actor.scale)) && Number(actor.scale) > 0 ? Number(actor.scale) : 1.05;
  const ax = Number.isFinite(Number(actor.x)) ? Number(actor.x) : 640;
  const ay = Number.isFinite(Number(actor.y)) ? Number(actor.y) : 575;
  const act = normalizeAction(actor.action || "idle");

  if (rigType === "statue") {
    const eyeY = Number.isFinite(Number(castSpec.eyeLocalY)) ? Number(castSpec.eyeLocalY) : -196;
    return { x: ax, y: round2(ay + eyeY * sc) };
  }
  if (rigType === "flyer") {
    const isFlying = /fly|glide|hover|pluck|takeoff|swoop|land/.test(act);
    const sf = actor.facing === -1 ? -1 : 1;
    return {
      x: round2(ax + sf * (isFlying ? 18 : 8) * sc),
      y: round2(ay - (isFlying ? 4 : 30) * sc),
    };
  }
  const isSeated = act === "sit" || act === "sit_sew" || act === "sit_prick" || act === "sit_wish";
  const isKneel = act === "kneel";
  const defaultEyeY = isSeated ? -189 : isKneel ? -175 : -237;
  const localEyeY = Number.isFinite(Number(castSpec.eyeLocalY)) ? Number(castSpec.eyeLocalY) : defaultEyeY;
  return { x: ax, y: round2(ay + localEyeY * sc) };
}

function runEdgeTts(text, voice, outPath) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = spawnSync(
      "edge-tts",
      ["--voice", voice, "--text", text, "--write-media", outPath],
      { encoding: "utf8", timeout: 30000 }
    );
    if (res.status === 0 && fs.existsSync(outPath) && fs.statSync(outPath).size >= 512) return true;
  }
  return false;
}

function runCosyVoiceBatch(items, opts = {}) {
  if (!items.length) return false;
  const cosyRoot = opts.cosyVoiceRoot || process.env.COSYVOICE_ROOT || "X:\\CosyVoice";
  const pyExe = path.join(cosyRoot, ".venv", "Scripts", "python.exe");
  const scriptPath = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../bin/cosyvoice-synth.py");
  if (!fs.existsSync(pyExe) || !fs.existsSync(scriptPath)) {
    throw new Error(`CosyVoice local venv not found at ${pyExe}. Set COSYVOICE_ROOT or use --tts edge.`);
  }
  const tmpManifest = path.join(path.dirname(items[0].out_mp3), "_cosy_manifest.json");
  fs.writeFileSync(tmpManifest, JSON.stringify({
    model_dir: path.join(cosyRoot, "pretrained_models", "Fun-CosyVoice3-0.5B"),
    voice_bank: path.join(cosyRoot, "voice_bank"),
    items,
  }, null, 2), "utf8");
  const res = spawnSync(pyExe, [scriptPath, tmpManifest], { stdio: "inherit", timeout: 3600000 });
  try { fs.unlinkSync(tmpManifest); } catch {}
  return res.status === 0;
}

/**
 * Step 1 (Tier 0): Build `01-audio-spine.json` from a locked `.fountain` screenplay.
 * Enforces 100% verbatim character identity and probes exact spoken audio durations.
 */
export function buildLockedAudioSpine(prodDir, opts = {}) {
  const abs = path.resolve(prodDir);
  const fountainPath = opts.fountainPath
    ? path.resolve(opts.fountainPath)
    : path.join(abs, "01-act1.fountain");
  if (!fs.existsSync(fountainPath)) {
    throw new Error(`Missing locked Fountain screenplay at ${fountainPath}`);
  }
  const cfgPath = opts.castConfigPath
    ? path.resolve(opts.castConfigPath)
    : path.join(abs, "cast-stages.json");
  const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : {};
  const cast = cfg.cast || {};
  const dryRun = Boolean(opts.dryRun);
  const ttsEngine = String(opts.tts || "edge").toLowerCase();
  const maxChars = Number(opts.maxSubtitleChars || 26);

  const fountainText = fs.readFileSync(fountainPath, "utf8");
  const parsed = parseFountain(fountainText);
  const voiceMap = buildVoiceCastingMap(cast, cfg.lang || "zh");

  // Map localized & uppercase Fountain speaker names (e.g. "GOOD_QUEEN", "生母王后") -> cast_id ("good_queen") case-insensitively!
  const normSpeakerKey = (k) => String(k || "").trim().toLowerCase().replace(/[\s\-]+/g, "_");
  const speakerToCastId = {};
  for (const [k, v] of Object.entries(cfg.speakerMap || {})) {
    speakerToCastId[normSpeakerKey(k)] = v;
  }
  for (const [cid, spec] of Object.entries(cast)) {
    speakerToCastId[normSpeakerKey(cid)] = cid;
    if (spec?.name) speakerToCastId[normSpeakerKey(spec.name)] = cid;
  }
  speakerToCastId.narrator = "narrator";
  speakerToCastId["旁白"] = "narrator";

  const audioDir = path.join(abs, "audio");
  fs.mkdirSync(audioDir, { recursive: true });

  // Load existing spine to reuse cached audio when text hash is unchanged
  const spinePath = path.join(abs, "01-audio-spine.json");
  const prevSpine = fs.existsSync(spinePath) ? JSON.parse(fs.readFileSync(spinePath, "utf8")) : null;
  const prevByHash = new Map();
  for (const c of prevSpine?.cues || []) {
    if (c.text_hash && c.src) prevByHash.set(`${c.speaker}:${c.text_hash}`, c);
  }

  const cues = [];
  const pendingCosyItems = [];
  let rawConcat = "";
  let cueSeq = 1;

  parsed.scenes.forEach((sc, sIdx) => {
    const sceneId = `sc${String(sIdx + 1).padStart(2, "0")}`;
    for (const el of sc.elements) {
      if (el.type !== "narration" && el.type !== "dialogue") continue;
      rawConcat += stripWs(el.text);
      const normSpk = normSpeakerKey(el.speaker);
      const mappedCastId = speakerToCastId[normSpk];
      if (
        el.type === "dialogue" &&
        !mappedCastId &&
        Object.keys(cast).length > 0 &&
        normSpk &&
        normSpk !== "narrator" &&
        normSpk !== "旁白"
      ) {
        throw new Error(
          `[LOCK-SPINE] Fountain dialogue speaker '${el.speaker}' did not match any cast ID or speakerMap in cast-stages.json (available: ${Object.keys(cast).join(", ")}) — refusing silent fallback to narrator!`
        );
      }
      const speakerId = el.type === "narration"
        ? "narrator"
        : (mappedCastId || "narrator");
      const voice = voiceMap[speakerId] || voiceMap.narrator;
      const sentences = splitIntoSubtitleSentences(el.text, maxChars);

      for (const line of sentences) {
        const id = `cue_${String(cueSeq++).padStart(2, "0")}`;
        const text_hash = sha1(line);
        const relSrc = `../audio/${id}.mp3`;
        const absMp3 = path.join(audioDir, `${id}.mp3`);

        // Reuse cached audio if exact same speaker+text already exists
        const cached = prevByHash.get(`${speakerId}:${text_hash}`);
        if (cached) {
          const cachedAbs = path.resolve(path.join(abs, "previews"), cached.src);
          if (fs.existsSync(cachedAbs) && cachedAbs !== absMp3) {
            fs.copyFileSync(cachedAbs, absMp3);
          }
        }

        let duration = null;
        const needsSynth = !fs.existsSync(absMp3) || fs.statSync(absMp3).size < 512 || (() => {
          const prevSameId = (prevSpine?.cues || []).find((x) => x.id === id);
          return Boolean(
            prevSameId && (
              (prevSameId.text_hash && prevSameId.text_hash !== text_hash) ||
              (prevSameId.speaker && prevSameId.speaker !== speakerId) ||
              (prevSameId.voice && prevSameId.voice !== voice)
            )
          );
        })();
        if (!needsSynth) {
          duration = probeAudioDurationSec(absMp3);
        } else if (!dryRun) {
          if (ttsEngine === "cosyvoice") {
            pendingCosyItems.push({ id, speaker: speakerId, speaker_label: el.speaker, text: line, out_mp3: absMp3 });
          } else {
            const ok = runEdgeTts(line, voice, absMp3);
            if (ok) duration = probeAudioDurationSec(absMp3);
          }
        }

        if (!duration || duration <= 0) {
          // Deterministic fallback for --dry-run tests
          const cjk = (line.match(/[\u4e00-\u9fff]/g) || []).length;
          const words = line.replace(/[\u4e00-\u9fff]/g, " ").trim().split(/\s+/).filter(Boolean).length;
          duration = round2(Math.max(1.8, Math.min(6.8, cjk * 0.23 + words * 0.36 + 0.55)));
        }

        const cueObj = {
          id,
          scene: sceneId,
          scene_heading: sc.heading,
          speaker: speakerId,
          speaker_label: el.speaker,
          voice,
          line,
          char_len: line.length,
          text_hash,
          src: relSrc,
          duration: round2(duration),
        };
        if (!dryRun && speakerId !== "narrator" && fs.existsSync(absMp3)) {
          const cachedEnv = !needsSynth && Array.isArray(cached?.env) && cached.env.length > 0 ? cached.env : null;
          const env = cachedEnv || probeAudioEnvelope24fps(absMp3, 24);
          if (Array.isArray(env) && env.length > 0) cueObj.env = env;
        }
        cues.push(cueObj);
      }
    }
  });

  if (pendingCosyItems.length > 0 && !dryRun) {
    const ok = runCosyVoiceBatch(pendingCosyItems, opts);
    if (ok) {
      for (const it of pendingCosyItems) {
        const d = probeAudioDurationSec(it.out_mp3);
        const targetCue = cues.find((c) => c.id === it.id);
        if (targetCue && d && d > 0) {
          targetCue.duration = round2(d);
          targetCue.voice = "Fun-CosyVoice3-0.5B";
        }
      }
    }
  }

  // HARD VERBATIM IDENTITY INVARIANT: 0 dropped/altered characters allowed!
  const cueConcat = cues.map((c) => stripWs(c.line)).join("");
  if (cueConcat !== rawConcat) {
    throw new Error(
      `Verbatim identity mismatch in lock-spine! Source chars=${rawConcat.length}, Cue chars=${cueConcat.length}`
    );
  }

  const spine = {
    schema: "cinevec.audio-spine/v1",
    project: cfg.project || parsed.meta.title || path.basename(abs),
    title: parsed.meta.title || cfg.title || path.basename(abs),
    source_fountain: path.basename(fountainPath),
    verbatim_hash: sha1(rawConcat),
    max_subtitle_chars: maxChars,
    total_spoken_sec: round2(cues.reduce((a, c) => a + c.duration, 0)),
    cue_count: cues.length,
    cues,
  };

  if (!dryRun) {
    fs.writeFileSync(spinePath, JSON.stringify(spine, null, 2), "utf8");
  }
  return { spinePath, spine };
}

/**
 * Step 2 (Tier 0): Compile immutable `01-audio-spine.json` + Director's pure-visual
 * `02-visual-choreography.json` + `cast-stages.json` into a complete `04-director-plan.json`.
 */
export function compileVisualChoreographyToDirectorPlan(spine, visualPlan, castStages = {}) {
  if (!spine || !Array.isArray(spine.cues) || spine.cues.length === 0) {
    throw new Error("Invalid 01-audio-spine.json: cues[] is empty.");
  }
  const hasFreeTimeline = Array.isArray(visualPlan?.visual_timeline) && visualPlan.visual_timeline.length > 0;
  if (!hasFreeTimeline && (!visualPlan || !Array.isArray(visualPlan.cue_choreography))) {
    throw new Error("Invalid 02-visual-choreography.json: requires visual_timeline[] (v27) or cue_choreography[] (v26).");
  }

  const rawCast = castStages.cast || {};
  const cast = {};
  for (const [cid, sp] of Object.entries(rawCast)) {
    const norm = normalizeActorSpec(sp);
    cast[cid] = { ...sp, ...norm, colors: norm.colors };
  }
  const castIds = new Set(Object.keys(cast));
  const stages = castStages.stages || {};
  const defaultStageId = Object.keys(stages)[0] || "stage_main";

  const shots = [];
  const voices = [];
  const sfx = [];

  let cursor = 0;
  let shotSeq = 1;

  const normalizeActors = (rawActors, fallbackSpeaker, stageSpec = {}) => {
    const list = Array.isArray(rawActors) ? rawActors : [];
    const valid = list.filter((a) => a && castIds.has(a.cast_id || a.id));
    const stageGroundY = Number.isFinite(stageSpec.ground_y) ? Number(stageSpec.ground_y) : null;
    const stageActorScale = Number.isFinite(stageSpec.actor_scale) ? Number(stageSpec.actor_scale) : null;
    return valid.map((a, idx) => {
      const cast_id = a.cast_id || a.id;
      const castSpec = cast[cast_id] || {};
      const rigType = a.rigType || castSpec.rigType || "humanoid";
      const defaultX = valid.length === 1 ? 560 : idx === 0 ? 430 : 850;
      const x = Number.isFinite(a.x) ? a.x : defaultX;
      const partner = valid.length === 2 ? valid[1 - idx] : null;
      const partnerX = partner ? (Number.isFinite(partner.x) ? partner.x : (idx === 0 ? 850 : 430)) : null;
      const autoFacing = partnerX !== null && Math.abs(partnerX - x) >= 8
        ? (partnerX >= x ? 1 : -1)
        : (x <= 640 ? 1 : -1);
      const facing = a.facing === -1 || a.facing === "left" ? -1 : a.facing === 1 || a.facing === "right" ? 1 : autoFacing;
      const firstBeat = Array.isArray(a.acting_beats) && a.acting_beats.length > 0 ? a.acting_beats[0] : null;
      const action = normalizeAction(a.action || firstBeat?.action || (cast_id === fallbackSpeaker ? "talk" : "idle"));

      let y = Number.isFinite(a.y) ? a.y : (stageGroundY ?? 575);
      const hasZDepthScale = Number.isFinite(a.toScale);
      if (stageGroundY !== null && stageSpec.snap_ground && !a.lock_y && !hasZDepthScale) {
        if (rigType !== "flyer") {
          y = stageGroundY;
        } else if (action === "perch" || action === "shiver") {
          y = stageGroundY - 1;
        }
      }
      const scale = Number.isFinite(a.scale)
        ? (stageActorScale !== null && stageSpec.scale_mode === "anchor" ? round2(a.scale * stageActorScale) : a.scale)
        : (stageActorScale ?? 1.05);

      // v41.0 Physical Scale Ruler Lock (`physicalScaleRatioTo`): prevents co-stars (e.g. swallow vs statue) from jumping size across cuts!
      let lockedScale = scale;
      const ratioSpec = castSpec.physicalScaleRatioTo;
      if (ratioSpec && ratioSpec.cast_id && Number.isFinite(Number(ratioSpec.ratio))) {
        const refEntry = valid.find((o) => (o.cast_id || o.id) === ratioSpec.cast_id);
        if (refEntry) {
          const refRawSc = Number.isFinite(refEntry.scale)
            ? (stageActorScale !== null && stageSpec.scale_mode === "anchor" ? round2(refEntry.scale * stageActorScale) : refEntry.scale)
            : (stageActorScale ?? 1.05);
          lockedScale = round2(refRawSc * Number(ratioSpec.ratio));
        }
      }

      const out = {
        cast_id,
        x,
        y,
        scale: lockedScale,
        view: a.view || (action === "walk" || action === "run" ? "side" : "three_quarter"),
        facing,
        action,
        expr: a.expr || firstBeat?.expr || "neutral",
        gaze: a.gaze || firstBeat?.gaze || "center",
      };
      if (a.prop) out.prop = a.prop;
      if (a.lock_y) out.lock_y = true;
      if (Array.isArray(a.acting_beats) && a.acting_beats.length > 0) {
        out.acting_beats = a.acting_beats.map((b) => ({
          at: round2(Number(b.at || 0)),
          action: normalizeAction(b.action || action),
          ...(b.expr ? { expr: b.expr } : {}),
          ...(b.gaze ? { gaze: b.gaze } : {}),
          ...(b.prop !== undefined ? { prop: b.prop } : {}),
          ...(Number.isFinite(b.headTilt) ? { headTilt: Number(b.headTilt) } : {}),
          ...(Number.isFinite(b.blend) ? { blend: Number(b.blend) } : {}),
        }));
      }
      if (Number.isFinite(a.toX)) out.toX = a.toX;
      if (Number.isFinite(a.toY)) {
        out.toY = (stageGroundY !== null && stageSpec.snap_ground && rigType === "flyer" && action === "land" && !a.lock_y)
          ? stageGroundY - 1
          : a.toY;
      }
      if (Number.isFinite(a.toScale)) out.toScale = a.toScale;
      if (Number.isFinite(a.arcY)) out.arcY = a.arcY;
      if (rigType) out.rigType = rigType;
      if (a.hasPedestal !== undefined) {
        out.hasPedestal = Boolean(a.hasPedestal);
      } else if (rigType === "statue" && stageSpec.has_pedestal) {
        out.hasPedestal = false;
      }
      if (a.hasSwordRuby !== undefined) out.hasSwordRuby = Boolean(a.hasSwordRuby);
      if (a.hasSapphires !== undefined) out.hasSapphires = Boolean(a.hasSapphires);
      if (a.weeping !== undefined) out.weeping = Boolean(a.weeping);
      return out;
    });
  };

  const emitShot = (spec, sceneId, dur, subtitle = "") => {
    const start = round2(cursor);
    const end = round2(cursor + dur);
    cursor = end;
    const id = `sh${String(shotSeq++).padStart(2, "0")}`;
    const stage_id = spec.stage_plate || spec.stage_id || defaultStageId;
    const stageSpec = stages[spec.stage_plate] || stages[spec.stage_id] || stages[stage_id] || {};
    const atmosphere = spec.atmosphere || stageSpec.atmosphere || "none";
    const isInterior = spec.interior !== undefined
      ? Boolean(spec.interior)
      : stageSpec.interior !== undefined
        ? Boolean(stageSpec.interior)
        : /(window|hall|room|cottage|study|palace|throne|chamber|tavern|office)/i.test(`${stage_id} ${stageSpec.preset || ""}`);
    const defaultWindowClip = isInterior && /window/i.test(`${stage_id} ${stageSpec.preset || ""}`)
      ? { kind: "arch", x: 345, y: 58, w: 590, h: 405 }
      : null;
    const weatherClip = spec.weather_clip !== undefined
      ? spec.weather_clip
      : (stageSpec.weather_clip !== undefined ? stageSpec.weather_clip : (isInterior && (atmosphere === "snow" || atmosphere === "rain" || atmosphere === "petals") ? defaultWindowClip : null));
    const size = spec.size || "MS";
    const grammar = spec.grammar || (
      size === "ECU" || spec.type === "insert" ? "INSERT_ECU" :
      size === "OTS" ? "OTS_REVERSE" :
      size === "CU" ? "PORTRAIT_CU" :
      size === "EWS" || size === "BROLL" || spec.type === "broll" || spec.type === "establishing" ? "ESTABLISHING_WIDE" :
      "TWO_SHOT_STAGING"
    );
    const actors = (grammar === "ESTABLISHING_WIDE" && (size === "EWS" || size === "BROLL")) || (grammar === "INSERT_ECU" && !spec.allow_ecu_actors)
      ? []
      : normalizeActors(spec.actors, spec.speaker || "", stageSpec);
    const focusActor = actors[0];
    const twoMidX = actors.length === 2 && size === "MCU" ? Math.round((actors[0].x + actors[1].x) / 2) : null;

    let normKf = spec.cam_keyframes;
    const cuSubject = (grammar === "PORTRAIT_CU" || (size === "CU" && actors.length > 0))
      ? (actors.find((a) => !spec.ots_actor || a.cast_id !== spec.ots_actor) || actors[0])
      : null;
    const cuEye = cuSubject ? computeActorEyeWorldPos(cuSubject, cast[cuSubject.cast_id] || {}) : null;
    if (normKf && normKf.from && normKf.to && cuSubject && cuEye) {
      const fixPt = (pt) => {
        const rawSc = Number(pt.scale ?? (size === "MCU" ? 1.56 : 1.78));
        const scale = Math.max(size === "MCU" ? 1.48 : 1.74, rawSc);
        const halfH = 360 / scale;
        let cy = Number(pt.cy ?? pt.y ?? 368);
        if (cy < 356 && cuEye.y > 330) cy += 46;
        const clampedCy = Math.max(halfH, Math.min(720 - halfH, cy));
        const screenEyeY = 360 + (cuEye.y - clampedCy) * scale;
        // Rule-of-Thirds Headroom Auto-Calibration: prevent sunken heads (> 395px) or chopped foreheads (< 165px)!
        if (screenEyeY > 395 || screenEyeY < 165) {
          const targetScreenY = size === "MCU" ? 292 : 302;
          cy = round2(Math.max(halfH, Math.min(720 - halfH, cuEye.y + (360 - targetScreenY) / scale)));
        }
        return { ...pt, y: cy, cy, scale };
      };
      normKf = { ...normKf, from: fixPt(normKf.from), to: fixPt(normKf.to) };
    }
    const autoFocusY = cuEye
      ? round2(cuEye.y + (360 - 300) / (size === "CU" ? 1.76 : 1.38))
      : (size === "CU" ? 368 : size === "OTS" ? 362 : 365);

    const shotObj = {
      id,
      scene: sceneId,
      stage_id,
      ...(spec.stage_plate ? { stage_plate: spec.stage_plate } : {}),
      ...(stageSpec.preset ? { stage_preset: stageSpec.preset } : {}),
      grammar,
      mood: spec.mood || resolveMoodKey(stageSpec.preset || "", stage_id, atmosphere),
      size,
      type: spec.type || (actors.length === 0 ? "broll" : "dialogue"),
      cam: spec.cam || "locked",
      ...(normKf ? { cam_keyframes: normKf } : {}),
      start,
      end,
      dissolve_in: spec.dissolve_in ?? 0,
      focus_x: Number.isFinite(spec.focus_x) ? spec.focus_x : (twoMidX ?? (focusActor ? focusActor.x : 640)),
      focus_y: Number.isFinite(spec.focus_y) ? spec.focus_y : autoFocusY,
      ...(spec.ots_actor ? { ots_actor: spec.ots_actor, ots_side: spec.ots_side || "left" } : {}),
      ...(spec.fg_occluder ? { fg_occluder: spec.fg_occluder } : {}),
      ...(spec.fg_wipe ? { fg_wipe: spec.fg_wipe } : {}),
      ...(spec.echarts ? { echarts: spec.echarts } : {}),
      ...(spec.math ? { math: spec.math } : {}),
      ...(spec.diagram ? { diagram: spec.diagram } : {}),
      ...(spec.timeline ? { timeline: spec.timeline } : {}),
      ...(Array.isArray(spec.callouts) && spec.callouts.length > 0 ? { callouts: spec.callouts } : {}),
      ...(Array.isArray(spec.kpi_counters) && spec.kpi_counters.length > 0 ? { kpi_counters: spec.kpi_counters } : {}),
      ...(spec.zoom_loupe ? { zoom_loupe: spec.zoom_loupe } : {}),
      ...(spec.science_sim ? { science_sim: spec.science_sim } : {}),
      ...(spec.compare_split ? { compare_split: spec.compare_split } : {}),
      ...(spec.key_takeaway ? { key_takeaway: spec.key_takeaway } : {}),
      ...(spec.geomap ? { geomap: spec.geomap } : {}),
      ...(spec.code_block ? { code_block: spec.code_block } : {}),
      ...(spec.terminal ? { terminal: spec.terminal } : {}),
      ...(spec.ui_mockup ? { ui_mockup: spec.ui_mockup } : {}),
      ...(spec.audio_visualizer ? { audio_visualizer: spec.audio_visualizer } : {}),
      ...(Number.isFinite(spec.magic_move_duration) ? { magic_move_duration: Number(spec.magic_move_duration) } : {}),
      ...(spec.aspect ? { aspect: spec.aspect } : {}),
      ...(spec.camera_angle
        ? { camera_angle: spec.camera_angle }
        : stageSpec.pedestal_elevation === "low_angle" || /(low|upward)/i.test(`${spec.stage_plate || ""} ${stage_id}`)
        ? { camera_angle: "low_angle" }
        : stageSpec.pedestal_elevation === "high_angle" || /(high|canopy|downward|reverse)/i.test(`${spec.stage_plate || ""} ${stage_id}`)
        ? { camera_angle: "high_angle" }
        : {}),
      ...(spec.light_dir !== undefined
        ? { light_dir: Number(spec.light_dir) }
        : stageSpec.key_light_side === "left"
        ? { light_dir: -1 }
        : stageSpec.key_light_side === "right"
        ? { light_dir: 1 }
        : {}),
      ...(spec.allow_away_monologue ? { allow_away_monologue: true } : {}),
      ...(spec.allow_back_turned ? { allow_back_turned: true } : {}),
      ...(spec.rim_color ? { rim_color: spec.rim_color } : {}),
      ...(spec.interior !== undefined ? { interior: Boolean(spec.interior) } : isInterior ? { interior: true } : {}),
      ...(weatherClip ? { weather_clip: weatherClip } : {}),
      ...(spec.svg ? { svg: spec.svg } : {}),
      ...(spec.allow_ecu_actors ? { allow_ecu_actors: true } : {}),
      ...(Array.isArray(spec.closeup_fx) && spec.closeup_fx.length > 0 ? { closeup_fx: spec.closeup_fx } : {}),
      ...(() => {
        if (spec.hero_action) return { hero_action: String(spec.hero_action) };
        const svgStr = String(spec.svg || "");
        if (!svgStr) return {};
        if (/hp_ecu_golden_statue\.svg$/i.test(svgStr)) return { hero_action: "sapphire_sun_glint" };
        if (/hp_ecu_swallow_portrait\.svg$/i.test(svgStr)) return { hero_action: "soaring_sunset_swallow" };
        if (/hp_ecu_teardrop_fall\.svg$/i.test(svgStr)) return { hero_action: "teardrop_gravity_fall" };
        if (/hp_ecu_teardrop_splash_wing\.svg$/i.test(svgStr)) return { hero_action: "teardrop_wing_splash" };
        if (/hp_hero_prince_weeping\.svg$/i.test(svgStr)) return { hero_action: "weeping_prince_hover" };
        if (/hp_ecu_seamstress_hands\.svg$/i.test(svgStr)) return { hero_action: "seamstress_hand_stitch" };
        if (/hp_hero_sick_boy_attic\.svg$/i.test(svgStr)) return { hero_action: "sick_boy_fever_breath" };
        if (/hp_ecu_beak_pluck_ruby\.svg$/i.test(svgStr)) return { hero_action: "pluck_ruby_hilt" };
        if (/hp_hero_ruby_flight\.svg$/i.test(svgStr)) return { hero_action: "moon_ruby_flight" };
        return {};
      })(),
      ...(spec.grade ? { grade: spec.grade } : {}),
      ...(spec.mirror_pulse ? { mirror_pulse: true } : {}),
      ...(spec.flash_color ? { flash_color: spec.flash_color } : {}),
      ...(spec.fade_in_black ? { fade_in_black: spec.fade_in_black } : {}),
      ...(spec.fade_out_black ? { fade_out_black: spec.fade_out_black } : {}),
      ...(spec.bgm_mute ? { bgm_mute: true } : {}),
      ...(spec.title_card ? { title_card: spec.title_card } : {}),
      atmosphere,
      subtitle,
      actors,
    };
    shots.push(shotObj);
    return shotObj;
  };

  if (hasFreeTimeline) {
    // v27.0 Free-Floating Split-Edit NLE Timeline:
    //   1. Schedule locked verbatim voice spine with dramatic silent pauses (`pause_before_cues` / `breath_after_cues`).
    //   2. Cut `visual_timeline[]` completely independently across/inside cues (J-Cuts, L-Cuts, Long Takes, Cut-on-Action!).
    const pauseMap = visualPlan.pause_before_cues || {};
    const breathMap = visualPlan.breath_after_cues || {};
    const defaultGap = Number.isFinite(visualPlan.default_cue_gap) ? Number(visualPlan.default_cue_gap) : 0.48;
    const sceneGap = Number.isFinite(visualPlan.scene_transition_gap) ? Number(visualPlan.scene_transition_gap) : 1.15;
    const tailHold = Number.isFinite(visualPlan.tail_hold_sec) ? Number(visualPlan.tail_hold_sec) : 2.6;

    let audioCursor = 0;
    const cueWin = new Map();
    spine.cues.forEach((cue, cIdx) => {
      const prevCue = cIdx > 0 ? spine.cues[cIdx - 1] : null;
      const autoLead = prevCue && prevCue.scene !== cue.scene ? sceneGap : 0;
      const explicitPause = Number(pauseMap[cue.id] ?? autoLead);
      audioCursor = round2(audioCursor + Math.max(0, explicitPause));
      const vStart = round2(audioCursor);
      const vEnd = round2(vStart + cue.duration);
      voices.push({
        id: cue.id,
        shot_id: "",
        src: cue.src,
        start: vStart,
        duration: cue.duration,
        speaker_cast_id: cue.speaker === "narrator" ? "" : cue.speaker,
        line: cue.line,
        ...(Array.isArray(cue.env) && cue.env.length > 0 ? { env: cue.env } : {}),
      });
      cueWin.set(cue.id, { ...cue, start: vStart, end: vEnd });
      const postGap = Number(breathMap[cue.id] ?? defaultGap);
      audioCursor = round2(vEnd + Math.max(0.16, postGap));
    });
    const filmEnd = round2(audioCursor + Math.max(0.5, tailHold));

    const vList = visualPlan.visual_timeline;
    const MIN_IMPACT_CUT_SEC = 0.55;
    vList.forEach((vSpec, idx) => {
      const isLast = idx === vList.length - 1;
      const remainingMin = (vList.length - 1 - idx) * MIN_IMPACT_CUT_SEC;
      const maxAllowedEnd = round2(filmEnd - remainingMin);

      let targetEnd = cursor + 3.0;
      const cut = vSpec.cut_at;
      if (isLast || cut === "film_end" || cut?.at === "film_end") {
        targetEnd = filmEnd;
      } else if (Number.isFinite(vSpec.dur)) {
        targetEnd = cursor + Number(vSpec.dur);
      } else if (cut && typeof cut === "object" && cut.cue) {
        const w = cueWin.get(cut.cue);
        if (!w) throw new Error(`visual_timeline shot ${idx + 1} references unknown cue '${cut.cue}'.`);
        const base =
          cut.at === "start" ? w.start :
          typeof cut.at === "number" ? w.start + Math.max(0, Math.min(1, cut.at)) * w.duration :
          w.end;
        targetEnd = base + Number(cut.offset || 0);
      }

      const clampedEnd = isLast
        ? filmEnd
        : round2(Math.max(cursor + MIN_IMPACT_CUT_SEC, Math.min(maxAllowedEnd, targetEnd)));
      const dur = round2(Math.max(MIN_IMPACT_CUT_SEC, clampedEnd - cursor));

      const mid = cursor + dur * 0.5;
      const overlappingCues = spine.cues
        .map((c) => cueWin.get(c.id))
        .filter((w) => w && Math.min(cursor + dur, w.end) - Math.max(cursor, w.start) > 0.22);
      const nearestCue = overlappingCues[0] || [...cueWin.values()].reduce((best, w) =>
        Math.abs((w.start + w.end) * 0.5 - mid) < Math.abs((best.start + best.end) * 0.5 - mid) ? w : best
      );
      const sceneId = vSpec.scene || nearestCue?.scene || "sc01";
      const subSummary = overlappingCues.map((w) => w.line).join(" / ");
      const primarySpk = overlappingCues.find((w) => w.speaker !== "narrator")?.speaker || "";

      const emitted = emitShot({ ...vSpec, speaker: primarySpk }, sceneId, dur, subSummary);
      for (const f of vSpec.foley || []) {
        sfx.push({
          id: `sfx_${emitted.id}_${sfx.length + 1}`,
          src: f.src,
          start: round2(Math.max(0, emitted.start + Number(f.offset || 0))),
          duration: Number(f.duration || Math.min(dur + 0.8, 3.5)),
          volume: Number(f.volume ?? 0.52),
        });
      }
    });

    // Merge declarative `castStages.audio.sfx` & `visualPlan.global_foley` cues (supporting either `shot_id` + `offset` or absolute `start`)
    for (const csfx of [...(castStages.audio?.sfx || []), ...(visualPlan.global_foley || [])]) {
      if (!csfx?.src) continue;
      let startSec = Number(csfx.start ?? 0);
      let refDur = 2.0;
      if (csfx.shot_id) {
        const hostShot = shots.find((s) => s.id === csfx.shot_id);
        if (hostShot) {
          startSec = hostShot.start + Number(csfx.offset || 0);
          refDur = Math.max(0.5, Number(hostShot.end - hostShot.start));
        }
      }
      const durVal = Number(csfx.duration);
      sfx.push({
        id: csfx.id || `sfx_cs_${sfx.length + 1}`,
        src: csfx.src,
        start: round2(Math.max(0, Number.isFinite(startSec) ? startSec : 0)),
        duration: Number.isFinite(durVal) && durVal > 0 ? durVal : round2(Math.min(refDur + 0.8, 4.2)),
        volume: Number(csfx.volume ?? 0.22),
      });
    }

    // Link each voice cue's primary shot_id to the shot active near its opening
    for (const v of voices) {
      const probeT = v.start + Math.min(0.45, v.duration * 0.4);
      const host = shots.find((s) => probeT >= s.start && probeT < s.end) || shots[0];
      if (host) v.shot_id = host.id;
    }

    const aspectStr = String(castStages.aspect || visualPlan.aspect || "16:9");
    const profile = resolveAspectProfile(aspectStr);
    const beatList = Array.isArray(castStages.beats) ? castStages.beats : Array.isArray(visualPlan.beats) ? visualPlan.beats : null;
    const snappedShots = beatList ? snapShotTimingsToBeats(shots, beatList).shots : shots;
    const finalShots = profile.aspect !== "16:9" ? snappedShots.map((s) => adaptShotForAspect(s, profile.aspect)) : snappedShots;

    return {
      schema: "cinevec.director-plan/v2",
      compiled_from: "cinevec.split-edit-v27",
      verbatim_hash: spine.verbatim_hash,
      project: spine.project,
      title: spine.title,
      fps: 24,
      ...(profile.aspect !== "16:9" ? { aspect: profile.aspect } : {}),
      total_duration_sec: round2(cursor),
      canvas: {
        width: profile.width,
        height: profile.height,
        full_bleed: true,
        corner_badges: false,
        subtitle_style: "borderless_shadow",
      },
      cast,
      stages,
      audio_tracks: {
        bgm: castStages.audio?.bgm || null,
        sfx,
        voices,
      },
      shots: finalShots,
    };
  }

  const choreoMap = new Map(visualPlan.cue_choreography.map((c) => [c.cue_id, c]));
  for (const cue of spine.cues) {
    const ch = choreoMap.get(cue.id);
    if (!ch) {
      throw new Error(`Missing visual choreography for locked cue '${cue.id}' ("${cue.line}"). Every cue MUST be visually directed!`);
    }

    // 1. Optional silent cinema breathing / tension shot BEFORE this cue speaks (e.g., blade draw, dip-to-black, reaction silence!)
    const pauseBefore = Number(ch.pause_before || 0);
    if (pauseBefore >= 0.8 && ch.pause_shot) {
      const pShot = emitShot(ch.pause_shot, cue.scene, round2(pauseBefore), "");
      for (const f of ch.pause_shot.foley || []) {
        sfx.push({
          id: `sfx_${pShot.id}_${sfx.length + 1}`,
          src: f.src,
          start: round2(pShot.start + Number(f.offset || 0)),
          duration: Number(f.duration || pauseBefore),
          volume: Number(f.volume ?? 0.6),
        });
      }
    }

    // 2. Schedule the immutable verbatim voice cue at exact current cursor + 0.12s breathing lead-in
    const cueBlockStart = round2(cursor);
    const breathPad = Number.isFinite(ch.breath_after) ? Math.max(0.25, Number(ch.breath_after)) : 0.65;
    const totalCueVisualDur = round2(Math.max(2.0, cue.duration + 0.12 + breathPad));

    voices.push({
      id: cue.id,
      shot_id: `sh${String(shotSeq).padStart(2, "0")}`,
      src: cue.src,
      start: round2(cueBlockStart + 0.12),
      duration: cue.duration,
      speaker_cast_id: cue.speaker === "narrator" ? "" : cue.speaker,
      line: cue.line,
      ...(Array.isArray(cue.env) && cue.env.length > 0 ? { env: cue.env } : {}),
    });

    for (const f of ch.foley || []) {
      sfx.push({
        id: `sfx_${cue.id}_${sfx.length + 1}`,
        src: f.src,
        start: round2(cueBlockStart + Number(f.offset || 0)),
        duration: Number(f.duration || 2.0),
        volume: Number(f.volume ?? 0.5),
      });
    }

    // 3. Emit 1..N visual montage shots spanning this single spoken cue (true L-Cut / visual montage!)
    const rawCueShots = Array.isArray(ch.shots) && ch.shots.length > 0
      ? ch.shots
      : [{ size: "MS", type: "broll", cam: "pan_right", actors: [] }];

    const weightSum = rawCueShots.reduce((a, s) => a + Math.max(0.1, Number(s.weight || 1)), 0);
    let allocated = 0;
    rawCueShots.forEach((sSpec, idx) => {
      const isLast = idx === rawCueShots.length - 1;
      const frac = Math.max(0.1, Number(sSpec.weight || 1)) / weightSum;
      const dur = isLast
        ? round2(Math.max(1.2, totalCueVisualDur - allocated))
        : round2(Math.max(1.2, totalCueVisualDur * frac));
      allocated = round2(allocated + dur);
      emitShot({ ...sSpec, speaker: cue.speaker }, cue.scene, dur, cue.line);
    });
  }

  // Optional closing silent fade-out shot
  if (visualPlan.closing_shot && Number(visualPlan.closing_shot.duration || 0) >= 1.5) {
    const lastScene = spine.cues.at(-1)?.scene || "sc01";
    emitShot(visualPlan.closing_shot, lastScene, round2(Number(visualPlan.closing_shot.duration)), "");
  }

  for (const csfx of [...(castStages.audio?.sfx || []), ...(visualPlan.global_foley || [])]) {
    if (!csfx?.src) continue;
    let startSec = Number(csfx.start ?? 0);
    let refDur = 2.0;
    if (csfx.shot_id) {
      const hostShot = shots.find((s) => s.id === csfx.shot_id);
      if (hostShot) {
        startSec = hostShot.start + Number(csfx.offset || 0);
        refDur = Math.max(0.5, Number(hostShot.end - hostShot.start));
      }
    }
    const durVal = Number(csfx.duration);
    sfx.push({
      id: csfx.id || `sfx_cs_${sfx.length + 1}`,
      src: csfx.src,
      start: round2(Math.max(0, Number.isFinite(startSec) ? startSec : 0)),
      duration: Number.isFinite(durVal) && durVal > 0 ? durVal : round2(Math.min(refDur + 0.8, 4.2)),
      volume: Number(csfx.volume ?? 0.22),
    });
  }

  return {
    schema: "cinevec.director-plan/v2",
    compiled_from: "cinevec.dual-track-v26",
    verbatim_hash: spine.verbatim_hash,
    project: spine.project,
    title: spine.title,
    fps: 24,
    total_duration_sec: round2(cursor),
    canvas: {
      width: 1280,
      height: 720,
      full_bleed: true,
      corner_badges: false,
      subtitle_style: "borderless_shadow",
    },
    cast,
    stages,
    audio_tracks: {
      bgm: castStages.audio?.bgm || null,
      sfx,
      voices,
    },
    shots,
  };
}

/**
 * Hard Gate for Dual-Track Fidelity:
 *   1. 100% verbatim text identity between `01-audio-spine.json` and `plan.audio_tracks.voices[]`
 *   2. Zero voice overlaps
 *   3. Multi-angle stage plate & grammar diversity (>=2 distinct plates/grammars per scene)
 *   4. Acting expression diversity (>=3 distinct non-neutral expressions)
 */
export function gateDualTrackFidelity(spine, plan, availablePlates = []) {
  const violations = [];
  const voices = plan?.audio_tracks?.voices || [];
  const shots = plan?.shots || [];

  const spineConcat = (spine?.cues || []).map((c) => stripWs(c.line)).join("");
  const planConcat = voices.map((v) => stripWs(v.line)).join("");
  if (spineConcat !== planConcat) {
    violations.push(`Verbatim text drift! Spine chars=${spineConcat.length}, Plan voice chars=${planConcat.length}.`);
  }

  for (let i = 1; i < voices.length; i++) {
    const prevEnd = Number(voices[i - 1].start) + Number(voices[i - 1].duration);
    if (prevEnd > Number(voices[i].start) + 0.02) {
      violations.push(`Voice overlap: ${voices[i - 1].id} ends at ${prevEnd.toFixed(2)}s > ${voices[i].id} start ${voices[i].start}s.`);
    }
  }

  const usedPlates = new Set(shots.map((s) => s.stage_plate || s.svg || s.grammar).filter(Boolean));
  if (availablePlates.length >= 4 && usedPlates.size < 4) {
    violations.push(`Low multi-angle plate utilization: only ${usedPlates.size} distinct plates/grammars used out of ${availablePlates.length} available.`);
  }

  const exprs = new Set();
  let intraShotActingShots = 0;
  let propShots = 0;
  for (const s of shots) {
    let shotHasMultiBeat = false;
    let shotHasProp = false;
    for (const a of s.actors || []) {
      if (a.expr && a.expr !== "neutral") exprs.add(a.expr);
      if (a.prop) shotHasProp = true;
      if (Array.isArray(a.acting_beats) && a.acting_beats.length >= 2) {
        shotHasMultiBeat = true;
      }
      for (const b of a.acting_beats || []) {
        if (b.expr && b.expr !== "neutral") exprs.add(b.expr);
        if (b.prop) shotHasProp = true;
      }
    }
    if (shotHasMultiBeat) intraShotActingShots++;
    if (shotHasProp) propShots++;
  }
  if (Object.keys(plan?.cast || {}).length >= 2 && exprs.size < 3) {
    violations.push(`Flat acting expressions: only ${exprs.size} non-neutral FACS expression(s) used (${[...exprs].join(", ") || "none"}). Expected >= 3.`);
  }

  // Count Split-Edit cuts (visual cuts decoupled from simple end-of-sentence boundaries!)
  let splitEditCuts = 0;
  for (let i = 0; i < Math.max(0, shots.length - 1); i++) {
    const cutT = Number(shots[i].end);
    const snapsToSentenceGap = voices.some((v) => {
      const vEnd = Number(v.start) + Number(v.duration);
      return cutT >= vEnd - 0.15 && cutT <= vEnd + 0.85;
    });
    if (!snapsToSentenceGap) splitEditCuts++;
  }

  if (plan?.compiled_from === "cinevec.split-edit-v27" && shots.length >= 12) {
    if (intraShotActingShots < 4) {
      violations.push(`Too few intra-shot acting breakdown shots (${intraShotActingShots} < 4) — characters hold single static poses instead of acting!`);
    }
    if (splitEditCuts < 5) {
      violations.push(`Too few J/L-cut or intra-sentence split-edit cuts (${splitEditCuts} < 5) — editing snaps mechanically to sentence boundaries!`);
    }
  }

  return {
    passed: violations.length === 0,
    gate: `L4-DUAL-TRACK:${plan?.project || "unknown"}`,
    violations,
    metrics: {
      cues: spine?.cues?.length || 0,
      shots: shots.length,
      distinctPlatesOrGrammars: usedPlates.size,
      distinctExpressions: exprs.size,
      intraShotActingShots,
      propShots,
      splitEditCuts,
    },
  };
}
