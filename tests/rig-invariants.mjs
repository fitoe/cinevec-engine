#!/usr/bin/env node
/**
 * Biomechanical Rig Invariant Test Suite (`tests/rig-invariants.mjs`)
 *
 * Uses esbuild/tsx-free Node check? Wait — compiles full-body-rig.tsx via esbuild
 * from sibling cinevec-remotion or local Node to test the REAL production `evaluatePose`.
 *
 * Automatically catches:
 *  - Ostrich hyperextended knees (positive knee bend in walk/run/kneel)
 *  - Standing squat / knee buckling (non-zero knee bend on upright poses)
 *  - Backward elbow hyperextension (negative elbow bend)
 *  - Hunched / slouched spine (excessive torso lean)
 *  - High-frequency squatting jitter (e.g. sin(t * 22))
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, "..");
const SRC_FILE = path.join(ENGINE_ROOT, "src", "full-body-rig.tsx");

// Locate esbuild from engine or sibling cinevec-remotion
const esbuildCandidates = [
  path.join(ENGINE_ROOT, "node_modules", "esbuild", "lib", "main.js"),
  path.resolve(ENGINE_ROOT, "..", "cinevec-remotion", "node_modules", "esbuild", "lib", "main.js"),
];
const esbuildPath = esbuildCandidates.find((p) => fs.existsSync(p));
if (!esbuildPath) {
  console.error("[RIG-INVARIANTS] Could not locate esbuild to compile full-body-rig.tsx");
  process.exit(1);
}

const { build } = await import(pathToFileURL(esbuildPath).href);
const tmpOut = path.join(os.tmpdir(), `cinevec_rig_test_${Date.now()}.mjs`);
const reactShimPlugin = {
  name: "react-noop-shim",
  setup(b) {
    b.onResolve({ filter: /^react(\/jsx-runtime)?$/ }, (args) => ({
      path: args.path,
      namespace: "react-shim",
    }));
    b.onLoad({ filter: /.*/, namespace: "react-shim" }, () => ({
      contents: "export default {}; export const jsx = () => null; export const jsxs = () => null; export const Fragment = Symbol('Fragment');",
      loader: "js",
    }));
  },
};

await build({
  entryPoints: [SRC_FILE],
  bundle: true,
  format: "esm",
  outfile: tmpOut,
  jsx: "automatic",
  plugins: [reactShimPlugin],
});

const { evaluatePose, RIG_ACTIONS } = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

const STATIC_STANDING = new Set(["idle", "talk", "offer", "phone", "point", "bow", "shock"]);
const failures = [];
let totalChecks = 0;

for (const action of RIG_ACTIONS) {
  let prev = null;
  for (let i = 0; i <= 120; i++) {
    const t = i / 40; // 0..3.0s at 40 Hz
    const p = evaluatePose(action, t);
    totalChecks++;

    // 1. Knee anti-hyperextension: knees may ONLY bend backward (<= 0)
    if (p.frontKneeBend > 0.001 || p.backKneeBend > 0.001) {
      failures.push(`${action}@${t.toFixed(2)}s: OSTRICH_KNEE_FAIL (front=${p.frontKneeBend.toFixed(1)}, back=${p.backKneeBend.toFixed(1)}) — must be <= 0`);
      break;
    }

    // 2. Upright standing anti-squat: static standing poses MUST keep straight legs (0 knee bend)
    if (STATIC_STANDING.has(action) && (Math.abs(p.frontKneeBend) > 0.001 || Math.abs(p.backKneeBend) > 0.001)) {
      failures.push(`${action}@${t.toFixed(2)}s: STANDING_SQUAT_FAIL (front=${p.frontKneeBend.toFixed(1)}, back=${p.backKneeBend.toFixed(1)})`);
      break;
    }

    // 3. Elbow anti-hyperextension: elbows must bend forward (>= 0)
    if (p.frontElbowBend < -0.001 || p.backElbowBend < -0.001) {
      failures.push(`${action}@${t.toFixed(2)}s: ELBOW_HYPEREXTEND_FAIL (front=${p.frontElbowBend.toFixed(1)}, back=${p.backElbowBend.toFixed(1)})`);
      break;
    }

    // 4. Spine anti-slouch bounds
    const maxLean = action === "bow" ? 15 : action === "run" ? 14 : 5;
    if (Math.abs(p.torsoLeanDeg) > maxLean) {
      failures.push(`${action}@${t.toFixed(2)}s: SPINE_SLOUCH_FAIL (torsoLeanDeg=${p.torsoLeanDeg.toFixed(1)}, max=${maxLean})`);
      break;
    }

    // 5. Anti-jitter smoothness check (blocks sin(t * 22) twitching)
    if (prev) {
      const dChest = Math.abs(p.chestLift - prev.chestLift);
      if (dChest > 2.2) {
        failures.push(`${action}@${t.toFixed(2)}s: HIGH_FREQ_JITTER_FAIL (dChest=${dChest.toFixed(2)} > 2.2 per 25ms)`);
        break;
      }
    }
    prev = p;
  }
}

if (failures.length > 0) {
  console.error(`\n[RIG-INVARIANTS] FAILED ❌ (${failures.length} invariant violations across ${totalChecks} checks)`);
  for (const f of failures) console.error("  ❌", f);
  process.exit(1);
}

console.log(`[RIG-INVARIANTS] PASSED ✅ (${RIG_ACTIONS.length} actions × 121 samples = ${totalChecks} biomechanical checks, 0 violations)`);
