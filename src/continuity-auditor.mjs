/**
 * Tier 0 Continuity Auditor & Visual Storyboard Contact-Sheet Generator (`continuity-auditor.mjs`)
 *
 * Audits cross-shot cinema continuity that per-shot gates cannot see:
 *   1. Stage asset coverage (every shot resolves to a real `stages/<id>.svg`, `shots/<id>.svg`, or built-in preset).
 *   2. 180-degree screen-direction continuity (flags sudden left/right actor teleporting between consecutive dialogue shots in the same scene).
 *   3. Lip-sync & speaker presence (every `voices[].speaker_cast_id` on a narrative shot must appear in that shot's `actors[]`).
 *   4. Interactive `ASSET_APPROVAL.json` sign-off status.
 *
 * Also generates a 1-page 4-column Visual Contact Sheet (`previews/contact_sheet.html`)
 * so Tier 2 Neon Critic or the human Director can visually inspect the entire Act in 1 screenshot.
 */
import fs from "node:fs";
import path from "node:path";
import { STAGE_PRESETS, renderStagePresetSvg } from "./flat-stage-library.mjs";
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
} from "./shot-grammar-engine.mjs";

const VALID_STAGE_PRESETS = new Set(STAGE_PRESETS || []);

export function readAssetApproval(prodDir) {
  const fp = path.join(path.resolve(prodDir), "ASSET_APPROVAL.json");
  if (!fs.existsSync(fp)) {
    return { status: "PENDING", exists: false, rejected_items: {}, global_note: "" };
  }
  try {
    const data = JSON.parse(fs.readFileSync(fp, "utf8"));
    return {
      status: data.status || "PENDING",
      exists: true,
      updated_at: data.updated_at || null,
      rejected_items: data.rejected_items || {},
      global_note: data.global_note || "",
    };
  } catch {
    return { status: "PENDING", exists: false, rejected_items: {}, global_note: "" };
  }
}

export function writeAssetApproval(prodDir, payload) {
  const abs = path.resolve(prodDir);
  const fp = path.join(abs, "ASSET_APPROVAL.json");
  const rejected = payload?.rejected_items && typeof payload.rejected_items === "object" ? payload.rejected_items : {};
  const hasRejections = Object.values(rejected).some((v) => String(v || "").trim().length > 0);
  const status = payload?.status === "APPROVED" && !hasRejections
    ? "APPROVED"
    : hasRejections || payload?.status === "REJECTED"
      ? "REJECTED"
      : "PENDING";
  const record = {
    schema: "cinevec.asset-approval/v1",
    status,
    updated_at: new Date().toISOString(),
    rejected_items: rejected,
    global_note: String(payload?.global_note || "").trim(),
  };
  fs.writeFileSync(fp, JSON.stringify(record, null, 2), "utf8");
  return { path: fp, record };
}

