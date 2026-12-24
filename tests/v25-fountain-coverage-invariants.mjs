import assert from "node:assert/strict";
import { parseFountain, validateFountainCoverage, splitIntoSubtitleSentences, fountainToStoryIr } from "../src/fountain-script-engine.mjs";
import { compileStoryIrToDirectorPlan } from "../src/story-ir-compiler.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";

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

// 4. Short-sentence subtitle splitting & Fountain -> StoryIR -> Gate-Compliant DirectorPlan
const longText = "冬天到了，雪花像羽毛一样从天上飘落下来。一位王后坐在乌木窗框前做针线活，她抬头望雪，一不小心用针刺破了手指，三滴血落在白雪上。";
const chunks = splitIntoSubtitleSentences(longText, 28);
assert.ok(chunks.length >= 3, "63-char paragraph must split into >=3 subtitle-safe sentences");
assert.ok(chunks.every((c) => c.length <= 28), `Every subtitle line must be <=28 chars, got ${chunks.map((c) => c.length)}`);
assert.equal(chunks.join(""), longText, "Splitting must preserve 100% of original characters verbatim");

const ir = fountainToStoryIr(cleanScript, {
  cast: {
    birth_queen: { name: "生母王后", headKind: "long_flowing", outfit: "bell_gown", colors: { top: "#E6C2B3", bottom: "#F5EFE6" } },
  },
  stages: {
    palace_window: { preset: "palace_window", atmosphere: "snow" },
    grand_hall: { preset: "grand_hall", atmosphere: "none" },
  },
});
const compiled = compileStoryIrToDirectorPlan(ir);
assert.equal(gateDirectorPlan(compiled).passed, true, `fountainToStoryIr compiled plan must pass gateDirectorPlan: ${gateDirectorPlan(compiled).violations.join("; ")}`);

console.log(`[PASS] v25 Fountain Coverage, Short-Subtitle Splitter & fountainToStoryIr verified (100% lossless, ${compiled.shots.length} shots).`);
