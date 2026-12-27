import assert from "node:assert/strict";
import { computeActorLocomotion, renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import {
  evaluateShotSceneLayers,
  renderTelephotoBokehScrimSvg,
  renderForegroundWipeOccluderSvg,
} from "../src/frame-compositor.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== Running v47 Z-Axis 3D Depth Locomotion, Telephoto Pure-Vector Bokeh, Foreground Wipe & Heirloom Craft Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 47, `Expected engine >= 47.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 1. Z-Axis 3D Perspective Depth Locomotion ((x, y, scale) -> (toX, toY, toScale)) + Logarithmic Perspective Stride Integration
const sprintActor = {
  cast_id: "snow_white",
  x: 235, toX: 862,
  y: 654, toY: 514,
  scale: 1.14, toScale: 0.46,
  action: "run",
};
const locoStart = computeActorLocomotion(sprintActor, 0.0, 4.0);
const locoMid = computeActorLocomotion(sprintActor, 2.0, 4.0);
const locoEnd = computeActorLocomotion(sprintActor, 4.0, 4.0);

assert.ok(Math.abs(locoStart.scale - 1.14) < 0.001, "Z-depth start scale must match actor.scale");
assert.ok(Math.abs(locoMid.scale - 0.80) < 0.01 && Math.abs(locoMid.y - 584) < 1, "Z-depth midpoint must interpolate Y and scale toward horizon");
assert.ok(Math.abs(locoEnd.scale - 0.46) < 0.001 && Math.abs(locoEnd.y - 514) < 0.5, "Z-depth endpoint must reach vanishing-point scale & Y");
assert.ok(locoMid.walkDistPx > 0 && locoEnd.walkDistPx > locoMid.walkDistPx, "Perspective stride integrator must accumulate positive stride distance");

// 2. Dual-Track Compiler preserves toScale, toY (without snapping away Z-depth start Y!), and fg_wipe
const spine = {
  project: "v47-zdepth",
  title: "V47 ZDepth",
  verbatim_hash: "z1",
  cues: [{ id: "cue_01", scene: "sc01", speaker: "narrator", line: "她向森林深处跑去。", src: "../audio/c1.mp3", duration: 3.0 }],
};
const compiled = compileVisualChoreographyToDirectorPlan(
  spine,
  {
    visual_timeline: [
      {
        scene: "sc01",
        stage_id: "abyss",
        cut_at: "film_end",
        grammar: "ESTABLISHING_WIDE",
        size: "WS",
        fg_wipe: "left",
        actors: [sprintActor],
      },
    ],
  },
  {
    cast: { snow_white: { name: "白雪公主", rigType: "humanoid", headKind: "snow_white", outfit: "bell_gown" } },
    stages: { abyss: { ground_y: 616, snap_ground: true } },
  }
);
assert.equal(compiled.shots[0].fg_wipe, "left", "Compiler must preserve shot.fg_wipe");
assert.equal(compiled.shots[0].actors[0].y, 654, "Compiler must NOT flatten Z-depth actor start Y onto fixed ground_y");
assert.equal(compiled.shots[0].actors[0].toScale, 0.46, "Compiler must preserve actor.toScale");

// 3. Zero-Blur Telephoto Pure-Vector Bokeh Scrim (behind Close-Up actors, 0 feGaussianBlur!) & Foreground Wipe Transition
const bokehSvg = renderTelephotoBokehScrimSvg("sh20", "crimson_rage", "#ff6b81", 1.2);
assert.ok(bokehSvg.includes('data-telephoto-bokeh="1"'), "Must emit telephoto bokeh scrim layer");
assert.ok(!/feGaussianBlur/i.test(bokehSvg), "Telephoto bokeh must use 100% pure radial gradients with ZERO feGaussianBlur");

const wipeActive = renderForegroundWipeOccluderSvg("left", 0.15, false, "#7be6e0");
const wipeCleared = renderForegroundWipeOccluderSvg("left", 0.50, false, "#7be6e0");
assert.ok(wipeActive.includes('data-fg-wipe="1"'), "Foreground wipe must render sweeping trunk/pillar during transition window");
assert.equal(wipeCleared, "", "Foreground wipe must completely clear frame after 0.38s");

const cuEval = evaluateShotSceneLayers(
  {
    id: "sh04",
    scene: "sc01",
    grammar: "PORTRAIT_CU",
    size: "CU",
    start: 0,
    end: 3.0,
    fg_wipe: "right",
    grade: "gothic_violet",
    actors: [{ cast_id: "evil_queen", x: 420, y: 600, scale: 1.05, action: "command" }],
  },
  0.12,
  5.0,
  { cast: { evil_queen: { name: "新王后", rigType: "humanoid", headKind: "queen", outfit: "robe" } } }
);
assert.ok(cuEval.stageMarkup.includes('data-telephoto-bokeh="1"'), "Close-Up stageMarkup must include telephoto bokeh behind actor");
assert.ok(cuEval.foreMarkup.includes('data-fg-wipe="1"'), "Shot with fg_wipe must include sweeping foreground wipe at localT=0.12s");

// 4. Heirloom Multi-Layer Costume Brocade & Stitching Details
const queenRobe = renderHighCraftActorSvg({
  x: 420, y: 600, scale: 1, view: "three_quarter", action: "idle",
  spec: { name: "新王后", rigType: "humanoid", artStyle: "cel_anime", headKind: "queen", outfit: "robe" },
});
assert.ok(queenRobe.includes("0,20 9,34 0,48 -9,34"), "Royal/Villain robe must render gold brocade tapestry medallions");

console.log("ALL v47 Z-Axis Depth Locomotion, Telephoto Bokeh, Foreground Wipe & Heirloom Craft Invariants PASSED!");
