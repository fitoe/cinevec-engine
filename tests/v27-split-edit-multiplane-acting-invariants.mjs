import assert from "node:assert/strict";
import {
  evaluateIntraShotActing,
  renderHighCraftActorSvg,
  evaluateSnappyCamera,
  computeActorLocomotion,
} from "../src/flat-vector-runtime.mjs";
import {
  renderForegroundDepthFrameSvg,
  renderVolumetricLightBeamsSvg,
  resolveMoodRimColor,
} from "../src/shot-grammar-engine.mjs";
import {
  compileVisualChoreographyToDirectorPlan,
  gateDualTrackFidelity,
} from "../src/dual-track-spine.mjs";

console.log("=== Running v27 Split-Edit NLE, Intra-Shot Acting (Eye Lead + Props) & Multiplane Occluder Invariants ===");

// 1. Eye Lead & Pose Cross-Fade Invariants
const beats = [
  { at: 0.0, action: "sew", expr: "gentle", gaze: "down", prop: "embroidery" },
  { at: 1.5, action: "wish_clasp", expr: "gentle", gaze: "up", blend: 0.4 },
  { at: 2.8, action: "prick_recoil", expr: "shock", gaze: "down", blend: 0.25 },
];
const s0 = evaluateIntraShotActing(beats, 0.5, "three_quarter", 0, { action: "idle" });
assert.equal(s0.prop, "embroidery");
assert.ok(s0.gaze.y > 0.5, "At t=0.5s character should look down at embroidery");

// Eye Lead check: 0.08s BEFORE beat[1] at 1.5s (t=1.42s), eyes must ALREADY be shifting upward (gaze.y < s0.gaze.y) while body hasn't started blending yet!
const sEyeLead = evaluateIntraShotActing(beats, 1.42, "three_quarter", 0, { action: "idle" });
assert.ok(sEyeLead.gaze.y < 0.2, `Eye Lead failed: expected gaze.y < 0.2 at t=1.42s, got ${sEyeLead.gaze.y}`);

// Mid-blend pose interpolation check at t=1.7s (halfway through 0.4s blend into wish_clasp)
const sMid = evaluateIntraShotActing(beats, 1.7, "three_quarter", 0, { action: "idle" });
assert.ok(Number.isFinite(sMid.pose.lForearmDeg) && sMid.pose.bobY === 0, "Blended pose must stay foot-locked");

// 2. Hand-Socket Props + Rim Light + Cloth Drag SVG Rendering
for (const propName of ["embroidery", "baby_bundle", "dagger", "heart_box"]) {
  const svg = renderHighCraftActorSvg({
    x: 640,
    y: 580,
    scale: 1.05,
    view: "three_quarter",
    facing: 1,
    action: propName === "baby_bundle" ? "cradle" : propName === "dagger" ? "draw_blade" : "sew",
    prop: propName,
    velocityX: 85,
    wind: 0.6,
    rimColor: "#7be6e0",
    spec: { name: "TestHero", headKind: "classic_bob", outfit: "bell_gown", colors: { top: "#1E4388", bottom: "#E8B938", accent: "#C81E2B" } },
  });
  assert.ok(svg.includes("#7be6e0"), `Missing environmental rim light for prop=${propName}`);
  assert.ok(svg.length > 1800, `Expected rich prop+actor SVG for ${propName}`);
}

// 3. Multiplane 1.52x Parallax + Foreground Pass-Behind Occluders + Volumetric Beams
const cam = evaluateSnappyCamera("track", 1.5, 3.0, { size: "WS", focusX: 640, focusY: 360 });
assert.notEqual(cam.bgTransform, cam.fgTransform);
assert.notEqual(cam.fgTransform, cam.foreTransform);
const occForest = renderForegroundDepthFrameSvg("enchanted_forest", "t1", "pass_trunks");
assert.ok(occForest.includes("488,-20"), "Expected mid-frame pass-behind foreground tree trunk occluder");
const beams = renderVolumetricLightBeamsSvg("winter_palace", "t1");
assert.ok(beams.includes("_vol_beams"), "Expected volumetric god-ray light shafts");
assert.equal(resolveMoodRimColor("royal_hall", "emerald_mirror"), "#2ef2a8");

