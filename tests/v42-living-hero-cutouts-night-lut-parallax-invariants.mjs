/**
 * @cinevec/engine v42.0 Invariants — Living 12fps/24fps Hero Close-Ups, Dynamic Pluck-to-Empty-Hilt Socket,
 * Environmental Night/Candlelight `<feColorMatrix>` Relighting (Zero Blur!), Hand-Inked Ghibli Ashlar Pedestals &
 * Topological Auto-Depth Sky/Cloud 2.5D Parallax
 */
import assert from "node:assert/strict";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";
import { prepareAnimatedHeroBaseSvg, renderLivingHeroActionOverlaySvg } from "../src/living-hero-cutouts.mjs";
import { renderFlyerEntitySvg } from "../src/entity-rigs.mjs";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { renderLockedMonumentPedestalSvg } from "../src/pedestal-and-relight.mjs";
import { splitStageForegroundSvg } from "../src/living-svg-layers.mjs";

console.log("=== @cinevec/engine v42.0 Living Close-Ups, Night Relighting & Topological Parallax Invariants ===");

// 1. Engine version bumped to >= 42.0.0
const majorVer = Number.parseInt(String(CINEVEC_ENGINE_VERSION).split(".")[0], 10);
assert.ok(majorVer >= 42, `Expected engine version >= 42.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 2. Unified 12fps On-Twos 5-Phase Studio Ghibli Cel Swallow Rig (`artStyle: "cel_anime"`)
const ghibliSwallowSpec = {
  rigType: "flyer",
  species: "swallow",
  artStyle: "cel_anime",
  hairHi: "#355a96",
  colors: { top: "#1b3159", skin: "#f6f1e6", accent: "#c94730" },
};
const wingT0 = renderFlyerEntitySvg({ x: 640, y: 360, scale: 4.5, action: "fly", t: 0.0, prop: "ruby", spec: ghibliSwallowSpec });
const wingT1 = renderFlyerEntitySvg({ x: 640, y: 360, scale: 4.5, action: "fly", t: 0.22, prop: "ruby", spec: ghibliSwallowSpec });
assert.notEqual(wingT0, wingT1, "12fps On-Twos Ghibli Swallow wing phases MUST change across time!");
assert.ok(!/feGaussianBlur/i.test(wingT0), "Ghibli Swallow rig MUST NOT contain <feGaussianBlur>!");
assert.ok(wingT0.includes("#e01138"), "Ghibli Swallow carrying prop='ruby' MUST render crimson ruby in beak!");

// 3. `prepareAnimatedHeroBaseSvg` & `renderLivingHeroActionOverlaySvg` dynamic `pluck_ruby_hilt` state switch
const mockPluckSvg = `<g transform="translate(640,360)">
  <path d="M-640,-360L640,-360L640,360L-640,360Z" fill="#0c2b4a"/>
  <path d="M-260,-150L-120,-80L-140,20Z" fill="#2a3c5d"/>
  <path d="M126,2L194,20L188,48L122,62Z" fill="#bc313e"/>
  <path d="M240,40L480,180L460,290L220,120Z" fill="#c69648"/>
</g>`;
const prepPluck = prepareAnimatedHeroBaseSvg(mockPluckSvg, "pluck_ruby_hilt");
assert.ok(!prepPluck.svg.includes("#2a3c5d"), "Frozen painted bird on left MUST be stripped from pluck_ruby_hilt base!");
assert.ok(!prepPluck.svg.includes("#bc313e"), "Static ruby MUST be extracted into dynamic socket metadata!");
assert.ok(prepPluck.svg.includes("#c69648"), "Golden sword hilt on right MUST be preserved!");
assert.equal(prepPluck.meta?.rubyDs?.length, 1, "Exact ruby facet path MUST be captured in heroMeta!");

const beforePluckOverlay = renderLivingHeroActionOverlaySvg("pluck_ruby_hilt", 0.6, 3.0, { heroMeta: prepPluck.meta });
const afterPluckOverlay = renderLivingHeroActionOverlaySvg("pluck_ruby_hilt", 2.4, 3.0, { heroMeta: prepPluck.meta });
assert.ok(beforePluckOverlay.includes(`fill="#bc313e"`), "Before u=0.48, sword hilt socket MUST hold the gleaming red ruby!");
assert.ok(afterPluckOverlay.includes(`fill="#4f370f"`), "After u=0.48, sword hilt socket MUST turn into an empty dark-gold socket!");
assert.ok(afterPluckOverlay.includes(`#e01138`), "After u=0.48, flying Swallow MUST carry the plucked ruby in its beak!");

// 4. Environmental Night & Warm Candlelight `<feColorMatrix>` Actor Relighting (ZERO `<feGaussianBlur>`!)
const statueSpec = {
  rigType: "statue",
  poseSvgs: { default: `<path d="M-20,-200L20,-200L20,0L-20,0Z" fill="#e8c35a"/>` },
};
const dayActorSvg = renderHighCraftActorSvg({ x: 640, y: 555, grade: "winter_warm", interior: false, spec: statueSpec });
const nightActorSvg = renderHighCraftActorSvg({ x: 640, y: 555, grade: "moonlit_teal", interior: false, spec: statueSpec });
const atticCandleActorSvg = renderHighCraftActorSvg({ x: 332, y: 632, grade: "winter_warm", interior: true, spec: statueSpec });

assert.ok(!dayActorSvg.includes("feColorMatrix"), "Daytime exterior statue MUST keep warm golden leaf without night LUT!");
assert.ok(nightActorSvg.includes("feColorMatrix") && nightActorSvg.includes("0.68 0.03 0.06"), "Night exterior actor MUST apply Prussian-bronze moonlit <feColorMatrix> shader!");
assert.ok(atticCandleActorSvg.includes("feColorMatrix"), "Warm candlelit interior actor MUST apply flickering candlelight <feColorMatrix> wrap!");
assert.ok(!/feGaussianBlur/i.test(nightActorSvg) && !/feGaussianBlur/i.test(atticCandleActorSvg), "Environmental relighting MUST NEVER emit <feGaussianBlur>!");

// 5. Hand-Inked Ghibli Ashlar Stonework Pedestal across all 3 camera elevations
for (const elev of ["eye_level", "high_angle", "low_angle"]) {
  const ped = renderLockedMonumentPedestalSvg(elev, { isNight: elev === "low_angle" });
  assert.ok(ped.backPlinthSvg.includes("Q ") || ped.backPlinthSvg.includes("C "), `Pedestal (${elev}) MUST feature hand-inked curved Ghibli entasis/cyma-recta stonework!`);
  assert.ok(Number.isFinite(ped.footPlantY), `Pedestal (${elev}) MUST expose exact footPlantY!`);
}

// 6. Topological Auto-Depth Sky/Cloud 2.5D Multiplane Parallax (`autoParallax: true`)
const sampleExteriorStage = `<rect width="1280" height="720" fill="#102244"/>
<g id="stage_paths" transform="translate(640,360)">
  <path d="M-640,-360L640,-360L640,-120L-640,-120Z" fill="#1a3362"/>
  <path d="M-220,-260C-180,-290 -90,-285 -50,-250Z" fill="#325086"/>
  <path d="M-640,-40L640,-40L640,360L-640,360Z" fill="#2c2430"/>
</g>
<g id="night_sky_celestial"><circle cx="980" cy="110" r="32" fill="#fff6d6"/></g>`;
const splitAuto = splitStageForegroundSvg(sampleExteriorStage, "sh_test", { autoParallax: true });
assert.ok(splitAuto.skySvg.includes("#102244") && splitAuto.skySvg.includes("#325086") && splitAuto.skySvg.includes("night_sky_celestial"), "autoParallax MUST lift backdrop rect, upper clouds (maxY <= -45), and moon/stars into skySvg!");
assert.ok(splitAuto.bgSvg.includes("#2c2430") && !splitAuto.bgSvg.includes("#325086"), "Ground & town architecture (maxY > -45) MUST stay contact-locked in Z=0 bgSvg!");

console.log("ALL v42.0 LIVING HERO CLOSE-UP, NIGHT RELIGHTING & PARALLAX INVARIANTS PASSED!");
