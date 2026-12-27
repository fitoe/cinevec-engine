/**
 * @cinevec/engine v32.0 — L0 Executive Creative Bible (`00-creative-bible.json`)
 *
 * Locks all 11 high-level directorial & studio pillars BEFORE any script breakdown,
 * art department drawing, or visual choreography begins:
 *   1. world_setting           — Era, geography/climate, architecture, costume language, forbidden anachronisms
 *   2. tone_and_pov            — Tone profile, audience rating, narrative POV, dramatic intensity
 *   3. art_direction           — Art style preset, default artQuality (standard|high), ink contours, forbidden FX
 *   4. visual_motifs           — Recurring symbolic visual motifs across scenes/acts
 *   5. color_script            — Per-scene locked primary grade & warm/cool contrast plan
 *   6. emotional_arc_and_pacing— Per-scene emotion curve, tempo, min/max shot duration, climax beats
 *   7. cinematography_rules    — Aspect ratio, no zoom ping-pong, required shot grammars, impact cut floor
 *   8. acting_and_staging_bible— Character power angles, movement tempo, silhouette signatures, character arcs
 *   9. cast_design_sheet       — Locked character visual specs (age, build, palette, hair, outfit)
 *  10. spatial_geography       — Screen direction rules (e.g. escape L->R), location connections, time skips
 *  11. production_and_audio_plan— Adaptation fidelity, act structure, audio mode, TTS voice casting, 20% Hero budget
 */
import fs from "node:fs";
import path from "node:path";

export const CREATIVE_BIBLE_SCHEMA = "cinevec.creative-bible/v1";

export const REQUIRED_BIBLE_PILLARS = [
  "world_setting",
  "tone_and_pov",
  "art_direction",
  "visual_motifs",
  "color_script",
  "emotional_arc_and_pacing",
  "cinematography_rules",
  "acting_and_staging_bible",
  "cast_design_sheet",
  "spatial_geography",
  "production_and_audio_plan",
];

const PLACEHOLDER_RE = /^\s*(tbd|todo|placeholder|\?\?\?|待定)\s*$/i;

function isEmptyOrPlaceholder(val) {
  if (val === null || val === undefined) return true;
  if (typeof val === "string") return val.trim().length === 0 || PLACEHOLDER_RE.test(val);
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === "object") return Object.keys(val).length === 0;
  return false;
}

/**
 * Scaffold a complete 11-pillar `00-creative-bible.json` starter template for a new production.
 */
export function createCreativeBibleTemplate(opts = {}) {
  const title = opts.title || "Untitled Film";
  const slug = opts.slug || "untitled-film";
  const artQuality = opts.artQuality === "standard" ? "standard" : "high";
  return {
    schema: CREATIVE_BIBLE_SCHEMA,
    project: slug,
    title,
    approval: {
      status: "PENDING",
      approved_by: "",
      approved_at: "",
      notes: "等待总导演/用户审阅拍板 11 项创作大方向后，方可启动拆解、美术与分镜。",
    },
    world_setting: {
      era: "Medieval European Fairy Tale",
      geography_and_climate: "Snow-bound highland castle, sunlit rose courtyard, ancient dark pine forest",
      architecture_style: "Gothic stone arches, ebony-framed leaded windows, carved timber",
      costume_language: "Layered medieval royal gowns, hooded velvet cloaks, ranger leather tunics",
      forbidden_anachronisms: ["modern_plastic", "electric_bulbs", "zippers", "modern_furniture"],
    },
    tone_and_pov: {
      tone_profile: "classical_storybook_gothic_poetic",
      audience_rating: "all_ages_dramatic",
      narrative_pov: "omniscient_with_emotional_close_third",
      dramatic_intensity: "restrained_beauty_with_sharp_thriller_peaks",
    },
    art_direction: {
      artStyle: opts.artStyle || "storybook_cinema",
      vector_generation_protocol: "vector_native_ligne_claire_2tone_cel",
      default_art_quality: artQuality,
      ink_contour_color: "#241720",
      shading_method: "hard_edge_2tone_cel_blocks_plus_svg_gradients",
      forbidden_fx: ["feGaussianBlur", "synthetic_light_overlays", "indoor_snow_leak"],
      forbidden_vector_poisons: [
        "soft_airbrush_gradients",
        "volumetric_fog_haze_in_raster",
        "dense_micro_brick_or_leaf_speckles",
        "soft_radial_glow_halos",
        "watercolor_paper_grain",
      ],
    },
    visual_motifs: [
      { name: "Snow / Blood / Ebony", symbol: "Purity, sacrifice, and fate", colors: ["#F5F9FF", "#C90E22", "#140E1A"] },
      { name: "Frames & Mirrors", symbol: "Confinement, vanity, and truth", colors: ["#2EF2A8", "#D49B3E"] },
    ],
    color_script: {
      sc01: { primary_grade: "winter_cool", accent_grades: ["winter_warm"], contrast_intent: "Cold winter blue outside vs warm ember/crimson blood focal point" },
    },
    emotional_arc_and_pacing: {
      sc01: { emotion: "wistful_wonder_to_grief", tempo: "slow_breathing_with_sharp_prick_impact", min_shot_sec: 0.7, max_shot_sec: 7.0, climax_beat: "needle_prick_three_drops" },
    },
    cinematography_rules: {
      aspect_ratio: "16:9",
      resolution: "1280x720",
      fps: 24,
      no_zoom_pingpong: true,
      impact_cut_min_sec: 0.55,
      max_split_edit_offset_sec: 0.8,
      required_grammars: ["ESTABLISHING_WIDE", "OTS_REVERSE", "INSERT_ECU", "PORTRAIT_CU"],
    },
    acting_and_staging_bible: {
      protagonist: { power_angle: "eye_level_or_high_vulnerability", movement_tempo: "light_graceful_to_urgent", arc: "innocence_to_survival" },
    },
    cast_design_sheet: {
      protagonist: { age_feel: "young", build: "average", artStyle: "storybook_cinema", palette: ["#173C85", "#F0BE38", "#CC1A2A"] },
    },
    spatial_geography: {
      screen_direction_rules: { escape: "left_to_right", return_home: "right_to_left", confrontation_axis: "antagonist_left_victim_right" },
      location_connections: ["castle_window -> grand_mirror_hall -> sunlit_courtyard -> deep_forest"],
      time_skip_devices: ["candle_fade_to_black", "cradle_dissolve", "seasonal_light_shift"],
    },
    production_and_audio_plan: {
      adaptation_fidelity: "verbatim_100",
      act_structure: ["Act I"],
      audio_mode: "full_voice_and_bgm",
      tts_engine: "edge",
      voice_quality_tier: "standard",
      voice_casting: { narrator: "zh-CN-YunyangNeural" },
      bgm_moods: ["bgm_warm", "bgm_tense", "bgm_finale"],
      forbid_synthetic_oscillator_sfx: true,
      hero_budget_pct: 20,
      hero_art_quality: "high",
      hero_beat_ids: [],
    },
  };
}

