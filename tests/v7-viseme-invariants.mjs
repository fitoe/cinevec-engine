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
  console.error("[V7-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outViseme = path.join(ROOT, ".tmp-v7-viseme.mjs");
const outManifest = path.join(ROOT, ".tmp-v7-manifest.mjs");

await build({
  entryPoints: [path.join(ROOT, "src", "viseme-engine.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: outViseme,
});
await build({
  entryPoints: [path.join(ROOT, "src", "manifest-export.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: outManifest,
});

const { evaluateViseme } = await import(pathToFileURL(outViseme).href);
const { exportFilmManifest, formatTimecode } = await import(pathToFileURL(outManifest).href);
fs.unlinkSync(outViseme);
fs.unlinkSync(outManifest);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Multi-Viseme Lip-Sync checks
const silent = evaluateViseme({ frame: 10, speechEnergy: 0 });
assert(silent.shape === "closed" && silent.openness === 0, "Silence must yield closed viseme");

const shapesSeen = new Set();
for (let f = 0; f < 30; f += 3) {
  const v = evaluateViseme({ frame: f, speechEnergy: 0.85, emotion: "neutral" });
  shapesSeen.add(v.shape);
  assert(v.openness > 0 && v.openness <= 1, `Active viseme openness must be in (0,1] (got ${v.openness})`);
}
assert(shapesSeen.size >= 4, `Expected >=4 distinct viseme shapes across syllables (got ${[...shapesSeen].join(",")})`);

// 2. Timecode & Production Manifest Exporter checks
assert(formatTimecode(0, 24) === "00:00.00", "Frame 0 -> 00:00.00");
assert(formatTimecode(1465, 24) === "01:01.01", `Frame 1465 -> 01:01.01 (got ${formatTimecode(1465, 24)})`);

const manifest = exportFilmManifest({
  title: "Test Film",
  fps: 24,
  shots: [
    { id: "S1", name: "Open", durationInFrames: 96, kind: "title", cameraPreset: "establishing_crane", mood: "winter_melancholy" },
    { id: "S2", name: "Dialogue", durationInFrames: 144, transition: "fade", transitionFrames: 14, kind: "narrative", cameraPreset: "dialogue_ots", mood: "gothic_tension" },
  ],
  voiceCues: [
    { id: "v1", speaker: "Hero", text: "Hello", audioFile: "a.mp3", startFrame: 100, durationInFrames: 48 },
  ],
});
assert(manifest.totalFrames === 226, `Manifest totalFrames must equal 96 + 144 - 14 = 226 (got ${manifest.totalFrames})`);
assert(manifest.shots[1].startFrame === 82, `Shot S2 must start at 82 (got ${manifest.shots[1].startFrame})`);
assert(manifest.dialogue.length === 1 && manifest.dialogue[0].startTimecode === "00:04.04", "Dialogue timecode matches");

// 3. Scene Templates SVG blur guard
const tplSrc = fs.readFileSync(path.join(ROOT, "src", "scene-templates.tsx"), "utf8");
assert(tplSrc.includes("export const CinematicSceneShell"), "scene-templates.tsx must export CinematicSceneShell");
assert(!/<(g|polygon|rect)\b[^>]*style=\{\{\s*filter:\s*["'`]blur\(/.test(tplSrc), "scene-templates.tsx must not use CSS blur on SVG primitives");

if (failures.length > 0) {
  console.error("[V7-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V7-INVARIANTS] PASSED ✅ (multi-viseme lip-sync + production manifest exporter + scene templates)");
