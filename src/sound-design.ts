/**
 * @cinevec/engine v4.0 — Procedural Audio Ducking & Soundscape Mixing Engine
 *
 * Automatically ducks BGM / ambient beds smoothly underneath dialogue speech envelopes
 * and swells music cleanly during silent B-Roll / montage breathers.
 */

export interface AudioDuckingCue {
  startFrame: number;
  durationFrames: number;
}

export interface AudioDuckingOptions {
  /** Base un-ducked music volume (default 1.0) */
  baseVolume?: number;
  /** Target ducked volume multiplier while dialogue plays (default 0.34 = ~ -9.3 dB) */
  duckedVolume?: number;
  /** Smooth ramp-down frames before speech starts (default 10 frames = ~0.42s) */
  attackFrames?: number;
  /** Smooth ramp-up frames after speech ends (default 18 frames = ~0.75s) */
  releaseFrames?: number;
  /** Fade-in frames at start of film (default 24) */
  fadeInFrames?: number;
  /** Fade-out frames at end of film (default 36) */
  fadeOutFrames?: number;
  /** Total composition duration for tail fade-out */
  totalFrames?: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a broadcast-grade smooth ducking gain curve at `frame`.
 * Always returns a finite value in [0, baseVolume].
 */
export function evaluateAudioDucking(
  frame: number,
  voiceCues: AudioDuckingCue[],
  opts: AudioDuckingOptions = {}
): number {
  const {
    baseVolume = 1.0,
    duckedVolume = 0.34,
    attackFrames = 10,
    releaseFrames = 18,
    fadeInFrames = 24,
    fadeOutFrames = 36,
    totalFrames,
  } = opts;

  // Compute maximum speech ducking weight [0..1] across all voice cues
  let duckWeight = 0;
  for (const cue of voiceCues) {
    const start = cue.startFrame;
    const end = cue.startFrame + cue.durationFrames;
    if (frame >= start - attackFrames && frame <= end + releaseFrames) {
      let w = 1;
      if (frame < start) {
        w = smoothstep(start - attackFrames, start, frame);
      } else if (frame > end) {
        w = 1 - smoothstep(end, end + releaseFrames, frame);
      }
      if (w > duckWeight) duckWeight = w;
    }
  }

  let gain = baseVolume * (1 - duckWeight * (1 - duckedVolume));

  // Global head fade-in
  if (fadeInFrames > 0 && frame < fadeInFrames) {
    gain *= smoothstep(0, fadeInFrames, frame);
  }
  // Global tail fade-out
  if (totalFrames && fadeOutFrames > 0 && frame > totalFrames - fadeOutFrames) {
    gain *= 1 - smoothstep(totalFrames - fadeOutFrames, totalFrames, frame);
  }

  return Math.max(0, Math.min(baseVolume, gain));
}
