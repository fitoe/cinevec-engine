import assert from "node:assert/strict";
import { runDeterministicFactCheck } from "../src/fact-check-engine.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { resolveRoleModel } from "../src/studio-model-tiers.mjs";

// 1. FACT-NO-ZOOM-PINGPONG rejects 3+ consecutive same-plate/same-view zoom cuts
const pingPongPlan = {
  project: "v31.1-pingpong-test",
  cast: {
    queen: { headKind: "long_flowing", hairColor: "#47291A" },
  },
  shots: [
    { id: "sh01", scene: "sc01", stage_id: "win", stage_plate: "win", grammar: "ESTABLISHING_WIDE", size: "WS", start: 0, end: 3, actors: [{ cast_id: "queen", x: 540, y: 578, view: "three_quarter", facing: 1, action: "sit_sew" }] },
    { id: "sh02", scene: "sc01", stage_id: "win", stage_plate: "win", grammar: "PORTRAIT_CU", size: "MCU", start: 3, end: 6, actors: [{ cast_id: "queen", x: 540, y: 578, view: "three_quarter", facing: 1, action: "sit_sew" }] },
    { id: "sh03", scene: "sc01", stage_id: "win", stage_plate: "win", grammar: "ESTABLISHING_WIDE", size: "WS", start: 6, end: 9, actors: [{ cast_id: "queen", x: 540, y: 578, view: "three_quarter", facing: 1, action: "sit_sew" }] },
    { id: "sh04", scene: "sc01", stage_id: "win", stage_plate: "win", grammar: "EYES_ECU", size: "ECU", start: 9, end: 12, actors: [{ cast_id: "queen", x: 540, y: 578, view: "three_quarter", facing: 1, action: "sit_sew" }] },
  ],
  audio_tracks: { voices: [] },
};
const ppCheck = runDeterministicFactCheck(pingPongPlan);
assert.equal(ppCheck.passed, false, "Expected FACT-NO-ZOOM-PINGPONG to reject 3 consecutive same-angle zoom cuts");
assert.ok(ppCheck.violations.some((v) => v.includes("FACT-NO-ZOOM-PINGPONG")), "Expected FACT-NO-ZOOM-PINGPONG violation");

// 2. Multi-angle coverage passes cleanly
const multiAnglePlan = {
  project: "v31.1-multiangle-test",
  cast: { queen: { headKind: "long_flowing", hairColor: "#47291A" } },
  shots: [
    { id: "sh01", scene: "sc01", stage_id: "win_front", stage_plate: "win_front", grammar: "ESTABLISHING_WIDE", size: "WS", start: 0, end: 5.0, actors: [{ cast_id: "queen", x: 540, y: 578, view: "three_quarter", facing: 1, action: "sit_sew" }] },
    { id: "sh02", scene: "sc01", stage_id: "win_front", stage_plate: "win_front", grammar: "INSERT_ECU", size: "ECU", svg: "shots/needle.svg", start: 5.0, end: 5.7, actors: [] },
    { id: "sh03", scene: "sc01", stage_id: "win_side", stage_plate: "win_side", grammar: "PORTRAIT_CU", size: "CU", start: 5.7, end: 9.0, actors: [{ cast_id: "queen", x: 640, y: 578, view: "side", facing: -1, action: "sit_wish" }] },
  ],
  audio_tracks: { voices: [] },
};
const maCheck = runDeterministicFactCheck(multiAnglePlan);
assert.equal(maCheck.passed, true, `Multi-angle coverage should pass, got: ${maCheck.violations.join("; ")}`);
assert.equal(maCheck.metrics.zoomPingPongCount, 0);

// 3. FACT-SCENE-BEAT-SYNC catches voice cue from sc02 drifting onto sc03 shot
const driftSpine = {
  cues: [
    { id: "cue_01", scene: "sc02", line: "魔镜，魔镜，全国谁最美？", duration: 4.0 },
  ],
};
const driftPlan = {
  project: "v31.1-drift-test",
  cast: { queen: { headKind: "long_flowing", hairColor: "#47291A" } },
  shots: [
    { id: "sh01", scene: "sc03", stage_id: "forest", grammar: "ESTABLISHING_WIDE", size: "WS", start: 0, end: 5.0, actors: [] },
  ],
  audio_tracks: { voices: [{ id: "cue_01", start: 0.5, duration: 4.0, line: "魔镜，魔镜，全国谁最美？" }] },
};
const driftCheck = runDeterministicFactCheck(driftPlan, driftSpine);
assert.equal(driftCheck.passed, false, "Expected FACT-SCENE-BEAT-SYNC to reject sc02 voice drifting onto sc03 shot");
assert.ok(driftCheck.violations.some((v) => v.includes("FACT-SCENE-BEAT-SYNC")));

// 4. Dual-track compiler supports crisp 0.6s impact cuts (floor = 0.55s)
const fastSpine = {
  project: "v31.1-fastcut",
  title: "Fast Cut Test",
  verbatim_hash: "abc123",
  cues: [{ id: "cue_01", scene: "sc01", speaker: "narrator", line: "一针刺破手指。", src: "", duration: 4.0 }],
};
const fastVis = {
  visual_timeline: [
    { scene: "sc01", stage_id: "win", dur: 2.0, grammar: "ESTABLISHING_WIDE", size: "WS", actors: [] },
    { scene: "sc01", stage_id: "win", dur: 0.65, grammar: "INSERT_ECU", size: "ECU", svg: "shots/prick.svg", actors: [] },
    { scene: "sc01", stage_id: "win", cut_at: "film_end", grammar: "ESTABLISHING_WIDE", size: "WS", actors: [] },
  ],
};
const compiled = compileVisualChoreographyToDirectorPlan(fastSpine, fastVis, { cast: {}, stages: { win: { interior: true } } });
const impactDur = Math.round((compiled.shots[1].end - compiled.shots[1].start) * 100) / 100;
assert.equal(impactDur, 0.65, `Expected 0.65s impact cut to be preserved, got ${impactDur}s`);

// 5. Selectable artQuality tier: high (default Neon Medium) vs standard (Helium economy opt-in)
assert.equal(resolveRoleModel("stage_artist").model, "Gemini Neon (Medium)");
assert.equal(resolveRoleModel("stage_artist", { artQuality: "standard" }).model, "Gemini Helium (Medium)");
assert.equal(resolveRoleModel("prop_artist", { env: { CINEVEC_ART_QUALITY: "standard" } }).model, "Gemini Helium (Medium)");

console.log("[PASS] v31.1 director coverage, scene-beat sync, impact-cut & artQuality tier invariants (5/5)");
