/**
 * @cinevec/engine v7.0 — Deterministic Multi-Viseme Lip-Sync Engine
 *
 * Replaces single-oval mouth flapping with authentic 2D animation viseme shapes
 * (`closed`, `ah`, `oh`, `ee`, `fv`) driven deterministically by frame, speechEnergy & emotion.
 */

import type { RigEmotion } from "./full-body-rig";

export type VisemeShape = "closed" | "ah" | "oh" | "ee" | "fv";

export interface VisemeState {
  shape: VisemeShape;
  /** Vertical mouth openness 0..1 */
  openness: number;
  /** Horizontal width multiplier 0.55..1.25 */
  widthScale: number;
}

const ACTIVE_SEQUENCE: VisemeShape[] = ["ah", "ee", "oh", "ah", "fv", "ee", "oh", "ah"];

/**
 * Pure frame-deterministic viseme evaluator.
 * Steps syllables at ~7.5 Hz so lip-sync reads crisply at 24fps (3 frames per viseme).
 */
export function evaluateViseme(opts: {
  frame: number;
  speechEnergy: number;
  emotion?: RigEmotion;
  seed?: number;
}): VisemeState {
  const { frame, speechEnergy, emotion = "neutral", seed = 0 } = opts;
  if (speechEnergy <= 0.06) {
    return { shape: "closed", openness: 0, widthScale: 1 };
  }

  const syllableIdx = Math.floor(Math.max(0, frame) / 3 + Math.abs(seed) * 7) % ACTIVE_SEQUENCE.length;
  let shape = ACTIVE_SEQUENCE[syllableIdx];

  // Expressive emotional bias: wonder/fear favor rounded "oh", happy favors wide "ee"
  if ((emotion === "wonder" || emotion === "fear") && syllableIdx % 3 === 0) {
    shape = "oh";
  } else if (emotion === "happy" && syllableIdx % 3 === 1) {
    shape = "ee";
  }

  const clamped = Math.max(0, Math.min(1, speechEnergy));
  const openness =
    shape === "fv"
      ? 0.25 * clamped
      : shape === "ee"
        ? 0.48 * clamped
        : shape === "oh"
          ? 0.78 * clamped
          : 0.92 * clamped;

  const widthScale =
    shape === "oh" ? 0.62 : shape === "ee" ? 1.2 : shape === "fv" ? 0.92 : 1.0;

  return {
    shape,
    openness: +openness.toFixed(3),
    widthScale,
  };
}