/**
 * Deterministic L0 Hard Gate: validates all 11 Creative Bible pillars and optionally
 * cross-checks a compiled `04-director-plan.json` for drift against the locked bible.
 */
export function gateCreativeBible(bible, plan = null, opts = {}) {
  const violations = [];
  const warnings = [];
  if (!bible || typeof bible !== "object") {
    return {
      passed: false,
      gate: "L0-CREATIVE-BIBLE",
      violations: ["Missing or invalid 00-creative-bible.json object."],
      warnings: [],
      metrics: { pillarsPresent: 0, pillarsRequired: REQUIRED_BIBLE_PILLARS.length },
    };
  }

  if (bible.schema !== CREATIVE_BIBLE_SCHEMA) {
    violations.push(`[L0-SCHEMA] Expected schema '${CREATIVE_BIBLE_SCHEMA}', got '${bible.schema || "none"}'.`);
  }

  let pillarsPresent = 0;
  for (const pillar of REQUIRED_BIBLE_PILLARS) {
    if (isEmptyOrPlaceholder(bible[pillar])) {
      violations.push(`[L0-PILLAR-MISSING] Required creative bible pillar '${pillar}' is missing or empty.`);
    } else {
      pillarsPresent++;
    }
  }

  // Validate key sub-fields in critical pillars
  const ws = bible.world_setting || {};
  if (isEmptyOrPlaceholder(ws.era) || isEmptyOrPlaceholder(ws.architecture_style)) {
    violations.push("[L0-WORLD] world_setting must specify non-empty 'era' and 'architecture_style'.");
  }
  const tp = bible.tone_and_pov || {};
  if (isEmptyOrPlaceholder(tp.tone_profile) || isEmptyOrPlaceholder(tp.narrative_pov)) {
    violations.push("[L0-TONE] tone_and_pov must specify 'tone_profile' and 'narrative_pov'.");
  }
  const ad = bible.art_direction || {};
  if (isEmptyOrPlaceholder(ad.artStyle)) {
    violations.push("[L0-ART] art_direction must lock an 'artStyle' preset (e.g. 'storybook_cinema').");
  }
  if (ad.default_art_quality && !["standard", "high"].includes(ad.default_art_quality)) {
    violations.push(`[L0-ART] art_direction.default_art_quality must be 'standard' or 'high', got '${ad.default_art_quality}'.`);
  }
  if (!Array.isArray(bible.visual_motifs) || bible.visual_motifs.length === 0) {
    violations.push("[L0-MOTIFS] visual_motifs must declare at least 1 recurring visual/symbolic motif.");
  }
  const cs = bible.color_script || {};
  if (Object.keys(cs).length === 0) {
    violations.push("[L0-COLOR-SCRIPT] color_script must lock primary grades for at least 1 scene.");
  }
  const ep = bible.emotional_arc_and_pacing || {};
  if (Object.keys(ep).length === 0) {
    violations.push("[L0-PACING] emotional_arc_and_pacing must define emotion & tempo targets per scene.");
  }
  const cr = bible.cinematography_rules || {};
  if (cr.no_zoom_pingpong !== true) {
    warnings.push("[L0-CINEMATOGRAPHY] cinematography_rules.no_zoom_pingpong is not true — multi-angle enforcement weakened.");
  }
  const pa = bible.production_and_audio_plan || {};
  if (isEmptyOrPlaceholder(pa.adaptation_fidelity) || isEmptyOrPlaceholder(pa.audio_mode)) {
    violations.push("[L0-PRODUCTION] production_and_audio_plan must declare 'adaptation_fidelity' and 'audio_mode'.");
  }

  const approvalStatus = String(bible.approval?.status || "PENDING").toUpperCase();
  if (opts.requireApproval && approvalStatus !== "APPROVED") {
    violations.push(`[L0-APPROVAL] Creative Bible approval.status is '${approvalStatus}' (must be 'APPROVED' before production).`);
  } else if (approvalStatus !== "APPROVED") {
    warnings.push(`[L0-APPROVAL] Creative Bible is currently '${approvalStatus}' — awaiting user sign-off.`);
  }

  // Optional cross-check against compiled 04-director-plan.json
  let crossChecks = 0;
  if (plan && typeof plan === "object") {
    const lockedStyle = ad.artStyle;
    if (lockedStyle && plan.cast) {
      for (const [cid, spec] of Object.entries(plan.cast)) {
        crossChecks++;
        if (spec.artStyle && spec.artStyle !== lockedStyle) {
          violations.push(`[L0-STYLE-DRIFT] Cast '${cid}' uses artStyle '${spec.artStyle}' which drifts from locked bible artStyle '${lockedStyle}'.`);
        }
      }
    }
    if (Array.isArray(plan.shots)) {
      const planScenes = new Set(plan.shots.map((s) => s.scene).filter(Boolean));
      for (const sc of planScenes) {
        crossChecks++;
        if (!cs[sc]) {
          warnings.push(`[L0-COLOR-COVERAGE] Scene '${sc}' in director plan is not listed in bible color_script.`);
        }
      }
    }
  }

  // Optional Location Architecture Sheets consistency check (`bible.location_sheets`)
  const locSheets = bible.location_sheets || {};
  const locSheetCount = Object.keys(locSheets).length;
  for (const [locId, sheet] of Object.entries(locSheets)) {
    if (!sheet.wall_palette || !sheet.key_light_side) {
      violations.push(`[L0-LOCATION-SHEET] location_sheets.${locId} must specify 'wall_palette' and 'key_light_side' so multi-angle plates share unified architecture.`);
    }
  }

  return {
    passed: violations.length === 0,
    gate: `L0-CREATIVE-BIBLE:${bible.project || "unknown"}`,
    violations,
    warnings,
    metrics: {
      pillarsPresent,
      pillarsRequired: REQUIRED_BIBLE_PILLARS.length,
      approvalStatus,
      artStyle: ad.artStyle || "unset",
      artQuality: ad.default_art_quality || "high",
      colorScriptScenes: Object.keys(cs).length,
      locationSheets: locSheetCount,
      crossChecks,
    },
  };
}

