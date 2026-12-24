export {
  evaluateCinemaCamera,
  planeTransform,
  dampedSpringProgress,
  type CameraImpulseSpec,
  type CinemaCameraInput,
  type CinemaCameraState,
} from "./camera";

export {
  DirectorShell,
  mountDirectorShell,
  type EpisodeConfig,
  type DirectorShellProps,
} from "./director-shell";

export {
  CinemaOpticsLayer,
  RackFocusPlane,
  evaluateAdvancedCamera,
  type FilmLutPreset,
  type CinemaOpticsProps,
  type DollyZoomState,
} from "./cinema-optics";

export {
  Stage25D,
  type Stage25DProps,
  type Stage25DCameraSpec,
  type Camera3DPreset,
} from "./stage-25d";

export {
  FullBodyRig,
  solveAnatomicalIK,
  resolveCharacterView,
  type FullBodyRigProps,
  type CharacterSkin,
  type RigAction,
  type RigView,
  type RigEmotion,
} from "./full-body-rig";

export {
  BrollShot,
  type BrollShotProps,
  type BrollPreset,
} from "./broll-library";

export {
  ExpositionMontage,
  type ExpositionMontageProps,
  type ExpositionMode,
} from "./exposition-montage";

export {
  CrowdLayer,
  type CrowdLayerProps,
  type CrowdMode,
} from "./crowd-layer";

export {
  CinemaStageCamera,
  DepthLayer,
  type CinemaShotPreset,
  type DepthBand,
  type CinemaStageCameraProps,
} from "./cinema-stage-camera";

export {
  CinemaFilmComposer,
  computeFilmDuration,
  type CinemaTransitionKind,
  type ComposerShotSpec,
  type ComposerVoiceCue,
  type ComposerSfxCue,
  type ComposerBgmSpec,
  type CinemaFilmComposerProps,
} from "./film-composer";

export {
  AtmosphereFX,
  type AtmospherePreset,
  type AtmosphereFXProps,
} from "./atmosphere-fx";

export {
  evaluateSpeechEnvelope,
  auditPacingRhythm,
  type PacingAuditResult,
} from "./audio-sync";

export {
  evaluateWalkPath,
  TwoShotDialogue,
  type WalkPathSpec,
  type WalkPathState,
  type TwoShotActor,
  type TwoShotDialogueProps,
} from "./choreography";

export {
  COLOR_SCRIPTS,
  getColorScript,
  type ColorScriptMood,
  type ColorScriptPalette,
} from "./color-script";

export {
  CinemaTitleCard,
  EndCreditsRoll,
  type CinemaTitleCardProps,
  type EndCreditsRollProps,
} from "./title-cards";

export {
  RiveActor,
  type RiveActorProps,
  type RiveFraming,
} from "./rive-actor";

export {
  SpineActor,
  type SpineActorProps,
} from "./spine-actor";

// ===== v3.0 PAINTERLY CINEMA, SECONDARY MOTION & SHOT GRAMMAR =====
export {
  evaluateSpring,
  evaluateAnticipation,
  evaluateSquashStretch,
  evaluateClothWave,
  evaluateMicroMotion,
  type SpringSpec,
  type SquashStretchResult,
  type ClothWaveResult,
  type MicroMotionState,
} from "./secondary-motion";

export {
  PainterlyInkFilter,
  DirectionalCastShadow,
  AtmosphericLightPool,
  type PainterlyInkDefsProps,
  type DirectionalCastShadowProps,
  type AtmosphericLightPoolProps,
} from "./lighting-2d";

export {
  OverTheShoulderShot,
  type OTSActorSpec,
  type OverTheShoulderShotProps,
} from "./shot-grammar";

export {
  StarrySkyBackdrop,
  AtmosphericMountains,
  GothicArchInterior,
  EnchantedForestLayer,
  type StarrySkyBackdropProps,
  type AtmosphericMountainsProps,
  type GothicArchInteriorProps,
  type EnchantedForestLayerProps,
} from "./environment-kit";

// ===== v4.0 STORYBOARD COMPILER DSL & SMOOTH AUDIO DUCKING =====
export {
  compileStoryboard,
  type StoryboardVoiceBinding,
  type StoryboardBeatSpec,
  type CompiledStoryboard,
} from "./storyboard-dsl";

export {
  evaluateAudioDucking,
  type AudioDuckingCue,
  type AudioDuckingOptions,
} from "./sound-design";

// ===== v5.0 SPEAKER-REACTIVE CAMERA, PROPS VFX & CONTINUITY AUDITOR =====
export {
  evaluateSpeakerTrackCamera,
  evaluateImpactShake,
  type SpeakerTarget,
  type SpeakerTrackCameraState,
  type ImpactShakeResult,
} from "./camera-beats";

