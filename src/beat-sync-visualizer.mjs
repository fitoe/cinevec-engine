/**
 * @cinevec/engine v50.0 — BGM Beat-Sync Onset Detector & Pure-Vector Audio-Reactive Visualizer (`beat-sync-visualizer.mjs`)
 *
 * 1. `detectAudioBeatsFromEnvelope(env, fps, opts)` — Deterministic energy-flux onset/beat detection from 24fps PCM envelope
 * 2. `detectAudioBeatsFromFile(audioPath, opts)`    — Probes real MP3/WAV via `probeAudioEnvelope24fps` and extracts beats & BPM
 * 3. `snapChoreographyToBeats(shots, beats, opts)`  — Snaps shot cuts & KPI triggers onto nearest musical downbeats
 * 4. `renderAudioVisualizerOverlaySvg(spec, localT, globalT, audioLevel, audioEnv, fps)` — Pure-vector `"bars"` | `"radial"` | `"waveform"` visualizer (`0` blur, `0` bitmaps)
 */
import { probeAudioEnvelope24fps } from "./audio-first-sync.mjs";

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));

/**
 * Deterministic spectral-energy flux beat detector on a 24fps amplitude envelope (`0..1`).
 */
export function detectAudioBeatsFromEnvelope(env = [], fps = 24, opts = {}) {
  if (!Array.isArray(env) || env.length < 4) {
    return { beats: [], bpm: 0, frameCount: env?.length || 0 };
  }
  const minGapSec = Number(opts.minGapSec ?? 0.32); // <= ~187 BPM
  const minGapFrames = Math.max(2, Math.round(minGapSec * fps));
  const sensitivity = Number(opts.sensitivity ?? 1.28);

  // Compute positive energy flux (half-wave rectified first difference)
  const flux = new Array(env.length).fill(0);
  for (let i = 1; i < env.length; i++) {
    flux[i] = Math.max(0, Number(env[i] || 0) - Number(env[i - 1] || 0));
  }

  // Adaptive local moving average window (~0.5s)
  const win = Math.max(4, Math.round(fps * 0.5));
  const beats = [];
  let lastBeatFrame = -minGapFrames;

  for (let i = 1; i < flux.length - 1; i++) {
    const start = Math.max(0, i - win);
    const end = Math.min(flux.length, i + win + 1);
    let sum = 0;
    for (let j = start; j < end; j++) sum += flux[j];
    const localAvg = sum / Math.max(1, end - start);
    const isPeak = flux[i] > flux[i - 1] && flux[i] >= flux[i + 1];
    if (isPeak && flux[i] > Math.max(0.06, localAvg * sensitivity) && i - lastBeatFrame >= minGapFrames) {
      beats.push(Number((i / fps).toFixed(3)));
      lastBeatFrame = i;
    }
  }

  let bpm = 0;
  if (beats.length >= 2) {
    const diffs = [];
    for (let i = 1; i < beats.length; i++) diffs.push(beats[i] - beats[i - 1]);
    diffs.sort((a, b) => a - b);
    const med = diffs[Math.floor(diffs.length / 2)];
    if (med > 0.15) bpm = Math.round(60 / med);
  }

  return { beats, bpm, frameCount: env.length };
}

export function detectAudioBeatsFromFile(audioPath, opts = {}) {
  const fps = Number(opts.fps ?? 24);
  const env = probeAudioEnvelope24fps(audioPath, fps);
  return { ...detectAudioBeatsFromEnvelope(env, fps, opts), env };
}

/**
 * Snap shot cut boundaries (keeping first shot start & last shot end locked) onto nearest beat within `maxShiftSec`.
 */
export function snapShotTimingsToBeats(shots = [], beats = [], opts = {}) {
  if (!Array.isArray(shots) || shots.length < 2 || !Array.isArray(beats) || beats.length === 0) {
    return { shots, snappedCount: 0 };
  }
  const maxShift = Number(opts.maxShiftSec ?? 0.22);
  const minDur = Number(opts.minShotDurSec ?? 0.55);
  const out = shots.map((s) => ({ ...s }));
  let snappedCount = 0;

  for (let i = 0; i < out.length - 1; i++) {
    const boundary = Number(out[i].end || 0);
    let bestBeat = null;
    let bestDist = Infinity;
    for (const b of beats) {
      const d = Math.abs(b - boundary);
      if (d < bestDist) {
        bestDist = d;
        bestBeat = b;
      }
    }
    if (bestBeat !== null && bestDist <= maxShift) {
      const prevDur = bestBeat - Number(out[i].start || 0);
      const nextDur = Number(out[i + 1].end || 0) - bestBeat;
      if (prevDur >= minDur && nextDur >= minDur) {
        out[i].end = Number(bestBeat.toFixed(3));
        out[i + 1].start = Number(bestBeat.toFixed(3));
        out[i + 1].beat_snapped = true;
        snappedCount++;
      }
    }
  }
  return { shots: out, snappedCount };
}

