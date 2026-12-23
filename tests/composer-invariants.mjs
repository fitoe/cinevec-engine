#!/usr/bin/env node
/**
 * Declarative Film Composer Math Invariant Tests (`tests/composer-invariants.mjs`)
 * Guarantees `computeFilmDuration` matches TransitionSeries overlap math to the exact frame.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, "..");
const SRC_FILE = path.join(ENGINE_ROOT, "src", "film-composer.tsx");

const esbuildCandidates = [
  path.join(ENGINE_ROOT, "node_modules", "esbuild", "lib", "main.js"),
  path.resolve(ENGINE_ROOT, "..", "cinevec-remotion", "node_modules", "esbuild", "lib", "main.js"),
];
const esbuildPath = esbuildCandidates.find((p) => fs.existsSync(p));
const { build } = await import(pathToFileURL(esbuildPath).href);

const shimPlugin = {
  name: "remotion-noop-shim",
  setup(b) {
    b.onResolve({ filter: /^(react(\/jsx-runtime)?|remotion|@remotion\/.*)$/ }, (args) => ({
      path: args.path,
      namespace: "shim",
    }));
    b.onLoad({ filter: /.*/, namespace: "shim" }, () => ({
      contents: `
        export default {};
        export const useId = () => 't';
        export const Fragment = Symbol('F');
        export const jsx = () => null;
        export const jsxs = () => null;
        export const AbsoluteFill = () => null;
        export const Audio = () => null;
        export const Sequence = () => null;
        export const staticFile = (x) => x;
        export const useCurrentFrame = () => 0;
        export const useVideoConfig = () => ({ durationInFrames: 100 });
        export const interpolate = () => 1;
        export const TransitionSeries = () => null;
        export const linearTiming = () => ({});
        export const fade = () => ({});
        export const slide = () => ({});
      `,
      loader: "js",
    }));
  },
};

const tmpOut = path.join(os.tmpdir(), `cinevec_composer_test_${Date.now()}.mjs`);
await build({
  entryPoints: [SRC_FILE],
  bundle: true,
  format: "esm",
  outfile: tmpOut,
  jsx: "automatic",
  plugins: [shimPlugin],
});

const { computeFilmDuration } = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

// Also compile and test audio-sync.ts (`evaluateSpeechEnvelope` & `auditPacingRhythm`)
const tmpAudio = path.join(os.tmpdir(), `cinevec_audio_test_${Date.now()}.mjs`);
await build({
  entryPoints: [path.join(ENGINE_ROOT, "src", "audio-sync.ts")],
  bundle: true,
  format: "esm",
  outfile: tmpAudio,
  jsx: "automatic",
  plugins: [shimPlugin],
});
const { evaluateSpeechEnvelope, auditPacingRhythm } = await import(pathToFileURL(tmpAudio).href);
fs.unlinkSync(tmpAudio);

const tmpChoreo = path.join(os.tmpdir(), `cinevec_choreo_test_${Date.now()}.mjs`);
await build({
  entryPoints: [path.join(ENGINE_ROOT, "src", "choreography.tsx")],
  bundle: true,
  format: "esm",
  outfile: tmpChoreo,
  jsx: "automatic",
  plugins: [shimPlugin],
});
const { evaluateWalkPath } = await import(pathToFileURL(tmpChoreo).href);
fs.unlinkSync(tmpChoreo);

const tmpCs = path.join(os.tmpdir(), `cinevec_cs_test_${Date.now()}.mjs`);
await build({
  entryPoints: [path.join(ENGINE_ROOT, "src", "color-script.ts")],
  bundle: true,
  format: "esm",
  outfile: tmpCs,
});
const { COLOR_SCRIPTS, getColorScript } = await import(pathToFileURL(tmpCs).href);
fs.unlinkSync(tmpCs);

