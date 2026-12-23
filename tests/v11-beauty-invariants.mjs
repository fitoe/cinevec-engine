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
  console.error("[V11-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outHands = path.join(ROOT, ".tmp-v11-hands.mjs");
await build({ entryPoints: [path.join(ROOT, "src", "hand-gestures.tsx")], bundle: true, format: "esm", platform: "node", outfile: outHands });
const { resolveHandGesture, buildHandGesturePath } = await import(pathToFileURL(outHands).href);
fs.unlinkSync(outHands);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. All 5 hand gestures generate closed SVG paths
for (const g of ["relaxed", "open_palm", "point", "fist", "hold_prop"]) {
  const d = buildHandGesturePath(g, 10, 20, 5.5);
  assert(d.startsWith("M ") && d.trim().endsWith("Z"), `Gesture ${g} must produce closed SVG path`);
}
assert(resolveHandGesture("point", true) === "point", "point action -> point gesture");
assert(resolveHandGesture("talk", true) === "open_palm", "talk action -> open_palm gesture");
assert(resolveHandGesture("run", true) === "fist", "run action -> fist gesture");

// 2. FullBodyRig v11.0 Illustrated Eyes, Nose & Illustrated Part Slots markers
const rigSrc = fs.readFileSync(path.join(ROOT, "src", "full-body-rig.tsx"), "utf8");
assert(rigSrc.includes('data-part="illustrated_eye"'), "FullBodyRig must render illustrated eyes");
assert(rigSrc.includes('data-part="illustrated_nose"'), "FullBodyRig must render delicate illustrated nose");
assert(rigSrc.includes('data-slot="illustrated-head"'), "FullBodyRig must expose illustratedSlots.head");

if (failures.length > 0) {
  console.error("[V11-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V11-INVARIANTS] PASSED ✅ (5 hand gestures + illustrated eyes/nose + Illustrated Part Slots)");
