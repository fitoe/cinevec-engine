export type FlatActorBuild = "slim" | "average" | "stocky";
export type FlatActorOutfit = "bell_gown" | "jumpsuit" | "tunic" | "robe";
export type FlatActorView = "front" | "three_quarter" | "side" | "back";
export type FlatActorAction = "idle" | "walk" | "run" | "wave" | "talk" | "bow";

export interface FlatVectorPoseState {
  bobY: number;
  torsoLean: number;
  headTilt: number;
  lLegDeg: number;
  rLegDeg: number;
  lKneeDeg: number;
  rKneeDeg: number;
  lAnkleDeg: number;
  rAnkleDeg: number;
  lLegLiftY: number;
  rLegLiftY: number;
  lThighScaleY: number;
  rThighScaleY: number;
  lShinScaleY: number;
  rShinScaleY: number;
  lArmDeg: number;
  lForearmDeg: number;
  rArmDeg: number;
  rForearmDeg: number;
  lArmScaleY: number;
  rArmScaleY: number;
  skirtScaleX: number;
  skirtSkewX: number;
  capeAngle: number;
  mouthOpen: number;
  blink: boolean;
  /** Guaranteed Z-order contract: which arm & leg sit behind vs in front of torso */
  leftArmLayer: "front" | "back";
  rightArmLayer: "front" | "back";
  leftLegLayer: "front" | "back";
  rightLegLayer: "front" | "back";
  /** Perspective eye radii for front / 3-4 views */
  nearEyeRx: number;
  farEyeRx: number;
}

/**
 * Pure deterministic 2D flat-vector kinematics evaluator (zero-dep, Node 24 native-runnable).
 * Enforces all visually verified rules:
 *  - Side & 3/4 elbows ALWAYS bend forward (`forearmDeg <= 0`), NEVER backward.
 *  - Front & back walk/run arms NEVER cross inward over the stomach (`lArmDeg >= 0`, `rArmDeg <= 0`).
 *  - 3/4 view facing right (+X): screen-left arm is NEAR (in front), screen-right arm is FAR (behind),
 *    and `farEyeRx < nearEyeRx`.
 *  - Wave uses a happy smile (`mouthOpen === 0`); only talk opens mouth unless overridden by `speechLevel`.
 */
