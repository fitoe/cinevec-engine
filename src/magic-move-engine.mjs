/**
 * @cinevec/engine v50.0 — Cross-Shot "Magic Move" Element Morphing Engine (`magic-move-engine.mjs`)
 *
 * Brings Apple Keynote / 3Blue1Brown-grade visual continuity to pure-vector cinema:
 * When two consecutive shots share any overlay element with the same `magic_id`
 * (`echarts`, `math`, `diagram`, `timeline`, `science_sim`, `geomap`, `code_block`, `terminal`, `ui_mockup`),
 * `applyMagicMoveToShot(shot, prevShot, localT)` smoothly interpolates its `{ x, y, w, h }` bounding box
 * from `prevShot`'s ending geometry to `shot`'s target geometry over `magic_move_duration` (default `0.65s`)!
 */

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const easeInOutCubic = (u) => {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

const MAGIC_SINGLE_KEYS = [
  "diagram",
  "timeline",
  "science_sim",
  "geomap",
  "code_block",
  "terminal",
  "ui_mockup",
];

const DEFAULT_BOXES = {
  echarts: { x: 140, y: 80, w: 1000, h: 520 },
  math: { x: 180, y: 120, w: 920, h: 280 },
  diagram: { x: 110, y: 95, w: 1060, h: 500 },
  timeline: { x: 80, y: 140, w: 1120, h: 420 },
  science_sim: { x: 140, y: 95, w: 1000, h: 500 },
  geomap: { x: 90, y: 64, w: 1100, h: 560 },
  code_block: { x: 110, y: 78, w: 1060, h: 530 },
  terminal: { x: 130, y: 100, w: 1020, h: 480 },
  ui_mockup: { x: 140, y: 76, w: 1000, h: 540 },
};

function resolveBox(cfg, kind) {
  const d = DEFAULT_BOXES[kind] || { x: 120, y: 80, w: 1040, h: 520 };
  const b = cfg?.box || {};
  return {
    x: Number.isFinite(Number(b.x)) ? Number(b.x) : d.x,
    y: Number.isFinite(Number(b.y)) ? Number(b.y) : d.y,
    w: Number.isFinite(Number(b.w)) ? Number(b.w) : d.w,
    h: Number.isFinite(Number(b.h)) ? Number(b.h) : d.h,
  };
}

/**
 * Extract all `magic_id -> { kind, box }` anchors declared on a shot.
 */
export function collectMagicMoveAnchors(shot) {
  const map = new Map();
  if (!shot || typeof shot !== "object") return map;

  for (const arrKey of ["echarts", "math"]) {
    const val = shot[arrKey];
    const list = Array.isArray(val) ? val : val ? [val] : [];
    for (const item of list) {
      if (item?.magic_id) {
        map.set(String(item.magic_id), { kind: arrKey, box: resolveBox(item, arrKey) });
      }
    }
  }
  for (const k of MAGIC_SINGLE_KEYS) {
    const item = shot[k];
    if (item?.magic_id) {
      map.set(String(item.magic_id), { kind: k, box: resolveBox(item, k) });
    }
  }
  return map;
}

/**
 * Compute raw interpolated box for a given `magic_id` between `prevShot` and `nextShot` at `localT`.
 */
export function interpolateMagicBox(fromBox, toBox, u) {
  const e = easeInOutCubic(u);
  return {
    x: Number((fromBox.x + (toBox.x - fromBox.x) * e).toFixed(1)),
    y: Number((fromBox.y + (toBox.y - fromBox.y) * e).toFixed(1)),
    w: Number((fromBox.w + (toBox.w - fromBox.w) * e).toFixed(1)),
    h: Number((fromBox.h + (toBox.h - fromBox.h) * e).toFixed(1)),
  };
}

/**
 * Apply cross-shot Magic Move morphing onto `shot` using `prevShot` when `localT < magic_move_duration`.
 * Returns `{ shot: morphedShot, activeIds: string[], u: number }`.
 */
export function applyMagicMoveToShot(shot, prevShot, localT = 0) {
  if (!shot || !prevShot) return { shot, activeIds: [], u: 1 };
  const morphDur = Math.max(0.15, Number(shot.magic_move_duration ?? 0.65));
  const t = Math.max(0, Number(localT || 0));
  if (t >= morphDur) return { shot, activeIds: [], u: 1 };

  const prevAnchors = collectMagicMoveAnchors(prevShot);
  if (prevAnchors.size === 0) return { shot, activeIds: [], u: 1 };

  const u = clamp01(t / morphDur);
  const activeIds = [];
  let cloned = null;
  const ensureClone = () => {
    if (!cloned) cloned = { ...shot };
    return cloned;
  };

  const morphItem = (item, kind) => {
    if (!item?.magic_id) return item;
    const prev = prevAnchors.get(String(item.magic_id));
    if (!prev) return item;
    activeIds.push(String(item.magic_id));
    const toBox = resolveBox(item, kind);
    return { ...item, box: interpolateMagicBox(prev.box, toBox, u) };
  };

  for (const arrKey of ["echarts", "math"]) {
    const val = shot[arrKey];
    if (!val) continue;
    if (Array.isArray(val)) {
      const nextArr = val.map((it) => morphItem(it, arrKey));
      if (activeIds.length > 0) ensureClone()[arrKey] = nextArr;
    } else {
      const nextItem = morphItem(val, arrKey);
      if (nextItem !== val) ensureClone()[arrKey] = nextItem;
    }
  }
  for (const k of MAGIC_SINGLE_KEYS) {
    if (!shot[k]) continue;
    const nextItem = morphItem(shot[k], k);
    if (nextItem !== shot[k]) ensureClone()[k] = nextItem;
  }

  return { shot: cloned || shot, activeIds, u };
}
