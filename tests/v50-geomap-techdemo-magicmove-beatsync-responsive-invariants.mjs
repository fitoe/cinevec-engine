import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderGeoMapOverlaySvg } from "../src/geomap-vector-renderer.mjs";
import {
  renderCodeBlockOverlaySvg,
  renderTerminalOverlaySvg,
  renderUiMockupOverlaySvg,
} from "../src/tech-demo-renderer.mjs";
import {
  collectMagicMoveAnchors,
  applyMagicMoveToShot,
} from "../src/magic-move-engine.mjs";
import {
  detectAudioBeatsFromEnvelope,
  snapShotTimingsToBeats,
  renderAudioVisualizerOverlaySvg,
} from "../src/beat-sync-visualizer.mjs";
import { adaptShotForAspect, resolveAspectProfile } from "../src/responsive-layout-engine.mjs";
import { evaluateShotSceneLayers, renderEvaluatedShotSvg } from "../src/frame-compositor.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { runTemporalMotionGate } from "../src/temporal-motion-gate.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== Running v50 GeoMap, Tech-Demo, Magic Move, Beat-Sync & 9:16 Responsive Suite Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 50, `Expected engine >= 50.0.0, got ${CINEVEC_ENGINE_VERSION}`);

// 1. GeoMap (World + China + Flight Arcs + Fly-To + Pins)
const geoSpec = {
  map: "world",
  title: "全球算力与航线网络",
  theme: "cyber_science",
  highlights: [{ id: "china", color: "#38bdf8" }, { id: "europe", color: "#fbbf24" }],
  routes: [{ from: "shanghai", to: "london", label: "亚欧主干" }, { from: "shenzhen", to: "sanfrancisco" }],
  pins: [{ pos: "shanghai" }, { pos: "london" }],
  fly_to: { from: { lon: 40, lat: 25, zoom: 1.0 }, to: { pos: "shanghai", zoom: 2.1 } },
};
const g1 = renderGeoMapOverlaySvg(geoSpec, 0.35, 3.5, "g1");
const g2 = renderGeoMapOverlaySvg(geoSpec, 2.2, 3.5, "g1");
assert.ok(g1.includes('data-explainer-geomap="world"') && g2.includes('data-geo-flight="1"') && g2.includes('data-geo-pin="1"'), "GeoMap must render regions, flight arcs & radar pins");
assert.notEqual(g1, g2, "GeoMap fly_to + flight arcs must animate frame-to-frame");
assert.ok(!/feGaussianBlur|<image\b|\bNaN\b/i.test(g2), "GeoMap must be 100% pure vector & blur-free");

const cnMap = renderGeoMapOverlaySvg({ map: "china", highlights: [{ id: "east" }], pins: [{ pos: "beijing" }] }, 1.0, 3.0, "cn");
assert.ok(cnMap.includes('data-explainer-geomap="china"') && cnMap.includes("北京"), "China regional map must render");

// 2. Tech Demo Suite (Code Diff + Terminal + Browser/Phone UI Mockups)
const codeSpec = {
  title: "attention.ts",
  animate: "type",
  focus_lines: [2],
  lines: [
    { text: "const scores = matmul(Q, transpose(K));", diff: "remove" },
    { text: "const scores = matmul(Q, transpose(K)) / Math.sqrt(dk);", diff: "add" },
    { text: "return softmax(scores).matmul(V);", diff: "ctx" },
  ],
};
const c1 = renderCodeBlockOverlaySvg(codeSpec, 0.3, 3.0, "c1");
const c2 = renderCodeBlockOverlaySvg(codeSpec, 2.4, 3.0, "c1");
assert.ok(c2.includes('data-tech-code="1"') && c2.includes("+ ") && c2.includes("- ") && c1 !== c2, "Code block must render syntax highlighting, diff gutters, and typing motion");

const term1 = renderTerminalOverlaySvg({ command: "cinevec-studio export-mp4 ./film", outputs: [{ text: "PASS 8/8 gates", kind: "ok" }] }, 0.25, 3.0);
const term2 = renderTerminalOverlaySvg({ command: "cinevec-studio export-mp4 ./film", outputs: [{ text: "PASS 8/8 gates", kind: "ok" }] }, 2.2, 3.0);
assert.ok(term2.includes('data-tech-terminal="1"') && term2.includes("PASS 8/8 gates") && term1 !== term2, "Terminal must type command and reveal colored stdout");