// 4. Free-Floating Split-Edit NLE Timeline Compiler (J-Cuts, L-Cuts, Multi-Cue Long Takes, Action Bursts)
const mockSpine = {
  project: "v27-test",
  title: "Split-Edit Test",
  verbatim_hash: "abc123456789",
  cues: [
    { id: "cue_01", scene: "sc01", speaker: "narrator", line: "第一句旁白缓缓展开。", src: "../audio/c1.mp3", duration: 3.4 },
    { id: "cue_02", scene: "sc01", speaker: "queen", line: "魔镜啊谁最美？", src: "../audio/c2.mp3", duration: 3.2 },
    { id: "cue_03", scene: "sc01", speaker: "huntsman", line: "遵命陛下。", src: "../audio/c3.mp3", duration: 2.6 },
  ],
};
const castStages = {
  cast: {
    queen: { name: "Queen", headKind: "royal_hood", outfit: "robe", colors: { top: "#3B1954", bottom: "#191129", accent: "#D4AF37" } },
    huntsman: { name: "Hunter", headKind: "bearded_ranger", outfit: "tunic", colors: { top: "#274B35", bottom: "#3D2B1F", accent: "#7A4E2D" } },
  },
  stages: { grand_hall: { preset: "grand_hall", atmosphere: "none" } },
};
const splitVisual = {
  pause_before_cues: { cue_01: 1.8 },
  tail_hold_sec: 2.0,
  visual_timeline: [
    // Silent lead-in + J-cut into cue_01 (cuts 1.2s into cue_01!)
    { cut_at: { cue: "cue_01", at: 0.35 }, stage_id: "grand_hall", size: "EWS", type: "broll", cam: "tilt_down", actors: [] },
    // Long take spanning rest of cue_01 AND first 65% of cue_02 (L-cut away before cue_02 ends!)
    {
      cut_at: { cue: "cue_02", at: 0.65 },
      stage_id: "grand_hall",
      fg_occluder: "hall_pillar",
      size: "MS",
      type: "dialogue",
      cam: "track",
      actors: [{
        cast_id: "queen",
        x: 460,
        toX: 540,
        acting_beats: [
          { at: 0.0, action: "walk", expr: "cold", gaze: "right" },
          { at: 1.8, action: "command", expr: "furious", gaze: "right", prop: "heart_box" },
        ],
      }],
    },
    // L-Cut listener reaction shot starting WHILE Queen is still speaking cue_02, running through cue_03!
    {
      cut_at: { cue: "cue_03", at: "end", offset: 0.4 },
      stage_id: "grand_hall",
      size: "CU",
      type: "reaction",
      cam: "locked",
      actors: [{
        cast_id: "huntsman",
        x: 640,
        acting_beats: [
          { at: 0.0, action: "idle", expr: "shock", gaze: "left" },
          { at: 1.4, action: "bow", expr: "solemn", gaze: "down" },
        ],
      }],
    },
    // Closing atmospheric pull-back
    { cut_at: "film_end", stage_id: "grand_hall", size: "EWS", type: "broll", cam: "pull_back", actors: [] },
  ],
};

const plan = compileVisualChoreographyToDirectorPlan(mockSpine, splitVisual, castStages);
assert.equal(plan.compiled_from, "cinevec.split-edit-v27");
assert.equal(plan.shots.length, 4);
assert.equal(plan.shots[0].start, 0);
assert.equal(plan.shots[3].end, plan.total_duration_sec);
const fid = gateDualTrackFidelity(mockSpine, plan, []);
assert.equal(fid.passed, true, `Expected DualTrack pass, got: ${fid.violations.join("; ")}`);
assert.equal(fid.metrics.intraShotActingShots, 2);
assert.equal(fid.metrics.propShots, 1);
assert.ok(fid.metrics.splitEditCuts >= 2, `Expected >=2 split-edit cuts, got ${fid.metrics.splitEditCuts}`);

// 5. v27.1 Zero-Slip Locomotion (no ice-skating during standing beats!) + Unoccluded Cradled Baby
const multiBeatWalker = {
  x: 360,
  toX: 810,
  y: 580,
  acting_beats: [
    { at: 0.0, action: "walk" },
    { at: 3.0, action: "wave" },
    { at: 5.0, action: "wish_clasp" },
  ],
};
const lMidWalk = computeActorLocomotion(multiBeatWalker, 1.5, 7.0);
const lAtStop = computeActorLocomotion(multiBeatWalker, 3.0, 7.0);
const lWhileWaving = computeActorLocomotion(multiBeatWalker, 5.5, 7.0);
assert.ok(Math.abs(lMidWalk.x - 585) < 1, `Expected linear midpoint x=585 during walk beat, got ${lMidWalk.x}`);
assert.equal(lAtStop.x, 810, "Actor should finish walking at end of walk beat");
assert.equal(lWhileWaving.x, 810, "Actor must NOT slide while standing/waving!");
assert.equal(lWhileWaving.velX, 0, "Standing beat must have 0 horizontal velocity!");

const babySvg = renderHighCraftActorSvg({
  x: 560, y: 582, scale: 1.06, view: "three_quarter", facing: 1, action: "cradle", prop: "baby_bundle",
  spec: { name: "BirthQueen", headKind: "long_flowing", outfit: "bell_gown", colors: { top: "#E6C2B3", bottom: "#F5EFE6", accent: "#D89A82" } },
});
assert.ok(babySvg.includes("_baby_bundle") && babySvg.includes("#a81c2e"), "High-contrast royal cradled baby must render");

console.log(`[PASS] v27 Split-Edit NLE, Eye-Lead Acting, Zero-Slip Locomotion, Cradled Baby & Multiplane Occluders verified (splitCuts=${fid.metrics.splitEditCuts}, actingShots=${fid.metrics.intraShotActingShots}).`);
