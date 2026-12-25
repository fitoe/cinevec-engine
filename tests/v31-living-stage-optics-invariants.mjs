import assert from "node:assert/strict";
import {
  renderLivingStageMidgroundSvg,
  renderLivingStageForegroundSvg,
  renderActorCastShadowSvg,
  renderPureVectorOpticsOverlaySvg,
} from "../src/living-stage-fx.mjs";

console.log("=== Running v31 Pure-Vector Living Stage & Cinema Optics Invariants ===");

const intMid = renderLivingStageMidgroundSvg("warm_cottage", "warm_candle", 1.2, true, 1);
assert.ok(intMid.includes("<ellipse"), "interior should render flickering candlelight pools");
assert.ok(intMid.includes("<polygon"), "should render breathing volumetric light shafts");
assert.ok(!intMid.includes("<feGaussianBlur"), "must remain 100% blur-free pure vector");

const extMid = renderLivingStageMidgroundSvg("enchanted_forest", "forest_dusk", 2.5, false, 2);
assert.ok(extMid.includes("lv_birds"), "exterior should render distant flapping bird flock");
assert.ok(!extMid.includes("<feGaussianBlur"));

const mirMid = renderLivingStageMidgroundSvg("royal_hall", "emerald_mirror", 0.8, true, 3);
assert.ok(mirMid.includes("lv_arcane"), "mirror hall should render rising emerald arcane embers");

const extFg = renderLivingStageForegroundSvg("enchanted_forest", "forest_dusk", 1.5, false, 4);
assert.ok(extFg.includes("lv_fg_fronds"), "exterior foreground should render wind-swaying framing fronds");
assert.ok(extFg.includes("lv_motes"), "should render drifting wind leaves & motes");

const intFg = renderLivingStageForegroundSvg("warm_cottage", "warm_candle", 1.5, true, 4);
assert.ok(!intFg.includes("lv_fg_fronds"), "interior must NOT render exterior tree fronds");
assert.ok(intFg.includes("lv_motes"), "interior should render sunlit dust motes");

const shadow = renderActorCastShadowSvg(500, 585, 0.96, 1);
assert.ok(shadow.includes("<ellipse") && shadow.includes("skewX"));

const optics1 = renderPureVectorOpticsOverlaySvg(0);
const optics2 = renderPureVectorOpticsOverlaySvg(4);
assert.ok(optics1.includes("ds_paper_weave") && optics1 !== optics2, "film grain should animate subtly across frames");

console.log("[PASS] v31 Pure-Vector Living Stage & Cinema Optics verified (0 feGaussianBlur, living ecology + optics active).");