const cases = [
  {
    name: "cut_only",
    shots: [{ durationInFrames: 100 }, { durationInFrames: 80 }, { durationInFrames: 60 }],
    expected: 240,
  },
  {
    name: "fade_and_slide_overlaps",
    shots: [
      { durationInFrames: 100, transition: "fade", transitionFrames: 20 }, // first shot ignores incoming transition!
      { durationInFrames: 80, transition: "fade", transitionFrames: 16 },
      { durationInFrames: 90, transition: "slide_left", transitionFrames: 12 },
      { durationInFrames: 50, transition: "cut" },
    ],
    expected: 100 + 80 - 16 + 90 - 12 + 50,
  },
];

for (const c of cases) {
  const got = computeFilmDuration(c.shots);
  if (got !== c.expected) {
    console.error(`[COMPOSER-INVARIANTS] FAILED ❌ (${c.name}): expected ${c.expected}, got ${got}`);
    process.exit(1);
  }
}

// Test evaluateSpeechEnvelope: 0 when silent or wrong speaker, > 0 when speaking
const sampleVo = [
  { id: "v1", speaker: "白雪公主", text: "你好", audioFile: "a.mp3", startFrame: 50, durationInFrames: 60 },
  { id: "v2", speaker: "小矮人", text: "欢迎", audioFile: "b.mp3", startFrame: 120, durationInFrames: 50 },
];
if (evaluateSpeechEnvelope(20, sampleVo, "白雪公主") !== 0) {
  console.error("[AUDIO-SYNC] FAILED ❌: expected 0 before startFrame");
  process.exit(1);
}
if (evaluateSpeechEnvelope(75, sampleVo, "白雪公主") <= 0) {
  console.error("[AUDIO-SYNC] FAILED ❌: expected > 0 while speaking");
  process.exit(1);
}
if (evaluateSpeechEnvelope(75, sampleVo, "小矮人") !== 0) {
  console.error("[AUDIO-SYNC] FAILED ❌: wrong speaker must be 0");
  process.exit(1);
}

// Test auditPacingRhythm: passes valid sync, catches truncated voice
const okAudit = auditPacingRhythm([{ id: "s1", durationInFrames: 200 }], sampleVo);
if (!okAudit.passed) {
  console.error("[PACING-AUDIT] FAILED ❌: valid film should pass", okAudit.failures);
  process.exit(1);
}
const truncAudit = auditPacingRhythm([{ id: "s1", durationInFrames: 100 }], sampleVo);
if (truncAudit.passed) {
  console.error("[PACING-AUDIT] FAILED ❌: truncated voice must be blocked");
  process.exit(1);
}

// Test evaluateWalkPath: smooth movement + auto-idle on arrival + facing
const midWalk = evaluateWalkPath(1.5, { fromX: 200, toX: 500, startTime: 0, duration: 3, gait: "walk" });
if (midWalk.action !== "walk" || midWalk.facing !== 1 || midWalk.arrived || midWalk.x <= 200 || midWalk.x >= 500) {
  console.error("[CHOREOGRAPHY] FAILED ❌: midWalk invalid", midWalk);
  process.exit(1);
}
const endWalk = evaluateWalkPath(3.2, { fromX: 500, toX: 200, startTime: 0, duration: 3, gait: "run" });
if (endWalk.action !== "idle" || endWalk.facing !== -1 || !endWalk.arrived || endWalk.x !== 200) {
  console.error("[CHOREOGRAPHY] FAILED ❌: endWalk must auto-idle at exact toX", endWalk);
  process.exit(1);
}

// Test ColorScript completeness (every mood must define valid hex colors & LUT)
const moods = Object.keys(COLOR_SCRIPTS);
if (moods.length < 9) {
  console.error("[COLOR-SCRIPT] FAILED ❌: expected >= 9 moods");
  process.exit(1);
}
for (const m of moods) {
  const cs = getColorScript(m);
  if (!cs.lut || !/^#[0-9a-f]{6}$/i.test(cs.skyTop) || !/^#[0-9a-f]{6}$/i.test(cs.rayColor)) {
    console.error(`[COLOR-SCRIPT] FAILED ❌: invalid palette for ${m}`, cs);
    process.exit(1);
  }
}

console.log(`[COMPOSER-INVARIANTS] PASSED ✅ (${cases.length} duration + 3 lip-sync + 2 pacing + 2 walk-path + ${moods.length} color-script invariants verified)`);
