import assert from "node:assert/strict";
import { compileStoryIrToDirectorPlan } from "../src/story-ir-compiler.mjs";
import { resolveRoleModel, describeModelRoutingTable } from "../src/studio-model-tiers.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";

console.log("=== Running v17 StoryIR Compiler & 4-Tier Model Routing Invariants ===");

// 1. Antigravity Plan A 0-Carbon Economy defaults (Neon / Helium / 0 LLM, opt-in Carbon via env)
assert.equal(resolveRoleModel("writers_room", { platform: "antigravity" }).model, "Gemini Neon (Medium)");
assert.equal(resolveRoleModel("director", { platform: "antigravity" }).model, "Gemini Neon (Medium)");
assert.equal(resolveRoleModel("stage_artist", { platform: "antigravity" }).model, "Gemini Helium (Medium)");
assert.equal(resolveRoleModel("prop_artist", { platform: "antigravity" }).model, "Gemini Helium (Medium)");
assert.equal(resolveRoleModel("visual_critic", { platform: "antigravity" }).model, "Gemini Neon (Medium)");
assert.equal(resolveRoleModel("verbatim_archivist", { platform: "antigravity" }).model, "Gemini Helium (Medium)");
assert.equal(resolveRoleModel("micro_fixer", { platform: "antigravity" }).model, "Gemini Helium (Medium)");
assert.equal(resolveRoleModel("asset_review_builder", { platform: "antigravity" }).model, "Gemini Helium (Medium)");
assert.equal(resolveRoleModel("story_ir_compiler", { platform: "antigravity" }).deterministic, true);
assert.equal(resolveRoleModel("story_ir_compiler", { platform: "antigravity" }).model, null);

// 2. run_workflow abstract tier mapping & env override support (opt-in Carbon escalation)
assert.equal(resolveRoleModel("director", { platform: "workflow" }).model, "flash");
assert.equal(resolveRoleModel("stage_artist", { platform: "workflow" }).model, "flash_lite");
assert.equal(resolveRoleModel("micro_fixer", { platform: "workflow" }).model, "flash_lite");
assert.equal(
  resolveRoleModel("director", { platform: "antigravity", env: { CINEVEC_MODEL_TIER1: "Gemini Carbon (Medium)" } }).model,
  "Gemini Carbon (Medium)"
);
assert.equal(
  resolveRoleModel("director", { platform: "openai", env: { CINEVEC_MODEL_TIER1: "custom-tier1" } }).model,
  "custom-tier1"
);
assert.equal(describeModelRoutingTable().length, 4);

// 3. Messy small-model StoryIR compiles into 100% gate-compliant DirectorPlan
const messyIr = {
  schema: "cinevec.story-ir/v1",
  title: "The Lantern Keeper",
  cast: {
    keeper: {
      name: "Lin",
      headKind: "human_unknown_alias",
      outfit: "hanfu",
      hairColor: "#1b1d26",
      colors: { primary: "#2c4a6b", secondary: "#d9c7a3" },
    },
    traveler: {
      name: "Mo",
      headKind: "short_hero",
      outfit: "tunic",
      hairColor: "#2a201c",
      colors: { top: "#7c3b2b", bottom: "#363331" },
    },
    magic_mirror_prop: {
      name: "Lantern Artifact",
      genre: "artifact",
      colors: { top: "#ffd700", bottom: "#333333" },
    },
  },
  stages: {
    harbor: { preset: "castle_exterior", atmosphere: "rain" },
    tea_house: { preset: "cottage_interior", atmosphere: "fireflies" },
  },
  scenes: [
    {
      id: "sc01",
      stage_id: "harbor",
      establishing_line: "冬夜的渡口细雨霏霏，孤灯摇曳。",
      beats: [
        { kind: "broll", line: "不应该连续出现两个空镜" },
        { kind: "dialogue", speaker: "keeper", actors: ["keeper", "traveler"], line: "这么晚了，你还要渡江吗？", audio_duration: 2.8 },
        { kind: "dialogue", speaker: "traveler", actors: ["keeper", "traveler"], line: "渡口虽冷，可对岸还有人在等这盏灯。", audio_duration: 3.1 },
        { kind: "reaction", speaker: "keeper", intensity: "climax", line: "那我送你一程。" },
      ],
    },
    {
      id: "sc02",
      stage_id: "tea_house",
      establishing_line: "岸边茶寮炉火正暖，萤火般的火星升起。",
      beats: [
        { kind: "action", actors: [{ id: "traveler", action: "walk" }, { id: "keeper", action: "offer" }], line: "二人推门而入，暖意扑面而来。" },
        { kind: "ecu_prop", prop_svg: "shots/sh_lantern.svg", line: "铜灯芯微微一颤，映出温柔的光。" },
        { kind: "dialogue", speaker: "traveler", actors: ["traveler"], line: "多谢老人家，这份恩情我记在心里。" },
      ],
    },
  ],
};

const plan1 = compileStoryIrToDirectorPlan(messyIr);
const plan2 = compileStoryIrToDirectorPlan(messyIr);

// Deterministic output invariant
assert.deepEqual(plan1, plan2, "Compiler must be 100% deterministic");
// Non-human prop stripped from human cast
assert.equal("magic_mirror_prop" in plan1.cast, false, "Non-human prop must be stripped from cast");
assert.equal("keeper" in plan1.cast && "traveler" in plan1.cast, true, "Human cast preserved");

// Hard gate compliance invariant
const gate = gateDirectorPlan(plan1);
assert.equal(gate.passed, true, `Compiled plan must pass gateDirectorPlan, got violations:\n${gate.violations.join("\n")}`);
assert.ok(plan1.shots.length >= 8, `Expected >= 8 shots, got ${plan1.shots.length}`);

// 4. Single-Scene Vertical Slice Mode (`--scene sc01`)
const sc01Plan = compileStoryIrToDirectorPlan(messyIr, { sceneId: "sc01" });
assert.equal(sc01Plan.compiled_scope, "scene:sc01");
assert.equal(sc01Plan.shots.every((s) => s.scene === "sc01"), true, "Single-scene mode must emit ONLY sc01 shots");
assert.deepEqual(Object.keys(sc01Plan.stages), ["harbor"], "Single-scene mode must include ONLY sc01 stage");
assert.ok(sc01Plan.shots.length >= 6, `Single-scene mode must guarantee >= 6 shots, got ${sc01Plan.shots.length}`);
const sc01Gate = gateDirectorPlan(sc01Plan);
assert.equal(sc01Gate.passed, true, `Single-scene compiled plan must pass gateDirectorPlan:\n${sc01Gate.violations.join("\n")}`);

console.log(
  `[PASS] v17 StoryIR Compiler, Single-Scene Mode & 4-Tier Model Routing verified (full=${plan1.shots.length} shots, sc01=${sc01Plan.shots.length} shots).`
);
