/**
 * @cinevec/engine v8.0 — Continuous Time-of-Day & Color-Script Morphing Engine
 *
 * Allows a single sweeping shot to transition smoothly between emotional lighting moods
 * (e.g. cold midnight `winter_melancholy` -> warm sunrise `golden_triumph`) and animates
 * a physically plausible sun/moon celestial arc across the 16:9 sky.
 */

import { getColorScript, type ColorScriptMood, type ColorScriptPalette } from "./color-script";

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const r = Math.round(r1 + (r2 - r1) * u);
  const g = Math.round(g1 + (g2 - g1) * u);
  const b = Math.round(b1 + (b2 - b1) * u);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Smoothly interpolates every visual token between two `ColorScriptMood` presets.
 */
export function interpolateColorScript(
  fromMood: ColorScriptMood,
  toMood: ColorScriptMood,
  progress: number
): ColorScriptPalette {
  const t = Math.max(0, Math.min(1, progress));
  const a = getColorScript(fromMood);
  const b = getColorScript(toMood);
  const lerp = (x: number, y: number) => +(x + (y - x) * t).toFixed(3);

  return {
    mood: t < 0.5 ? a.mood : b.mood,
    lut: t < 0.5 ? a.lut : b.lut,
    skyTop: lerpHexColor(a.skyTop, b.skyTop, t),
    skyMid: lerpHexColor(a.skyMid, b.skyMid, t),
    skyBot: lerpHexColor(a.skyBot, b.skyBot, t),
    rayColor: lerpHexColor(a.rayColor, b.rayColor, t),
    halationColor: lerpHexColor(a.halationColor, b.halationColor, t),
    flareColor: lerpHexColor(a.flareColor, b.flareColor, t),
    fogColor: lerpHexColor(a.fogColor, b.fogColor, t),
    speakerColor: lerpHexColor(a.speakerColor, b.speakerColor, t),
    godRays: lerp(a.godRays, b.godRays),
    halation: lerp(a.halation, b.halation),
    anamorphicFlare: lerp(a.anamorphicFlare, b.anamorphicFlare),
    grain: lerp(a.grain, b.grain),
    storybookPaper: lerp(a.storybookPaper, b.storybookPaper),
  };
}

export interface CelestialArcPoint {
  lightX: number;
  lightY: number;
  /** Normalized elevation 0 (horizon) .. 1 (zenith) */
  elevation: number;
}

/**
 * Evaluates a smooth sun/moon arc across the 1280×720 sky (progress 0 = east rise, 0.5 = zenith, 1 = west set).
 */
export function evaluateSunArc(progress: number): CelestialArcPoint {
  const p = Math.max(0, Math.min(1, progress));
  const elevation = Math.sin(p * Math.PI);
  const lightX = +(160 + p * 960).toFixed(1);
  const lightY = +(360 - elevation * 250).toFixed(1);
  return { lightX, lightY, elevation: +elevation.toFixed(3) };
}
