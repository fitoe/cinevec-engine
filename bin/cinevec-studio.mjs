#!/usr/bin/env node
/**
 * cinevec-studio — Platform-Agnostic End-to-End 6-Phase Studio Orchestrator CLI
 *
 * Zero platform lock-in. Runs on any OS / IDE / OpenAI-compatible LLM & VLM API:
 *   CINEVEC_API_BASE, CINEVEC_API_KEY, CINEVEC_MODEL, CINEVEC_CRITIC_MODEL
 *
 * Full 6-Phase Anti-Laziness & Anti-Context-Rot Pipeline:
 *   Phase 1: Fresh Showrunner -> Episode/Scene Outline + Story Bible
 *   Phase 2: Parallel Micro-Tasked Scene Writers (1 call = 1 scene) + gateSceneScript
 *   Phase 3: Art Dept Asset Factory (1 call = 1 SVG asset) + gateVectorAssetSvg
 *   Phase 4: Fresh Director -> Montage Plan + gateDirectorPlan
 *   Phase 5: Micro-Tasked Per-Shot Authoring (1 call = 1 shot) + Headless PNG Capture + Independent VLM Critic (gateVisualCriticScore >= 8/10)
 *   Phase 6: 100% Deterministic Non-AI HTML5 Cinema Assembly (cross-dissolves, vignette, borderless subtitles)
 *
 * Usage:
 *   cinevec-studio check    <productionDir>
 *   cinevec-studio status   <productionDir>
 *   cinevec-studio assemble <productionDir> [--out <file.html>]
 *   cinevec-studio produce  <storyFile> --out <productionDir> [--episodes 1] [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import {
  gateSceneScript,
  gateDirectorPlan,
  gateVectorAssetSvg,
  gateVisualCriticScore,
} from "../src/studio-gates.ts";
import { renderStagePresetSvg } from "../src/flat-stage-library.mjs";
import {
  renderPortraitBokehBackdropSvg,
  renderOtsForegroundSilhouetteSvg,
  renderForegroundDepthFrameSvg,
  renderVolumetricLightBeamsSvg,
  renderMirrorPovFrameSvg,
  renderEyesEcuSvg,
  renderSilhouetteBacklightOverlaySvg,
  resolveMoodRimColor,
  resolveMoodKey,
} from "../src/shot-grammar-engine.mjs";
import { compileStoryIrToDirectorPlan } from "../src/story-ir-compiler.mjs";
import { resolveRoleModel, describeModelRoutingTable } from "../src/studio-model-tiers.mjs";
import { createCreativeBibleTemplate, loadAndGateCreativeBible, approveCreativeBible } from "../src/creative-bible.mjs";
import { validateSoundscapeAsset } from "../src/soundscape-library.mjs";
import { splitStageForegroundSvg } from "../src/living-svg-layers.mjs";
import { tracePngToPureVectorSvg, traceGridSheetToSvgs } from "../src/vtracer-bridge.mjs";
import { buildVisualContactSheet } from "../src/visual-contact-sheet.mjs";
import { renderSampledChamberScoreMp3 } from "../src/acoustic-score-renderer.mjs";
import { renderSampledFoleyBank } from "../src/acoustic-foley-bank.mjs";
import { analyzePoseSvgLandmarks } from "../src/pose-landmarks.mjs";
import { prepareAnimatedHeroBaseSvg } from "../src/living-hero-cutouts.mjs";
import { runSpatialAlignmentGate } from "../src/spatial-alignment-gate.mjs";
import { exportTurboMp4 } from "../src/turbo-mp4-exporter.mjs";
import { syncStoryIrAudio, probeAudioEnvelope24fps } from "../src/audio-first-sync.mjs";
import {
  auditProductionContinuity,
  buildContactSheetHtml,
  readAssetApproval,
  writeAssetApproval,
} from "../src/continuity-auditor.mjs";
import {
  initSeriesProject,
  syncEpisodeWithFlywheel,
  promoteEpisodeAssetsToShared,
  buildSeriesDashboardHtml,
} from "../src/series-flywheel.mjs";
import { retargetBvhTo2DClip } from "../src/bvh-motion-retarget.mjs";
import { validateFountainCoverage, fountainToStoryIr } from "../src/fountain-script-engine.mjs";
import {
  buildLockedAudioSpine,
  compileVisualChoreographyToDirectorPlan,
  gateDualTrackFidelity,
} from "../src/dual-track-spine.mjs";
import { runFactCheckOnDir, runDeterministicFactCheck } from "../src/fact-check-engine.mjs";
import { SHOT_RECIPES, SHOTCRAFT_RECIPES, runBreakdownOnDir, gateShotListCoverage } from "../src/preprod-breakdown.mjs";

const [, , cmd, target, ...rest] = process.argv;

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith("--")) flags[k] = true;
      else { flags[k] = next; i++; }
    }
  }
  return flags;
}

const flags = parseFlags(rest);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadOrInitState(outDir, title, slug) {
  const fp = path.join(outDir, "PROJECT_STATE.json");
  if (fs.existsSync(fp)) return JSON.parse(fs.readFileSync(fp, "utf8"));
  const init = {
    schema: "cinevec.project-state/v1",
    project: slug,
    title,
    stages: {
      phase_1_showrunner: "PENDING",
      phase_2_scenes: "PENDING",
      phase_3_assets: "PENDING",
      phase_4_director: "PENDING",
      phase_5_shots_and_critic: "PENDING",
      phase_6_assembly: "PENDING",
    },
    completed_assets: [],
    completed_shots: [],
  };
  fs.writeFileSync(fp, JSON.stringify(init, null, 2));
  return init;
}

function saveState(outDir, st) {
  fs.writeFileSync(path.join(outDir, "PROJECT_STATE.json"), JSON.stringify(st, null, 2));
}

/** Stateless OpenAI-Compatible Chat Completion (Supports Text + Multimodal Vision Base64 PNG!) */
async function callFreshLLM({ system, user, imageBase64 = null, model, jsonMode = true }) {
  const base = (process.env.CINEVEC_API_BASE || "https://api.openai.com/v1").replace(/\/+$/, "");
  const key = process.env.CINEVEC_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error("Missing CINEVEC_API_KEY (or OPENAI_API_KEY). Set env vars or use `check` / `assemble` / `--dry-run`.");
  }
  const userContent = imageBase64
    ? [
        { type: "text", text: user },
        { type: "image_url", image_url: { url: `data:image/png;base64,${imageBase64}` } },
      ]
    : user;

  const body = {
    model: model || process.env.CINEVEC_MODEL || "gpt-4o",
    temperature: imageBase64 ? 0.1 : 0.4,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userContent },
    ],
  };
  if (jsonMode) body.response_format = { type: "json_object" };

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "";
  return jsonMode ? JSON.parse(content) : content;
}

/** Fail-Closed Gate + Auto-Retry Loop (physically blocks lazy outputs!) */
async function runWithGate({ label, system, user, gateFn, maxRetries = 3, model, jsonMode = true }) {
  let feedback = "";
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const prompt = feedback
      ? `${user}\n\n[HARD GATE REJECTION — ATTEMPT ${attempt}/${maxRetries}]\nFix EVERY violation below:\n${feedback}`
      : user;
    const output = await callFreshLLM({ system, user: prompt, model, jsonMode });
    const check = gateFn(output);
    if (check.passed) {
      console.log(`  [PASS] ${label} (attempt ${attempt}/${maxRetries})`, JSON.stringify(check.metrics));
      return output;
    }
    feedback = check.violations.map((v) => `- ${v}`).join("\n");
    console.warn(`  [REJECT] ${label} attempt ${attempt}/${maxRetries}:\n${feedback}`);
  }
  throw new Error(`Hard Gate failed permanently for ${label} after ${maxRetries} attempts.`);
}

/** Render a standalone SVG string to a 1280x720 PNG via local headless Edge/Chrome CDP */
async function renderSvgStillPng(svgMarkup, outPngPath) {
  const exe = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => fs.existsSync(p));
  if (!exe) return false;

  const html = `<!doctype html><html><body style="margin:0;background:#000;overflow:hidden"><svg viewBox="0 0 1280 720" width="1280" height="720" xmlns="http://www.w3.org/2000/svg">${svgMarkup}</svg></body></html>`;
  const port = 18100 + Math.floor(Math.random() * 800);
  const cdpPort = 19400 + Math.floor(Math.random() * 500);
  const server = http.createServer((_, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const prof = path.join(path.dirname(outPngPath), ".cdp_prof_" + port);
  fs.mkdirSync(prof, { recursive: true });
  const proc = spawn(exe, ["--headless=new", `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${prof}`, "--window-size=1280,720", "about:blank"], { stdio: "ignore" });

  try {
    for (let i = 0; i < 25; i++) {
      await sleep(200);
      try { if ((await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).ok) break; } catch {}
    }
    const tab = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/`)}`, { method: "PUT" })).json();
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener("open", r));
    let id = 1;
    const send = (method, params = {}) => new Promise((res, rej) => {
      const cid = id++;
      const onMsg = (ev) => { const m = JSON.parse(ev.data); if (m.id === cid) { ws.removeEventListener("message", onMsg); m.error ? rej(m.error) : res(m.result); } };
      ws.addEventListener("message", onMsg);
      ws.send(JSON.stringify({ id: cid, method, params }));
    });
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await sleep(220);
    const png = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } });
    fs.writeFileSync(outPngPath, Buffer.from(png.data, "base64"));
    ws.close();
    return true;
  } finally {
    proc.kill();
    server.close();
    fs.rmSync(prof, { recursive: true, force: true });
  }
}

/** Prefix all SVG gradient/filter IDs inside a shot so simultaneous cross-dissolve shots NEVER collide */
function scopeShotSvgIds(svgMarkup, prefix) {
  const ids = new Set();
  svgMarkup.replace(/\bid=["']([^"']+)["']/g, (_, id) => { ids.add(id); return _; });
  let out = svgMarkup;
  for (const id of ids) {
    const scoped = `${prefix}_${id}`;
    out = out
      .replace(new RegExp(`\\bid=["']${id}["']`, "g"), `id="${scoped}"`)
      .replace(new RegExp(`url\\(#${id}\\)`, "g"), `url(#${scoped})`)
      .replace(new RegExp(`href=["']#${id}["']`, "g"), `href="#${scoped}"`);
  }
  return out;
}

/** Load flat-vector-runtime.mjs stripped of ES `export` keywords so it embeds verbatim in standalone HTML5 players */
function loadInlineHighCraftRuntime() {
  const rtPath = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../src/flat-vector-runtime.mjs");
  return fs.readFileSync(rtPath, "utf8").replace(/\bexport\s+(?=(function|const|let|var)\b)/g, "");
}

/** Hydrate any `cast[cid].tracedPoses` AND `cast[cid].partSlots` file paths into `<defs>` symbol groups + `<use href="#..."/>` refs (zero per-frame DOM churn!) */
function hydrateCastTracedPoses(absProdDir, rawCast = {}, useDefRefs = false) {
  const hydrated = structuredClone(rawCast || {});
  const poseDefs = [];
  for (const [cid, spec] of Object.entries(hydrated)) {
    if (spec?.tracedPoses && typeof spec.tracedPoses === "object") {
      const poseSvgs = {};
      const poseLandmarks = { ...(spec.poseLandmarks || {}) };
      for (const [poseKey, relPath] of Object.entries(spec.tracedPoses)) {
        const fp = path.resolve(absProdDir, String(relPath));
        if (fs.existsSync(fp)) {
          const raw = fs.readFileSync(fp, "utf8");
          const inner = raw.replace(/^[\s\S]*?<svg\b[^>]*>/i, "").replace(/<\/svg>\s*$/i, "");
          const lm = analyzePoseSvgLandmarks(inner);
          if (lm) poseLandmarks[poseKey] = lm;
          const defId = `tp_def_${cid}_${poseKey}`;
          const scoped = scopeShotSvgIds(inner, `pose_${cid}_${poseKey}`);
          if (useDefRefs) {
            poseDefs.push(`<g id="${defId}">${scoped}</g>`);
            poseSvgs[poseKey] = `<use href="#${defId}"/>`;
          } else {
            poseSvgs[poseKey] = scoped;
          }
        }
      }
      if (Object.keys(poseSvgs).length > 0) {
        spec.poseSvgs = poseSvgs;
        spec.poseLandmarks = poseLandmarks;
      }
    }
    if (spec?.partSlots && typeof spec.partSlots === "object") {
      const customParts = { ...(spec.customParts || {}) };
      if (spec.partSlots.propId) customParts.propId = String(spec.partSlots.propId);
      const slotMap = {
        headgear: "headgearSvg",
        head: "headSvg",
        torso: "torsoSvg",
        skirt: "skirtSvg",
        cape: "capeSvg",
        prop: "propSvg",
      };
      for (const [slotKey, targetField] of Object.entries(slotMap)) {
        const relPath = spec.partSlots[slotKey];
        if (!relPath) continue;
        const fp = path.resolve(absProdDir, String(relPath));
        if (fs.existsSync(fp)) {
          const raw = fs.readFileSync(fp, "utf8");
          const inner = raw.replace(/^[\s\S]*?<svg\b[^>]*>/i, "").replace(/<\/svg>\s*$/i, "");
          const defId = `pslot_def_${cid}_${slotKey}`;
          const scoped = scopeShotSvgIds(inner, `pslot_${cid}_${slotKey}`);
          if (useDefRefs) {
            poseDefs.push(`<g id="${defId}">${scoped}</g>`);
            customParts[targetField] = `<use href="#${defId}"/>`;
          } else {
            customParts[targetField] = scoped;
          }
        }
      }
      if (Object.keys(customParts).length > 0) {
        spec.customParts = customParts;
      }
    }
  }
  return { cast: hydrated, poseDefsSvg: poseDefs.join("\n") };
}

