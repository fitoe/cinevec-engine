import assert from "node:assert/strict";
import { renderOtsForegroundSilhouetteSvg } from "../src/shot-grammar-engine.mjs";
import { computeActorEyeWorldPos, compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { runDeterministicFactCheck } from "../src/fact-check-engine.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 36, "Engine version must be >= 36.0.0");

// 1. Anatomical Eye-Line World Position & Automatic Rule-of-Thirds CU Headroom Solver
{
  const seamstressEye = computeActorEyeWorldPos(
    { x: 472, y: 668, scale: 0.95, action: "sit_sew" },
    { rigType: "humanoid" }
  );
  assert.ok(Math.abs(seamstressEye.y - 488.45) < 1, `Expected seated eyeY ~488.45, got ${seamstressEye.y}`);

  const spine = {
    project: "v36-cu",
    title: "V36 CU",
    verbatim_hash: "cu1",
    cues: [{ id: "cue_01", scene: "sc01", speaker: "seamstress", line: "孩子发烧了。", src: "../audio/c1.mp3", duration: 2.5 }],
  };
  const plan = compileVisualChoreographyToDirectorPlan(
    spine,
    {
      visual_timeline: [
        {
          scene: "sc01",
          stage_id: "attic",
          cut_at: "film_end",
          grammar: "PORTRAIT_CU",
          size: "CU",
          cam: "locked",
          // Intentionally bad cy=435 that previously sank her head down to screenY=455!
          cam_keyframes: { from: { cx: 498, cy: 435, scale: 1.80 }, to: { cx: 498, cy: 435, scale: 1.80 } },
          actors: [{ cast_id: "seamstress", x: 472, y: 668, scale: 0.95, action: "sit_sew" }],
        },
      ],
    },
    { cast: { seamstress: { name: "女裁缝", rigType: "humanoid" } }, stages: { attic: { interior: true, ground_y: 668 } } }
  );

  const solvedCy = plan.shots[0].cam_keyframes.from.cy;
  const screenEyeY = 360 + (seamstressEye.y - solvedCy) * 1.80;
  assert.ok(screenEyeY >= 260 && screenEyeY <= 335, `Expected Rule-of-Thirds screenEyeY 260..335, got ${screenEyeY}`);
}

// 2. Multi-Species OTS_REVERSE Foreground Silhouettes (`flyer` low-angle & `statue` high-angle with stateful ruby/prongs)
{
  const swallowOts = renderOtsForegroundSilhouetteSvg(
    { rigType: "flyer", species: "swallow", colors: { top: "#182b4d", accent: "#c84630" } },
    "left",
    "sh21"
  );
  assert.ok(swallowOts.includes("sh21_ots_wing") && swallowOts.includes("232,410"), "Flyer OTS must render upturned beak & wing feathers");

  const statueOtsWithRuby = renderOtsForegroundSilhouetteSvg(
    { rigType: "statue", hairHi: "#fff0a6", colors: { topShadow: "#a87616" } },
    "right",
    "sh11",
    { hasSwordRuby: true }
  );
  assert.ok(statueOtsWithRuby.includes("#8f0b24"), "Statue OTS with ruby must render foreground ruby pommel");

  const statueOtsPlucked = renderOtsForegroundSilhouetteSvg(
    { rigType: "statue", hairHi: "#fff0a6", colors: { topShadow: "#a87616" } },
    "right",
    "sh38",
    { hasSwordRuby: false }
  );
  assert.ok(!statueOtsPlucked.includes("#8f0b24") && statueOtsPlucked.includes("M -14,-56 L -20,-76"), "Plucked statue OTS must render open vacant prongs");
}

// 3. Waveform-Driven Listener Micro-Acting (`listenLevel`)
{
  const idleSwallow = renderHighCraftActorSvg({
    x: 600, y: 554, scale: 1.1, facing: 1, action: "perch", t: 0.5, listenLevel: 0,
    spec: { rigType: "flyer", species: "swallow" },
  });
  const listeningSwallow = renderHighCraftActorSvg({
    x: 600, y: 554, scale: 1.1, facing: 1, action: "perch", t: 0.5, listenLevel: 0.85,
    spec: { rigType: "flyer", species: "swallow" },
  });
  assert.notEqual(idleSwallow, listeningSwallow, "Listening flyer must tilt head dynamically to partner voice waveform");
}

// 4. Fact-Check Gates: FACT-CU-HEADROOM & FACT-DIALOGUE-COVERAGE
{
  const badShots = [];
  for (let i = 0; i < 26; i++) {
    badShots.push({
      id: `sh${String(i + 1).padStart(2, "0")}`,
      scene: "sc01",
      grammar: i === 0 ? "PORTRAIT_CU" : "TWO_SHOT_STAGING",
      size: i === 0 ? "CU" : "MS",
      type: "dialogue",
      cam: i % 2 === 0 ? "locked" : "pan_right",
      start: i * 3,
      end: (i + 1) * 3,
      ...(i === 0 ? { cam_keyframes: { from: { cx: 472, cy: 420, scale: 1.85 }, to: { cx: 472, cy: 420, scale: 1.85 } } } : {}),
      actors: i === 0
        ? [{ cast_id: "a", x: 472, y: 668, scale: 0.95, action: "sit" }]
        : [
            { cast_id: "a", x: 450, y: 560, facing: 1, action: "talk" },
            { cast_id: "b", x: 820, y: 560, facing: -1, action: "idle" },
          ],
    });
  }
  const voices = [];
  for (let i = 0; i < 10; i++) {
    voices.push({ id: `c${i}`, start: i * 3, duration: 2, speaker_cast_id: i % 2 === 0 ? "a" : "b", line: "对白" });
  }
  const fc = runDeterministicFactCheck({
    project: "v36-bad",
    cast: { a: { name: "A", rigType: "humanoid" }, b: { name: "B", rigType: "humanoid" } },
    audio_tracks: { voices },
    shots: badShots,
  });
  assert.equal(fc.passed, false);
  assert.ok(fc.violations.some((v) => v.includes("[FACT-CU-HEADROOM]")), "Must catch sunken CU headroom");
  assert.ok(fc.violations.some((v) => v.includes("[FACT-DIALOGUE-COVERAGE]")), "Must catch missing OTS_REVERSE in 25+ shot dialogue film");
}

console.log("[PASS] v36.0 Rule-of-Thirds CU headroom solver, multi-species OTS_REVERSE, listener micro-acting & dialogue coverage gates verified.");
