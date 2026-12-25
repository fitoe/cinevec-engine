import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildLockedAudioSpine,
  compileVisualChoreographyToDirectorPlan,
  gateDualTrackFidelity,
} from "../src/dual-track-spine.mjs";
import { gateDirectorPlan } from "../src/studio-gates.ts";

console.log("=== Running v26 Dual-Track Audio-Spine & Visual Choreography Invariants ===");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v26-"));
try {
  const fountain = `Title: Dual-Track Test

INT. GRAND MIRROR HALL - NIGHT

NARRATOR (V.O.)
过了一年，国王又娶了一位王后。她有一面神奇的魔镜，从来只说真话。

新王后
魔镜，魔镜，墙上的魔镜，全国谁是最美丽的女人？

猎人
遵命，王后陛下。
`;
  const castStages = {
    project: "v26-test",
    cast: {
      evil_queen: { name: "新王后", headKind: "royal_hood", outfit: "robe", colors: { top: "#3B1954", bottom: "#191129" } },
      huntsman: { name: "猎人", headKind: "bearded_ranger", outfit: "tunic", colors: { top: "#274B35", bottom: "#3D2B1F" } },
    },
    stages: {
      grand_hall: { preset: "grand_hall", atmosphere: "none" },
    },
  };
  fs.writeFileSync(path.join(tmpDir, "01-act1.fountain"), fountain, "utf8");
  fs.writeFileSync(path.join(tmpDir, "cast-stages.json"), JSON.stringify(castStages, null, 2), "utf8");

  // 1. Build immutable locked audio spine (dryRun)
  const { spine } = buildLockedAudioSpine(tmpDir, { dryRun: true, maxSubtitleChars: 24 });
  assert.ok(spine.cues.length >= 4, `Expected >=4 short cues, got ${spine.cues.length}`);
  assert.ok(spine.cues.every((c) => c.char_len <= 24), "Every cue must respect maxSubtitleChars=24");

  // 2. Choreograph multi-shot montage + silent pause_before tension shot WITHOUT altering a single character of text
  const cueChoreo = spine.cues.map((c, idx) => {
    if (idx === 0) {
      return {
        cue_id: c.id,
        shots: [
          { size: "EWS", type: "establishing", stage_id: "grand_hall", stage_plate: "grand_hall", cam: "tilt_down", grade: "gothic_violet", actors: [] },
        ],
      };
    }
    if (idx === 1) {
      // Split 1 spoken cue into 2 visual montage shots (Wide -> ECU Mirror)!
      return {
        cue_id: c.id,
        shots: [
          { weight: 0.5, size: "MS", type: "dialogue", stage_id: "grand_hall", stage_plate: "grand_hall_low", cam: "locked", actors: [{ id: "evil_queen", action: "idle", expr: "haughty", gaze: "up" }] },
          { weight: 0.5, size: "ECU", type: "insert", stage_id: "grand_hall", svg: "shots/sh09.svg", cam: "soft_zoom", mirror_pulse: true, actors: [] },
        ],
      };
    }
    if (idx === 2) {
      // Insert a 1.6s silent tension beat BEFORE the cue speaks!
      return {
        cue_id: c.id,
        pause_before: 1.6,
        pause_shot: { size: "BROLL", type: "broll", stage_id: "grand_hall", stage_plate: "grand_hall", cam: "pan_right", bgm_mute: true, actors: [] },
        shots: [
          { size: "CU", type: "reaction", stage_id: "grand_hall", cam: "push_in", grade: "crimson_rage", actors: [{ id: "evil_queen", action: "command", expr: "furious", gaze: "right" }] },
        ],
      };
    }
    return {
      cue_id: c.id,
      shots: [
        { size: "OTS", type: "dialogue", stage_id: "grand_hall", stage_plate: "grand_hall_reverse", ots_actor: "evil_queen", ots_side: "left", cam: "locked", actors: [{ id: "huntsman", action: "bow", expr: "troubled", gaze: "down" }] },
      ],
    };
  });

  const plan = compileVisualChoreographyToDirectorPlan(spine, { cue_choreography: cueChoreo }, castStages);
  assert.ok(plan.shots.length > spine.cues.length + 1, "1-cue-to-N-shots + pause_before must emit more visual shots than voice cues");

  const dGate = gateDirectorPlan(plan);
  assert.equal(dGate.passed, true, `Director gate failed:\n${dGate.violations.join("\n")}`);

  const dtGate = gateDualTrackFidelity(spine, plan, ["grand_hall", "grand_hall_low", "grand_hall_reverse", "sh09"]);
  assert.equal(dtGate.passed, true, `Dual-track fidelity gate failed:\n${dtGate.violations.join("\n")}`);

  // Tampering with a single word in voices[] MUST fail gateDualTrackFidelity!
  const tampered = structuredClone(plan);
  tampered.audio_tracks.voices[0].line += "改";
  assert.equal(gateDualTrackFidelity(spine, tampered).passed, false, "Altering even 1 character of source text must fail Dual-Track gate");

  console.log(`[PASS] v26 Dual-Track Engine verified (${spine.cues.length} verbatim cues -> ${plan.shots.length} choreographed cinema shots, 0 drift).`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