const ui1 = renderUiMockupOverlaySvg({ device: "phone", title: "CineVec App", cta: "立即生成", cursor_path: [{ x: 100, y: 400, t: 0.1 }, { x: 170, y: 540, t: 1.0, click: true }] }, 0.4, 2.5);
const ui2 = renderUiMockupOverlaySvg({ device: "phone", title: "CineVec App", cta: "立即生成", cursor_path: [{ x: 100, y: 400, t: 0.1 }, { x: 170, y: 540, t: 1.0, click: true }] }, 1.15, 2.5);
assert.ok(ui2.includes('data-tech-mockup="phone"') && ui2.includes('data-ui-click-ripple="1"') && ui1 !== ui2, "UI mockup must animate cursor and emit click ripple");

// 3. Cross-Shot Magic Move Morphing
const shotA = {
  id: "sh01",
  code_block: { magic_id: "hero_card", title: "v1.ts", code: "const x = 1;", box: { x: 80, y: 80, w: 500, h: 300 } },
};
const shotB = {
  id: "sh02",
  magic_move_duration: 0.8,
  code_block: { magic_id: "hero_card", title: "v2.ts", code: "const x = 2;", box: { x: 640, y: 180, w: 560, h: 420 } },
};
assert.equal(collectMagicMoveAnchors(shotA).size, 1, "Must collect magic_id anchor");
const mmMid = applyMagicMoveToShot(shotB, shotA, 0.4);
assert.deepEqual(mmMid.activeIds, ["hero_card"], "Magic Move must match shared magic_id across consecutive shots");
assert.ok(mmMid.shot.code_block.box.x > 80 && mmMid.shot.code_block.box.x < 640, "Magic Move must smoothly interpolate box.x between prevShot and shot");

// 4. BGM Beat-Sync Detector + Shot Snapping + Audio-Reactive Visualizer
const syntheticEnv = [];
for (let f = 0; f < 120; f++) {
  // Beat hit every 12 frames (= 0.5s => 120 BPM)
  const mod = f % 12;
  syntheticEnv.push(mod === 0 ? 0.92 : mod === 1 ? 0.55 : 0.12);
}
const beatRes = detectAudioBeatsFromEnvelope(syntheticEnv, 24);
assert.ok(beatRes.beats.length >= 6 && beatRes.bpm >= 110 && beatRes.bpm <= 130, `Expected ~120 BPM from synthetic pulse, got ${beatRes.bpm} BPM (${beatRes.beats.length} beats)`);

const rawShots = [
  { id: "sh01", start: 0, end: 1.92 },
  { id: "sh02", start: 1.92, end: 4.5 },
];
const snapped = snapShotTimingsToBeats(rawShots, beatRes.beats, { maxShiftSec: 0.22 });
assert.equal(snapped.snappedCount, 1, "Shot cut at 1.92s must snap to 2.0s beat");
assert.equal(snapped.shots[0].end, 2.0);
assert.equal(snapped.shots[1].beat_snapped, true);

for (const mode of ["bars", "radial", "waveform"]) {
  const av1 = renderAudioVisualizerOverlaySvg({ mode }, 0.3, 0.3, 0.35);
  const av2 = renderAudioVisualizerOverlaySvg({ mode }, 1.1, 1.1, 0.88);
  assert.ok(av1.includes(`data-audio-visualizer="${mode}"`) && av1 !== av2, `Audio visualizer '${mode}' must react dynamically`);
  assert.ok(!/feGaussianBlur|<image\b/i.test(av2), "Audio visualizer must be pure vector & blur-free");
}

// 5. 16:9 -> 9:16 Portrait Responsive Reflow + Vertical Compare Split
const prof916 = resolveAspectProfile("9:16");
assert.equal(prof916.width, 720);
assert.equal(prof916.height, 1280);
const adaptedShot = adaptShotForAspect(
  {
    id: "sh_v",
    diagram: { direction: "LR", nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }], edges: [{ from: "a", to: "b" }] },
    compare_split: { left: { title: "旧架构", points: ["单线程"] }, right: { title: "新架构", points: ["28核并行"] } },
  },
  "9:16"
);
assert.equal(adaptedShot.diagram.direction, "TB", "9:16 portrait reflow must flip LR diagram to vertical TB");
assert.equal(adaptedShot.compare_split.layout, "vertical", "9:16 portrait reflow must stack COMPARE_SPLIT vertically");
assert.ok(adaptedShot.diagram.box.x + adaptedShot.diagram.box.w <= 720 - 100, "9:16 portrait box must respect right-side short-form safe zone");

