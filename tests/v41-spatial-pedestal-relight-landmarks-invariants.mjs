import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzePoseSvgLandmarks } from "../src/pose-landmarks.mjs";
import { renderLockedMonumentPedestalSvg, relightVectorStageDayToNight, relightVectorStageNightToDusk } from "../src/pedestal-and-relight.mjs";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { runSpatialAlignmentGate } from "../src/spatial-alignment-gate.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseInt(String(CINEVEC_ENGINE_VERSION).split(".")[0], 10) >= 41, `Engine version must be >= 41.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 1. Deterministic CV Auto-Landmark & Stateful Prop Socket Extractor (`analyzePoseSvgLandmarks`)
{
  const syntheticPoseSvg = `<g data-traced-pose="prince_test">
    <!-- Crown & Head (-240..-195) -->
    <path d="M-18,-240L18,-240L16,-195L-16,-195Z" fill="#e6b83e"/>
    <!-- Left & Right Native Royal-Blue Sapphire Eyes -->
    <path d="M-10,-216L-6,-216L-6,-212L-10,-212Z" fill="#1d63dc"/>
    <path d="M4,-216L8,-216L8,-212L4,-212Z" fill="#1d63dc"/>
    <!-- Torso & Waist (-195..-80) -->
    <path d="M-28,-195L28,-195L30,-80L-30,-80Z" fill="#d9a530"/>
    <!-- Sword-Hilt Crimson Ruby (-142..-134) -->
    <path d="M4,-142L10,-138L7,-132L1,-138Z" fill="#d81832"/>
    <!-- 3/4 Stance Left Boot (-9px) & Right Boot (0px) -->
    <path d="M-22,-80L-8,-80L-8,-8L-24,-8Z" fill="#c89624"/>
    <path d="M8,-80L22,-80L24,0L8,0Z" fill="#c89624"/>
  </g>`;

  const lm = analyzePoseSvgLandmarks(syntheticPoseSvg);
  assert.ok(lm, "Must extract landmarks from pure-vector pose SVG");
  assert.equal(lm.hasNativeSapphireEyes, true, "Must detect native blue sapphire eye paths");
  assert.equal(lm.tearAnchors.length, 2, "Must derive exact left & right bottom-eyelid tear anchors");
  assert.ok(Math.abs(lm.tearAnchors[0][0] - (-8)) <= 0.5 && Math.abs(lm.tearAnchors[0][1] - (-211.3)) <= 0.5, `Unexpected left tear anchor: ${lm.tearAnchors[0]}`);
  assert.ok(lm.rubySocket && lm.rubySocket.pathsD.length === 1, "Must isolate exact sword-hilt crimson ruby path");
  assert.ok(lm.soleSinkPx >= 3.5 && lm.soleSinkPx <= 5.0, `Expected 3/4-stance dual-boot soleSinkPx ~4.0, got ${lm.soleSinkPx}`);

  // Verify camera-elevation pose routing & exact-geometry empty ruby socket (`hasSwordRuby: false`)
  const lowSvg = renderHighCraftActorSvg({
    x: 640,
    y: 590,
    scale: 1.35,
    cameraAngle: "low_angle",
    weeping: true,
    expr: "tearful",
    spec: {
      rigType: "statue",
      weeping: true,
      hasSwordRuby: false,
      poseSvgs: {
        default: `<use href="#pose_eye"/>`,
        low_angle: `<use href="#pose_low"/>`,
      },
      poseLandmarks: {
        default: lm,
        low_angle: lm,
      },
    },
  });
  assert.ok(lowSvg.includes("#pose_low") && !lowSvg.includes("#pose_eye"), "low_angle camera must route automatically to poseSvgs.low_angle");
  assert.ok(lowSvg.includes("data-empty-socket=\"sword_ruby\"") && lowSvg.includes("M4,-142L10,-138L7,-132L1,-138Z"), "hasSwordRuby:false must mask exact ruby Bezier geometry");
  assert.ok(!lowSvg.includes("fill=\"#1d63dc\""), "hasNativeSapphireEyes:true must never double-paint redundant blue eye circles");
}

