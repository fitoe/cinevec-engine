import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { runFactCheckOnDir } from "../src/fact-check-engine.mjs";
import { runTemporalMotionGate } from "../src/temporal-motion-gate.mjs";
import { splitStageForegroundSvg } from "../src/living-svg-layers.mjs";

console.log("=== Running v45 100% Pure-Vector Cel Rigs, 4-Plane Multiplane & Zero-Bitmap Invariants ===");

// 1. Humanoid cel_anime rig renders 100% pure-vector articulated joints, viseme-open tags, secondary hair/cape & motionless chair
const queenSeatedT0 = renderHighCraftActorSvg({
  x: 470, y: 580, scale: 1.02, view: "three_quarter", facing: 1, action: "sit_sew",
  t: 0.2, speechLevel: 0.72, expr: "gentle", gaze: "down", prop: "embroidery",
  spec: {
    name: "生母王后", rigType: "humanoid", artStyle: "cel_anime",
    headKind: "mother", outfit: "bell_gown", seatStyle: "royal_chair",
    colors: { top: "#8E1D2C", bottom: "#FDF9F3", accent: "#D9B359", hair: "#4A2C1B" },
  },
});
assert.ok(!/<image\b|data:image\//i.test(queenSeatedT0), "Humanoid rig must be 100% pure vector (zero <image>/data:image)");
assert.ok(queenSeatedT0.includes('data-viseme-open="1"'), "Active speechLevel must emit pure-vector open viseme mouth");
assert.ok(queenSeatedT0.includes("_seat_furniture"), "Seated royal_chair must render decoupled chair frame");

// 2. Pure-Vector Magic Mirror statue rig renders gilded floor mirror + 24fps 5-vowel emerald spirit mask
const mirrorSilent = renderHighCraftActorSvg({
  x: 875, y: 552, scale: 1.12, view: "front", facing: 1, action: "idle",
  t: 0.0, speechLevel: 0.0, expr: "solemn", gaze: "center",
  spec: { name: "魔镜", rigType: "statue", entityKind: "magic_mirror" },
});
const mirrorSpeaking = renderHighCraftActorSvg({
  x: 875, y: 552, scale: 1.12, view: "front", facing: 1, action: "talk",
  t: 0.35, speechLevel: 0.78, expr: "solemn", gaze: "left",
  spec: { name: "魔镜", rigType: "statue", entityKind: "magic_mirror" },
});
assert.ok(!/<image\b|data:image\//i.test(mirrorSpeaking), "Magic Mirror rig must be 100% pure vector");
assert.ok(mirrorSpeaking.includes('data-auto-viseme="1"') && mirrorSpeaking.includes('data-viseme-open="1"'), "Speaking Magic Mirror must render open emerald viseme");
assert.notEqual(mirrorSilent, mirrorSpeaking, "Magic Mirror spirit mask must animate gaze, mist & viseme across time/speech");

// 3. 4-Plane Pure-Vector Stage Splitting (<g data-layer="sky"> + Z=0 mid + <g data-layer="foreground" data-parallax="near">)
const sampleStage = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
  <g data-layer="sky"><rect width="1280" height="720" fill="#5b789c"/><g data-motion="fall"><circle cx="900" cy="120" r="3" fill="#fff"/></g></g>
  <g id="mid"><path d="M 0,540 L 1280,540 L 1280,720 L 0,720 Z" fill="#4f3220"/></g>
  <g data-layer="foreground" data-parallax="near"><rect x="0" y="0" width="48" height="720" fill="#24140b"/></g>
</svg>`;
const split = splitStageForegroundSvg(sampleStage, { autoParallax: true });
assert.ok(split.skySvg.includes("#5b789c"), "Sky plane must split into 0.62x deep parallax skySvg");
assert.ok(split.bgSvg.includes("#4f3220"), "Architectural floor must remain locked at Z=0 bgSvg");
assert.ok(split.parallaxForeSvg.includes("#24140b"), "Near-lens framing pillar must split into 1.32x parallaxForeSvg");

// 4. Hard Gates [FACT-NO-RASTER-BITMAP] and [MOTION-NO-RASTER-BITMAP] strictly block Base64 raster bitmaps!
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v45-pure-vec-"));
try {
  fs.mkdirSync(path.join(tmpDir, "stages"), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, "shots"), { recursive: true });
  fs.writeFileSync(
    path.join(tmpDir, "stages", "bad_bitmap_stage.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><image width="1280" height="720" href="data:image/jpeg;base64,/9j/4AAQ"/></svg>`,
    "utf8"
  );
  fs.writeFileSync(
    path.join(tmpDir, "04-director-plan.json"),
    JSON.stringify({
      project: "v45-bitmap-ban-test",
      cast: {},
      stages: { bad_bitmap_stage: { svg: "stages/bad_bitmap_stage.svg" } },
      audio_tracks: { voices: [] },
      shots: [{ id: "sh01", scene: "sc01", stage_id: "bad_bitmap_stage", start: 0, end: 2.0, cam: "dolly_in", actors: [] }],
    }),
    "utf8"
  );
  const factRes = runFactCheckOnDir(tmpDir);
  assert.equal(factRes.passed, false, "Fact-check must block embedded Base64 raster bitmap stage");
  assert.ok(factRes.violations.some((v) => v.includes("[FACT-NO-RASTER-BITMAP]")), "Must report [FACT-NO-RASTER-BITMAP]");

  const motionRes = runTemporalMotionGate(tmpDir);
  assert.equal(motionRes.passed, false, "Temporal motion gate must block rendered frames containing raster bitmaps");
  assert.ok(motionRes.violations.some((v) => v.includes("[MOTION-NO-RASTER-BITMAP]")), "Must report [MOTION-NO-RASTER-BITMAP]");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log("ALL v45 Pure-Vector Cel Rigs, 4-Plane Multiplane & Zero-Bitmap Invariants PASSED!");
