/**
 * @cinevec/engine v43.0 — 8th Hard Gate: `L5-TEMPORAL-MOTION` (`temporal-motion-gate.mjs`)
 *
 * Evaluates actual runtime frames across timestamps `[0.15, 0.50, 0.85]` for EVERY shot in `04-director-plan.json`
 * (in < 80ms pure Node.js, 0 browser overhead!) to deterministically block runtime defects that static file gates miss:
 *   1. `[MOTION-NO-BLUR-OR-NAN]`    : Blocks any `<feGaussianBlur>`, `NaN`, or `undefined` in rendered frame XML.
 *   2. `[MOTION-NO-OPENING-BLACK]`  : Blocks `t = 0` black-screen masks (`blackMask >= 0.85`) that look broken when paused.
 *   3. `[MOTION-NO-DANGLING-DEFS]`  : Verifies every `<use href="#pbg_def_...|tp_def_...|pslot_def_..."/>` exists in `defMap`.
 *   4. `[MOTION-LIVE-ACTION-PROOF]` : Verifies every shot with `hero_action`, `closeup_fx`, or living/flying/speaking actors
 *                                     exhibits genuine internal SVG scene-graph motion between `u=0.15` and `u=0.85`
 *                                     (not just a frozen static illustration with a camera zoom!).
 */
import path from "node:path";
import { loadTurboFilmContext } from "./turbo-mp4-exporter.mjs";
import { evaluateShotSceneLayers, renderEvaluatedShotSvg, sampleActiveVoiceAtTime } from "./frame-compositor.mjs";

