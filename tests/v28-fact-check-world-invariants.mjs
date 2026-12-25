import assert from "node:assert/strict";
import {
  renderHighCraftActorSvg,
  PROP_SCALE_REGISTRY,
  computeActorLocomotion,
} from "../src/flat-vector-runtime.mjs";
import {
  runDeterministicFactCheck,
  VISUAL_FACT_CHECK_RUBRIC,
} from "../src/fact-check-engine.mjs";

console.log("=== Running v28 12-Axis Physical World & Visual Fact-Check Invariants ===");

// 1. ALL 12 headKinds must render complete forehead hairline/cowl coverage (zero baldness!)
const ALL_HEAD_KINDS = [
  "snow_white", "queen", "mother", "prince", "huntsman",
  "classic_bob", "long_flowing", "ponytail", "bun", "royal_hood", "short_hero", "bearded_ranger",
];
for (const hk of ALL_HEAD_KINDS) {
  const svg = renderHighCraftActorSvg({
    x: 640, y: 580, scale: 1, view: "three_quarter", facing: 1, action: "idle",
    spec: { name: hk, headKind: hk, outfit: "robe", colors: { top: "#3B1954", bottom: "#191129", accent: "#D4AF37" } },
  });
  assert.ok(/M -4[02],-16|M -36,-2[02]|#23103c|#234730/.test(svg), `HeadKind '${hk}' failed forehead hairline/cowl check!`);
}

// 2. Seated posture renders grounded seat furniture + pelvis drop
const seatedSvg = renderHighCraftActorSvg({
  x: 460, y: 585, scale: 1.05, view: "three_quarter", facing: 1, action: "sit_sew", prop: "embroidery",
  spec: { name: "BirthQueen", headKind: "long_flowing", outfit: "bell_gown", colors: { top: "#E6C2B3", bottom: "#F5EFE6", accent: "#D89A82" } },
});
assert.ok(seatedSvg.includes("_seat_furniture"), "Seated posture must render grounded bench/chair support");
assert.ok(seatedSvg.includes("translate(0, 40.00)"), "Seated posture must drop pelvis cleanly onto bench");

// 3. 3D Heart-Box prop scale calibration (>= 0.75H)
assert.ok(PROP_SCALE_REGISTRY.heart_box.scaleInHeads >= 0.75, "heart_box must be >= 0.75H (large enough for heart & lungs)");
const boxSvg = renderHighCraftActorSvg({
  x: 420, y: 575, scale: 1.06, view: "three_quarter", facing: 1, action: "command", prop: "heart_box",
  spec: { name: "EvilQueen", headKind: "royal_hood", outfit: "robe", colors: { top: "#3B1954", bottom: "#191129", accent: "#D4AF37" } },
});
assert.ok(boxSvg.includes("_heart_box") && boxSvg.includes("width=\"54\" height=\"38\""), "3D heart_box chest must render with realistic 54x38+ front panel");

// 4. Deterministic Fact-Check Gate MUST CATCH indoor snow & standing-when-script-says-sit!
const badPlan = {
  project: "bad-physics",
  cast: {
    birth_queen: { name: "BirthQueen", headKind: "long_flowing", outfit: "bell_gown", colors: { top: "#E6C2B3", bottom: "#F5EFE6", accent: "#D89A82" } },
  },
  audio_tracks: {
    voices: [{ id: "cue_02", start: 0, duration: 4.0, speaker_cast_id: "", line: "一位王后坐在乌木窗框前做针线活。" }],
  },
  shots: [{
    id: "sh01", scene: "sc01", stage_id: "palace_window", interior: true, atmosphere: "snow",
    size: "MS", type: "action", start: 0, end: 4.2,
    actors: [{ cast_id: "birth_queen", x: 460, y: 585, action: "idle" }],
  }],
};
const badRes = runDeterministicFactCheck(badPlan, null);
assert.equal(badRes.passed, false, "Fact-check gate must fail on indoor unclipped snow & standing-when-script-says-sit!");
assert.ok(badRes.violations.some((v) => v.includes("FACT-WEATHER-INT")), "Must catch indoor snow without weather_clip");
assert.ok(badRes.violations.some((v) => v.includes("FACT-POSTURE")), "Must catch standing when script says '坐在'");

// 5. Fixed Plan PASSES all 6 deterministic axes + exports 6 visual rubric axes (= 12 total axes!)
const goodPlan = {
  ...badPlan,
  shots: [{
    ...badPlan.shots[0],
    weather_clip: { kind: "arch", x: 345, y: 58, w: 590, h: 405 },
    actors: [{ cast_id: "birth_queen", x: 460, y: 585, action: "sit_sew", prop: "embroidery" }],
  }],
};
const goodRes = runDeterministicFactCheck(goodPlan, null);
assert.equal(goodRes.passed, true, `Expected clean fact-check PASS, got: ${goodRes.violations.join("; ")}`);
assert.equal(VISUAL_FACT_CHECK_RUBRIC.length, 6);

// 6. Posture Continuity & Anti-Fourth-Wall Stage-Play Guard
const stagePlayPlan = {
  ...goodPlan,
  shots: [
    ...goodPlan.shots,
    {
      id: "sh02", scene: "sc01", stage_id: "palace_window", interior: true, atmosphere: "snow",
      weather_clip: { kind: "arch", x: 345, y: 58, w: 590, h: 405 },
      size: "MS", type: "action", start: 4.2, end: 7.2,
      actors: [{ cast_id: "birth_queen", x: 460, y: 585, action: "wave" }],
    },
  ],
};
const stagePlayRes = runDeterministicFactCheck(stagePlayPlan, null);
assert.equal(stagePlayRes.passed, false);
assert.ok(stagePlayRes.violations.some((v) => v.includes("FACT-POSTURE-CONTINUITY")), "Must catch seated->standing teleport across adjacent shots");
assert.ok(stagePlayRes.violations.some((v) => v.includes("FACT-FOURTH-WALL")), "Must catch solo actor waving at camera");

// 7. Standing/cowering actor MUST NEVER slide horizontally even if toX is supplied!
const cowerSlide = computeActorLocomotion(
  { x: 810, toX: 860, y: 580, action: "idle", acting_beats: [{ at: 0, action: "idle" }, { at: 0.7, action: "cower" }] },
  1.2, 1.8
);
assert.equal(cowerSlide.x, 810, "Standing/cowering actor must remain planted at x=810 (zero horizontal slide!)");
assert.equal(cowerSlide.velX, 0);

console.log(`[PASS] v28 12-Axis Physical World, Posture Continuity, Zero-Standing-Slide & Anti-Fourth-Wall Fact-Check Engine verified.`);
