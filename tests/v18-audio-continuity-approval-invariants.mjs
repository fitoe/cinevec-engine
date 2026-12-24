import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildVoiceCastingMap, probeAudioDurationSec, syncStoryIrAudio } from "../src/audio-first-sync.mjs";
import { auditProductionContinuity, buildContactSheetHtml, readAssetApproval, writeAssetApproval } from "../src/continuity-auditor.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";

console.log("=== Running v18 Audio-First Sync, Continuity Auditor & Interactive Approval Invariants ===");

// Helper: write a minimal valid 16-bit PCM mono WAV of exact duration
function writeSilentWav(fp, durationSec = 2.5, sampleRate = 16000) {
  const numSamples = Math.round(durationSec * sampleRate);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, buf);
}

// 1. Voice casting uniqueness
const cast = {
  princess: { name: "Snow", headKind: "classic_bob", outfit: "bell_gown", colors: { top: "#1f3c88", bottom: "#f5c542" } },
  queen: { name: "Queen", headKind: "royal_hood", outfit: "robe", colors: { top: "#4a1c5c", bottom: "#1d1226" } },
  huntsman: { name: "Hunter", headKind: "bearded_ranger", outfit: "tunic", colors: { top: "#4f3a25", bottom: "#2b241d" } },
};
const voiceMap = buildVoiceCastingMap(cast, "zh");
assert.notEqual(voiceMap.princess, voiceMap.queen, "Two female characters must receive distinct TTS voices");
assert.notEqual(voiceMap.princess, voiceMap.huntsman, "Female & male characters must receive distinct voices");
assert.ok(voiceMap.narrator, "Narrator voice must be assigned");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v18-"));
try {
  // 2. Exact WAV duration probe + Audio-First StoryIR sync
  const wavPath = path.join(tmpDir, "audio", "v01.wav");
  writeSilentWav(wavPath, 3.25);
  assert.equal(probeAudioDurationSec(wavPath), 3.25, "WAV duration probe must match exact 3.25s");

  const ir = {
    schema: "cinevec.story-ir/v1",
    title: "v18 Audio Sync Test",
    cast,
    stages: {
      hall: { preset: "grand_hall", atmosphere: "none" },
      woods: { preset: "forest", atmosphere: "fireflies" },
    },
    scenes: [
      {
        id: "sc01",
        stage_id: "hall",
        establishing_line: "宫殿深处烛火摇曳。",
        establishing_audio_src: "../audio/v01.wav",
        beats: [
          { kind: "dialogue", speaker: "queen", actors: ["queen", "huntsman"], line: "带她去森林深处。", audio_src: "../audio/v01.wav" },
          { kind: "dialogue", speaker: "huntsman", actors: ["queen", "huntsman"], line: "遵命，陛下。", audio_src: "../audio/v01.wav" },
          { kind: "reaction", speaker: "queen", intensity: "climax", line: "记住，绝不许心软。", audio_src: "../audio/v01.wav" },
        ],
      },
      {
        id: "sc02",
        stage_id: "woods",
        establishing_line: "幽暗的森林里萤火微明。",
        establishing_audio_src: "../audio/v01.wav",
        beats: [
          { kind: "action", actors: [{ id: "princess", action: "walk" }, { id: "huntsman", action: "walk" }], line: "二人缓步走入林间。", audio_src: "../audio/v01.wav" },
          { kind: "dialogue", speaker: "princess", actors: ["princess", "huntsman"], line: "这里好安静啊。", audio_src: "../audio/v01.wav" },
          { kind: "dialogue", speaker: "huntsman", actors: ["princess", "huntsman"], line: "快逃吧，别回头！", audio_src: "../audio/v01.wav" },
        ],
      },
    ],
  };
  fs.writeFileSync(path.join(tmpDir, "story-ir.json"), JSON.stringify(ir, null, 2), "utf8");

  const synced = syncStoryIrAudio(tmpDir, { dryRun: false });
  assert.equal(synced.report.probed.length, 8, "All 8 reused cues must be probed");
  const plan = JSON.parse(fs.readFileSync(synced.planPath, "utf8"));
  assert.equal(gateDirectorPlan(plan).passed, true, "Audio-synced compiled plan must pass gateDirectorPlan");

  // 3. Continuity Audit (clean pass + 180-degree axis break detection)
  const cleanAudit = auditProductionContinuity(tmpDir);
  assert.equal(cleanAudit.passed, true, `Clean compiled plan must pass continuity audit: ${cleanAudit.issues.join("; ")}`);

  // Intentionally break 180-degree axis on sh03
  const brokenPlan = structuredClone(plan);
  const s2 = brokenPlan.shots.find((s) => s.id === "sh02");
  const s3 = brokenPlan.shots.find((s) => s.id === "sh03");
  if (s2 && s3 && s3.actors.length === 2) {
    const tmpX = s3.actors[0].x;
    s3.actors[0].x = s3.actors[1].x;
    s3.actors[1].x = tmpX;
    fs.writeFileSync(synced.planPath, JSON.stringify(brokenPlan, null, 2));
    const brokenAudit = auditProductionContinuity(tmpDir);
    assert.equal(brokenAudit.passed, false, "180-degree actor swap must be caught by continuity auditor");
    // Restore clean plan
    fs.writeFileSync(synced.planPath, JSON.stringify(plan, null, 2));
  }

  // 4. Interactive ASSET_APPROVAL.json workflow
  assert.equal(readAssetApproval(tmpDir).status, "PENDING");
  writeAssetApproval(tmpDir, { status: "REJECTED", rejected_items: { hall: "灯光偏暗" } });
  assert.equal(readAssetApproval(tmpDir).status, "REJECTED");
  assert.equal(readAssetApproval(tmpDir).rejected_items.hall, "灯光偏暗");
  writeAssetApproval(tmpDir, { status: "APPROVED" });
  assert.equal(readAssetApproval(tmpDir).status, "APPROVED");

  // 5. Visual Contact Sheet generation
  const rtCode = fs.readFileSync(new URL("../src/flat-vector-runtime.mjs", import.meta.url), "utf8")
    .replace(/\bexport\s+(?=(function|const|let|var)\b)/g, "");
  const csPath = buildContactSheetHtml(tmpDir, undefined, rtCode);
  assert.equal(fs.existsSync(csPath), true, "Contact sheet HTML must be generated");
  const csHtml = fs.readFileSync(csPath, "utf8");
  assert.ok(csHtml.includes("CONTINUITY PASS") && csHtml.includes("sh01"), "Contact sheet must render shots and pass badge");

  console.log(`[PASS] v18 Audio-First Sync, Continuity Audit, Interactive Approval & Contact Sheet verified (${synced.shotCount} shots, ${synced.totalDurationSec}s).`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
