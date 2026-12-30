/**
 * @cinevec/engine v43.0 — Unified Single-Source Frame Scene-Graph Compositor (`frame-compositor.mjs`)
 *
 * Eliminates 3-way renderer drift across `<DirectorShell>` (React/Remotion), `turbo-mp4-exporter.mjs` (Rust `resvg` pipe),
 * `visual-contact-sheet.mjs` (40-shot look-dev PNG), and `temporal-motion-gate.mjs` (`L5-TEMPORAL-MOTION`):
 *   - Evaluates ONE canonical pure-JS frame/shot scene graph (`evaluateShotSceneLayers`) and serializes it
 *     deterministically (`renderEvaluatedShotSvg`) with 100.00% bit-exact parity across preview, QA, and MP4 export.
 */
import { evaluateSnappyCamera, renderHighCraftActorSvg, computeActorLocomotion, clamp01 } from "./flat-vector-runtime.mjs";
import { animateLivingSvgLayers } from "./living-svg-layers.mjs";
import { renderLivingStageMidgroundSvg, renderLivingStageForegroundSvg, renderActorCastShadowSvg } from "./living-stage-fx.mjs";
import { renderLivingHeroActionOverlaySvg, renderParametricCloseupFxSvg } from "./living-hero-cutouts.mjs";
import { renderEChartsOverlaySvg } from "./echarts-vector-renderer.mjs";
import { renderMathFormulaOverlaySvg } from "./math-formula-renderer.mjs";
import { renderShotExplainerLayersSvg } from "./explainer-kit-renderer.mjs";
import { renderGeoMapOverlaySvg } from "./geomap-vector-renderer.mjs";
import { renderCodeBlockOverlaySvg, renderTerminalOverlaySvg, renderUiMockupOverlaySvg } from "./tech-demo-renderer.mjs";
import { applyMagicMoveToShot } from "./magic-move-engine.mjs";
import { renderAudioVisualizerOverlaySvg } from "./beat-sync-visualizer.mjs";
import { adaptShotForAspect } from "./responsive-layout-engine.mjs";

export const GRADE_TINTS = {
  winter_cool: { color: "#1d4470", opacity: 0.09 },
  winter_warm: { color: "#e8a86b", opacity: 0.07 },
  golden_bloom: { color: "#ffd580", opacity: 0.09 },
  gothic_violet: { color: "#2d124d", opacity: 0.11 },
  emerald_mirror: { color: "#10c488", opacity: 0.14 },
  crimson_rage: { color: "#b8142c", opacity: 0.15 },
  moonlit_teal: { color: "#14596b", opacity: 0.11 },
};

const escXml = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function renderAtmosphereSvg(kind, t) {
  let out = "";
  if (kind === "snow") {
    for (let i = 0; i < 32; i++) {
      const x = ((i * 173 + t * (26 + (i % 5) * 7)) % 1320) - 20;
      const y = ((i * 97 + t * (52 + (i % 4) * 15)) % 760) - 20;
      const r = 1.8 + (i % 4) * 1.2;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#ffffff" opacity="${(0.32 + (i % 4) * 0.14).toFixed(2)}"/>`;
    }
  } else if (kind === "fireflies") {
    for (let i = 0; i < 22; i++) {
      const x = (i * 197 + Math.sin(t * 0.75 + i) * 48 + 1280) % 1280;
      const y = 160 + ((i * 83 + Math.cos(t * 0.65 + i * 1.3) * 38 + 500) % 500);
      const pulse = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(t * 2.8 + i * 1.7));
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.6 + (i % 3) * 1.3).toFixed(1)}" fill="#ffe89e" opacity="${pulse.toFixed(2)}"/>`;
    }
  }
  return out;
}

/**
 * v47.0 Zero-Blur Pure-Vector Telephoto Depth-of-Field Scrim & Drifting Bokeh Orbs (`0 feGaussianBlur`!).
 * Mounted BEHIND `actorsMarkup` on Close-Up shots (`PORTRAIT_CU` / `CU` / `MCU`) so background walls soften
 * into rich cinema depth while the foreground actor pops with 85mm f/1.4 clarity!
 */
