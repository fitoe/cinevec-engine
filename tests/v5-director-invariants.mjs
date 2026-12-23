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
  console.error("[V5-INVARIANTS] esbuild not found");
  process.exit(1);
}
const { build } = await import(pathToFileURL(esbuildPath).href);

const outBeats = path.join(ROOT, ".tmp-v5-beats.mjs");
const outAudit = path.join(ROOT, ".tmp-v5-audit.mjs");

await build({
  entryPoints: [path.join(ROOT, "src", "camera-beats.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: outBeats,
});
await build({
  entryPoints: [path.join(ROOT, "src", "continuity-audit.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: outAudit,
});

const { evaluateSpeakerTrackCamera, evaluateImpactShake } = await import(pathToFileURL(outBeats).href);
const { auditFilmContinuity } = await import(pathToFileURL(outAudit).href);
fs.unlinkSync(outBeats);
fs.unlinkSync(outAudit);

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

// 1. Speaker-Reactive Camera pans toward active speaker & returns to neutral in silence
const voiceCues = [
  { id: "v1", speaker: "LeftHero", text: "Hello", audioFile: "a.mp3", startFrame: 50, durationInFrames: 60 },
  { id: "v2", speaker: "RightHero", text: "Hi", audioFile: "b.mp3", startFrame: 150, durationInFrames: 60 },
];
const speakers = [
  { speaker: "LeftHero", x: 400 },
  { speaker: "RightHero", x: 880 },
];
const camSilent = evaluateSpeakerTrackCamera({ globalFrame: 10, voiceCues, speakers });
const camLeft = evaluateSpeakerTrackCamera({ globalFrame: 80, voiceCues, speakers });
const camRight = evaluateSpeakerTrackCamera({ globalFrame: 180, voiceCues, speakers });

assert(camSilent.panX === 0 && camSilent.zoom === 1, "Silent camera must stay neutral");
assert(camLeft.panX > 0 && camLeft.zoom > 1 && camLeft.activeSpeaker === "LeftHero", `Left speaker must pan stage right (got ${JSON.stringify(camLeft)})`);
assert(camRight.panX < 0 && camRight.zoom > 1 && camRight.activeSpeaker === "RightHero", `Right speaker must pan stage left (got ${JSON.stringify(camRight)})`);

// 2. Impact Trauma Shake decays smoothly to zero
const shakeBefore = evaluateImpactShake({ frame: 9, impactFrame: 10 });
const shakeHit = evaluateImpactShake({ frame: 11, impactFrame: 10, trauma: 0.8 });
const shakeAfter = evaluateImpactShake({ frame: 40, impactFrame: 10, decayFrames: 18 });
assert(shakeBefore.dx === 0 && shakeBefore.dy === 0, "Zero shake before impact");
assert(Math.abs(shakeHit.dx) > 0 || Math.abs(shakeHit.dy) > 0, "Non-zero shake right after impact");
assert(shakeAfter.dx === 0 && shakeAfter.dy === 0 && shakeAfter.rollDeg === 0, "Shake decays cleanly to 0");

// 3. Continuity Auditor detects monotony and rewards well-paced cinema
const monotone = auditFilmContinuity(
  Array.from({ length: 8 }, (_, i) => ({
    id: `M${i}`,
    durationInFrames: 120,
    kind: "narrative",
    cameraPreset: "static",
    mood: "gothic_tension",
  }))
);
assert(!monotone.passed && monotone.score < 70, `Monotone PPT film must fail audit (got score=${monotone.score})`);

const cinematic = auditFilmContinuity([
  { id: "T1", durationInFrames: 96, kind: "title", cameraPreset: "establishing_crane", mood: "winter_melancholy" },
  { id: "B1", durationInFrames: 64, kind: "broll", cameraPreset: "pan_reveal", mood: "winter_melancholy" },
  { id: "S1", durationInFrames: 180, kind: "narrative", cameraPreset: "dialogue_ots", mood: "gothic_tension" },
  { id: "M1", durationInFrames: 48, kind: "montage", cameraPreset: "dramatic_dolly", mood: "poison_dread" },
  { id: "S2", durationInFrames: 240, kind: "narrative", cameraPreset: "pull_back_finale", mood: "golden_triumph" },
]);
assert(cinematic.passed && cinematic.score >= 90, `Well-paced cinema film must score >=90 (got ${cinematic.score})`);

// 4. Native SVG blur guard on cinema-props.tsx
const propsSrc = fs.readFileSync(path.join(ROOT, "src", "cinema-props.tsx"), "utf8");
assert(!/<(g|polygon|rect)\b[^>]*style=\{\{\s*filter:\s*["'`]blur\(/.test(propsSrc), "cinema-props.tsx must use native SVG <filter>, never CSS blur");

if (failures.length > 0) {
  console.error("[V5-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V5-INVARIANTS] PASSED ✅ (speaker-track camera + trauma shake + continuity auditor + SVG blur guard)");
