/**
 * Pre-Production Breakdown Engine (`@cinevec/engine` v30.0)
 *
 * Lightweight adoption of 3 mature industry standards (zero heavy DB/Docker):
 *   1. `fountain-js` (ScreenJSON-compatible AST): Parses `.fountain` scripts into structured scenes, speakers, and action blocks.
 *   2. Kitsu Casting Matrix model: Diffs `01.5-shot-list.json` requirements against local asset inventory (`stages/`, `shots/`, `shared/`, `cast-stages.json`, `PROP_SCALE_REGISTRY`),
 *      emitting `01.8-production-breakdown.json` with `REUSE`, `DELTA_P0` (must build), and `DELTA_P1` (optional / fallback available).
 *   3. Curated Cinema Shot-Recipe Library (inspired by `video-shotcraft`): Standardizes proven 2D cinema staging patterns so directors pick recipes instead of reinventing beats.
 */
import fs from "node:fs";
import path from "node:path";
import { Fountain } from "fountain-js";
import { PROP_SCALE_REGISTRY } from "./flat-vector-runtime.mjs";
import { SHOTCRAFT_RECIPES, SHOTCRAFT_RECIPE_COUNT } from "./shotcraft-recipes.mjs";
export { SHOTCRAFT_RECIPES, SHOTCRAFT_RECIPE_COUNT };

export const SHOT_RECIPES = {
  WINDOW_DOORWAY_STANDOFF: {
    id: "WINDOW_DOORWAY_STANDOFF",
    label: "门窗内外正反打对峙",
    when: "角色隔着门/窗交谈、诱骗或试探（如老货郎婆诱骗白雪公主）",
    grammars: ["ESTABLISHING_WIDE", "OTS_REVERSE", "PORTRAIT_CU", "INSERT_ECU"],
    recommended_assets: ["window/door interior angle plate", "exterior reverse doorway plate", "key prop ECU"],
    default_easing: "cubic",
    avg_shot_sec: 2.8,
  },
  SECRET_CHAMBER_PLOT: {
    id: "SECRET_CHAMBER_PLOT",
    label: "阴暗密室阴谋与制毒揭示",
    when: "反派秘密筹划、炼制道具或立下毒誓",
    grammars: ["ESTABLISHING_WIDE", "SILHOUETTE_BACKLIGHT", "INSERT_ECU", "EYES_ECU"],
    recommended_assets: ["dark low-angle chamber plate", "hero object ECU", "emissive rim/grade shift"],
    default_easing: "cubic",
    avg_shot_sec: 3.1,
  },
  CHASE_MULTIPLANE: {
    id: "CHASE_MULTIPLANE",
    label: "多平面前景遮挡追逐",
    when: "奔逃、追击、急匆匆赶回（要求 run >= 140px/s + 前景树干/廊柱遮挡）",
    grammars: ["SILHOUETTE_BACKLIGHT", "ESTABLISHING_WIDE", "EYES_ECU"],
    recommended_assets: ["fg_occluder: pass_trunks | hall_pillar", "side-view run cycle"],
    default_easing: "cubic",
    avg_shot_sec: 2.4,
  },
  HERO_COLLAPSE_REVEAL: {
    id: "HERO_COLLAPSE_REVEAL",
    label: "高光昏倒/重击定格卡",
    when: "一次性剧情高光动作（拉紧彩带、插毒梳、咬毒苹果倒下）——用专属作画卡切入，绝不用站桩硬演",
    grammars: ["PORTRAIT_CU", "EYES_ECU", "INSERT_ECU"],
    recommended_assets: ["hero_beat_svg (1280x720 custom keyframe card)", "foley_shock_hit.wav"],
    default_easing: "cubic",
    avg_shot_sec: 2.2,
  },
  AWAKENING_TENDER: {
    id: "AWAKENING_TENDER",
    label: "苏醒与温柔重逢",
    when: "角色从昏迷/沉睡中睁眼，与救赎者建立信任与情感连结",
    grammars: ["EYES_ECU", "PORTRAIT_CU", "TWO_SHOT_STAGING", "OTS_REVERSE"],
    recommended_assets: ["golden_bloom warm grade", "soft bokeh PORTRAIT_CU"],
    default_easing: "sine",
    avg_shot_sec: 3.6,
  },
  MIRROR_JUDGMENT: {
    id: "MIRROR_JUDGMENT",
    label: "魔镜审判与情绪反转",
    when: "质询真相并触发绿光→红光剧烈心理反转",
    grammars: ["ESTABLISHING_WIDE", "MIRROR_POV", "INSERT_ECU", "EYES_ECU"],
    recommended_assets: ["ecu_magic_mirror.svg", "emerald_mirror -> crimson_rage grade flip"],
    default_easing: "cubic",
    avg_shot_sec: 2.9,
  },
  ENSEMBLE_FINALE: {
    id: "ENSEMBLE_FINALE",
    label: "群体合家欢与拉远收束",
    when: "多角色团聚庆祝，最后以缓慢拉远空镜淡出黑场",
    grammars: ["TWO_SHOT_STAGING", "PORTRAIT_CU", "ESTABLISHING_WIDE"],
    recommended_assets: ["sunlit celebration hall plate", "pull_back closing EWS"],
    default_easing: "sine",
    avg_shot_sec: 3.8,
  },
  SILENT_PILLOW_TRANSITION: {
    id: "SILENT_PILLOW_TRANSITION",
    label: "静默空镜呼吸转场",
    when: "时间跳跃、空间切换或高潮前蓄势（无人物无台词，配合 J/L-Cut）",
    grammars: ["ESTABLISHING_WIDE", "INSERT_ECU"],
    recommended_assets: ["atmospheric plate or symbolic ECU insert"],
    default_easing: "sine",
    avg_shot_sec: 2.6,
  },
};

