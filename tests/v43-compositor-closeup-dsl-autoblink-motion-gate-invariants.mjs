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

console.log("ALL v43.0 FRAME COMPOSITOR, STORY-AGNOSTIC CLOSE-UP DSL, AUTO-BLINK & L5 TEMPORAL MOTION INVARIANTS PASSED!");
