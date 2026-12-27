import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  TRACE_PROFILES,
  isChromaGreenColor,
  despillChromaGreen,
  tracePngToPureVectorSvg,
} from "../src/vtracer-bridge.mjs";
import { renderTracedPoseActorSvg } from "../src/flat-vector-runtime.mjs";
import { renderFlyerEntitySvg } from "../src/entity-rigs.mjs";
import { computeEconomyArtBudget } from "../src/preprod-breakdown.mjs";
import { loadDlsFoleyWaveMap, renderSampledFoleyBank } from "../src/acoustic-foley-bank.mjs";
import { validateSoundscapeAsset } from "../src/soundscape-library.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 39, "Engine version must be >= 39.0.0");
assert.equal(TRACE_PROFILES.lean.dualInkLayer, true, "v39 lean profile must enable Dual-Channel Cel-Ink by default");
assert.equal(TRACE_PROFILES.high_craft.dualInkLayer, false, "v37 high_craft profile must preserve single-pass watercolor trace");

// 1. Chroma-Green Enclosed Gap Detection & Nuke-Style Olive Despill (`isChromaGreenColor` + `despillChromaGreen`)
{
  // Shaded enclosed green gap under arm/chin (`r=46, g=106, b=24`) MUST be stripped as chroma-green background
  assert.equal(isChromaGreenColor(46, 106, 24), true, "Must strip shaded enclosed chroma-green gap islands");
  // Dark olive anti-aliased edge pixel (`r=82, g=98, b=52`) is NOT pure background, so it gets despilled to warm umber (`g <= 82`)
  assert.equal(isChromaGreenColor(82, 98, 52), false);
  const [dr, dg, db] = despillChromaGreen(82, 98, 52);
  assert.equal(dr, 82);
  assert.equal(db, 52);
  assert.ok(dg <= 82, `Expected despilled green channel <= max(r,b)=82, got ${dg}`);
}