/**
 * Parse a Fountain screenplay using `fountain-js` into a ScreenJSON-style structure.
 */
export function parseFountainWithLib(fountainText) {
  const parser = new Fountain();
  const parsed = parser.parse(String(fountainText || ""), true);
  const tokens = Array.isArray(parsed.tokens) ? parsed.tokens : [];
  const scenes = [];
  let cur = null;

  for (const tok of tokens) {
    if (tok.type === "scene_heading") {
      if (cur) scenes.push(cur);
      const heading = String(tok.text || "").trim();
      const ieMatch = heading.match(/^(INT|EXT|INT\.?\/EXT\.?)[\.\s]+/i);
      cur = {
        index: scenes.length + 1,
        scene_id: `sc${String(scenes.length + 1).padStart(2, "0")}`,
        heading,
        int_ext: ieMatch ? ieMatch[1].toUpperCase() : "INT",
        characters: [],
        action_blocks: [],
        dialogue_lines: [],
      };
    } else if (cur) {
      if (tok.type === "character" && tok.text) {
        const clean = String(tok.text).replace(/\([^)]*\)/g, "").replace(/^@/, "").trim();
        if (clean && !cur.characters.includes(clean)) cur.characters.push(clean);
      } else if (tok.type === "dialogue" && tok.text) {
        cur.dialogue_lines.push(String(tok.text).trim());
      } else if (tok.type === "action" && tok.text) {
        cur.action_blocks.push(String(tok.text).trim());
      }
    }
  }
  if (cur) scenes.push(cur);

  return {
    schema: "screenjson-lite/v1",
    parser: "fountain-js",
    sceneCount: scenes.length,
    scenes,
  };
}

function listSvgBasenames(dir) {
  if (!dir || !fs.existsSync(dir)) return new Set();
  return new Set(
    fs.readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith(".svg"))
      .map((f) => path.basename(f, ".svg"))
  );
}

/**
 * Scan local production directory (plus optional parent `shared/`) for reusable assets.
 */
