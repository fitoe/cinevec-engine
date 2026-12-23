import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// Use esbuild from sibling cinevec-remotion or local node_modules to load TS module cleanly
const esbuildCandidates = [
  path.join(ROOT, "node_modules", "esbuild", "lib", "main.js"),
  path.resolve(ROOT, "..", "cinevec-remotion", "node_modules", "esbuild", "lib", "main.js"),
];
const esbuildPath = esbuildCandidates.find((p) => fs.existsSync(p));
if (!esbuildPath) {
  console.error("[V3-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outFile = path.join(ROOT, ".tmp-v3-physics.mjs");
await build({
  entryPoints: [path.join(ROOT, "src", "secondary-motion.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: outFile,
});

const mod = await import(pathToFileURL(outFile).href);
fs.unlinkSync(outFile);

const {
  evaluateSpring,
  evaluateAnticipation,
  evaluateSquashStretch,
  evaluateClothWave,
  evaluateMicroMotion,
} = mod;

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Spring convergence & boundary invariants
const s0 = evaluateSpring({ startFrame: 10, frame: 5, from: 0, to: 100 });
assert(s0 === 0, `Spring before startFrame must equal from (got ${s0})`);
const sEnd = evaluateSpring({ startFrame: 0, frame: 240, from: 0, to: 100 });
assert(Math.abs(sEnd - 100) < 0.05, `Spring must converge to target (got ${sEnd})`);
const sPeak = Math.max(
  ...Array.from({ length: 48 }, (_, f) =>
    evaluateSpring({ startFrame: 0, frame: f, from: 0, to: 100, stiffness: 160, damping: 10 })
  )
);
assert(sPeak > 102 && sPeak < 150, `Underdamped spring should have cinema overshoot (got ${sPeak})`);

// 2. Anticipation pullback + settle
const antPull = evaluateAnticipation(0.1);
const antSettle = evaluateAnticipation(1.0);
assert(antPull < 0, `Anticipation at p=0.1 must pull back negatively (got ${antPull})`);
assert(Math.abs(antSettle - 1.0) < 1e-6, `Anticipation at p=1.0 must settle to 1.0 (got ${antSettle})`);

// 3. Volume-preserving squash & stretch
for (const amt of [-0.5, -0.15, 0, 0.15, 0.5]) {
  const { scaleX, scaleY } = evaluateSquashStretch(amt);
  assert(Math.abs(scaleX * scaleY - 1) < 1e-6, `SquashStretch must preserve area (amt=${amt}, prod=${scaleX * scaleY})`);
  assert(scaleY >= 0.78 && scaleY <= 1.22, `SquashStretch must clamp to cinema-safe bounds (got ${scaleY})`);
}

// 4. Cloth drag reacts to horizontal velocity
const idleCloth = evaluateClothWave({ frame: 10, velocityX: 0 });
const runCloth = evaluateClothWave({ frame: 10, velocityX: 10 });
assert(runCloth.tipLagX < idleCloth.tipLagX - 15, `Running right must trail cape/hair backward (idle=${idleCloth.tipLagX}, run=${runCloth.tipLagX})`);

// 5. Micro-motion alive & bounded
const quietMicro = evaluateMicroMotion({ frame: 12, speechEnergy: 0 });
const talkMicro = evaluateMicroMotion({ frame: 12, speechEnergy: 0.9 });
assert(Number.isFinite(quietMicro.breathY) && Math.abs(quietMicro.breathY) <= 2, "BreathY bounded");
assert(talkMicro.browLiftY <= 0, "Speaking lifts brow upward (negative Y)");

// 6. Regression Guard: NO CSS `style={{ filter: "blur(...)" }}` on SVG <g> or <rect> in core optics/lighting/env files
//    (Prevents the flat-topped trapezoid god-ray bug from EVER returning!)
const svgEngineFiles = [
  "src/cinema-optics.tsx",
  "src/lighting-2d.tsx",
  "src/shot-grammar.tsx",
  "src/environment-kit.tsx",
];
for (const rel of svgEngineFiles) {
  const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const badMatch = text.match(/<(g|polygon|rect)\b[^>]*style=\{\{\s*filter:\s*["'`]blur\(/);
  assert(!badMatch, `${rel} uses CSS filter:blur() on SVG primitive — use native SVG <filter><feGaussianBlur> instead!`);
}

if (failures.length > 0) {
  console.error("[V3-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log(
  "[V3-INVARIANTS] PASSED ✅ (spring + anticipation + squash/stretch + cloth-drag + micro-motion + SVG native-blur regression guard)"
);
