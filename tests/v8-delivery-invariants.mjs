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
  console.error("[V8-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const noopRemotion = {
  name: "noop-remotion",
  setup(b) {
    b.onResolve({ filter: /^(react|remotion)$/ }, (args) => ({ path: args.path, namespace: "noop" }));
    b.onLoad({ filter: /.*/, namespace: "noop" }, () => ({
      contents: "export default {}; export const interpolate=(v)=>v;",
      loader: "js",
    }));
  },
};

const outDelivery = path.join(ROOT, ".tmp-v8-delivery.mjs");
const outTod = path.join(ROOT, ".tmp-v8-tod.mjs");
const outSub = path.join(ROOT, ".tmp-v8-sub.mjs");

await build({ entryPoints: [path.join(ROOT, "src", "delivery-presets.ts")], bundle: true, format: "esm", platform: "node", outfile: outDelivery });
await build({ entryPoints: [path.join(ROOT, "src", "time-of-day.ts")], bundle: true, format: "esm", platform: "node", outfile: outTod });
await build({ entryPoints: [path.join(ROOT, "src", "kinetic-subtitles.tsx")], bundle: true, format: "esm", platform: "node", plugins: [noopRemotion], outfile: outSub });

const { DELIVERY_PRESETS, computeSmartReframe } = await import(pathToFileURL(outDelivery).href);
const { interpolateColorScript, evaluateSunArc } = await import(pathToFileURL(outTod).href);
const { tokenizeSubtitle, evaluateActiveWordIndex } = await import(pathToFileURL(outSub).href);

fs.unlinkSync(outDelivery);
fs.unlinkSync(outTod);
fs.unlinkSync(outSub);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Smart Reframe edge-safety across all 5 delivery presets (ZERO black edges!)
for (const id of Object.keys(DELIVERY_PRESETS)) {
  const preset = DELIVERY_PRESETS[id];
  for (const fx of [0, 320, 640, 960, 1280]) {
    const r = computeSmartReframe(id, fx, 360);
    assert(r.translateX <= 0.01, `${id} fx=${fx} left edge exposed (tx=${r.translateX})`);
    assert(r.translateX + 1280 * r.scale >= preset.width - 0.5, `${id} fx=${fx} right edge exposed`);
    assert(r.translateY <= 0.01, `${id} fx=${fx} top edge exposed (ty=${r.translateY})`);
    assert(r.translateY + 720 * r.scale >= preset.height - 0.5, `${id} fx=${fx} bottom edge exposed`);
  }
}

// 2. Time-of-Day Color-Script Morphing & Sun Arc
const startCs = interpolateColorScript("winter_melancholy", "golden_triumph", 0);
const midCs = interpolateColorScript("winter_melancholy", "golden_triumph", 0.5);
const endCs = interpolateColorScript("winter_melancholy", "golden_triumph", 1);
assert(/^#[0-9a-f]{6}$/i.test(midCs.skyTop), `Mid skyTop must be valid hex (got ${midCs.skyTop})`);
assert(startCs.skyTop !== endCs.skyTop && midCs.skyTop !== startCs.skyTop, "Color morph must progress smoothly");

const dawn = evaluateSunArc(0);
const noon = evaluateSunArc(0.5);
const dusk = evaluateSunArc(1);
assert(noon.lightY < dawn.lightY && noon.elevation === 1, `Noon must sit at zenith (got ${JSON.stringify(noon)})`);
assert(dusk.lightX > dawn.lightX, "Sun must sweep east to west");

// 3. CJK + Latin Kinetic Subtitle Tokenizer
const tokens = tokenizeSubtitle("白雪公主 Snow White");
assert(tokens.length === 6, `Expected 6 tokens for CJK+Latin string (got ${tokens.length}: ${tokens.join("|")})`);
assert(evaluateActiveWordIndex("白雪公主", 0) === 0, "Progress 0 -> first char");
assert(evaluateActiveWordIndex("白雪公主", 0.99) === 3, "Progress 0.99 -> last char");

if (failures.length > 0) {
  console.error("[V8-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V8-INVARIANTS] PASSED ✅ (5-format smart reframe + time-of-day color morph + sun arc + CJK/Latin kinetic subtitles)");