export function scanAssetInventory(prodDir) {
  const abs = path.resolve(prodDir);
  const stages = listSvgBasenames(path.join(abs, "stages"));
  const shots = listSvgBasenames(path.join(abs, "shots"));
  const sharedStages = listSvgBasenames(path.join(path.dirname(abs), "shared", "stages"));
  const sharedShots = listSvgBasenames(path.join(path.dirname(abs), "shared", "shots"));
  for (const s of sharedStages) stages.add(s);
  for (const s of sharedShots) shots.add(s);

  const cast = new Set();
  const cfgPath = path.join(abs, "cast-stages.json");
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    for (const id of Object.keys(cfg.cast || {})) cast.add(id);
  }
  const props = new Set(Object.keys(PROP_SCALE_REGISTRY || {}));

  return { stages, shots, cast, props };
}

/**
 * Build a Kitsu-inspired Casting Matrix breakdown comparing `01.5-shot-list.json` against local inventory.
 */
export function computeCastingBreakdown(shotList, inventory, fountainParsed = null) {
  const entityMap = new Map();
  const castingMatrix = {};

  const touchEntity = (key, type, id, shotId, priority = "P0", fallback = null) => {
    if (!entityMap.has(key)) {
      let exists = false;
      if (type === "stage_plate") exists = inventory.stages.has(id);
      else if (type === "insert_svg" || type === "hero_beat_svg") {
        const base = path.basename(String(id), ".svg");
        exists = inventory.shots.has(base);
      } else if (type === "cast") exists = inventory.cast.has(id);
      else if (type === "prop") exists = inventory.props.has(id);

      const status = exists ? "REUSE" : (priority === "P1" || fallback ? "DELTA_P1" : "DELTA_P0");
      entityMap.set(key, {
        key,
        type,
        id,
        status,
        priority: exists ? "LOCKED" : (status === "DELTA_P0" ? "P0" : "P1"),
        fallback: fallback || null,
        used_by_shots: [],
      });
    }
    const ent = entityMap.get(key);
    if (!ent.used_by_shots.includes(shotId)) ent.used_by_shots.push(shotId);
  };

  for (const s of shotList.shots || []) {
    const sid = s.id;
    const refs = [];
    if (s.stage_plate) {
      const k = `stage:${s.stage_plate}`;
      touchEntity(k, "stage_plate", s.stage_plate, sid, s.stage_priority || "P0", s.stage_fallback);
      refs.push(k);
    }
    for (const c of s.cast || []) {
      const k = `cast:${c}`;
      touchEntity(k, "cast", c, sid, "P0");
      refs.push(k);
    }
    for (const p of s.props || []) {
      const k = `prop:${p}`;
      const isRegisteredHandProp = Boolean(PROP_SCALE_REGISTRY && Object.prototype.hasOwnProperty.call(PROP_SCALE_REGISTRY, p));
      touchEntity(k, "prop", p, sid, isRegisteredHandProp ? "P0" : "P1", isRegisteredHandProp ? null : "baked_in_stage");
      refs.push(k);
    }
    for (const ins of s.inserts || []) {
      const k = `insert:${ins}`;
      touchEntity(k, "insert_svg", ins, sid, "P0");
      refs.push(k);
    }
    if (s.hero_beat_svg) {
      const k = `hero:${s.hero_beat_svg}`;
      touchEntity(k, "hero_beat_svg", s.hero_beat_svg, sid, s.hero_priority || "P0", s.hero_fallback);
      refs.push(k);
    }
    castingMatrix[sid] = refs;
  }

  const entities = [...entityMap.values()].sort((a, b) => {
    const order = { DELTA_P0: 0, DELTA_P1: 1, REUSE: 2 };
    return (order[a.status] ?? 9) - (order[b.status] ?? 9) || a.key.localeCompare(b.key);
  });

  const reuseCount = entities.filter((e) => e.status === "REUSE").length;
  const deltaP0Count = entities.filter((e) => e.status === "DELTA_P0").length;
  const deltaP1Count = entities.filter((e) => e.status === "DELTA_P1").length;
  const total = entities.length;

  const economyBudget = computeEconomyArtBudget(entities, shotList);

  return {
    schema: "cinevec.kitsu-breakdown/v1",
    project: shotList.project || "unnamed-project",
    fountain: fountainParsed ? { parser: fountainParsed.parser, sceneCount: fountainParsed.sceneCount } : null,
    summary: {
      shotCount: (shotList.shots || []).length,
      totalAssets: total,
      reuseCount,
      deltaP0Count,
      deltaP1Count,
      reusePct: total > 0 ? Math.round((reuseCount / total) * 100) : 100,
    },
    economy_art_budget: economyBudget,
    entities,
    casting_matrix: castingMatrix,
  };
}

