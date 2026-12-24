/**
 * @cinevec/engine — Locked Pure-Vector Character & Snappy Cinema Camera Runtime (v15.2)
 *
 * Single source of truth for BOTH browser HTML5 previews and Node/Remotion builds.
 * Guarantees:
 *  - Zero backward elbows (`forearmDeg <= 0` in side & 3/4 views)
 *  - Zero forward-hyperextended knees (`kneeDeg >= 0` in side & 3/4 views)
 *  - Contralateral walk/run swing (zero ipsilateral "顺拐")
 *  - Correct near/far arm & leg Z-order in side and 3/4 views
 *  - Unified native pure-vector head+body with subtle thin talking mouths
 *  - Snappy, decisive cinema camera curves (`easeOutQuart` settle + composed hold)
 */

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a, b, p) {
  return a + (b - a) * clamp01(p);
}

/** Snappy cinema ease with zero-jerk start: smooth launch, brisk arrival, clean settle */
export function easeOutQuart(p) {
  p = clamp01(p);
  // Subtle S-entry over first 8% avoids jump right at dissolve start, then snaps briskly into settle
  const s = p * p * (3 - 2 * p);
  const q = 1 - Math.pow(1 - p, 4);
  return p < 0.15 ? lerp(s, q, p / 0.15) : q;
}

/**
 * Evaluates a decisive, snappy cinema camera transform for a 1280x720 stage.
 * Moves briskly in the first `moveFraction` (default 52%) of the shot and holds cleanly on composition.
 */
export function evaluateSnappyCamera(cam, localT, duration) {
  const pRaw = clamp01(localT / Math.max(0.05, duration));
  const moveFrac = /whip|punch/i.test(cam) ? 0.28 : /snap/i.test(cam) ? 0.42 : 0.55;
  const e = easeOutQuart(clamp01(pRaw / moveFrac));
  let s = 1.04;
  let tx = 0;
  let ty = 0;
  let rot = 0;

  if (/crane_down/i.test(cam)) {
    s = lerp(1.22, 1.0, e);
    ty = lerp(-56, 4, e);
  } else if (/crane_up/i.test(cam)) {
    s = lerp(1.18, 1.0, e);
    ty = lerp(48, -6, e);
  } else if (/whip_pan|whip_push/i.test(cam)) {
    s = lerp(1.04, 1.18, e);
    tx = lerp(-54, 14, e);
  } else if (/punch|pulse_zoom/i.test(cam)) {
    s = lerp(1.02, 1.24, e);
  } else if (/snap_push|dolly_in|push/i.test(cam)) {
    s = lerp(1.0, 1.16, e);
    ty = lerp(6, -8, e);
  } else if (/pull_back/i.test(cam)) {
    s = lerp(1.20, 1.0, e);
  } else if (/pan_right|track/i.test(cam)) {
    s = 1.10;
    tx = lerp(-58, 52, e);
  } else if (/pan_left/i.test(cam)) {
    s = 1.10;
    tx = lerp(58, -52, e);
  } else if (/tilt_down/i.test(cam)) {
    s = 1.14;
    ty = lerp(-46, 44, e);
  } else if (/handheld/i.test(cam)) {
    s = lerp(1.06, 1.18, e);
    tx = Math.sin(localT * 42) * 5.0 + Math.cos(localT * 29) * 2.5;
    ty = Math.cos(localT * 37) * 3.8;
    rot = Math.sin(localT * 23) * 0.65;
  } else if (/macro|soft_zoom/i.test(cam)) {
    s = lerp(1.04, 1.18, e);
    tx = lerp(-18, 12, e);
  }

  return {
    scale: s,
    tx,
    ty,
    rot,
    svgTransform: `translate(640,360) rotate(${rot.toFixed(2)}) scale(${s.toFixed(3)}) translate(${(-640 - tx).toFixed(1)},${(-360 - ty).toFixed(1)})`,
  };
}

/**
 * Locked v15.1 biomechanical pose solver (mirrors `src/flat-vector-pose.ts` 1:1).
 */
