/**
 * @cinevec/engine v9.0 — Production-Tested Character Cast Archetype Library
 *
 * Provides 8 color-harmonized, 4-view-ready `CharacterSkin` archetypes across genres
 * (Fairy Tale, Gothic Drama, 1987 Retro Urban, Modern Clinic) plus a type-safe factory
 * `createCharacterSkin(archetype, overrides)` for rapid zero-boilerplate casting.
 */

import type { CharacterSkin } from "./full-body-rig";

export type CastArchetypeId =
  | "royal_princess"
  | "gothic_queen"
  | "noble_prince"
  | "forest_huntsman"
  | "woodland_dwarf"
  | "urban_heroine_1987"
  | "modern_doctor"
  | "wise_elder";

export const CAST_ARCHETYPES: Record<CastArchetypeId, CharacterSkin> = {
  royal_princess: {
    name: "RoyalPrincess",
    skinColor: "#fde2cc",
    hairColor: "#141824",
    topColor: "#244890",
    bottomColor: "#e6c444",
    skirtColor: "#e6c444",
    shoeColor: "#3a1e1c",
    accentColor: "#f8f4ea",
    headBowColor: "#d92638",
    puffSleeves: true,
    garment: "dress",
    hairStyle: "bob",
    headgear: "bob_hair",
    rimLightColor: "#fff2cc",
    heightScale: 0.98,
  },
  gothic_queen: {
    name: "GothicQueen",
    skinColor: "#f7dfd0",
    hairColor: "#161420",
    topColor: "#2e1644",
    bottomColor: "#1c0e2a",
    shoeColor: "#120a18",
    accentColor: "#d8a84e",
    capeColor: "#4a1228",
    highCollar: true,
    garment: "dress",
    hairStyle: "long",
    headgear: "crown",
    rimLightColor: "#9ad8ff",
    heightScale: 1.04,
  },
  noble_prince: {
    name: "NoblePrince",
    skinColor: "#f8dbc4",
    hairColor: "#3a2618",
    topColor: "#223c74",
    bottomColor: "#e8e2d4",
    shoeColor: "#2c1c14",
    accentColor: "#e8be58",
    capeColor: "#9a1e2e",
    garment: "coat",
    hairStyle: "short",
    headgear: "crown",
    rimLightColor: "#ffe8a8",
    heightScale: 1.05,
  },
  forest_huntsman: {
    name: "ForestHuntsman",
    skinColor: "#edc8ac",
    hairColor: "#3b281c",
    topColor: "#2e4832",
    bottomColor: "#222e24",
    shoeColor: "#1c1612",
    accentColor: "#9c6a3c",
    capeColor: "#1f3422",
    garment: "coat",
    hairStyle: "short",
    headgear: "none",
    rimLightColor: "#a8dcff",
    heightScale: 1.04,
  },
  woodland_dwarf: {
    name: "WoodlandDwarf",
    skinColor: "#f4ccb0",
    hairColor: "#dcd8d0",
    beardColor: "#ece8e0",
    topColor: "#7c3f24",
    bottomColor: "#3b2416",
    shoeColor: "#20140e",
    accentColor: "#d8a84e",
    garment: "coat",
    hairStyle: "short",
    headgear: "gnome_hat",
    rimLightColor: "#ffdca0",
    heightScale: 0.78,
  },
  urban_heroine_1987: {
    name: "UrbanHeroine1987",
    skinColor: "#fce0c8",
    hairColor: "#1e1a18",
    topColor: "#c94648",
    bottomColor: "#2c3d58",
    shoeColor: "#2a201c",
    accentColor: "#f4ede0",
    garment: "coat",
    hairStyle: "long",
    headgear: "none",
    rimLightColor: "#ffe4b0",
    heightScale: 0.98,
  },
  modern_doctor: {
    name: "ModernDoctor",
    skinColor: "#f7dac4",
    hairColor: "#222026",
    topColor: "#eef2f7",
    bottomColor: "#283648",
    shoeColor: "#1a2028",
    accentColor: "#3888c8",
    garment: "coat",
    hairStyle: "short",
    headgear: "none",
    rimLightColor: "#cceeff",
    heightScale: 1.02,
  },
  wise_elder: {
    name: "WiseElder",
    skinColor: "#ecc6aa",
    hairColor: "#cfd4dc",
    beardColor: "#e2e6ec",
    topColor: "#3b3a58",
    bottomColor: "#262538",
    shoeColor: "#1c1816",
    accentColor: "#d4b064",
    capeColor: "#2a2844",
    garment: "coat",
    hairStyle: "short",
    headgear: "none",
    rimLightColor: "#d8e8ff",
    heightScale: 0.96,
  },
};

export function createCharacterSkin(
  archetype: CastArchetypeId,
  overrides: Partial<CharacterSkin> = {}
): CharacterSkin {
  return {
    ...CAST_ARCHETYPES[archetype],
    ...overrides,
  };
}
