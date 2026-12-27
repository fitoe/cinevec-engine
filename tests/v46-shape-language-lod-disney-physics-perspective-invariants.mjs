import assert from "node:assert/strict";
import { renderHighCraftActorSvg, evaluateIntraShotActing } from "../src/flat-vector-runtime.mjs";
import { renderOtsForegroundSilhouetteSvg } from "../src/shot-grammar-engine.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== Running v46 Pure-Vector Shape Language, Facial LOD, Chiaroscuro, Disney Physics & OTS Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 46, `Expected engine >= 46.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 1. Distinct Character Shape Language + Tapered Calligraphic Ink + 2-Tone Cel Chiaroscuro + Automatic Close-Up Facial LOD
const queenWide = renderHighCraftActorSvg({
  x: 420, y: 600, scale: 1.0, cameraZoom: 1.0, view: "three_quarter", facing: 1, action: "command",
  t: 0.4, expr: "angry", gaze: "right", grade: "crimson_rage", rimColor: "#ff6b81", lightDir: 1,
  spec: { name: "新王后", rigType: "humanoid", artStyle: "cel_anime", headKind: "queen", outfit: "robe", colors: { top: "#2B1644", bottom: "#5C1226", accent: "#E3BA54" } },
});
const queenCloseUp = renderHighCraftActorSvg({
  x: 420, y: 600, scale: 1.06, cameraZoom: 1.82, view: "three_quarter", facing: 1, action: "command",
  t: 0.4, expr: "angry", gaze: "right", grade: "crimson_rage", rimColor: "#ff6b81", lightDir: 1,
  spec: { name: "新王后", rigType: "humanoid", artStyle: "cel_anime", headKind: "queen", outfit: "robe", colors: { top: "#2B1644", bottom: "#5C1226", accent: "#E3BA54" } },
});
const rangerCloseUp = renderHighCraftActorSvg({
  x: 420, y: 600, scale: 1.06, cameraZoom: 1.65, view: "three_quarter", facing: 1, action: "draw_blade",
  t: 0.35, expr: "conflicted", gaze: "right", prop: "dagger", grade: "moonlit_teal", rimColor: "#7be6e0", lightDir: 1,
  spec: { name: "猎人", rigType: "humanoid", artStyle: "cel_anime", headKind: "huntsman", build: "stocky", outfit: "tunic", colors: { top: "#35523E", bottom: "#4A3729", accent: "#6E5A47" } },
});

assert.ok(queenWide.includes('data-tapered-ink="1"'), "cel_anime must render variable-width tapered calligraphic jaw contour");
assert.ok(queenWide.includes('data-cel-chiaroscuro="1"'), "Dramatic grade must render 2-tone cel chiaroscuro core shadow");
assert.ok(!queenWide.includes('data-facial-lod="closeup"'), "Wide shot (zoom 1.0x) must stay at clean wide facial LOD");
assert.ok(queenCloseUp.includes('data-facial-lod="closeup"') && queenCloseUp.includes('data-eye-lod="1"'), "Close-Up (zoom*scale >= 1.42) must auto-activate Close-Up Facial & Iris LOD");
assert.ok(rangerCloseUp.includes("L -13,34"), "Huntsman archetype must render chiseled square jawline distinct from oval female face");

// 2. Disney 12-Principle Nonlinear Action Curve (Anticipation Dip -> Fast Snap -> Overshoot Settle) + Conflict Wrist Tremor
const beats = [
  { at: 0.0, action: "idle", expr: "cold", gaze: "right", headTilt: 0 },
  { at: 1.0, action: "command", expr: "angry", gaze: "right", headTilt: 10, blend: 0.40 },
];
const atStart = evaluateIntraShotActing(beats, 1.00, "three_quarter", 0, { action: "idle" });
const atAnticipation = evaluateIntraShotActing(beats, 1.03, "three_quarter", 0, { action: "idle" });
const atOvershoot = evaluateIntraShotActing(beats, 1.30, "three_quarter", 0, { action: "idle" });
const atSettled = evaluateIntraShotActing(beats, 1.40, "three_quarter", 0, { action: "idle" });

assert.ok(atAnticipation.headOffset < atStart.headOffset, `Expected Disney anticipation counter-dip (< ${atStart.headOffset}), got ${atAnticipation.headOffset}`);
assert.ok(atOvershoot.headOffset > atSettled.headOffset, `Expected Disney dynamic overshoot (> ${atSettled.headOffset}), got ${atOvershoot.headOffset}`);

const rangerTremorA = renderHighCraftActorSvg({
  x: 420, y: 600, scale: 1.06, view: "three_quarter", facing: 1, action: "draw_blade",
  t: 0.10, expr: "conflicted", prop: "dagger",
  spec: { name: "猎人", rigType: "humanoid", artStyle: "cel_anime", headKind: "huntsman", outfit: "tunic" },
});
const rangerTremorB = renderHighCraftActorSvg({
  x: 420, y: 600, scale: 1.06, view: "three_quarter", facing: 1, action: "draw_blade",
  t: 0.17, expr: "conflicted", prop: "dagger",
  spec: { name: "猎人", rigType: "humanoid", artStyle: "cel_anime", headKind: "huntsman", outfit: "tunic" },
});
assert.notEqual(rangerTremorA, rangerTremorB, "Conflicted blade-hold must exhibit subtle 24fps wrist tension micro-tremor");

// 3. Sculpted Archetype & Magic-Mirror Backlit OTS Foreground Rigs (no misplaced statue sword on Magic Mirror!)
const mirrorOts = renderOtsForegroundSilhouetteSvg(
  { name: "魔镜", rigType: "statue", entityKind: "magic_mirror" },
  "right",
  "sh18"
);
const queenOts = renderOtsForegroundSilhouetteSvg(
  { name: "新王后", rigType: "humanoid", headKind: "queen", colors: { topShadow: "#1b0d2e", accent: "#c89eff" } },
  "left",
  "sh22"
);
assert.ok(mirrorOts.includes("sh18_ots_mframe") && mirrorOts.includes("#2ef2a8"), "Magic Mirror OTS must render Baroque mirror frame & emerald rim");
assert.ok(!mirrorOts.includes("#8f0b24"), "Magic Mirror OTS must NOT render statue sword ruby");
assert.ok(queenOts.includes("L 138,82"), "Evil Queen OTS must render backlit royal crown spikes & high Gothic collar");

console.log("ALL v46 Shape Language, Facial LOD, Chiaroscuro, Disney Physics & OTS Invariants PASSED!");
