import assert from "node:assert/strict";
import {
  SHOT_GRAMMAR_TEMPLATES,
  renderPortraitBokehBackdropSvg,
  renderOtsForegroundSilhouetteSvg,
  renderForegroundDepthFrameSvg,
  resolveMoodKey,
} from "../src/shot-grammar-engine.mjs";
import { compileStoryIrToDirectorPlan } from "../src/story-ir-compiler.mjs";
import { evaluateSnappyCamera, renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";

console.log("=== Running v22 Authentic 2D Shot Grammar Engine Invariants ===");

assert.equal(SHOT_GRAMMAR_TEMPLATES.length, 5);
assert.equal(resolveMoodKey("palace_window", "palace", "snow"), "winter_palace");
assert.equal(resolveMoodKey("grand_hall", "hall", "none"), "royal_hall");
assert.equal(resolveMoodKey("forest", "woods", "fireflies"), "enchanted_forest");

// Verify dedicated painterly bokeh portrait backdrop & OTS foreground silhouette SVGs
const bokehSvg = renderPortraitBokehBackdropSvg("royal_hall", "sh10");
assert.ok(bokehSvg.includes("sh10_portrait_bg") && bokehSvg.includes("radialGradient") && bokehSvg.includes("linearGradient"));

const otsLeft = renderOtsForegroundSilhouetteSvg({ hairColor: "#171321", colors: { top: "#3B1954", accent: "#D4AF37" } }, "left", "sh12");
const otsRight = renderOtsForegroundSilhouetteSvg({ hairColor: "#171321", colors: { top: "#3B1954", accent: "#D4AF37" } }, "right", "sh13");
assert.ok(otsLeft.includes("sh12_ots_fg") && otsRight.includes("scale(-1,1)"));
assert.ok(renderForegroundDepthFrameSvg("enchanted_forest", "sh14").includes("sh14_depth_frame"));

// Verify compiler emits authentic OTS_REVERSE, PORTRAIT_CU, ESTABLISHING_WIDE & INSERT_ECU
const ir = {
  schema: "cinevec.story-ir/v1",
  title: "Shot Grammar Test",
  cast: {
    queen: { name: "Queen", headKind: "royal_hood", outfit: "robe", hairColor: "#171321", colors: { top: "#3B1954", bottom: "#191129", accent: "#D4AF37" } },
    hunter: { name: "Hunter", headKind: "bearded_ranger", outfit: "tunic", hairColor: "#3B2A1E", colors: { top: "#274B35", bottom: "#3D2B1F", accent: "#7A4E2D" } },
  },
  stages: {
    hall: { preset: "grand_hall", atmosphere: "none" },
    woods: { preset: "forest", atmosphere: "fireflies" },
  },
  scenes: [
    {
      id: "sc01",
      stage_id: "hall",
      establishing_line: "宫殿深处烛火摇曳。",
      beats: [
        { kind: "dialogue", speaker: "queen", actors: ["queen", "hunter"], line: "猎人，把她带进幽暗深林除掉，我再也不想见到她！", audio_duration: 5.5 },
        { kind: "ecu_prop", prop_svg: "shots/sh_mirror.svg", line: "魔镜泛起幽绿微光。" },
        { kind: "reaction", speaker: "queen", intensity: "climax", line: "绝不容许！" },
      ],
    },
    {
      id: "sc02",
      stage_id: "woods",
      establishing_line: "幽暗森林雾气弥漫。",
      beats: [
        { kind: "dialogue", speaker: "hunter", actors: ["queen", "hunter"], line: "可怜的孩子，快逃去森林深处，永远不要再回到王宫。", audio_duration: 5.2 },
        { kind: "action", actors: ["hunter"], line: "猎人收起猎刀，默默转身离去。" },
      ],
    },
  ],
};

const plan = compileStoryIrToDirectorPlan(ir);
const grammars = new Set(plan.shots.map((s) => s.grammar));
assert.ok(grammars.has("ESTABLISHING_WIDE"), "Must emit ESTABLISHING_WIDE");
assert.ok(grammars.has("OTS_REVERSE"), "Must emit OTS_REVERSE on long 2-actor dialogues");
assert.ok(grammars.has("PORTRAIT_CU"), "Must emit PORTRAIT_CU on close-up reactions");
assert.ok(grammars.has("INSERT_ECU"), "Must emit INSERT_ECU on prop inserts");

// Every OTS_REVERSE shot must have an ots_actor and exactly 1 midground hero (zero half-clipped edge bystanders!)
for (const s of plan.shots.filter((x) => x.grammar === "OTS_REVERSE")) {
  assert.ok(s.ots_actor, `OTS shot ${s.id} must declare ots_actor`);
  assert.equal(s.actors.length, 1, `OTS shot ${s.id} must frame 1 hero cleanly opposite the foreground shoulder`);
}

const gate = gateDirectorPlan(plan);
assert.equal(gate.passed, true, `v22 Shot Grammar compiled plan must pass gateDirectorPlan:\n${gate.violations.join("\n")}`);

// v23 Keyframe Camera + FACS Expression & Directional Gaze invariants
const kfCam = evaluateSnappyCamera("whip_push", 1.0, 2.0, {
  camKeyframes: {
    from: { scale: 1.05, cx: 640, cy: 360, rot: 0 },
    to: { scale: 1.45, cx: 520, cy: 290, rot: -4.0 },
    easing: "snap",
  },
});
assert.ok(kfCam.scale > 1.35 && kfCam.rot < -3.0, "Keyframe camera must interpolate scale & Dutch Tilt rot cleanly");

const hunterSpec = ir.cast.hunter;
const svgFurious = renderHighCraftActorSvg({ spec: hunterSpec, expr: "furious", gaze: "left", view: "three_quarter" });
const svgSolemn = renderHighCraftActorSvg({ spec: hunterSpec, expr: "solemn", gaze: "down", view: "three_quarter" });
const svgTearful = renderHighCraftActorSvg({ spec: hunterSpec, expr: "tearful", gaze: "right", view: "three_quarter" });
assert.notEqual(svgFurious, svgSolemn, "Furious and solemn FACS expressions must produce distinct facial SVG");
assert.ok(svgTearful.includes("#cdeeff"), "Tearful FACS expression must render translucent tear droplets");

console.log(`[PASS] v22/v23 Shot Grammar, Keyframe Camera & FACS Expressions verified (${plan.shots.length} shots, grammars=${[...grammars].join(", ")}).`);
