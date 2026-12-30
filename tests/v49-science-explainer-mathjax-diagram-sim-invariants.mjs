import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  compileLatexToSvgPaths,
  renderMathFormulaOverlaySvg,
  renderMathToStandaloneSvg,
} from "../src/math-formula-renderer.mjs";
import {
  renderDiagramOverlaySvg,
  renderTimelineOverlaySvg,
  renderCalloutsOverlaySvg,
  renderKpiCountersOverlaySvg,
  renderZoomLoupeOverlaySvg,
  renderScienceSimOverlaySvg,
  renderCompareSplitOverlaySvg,
  renderKeyTakeawayOverlaySvg,
} from "../src/explainer-kit-renderer.mjs";
import { SHOT_GRAMMAR_TEMPLATES } from "../src/shot-grammar-engine.mjs";
import { evaluateShotSceneLayers, renderEvaluatedShotSvg } from "../src/frame-compositor.mjs";
import { compileVisualChoreographyToDirectorPlan } from "../src/dual-track-spine.mjs";
import { runTemporalMotionGate } from "../src/temporal-motion-gate.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== Running v49 Pure-Vector Science & Explainer Cinema Suite Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 49, `Expected engine >= 49.0.0, got ${CINEVEC_ENGINE_VERSION}`);
for (const g of ["EXPLAINER_BOARD", "COMPARE_SPLIT", "KEY_TAKEAWAY", "TIMELINE_SCROLL"]) {
  assert.ok(SHOT_GRAMMAR_TEMPLATES.includes(g), `SHOT_GRAMMAR_TEMPLATES must include '${g}'`);
}

// 1. MathJax Pure-SVG SSR (Single Formula + Multi-Step Derivation + Standalone)
const compiled = compileLatexToSvgPaths(String.raw`\text{Attention}(Q,K,V)=\text{softmax}\!\left(\frac{QK^T}{\sqrt{d_k}}\right)V`, "#f1f5f9", "m1");
assert.ok(compiled.inner.includes("<path") && compiled.vbW > 100, "MathJax SSR must emit pure SVG <path> glyphs");
assert.ok(!/currentColor|feGaussianBlur|<image\b/i.test(compiled.inner), "MathJax SSR must replace currentColor and emit zero blur/bitmaps");

const mathEarly = renderMathFormulaOverlaySvg(
  { latex: String.raw`E = mc^2`, title: "质能方程", animate: "draw", theme: "cinema_dark" },
  0.35,
  3.0,
  "eq1"
);
const mathLate = renderMathFormulaOverlaySvg(
  { latex: String.raw`E = mc^2`, title: "质能方程", animate: "draw", theme: "cinema_dark" },
  2.2,
  3.0,
  "eq1"
);
assert.ok(mathEarly.includes('data-math-formula="1"'), "Math overlay must carry data-math-formula marker");
assert.notEqual(mathEarly, mathLate, "Animated MathJax draw mode must change frame-to-frame");

const derivEarly = renderMathFormulaOverlaySvg(
  {
    title: "二次方程求根推导",
    theme: "cyber_science",
    steps: [
      { latex: String.raw`ax^2 + bx + c = 0`, label: "标准形式", at: 0.0 },
      { latex: String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`, label: "求根公式", at: 0.45, highlight: [0.35, 0.4] },
    ],
  },
  0.4,
  3.0,
  "eq2"
);
const derivLate = renderMathFormulaOverlaySvg(
  {
    title: "二次方程求根推导",
    theme: "cyber_science",
    steps: [
      { latex: String.raw`ax^2 + bx + c = 0`, label: "标准形式", at: 0.0 },
      { latex: String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`, label: "求根公式", at: 0.45, highlight: [0.35, 0.4] },
    ],
  },
  2.4,
  3.0,
  "eq2"
);
assert.notEqual(derivEarly, derivLate, "Multi-step derivation must reveal step 2 over time");
assert.ok(derivLate.includes("求根公式") && !/feGaussianBlur|<image\b/i.test(derivLate), "Multi-step derivation must be blur/bitmap-free");

const standaloneMath = renderMathToStandaloneSvg({ latex: String.raw`\nabla \cdot \mathbf{E} = \frac{\rho}{\varepsilon_0}`, title: "高斯定律" }, { theme: "warm_paper" });
assert.ok(standaloneMath.startsWith("<svg") && standaloneMath.includes('viewBox="0 0 1280 720"'), "Standalone MathJax SVG must emit 1280x720 document");

