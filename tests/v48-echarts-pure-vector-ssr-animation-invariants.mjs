import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  renderEChartsOverlaySvg,
  renderEChartsToStandaloneSvg,
  prepareAnimatedEChartsOption,
} from "../src/echarts-vector-renderer.mjs";
import { evaluateShotSceneLayers, renderEvaluatedShotSvg } from "../src/frame-compositor.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { runTemporalMotionGate } from "../src/temporal-motion-gate.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== Running v48 Apache ECharts Pure-SVG SSR & 24fps Video Animation Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 48, `Expected engine >= 48.0.0, got ${CINEVEC_ENGINE_VERSION}`);

const barOption = {
  title: { text: "太阳系八大行星公转周期对比", subtext: "单位：地球年" },
  xAxis: { type: "category", data: ["水星", "金星", "地球", "火星", "木星"] },
  yAxis: { type: "value" },
  series: [{ name: "周期", type: "bar", data: [0.24, 0.62, 1.0, 1.88, 11.86] }],
};

// 1. Axis ceiling lock + deterministic grow interpolation
const optEarly = prepareAnimatedEChartsOption(barOption, 0.25, "grow", "cinema_dark");
const optLate = prepareAnimatedEChartsOption(barOption, 0.95, "grow", "cinema_dark");
assert.equal(optEarly.yAxis.max, optLate.yAxis.max, "Value axis ceiling must stay locked across animation frames");
assert.ok(optEarly.series[0].data[4] < optLate.series[0].data[4], "Bar values must grow deterministically with u");

// 2. Pure-Vector SVG SSR overlay (grow + draw + standalone) — ZERO bitmaps, ZERO feGaussianBlur
const barSvgEarly = renderEChartsOverlaySvg({ option: barOption, animate: "grow", theme: "cinema_dark" }, 0.3, 3.0, "sh01");
const barSvgLate = renderEChartsOverlaySvg({ option: barOption, animate: "grow", theme: "cinema_dark" }, 2.2, 3.0, "sh01");
assert.ok(barSvgEarly.includes('data-echarts-chart="1"'), "Must emit ECharts pure-vector overlay group");
assert.ok(!/<image\b|data:image\//i.test(barSvgLate), "ECharts SSR output must be 100% pure vector (zero bitmaps)");
assert.ok(!/feGaussianBlur/i.test(barSvgLate), "ECharts SSR output must strip any feGaussianBlur");
assert.notEqual(barSvgEarly, barSvgLate, "Animated ECharts overlay must produce genuine frame-to-frame motion");

const lineOption = {
  xAxis: { type: "category", data: ["1980", "1990", "2000", "2010", "2020"] },
  yAxis: { type: "value" },
  series: [{ type: "line", smooth: true, data: [0.26, 0.45, 0.61, 0.72, 1.02] }],
};
const lineDrawMid = renderEChartsOverlaySvg({ option: lineOption, animate: "draw", theme: "cyber_science" }, 0.8, 3.0, "sh02");
assert.ok(lineDrawMid.includes('data-echarts-mode="draw"') && lineDrawMid.includes("clipPath"), "Draw mode must apply progressive clipPath reveal");

const standalone = renderEChartsToStandaloneSvg(barOption, { theme: "warm_paper", width: 1280, height: 720 });
assert.ok(standalone.startsWith("<svg") && standalone.includes('viewBox="0 0 1280 720"'), "Standalone SVG export must emit full 1280x720 SVG document");

// 3. End-to-end Dual-Track Compiler + Frame Compositor + L5-TEMPORAL-MOTION Gate
const spine = {
  project: "v48-science-echarts",
  title: "科普图表验证",
  verbatim_hash: "ec1",
  cues: [{ id: "cue_01", scene: "sc01", speaker: "narrator", line: "木星的公转周期接近十二个地球年。", src: "../audio/c1.mp3", duration: 3.2 }],
};
const plan = compileVisualChoreographyToDirectorPlan(
  spine,
  {
    visual_timeline: [
      {
        scene: "sc01",
        stage_id: "lab",
        cut_at: "film_end",
        grammar: "ESTABLISHING_WIDE",
        size: "WS",
        echarts: { option: barOption, animate: "grow", theme: "cinema_dark", box: { x: 140, y: 80, w: 1000, h: 520 } },
        actors: [],
      },
    ],
  },
  { cast: {}, stages: { lab: { interior: true } } }
);
assert.ok(plan.shots[0].echarts && plan.shots[0].echarts.animate === "grow", "Dual-track compiler must preserve shot.echarts");

const ev = evaluateShotSceneLayers(plan.shots[0], 1.2, 1.2, { plan, cast: {} });
const xml = renderEvaluatedShotSvg(plan.shots[0], ev, 1);
assert.ok(xml.includes('data-echarts-chart="1"') && !/feGaussianBlur|<image\b/i.test(xml), "Compositor must serialize pure-vector ECharts cleanly");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v48-echarts-"));
try {
  fs.mkdirSync(path.join(tmpDir, "stages"), { recursive: true });
  fs.writeFileSync(
    path.join(tmpDir, "stages", "lab.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#080e1a"/></svg>`,
    "utf8"
  );
  plan.stages.lab.svg = "stages/lab.svg";
  fs.writeFileSync(path.join(tmpDir, "04-director-plan.json"), JSON.stringify(plan), "utf8");
  const mGate = runTemporalMotionGate(tmpDir);
  assert.equal(mGate.passed, true, `Expected L5-TEMPORAL-MOTION PASS for animated ECharts shot, got: ${mGate.violations.join("; ")}`);
  assert.ok(mGate.metrics.internallyAnimatedShots >= 1, "Animated ECharts shot must count as internally animated");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log("ALL v48 Apache ECharts Pure-SVG SSR & 24fps Video Animation Invariants PASSED!");
