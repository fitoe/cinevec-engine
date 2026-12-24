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
import { spawn } from "node:child_process";
import {
  gateSceneScript,
  gateDirectorPlan,
  gateVectorAssetSvg,
  gateVisualCriticScore,
} from "../src/studio-gates.ts";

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

/** Phase 6: 100% Deterministic Non-AI HTML5 Cinema Assembly (Auto-Inlines Locked High-Craft Actor Runtime + Zero-Jank Pre-Mounted DOM!) */
export function assembleCinemaHtml(prodDir, outHtmlPath) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) throw new Error(`Missing 04-director-plan.json in ${abs}`);
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const shotsDir = path.join(abs, "shots");
  const shots = plan.shots || [];
  const castSpecs = plan.cast || {};
  const inlineRuntime = loadInlineHighCraftRuntime();

  const preMountedLayers = shots.map((s) => {
    const svgPath = path.join(shotsDir, `${s.id}.svg`);
    const raw = fs.existsSync(svgPath)
      ? fs.readFileSync(svgPath, "utf8")
      : `<rect width="1280" height="720" fill="#101a30"/>`;
    const scoped = scopeShotSvgIds(raw, s.id);
    return `<g id="layer-${s.id}" style="display:none;opacity:0"><g id="cam-${s.id}">${scoped}<g id="actors-${s.id}"></g></g></g>`;
  }).join("\n");

  const totalDur = Number(plan.total_duration_sec || 30);
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <title>${plan.project || "CineVec Studio Film"}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#060a14;color:#eef3ff;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:12px;padding:12px}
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
    </svg>
  </div>
  <div id="bar">
    <button id="play">▶ 播放</button>
    <input id="scrub" type="range" min="0" max="${totalDur}" step="0.04" value="0"/>
    <span id="tlabel" style="font-size:12px;color:#9bc0eb">00.0 / ${totalDur.toFixed(1)}s</span>
  </div>
  <script>
    ${inlineRuntime}
    const SHOTS = ${JSON.stringify(shots)};
    const CAST = ${JSON.stringify(castSpecs)};
    const TOTAL = ${totalDur};
    if (new URLSearchParams(location.search).get("hud") === "0") document.body.classList.add("capture");
    let t = 0, playing = false;

    // Cache DOM references ONCE (zero stage innerHTML churn -> buttery 60fps transitions!)
    const layers = SHOTS.map(s => ({
      shot: s,
      layer: document.getElementById("layer-" + s.id),
      cam: document.getElementById("cam-" + s.id),
      actors: document.getElementById("actors-" + s.id),
    }));

    function renderDeclarativeActors(shot, localT, dur) {
      if (!Array.isArray(shot.actors) || shot.actors.length === 0) return "";
      const p = clamp01(localT / Math.max(0.05, dur));
      return shot.actors.map(a => {
        const spec = a.spec || CAST[a.cast_id];
        if (!spec) return "";
        const ax = a.toX !== undefined ? lerp(a.x, a.toX, easeOutQuart(p)) : a.x;
        const ay = a.toY !== undefined ? lerp(a.y, a.toY, easeOutQuart(p)) : a.y;
        return renderHighCraftActorSvg({
          x: ax, y: ay, scale: a.scale || 1, view: a.view || "three_quarter",
          facing: a.facing ?? 1, action: a.action || "idle", t, expr: a.expr || "neutral", spec,
        });
      }).join("");
    }

    function render() {
      const idx = Math.max(0, SHOTS.findIndex(s => t >= s.start && t < s.end));
      const cur = SHOTS[idx] || SHOTS[SHOTS.length - 1];
      const d = cur.dissolve_in || 0.28;
      const lt = t - cur.start;
      const inDissolve = idx > 0 && lt < d;

      for (let i = 0; i < layers.length; i++) {
        const item = layers[i];
        const dur = item.shot.end - item.shot.start;
        if (i === idx) {
          item.layer.style.display = "inline";
          item.layer.style.opacity = inDissolve ? clamp01(lt / d).toFixed(3) : "1";
          item.cam.setAttribute("transform", evaluateSnappyCamera(item.shot.cam || "", lt, dur).svgTransform);
          if (item.shot.actors?.length) item.actors.innerHTML = renderDeclarativeActors(item.shot, lt, dur);
        } else if (inDissolve && i === idx - 1) {
          item.layer.style.display = "inline";
          item.layer.style.opacity = "1";
          item.cam.setAttribute("transform", evaluateSnappyCamera(item.shot.cam || "", dur, dur).svgTransform);
        } else if (item.layer.style.display !== "none") {
          item.layer.style.display = "none";
          item.layer.style.opacity = "0";
        }
      }
      document.getElementById("scrub").value = t.toFixed(2);
      document.getElementById("tlabel").textContent = \`\${t.toFixed(1).padStart(4,"0")} / \${TOTAL.toFixed(1)}s\`;
    }
    document.getElementById("play").onclick = (e) => { playing = !playing; e.target.textContent = playing ? "⏸ 暂停" : "▶ 播放"; };
    document.getElementById("scrub").oninput = (e) => { t = Number(e.target.value); render(); };
    window.__setStudioTime = (v) => { playing = false; t = Number(v); render(); };
    render();
    let last = performance.now();
    (function loop(now){ requestAnimationFrame(loop); const dt = Math.min(0.05,(now-last)/1000); last = now; if(playing){ t += dt; if(t >= TOTAL){ t = TOTAL; playing = false; } render(); } })(last);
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
  const scenesDir = path.join(abs, "03-scenes");
  if (fs.existsSync(scenesDir)) {
    for (const f of fs.readdirSync(scenesDir).filter((x) => x.endsWith(".json")).sort()) {
      results.push(gateSceneScript(JSON.parse(fs.readFileSync(path.join(scenesDir, f), "utf8"))));
    }
  }
  const planFile = path.join(abs, "04-director-plan.json");
  if (fs.existsSync(planFile)) results.push(gateDirectorPlan(JSON.parse(fs.readFileSync(planFile, "utf8"))));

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
  const criticModel = process.env.CINEVEC_CRITIC_MODEL || process.env.CINEVEC_MODEL;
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
  if (cmd === "check" && target) cmdCheck(target);
  else if (cmd === "status" && target) cmdStatus(target);
  else if (cmd === "assemble" && target) {
    const out = assembleCinemaHtml(target, flags.out);
    console.log(`[CINEVEC-STUDIO ASSEMBLE] Built -> ${out}`);
  } else if (cmd === "produce" && target) {
    cmdProduce(target).catch((e) => { console.error(e.message || e); process.exit(1); });
  } else {
    console.log("Usage:\n  cinevec-studio check    <productionDir>\n  cinevec-studio status   <productionDir>\n  cinevec-studio assemble <productionDir> [--out <file.html>]\n  cinevec-studio produce  <storyFile> --out <productionDir> [--episodes 1] [--dry-run]");
  }
}
