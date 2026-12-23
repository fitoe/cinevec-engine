import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const esbuildCandidates = [
  path.join(ROOT, "node_modules", "esbuild", "lib", "main.js"),
  path.resolve(ROOT, "..", "cinevec-remotion", "node_modules", "esbuild", "lib", "main.js"),
];
const esbuildPath = esbuildCandidates.find((p) => fs.existsSync(p));
if (!esbuildPath) {
  console.error("[V9-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outCast = path.join(ROOT, ".tmp-v9-cast.mjs");
const outArc = path.join(ROOT, ".tmp-v9-arc.mjs");

await build({ entryPoints: [path.join(ROOT, "src", "cast-archetypes.ts")], bundle: true, format: "esm", platform: "node", outfile: outCast });
await build({ entryPoints: [path.join(ROOT, "src", "emotion-arc.ts")], bundle: true, format: "esm", platform: "node", outfile: outArc });

const { CAST_ARCHETYPES, createCharacterSkin } = await import(pathToFileURL(outCast).href);
const { evaluateStoryTension, suggestCameraForTension, suggestMoodForTension } = await import(pathToFileURL(outArc).href);
fs.unlinkSync(outCast);
fs.unlinkSync(outArc);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Validate all 8 cast archetypes + factory overrides
const keys = Object.keys(CAST_ARCHETYPES);
assert(keys.length === 8, `Expected 8 cast archetypes (got ${keys.length})`);
for (const k of keys) {
  const s = CAST_ARCHETYPES[k];
  assert(/^#[0-9a-f]{6}$/i.test(s.skinColor), `${k}.skinColor invalid`);
  assert(/^#[0-9a-f]{6}$/i.test(s.topColor), `${k}.topColor invalid`);
  assert(/^#[0-9a-f]{6}$/i.test(s.hairColor), `${k}.hairColor invalid`);
}
const custom = createCharacterSkin("royal_princess", { name: "SnowWhiteCustom", topColor: "#1d3a8a" });
assert(custom.name === "SnowWhiteCustom" && custom.topColor === "#1d3a8a" && custom.puffSleeves === true, "createCharacterSkin must merge overrides cleanly");

// 2. Story tension arc peaks near Act 3 climax and resolves at end
const openT = evaluateStoryTension(0.02, "three_act_fairytale");
const climaxT = evaluateStoryTension(0.78, "three_act_fairytale");
const endT = evaluateStoryTension(0.98, "three_act_fairytale");
assert(climaxT > 0.85 && climaxT > openT && climaxT > endT, `Fairytale tension must peak at climax (open=${openT}, climax=${climaxT}, end=${endT})`);

const hookT = evaluateStoryTension(0.08, "short_form_hook");
assert(hookT >= 0.7, `Short-form hook must open strong (got ${hookT})`);

assert(suggestCameraForTension(openT, 0.02) === "establishing_crane", "Opening recommends establishing_crane");
assert(suggestCameraForTension(climaxT, 0.78) === "dramatic_dolly", "Climax recommends dramatic_dolly");
assert(suggestMoodForTension(endT, 0.98) === "golden_triumph", "Resolution recommends golden_triumph");

if (failures.length > 0) {
  console.error("[V9-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V9-INVARIANTS] PASSED ✅ (8 cast archetypes + skin factory + 3 story tension templates + camera/mood advisor)");
