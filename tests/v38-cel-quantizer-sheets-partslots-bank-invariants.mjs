import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { optimizeSvgPathD, vectorSymbolToSvg, traceGridSheetToSvgs, TRACE_PROFILES } from "../src/vtracer-bridge.mjs";
import { renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";
import { computeEconomyArtBudget } from "../src/preprod-breakdown.mjs";
import { generateDirectorEntry } from "../bin/cinevec-studio.mjs";
import { indexSharedAssetDefs } from "../src/turbo-mp4-exporter.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 38, "Engine version must be >= 38.0.0");
assert.ok(TRACE_PROFILES.lean && TRACE_PROFILES.high_craft, "Must preserve both v38 'lean' (default) and v37 'high_craft' selectable profiles");
assert.equal(TRACE_PROFILES.lean.celQuantize, true);
assert.equal(TRACE_PROFILES.high_craft.celQuantize, false);

// 1. Sub-Pixel Collinear-Cubic -> Line + RDP SVG Path Optimizer (`optimizeSvgPathD`)
{
  // Straight horizontal line inflated by kurbo into 4 verbose cubic Béziers:
  const bloated = "M -640.00000,-360.00000 C -420.12345,-360.01 -200.54321,-359.99 0.00000,-360.00000 C 213.33333,-360.02 426.66667,-359.98 640.00000,-360.00000 C 640.01,-120.00 639.99,120.00 640.00,360.00 Z";
  const lean = optimizeSvgPathD(bloated, { lineEps: 0.75, rdpEps: 1.0, step: 0.5 });
  assert.ok(lean.includes("L640,-360") && lean.includes("L640,360") && !lean.includes("C"), `Expected straight cubics to collapse to clean L lines, got: ${lean}`);
  assert.ok(lean.length < bloated.length * 0.22, `Expected >78% path compression on straight staircase paths (${bloated.length} -> ${lean.length} B)`);

  // Waist-hung `part_top` shifts [-targetHeight..0] down to [0..+targetHeight]
  const sym = {
    id: "skirt_part",
    parts: [{ shape: { d: "M -20,-100 C -30,-60 -40,-20 -40,0 L 40,0 C 40,-20 30,-60 20,-100 Z", fill: { kind: "solid", color: [180, 40, 60, 255] } } }],
  };
  const topPinned = vectorSymbolToSvg(sym, { kind: "part_top", targetHeight: 100 });
  assert.ok(topPinned.includes("data-traced-part=\"skirt_part\""), "part_top must emit data-traced-part fragment");
  assert.ok(topPinned.includes(",100") && !topPinned.includes(",-100"), `part_top must shift waist pivot to y=0..+100, got: ${topPinned}`);
}

// 2. Procedural Biomechanical Skeleton + Hand-Painted Vector Part-Slots (`headgear`, `torso`, `skirt`, `cape`, `prop`)
{
  const riggedWalkSvg = renderHighCraftActorSvg({
    x: 480,
    y: 590,
    scale: 1.05,
    view: "side",
    facing: 1,
    action: "walk",
    t: 0.45,
    walkDistPx: 82,
    velocityX: 180,
    speechLevel: 0.72,
    prop: "lantern",
    spec: {
      rigType: "humanoid",
      outfit: "bell_gown",
      hasCape: true,
      customParts: {
        headgearSvg: `<use href="#pslot_bonnet"/>`,
        torsoSvg: `<use href="#pslot_bodice"/>`,
        skirtSvg: `<use href="#pslot_skirt"/>`,
        capeSvg: `<use href="#pslot_shawl"/>`,
        propSvg: `<use href="#pslot_lantern"/>`,
        propId: "lantern",
      },
    },
  });
  assert.ok(riggedWalkSvg.includes("#pslot_bonnet") && riggedWalkSvg.includes("data-part-slot=\"headgear\""), "Must mount headgear part onto procedural head bone");
  assert.ok(riggedWalkSvg.includes("#pslot_bodice") && riggedWalkSvg.includes("data-part-slot=\"torso\""), "Must mount torso part onto procedural spine bone");
  assert.ok(riggedWalkSvg.includes("#pslot_skirt") && riggedWalkSvg.includes("data-part-slot=\"skirt\""), "Must mount skirt part onto procedural pelvis bone with cloth skew");
  assert.ok(riggedWalkSvg.includes("#pslot_shawl") && riggedWalkSvg.includes("data-part-slot=\"cape\""), "Must mount cape part behind shoulders");
  assert.ok(riggedWalkSvg.includes("#pslot_lantern"), "Must mount hand-socket prop part onto procedural wrist");
  // Procedural 5-vowel mouth & eyes STILL active alongside headgear/costume parts!
  assert.ok(riggedWalkSvg.includes("#6e182a") || riggedWalkSvg.includes("#6b1528") || riggedWalkSvg.includes("#781a2f") || riggedWalkSvg.includes("#7f1d32"), "Procedural 5-vowel mouth must remain live when wearing headgear/costume part slots");
}

// 3. 2x2 (4-in-1) Sheet Slicer & Per-Cell Cel Vectorizer (`traceGridSheetToSvgs`)
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v38-sheet-"));
  try {
    const sheetPng = path.join(tmpDir, "quad_sheet.png");
    // Synthesize a clean 2x2 4-panel test sheet via FFmpeg lavfi (4 distinct colored shapes on #00FF00 chroma-key green)
    const mk = spawnSync(
      "ffmpeg",
      [
        "-v", "error", "-y",
        "-f", "lavfi",
        "-i", "color=c=0x00ff00:s=320x320:d=1,drawbox=x=36:y=36:w=88:h=88:c=0xd4af37@1:t=fill,drawbox=x=196:y=36:w=88:h=88:c=0xc82333@1:t=fill,drawbox=x=36:y=196:w=88:h=88:c=0x1d63dc@1:t=fill,drawbox=x=196:y=196:w=88:h=88:c=0x6f42c1@1:t=fill",
        "-frames:v", "1",
        sheetPng,
      ],
      { encoding: "utf8", timeout: 15000 }
    );
    assert.equal(mk.status, 0, `FFmpeg synthetic 2x2 sheet generation failed: ${mk.stderr}`);

    const sliced = traceGridSheetToSvgs(sheetPng, {
      cols: 2,
      rows: 2,
      kind: "part",
      outDir: tmpDir,
      baseId: "part",
    });
    assert.equal(sliced.panelCount, 4, "2x2 sheet must slice into 4 independent SVG panels from 1 image");
    assert.ok(sliced.totalKB < 40, `Expected 4 lean part SVGs < 40 KB total, got ${sliced.totalKB} KB`);
    for (const r of sliced.results) {
      assert.ok(fs.existsSync(r.outSvgPath), `Missing sliced SVG ${r.outSvgPath}`);
      assert.ok(!r.svg.includes("#00ff00"), "Chroma-key #00FF00 background must be stripped from every cell");
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 4. Economy Art Budget Planner (80%+ cloud call reduction) & External Vector Asset Bank Decoupling (< 25 KB TSX!)
{
  const budget = computeEconomyArtBudget([
    { status: "DELTA_P0", type: "stage_plate", id: "st1" },
    { status: "DELTA_P0", type: "stage_plate", id: "st2" },
    { status: "DELTA_P0", type: "stage_plate", id: "st3" },
    { status: "DELTA_P0", type: "insert_svg", id: "ecu1" },
    { status: "DELTA_P0", type: "insert_svg", id: "ecu2" },
    { status: "DELTA_P0", type: "hero_beat_svg", id: "hero1" },
    { status: "DELTA_P0", type: "hero_beat_svg", id: "hero2" },
    { status: "DELTA_P0", type: "cast", id: "seamstress" },
  ]);
  assert.equal(budget.batchedCloudCalls, 3, `Expected 3 batched 2x2 sheet calls (1 stage sheet + 1 insert sheet + 1 cast part sheet), got ${budget.batchedCloudCalls}`);
  assert.ok(budget.savedPct >= 70, `Expected >= 70% cloud call reduction, got ${budget.savedPct}%`);

  const tmpProd = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v38-bank-"));
  try {
    fs.mkdirSync(path.join(tmpProd, "stages"), { recursive: true });
    fs.mkdirSync(path.join(tmpProd, "parts"), { recursive: true });
    fs.writeFileSync(path.join(tmpProd, "stages", "room.svg"), `<svg viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#223344"/></svg>`, "utf8");
    fs.writeFileSync(path.join(tmpProd, "parts", "torso.svg"), `<g data-traced-part="torso"><path d="M-20,-54L20,-54L16,0L-16,0Z" fill="#884422"/></g>`, "utf8");
    fs.writeFileSync(
      path.join(tmpProd, "04-director-plan.json"),
      JSON.stringify({
        project: "bank-test",
        title: "External Bank Test",
        cast: { hero: { name: "Hero", rigType: "humanoid", partSlots: { torso: "parts/torso.svg" } } },
        shots: [{ id: "sh01", scene: "sc01", stage_id: "room", size: "WS", grammar: "ESTABLISHING_WIDE", cam: "locked", start: 0, end: 3, actors: [{ cast_id: "hero", x: 640, y: 580, action: "walk" }] }],
      }),
      "utf8"
    );
    const tsxPath = generateDirectorEntry(tmpProd);
    const tsxSizeKB = fs.statSync(tsxPath).size / 1024;
    const bankPath = path.join(tmpProd, "previews", "vector-asset-bank.json");
    assert.ok(fs.existsSync(bankPath), "Must emit decoupled previews/vector-asset-bank.json");
    assert.ok(tsxSizeKB < 25, `director-entry.tsx must be lightweight (< 25 KB), got ${tsxSizeKB.toFixed(1)} KB`);
    const bankJson = JSON.parse(fs.readFileSync(bankPath, "utf8"));
    assert.ok(bankJson.sharedDefs.includes("pslot_def_hero_torso"), "External vector asset bank must pool partSlots in sharedDefs");
    const defMap = indexSharedAssetDefs(bankJson.sharedDefs);
    assert.ok(defMap.has("pslot_def_hero_torso"), "Turbo MP4 exporter must index pooled sharedDefs for per-frame isolation");
  } finally {
    fs.rmSync(tmpProd, { recursive: true, force: true });
  }
}

console.log("[PASS] v38.0 Flat-cel quantizer, sub-pixel RDP path optimizer, 2x2 sheet slicer, skeleton part-slot rigging & external vector asset bank verified.");
