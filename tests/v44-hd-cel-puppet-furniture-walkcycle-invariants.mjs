import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { packHdCelStageSvg, packHdCelPoseSvg } from "../src/hd-cel-bridge.mjs";
import { analyzePoseSvgLandmarks } from "../src/pose-landmarks.mjs";
import { renderTracedPoseActorSvg } from "../src/flat-vector-runtime.mjs";
import { runDeterministicFactCheck } from "../src/fact-check-engine.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== @cinevec/engine v44.0 Lossless HD-Cel, Decoupled Furniture, Head-Skin Landmark & Walk-Cycle Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 44, `Expected engine >= 44.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 1. Lossless HD-Cel Pose Extractor & Upper-Head Skin Landmark Solver (immune to background props / dark hair / robes!)
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v44-hdcel-"));
  try {
    const posePng = path.join(tmpDir, "queen_pose.png");
    // Synthesize a `#00FF00` chroma-key queen with dark hair, warm fair face skin at y=80..155, dark eyes at y=108, crimson lips at y=138, burgundy gown below
    const mk = spawnSync(
      "ffmpeg",
      [
        "-v", "error", "-y", "-f", "lavfi",
        "-i",
        "color=c=0x00ff00:s=480x640:d=1," +
        "drawbox=x=150:y=160:w=180:h=420:c=0x6e1826@1:t=fill," +
        "drawbox=x=185:y=60:w=110:h=105:c=0x221614@1:t=fill," +
        "drawbox=x=205:y=82:w=74:h=74:c=0xf2cdb4@1:t=fill," +
        "drawbox=x=218:y=108:w=12:h=5:c=0x1c1210@1:t=fill," +
        "drawbox=x=252:y=108:w=12:h=5:c=0x1c1210@1:t=fill," +
        "drawbox=x=232:y=131:w=20:h=6:c=0xc43042@1:t=fill",
        "-frames:v", "1",
        posePng,
      ],
      { encoding: "utf8", timeout: 15000 }
    );
    assert.equal(mk.status, 0, `Synthetic queen PNG failed: ${mk.stderr}`);

    const packed = packHdCelPoseSvg(posePng, path.join(tmpDir, "queen_pose.svg"), { id: "queen_pose", targetHeight: 248 });
    assert.ok(packed.svg.includes("data-hd-cel=\"1\"") && packed.svg.includes("data:image/png;base64,"), "HD-Cel pose must emit lossless base64 PNG inside SVG");
    const lm = analyzePoseSvgLandmarks(packed.svg);
    assert.ok(lm && Array.isArray(lm.autoVisemeAnchor), "analyzePoseSvgLandmarks must read embedded sub-pixel landmarks");
    const [vx, vy] = lm.autoVisemeAnchor;
    // Character spans y=60..580 (`fgH=520`, scaled to `248`). Lips at `y=141` => `(141-60)/520*248 - 248 = -209.4`
    assert.ok(Math.abs(vx) <= 12, `Expected mouth X centered on face (|vx|<=12), got vx=${vx}`);
    assert.ok(vy >= -220 && vy <= -202, `Expected mouth Y accurately on lower face [-220..-202], got vy=${vy}`);

    const stPng = path.join(tmpDir, "stage.png");
    spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x334455:s=640x360:d=1", "-frames:v", "1", stPng]);
    const stPacked = packHdCelStageSvg(stPng, path.join(tmpDir, "stage.svg"), { id: "test_stage" });
    assert.ok(stPacked.svg.includes("transform=\"translate(640,360)\"") && stPacked.svg.includes("data-hd-cel=\"1\""), "HD-Cel stage must wrap in pooled translate(640,360) group");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 2. Decoupled Static Chair (`seat_static` has 0 rotation & 1.000 breath scale!) + Distance-Driven Walk Cycle (`walk_0` / `walk_1`)
{
  const spec = {
    rigType: "humanoid",
    seatOffset: [-16, 2, 1.05],
    poseSvgs: {
      seat_static: `<g id="chair_static"><rect x="-30" y="-120" width="60" height="120" fill="#5a3820"/></g>`,
      sit_sew: `<g id="queen_body"><circle cx="0" cy="-190" r="18" fill="#f2cdb4"/></g>`,
      walk_0: `<g id="stride_right"/>`,
      walk_1: `<g id="stride_left"/>`,
      idle: `<g id="stride_pass"/>`,
    },
  };
  const seatedA = renderTracedPoseActorSvg({ x: 480, y: 580, t: 0.2, action: "sit_sew", speechLevel: 0.6, spec });
  const seatedB = renderTracedPoseActorSvg({ x: 480, y: 580, t: 0.9, action: "sit_sew", speechLevel: 0.8, spec });
  assert.ok(seatedA.includes("data-static-furniture=\"seat\"") && seatedA.includes("chair_static"), "Seated actor must render decoupled static seat layer");
  assert.ok(seatedA.includes("rotate(0.00)") && seatedB.includes("rotate(0.00)"), "Seated actor + chair must have 0.00deg rotation (zero rocking chair bug!)");

  // Walking across x=340 -> x=365 -> x=390 must cycle through distinct walk frames (`stride_right` / `stride_pass` / `stride_left`)
  const walkFrames = [340, 364, 388, 412].map((wx) =>
    renderTracedPoseActorSvg({ x: wx, y: 590, t: 0.5, action: "walk", spec })
  );
  const hasRight = walkFrames.some((f) => f.includes("stride_right"));
  const hasLeft = walkFrames.some((f) => f.includes("stride_left"));
  assert.ok(hasRight && hasLeft, "Distance-locked walk cycle must alternate between walk_0 and walk_1 stride frames");
}

// 3. `FACT-NO-STATIC-SLIDE` Hard Gate blocks single static standing pose from ice-skating 500px across screen
{
  const badSlidePlan = {
    cast: {
      snow_white: {
        rigType: "humanoid",
        tracedPoses: { default: "poses/sw_idle.svg", walk: "poses/sw_idle.svg" },
      },
    },
    stages: { gallery: { ground_y: 598 } },
    shots: [
      {
        id: "sh01",
        scene: "sc01",
        start: 0,
        end: 5,
        stage_id: "gallery",
        actors: [{ cast_id: "snow_white", x: 340, toX: 840, y: 598, action: "walk" }],
      },
    ],
  };
  const badRes = runDeterministicFactCheck(badSlidePlan);
  assert.ok(
    badRes.violations.some((v) => v.includes("[FACT-NO-STATIC-SLIDE]")),
    `Expected FACT-NO-STATIC-SLIDE violation on static-pose 500px slide, got: ${JSON.stringify(badRes.violations)}`
  );

  // Adding `walk_0` & `walk_1` clears the violation!
  badSlidePlan.cast.snow_white.tracedPoses.walk_0 = "poses/sw_walk_0.svg";
  badSlidePlan.cast.snow_white.tracedPoses.walk_1 = "poses/sw_walk_1.svg";
  const goodRes = runDeterministicFactCheck(badSlidePlan);
  assert.ok(
    !goodRes.violations.some((v) => v.includes("[FACT-NO-STATIC-SLIDE]")),
    `Multi-frame walk_0/walk_1 must pass FACT-NO-STATIC-SLIDE, got: ${JSON.stringify(goodRes.violations)}`
  );
}

console.log("ALL v44.0 LOSSLESS HD-CEL, DECOUPLED CHAIR, FACE LANDMARK & WALK-CYCLE INVARIANTS PASSED!");
