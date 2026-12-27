/**
 * @cinevec/engine v37.0 — Single-Image All-Shot Visual Contact Sheet Renderer (`visual-contact-sheet.mjs`)
 *
 * Solves the "Blind Pipeline vs Expensive Browser Screenshot Agent" dilemma:
 *   - Evaluates representative/all shots of `04-director-plan.json` at their midpoint (`t_mid`),
 *     compositing real 3-plane 2.5D stages (`SKY_SVGS`, `STAGE_SVGS`, `CONTACT_FORE_SVGS`, `FORE_SVGS`),
 *     traced pose-sheet actors / multi-species rigs, OTS foreground silhouettes, and split-tone grading
 *     into ONE single stitched grid SVG (`5 cols x N rows`), and rasterizes it once to a single PNG
 *     (`previews/visual_contact_sheet.png`) via local headless Edge/Chrome `--screenshot` in ~1.5s (`0` LLM tokens!).
 *   - Allows 1 single image inspection (`read_file`) to visually audit all 40 shots of an entire Act!
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { evaluateSnappyCamera, renderHighCraftActorSvg, computeActorLocomotion } from "./flat-vector-runtime.mjs";
import { splitStageForegroundSvg, scopeSvgFragmentIds, animateLivingSvgLayers } from "./living-svg-layers.mjs";
import { analyzePoseSvgLandmarks } from "./pose-landmarks.mjs";
import { prepareAnimatedHeroBaseSvg, renderLivingHeroActionOverlaySvg, renderParametricCloseupFxSvg } from "./living-hero-cutouts.mjs";
import { renderOtsForegroundSilhouetteSvg, renderPortraitBokehBackdropSvg, resolveMoodKey } from "./shot-grammar-engine.mjs";

function findHeadlessBrowserExe() {
  return [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => fs.existsSync(p)) || "";
}

function loadTracedPosesForCast(absProdDir, cast = {}) {
  const hydrated = structuredClone(cast);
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
          poseSvgs[poseKey] = scopeSvgFragmentIds(inner, `pose_${cid}_${poseKey}`);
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
          customParts[targetField] = scopeSvgFragmentIds(inner, `pslot_${cid}_${slotKey}`);
        }
      }
      if (Object.keys(customParts).length > 0) {
        spec.customParts = customParts;
      }
    }
  }
  return hydrated;
}

export function buildVisualContactSheet(prodDir, opts = {}) {
  const abs = path.resolve(prodDir);
  const planPath = path.join(abs, "04-director-plan.json");
  if (!fs.existsSync(planPath)) {
    throw new Error(`Missing 04-director-plan.json in ${abs}`);
  }
  const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const shots = plan.shots || [];
  const cast = loadTracedPosesForCast(abs, plan.cast || {});

  const cols = Math.max(2, Number(opts.cols || 5));
  const maxShots = Number(opts.maxShots || shots.length);
  const selected = shots.length <= maxShots
    ? shots
    : Array.from({ length: maxShots }, (_, i) => shots[Math.min(shots.length - 1, Math.floor((i * shots.length) / maxShots))]);

  const rows = Math.max(1, Math.ceil(selected.length / cols));
  const cellW = Number(opts.cellWidth || 384);
  const cellH = Math.round((cellW * 9) / 16);
  const labelH = 24;
  const pad = 10;
  const totalW = cols * (cellW + pad) + pad;
  const totalH = rows * (cellH + labelH + pad) + pad + 36;

  const cellsSvg = [];
  selected.forEach((shot, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = pad + col * (cellW + pad);
    const oy = 36 + pad + row * (cellH + labelH + pad);
    const dur = Math.max(0.2, Number(shot.end) - Number(shot.start));
    const localT = dur * 0.5;
    const globalT = Number(shot.start) + localT;

    const cam = evaluateSnappyCamera(shot.cam || "", localT, dur, {
      size: shot.size,
      focusX: shot.focus_x,
      focusY: shot.focus_y,
      camKeyframes: shot.cam_keyframes,
    });

    const isInsert = shot.size === "ECU" || shot.type === "insert" || shot.grammar === "INSERT_ECU";
    const isCu = (shot.grammar === "PORTRAIT_CU" || shot.size === "CU") && !isInsert;
    const isOts = shot.grammar === "OTS_REVERSE" || shot.size === "OTS" || Boolean(shot.ots_actor);
    const mood = shot.mood || resolveMoodKey(shot.stage_preset || "", shot.stage_id || "", shot.atmosphere || "");

    const candidates = [
      shot.svg ? path.resolve(abs, shot.svg) : "",
      isInsert ? path.join(abs, "shots", `${shot.id}.svg`) : "",
      shot.stage_plate ? path.join(abs, "stages", `${shot.stage_plate}.svg`) : "",
      shot.stage_id ? path.join(abs, "stages", `${shot.stage_id}.svg`) : "",
    ];
    const fp = candidates.find((p) => p && fs.existsSync(p));
    let cellHeroMeta = null;
    const rawScoped = fp
      ? (() => {
          let inner = fs.readFileSync(fp, "utf8").replace(/^[\s\S]*?<svg\b[^>]*>/i, "").replace(/<\/svg>\s*$/i, "");
          if (isInsert && shot.hero_action) {
            const prep = prepareAnimatedHeroBaseSvg(inner, shot.hero_action);
            inner = prep.svg;
            cellHeroMeta = prep.meta;
          }
          return scopeSvgFragmentIds(inner, `cs_${shot.id}`);
        })()
      : `<rect width="1280" height="720" fill="#101a30"/>`;
    const { skySvg, bgSvg, contactForeSvg, parallaxForeSvg } = (!isInsert && fp)
      ? splitStageForegroundSvg(rawScoped, `cs_${shot.id}`, { autoParallax: !shot.interior })
      : { skySvg: "", bgSvg: rawScoped, contactForeSvg: "", parallaxForeSvg: "" };
    const heroActionSvg =
      (shot.hero_action ? renderLivingHeroActionOverlaySvg(shot.hero_action, localT, dur, { heroMeta: cellHeroMeta }) : "") +
      (Array.isArray(shot.closeup_fx) && shot.closeup_fx.length > 0 && !(shot.actors && shot.actors.length > 0)
        ? renderParametricCloseupFxSvg(shot.closeup_fx, localT, dur, { cast, heroMeta: cellHeroMeta })
        : "");
    const actorForegroundFxSvg =
      Array.isArray(shot.closeup_fx) && shot.closeup_fx.length > 0 && shot.actors && shot.actors.length > 0
        ? renderParametricCloseupFxSvg(shot.closeup_fx, localT, dur, { cast, heroMeta: cellHeroMeta })
        : "";

    const bokeh = isCu ? `<g opacity="0.16">${renderPortraitBokehBackdropSvg(mood, `cs_${shot.id}`)}</g>` : "";
    const otsSpec = (shot.ots_actor && cast[shot.ots_actor]) || {};
    const otsActorEntry = (shot.actors || []).find((a) => a.cast_id === shot.ots_actor);
    const stSpecForOts = plan.stages?.[shot.stage_plate || shot.stage_id] || {};
    const isCoLocatedOts = Boolean(
      isOts &&
      ((otsSpec.rigType === "statue" && stSpecForOts.has_pedestal) ||
        (otsActorEntry &&
          (shot.actors || []).some(
            (other) =>
              other.cast_id !== shot.ots_actor &&
              Math.abs((other.x ?? 640) - (otsActorEntry.x ?? 640)) < 90 &&
              Math.abs((other.y ?? 550) - (otsActorEntry.y ?? 550)) < 45
          )))
    );
    const otsFore = isOts && !isCoLocatedOts
      ? renderOtsForegroundSilhouetteSvg(otsSpec, shot.ots_side || "left", `cs_${shot.id}`, { hasSwordRuby: otsActorEntry?.hasSwordRuby })
      : "";

    const actorsMarkup = (shot.svg && shot.grammar === "INSERT_ECU" && !shot.allow_ecu_actors)
      ? ""
      : (shot.actors || [])
          .filter((a) => !(isOts && !isCoLocatedOts && shot.ots_actor && a.cast_id === shot.ots_actor))
          .map((a) => {
            const baseSpec = cast[a.cast_id];
            if (!baseSpec) return "";
            const spec = {
              ...baseSpec,
              ...(a.hasPedestal !== undefined ? { hasPedestal: a.hasPedestal } : {}),
              ...(a.hasSwordRuby !== undefined ? { hasSwordRuby: a.hasSwordRuby } : {}),
              ...(a.hasSapphires !== undefined ? { hasSapphires: a.hasSapphires } : {}),
              ...(a.weeping !== undefined ? { weeping: a.weeping } : {}),
            };
            const loco = computeActorLocomotion({ ...a, rigType: spec.rigType }, localT, dur);
            return renderHighCraftActorSvg({
              x: loco.x,
              y: loco.y,
              scale: a.scale || 1,
              view: a.view || "three_quarter",
              facing: a.facing ?? 1,
              action: a.action || "idle",
              t: localT,
              speechLevel: 0.35,
              expr: a.expr || "neutral",
              gaze: a.gaze || "center",
              prop: a.prop || "",
              actingBeats: a.acting_beats,
              angleDeg: loco.angleDeg || 0,
              landed: Boolean(loco.landed),
              cameraAngle: shot.camera_angle || "eye_level",
              grade: shot.grade || "",
              interior: Boolean(shot.interior),
              lightDir: shot.light_dir ?? 0,
              rimColor: "#ffe299",
              spec,
            });
          })
          .join("");

    const clipId = `cs_clip_${shot.id}`;
    const scaleCell = (cellW / 1280).toFixed(5);
    const label = `${shot.id} · ${shot.scene} · ${shot.size}/${shot.grammar.replace("_STAGING", "").replace("_REVERSE", "")} (${shot.start.toFixed(1)}s)`;

    cellsSvg.push(`<g transform="translate(${ox},${oy})">
      <defs><clipPath id="${clipId}"><rect width="1280" height="720" rx="12"/></clipPath></defs>
      <g transform="scale(${scaleCell})" clip-path="url(#${clipId})">
        <rect width="1280" height="720" fill="#080e1c"/>
        ${skySvg ? `<g transform="${cam.bgTransform}">${animateLivingSvgLayers(skySvg, globalT, cam)}</g>` : ""}
        <g transform="${cam.fgTransform}">${animateLivingSvgLayers(bgSvg, globalT, cam)}${bokeh}${heroActionSvg}</g>
        <g transform="${cam.fgTransform}">${actorsMarkup}${actorForegroundFxSvg}</g>
        ${contactForeSvg ? `<g transform="${cam.fgTransform}">${animateLivingSvgLayers(contactForeSvg, globalT, cam)}</g>` : ""}
        <g transform="${isOts ? `translate(${(-cam.tx * 0.45).toFixed(1)},${(-cam.ty * 0.35).toFixed(1)})` : cam.foreTransform}">${animateLivingSvgLayers(parallaxForeSvg, globalT, cam)}${otsFore}</g>
      </g>
      <rect width="${cellW}" height="${cellH}" fill="none" stroke="#2c3e66" stroke-width="1.5" rx="4"/>
      <text x="4" y="${cellH + 17}" fill="#cfe0ff" font-size="11.5" font-family="system-ui,Microsoft YaHei,sans-serif" font-weight="600">${label}</text>
    </g>`);
  });

  const masterSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
  <rect width="${totalW}" height="${totalH}" fill="#060913"/>
  <text x="${pad}" y="24" fill="#ffd98a" font-size="16" font-family="system-ui,Microsoft YaHei,sans-serif" font-weight="700">${plan.title || plan.project} · 全片 ${selected.length} 镜视觉总表（v37 One-Image Look-Dev Audit）</text>
  ${cellsSvg.join("\n  ")}
</svg>`;

  const outSvg = path.resolve(opts.outSvgPath || path.join(abs, "previews", "visual_contact_sheet.svg"));
  const outPng = path.resolve(opts.outPngPath || path.join(abs, "previews", "visual_contact_sheet.png"));
  fs.mkdirSync(path.dirname(outSvg), { recursive: true });
  fs.writeFileSync(outSvg, masterSvg, "utf8");

  let pngRendered = false;
  const exe = findHeadlessBrowserExe();
  if (exe && opts.renderPng !== false) {
    const tmpHtml = path.join(os.tmpdir(), `cinevec_cs_${Date.now()}.html`);
    const profDir = path.join(os.tmpdir(), `cinevec_cs_prof_${Date.now()}`);
    try {
      fs.writeFileSync(tmpHtml, `<!doctype html><html><body style="margin:0;background:#060913;overflow:hidden">${masterSvg}</body></html>`, "utf8");
      fs.mkdirSync(profDir, { recursive: true });
      const fileUrl = `file:///${tmpHtml.replace(/\\/g, "/")}`;
      spawnSync(
        exe,
        [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          `--user-data-dir=${profDir}`,
          `--window-size=${totalW},${totalH}`,
          `--screenshot=${outPng}`,
          fileUrl,
        ],
        { timeout: 30000 }
      );
      pngRendered = fs.existsSync(outPng) && fs.statSync(outPng).size > 4096;
    } finally {
      try { fs.unlinkSync(tmpHtml); } catch {}
      try { fs.rmSync(profDir, { recursive: true, force: true }); } catch {}
    }
  }

  return {
    shotCount: selected.length,
    width: totalW,
    height: totalH,
    outSvgPath: outSvg,
    outPngPath: pngRendered ? outPng : null,
    pngRendered,
  };
}