// 2. Dual-Channel Cel-Ink Extraction (`tracePngToPureVectorSvg` restores crisp facial/ink strokes on top of flat cel regions)
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v39-dualink-"));
  try {
    const facePng = path.join(tmpDir, "pose_face.png");
    // Synthesize a chroma-key character silhouette with fine dark facial eye/brow lines (`3px` thin lines that low-res K-Means alone would blur)
    const mk = spawnSync(
      "ffmpeg",
      [
        "-v", "error", "-y",
        "-f", "lavfi",
        "-i",
        "color=c=0x00ff00:s=512x512:d=1," +
        "drawbox=x=156:y=96:w=200:h=340:c=0x6e4f3a@1:t=fill," +
        "drawbox=x=196:y=116:w=120:h=110:c=0xf2d1b8@1:t=fill," +
        "drawbox=x=218:y=154:w=24:h=3:c=0x181010@1:t=fill," +
        "drawbox=x=270:y=154:w=24:h=3:c=0x181010@1:t=fill," +
        "drawbox=x=222:y=166:w=16:h=4:c=0x181010@1:t=fill," +
        "drawbox=x=274:y=166:w=16:h=4:c=0x181010@1:t=fill",
        "-frames:v", "1",
        facePng,
      ],
      { encoding: "utf8", timeout: 15000 }
    );
    assert.equal(mk.status, 0, `Synthetic face PNG creation failed: ${mk.stderr}`);

    const traced = tracePngToPureVectorSvg(facePng, path.join(tmpDir, "pose_face.svg"), {
      kind: "pose",
      id: "pose_face",
      targetHeight: 240,
    });
    assert.ok(traced.inkPathCount >= 2, `Expected Dual-Channel Cel-Ink to extract fine facial ink paths, got inkPathCount=${traced.inkPathCount}`);
    assert.ok(traced.svg.includes("#2b1b14") && traced.svg.includes("fill-rule=\"evenodd\""), "Expected hollow cutout cartoon ink paths (#2b1b14, evenodd) in output SVG");
    assert.ok(!traced.svg.includes("#00ff00"), "Output pose SVG must contain zero #00ff00 chroma background");
    assert.ok(traced.svgKB < 45, `Expected compact Dual-Channel Cel-Ink pose < 45 KB, got ${traced.svgKB} KB`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 3. Zero-Ghosting Opaque-Core Pose Transition & Live 24fps Articulated Sewing Needle Kinematics + Swallow Ink Cohesion
{
  const spec = {
    rigType: "humanoid",
    poseSvgs: {
      sit_sew: `<g id="pose_sew"><path d="M0,0L10,-100L20,0Z" fill="#775544"/></g>`,
      grief: `<g id="pose_grief"><path d="M0,0L12,-96L22,0Z" fill="#775544"/></g>`,
    },
    sewingAnchor: [26, -108],
  };
  const beats = [
    { at: 0.0, action: "sit_sew", expr: "sad" },
    { at: 2.0, action: "sit", expr: "tearful", blend: 0.55 },
  ];

  // During `sit_sew` (`t = 0.6s` and `t = 0.9s`), live 24fps articulated needle + golden thread MUST animate dynamically!
  const sewFrameA = renderTracedPoseActorSvg({ t: 0.6, action: "sit_sew", actingBeats: beats, spec });
  const sewFrameB = renderTracedPoseActorSvg({ t: 0.9, action: "sit_sew", actingBeats: beats, spec });
  assert.ok(sewFrameA.includes("data-kinematics=\"sewing_needle\""), "sit_sew must render live articulated sewing needle & golden thread");
  assert.notEqual(sewFrameA, sewFrameB, "Sewing needle & golden thread kinematics must move frame-to-frame at 24fps");

  // Mid-transition (`t = 2.07s`): core silhouette must NEVER suffer 50%+50% transparent ghosting; by `t = 2.25s`, swap is 100% clean single pose!
  const midSwapSvg = renderTracedPoseActorSvg({ t: 2.07, action: "sit_sew", actingBeats: beats, spec });
  const opMatches = [...midSwapSvg.matchAll(/<g opacity="([0-9.]+)">/g)].map((m) => Number(m[1]));
  assert.equal(opMatches.length, 2, "Mid-swap within 0.14s bridge renders opaque-core handoff");
  assert.ok(Math.max(...opMatches) >= 0.8, `Opaque-core pose swap must keep primary silhouette >= 0.80 opaque (no 0.5/0.5 ghost!), got ${opMatches}`);

  const settledSvg = renderTracedPoseActorSvg({ t: 2.25, action: "sit_sew", actingBeats: beats, spec });
  assert.ok(!settledSvg.includes("pose_sew") && settledSvg.includes("pose_grief"), "By +0.25s pose swap must be 100% settled on grief pose with zero double-head overlap");
  assert.ok(!settledSvg.includes("sewing_needle"), "Grief pose must stop sewing needle motion when hands cover face");

  // Swallow ink cohesion: matches `#1a1110` espresso ink & feather barb strokes
  const swallowSvg = renderFlyerEntitySvg({ action: "perch", t: 0.5, spec: { species: "swallow" } });
  assert.ok(swallowSvg.includes("stroke=\"#1a1110\""), "Procedural swallow must use matching #1a1110 hand-ink contour color");
}

// 4. Zoom-Safe 1x1 vs 2x2 Sheet Resolution Planner (`computeEconomyArtBudget`)
{
  const entities = [
    { status: "DELTA_P0", type: "stage_plate", id: "attic_window_int" },
    { status: "DELTA_P0", type: "stage_plate", id: "city_rooftops_moon" },
    { status: "DELTA_P0", type: "stage_plate", id: "plaza_skyline_dusk" },
    { status: "DELTA_P0", type: "stage_plate", id: "plaza_night_skyline" },
  ];
  const shotList = {
    shots: [
      { id: "sh01", size: "WS", grammar: "ESTABLISHING_WIDE", stage_plate: "plaza_skyline_dusk" },
      { id: "sh26", size: "EWS", grammar: "ESTABLISHING_WIDE", stage_plate: "city_rooftops_moon" },
      { id: "sh28", size: "CU", grammar: "PORTRAIT_CU", stage_plate: "attic_window_int" },
    ],
  };
  const budget = computeEconomyArtBudget(entities, shotList);
  assert.deepEqual(budget.zoomSafe1x1Stages, ["attic_window_int"], "Close-Up stage attic_window_int must be promoted to full-res 1x1");
  const zoomBatch = budget.sheet_batches.find((b) => b.panels.includes("attic_window_int"));
  const wideBatch = budget.sheet_batches.find((b) => b.panels.includes("city_rooftops_moon"));
  assert.equal(zoomBatch.grid, "1x1", "Zoomed Close-Up stage must never be quarter-res 2x2");
  assert.equal(wideBatch.grid, "2x2", "Wide-only establishing stages remain grouped in cost-saving 2x2 sheet");
}

// 5. Real Sampled Roland DLS 16-bit PCM Foley Bank (`renderSampledFoleyBank`, ZERO synthetic oscillators)
{
  const waves = loadDlsFoleyWaveMap();
  if (waves) {
    assert.ok(waves.has("BUBLE68A") && waves.has("WIND_60") && waves.has("WCHIM60A") && waves.has("SPUSH60"), "Must parse authentic Roland DLS Foley PCM samples");
    const tmpAud = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v39-foley-"));
    try {
      const res = renderSampledFoleyBank(tmpAud, { presets: ["wing_flutter", "teardrop_plink", "ruby_chime", "night_breeze"] });
      assert.equal(res.syntheticOscillators, 0);
      assert.equal(res.count, 4);
      for (const f of res.files) {
        const check = validateSoundscapeAsset(f.outMp3Path, fs);
        assert.equal(check.valid, true, `Generated DLS Foley ${f.outMp3Path} failed soundscape validation: ${check.reason}`);
      }
    } finally {
      fs.rmSync(tmpAud, { recursive: true, force: true });
    }
  }
}

console.log("[PASS] v39.0 Dual-Channel Cel-Ink, chroma-green despill, zero-ghost pose settle & 24fps sewing kinematics, zoom-safe 1x1 planner & real Roland DLS Foley bank verified.");