// 2. Auto-Layout Diagram + 24fps Glowing Signal Pulses
const diagSpec = {
  title: "Transformer 推理流水线",
  direction: "LR",
  theme: "cyber_science",
  nodes: [
    { id: "tok", label: "Tokenizer", sub: "分词编码" },
    { id: "attn", label: "Self-Attention", sub: "多头注意力" },
    { id: "ffn", label: "FFN", sub: "前馈网络" },
    { id: "out", label: "Next Token", sub: "概率采样" },
  ],
  edges: [
    { from: "tok", to: "attn", label: "Embed" },
    { from: "attn", to: "ffn", label: "Context" },
    { from: "ffn", to: "out", label: "Logits" },
  ],
};
const dg1 = renderDiagramOverlaySvg(diagSpec, 0.4, 3.0, "dg1");
const dg2 = renderDiagramOverlaySvg(diagSpec, 1.8, 3.0, "dg1");
assert.ok(dg1.includes('data-explainer-diagram="1"') && dg2.includes('data-signal-pulse="1"'), "Diagram must emit auto-layout nodes and 24fps signal pulses");
assert.notEqual(dg1, dg2, "Diagram signal pulses must travel along edges over time");

// 3. Timeline, Callouts, Kinetic KPI Counters, Zoom Loupe
const tl1 = renderTimelineOverlaySvg(
  { title: "人工智能演进史", events: [{ year: "1956", title: "达特茅斯" }, { year: "2012", title: "AlexNet" }, { year: "2017", title: "Transformer" }, { year: "2026", title: "AGI Agents" }] },
  0.3,
  3.0
);
const tl2 = renderTimelineOverlaySvg(
  { title: "人工智能演进史", events: [{ year: "1956", title: "达特茅斯" }, { year: "2012", title: "AlexNet" }, { year: "2017", title: "Transformer" }, { year: "2026", title: "AGI Agents" }] },
  2.4,
  3.0
);
assert.ok(tl1.includes('data-explainer-timeline="1"') && tl1 !== tl2, "Timeline must scroll/spotlight milestones over time");

const co1 = renderCalloutsOverlaySvg([{ target: [520, 360], labelPos: [760, 220], title: "核心线粒体", detail: "ATP 合成工厂" }], 0.25);
const co2 = renderCalloutsOverlaySvg([{ target: [520, 360], labelPos: [760, 220], title: "核心线粒体", detail: "ATP 合成工厂" }], 1.5);
assert.ok(co2.includes('data-explainer-callout="1"') && co2.includes("核心线粒体") && co1 !== co2, "Callout leader-line must animate into label pill");

const kpi1 = renderKpiCountersOverlaySvg([{ label: "光速", from: 0, to: 299792, unit: " km/s" }], 0.2, 2.5);
const kpi2 = renderKpiCountersOverlaySvg([{ label: "光速", from: 0, to: 299792, unit: " km/s" }], 2.0, 2.5);
assert.ok(kpi2.includes('data-explainer-kpi="1"') && kpi2.includes("299,792") && kpi1 !== kpi2, "KPI counter must roll up cleanly");

const zl1 = renderZoomLoupeOverlaySvg({ source: [420, 360, 34], target: [860, 280, 120], label: "原子晶格 1000x", contentSvg: `<circle cx="0" cy="0" r="18" fill="#38bdf8"/>` }, 0.3, "z1");
const zl2 = renderZoomLoupeOverlaySvg({ source: [420, 360, 34], target: [860, 280, 120], label: "原子晶格 1000x", contentSvg: `<circle cx="0" cy="0" r="18" fill="#38bdf8"/>` }, 1.2, "z1");
assert.ok(zl2.includes('data-explainer-loupe="1"') && zl1 !== zl2, "Zoom loupe must expand with tangent rays");

// 4. All 4 Deterministic Science Simulations (24fps live motion, 0 blur/bitmaps)
for (const kind of ["wave_interference", "orbital_gravity", "particle_thermal", "network_spread"]) {
  const s1 = renderScienceSimOverlaySvg({ kind, title: kind }, 0.4, 3.0);
  const s2 = renderScienceSimOverlaySvg({ kind, title: kind }, 1.9, 3.0);
  assert.ok(s1.includes(`data-science-sim="${kind}"`), `Science sim '${kind}' must render`);
  assert.notEqual(s1, s2, `Science sim '${kind}' must produce live 24fps motion`);
  assert.ok(!/feGaussianBlur|<image\b|\bNaN\b/i.test(s2), `Science sim '${kind}' must be pure vector & NaN-free`);
}