/** Run full cross-shot continuity & asset-coverage audit on a production directory */
export function auditProductionContinuity(prodDir) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) {
    return { passed: false, issues: ["Missing 04-director-plan.json"], warnings: [], approval: readAssetApproval(abs) };
  }
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const shots = plan.shots || [];
  const voices = plan.audio_tracks?.voices || [];
  const stagesMeta = plan.stages || {};
  const issues = [];
  const warnings = [];

  // 1. Stage coverage audit
  for (const s of shots) {
    const hasShotSvg = fs.existsSync(path.join(abs, "shots", `${s.id}.svg`));
    const hasStageSvg = s.stage_id && fs.existsSync(path.join(abs, "stages", `${s.stage_id}.svg`));
    const hasSceneSvg = s.scene && fs.existsSync(path.join(abs, "stages", `${s.scene}.svg`));
    const presetName = s.stage_preset || (s.stage_id && stagesMeta[s.stage_id]?.preset) || "";
    const hasValidPreset = VALID_STAGE_PRESETS.has(presetName);
    if (!hasShotSvg && !hasStageSvg && !hasSceneSvg && !hasValidPreset) {
      warnings.push(`Shot ${s.id} (stage_id=${s.stage_id || "none"}) has neither custom SVG nor built-in preset — will fall back to solid dark backdrop.`);
    }
  }

  // 2. 180-degree screen-direction continuity within the same scene
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1];
    const cur = shots[i];
    if (prev.scene !== cur.scene) continue;
    if (prev.type !== "dialogue" || cur.type !== "dialogue") continue;
    const prevTwo = (prev.actors || []).filter((a) => a.cast_id && typeof a.x === "number");
    const curTwo = (cur.actors || []).filter((a) => a.cast_id && typeof a.x === "number");
    if (prevTwo.length === 2 && curTwo.length === 2) {
      const pMap = Object.fromEntries(prevTwo.map((a) => [a.cast_id, a.x]));
      const cMap = Object.fromEntries(curTwo.map((a) => [a.cast_id, a.x]));
      const shared = Object.keys(pMap).filter((id) => id in cMap);
      if (shared.length === 2) {
        const [a, b] = shared;
        const prevOrder = pMap[a] < pMap[b];
        const curOrder = cMap[a] < cMap[b];
        if (prevOrder !== curOrder) {
          issues.push(`180-degree axis break between ${prev.id} and ${cur.id}: '${a}' & '${b}' swapped left/right positions mid-dialogue.`);
        }
      }
    }
  }

  // 3. Lip-sync speaker presence audit
  for (const v of voices) {
    const spk = v.speaker_cast_id;
    if (!spk || spk === "narrator") continue;
    const mid = Number(v.start || 0) + Math.min(0.5, Number(v.duration || 1) * 0.5);
    const shot = shots.find((s) => mid >= Number(s.start) && mid < Number(s.end));
    if (!shot) continue;
    if (shot.type === "broll" || shot.type === "establishing" || shot.type === "insert" || shot.type === "reaction") continue;
    const present = (shot.actors || []).some((a) => a.cast_id === spk);
    if (!present) {
      warnings.push(`Voice '${v.shot_id || v.id || spk}' speaks during narrative shot ${shot.id}, but '${spk}' is not in shot.actors[] (no lip-sync).`);
    }
  }

  const approval = readAssetApproval(abs);
  return {
    passed: issues.length === 0,
    shotCount: shots.length,
    issues,
    warnings,
    approval,
  };
}

