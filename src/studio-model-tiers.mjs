/**
 * Studio Model Tier Router — Scientific 4-Tier Allocation (Platform-Agnostic + Antigravity Medium Defaults)
 *
 * Principle (Information Entropy & Error Propagation):
 *   Tier 1 (Creative / High-Judgment): Writers' Room + Executive Director -> sets ceiling (~15% calls)
 *   Tier 2 (Visual / Aesthetic):       Location Stage Artists + Independent Critic QA -> guards visual floor (~35% calls)
 *   Tier 3 (Detail / Fast Execution):  Micro-Fixer, Asset Review Builder, CLI/Audio Runner -> high-frequency glue (~50% calls)
 *   Tier 0 (Deterministic Compiler):   StoryIR -> DirectorPlan, Actor SVG Rig, Stage Library, DirectorShell -> 0 LLM, 100% stable
 */

export const STUDIO_MODEL_TIERS = {
  tier0_compiler: {
    id: "tier0_compiler",
    label: "Tier 0 · 确定性编译器 (0 LLM)",
    antigravityModel: null,
    workflowTier: null,
    envVar: null,
    roles: ["story_ir_compiler", "actor_rig_renderer", "director_shell_assembler", "hard_gate_validator"],
  },
  tier1_creative: {
    id: "tier1_creative",
    label: "Tier 1 · 分镜导演编排 (Neon Medium 省Token默认; 按需 CINEVEC_MODEL_TIER1 升配 Carbon)",
    antigravityModel: "Gemini Neon (Medium)",
    workflowTier: "flash",
    envVar: "CINEVEC_MODEL_TIER1",
    roles: ["writers_room", "showrunner", "director", "story_ir_author"],
  },
  tier2_visual: {
    id: "tier2_visual",
    label: "Tier 2 · 场景/道具SVG绘制与视觉审查 (Neon Medium 默认高画质)",
    antigravityModel: "Gemini Neon (Medium)",
    workflowTier: "flash",
    envVar: "CINEVEC_MODEL_TIER2",
    roles: ["stage_artist", "prop_artist", "visual_critic", "lookdev_qa"],
  },
  tier3_detail: {
    id: "tier3_detail",
    label: "Tier 3 · 原著整理、细节与制片胶水 (Helium Medium; 可选 CINEVEC_ART_QUALITY=standard 省Token绘图)",
    antigravityModel: "Gemini Helium (Medium)",
    workflowTier: "flash_lite",
    envVar: "CINEVEC_MODEL_TIER3",
    roles: ["verbatim_archivist", "micro_fixer", "asset_review_builder", "producer_runner", "subtitle_tuner", "cli_glue"],
  },
};

export const ART_QUALITY_PRESETS = {
  high: {
    id: "high",
    label: "高画质（默认 · Neon Medium，15-22KB 电影级精绘）",
    tier: "tier2_visual",
    antigravityModel: "Gemini Neon (Medium)",
    workflowTier: "flash",
  },
  standard: {
    id: "standard",
    label: "标准省流画质（可选 · Helium Medium，极速省 Token）",
    tier: "tier3_detail",
    antigravityModel: "Gemini Helium (Medium)",
    workflowTier: "flash_lite",
  },
};

const ART_ROLES = new Set(["stage_artist", "prop_artist"]);

const ROLE_TO_TIER = new Map();
for (const [tierKey, spec] of Object.entries(STUDIO_MODEL_TIERS)) {
  for (const r of spec.roles) ROLE_TO_TIER.set(r, tierKey);
}

/**
 * Resolve the model identifier for a given studio role.
 * @param {string} role
 * @param {{ platform?: "antigravity" | "workflow" | "openai", artQuality?: "high" | "standard", env?: Record<string, string | undefined>, overrides?: Record<string, string> }} [opts]
 */
export function resolveRoleModel(role, opts = {}) {
  const platform = opts.platform || "antigravity";
  const env = opts.env || (typeof process !== "undefined" ? process.env : {});
  const overrides = opts.overrides || {};
  const artQuality = String(opts.artQuality || env.CINEVEC_ART_QUALITY || "high").toLowerCase();
  let tierKey = ROLE_TO_TIER.get(role) || "tier2_visual";
  if (ART_ROLES.has(role) && artQuality === "standard") {
    tierKey = "tier3_detail";
  }
  const tier = STUDIO_MODEL_TIERS[tierKey];

  if (tierKey === "tier0_compiler") {
    return { tier: tierKey, model: null, deterministic: true };
  }

  if (overrides[tierKey]) {
    return { tier: tierKey, model: overrides[tierKey], deterministic: false };
  }
  if (tier.envVar && env[tier.envVar]) {
    return { tier: tierKey, model: env[tier.envVar], deterministic: false };
  }

  if (platform === "antigravity") {
    return { tier: tierKey, model: tier.antigravityModel, deterministic: false };
  }
  if (platform === "workflow") {
    return { tier: tierKey, model: tier.workflowTier, deterministic: false };
  }

  // Generic OpenAI-compatible CLI fallback
  if (tierKey === "tier2_visual" && env.CINEVEC_CRITIC_MODEL) {
    return { tier: tierKey, model: env.CINEVEC_CRITIC_MODEL, deterministic: false };
  }
  return {
    tier: tierKey,
    model: env.CINEVEC_MODEL || tier.antigravityModel,
    deterministic: false,
  };
}

export function describeModelRoutingTable(env = typeof process !== "undefined" ? process.env : {}) {
  return Object.values(STUDIO_MODEL_TIERS).map((t) => ({
    tier: t.id,
    label: t.label,
    antigravity: (t.envVar && env[t.envVar]) || t.antigravityModel || "0 LLM (Deterministic)",
    workflowTier: t.workflowTier || "0 LLM",
    envVar: t.envVar || "-",
    roles: t.roles,
  }));
}
