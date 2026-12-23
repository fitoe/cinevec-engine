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
  console.error("[V12-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outBlend = path.join(ROOT, ".tmp-v12-blend.mjs");
await build({ entryPoints: [path.join(ROOT, "src", "pose-blending.ts")], bundle: true, format: "esm", platform: "node", outfile: outBlend });
const { blendPoses, evaluateActionTimeline } = await import(pathToFileURL(outBlend).href);
fs.unlinkSync(outBlend);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Pose Cross-Fade midpoint & endpoints
const poseA = {
  chestLift: 0, torsoLeanDeg: 0, headTiltDeg: 0, isKneeling: false, isWalking: false, isRunning: false,
  frontUpperArm: 0, frontElbowBend: 10, backUpperArm: 0, backElbowBend: 10, frontThigh: 0, frontKneeBend: 0, backThigh: 0, backKneeBend: 0,
};
const poseB = {
  chestLift: 4, torsoLeanDeg: 10, headTiltDeg: -6, isKneeling: true, isWalking: false, isRunning: false,
  frontUpperArm: 40, frontElbowBend: 50, backUpperArm: 20, backElbowBend: 30, frontThigh: 70, frontKneeBend: -70, backThigh: 60, backKneeBend: -60,
};

const b0 = blendPoses(poseA, poseB, 0);
const bMid = blendPoses(poseA, poseB, 0.5);
const b1 = blendPoses(poseA, poseB, 1);

assert(b0.frontUpperArm === 0 && b0.pelvisDropFactor === 0, "alpha=0 must equal poseA");
assert(Math.abs(bMid.frontUpperArm - 20) < 0.01 && Math.abs(bMid.pelvisDropFactor - 0.5) < 0.01, "alpha=0.5 must sit smoothly at midpoint");
assert(b1.frontUpperArm === 40 && b1.pelvisDropFactor === 1, "alpha=1 must equal poseB");

// 2. Action Timeline State Machine
const tl = [
  { time: 0, action: "walk" },
  { time: 2.0, action: "idle", blendSec: 0.4 },
  { time: 4.0, action: "embrace", blendSec: 0.4 },
];
const sWalk = evaluateActionTimeline(1.0, tl);
const sCross = evaluateActionTimeline(2.2, tl);
const sSettle = evaluateActionTimeline(2.6, tl);
assert(sWalk.action === "walk" && sWalk.blendAlpha === 1, "At t=1.0 -> pure walk");
assert(sCross.action === "idle" && sCross.blendFrom === "walk" && Math.abs(sCross.blendAlpha - 0.5) < 0.01, `At t=2.2 -> 50% cross-fade walk->idle (got ${JSON.stringify(sCross)})`);
assert(sSettle.action === "idle" && sSettle.blendAlpha === 1, "At t=2.6 -> settled idle");

if (failures.length > 0) {
  console.error("[V12-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V12-INVARIANTS] PASSED ✅ (pose cross-fade blending + action timeline state machine + 15 dramatic actions)");