export function renderTelephotoBokehScrimSvg(shotId, gradeStr = "", rimColor = "#ffe299", globalT = 0) {
  const uid = `tbk_${shotId}`;
  const g = String(gradeStr || "").toLowerCase();
  const scrimCol = /gothic|crimson/.test(g)
    ? "#120822"
    : /emerald/.test(g)
    ? "#061f1a"
    : /moonlit|winter_cool/.test(g)
    ? "#071424"
    : /golden_bloom/.test(g)
    ? "#2b1d0c"
    : "#1c110b";
  const orbSecondary = /gothic|crimson/.test(g)
    ? "#b36bff"
    : /emerald/.test(g)
    ? "#2ef2a8"
    : /moonlit|winter_cool/.test(g)
    ? "#7ad4ff"
    : "#ffb85c";
  let orbs = "";
  for (let i = 0; i < 8; i++) {
    const bx = 120 + ((i * 157) % 1040) + Math.sin(globalT * 0.55 + i * 1.4) * 18;
    const by = 95 + ((i * 113) % 480) + Math.cos(globalT * 0.48 + i * 1.1) * 14;
    const br = 26 + (i % 4) * 18;
    const bop = (0.11 + (i % 3) * 0.045 + 0.03 * Math.sin(globalT * 1.8 + i)).toFixed(3);
    orbs += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br}" fill="url(#${uid}_${i % 2 === 0 ? "oa" : "ob"})" opacity="${bop}"/>`;
  }
  return `<g data-telephoto-bokeh="1">
    <defs>
      <radialGradient id="${uid}_oa" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${rimColor}" stop-opacity="0.95"/>
        <stop offset="62%" stop-color="${rimColor}" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="${rimColor}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}_ob" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${orbSecondary}" stop-opacity="0.9"/>
        <stop offset="60%" stop-color="${orbSecondary}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${orbSecondary}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect x="-120" y="-80" width="1520" height="880" fill="${scrimCol}" opacity="0.22"/>
    ${orbs}
  </g>`;
}

/**
 * v47.0 Kurosawa / Ghibli Foreground Occluder Wipe Transition (`shot.fg_wipe: "left" | "right"`).
 * Sweeps a 100% opaque foreground architectural column or gnarled spruce trunk across the lens in 0.38s!
 */
export function renderForegroundWipeOccluderSvg(wipeDir, localT, interior = true, rimColor = "#9ec5ff") {
  const wipeDur = 0.38;
  if (!wipeDir || localT >= wipeDur || localT < 0) return "";
  const u = clamp01(localT / wipeDur);
  const eased = 1 - Math.pow(1 - u, 2.4);
  const dir = String(wipeDir).toLowerCase().includes("left") ? -1 : 1;
  const x = dir < 0 ? 1360 - eased * 1680 : -320 + eased * 1680;
  const bodyCol = interior ? "#090713" : "#040a12";
  const hiCol = interior ? "#18132e" : "#0d1f30";
  return `<g data-fg-wipe="1" transform="translate(${x.toFixed(1)}, 0)">
    <path d="M 0,-40 L 245,-40 C 232,220 238,490 262,760 L -18,760 C 12,490 16,220 0,-40 Z" fill="${bodyCol}"/>
    <path d="M 28,-40 L 62,-40 C 52,220 56,490 74,760 L 22,760 Z" fill="${hiCol}" opacity="0.7"/>
    <line x1="${dir < 0 ? 2 : 243}" y1="-40" x2="${dir < 0 ? -14 : 258}" y2="760" stroke="${rimColor}" stroke-width="3.5" opacity="0.48"/>
  </g>`;
}

/**
 * Resolve active voice cue & 24fps syllable waveform envelope level at global timestamp `t`.
 */
export function sampleActiveVoiceAtTime(voices = [], t = 0, fps = 24) {
  const activeV = voices.find((v) => t >= v.start && t < v.start + (v.duration || 3) + 0.10) || null;
  let activeVoiceLevel = 0;
  let subOpacity = 0;
  if (activeV) {
    const vDur = activeV.duration || 3;
    const relT = t - activeV.start;
    subOpacity = clamp01(relT / 0.12) * clamp01((vDur + 0.10 - relT) / 0.14);
    if (relT >= 0 && relT <= vDur) {
      const envArr = activeV.env;
      if (Array.isArray(envArr) && envArr.length > 0) {
        const fIdx = Math.min(envArr.length - 1, Math.max(0, Math.floor(relT * Math.max(1, fps))));
        activeVoiceLevel = envArr[fIdx] ?? 0;
      } else {
        activeVoiceLevel = 0.2 + 0.65 * Math.abs(Math.sin(relT * 11.5));
      }
    }
  }
  return { activeV, activeVoiceLevel, subOpacity };
}

