/**
 * @cinevec/engine v12.0 — Pose Cross-Fade Blender & Action Timeline State Machine
 *
 * Eliminates abrupt action snapping (e.g. walk -> idle -> talk -> kneel) by interpolating
 * every FK joint angle smoothly with cubic ease-in-out over a configurable `blendSec` window.
 */

import type { BiomechPose, RigAction } from "./full-body-rig";

export interface ActionKeyframe {
  /** Time in seconds when this action begins */
  time: number;
  action: RigAction;
  /** Cross-fade duration in seconds from the previous action (default 0.32s = ~8 frames) */
  blendSec?: number;
}

export interface BlendedActionState {
  action: RigAction;
  blendFrom?: RigAction;
  /** 0 = 100% blendFrom, 1 = 100% action */
  blendAlpha: number;
}

function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smoothly blends two biomechanical FK poses across all spine, arm & leg joint angles.
 */
export function blendPoses(from: BiomechPose, to: BiomechPose, rawAlpha: number): BiomechPose {
  const t = easeInOutCubic(rawAlpha);
  return {
    chestLift: lerp(from.chestLift, to.chestLift, t),
    torsoLeanDeg: lerp(from.torsoLeanDeg, to.torsoLeanDeg, t),
    headTiltDeg: lerp(from.headTiltDeg, to.headTiltDeg, t),
    isKneeling: t < 0.5 ? from.isKneeling : to.isKneeling,
    isWalking: t < 0.5 ? from.isWalking : to.isWalking,
    isRunning: t < 0.5 ? from.isRunning : to.isRunning,
    pelvisDropFactor: lerp(from.pelvisDropFactor ?? (from.isKneeling ? 1 : 0), to.pelvisDropFactor ?? (to.isKneeling ? 1 : 0), t),
    frontUpperArm: lerp(from.frontUpperArm, to.frontUpperArm, t),
    frontElbowBend: lerp(from.frontElbowBend, to.frontElbowBend, t),
    backUpperArm: lerp(from.backUpperArm, to.backUpperArm, t),
    backElbowBend: lerp(from.backElbowBend, to.backElbowBend, t),
    frontThigh: lerp(from.frontThigh, to.frontThigh, t),
    frontKneeBend: lerp(from.frontKneeBend, to.frontKneeBend, t),
    backThigh: lerp(from.backThigh, to.backThigh, t),
    backKneeBend: lerp(from.backKneeBend, to.backKneeBend, t),
  };
}

/**
 * Evaluates a timed sequence of character actions and computes exact cross-fade blend state.
 */
export function evaluateActionTimeline(
  t: number,
  keyframes: ActionKeyframe[]
): BlendedActionState {
  if (keyframes.length === 0) {
    return { action: "idle", blendAlpha: 1 };
  }
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (t <= sorted[0].time) {
    return { action: sorted[0].action, blendAlpha: 1 };
  }

  let idx = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].time <= t) idx = i;
    else break;
  }

  const cur = sorted[idx];
  if (idx === 0) {
    return { action: cur.action, blendAlpha: 1 };
  }

  const prev = sorted[idx - 1];
  const blendSec = cur.blendSec ?? 0.32;
  const elapsed = t - cur.time;
  if (blendSec <= 0 || elapsed >= blendSec) {
    return { action: cur.action, blendAlpha: 1 };
  }

  return {
    action: cur.action,
    blendFrom: prev.action,
    blendAlpha: +(elapsed / blendSec).toFixed(4),
  };
}
