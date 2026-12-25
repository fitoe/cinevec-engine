import assert from "node:assert/strict";
import {
  SHOT_RECIPES,
  parseFountainWithLib,
  computeCastingBreakdown,
  gateShotListCoverage,
} from "../src/preprod-breakdown.mjs";

console.log("=== Running v30 Pre-Production Breakdown (fountain-js + Kitsu Matrix + Shot Recipes) Invariants ===");

// 1. Real fountain-js AST parsing
const sampleScript = `Title: Demo

INT. COTTAGE - DAY

SNOW WHITE peeks through the window.

@SNOW WHITE
Who is there?

EXT. FOREST - DUSK

An old peddler approaches with a glowing apple.
`;
const parsed = parseFountainWithLib(sampleScript);
assert.equal(parsed.parser, "fountain-js");
assert.equal(parsed.sceneCount, 2);
assert.equal(parsed.scenes[0].int_ext, "INT");
assert.equal(parsed.scenes[1].int_ext, "EXT");

// 2. Curated Shot Recipes library
assert.ok(Object.keys(SHOT_RECIPES).length >= 8);
assert.ok(SHOT_RECIPES.WINDOW_DOORWAY_STANDOFF);
assert.ok(SHOT_RECIPES.HERO_COLLAPSE_REVEAL);

// 3. Kitsu Casting Matrix diff (REUSE vs DELTA_P0 vs DELTA_P1)
const shotList = {
  project: "demo-act",
  shots: [
    {
      id: "sl_01",
      recipe: "WINDOW_DOORWAY_STANDOFF",
      stage_plate: "cottage_exterior",
      cast: ["snow_white", "old_peddler"],
      props: ["apple", "poison_comb"],
      inserts: ["shots/ecu_poison_apple.svg"],
    },
    {
      id: "sl_02",
      recipe: "HERO_COLLAPSE_REVEAL",
      stage_plate: "cottage_window_int",
      stage_priority: "P0",
      hero_beat_svg: "shots/hero_lace_pull.svg",
      cast: ["snow_white"],
    },
    {
      id: "sl_03",
      recipe: "SECRET_CHAMBER_PLOT",
      stage_plate: "secret_chamber",
      stage_priority: "P1",
      stage_fallback: "grand_hall_low_queen",
      cast: ["evil_queen"],
    },
  ],
};
const inventory = {
  stages: new Set(["cottage_exterior", "grand_hall_low_queen"]),
  shots: new Set(["ecu_poison_apple"]),
  cast: new Set(["snow_white", "old_peddler", "evil_queen"]),
  props: new Set(["apple"]),
};
const bd = computeCastingBreakdown(shotList, inventory, parsed);
assert.equal(bd.schema, "cinevec.kitsu-breakdown/v1");
assert.equal(bd.summary.reuseCount, 6);
assert.equal(bd.entities.find((e) => e.key === "stage:cottage_window_int").status, "DELTA_P0");
assert.equal(bd.entities.find((e) => e.key === "hero:shots/hero_lace_pull.svg").status, "DELTA_P0");
assert.equal(bd.entities.find((e) => e.key === "prop:poison_comb").status, "DELTA_P0");
assert.equal(bd.entities.find((e) => e.key === "stage:secret_chamber").status, "DELTA_P1");
assert.equal(bd.casting_matrix.sl_01.length, 6);

// 4. L4-SHOTLIST-COVERAGE gate catches missing P0 assets and passes when present
const badPlan = { project: "demo-act", shots: [{ stage_plate: "cottage_exterior", actors: [{ cast_id: "snow_white" }] }] };
const badRes = gateShotListCoverage(shotList, badPlan);
assert.equal(badRes.passed, false);
assert.ok(badRes.violations.length >= 3);

const goodPlan = {
  project: "demo-act",
  shots: [
    { stage_plate: "cottage_exterior", svg: "shots/ecu_poison_apple.svg", actors: [{ cast_id: "old_peddler", prop: "apple" }] },
    { stage_plate: "cottage_window_int", svg: "shots/hero_lace_pull.svg", actors: [{ cast_id: "old_peddler", prop: "poison_comb" }] },
  ],
};
const goodRes = gateShotListCoverage(shotList, goodPlan);
assert.equal(goodRes.passed, true);

console.log("[PASS] v30 Pre-Production Breakdown (fountain-js + Kitsu Matrix + Shot Recipes + Coverage Gate) verified.");
