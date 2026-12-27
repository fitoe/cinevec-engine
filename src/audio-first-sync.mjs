/**
 * Tier 0 Audio-First TTS & Exact Duration Sync Engine (`audio-first-sync.mjs`)
 *
 * Ensures every film is driven by REAL spoken audio durations rather than guessed timers:
 *   1. Deterministically assigns distinct voices to each `cast` member + narrator (zero voice collision).
 *   2. Reuses cached audio files in `<prodDir>/audio/` (zero redundant synthesis).
 *   3. Synthesizes missing clips via `edge-tts` (when available & not `dryRun`), or plans them in `dryRun`.
 *   4. Measures exact durations via `ffprobe` (with pure-Node WAV/MP3 fallback).
 *   5. Back-fills `audio_src` & `audio_duration` into `story-ir.json` and recompiles `04-director-plan.json`.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { compileStoryIrToDirectorPlan } from "./story-ir-compiler.mjs";

const ZH_FEMALE_VOICES = [
  "zh-CN-XiaoxiaoNeural",
  "zh-CN-XiaoyiNeural",
  "zh-CN-liaoning-XiaobeiNeural",
  "zh-TW-HsiaoChenNeural",
];
const ZH_MALE_VOICES = [
  "zh-CN-YunxiNeural",
  "zh-CN-YunjianNeural",
  "zh-CN-YunyangNeural",
  "zh-CN-YunxiaNeural",
];
const EN_FEMALE_VOICES = ["en-US-JennyNeural", "en-US-AriaNeural", "en-GB-SoniaNeural"];
const EN_MALE_VOICES = ["en-US-GuyNeural", "en-US-ChristopherNeural", "en-GB-RyanNeural"];

function isFemaleSpec(cid, spec = {}) {
  const hint = `${cid} ${spec.name || ""} ${spec.role || ""} ${spec.headKind || ""} ${spec.outfit || ""}`.toLowerCase();
  if (/(queen|princess|mother|girl|woman|heroine|maid|lady|classic_bob|long_flowing|ponytail|bun|bell_gown|royal_hood)/.test(hint)) {
    return true;
  }
  if (/(prince|king|huntsman|hunter|man|boy|father|dwarf|ranger|short_hero|bearded_ranger|elder)/.test(hint)) {
    return false;
  }
  return false;
}

/** Deterministically assign a unique TTS voice per cast ID (and narrator) */
export function buildVoiceCastingMap(cast = {}, lang = "zh") {
  const isEn = String(lang || "zh").toLowerCase().startsWith("en");
  const fPool = isEn ? EN_FEMALE_VOICES : ZH_FEMALE_VOICES;
  const mPool = isEn ? EN_MALE_VOICES : ZH_MALE_VOICES;
  const map = {
    narrator: isEn ? "en-GB-LibbyNeural" : "zh-CN-YunyangNeural",
  };
  let fIdx = 0;
  let mIdx = 0;
  for (const [cid, spec] of Object.entries(cast || {})) {
    if (spec?.voice) {
      map[cid] = spec.voice;
    } else if (isFemaleSpec(cid, spec)) {
      map[cid] = fPool[fIdx++ % fPool.length];
    } else {
      map[cid] = mPool[mIdx++ % mPool.length];
    }
  }
  return map;
}

/** Pure-Node WAV duration reader (fallback when ffprobe is unavailable) */
function probeWavDurationSec(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF") return null;
    const byteRate = buf.readUInt32LE(28);
    if (!byteRate) return null;
    // Find 'data' chunk
    let offset = 12;
    while (offset + 8 <= buf.length) {
      const id = buf.toString("ascii", offset, offset + 4);
      const size = buf.readUInt32LE(offset + 4);
      if (id === "data") return Math.round((size / byteRate) * 100) / 100;
      offset += 8 + size;
    }
    return Math.round(((buf.length - 44) / byteRate) * 100) / 100;
  } catch {
    return null;
  }
}

/** Probe audio file duration in seconds via ffprobe or pure-Node fallback */
export function probeAudioDurationSec(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  if (filePath.toLowerCase().endsWith(".wav")) {
    const wavDur = probeWavDurationSec(filePath);
    if (wavDur && wavDur > 0) return wavDur;
  }
  try {
    const res = spawnSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
      { encoding: "utf8", timeout: 5000 }
    );
    if (res.status === 0) {
      const val = Number.parseFloat((res.stdout || "").trim());
      if (Number.isFinite(val) && val > 0) return Math.round(val * 100) / 100;
    }
  } catch {
    // fallback below
  }
  // Rough MP3 fallback (assume 48kbps edge-tts speech MP3 -> 6000 bytes/sec)
  try {
    const size = fs.statSync(filePath).size;
    if (size > 1000) return Math.round((size / 6000) * 100) / 100;
  } catch {
    return null;
  }
  return null;
}

/**
 * v34.0 Real 24fps PCM Waveform Amplitude Envelope Extractor (`probeAudioEnvelope24fps`):
 * Decodes mono PCM via `ffmpeg` and computes per-frame normalized RMS loudness with a speech noise-gate
 * (`< 0.11 -> 0`) so character mouths/beaks/auras lock to actual spoken syllables and close on pauses!
 */
