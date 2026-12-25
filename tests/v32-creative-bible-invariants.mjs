import assert from "node:assert/strict";
import {
  CREATIVE_BIBLE_SCHEMA,
  REQUIRED_BIBLE_PILLARS,
  createCreativeBibleTemplate,
  gateCreativeBible,
} from "../src/creative-bible.mjs";

// 1. Starter template contains all 11 mandatory pillars and passes L0 structural gate
const tpl = createCreativeBibleTemplate({ slug: "snow-white-test", title: "Snow White", artQuality: "standard" });
assert.equal(tpl.schema, CREATIVE_BIBLE_SCHEMA);
assert.equal(REQUIRED_BIBLE_PILLARS.length, 11);
const g1 = gateCreativeBible(tpl);
assert.equal(g1.passed, true, `Template should pass L0 structural gate, got: ${g1.violations.join("; ")}`);
assert.equal(g1.metrics.pillarsPresent, 11);

// 2. requireApproval enforces APPROVED sign-off before production
const gPending = gateCreativeBible(tpl, null, { requireApproval: true });
assert.equal(gPending.passed, false);
assert.ok(gPending.violations.some((v) => v.includes("L0-APPROVAL")));

tpl.approval.status = "APPROVED";
const gApproved = gateCreativeBible(tpl, null, { requireApproval: true });
assert.equal(gApproved.passed, true);

// 3. Missing pillar or placeholder 'TBD' is rejected
const broken = structuredClone(tpl);
delete broken.visual_motifs;
broken.world_setting.era = "TBD";
const gBroken = gateCreativeBible(broken);
assert.equal(gBroken.passed, false);
assert.ok(gBroken.violations.some((v) => v.includes("L0-PILLAR-MISSING")));
assert.ok(gBroken.violations.some((v) => v.includes("L0-WORLD")));

// 4. Cross-check catches artStyle drift between creative bible and compiled director plan
const driftedPlan = {
  cast: {
    snow_white: { artStyle: "classic_cel" },
  },
  shots: [{ id: "sh01", scene: "sc01" }],
};
const gDrift = gateCreativeBible(tpl, driftedPlan);
assert.equal(gDrift.passed, false);
assert.ok(gDrift.violations.some((v) => v.includes("L0-STYLE-DRIFT")));

const alignedPlan = {
  cast: {
    snow_white: { artStyle: "storybook_cinema" },
  },
  shots: [{ id: "sh01", scene: "sc01" }],
};
const gAligned = gateCreativeBible(tpl, alignedPlan);
assert.equal(gAligned.passed, true);

console.log("[PASS] v32.0 11-pillar L0 Creative Bible invariants (5/5)");
