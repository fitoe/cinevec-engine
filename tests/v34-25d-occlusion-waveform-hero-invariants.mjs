import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { splitStageForegroundSvg } from "../src/living-svg-layers.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { runDeterministicFactCheck, runFactCheckOnDir } from "../src/fact-check-engine.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 34, "Engine version must be >= 34.0.0");

// 1. 2.5D Foreground Scene-Graph Z-Splitting (`data-layer="foreground"`)
{
  const sampleStage = `<svg viewBox="0 0 1280 720">
    <defs><linearGradient id="oakGrad"><stop offset="0%" stop-color="#643"/></linearGradient></defs>
    <rect id="wall" width="1280" height="720" fill="#222"/>
    <g id="chair"><rect x="440" y="500" width="60" height="100" fill="#532"/></g>
    <g id="sewing_table" data-layer="foreground">
      <g id="table_slab"><rect x="420" y="565" width="260" height="20" fill="url(#oakGrad)"/></g>
      <g data-motion="pulse"><circle cx="634" cy="466" r="12" fill="#ffe"/></g>
    </g>
    <g id="window_beam"><polygon points="800,100 900,100 700,680" fill="#aaf"/></g>
  </svg>`;

  const { bgSvg, foreSvg } = splitStageForegroundSvg(sampleStage, "sh27");
  assert.ok(bgSvg.includes('id="chair"'), "Background must keep chair behind actor");
  assert.ok(bgSvg.includes('id="window_beam"'), "Background must keep trailing room elements");
  assert.ok(!bgSvg.includes("sewing_table"), "Foreground table must be removed from background plane");
  assert.ok(foreSvg.includes("sewing_table"), "Foreground plane must contain extracted table subtree");
  assert.ok(foreSvg.includes("fg_sh27_oakGrad"), "Foreground plane must re-scope defs IDs to avoid DOM ID collisions");
  assert.ok(foreSvg.includes("url(#fg_sh27_oakGrad)"), "Foreground plane gradient refs must resolve to scoped defs");
  assert.ok(foreSvg.includes('data-motion="pulse"'), "Foreground living layers must remain animatable at 24fps");
}

// 2. Stage Perspective Anchors (`ground_y`, `actor_scale`, `has_pedestal`, `snap_ground`) & Waveform Envelope Pass-Through
{
  const spine = {
    project: "v34-test",
    title: "V34 Test",
    verbatim_hash: "abc123",
    cues: [
      {
        id: "cue_01",
        scene: "sc01",
        speaker: "happy_prince",
        line: "我站在高高的石柱上。",
        src: "../audio/cue_01.mp3",
        duration: 2.0,
        env: [0, 0.45, 0.82, 0.61, 0, 0.54],
      },
    ],
  };
  const castStages = {
    cast: {
      happy_prince: { name: "快乐王子", role: "雕像", rigType: "statue", hasPedestal: true },
      swallow: { name: "小燕子", role: "小鸟", rigType: "flyer", species: "swallow" },
    },
    stages: {
      plaza_night_upward: {
        interior: false,
        ground_y: 565,
        actor_scale: 1.24,
        has_pedestal: true,
        snap_ground: true,
      },
    },
  };
  const visual = {
    visual_timeline: [
      {
        scene: "sc01",
        stage_id: "plaza_night_upward",
        stage_plate: "plaza_night_upward",
        cut_at: "film_end",
        size: "MS",
        grammar: "TWO_SHOT_STAGING",
        actors: [
          { cast_id: "happy_prince", x: 640, y: 555, action: "idle", expr: "solemn" },
          { cast_id: "swallow", x: 610, y: 554, action: "perch", expr: "gentle" },
        ],
      },
    ],
  };

  const plan = compileVisualChoreographyToDirectorPlan(spine, visual, castStages);
  const princeActor = plan.shots[0].actors[0];
  const swallowActor = plan.shots[0].actors[1];
  assert.equal(princeActor.hasPedestal, false, "Statue must suppress built-in mini-pedestal on stages with architectural pedestal");
  assert.equal(princeActor.y, 565, "Statue must snap cleanly to stage ground_y=565");
  assert.equal(princeActor.scale, 1.24, "Actor without explicit scale inherits stage perspective actor_scale");
  assert.equal(swallowActor.y, 564, "Perched flyer snaps cleanly to plinth top y=564");
  assert.deepEqual(plan.audio_tracks.voices[0].env, [0, 0.45, 0.82, 0.61, 0, 0.54], "24fps PCM envelope must pass into director plan");

  const fc = runDeterministicFactCheck(plan, spine);
  assert.equal(fc.passed, true, `Expected clean fact-check, got: ${fc.violations.join("; ")}`);
}

// 3. Fact-Check Rejections: Double-Pedestal, Floating Ground Contact, Dumped Rig in Stage/Hero SVGs
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v34-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "stages"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "shots"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "stages", "bad_stage.svg"),
      `<svg viewBox="0 0 1280 720"><defs><linearGradient id="hc1_top"/></defs></svg>`,
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "shots", "bad_hero.svg"),
      `<svg viewBox="0 0 1280 720"><defs><radialGradient id="hc3_skin"/></defs></svg>`,
      "utf8"
    );
    const badPlan = {
      project: "bad-v34",
      cast: {
        happy_prince: { name: "王子", role: "金像", rigType: "statue", hasPedestal: true },
      },
      stages: {
        bad_stage: { ground_y: 565, has_pedestal: true },
      },
      shots: [
        {
          id: "sh01",
          scene: "sc01",
          stage_id: "bad_stage",
          stage_plate: "bad_stage",
          size: "MS",
          grammar: "ESTABLISHING_WIDE",
          start: 0,
          end: 3,
          actors: [{ cast_id: "happy_prince", x: 640, y: 540, action: "idle", hasPedestal: true }],
        },
      ],
    };
    fs.writeFileSync(path.join(tmpDir, "04-director-plan.json"), JSON.stringify(badPlan, null, 2), "utf8");

    const res = runFactCheckOnDir(tmpDir);
    assert.equal(res.passed, false);
    assert.ok(res.violations.some((v) => v.includes("[FACT-DOUBLE-PEDESTAL]")), "Must catch double-pedestal bug");
    assert.ok(res.violations.some((v) => v.includes("[FACT-GROUND-CONTACT]")), "Must catch 25px floating statue feet");
    assert.ok(res.violations.some((v) => v.includes("[FACT-CLEAN-STAGE]")), "Must catch dumped hc* actor inside stage SVG");
    assert.ok(res.violations.some((v) => v.includes("[FACT-HERO-BESPOKE]")), "Must catch dumped hc* paper-doll inside hero SVG");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

console.log("[PASS] v34 2.5D foreground occlusion, stage anchors, 24fps waveform lip-sync & anti-paper-doll SVG gates verified.");