/**
 * Evaluate a single shot's complete multi-plane 2.5D vector scene graph at `(localT, globalT)`.
 */
export function evaluateShotSceneLayers(rawShot, localT, globalT, env = {}) {
  const {
    plan = {},
    cast = {},
    skySvgs = {},
    stageSvgs = {},
    contactForeSvgs = {},
    foreSvgs = {},
    heroMeta = {},
    activeV = null,
    activeVoiceLevel = 0,
    defaultSpeechLevel = null,
    prevShot: explicitPrevShot = null,
    aspect: explicitAspect = null,
  } = env;

  const targetAspect = explicitAspect || rawShot?.aspect || plan?.aspect || "16:9";
  let shot = targetAspect !== "16:9" ? adaptShotForAspect(rawShot, targetAspect) : rawShot;
  let prevShot = explicitPrevShot;
  if (!prevShot && Array.isArray(plan?.shots) && rawShot?.id) {
    const idx = plan.shots.findIndex((s) => s.id === rawShot.id);
    if (idx > 0) prevShot = plan.shots[idx - 1];
  }
  if (prevShot) {
    const adaptedPrev = targetAspect !== "16:9" ? adaptShotForAspect(prevShot, targetAspect) : prevShot;
    shot = applyMagicMoveToShot(shot, adaptedPrev, localT).shot;
  }

  const dur = Math.max(0.1, Number(shot.end || 0) - Number(shot.start || 0));
  const cam = evaluateSnappyCamera(shot.cam || "", localT, dur, {
    size: shot.size,
    focusX: shot.focus_x,
    focusY: shot.focus_y,
    camKeyframes: shot.cam_keyframes,
  });

  const shotWind = shot.atmosphere === "snow" ? 0.65 : shot.atmosphere === "fireflies" ? 0.38 : 0.22;
  const shotRim =
    shot.rim_color ||
    (shot.grade === "emerald_mirror"
      ? "#2ef2a8"
      : shot.grade === "crimson_rage"
      ? "#ff6b81"
      : shot.grade === "golden_bloom" || shot.grade === "winter_warm"
      ? "#ffe299"
      : shot.mood === "winter_palace"
      ? "#b5dcff"
      : shot.mood === "royal_hall"
      ? "#c89eff"
      : shot.mood === "enchanted_forest"
      ? "#7be6e0"
      : "#9ec5ff");

  const isOts = shot.grammar === "OTS_REVERSE" || shot.size === "OTS" || Boolean(shot.ots_actor);
  const grade = shot.grade ? GRADE_TINTS[shot.grade] || null : null;
  const ambientOp = shot.grade === "night_moon" || shot.grade === "gothic_violet" || shot.grade === "forest_dusk" ? 0.22 : 0;

  const actorsMarkup =
    shot.svg && shot.grammar === "INSERT_ECU" && !shot.allow_ecu_actors
      ? ""
      : (shot.actors || [])
          .filter((a) => {
            if (!(isOts && shot.ots_actor && a.cast_id === shot.ots_actor)) return true;
            const aSpec = a.spec || cast[a.cast_id] || {};
            const stSpec = plan.stages?.[shot.stage_plate || shot.stage_id] || {};
            if (aSpec.rigType === "statue" && (stSpec.has_pedestal || stSpec.fixture)) return true;
            const coLocated = (shot.actors || []).some(
              (other) =>
                other.cast_id !== a.cast_id &&
                Math.abs((other.x ?? 640) - (a.x ?? 640)) < 90 &&
                Math.abs((other.y ?? 550) - (a.y ?? 550)) < 45
            );
            return coLocated;
          })
          .map((a) => {
            const baseSpec = a.spec || cast[a.cast_id];
            if (!baseSpec) return "";
            const spec = {
              ...baseSpec,
              ...(a.hasPedestal !== undefined ? { hasPedestal: a.hasPedestal } : {}),
              ...(a.hasSwordRuby !== undefined ? { hasSwordRuby: a.hasSwordRuby } : {}),
              ...(a.hasSapphires !== undefined ? { hasSapphires: a.hasSapphires } : {}),
              ...(a.weeping !== undefined ? { weeping: a.weeping } : {}),
            };
            const loco = computeActorLocomotion({ ...a, rigType: spec.rigType }, localT, dur);
            const isSpeaker = Boolean(activeV && activeV.speaker_cast_id === a.cast_id);
            const isListener = Boolean(activeV && activeV.speaker_cast_id && activeV.speaker_cast_id !== a.cast_id);
            const sp = defaultSpeechLevel !== null ? defaultSpeechLevel : isSpeaker ? activeVoiceLevel : 0;
            const listenLv = isListener ? activeVoiceLevel : 0;
            const activeScale = loco.scale ?? (a.scale || 1);
            const castShadow = plan.enable_living_fx
              ? renderActorCastShadowSvg(loco.x, loco.y, activeScale, shot.interior ? 1 : -1)
              : "";
            return (
              castShadow +
              renderHighCraftActorSvg({
                x: loco.x,
                y: loco.y,
                scale: activeScale,
                view: a.view || "three_quarter",
                facing: a.facing ?? 1,
                action: a.action || a.pose || "idle",
                t: localT,
                speechLevel: sp,
                listenLevel: listenLv,
                expr: a.expr || "neutral",
                gaze: a.gaze || "center",
                prop: a.prop || "",
                actingBeats: a.acting_beats,
                velocityX: loco.velX,
                walkDistPx: loco.walkDistPx,
                angleDeg: loco.angleDeg || 0,
                landed: Boolean(loco.landed),
                cameraAngle: shot.camera_angle || "eye_level",
                cameraZoom: cam.scale || 1,
                ambientTint: grade?.color || "",
                ambientOpacity: ambientOp,
                grade: shot.grade || "",
                interior: Boolean(shot.interior),
                wind: shotWind,
                rimColor: shotRim,
                lightDir: shot.light_dir ?? 0,
                spec,
              })
            );
          })
          .join("");

  const shotSeed = Number(String(shot.id || "1").replace(/\D/g, "")) || 1;
  const isHeroCard = Boolean(shot.svg) || shot.grammar === "EYES_ECU";
  const livingMid = plan.enable_living_fx && !isHeroCard
    ? renderLivingStageMidgroundSvg(shot.mood || "", shot.grade || "", globalT, Boolean(shot.interior), shotSeed)
    : "";
  const livingFore = plan.enable_living_fx && !isHeroCard
    ? renderLivingStageForegroundSvg(shot.mood || "", shot.grade || "", globalT, Boolean(shot.interior), shotSeed)
    : "";

  const legacyHeroActionSvg = shot.hero_action
    ? renderLivingHeroActionOverlaySvg(shot.hero_action, localT, dur, { heroMeta: heroMeta[shot.id], cast })
    : "";
  const parametricCloseupSvg = Array.isArray(shot.closeup_fx) && shot.closeup_fx.length > 0
    ? renderParametricCloseupFxSvg(shot.closeup_fx, localT, dur, { heroMeta: heroMeta[shot.id], cast })
    : "";
  const heroActionMarkup = `${legacyHeroActionSvg}${parametricCloseupSvg}`;

  const isInteriorWeather = Boolean(
    shot.interior && (shot.atmosphere === "snow" || shot.atmosphere === "rain" || shot.atmosphere === "petals")
  );
  const weatherClip = isInteriorWeather ? shot.weather_clip || null : null;
  const fxMarkup = isInteriorWeather
    ? weatherClip
      ? renderAtmosphereSvg(shot.atmosphere || "none", globalT)
      : ""
    : renderAtmosphereSvg(shot.atmosphere || "none", globalT);

  const otsForeTransform = `translate(${(-cam.tx * 0.45).toFixed(1)},${(-cam.ty * 0.35).toFixed(1)})`;
  const foreTransform = isOts ? otsForeTransform : shot.grammar === "MIRROR_POV" ? "" : cam.foreTransform;

  const mirrorPulseOp = shot.mirror_pulse ? 0.13 + 0.11 * Math.sin(globalT * 4.5) : 0;
  const flashOp = shot.flash_color && localT < 0.24 ? (1 - localT / 0.24) * 0.42 : 0;
  const fadeInMax = Number(shot.start || 0) <= 0.05 ? 0.28 : 1.0;
  const blackFadeIn = shot.fade_in_black && localT < shot.fade_in_black ? fadeInMax * (1 - clamp01(localT / shot.fade_in_black)) : 0;
  const blackFadeOut = shot.fade_out_black && dur - localT < shot.fade_out_black ? 1 - clamp01((dur - localT) / shot.fade_out_black) : 0;
  const blackMask = Math.max(blackFadeIn, blackFadeOut);

  const isTelephotoCu =
    (shot.grammar === "PORTRAIT_CU" || shot.size === "CU" || (shot.size === "MCU" && shot.grammar !== "MIRROR_POV")) &&
    !shot.svg &&
    (shot.actors || []).length > 0;
  const telephotoBokehMarkup = isTelephotoCu
    ? renderTelephotoBokehScrimSvg(shot.id || "cu", shot.grade || "", shotRim, globalT)
    : "";
  const fgWipeMarkup = shot.fg_wipe
    ? renderForegroundWipeOccluderSvg(shot.fg_wipe, localT, Boolean(shot.interior), shotRim)
    : "";
  const echartsList = Array.isArray(shot.echarts) ? shot.echarts : shot.echarts ? [shot.echarts] : [];
  const echartsMarkup = echartsList
    .map((cfg, idx) => renderEChartsOverlaySvg(cfg, localT, dur, `${shot.id || "sh"}_${idx}`))
    .join("");
  const mathList = Array.isArray(shot.math) ? shot.math : shot.math ? [shot.math] : [];
  const mathMarkup = mathList
    .map((cfg, idx) => renderMathFormulaOverlaySvg(cfg, localT, dur, `${shot.id || "sh"}_m${idx}`))
    .join("");
  const explainerMarkup = renderShotExplainerLayersSvg(shot, localT, dur);
  const geomapMarkup = shot.geomap ? renderGeoMapOverlaySvg(shot.geomap, localT, dur, shot.id || "geo") : "";
  const codeMarkup = shot.code_block ? renderCodeBlockOverlaySvg(shot.code_block, localT, dur, shot.id || "cb") : "";
  const terminalMarkup = shot.terminal ? renderTerminalOverlaySvg(shot.terminal, localT, dur) : "";
  const mockupMarkup = shot.ui_mockup ? renderUiMockupOverlaySvg(shot.ui_mockup, localT, dur) : "";
  const audioVisMarkup = shot.audio_visualizer
    ? renderAudioVisualizerOverlaySvg(shot.audio_visualizer, localT, globalT, activeVoiceLevel, activeV?.env || null, plan.fps || 24)
    : "";

  const skyMarkup = skySvgs[shot.id] ? animateLivingSvgLayers(skySvgs[shot.id], globalT, cam) : "";
  const stageMarkup = animateLivingSvgLayers(stageSvgs[shot.id] || "", globalT, cam) + livingMid + heroActionMarkup + telephotoBokehMarkup;
  const contactForeMarkup = contactForeSvgs[shot.id] ? animateLivingSvgLayers(contactForeSvgs[shot.id], globalT, cam) : "";
  const foreMarkup = animateLivingSvgLayers(foreSvgs[shot.id] || "", globalT, cam) + livingFore + (isInteriorWeather && weatherClip ? "" : fxMarkup) + echartsMarkup + mathMarkup + explainerMarkup + geomapMarkup + codeMarkup + terminalMarkup + mockupMarkup + audioVisMarkup + fgWipeMarkup;
  const cuScrimColor =
    (shot.grammar === "PORTRAIT_CU" || shot.grammar === "OTS_REVERSE" || shot.size === "CU" || shot.size === "OTS") && !shot.svg
      ? grade?.color || "#0b1428"
      : "";

  return {
    dur,
    cam,
    skyMarkup,
    stageMarkup,
    heroActionMarkup,
    cuScrimColor,
    isInteriorWeather,
    weatherClip,
    fxMarkup,
    actorsMarkup,
    contactForeMarkup,
    foreTransform,
    foreMarkup,
    grade,
    shotRim,
    mirrorPulseOp,
    flashOp,
    blackMask,
    isSilhouette: shot.grammar === "SILHOUETTE_BACKLIGHT",
  };
}