/**
 * v39.0 Zoom-Safe Cloud-Lean Dual-Cel-Ink Economy Art Budget Planner (`computeEconomyArtBudget`):
 * Groups `DELTA_P0` wide stages, hero/ECU inserts, and character part-slots into `2x2` (4-in-1) multi-panel sheets
 * WHILE automatically promoting any `stage_plate` zoomed `> 1.35x` (or used in `CU` / `MCU` / `PORTRAIT_CU` / `OTS_REVERSE`)
 * to full-resolution `1x1` (`zoom_safe_1x1`) so Close-Ups never suffer quarter-panel softening!
 */
export function computeEconomyArtBudget(entities = [], shotList = null) {
  const deltaStages = entities.filter((e) => e.status === "DELTA_P0" && e.type === "stage_plate");
  const deltaInserts = entities.filter((e) => e.status === "DELTA_P0" && (e.type === "insert_svg" || e.type === "hero_beat_svg"));
  const deltaCast = entities.filter((e) => e.status === "DELTA_P0" && e.type === "cast");

  const zoomedStageIds = new Set();
  for (const s of shotList?.shots || []) {
    if (!s?.stage_plate) continue;
    const sz = String(s.size || "").toUpperCase();
    const gr = String(s.grammar || "").toUpperCase();
    const maxZoom = Number(s.max_zoom ?? s.cam_scale ?? 1);
    if (sz === "CU" || sz === "MCU" || sz === "OTS" || gr === "PORTRAIT_CU" || gr === "OTS_REVERSE" || maxZoom > 1.35) {
      zoomedStageIds.add(s.stage_plate);
    }
  }

  const chunk = (arr, size) => {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  };

  const zoomedStages = deltaStages.filter((e) => zoomedStageIds.has(e.id));
  const wideStages = deltaStages.filter((e) => !zoomedStageIds.has(e.id));

  const zoomSafeStageBatches = zoomedStages.map((e, idx) => ({
    batch_id: `stage_zoom_safe_${idx + 1}`,
    grid: "1x1",
    resolution_tier: "zoom_safe_1x1",
    kind: "stage",
    max_svg_kb_each: 125,
    panels: [e.id],
  }));

  const wideStageBatches = chunk(wideStages, 4).map((items, idx) => ({
    batch_id: `stage_sheet_${idx + 1}`,
    grid: items.length === 1 ? "1x1" : "2x2",
    resolution_tier: items.length === 1 ? "full_1x1" : "sheet_2x2",
    kind: "stage",
    max_svg_kb_each: 115,
    panels: items.map((e) => e.id),
  }));

  const stageBatches = [...zoomSafeStageBatches, ...wideStageBatches];

  const insertBatches = chunk(deltaInserts, 4).map((items, idx) => ({
    batch_id: `insert_sheet_${idx + 1}`,
    grid: items.length === 1 ? "1x1" : "2x2",
    kind: "hero",
    max_svg_kb_each: 115,
    panels: items.map((e) => e.id),
  }));

  const castPartBatches = deltaCast.map((c, idx) => ({
    batch_id: `cast_parts_${c.id || idx + 1}`,
    grid: "2x2",
    kind: "part_slots",
    max_svg_kb_each: 32,
    panels: [`${c.id}_headgear`, `${c.id}_torso`, `${c.id}_skirt`, `${c.id}_prop`],
  }));

  const naiveSingleCalls = deltaStages.length + deltaInserts.length + deltaCast.length * 3;
  const batchedCloudCalls = stageBatches.length + insertBatches.length + castPartBatches.length;
  const savedPct = naiveSingleCalls > 0 ? Math.round(((naiveSingleCalls - batchedCloudCalls) / naiveSingleCalls) * 100) : 0;

  return {
    mode: "v39_dual_cel_ink_hybrid",
    naiveSingleCalls,
    batchedCloudCalls,
    savedPct,
    zoomSafe1x1Stages: zoomedStages.map((e) => e.id),
    targetCallsPerAct: "3-6",
    maxStageSvgKB: 125,
    sheet_batches: [...stageBatches, ...insertBatches, ...castPartBatches],
  };
}

