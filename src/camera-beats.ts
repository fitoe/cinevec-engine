/**
 * @cinevec/engine v5.0 — Speaker-Reactive Camera & Trauma Impact Shake Engine
 *
 * Pure frame-deterministic cinematography math:
 *  - `evaluateSpeakerTrackCamera`: smoothly drifts camera panX & subtle zoom toward
 *    whichever character is currently speaking in a multi-character shot.
 *  - `evaluateImpactShake`: GDC-style decaying trauma shake (x, y, rollDeg) for
 *    door slams, thunderclaps, footsteps, and dramatic reveals.
 */

import type { ComposerVoiceCue } from "./film-composer";

export interface SpeakerTarget {
  speaker: string;
  x: number;
}

export interface SpeakerTrackCameraState {
  panX: number;
  zoom: number;
  activeSpeaker: string | null;
}

/**
 * Computes smooth inertial camera pan & subtle emotional push-in toward the active speaker.
 * Guarantees smooth easing with zero harsh jumps between dialogue turns.
 */
export function evaluateSpeakerTrackCamera(opts: {
  globalFrame: number;
  voiceCues: ComposerVoiceCue[];
  speakers: SpeakerTarget[];
  /** Neutral center X (default 640) */
  centerX?: number;
  /** Maximum horizontal pan amplitude in px (default 46) */
  maxPanX?: number;
  /** Subtle zoom boost while someone is speaking (default 0.035) */
  speakZoomBoost?: number;
  /** Smoothing half-window in frames (default 14) */
  easeFrames?: number;
}): SpeakerTrackCameraState {
  const {
    globalFrame,
    voiceCues,
    speakers,
    centerX = 640,
    maxPanX = 46,
    speakZoomBoost = 0.035,
    easeFrames = 14,
  } = opts;

  const speakerPos = new Map(speakers.map((s) => [s.speaker, s.x]));
  let weightedX = 0;
  let totalWeight = 0;
  let dominantSpeaker: string | null = null;
  let maxW = 0;

  for (const cue of voiceCues) {
    if (!cue.speaker || !speakerPos.has(cue.speaker)) continue;
    const start = cue.startFrame;
    const end = cue.startFrame + cue.durationInFrames;
    if (globalFrame >= start - easeFrames && globalFrame <= end + easeFrames) {
      let w = 1;
      if (globalFrame < start) {
        const u = Math.max(0, Math.min(1, (globalFrame - (start - easeFrames)) / easeFrames));
        w = u * u * (3 - 2 * u);
      } else if (globalFrame > end) {
        const u = Math.max(0, Math.min(1, (globalFrame - end) / easeFrames));
        w = 1 - u * u * (3 - 2 * u);
      }
      if (w > 0) {
        weightedX += (speakerPos.get(cue.speaker)! - centerX) * w;
        totalWeight += w;
        if (w > maxW) {
          maxW = w;
          dominantSpeaker = cue.speaker;
        }
      }
    }
  }

  if (totalWeight <= 1e-4) {
    return { panX: 0, zoom: 1, activeSpeaker: null };
  }

  const targetOffset = weightedX / totalWeight;
  const clampedPan = Math.max(-maxPanX, Math.min(maxPanX, -targetOffset * 0.22));
  const zoom = 1 + speakZoomBoost * Math.min(1, totalWeight);

  return {
    panX: +clampedPan.toFixed(2),
    zoom: +zoom.toFixed(4),
    activeSpeaker: dominantSpeaker,
  };
}

export interface ImpactShakeResult {
  dx: number;
  dy: number;
  rollDeg: number;
}

/**
 * Deterministic GDC squared-trauma camera impact shake.
 * Returns { dx: 0, dy: 0, rollDeg: 0 } before `impactFrame` or after full decay.
 */
export function evaluateImpactShake(opts: {
  frame: number;
  impactFrame: number;
  /** Decay duration in frames (default 18) */
  decayFrames?: number;
  /** Initial trauma intensity 0..1 (default 0.65) */
  trauma?: number;
  /** Max pixel displacement (default 16) */
  maxOffsetPx?: number;
  /** Max rotation in degrees (default 1.8) */
  maxRollDeg?: number;
}): ImpactShakeResult {
  const {
    frame,
    impactFrame,
    decayFrames = 18,
    trauma = 0.65,
    maxOffsetPx = 16,
    maxRollDeg = 1.8,
  } = opts;

  const dt = frame - impactFrame;
  if (dt < 0 || dt >= decayFrames || trauma <= 0) {
    return { dx: 0, dy: 0, rollDeg: 0 };
  }

  const remaining = Math.max(0, 1 - dt / Math.max(1, decayFrames));
  const shake = Math.min(1, trauma) * remaining * remaining;
  const dx = Math.sin(dt * 3.7 + 0.5) * maxOffsetPx * shake;
  const dy = Math.cos(dt * 4.9 + 1.2) * maxOffsetPx * 0.72 * shake;
  const rollDeg = Math.sin(dt * 2.9 + 2.1) * maxRollDeg * shake;

  return {
    dx: +dx.toFixed(2),
    dy: +dy.toFixed(2),
    rollDeg: +rollDeg.toFixed(3),
  };
}
