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
    label: "Tier 2 · 视觉审查与辅助 (Neon Medium)",
    antigravityModel: "Gemini Neon (Medium)",
    workflowTier: "flash",
    envVar: "CINEVEC_MODEL_TIER2",
    roles: ["visual_critic", "lookdev_qa"],
  },
  tier3_detail: {
    id: "tier3_detail",
    label: "Tier 3 · 原著整理、SVG绘制、细节与制片胶水 (Helium Medium)",
    antigravityModel: "Gemini Helium (Medium)",
    workflowTier: "flash_lite",
    envVar: "CINEVEC_MODEL_TIER3",
    roles: ["stage_artist", "prop_artist", "verbatim_archivist", "micro_fixer", "asset_review_builder", "producer_runner", "subtitle_tuner", "cli_glue"],
  },
};

const ROLE_TO_TIER = new Map();
for (const [tierKey, spec] of Object.entries(STUDIO_MODEL_TIERS)) {
  for (const r of spec.roles) ROLE_TO_TIER.set(r, tierKey);
}

/**
 * Resolve the model identifier for a given studio role.
 * @param {string} role
 * @param {{ platform?: "antigravity" | "workflow" | "openai", env?: Record<string, string | undefined>, overrides?: Record<string, string> }} [opts]
 */
export function resolveRoleModel(role, opts = {}) {
  const platform = opts.platform || "antigravity";
  const env = opts.env || (typeof process !== "undefined" ? process.env : {});
  const overrides = opts.overrides || {};
  const tierKey = ROLE_TO_TIER.get(role) || "tier2_visual";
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