export function evaluateFlatVectorPose(view, action, t, speechLevel) {
  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const isFrontOrBack = view === "front" || view === "back";
  const isRun = action === "run";
  const isMoving = action === "walk" || isRun;
  const speedFreq = isRun ? 9.4 : 6.0;
  const pL = t * speedFreq;
  const pR = pL + Math.PI;
  const sw = Math.sin(pL);
  const cw = Math.cos(pL);
  const bowP = action === "bow" ? 0.5 - 0.5 * Math.cos(t * 2.8) : 0;

  const bobY = isRun
    ? -Math.abs(cw) * 14 - 4
    : action === "walk"
    ? -Math.abs(cw) * 8
    : action === "bow"
    ? bowP * 18
    : Math.sin(t * 2.4) * 2.5;

  const torsoLean = isRun
    ? isSide ? 13 : isThreeQ ? 7 : sw * 3.2
    : action === "walk"
    ? isSide ? 5.5 : isThreeQ ? 3 : sw * 2.0
    : action === "bow"
    ? (isSide ? 18 : isThreeQ ? 10 : 0) * bowP
    : isSide ? Math.sin(t * 1.8) * 1.2 : 0;

  let lLegDeg = -3, rLegDeg = 3, lKneeDeg = 0, rKneeDeg = 0, lAnkleDeg = 0, rAnkleDeg = 0;
  if (!isFrontOrBack) {
    if (isMoving) {
      const thighAmp = isRun ? (isSide ? 44 : 36) : (isSide ? 28 : 22);
      const swingKneeAmp = isRun ? (isSide ? 68 : 54) : (isSide ? 42 : 34);
      const pushKneeAmp = isRun ? (isSide ? 32 : 24) : (isSide ? 18 : 14);
      const baseKnee = isRun ? 12 : 6;
      lLegDeg = -Math.sin(pL) * thighAmp;
      rLegDeg = -Math.sin(pR) * thighAmp;
      lKneeDeg = baseKnee + Math.max(0, Math.cos(pL)) * swingKneeAmp + Math.max(0, -Math.sin(pL)) * pushKneeAmp;
      rKneeDeg = baseKnee + Math.max(0, Math.cos(pR)) * swingKneeAmp + Math.max(0, -Math.sin(pR)) * pushKneeAmp;
      lAnkleDeg = -(lLegDeg + lKneeDeg) * (isRun ? 0.45 : 0.55);
      rAnkleDeg = -(rLegDeg + rKneeDeg) * (isRun ? 0.45 : 0.55);
    } else {
      lLegDeg = isSide ? -4 : -3; rLegDeg = isSide ? 4 : 3;
      lKneeDeg = action === "bow" ? 4 + 10 * bowP : 4;
      rKneeDeg = action === "bow" ? 4 + 10 * bowP : 4;
      lAnkleDeg = -(lLegDeg + lKneeDeg);
      rAnkleDeg = -(rLegDeg + rKneeDeg);
    }
  }

  let lArmDeg = 12, lForearmDeg = isFrontOrBack ? 5 : -10;
  let rArmDeg = -12, rForearmDeg = isFrontOrBack ? -5 : -12;
  if (action === "wave") {
    lArmDeg = 12; lForearmDeg = isFrontOrBack ? 6 : -10;
    rArmDeg = -142 + Math.sin(t * 7.2) * 10; rForearmDeg = -18 + Math.sin(t * 7.2) * 14;
  } else if (action === "command") {
    lArmDeg = 16; lForearmDeg = isFrontOrBack ? 4 : -14;
    rArmDeg = -68 + Math.sin(t * 4) * 5; rForearmDeg = -18;
  } else if (action === "shock") {
    lArmDeg = 28; lForearmDeg = -46; rArmDeg = -32; rForearmDeg = -52;
  } else if (action === "talk") {
    lArmDeg = isThreeQ ? 18 : 13; lForearmDeg = isFrontOrBack ? 6 : -12;
    rArmDeg = -18 + Math.sin(t * 4.2) * 6; rForearmDeg = -56 + Math.sin(t * 4.2) * 10;
  } else if (isRun) {
    if (isFrontOrBack) { lArmDeg = 15 + sw * 5; lForearmDeg = 6; rArmDeg = -15 + sw * 5; rForearmDeg = -6; }
    else { lArmDeg = sw * 36 + 4; lForearmDeg = -74; rArmDeg = -sw * 36 + 4; rForearmDeg = -74; }
  } else if (action === "walk") {
    if (isFrontOrBack) { lArmDeg = 13 + sw * 4; lForearmDeg = 4; rArmDeg = -13 + sw * 4; rForearmDeg = -4; }
    else if (isThreeQ) { lArmDeg = 14 + sw * 14; lForearmDeg = -18; rArmDeg = -12 - sw * 14; rForearmDeg = -22; }
    else { lArmDeg = sw * 24; lForearmDeg = -22 - Math.max(0, -sw) * 14; rArmDeg = -sw * 24; rForearmDeg = -22 - Math.max(0, sw) * 14; }
  }

  // Hard safety clamp: side & 3/4 elbows NEVER bend backward (`<= 0`), knees NEVER hyperextend forward (`>= 0`)
  if (!isFrontOrBack) {
    lForearmDeg = Math.min(0, lForearmDeg);
    rForearmDeg = Math.min(0, rForearmDeg);
    lKneeDeg = Math.max(0, lKneeDeg);
    rKneeDeg = Math.max(0, rKneeDeg);
  }

  return {
    bobY, torsoLean, lLegDeg, rLegDeg, lKneeDeg, rKneeDeg, lAnkleDeg, rAnkleDeg,
    lLegLiftY: isFrontOrBack && isMoving ? -Math.max(0, Math.sin(pL)) * (isRun ? 16 : 11) : 0,
    rLegLiftY: isFrontOrBack && isMoving ? -Math.max(0, Math.sin(pR)) * (isRun ? 16 : 11) : 0,
    lThighScaleY: isFrontOrBack && isMoving ? 1 - Math.max(0, Math.sin(pL)) * (isRun ? 0.22 : 0.14) : 1,
    rThighScaleY: isFrontOrBack && isMoving ? 1 - Math.max(0, Math.sin(pR)) * (isRun ? 0.22 : 0.14) : 1,
    lShinScaleY: isFrontOrBack && isMoving ? 1 - Math.max(0, Math.cos(pL)) * (isRun ? 0.28 : 0.18) : 1,
    rShinScaleY: isFrontOrBack && isMoving ? 1 - Math.max(0, Math.cos(pR)) * (isRun ? 0.28 : 0.18) : 1,
    lArmDeg, lForearmDeg, rArmDeg, rForearmDeg,
    lArmScaleY: isFrontOrBack && isMoving ? 0.94 + sw * 0.08 : 1,
    rArmScaleY: isFrontOrBack && isMoving ? 0.94 - sw * 0.08 : 1,
    mouthOpen: speechLevel !== undefined ? speechLevel : (action === "talk" ? 0.5 + 0.5 * Math.abs(Math.sin(t * 9.5)) : 0),
    leftArmLayer: isSide ? "back" : "front",
    rightArmLayer: isThreeQ ? "back" : "front",
    leftLegLayer: isSide ? "back" : "front",
    rightLegLayer: isThreeQ ? "back" : "front",
  };
}
