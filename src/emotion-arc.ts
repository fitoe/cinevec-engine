/**
 * @cinevec/engine v9.0 — Story Tension Arc & Automated Directing Advisor
 *
 * Maps normalized story progress `0..1` along classic dramatic structures to:
 *  - Continuous emotional tension `0..1`
 *  - Recommended `CinemaShotPreset` camera grammar
 *  - Recommended `ColorScriptMood` palette
 */

import type { CinemaShotPreset } from "./cinema-stage-camera";
import type { ColorScriptMood } from "./color-script";

export type StoryArcTemplate = "three_act_fairytale" | "short_form_hook" | "tragic_escalation";

/**
 * Evaluates dramatic tension (0..1) at normalized story progress `p ∈ [0, 1]`.
 */
export function evaluateStoryTension(progress: number, template: StoryArcTemplate = "three_act_fairytale"): number {
  const p = Math.max(0, Math.min(1, progress));

  if (template === "short_form_hook") {
    // Immediate high hook at 0.08, breather at 0.3, twist climax at 0.82, punchy payoff at 0.96
    const hook = 0.72 * Math.exp(-Math.pow((p - 0.08) / 0.09, 2));
    const climax = 0.96 * Math.exp(-Math.pow((p - 0.82) / 0.16, 2));
    const base = 0.22 + 0.35 * p;
    return +Math.max(0, Math.min(1, Math.max(base, hook, climax))).toFixed(3);
  }

  if (template === "tragic_escalation") {
    // Steady relentless climb to peak at 0.90, quiet sorrowful coda at 1.0
    const climb = Math.pow(Math.min(1, p / 0.9), 1.35) * 0.94;
    const coda = p > 0.9 ? climb * (1 - ((p - 0.9) / 0.1) * 0.65) : climb;
    return +Math.max(0.12, Math.min(1, coda)).toFixed(3);
  }

  // three_act_fairytale: calm opening (0.2) -> Act 1 inciting (0.55) -> Act 2 warmth dip (0.35) -> Act 3 climax (0.95 at 0.78) -> golden resolution (0.25 at 1.0)
  const act1 = 0.55 * Math.exp(-Math.pow((p - 0.28) / 0.14, 2));
  const climax = 0.95 * Math.exp(-Math.pow((p - 0.78) / 0.14, 2));
  const baseline = 0.18 + 0.12 * Math.sin(p * Math.PI);
  return +Math.max(0, Math.min(1, Math.max(baseline, act1, climax))).toFixed(3);
}

/**
 * Recommends a theatrical camera preset matching current dramatic tension & story position.
 */
export function suggestCameraForTension(tension: number, progress: number): CinemaShotPreset {
  if (progress < 0.08) return "establishing_crane";
  if (progress > 0.9) return "pull_back_finale";
  if (tension >= 0.82) return "dramatic_dolly";
  if (tension >= 0.62) return "tension_handheld";
  if (tension >= 0.42) return "dialogue_ots";
  return "pan_reveal";
}

/**
 * Recommends a harmonized ColorScript mood for a given tension & fairy-tale position.
 */
export function suggestMoodForTension(tension: number, progress: number): ColorScriptMood {
  if (progress > 0.88 && tension < 0.45) return "golden_triumph";
  if (tension >= 0.82) return "poison_dread";
  if (tension >= 0.55) return "gothic_tension";
  if (progress > 0.35 && progress < 0.65) return "warm_hearth";
  return "winter_melancholy";
}