// 5. Compare Split & Key Takeaway Shot Grammars
const cmp = renderCompareSplitOverlaySvg({
  title: "经典计算 vs 量子计算",
  left: { title: "经典比特", points: ["确定态 0 或 1", "串行逻辑门"] },
  right: { title: "量子比特", points: ["叠加态 α|0⟩+β|1⟩", "指数级并行干涉"] },
}, 1.5);
assert.ok(cmp.includes('data-explainer-compare="1"') && cmp.includes("量子比特"), "Compare split must render both panels");

const tk = renderKeyTakeawayOverlaySvg({ badge: "核心结论", headline: "注意力机制让模型直接捕捉全局依赖", sub: "复杂度 O(N²)" }, 1.5);
assert.ok(tk.includes('data-explainer-takeaway="1"') && tk.includes("核心结论"), "Key takeaway card must render");

// 6. End-to-End Dual-Track Compiler + Frame Compositor + L5-TEMPORAL-MOTION Gate
const spine = {
  project: "v49-science-suite",
  title: "量子与AI科普验证",
  verbatim_hash: "sc49",
  cues: [
    { id: "cue_01", scene: "sc01", speaker: "narrator", line: "注意力公式与波的干涉原理构成了现代科学的基石。", src: "../audio/c1.mp3", duration: 3.6 },
    { id: "cue_02", scene: "sc01", speaker: "narrator", line: "让我们通过数据流图与对比总结来看清本质。", src: "../audio/c2.mp3", duration: 3.2 },
  ],
};
const plan = compileVisualChoreographyToDirectorPlan(
  spine,
  {
    visual_timeline: [
      {
        scene: "sc01",
        stage_id: "lab",
        cut_at: { cue: "cue_01", at: "end" },
        grammar: "EXPLAINER_BOARD",
        size: "WS",
        math: { latex: String.raw`i\hbar\frac{\partial}{\partial t}\Psi = \hat{H}\Psi`, title: "薛定谔方程", animate: "draw", box: { x: 120, y: 60, w: 1040, h: 210 } },
        science_sim: { kind: "wave_interference", title: "双波叠加干涉", box: { x: 120, y: 300, w: 1040, h: 350 } },
        actors: [],
      },
      {
        scene: "sc01",
        stage_id: "lab",
        cut_at: "film_end",
        grammar: "COMPARE_SPLIT",
        size: "WS",
        diagram: diagSpec,
        kpi_counters: [{ label: "吞吐量", from: 0, to: 12800, unit: " tok/s", x: 930, y: 40, w: 260, h: 104 }],
        actors: [],
      },
    ],
  },
  { cast: {}, stages: { lab: { interior: true } } }
);
assert.ok(plan.shots[0].math && plan.shots[0].science_sim, "Dual-track compiler must preserve shot.math and shot.science_sim");
assert.ok(plan.shots[1].diagram && plan.shots[1].kpi_counters?.length === 1, "Dual-track compiler must preserve shot.diagram and shot.kpi_counters");

const ev0 = evaluateShotSceneLayers(plan.shots[0], 1.4, 1.4, { plan, cast: {} });
const xml0 = renderEvaluatedShotSvg(plan.shots[0], ev0, 1);
assert.ok(xml0.includes('data-math-formula="1"') && xml0.includes('data-science-sim="wave_interference"'), "Compositor must render both MathJax and ScienceSim");
assert.ok(!/feGaussianBlur|<image\b|\bNaN\b/i.test(xml0), "Compositor output must be 100% pure-vector & blur-free");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v49-science-"));
try {
  fs.mkdirSync(path.join(tmpDir, "stages"), { recursive: true });
  fs.writeFileSync(
    path.join(tmpDir, "stages", "lab.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#060c18"/></svg>`,
    "utf8"
  );
  plan.stages.lab.svg = "stages/lab.svg";
  fs.writeFileSync(path.join(tmpDir, "04-director-plan.json"), JSON.stringify(plan), "utf8");
  const mGate = runTemporalMotionGate(tmpDir);
  assert.equal(mGate.passed, true, `Expected L5-TEMPORAL-MOTION PASS for v49 science shots, got: ${mGate.violations.join("; ")}`);
  assert.equal(mGate.metrics.internallyAnimatedShots, 2, "Both v49 science explainer shots must be verified as internally animated");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log("ALL v49 Pure-Vector Science & Explainer Cinema Suite Invariants PASSED!");
