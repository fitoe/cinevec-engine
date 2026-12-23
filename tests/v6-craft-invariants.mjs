import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Surface texture library exports
const texSrc = fs.readFileSync(path.join(ROOT, "src", "surface-textures.tsx"), "utf8");
for (const sym of ["WoodPlankPattern", "StoneMasonryPattern", "RoyalDamaskPattern"]) {
  assert(texSrc.includes(`export const ${sym}`), `surface-textures.tsx must export ${sym}`);
}

// 2. FullBodyRig v6.0 sculpted jawline + subsurface blush craft markers
const rigSrc = fs.readFileSync(path.join(ROOT, "src", "full-body-rig.tsx"), "utf8");
assert(rigSrc.includes('data-part="sculpted_head"'), "FullBodyRig must render sculpted storybook jawline");
assert(rigSrc.includes('data-fx="cheek-blush"'), "FullBodyRig must render warm cheek blush");

// 3. cinevec-doctor CLI exists
assert(fs.existsSync(path.join(ROOT, "bin", "cinevec-doctor.mjs")), "bin/cinevec-doctor.mjs must exist");

// 4. Engine-wide guard: zero CSS filter:blur() on SVG <g>/<polygon>/<rect> in v3-v6 modules
for (const rel of [
  "src/cinema-optics.tsx",
  "src/lighting-2d.tsx",
  "src/shot-grammar.tsx",
  "src/environment-kit.tsx",
  "src/cinema-props.tsx",
  "src/surface-textures.tsx",
]) {
  const s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  assert(!/<(g|polygon|rect)\b[^>]*style=\{\{\s*filter:\s*["'`]blur\(/.test(s), `${rel} contains prohibited CSS blur on SVG primitive`);
}

if (failures.length > 0) {
  console.error("[V6-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V6-INVARIANTS] PASSED ✅ (surface textures + sculpted jawline/blush + cinevec-doctor + engine-wide SVG blur guard)");