/**
 * Pure-Vector 24fps Audio-Reactive Visualizer (`shot.audio_visualizer`)
 * Modes: `"bars"` | `"radial"` | `"waveform"`
 */
export function renderAudioVisualizerOverlaySvg(spec, localT = 0, globalT = 0, audioLevel = 0, audioEnv = null, fps = 24) {
  if (!spec) return "";
  const mode = String(spec.mode || "bars").toLowerCase();
  const box = spec.box || { x: 160, y: 550, w: 960, h: 110 };
  const bx = Number(box.x ?? 160), by = Number(box.y ?? 550);
  const bw = Math.max(120, Number(box.w ?? 960)), bh = Math.max(50, Number(box.h ?? 110));
  const color = spec.color || "#38bdf8";
  const accent = spec.accent || "#f472b6";
  const barsCount = Math.max(8, Math.min(48, Number(spec.bars ?? 28)));
  const t = Math.max(0, Number(globalT || localT || 0));
  const baseEnergy = Math.max(0.18, clamp01(audioLevel));

  // Sample deterministic pseudo-spectrum modulated by real audioLevel / audioEnv
  const sampleBand = (idx) => {
    let envBoost = baseEnergy;
    if (Array.isArray(audioEnv) && audioEnv.length > 0) {
      const fIdx = Math.max(0, Math.min(audioEnv.length - 1, Math.floor(t * fps) + (idx % 5) - 2));
      envBoost = Math.max(0.16, clamp01(Number(audioEnv[fIdx] || 0) * 1.15));
    }
    const wave = 0.45 + 0.55 * Math.abs(Math.sin(t * (3.4 + (idx % 7) * 0.65) + idx * 0.52));
    const arch = 1 - Math.abs((idx / Math.max(1, barsCount - 1)) - 0.5) * 0.85;
    return clamp01(envBoost * wave * arch * 1.35);
  };

  if (mode === "radial") {
    const cx = bx + bw * 0.5, cy = by + bh * 0.5;
    const baseR = Math.min(bw, bh) * 0.28;
    const maxLen = Math.min(bw, bh) * 0.2;
    let rays = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${baseR.toFixed(1)}" fill="none" stroke="${color}" stroke-opacity="0.35" stroke-width="2"/>`;
    for (let i = 0; i < barsCount; i++) {
      const ang = (i / barsCount) * Math.PI * 2 - Math.PI / 2;
      const amp = sampleBand(i);
      const r1 = baseR + 4;
      const r2 = r1 + 6 + amp * maxLen;
      const x1 = cx + Math.cos(ang) * r1, y1 = cy + Math.sin(ang) * r1;
      const x2 = cx + Math.cos(ang) * r2, y2 = cy + Math.sin(ang) * r2;
      rays += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${i % 3 === 0 ? accent : color}" stroke-width="3.4" stroke-linecap="round"/>`;
    }
    return `<g data-audio-visualizer="radial">${rays}</g>`;
  }

  if (mode === "waveform") {
    const pts = [];
    const midY = by + bh * 0.5;
    for (let i = 0; i <= barsCount * 2; i++) {
      const frac = i / (barsCount * 2);
      const x = bx + frac * bw;
      const amp = sampleBand(i % barsCount);
      const sign = i % 2 === 0 ? 1 : -1;
      const y = midY + sign * amp * (bh * 0.44);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `<g data-audio-visualizer="waveform">
      <line x1="${bx}" y1="${midY.toFixed(1)}" x2="${bx + bw}" y2="${midY.toFixed(1)}" stroke="${color}" stroke-opacity="0.22" stroke-width="1.5"/>
      <polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
    </g>`;
  }

  // Default: symmetric equalizer bars
  const gap = 5;
  const barW = Math.max(4, (bw - gap * (barsCount - 1)) / barsCount);
  let barsSvg = "";
  for (let i = 0; i < barsCount; i++) {
    const amp = sampleBand(i);
    const h = Math.max(6, amp * (bh - 10));
    const x = bx + i * (barW + gap);
    const y = by + bh - h;
    barsSvg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, barW / 2).toFixed(1)}" fill="${i % 4 === 0 ? accent : color}" opacity="${(0.55 + amp * 0.45).toFixed(2)}"/>`;
  }
  return `<g data-audio-visualizer="bars">${barsSvg}</g>`;
}
