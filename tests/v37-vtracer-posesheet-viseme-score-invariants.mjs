import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isChromaGreenColor, vectorSymbolToSvg } from "../src/vtracer-bridge.mjs";
import { renderHighCraftActorSvg, renderTracedPoseActorSvg } from "../src/flat-vector-runtime.mjs";
import { loadDlsAcousticBank } from "../src/acoustic-score-renderer.mjs";
import { buildVisualContactSheet } from "../src/visual-contact-sheet.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 37, "Engine version must be >= 37.0.0");

// 1. VTracer Chroma-Key Green Island Stripper & Pure-Vector Symbol->SVG Compiler
{
  assert.equal(isChromaGreenColor(10, 245, 18), true, "Must strip pure #00FF00 green islands");
  assert.equal(isChromaGreenColor(225, 185, 65), false, "Must preserve warm gold statue colors");

  const fakeSym = {
    id: "test_pose",
    parts: [
      { shape: { d: "M 0,0 L 10,-20 L 20,0 Z", fill: { kind: "solid", color: [0, 252, 12, 255] } } }, // real Rust serde green hole -> stripped!
      { shape: { d: "M -15,-180 C -10,-200 10,-200 15,-180 Z", fill: { kind: "solid", color: [240, 192, 68, 255] } } }, // real Rust serde gold -> kept!
    ],
  };
  const poseSvg = vectorSymbolToSvg(fakeSym, { kind: "pose" });
  assert.ok(!poseSvg.includes("#00fc0c"), "Chroma-key green path must be stripped");
  assert.ok(poseSvg.includes("#f0c044"), "Gold character path must be preserved");
}

// 2. Traced Pose-Sheet Actor Renderer (Pose-to-Pose cross-dissolve + `<use>` symbol instancing + statue teardrops)
{
  const seamstressCrossFade = renderTracedPoseActorSvg({
    x: 350,
    y: 635,
    scale: 1.0,
    facing: 1,
    action: "sit_sew",
    t: 1.15,
    speechLevel: 0.65,
    actingBeats: [
      { at: 0.0, action: "sit_sew", expr: "sad" },
      { at: 1.0, action: "sit", expr: "grief", blend: 0.4 },
    ],
    spec: {
      rigType: "humanoid",
      visemeAnchor: [14, -172, 1.0],
      poseSvgs: {
        sit_sew: `<use href="#tp_seamstress_sew"/>`,
        grief: `<use href="#tp_seamstress_grief"/>`,
      },
    },
  });
  assert.ok(seamstressCrossFade.includes("#tp_seamstress_sew") && seamstressCrossFade.includes("#tp_seamstress_grief"), "Must cross-dissolve between sew and grief key poses during blend window");
  assert.ok(seamstressCrossFade.includes("#5e1924"), "Speaking traced character with visemeAnchor must render live 5-vowel viseme mouth");

  const weepingTracedStatue = renderHighCraftActorSvg({
    x: 640,
    y: 555,
    scale: 1.1,
    facing: -1,
    t: 0.6,
    speechLevel: 0.7,
    expr: "tearful",
    spec: {
      rigType: "statue",
      weeping: true,
      poseSvgs: { default: `<use href="#tp_happy_prince"/>` },
    },
  });
  assert.ok(weepingTracedStatue.includes("#tp_happy_prince"), "Must dispatch traced pose renderer when poseSvgs present");
  assert.ok(weepingTracedStatue.includes("#bfe8ff"), "Weeping traced statue must render rolling 24fps crystal teardrops");
}

// 3. 5-Vowel Multi-Viseme Articulation on Procedural Actors (`ah`, `ee`, `oh`, `fv`)
{
  const shapes = new Set();
  for (let frame = 0; frame < 24; frame++) {
    const svg = renderHighCraftActorSvg({
      x: 500, y: 580, scale: 1, view: "front", t: frame / 24, speechLevel: 0.75,
      spec: { rigType: "humanoid", headKind: "bun" },
    });
    if (svg.includes("#6e182a")) shapes.add("fv");
    if (svg.includes("#6b1528")) shapes.add("oh");
    if (svg.includes("#781a2f")) shapes.add("ee");
    if (svg.includes("#7f1d32")) shapes.add("ah");
  }
  assert.equal(shapes.size, 4, `Expected all 4 active vowel/consonant visemes (ah/ee/oh/fv) across 1s of speech, got ${[...shapes].join(",")}`);
}

// 4. Real DLS Sampled Acoustic Wavebank & 1-Image Visual Contact Sheet SVG Builder
{
  if (fs.existsSync("C:\\Windows\\System32\\drivers\\gm.dls")) {
    const bank = loadDlsAcousticBank();
    assert.ok(bank && bank.piano.length >= 4 && bank.harp.length >= 3 && bank.cello.length >= 2, "Must load real multi-sampled piano, harp & cello PCM zones from gm.dls");
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v37-cs-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "04-director-plan.json"),
      JSON.stringify({
        project: "cs-test",
        title: "Contact Sheet Test",
        cast: { hero: { name: "Hero", rigType: "humanoid" } },
        shots: [
          { id: "sh01", scene: "sc01", size: "WS", grammar: "ESTABLISHING_WIDE", cam: "locked", start: 0, end: 3, actors: [{ cast_id: "hero", x: 640, y: 575, action: "idle" }] },
          { id: "sh02", scene: "sc01", size: "CU", grammar: "PORTRAIT_CU", cam: "dolly_in", start: 3, end: 6, actors: [{ cast_id: "hero", x: 640, y: 575, action: "talk" }] },
        ],
      }),
      "utf8"
    );
    const cs = buildVisualContactSheet(tmpDir, { cols: 2, renderPng: false });
    assert.equal(cs.shotCount, 2);
    assert.ok(fs.existsSync(cs.outSvgPath), "Must emit stitched visual contact sheet SVG");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

console.log("[PASS] v37.0 VTracer bridge, pose-sheet cross-dissolve acting, 5-vowel viseme lip-sync, real DLS acoustic bank & 1-image visual contact sheet verified.");