/**
 * Serialize an evaluated shot scene graph to pure SVG XML (`turbo-mp4-exporter`, `visual-contact-sheet`, `temporal-motion-gate`).
 */
export function renderEvaluatedShotSvg(shot, ev, opacity = 1) {
  const clipId = `wclip_${shot.id}`;
  const skyPart = ev.skyMarkup ? `<g transform="${ev.cam.bgTransform}">${ev.skyMarkup}</g>` : "";
  const stagePart = `<g transform="${ev.cam.fgTransform}">${ev.stageMarkup}</g>`;
  const cuScrim = ev.cuScrimColor ? `<rect width="1280" height="720" fill="${ev.cuScrimColor}" opacity="0.12"/>` : "";
  const weatherClipDef =
    ev.isInteriorWeather && ev.weatherClip
      ? `<defs><clipPath id="${clipId}"><rect x="${ev.weatherClip.x}" y="${ev.weatherClip.y}" width="${ev.weatherClip.w}" height="${ev.weatherClip.h}" rx="${ev.weatherClip.kind === "arch" ? Math.round(ev.weatherClip.w * 0.36) : 0}"/></clipPath></defs><g transform="${ev.cam.fgTransform}" clip-path="url(#${clipId})">${ev.fxMarkup}</g>`
      : "";
  const actorsPart = `<g transform="${ev.cam.fgTransform}">${ev.actorsMarkup}</g>`;
  const contactPart = ev.contactForeMarkup ? `<g transform="${ev.cam.fgTransform}">${ev.contactForeMarkup}</g>` : "";
  const forePart = `<g transform="${ev.foreTransform}">${ev.foreMarkup}</g>`;
  const gradePart = ev.grade
    ? `<defs><linearGradient id="sg_${shot.id}" x1="${shot.light_dir === -1 ? "0" : "1"}" y1="0" x2="${shot.light_dir === -1 ? "1" : "0"}" y2="1"><stop offset="0%" stop-color="${ev.shotRim}" stop-opacity="${(ev.grade.opacity * 0.65).toFixed(3)}"/><stop offset="55%" stop-color="${ev.grade.color}" stop-opacity="${(ev.grade.opacity * 0.55).toFixed(3)}"/><stop offset="100%" stop-color="#050914" stop-opacity="${(ev.grade.opacity * 1.15).toFixed(3)}"/></linearGradient></defs><rect width="1280" height="720" fill="url(#sg_${shot.id})"/>`
    : "";
  const mirrorPart = ev.mirrorPulseOp > 0 ? `<rect width="1280" height="720" fill="#18d49c" opacity="${(ev.mirrorPulseOp * 0.85).toFixed(3)}"/>` : "";
  const flashPart = ev.flashOp > 0.01 ? `<rect width="1280" height="720" fill="${shot.flash_color}" opacity="${ev.flashOp.toFixed(3)}"/>` : "";
  const localT = ev.localT ?? 0;
  const titlePart =
    shot.title_card && localT < 4.2
      ? (() => {
          const top = clamp01(localT / 0.7) * clamp01((Math.min(ev.dur, 4.2) - localT) / 0.8);
          return top > 0.01
            ? `<g opacity="${top.toFixed(3)}"><ellipse cx="640" cy="316" rx="460" ry="120" fill="url(#ds_title_scrim)"/><text x="640" y="302" text-anchor="middle" fill="#fff7e2" font-family="Microsoft YaHei, sans-serif" font-size="60" font-weight="700" letter-spacing="10">${escXml(shot.title_card.main)}</text>${shot.title_card.sub ? `<text x="640" y="352" text-anchor="middle" fill="#e6cf9c" font-family="Microsoft YaHei, sans-serif" font-size="23" font-weight="500" letter-spacing="4">${escXml(shot.title_card.sub)}</text>` : ""}</g>`
            : "";
        })()
      : "";
  const blackPart = ev.blackMask > 0.01 ? `<rect width="1280" height="720" fill="#000000" opacity="${ev.blackMask.toFixed(3)}"/>` : "";

  return `<g opacity="${opacity.toFixed(3)}">${skyPart}${stagePart}${cuScrim}${weatherClipDef}${actorsPart}${contactPart}${forePart}${gradePart}${mirrorPart}${flashPart}${titlePart}${blackPart}</g>`;
}
