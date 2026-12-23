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
  console.error("[V10-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outParser = path.join(ROOT, ".tmp-v10-parser.mjs");
const outInfo = path.join(ROOT, ".tmp-v10-info.mjs");
const outManifest = path.join(ROOT, ".tmp-v10-manifest.mjs");

await build({ entryPoints: [path.join(ROOT, "src", "script-parser.ts")], bundle: true, format: "esm", platform: "node", outfile: outParser });
await build({ entryPoints: [path.join(ROOT, "src", "engine-info.ts")], bundle: true, format: "esm", platform: "node", outfile: outInfo });
await build({ entryPoints: [path.join(ROOT, "src", "manifest-export.ts")], bundle: true, format: "esm", platform: "node", outfile: outManifest });

const { parseScreenplay, estimateReadingFrames } = await import(pathToFileURL(outParser).href);
const { CINEVEC_ENGINE_VERSION, ENGINE_CAPABILITIES } = await import(pathToFileURL(outInfo).href);
const { exportFilmManifest } = await import(pathToFileURL(outManifest).href);

fs.unlinkSync(outParser);
fs.unlinkSync(outInfo);
fs.unlinkSync(outManifest);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Engine Version & Capability Registry
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
assert(CINEVEC_ENGINE_VERSION === pkg.version, `CINEVEC_ENGINE_VERSION (${CINEVEC_ENGINE_VERSION}) must match package.json (${pkg.version})`);
assert(ENGINE_CAPABILITIES.length >= 20, `Expected >=20 registered engine capabilities (got ${ENGINE_CAPABILITIES.length})`);

// 2. End-to-End Screenplay -> Reading Frames -> Production Manifest Pipeline
const sampleScript = `
# Test Screenplay
[SCENE: 乌木窗边 | mood=winter_melancholy | camera=establishing_crane]
生母王后: 但愿我能有一个孩子，肌肤如雪一般洁白。

[SCENE: 密林月夜 | mood=gothic_tension | camera=dialogue_ots]
皇家猎人: 快往七座山那边跑吧，可怜的孩子！
白雪公主: 谢谢你的仁慈。

[SCENE: 阳光婚宴 | mood=golden_triumph | camera=pull_back_finale]
旁白: 从此，白雪与王子幸福相伴。
`;

const parsed = parseScreenplay(sampleScript, 24);
assert(parsed.length === 3, `Expected 3 parsed scenes (got ${parsed.length})`);
assert(parsed[1].mood === "gothic_tension" && parsed[1].camera === "dialogue_ots", "Scene metadata parsed accurately");
assert(parsed[1].lines.length === 2, `Scene 2 must have 2 dialogue lines (got ${parsed[1].lines.length})`);
assert(estimateReadingFrames("测试台词", 24) >= 43, "Minimum reading duration floor enforced");

const manifest = exportFilmManifest({
  title: "Pipeline Test",
  fps: 24,
  shots: parsed.map((b, i) => ({
    id: `S${i + 1}`,
    name: b.heading,
    durationInFrames: b.estimatedTotalFrames,
    transition: i > 0 ? "fade" : "cut",
    transitionFrames: 14,
    kind: "narrative",
    cameraPreset: b.camera,
    mood: b.mood,
  })),
  voiceCues: [],
});
assert(manifest.shots.length === 3 && manifest.totalFrames > 150, `Manifest compiled cleanly (totalFrames=${manifest.totalFrames})`);
assert(manifest.continuity.passed, `Parsed screenplay manifest must pass continuity audit (score=${manifest.continuity.score})`);

if (failures.length > 0) {
  console.error("[V10-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log(
  `[V10-INVARIANTS] PASSED ✅ (v${CINEVEC_ENGINE_VERSION} · ${ENGINE_CAPABILITIES.length} capabilities · end-to-end Screenplay->Manifest->Continuity pipeline)`
);
