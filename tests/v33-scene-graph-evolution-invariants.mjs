import assert from "node:assert/strict";
import { renderHighCraftActorSvg, computeActorLocomotion } from "../src/flat-vector-runtime.mjs";
import { animateLivingSvgLayers } from "../src/living-svg-layers.mjs";
import { runDeterministicFactCheck } from "../src/fact-check-engine.mjs";
import { validateSoundscapeAsset, computeDuckedTrackVolume } from "../src/soundscape-library.mjs";

// 1. Flyer Rig (Swallow): curved 2D flight trajectory + flapping wings + perched talons + beak ruby
const flightMid = computeActorLocomotion({ rigType: "flyer", action: "fly", x: 100, y: 200, toX: 700, toY: 500, arcY: -60 }, 1.0, 2.0);
assert.equal(flightMid.x, 400);
assert.equal(flightMid.y, 290, "Parabolic arcY=-60 should lift midpoint by 60px (350 - 60 = 290)");
assert.ok(Math.abs(flightMid.angleDeg) > 1, "Flight vector should compute realistic pitch angleDeg");

const flyingSwallowSvg = renderHighCraftActorSvg({
  x: flightMid.x, y: flightMid.y, scale: 1.1, action: "fly", t: 0.4, prop: "ruby", angleDeg: flightMid.angleDeg,
  spec: { rigType: "flyer", species: "swallow" },
});
assert.ok(flyingSwallowSvg.includes("L -54,-11"), "Flying swallow must render forked swallow tail");
assert.ok(flyingSwallowSvg.includes("#e01138"), "Flying swallow with prop='ruby' must carry crimson ruby in beak");
assert.ok(!flyingSwallowSvg.includes("NaN"));

const perchedSwallowSvg = renderHighCraftActorSvg({
  x: 620, y: 548, scale: 1.0, action: "perch", t: 1.2, speechLevel: 0.6,
  spec: { rigType: "flyer", species: "swallow" },
});
assert.ok(perchedSwallowSvg.includes("M -3,-11 L -2,0"), "Perched swallow must render talons gripping perch y=0");

// 2. Statue Rig (Happy Prince): monumental gilded statue with sapphire eyes, rolling tears & detachable sword ruby
const statueWithRuby = renderHighCraftActorSvg({
  x: 640, y: 555, scale: 1.05, view: "three_quarter", t: 0.8, speechLevel: 0.7, expr: "tearful",
  spec: { rigType: "statue", weeping: true, hasSwordRuby: true, hasSapphires: true },
});
const statueWithoutRuby = renderHighCraftActorSvg({
  x: 640, y: 555, scale: 1.05, view: "three_quarter", t: 0.8, expr: "sad",
  spec: { rigType: "statue", weeping: true, hasSwordRuby: false, hasSapphires: true },
});
assert.ok(statueWithRuby.includes("#d40e32"), "Statue before plucking must show crimson sword-hilt ruby");
assert.ok(!statueWithoutRuby.includes("#d40e32"), "Statue after plucking must show empty golden pommel socket");
assert.ok(statueWithRuby.includes("#bfe8ff"), "Weeping statue must render rolling crystal teardrops");

// 3. FACT-ENTITY-SPECIES catches turning a bird/swallow into a humanoid boy doll!
const badBirdPlan = {
  project: "bad-bird-test",
  cast: {
    swallow: { name: "小燕子", rigType: "humanoid", headKind: "short_hero", outfit: "tunic" },
  },
  shots: [],
  audio_tracks: { voices: [] },
};
const badCheck = runDeterministicFactCheck(badBirdPlan);
assert.equal(badCheck.passed, false);
assert.ok(badCheck.violations.some((v) => v.includes("FACT-ENTITY-SPECIES")));

// 4. Living Layered SVG Shots animate data-motion groups dynamically across frames
const rawHeroSvg = `<svg><g data-motion="fall" data-speed="1"><circle cx="100" cy="100" r="5"/></g><g data-motion="shimmer" data-cx="200" data-cy="150"><polygon points="200,145 205,155 195,155"/></g></svg>`;
const f0 = animateLivingSvgLayers(rawHeroSvg, 0.2, { tx: 0, ty: 0 });
const f1 = animateLivingSvgLayers(rawHeroSvg, 0.9, { tx: 12, ty: -4 });
assert.notEqual(f0, f1, "Living SVG layers must animate transforms/opacities over time even on locked camera");
assert.ok(f1.includes('transform="translate('));

// 5. Soundscape validator rejects banned synthetic oscillator WAVs & computes smooth voice ducking
const banned = validateSoundscapeAsset("X:/films/test/audio/foley_mirror_hum.wav");
assert.equal(banned.valid, false);
assert.equal(banned.reason, "banned_synthetic_oscillator_sfx");

const volSilent = computeDuckedTrackVolume(0.2, [{ start: 2.0, duration: 3.0 }], { volume: 0.25, duckTo: 0.08 });
const volSpeaking = computeDuckedTrackVolume(3.0, [{ start: 2.0, duration: 3.0 }], { volume: 0.25, duckTo: 0.08 });
assert.equal(volSilent, 0.25);
assert.equal(volSpeaking, 0.08);

console.log("[PASS] v33.0 Scene-Graph Evolution invariants (multi-species rigs, living SVG layers, species fact-check & soundscape ducking) (5/5)");
