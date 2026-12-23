#!/usr/bin/env node
/**
 * @cinevec/engine v13.0 — `cinevec-lipsync` Real Audio-Waveform 24fps Envelope Extractor
 *
 * Scans an audio directory (e.g. `public/audio/v2`), decodes each `.mp3`/`.wav` via FFmpeg
 * into 2400Hz mono PCM, computes exact per-frame (24fps) normalized RMS vocal amplitude
 * arrays (`0.00..1.00`), and writes a deterministic JSON envelope map for 100% frame-accurate
 * real-audio lip-sync in Remotion without async WebAudio race conditions!
 *
 * Usage:
 *   node bin/cinevec-lipsync.mjs <audioDir> <outJsonPath> [publicRoot] [fps]
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const audioDir = path.resolve(process.argv[2] || "public/audio");
const outJson = path.resolve(process.argv[3] || "src/lipsync-envelopes.json");
const publicRoot = path.resolve(process.argv[4] || "public");
const fps = Number(process.argv[5] || 24);
const sampleRate = fps * 100; // 2400 Hz -> exactly 100 samples per video frame!

if (!fs.existsSync(audioDir)) {
  console.error(`[CINEVEC-LIPSYNC] Audio directory not found: ${audioDir}`);
  process.exit(1);
}

const audioFiles = fs
  .readdirSync(audioDir)
  .filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f))
  .sort();

const envelopes = {};

for (const file of audioFiles) {
  const fullPath = path.join(audioDir, file);
  const relKey = path.relative(publicRoot, fullPath).replace(/\\/g, "/");

  const pcm = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", fullPath, "-ac", "1", "-ar", String(sampleRate), "-f", "s16le", "-"],
    { maxBuffer: 64 * 1024 * 1024 }
  );

  const totalSamples = Math.floor(pcm.length / 2);
  const samplesPerFrame = Math.floor(sampleRate / fps);
  const frameCount = Math.ceil(totalSamples / samplesPerFrame);
  const rawRms = [];
  let maxRms = 1e-4;

  for (let f = 0; f < frameCount; f++) {
    const start = f * samplesPerFrame;
    const end = Math.min(totalSamples, start + samplesPerFrame);
    let sumSq = 0;
    const n = Math.max(1, end - start);
    for (let i = start; i < end; i++) {
      const sample = pcm.readInt16LE(i * 2) / 32768;
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / n);
    rawRms.push(rms);
    if (rms > maxRms) maxRms = rms;
  }

  // Normalize to 0..1 with slight soft-knee compression so quiet syllables still read clearly
  envelopes[relKey] = rawRms.map((v) => {
    const norm = Math.pow(Math.min(1, v / maxRms), 0.72);
    return +norm.toFixed(2);
  });
}

fs.mkdirSync(path.dirname(outJson), { recursive: true });
fs.writeFileSync(outJson, JSON.stringify(envelopes), "utf8");
console.log(
  `[CINEVEC-LIPSYNC] Extracted 24fps real-audio envelopes for ${audioFiles.length} file(s) -> ${outJson}`
);