/**
 * Deterministic Gate `L4-SHOTLIST-COVERAGE`: verifies that P0 stage plates, inserts, hero cards,
 * and props declared in `01.5-shot-list.json` actually appear in `04-director-plan.json`.
 */
export function gateShotListCoverage(shotList, plan) {
  const gate = `L4-SHOTLIST-COVERAGE:${plan.project || shotList.project || "unknown"}`;
  const violations = [];

  const usedPlates = new Set((plan.shots || []).map((s) => s.stage_plate || s.stage_id).filter(Boolean));
  const usedSvgs = new Set(
    (plan.shots || [])
      .map((s) => s.svg ? path.basename(String(s.svg), ".svg") : null)
      .filter(Boolean)
  );
  const usedProps = new Set();
  for (const s of plan.shots || []) {
    for (const a of s.actors || []) {
      if (a.prop) usedProps.add(a.prop);
      for (const b of a.acting_beats || []) {
        if (b.prop) usedProps.add(b.prop);
      }
    }
  }

  const reqPlates = new Set();
  const reqSvgs = new Set();
  const reqProps = new Set();
  for (const s of shotList.shots || []) {
    if (s.stage_plate && (s.stage_priority || "P0") === "P0") reqPlates.add(s.stage_plate);
    for (const ins of s.inserts || []) reqSvgs.add(path.basename(String(ins), ".svg"));
    if (s.hero_beat_svg && (s.hero_priority || "P0") === "P0") reqSvgs.add(path.basename(String(s.hero_beat_svg), ".svg"));
    for (const p of s.props || []) {
      if (PROP_SCALE_REGISTRY && Object.prototype.hasOwnProperty.call(PROP_SCALE_REGISTRY, p)) {
        reqProps.add(p);
      }
    }
  }

  for (const pl of reqPlates) {
    if (!usedPlates.has(pl)) violations.push(`Missing committed P0 stage_plate '${pl}' in 04-director-plan.json.`);
  }
  for (const sv of reqSvgs) {
    if (!usedSvgs.has(sv)) violations.push(`Missing committed insert/hero SVG '${sv}' in 04-director-plan.json.`);
  }
  for (const pr of reqProps) {
    if (!usedProps.has(pr)) violations.push(`Missing committed prop '${pr}' in 04-director-plan.json.`);
  }

  return {
    gate,
    passed: violations.length === 0,
    metrics: {
      requiredPlates: reqPlates.size,
      requiredSvgs: reqSvgs.size,
      requiredProps: reqProps.size,
    },
    violations,
  };
}

/**
 * Run full breakdown CLI workflow on a production directory.
 */
export function runBreakdownOnDir(prodDir, opts = {}) {
  const abs = path.resolve(prodDir);
  const shotListPath = path.join(abs, "01.5-shot-list.json");
  if (!fs.existsSync(shotListPath)) {
    throw new Error(`Missing 01.5-shot-list.json in ${abs}`);
  }
  const shotList = JSON.parse(fs.readFileSync(shotListPath, "utf8"));
  const inventory = scanAssetInventory(abs);

  let fountainParsed = null;
  const fountainPath = opts.fountain
    ? path.resolve(opts.fountain)
    : fs.readdirSync(abs).filter((f) => f.endsWith(".fountain")).map((f) => path.join(abs, f))[0];
  if (fountainPath && fs.existsSync(fountainPath)) {
    fountainParsed = parseFountainWithLib(fs.readFileSync(fountainPath, "utf8"));
  }

  const breakdown = computeCastingBreakdown(shotList, inventory, fountainParsed);
  const outPath = path.join(abs, "01.8-production-breakdown.json");
  fs.writeFileSync(outPath, JSON.stringify(breakdown, null, 2), "utf8");
  return { outPath, breakdown };
}