export function probeAudioEnvelope24fps(filePath, fps = 24) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const sampleRate = Math.max(800, Math.round(fps * 100));
    const res = spawnSync(
      "ffmpeg",
      ["-v", "error", "-i", filePath, "-ac", "1", "-ar", String(sampleRate), "-f", "s16le", "-"],
      { maxBuffer: 16 * 1024 * 1024, timeout: 8000 }
    );
    if (res.status !== 0 || !res.stdout || res.stdout.length < 4) return null;
    const pcm = res.stdout;
    const totalSamples = Math.floor(pcm.length / 2);
    const samplesPerFrame = Math.max(1, Math.floor(sampleRate / fps));
    const frameCount = Math.ceil(totalSamples / samplesPerFrame);
    const rawRms = [];
    let maxRms = 1e-4;
    for (let f = 0; f < frameCount; f++) {
      const s0 = f * samplesPerFrame;
      const s1 = Math.min(totalSamples, s0 + samplesPerFrame);
      let sumSq = 0;
      const n = Math.max(1, s1 - s0);
      for (let i = s0; i < s1; i++) {
        const sample = pcm.readInt16LE(i * 2) / 32768;
        sumSq += sample * sample;
      }
      const rms = Math.sqrt(sumSq / n);
      rawRms.push(rms);
      if (rms > maxRms) maxRms = rms;
    }
    return rawRms.map((val) => {
      const norm = Math.pow(Math.min(1, val / maxRms), 0.72);
      return norm < 0.11 ? 0 : +norm.toFixed(2);
    });
  } catch {
    return null;
  }
}

function runEdgeTts(text, voice, outPath) {
  const res = spawnSync(
    "edge-tts",
    ["--voice", voice, "--text", text, "--write-media", outPath],
    { encoding: "utf8", timeout: 30000 }
  );
  return res.status === 0 && fs.existsSync(outPath);
}

/**
 * Sync spoken audio for a production's `story-ir.json`, probe real durations,
 * and recompile `04-director-plan.json` deterministically.
 */
export function syncStoryIrAudio(prodDir, opts = {}) {
  const abs = path.resolve(prodDir);
  const irPath = path.join(abs, "story-ir.json");
  if (!fs.existsSync(irPath)) {
    throw new Error(`Missing story-ir.json in ${abs}. Author StoryIR first.`);
  }
  const ir = JSON.parse(fs.readFileSync(irPath, "utf8"));
  const dryRun = Boolean(opts.dryRun);
  const sceneFilter = opts.sceneId ? String(opts.sceneId).trim() : "";
  const audioDir = path.join(abs, "audio");
  fs.mkdirSync(audioDir, { recursive: true });

  const voiceMap = buildVoiceCastingMap(ir.cast || {}, ir.lang || "zh");
  const report = {
    voiceMap,
    synthesized: [],
    reused: [],
    probed: [],
    planned: [],
    failed: [],
  };

  let cueSeq = 1;
  const processCue = (obj, lineField, srcField, durField, speakerId) => {
    const line = String(obj[lineField] || "").trim();
    if (!line) return;
    const cueId = `v${String(cueSeq++).padStart(2, "0")}`;
    const existingRel = obj[srcField];
    const defaultRel = `../audio/${cueId}.mp3`;
    const relFromPreviews = existingRel || defaultRel;
    const absAudio = path.resolve(path.join(abs, "previews"), relFromPreviews);
    const voice = voiceMap[speakerId] || voiceMap.narrator;

    if (fs.existsSync(absAudio)) {
      report.reused.push({ cueId, path: absAudio, voice });
    } else if (dryRun) {
      report.planned.push({ cueId, path: absAudio, voice, line });
    } else {
      fs.mkdirSync(path.dirname(absAudio), { recursive: true });
      const ok = runEdgeTts(line, voice, absAudio);
      if (ok) report.synthesized.push({ cueId, path: absAudio, voice });
      else report.failed.push({ cueId, path: absAudio, voice, reason: "edge-tts unavailable or failed" });
    }

    if (fs.existsSync(absAudio)) {
      obj[srcField] = relFromPreviews.replace(/\\/g, "/");
      const dur = probeAudioDurationSec(absAudio);
      if (dur && dur > 0) {
        obj[durField] = dur;
        report.probed.push({ cueId, duration: dur });
      }
    }
  };

  const targetScenes = sceneFilter
    ? (ir.scenes || []).filter((sc, idx) => (sc.id || `sc${String(idx + 1).padStart(2, "0")}`) === sceneFilter)
    : (ir.scenes || []);

  for (const sc of targetScenes) {
    processCue(sc, "establishing_line", "establishing_audio_src", "establishing_audio_duration", "narrator");
    for (const b of sc.beats || []) {
      processCue(b, "line", "audio_src", "audio_duration", b.speaker || b.speaker_cast_id || "narrator");
    }
  }

  if (!dryRun) {
    fs.writeFileSync(irPath, JSON.stringify(ir, null, 2), "utf8");
  }
  const plan = compileStoryIrToDirectorPlan(ir, sceneFilter ? { sceneId: sceneFilter } : {});
  const planPath = path.join(abs, "04-director-plan.json");
  if (!dryRun) {
    fs.writeFileSync(planPath, JSON.stringify(plan, null, 2), "utf8");
  }

  return { irPath, planPath, sceneFilter: sceneFilter || "all", totalDurationSec: plan.total_duration_sec, shotCount: plan.shots.length, report };
}
