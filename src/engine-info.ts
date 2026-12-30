/**
 * @cinevec/engine v10.0 — Engine Version & Capability Registry
 */

export const CINEVEC_ENGINE_VERSION = "49.0.0";

export const ENGINE_CAPABILITIES = [
  "cinema_optics_luts",
  "stage_25d_hd2d",
  "full_body_rig_4view_visemes",
  "secondary_motion_physics",
  "painterly_lighting_ink_boil",
  "ots_shot_grammar",
  "painterly_environment_kit",
  "procedural_surface_textures",
  "declarative_storyboard_dsl",
  "broadcast_audio_ducking",
  "speaker_reactive_camera",
  "animated_props_vfx",
  "continuity_auditor",
  "production_manifest_edl",
  "multi_aspect_smart_reframe",
  "kinetic_karaoke_subtitles",
  "time_of_day_color_morph",
  "cast_archetype_registry",
  "story_tension_arc_advisor",
  "screenplay_parser_pipeline",
  "illustrated_part_slots_and_hand_gestures",
  "pose_cross_fade_and_dramatic_actions",
  "real_waveform_lipsync_and_foley",
  "one_command_produce_and_multi_aspect_mp4",
  "universal_flat_vector_actor_and_ai_svg_slots",
  "echarts_pure_svg_ssr",
  "science_explainer_mathjax_diagram_sim_suite",
] as const;

export type EngineCapability = (typeof ENGINE_CAPABILITIES)[number];
