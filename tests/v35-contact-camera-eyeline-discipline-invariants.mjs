import assert from "node:assert/strict";
import { splitStageForegroundSvg } from "../src/living-svg-layers.mjs";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { runDeterministicFactCheck } from "../src/fact-check-engine.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 35, "Engine version must be >= 35.0.0");

// 1. True 3-Plane 2.5D Multiplane Splitting (sky vs Z=0 contact-foreground vs Z=+0.35 near-parallax foreground)
{
  const stageSvg = `<svg viewBox="0 0 1280 720">
    <defs><linearGradient id="g1"><stop offset="0%" stop-color="#abc"/></linearGradient></defs>
    <g id="sky_clouds" data-layer="sky"><ellipse cx="300" cy="120" rx="180" ry="30" fill="url(#g1)"/></g>
    <g id="room_chair"><rect x="440" y="500" width="60" height="100" fill="#532"/></g>
    <g id="contact_table" data-layer="foreground"><rect x="420" y="565" width="260" height="20" fill="url(#g1)"/></g>
    <g id="near_lamp" data-layer="foreground" data-parallax="near"><rect x="90" y="420" width="20" height="200" fill="url(#g1)"/></g>
  </svg>`;

  const res = splitStageForegroundSvg(stageSvg, "sh28");
  assert.ok(res.skySvg.includes("sky_clouds") && res.skySvg.includes("sky_sh28_g1"), "Sky layer must extract with scoped defs");
  assert.ok(res.bgSvg.includes("room_chair"), "Main architectural plane must keep chair at Z=0");
  assert.ok(!res.bgSvg.includes("sky_clouds") && !res.bgSvg.includes("contact_table") && !res.bgSvg.includes("near_lamp"));
  assert.ok(res.contactForeSvg.includes("contact_table") && res.contactForeSvg.includes("fg_sh28_g1"), "Contact foreground table locks to Z=0");
  assert.ok(res.parallaxForeSvg.includes("near_lamp") && res.parallaxForeSvg.includes("pfg_sh28_g1"), "Near lamp splits into parallax plane");
}

// 2. World-Space Directional Key-Light (`lightDir`) & Grounded Contact Shadows on Statue / Flyer / Humanoid
{
  const statueRightLight = renderHighCraftActorSvg({
    x: 640, y: 555, scale: 1.1, view: "three_quarter", facing: -1,
    rimColor: "#ffe599", lightDir: 1,
    spec: { rigType: "statue", hasPedestal: false },
  });
  // With facing=-1 and lightDir=+1 (screen right), localLight = -1 -> rim highlight must appear on local -X edge ("M -20,-224")!
  assert.ok(statueRightLight.includes("M -20,-224"), "Statue rim light must stay on world-right edge even when facing=-1");
  assert.ok(statueRightLight.includes('rx="36" ry="5.5"'), "Statue must render grounded marble contact occlusion shadow");

  const perchedSwallow = renderHighCraftActorSvg({
    x: 612, y: 554, scale: 1.1, facing: 1, action: "perch",
    rimColor: "#b5dcff", lightDir: 1,
    spec: { rigType: "flyer", species: "swallow" },
  });
  assert.ok(perchedSwallow.includes('rx="11.5" ry="2.6"'), "Perched flyer must render grounded talon contact shadow");
}

// 3. v35 Directing Gates: FACT-CAMERA-DISCIPLINE, FACT-EYELINE-AXIS, FACT-HERO-UNIQUENESS
{
  const badPlan = {
    project: "v35-bad",
    cast: {
      prince: { name: "王子", role: "金像", rigType: "statue", hasPedestal: false },
      swallow: { name: "燕子", role: "小鸟", rigType: "flyer", species: "swallow" },
    },
    audio_tracks: {
      voices: [{ id: "cue_01", start: 0, duration: 3, speaker_cast_id: "prince", line: "你好小燕子" }],
    },
    shots: [
      {
        id: "sh01", scene: "sc01", type: "dialogue", size: "MS", cam: "dolly_in", start: 0, end: 3,
        actors: [
          { cast_id: "swallow", x: 600, y: 554, facing: -1, view: "three_quarter", action: "perch" },
          { cast_id: "prince", x: 650, y: 555, facing: 1, view: "three_quarter", action: "idle" },
        ],
      },
      { id: "sh02", scene: "sc01", type: "broll", size: "ECU", svg: "shots/drop.svg", cam: "dolly_in", start: 3, end: 5, actors: [] },
      { id: "sh03", scene: "sc01", type: "dialogue", size: "MCU", cam: "dolly_in", start: 5, end: 8, actors: [{ cast_id: "prince", x: 640, y: 555, facing: -1, action: "idle" }] },
      { id: "sh04", scene: "sc01", type: "broll", size: "ECU", svg: "shots/drop.svg", cam: "dolly_in", start: 8, end: 10, actors: [] },
    ],
  };

  const fc = runDeterministicFactCheck(badPlan);
  assert.equal(fc.passed, false);
  assert.ok(fc.violations.some((v) => v.includes("[FACT-EYELINE-AXIS]")), "Must catch back-to-back conversational staging");
  assert.ok(fc.violations.some((v) => v.includes("[FACT-CAMERA-DISCIPLINE]")), "Must catch 4+ consecutive dolly_in zoom pushes");
  assert.ok(fc.violations.some((v) => v.includes("[FACT-HERO-UNIQUENESS]")), "Must catch duplicate hero SVG within same scene");
}

// 4. `key_light_side` compilation into shot `light_dir`
{
  const spine = {
    project: "v35-light",
    title: "V35 Light",
    verbatim_hash: "h1",
    cues: [{ id: "cue_01", scene: "sc01", speaker: "narrator", line: "月光照在广场。", src: "../audio/c1.mp3", duration: 2 }],
  };
  const plan = compileVisualChoreographyToDirectorPlan(
    spine,
    { visual_timeline: [{ scene: "sc01", stage_id: "attic", cut_at: "film_end", size: "WS", actors: [] }] },
    { cast: {}, stages: { attic: { interior: true, key_light_side: "right" } } }
  );
  assert.equal(plan.shots[0].light_dir, 1, "Stage key_light_side='right' must compile to shot.light_dir=1");
}

console.log("[PASS] v35.0 Z=0 contact-locked multiplane camera, world-space key-light, eyeline axis & camera discipline gates verified.");
