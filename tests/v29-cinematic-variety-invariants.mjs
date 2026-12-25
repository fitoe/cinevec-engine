import assert from "node:assert/strict";
import {
  SHOT_GRAMMAR_TEMPLATES,
  renderMirrorPovFrameSvg,
  renderEyesEcuSvg,
  renderSilhouetteBacklightOverlaySvg,
} from "../src/shot-grammar-engine.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";

console.log("=== Running v29 Cinematic Shot Variety (EYES_ECU, MIRROR_POV, SILHOUETTE_BACKLIGHT, 2-Shot Montage) Invariants ===");

// 1. All 8 shot grammars registered
assert.equal(SHOT_GRAMMAR_TEMPLATES.length, 8);
for (const g of ["EYES_ECU", "MIRROR_POV", "SILHOUETTE_BACKLIGHT"]) {
  assert.ok(SHOT_GRAMMAR_TEMPLATES.includes(g), `Missing v29 grammar ${g}`);
}

// 2. Render checks for MIRROR_POV, EYES_ECU, SILHOUETTE_BACKLIGHT
const mpov = renderMirrorPovFrameSvg("t1", "#18d49c");
assert.ok(mpov.includes("_mirror_pov_fg") && mpov.includes("#d4af37"), "MIRROR_POV must render gilded mirror bezel");
const eyes = renderEyesEcuSvg({ skin: "#F7E6E2", hairColor: "#171321", irisColor: "#2C5E3B" }, "furious", "center", "t2", "#2ef2a8");
assert.ok(eyes.includes("_eyes_ecu") && eyes.includes("#2ef2a8"), "EYES_ECU must render macro eyes with environmental reflection");
const eyesTear = renderEyesEcuSvg({ skin: "#FDF2EC", hairColor: "#14161F", irisColor: "#3B281E" }, "tearful", "left", "t3", "#7be6e0");
assert.ok(eyesTear.includes("#cdeeff"), "Tearful EYES_ECU must render visible macro teardrops");
const sil = renderSilhouetteBacklightOverlaySvg("enchanted_forest", "t4");
assert.ok(sil.includes("_sil_glow"), "SILHOUETTE_BACKLIGHT must render backlit rim glow");

// 3. 2-shot consecutive B-Roll opening montage is ALLOWED, while 3 consecutive B-Rolls are BLOCKED!
const basePlan = {
  project: "v29-montage",
  total_duration_sec: 20,
  canvas: { width: 1280, height: 720, full_bleed: true, corner_badges: false, subtitle_style: "borderless_shadow" },
  cast: { hero: { headKind: "classic_bob", outfit: "bell_gown", colors: { top: "#1E4388", bottom: "#E8B938" } } },
  shots: [
    { id: "sh01", scene: "sc01", stage_id: "castle", size: "EWS", type: "broll", cam: "crane_down", start: 0, end: 3.0, actors: [] },
    { id: "sh02", scene: "sc01", stage_id: "window", size: "EWS", type: "broll", cam: "pan_right", start: 3.0, end: 6.0, actors: [] },
    { id: "sh03", scene: "sc01", stage_id: "window", size: "MS", type: "action", cam: "locked", start: 6.0, end: 9.5, actors: [{ cast_id: "hero", x: 540, y: 580 }] },
    { id: "sh04", scene: "sc01", stage_id: "window", size: "CU", type: "reaction", cam: "dolly_in", start: 9.5, end: 13.0, actors: [{ cast_id: "hero", x: 640, y: 580 }] },
    { id: "sh05", scene: "sc01", stage_id: "window", size: "MCU", type: "dialogue", cam: "locked", start: 13.0, end: 16.5, actors: [{ cast_id: "hero", x: 540, y: 580 }] },
    { id: "sh06", scene: "sc01", stage_id: "window", size: "CU", type: "reaction", cam: "drift_right", start: 16.5, end: 20.0, actors: [{ cast_id: "hero", x: 640, y: 580 }] },
  ],
};
const pass2 = gateDirectorPlan(basePlan);
assert.equal(pass2.passed, true, `2-shot opening B-Roll montage must PASS, got: ${pass2.violations.join("; ")}`);

const fail3 = gateDirectorPlan({
  ...basePlan,
  shots: [
    ...basePlan.shots.slice(0, 2),
    { id: "sh03", scene: "sc01", stage_id: "hall", size: "EWS", type: "broll", cam: "tilt_up", start: 6.0, end: 9.5, actors: [] },
    ...basePlan.shots.slice(3),
  ],
});
assert.equal(fail3.passed, false, "3 consecutive B-Roll shots must still FAIL!");
assert.ok(fail3.violations.some((v) => v.includes("3+ consecutive empty/B-Roll")));

console.log("[PASS] v29 Cinematic Shot Variety (8 grammars, EYES_ECU, MIRROR_POV, SILHOUETTE_BACKLIGHT, 2-shot montage) verified.");
