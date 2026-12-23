import type { FilmLutPreset } from "./cinema-optics";

export type ColorScriptMood =
  | "winter_melancholy"
  | "gothic_tension"
  | "warm_hearth"
  | "poison_dread"
  | "alpine_hope"
  | "golden_triumph"
  | "retro_1987"
  | "neon_2002"
  | "clinic_2009";

export interface ColorScriptPalette {
  mood: ColorScriptMood;
  lut: FilmLutPreset;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  rayColor: string;
  halationColor: string;
  flareColor: string;
  fogColor: string;
  speakerColor: string;
  godRays: number;
  halation: number;
  anamorphicFlare: number;
  grain: number;
  storybookPaper: number;
}

export const COLOR_SCRIPTS: Record<ColorScriptMood, ColorScriptPalette> = {
  winter_melancholy: {
    mood: "winter_melancholy",
    lut: "nolan_steel",
    skyTop: "#0c182c",
    skyMid: "#223c5e",
    skyBot: "#688cb4",
    rayColor: "#a4d8ff",
    halationColor: "#ffd28a",
    flareColor: "#78c8ff",
    fogColor: "#263c5a",
    speakerColor: "#ffd470",
    godRays: 0.28,
    halation: 0.3,
    anamorphicFlare: 0.14,
    grain: 0.08,
    storybookPaper: 0.11,
  },
  gothic_tension: {
    mood: "gothic_tension",
    lut: "noir_gothic",
    skyTop: "#070514",
    skyMid: "#191038",
    skyBot: "#2f184a",
    rayColor: "#84d6ff",
    halationColor: "#ffbe6b",
    flareColor: "#5cd8ff",
    fogColor: "#140c2c",
    speakerColor: "#ffd470",
    godRays: 0.34,
    halation: 0.36,
    anamorphicFlare: 0.22,
    grain: 0.085,
    storybookPaper: 0.1,
  },
  warm_hearth: {
    mood: "warm_hearth",
    lut: "retro_1987",
    skyTop: "#28170e",
    skyMid: "#4c2c1a",
    skyBot: "#7a4a2a",
    rayColor: "#ffe09a",
    halationColor: "#ffaa48",
    flareColor: "#ffd478",
    fogColor: "#3a2214",
    speakerColor: "#ffe08c",
    godRays: 0.26,
    halation: 0.34,
    anamorphicFlare: 0.12,
    grain: 0.08,
    storybookPaper: 0.13,
  },
  poison_dread: {
    mood: "poison_dread",
    lut: "noir_gothic",
    skyTop: "#0a0710",
    skyMid: "#28121e",
    skyBot: "#582032",
    rayColor: "#ff7088",
    halationColor: "#ff3048",
    flareColor: "#ff546c",
    fogColor: "#1c0a14",
    speakerColor: "#ff9eb0",
    godRays: 0.22,
    halation: 0.38,
    anamorphicFlare: 0.2,
    grain: 0.095,
    storybookPaper: 0.1,
  },
  alpine_hope: {
    mood: "alpine_hope",
    lut: "nolan_steel",
    skyTop: "#101d36",
    skyMid: "#344e74",
    skyBot: "#d2b89c",
    rayColor: "#b8ecff",
    halationColor: "#fff0b8",
    flareColor: "#9ae2ff",
    fogColor: "#3a4c6a",
    speakerColor: "#ffe296",
    godRays: 0.32,
    halation: 0.32,
    anamorphicFlare: 0.18,
    grain: 0.08,
    storybookPaper: 0.11,
  },
  golden_triumph: {
    mood: "golden_triumph",
    lut: "kodak2383",
    skyTop: "#322042",
    skyMid: "#c87450",
    skyBot: "#ffe4a4",
    rayColor: "#ffe8a8",
    halationColor: "#ffcf78",
    flareColor: "#ffd884",
    fogColor: "#9c624c",
    speakerColor: "#ffe89c",
    godRays: 0.42,
    halation: 0.38,
    anamorphicFlare: 0.24,
    grain: 0.075,
    storybookPaper: 0.12,
  },
  retro_1987: {
    mood: "retro_1987",
    lut: "retro_1987",
    skyTop: "#bfa878",
    skyMid: "#d8c494",
    skyBot: "#a8946e",
    rayColor: "#ffe8b8",
    halationColor: "#ffd280",
    flareColor: "#ffe0a0",
    fogColor: "#c8b896",
    speakerColor: "#ffe08c",
    godRays: 0.28,
    halation: 0.28,
    anamorphicFlare: 0.12,
    grain: 0.09,
    storybookPaper: 0.1,
  },
  neon_2002: {
    mood: "neon_2002",
    lut: "nolan_steel",
    skyTop: "#081224",
    skyMid: "#122646",
    skyBot: "#1e3d68",
    rayColor: "#58b8ff",
    halationColor: "#38a8ff",
    flareColor: "#68d0ff",
    fogColor: "#10203a",
    speakerColor: "#7dd3fc",
    godRays: 0.26,
    halation: 0.32,
    anamorphicFlare: 0.24,
    grain: 0.085,
    storybookPaper: 0,
  },
  clinic_2009: {
    mood: "clinic_2009",
    lut: "nolan_steel",
    skyTop: "#0a141c",
    skyMid: "#182834",
    skyBot: "#2c404e",
    rayColor: "#b8d8e8",
    halationColor: "#98c4d8",
    flareColor: "#a8d4e8",
    fogColor: "#182630",
    speakerColor: "#bae6fd",
    godRays: 0.2,
    halation: 0.24,
    anamorphicFlare: 0.16,
    grain: 0.075,
    storybookPaper: 0,
  },
};

/** Retrieve a harmonized Pixar/Ghibli-style Color Script palette by semantic mood */
export function getColorScript(mood: ColorScriptMood): ColorScriptPalette {
  return COLOR_SCRIPTS[mood];
}
