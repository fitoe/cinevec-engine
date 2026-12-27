/**
 * @cinevec/engine v43.0 Invariants — Single-Source Frame Compositor, Story-Agnostic Parametric `closeup_fx[]` DSL,
 * 5 Universal 3-Elevation Stage Fixtures, Zero-Config CV Auto-Blink & Auto-Viseme Mouth Landmarks, and
 * 8th Hard Gate `L5-TEMPORAL-MOTION`
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";
import { evaluateShotSceneLayers, renderEvaluatedShotSvg } from "../src/frame-compositor.mjs";
import { renderParametricCloseupFxSvg } from "../src/living-hero-cutouts.mjs";
import { renderLockedStageFixtureSvg } from "../src/pedestal-and-relight.mjs";
import { analyzePoseSvgLandmarks } from "../src/pose-landmarks.mjs";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { runTemporalMotionGate } from "../src/temporal-motion-gate.mjs";
import { indexSharedAssetDefs, replaceBalancedCenterGroups } from "../src/turbo-mp4-exporter.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";
import { gateShotListCoverage } from "../src/preprod-breakdown.mjs";
import { runDeterministicFactCheck } from "../src/fact-check-engine.mjs";

console.log("=== @cinevec/engine v43.0 Unified Frame Compositor, Story-Agnostic Close-Up DSL & L5 Temporal Motion Gate Invariants ===");

// 1. Engine version >= 43.0.0
assert.ok(Number.parseInt(String(CINEVEC_ENGINE_VERSION).split(".")[0], 10) >= 43, `Expected engine >= 43.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 2. Story-Agnostic Parametric `closeup_fx[]` DSL (works for ANY story with 0 hardcoded filenames!)
const fxSpec = [
  { kind: "glint_sweep", points: [[420, 260, 1.1]], fromX: 300, toX: 900 },
  { kind: "gravity_drop", x: 520, fromY: 80, toY: 480, color: "#ff4d6d" },
  { kind: "radial_splash", x: 520, y: 480, atU: 0.1, spanU: 0.6 },
  { kind: "stitch_needle", pinch: [600, 350], handTip: [680, 260] },
  { kind: "candle_breath", lightAt: [180, 400, 220] },
  { kind: "prop_handoff", socket: [760, 380, 18], fill: "#2ef2a8", emptyFill: "#20332b", pluckAt: 0.5, prop: "ruby", from: [260, 260], to: [320, 180] },
];
const fxEarly = renderParametricCloseupFxSvg(fxSpec, 0.45, 3.0);
const fxLate = renderParametricCloseupFxSvg(fxSpec, 2.40, 3.0);
assert.notEqual(fxEarly, fxLate, "Parametric closeup_fx[] MUST animate across shot duration!");
assert.ok(fxEarly.includes(`fill="#2ef2a8"`) && fxLate.includes(`fill="#20332b"`), "prop_handoff MUST switch socket from active gem fill to emptyFill after pluckAt!");
assert.ok(!/feGaussianBlur/i.test(fxEarly) && !/feGaussianBlur/i.test(fxLate), "closeup_fx[] MUST NEVER emit <feGaussianBlur>!");

// 3. 5 Universal 3-Elevation Architectural & Interior Stage Fixtures (`renderLockedStageFixtureSvg`)
for (const kind of ["monument_pedestal", "altar_plinth", "wooden_worktable", "command_console", "stone_balustrade"]) {
  for (const elev of ["eye_level", "high_angle", "low_angle"]) {
    const fx = renderLockedStageFixtureSvg(kind, elev, { isNight: elev === "low_angle" });
    assert.ok(fx.backPlinthSvg.length > 30, `Fixture ${kind}/${elev} MUST emit backPlinthSvg`);
    assert.ok(Number.isFinite(fx.footPlantY), `Fixture ${kind}/${elev} MUST expose exact footPlantY`);
  }
}

// 4. Zero-Config CV Auto-Blink & Auto-Viseme Landmarks (`faceToneFill` + `autoVisemeAnchor`)
const tracedHumanPose = `<g>
  <path d="M-24,-220L24,-220L22,-175L-22,-175Z" fill="#f3d4bc"/>
  <path d="M-8,-202L-4,-202L-4,-199L-8,-199Z" fill="#2b1b14"/>
  <path d="M4,-202L8,-202L8,-199L4,-199Z" fill="#2b1b14"/>
  <path d="M-28,-175L28,-175L34,0L-34,0Z" fill="#5c4840"/>
</g>`;
const lm = analyzePoseSvgLandmarks(tracedHumanPose);
assert.equal(lm.faceToneFill, "#f3d4bc", "CV landmark analyzer MUST detect exact face skin tone fill for blinking eyelids!");
assert.ok(Array.isArray(lm.autoVisemeAnchor) && lm.autoVisemeAnchor.length === 3, "CV landmark analyzer MUST compute zero-config autoVisemeAnchor!");

// Verify living traced character blinks at end of 3.7s blink cycle AND renders auto-viseme when speaking (with 0 manual coords!)
const humanSpec = {
  rigType: "humanoid",
  poseSvgs: { default: tracedHumanPose },
  poseLandmarks: { default: lm },
};
let sawOpen = false;
let sawBlink = false;
for (let sampleT = 0; sampleT < 3.8; sampleT += 0.08) {
  const s = renderHighCraftActorSvg({ x: 500, y: 600, t: sampleT, speechLevel: 0.55, spec: humanSpec });
  assert.ok(s.includes(`data-auto-viseme="1"`), "Zero-config autoVisemeAnchor MUST drive live lip-sync when speechLevel > 0.08!");
  if (s.includes(`data-auto-blink="1"`)) sawBlink = true;
  else sawOpen = true;
}
assert.ok(sawOpen && sawBlink, "Living VTraced character MUST periodically blink eyelids using detected faceToneFill!");

// 5. Unified Single-Source `frame-compositor` + 8th Hard Gate `L5-TEMPORAL-MOTION`
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v43-test-"));
try {
  const goodPlan = {
    project: "v43-motion-test",
    fps: 24,
    cast: { hero: humanSpec },
    stages: { st1: { interior: false } },
    shots: [
      {
        id: "sh01",
        scene: "sc01",
        stage_id: "st1",
        grammar: "INSERT_ECU",
        size: "ECU",
        type: "broll",
        start: 0,
        end: 3.0,
        fade_in_black: 0.8,
        svg: "shots/clean_plate.svg",
        closeup_fx: [{ kind: "gravity_drop", x: 640, fromY: 90, toY: 510 }],
        actors: [],
      },
    ],
  };
  fs.mkdirSync(path.join(tmpDir, "shots"), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, "shots", "clean_plate.svg"), `<svg viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#10203a"/></svg>`);
  fs.writeFileSync(path.join(tmpDir, "04-director-plan.json"), JSON.stringify(goodPlan));

  const passRes = runTemporalMotionGate(tmpDir);
  assert.equal(passRes.passed, true, `Expected L5-TEMPORAL-MOTION to pass animated closeup_fx shot, got: ${passRes.violations.join("; ")}`);
  assert.equal(passRes.metrics.internallyAnimatedShots, 1);

  // Verify frozen `closeup_fx: []` with fake `hero_action: "nonexistent_frozen_action"` is caught & rejected!
  goodPlan.shots[0].closeup_fx = [];
  goodPlan.shots[0].hero_action = "unknown_static_noop";
  fs.writeFileSync(path.join(tmpDir, "04-director-plan.json"), JSON.stringify(goodPlan));
  const failRes = runTemporalMotionGate(tmpDir);
  assert.equal(failRes.passed, false, "L5-TEMPORAL-MOTION MUST reject a hero_action shot that produces zero internal frame motion!");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

// 6. v43.1.0 Real-Production Regression Invariants:
//    (a) Balanced `<g transform="translate(640,360)">` pooling with nested `<g>` + XML comments (`#pbg_def_*` zero truncation)
const nestedCenterSvg = `<rect width="1280" height="720" fill="#111"/><g id="outer" transform="translate(640,360)"><!-- comment with <g> --><g id="inner_sconce"><path d="M0,0L10,10Z"/></g><path id="after_inner_group" d="M20,20L30,30Z"/></g>`;
let pooledDefs = "";
const replacedCenter = replaceBalancedCenterGroups(nestedCenterSvg, (grp) => {
  pooledDefs += `<g id="pbg_def_pl1">${grp}</g>\n<g id="pbg_def_pl2"><path d="M1,1L2,2Z"/></g>`;
  return `<use href="#pbg_def_pl1"/>`;
});
assert.ok(replacedCenter.includes(`<use href="#pbg_def_pl1"/>`) && !replacedCenter.includes("after_inner_group"), "replaceBalancedCenterGroups MUST consume full outer <g> past nested <g>!");
const defMap = indexSharedAssetDefs(pooledDefs);
assert.ok(defMap.has("pbg_def_pl1") && defMap.get("pbg_def_pl1").includes("after_inner_group"), "indexSharedAssetDefs MUST index full balanced pbg_def_pl1 including content after inner <g>!");
assert.ok(defMap.has("pbg_def_pl2"), "indexSharedAssetDefs MUST also index subsequent pbg_def_pl2 without depth drift!");

//    (b) Kneeling character MUST NOT spawn seated chair furniture (`_seat_furniture` / `_seat_stool`)
const kneelSvg = renderHighCraftActorSvg({
  x: 640, y: 600, scale: 1.0, view: "three_quarter", facing: -1, action: "kneel",
  spec: { name: "Huntsman", headKind: "huntsman", outfit: "tunic", colors: { top: "#283D2E", bottom: "#593E2B", accent: "#8C99A6" } },
});
assert.ok(!kneelSvg.includes("_seat_furniture") && !kneelSvg.includes("_seat_stool"), "Kneeling character MUST NOT spawn royal throne or chair furniture!");

//    (c) `gateDirectorPlan` allows speaking `rigType: "statue" | "prop_rig"` entities (e.g. `magic_mirror`)
const mirrorGateRes = gateDirectorPlan({
  project: "mirror-test",
  canvas: { width: 1280, height: 720, safe_bleed: "full_bleed_16x9", subtitle_style: "borderless_shadow" },
  cast: {
    evil_queen: { name: "Queen", headKind: "queen", outfit: "robe", colors: { top: "#241338", bottom: "#160B24" } },
    magic_mirror: { name: "MagicMirror", rigType: "statue", tracedPoses: { default: "poses/magic_mirror_default.svg" } },
  },
  shots: [
    { id: "s1", scene: "sc1", size: "WS", type: "establishing", cam: "pan_right", start: 0, end: 4.0, actors: [] },
    { id: "s2", scene: "sc1", size: "MCU", type: "dialogue", cam: "dolly_in", start: 4.0, end: 8.2, actors: [{ cast_id: "evil_queen", x: 380 }, { cast_id: "magic_mirror", x: 880 }] },
    { id: "s3", scene: "sc1", size: "CU", type: "reaction", cam: "locked", start: 8.2, end: 12.0, actors: [{ cast_id: "evil_queen", x: 380 }] },
  ],
});
assert.ok(!mirrorGateRes.violations.some((v) => v.includes("magic_mirror")), `gateDirectorPlan MUST allow rigType='statue' magic_mirror, got: ${mirrorGateRes.violations.join("; ")}`);

//    (d) `gateShotListCoverage` ignores non-registry atmospheric nouns while still enforcing registered hand-socket props
const covPass = gateShotListCoverage(
  { project: "cov-test", shots: [{ id: "sh1", stage_plate: "forest", props: ["cold_moonlight", "black_fir_trees", "dagger"] }] },
  { project: "cov-test", shots: [{ id: "sh1", stage_plate: "forest", actors: [{ cast_id: "huntsman", prop: "dagger" }] }] },
);
assert.equal(covPass.passed, true, "gateShotListCoverage MUST ignore non-registry atmosphere nouns when registered hand-socket props are covered!");

//    (e) v43.2.0 Lip-Sync & Speaking-Entity Guards:
//        - `FACT-LIPSYNC` MUST catch dialogue cues (`speaker_label !== NARRATOR`) that silently lost `speaker_cast_id`
const brokenLipRes = runDeterministicFactCheck(
  {
    project: "broken-lip",
    cast: { snow_white: { name: "SnowWhite", headKind: "snow_white", outfit: "bell_gown", colors: { top: "#1D468A", bottom: "#F0C44D" } } },
    audio_tracks: { voices: [{ id: "cue_01", start: 0, duration: 3.0, speaker_cast_id: "", line: "好心的猎人，饶了我的命吧！" }] },
    shots: [{ id: "sh01", scene: "sc01", size: "CU", type: "dialogue", start: 0, end: 3.5, actors: [{ cast_id: "snow_white", x: 640, y: 580 }] }],
  },
  { cues: [{ id: "cue_01", speaker: "narrator", speaker_label: "SNOW_WHITE", line: "好心的猎人，饶了我的命吧！" }] }
);
assert.equal(brokenLipRes.passed, false, "FACT-LIPSYNC MUST fail when a non-narrator dialogue cue has empty speaker_cast_id!");
assert.ok(brokenLipRes.violations.some((v) => v.includes("FACT-LIPSYNC")), "Expected FACT-LIPSYNC violation on dropped speaker_cast_id!");

//        - Speaking `rigType: "statue"` with `hasSpeakingMouth: true` (e.g. Magic Mirror) MUST render live viseme mouth
const speakingMirrorSvg = renderHighCraftActorSvg({
  x: 640, y: 600, t: 0.4, speechLevel: 0.65,
  spec: { rigType: "statue", hasSpeakingMouth: true, lipColor: "#2ef2a8", mouthInnerColor: "#061c17", poseSvgs: { default: tracedHumanPose }, poseLandmarks: { default: lm } },
});
assert.ok(speakingMirrorSvg.includes(`data-auto-viseme="1"`), "Statue/Mirror with hasSpeakingMouth:true MUST animate viseme mouth when speaking!");

console.log("ALL v43.2 FRAME COMPOSITOR, LIPSYNC HARD-GATE, ART-DENSITY, BALANCED POOLING & L5 TEMPORAL MOTION INVARIANTS PASSED!");