export {
  GlowingLantern,
  MagicAuraRing,
  LightLeakOverlay,
  type GlowingLanternProps,
  type MagicAuraRingProps,
  type LightLeakOverlayProps,
} from "./cinema-props";

export {
  auditFilmContinuity,
  type ContinuityShotMeta,
  type ContinuityAuditReport,
} from "./continuity-audit";

// ===== v6.0 PAINTERLY SURFACE TEXTURES & FEATURE-FILM CRAFT =====
export {
  WoodPlankPattern,
  StoneMasonryPattern,
  RoyalDamaskPattern,
  type WoodPlankPatternProps,
  type StoneMasonryPatternProps,
  type RoyalDamaskPatternProps,
} from "./surface-textures";

// ===== v7.0 MULTI-VISEME LIP-SYNC, SCENE TEMPLATES & PRODUCTION MANIFEST =====
export {
  evaluateViseme,
  type VisemeShape,
  type VisemeState,
} from "./viseme-engine";

export {
  CinematicSceneShell,
  HearthInteriorTemplate,
  type CinematicSceneShellProps,
  type HearthInteriorTemplateProps,
} from "./scene-templates";

export {
  formatTimecode,
  exportFilmManifest,
  type ManifestShotEntry,
  type ManifestDialogueEntry,
  type FilmProductionManifest,
} from "./manifest-export";

// ===== v8.0 MULTI-ASPECT DELIVERY, KINETIC SUBTITLES & TIME-OF-DAY =====
export {
  DELIVERY_PRESETS,
  computeSmartReframe,
  type DeliveryPresetId,
  type DeliveryPreset,
  type SmartReframeTransform,
} from "./delivery-presets";

export {
  KineticSubtitleBar,
  tokenizeSubtitle,
  evaluateActiveWordIndex,
  type KineticSubtitleStyle,
  type KineticSubtitleProps,
} from "./kinetic-subtitles";

export {
  lerpHexColor,
  interpolateColorScript,
  evaluateSunArc,
  type CelestialArcPoint,
} from "./time-of-day";

// ===== v9.0 CAST ARCHETYPE REGISTRY & STORY TENSION ARC ENGINE =====
export {
  CAST_ARCHETYPES,
  createCharacterSkin,
  type CastArchetypeId,
} from "./cast-archetypes";

export {
  evaluateStoryTension,
  suggestCameraForTension,
  suggestMoodForTension,
  type StoryArcTemplate,
} from "./emotion-arc";

// ===== v10.0 SCREENPLAY PARSER & ENGINE CAPABILITY REGISTRY =====
export {
  estimateReadingFrames,
  parseScreenplay,
  type ParsedDialogueLine,
  type ParsedSceneBlock,
} from "./script-parser";

export {
  CINEVEC_ENGINE_VERSION,
  ENGINE_CAPABILITIES,
  type EngineCapability,
} from "./engine-info";

// ===== v11.0 ILLUSTRATED CHARACTER BEAUTY, PART SLOTS & HAND GESTURES =====
export {
  resolveHandGesture,
  buildHandGesturePath,
  type HandGesture,
} from "./hand-gestures";

// ===== v12.0 POSE CROSS-FADE BLENDING & DRAMATIC ACTING MOTIONS =====
export {
  blendPoses,
  evaluateActionTimeline,
  type ActionKeyframe,
  type BlendedActionState,
} from "./pose-blending";

// ===== v13.0 REAL AUDIO-WAVEFORM LIP-SYNC & FOLEY SOUNDSCAPE =====
export {
  evaluateRealSpeechEnvelope,
  type AudioEnvelopeMap,
  type RealLipSyncOptions,
} from "./audio-envelope";

export {
  AMBIENT_BED_PRESETS,
  planFoleyCues,
  type AmbientBedSpec,
  type FoleyEventKind,
  type FoleyEventSpec,
} from "./foley-engine";

export {
  ShotCamera,
  CharacterLOD,
  resolveCharacterLOD,
  type ShotFraming,
  type CharacterLodTier,
  type ShotCameraProps,
  type CharacterLODProps,
} from "./shot-camera";

export {
  FlatVectorActor,
  evaluateFlatVectorPose,
  type FlatActorSpec,
  type FlatActorColors,
  type FlatActorBuild,
  type FlatActorOutfit,
  type FlatActorView,
  type FlatActorAction,
  type FlatHeadSlot,
  type FlatHandPropSlot,
  type FlatVectorPoseState,
  type FlatVectorActorProps,
} from "./flat-vector-actor";

export {
  gateSceneScript,
  gateDirectorPlan,
  gateVectorAssetSvg,
  gateRigAndCameraCompliance,
  gateVisualCriticScore,
  type GateResult,
  type SceneBeat,
  type SceneScriptSpec,
  type DirectorShotSpec,
  type DirectorPlanSpec,
  type CriticRubric,
} from "./studio-gates";
