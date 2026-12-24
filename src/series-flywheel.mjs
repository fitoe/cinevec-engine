/**
 * Tier 0 Series Asset Flywheel & Multi-Episode Control Dashboard (`series-flywheel.mjs`)
 *
 * Enables long-form multi-act films & 10-100 episode series with ZERO character/stage drift:
 *   - `<seriesDir>/series.json`: Master episode registry & metadata
 *   - `<seriesDir>/shared/cast-library.json`: Locked character specs (reused verbatim across all episodes)
 *   - `<seriesDir>/shared/stages/*.svg`: Locked location stage SVGs (Art Dept only paints DELTA new stages!)
 *   - `<seriesDir>/episodes/<epId>/`: Independent episode production directories
 *   - `<seriesDir>/series_dashboard.html`: Visual multi-episode control dashboard
 */
import fs from "node:fs";
import path from "node:path";
import { auditProductionContinuity, readAssetApproval } from "./continuity-auditor.mjs";

export function initSeriesProject(seriesDir, opts = {}) {
  const abs = path.resolve(seriesDir);
  const slug = opts.slug || path.basename(abs);
  const title = opts.title || slug;
  const epCount = Math.max(1, Number(opts.episodes || 3));

  fs.mkdirSync(path.join(abs, "shared", "stages"), { recursive: true });
  fs.mkdirSync(path.join(abs, "episodes"), { recursive: true });

  const castLibPath = path.join(abs, "shared", "cast-library.json");
  if (!fs.existsSync(castLibPath)) {
    fs.writeFileSync(
      castLibPath,
      JSON.stringify({ schema: "cinevec.cast-library/v1", locked_cast: {} }, null, 2),
      "utf8"
    );
  }

  const seriesPath = path.join(abs, "series.json");
  let manifest;
  if (fs.existsSync(seriesPath)) {
    manifest = JSON.parse(fs.readFileSync(seriesPath, "utf8"));
  } else {
    const episodes = [];
    for (let i = 1; i <= epCount; i++) {
      const id = `ep${String(i).padStart(2, "0")}`;
      episodes.push({ id, title: `第 ${i} 集`, status: "PENDING" });
      for (const sub of ["03-scenes", "stages", "shots", "audio", "stills", "previews"]) {
        fs.mkdirSync(path.join(abs, "episodes", id, sub), { recursive: true });
      }
    }
    manifest = {
      schema: "cinevec.series/v1",
      slug,
      title,
      created_at: new Date().toISOString(),
      episodes,
    };
    fs.writeFileSync(seriesPath, JSON.stringify(manifest, null, 2), "utf8");
  }

  return { seriesDir: abs, seriesPath, castLibPath, manifest };
}

function loadLockedCast(seriesDir) {
  const fp = path.join(path.resolve(seriesDir), "shared", "cast-library.json");
  if (!fs.existsSync(fp)) return {};
  try {
    return JSON.parse(fs.readFileSync(fp, "utf8")).locked_cast || {};
  } catch {
    return {};
  }
}

function saveLockedCast(seriesDir, lockedCast) {
  const fp = path.join(path.resolve(seriesDir), "shared", "cast-library.json");
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(
    fp,
    JSON.stringify({ schema: "cinevec.cast-library/v1", updated_at: new Date().toISOString(), locked_cast: lockedCast }, null, 2),
    "utf8"
  );
  return fp;
}

/**
 * Sync an episode against the shared Asset Flywheel BEFORE Art Dept runs:
 *   1. Enforces locked cast specs on `story-ir.json` & `04-director-plan.json` (zero visual drift across episodes!).
 *   2. Copies any existing `shared/stages/<stage_id>.svg` into `<epDir>/stages/`.
 *   3. Returns exact `reusedStages` vs `deltaStages` so Art Dept only paints new locations!
 */
