/**
 * @cinevec/engine v13.0 — Scene Ambient Bed Presets & Automated Foley Cue Scheduler
 *
 * Maps every `ColorScriptMood` to a harmonized ambient soundscape profile and compiles
 * semantic story events (`footstep_run`, `magic_chime`, `door_creak`, `thunder`, `page_flip`)
 * directly into `ComposerSfxCue[]`.
 */

import type { ColorScriptMood } from "./color-script";
import type { ComposerSfxCue } from "./film-composer";

export interface AmbientBedSpec {
  mood: ColorScriptMood;
  bedKind: string;
  recommendedVolume: number;
  description: string;
}

export const AMBIENT_BED_PRESETS: Record<ColorScriptMood, AmbientBedSpec> = {
  winter_melancholy: { mood: "winter_melancholy", bedKind: "wind_snow", recommendedVolume: 0.24, description: "Soft winter wind & distant snow hush" },
  gothic_tension: { mood: "gothic_tension", bedKind: "cathedral_drone", recommendedVolume: 0.28, description: "Low stone hall resonance & candle draft" },
  warm_hearth: { mood: "warm_hearth", bedKind: "hearth_crackle", recommendedVolume: 0.26, description: "Cozy fireplace crackle & timber warmth" },
  poison_dread: { mood: "poison_dread", bedKind: "dark_pulse", recommendedVolume: 0.3, description: "Tense sub-bass rumble & eerie wind" },
  alpine_hope: { mood: "alpine_hope", bedKind: "alpine_breeze", recommendedVolume: 0.22, description: "High mountain breeze & crystal chimes" },
  golden_triumph: { mood: "golden_triumph", bedKind: "festive_bells", recommendedVolume: 0.28, description: "Warm cathedral bells & courtyard celebration" },
  retro_1987: { mood: "retro_1987", bedKind: "street_1987", recommendedVolume: 0.25, description: "Bicycle bells, sparrows & warm city hum" },
  neon_2002: { mood: "neon_2002", bedKind: "urban_night", recommendedVolume: 0.24, description: "Night traffic hum & neon rain shimmer" },
  clinic_2009: { mood: "clinic_2009", bedKind: "clean_room", recommendedVolume: 0.16, description: "Quiet modern clinic air & subtle glass chimes" },
};

export type FoleyEventKind =
  | "footstep_walk"
  | "footstep_run"
  | "door_creak"
  | "thunder"
  | "magic_chime"
  | "apple_bite"
  | "page_flip";

export interface FoleyEventSpec {
  id: string;
  kind: FoleyEventKind;
  frame: number;
  audioFile: string;
  durationInFrames?: number;
  volume?: number;
}

const DEFAULT_FOLEY_DUR: Record<FoleyEventKind, number> = {
  footstep_walk: 12,
  footstep_run: 10,
  door_creak: 28,
  thunder: 64,
  magic_chime: 48,
  apple_bite: 18,
  page_flip: 16,
};

/**
 * Compiles semantic story Foley events into sorted `ComposerSfxCue[]` ready for `<CinemaFilmComposer>`.
 */
export function planFoleyCues(events: FoleyEventSpec[]): ComposerSfxCue[] {
  return [...events]
    .sort((a, b) => a.frame - b.frame)
    .map((ev) => ({
      id: ev.id,
      audioFile: ev.audioFile,
      startFrame: Math.max(0, Math.round(ev.frame)),
      durationInFrames: ev.durationInFrames ?? DEFAULT_FOLEY_DUR[ev.kind],
      volume: ev.volume ?? 0.68,
    }));
}
