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
  console.error("[V13-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const noopPlugin = {
  name: "noop-remotion",
  setup(b) {
    b.onResolve({ filter: /^(react|remotion|@remotion\/.*)$/ }, (args) => ({ path: args.path, namespace: "noop" }));
    b.onLoad({ filter: /.*/, namespace: "noop" }, () => ({
      contents: "export default {}; export const AbsoluteFill=()=>null; export const Audio=()=>null; export const Sequence=()=>null; export const staticFile=(s)=>s; export const useCurrentFrame=()=>0; export const useVideoConfig=()=>({durationInFrames:100}); export const interpolate=(v)=>v; export const TransitionSeries={}; export const linearTiming=()=>({}); export const fade=()=>({}); export const slide=()=>({});",
      loader: "js",
    }));
  },
};

const outEnv = path.join(ROOT, ".tmp-v13-env.mjs");
const outFoley = path.join(ROOT, ".tmp-v13-foley.mjs");

await build({ entryPoints: [path.join(ROOT, "src", "audio-envelope.ts")], bundle: true, format: "esm", platform: "node", plugins: [noopPlugin], outfile: outEnv });
await build({ entryPoints: [path.join(ROOT, "src", "foley-engine.ts")], bundle: true, format: "esm", platform: "node", outfile: outFoley });

const { evaluateRealSpeechEnvelope } = await import(pathToFileURL(outEnv).href);
const { AMBIENT_BED_PRESETS, planFoleyCues } = await import(pathToFileURL(outFoley).href);
fs.unlinkSync(outEnv);
fs.unlinkSync(outFoley);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Real-waveform noise-gate & peak tracking
const voiceCues = [
  { id: "v1", speaker: "SnowWhite", text: "Hi", audioFile: "audio/test.mp3", startFrame: 100, durationInFrames: 20 },
];
const envMap = {
  "audio/test.mp3": [0, 0, 0.02, 0.85, 0.92, 0.78, 0.01, 0, 0, 0.65],
};
const pauseVal = evaluateRealSpeechEnvelope(100, voiceCues, "SnowWhite", envMap);
const peakVal = evaluateRealSpeechEnvelope(104, voiceCues, "SnowWhite", envMap);
const silentSpeaker = evaluateRealSpeechEnvelope(104, voiceCues, "Queen", envMap);

assert(pauseVal === 0, `Noise-gate must close mouth on real silence pause (got ${pauseVal})`);
assert(peakVal > 0.75 && peakVal <= 1, `Real vocal peak must open mouth cleanly (got ${peakVal})`);
assert(silentSpeaker === 0, "Non-speaking character must stay closed");

// 2. Ambient beds cover all 9 ColorScript moods & Foley planner sorts cues
assert(Object.keys(AMBIENT_BED_PRESETS).length === 9, `Expected 9 ambient bed presets (got ${Object.keys(AMBIENT_BED_PRESETS).length})`);
const foley = planFoleyCues([
  { id: "f2", kind: "magic_chime", frame: 200, audioFile: "sfx/chime.mp3" },
  { id: "f1", kind: "footstep_run", frame: 50, audioFile: "sfx/step.mp3" },
]);
assert(foley[0].id === "f1" && foley[0].startFrame === 50 && foley[1].durationInFrames === 48, "planFoleyCues sorts & assigns default durations");
assert(fs.existsSync(path.join(ROOT, "bin", "cinevec-lipsync.mjs")), "bin/cinevec-lipsync.mjs must exist");

if (failures.length > 0) {
  console.error("[V13-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V13-INVARIANTS] PASSED ✅ (real-waveform 24fps lip-sync + noise-gate + 9 ambient beds + Foley scheduler)");