export function syncEpisodeWithFlywheel(seriesDir, episodeId) {
  const abs = path.resolve(seriesDir);
  const epDir = path.join(abs, "episodes", episodeId);
  if (!fs.existsSync(epDir)) throw new Error(`Episode directory not found: ${epDir}`);

  const lockedCast = loadLockedCast(abs);
  const sharedStagesDir = path.join(abs, "shared", "stages");
  const epStagesDir = path.join(epDir, "stages");
  fs.mkdirSync(epStagesDir, { recursive: true });

  const reusedCast = [];
  const deltaCast = [];
  const stageIds = new Set();

  const applyCastLock = (doc) => {
    if (!doc || typeof doc !== "object") return false;
    let changed = false;
    const castObj = doc.cast || {};
    for (const cid of Object.keys(castObj)) {
      if (cid in lockedCast) {
        castObj[cid] = structuredClone(lockedCast[cid]);
        if (!reusedCast.includes(cid)) reusedCast.push(cid);
        changed = true;
      } else if (!deltaCast.includes(cid)) {
        deltaCast.push(cid);
      }
    }
    if (doc.stages && typeof doc.stages === "object") {
      for (const sid of Object.keys(doc.stages)) stageIds.add(sid);
    }
    for (const sc of doc.scenes || []) {
      if (sc.stage_id) stageIds.add(sc.stage_id);
    }
    for (const sh of doc.shots || []) {
      if (sh.stage_id) stageIds.add(sh.stage_id);
    }
    return changed;
  };

  for (const fname of ["story-ir.json", "04-director-plan.json"]) {
    const fp = path.join(epDir, fname);
    if (!fs.existsSync(fp)) continue;
    const doc = JSON.parse(fs.readFileSync(fp, "utf8"));
    if (applyCastLock(doc)) {
      fs.writeFileSync(fp, JSON.stringify(doc, null, 2), "utf8");
    }
  }

  const reusedStages = [];
  const deltaStages = [];
  for (const sid of stageIds) {
    const sharedSvg = path.join(sharedStagesDir, `${sid}.svg`);
    const epSvg = path.join(epStagesDir, `${sid}.svg`);
    if (fs.existsSync(sharedSvg)) {
      fs.copyFileSync(sharedSvg, epSvg);
      reusedStages.push(sid);
    } else if (fs.existsSync(epSvg)) {
      reusedStages.push(sid);
    } else {
      deltaStages.push(sid);
    }
  }

  const totalAssets = reusedCast.length + deltaCast.length + reusedStages.length + deltaStages.length;
  const reusedCount = reusedCast.length + reusedStages.length;
  const reusePct = totalAssets > 0 ? Math.round((reusedCount / totalAssets) * 100) : 0;

  return {
    episodeId,
    epDir,
    reusedCast,
    deltaCast,
    reusedStages,
    deltaStages,
    reusePct,
  };
}

/**
 * Promote approved episode characters & stages into the Series Shared Library
 * so all future episodes automatically reuse them with zero drift.
 */
export function promoteEpisodeAssetsToShared(seriesDir, episodeId, opts = {}) {
  const abs = path.resolve(seriesDir);
  const epDir = path.join(abs, "episodes", episodeId);
  if (!fs.existsSync(epDir)) throw new Error(`Episode directory not found: ${epDir}`);

  const approval = readAssetApproval(epDir);
  if (!opts.force && approval.status !== "APPROVED") {
    throw new Error(`Episode '${episodeId}' is not APPROVED (status=${approval.status}). Approve assets first or pass --force.`);
  }

  const lockedCast = loadLockedCast(abs);
  const promotedCast = [];
  const planPath = path.join(epDir, "04-director-plan.json");
  const irPath = path.join(epDir, "story-ir.json");
  const srcDoc = fs.existsSync(planPath)
    ? JSON.parse(fs.readFileSync(planPath, "utf8"))
    : fs.existsSync(irPath)
      ? JSON.parse(fs.readFileSync(irPath, "utf8"))
      : {};

  for (const [cid, spec] of Object.entries(srcDoc.cast || {})) {
    if (!(cid in lockedCast) || opts.overwrite) {
      lockedCast[cid] = spec;
      promotedCast.push(cid);
    }
  }
  saveLockedCast(abs, lockedCast);

  const sharedStagesDir = path.join(abs, "shared", "stages");
  fs.mkdirSync(sharedStagesDir, { recursive: true });
  const epStagesDir = path.join(epDir, "stages");
  const promotedStages = [];
  if (fs.existsSync(epStagesDir)) {
    for (const f of fs.readdirSync(epStagesDir).filter((x) => x.endsWith(".svg"))) {
      const dst = path.join(sharedStagesDir, f);
      if (!fs.existsSync(dst) || opts.overwrite) {
        fs.copyFileSync(path.join(epStagesDir, f), dst);
        promotedStages.push(path.basename(f, ".svg"));
      }
    }
  }

  return {
    episodeId,
    promotedCast,
    promotedStages,
    totalLockedCast: Object.keys(lockedCast).length,
    totalLockedStages: fs.readdirSync(sharedStagesDir).filter((x) => x.endsWith(".svg")).length,
  };
}