export function evaluateFlatVectorPose(
  view: FlatActorView,
  action: FlatActorAction,
  t: number,
  speechLevel?: number
): FlatVectorPoseState {
  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const isFrontOrBack = view === "front" || view === "back";

  const speedFreq = action === "run" ? 9.4 : 6.0;
  const pL = t * speedFreq;
  const pR = pL + Math.PI;
  const sw = Math.sin(pL);
  const cw = Math.cos(pL);
  const bowP = action === "bow" ? 0.5 - 0.5 * Math.cos(t * 2.8) : 0;

  const bobY =
    action === "run"
      ? -Math.abs(cw) * 14 - 4
      : action === "walk"
      ? -Math.abs(cw) * 8
      : action === "bow"
      ? bowP * 18
      : Math.sin(t * 2.4) * 2.5;

  const torsoLean =
    action === "run"
      ? isSide
        ? 13
        : isThreeQ
        ? 7
        : sw * 3.2
      : action === "walk"
      ? isSide
        ? 5.5
        : isThreeQ
        ? 3
        : sw * 2.0
      : action === "bow"
      ? (isSide ? 18 : isThreeQ ? 10 : 0) * bowP
      : isSide
      ? Math.sin(t * 1.8) * 1.2
      : 0;

  const headTilt =
    action === "wave"
      ? -4 + Math.sin(t * 3.0) * 3
      : action === "talk"
      ? -3 + Math.sin(t * 4.2) * 2
      : action === "run"
      ? -5
      : action === "bow"
      ? (isFrontOrBack ? 5 : 14) * bowP
      : action === "walk"
      ? isSide
        ? 2
        : 0
      : Math.sin(t * 1.5) * 1.5;

  // True 2-bone articulated leg kinematics (Hip -> Thigh -> Knee -> Shin -> Ankle/Foot)
  // Anatomical rule: in side & 3/4 views facing +X, human knees ALWAYS bend backward (kneeDeg >= 0).
  const isMoving = action === "walk" || action === "run";
  const isRun = action === "run";
  let lLegDeg = -3;
  let rLegDeg = 3;
  let lKneeDeg = 0;
  let rKneeDeg = 0;
  let lAnkleDeg = 0;
  let rAnkleDeg = 0;

  if (!isFrontOrBack) {
    if (isMoving) {
      const thighAmp = isRun ? (isSide ? 44 : 36) : isSide ? 28 : 22;
      const swingKneeAmp = isRun ? (isSide ? 68 : 54) : isSide ? 42 : 34;
      const pushKneeAmp = isRun ? (isSide ? 32 : 24) : isSide ? 18 : 14;
      const baseKnee = isRun ? 12 : 6;
      lLegDeg = -Math.sin(pL) * thighAmp;
      rLegDeg = -Math.sin(pR) * thighAmp;
      lKneeDeg = baseKnee + Math.max(0, Math.cos(pL)) * swingKneeAmp + Math.max(0, -Math.sin(pL)) * pushKneeAmp;
      rKneeDeg = baseKnee + Math.max(0, Math.cos(pR)) * swingKneeAmp + Math.max(0, -Math.sin(pR)) * pushKneeAmp;
      lAnkleDeg = -(lLegDeg + lKneeDeg) * (isRun ? 0.45 : 0.55);
      rAnkleDeg = -(rLegDeg + rKneeDeg) * (isRun ? 0.45 : 0.55);
    } else {
      lLegDeg = isSide ? -4 : -3;
      rLegDeg = isSide ? 4 : 3;
      lKneeDeg = action === "bow" ? 4 + 10 * bowP : 4;
      rKneeDeg = action === "bow" ? 4 + 10 * bowP : 4;
      lAnkleDeg = -(lLegDeg + lKneeDeg);
      rAnkleDeg = -(rLegDeg + rKneeDeg);
    }
  } else if (isMoving) {
    lLegDeg = -2 + Math.sin(pL) * 2.5;
    rLegDeg = 2 + Math.sin(pR) * 2.5;
  }

  const lLegLiftY = isFrontOrBack && isMoving ? -Math.max(0, Math.sin(pL)) * (isRun ? 16 : 11) : 0;
  const rLegLiftY = isFrontOrBack && isMoving ? -Math.max(0, Math.sin(pR)) * (isRun ? 16 : 11) : 0;
  const lThighScaleY = isFrontOrBack && isMoving ? 1 - Math.max(0, Math.sin(pL)) * (isRun ? 0.22 : 0.14) : 1.0;
  const rThighScaleY = isFrontOrBack && isMoving ? 1 - Math.max(0, Math.sin(pR)) * (isRun ? 0.22 : 0.14) : 1.0;
  const lShinScaleY = isFrontOrBack && isMoving ? 1 - Math.max(0, Math.cos(pL)) * (isRun ? 0.28 : 0.18) : 1.0;
  const rShinScaleY = isFrontOrBack && isMoving ? 1 - Math.max(0, Math.cos(pR)) * (isRun ? 0.28 : 0.18) : 1.0;

  const lArmScaleY = isFrontOrBack && (action === "walk" || action === "run") ? 0.94 + sw * 0.08 : 1.0;
  const rArmScaleY = isFrontOrBack && (action === "walk" || action === "run") ? 0.94 - sw * 0.08 : 1.0;

  let lArmDeg = 11;
  let lForearmDeg = 5;
  let rArmDeg = -11;
  let rForearmDeg = -5;

  if (action === "bow") {
    lArmDeg = 28 * bowP;
    lForearmDeg = -16 * bowP;
    rArmDeg = -28 * bowP;
    rForearmDeg = isFrontOrBack ? 16 * bowP : -12 * bowP;
  } else if (action === "wave") {
    lArmDeg = 12;
    lForearmDeg = isFrontOrBack ? 6 : -10;
    rArmDeg = -142 + Math.sin(t * 7.2) * 10;
    rForearmDeg = -18 + Math.sin(t * 7.2) * 14;
  } else if (action === "talk") {
    lArmDeg = isThreeQ ? 18 : 13;
    lForearmDeg = isThreeQ || isSide ? -12 : 6;
    rArmDeg = -18 + Math.sin(t * 4.2) * 6;
    rForearmDeg = -58 + Math.sin(t * 4.2) * 10;
  } else if (action === "run") {
    if (isFrontOrBack) {
      lArmDeg = 15 + sw * 5;
      lForearmDeg = 6;
      rArmDeg = -15 + sw * 5;
      rForearmDeg = -6;
    } else {
      // Contralateral run: arm swings opposite to same-side leg (lLegDeg = -sw*amp -> lArmDeg = +sw*amp)
      lArmDeg = sw * 36 + 4;
      lForearmDeg = -74;
      rArmDeg = -sw * 36 + 4;
      rForearmDeg = -74;
    }
  } else if (action === "walk") {
    if (isFrontOrBack) {
      lArmDeg = 13 + sw * 4;
      lForearmDeg = 4;
      rArmDeg = -13 + sw * 4;
      rForearmDeg = -4;
    } else if (isThreeQ) {
      lArmDeg = 14 + sw * 14;
      lForearmDeg = -18;
      rArmDeg = -12 - sw * 14;
      rForearmDeg = -22;
    } else {
      // Contralateral walk: when far leg (lLeg) steps forward (-sw), far arm (lArm) swings back (+sw)
      lArmDeg = sw * 24;
      lForearmDeg = -22 - Math.max(0, -sw) * 14;
      rArmDeg = -sw * 24;
      rForearmDeg = -22 - Math.max(0, sw) * 14;
    }
  } else {
    lArmDeg = isSide ? 4 : 11;
    lForearmDeg = isSide || isThreeQ ? -10 : 5;
    rArmDeg = isSide ? -4 : -11;
    rForearmDeg = isSide || isThreeQ ? -12 : -5;
  }

  const mouthOpen =
    speechLevel !== undefined
      ? speechLevel
      : action === "talk"
      ? 0.55 + 0.45 * Math.abs(Math.sin(t * 9.5))
      : 0;
  const blink = t % 3.2 > 3.06;

  const skirtScaleX = action === "bow" ? 1.0 + 0.14 * bowP : action === "run" && isSide ? 1.12 : 1.0;
  const skirtSkewX = action === "run" && isSide ? -sw * 8 : action === "walk" && isSide ? -sw * 4 : 0;
  const capeAngle = torsoLean * 0.5 - (isSide ? (action === "run" ? 26 : 12) + sw * 4 : 0);

  const leftArmLayer: "front" | "back" = isSide ? "back" : "front";
  const rightArmLayer: "front" | "back" = isThreeQ ? "back" : "front";
  const leftLegLayer: "front" | "back" = isSide ? "back" : "front";
  const rightLegLayer: "front" | "back" = isThreeQ ? "back" : "front";

  return {
    bobY,
    torsoLean,
    headTilt,
    lLegDeg,
    rLegDeg,
    lKneeDeg,
    rKneeDeg,
    lAnkleDeg,
    rAnkleDeg,
    lLegLiftY,
    rLegLiftY,
    lThighScaleY,
    rThighScaleY,
    lShinScaleY,
    rShinScaleY,
    lArmDeg,
    lForearmDeg,
    rArmDeg,
    rForearmDeg,
    lArmScaleY,
    rArmScaleY,
    skirtScaleX,
    skirtSkewX,
    capeAngle,
    mouthOpen,
    blink,
    leftArmLayer,
    rightArmLayer,
    leftLegLayer,
    rightLegLayer,
    nearEyeRx: 5.2,
    farEyeRx: isThreeQ ? 4.1 : 5.2,
  };
}
