import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  initSeriesProject,
  syncEpisodeWithFlywheel,
  promoteEpisodeAssetsToShared,
  buildSeriesDashboardHtml,
} from "../src/series-flywheel.mjs";
import { compileStoryIrToDirectorPlan } from "../src/story-ir-compiler.mjs";
import { writeAssetApproval } from "../src/continuity-auditor.mjs";

console.log("=== Running v19 Series Asset Flywheel & Multi-Episode Dashboard Invariants ===");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v19-"));
try {
  // 1. Init 2-episode series
  const init = initSeriesProject(tmpDir, { title: "Chronicles of Starlight", slug: "starlight", episodes: 2 });
  assert.equal(init.manifest.episodes.length, 2);
  assert.equal(fs.existsSync(path.join(tmpDir, "shared", "cast-library.json")), true);

  // 2. Episode 1 authors 2 characters + 2 stages, approves & promotes to shared library
  const ep1Dir = path.join(tmpDir, "episodes", "ep01");
  const ep1Ir = {
    schema: "cinevec.story-ir/v1",
    title: "Ep 1 · Departure",
    cast: {
      lin: { name: "Lin", headKind: "classic_bob", outfit: "hanfu", hairColor: "#15161e", colors: { top: "#1f3c88", bottom: "#f5c542" } },
      mo: { name: "Mo", headKind: "short_hero", outfit: "tunic", hairColor: "#2c221e", colors: { top: "#7c3b2b", bottom: "#363331" } },
    },
    stages: {
      harbor: { preset: "castle_exterior", atmosphere: "snow" },
      tea_house: { preset: "cottage_interior", atmosphere: "fireflies" },
    },
    scenes: [
      {
        id: "sc01",
        stage_id: "harbor",
        beats: [
          { kind: "dialogue", speaker: "lin", actors: ["lin", "mo"], line: "我们今晚出发。" },
          { kind: "dialogue", speaker: "mo", actors: ["lin", "mo"], line: "好，一路小心。" },
          { kind: "reaction", speaker: "lin", line: "风雪越来越大了。" },
        ],
      },
      {
        id: "sc02",
        stage_id: "tea_house",
        beats: [
          { kind: "action", actors: ["lin", "mo"], line: "二人推门进入茶寮。" },
          { kind: "dialogue", speaker: "mo", actors: ["lin", "mo"], line: "先喝杯热茶。" },
        ],
      },
    ],
  };
  fs.writeFileSync(path.join(ep1Dir, "story-ir.json"), JSON.stringify(ep1Ir, null, 2));
  fs.writeFileSync(path.join(ep1Dir, "04-director-plan.json"), JSON.stringify(compileStoryIrToDirectorPlan(ep1Ir), null, 2));
  fs.writeFileSync(path.join(ep1Dir, "stages", "harbor.svg"), "<svg><path d='M0 0 L1280 720'/></svg>");
  fs.writeFileSync(path.join(ep1Dir, "stages", "tea_house.svg"), "<svg><path d='M0 0 L1280 720'/></svg>");

  // Promote without approval must throw
  assert.throws(() => promoteEpisodeAssetsToShared(tmpDir, "ep01"), /not APPROVED/);

  // Approve Ep 1 and promote
  writeAssetApproval(ep1Dir, { status: "APPROVED" });
  const promoted = promoteEpisodeAssetsToShared(tmpDir, "ep01");
  assert.equal(promoted.totalLockedCast, 2);
  assert.equal(promoted.totalLockedStages, 2);

  // 3. Episode 2 intentionally drifts `lin`'s colors, adds 1 new character `elder`, reuses `harbor`, adds 1 new stage `mountain_pass`
  const ep2Dir = path.join(tmpDir, "episodes", "ep02");
  const ep2Ir = {
    schema: "cinevec.story-ir/v1",
    title: "Ep 2 · The Pass",
    cast: {
      lin: { name: "Lin", headKind: "ponytail", outfit: "casual", hairColor: "#ff00ff", colors: { top: "#00ff00", bottom: "#ff0000" } },
      elder: { name: "Elder", headKind: "elder_noble", outfit: "robe", hairColor: "#d0d4dc", colors: { top: "#4a4e69", bottom: "#22223b" } },
    },
    stages: {
      harbor: { preset: "castle_exterior", atmosphere: "snow" },
      mountain_pass: { preset: "forest", atmosphere: "snow" },
    },
    scenes: [
      { id: "sc01", stage_id: "harbor", beats: [{ kind: "dialogue", speaker: "lin", actors: ["lin"], line: "回头望向渡口。" }] },
      { id: "sc02", stage_id: "mountain_pass", beats: [{ kind: "dialogue", speaker: "elder", actors: ["lin", "elder"], line: "前方山路险峻。" }] },
    ],
  };
  fs.writeFileSync(path.join(ep2Dir, "story-ir.json"), JSON.stringify(ep2Ir, null, 2));

  const synced = syncEpisodeWithFlywheel(tmpDir, "ep02");
  assert.deepEqual(synced.reusedCast, ["lin"], "Locked cast 'lin' must be reused");
  assert.deepEqual(synced.deltaCast, ["elder"], "New cast 'elder' must be marked delta");
  assert.deepEqual(synced.reusedStages, ["harbor"], "Shared stage 'harbor' must be reused automatically");
  assert.deepEqual(synced.deltaStages, ["mountain_pass"], "Only new stage 'mountain_pass' needs Art Dept painting");
  assert.equal(fs.existsSync(path.join(ep2Dir, "stages", "harbor.svg")), true, "Shared harbor.svg must be copied to ep02");

  // Verify zero drift on `lin`
  const ep2IrAfter = JSON.parse(fs.readFileSync(path.join(ep2Dir, "story-ir.json"), "utf8"));
  assert.equal(ep2IrAfter.cast.lin.colors.top, "#1f3c88", "Locked cast top color must overwrite drifted color in ep02");
  assert.equal(ep2IrAfter.cast.lin.headKind, "classic_bob", "Locked cast headKind must overwrite drifted headKind in ep02");

  // 4. Series Dashboard HTML generation
  const dashPath = buildSeriesDashboardHtml(tmpDir);
  assert.equal(fs.existsSync(dashPath), true);
  const dashHtml = fs.readFileSync(dashPath, "utf8");
  assert.ok(dashHtml.includes("Chronicles of Starlight") && dashHtml.includes("ep01") && dashHtml.includes("ep02") && dashHtml.includes("APPROVED"));

  console.log(`[PASS] v19 Series Asset Flywheel verified (ep02 reuse=${synced.reusePct}%, deltaStages=${JSON.stringify(synced.deltaStages)}, zero cast drift).`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