/** Build a visual Multi-Episode Series Control Dashboard HTML */
export function buildSeriesDashboardHtml(seriesDir, outHtmlPath, inlineRuntimeCode = "") {
  const abs = path.resolve(seriesDir);
  const seriesPath = path.join(abs, "series.json");
  const manifest = fs.existsSync(seriesPath)
    ? JSON.parse(fs.readFileSync(seriesPath, "utf8"))
    : { title: path.basename(abs), slug: path.basename(abs), episodes: [] };

  const lockedCast = loadLockedCast(abs);
  const sharedStagesDir = path.join(abs, "shared", "stages");
  const sharedStages = fs.existsSync(sharedStagesDir)
    ? fs.readdirSync(sharedStagesDir).filter((x) => x.endsWith(".svg")).map((x) => path.basename(x, ".svg")).sort()
    : [];

  const epIds = new Set((manifest.episodes || []).map((e) => e.id));
  const epsDir = path.join(abs, "episodes");
  if (fs.existsSync(epsDir)) {
    for (const d of fs.readdirSync(epsDir)) {
      if (fs.statSync(path.join(epsDir, d)).isDirectory()) epIds.add(d);
    }
  }

  const rows = [...epIds].sort().map((id) => {
    const epDir = path.join(epsDir, id);
    const meta = (manifest.episodes || []).find((e) => e.id === id) || { id, title: id };
    const hasIr = fs.existsSync(path.join(epDir, "story-ir.json"));
    const planPath = path.join(epDir, "04-director-plan.json");
    const hasPlan = fs.existsSync(planPath);
    let shotCount = 0;
    let duration = 0;
    if (hasPlan) {
      try {
        const p = JSON.parse(fs.readFileSync(planPath, "utf8"));
        shotCount = (p.shots || []).length;
        duration = Number(p.total_duration_sec || p.shots?.at(-1)?.end || 0);
      } catch { /* ignore */ }
    }
    const approval = readAssetApproval(epDir);
    const audit = hasPlan ? auditProductionContinuity(epDir) : { passed: false, issues: [] };
    const hasReview = fs.existsSync(path.join(epDir, "previews", "asset_review.html"));
    const hasSheet = fs.existsSync(path.join(epDir, "previews", "contact_sheet.html"));
    return { id, title: meta.title || id, hasIr, hasPlan, shotCount, duration, approval: approval.status, continuityOk: hasPlan && audit.passed, hasReview, hasSheet };
  });

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <title>${manifest.title} · 剧集总控与资产飞轮面板</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#090d1a;color:#eef3ff;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;padding:24px 32px}
    h1{font-size:22px;margin-bottom:6px}
    .sub{color:#9ab8e0;font-size:13px;margin-bottom:22px}
    h2{font-size:16px;color:#ffd580;margin:22px 0 12px;border-left:4px solid #ffd580;padding-left:10px}
    .stats{display:flex;gap:14px;flex-wrap:wrap;margin-bottom:18px}
    .stat{background:#111a30;border:1px solid rgba(154,198,255,.22);border-radius:10px;padding:12px 18px;min-width:160px}
    .stat b{font-size:22px;display:block;color:#7ab8ff}
    .stat span{font-size:12px;color:#9ab8e0}
    table{width:100%;border-collapse:collapse;background:#111a30;border-radius:10px;overflow:hidden;border:1px solid rgba(154,198,255,.22)}
    th,td{padding:10px 14px;text-align:left;border-bottom:1px solid rgba(154,198,255,.12);font-size:13px}
    th{background:#16223e;color:#c7defc}
    .pill{padding:2px 8px;border-radius:99px;font-size:11.5px;font-weight:600;display:inline-block}
    .ok{background:#184a2c;color:#9bf2bc}.pend{background:#303d5c;color:#c7defc}.bad{background:#5c1d1d;color:#ffb4b4}
    .cast-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
    .cast-card{background:#111a30;border:1px solid rgba(154,198,255,.22);border-radius:10px;overflow:hidden}
    .cast-card .hd{padding:8px 10px;background:#16223e;font-size:12.5px;font-weight:600}
    .cast-card svg{display:block;width:100%;height:auto;background:#0d1528}
    a{color:#7ab8ff;text-decoration:none}a:hover{text-decoration:underline}
  </style>
</head>
<body>
  <h1>${manifest.title} · 剧集总控与资产飞轮面板</h1>
  <p class="sub">跨集锁定角色与场景库，保证长篇多集零风格漂移；美术部门仅需绘制每集新增 Delta 场景。</p>
  <div class="stats">
    <div class="stat"><b>${rows.length}</b><span>总集数 Episodes</span></div>
    <div class="stat"><b>${Object.keys(lockedCast).length}</b><span>锁定角色库 Locked Cast</span></div>
    <div class="stat"><b>${sharedStages.length}</b><span>共享场景库 Shared Stages</span></div>
    <div class="stat"><b>${rows.filter((r) => r.approval === "APPROVED").length}/${rows.length}</b><span>已批准集数 Approved</span></div>
  </div>
  <h2>一、剧集生产进度总表</h2>
  <table>
    <thead><tr><th>集数</th><th>标题</th><th>StoryIR</th><th>镜头 / 时长</th><th>素材审核</th><th>连续性审计</th><th>审片入口</th></tr></thead>
    <tbody>
      ${rows.map((r) => `<tr>
        <td><b>${r.id}</b></td>
        <td>${r.title}</td>
        <td><span class="pill ${r.hasIr ? "ok" : "pend"}">${r.hasIr ? "READY" : "PENDING"}</span></td>
        <td>${r.hasPlan ? `${r.shotCount} 镜 · ${r.duration.toFixed(1)}s` : "-"}</td>
        <td><span class="pill ${r.approval === "APPROVED" ? "ok" : r.approval === "REJECTED" ? "bad" : "pend"}">${r.approval}</span></td>
        <td><span class="pill ${r.continuityOk ? "ok" : "pend"}">${r.continuityOk ? "PASS" : "-"}</span></td>
        <td>
          ${r.hasReview ? `<a href="episodes/${r.id}/previews/asset_review.html">素材审核</a>` : "-"}
          ${r.hasSheet ? ` · <a href="episodes/${r.id}/previews/contact_sheet.html">分镜板</a>` : ""}
        </td>
      </tr>`).join("\n")}
    </tbody>
  </table>
  <h2>二、共享锁定角色库（${Object.keys(lockedCast).length} 位）</h2>
  <div class="cast-grid" id="cast-grid"></div>
  <h2>三、共享场景库（${sharedStages.length} 个）</h2>
  <p class="sub">${sharedStages.length ? sharedStages.join(" · ") : "暂无已晋升的共享场景，批准第 1 集后运行 series-promote 即可自动沉淀。"}</p>
  <script>
    ${inlineRuntimeCode}
    const CAST = ${JSON.stringify(lockedCast)};
    const grid = document.getElementById("cast-grid");
    for (const [id, spec] of Object.entries(CAST)) {
      const card = document.createElement("div");
      card.className = "cast-card";
      const svgInner = typeof renderHighCraftActorSvg === "function"
        ? '<rect width="220" height="240" fill="#132240"/>' + renderHighCraftActorSvg({ x: 110, y: 215, scale: 0.72, view: "three_quarter", action: "idle", t: 0.2, spec })
        : '<rect width="220" height="240" fill="#132240"/>';
      card.innerHTML = '<div class="hd">' + id + ' · ' + (spec.outfit || "") + '</div><svg viewBox="0 0 220 240" xmlns="http://www.w3.org/2000/svg">' + svgInner + '</svg>';
      grid.appendChild(card);
    }
  </script>
</body>
</html>`;

  const targetHtml = path.resolve(outHtmlPath || path.join(abs, "series_dashboard.html"));
  fs.writeFileSync(targetHtml, html, "utf8");
  return targetHtml;
}
