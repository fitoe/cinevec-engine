/**
 * @cinevec/engine v11.0 — Expressive Hand Gesture Path Library
 *
 * Replaces uniform mittens with 5 silhouette-readable animated-feature hand poses
 * (`relaxed`, `open_palm`, `point`, `fist`, `hold_prop`) automatically mapped from `RigAction`.
 */

import type { RigAction } from "./full-body-rig";

export type HandGesture = "relaxed" | "open_palm" | "point" | "fist" | "hold_prop";

export function resolveHandGesture(action: RigAction, isFrontArm: boolean): HandGesture {
  if (!isFrontArm) {
    if (action === "shock" || action === "embrace") return "open_palm";
    if (action === "hold_prop" || action === "cry") return "hold_prop";
    return "relaxed";
  }
  switch (action) {
    case "point":
      return "point";
    case "talk":
    case "shock":
    case "embrace":
    case "turn_back":
      return "open_palm";
    case "offer":
    case "phone":
    case "hold_prop":
    case "cry":
      return "hold_prop";
    case "run":
      return "fist";
    default:
      return "relaxed";
  }
}

/**
 * Generates an organic sculpted SVG hand path centered at `(x, y)` for a given `HandGesture`.
 */
export function buildHandGesturePath(
  gesture: HandGesture,
  x: number,
  y: number,
  size = 5.4
): string {
  const s = size;
  if (gesture === "point") {
    // Extended index finger pointing forward + tucked fingers
    return `M ${(x - s * 0.6).toFixed(1)},${(y - s * 0.5).toFixed(1)}
      L ${(x + s * 1.45).toFixed(1)},${(y - s * 0.25).toFixed(1)}
      Q ${(x + s * 1.65).toFixed(1)},${y.toFixed(1)} ${(x + s * 1.4).toFixed(1)},${(y + s * 0.2).toFixed(1)}
      L ${(x + s * 0.45).toFixed(1)},${(y + s * 0.25).toFixed(1)}
      Q ${(x + s * 0.55).toFixed(1)},${(y + s * 0.85).toFixed(1)} ${(x - s * 0.2).toFixed(1)},${(y + s * 0.85).toFixed(1)}
      Q ${(x - s * 0.85).toFixed(1)},${(y + s * 0.6).toFixed(1)} ${(x - s * 0.6).toFixed(1)},${(y - s * 0.5).toFixed(1)} Z`;
  }
  if (gesture === "open_palm") {
    // Expressive spread storytelling hand (thumb + gentle fanned fingers)
    return `M ${(x - s * 0.7).toFixed(1)},${(y - s * 0.45).toFixed(1)}
      Q ${(x + s * 0.1).toFixed(1)},${(y - s * 1.15).toFixed(1)} ${(x + s * 0.85).toFixed(1)},${(y - s * 0.7).toFixed(1)}
      Q ${(x + s * 1.35).toFixed(1)},${(y - s * 0.2).toFixed(1)} ${(x + s * 1.1).toFixed(1)},${(y + s * 0.45).toFixed(1)}
      Q ${(x + s * 0.55).toFixed(1)},${(y + s * 1.05).toFixed(1)} ${(x - s * 0.35).toFixed(1)},${(y + s * 0.85).toFixed(1)}
      Q ${(x - s * 0.9).toFixed(1)},${(y + s * 0.4).toFixed(1)} ${(x - s * 0.7).toFixed(1)},${(y - s * 0.45).toFixed(1)} Z`;
  }
  if (gesture === "fist") {
    // Compact clenched silhouette for running / determination
    return `M ${(x - s * 0.65).toFixed(1)},${(y - s * 0.65).toFixed(1)}
      Q ${(x + s * 0.65).toFixed(1)},${(y - s * 0.75).toFixed(1)} ${(x + s * 0.75).toFixed(1)},${(y + s * 0.1).toFixed(1)}
      Q ${(x + s * 0.65).toFixed(1)},${(y + s * 0.75).toFixed(1)} ${(x - s * 0.55).toFixed(1)},${(y + s * 0.7).toFixed(1)}
      Q ${(x - s * 0.85).toFixed(1)},${y.toFixed(1)} ${(x - s * 0.65).toFixed(1)},${(y - s * 0.65).toFixed(1)} Z`;
  }
  if (gesture === "hold_prop") {
    // Cupped cradling palm
    return `M ${(x - s * 0.65).toFixed(1)},${(y - s * 0.35).toFixed(1)}
      Q ${(x + s * 0.3).toFixed(1)},${(y - s * 0.7).toFixed(1)} ${(x + s * 1.05).toFixed(1)},${(y - s * 0.1).toFixed(1)}
      Q ${(x + s * 0.95).toFixed(1)},${(y + s * 0.85).toFixed(1)} ${(x - s * 0.25).toFixed(1)},${(y + s * 0.9).toFixed(1)}
      Q ${(x - s * 0.9).toFixed(1)},${(y + s * 0.45).toFixed(1)} ${(x - s * 0.65).toFixed(1)},${(y - s * 0.35).toFixed(1)} Z`;
  }
  // relaxed
  return `M ${(x - s * 0.65).toFixed(1)},${(y - s * 0.45).toFixed(1)}
    Q ${(x + s * 0.35).toFixed(1)},${(y - s * 0.85).toFixed(1)} ${(x + s * 0.95).toFixed(1)},${(y - s * 0.15).toFixed(1)}
    Q ${(x + s * 1.1).toFixed(1)},${(y + s * 0.55).toFixed(1)} ${(x + s * 0.25).toFixed(1)},${(y + s * 0.92).toFixed(1)}
    Q ${(x - s * 0.75).toFixed(1)},${(y + s * 0.82).toFixed(1)} ${(x - s * 0.8).toFixed(1)},${(y + s * 0.15).toFixed(1)} Z`;
}