// 6. End-to-End Dual-Track Compiler (9:16 + Beat-Sync) + Frame Compositor + L5-TEMPORAL-MOTION
const spine = {
  project: "v50-all-in-one",
  title: "全能科普与广告引擎验证",
  verbatim_hash: "v50h",
  cues: [
    { id: "cue_01", scene: "sc01", speaker: "narrator", line: "从全球航线到核心代码，纯矢量引擎一键适配横竖屏。", src: "../audio/c1.mp3", duration: 2.2 },
    { id: "cue_02", scene: "sc01", speaker: "narrator", line: "跨镜头无缝变形与节拍卡点让画面更具电影感。", src: "../audio/c2.mp3", duration: 2.4 },
  ],
};
const plan = compileVisualChoreographyToDirectorPlan(
  spine,
  {
    aspect: "9:16",
    beats: [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0],
    visual_timeline: [
      {
        scene: "sc01",
        stage_id: "lab",
        cut_at: { cue: "cue_01", at: "end" },
        grammar: "EXPLAINER_BOARD",
        size: "WS",
        geomap: { ...geoSpec, magic_id: "main_panel" },
        audio_visualizer: { mode: "bars" },
        actors: [],
      },
      {
        scene: "sc01",
        stage_id: "lab",
        cut_at: "film_end",
        grammar: "COMPARE_SPLIT",
        size: "WS",
        code_block: { ...codeSpec, magic_id: "main_panel" },
        compare_split: { left: { title: "传统录屏", points: ["模糊失真"] }, right: { title: "CineVec v50", points: ["4K纯矢量"] } },
        actors: [],
      },
    ],
  },
  { cast: {}, stages: { lab: { interior: true } } }
);
assert.equal(plan.canvas.width, 720, "Compiled 9:16 plan must set canvas width=720");
assert.equal(plan.canvas.height, 1280, "Compiled 9:16 plan must set canvas height=1280");
assert.ok(plan.shots[0].geomap && plan.shots[0].audio_visualizer, "Compiler must preserve geomap & audio_visualizer");
assert.ok(plan.shots[1].code_block && plan.shots[1].compare_split.layout === "vertical", "Compiler must preserve code_block & 9:16 vertical compare_split");

const ev1 = evaluateShotSceneLayers(plan.shots[1], 0.25, plan.shots[1].start + 0.25, { plan, cast: {} });
const xml1 = renderEvaluatedShotSvg(plan.shots[1], ev1, 1);
assert.ok(xml1.includes('data-tech-code="1"') && xml1.includes('data-compare-layout="vertical"'), "Compositor must render 9:16 vertical compare_split + Magic Move code_block");
assert.ok(!/feGaussianBlur|<image\b|\bNaN\b/i.test(xml1), "Compositor v50 output must be 100% pure vector & NaN-free");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v50-"));
try {
  fs.mkdirSync(path.join(tmpDir, "stages"), { recursive: true });
  fs.writeFileSync(
    path.join(tmpDir, "stages", "lab.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280"><rect width="720" height="1280" fill="#060c18"/></svg>`,
    "utf8"
  );
  plan.stages.lab.svg = "stages/lab.svg";
  fs.writeFileSync(path.join(tmpDir, "04-director-plan.json"), JSON.stringify(plan), "utf8");
  const mGate = runTemporalMotionGate(tmpDir);
  assert.equal(mGate.passed, true, `Expected L5-TEMPORAL-MOTION PASS for v50 shots, got: ${mGate.violations.join("; ")}`);
  assert.equal(mGate.metrics.internallyAnimatedShots, 2, "Both v50 shots must exhibit verified internal motion");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log("ALL v50 GeoMap, Tech-Demo, Magic Move, Beat-Sync & 9:16 Responsive Suite Invariants PASSED!");
