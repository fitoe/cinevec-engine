/**
 * CineVec Engine v16.0 — Platform-Agnostic Studio Hard Quality Gates Invariant Suite
 *
 * Verifies every fail-closed anti-laziness gate:
 *  1. Rejects 1-line scene stubs; passes rich dramatic scenes.
 *  2. Rejects PPT director plans (low B-Roll, low close-ups, static cams, corner badges, duplicate cuts); passes montage plans.
 *  3. Rejects crude 3-circle placeholder props & hard-edged solid glow halos; passes multi-path radial-gradient assets.
 *  4. Rejects <8/10 critic scores; passes cinema-grade 5-axis rubrics.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  gateSceneScript,
  gateDirectorPlan,
  gateVectorAssetSvg,
  gateRigAndCameraCompliance,
  gateVisualCriticScore,
} from "../src/studio-gates.ts";
import { evaluateSnappyCamera, evaluateFlatVectorPose, renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { STAGE_PRESETS, renderStagePresetSvg } from "../src/flat-stage-library.mjs";
import { assembleCinemaHtml, buildAssetReviewHtml } from "../bin/cinevec-studio.mjs";

// 1. Scene Script Gate
const lazyScene = gateSceneScript({
  scene_id: "sc01",
  title: "Stub",
  scene_goal: "Short",
  beats: [{ id: "b1", type: "dialogue" }],
});
assert.equal(lazyScene.passed, false, "Lazy 1-beat scene must be rejected");
assert.ok(lazyScene.violations.length >= 4);

const goodScene = gateSceneScript({
  scene_id: "sc01",
  title: "Winter Window",
  scene_goal: "Establish pure maternal wish against winter solitude.",
  conflict: "Harsh winter isolation versus fragile hope for a new life.",
  turn: "Crimson rose blooms in snow and transitions via match cut into spring.",
  beats: [
    { id: "b1", type: "establishing_broll" },
    { id: "b2", type: "master" },
    { id: "b3", type: "insert_ecu" },
    { id: "b4", type: "dialogue_mcu" },
  ],
});
assert.equal(goodScene.passed, true, `Valid scene rejected: ${goodScene.violations.join("; ")}`);

// 2. Director Plan Gate
const pptPlan = gateDirectorPlan({
  project: "lazy-ppt",
  total_duration_sec: 30,
  canvas: { full_bleed: true, corner_badges: true, subtitle_style: "boxed" },
  shots: [
    { id: "S1", start: 0, end: 5, size: "WS", type: "dialogue", cam: "static", scene: "a" },
    { id: "S2", start: 5, end: 10, size: "WS", type: "dialogue", cam: "static", scene: "a" },
    { id: "S3", start: 10, end: 15, size: "WS", type: "dialogue", cam: "static", scene: "a" },
  ],
});
assert.equal(pptPlan.passed, false, "PPT slideshow plan must be rejected");

const montagePlan = gateDirectorPlan({
  project: "cinema-montage",
  total_duration_sec: 24,
  canvas: { full_bleed: true, corner_badges: false, subtitle_style: "borderless_shadow" },
  shots: [
    { id: "S01", start: 0, end: 3.8, size: "EWS", type: "broll", cam: "crane_down", scene: "castle" },
    { id: "S02", start: 3.8, end: 8.0, size: "WS", type: "master", cam: "slow_push_in", scene: "window" },
    { id: "S03", start: 8.0, end: 11.2, size: "ECU", type: "insert", cam: "macro_drift", scene: "rose" },
    { id: "S04", start: 11.2, end: 15.8, size: "MCU", type: "dialogue", cam: "slow_push_in", scene: "mother" },
    { id: "S05", start: 15.8, end: 19.2, size: "BROLL", type: "montage", cam: "pan_right", scene: "petals" },
    { id: "S06", start: 19.2, end: 24.0, size: "OTS", type: "dialogue", cam: "dolly_in", scene: "mirror" },
  ],
});
assert.equal(montagePlan.passed, true, `Valid montage rejected: ${montagePlan.violations.join("; ")}`);

const rushedTrailerPlan = gateDirectorPlan({
  project: "rushed-trailer",
  total_duration_sec: 12,
  canvas: { full_bleed: true, corner_badges: false, subtitle_style: "borderless_shadow" },
  shots: [
    { id: "S01", start: 0, end: 2.0, size: "EWS", type: "broll", cam: "crane_down", scene: "a" },
    { id: "S02", start: 2.0, end: 4.0, size: "WS", type: "master", cam: "slow_push_in", scene: "a" },
    { id: "S03", start: 4.0, end: 6.0, size: "ECU", type: "insert", cam: "macro_drift", scene: "a" },
    { id: "S04", start: 6.0, end: 8.0, size: "MCU", type: "dialogue", cam: "slow_push_in", scene: "a" },
    { id: "S05", start: 8.0, end: 10.0, size: "BROLL", type: "montage", cam: "pan_right", scene: "b" },
    { id: "S06", start: 10.0, end: 12.0, size: "OTS", type: "dialogue", cam: "dolly_in", scene: "b" },
  ],
});
assert.equal(rushedTrailerPlan.passed, false, "Rushed 2.0s avg trailer pacing must be rejected");

// 3. Vector Asset Complexity & Soft Halo Gate
const crudeProp = gateVectorAssetSvg(
  `<svg><circle cx="0" cy="0" r="140" fill="#42e8ff" opacity="0.16"/><circle cx="0" cy="0" r="20" fill="#f00"/></svg>`,
  "prop_ecu",
  "crude_rose"
);
assert.equal(crudeProp.passed, false, "Crude circle prop with hard halo must be rejected");

const richProp = gateVectorAssetSvg(
  `<svg><defs><radialGradient id="g"><stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
   <circle cx="0" cy="0" r="140" fill="url(#g)"/><path d="M0,0 L1,1"/><path d="M0,0 L2,2"/><path d="M0,0 L3,3"/><path d="M0,0 L4,4"/><ellipse cx="1" cy="1" rx="2" ry="2"/></svg>`,
  "prop_ecu",
  "rich_rose"
);
assert.equal(richProp.passed, true, `Rich prop rejected: ${richProp.violations.join("; ")}`);

// 4. Independent VLM Critic Gate
assert.equal(
  gateVisualCriticScore({ composition: 9, art_detail: 6, motion: 8, camera: 9, style_cohesion: 8 }).passed,
  false,
  "Art detail < 8 must fail critic gate"
);
assert.equal(
  gateVisualCriticScore({ composition: 9, art_detail: 8, motion: 9, camera: 9, style_cohesion: 9 }).passed,
  true
);

// 4b. Rig & Mature Cinema Camera Compliance Gate + Runtime Safety Clamp + Empty-Actor Gate
assert.equal(gateRigAndCameraCompliance("<svg><rect/></svg>", "adhoc").passed, false);
assert.equal(
  gateRigAndCameraCompliance("evaluateFlatVectorPose('side','walk',t); evaluateSnappyCamera('snap_push',t,3);", "locked").passed,
  true
);
const camMid = evaluateSnappyCamera("snap_push", 1.0, 2.0);
assert.ok(camMid.scale > 1.03 && camMid.scale < 1.12, `Camera pace should be mature & restrained, got ${camMid.scale}`);
const poseSide = evaluateFlatVectorPose("side", "command", 0.5);
assert.ok(poseSide.lForearmDeg <= 0 && poseSide.rForearmDeg <= 0, "Runtime must clamp elbows forward-only");

const noActorsPlan = gateDirectorPlan({
  project: "ghost-town",
  total_duration_sec: 12,
  cast: { hero: { headKind: "short_hero" } },
  canvas: { full_bleed: true, corner_badges: false, subtitle_style: "borderless_shadow" },
  shots: [
    { id: "S1", start: 0, end: 2, size: "EWS", type: "broll", cam: "crane_down", scene: "a" },
    { id: "S2", start: 2, end: 4, size: "MCU", type: "dialogue", cam: "slow_push_in", scene: "a", actors: [] },
    { id: "S3", start: 4, end: 6, size: "CU", type: "reaction", cam: "soft_zoom", scene: "a", actors: [{ cast_id: "hero" }] },
    { id: "S4", start: 6, end: 8, size: "MS", type: "action", cam: "dolly_track", scene: "a", actors: [{ cast_id: "hero" }] },
    { id: "S5", start: 8, end: 10, size: "BROLL", type: "montage", cam: "pan_right", scene: "b" },
    { id: "S6", start: 10, end: 12, size: "OTS", type: "dialogue", cam: "dolly_in", scene: "b", actors: [{ cast_id: "hero" }] },
  ],
});
assert.equal(noActorsPlan.passed, false, "Narrative shot with missing actors[] must be rejected");

// 5. Multi-Genre High-Craft Actor & Phase 6 Deterministic Assembly Smoke Test (shared stages + audio + subtitles + atmosphere)
const baseColors = { skin: "#ffe4d4", skinShadow: "#e8bea8", top: "#2858a1", topShadow: "#1b3e75", bottom: "#24385c", bottomShadow: "#16233b", accent: "#d93244", accentShadow: "#9e1b2c", shoe: "#3d281a", shoeShadow: "#26180f" };
for (const [hk, outfit, acc] of [["ponytail", "suit", "glasses"], ["bun", "hanfu", "none"], ["short_hero", "spacesuit", "visor"]]) {
  const svg = renderHighCraftActorSvg({ x: 640, y: 600, view: "three_quarter", facing: "left", action: "proud_question", t: 0.4, speechLevel: 0.6, spec: { headKind: hk, outfit, accessory: acc, colors: baseColors } });
  assert.ok(svg.includes("<path") && svg.includes("#fffaf7") && !svg.includes("NaN"), `High-craft actor failed for ${hk}/${outfit}/${acc}`);
}
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-studio-test-"));
fs.mkdirSync(path.join(tmpDir, "stages"), { recursive: true });
fs.writeFileSync(path.join(tmpDir, "stages", "hall.svg"), `<rect width="1280" height="720" fill="#18122b"/>`);
fs.writeFileSync(
  path.join(tmpDir, "04-director-plan.json"),
  JSON.stringify({
    project: "smoke-montage",
    total_duration_sec: 4,
    cast: { hero: { headKind: "short_hero", outfit: "suit", accessory: "glasses", colors: baseColors } },
    audio_tracks: { bgm: { src: "bgm.mp3", volume: 0.3, duck_to: 0.15 }, voices: [{ id: "v1", src: "v1.mp3", start: 0.5, duration: 2.5, speaker_cast_id: "hero", line: "测试无框字幕" }] },
    shots: [
      { id: "S01", start: 0, end: 2, size: "EWS", type: "broll", cam: "crane_down", stage_id: "hall", atmosphere: "snow" },
      { id: "S02", start: 2, end: 4, size: "MCU", type: "dialogue", cam: "snap_push", stage_id: "hall", atmosphere: "fireflies", actors: [{ cast_id: "hero", x: 640, y: 600, view: "three_quarter", action: "talk" }] },
    ],
  })
);
const builtHtml = assembleCinemaHtml(tmpDir);
const builtCode = fs.readFileSync(builtHtml, "utf8");
assert.ok(builtCode.includes("smoke-montage") && builtCode.includes("renderHighCraftActorSvg") && builtCode.includes("测试无框字幕") && builtCode.includes("renderAtmosphere"));
fs.rmSync(tmpDir, { recursive: true, force: true });

// 6. All 8 High-Craft Parametric Stage Presets + Asset Review Gallery Smoke Test
for (const preset of STAGE_PRESETS) {
  const s = renderStagePresetSvg(preset, { uid: preset, mirrorSpeaking: true });
  assert.ok(s.includes("linearGradient") && s.includes("<path"), `Stage preset '${preset}' failed craft check`);
}
const revDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-rev-"));
fs.writeFileSync(path.join(revDir, "04-director-plan.json"), JSON.stringify({
  project: "rev-test", total_duration_sec: 4,
  cast: { hero: { headKind: "short_hero", outfit: "suit", colors: baseColors } },
  shots: [{ id: "S01", start: 0, end: 4, size: "WS", type: "master", cam: "slow_push_in", stage_preset: "grand_hall", actors: [{ cast_id: "hero", x: 500, y: 600 }] }],
}));
const revHtml = buildAssetReviewHtml(revDir);
assert.ok(fs.existsSync(revHtml) && fs.readFileSync(revHtml, "utf8").includes("导演素材审核台"));
fs.rmSync(revDir, { recursive: true, force: true });

console.log("[V16-STUDIO-GATES] PASSED ✅ (4 fail-closed anti-laziness gates + 8 stage presets + asset-review + deterministic assembly verified)");