export function loadAndGateCreativeBible(prodDir, opts = {}) {
  const abs = path.resolve(prodDir);
  const biblePath = path.join(abs, "00-creative-bible.json");
  if (!fs.existsSync(biblePath)) {
    return {
      exists: false,
      passed: false,
      gate: "L0-CREATIVE-BIBLE",
      violations: ["Missing 00-creative-bible.json — run `cinevec-studio init-bible <dir>` first."],
      warnings: [],
      metrics: { pillarsPresent: 0, pillarsRequired: REQUIRED_BIBLE_PILLARS.length },
    };
  }
  const bible = JSON.parse(fs.readFileSync(biblePath, "utf8"));
  const planPath = path.join(abs, "04-director-plan.json");
  const plan = fs.existsSync(planPath) ? JSON.parse(fs.readFileSync(planPath, "utf8")) : null;
  return { exists: true, biblePath, ...gateCreativeBible(bible, plan, opts) };
}

export function approveCreativeBible(prodDir, opts = {}) {
  const abs = path.resolve(prodDir);
  const biblePath = path.join(abs, "00-creative-bible.json");
  if (!fs.existsSync(biblePath)) {
    throw new Error(`Missing 00-creative-bible.json in ${abs}`);
  }
  const bible = JSON.parse(fs.readFileSync(biblePath, "utf8"));
  bible.approval = {
    status: opts.reject ? "REJECTED" : "APPROVED",
    approved_by: opts.by || "director",
    approved_at: new Date().toISOString(),
    notes: opts.note || (opts.reject ? "Rejected for revision" : "Approved for production"),
  };
  fs.writeFileSync(biblePath, JSON.stringify(bible, null, 2), "utf8");
  return { biblePath, approval: bible.approval };
}
