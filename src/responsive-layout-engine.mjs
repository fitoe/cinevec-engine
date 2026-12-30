/**
 * @cinevec/engine v50.0 — 16:9 Landscape + 9:16 Portrait (Douyin/TikTok/Shorts) + 1:1 Responsive Layout Engine (`responsive-layout-engine.mjs`)
 *
 * Automatically reflows ECharts, MathJax, Diagrams, Timelines, GeoMaps, Tech Demos, Science Sims,
 * Compare Split (`horizontal` -> `vertical` on 9:16!), Key Takeaway, and KPI Counters into platform safe zones
 * so ONE screenplay compiles cleanly into both 16:9 horizontal and 9:16 vertical short-form video!
 */

export const ASPECT_PROFILES = {
  "16:9": {
    aspect: "16:9",
    width: 1280,
    height: 720,
    orientation: "landscape",
    safe: { left: 48, right: 48, top: 36, bottom: 88 },
  },
  "9:16": {
    aspect: "9:16",
    width: 720,
    height: 1280,
    orientation: "portrait",
    // Leaves clearance for Douyin/TikTok/WeChat Channels right-side action buttons & bottom caption area!
    safe: { left: 36, right: 104, top: 136, bottom: 256 },
  },
  "1:1": {
    aspect: "1:1",
    width: 1080,
    height: 1080,
    orientation: "square",
    safe: { left: 48, right: 48, top: 56, bottom: 112 },
  },
};

export function resolveAspectProfile(aspect = "16:9") {
  return ASPECT_PROFILES[String(aspect || "16:9")] || ASPECT_PROFILES["16:9"];
}

/**
 * Compute responsive safe-zone box for a card inside `profile`.
 */
export function fitBoxToProfile(origBox, profile, slotIndex = 0, totalSlots = 1) {
  if (!profile || profile.aspect === "16:9") return origBox;
  const { width, height, safe } = profile;
  const safeW = width - safe.left - safe.right;
  const safeH = height - safe.top - safe.bottom;
  const gap = 22;
  const slotH = Math.floor((safeH - gap * (totalSlots - 1)) / Math.max(1, totalSlots));
  return {
    x: safe.left,
    y: safe.top + slotIndex * (slotH + gap),
    w: safeW,
    h: Math.max(180, slotH),
  };
}

/**
 * Adapt a shot's explainer/data/tech/geo overlays for the target aspect ratio (`"16:9"` | `"9:16"` | `"1:1"`).
 * Non-destructive: returns a new shot object if reflow was applied.
 */
export function adaptShotForAspect(shot, aspect = "16:9") {
  const profile = resolveAspectProfile(aspect);
  if (!shot || profile.aspect === "16:9") return shot;

  const next = { ...shot, aspect: profile.aspect };
  const activeCardKeys = [];
  for (const k of ["echarts", "math", "diagram", "timeline", "science_sim", "geomap", "code_block", "terminal", "ui_mockup"]) {
    if (next[k]) activeCardKeys.push(k);
  }

  const totalSlots = Math.max(1, activeCardKeys.length);
  activeCardKeys.forEach((k, idx) => {
    const val = next[k];
    if (Array.isArray(val)) {
      next[k] = val.map((item, j) => ({
        ...item,
        box: fitBoxToProfile(item?.box, profile, idx + j, totalSlots + val.length - 1),
      }));
    } else if (val && typeof val === "object") {
      const box = fitBoxToProfile(val.box, profile, idx, totalSlots);
      next[k] = {
        ...val,
        box,
        // Diagrams automatically switch from LR to TB on vertical 9:16 screens!
        ...(k === "diagram" && profile.orientation === "portrait" ? { direction: "TB" } : {}),
      };
    }
  });

  if (next.compare_split) {
    next.compare_split = {
      ...next.compare_split,
      layout: profile.orientation === "portrait" ? "vertical" : "horizontal",
      canvasWidth: profile.width,
      canvasHeight: profile.height,
      safe: profile.safe,
    };
  }
  if (next.key_takeaway) {
    next.key_takeaway = {
      ...next.key_takeaway,
      canvasWidth: profile.width,
      canvasHeight: profile.height,
      safe: profile.safe,
    };
  }
  if (Array.isArray(next.kpi_counters) && next.kpi_counters.length > 0) {
    const safeW = profile.width - profile.safe.left - profile.safe.right;
    const cols = profile.orientation === "portrait" ? Math.min(2, next.kpi_counters.length) : next.kpi_counters.length;
    const gap = 14;
    const cardW = Math.floor((safeW - gap * (cols - 1)) / cols);
    next.kpi_counters = next.kpi_counters.map((k, i) => ({
      ...k,
      x: profile.safe.left + (i % cols) * (cardW + gap),
      y: profile.safe.top + Math.floor(i / cols) * 124,
      w: cardW,
      h: 108,
    }));
  }
  if (next.audio_visualizer) {
    next.audio_visualizer = {
      ...next.audio_visualizer,
      box: {
        x: profile.safe.left,
        y: profile.height - profile.safe.bottom + 18,
        w: profile.width - profile.safe.left - profile.safe.right,
        h: 92,
      },
    };
  }

  return next;
}