export function runTemporalMotionGate(prodDir) {
  const abs = path.resolve(prodDir);
  let ctx;
  try {
    ctx = loadTurboFilmContext(abs);
  } catch (err) {
    return {
      passed: false,
      gate: `L5-TEMPORAL-MOTION:${path.basename(abs)}`,
      metrics: {},
      violations: [`Failed to load runtime context: ${err.message}`],
    };
  }

  const { plan, cast, defMap, skySvgs, stageSvgs, contactForeSvgs, foreSvgs, heroMeta } = ctx;
  const shots = plan.shots || [];
  const voices = plan.audio_tracks?.voices || [];
  const fps = Number(plan.fps || 24);
  const gate = `L5-TEMPORAL-MOTION:${plan.project || path.basename(abs)}`;
  const violations = [];

  let framesEvaluated = 0;
  let internallyAnimatedShots = 0;
  let actionCloseupShotsChecked = 0;

  for (let sIdx = 0; sIdx < shots.length; sIdx++) {
    const shot = shots[sIdx];
    const dur = Math.max(0.15, Number(shot.end || 0) - Number(shot.start || 0));
    const samples = [0.15, 0.5, 0.85];
    if (sIdx === 0) samples.unshift(0.0);

    const evals = [];
    const svgs = [];

    for (const u of samples) {
      const localT = dur * u;
      const globalT = Number(shot.start || 0) + localT;
      const { activeV, activeVoiceLevel } = sampleActiveVoiceAtTime(voices, globalT, fps);
      const ev = evaluateShotSceneLayers(shot, localT, globalT, {
        plan,
        cast,
        skySvgs,
        stageSvgs,
        contactForeSvgs,
        foreSvgs,
        heroMeta,
        activeV,
        activeVoiceLevel,
        prevShot: sIdx > 0 ? shots[sIdx - 1] : null,
      });
      ev.localT = localT;
      const xml = renderEvaluatedShotSvg(shot, ev, 1);
      framesEvaluated++;

      if (/feGaussianBlur/i.test(xml)) {
        violations.push(`[MOTION-NO-BLUR] Shot '${shot.id}' (u=${u}) emitted banned <feGaussianBlur>!`);
      }
      if (/<image\b|data:image\//i.test(xml)) {
        violations.push(`[MOTION-NO-RASTER-BITMAP] Shot '${shot.id}' (u=${u}) emitted a banned raster bitmap (<image> / data:image/*)!`);
      }
      if (/\bNaN\b|\bundefined\b/.test(xml)) {
        violations.push(`[MOTION-NO-NAN] Shot '${shot.id}' (u=${u}) emitted NaN or undefined coordinate/attribute!`);
      }
      if (sIdx === 0 && u === 0.0 && ev.blackMask >= 0.85) {
        violations.push(
          `[MOTION-NO-OPENING-BLACK] Opening shot '${shot.id}' at t=0 has blackMask=${ev.blackMask.toFixed(2)} >= 0.85 (renders solid black when player starts paused!).`
        );
      }

      // Check pooled `<use href="#..."/>` references exist in `defMap`
      const useRe = /href=["']#((?:pbg_def_|tp_def_|pslot_def_)[^"']+)["']/gi;
      let um;
      while ((um = useRe.exec(xml)) !== null) {
        if (defMap.size > 0 && !defMap.has(um[1])) {
          violations.push(`[MOTION-DANGLING-DEF] Shot '${shot.id}' references missing <defs> symbol '#${um[1]}'!`);
        }
      }

      evals.push(ev);
      svgs.push(xml);
    }

    const evEarly = evals[sIdx === 0 ? 1 : 0];
    const evMid = evals[sIdx === 0 ? 2 : 1];
    const evLate = evals[sIdx === 0 ? 3 : 2];

    const internalEarly = `${evEarly.skyMarkup}|${evEarly.stageMarkup}|${evEarly.actorsMarkup}|${evEarly.foreMarkup}`;
    const internalMid = `${evMid.skyMarkup}|${evMid.stageMarkup}|${evMid.actorsMarkup}|${evMid.foreMarkup}`;
    const internalLate = `${evLate.skyMarkup}|${evLate.stageMarkup}|${evLate.actorsMarkup}|${evLate.foreMarkup}`;
    const hasInternalMotion = internalEarly !== internalLate || internalEarly !== internalMid;

    if (hasInternalMotion) internallyAnimatedShots++;

    const hasAnimatedMath = Array.isArray(shot.math)
      ? shot.math.some((m) => m && m.animate !== "none")
      : Boolean(shot.math && shot.math.animate !== "none");
    const expectsLiveCloseUpAction = Boolean(
      shot.hero_action ||
      (Array.isArray(shot.closeup_fx) && shot.closeup_fx.length > 0) ||
      (shot.echarts && shot.echarts.animate !== "none") ||
      hasAnimatedMath ||
      shot.diagram ||
      shot.timeline ||
      shot.science_sim ||
      shot.compare_split ||
      shot.key_takeaway ||
      shot.zoom_loupe ||
      shot.geomap ||
      shot.code_block ||
      shot.terminal ||
      shot.ui_mockup ||
      shot.audio_visualizer ||
      (Array.isArray(shot.kpi_counters) && shot.kpi_counters.length > 0) ||
      (Array.isArray(shot.callouts) && shot.callouts.length > 0)
    );
    if (expectsLiveCloseUpAction) {
      actionCloseupShotsChecked++;
      if (!hasInternalMotion) {
        violations.push(
          `[MOTION-FROZEN-CLOSEUP] Shot '${shot.id}' declares hero_action/closeup_fx but produced ZERO internal frame change across u=0.15..0.85!`
        );
      }
    }
  }

  // 5. [MOTION-LIPSYNC-PROOF] (v43.2): Verify visible speaking actors actually emit live viseme / speech resonance animation!
  let spokenCuesVerified = 0;
  for (const v of voices) {
    if (!v.speaker_cast_id || Number(v.duration || 0) < 0.7) continue;
    if (!Array.isArray(v.env) || v.env.length === 0) {
      violations.push(`[MOTION-MISSING-WAVEFORM] Spoken cue '${v.id}' (${v.speaker_cast_id}) lacks 24fps PCM envelope env[]!`);
      continue;
    }
    const vStart = Number(v.start || 0);
    const vEnd = vStart + Number(v.duration || 1);
    const sampleFracs = [0.2, 0.38, 0.56, 0.74];
    let speakerOnScreenCount = 0;
    let visemeActiveCount = 0;
    for (const frac of sampleFracs) {
      const gt = vStart + (vEnd - vStart) * frac;
      const sh = shots.find((s) => gt >= Number(s.start || 0) && gt < Number(s.end || 0));
      if (!sh) continue;
      const isInsert = Boolean(sh.svg && sh.grammar === "INSERT_ECU" && !sh.allow_ecu_actors);
      if (isInsert) continue;
      const isOtsHidden = (sh.grammar === "OTS_REVERSE" || sh.size === "OTS" || Boolean(sh.ots_actor)) && sh.ots_actor === v.speaker_cast_id;
      const hasSpeakerActor = !isOtsHidden && (sh.actors || []).some((a) => a.cast_id === v.speaker_cast_id);
      if (!hasSpeakerActor) continue;
      speakerOnScreenCount++;
      const lt = Math.max(0, gt - Number(sh.start || 0));
      const { activeV, activeVoiceLevel } = sampleActiveVoiceAtTime(voices, gt, fps);
      const ev = evaluateShotSceneLayers(sh, lt, gt, {
        plan,
        cast,
        skySvgs,
        stageSvgs,
        contactForeSvgs,
        foreSvgs,
        heroMeta,
        activeV,
        activeVoiceLevel,
      });
      if (
        /data-auto-viseme=["']1["']|data-viseme-open=["']1["']|_aura\)|data-flyer-beak-open|rx=["'][1-9]\.\d["']\s+ry=["'][1-9]\.\d["']\s+fill=["']#(5e1924|4f121d|8f2136|7f1d32|781a2f|6b1528)/i.test(
          ev.actorsMarkup
        )
      ) {
        visemeActiveCount++;
      }
    }
    if (speakerOnScreenCount >= 2) {
      spokenCuesVerified++;
      if (visemeActiveCount === 0) {
        violations.push(
          `[MOTION-NO-LIPSYNC] Spoken cue '${v.id}' (${v.speaker_cast_id}) had speaker visible on screen across ${speakerOnScreenCount} samples, but ZERO frames rendered active lip-sync / speech resonance!`
        );
      }
    }
  }

  return {
    passed: violations.length === 0,
    gate: gate,
    metrics: {
      shotsChecked: shots.length,
      framesEvaluated,
      internallyAnimatedShots,
      actionCloseupShotsChecked,
      spokenCuesVerified,
    },
    violations,
  };
}