// 2. Unified 3-Elevation Vector Monument Pedestal & Deterministic Day<->Night Vector Stage Relighter
{
  const eyePed = renderLockedMonumentPedestalSvg("eye_level", { isNight: false, footY: 518 });
  const highPed = renderLockedMonumentPedestalSvg("high_angle", { isNight: false, footY: 540 });
  const lowPed = renderLockedMonumentPedestalSvg("low_angle", { isNight: true, footY: 594 });

  assert.equal(eyePed.frontCorniceOccluderSvg, "", "eye_level pedestal exposes top surface without cornice boot occluder");
  assert.equal(highPed.frontCorniceOccluderSvg, "", "high_angle terrace exposes broad top slab");
  assert.ok(lowPed.frontCorniceOccluderSvg.includes("data-layer=\"foreground\""), "low_angle pedestal must emit Z+1 foreground cornice boot occluder");

  const duskStage = `<svg viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#e89c72"/><g transform="translate(640,360)"><path d="M-640,-360L640,-360L640,-40L-640,-40Z" fill="#f4b284"/><path d="M120,-180L180,-290L240,-180L240,180L120,180Z" fill="#d9b38c"/></g></svg>`;
  const nightStage = relightVectorStageDayToNight(duskStage);
  assert.ok(nightStage.includes("M120,-180L180,-290L240,-180L240,180L120,180Z"), "Day-to-Night relighting must preserve 100.00% identical building Bezier geometry");
  assert.ok(nightStage.includes("v41_night_sky_celestial"), "Day-to-Night relighting must inject moon & starlight");

  const backToDusk = relightVectorStageNightToDusk(nightStage);
  assert.ok(!backToDusk.includes("#0d1b38"), "Night-to-Dusk relighting must convert deep zenith night blue into warm dusk sky");
}

// 3. Physical Co-Star Scale Lock (`physicalScaleRatioTo`) & 7th Hard Gate `L4-SPATIAL-ALIGNMENT`
{
  const spine = {
    project: "v41-spatial",
    title: "Spatial Lock",
    verbatim_hash: "sp41",
    cues: [
      { id: "c1", scene: "sc01", speaker: "narrator", line: "高柱上的雕像与小燕子。", src: "../audio/c1.mp3", duration: 2.0 },
      { id: "c2", scene: "sc01", speaker: "narrator", line: "仰望夜空。", src: "../audio/c2.mp3", duration: 2.0 },
    ],
  };
  const castStages = {
    cast: {
      prince: { name: "王子", rigType: "statue", tracedPoses: { default: "poses/p.svg" } }, // Intentionally missing `low_angle`!
      swallow: { name: "燕子", rigType: "flyer", physicalScaleRatioTo: { cast_id: "prince", ratio: 0.84 } },
    },
    stages: {
      plaza_wide: { has_pedestal: true, pedestal_elevation: "eye_level", ground_y: 520, actor_scale: 1.2 },
      plaza_upward: { has_pedestal: true, pedestal_elevation: "low_angle", ground_y: 590, actor_scale: 1.4 },
    },
  };
  const plan = compileVisualChoreographyToDirectorPlan(
    spine,
    {
      visual_timeline: [
        {
          scene: "sc01",
          stage_plate: "plaza_wide",
          cut_at: { cue: "c1", at: 1 },
          size: "WS",
          actors: [{ cast_id: "prince", scale: 1.2 }, { cast_id: "swallow", scale: 0.5 }], // Bad 0.5 scale gets auto-locked to 1.2 * 0.84 = 1.01!
        },
        {
          scene: "sc01",
          stage_plate: "plaza_upward",
          cut_at: "film_end",
          size: "MS",
          actors: [{ cast_id: "prince", scale: 1.4 }, { cast_id: "swallow", scale: 1.9 }], // Bad 1.9 scale gets auto-locked to 1.4 * 0.84 = 1.18!
        },
      ],
    },
    castStages
  );

  assert.equal(plan.shots[0].actors[1].scale, 1.01, "Physical scale ruler must lock swallow to 0.84 * 1.20 = 1.01");
  assert.equal(plan.shots[1].actors[1].scale, 1.18, "Physical scale ruler must lock swallow to 0.84 * 1.40 = 1.18");
  assert.equal(plan.shots[1].camera_angle, "low_angle", "pedestal_elevation:low_angle stage must auto-tag shot camera_angle:low_angle");

  const tmpProd = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v41-gate-"));
  try {
    const failRes = runSpatialAlignmentGate(tmpProd, plan);
    assert.equal(failRes.passed, false, "L4-SPATIAL-ALIGNMENT must reject low_angle shot when tracedPoses.low_angle is missing");
    assert.ok(failRes.violations.some((v) => v.includes("[SPATIAL-ELEVATION-POSE]")));

    plan.cast.prince.tracedPoses.low_angle = "poses/p_low.svg";
    const passRes = runSpatialAlignmentGate(tmpProd, plan);
    assert.equal(passRes.passed, true, `Expected L4-SPATIAL-ALIGNMENT pass once low_angle pose is provided, got: ${passRes.violations}`);
  } finally {
    fs.rmSync(tmpProd, { recursive: true, force: true });
  }
}

console.log("[PASS] v41.0 CV auto-landmarks, stateful exact-geometry ruby socket, unified 3-elevation pedestal, day-to-night relighter, physical scale lock & L4-SPATIAL-ALIGNMENT gate verified.");
