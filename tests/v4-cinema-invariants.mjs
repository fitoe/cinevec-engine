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
  console.error("[V4-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outSound = path.join(ROOT, ".tmp-v4-sound.mjs");
const outDsl = path.join(ROOT, ".tmp-v4-dsl.mjs");

await build({
  entryPoints: [path.join(ROOT, "src", "sound-design.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: outSound,
});
const noopPlugin = {
  name: "noop-remotion",
  setup(b) {
    b.onResolve({ filter: /^(react|remotion|@remotion\/.*)$/ }, (args) => ({
      path: args.path,
      namespace: "noop",
    }));
    b.onLoad({ filter: /.*/, namespace: "noop" }, () => ({
      contents: "export default {}; export const AbsoluteFill=()=>null; export const Audio=()=>null; export const Sequence=()=>null; export const staticFile=(s)=>s; export const useCurrentFrame=()=>0; export const useVideoConfig=()=>({durationInFrames:100}); export const interpolate=(v)=>v; export const TransitionSeries={}; export const linearTiming=()=>({}); export const fade=()=>({}); export const slide=()=>({});",
      loader: "js",
    }));
  },
};

await build({
  entryPoints: [path.join(ROOT, "src", "storyboard-dsl.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  plugins: [noopPlugin],
  outfile: outDsl,
});

const { evaluateAudioDucking } = await import(pathToFileURL(outSound).href);
const { compileStoryboard } = await import(pathToFileURL(outDsl).href);
fs.unlinkSync(outSound);
fs.unlinkSync(outDsl);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Audio Ducking Smooth Attack / Hold / Release / Tail Fade
const cues = [{ startFrame: 100, durationFrames: 80 }];
const vSilent = evaluateAudioDucking(50, cues, { baseVolume: 0.4, duckedVolume: 0.3, totalFrames: 400 });
const vAttack = evaluateAudioDucking(95, cues, { baseVolume: 0.4, duckedVolume: 0.3, attackFrames: 10, totalFrames: 400 });
const vMidSpeech = evaluateAudioDucking(140, cues, { baseVolume: 0.4, duckedVolume: 0.3, totalFrames: 400 });
const vTailEnd = evaluateAudioDucking(400, cues, { baseVolume: 0.4, duckedVolume: 0.3, fadeOutFrames: 36, totalFrames: 400 });

assert(Math.abs(vSilent - 0.4) < 1e-4, `Silent frame must be full baseVolume (got ${vSilent})`);
assert(vAttack < vSilent && vAttack > vMidSpeech, `Attack ramp must smoothly transition (silent=${vSilent}, attack=${vAttack}, mid=${vMidSpeech})`);
assert(Math.abs(vMidSpeech - 0.12) < 1e-4, `Mid-speech must duck to base*ducked (got ${vMidSpeech})`);
assert(vTailEnd === 0, `Tail end must fade cleanly to 0 (got ${vTailEnd})`);

// 2. Storyboard Compiler DSL: Shot-Relative Voice Lockstep (Zero Drift!)
const compiled = compileStoryboard([
  { id: "S1", durationInFrames: 100, render: () => null },
  {
    id: "S2",
    durationInFrames: 120,
    transition: "fade",
    transitionFrames: 14,
    voices: [
      { id: "v1", speaker: "A", text: "Hi", audioFile: "a.mp3", offsetFrames: 10, durationInFrames: 60 },
    ],
    render: () => null,
  },
  { id: "S3", durationInFrames: 80, transition: "fade", transitionFrames: 10, render: () => null },
]);

assert(compiled.startMap.S1 === 0, "S1 starts at 0");
assert(compiled.startMap.S2 === 86, `S2 must start at 100 - 14 = 86 (got ${compiled.startMap.S2})`);
assert(compiled.startMap.S3 === 196, `S3 must start at 86 + 120 - 10 = 196 (got ${compiled.startMap.S3})`);
assert(compiled.totalFrames === 276, `Total frames must equal 276 (got ${compiled.totalFrames})`);
assert(compiled.voiceCues[0].startFrame === 96, `Voice v1 must lock to S2.startFrame + 10 = 96 (got ${compiled.voiceCues[0].startFrame})`);

if (failures.length > 0) {
  console.error("[V4-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V4-INVARIANTS] PASSED ✅ (smooth audio ducking + shot-relative storyboard compiler zero-drift invariants)");