/** Build a clean browser Asset Review Gallery showing ALL cast (front + 3/4 + side walk) and ALL stages/props for Director sign-off before continuing */
export function buildAssetReviewHtml(prodDir, outHtmlPath) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  const cfgPath = path.join(abs, "cast-stages.json");
  const sourcePath = fs.existsSync(planPath) ? planPath : cfgPath;
  if (!fs.existsSync(sourcePath)) throw new Error(`Missing 04-director-plan.json or cast-stages.json in ${abs}`);
  const plan = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
  const { cast } = hydrateCastTracedPoses(abs, plan.cast || {}, false);
  const inlineRuntime = loadInlineHighCraftRuntime();

  const stagesDir = path.join(abs, "stages");
  const shotsDir = path.join(abs, "shots");
  const stageCards = [];
  if (fs.existsSync(stagesDir)) {
    for (const f of fs.readdirSync(stagesDir).filter((x) => x.endsWith(".svg")).sort()) {
      const id = path.basename(f, ".svg");
      stageCards.push({ id, kind: "场景背景 Stage", svg: scopeShotSvgIds(fs.readFileSync(path.join(stagesDir, f), "utf8"), `st_${id}`) });
    }
  }
  if (fs.existsSync(shotsDir)) {
    for (const f of fs.readdirSync(shotsDir).filter((x) => x.endsWith(".svg")).sort()) {
      const id = path.basename(f, ".svg");
      stageCards.push({ id, kind: "特写/道具 ECU", svg: scopeShotSvgIds(fs.readFileSync(path.join(shotsDir, f), "utf8"), `sh_${id}`) });
    }
  }

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <title>${plan.project || "CineVec"} · 导演素材审核台（人物 & 场景）</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#090d1a;color:#eef3ff;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;padding:24px 32px}
    h1{font-size:22px;margin-bottom:6px}
    .sub{color:#9ab8e0;font-size:13.5px;margin-bottom:24px}
    h2{font-size:16px;color:#ffd580;margin:24px 0 12px;border-left:4px solid #ffd580;padding-left:10px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:16px}
    .card{background:#111a30;border:1px solid rgba(154,198,255,.22);border-radius:10px;overflow:hidden}
    .card-hd{padding:10px 14px;display:flex;justify-content:space-between;align-items:center;background:#16223e;font-size:13px;font-weight:600}
    .tag{font-size:11px;padding:2px 8px;border-radius:99px;background:#244880;color:#d6e8ff}
    .card svg{display:block;width:100%;height:auto;background:#0d1528}
    .review-bar{position:sticky;top:0;z-index:20;display:flex;gap:12px;align-items:center;justify-content:space-between;background:rgba(13,22,44,.96);border:1px solid rgba(154,198,255,.28);border-radius:10px;padding:12px 16px;margin-bottom:20px}
    .btn{border:none;border-radius:8px;padding:8px 16px;font-size:13px;font-weight:600;cursor:pointer}
    .btn-ok{background:#1f7a44;color:#fff}.btn-rej{background:#9b3232;color:#fff}
    .note-row{display:flex;gap:8px;padding:8px 12px;background:#0e162a;border-top:1px solid rgba(154,198,255,.12)}
    .note-row input{flex:1;background:#091020;border:1px solid rgba(154,198,255,.22);border-radius:6px;padding:5px 8px;color:#eef3ff;font-size:12px}
    #approval-status{font-size:13px;color:#ffd580;font-weight:600}
  </style>
</head>
<body>
  <div class="review-bar">
    <div>
      <h1>${plan.project || plan.title || "CineVec"} · 导演素材审核台</h1>
      <p class="sub" style="margin-bottom:0">审核全部角色（正面 / 3/4 说话 / 侧面迈步）与场景/特写素材；可直接点击「批准全部素材」或在任意卡片下填写修改意见后提交驳回。</p>
    </div>
    <div style="display:flex;gap:10px;align-items:center">
      <span id="approval-status">状态：待审核</span>
      <button class="btn btn-ok" id="btn-approve">✓ 批准全部素材</button>
      <button class="btn btn-rej" id="btn-reject">✗ 提交驳回意见</button>
    </div>
  </div>
  <h2>一、角色定稿审核（${Object.keys(cast).length} 位 · @cinevec/engine 高清锁定渲染）</h2>
  <div class="grid" id="cast-grid"></div>
  <h2>二、场景与特写道具审核（${stageCards.length} 项）</h2>
  <div class="grid">
    ${stageCards.map((c) => `<div class="card"><div class="card-hd"><span>${c.id}</span><span class="tag">${c.kind}</span></div><svg viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">${c.svg}</svg><div class="note-row"><input data-item-id="${c.id}" placeholder="若需修改 ${c.id}，在此填写导演意见（留空=通过）"/></div></div>`).join("\n")}
  </div>
  <script>
    ${inlineRuntime}
    const CAST = ${JSON.stringify(cast)};
    const grid = document.getElementById("cast-grid");
    for (const [id, spec] of Object.entries(CAST)) {
      const card = document.createElement("div");
      card.className = "card";
      const svgInner =
        '<rect width="600" height="320" fill="#132240"/>' +
        '<path d="M 0,275 Q 300,262 600,275 L 600,320 L 0,320 Z" fill="#0e1a30"/>' +
        renderHighCraftActorSvg({ x: 115, y: 272, scale: 0.78, view: "front", action: "wave", t: 0.35, spec }) +
        renderHighCraftActorSvg({ x: 300, y: 272, scale: 0.78, view: "three_quarter", action: "talk", t: 0.35, speechLevel: 0.6, spec }) +
        renderHighCraftActorSvg({ x: 485, y: 272, scale: 0.78, view: "side", action: "walk", t: 0.22, spec }) +
        '<text x="115" y="305" text-anchor="middle" fill="#9ab8e0" font-size="13">正面 · 挥手</text>' +
        '<text x="300" y="305" text-anchor="middle" fill="#9ab8e0" font-size="13">3/4 · 说话</text>' +
        '<text x="485" y="305" text-anchor="middle" fill="#9ab8e0" font-size="13">侧面 · 迈步</text>';
      card.innerHTML = \`<div class="card-hd"><span>\${id}</span><span class="tag">\${spec.headKind || ""} · \${spec.outfit || ""}</span></div><svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg">\${svgInner}</svg><div class="note-row"><input data-item-id="cast:\${id}" placeholder="若需调整角色 \${id} 造型/配色，在此填写意见（留空=通过）"/></div>\`;
      grid.appendChild(card);
    }
    async function submitApproval(status) {
      const rejected_items = {};
      document.querySelectorAll("input[data-item-id]").forEach((el) => {
        const v = el.value.trim();
        if (v) rejected_items[el.dataset.itemId] = v;
      });
      const stEl = document.getElementById("approval-status");
      try {
        const res = await fetch("/api/approval", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, rejected_items }),
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        stEl.textContent = data.status === "APPROVED" ? "已批准 ✓（ASSET_APPROVAL.json 已写入）" : "已提交驳回意见 ✗（ASSET_APPROVAL.json 已写入）";
        stEl.style.color = data.status === "APPROVED" ? "#9bf2bc" : "#ff9b9b";
      } catch {
        stEl.textContent = "离线静态模式：请在对话中直接回复「通过」或具体修改意见";
      }
    }
    document.getElementById("btn-approve").addEventListener("click", () => submitApproval("APPROVED"));
    document.getElementById("btn-reject").addEventListener("click", () => submitApproval("REJECTED"));
  </script>
</body>
</html>`;
  const targetHtml = path.resolve(outHtmlPath || path.join(abs, "previews", "asset_review.html"));
  fs.mkdirSync(path.dirname(targetHtml), { recursive: true });
  fs.writeFileSync(targetHtml, html, "utf8");
  return targetHtml;
}

/** Generate a standard `@cinevec/engine` `<DirectorShell>` TSX entry with 2.5D parallax camera, true lens framing, atmosphere particles & auto-staged `/media/` audio! */
export function generateDirectorEntry(prodDir, outEntryPath) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) throw new Error(`Missing 04-director-plan.json in ${abs}`);
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const fps = Number(plan.fps || 24);
  const totalFrames = Math.max(24, Math.round(Number(plan.total_duration_sec || plan.shots?.at(-1)?.end || 30) * fps));
  const shots = plan.shots || [];

  // Stage all referenced audio into previews/media/ so cinevec-preview serves 100% HTTP 200 (zero 404s!)
  const mediaDir = path.join(abs, "previews", "media");
  fs.mkdirSync(mediaDir, { recursive: true });
  const stageAudioUrl = (rawSrc) => {
    if (!rawSrc || /^https?:\/\//i.test(rawSrc) || rawSrc.startsWith("/media/")) return rawSrc;
    const resolved = path.resolve(path.join(abs, "previews"), rawSrc);
    if (!fs.existsSync(resolved)) return rawSrc;
    const fname = path.basename(resolved);
    fs.copyFileSync(resolved, path.join(mediaDir, fname));
    return `/media/${fname}`;
  };
  const stagedPlan = structuredClone(plan);
  const { cast: hydratedCast, poseDefsSvg } = hydrateCastTracedPoses(abs, stagedPlan.cast || {}, true);
  stagedPlan.cast = hydratedCast;
  if (stagedPlan.audio_tracks?.bgm?.src) {
    stagedPlan.audio_tracks.bgm.src = stageAudioUrl(stagedPlan.audio_tracks.bgm.src);
  }
  for (const sfxItem of stagedPlan.audio_tracks?.sfx || []) {
    if (sfxItem.src) sfxItem.src = stageAudioUrl(sfxItem.src);
  }
  for (const v of stagedPlan.audio_tracks?.voices || []) {
    if (v.src) {
      if (v.speaker_cast_id && (!Array.isArray(v.env) || v.env.length === 0)) {
        const resolved = path.resolve(path.join(abs, "previews"), v.src);
        const env = probeAudioEnvelope24fps(resolved, fps);
        if (env && env.length > 0) v.env = env;
      }
      v.src = stageAudioUrl(v.src);
    }
  }

  const skySvgs = {};
  const stageSvgs = {};
  const contactForeSvgs = {};
  const foreSvgs = {};
  const heroMeta = {};
  const castMap = stagedPlan.cast || {};
  const sharedAssetDefs = [poseDefsSvg];
  const cachedPlateByPath = new Map();
  let plateSeq = 0;

  const loadDeduplicatedSvgPlate = (fp, plateOpts = {}) => {
    const heroAct = plateOpts.heroAction || "";
    const autoPx = Boolean(plateOpts.autoParallax);
    const cacheKey = `${fp}::${heroAct}::${autoPx ? 1 : 0}`;
    if (cachedPlateByPath.has(cacheKey)) return cachedPlateByPath.get(cacheKey);
    const pKey = `pl${++plateSeq}`;
    let rawInner = fs.readFileSync(fp, "utf8")
      .replace(/^[\s\S]*?<svg\b[^>]*>/i, "")
      .replace(/<\/svg>\s*$/i, "");
    let extractedMeta = null;
    if (heroAct) {
      const prep = prepareAnimatedHeroBaseSvg(rawInner, heroAct);
      rawInner = prep.svg;
      extractedMeta = prep.meta;
    }
    const scoped = scopeShotSvgIds(rawInner, pKey);
    const { skySvg, bgSvg, contactForeSvg, parallaxForeSvg } = splitStageForegroundSvg(scoped, pKey, { autoParallax: autoPx });

    // Pool static `<g transform="translate(640,360)">...</g>` VTracer path groups (or pure static backgrounds) ONCE in `<defs>`!
    let pooled = false;
    let bgRefSvg = bgSvg.replace(/<g\b[^>]*\btransform=["']translate\(640,360\)["'][^>]*>[\s\S]*?<\/g>/i, (staticGroup) => {
      if (/data-motion=/i.test(staticGroup)) return staticGroup;
      pooled = true;
      const defId = `pbg_def_${pKey}`;
      sharedAssetDefs.push(`<g id="${defId}">${staticGroup}</g>`);
      return `<use href="#${defId}"/>`;
    });
    if (!pooled && !/data-motion=/i.test(bgSvg) && bgSvg.trim().length > 0) {
      const defId = `pbg_def_${pKey}`;
      sharedAssetDefs.push(`<g id="${defId}">${bgSvg}</g>`);
      bgRefSvg = `<use href="#${defId}"/>`;
    }

    const entry = { skySvg, bgSvg: bgRefSvg, contactForeSvg, parallaxForeSvg, heroMeta: extractedMeta };
    cachedPlateByPath.set(cacheKey, entry);
    return entry;
  };

  for (const s of shots) {
    const isInsert = s.size === "ECU" || s.type === "insert" || s.grammar === "INSERT_ECU";
    const mood = s.mood || resolveMoodKey(s.stage_preset || "", s.stage_id || "", s.atmosphere || "");

    if ((s.grammar === "EYES_ECU" && !s.svg) || s.grammar === "PORTRAIT_CU" || (s.size === "CU" && !isInsert)) {
      const plateCandidates = [
        s.stage_plate ? path.join(abs, "stages", `${s.stage_plate}.svg`) : "",
        s.stage_id ? path.join(abs, "stages", `${s.stage_id}.svg`) : "",
      ];
      const plateFp = plateCandidates.find((p) => p && fs.existsSync(p));
      const bokeh = renderPortraitBokehBackdropSvg(mood, s.id);
      if (plateFp) {
        const { skySvg, bgSvg, contactForeSvg, parallaxForeSvg } = loadDeduplicatedSvgPlate(plateFp, { autoParallax: !s.interior });
        skySvgs[s.id] = `${skySvg}<g opacity="0.22">${bokeh}</g>`;
        stageSvgs[s.id] = `${bgSvg}<g opacity="0.16">${bokeh}</g>`;
        contactForeSvgs[s.id] = contactForeSvg;
        foreSvgs[s.id] = parallaxForeSvg;
      } else {
        skySvgs[s.id] = bokeh;
        stageSvgs[s.id] = "";
        contactForeSvgs[s.id] = "";
        foreSvgs[s.id] = "";
      }
    } else {
      const candidates = [
        s.svg ? path.resolve(abs, s.svg) : "",
        isInsert ? path.join(abs, "shots", `${s.id}.svg`) : "",
        s.stage_plate ? path.join(abs, "stages", `${s.stage_plate}.svg`) : "",
        s.stage_id ? path.join(abs, "stages", `${s.stage_id}.svg`) : "",
        s.scene ? path.join(abs, "stages", `${s.scene}.svg`) : "",
      ];
      const fp = candidates.find((p) => p && fs.existsSync(p));
      const loaded = fp
        ? (isInsert
          ? (() => {
              const e = loadDeduplicatedSvgPlate(fp, { heroAction: s.hero_action || "", autoParallax: false });
              if (e.heroMeta) heroMeta[s.id] = e.heroMeta;
              return { skySvg: "", bgSvg: `${e.skySvg}${e.bgSvg}${e.contactForeSvg}${e.parallaxForeSvg}`, contactForeSvg: "", parallaxForeSvg: "" };
            })()
          : loadDeduplicatedSvgPlate(fp, { autoParallax: !s.interior }))
        : {
            skySvg: "",
            bgSvg: s.stage_preset
              ? renderStagePresetSvg(s.stage_preset, { ...(s.stage_params || {}), uid: s.id })
              : `<rect width="1280" height="720" fill="#101a30"/>`,
            contactForeSvg: "",
            parallaxForeSvg: "",
          };
      const { skySvg, bgSvg: baseStage, contactForeSvg, parallaxForeSvg } = loaded;
      const presetBeams = fp ? "" : renderVolumetricLightBeamsSvg(mood, s.id);
      const proceduralFore = (isInsert || (fp && !s.fg_occluder)) ? "" : renderForegroundDepthFrameSvg(mood, s.id, s.fg_occluder || "");
      skySvgs[s.id] = skySvg;
      contactForeSvgs[s.id] = contactForeSvg;

      if (s.grammar === "OTS_REVERSE" || s.size === "OTS") {
        stageSvgs[s.id] = `<g opacity="0.88">${baseStage}</g><rect width="1280" height="720" fill="#070c18" opacity="0.16"/>${presetBeams}`;
        const otsSpec = (s.ots_actor && castMap[s.ots_actor]) || {};
        const otsActorInShot = (s.actors || []).find((a) => a.cast_id === s.ots_actor);
        const stSpecForOts = stagedPlan.stages?.[s.stage_plate || s.stage_id] || {};
        const keepOnPedestal = Boolean(
          (otsSpec.rigType === "statue" && stSpecForOts.has_pedestal) ||
          (otsActorInShot &&
            (s.actors || []).some(
              (other) =>
                other.cast_id !== s.ots_actor &&
                Math.abs((other.x ?? 640) - (otsActorInShot.x ?? 640)) < 90 &&
                Math.abs((other.y ?? 550) - (otsActorInShot.y ?? 550)) < 45
            ))
        );
        foreSvgs[s.id] = `${parallaxForeSvg}${keepOnPedestal ? "" : renderOtsForegroundSilhouetteSvg(otsSpec, s.ots_side || "left", s.id, { hasSwordRuby: otsActorInShot?.hasSwordRuby })}`;
      } else if (s.grammar === "MIRROR_POV") {
        stageSvgs[s.id] = `${baseStage}${presetBeams}`;
        foreSvgs[s.id] = `${parallaxForeSvg}${renderMirrorPovFrameSvg(s.id, resolveMoodRimColor(mood, s.grade || "emerald_mirror"))}`;
      } else if (s.grammar === "SILHOUETTE_BACKLIGHT") {
        stageSvgs[s.id] = `${baseStage}${renderSilhouetteBacklightOverlaySvg(mood, s.id)}`;
        foreSvgs[s.id] = `${parallaxForeSvg}${proceduralFore}`;
      } else {
        stageSvgs[s.id] = `${baseStage}${isInsert ? "" : presetBeams}`;
        foreSvgs[s.id] = `${parallaxForeSvg}${proceduralFore}`;
      }
    }
  }
  const sharedDefsMarkup = sharedAssetDefs.filter(Boolean).join("\n");
  const vectorAssetBank = {
    schema: "cinevec.vector-asset-bank/v42",
    sharedDefs: sharedDefsMarkup,
    skySvgs,
    stageSvgs,
    contactForeSvgs,
    foreSvgs,
    heroMeta,
  };
  const previewsDir = path.join(abs, "previews");
  fs.mkdirSync(previewsDir, { recursive: true });
  const bankPath = path.join(previewsDir, "vector-asset-bank.json");
  fs.writeFileSync(bankPath, JSON.stringify(vectorAssetBank), "utf8");

  const tsx = `import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { mountDirectorShell } from "@cinevec/engine/director-shell";
import { evaluateSnappyCamera, renderHighCraftActorSvg, computeActorLocomotion, clamp01, lerp } from "@cinevec/engine/flat-vector-runtime";
import { renderLivingStageMidgroundSvg, renderLivingStageForegroundSvg, renderActorCastShadowSvg, renderPureVectorOpticsOverlaySvg } from "@cinevec/engine/living-stage-fx";
import { animateLivingSvgLayers } from "@cinevec/engine/living-svg-layers";
import { renderLivingHeroActionOverlaySvg } from "@cinevec/engine/living-hero-cutouts";
import { computeDuckedTrackVolume } from "@cinevec/engine/soundscape-library";

type VectorAssetBank = {
  sharedDefs: string;
  skySvgs: Record<string, string>;
  stageSvgs: Record<string, string>;
  contactForeSvgs: Record<string, string>;
  foreSvgs: Record<string, string>;
  heroMeta?: Record<string, any>;
};

const EMPTY_BANK: VectorAssetBank = { sharedDefs: "", skySvgs: {}, stageSvgs: {}, contactForeSvgs: {}, foreSvgs: {}, heroMeta: {} };
let __CACHED_BANK__: VectorAssetBank | null = (globalThis as any).__INLINE_VECTOR_BANK__ || null;

const PLAN = ${JSON.stringify(stagedPlan)};

const GRADE_TINTS: Record<string, { color: string; opacity: number }> = {
  winter_cool: { color: "#1d4470", opacity: 0.09 },
  winter_warm: { color: "#e8a86b", opacity: 0.07 },
  golden_bloom: { color: "#ffd580", opacity: 0.09 },
  gothic_violet: { color: "#2d124d", opacity: 0.11 },
  emerald_mirror: { color: "#10c488", opacity: 0.14 },
  crimson_rage: { color: "#b8142c", opacity: 0.15 },
  moonlit_teal: { color: "#14596b", opacity: 0.11 },
};

function renderAtmosphereSvg(kind: string, t: number): string {
  let out = "";
  if (kind === "snow") {
    for (let i = 0; i < 32; i++) {
      const x = ((i * 173 + t * (26 + (i % 5) * 7)) % 1320) - 20;
      const y = ((i * 97 + t * (52 + (i % 4) * 15)) % 760) - 20;
      const r = 1.8 + (i % 4) * 1.2;
      out += \`<circle cx="\${x.toFixed(1)}" cy="\${y.toFixed(1)}" r="\${r.toFixed(1)}" fill="#ffffff" opacity="\${(0.32 + (i % 4) * 0.14).toFixed(2)}"/>\`;
    }
  } else if (kind === "fireflies") {
    for (let i = 0; i < 22; i++) {
      const x = ((i * 197 + Math.sin(t * 0.75 + i) * 48 + 1280) % 1280);
      const y = 160 + ((i * 83 + Math.cos(t * 0.65 + i * 1.3) * 38 + 500) % 500);
      const pulse = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(t * 2.8 + i * 1.7));
      out += \`<circle cx="\${x.toFixed(1)}" cy="\${y.toFixed(1)}" r="\${(2.6 + (i % 3) * 1.3).toFixed(1)}" fill="#ffe89e" opacity="\${pulse.toFixed(2)}"/>\`;
    }
  }
  return out;
}

const StudioFilm: React.FC = () => {
  const [bank, setBank] = useState<VectorAssetBank>(() => __CACHED_BANK__ || (globalThis as any).__INLINE_VECTOR_BANK__ || EMPTY_BANK);
  useEffect(() => {
    const preloaded = __CACHED_BANK__ || (globalThis as any).__INLINE_VECTOR_BANK__;
    if (preloaded) {
      __CACHED_BANK__ = preloaded;
      if (bank === EMPTY_BANK) setBank(preloaded);
      return;
    }
    const isHeadlessRender = typeof window !== "undefined" && Boolean((window as any).remotion_isBuilding || (window as any).remotion_puppeteer);
    const handle = isHeadlessRender ? delayRender("Loading CineVec external pure-vector asset bank") : null;
    fetch("/vector-asset-bank.json", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: VectorAssetBank) => {
        __CACHED_BANK__ = data;
        setBank(data);
        if (handle !== null) continueRender(handle);
      })
      .catch(() => {
        __CACHED_BANK__ = EMPTY_BANK;
        if (handle !== null) continueRender(handle);
      });
  }, []);
  const SHARED_ASSET_DEFS = bank.sharedDefs;
  const SKY_SVGS = bank.skySvgs;
  const STAGE_SVGS = bank.stageSvgs;
  const CONTACT_FORE_SVGS = bank.contactForeSvgs;
  const FORE_SVGS = bank.foreSvgs;
  const HERO_META = bank.heroMeta || {};

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / Math.max(1, fps);
  const shots = PLAN.shots || [];
  const cast = PLAN.cast || {};
  const voices = PLAN.audio_tracks?.voices || [];
  const sfxList = PLAN.audio_tracks?.sfx || [];
  const activeV = voices.find((v: any) => t >= v.start && t < v.start + (v.duration || 3) + 0.10);
  let activeVoiceLevel = 0;
  let subOpacity = 0;
  if (activeV) {
    const vDur = activeV.duration || 3;
    const relT = t - activeV.start;
    subOpacity = clamp01(relT / 0.12) * clamp01((vDur + 0.10 - relT) / 0.14);
    if (relT >= 0 && relT <= vDur) {
      const envArr = activeV.env;
      if (Array.isArray(envArr) && envArr.length > 0) {
        const fIdx = Math.min(envArr.length - 1, Math.max(0, Math.floor(relT * fps)));
        activeVoiceLevel = envArr[fIdx] ?? 0;
      } else {
        activeVoiceLevel = 0.2 + 0.65 * Math.abs(Math.sin(relT * 11.5));
      }
    }
  }

  const idx = Math.max(0, shots.findIndex((s: any) => t >= s.start && t < s.end));
  const cur = shots[idx] || shots[shots.length - 1];
  const prev = idx > 0 ? shots[idx - 1] : null;
  const lt = cur ? t - cur.start : 0;
  const d = cur?.dissolve_in ?? 0;
  const inDissolve = Boolean(prev && d > 0 && lt < d);
  const bgmVol = computeDuckedTrackVolume(t, voices, {
    volume: PLAN.audio_tracks?.bgm?.volume ?? 0.24,
    duckTo: PLAN.audio_tracks?.bgm?.duck_to ?? 0.09,
    muteShot: Boolean(cur?.bgm_mute),
  });

  const renderLayer = (shot: any, localT: number, opacity: number) => {
    const dur = Math.max(0.1, shot.end - shot.start);
    const cam = evaluateSnappyCamera(shot.cam || "", localT, dur, {
      size: shot.size,
      focusX: shot.focus_x,
      focusY: shot.focus_y,
      camKeyframes: shot.cam_keyframes,
    });
    const p = clamp01(localT / dur);
    const shotWind = shot.atmosphere === "snow" ? 0.65 : shot.atmosphere === "fireflies" ? 0.38 : 0.22;
    const shotRim = shot.rim_color || (shot.grade === "emerald_mirror" ? "#2ef2a8" : shot.grade === "crimson_rage" ? "#ff6b81" : shot.grade === "golden_bloom" || shot.grade === "winter_warm" ? "#ffe299" : shot.mood === "winter_palace" ? "#b5dcff" : shot.mood === "royal_hall" ? "#c89eff" : shot.mood === "enchanted_forest" ? "#7be6e0" : "#9ec5ff");
    const isOtsShot = shot.grammar === "OTS_REVERSE" || shot.size === "OTS" || Boolean(shot.ots_actor);
    const grade = shot.grade ? GRADE_TINTS[shot.grade] : null;
    const ambientOp = (shot.grade === "night_moon" || shot.grade === "gothic_violet" || shot.grade === "forest_dusk") ? 0.22 : 0;
    const actorsMarkup = (shot.svg && shot.grammar === "INSERT_ECU" && !shot.allow_ecu_actors) ? "" : (shot.actors || []).filter((a: any) => {
      if (!(isOtsShot && shot.ots_actor && a.cast_id === shot.ots_actor)) return true;
      const aSpec = a.spec || cast[a.cast_id] || {};
      const stSpec = (PLAN as any).stages?.[shot.stage_plate || shot.stage_id] || {};
      if (aSpec.rigType === "statue" && stSpec.has_pedestal) return true;
      const coLocated = (shot.actors || []).some((other: any) => other.cast_id !== a.cast_id && Math.abs((other.x ?? 640) - (a.x ?? 640)) < 90 && Math.abs((other.y ?? 550) - (a.y ?? 550)) < 45);
      return coLocated;
    }).map((a: any) => {
      const baseSpec = a.spec || cast[a.cast_id];
      if (!baseSpec) return "";
      const spec = {
        ...baseSpec,
        ...(a.hasPedestal !== undefined ? { hasPedestal: a.hasPedestal } : {}),
        ...(a.hasSwordRuby !== undefined ? { hasSwordRuby: a.hasSwordRuby } : {}),
        ...(a.hasSapphires !== undefined ? { hasSapphires: a.hasSapphires } : {}),
        ...(a.weeping !== undefined ? { weeping: a.weeping } : {}),
      };
      const loco = computeActorLocomotion({ ...a, rigType: spec.rigType }, localT, dur);
      const isSpeaker = Boolean(activeV && activeV.speaker_cast_id === a.cast_id);
      const isListener = Boolean(activeV && activeV.speaker_cast_id && activeV.speaker_cast_id !== a.cast_id);
      const sp = isSpeaker ? activeVoiceLevel : 0;
      const listenLv = isListener ? activeVoiceLevel : 0;
      const castShadow = PLAN.enable_living_fx ? renderActorCastShadowSvg(loco.x, loco.y, a.scale || 1, shot.interior ? 1 : -1) : "";
      return castShadow + renderHighCraftActorSvg({ x: loco.x, y: loco.y, scale: a.scale || 1, view: a.view || "three_quarter", facing: a.facing ?? 1, action: a.action || a.pose || "idle", t: localT, speechLevel: sp, listenLevel: listenLv, expr: a.expr || "neutral", gaze: a.gaze || "center", prop: a.prop || "", actingBeats: a.acting_beats, velocityX: loco.velX, walkDistPx: loco.walkDistPx, angleDeg: loco.angleDeg || 0, landed: Boolean(loco.landed), cameraAngle: shot.camera_angle || "eye_level", ambientTint: grade?.color || "", ambientOpacity: ambientOp, grade: shot.grade || "", interior: Boolean(shot.interior), wind: shotWind, rimColor: shotRim, lightDir: shot.light_dir ?? 0, spec });
    }).join("");
    const shotSeed = (Number(String(shot.id || "1").replace(/\D/g, "")) || 1);
    const isHeroCard = Boolean(shot.svg) || shot.grammar === "EYES_ECU";
    const heroActionSvg = shot.hero_action ? renderLivingHeroActionOverlaySvg(shot.hero_action, localT, dur, { heroMeta: HERO_META[shot.id] }) : "";
    const livingMid = (PLAN.enable_living_fx && !isHeroCard) ? renderLivingStageMidgroundSvg(shot.mood || "", shot.grade || "", t, Boolean(shot.interior), shotSeed) : "";
    const livingFore = (PLAN.enable_living_fx && !isHeroCard) ? renderLivingStageForegroundSvg(shot.mood || "", shot.grade || "", t, Boolean(shot.interior), shotSeed) : "";
    const isInteriorWeather = Boolean(shot.interior && (shot.atmosphere === "snow" || shot.atmosphere === "rain" || shot.atmosphere === "petals"));
    const clip = shot.weather_clip;
    const fxMarkup = isInteriorWeather
      ? (clip ? renderAtmosphereSvg(shot.atmosphere || "none", t) : renderAtmosphereSvg("none", t))
      : renderAtmosphereSvg(shot.atmosphere || "none", t);
    const clipId = \`wclip_\${shot.id}\`;
    const isOts = shot.grammar === "OTS_REVERSE" || shot.size === "OTS" || Boolean(shot.ots_actor);
    const otsForeTransform = \`translate(\${(-cam.tx * 0.45).toFixed(1)},\${(-cam.ty * 0.35).toFixed(1)})\`;
    const mirrorPulseOp = shot.mirror_pulse ? (0.13 + 0.11 * Math.sin(t * 4.5)) : 0;
    const flashOp = shot.flash_color && localT < 0.24 ? (1 - localT / 0.24) * 0.42 : 0;
    const fadeInMax = (Number(shot.start || 0) <= 0.05) ? 0.28 : 1.0;
    const blackFadeIn = shot.fade_in_black && localT < shot.fade_in_black ? fadeInMax * (1 - clamp01(localT / shot.fade_in_black)) : 0;
    const blackFadeOut = shot.fade_out_black && (dur - localT) < shot.fade_out_black ? 1 - clamp01((dur - localT) / shot.fade_out_black) : 0;
    const blackMask = Math.max(blackFadeIn, blackFadeOut);

    return (
      <g key={shot.id} opacity={opacity}>
        {isInteriorWeather && clip && (
          <defs>
            <clipPath id={clipId}>
              <rect x={clip.x} y={clip.y} width={clip.w} height={clip.h} rx={clip.kind === "arch" ? Math.round(clip.w * 0.36) : 0} />
            </clipPath>
          </defs>
        )}
        {SKY_SVGS[shot.id] && (
          <g transform={cam.bgTransform} dangerouslySetInnerHTML={{ __html: animateLivingSvgLayers(SKY_SVGS[shot.id] || "", t, cam) }} />
        )}
        <g transform={cam.fgTransform} dangerouslySetInnerHTML={{ __html: animateLivingSvgLayers(STAGE_SVGS[shot.id] || "", t, cam) + livingMid + heroActionSvg }} />
        {(shot.grammar === "PORTRAIT_CU" || shot.grammar === "OTS_REVERSE" || shot.size === "CU" || shot.size === "OTS") && !shot.svg && (
          <rect width="1280" height="720" fill={grade?.color || "#0b1428"} opacity={0.12} />
        )}
        {isInteriorWeather && clip && (
          <g transform={cam.fgTransform} clipPath={\`url(#\${clipId})\`} dangerouslySetInnerHTML={{ __html: fxMarkup }} />
        )}
        <g transform={cam.fgTransform} style={shot.grammar === "SILHOUETTE_BACKLIGHT" ? { filter: \`brightness(0.18) contrast(1.45) drop-shadow(0 0 10px \${shotRim})\` } : undefined} dangerouslySetInnerHTML={{ __html: actorsMarkup }} />
        {CONTACT_FORE_SVGS[shot.id] && (
          <g transform={cam.fgTransform} dangerouslySetInnerHTML={{ __html: animateLivingSvgLayers(CONTACT_FORE_SVGS[shot.id] || "", t, cam) }} />
        )}
        <g transform={isOts ? otsForeTransform : (shot.grammar === "MIRROR_POV" ? "" : cam.foreTransform)} dangerouslySetInnerHTML={{ __html: animateLivingSvgLayers(FORE_SVGS[shot.id] || "", t, cam) + livingFore + (isInteriorWeather && clip ? "" : fxMarkup) }} />
        {grade && (
          <g>
            <defs>
              <linearGradient id={\`split_grade_\${shot.id}\`} x1={shot.light_dir === -1 ? "0" : "1"} y1="0" x2={shot.light_dir === -1 ? "1" : "0"} y2="1">
                <stop offset="0%" stopColor={shotRim} stopOpacity={(grade.opacity * 0.65).toFixed(3)} />
                <stop offset="55%" stopColor={grade.color} stopOpacity={(grade.opacity * 0.55).toFixed(3)} />
                <stop offset="100%" stopColor="#050914" stopOpacity={(grade.opacity * 1.15).toFixed(3)} />
              </linearGradient>
            </defs>
            <rect width="1280" height="720" fill={\`url(#split_grade_\${shot.id})\`} />
          </g>
        )}
        {mirrorPulseOp > 0 && <rect width="1280" height="720" fill="#18d49c" opacity={mirrorPulseOp * 0.85} />}
        {flashOp > 0 && <rect width="1280" height="720" fill={shot.flash_color} opacity={flashOp} />}
        {shot.title_card && (
          <g opacity={clamp01(localT / 0.7) * clamp01((dur - localT) / 0.7)}>
            <ellipse cx="640" cy="342" rx="410" ry="102" fill="url(#ds_title_scrim)" />
            <text x="642" y="328" textAnchor="middle" fill="#000" opacity="0.78" fontSize="56" fontWeight="700" letterSpacing="14">{shot.title_card.main}</text>
            <text x="640" y="326" textAnchor="middle" fill="#fdf6e3" fontSize="56" fontWeight="700" letterSpacing="14">{shot.title_card.main}</text>
            {shot.title_card.sub && <text x="641" y="378" textAnchor="middle" fill="#000" opacity="0.82" fontSize="21" fontWeight="600" letterSpacing="8">{shot.title_card.sub}</text>}
            {shot.title_card.sub && <text x="640" y="376" textAnchor="middle" fill="#ffd98a" fontSize="21" fontWeight="600" letterSpacing="8">{shot.title_card.sub}</text>}
          </g>
        )}
        {blackMask > 0.01 && <rect width="1280" height="720" fill="#04060c" opacity={blackMask} />}
      </g>
    );
  };

  const subText = activeV?.line || "";
  return (
    <AbsoluteFill style={{ backgroundColor: "#060a14" }}>
      {PLAN.audio_tracks?.bgm?.src && <Audio loop src={PLAN.audio_tracks.bgm.src} volume={bgmVol} />}
      {sfxList.map((sf: any, si: number) => sf.src ? (
        <Sequence key={sf.id || si} from={Math.round((sf.start || 0) * fps)} durationInFrames={Math.max(1, Math.round((sf.duration || 2) * fps))}>
          <Audio src={sf.src} volume={sf.volume ?? 0.6} />
        </Sequence>
      ) : null)}
      {voices.map((v: any, vi: number) => v.src ? (
        <Sequence key={v.id || v.shot_id || vi} from={Math.round(v.start * fps)} durationInFrames={Math.max(1, Math.round(((v.duration || 3) + 0.12) * fps))}>
          <Audio src={v.src} volume={v.volume ?? 1} />
        </Sequence>
      ) : null)}
      <svg viewBox="0 0 1280 720" width="1280" height="720" style={{ width: "100%", height: "100%" }}>
        <defs>
          <radialGradient id="ds_vig" cx="50%" cy="50%" r="68%">
            <stop offset="58%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#02050d" stopOpacity="0.42" />
          </radialGradient>
          <radialGradient id="ds_title_scrim" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#060b18" stopOpacity="0.62" />
            <stop offset="68%" stopColor="#060b18" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#060b18" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ds_sub_scrim" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#03060f" stopOpacity="0.52" />
            <stop offset="72%" stopColor="#03060f" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#03060f" stopOpacity="0" />
          </radialGradient>
          <pattern id="ds_paper_weave" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 0,6 L 24,6 M 0,18 L 24,18 M 6,0 L 6,24 M 18,0 L 18,24" stroke="#f5eedc" strokeWidth="0.6" opacity="0.55" />
            <path d="M 0,0 L 24,24 M 24,0 L 0,24" stroke="#120f1c" strokeWidth="0.4" opacity="0.35" />
          </pattern>
        </defs>
        {SHARED_ASSET_DEFS && <defs dangerouslySetInnerHTML={{ __html: SHARED_ASSET_DEFS }} />}
        {inDissolve && prev && renderLayer(prev, prev.end - prev.start, 1)}
        {cur && renderLayer(cur, lt, inDissolve ? clamp01(lt / d) : 1)}
        {PLAN.enable_living_fx && <g dangerouslySetInnerHTML={{ __html: renderPureVectorOpticsOverlaySvg(frame) }} />}
        <rect width="1280" height="720" fill="url(#ds_vig)" />
        {subText && subOpacity > 0.01 && (
          <g opacity={subOpacity.toFixed(3)}>
            <ellipse cx="640" cy="660" rx="430" ry="32" fill="url(#ds_sub_scrim)" />
            <text x="642" y="668" textAnchor="middle" fill="#000" opacity="0.78" fontSize="25" fontWeight="600" letterSpacing="1.2">{subText}</text>
            <text x="640" y="666" textAnchor="middle" fill="#fdfbf7" fontSize="25" fontWeight="600" letterSpacing="1.2">{subText}</text>
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};

mountDirectorShell({
  projectTitle: PLAN.title || PLAN.project || "CineVec Studio Film",
  episodes: [{ id: PLAN.project || "ep01", label: "第一幕", subtitle: "CineVec DirectorShell", frames: ${totalFrames}, fps: ${fps}, width: 1280, height: 720, component: StudioFilm }],
});
`;
  const targetTsx = path.resolve(outEntryPath || path.join(abs, "src", "director-entry.tsx"));
  fs.mkdirSync(path.dirname(targetTsx), { recursive: true });
  fs.writeFileSync(targetTsx, tsx, "utf8");
  return targetTsx;
}

/** Phase 6: 100% Deterministic Non-AI HTML5 Cinema Assembly (Auto-Inlines Locked High-Craft Actor Runtime + Audio/Lip-Sync/Subtitles/Atmosphere + Zero-Jank 60fps DOM!) */
export function assembleCinemaHtml(prodDir, outHtmlPath) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) throw new Error(`Missing 04-director-plan.json in ${abs}`);
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const shotsDir = path.join(abs, "shots");
  const stagesDir = path.join(abs, "stages");
  const shots = plan.shots || [];
  const castSpecs = plan.cast || {};
  const audioTracks = plan.audio_tracks || {};
  const inlineRuntime = loadInlineHighCraftRuntime();

  const preMountedLayers = shots.map((s) => {
    const shotSvg = path.join(shotsDir, `${s.id}.svg`);
    const stageSvg = s.stage_id ? path.join(stagesDir, `${s.stage_id}.svg`) : "";
    const sceneSvg = s.scene ? path.join(stagesDir, `${s.scene}.svg`) : "";
    const resolvedPath = [shotSvg, stageSvg, sceneSvg].find((p) => p && fs.existsSync(p));
    const raw = resolvedPath
      ? fs.readFileSync(resolvedPath, "utf8")
      : s.stage_preset
      ? renderStagePresetSvg(s.stage_preset, { ...(s.stage_params || {}), uid: s.id })
      : `<rect width="1280" height="720" fill="#101a30"/>`;
    const scoped = scopeShotSvgIds(raw, s.id);
    return `<g id="layer-${s.id}" style="display:none;opacity:0"><g id="cam-${s.id}">${scoped}<g id="actors-${s.id}"></g></g><g id="fx-${s.id}"></g></g>`;
  }).join("\n");

  const totalDur = Number(plan.total_duration_sec || 30);
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <title>${plan.project || "CineVec Studio Film"}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#060a14;color:#eef3ff;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:12px;padding:12px}
    #wrap{width:1280px;height:720px;max-width:100%;border-radius:10px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.78);background:#080d1a}
    #stage{display:block;width:100%;height:100%}
    #bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:rgba(12,19,38,.95);border:1px solid rgba(154,198,255,.2);border-radius:10px;padding:10px 14px;width:1280px;max-width:100%}
    button{background:rgba(255,255,255,.08);color:#eef3ff;border:1px solid rgba(255,255,255,.15);border-radius:6px;padding:5px 10px;cursor:pointer;font-size:12px}
    button.active{background:#2b64c2;border-color:#7ab8ff;font-weight:600}
    #scrub{flex:1;min-width:200px;accent-color:#5ea3ff}
    body.capture #bar{display:none}body.capture{padding:0}body.capture #wrap{border-radius:0}
  </style>
</head>
<body>
  <div id="wrap">
    <svg id="stage" viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="studio_vig" cx="50%" cy="50%" r="68%">
          <stop offset="58%" stop-color="#000" stop-opacity="0"/>
          <stop offset="100%" stop-color="#02050d" stop-opacity="0.42"/>
        </radialGradient>
      </defs>
      ${preMountedLayers}
      <rect width="1280" height="720" fill="url(#studio_vig)" pointer-events="none"/>
      <g id="subtitle-layer" pointer-events="none"></g>
    </svg>
  </div>
  <div id="bar">
    <button id="play">▶ 播放</button>
    <button id="mute">🔊 声音开</button>
    <input id="scrub" type="range" min="0" max="${totalDur}" step="0.04" value="0"/>
    <span id="tlabel" style="font-size:12px;color:#9bc0eb">00.0 / ${totalDur.toFixed(1)}s</span>
  </div>
  <script>
    ${inlineRuntime}
    const SHOTS = ${JSON.stringify(shots)};
    const CAST = ${JSON.stringify(castSpecs)};
    const AUDIO = ${JSON.stringify(audioTracks)};
    const TOTAL = ${totalDur};
    if (new URLSearchParams(location.search).get("hud") === "0") document.body.classList.add("capture");
    let t = 0, playing = false, muted = false;

    // Declarative Audio-First Engine (BGM auto-ducking + SFX + Voices with envelope lip-sync)
    const bgmEl = AUDIO.bgm?.src ? new Audio(AUDIO.bgm.src) : null;
    if (bgmEl) bgmEl.volume = AUDIO.bgm.volume ?? 0.30;
    const voList = Array.isArray(AUDIO.voices) ? AUDIO.voices : [];
    const voEls = {};
    for (const v of voList) { if (v.src) { const a = new Audio(v.src); a.volume = v.volume ?? 1.0; voEls[v.id] = a; } }
    const sfxList = Array.isArray(AUDIO.sfx) ? AUDIO.sfx : [];
    const sfxEls = {};
    const sfxFired = new Set();
    for (const s of sfxList) { if (s.src) { const a = new Audio(s.src); a.volume = s.volume ?? 0.6; sfxEls[s.id] = a; } }

    function stopAllAudio() {
      if (bgmEl) bgmEl.pause();
      for (const a of Object.values(voEls)) a.pause();
      for (const a of Object.values(sfxEls)) a.pause();
    }
    function getActiveVoice(nowT) {
      return voList.find(v => nowT >= v.start && nowT < v.start + (v.duration || 3.0) + 0.12) || null;
    }
    function getVoiceLevel(v, nowT) {
      if (!v || nowT < v.start || nowT > v.start + (v.duration || 3.0)) return 0;
      if (Array.isArray(v.env) && v.env.length > 0) {
        const idx = Math.min(v.env.length - 1, Math.max(0, Math.floor((nowT - v.start) * (v.envelope_fps || 24))));
        return v.env[idx] ?? 0;
      }
      if (Array.isArray(v.envelope) && v.envelope.length > 0) {
        const idx = Math.floor((nowT - v.start) * (v.envelope_fps || 15));
        if (idx >= 0 && idx < v.envelope.length) return Math.min(1, v.envelope[idx] / 9);
      }
      return 0.45 + 0.45 * Math.abs(Math.sin((nowT - v.start) * 10.5));
    }
    function syncAudio(nowT, force = false) {
      if (muted || !playing) return;
      const activeV = getActiveVoice(nowT);
      if (bgmEl) {
        bgmEl.volume = activeV ? (AUDIO.bgm.duck_to ?? 0.16) : (AUDIO.bgm.volume ?? 0.30);
        if (bgmEl.paused) { bgmEl.currentTime = Math.min(nowT, Math.max(0, (bgmEl.duration || 60) - 0.4)); bgmEl.play().catch(()=>{}); }
        else if (force || Math.abs(bgmEl.currentTime - nowT) > 0.45) bgmEl.currentTime = nowT;
      }
      for (const s of sfxList) {
        const el = sfxEls[s.id];
        if (el && nowT >= s.start && nowT < s.start + 0.35 && !sfxFired.has(s.id)) {
          sfxFired.add(s.id); el.currentTime = 0; el.play().catch(()=>{});
        }
      }
      for (const v of voList) {
        const el = voEls[v.id];
        if (!el) continue;
        if (nowT >= v.start && nowT < v.start + (v.duration || 3.0)) {
          const target = nowT - v.start;
          if (el.paused) { el.currentTime = target; el.play().catch(()=>{}); }
          else if (force || Math.abs(el.currentTime - target) > 0.35) el.currentTime = target;
        } else if (!el.paused) el.pause();
      }
    }

    function renderAtmosphere(kind, nowT) {
      if (!kind || kind === "none") return "";
      let out = "";
      if (kind === "snow") {
        for (let i = 0; i < 28; i++) {
          const x = ((i * 173 + nowT * (18 + (i % 4) * 8) + Math.sin(nowT * 1.4 + i) * 20) % 1320) - 20;
          const y = ((i * 97 + nowT * (38 + (i % 5) * 9)) % 740) - 10;
          out += \`<circle cx="\${x.toFixed(1)}" cy="\${y.toFixed(1)}" r="\${(1.8 + (i % 3) * 1.3).toFixed(1)}" fill="#fff" opacity="\${(0.32 + (i % 4) * 0.14).toFixed(2)}"/>\`;
        }
      } else if (kind === "petals") {
        for (let i = 0; i < 14; i++) {
          const x = ((i * 191 + nowT * 24 + Math.sin(nowT * 1.8 + i) * 32) % 1320) - 20;
          const y = ((i * 113 + nowT * (34 + (i % 3) * 12)) % 740) - 10;
          out += \`<ellipse cx="\${x.toFixed(1)}" cy="\${y.toFixed(1)}" rx="7.5" ry="3.8" fill="#ffd1dc" opacity="0.72" transform="rotate(\${((nowT*85+i*42)%360).toFixed(0)} \${x.toFixed(1)} \${y.toFixed(1)})"/>\`;
        }
      } else if (kind === "fireflies") {
        for (let i = 0; i < 10; i++) {
          const x = 140 + ((i * 127) % 1020) + Math.sin(nowT * 1.4 + i) * 22;
          const y = 210 + ((i * 83) % 300) + Math.cos(nowT * 1.2 + i) * 14;
          const op = (0.35 + 0.55 * Math.abs(Math.sin(nowT * 2.2 + i))).toFixed(2);
          out += \`<circle cx="\${x.toFixed(1)}" cy="\${y.toFixed(1)}" r="3.6" fill="#fff3b0" opacity="\${op}"/>\`;
        }
      }
      return out;
    }

    // Cache DOM references ONCE (zero stage innerHTML churn -> buttery 60fps transitions!)
    const layers = SHOTS.map(s => ({
      shot: s,
      layer: document.getElementById("layer-" + s.id),
      cam: document.getElementById("cam-" + s.id),
      actors: document.getElementById("actors-" + s.id),
      fx: document.getElementById("fx-" + s.id),
    }));
    const subEl = document.getElementById("subtitle-layer");

    function renderDeclarativeActors(shot, localT, dur, activeV) {
      if (!Array.isArray(shot.actors) || shot.actors.length === 0) return "";
      const p = clamp01(localT / Math.max(0.05, dur));
      return shot.actors.map(a => {
        const spec = a.spec || CAST[a.cast_id];
        if (!spec) return "";
        const ax = a.toX !== undefined ? lerp(a.x, a.toX, easeOutQuart(p)) : a.x;
        const ay = a.toY !== undefined ? lerp(a.y, a.toY, easeOutQuart(p)) : a.y;
        const sp = activeV && activeV.speaker_cast_id === a.cast_id ? getVoiceLevel(activeV, t) : (a.speechLevel ?? 0);
        return renderHighCraftActorSvg({
          x: ax, y: ay, scale: a.scale || 1, view: a.view || "three_quarter",
          facing: a.facing ?? 1, action: a.action || a.pose || "idle", t, speechLevel: sp, expr: a.expr || "neutral", spec,
        });
      }).join("");
    }

    function render() {
      const idx = Math.max(0, SHOTS.findIndex(s => t >= s.start && t < s.end));
      const cur = SHOTS[idx] || SHOTS[SHOTS.length - 1];
      const d = cur.dissolve_in || 0.28;
      const lt = t - cur.start;
      const inDissolve = idx > 0 && lt < d;
      const activeV = getActiveVoice(t);

      for (let i = 0; i < layers.length; i++) {
        const item = layers[i];
        const dur = item.shot.end - item.shot.start;
        if (i === idx) {
          item.layer.style.display = "inline";
          item.layer.style.opacity = inDissolve ? clamp01(lt / d).toFixed(3) : "1";
          item.cam.setAttribute("transform", evaluateSnappyCamera(item.shot.cam || "", lt, dur).svgTransform);
          if (item.shot.actors?.length) item.actors.innerHTML = renderDeclarativeActors(item.shot, lt, dur, activeV);
          if (item.shot.atmosphere) item.fx.innerHTML = renderAtmosphere(item.shot.atmosphere, t);
        } else if (inDissolve && i === idx - 1) {
          item.layer.style.display = "inline";
          item.layer.style.opacity = "1";
          item.cam.setAttribute("transform", evaluateSnappyCamera(item.shot.cam || "", dur, dur).svgTransform);
        } else if (item.layer.style.display !== "none") {
          item.layer.style.display = "none";
          item.layer.style.opacity = "0";
        }
      }
      const subText = activeV?.line || cur.subtitle || "";
      subEl.innerHTML = subText
        ? \`<text x="642" y="668" text-anchor="middle" fill="#000" opacity="0.72" font-size="25" font-weight="600">\${subText}</text><text x="640" y="666" text-anchor="middle" fill="#fff" font-size="25" font-weight="600">\${subText}</text>\`
        : "";
      document.getElementById("scrub").value = t.toFixed(2);
      document.getElementById("tlabel").textContent = \`\${t.toFixed(1).padStart(4,"0")} / \${TOTAL.toFixed(1)}s\`;
    }
    document.getElementById("play").onclick = (e) => {
      playing = !playing;
      e.target.textContent = playing ? "⏸ 暂停" : "▶ 播放";
      if (playing) syncAudio(t, true); else stopAllAudio();
    };
    document.getElementById("mute").onclick = (e) => {
      muted = !muted;
      e.target.textContent = muted ? "🔇 静音" : "🔊 声音开";
      if (muted) stopAllAudio(); else if (playing) syncAudio(t, true);
    };
    document.getElementById("scrub").oninput = (e) => { t = Number(e.target.value); sfxFired.clear(); render(); if (playing) syncAudio(t, true); };
    window.__setStudioTime = (v) => { playing = false; stopAllAudio(); t = Number(v); render(); };
    render();
    let last = performance.now();
    (function loop(now){ requestAnimationFrame(loop); const dt = Math.min(0.05,(now-last)/1000); last = now; if(playing){ t += dt; if(t >= TOTAL){ t = TOTAL; playing = false; stopAllAudio(); } else syncAudio(t, false); render(); } })(last);
  </script>
</body>
</html>`;
  const targetHtml = path.resolve(outHtmlPath || path.join(abs, `${plan.project || "film"}_cinema.html`));
  fs.writeFileSync(targetHtml, html, "utf8");
  return targetHtml;
}

function cmdCheck(prodDir) {
  const abs = path.resolve(prodDir);
  if (!fs.existsSync(abs)) { console.error(`Directory not found: ${abs}`); process.exit(1); }
  const results = [];
  const bibleFile = path.join(abs, "00-creative-bible.json");
  if (fs.existsSync(bibleFile)) {
    results.push(loadAndGateCreativeBible(abs));
  }
  const scenesDir = path.join(abs, "03-scenes");
  if (fs.existsSync(scenesDir)) {
    for (const f of fs.readdirSync(scenesDir).filter((x) => x.endsWith(".json")).sort()) {
      results.push(gateSceneScript(JSON.parse(fs.readFileSync(path.join(scenesDir, f), "utf8"))));
    }
  }
  const planFile = path.join(abs, "04-director-plan.json");
  if (fs.existsSync(planFile)) {
    const plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
    results.push(gateDirectorPlan(plan));

    const shotListFile = path.join(abs, "01.5-shot-list.json");
    if (fs.existsSync(shotListFile)) {
      const shotList = JSON.parse(fs.readFileSync(shotListFile, "utf8"));
      results.push(gateShotListCoverage(shotList, plan));
    }

    const spineFile = path.join(abs, "01-audio-spine.json");
    if (fs.existsSync(spineFile)) {
      const spine = JSON.parse(fs.readFileSync(spineFile, "utf8"));
      const stagesDir = path.join(abs, "stages");
      const availPlates = fs.existsSync(stagesDir)
        ? fs.readdirSync(stagesDir).filter((x) => x.endsWith(".svg")).map((x) => path.basename(x, ".svg"))
        : [];
      results.push(gateDualTrackFidelity(spine, plan, availPlates));
    }

    // Audio file existence gate (resolved relative to `<prodDir>/previews/` where HTML5 player lives)
    const audioViolations = [];
    const previewBase = path.join(abs, "previews");
    const checkAudioSrc = (label, src) => {
      if (!src || /^https?:|^data:/i.test(src)) return;
      const resolved = path.resolve(previewBase, src);
      const check = validateSoundscapeAsset(resolved, fs);
      if (!check.valid) {
        if (check.reason === "banned_synthetic_oscillator_sfx") {
          audioViolations.push(`Banned synthetic oscillator SFX for ${label}: '${src}' — use real recorded CC0 Foley or leave sfx empty.`);
        } else if (check.reason === "missing_file") {
          audioViolations.push(`Missing audio file for ${label}: '${src}' (resolved: ${resolved}).`);
        } else {
          audioViolations.push(`Corrupted/empty audio file for ${label}: '${src}'.`);
        }
      }
    };
    if (plan.audio_tracks?.bgm?.src) checkAudioSrc("bgm", plan.audio_tracks.bgm.src);
    for (const s of plan.audio_tracks?.sfx || []) checkAudioSrc(`sfx:${s.id}`, s.src);
    for (const v of plan.audio_tracks?.voices || []) checkAudioSrc(`voice:${v.id}`, v.src);
    if (plan.audio_tracks) {
      results.push({
        passed: audioViolations.length === 0,
        gate: `L4-AUDIO-PATHS:${plan.project || "unknown"}`,
        violations: audioViolations,
        metrics: { checked: (plan.audio_tracks.bgm ? 1 : 0) + (plan.audio_tracks.sfx?.length || 0) + (plan.audio_tracks.voices?.length || 0) },
      });
    }
    results.push(runFactCheckOnDir(abs));
    results.push(runSpatialAlignmentGate(abs, plan));
  }

  const assetsDir = path.join(abs, "assets");
  if (fs.existsSync(assetsDir)) {
    for (const f of fs.readdirSync(assetsDir).filter((x) => /\.(svg|mjs|tsx)$/.test(x)).sort()) {
      const code = fs.readFileSync(path.join(assetsDir, f), "utf8");
      const kind = f.includes("char") ? "character" : f.includes("stage") ? "stage" : "prop_ecu";
      results.push(gateVectorAssetSvg(code, kind, f));
    }
  }
  if (results.length === 0) { console.error("No gate artifacts found."); process.exit(1); }

  let failed = 0;
  for (const r of results) {
    if (r.passed) console.log(`  [PASS] ${r.gate}`, JSON.stringify(r.metrics));
    else {
      failed++;
      console.log(`  [FAIL] ${r.gate}`, JSON.stringify(r.metrics));
      for (const v of r.violations) console.log(`         - ${v}`);
    }
  }
  console.log(`\n[CINEVEC-STUDIO CHECK] ${results.length - failed}/${results.length} hard gates passed.`);
  process.exit(failed > 0 ? 1 : 0);
}

function cmdStatus(prodDir) {
  const stPath = path.join(path.resolve(prodDir), "PROJECT_STATE.json");
  if (!fs.existsSync(stPath)) { console.error(`PROJECT_STATE.json not found in ${prodDir}`); process.exit(1); }
  const st = JSON.parse(fs.readFileSync(stPath, "utf8"));
  console.log(`Project: ${st.title} (${st.project})`);
  for (const [k, v] of Object.entries(st.stages || {})) {
    console.log(`  - ${k}: ${typeof v === "string" ? v : `${v.status} (approved=${Boolean(v.director_approved)})`}`);
  }
}

async function cmdProduce(storyFile) {
  const slug = path.basename(storyFile, path.extname(storyFile));
  const outDir = path.resolve(flags.out || path.join(process.cwd(), "productions", slug));
  const maxEpisodes = Number(flags.episodes || 1);
  const storyText = fs.readFileSync(path.resolve(storyFile), "utf8");
  for (const sub of ["03-scenes", "assets", "shots", "stills"]) fs.mkdirSync(path.join(outDir, sub), { recursive: true });

  const st = loadOrInitState(outDir, slug, slug);
  console.log(`[CINEVEC-STUDIO] Source: ${storyFile} (${storyText.length} chars) -> ${outDir}`);
  if (flags["dry-run"]) {
    console.log("[DRY-RUN] Verified layout & checkpoint state. Set CINEVEC_API_KEY + CINEVEC_API_BASE + CINEVEC_MODEL to execute all 6 phases.");
    return;
  }

  // Phase 1: Fresh Showrunner
  const outlinePath = path.join(outDir, "01-outline.json");
  let outline;
  if (st.stages.phase_1_showrunner === "DONE" && fs.existsSync(outlinePath)) {
    outline = JSON.parse(fs.readFileSync(outlinePath, "utf8"));
    console.log("  [RESUME] Phase 1 Showrunner already complete.");
  } else {
    console.log("\n=== Phase 1: Showrunner (Fresh Context) ===");
    outline = await callFreshLLM({
      system: "You are a Film Showrunner. Return strict JSON: { title, theme, palette: string[], scenes: [{ scene_id, title, setting, goal }], assets: [{ id, kind: 'character'|'stage'|'prop_ecu', description }] }.",
      user: `Adapt up to ${maxEpisodes} episode(s) (3-4 scenes) from this source:\n\n${storyText.slice(0, 24000)}`,
    });
    fs.writeFileSync(outlinePath, JSON.stringify(outline, null, 2));
    st.title = outline.title || slug;
    st.stages.phase_1_showrunner = "DONE";
    saveState(outDir, st);
  }

  // Phase 2: Parallel Micro-Tasked Scene Writers + gateSceneScript
  console.log("\n=== Phase 2: Parallel Scene Writers (Hard-Gated) ===");
  const scenes = await Promise.all(
    (outline.scenes || []).map(async (sc) => {
      const fp = path.join(outDir, "03-scenes", `${sc.scene_id}.json`);
      if (fs.existsSync(fp)) return JSON.parse(fs.readFileSync(fp, "utf8"));
      const written = await runWithGate({
        label: `Scene ${sc.scene_id}`,
        system: "You are a Screenwriter. Return strict JSON SceneScriptSpec (scene_id, title, scene_goal, conflict, turn, beats[] with >=4 beats including B-Roll and close-up reaction).",
        user: `Write rich scene ${sc.scene_id} ("${sc.title}", setting: ${sc.setting}, goal: ${sc.goal}) for "${outline.title}".`,
        gateFn: gateSceneScript,
      });
      fs.writeFileSync(fp, JSON.stringify(written, null, 2));
      return written;
    })
  );
  st.stages.phase_2_scenes = "DONE";
  saveState(outDir, st);

  // Phase 3: Parallel Art Dept Asset Factory + gateVectorAssetSvg
  console.log("\n=== Phase 3: Art Dept Bespoke Vector Assets (Hard-Gated) ===");
  for (const a of outline.assets || []) {
    const fp = path.join(outDir, "assets", `${a.id}.svg`);
    if (fs.existsSync(fp)) continue;
    const svgCode = await runWithGate({
      label: `Asset ${a.id}`,
      system: "You are a Pure-Vector Concept Artist. Return raw SVG markup (viewBox='0 0 1280 720', rich <path> geometry, soft <radialGradient>/<linearGradient> lighting, NO hard solid-opacity glow circles, NO markdown fences).",
      user: `Craft bespoke flat-vector asset '${a.id}' (${a.kind}): ${a.description}. Palette: ${JSON.stringify(outline.palette || [])}.`,
      gateFn: (code) => gateVectorAssetSvg(code, a.kind || "prop_ecu", a.id),
      jsonMode: false,
    });
    fs.writeFileSync(fp, svgCode, "utf8");
    st.completed_assets.push(a.id);
    saveState(outDir, st);
  }
  st.stages.phase_3_assets = "DONE";
  saveState(outDir, st);

  // Phase 4: Director Montage Plan + gateDirectorPlan
  console.log("\n=== Phase 4: Director Montage Plan (Hard-Gated) ===");
  const planPath = path.join(outDir, "04-director-plan.json");
  let plan;
  if (fs.existsSync(planPath)) {
    plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  } else {
    plan = await runWithGate({
      label: "DirectorPlan",
      system: "You are an Animation Director. Return strict JSON DirectorPlanSpec with full_bleed:true, corner_badges:false, subtitle_style:'borderless_shadow', >=20% EWS/BROLL shots, >=30% ECU/CU/MCU/OTS shots, varied camera moves, zero consecutive duplicate size+cam.",
      user: `Direct a cinematic montage for "${outline.title}" scenes:\n${JSON.stringify(scenes)}`,
      gateFn: gateDirectorPlan,
    });
    fs.writeFileSync(planPath, JSON.stringify(plan, null, 2));
  }
  st.stages.phase_4_director = "DONE";
  saveState(outDir, st);

  // Phase 5: Micro-Tasked Per-Shot Authoring (1 call = 1 shot) + Independent VLM Critic!
  console.log("\n=== Phase 5: Per-Shot Authoring + Independent VLM Critic ===");
  const criticModel = resolveRoleModel("visual_critic", { platform: "openai" }).model;
  for (const s of plan.shots || []) {
    const svgFp = path.join(outDir, "shots", `${s.id}.svg`);
    const pngFp = path.join(outDir, "stills", `${s.id}.png`);
    if (st.completed_shots.includes(s.id) && fs.existsSync(svgFp)) continue;

    let criticFeedback = "";
    for (let round = 1; round <= 3; round++) {
      const shotSvg = await runWithGate({
        label: `Shot ${s.id} SVG (round ${round})`,
        system: "You are a 2D Vector Cinematographer. Return raw inner SVG layers for a 1280x720 frame (rich <path> silhouettes, soft radial gradients, zero corner HUD, zero black letterbox bars, NO markdown fences).",
        user: `Author shot ${s.id} (${s.size}, ${s.type}, cam=${s.cam}, scene=${s.scene}) for "${outline.title}".${criticFeedback ? `\nFix VLM Critic issues:\n${criticFeedback}` : ""}`,
        gateFn: (code) => gateVectorAssetSvg(code, "stage", s.id),
        jsonMode: false,
      });
      fs.writeFileSync(svgFp, shotSvg, "utf8");

      const captured = await renderSvgStillPng(shotSvg, pngFp);
      if (!captured) break;
      const b64 = fs.readFileSync(pngFp).toString("base64");
      const rubric = await callFreshLLM({
        model: criticModel,
        system: "You are a strict Animation Director VLM Critic. Inspect the rendered 1280x720 still and return strict JSON: { composition: 1-10, art_detail: 1-10, motion: 1-10, camera: 1-10, style_cohesion: 1-10, issues: string[] }.",
        user: `Audit shot ${s.id} (${s.size} / ${s.cam}). Reject crude placeholder shapes, hard glow circles, clipped feet, or corner HUD.`,
        imageBase64: b64,
        jsonMode: true,
      });
      const check = gateVisualCriticScore(rubric, 8);
      if (check.passed) {
        console.log(`  [VLM PASS] ${s.id}`, JSON.stringify(check.metrics));
        break;
      }
      criticFeedback = [...check.violations, ...(rubric.issues || [])].map((x) => `- ${x}`).join("\n");
      console.warn(`  [VLM REJECT] ${s.id} round ${round}:\n${criticFeedback}`);
    }
    st.completed_shots.push(s.id);
    saveState(outDir, st);
  }
  st.stages.phase_5_shots_and_critic = "DONE";
  saveState(outDir, st);

  // Phase 6: Deterministic Non-AI Assembly
  console.log("\n=== Phase 6: Deterministic HTML5 Cinema Assembly ===");
  const finalHtml = assembleCinemaHtml(outDir);
  st.stages.phase_6_assembly = "DONE";
  saveState(outDir, st);
  console.log(`\n[CINEVEC-STUDIO DONE] Playable film assembled -> ${finalHtml}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isMain) {
  if (cmd === "models") {
    console.log(JSON.stringify(describeModelRoutingTable(), null, 2));
  } else if (cmd === "init-bible" && target) {
    const abs = path.resolve(target);
    fs.mkdirSync(abs, { recursive: true });
    const outPath = path.join(abs, "00-creative-bible.json");
    if (fs.existsSync(outPath) && !flags.force) {
      console.log(`[CINEVEC-STUDIO INIT-BIBLE] Already exists: ${outPath} (use --force to overwrite)`);
    } else {
      const tpl = createCreativeBibleTemplate({
        slug: path.basename(abs),
        title: flags.title || path.basename(abs),
        artQuality: flags["art-quality"] || "high",
      });
      fs.writeFileSync(outPath, JSON.stringify(tpl, null, 2), "utf8");
      console.log(`[CINEVEC-STUDIO INIT-BIBLE] Created 11-pillar L0 Creative Bible -> ${outPath}`);
    }
  } else if (cmd === "check-bible" && target) {
    const res = loadAndGateCreativeBible(target, { requireApproval: Boolean(flags["require-approval"]) });
    console.log(JSON.stringify(res, null, 2));
    if (!res.passed) process.exit(1);
  } else if (cmd === "approve-bible" && target) {
    const { biblePath, approval } = approveCreativeBible(target, {
      reject: Boolean(flags.reject),
      note: flags.note || "",
    });
    console.log(`[CINEVEC-STUDIO APPROVE-BIBLE] ${approval.status} -> ${biblePath}`);
  } else if (cmd === "recipes") {
    console.log(JSON.stringify({ narrative: SHOT_RECIPES, cinematic_shotcraft: SHOTCRAFT_RECIPES }, null, 2));
  } else if (cmd === "breakdown" && target) {
    const { outPath, breakdown } = runBreakdownOnDir(target, { fountain: flags.fountain });
    console.log(`[CINEVEC-STUDIO BREAKDOWN] ${breakdown.summary.reuseCount} REUSE / ${breakdown.summary.deltaP0Count} DELTA_P0 / ${breakdown.summary.deltaP1Count} DELTA_P1 (reuse ${breakdown.summary.reusePct}%) -> ${outPath}`);
    for (const e of breakdown.entities) {
      const tag = e.status === "REUSE" ? "[REUSE]   " : (e.status === "DELTA_P0" ? "[DELTA_P0]" : "[DELTA_P1]");
      const fb = e.fallback ? ` (fallback: ${e.fallback})` : "";
      console.log(`  ${tag} ${e.key.padEnd(36)} shots=${e.used_by_shots.join(",")}${fb}`);
    }
  } else if (cmd === "compile" && target) {
    const irPath = path.resolve(target);
    const ir = JSON.parse(fs.readFileSync(irPath, "utf8"));
    const plan = compileStoryIrToDirectorPlan(ir, flags.scene ? { sceneId: flags.scene } : {});
    const check = gateDirectorPlan(plan);
    const outPath = flags.out ? path.resolve(flags.out) : path.join(path.dirname(irPath), "04-director-plan.json");
    fs.writeFileSync(outPath, JSON.stringify(plan, null, 2), "utf8");
    console.log(`[CINEVEC-STUDIO COMPILE] Compiled ${plan.shots.length} shots (${plan.compiled_scope}) -> ${outPath}`);
    console.log(`[CINEVEC-STUDIO COMPILE] Gate check: ${check.passed ? "PASS" : "FAIL"}`, JSON.stringify(check.metrics));
    if (!check.passed) {
      console.error(check.violations.join("\n"));
      process.exit(1);
    }
  } else if (cmd === "audio" && target) {
    const res = syncStoryIrAudio(target, { dryRun: Boolean(flags["dry-run"]), sceneId: flags.scene || "" });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === "audit" && target) {
    const res = auditProductionContinuity(target);
    console.log(JSON.stringify(res, null, 2));
    if (!res.passed) process.exit(1);
  } else if (cmd === "contact-sheet" && target) {
    const out = buildContactSheetHtml(target, flags.out, loadInlineHighCraftRuntime());
    console.log(`[CINEVEC-STUDIO CONTACT-SHEET] Built -> ${out}`);
  } else if (cmd === "bundle-series" && target) {
    const rootDir = path.resolve(target);
    const actList = flags.acts
      ? String(flags.acts).split(",").map((s) => s.trim()).filter(Boolean)
      : fs.readdirSync(rootDir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && fs.existsSync(path.join(rootDir, d.name, "src", "director-entry.tsx")))
          .map((d) => d.name)
          .sort();
    if (actList.length === 0) {
      console.error(`[CINEVEC-STUDIO BUNDLE-SERIES] No child acts with src/director-entry.tsx found in ${rootDir}`);
      process.exit(1);
    }
    fs.mkdirSync(path.join(rootDir, "src"), { recursive: true });
    fs.mkdirSync(path.join(rootDir, "previews", "media"), { recursive: true });
    let totalFrames = 0;
    const eps = [];
    actList.forEach((dirName, idx) => {
      const actDir = path.join(rootDir, dirName);
      const mediaSrc = path.join(actDir, "previews", "media");
      const mediaDst = path.join(rootDir, "previews", "media", dirName);
      if (fs.existsSync(mediaSrc)) {
        fs.mkdirSync(mediaDst, { recursive: true });
        for (const f of fs.readdirSync(mediaSrc)) {
          fs.copyFileSync(path.join(mediaSrc, f), path.join(mediaDst, f));
        }
      }
      const bankSrc = path.join(actDir, "previews", "vector-asset-bank.json");
      if (fs.existsSync(bankSrc)) {
        fs.mkdirSync(mediaDst, { recursive: true });
        fs.copyFileSync(bankSrc, path.join(mediaDst, "vector-asset-bank.json"));
      }
      const planFp = path.join(actDir, "04-director-plan.json");
      const planMeta = fs.existsSync(planFp) ? JSON.parse(fs.readFileSync(planFp, "utf8")) : {};
      let src = fs.readFileSync(path.join(actDir, "src", "director-entry.tsx"), "utf8");
      const m = src.match(/frames:\s*(\d+)/);
      const frames = m ? Number(m[1]) : 0;
      totalFrames += frames;
      const compName = `SeriesEp${idx + 1}Film`;
      src = src.replaceAll('"/media/', `"/media/${dirName}/`).replaceAll('"/vector-asset-bank.json"', `"/media/${dirName}/vector-asset-bank.json"`);
      src = src.replace(/import\s+\{\s*mountDirectorShell\s*\}\s+from\s+["']@cinevec\/engine\/director-shell["'];?\r?\n?/, "");
      src = src.replace(/mountDirectorShell\([\s\S]*?\);\s*$/, `export { StudioFilm as ${compName} };\nexport const ${compName}Frames = ${frames};\n`);
      fs.writeFileSync(path.join(rootDir, "src", `${compName}.tsx`), src, "utf8");
      const rawTitle = String(planMeta.title || dirName);
      const shortLabel = rawTitle.includes("·") ? rawTitle.split("·").pop().replace(/[（(].*$/, "").trim() : dirName;
      eps.push({
        id: dirName.replace(/[^a-zA-Z0-9-]/g, "-"),
        label: shortLabel || `第${idx + 1}部分`,
        subtitle: rawTitle,
        compName,
        frames,
      });
    });
    const projectTitle = flags.title || path.basename(rootDir);
    const entryCode = `import React from "react";
import { Series } from "remotion";
import { mountDirectorShell } from "@cinevec/engine/director-shell";
${eps.map((e) => `import { ${e.compName}, ${e.compName}Frames } from "./${e.compName}";`).join("\n")}

const FullFilm: React.FC = () => (
  <Series>
${eps.map((e) => `    <Series.Sequence durationInFrames={${e.compName}Frames}><${e.compName} /></Series.Sequence>`).join("\n")}
  </Series>
);

mountDirectorShell({
  projectTitle: ${JSON.stringify(projectTitle)},
  episodes: [
    { id: "full", label: "全片连播", subtitle: ${JSON.stringify(eps.map((e) => e.label).join(" → "))}, frames: ${totalFrames}, fps: 24, width: 1280, height: 720, component: FullFilm },
${eps.map((e) => `    { id: ${JSON.stringify(e.id)}, label: ${JSON.stringify(e.label)}, subtitle: ${JSON.stringify(e.subtitle)}, frames: ${e.compName}Frames, fps: 24, width: 1280, height: 720, component: ${e.compName} },`).join("\n")}
  ],
});
`;
    const outEntry = path.join(rootDir, "src", "director-entry.tsx");
    fs.writeFileSync(outEntry, entryCode, "utf8");
    console.log(`[CINEVEC-STUDIO BUNDLE-SERIES] Bundled ${eps.length} acts (${(totalFrames / 24).toFixed(1)}s) -> ${outEntry}`);
  } else if (cmd === "series-init" && target) {
    const res = initSeriesProject(target, { title: flags.title, slug: flags.slug, episodes: flags.episodes });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === "series-sync" && target) {
    if (!flags.ep) throw new Error("Missing --ep <episodeId>");
    const res = syncEpisodeWithFlywheel(target, flags.ep);
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === "series-promote" && target) {
    if (!flags.ep) throw new Error("Missing --ep <episodeId>");
    const res = promoteEpisodeAssetsToShared(target, flags.ep, { force: Boolean(flags.force), overwrite: Boolean(flags.overwrite) });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === "series-dashboard" && target) {
    const out = buildSeriesDashboardHtml(target, flags.out, loadInlineHighCraftRuntime());
    console.log(`[CINEVEC-STUDIO SERIES-DASHBOARD] Built -> ${out}`);
    if (flags.serve) {
      const port = Number(flags.port || 7890);
      const html = fs.readFileSync(out, "utf8");
      http.createServer((_, res) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(html); })
        .listen(port, "127.0.0.1", () => console.log(`[CINEVEC-STUDIO SERIES-DASHBOARD] Serving at http://127.0.0.1:${port}/`));
    }
  } else if (cmd === "lock-spine" && target) {
    const res = buildLockedAudioSpine(target, {
      fountainPath: flags.fountain,
      castConfigPath: flags.config,
      dryRun: Boolean(flags["dry-run"]),
      tts: flags.tts || "edge",
      maxSubtitleChars: flags["max-chars"] ? Number(flags["max-chars"]) : 26,
    });
    console.log(`[CINEVEC-STUDIO LOCK-SPINE] Locked ${res.spine.cue_count} verbatim cues (${res.spine.total_spoken_sec}s, hash=${res.spine.verbatim_hash}) -> ${res.spinePath}`);
  } else if (cmd === "compile-visual" && target) {
    const abs = path.resolve(target);
    const spine = JSON.parse(fs.readFileSync(path.join(abs, "01-audio-spine.json"), "utf8"));
    const visual = JSON.parse(fs.readFileSync(path.join(abs, "02-visual-choreography.json"), "utf8"));
    const cfgPath = path.join(abs, "cast-stages.json");
    const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : {};
    const plan = compileVisualChoreographyToDirectorPlan(spine, visual, cfg);
    const outPath = flags.out ? path.resolve(flags.out) : path.join(abs, "04-director-plan.json");
    fs.writeFileSync(outPath, JSON.stringify(plan, null, 2), "utf8");
    const stagesDir = path.join(abs, "stages");
    const availPlates = fs.existsSync(stagesDir) ? fs.readdirSync(stagesDir).filter((x) => x.endsWith(".svg")) : [];
    const check1 = gateDirectorPlan(plan);
    const check2 = gateDualTrackFidelity(spine, plan, availPlates);
    console.log(`[CINEVEC-STUDIO COMPILE-VISUAL] Compiled ${plan.shots.length} shots (${plan.total_duration_sec}s) -> ${outPath}`);
    console.log(`  Director Gate: ${check1.passed ? "PASS" : "FAIL"}`, JSON.stringify(check1.metrics));
    console.log(`  DualTrack Gate: ${check2.passed ? "PASS" : "FAIL"}`, JSON.stringify(check2.metrics));
    if (!check1.passed || !check2.passed) {
      console.error([...check1.violations, ...check2.violations].map((v) => `  - ${v}`).join("\n"));
      process.exit(1);
    }
  } else if (cmd === "fountain-to-ir" && target) {
    const fountainPath = path.resolve(target);
    const dir = path.dirname(fountainPath);
    const fountainText = fs.readFileSync(fountainPath, "utf8");
    const cfgPath = flags.config ? path.resolve(flags.config) : path.join(dir, "cast-stages.json");
    const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : {};
    const ir = fountainToStoryIr(fountainText, { ...cfg, sourceName: path.basename(fountainPath) });
    const outPath = flags.out ? path.resolve(flags.out) : path.join(dir, "story-ir.json");
    fs.writeFileSync(outPath, JSON.stringify(ir, null, 2), "utf8");
    const totalBeats = ir.scenes.reduce((acc, s) => acc + (s.beats?.length || 0), 0);
    console.log(`[CINEVEC-STUDIO FOUNTAIN-TO-IR] Generated ${ir.scenes.length} scenes / ${totalBeats} short-subtitle beats -> ${outPath}`);
  } else if (cmd === "script-check" && target) {
    const fountainPath = path.resolve(target);
    const atomsPath = flags.atoms ? path.resolve(flags.atoms) : path.join(path.dirname(fountainPath), "00-source-atoms.json");
    const fountainText = fs.readFileSync(fountainPath, "utf8");
    const atomsSpec = JSON.parse(fs.readFileSync(atomsPath, "utf8"));
    const res = validateFountainCoverage(fountainText, atomsSpec);
    console.log(`[CINEVEC-STUDIO SCRIPT-CHECK] ${res.passed ? "PASS" : "FAIL"}`, JSON.stringify(res.metrics));
    if (!res.passed) {
      console.error(res.violations.map((v) => `  - ${v}`).join("\n"));
      process.exit(1);
    }
  } else if (cmd === "import-bvh" && target) {
    const bvhPath = path.resolve(target);
    const clip = retargetBvhTo2DClip(fs.readFileSync(bvhPath, "utf8"), {
      name: flags.name || path.basename(bvhPath, path.extname(bvhPath)),
      loop: flags.once ? false : true,
    });
    const outPath = flags.out ? path.resolve(flags.out) : bvhPath.replace(/\.bvh$/i, ".clip.json");
    fs.writeFileSync(outPath, JSON.stringify(clip, null, 2), "utf8");
    console.log(`[CINEVEC-STUDIO IMPORT-BVH] Retargeted ${clip.keyframes.length} frames (${clip.duration}s, footLocked=${clip.footLocked}) -> ${outPath}`);
  } else if (cmd === "approve" && target) {
    const { path: fp, record } = writeAssetApproval(target, {
      status: flags.reject ? "REJECTED" : "APPROVED",
      global_note: flags.note || "",
    });
    console.log(`[CINEVEC-STUDIO APPROVE] ${record.status} -> ${fp}`);
  } else if (cmd === "trace-art" && target) {
    const outSvg = flags.out ? path.resolve(flags.out) : path.resolve(target).replace(/\.[a-z0-9]+$/i, ".svg");
    const res = tracePngToPureVectorSvg(target, outSvg, {
      kind: flags.kind || "stage",
      profile: flags.profile || "lean",
      preserveAccents: Boolean(flags["preserve-accents"]),
      id: flags.id,
      colors: flags.colors ? Number(flags.colors) : undefined,
      maxDim: flags["max-dim"] ? Number(flags["max-dim"]) : undefined,
      simplify: flags.simplify ? Number(flags.simplify) : undefined,
      minArea: flags["min-area"] ? Number(flags["min-area"]) : undefined,
      tolerance: flags.tolerance ? Number(flags.tolerance) : undefined,
      targetHeight: flags["target-height"] ? Number(flags["target-height"]) : undefined,
      canvasCover: flags["canvas-cover"],
    });
    console.log(`[CINEVEC-STUDIO TRACE-ART] ${res.symbolId}: ${res.regionCount} Bezier color regions (${res.svgKB} KB) -> ${res.outSvgPath}`);
  } else if (cmd === "trace-sheet" && target) {
    let manifestOpts = {};
    if (flags.manifest) {
      manifestOpts = JSON.parse(fs.readFileSync(path.resolve(flags.manifest), "utf8"));
    }
    const res = traceGridSheetToSvgs(target, {
      ...manifestOpts,
      profile: flags.profile || manifestOpts.profile || "lean",
      cols: flags.cols ? Number(flags.cols) : (manifestOpts.cols || 2),
      rows: flags.rows ? Number(flags.rows) : (manifestOpts.rows || 2),
      kind: flags.kind || manifestOpts.kind || "hero",
      outDir: flags["out-dir"] ? path.resolve(flags["out-dir"]) : (manifestOpts.outDir ? path.resolve(manifestOpts.outDir) : undefined),
      baseId: flags.id || manifestOpts.baseId,
    });
    console.log(`[CINEVEC-STUDIO TRACE-SHEET] Sliced ${res.panelCount} panels (${res.cols}x${res.rows}, total ${res.totalKB} KB) from 1 cloud image -> ${res.results.map((r) => `${r.symbolId}(${r.svgKB}KB)`).join(", ")}`);
  } else if (cmd === "visual-sheet" && target) {
    const res = buildVisualContactSheet(target, {
      cols: flags.cols ? Number(flags.cols) : 5,
      maxShots: flags["max-shots"] ? Number(flags["max-shots"]) : undefined,
      outPngPath: flags.out,
    });
    console.log(`[CINEVEC-STUDIO VISUAL-SHEET] Rendered ${res.shotCount} shots (${res.width}x${res.height}) -> ${res.outPngPath || res.outSvgPath}`);
  } else if (cmd === "render-score" && target) {
    const abs = path.resolve(target);
    const outMp3 = flags.out ? path.resolve(flags.out) : path.join(abs, "audio", "bgm_chamber_score.mp3");
    const res = renderSampledChamberScoreMp3(outMp3, {
      theme: flags.theme || "melancholic_fairy_tale",
      durationSec: flags.duration ? Number(flags.duration) : 64,
    });
    console.log(`[CINEVEC-STUDIO RENDER-SCORE] Mastered real DLS acoustic score '${res.theme}' (${res.durationSec}s, ${res.bytes} B) -> ${res.outMp3Path}`);
  } else if (cmd === "render-foley" && target) {
    const abs = path.resolve(target);
    const outDir = flags.out ? path.resolve(flags.out) : path.join(abs, "audio");
    const presets = flags.presets ? String(flags.presets).split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const res = renderSampledFoleyBank(outDir, { presets });
    console.log(`[CINEVEC-STUDIO RENDER-FOLEY] Mastered ${res.count} real Roland DLS 16-bit PCM Foley tracks (0 oscillators) -> ${res.files.map((f) => path.basename(f.outMp3Path)).join(", ")}`);
  } else if (cmd === "export-mp4" && target) {
    const abs = path.resolve(target);
    const resStr = String(flags.res || "1920x1080");
    const [w, h] = resStr.split("x").map(Number);
    const outMp4 = flags.out ? path.resolve(flags.out) : path.join(abs, "out", `${path.basename(abs)}-turbo.mp4`);
    exportTurboMp4(abs, outMp4, {
      width: Number.isFinite(w) ? w : 1920,
      height: Number.isFinite(h) ? h : 1080,
      fps: flags.fps ? Number(flags.fps) : 24,
      preset: flags.preset || "balanced",
      maxFrames: flags["max-frames"] ? Number(flags["max-frames"]) : undefined,
      onProgress: ({ percent, stageText }) => console.log(`  [${percent}%] ${stageText}`),
    })
      .then((res) => {
        console.log(`[CINEVEC-STUDIO EXPORT-MP4] DONE -> ${res.outMp4Path} (${res.sizeMB} MB, ${res.elapsedSec}s, ${res.fpsThroughput} fps, ${res.encoder})`);
      })
      .catch((e) => {
        console.error(`[CINEVEC-STUDIO EXPORT-MP4] FAILED: ${e.message || e}`);
        process.exit(1);
      });
  } else if (cmd === "fact-check" && target) {
    const res = runFactCheckOnDir(target);
    console.log(JSON.stringify(res, null, 2));
    if (!res.passed) process.exit(1);
  } else if (cmd === "check" && target) cmdCheck(target);
  else if (cmd === "status" && target) cmdStatus(target);
  else if (cmd === "asset-review" && target) {
    const out = buildAssetReviewHtml(target, flags.out);
    console.log(`[CINEVEC-STUDIO ASSET-REVIEW] Built -> ${out}`);
    if (flags.serve) {
      const port = Number(flags.port || 7880);
      const html = fs.readFileSync(out, "utf8");
      http.createServer((req, res) => {
        if (req.method === "GET" && req.url === "/api/approval") {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify(readAssetApproval(target)));
          return;
        }
        if (req.method === "POST" && req.url === "/api/approval") {
          let body = "";
          req.on("data", (chunk) => { body += chunk; });
          req.on("end", () => {
            try {
              const parsed = JSON.parse(body || "{}");
              const { record } = writeAssetApproval(target, parsed);
              res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
              res.end(JSON.stringify(record));
            } catch (e) {
              res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
              res.end(JSON.stringify({ error: e.message }));
            }
          });
          return;
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
      }).listen(port, "127.0.0.1", () => console.log(`[CINEVEC-STUDIO ASSET-REVIEW] Interactive Review Server at http://127.0.0.1:${port}/`));
    }
  } else if (cmd === "director-entry" && target) {
    const out = generateDirectorEntry(target, flags.out);
    console.log(`[CINEVEC-STUDIO DIRECTOR-ENTRY] Built -> ${out}\nPreview via: npx cinevec-preview --entry "${out}"`);
  } else if (cmd === "assemble" && target) {
    const out = assembleCinemaHtml(target, flags.out);
    console.log(`[CINEVEC-STUDIO ASSEMBLE] Built -> ${out}`);
  } else if (cmd === "produce" && target) {
    cmdProduce(target).catch((e) => { console.error(e.message || e); process.exit(1); });
  } else {
    console.log("Usage:\n  cinevec-studio models\n  cinevec-studio compile        <story-ir.json> [--scene sc01] [--out <04-director-plan.json>]\n  cinevec-studio audio          <productionDir> [--scene sc01] [--dry-run]\n  cinevec-studio audit          <productionDir>\n  cinevec-studio contact-sheet  <productionDir> [--out <contact_sheet.html>]\n  cinevec-studio series-init    <seriesDir> --title '<Title>' [--episodes 3]\n  cinevec-studio series-sync    <seriesDir> --ep ep02\n  cinevec-studio series-promote <seriesDir> --ep ep01 [--force]\n  cinevec-studio series-dashboard <seriesDir> [--serve --port 7890]\n  cinevec-studio approve        <productionDir> [--reject --note '...']\n  cinevec-studio check          <productionDir>\n  cinevec-studio status         <productionDir>\n  cinevec-studio asset-review   <productionDir> [--serve --port 7880]\n  cinevec-studio director-entry <productionDir>\n  cinevec-studio assemble       <productionDir> [--out <file.html>]\n  cinevec-studio produce        <storyFile> --out <productionDir> [--episodes 1] [--dry-run]");
  }
}