function scopeIds(svgMarkup, prefix) {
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

/** Build a 1-page 4-column Visual Storyboard Contact Sheet for rapid Director / Critic QA */
export function buildContactSheetHtml(prodDir, outHtmlPath, inlineRuntimeCode) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) throw new Error(`Missing 04-director-plan.json in ${abs}`);
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const shots = plan.shots || [];
  const cast = plan.cast || {};
  const stagesMeta = plan.stages || {};
  const audit = auditProductionContinuity(abs);

  const stageMarkupByShot = {};
  const foreMarkupByShot = {};
  for (const s of shots) {
    const isInsert = s.size === "ECU" || s.type === "insert" || s.grammar === "INSERT_ECU";
    const mood = s.mood || resolveMoodKey(s.stage_preset || "", s.stage_id || "", s.atmosphere || "");
    if (s.grammar === "EYES_ECU") {
      const hero = (s.actors && s.actors[0]) || {};
      const heroSpec = (hero.cast_id && cast[hero.cast_id]) || {};
      stageMarkupByShot[s.id] = renderEyesEcuSvg(heroSpec, hero.expr || "neutral", hero.gaze || "center", `cs_${s.id}`, resolveMoodRimColor(mood, s.grade || ""));
      foreMarkupByShot[s.id] = "";
    } else if (s.grammar === "PORTRAIT_CU" || (s.size === "CU" && !isInsert)) {
      stageMarkupByShot[s.id] = renderPortraitBokehBackdropSvg(mood, `cs_${s.id}`);
      foreMarkupByShot[s.id] = "";
    } else {
      const candidates = [
        s.svg ? path.resolve(abs, s.svg) : "",
        isInsert ? path.join(abs, "shots", `${s.id}.svg`) : "",
        s.stage_plate ? path.join(abs, "stages", `${s.stage_plate}.svg`) : "",
        s.stage_id ? path.join(abs, "stages", `${s.stage_id}.svg`) : "",
        s.scene ? path.join(abs, "stages", `${s.scene}.svg`) : "",
      ];
      const fp = candidates.find((p) => p && fs.existsSync(p));
      const presetName = s.stage_preset || (s.stage_id && stagesMeta[s.stage_id]?.preset) || "";
      const raw = fp
        ? fs.readFileSync(fp, "utf8")
        : VALID_STAGE_PRESETS.has(presetName)
          ? renderStagePresetSvg(presetName, { ...(s.stage_params || {}), uid: s.id })
          : `<rect width="1280" height="720" fill="#101a30"/>`;
      const scoped = scopeIds(raw, `cs_${s.id}`);
      if (s.grammar === "OTS_REVERSE" || s.size === "OTS") {
        stageMarkupByShot[s.id] = `<g opacity="0.82">${scoped}</g><rect width="1280" height="720" fill="#070c18" opacity="0.22"/>${renderVolumetricLightBeamsSvg(mood, `cs_${s.id}`)}`;
        foreMarkupByShot[s.id] = renderOtsForegroundSilhouetteSvg((s.ots_actor && cast[s.ots_actor]) || {}, s.ots_side || "left", `cs_${s.id}`);
      } else if (s.grammar === "MIRROR_POV") {
        stageMarkupByShot[s.id] = `${scoped}${renderVolumetricLightBeamsSvg(mood, `cs_${s.id}`)}`;
        foreMarkupByShot[s.id] = renderMirrorPovFrameSvg(`cs_${s.id}`, resolveMoodRimColor(mood, s.grade || "emerald_mirror"));
      } else if (s.grammar === "SILHOUETTE_BACKLIGHT") {
        stageMarkupByShot[s.id] = `${scoped}${renderSilhouetteBacklightOverlaySvg(mood, `cs_${s.id}`)}`;
        foreMarkupByShot[s.id] = renderForegroundDepthFrameSvg(mood, `cs_${s.id}`, s.fg_occluder || "");
      } else {
        stageMarkupByShot[s.id] = `${scoped}${isInsert ? "" : renderVolumetricLightBeamsSvg(mood, `cs_${s.id}`)}`;
        foreMarkupByShot[s.id] = isInsert ? "" : renderForegroundDepthFrameSvg(mood, `cs_${s.id}`, s.fg_occluder || "");
      }
    }
  }

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <title>${plan.title || plan.project || "CineVec"} · 全片分镜审片板 (Contact Sheet)</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#090d1a;color:#eef3ff;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;padding:20px 26px}
    .top{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px;border-bottom:1px solid rgba(154,198,255,.2);padding-bottom:12px}
    h1{font-size:20px}
    .meta{font-size:12.5px;color:#9ab8e0;margin-top:4px}
    .badge{font-size:12px;padding:4px 10px;border-radius:99px;font-weight:600}
    .ok{background:#184a2c;color:#9bf2bc}.warn{background:#5c3d10;color:#ffd580}
    .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
    @media (max-width:1100px){.grid{grid-template-columns:repeat(2,1fr)}}
    .cell{background:#111a30;border:1px solid rgba(154,198,255,.2);border-radius:8px;overflow:hidden;display:flex;flex-direction:column}
    .cell-hd{padding:6px 10px;background:#16223e;display:flex;justify-content:space-between;font-size:11.5px;color:#c7defc}
    .cell svg{display:block;width:100%;height:auto;background:#0a1122}
    .cell-ft{padding:7px 10px;font-size:11.5px;color:#d8e6ff;min-height:36px;line-height:1.35}
    .dim{color:#7f9ec7}
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h1>${plan.title || plan.project || "CineVec"} · 全片分镜审片板 (${shots.length} 镜)</h1>
      <div class="meta">总时长 ${(plan.total_duration_sec || (shots.at(-1)?.end || 0)).toFixed(1)}s · 连续性问题 ${audit.issues.length} · 提醒 ${audit.warnings.length} · 素材审核状态 ${audit.approval.status}</div>
    </div>
    <span class="badge ${audit.passed ? "ok" : "warn"}">${audit.passed ? "CONTINUITY PASS" : "CHECK ISSUES"}</span>
  </div>
  <div class="grid" id="sheet"></div>
  <script>
    ${inlineRuntimeCode}
    const SHOTS = ${JSON.stringify(shots)};
    const CAST = ${JSON.stringify(cast)};
    const STAGES = ${JSON.stringify(stageMarkupByShot)};
    const FORES = ${JSON.stringify(foreMarkupByShot)};
    const sheet = document.getElementById("sheet");
    for (const s of SHOTS) {
      const dur = Math.max(0.1, Number(s.end) - Number(s.start));
      const midT = dur * 0.45;
      const cam = evaluateSnappyCamera(s.cam || "", midT, dur, { size: s.size, focusX: s.focus_x, focusY: s.focus_y, camKeyframes: s.cam_keyframes });
      const shotRim = s.grade === "emerald_mirror" ? "#2ef2a8" : s.grade === "crimson_rage" ? "#ff6b81" : s.grade === "golden_bloom" || s.grade === "winter_warm" ? "#ffe299" : s.mood === "winter_palace" ? "#b5dcff" : s.mood === "royal_hall" ? "#c89eff" : s.mood === "enchanted_forest" ? "#7be6e0" : "#9ec5ff";
      const actorsMarkup = (s.actors || []).map((a) => {
        const spec = a.spec || CAST[a.cast_id];
        if (!spec) return "";
        const loco = computeActorLocomotion(a, midT, dur);
        return renderHighCraftActorSvg({
          x: loco.x, y: loco.y, scale: a.scale || 1, view: a.view || "three_quarter",
          facing: a.facing ?? 1, action: a.action || "idle", t: midT, speechLevel: a.action === "talk" ? 0.55 : 0,
          expr: a.expr || "neutral", gaze: a.gaze || "center", prop: a.prop || "",
          actingBeats: a.acting_beats, velocityX: loco.velX, walkDistPx: loco.walkDistPx, rimColor: shotRim, spec
        });
      }).join("");
      const cell = document.createElement("div");
      cell.className = "cell";
      const isOts = s.grammar === "OTS_REVERSE" || s.size === "OTS";
      const foreTx = isOts ? 'translate(' + (-cam.tx * 0.45).toFixed(1) + ',' + (-cam.ty * 0.35).toFixed(1) + ')' : cam.foreTransform;
      cell.innerHTML =
        '<div class="cell-hd"><span><b>' + s.id + '</b> · ' + (s.grammar || s.size) + ' · ' + (s.cam || "static") + '</span><span class="dim">' + Number(s.start).toFixed(1) + '–' + Number(s.end).toFixed(1) + 's (' + dur.toFixed(1) + 's)</span></div>' +
        '<svg viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg"><g transform="' + cam.bgTransform + '">' + (STAGES[s.id] || "") + '</g><g transform="' + cam.fgTransform + '">' + actorsMarkup + '</g><g transform="' + foreTx + '">' + (FORES[s.id] || "") + '</g></svg>' +
        '<div class="cell-ft">' + (s.subtitle ? s.subtitle : '<span class="dim">[' + s.type + ' · ' + (s.atmosphere || "none") + ']</span>') + '</div>';
      sheet.appendChild(cell);
    }
  </script>
</body>
</html>`;
  const targetHtml = path.resolve(outHtmlPath || path.join(abs, "previews", "contact_sheet.html"));
  fs.mkdirSync(path.dirname(targetHtml), { recursive: true });
  fs.writeFileSync(targetHtml, html, "utf8");
  return targetHtml;
}
