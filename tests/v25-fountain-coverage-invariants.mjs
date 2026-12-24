import assert from "node:assert/strict";
import { parseFountain, validateFountainCoverage } from "../src/fountain-script-engine.mjs";

console.log("=== Running v25 Fountain Screenplay & 100% Source-Atom Coverage Invariants ===");

const atoms = {
  schema: "cinevec.source-atoms/v1",
  atoms: [
    { id: "P01", summary: "Opening winter snow & blood drops on ebony window", requires_spoken: true },
    { id: "P02", summary: "Mother's three-color wish", requires_spoken: true },
    { id: "P03", summary: "Birth of Snow White & mother's passing", requires_spoken: true },
    { id: "P04", summary: "New vain Queen enters palace", requires_spoken: true },
  ],
};

// 1. Broken screenplay missing P03 & reducing P01 to silent visual must FAIL
const brokenScript = `Title: Broken Adaptation

INT. PALACE WINDOW - WINTER DAY

[[covers: P01]]
Snow falls silently outside the ebony window.

[[covers: P02]]
BIRTH QUEEN
I wish for a daughter as white as snow.

[[covers: P04]]
NARRATOR (V.O.)
A year later a new queen arrived.
`;

const badRes = validateFountainCoverage(brokenScript, atoms);
assert.equal(badRes.passed, false, "Screenplay dropping P03 and removing P01 opening V.O. must FAIL");
assert.ok(badRes.violations.some((v) => v.includes("P01")), "Must flag P01 missing spoken narration");
assert.ok(badRes.violations.some((v) => v.includes("P03")), "Must flag P03 missing atom");

// 2. Out-of-order screenplay (P04 before P03) must FAIL
const scrambledScript = `INT. PALACE - DAY
[[covers: P01]]
NARRATOR (V.O.)
In midwinter snow fell.

[[covers: P02]]
BIRTH QUEEN
Skin as white as snow.

[[covers: P04]]
NARRATOR (V.O.)
A new queen came.

[[covers: P03]]
NARRATOR (V.O.)
The birth mother passed away.
`;
const scrambledRes = validateFountainCoverage(scrambledScript, atoms);
assert.equal(scrambledRes.passed, false, "Out-of-order plot atoms must FAIL");
assert.ok(scrambledRes.violations.some((v) => v.includes("Out-of-order")));

// 3. Clean 100% canon-faithful Fountain screenplay must PASS
const cleanScript = `Title: Snow White Act I

INT. PALACE WINDOW - WINTER DAY

[[covers: P01]]
大雪无声飘落黑檀木窗台，王后在窗前缝衣，刺破指尖，三滴鲜血落入白雪。

NARRATOR (V.O.)
隆冬时节，白雪如羽，王后在黑檀木窗前缝衣，三滴鲜血落在雪上。

[[covers: P02]]
生母王后
(轻柔期盼)
愿我有个女儿，肤白如雪，唇红如血，发黑如乌木。

[[covers: P03]]
窗外大雪纷飞，烛火摇曳。

NARRATOR (V.O.)
不久白雪公主降生，生母王后却随寒冬逝去。

INT. GRAND MIRROR HALL - NIGHT

[[covers: P04]]
NARRATOR (V.O.)
一年后，国王再娶，骄傲善妒的新王后入主王宫。
`;

const goodRes = validateFountainCoverage(cleanScript, atoms);
assert.equal(goodRes.passed, true, `Clean Fountain script must PASS, got: ${goodRes.violations.join("; ")}`);
assert.equal(goodRes.metrics.coveragePct, 100);
assert.equal(goodRes.metrics.sceneCount, 2);

console.log(`[PASS] v25 Fountain Coverage Validator verified (100% coverage, chronological lock, spoken-causal enforcement).`);
