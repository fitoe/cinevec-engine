/**
 * @cinevec/engine — Commercial Storybook Illustration Pure-Vector Runtime (v17.1)
 *
 * Single source of truth for ALL standalone projects, `<DirectorShell>`, and HTML5 previews.
 * Picture-book illustration craft (100% pure SVG, zero raster shards, zero quality drift):
 *  - Soft radial skin shading, radial blush, warm cheek rim-light, tinted ink contour accents
 *  - Multi-tone gradient irises, eyelid crease, tapered lash wing, dual specular catchlights
 *  - Gradient-shaded sculpted hair with crown gloss ribbons & cheek-framing locks
 *  - Velvet/silk gradient garments, bodice embroidery/sashes/vests, multi-pleat skirts, lace hems, cuffed boots
 *  - Locked biomechanical kinematics (zero backward elbows, zero forward knees, contralateral walk/run, exact Z-order)
 *  - Mature cinema camera pacing (`evaluateSnappyCamera`)
 */

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a, b, p) {
  return a + (b - a) * clamp01(p);
}

export function easeOutCubic(p) {
  p = clamp01(p);
  return 1 - Math.pow(1 - p, 3);
}

export function easeInOutSine(p) {
  p = clamp01(p);
  return 0.5 - 0.5 * Math.cos(Math.PI * p);
}

export function easeOutQuart(p) {
  return easeOutCubic(p);
}

/**
 * Mature 2.5D parallax & true lens-framing cinema camera evaluator for 1280x720.
 * Supports optional `framing = { size, focusX, focusY }` so CU/MCU genuinely zoom the
 * camera lens onto the character's face/shoulders with 2.5D background parallax!
 */
export function evaluateSnappyCamera(cam, localT, duration, framing = null) {
  const pRaw = clamp01(localT / Math.max(0.1, duration));
  const kf = framing?.camKeyframes || framing?.cam_keyframes || null;
  if (kf && kf.from && kf.to) {
    const easing = String(kf.easing || "easeInOutSine");
    const e = easing === "snap" || easing === "easeOutCubic"
      ? easeOutCubic(clamp01(pRaw / (easing === "snap" ? 0.55 : 0.85)))
      : easeInOutSine(clamp01(pRaw / 0.92));
    const fgScale = Math.max(1.0, lerp(Number(kf.from.scale ?? 1.04), Number(kf.to.scale ?? 1.16), e));
    const fgCx = lerp(Number(kf.from.cx ?? kf.from.x ?? 640), Number(kf.to.cx ?? kf.to.x ?? 640), e);
    const fgCy = lerp(Number(kf.from.cy ?? kf.from.y ?? 360), Number(kf.to.cy ?? kf.to.y ?? 360), e);
    const fgRot = lerp(Number(kf.from.rot ?? 0), Number(kf.to.rot ?? 0), e);
    const clampPt = (sc, x, y, rotVal) => {
      const s = Math.max(1.0, sc);
      const halfW = 640 / s;
      const halfH = 360 / s;
      const cx = Math.max(halfW, Math.min(1280 - halfW, x));
      const cy = Math.max(halfH, Math.min(720 - halfH, y));
      return `translate(640,360) rotate(${rotVal.toFixed(2)}) scale(${s.toFixed(3)}) translate(${(-cx).toFixed(1)},${(-cy).toFixed(1)})`;
    };
    const bgScale = Math.max(1.0, 1 + (fgScale - 1) * 0.62);
    const foreScale = Math.max(1.0, 1 + (fgScale - 1) * 1.32);
    const bgCx = lerp(640, fgCx, 0.58);
    const bgCy = lerp(360, fgCy, 0.58);
    const fgTransform = clampPt(fgScale, fgCx, fgCy, fgRot);
    const bgTransform = clampPt(bgScale, bgCx, bgCy, fgRot * 0.62);
    const foreTransform = clampPt(foreScale, lerp(640, fgCx, 1.52), lerp(360, fgCy, 1.35), fgRot * 1.18);
    return {
      scale: fgScale,
      tx: fgCx - 640,
      ty: fgCy - 360,
      rot: fgRot,
      svgTransform: fgTransform,
      fgTransform,
      bgTransform,
      foreTransform,
    };
  }

  const isClimax = /whip|punch/i.test(cam);
  const moveFrac = isClimax ? 0.55 : 0.90;
  const e = isClimax ? easeOutCubic(clamp01(pRaw / moveFrac)) : easeInOutSine(clamp01(pRaw / moveFrac));
  const isLocked = !cam || /^(static|locked|fixed|none)$/i.test(String(cam).trim());
  let s = 1.0;
  let tx = 0;
  let ty = 0;
  let rot = 0;

  if (isLocked) {
    // True locked-off tripod cinema shot: ZERO zoom, ZERO drift!
    s = 1.0;
  } else if (/crane_down/i.test(cam)) {
    // Pure vertical crane sweep (constant scale — no sneaky zoom!)
    s = 1.10;
    ty = lerp(-36, 30, e);
  } else if (/crane_up/i.test(cam)) {
    s = 1.10;
    ty = lerp(34, -30, e);
  } else if (/whip_pan|whip_push/i.test(cam)) {
    s = lerp(1.03, 1.20, e);
    tx = lerp(-44, 14, e);
    rot = Math.sin(pRaw * Math.PI) * 0.45;
  } else if (/punch|pulse_zoom/i.test(cam)) {
    s = lerp(1.03, 1.21, e);
  } else if (/snap_push|dolly_in|push/i.test(cam)) {
    s = lerp(1.02, 1.16, e);
    ty = lerp(8, -10, e);
  } else if (/pull_back/i.test(cam)) {
    s = lerp(1.16, 1.02, e);
  } else if (/pan_right|track|drift_right/i.test(cam)) {
    // Pure horizontal pan (constant scale — no sneaky zoom!)
    s = 1.08;
    tx = lerp(-46, 46, e);
  } else if (/pan_left|drift_left/i.test(cam)) {
    s = 1.08;
    tx = lerp(46, -46, e);
  } else if (/tilt_down/i.test(cam)) {
    s = 1.12;
    ty = lerp(-36, 36, e);
  } else if (/tilt_up/i.test(cam)) {
    s = 1.12;
    ty = lerp(36, -36, e);
  } else if (/handheld/i.test(cam)) {
    // Organic handheld breathing (constant scale — no sneaky zoom!)
    s = 1.06;
    tx = Math.sin(localT * 3.8) * 10 + Math.cos(localT * 2.1) * 4;
    ty = Math.cos(localT * 3.1) * 6;
    rot = Math.sin(localT * 2.4) * 0.45;
  } else if (/macro|soft_zoom/i.test(cam)) {
    s = lerp(1.02, 1.14, e);
    tx = lerp(-10, 10, e);
  }

  const size = framing?.size || "";
  const baseScale =
    size === "CU" ? 1.74 :
    size === "OTS" ? 1.38 :
    size === "MCU" ? 1.30 :
    1.0;

  const fx = Number.isFinite(framing?.focusX) ? framing.focusX : 640;
  const fy = Number.isFinite(framing?.focusY) ? framing.focusY : (size === "CU" ? 368 : size === "OTS" ? 362 : size === "MCU" ? 365 : 360);

  const buildTransform = (scaleVal, dx, dy, rotVal) => {
    const sc = Math.max(1.0, scaleVal);
    const halfW = 640 / sc;
    const halfH = 360 / sc;
    const cx = Math.max(halfW, Math.min(1280 - halfW, fx + dx));
    const cy = Math.max(halfH, Math.min(720 - halfH, fy + dy));
    return `translate(640,360) rotate(${rotVal.toFixed(2)}) scale(${sc.toFixed(3)}) translate(${(-cx).toFixed(1)},${(-cy).toFixed(1)})`;
  };

  const fgScale = baseScale * s;
  const bgScale = Math.max(1.0, 1 + (fgScale - 1) * 0.62);
  const foreScale = Math.max(1.0, 1 + (fgScale - 1) * 1.32);
  const fgTransform = buildTransform(fgScale, tx, ty, rot);
  const bgTransform = buildTransform(bgScale, tx * 0.55, ty * 0.55, rot * 0.60);
  const foreTransform = buildTransform(foreScale, tx * 1.52, ty * 1.35, rot * 1.18);

  return {
    scale: fgScale,
    tx,
    ty,
    rot,
    svgTransform: fgTransform,
    fgTransform,
    bgTransform,
    foreTransform,
  };
}

/**
 * Built-in Foot-Locked Keyframed Motion Clip Library (v24.0 · Replaces Math.sin bounces!)
 * Every standing/acting clip keeps `bobY = 0` so feet are 100% planted on the ground.
 * Custom `.bvh` mocap clips imported via `retargetBvhTo2DClip()` can be registered at runtime.
 */
export const MOTION_CLIPS = {
  idle: {
    loop: true,
    duration: 3.6,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.0, lArmDeg: 11, lForearmDeg: -10, rArmDeg: -11, rForearmDeg: -12 },
      { t: 1.8, bobY: 0, torsoLean: 0.6, lArmDeg: 12.5, lForearmDeg: -11, rArmDeg: -12.5, rForearmDeg: -13 },
      { t: 3.6, bobY: 0, torsoLean: 0.0, lArmDeg: 11, lForearmDeg: -10, rArmDeg: -11, rForearmDeg: -12 },
    ],
  },
  talk: {
    loop: true,
    duration: 2.8,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.4, lArmDeg: 15, lForearmDeg: -14, rArmDeg: -16, rForearmDeg: -48 },
      { t: 0.7, bobY: 0, torsoLean: 1.2, lArmDeg: 17, lForearmDeg: -16, rArmDeg: -26, rForearmDeg: -62 },
      { t: 1.5, bobY: 0, torsoLean: 0.6, lArmDeg: 15, lForearmDeg: -13, rArmDeg: -19, rForearmDeg: -50 },
      { t: 2.2, bobY: 0, torsoLean: 1.4, lArmDeg: 18, lForearmDeg: -18, rArmDeg: -24, rForearmDeg: -58 },
      { t: 2.8, bobY: 0, torsoLean: 0.4, lArmDeg: 15, lForearmDeg: -14, rArmDeg: -16, rForearmDeg: -48 },
    ],
  },
  command: {
    loop: false,
    duration: 1.4,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.0, lArmDeg: 14, lForearmDeg: -12, rArmDeg: -18, rForearmDeg: -24 },
      { t: 0.45, bobY: 0, torsoLean: 2.4, lArmDeg: 17, lForearmDeg: -15, rArmDeg: -72, rForearmDeg: -16 },
      { t: 0.95, bobY: 0, torsoLean: 2.0, lArmDeg: 16, lForearmDeg: -14, rArmDeg: -66, rForearmDeg: -18 },
      { t: 1.4, bobY: 0, torsoLean: 2.0, lArmDeg: 16, lForearmDeg: -14, rArmDeg: -68, rForearmDeg: -18 },
    ],
  },
  bow: {
    loop: false,
    duration: 1.4,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.0, lArmDeg: 12, lForearmDeg: -10, rArmDeg: -12, rForearmDeg: -12 },
      { t: 0.75, bobY: 0, torsoLean: 13.5, lArmDeg: 16, lForearmDeg: -16, rArmDeg: -8, rForearmDeg: -16 },
      { t: 1.4, bobY: 0, torsoLean: 12.5, lArmDeg: 15, lForearmDeg: -15, rArmDeg: -8, rForearmDeg: -15 },
    ],
  },
  shock: {
    loop: false,
    duration: 1.0,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.0, lArmDeg: 14, lForearmDeg: -16, rArmDeg: -14, rForearmDeg: -16 },
      { t: 0.22, bobY: 0, torsoLean: -4.2, lArmDeg: 32, lForearmDeg: -52, rArmDeg: -36, rForearmDeg: -56 },
      { t: 0.6, bobY: 0, torsoLean: -2.8, lArmDeg: 28, lForearmDeg: -46, rArmDeg: -32, rForearmDeg: -52 },
      { t: 1.0, bobY: 0, torsoLean: -2.6, lArmDeg: 28, lForearmDeg: -46, rArmDeg: -32, rForearmDeg: -52 },
    ],
  },
  wave: {
    loop: true,
    duration: 1.6,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.0, lArmDeg: 12, lForearmDeg: -10, rArmDeg: -136, rForearmDeg: -14 },
      { t: 0.4, bobY: 0, torsoLean: 0.6, lArmDeg: 12, lForearmDeg: -10, rArmDeg: -148, rForearmDeg: -26 },
      { t: 0.8, bobY: 0, torsoLean: 0.0, lArmDeg: 12, lForearmDeg: -10, rArmDeg: -136, rForearmDeg: -12 },
      { t: 1.2, bobY: 0, torsoLean: 0.6, lArmDeg: 12, lForearmDeg: -10, rArmDeg: -148, rForearmDeg: -26 },
      { t: 1.6, bobY: 0, torsoLean: 0.0, lArmDeg: 12, lForearmDeg: -10, rArmDeg: -136, rForearmDeg: -14 },
    ],
  },
  sew: {
    loop: true,
    duration: 1.35,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 2.2, headDeg: 10, lArmDeg: -26, lForearmDeg: -64, rArmDeg: -22, rForearmDeg: -56 },
      { t: 0.34, bobY: 0, torsoLean: 2.8, headDeg: 11.5, lArmDeg: -27, lForearmDeg: -66, rArmDeg: -44, rForearmDeg: -80 },
      { t: 0.68, bobY: 0, torsoLean: 2.0, headDeg: 9.5, lArmDeg: -25, lForearmDeg: -63, rArmDeg: -16, rForearmDeg: -46 },
      { t: 1.02, bobY: 0, torsoLean: 2.6, headDeg: 11, lArmDeg: -27, lForearmDeg: -65, rArmDeg: -40, rForearmDeg: -76 },
      { t: 1.35, bobY: 0, torsoLean: 2.2, headDeg: 10, lArmDeg: -26, lForearmDeg: -64, rArmDeg: -22, rForearmDeg: -56 },
    ],
  },
  prick_recoil: {
    loop: false,
    duration: 0.85,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 2.4, headDeg: 10, lArmDeg: -26, lForearmDeg: -64, rArmDeg: -28, rForearmDeg: -62 },
      { t: 0.11, bobY: 0, torsoLean: -5.2, headDeg: 5, lArmDeg: -10, lForearmDeg: -52, rArmDeg: -46, rForearmDeg: -96 },
      { t: 0.42, bobY: 0, torsoLean: -2.4, headDeg: 9, lArmDeg: -16, lForearmDeg: -58, rArmDeg: -38, rForearmDeg: -86 },
      { t: 0.85, bobY: 0, torsoLean: -2.0, headDeg: 10, lArmDeg: -16, lForearmDeg: -58, rArmDeg: -36, rForearmDeg: -84 },
    ],
  },
  wish_clasp: {
    loop: true,
    duration: 2.1,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: -1.2, headDeg: -8, lArmDeg: -28, lForearmDeg: -82, rArmDeg: -32, rForearmDeg: -86 },
      { t: 1.05, bobY: 0, torsoLean: -2.2, headDeg: -11, lArmDeg: -32, lForearmDeg: -88, rArmDeg: -36, rForearmDeg: -92 },
      { t: 2.1, bobY: 0, torsoLean: -1.2, headDeg: -8, lArmDeg: -28, lForearmDeg: -82, rArmDeg: -32, rForearmDeg: -86 },
    ],
  },
  cradle: {
    loop: true,
    duration: 2.0,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: -0.6, headDeg: 4, lArmDeg: -8, lForearmDeg: -62, rArmDeg: -22, rForearmDeg: -66 },
      { t: 1.0, bobY: 0, torsoLean: 1.2, headDeg: 6, lArmDeg: -12, lForearmDeg: -68, rArmDeg: -19, rForearmDeg: -60 },
      { t: 2.0, bobY: 0, torsoLean: -0.6, headDeg: 4, lArmDeg: -8, lForearmDeg: -62, rArmDeg: -22, rForearmDeg: -66 },
    ],
  },
  plead: {
    loop: true,
    duration: 1.15,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 7.5, headDeg: -6, lArmDeg: -46, lForearmDeg: -52, rArmDeg: -52, rForearmDeg: -56 },
      { t: 0.29, bobY: 0, torsoLean: 9.6, headDeg: -9, lArmDeg: -54, lForearmDeg: -60, rArmDeg: -60, rForearmDeg: -64 },
      { t: 0.58, bobY: 0, torsoLean: 7.8, headDeg: -6.5, lArmDeg: -48, lForearmDeg: -54, rArmDeg: -54, rForearmDeg: -58 },
      { t: 0.86, bobY: 0, torsoLean: 9.4, headDeg: -8.5, lArmDeg: -53, lForearmDeg: -59, rArmDeg: -59, rForearmDeg: -63 },
      { t: 1.15, bobY: 0, torsoLean: 7.5, headDeg: -6, lArmDeg: -46, lForearmDeg: -52, rArmDeg: -52, rForearmDeg: -56 },
    ],
  },
  draw_blade: {
    loop: false,
    duration: 0.85,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: -1.0, headDeg: 4, lArmDeg: 14, lForearmDeg: -18, rArmDeg: 14, rForearmDeg: -48 },
      { t: 0.24, bobY: 0, torsoLean: 4.2, headDeg: 2, lArmDeg: 22, lForearmDeg: -30, rArmDeg: -52, rForearmDeg: -28 },
      { t: 0.85, bobY: 0, torsoLean: 3.4, headDeg: 3, lArmDeg: 18, lForearmDeg: -26, rArmDeg: -46, rForearmDeg: -28 },
    ],
  },
  lower_blade: {
    loop: false,
    duration: 1.0,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 3.2, headDeg: 2, lArmDeg: 18, lForearmDeg: -26, rArmDeg: -44, rForearmDeg: -28 },
      { t: 0.52, bobY: 0, torsoLean: 4.6, headDeg: 9, lArmDeg: 14, lForearmDeg: -16, rArmDeg: -14, rForearmDeg: -18 },
      { t: 1.0, bobY: 0, torsoLean: 4.2, headDeg: 10.5, lArmDeg: 12, lForearmDeg: -12, rArmDeg: -8, rForearmDeg: -12 },
    ],
  },
  cower: {
    loop: false,
    duration: 0.85,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, torsoLean: 0.0, headDeg: 0, lArmDeg: 10, lForearmDeg: -14, rArmDeg: -12, rForearmDeg: -16 },
      { t: 0.16, bobY: 0, torsoLean: -6.8, headDeg: -5.5, lArmDeg: -36, lForearmDeg: -82, rArmDeg: -42, rForearmDeg: -88 },
      { t: 0.85, bobY: 0, torsoLean: -5.4, headDeg: -4, lArmDeg: -32, lForearmDeg: -74, rArmDeg: -38, rForearmDeg: -80 },
    ],
  },
  sit: {
    loop: true,
    duration: 2.4,
    footLocked: true,
    seated: true,
    keyframes: [
      { t: 0.0, bobY: 0, pelvisDrop: 40, torsoLean: 1.5, headDeg: 0, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: 10, lForearmDeg: -42, rArmDeg: -10, rForearmDeg: -44 },
      { t: 1.2, bobY: 0, pelvisDrop: 40, torsoLean: 2.4, headDeg: 1.8, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: 12, lForearmDeg: -45, rArmDeg: -12, rForearmDeg: -47 },
      { t: 2.4, bobY: 0, pelvisDrop: 40, torsoLean: 1.5, headDeg: 0, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: 10, lForearmDeg: -42, rArmDeg: -10, rForearmDeg: -44 },
    ],
  },
  sit_sew: {
    loop: true,
    duration: 1.35,
    footLocked: true,
    seated: true,
    keyframes: [
      { t: 0.0, bobY: 0, pelvisDrop: 40, torsoLean: 3.0, headDeg: 9, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -24, lForearmDeg: -66, rArmDeg: -20, rForearmDeg: -54 },
      { t: 0.34, bobY: 0, pelvisDrop: 40, torsoLean: 3.8, headDeg: 10.8, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -25, lForearmDeg: -68, rArmDeg: -42, rForearmDeg: -82 },
      { t: 0.68, bobY: 0, pelvisDrop: 40, torsoLean: 2.8, headDeg: 8.5, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -24, lForearmDeg: -65, rArmDeg: -14, rForearmDeg: -44 },
      { t: 1.02, bobY: 0, pelvisDrop: 40, torsoLean: 3.6, headDeg: 10.2, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -25, lForearmDeg: -67, rArmDeg: -38, rForearmDeg: -76 },
      { t: 1.35, bobY: 0, pelvisDrop: 40, torsoLean: 3.0, headDeg: 9, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -24, lForearmDeg: -66, rArmDeg: -20, rForearmDeg: -54 },
    ],
  },
  sit_prick: {
    loop: false,
    duration: 0.85,
    footLocked: true,
    seated: true,
    keyframes: [
      { t: 0.0, bobY: 0, pelvisDrop: 40, torsoLean: 3.0, headDeg: 9, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -24, lForearmDeg: -66, rArmDeg: -28, rForearmDeg: -62 },
      { t: 0.11, bobY: 0, pelvisDrop: 40, torsoLean: -4.4, headDeg: 4.5, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -10, lForearmDeg: -52, rArmDeg: -46, rForearmDeg: -96 },
      { t: 0.44, bobY: 0, pelvisDrop: 40, torsoLean: -1.8, headDeg: 8, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -14, lForearmDeg: -56, rArmDeg: -38, rForearmDeg: -86 },
      { t: 0.85, bobY: 0, pelvisDrop: 40, torsoLean: -1.4, headDeg: 8.5, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -14, lForearmDeg: -56, rArmDeg: -36, rForearmDeg: -84 },
    ],
  },
  sit_wish: {
    loop: true,
    duration: 2.1,
    footLocked: true,
    seated: true,
    keyframes: [
      { t: 0.0, bobY: 0, pelvisDrop: 40, torsoLean: -0.8, headDeg: -7, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -26, lForearmDeg: -82, rArmDeg: -30, rForearmDeg: -86 },
      { t: 1.05, bobY: 0, pelvisDrop: 40, torsoLean: -1.8, headDeg: -10, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -30, lForearmDeg: -88, rArmDeg: -34, rForearmDeg: -92 },
      { t: 2.1, bobY: 0, pelvisDrop: 40, torsoLean: -0.8, headDeg: -7, lThighDeg: -78, lKneeDeg: 82, rThighDeg: -74, rKneeDeg: 78, lArmDeg: -26, lForearmDeg: -82, rArmDeg: -30, rForearmDeg: -86 },
    ],
  },
  kneel: {
    loop: true,
    duration: 1.6,
    footLocked: true,
    keyframes: [
      { t: 0.0, bobY: 0, pelvisDrop: 46, torsoLean: 6.5, headDeg: -5, lThighDeg: -28, lKneeDeg: 108, rThighDeg: 12, rKneeDeg: 95, lArmDeg: -42, lForearmDeg: -54, rArmDeg: -48, rForearmDeg: -58 },
      { t: 0.8, bobY: 0, pelvisDrop: 46, torsoLean: 8.2, headDeg: -7.5, lThighDeg: -28, lKneeDeg: 108, rThighDeg: 12, rKneeDeg: 95, lArmDeg: -46, lForearmDeg: -59, rArmDeg: -52, rForearmDeg: -63 },
      { t: 1.6, bobY: 0, pelvisDrop: 46, torsoLean: 6.5, headDeg: -5, lThighDeg: -28, lKneeDeg: 108, rThighDeg: 12, rKneeDeg: 95, lArmDeg: -42, lForearmDeg: -54, rArmDeg: -48, rForearmDeg: -58 },
    ],
  },
};

/**
 * Physical Head-Unit Prop Scale Registry (`1H = 72px` character head width).
 * Enforces real-world physical proportions so containers (like `heart_box`) are never tiny cards!
 */
import { PROP_SCALE_REGISTRY, renderHandSocketPropSvg } from "./hand-props-library.mjs";
import { computeEntityFlight, renderFlyerEntitySvg, renderStatueEntitySvg, renderPropRigEntitySvg } from "./entity-rigs.mjs";
export { PROP_SCALE_REGISTRY };

export function registerMotionClip(name, clip) {
  if (!name || !clip || !Array.isArray(clip.keyframes) || clip.keyframes.length === 0) {
    throw new Error("Invalid motion clip: requires name and non-empty keyframes[].");
  }
  MOTION_CLIPS[name] = clip;
}

export function sampleMotionClip(clipName, t = 0) {
  const clip = MOTION_CLIPS[clipName] || MOTION_CLIPS.idle;
  const kfs = clip.keyframes;
  const dur = Math.max(0.05, Number(clip.duration || kfs[kfs.length - 1].t || 1));
  const safeT = Number.isFinite(t) ? Math.max(0, t) : 0;
  const localT = clip.loop ? (safeT % dur) : Math.min(safeT, dur);

  let k0 = kfs[0];
  let k1 = kfs[kfs.length - 1];
  for (let i = 0; i < kfs.length - 1; i++) {
    if (localT >= kfs[i].t && localT <= kfs[i + 1].t) {
      k0 = kfs[i];
      k1 = kfs[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.t - k0.t);
  const u = clamp01((localT - k0.t) / span);
  const p = clip.loop ? easeInOutSine(u) : (1 - Math.pow(1 - u, 3));
  const mix = (field, fallback = 0) => lerp(k0[field] ?? fallback, k1[field] ?? fallback, p);

  return {
    bobY: mix("bobY", 0),
    pelvisDrop: mix("pelvisDrop", 0),
    seated: Boolean(clip.seated),
    torsoLean: mix("torsoLean", 0),
    headDeg: mix("headDeg", 0),
    lLegDeg: mix("lThighDeg", -3),
    rLegDeg: mix("rThighDeg", 3),
    lKneeDeg: mix("lKneeDeg", 4),
    rKneeDeg: mix("rKneeDeg", 4),
    lArmDeg: mix("lArmDeg", 12),
    lForearmDeg: mix("lForearmDeg", -10),
    rArmDeg: mix("rArmDeg", -12),
    rForearmDeg: mix("rForearmDeg", -12),
  };
}

/**
 * Exact locomotion solver: translates `x -> toX` ONLY during active `walk`/`run` intervals
 * (linear constant velocity so standing beats like `wave`/`idle` never ice-skate!),
 * and returns exact `walkDistPx` for zero-slip stride-locked leg phase!
 */
export function computeActorLocomotion(actor, localT, dur) {
  const startScale = Number.isFinite(Number(actor?.scale)) && Number(actor.scale) > 0 ? Number(actor.scale) : 1;
  const actRaw = String(actor?.action || "idle").toLowerCase();
  if (actor?.rigType === "flyer" || /fly|glide|land|takeoff|swoop|hover/.test(actRaw)) {
    const fl = computeEntityFlight(actor, localT, dur);
    return { x: fl.x, y: fl.y, scale: startScale, velX: fl.vx, walkDistPx: 0, angleDeg: fl.angleDeg, landed: fl.landed };
  }
  const startX = Number(actor?.x ?? 640);
  const startY = Number(actor?.y ?? 580);
  const hasToX = actor?.toX !== undefined && Number.isFinite(Number(actor.toX));
  const hasToY = actor?.toY !== undefined && Number.isFinite(Number(actor.toY));
  const hasToScale = actor?.toScale !== undefined && Number.isFinite(Number(actor.toScale)) && Number(actor.toScale) > 0.1;
  if (!hasToX && !hasToY && !hasToScale) {
    return { x: startX, y: startY, scale: startScale, velX: 0, walkDistPx: 0 };
  }
  const endX = hasToX ? Number(actor.toX) : startX;
  const endY = hasToY ? Number(actor.toY) : startY;
  const endScale = hasToScale ? Number(actor.toScale) : startScale;
  const safeDur = Math.max(0.1, Number(dur || 1));
  const t = Math.max(0, Math.min(safeDur, Number(localT || 0)));

  const beats = Array.isArray(actor?.acting_beats) && actor.acting_beats.length > 0
    ? [...actor.acting_beats].sort((a, b) => Number(a.at || 0) - Number(b.at || 0))
    : null;

  const baseAct = normalizeAction(actor?.action || "idle");
  const baseIsLoc = baseAct === "walk" || baseAct === "run";
  const totalDist = Math.hypot(endX - startX, endY - startY);
  const dirSign = (endX - startX) < 0 ? -1 : 1;
  // Walk arrives at natural human speed (180 px/s) and stops gracefully at its mark;
  // Run stays in continuous urgent flight across the shot (never freezes mid-chase!).
  const naturalDur = baseAct === "walk" && totalDist > 5
    ? Math.min(safeDur, Math.max(0.28, totalDist / 180))
    : safeDur;
  let moveFrac = baseIsLoc ? clamp01(t / naturalDur) : 0;
  let activeSpeed = baseIsLoc ? (t < naturalDur ? (dirSign * totalDist) / naturalDur : 0) : 0;

  if (beats) {
    let totalMoveSec = 0;
    let elapsedMoveSec = 0;
    let movingNow = false;
    for (let i = 0; i < beats.length; i++) {
      const bStart = Math.max(0, Math.min(safeDur, Number(beats[i].at || 0)));
      const bEnd = i + 1 < beats.length ? Math.max(bStart, Math.min(safeDur, Number(beats[i + 1].at || safeDur))) : safeDur;
      const bAct = normalizeAction(beats[i].action || actor.action);
      const isLoc = bAct === "walk" || bAct === "run";
      if (isLoc) {
        totalMoveSec += (bEnd - bStart);
        if (t > bStart) elapsedMoveSec += Math.min(t, bEnd) - bStart;
        if (t >= bStart && t <= bEnd) movingNow = true;
      }
    }
    if (totalMoveSec > 0.05) {
      moveFrac = clamp01(elapsedMoveSec / totalMoveSec);
      activeSpeed = movingNow ? (dirSign * totalDist) / totalMoveSec : 0;
    } else {
      // Standing/cowering/acting-only beats MUST NEVER slide horizontally!
      moveFrac = 0;
      activeSpeed = 0;
    }
  }

  const x = lerp(startX, endX, moveFrac);
  const y = lerp(startY, endY, moveFrac);
  const scale = lerp(startScale, endScale, moveFrac);
  const rawDist = Math.hypot(x - startX, y - startY);
  // v47.0 Logarithmic Z-Axis Perspective Stride Integration:
  // Normalizes world ground units across changing depth scale so stride cadence accelerates naturally as an actor recedes!
  const perspUnitPerPx = Math.abs(scale - startScale) > 0.03
    ? Math.log(scale / startScale) / (scale - startScale)
    : 1 / Math.max(0.25, startScale);
  const walkDistPx = rawDist * perspUnitPerPx * scale;
  return { x, y, scale, velX: activeSpeed, walkDistPx };
}

/**
 * Locked biomechanical pose solver driven by Foot-Locked Keyframed Motion Clips (`MOTION_CLIPS`)
 * and exact distance-locked stride phase (`walkDistPx`) for ZERO foot-sliding!
 */
export function evaluateFlatVectorPose(view, action, t, speechLevel, loco = {}) {
  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const isFrontOrBack = view === "front" || view === "back";
  const isRun = action === "run";
  const hasWalkDist = Number.isFinite(Number(loco?.walkDistPx)) && Number(loco.walkDistPx) > 0.01;
  const arrivedAtTarget = (action === "walk" || isRun) && hasWalkDist && Number.isFinite(Number(loco?.velX)) && Math.abs(Number(loco.velX)) < 1;
  const isMoving = (action === "walk" || isRun) && !arrivedAtTarget;
  const actorScale = Number.isFinite(Number(loco?.scale)) && Number(loco.scale) > 0 ? Number(loco.scale) : 1;

  // Distance-locked stride phase: stance foot moves backward at the EXACT speed the hip moves forward!
  const stridePxPerRad = isRun
    ? (isSide ? 26.0 : 21.5) * actorScale
    : (isSide ? 28.5 : 22.2) * actorScale;
  const speedFreq = isRun ? 10.5 : 6.4;
  const pL = hasWalkDist ? (Number(loco.walkDistPx) / Math.max(8, stridePxPerRad)) : (t * speedFreq);
  const pR = pL + Math.PI;
  const sw = Math.sin(pL);
  const cw = Math.cos(pL);

  const clipSample = !isMoving ? sampleMotionClip(action, t) : null;

  const torsoLean = isRun
    ? isSide ? 13 : isThreeQ ? 7 : sw * 3.2
    : action === "walk"
    ? isSide ? 5.5 : isThreeQ ? 3 : sw * 2.0
    : clipSample
    ? (isFrontOrBack ? clipSample.torsoLean * 0.25 : isThreeQ ? clipSample.torsoLean * 0.72 : clipSample.torsoLean)
    : 0;

  let lLegDeg = -3, rLegDeg = 3, lKneeDeg = 0, rKneeDeg = 0, lAnkleDeg = 0, rAnkleDeg = 0;
  if (!isFrontOrBack) {
    if (isMoving) {
      const thighAmp = isRun ? (isSide ? 42 : 34) : (isSide ? 26 : 20);
      const swingKneeAmp = isRun ? (isSide ? 66 : 52) : (isSide ? 40 : 32);
      const baseKnee = isRun ? 10 : 3;
      lLegDeg = -Math.sin(pL) * thighAmp;
      rLegDeg = -Math.sin(pR) * thighAmp;
      // Straight weight-bearing stance leg (cos < 0), cleanly bent swing leg (cos > 0) -> zero foot slip!
      lKneeDeg = baseKnee + Math.max(0, Math.cos(pL)) * swingKneeAmp;
      rKneeDeg = baseKnee + Math.max(0, Math.cos(pR)) * swingKneeAmp;
      lAnkleDeg = -(lLegDeg + lKneeDeg) * (isRun ? 0.55 : 0.85);
      rAnkleDeg = -(rLegDeg + rKneeDeg) * (isRun ? 0.55 : 0.85);
    } else if (clipSample && (clipSample.pelvisDrop || 0) > 5) {
      lLegDeg = clipSample.lLegDeg;
      rLegDeg = clipSample.rLegDeg;
      lKneeDeg = clipSample.lKneeDeg;
      rKneeDeg = clipSample.rKneeDeg;
      lAnkleDeg = -(lLegDeg + lKneeDeg) * 0.8;
      rAnkleDeg = -(rLegDeg + rKneeDeg) * 0.8;
    } else {
      lLegDeg = isSide ? -4 : -3; rLegDeg = isSide ? 4 : 3;
      lKneeDeg = 4;
      rKneeDeg = 4;
      lAnkleDeg = -(lLegDeg + lKneeDeg);
      rAnkleDeg = -(rLegDeg + rKneeDeg);
    }
  }

  // Exact FK ground-contact bobY so planted stance boot stays glued to y=0 shadow (never floating!)
  const legReach = (thDeg, knDeg) => {
    const r1 = (thDeg * Math.PI) / 180;
    const r2 = ((thDeg + knDeg) * Math.PI) / 180;
    return 46 * Math.cos(r1) + 42 * Math.cos(r2) + 16;
  };
  let bobY = clipSample ? clipSample.bobY : 0;
  if (isMoving) {
    if (isFrontOrBack) {
      bobY = isRun ? -Math.abs(cw) * 6 : Math.abs(sw) * 2.5;
    } else {
      const maxReach = Math.max(legReach(lLegDeg, lKneeDeg), legReach(rLegDeg, rKneeDeg));
      const groundedY = Math.max(-2, 104 - maxReach);
      bobY = isRun ? groundedY - Math.max(0, Math.abs(cw) - 0.62) * 14 : groundedY;
    }
  }

  let lArmDeg = clipSample ? clipSample.lArmDeg : 12;
  let lForearmDeg = clipSample ? (isFrontOrBack ? Math.abs(clipSample.lForearmDeg) * 0.45 : clipSample.lForearmDeg) : (isFrontOrBack ? 5 : -10);
  let rArmDeg = clipSample ? clipSample.rArmDeg : -12;
  let rForearmDeg = clipSample ? (isFrontOrBack ? -Math.abs(clipSample.rForearmDeg) * 0.45 : clipSample.rForearmDeg) : (isFrontOrBack ? -5 : -12);

  if (isRun) {
    if (isFrontOrBack) { lArmDeg = 15 + sw * 5; lForearmDeg = 6; rArmDeg = -15 + sw * 5; rForearmDeg = -6; }
    else { lArmDeg = sw * 36 + 4; lForearmDeg = -74; rArmDeg = -sw * 36 + 4; rForearmDeg = -74; }
  } else if (action === "walk") {
    if (isFrontOrBack) { lArmDeg = 13 + sw * 4; lForearmDeg = 4; rArmDeg = -13 + sw * 4; rForearmDeg = -4; }
    else if (isThreeQ) { lArmDeg = 14 + sw * 14; lForearmDeg = -18; rArmDeg = -12 - sw * 14; rForearmDeg = -22; }
    else { lArmDeg = sw * 24; lForearmDeg = -22 - Math.max(0, -sw) * 14; rArmDeg = -sw * 24; rForearmDeg = -22 - Math.max(0, sw) * 14; }
  }

  if (!isFrontOrBack) {
    lForearmDeg = Math.min(0, lForearmDeg);
    rForearmDeg = Math.min(0, rForearmDeg);
    lKneeDeg = Math.max(0, lKneeDeg);
    rKneeDeg = Math.max(0, rKneeDeg);
  }

  return {
    bobY,
    pelvisDrop: clipSample ? (clipSample.pelvisDrop || 0) : 0,
    seated: Boolean(clipSample?.seated),
    torsoLean,
    headDeg: clipSample ? clipSample.headDeg : 0,
    lLegDeg, rLegDeg, lKneeDeg, rKneeDeg, lAnkleDeg, rAnkleDeg,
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

let __actorUidCounter = 0;

/** Darken a #RRGGBB hex color by factor (0..1) so missing `*Shadow` fields never become `undefined`/black */
function darkenHex(hex, factor = 0.76) {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) return "#1e2433";
  const r = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

/**
 * Defensive normalizer: guarantees every cast spec has valid headKind, outfit, accessory, and full shaded colors
 * even if an upstream LLM uses synonym keys (`primary`/`secondary`/`trim`, `crimson_ribbon_bow`, `velvet_winter_gown`, etc.).
 */
export function normalizeActorSpec(raw = {}) {
  const rc = raw.colors || {};
  const skin = rc.skin || "#fae0cc";
  const top = rc.top || rc.primary || "#2f5896";
  const bottom = rc.bottom || rc.bot || rc.secondary || "#24385c";
  const accent = rc.accent || rc.trim || "#c42b3b";
  const shoe = rc.shoe || darkenHex(bottom, 0.55);
  const hairColor = raw.hairColor || rc.hair || undefined;
  const hairHi = raw.hairHi || (hairColor ? darkenHex(hairColor, 1.35) : undefined);

  const hint = `${raw.id || ""} ${raw.name || ""} ${raw.headKind || ""} ${raw.genre || ""} ${raw.accessory || ""} ${raw.outfit || ""}`.toLowerCase();
  const VALID_HEADS = new Set(["snow_white", "queen", "mother", "prince", "huntsman", "classic_bob", "long_flowing", "ponytail", "bun", "royal_hood", "short_hero", "bearded_ranger"]);
  let headKind = VALID_HEADS.has(raw.headKind) ? raw.headKind : "";
  if (!headKind) {
    if (/snow_white|princess|bow|ribbon/.test(hint)) headKind = "snow_white";
    else if (/evil_queen|villain|regal|hood/.test(hint)) headKind = "queen";
    else if (/mother|noble|tiara/.test(hint)) headKind = "mother";
    else if (/huntsman|ranger|rugged|beard|forest_cap/.test(hint)) headKind = "huntsman";
    else if (/prince|king|royal/.test(hint)) headKind = "prince";
    else if (/ponytail/.test(hint)) headKind = "ponytail";
    else if (/bun/.test(hint)) headKind = "bun";
    else if (/long/.test(hint)) headKind = "long_flowing";
    else headKind = "short_hero";
  }

  const VALID_OUTFITS = new Set(["bell_gown", "robe", "tunic", "jumpsuit", "suit", "casual", "hanfu", "spacesuit"]);
  let outfit = VALID_OUTFITS.has(raw.outfit) ? raw.outfit : "";
  if (!outfit) {
    if (/tunic|leather|huntsman|ranger/.test(hint)) outfit = "tunic";
    else if (/dress|bell|princess|bodice/.test(hint)) outfit = "bell_gown";
    else if (/gown|cloak|robe|villain|queen|mother/.test(hint)) outfit = "robe";
    else if (/hanfu/.test(hint)) outfit = "hanfu";
    else if (/space/.test(hint)) outfit = "spacesuit";
    else if (/suit/.test(hint)) outfit = "suit";
    else outfit = "tunic";
  }

  const VALID_ACC = new Set(["none", "bow", "crown", "glasses", "visor", "feather_hat"]);
  let accessory = VALID_ACC.has(raw.accessory) ? raw.accessory : "";
  if (!accessory) {
    if (/bow|ribbon/.test(hint)) accessory = "bow";
    else if (/crown|tiara/.test(hint)) accessory = "crown";
    else if (/cap|hat|feather/.test(hint)) accessory = "feather_hat";
    else if (/glass/.test(hint)) accessory = "glasses";
    else if (/visor/.test(hint)) accessory = "visor";
    else accessory = "none";
  }

  const rigType = raw.rigType || (/^(swallow|bird|dove|raven|eagle|owl)/.test(hint) ? "flyer" : /statue/.test(hint) ? "statue" : "humanoid");

  return {
    ...raw,
    rigType,
    seatStyle: raw.seatStyle || "royal_chair",
    headKind,
    outfit,
    accessory,
    ...(hairColor ? { hairColor } : {}),
    ...(hairHi ? { hairHi } : {}),
    artStyle: raw.artStyle || "classic",
    build: raw.build || (/huntsman|ranger|rugged|stocky/.test(hint) ? "stocky" : /princess|queen|mother|slim/.test(hint) ? "slim" : "average"),
    hasCape: raw.hasCape !== undefined ? raw.hasCape : /cloak|cape|queen|princess|prince|huntsman|mother|royal/.test(hint),
    hasCollar: raw.hasCollar !== undefined ? raw.hasCollar : /collar|queen|princess|prince|mother|royal/.test(hint),
    hasPuffSleeves: raw.hasPuffSleeves !== undefined ? raw.hasPuffSleeves : /snow_white|princess|bodice_dress/.test(hint),
    colors: {
      skin,
      skinShadow: rc.skinShadow || darkenHex(skin, 0.86),
      top,
      topShadow: rc.topShadow || darkenHex(top, 0.72),
      bottom,
      bottomShadow: rc.bottomShadow || darkenHex(bottom, 0.72),
      accent,
      accentShadow: rc.accentShadow || darkenHex(accent, 0.70),
      shoe,
      shoeShadow: rc.shoeShadow || darkenHex(shoe, 0.68),
    },
  };
}

export const ACTOR_STYLE_PACKS = {
  classic: {
    id: "classic",
    label: "经典圆润绘本风",
    propScaleX: 1.0,
    propScaleY: 1.0,
    headScale: 1.0,
    lineCol: "none",
    lineW: "0",
    eyeRxMul: 1.0,
    eyeRyMul: 1.0,
  },
  storybook_cinema: {
    id: "storybook_cinema",
    label: "欧美电影绘本风",
    propScaleX: 0.90,
    propScaleY: 1.07,
    headScale: 0.85,
    lineCol: "#241720",
    lineW: "1.65",
    eyeRxMul: 1.02,
    eyeRyMul: 1.04,
  },
  anime_cel: {
    id: "anime_cel",
    label: "日系剧场版赛璐璐风（自然头身比 + 灵动双高光瞳孔 + 二级发丝摆动）",
    propScaleX: 0.92,
    propScaleY: 1.06,
    headScale: 0.84,
    lineCol: "#261816",
    lineW: "1.2",
    eyeRxMul: 1.04,
    eyeRyMul: 1.06,
  },
  gothic_woodcut: {
    id: "gothic_woodcut",
    label: "暗黑哥特木刻风（削瘦修长 + 烟熏深眼眶 + 粗墨刻线）",
    propScaleX: 0.80,
    propScaleY: 1.14,
    headScale: 0.84,
    lineCol: "#0D0812",
    lineW: "2.45",
    eyeRxMul: 1.14,
    eyeRyMul: 0.88,
  },
  paper_cutout: {
    id: "paper_cutout",
    label: "民族剪纸绘本风（几何装饰眼 + 圆形腮红 + 纸艺边线）",
    propScaleX: 0.94,
    propScaleY: 1.05,
    headScale: 0.90,
    lineCol: "#3B261C",
    lineW: "1.2",
    eyeRxMul: 1.16,
    eyeRyMul: 0.96,
  },
};

export function resolveActorStylePack(styleId) {
  if (styleId === "cel_anime") return ACTOR_STYLE_PACKS.anime_cel;
  return ACTOR_STYLE_PACKS[styleId] || ACTOR_STYLE_PACKS.classic;
}

/**
 * Commercial Storybook Eye with FACS Eyelid Mood, Directional Gaze, Archetype Shape & Close-Up Facial LOD
 */
function renderIllustratedEye(cx, cy, rx, ry, irisCol, lashCol, skinShadow, blink, isShock, isFemale, wingDir = 1, gazeX = 0, gazeY = 0, lidDrop = 0, hasTear = false, styleId = "classic", isCloseUpLod = false, hk = "") {
  const pack = resolveActorStylePack(styleId);
  const isFelineQueen = hk === "queen" || hk === "royal_hood";
  const isDoePrincess = hk === "snow_white";
  const erx = rx * pack.eyeRxMul * (isFelineQueen ? 1.08 : 1.0);
  const ery = ry * pack.eyeRyMul * (isFelineQueen ? 0.84 : isDoePrincess ? 1.06 : 1.0);
  if (blink) {
    return `<path d="M ${(cx - erx).toFixed(1)},${cy} Q ${cx},${(cy + 3.4).toFixed(1)} ${(cx + erx).toFixed(1)},${cy}" fill="none" stroke="${lashCol}" stroke-width="${styleId === "gothic_woodcut" ? "3.0" : "2.4"}" stroke-linecap="round"/>`;
  }
  const pScale = isShock ? 0.42 : styleId === "gothic_woodcut" ? 0.48 : 0.66;
  const ix = cx + gazeX * erx * 0.32;
  const iy = cy + 0.4 + gazeY * ery * 0.26;
  const tearSvg = hasTear
    ? `<path d="M ${(cx + wingDir * erx * 0.65).toFixed(1)},${(cy + ery * 0.85).toFixed(1)} Q ${(cx + wingDir * erx * 0.95).toFixed(1)},${(cy + ery * 1.85).toFixed(1)} ${(cx + wingDir * erx * 0.55).toFixed(1)},${(cy + ery * 2.25).toFixed(1)} Q ${(cx + wingDir * erx * 0.25).toFixed(1)},${(cy + ery * 1.75).toFixed(1)} ${(cx + wingDir * erx * 0.65).toFixed(1)},${(cy + ery * 0.85).toFixed(1)} Z" fill="#cdeeff" opacity="0.88"/>`
    : "";

  if (styleId === "anime_cel") {
    // Variable-width tapered calligraphic upper lash + archetype eye makeup + Close-Up LOD iris fibers!
    const queenShadow = isFelineQueen
      ? `<path d="M ${(cx - erx * 1.24).toFixed(1)},${(cy - ery * 0.22 + lidDrop * 2.8).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.72 + lidDrop * 4.0).toFixed(1)} ${(cx + erx * (1.42 * wingDir) + (wingDir < 0 ? -1.4 : 2.2)).toFixed(1)},${(cy - ery * 0.65 + lidDrop * 1.8).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.18 + lidDrop * 3.8).toFixed(1)} ${(cx - erx * 1.24).toFixed(1)},${(cy - ery * 0.22 + lidDrop * 2.8).toFixed(1)} Z" fill="#5e2b88" opacity="0.46"/>`
      : "";
    const lashTiltY = isFelineQueen ? -ery * 0.62 : -ery * 0.35;
    const topLash = `<path d="M ${(cx - erx * 1.24).toFixed(1)},${(cy - ery * 0.18 + lidDrop * 3).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.38 + lidDrop * 4.5).toFixed(1)} ${(cx + erx * 1.36 * wingDir + (wingDir < 0 ? -0.8 : 1.8)).toFixed(1)},${(cy + lashTiltY + lidDrop * 2).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.04 + lidDrop * 4.2).toFixed(1)} ${(cx - erx * 1.16).toFixed(1)},${(cy - ery * 0.04 + lidDrop * 3).toFixed(1)} Z" fill="#140e1f"/>`;
    const doubleCrease = `<path d="M ${(cx - erx * 0.86).toFixed(1)},${(cy - ery * 1.48).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.75).toFixed(1)} ${(cx + erx * 0.86).toFixed(1)},${(cy - ery * 1.42).toFixed(1)}" fill="none" stroke="${skinShadow}" stroke-width="${isCloseUpLod ? "1.35" : "1.15"}" opacity="0.82" stroke-linecap="round"/>`;
    const lodIrisDetail = isCloseUpLod
      ? `<g data-eye-lod="1">
           <ellipse cx="${ix.toFixed(1)}" cy="${(iy + 0.5).toFixed(1)}" rx="${(erx * 0.64).toFixed(1)}" ry="${(ery * 0.78).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="0.65" stroke-dasharray="1.3 1.8" opacity="0.38"/>
           <path d="M ${(cx - erx * 0.92).toFixed(1)},${(cy + ery * 0.96).toFixed(1)} Q ${cx.toFixed(1)},${(cy + ery * 1.24).toFixed(1)} ${(cx + erx * 0.92).toFixed(1)},${(cy + ery * 0.92).toFixed(1)}" fill="none" stroke="#261829" stroke-width="1.05" opacity="0.58" stroke-linecap="round"/>
           <circle cx="${(cx - wingDir * erx * 1.04).toFixed(1)}" cy="${(cy + ery * 0.16).toFixed(1)}" r="0.85" fill="#e08989" opacity="0.65"/>
         </g>`
      : "";
    return `
      ${queenShadow}${doubleCrease}
      <path d="M ${(cx - erx * 1.15).toFixed(1)},${(cy + ery * 0.1).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.2).toFixed(1)} ${(cx + erx * 1.15).toFixed(1)},${(cy + ery * 0.1).toFixed(1)} Q ${cx.toFixed(1)},${(cy + ery * 1.15).toFixed(1)} ${(cx - erx * 1.15).toFixed(1)},${(cy + ery * 0.1).toFixed(1)} Z" fill="#ffffff"/>
      <ellipse cx="${ix.toFixed(1)}" cy="${(iy + 0.5).toFixed(1)}" rx="${(erx * 0.78).toFixed(1)}" ry="${(ery * 0.94).toFixed(1)}" fill="${irisCol}" stroke="#120d1f" stroke-width="0.65"/>
      <path d="M ${(ix - erx * 0.75).toFixed(1)},${(iy - ery * 0.12).toFixed(1)} Q ${ix.toFixed(1)},${(iy - ery * 0.95).toFixed(1)} ${(ix + erx * 0.75).toFixed(1)},${(iy - ery * 0.12).toFixed(1)} Z" fill="#0e0b1a" opacity="0.50"/>
      <ellipse cx="${ix.toFixed(1)}" cy="${(iy + ery * 0.40).toFixed(1)}" rx="${(erx * 0.54).toFixed(1)}" ry="${(ery * 0.30).toFixed(1)}" fill="#ffffff" opacity="0.52"/>
      ${lodIrisDetail}
      <ellipse cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" rx="${(erx * pScale * 0.55).toFixed(1)}" ry="${(ery * pScale * 0.65).toFixed(1)}" fill="#100d1c"/>
      <circle cx="${(ix + erx * 0.34).toFixed(1)}" cy="${(iy - ery * 0.38).toFixed(1)}" r="${(erx * 0.34).toFixed(1)}" fill="#ffffff"/>
      <circle cx="${(ix - erx * 0.30).toFixed(1)}" cy="${(iy + ery * 0.36).toFixed(1)}" r="${(erx * 0.18).toFixed(1)}" fill="#ffffff" opacity="0.9"/>
      ${topLash}${tearSvg}`;
  }

  if (styleId === "gothic_woodcut") {
    // Dramatic Tim Burton / Nordic woodcut smoky eye socket + intense small iris + bold dark liner
    return `
      <ellipse cx="${cx.toFixed(1)}" cy="${(cy + 0.8).toFixed(1)}" rx="${(erx * 1.48).toFixed(1)}" ry="${(ery * 1.42).toFixed(1)}" fill="#2a1d36" opacity="0.34"/>
      <path d="M ${(cx - erx * 1.25).toFixed(1)},${(cy + 0.8).toFixed(1)} L ${cx.toFixed(1)},${(cy - ery * 1.15).toFixed(1)} L ${(cx + erx * 1.28).toFixed(1)},${(cy - 0.8).toFixed(1)} L ${cx.toFixed(1)},${(cy + ery * 1.05).toFixed(1)} Z" fill="#f5f0ea" stroke="#0d0812" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="${(Math.min(erx, ery) * 0.68).toFixed(1)}" fill="${irisCol}" stroke="#0d0812" stroke-width="1.2"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="${(Math.min(erx, ery) * 0.34).toFixed(1)}" fill="#08050c"/>
      <circle cx="${(ix + erx * 0.22).toFixed(1)}" cy="${(iy - ery * 0.24).toFixed(1)}" r="${(erx * 0.18).toFixed(1)}" fill="#ffffff"/>
      ${tearSvg}`;
  }

  if (styleId === "paper_cutout") {
    // Song-of-the-Sea geometric decorative almond eye with clean concentric iris ring
    return `
      <path d="M ${(cx - erx * 1.22).toFixed(1)},${cy.toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.28).toFixed(1)} ${(cx + erx * 1.22).toFixed(1)},${cy.toFixed(1)} Q ${cx.toFixed(1)},${(cy + ery * 1.18).toFixed(1)} ${(cx - erx * 1.22).toFixed(1)},${cy.toFixed(1)} Z" fill="#fffdf8" stroke="#3b261c" stroke-width="1.6"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="${(Math.min(erx, ery) * 0.86).toFixed(1)}" fill="${irisCol}"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="${(Math.min(erx, ery) * 0.56).toFixed(1)}" fill="none" stroke="#fffdf8" stroke-width="1.1" opacity="0.55"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="${(Math.min(erx, ery) * 0.42).toFixed(1)}" fill="#1c120d"/>
      <circle cx="${(ix + erx * 0.24).toFixed(1)}" cy="${(iy - ery * 0.26).toFixed(1)}" r="${(erx * 0.22).toFixed(1)}" fill="#fffdf8"/>
      ${tearSvg}`;
  }

  const crease = `<path d="M ${(cx - erx * 0.9).toFixed(1)},${(cy - ery - 3.0).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery - 5.2).toFixed(1)} ${(cx + erx * 0.9).toFixed(1)},${(cy - ery - 2.6).toFixed(1)}" fill="none" stroke="${skinShadow}" stroke-width="1.25" opacity="0.72" stroke-linecap="round"/>`;
  const lashPath = isFemale
    ? `<path d="M ${(cx - erx - 1.0).toFixed(1)},${(cy - 0.8 + lidDrop * 2.5).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery - 2.6 + lidDrop * 4.5).toFixed(1)} ${(cx + erx + 2.6 * wingDir).toFixed(1)},${(cy - 3.0 + lidDrop * 2.0).toFixed(1)}" fill="none" stroke="${lashCol}" stroke-width="2.7" stroke-linecap="round"/>`
    : `<path d="M ${(cx - erx - 0.5).toFixed(1)},${(cy - 0.8 + lidDrop * 2.0).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery - 1.9 + lidDrop * 4.0).toFixed(1)} ${(cx + erx + 0.5).toFixed(1)},${(cy - 0.8 + lidDrop * 2.0).toFixed(1)}" fill="none" stroke="${lashCol}" stroke-width="2.3" stroke-linecap="round"/>`;
  const heavyLid = lidDrop > 0.05
    ? `<path d="M ${(cx - erx * 1.25).toFixed(1)},${(cy - ery * 1.2).toFixed(1)} L ${(cx + erx * 1.25).toFixed(1)},${(cy - ery * 1.2).toFixed(1)} L ${(cx + erx * 1.25).toFixed(1)},${(cy - ery * (1.0 - lidDrop * 0.95)).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * (0.75 - lidDrop * 1.05)).toFixed(1)} ${(cx - erx * 1.25).toFixed(1)},${(cy - ery * (1.0 - lidDrop * 0.95)).toFixed(1)} Z" fill="${skinShadow}" opacity="0.92"/>`
    : "";
  return `
    ${crease}
    <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(erx * 1.2).toFixed(1)}" ry="${(ery * 1.1).toFixed(1)}" fill="#fffaf7"/>
    <ellipse cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" rx="${(erx * 0.86).toFixed(1)}" ry="${(ery * 0.92).toFixed(1)}" fill="${irisCol}"/>
    <path d="M ${(ix - erx * 0.62).toFixed(1)},${(iy + ery * 0.22).toFixed(1)} Q ${ix.toFixed(1)},${(iy + ery * 0.84).toFixed(1)} ${(ix + erx * 0.62).toFixed(1)},${(iy + ery * 0.22).toFixed(1)} Q ${ix.toFixed(1)},${(iy + ery * 0.50).toFixed(1)} ${(ix - erx * 0.62).toFixed(1)},${(iy + ery * 0.22).toFixed(1)} Z" fill="#ffffff" opacity="0.34"/>
    <ellipse cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" rx="${(erx * pScale * 0.72).toFixed(1)}" ry="${(ery * pScale * 0.76).toFixed(1)}" fill="#121624"/>
    <path d="M ${(cx - erx * 1.12).toFixed(1)},${(cy - ery * 0.4).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 1.05).toFixed(1)} ${(cx + erx * 1.12).toFixed(1)},${(cy - ery * 0.4).toFixed(1)} Q ${cx.toFixed(1)},${(cy - ery * 0.65).toFixed(1)} ${(cx - erx * 1.12).toFixed(1)},${(cy - ery * 0.4).toFixed(1)} Z" fill="#181c2e" opacity="0.22"/>
    <circle cx="${(ix + erx * 0.30).toFixed(1)}" cy="${(iy - ery * 0.34).toFixed(1)}" r="${(erx * 0.28).toFixed(1)}" fill="#ffffff"/>
    <circle cx="${(ix - erx * 0.26).toFixed(1)}" cy="${(iy + ery * 0.34).toFixed(1)}" r="${(erx * 0.14).toFixed(1)}" fill="#ffffff" opacity="0.78"/>
    ${heavyLid}${lashPath}${tearSvg}`;
}

/**
 * Storybook Illustration Head Renderer with Full FACS Acting Expressions & Directional Gaze
 */
function renderHighCraftHead(spec, view, t, mouthOpen, expr, uid, gaze = "center", rimColor = "", isCloseUpLod = false, localLightSide = 1, celShadowCol = "", celShadowOp = 0) {
  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const c = spec.colors;
  const blink = (t % 3.6) > 3.44;
  const fx = isThreeQ ? 6.0 : 0;
  const hair = spec.hairColor || "#1a2238";
  const hairHi = spec.hairHi || "#384c78";
  const iris = spec.irisColor || spec.eyeColor || "#3a4c78";
  const lash = "#181926";
  const hk = spec.headKind || "short_hero";
  const isFemale =
    spec.gender === "female" ||
    hk === "snow_white" || hk === "queen" || hk === "mother" ||
    hk === "classic_bob" || hk === "long_flowing" || hk === "ponytail" || hk === "bun";
  const ex = String(expr || "neutral").toLowerCase();
  const isShock = /shock|gasp|stun/.test(ex);
  const isAngry = /angry|furious|rage|fierce|wrath/.test(ex);
  const isCold = /cold|haughty|stern|pride|smug|arrogant/.test(ex);
  const isSolemn = /solemn|troubled|conflicted|serious|grim|guilty|compassionate/.test(ex);
  const isSadFear = /fear|tear|sad|plead|cry|weep|sorrow/.test(ex);
  const lidDrop = isCold ? 0.55 : isAngry ? 0.32 : isSolemn ? 0.24 : 0;
  const hasTear = /tear|cry|weep|fearful/.test(ex);

  const gStr = typeof gaze === "string" ? String(gaze || "center").toLowerCase() : "";
  const gazeX = typeof gaze === "object" && gaze !== null && Number.isFinite(gaze.x)
    ? gaze.x
    : (gStr.includes("left") ? -0.9 : gStr.includes("right") ? 0.9 : 0);
  const gazeY = typeof gaze === "object" && gaze !== null && Number.isFinite(gaze.y)
    ? gaze.y
    : (gStr.includes("down") ? 0.85 : gStr.includes("up") ? -0.85 : (isSolemn ? 0.45 : 0));

  const headDefs = `<defs>
    <radialGradient id="${uid}_skin" cx="46%" cy="38%" r="62%">
      <stop offset="0%" stop-color="${c.skin}"/><stop offset="78%" stop-color="${c.skin}"/><stop offset="100%" stop-color="${c.skinShadow}"/>
    </radialGradient>
    <linearGradient id="${uid}_hair" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${hairHi}"/><stop offset="32%" stop-color="${hair}"/><stop offset="100%" stop-color="${hair}"/>
    </linearGradient>
    <radialGradient id="${uid}_blush" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#f2849e" stop-opacity="0.52"/><stop offset="100%" stop-color="#f2849e" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

  // Delicate sculpted nose with soft highlight
  const noseSvg = isSide
    ? `<path d="M 25,-6 Q 32.5,1 26.5,7.2" fill="url(#${uid}_skin)" stroke="${c.skinShadow}" stroke-width="1.45" stroke-linecap="round"/>`
    : `<path d="M ${(fx * 0.85 - 0.8).toFixed(1)},1 Q ${(fx * 0.85 + (isThreeQ ? 3.2 : 1.6)).toFixed(1)},5.8 ${(fx * 0.85 - 1.2).toFixed(1)},8.5" fill="none" stroke="${c.skinShadow}" stroke-width="1.6" stroke-linecap="round"/>
       <circle cx="${(fx * 0.85 + 0.8).toFixed(1)}" cy="4.0" r="1.2" fill="#ffffff" opacity="0.45"/>`;

  const mouthSvg = (cx, cy, wScale = 1.0) => {
    const lip = spec.lipColor || "#c94b5e";
    if (mouthOpen > 0.07) {
      const m = clamp01(mouthOpen);
      // v37.0 5-Vowel Multi-Viseme Articulation (`ah`, `ee`, `oh`, `fv`) at ~8Hz syllable cadence
      const VISEME_SEQ = ["ah", "ee", "oh", "ah", "fv", "ee", "oh", "ah"];
      const sylIdx = Math.floor(Math.max(0, t * 24) / 3) % VISEME_SEQ.length;
      const shape = (isShock && sylIdx % 2 === 0) ? "oh" : VISEME_SEQ[sylIdx];

      if (shape === "fv") {
        // Labiodental F/V/B tuck: upper teeth resting lightly on lower lip
        const hw = (4.4 * wScale).toFixed(1);
        return `<g data-viseme-open="1"><path d="M ${(cx - Number(hw)).toFixed(1)},${cy.toFixed(1)} Q ${cx.toFixed(1)},${(cy + 2.1).toFixed(1)} ${(cx + Number(hw)).toFixed(1)},${cy.toFixed(1)}" fill="#6e182a" stroke="${lip}" stroke-width="1.5" stroke-linecap="round"/>
                <rect x="${(cx - Number(hw) * 0.60).toFixed(1)}" y="${(cy - 0.4).toFixed(1)}" width="${(Number(hw) * 1.20).toFixed(1)}" height="1.5" rx="0.6" fill="#fffafa" opacity="0.9"/></g>`;
      }
      if (shape === "oh") {
        // Rounded pursed O/U vowel
        const rx = ((2.4 + m * 1.9) * wScale).toFixed(1);
        const ry = (2.1 + m * 3.2).toFixed(1);
        const my = (cy + 0.5 + m * 0.6).toFixed(1);
        return `<g data-viseme-open="1"><ellipse cx="${cx.toFixed(1)}" cy="${my}" rx="${rx}" ry="${ry}" fill="#6b1528"/>
                <ellipse cx="${cx.toFixed(1)}" cy="${(Number(my) + Number(ry) * 0.35).toFixed(1)}" rx="${(Number(rx) * 0.55).toFixed(1)}" ry="${(Number(ry) * 0.32).toFixed(1)}" fill="#cc546a" opacity="0.85"/>
                <ellipse cx="${cx.toFixed(1)}" cy="${my}" rx="${rx}" ry="${ry}" fill="none" stroke="${lip}" stroke-width="1.6"/></g>`;
      }
      if (shape === "ee") {
        // Wide horizontal E/I vowel showing crisp upper teeth row
        const rx = ((4.3 + m * 2.2) * wScale).toFixed(1);
        const ry = (1.2 + m * 2.1).toFixed(1);
        const my = (cy + 0.4 + m * 0.4).toFixed(1);
        return `<g data-viseme-open="1"><ellipse cx="${cx.toFixed(1)}" cy="${my}" rx="${rx}" ry="${ry}" fill="#781a2f"/>
                <path d="M ${(cx - Number(rx) * 0.74).toFixed(1)},${(Number(my) - Number(ry) * 0.32).toFixed(1)} L ${(cx + Number(rx) * 0.74).toFixed(1)},${(Number(my) - Number(ry) * 0.32).toFixed(1)} L ${(cx + Number(rx) * 0.64).toFixed(1)},${(Number(my) + 0.3).toFixed(1)} L ${(cx - Number(rx) * 0.64).toFixed(1)},${(Number(my) + 0.3).toFixed(1)} Z" fill="#fffafa" opacity="0.94"/>
                <ellipse cx="${cx.toFixed(1)}" cy="${my}" rx="${rx}" ry="${ry}" fill="none" stroke="${lip}" stroke-width="1.5"/></g>`;
      }
      // Full open "ah" vowel
      const rx = ((3.6 + m * 2.3) * wScale).toFixed(1);
      const ry = (1.7 + m * 3.8).toFixed(1);
      const my = (cy + m * 0.8).toFixed(1);
      return `<g data-viseme-open="1"><ellipse cx="${cx.toFixed(1)}" cy="${my}" rx="${rx}" ry="${ry}" fill="#7f1d32"/>
              <ellipse cx="${cx.toFixed(1)}" cy="${(Number(my) + Number(ry) * 0.42).toFixed(1)}" rx="${(Number(rx) * 0.58).toFixed(1)}" ry="${(Number(ry) * 0.34).toFixed(1)}" fill="#d45d72" opacity="0.88"/>
              <path d="M ${(cx - Number(rx) * 0.66).toFixed(1)},${(Number(my) - Number(ry) * 0.62).toFixed(1)} Q ${cx.toFixed(1)},${(Number(my) - Number(ry) * 0.35).toFixed(1)} ${(cx + Number(rx) * 0.66).toFixed(1)},${(Number(my) - Number(ry) * 0.62).toFixed(1)} Z" fill="#fff9f9" opacity="0.92"/>
              <ellipse cx="${cx.toFixed(1)}" cy="${my}" rx="${rx}" ry="${ry}" fill="none" stroke="${lip}" stroke-width="1.6"/></g>`;
    }
    if (isAngry) {
      return `<path d="M ${(cx - 6.8 * wScale).toFixed(1)},${(cy + 2.8).toFixed(1)} Q ${cx.toFixed(1)},${(cy - 2.6).toFixed(1)} ${(cx + 6.8 * wScale).toFixed(1)},${(cy + 2.8).toFixed(1)}" fill="none" stroke="${lip}" stroke-width="2.5" stroke-linecap="round"/>`;
    }
    if (isShock) {
      return `<ellipse cx="${cx.toFixed(1)}" cy="${(cy + 1.0).toFixed(1)}" rx="${(4.2 * wScale).toFixed(1)}" ry="3.4" fill="#8f2136" stroke="${lip}" stroke-width="1.3"/>`;
    }
    if (isSadFear) {
      return `<path d="M ${(cx - 5.8 * wScale).toFixed(1)},${(cy + 2.6).toFixed(1)} Q ${cx.toFixed(1)},${(cy - 1.4).toFixed(1)} ${(cx + 5.8 * wScale).toFixed(1)},${(cy + 2.6).toFixed(1)}" fill="none" stroke="${lip}" stroke-width="2.1" stroke-linecap="round"/>`;
    }
    if (isSolemn || isCold) {
      return `<path d="M ${(cx - 6.0 * wScale).toFixed(1)},${(cy + 0.8).toFixed(1)} Q ${cx.toFixed(1)},${(cy + (isCold ? -0.4 : 0.4)).toFixed(1)} ${(cx + 6.0 * wScale).toFixed(1)},${(cy + (isCold ? -0.8 : 1.0)).toFixed(1)}" fill="none" stroke="${lip}" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    return `<path d="M ${(cx - 6.4 * wScale).toFixed(1)},${(cy - 0.8).toFixed(1)} Q ${cx.toFixed(1)},${(cy + 4.4).toFixed(1)} ${(cx + 6.4 * wScale).toFixed(1)},${(cy - 0.8).toFixed(1)}" fill="none" stroke="${lip}" stroke-width="2.2" stroke-linecap="round"/>
            ${isFemale ? `<path d="M ${(cx - 4.4 * wScale).toFixed(1)},${(cy - 0.6).toFixed(1)} Q ${(cx - 1.8 * wScale).toFixed(1)},${(cy - 2.4).toFixed(1)} ${cx.toFixed(1)},${(cy - 1.2).toFixed(1)} Q ${(cx + 1.8 * wScale).toFixed(1)},${(cy - 2.4).toFixed(1)} ${(cx + 4.4 * wScale).toFixed(1)},${(cy - 0.6).toFixed(1)}" fill="none" stroke="${lip}" stroke-width="1.4" opacity="0.72" stroke-linecap="round"/>` : ""}`;
  };

  const earsSvg = isSide
    ? `<ellipse cx="-4" cy="3" rx="5.5" ry="8" fill="${c.skin}" stroke="${c.skinShadow}" stroke-width="1.1"/><path d="M -5,-0.5 Q -1.5,3 -5,6" fill="none" stroke="${c.skinShadow}" stroke-width="1.4" stroke-linecap="round"/>`
    : `<ellipse cx="${(-33 + fx * 0.2).toFixed(1)}" cy="2" rx="5.5" ry="8.5" fill="${c.skinShadow}"/><ellipse cx="${(33 + fx * 0.2).toFixed(1)}" cy="2" rx="${isThreeQ ? 3.8 : 5.5}" ry="8.5" fill="${c.skin}" stroke="${c.skinShadow}" stroke-width="1.0"/>`;

  // v45.0 Secondary 24fps Hair-Lock & Braid Pendulum Physics (keeps hair alive during breathing, speech & wind!)
  const hairSway = Math.sin(t * 2.35) * 2.1 + (mouthOpen > 0.08 ? Math.sin(t * 6.8) * 1.1 : 0);
  const braidSwing = (hairSway * 1.35).toFixed(1);

  let backHair = "";
  if (hk === "snow_white" || hk === "classic_bob") {
    backHair = isSide
      ? `<g transform="rotate(${(hairSway * 0.45).toFixed(2)} 0 -32)">
           <path d="M -44,-4 C -50,-48 -12,-66 28,-54 C 46,-46 48,-18 38,10 C 32,26 14,34 4,32 C -6,36 -26,38 -38,26 C -48,18 -48,8 -44,-4 Z" fill="url(#${uid}_hair)"/>
           <path d="M -34,-26 C -22,-54 12,-56 30,-42 C 14,-46 -12,-42 -26,-20 Z" fill="#ffffff" opacity="0.16"/>
         </g>`
      : `<g transform="rotate(${(hairSway * 0.45).toFixed(2)} 0 -32)">
           <path d="M -52,-4 C -54,-52 -24,-66 0,-66 C 24,-66 54,-52 52,-4 C 55,20 44,36 28,38 C 20,33 14,36 0,35 C -14,36 -20,33 -28,38 C -44,36 -55,20 -52,-4 Z" fill="url(#${uid}_hair)"/>
           <path d="M -38,-24 C -30,-52 -10,-60 12,-56 C -6,-50 -24,-40 -32,-20 Z" fill="#ffffff" opacity="0.15"/>
         </g>`;
  } else if (hk === "mother") {
    // Regal braided chestnut updo + gracefully swaying over-shoulder side braid!
    backHair = `<path d="M -46,-10 C -48,-52 -22,-66 0,-66 C 22,-66 48,-52 46,-10 C 46,16 32,28 18,28 L -18,28 C -32,28 -46,16 -46,-10 Z" fill="url(#${uid}_hair)"/>
      <g transform="translate(${isSide ? -18 : 22}, 18) rotate(${braidSwing})">
        <ellipse cx="0" cy="10" rx="8.5" ry="10" fill="${hair}" stroke="#120c0e" stroke-width="1.0"/>
        <ellipse cx="2" cy="24" rx="7.5" ry="9.5" fill="${hair}" stroke="#120c0e" stroke-width="1.0"/>
        <ellipse cx="3" cy="37" rx="6.5" ry="8.5" fill="${hair}" stroke="#120c0e" stroke-width="1.0"/>
        <circle cx="3.5" cy="45" r="3.2" fill="${c.accent}"/>
        <path d="M 3.5,47 L 0,57 L 7,56 Z" fill="${hair}"/>
      </g>`;
  } else if (hk === "long_flowing") {
    backHair = `<path d="M -52,-8 C -56,-54 -24,-70 0,-70 C 24,-70 56,-54 52,-8 L 58,64 C 36,78 -36,78 -58,64 Z" fill="url(#${uid}_hair)"/>
                <path d="M -42,-24 C -32,-54 -8,-62 14,-58 C -8,-50 -24,-34 -34,42 L -46,44 Z" fill="#ffffff" opacity="0.14"/>`;
  } else if (hk === "ponytail") {
    backHair = isSide
      ? `<path d="M -38,-8 C -42,-48 -10,-62 24,-50 C 40,-42 40,-18 32,2 L -30,12 Z" fill="url(#${uid}_hair)"/>
         <path d="M -34,-26 C -64,-24 -72,14 -58,46 C -42,36 -38,6 -26,-12 Z" fill="url(#${uid}_hair)"/>
         <circle cx="-34" cy="-22" r="7" fill="${c.accent}"/>`
      : `<path d="M -42,-10 C -44,-52 -20,-64 0,-64 C 20,-64 44,-52 42,-10 C 42,10 34,20 22,20 L -22,20 C -34,20 -42,10 -42,-10 Z" fill="url(#${uid}_hair)"/>
         <path d="M 28,-28 C 56,-20 62,18 46,48 C 34,36 32,6 22,-12 Z" fill="url(#${uid}_hair)"/>`;
  } else if (hk === "bun") {
    backHair = `<circle cx="${isSide ? -36 : 0}" cy="${isSide ? -36 : -68}" r="18" fill="url(#${uid}_hair)"/>
                <circle cx="${isSide ? -38 : -4}" cy="${isSide ? -40 : -72}" r="7" fill="#ffffff" opacity="0.16"/>
                <path d="M -44,-10 C -46,-52 -20,-64 0,-64 C 20,-64 46,-52 44,-10 C 44,12 34,24 22,24 L -22,24 C -34,24 -44,12 -44,-10 Z" fill="url(#${uid}_hair)"/>`;
  } else if (hk === "queen" || hk === "royal_hood") {
    backHair = `<path d="M -48,-12 C -52,-58 -22,-74 0,-74 C 22,-74 52,-58 48,-12 L 44,38 C 26,48 -26,48 -44,38 Z" fill="#281245"/>
                <path d="M -44,-12 C -46,-48 -22,-66 -6,-68 C -24,-54 -34,-28 -34,36 L -44,38 Z" fill="#4c267d" opacity="0.48"/>`;
  } else if (hk === "prince" || hk === "huntsman" || hk === "short_hero" || hk === "bearded_ranger") {
    backHair = isSide
      ? `<path d="M -40,-8 C -44,-50 -10,-64 26,-52 C 42,-44 42,-20 34,2 C 24,18 -20,24 -38,12 Z" fill="url(#${uid}_hair)"/>`
      : `<path d="M -44,-10 C -46,-52 -20,-64 0,-64 C 20,-64 46,-52 44,-10 C 44,10 34,20 22,20 L -22,20 C -34,20 -44,10 -44,-10 Z" fill="url(#${uid}_hair)"/>`;
  } else {
    backHair = `<path d="M -44,-8 C -46,-50 -20,-62 0,-62 C 20,-62 46,-50 44,-8 C 44,18 28,32 16,32 L -16,32 C -28,32 -44,18 -44,-8 Z" fill="url(#${uid}_hair)"/>`;
  }

  const rawStyleId = spec.artStyle || "classic";
  const styleId = rawStyleId === "cel_anime" ? "anime_cel" : rawStyleId;
  // v46.0 Archetype Shape Language + Tapered Calligraphic Jaw Contour + 2-Tone Cel Chiaroscuro Face Shadow!
  const faceStrokeCol = styleId === "gothic_woodcut" ? "#0d0812" : styleId === "anime_cel" ? "#261a2e" : styleId === "paper_cutout" ? "#3b261c" : c.skinShadow;
  const faceStrokeW = styleId === "gothic_woodcut" ? "2.2" : styleId === "anime_cel" ? "1.35" : "1.3";
  const isRegalQueen = hk === "queen" || hk === "royal_hood";
  const isRuggedRanger = hk === "huntsman" || hk === "bearded_ranger";
  const faceD = styleId === "anime_cel"
    ? (isSide
      ? (isRegalQueen
        ? "M -18,-34 C 12,-38 29,-24 28,-4 C 28,8 25,21 17,30 C 11,36 1,35 -11,32 C -24,28 -28,13 -26,-6 Z"
        : isRuggedRanger
        ? "M -18,-34 C 12,-37 30,-23 29,-2 C 29,11 27,24 20,31 C 12,35 -2,35 -12,33 C -25,30 -29,14 -27,-6 Z"
        : "M -18,-34 C 10,-37 28,-24 27,-3 C 27,8 25,19 19,27 C 13,34 2,35 -10,33 C -24,30 -28,14 -26,-6 Z")
      : (isRegalQueen
        ? `M -33,-16 C -34,-37 -18,-45 ${(fx * 0.3).toFixed(1)},-45 C ${(19 + fx * 0.3).toFixed(1)},-45 34,-37 33,-16 C 35,-3 23,20 0,38 C -23,20 -35,-3 -33,-16 Z`
        : isRuggedRanger
        ? `M -35,-15 C -35,-37 -19,-45 ${(fx * 0.3).toFixed(1)},-45 C ${(20 + fx * 0.3).toFixed(1)},-45 35,-37 35,-15 C 35,8 29,25 14,34 L -13,34 C -28,25 -35,8 -35,-15 Z`
        : `M -33,-15 C -33,-37 -17,-45 ${(fx * 0.3).toFixed(1)},-45 C ${(19 + fx * 0.3).toFixed(1)},-45 33,-37 33,-15 C 32,9 20,27 0,36 C -20,27 -32,9 -33,-15 Z`))
    : styleId === "gothic_woodcut"
    ? (isSide
      ? "M -18,-35 L 33,-24 L 35,4 L 22,28 L -4,38 L -28,14 Z"
      : `M -34,-18 L -28,-42 L ${(fx * 0.3).toFixed(1)},-46 L 28,-42 L 34,-18 L 28,12 L 0,39 L -28,12 Z`)
    : (isSide
      ? "M -18,-34 C 14,-38 35,-24 34,2 C 33,22 16,35 -6,34 C -24,32 -30,14 -28,-6 Z"
      : `M -36,-14 C -36,-38 -18,-46 ${(fx * 0.3).toFixed(1)},-46 C ${(20 + fx * 0.3).toFixed(1)},-46 36,-38 36,-14 C 36,12 22,35 0,36 C -22,35 -36,12 -36,-14 Z`);

  const taperedJawInk = styleId === "anime_cel"
    ? (isSide
      ? `<path data-tapered-ink="1" d="M 27,2 C 27,15 24,25 17,32 C 11,36 2,36 -8,34 C 2,34 11,33 16,29 C 22,23 25,14 27,2 Z" fill="#191021"/>`
      : `<path data-tapered-ink="1" d="M -32,-2 C -30,14 -19,28 0,37.4 C 19,28 30,14 32,-2 C 29,12 18,25 0,34.8 C -18,25 -29,12 -32,-2 Z" fill="#191021"/>`)
    : "";
  const faceCelShadow = celShadowCol && celShadowOp > 0.02 && !isSide
    ? (localLightSide >= 0
      ? `<path data-cel-chiaroscuro="1" d="M -33,-15 C -33,-36 -18,-44 -4,-44 C -14,-26 -16,6 -2,35 C -20,26 -32,8 -33,-15 Z" fill="${celShadowCol}" opacity="${celShadowOp.toFixed(2)}" stroke="none"/>`
      : `<path data-cel-chiaroscuro="1" d="M 33,-15 C 33,-36 18,-44 4,-44 C 14,-26 16,6 2,35 C 20,26 32,8 33,-15 Z" fill="${celShadowCol}" opacity="${celShadowOp.toFixed(2)}" stroke="none"/>`)
    : "";
  const faceRimCut = rimColor && styleId === "anime_cel"
    ? (isSide
      ? `<path d="M 26,-16 C 28,-2 25,16 17,28" fill="none" stroke="${rimColor}" stroke-width="1.9" opacity="0.62" stroke-linecap="round"/>`
      : localLightSide >= 0
      ? `<path d="M 31,-14 C 31,5 21,23 4,34" fill="none" stroke="${rimColor}" stroke-width="1.9" opacity="0.58" stroke-linecap="round"/>`
      : `<path d="M -31,-14 C -31,5 -21,23 -4,34" fill="none" stroke="${rimColor}" stroke-width="1.9" opacity="0.58" stroke-linecap="round"/>`)
    : "";
  const face = `<path d="${faceD}" fill="url(#${uid}_skin)" stroke="${faceStrokeCol}" stroke-width="${faceStrokeW}" stroke-linejoin="round"/>${faceCelShadow}${faceRimCut}${taperedJawInk}`;

  // Layered Front Hair + Cheek-Framing Side Locks + Soft Crescent Sheen (ZERO ugly grey zig-zag lightning lines & ZERO side-view white holes!)
  let bangs = "";
  if (hk === "snow_white" || hk === "mother" || hk === "classic_bob" || hk === "long_flowing") {
    bangs = isSide
      ? `<path d="M -38,-10 C -42,-48 -8,-62 24,-46 C 32,-40 34,-28 29,-18 C 21,-26 11,-27 2,-17 C -2,-8 -1,-1 -4,4 C -6,-4 -10,-6 -14,-1 C -16,12 -12,24 -6,31 C -22,28 -36,14 -38,-10 Z" fill="url(#${uid}_hair)"/>
         <path d="M -22,-42 Q 2,-52 22,-38" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.18"/>`
      : `<path d="M -40,-16 C -42,-52 -16,-63 0,-63 C 16,-63 42,-52 40,-16 C 31,-29 15,-35 2,-24 C -10,-35 -28,-29 -40,-16 Z" fill="url(#${uid}_hair)"/>
         <g transform="rotate(${(hairSway * 0.55).toFixed(2)} 0 -20)">
           <path d="M -41,-15 C -45,2 -41,20 -31,30 C -34,14 -34,-1 -32,-14 Z M 41,-15 C 45,2 41,20 31,30 C 34,14 34,-1 32,-14 Z" fill="${hair}"/>
         </g>
         <path d="M -24,-43 Q -4,-53 18,-44" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.18"/>`;
  } else if (hk === "queen" || hk === "royal_hood") {
    // Sleek raven-dark Gothic queen coiffure & velvet veil framing cheekbones (clean, regal, zero clutter)
    bangs = isSide
      ? `<path d="M -38,-10 C -40,-50 -8,-62 25,-44 C 30,-38 30,-28 26,-20 C 18,-28 8,-26 0,-12 C -6,2 -14,16 -34,14 Z" fill="#1b0e2e"/>`
      : `<path d="M -40,-16 C -43,-54 -18,-66 0,-66 C 18,-66 43,-54 40,-16 C 31,-32 14,-37 0,-21 C -14,-37 -31,-32 -40,-16 Z" fill="#1b0e2e"/>
         <path d="M -41,-14 C -44,4 -39,24 -29,33 C -33,14 -33,-2 -31,-15 Z M 41,-14 C 44,4 39,24 29,33 C 33,14 33,-2 31,-15 Z" fill="#130921"/>`;
  } else if (hk === "prince" || hk === "short_hero" || hk === "huntsman" || hk === "bearded_ranger") {
    bangs = isSide
      ? `<path d="M -38,-12 C -36,-50 6,-58 30,-34 C 18,-34 6,-28 -2,-16 C -6,-6 -6,4 -10,10 C -14,2 -24,2 -38,-12 Z" fill="url(#${uid}_hair)"/>`
      : `<path d="M -40,-16 C -39,-50 -16,-60 4,-60 C 24,-60 39,-48 38,-16 C 27,-31 13,-36 -5,-32 C -20,-29 -30,-23 -40,-16 Z" fill="url(#${uid}_hair)"/>`;
  } else {
    bangs = `<path d="M -40,-16 C -39,-50 -16,-60 0,-60 C 16,-60 39,-50 40,-16 C 26,-29 12,-34 0,-23 C -12,-34 -26,-29 -40,-16 Z" fill="url(#${uid}_hair)"/>`;
  }

  const browCol = isAngry || hk === "queen" ? "#1c1129" : hair;
  const renderBrows = () => {
    if (isSide) {
      if (isAngry || isShock) return `<path d="M 10,-15 L 28,-8" stroke="${browCol}" stroke-width="2.9" stroke-linecap="round"/>`;
      if (isSadFear) return `<path d="M 11,-11 Q 20,-17 28,-13" fill="none" stroke="${browCol}" stroke-width="2.3" stroke-linecap="round"/>`;
      if (isSolemn || isCold) return `<path d="M 11,-12 L 28,-11" stroke="${browCol}" stroke-width="2.5" stroke-linecap="round"/>`;
      return `<path d="M 12,-13 Q 20,-17 28,-12" fill="none" stroke="${browCol}" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    const lx1 = (-22 + fx).toFixed(1), lx2 = (-5 + fx).toFixed(1);
    const rx1 = (6 + fx * 0.7).toFixed(1), rx2 = (22 + fx * 0.7).toFixed(1);
    if (isAngry) {
      return `<path d="M ${lx1},-16 L ${lx2},-9" stroke="${browCol}" stroke-width="3.0" stroke-linecap="round"/>
              <path d="M ${rx2},-16 L ${rx1},-9" stroke="${browCol}" stroke-width="3.0" stroke-linecap="round"/>`;
    }
    if (isShock) {
      return `<path d="M ${lx1},-17 Q ${(-13 + fx).toFixed(1)},-22 ${lx2},-16" fill="none" stroke="${browCol}" stroke-width="2.6" stroke-linecap="round"/>
              <path d="M ${rx1},-16 Q ${(14 + fx * 0.7).toFixed(1)},-22 ${rx2},-17" fill="none" stroke="${browCol}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    if (isSadFear) {
      return `<path d="M ${lx1},-11 L ${lx2},-16" stroke="${browCol}" stroke-width="2.4" stroke-linecap="round"/>
              <path d="M ${rx1},-16 L ${rx2},-11" stroke="${browCol}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    if (isSolemn) {
      return `<path d="M ${lx1},-12 L ${lx2},-11" stroke="${browCol}" stroke-width="2.6" stroke-linecap="round"/>
              <path d="M ${rx1},-11 L ${rx2},-12" stroke="${browCol}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    if (isCold) {
      return `<path d="M ${lx1},-13 Q ${(-13 + fx).toFixed(1)},-17 ${lx2},-11" fill="none" stroke="${browCol}" stroke-width="2.6" stroke-linecap="round"/>
              <path d="M ${rx1},-11 Q ${(14 + fx * 0.7).toFixed(1)},-19 ${rx2},-14" fill="none" stroke="${browCol}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    return `<path d="M ${lx1},-13 Q ${(-13 + fx).toFixed(1)},-17.5 ${lx2},-13" fill="none" stroke="${browCol}" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M ${rx1},-13 Q ${(14 + fx * 0.7).toFixed(1)},-17.5 ${rx2},-13" fill="none" stroke="${browCol}" stroke-width="2.2" stroke-linecap="round"/>`;
  };

  const eyes = (isSide
    ? renderIllustratedEye(15.5, -2, 4.3, 5.6, iris, lash, c.skinShadow, blink, isShock, isFemale, 1, gazeX, gazeY, lidDrop, hasTear, styleId, isCloseUpLod, hk)
    : renderIllustratedEye(-12.5 + fx, -2, 4.8, 5.8, iris, lash, c.skinShadow, blink, isShock, isFemale, -1, gazeX, gazeY, lidDrop, hasTear, styleId, isCloseUpLod, hk)
      + renderIllustratedEye(13.5 + fx * 0.7, -2, isThreeQ ? 4.1 : 4.8, 5.6, iris, lash, c.skinShadow, blink, isShock, isFemale, 1, gazeX, gazeY, lidDrop, hasTear, styleId, isCloseUpLod, hk))
    + renderBrows();
  const lodFacialAccents = isCloseUpLod
    ? `<g data-facial-lod="closeup">
         ${(isAngry || isSadFear || isShock || isSolemn) && !isSide
           ? `<path d="M ${(fx * 0.75 - 1.8).toFixed(1)},-13.5 L ${(fx * 0.75 - 1.0).toFixed(1)},-9.5 M ${(fx * 0.75 + 2.2).toFixed(1)},-13.5 L ${(fx * 0.75 + 1.4).toFixed(1)},-9.5" stroke="${c.skinShadow}" stroke-width="1.15" opacity="0.72" stroke-linecap="round"/>`
           : ""}
         ${!isRuggedRanger && mouthOpen <= 0.07 && !isSide
           ? `<ellipse cx="${(fx * 0.75).toFixed(1)}" cy="20.6" rx="3.2" ry="1.15" fill="#ffffff" opacity="0.32"/><path d="M ${(fx * 0.75 - 2.4).toFixed(1)},23.8 Q ${(fx * 0.75).toFixed(1)},25.2 ${(fx * 0.75 + 2.4).toFixed(1)},23.8" fill="none" stroke="${c.skinShadow}" stroke-width="1.05" opacity="0.58" stroke-linecap="round"/>`
           : ""}
       </g>`
    : "";

  let extras = "";
  const acc = spec.accessory || "";
  if (hk === "snow_white" || acc === "bow") {
    extras = isSide
      ? `<path d="M -18,-42 Q 4,-54 22,-36" fill="none" stroke="#d92b3e" stroke-width="4.2" stroke-linecap="round"/>
         <g transform="translate(2, -52)" stroke="#5c0d18" stroke-width="0.9">
           <path d="M 0,0 C -14,-10 -18,2 -9,6 Z" fill="#e03648"/>
           <path d="M 0,0 C 13,-9 17,2 9,6 Z" fill="#c42537"/>
           <circle cx="0" cy="0.5" r="3.6" fill="#ff5468"/>
         </g>`
      : `<path d="M -33,-34 Q 0,-54 33,-34" fill="none" stroke="#d92b3e" stroke-width="4.2" stroke-linecap="round"/>
         <g transform="translate(${(fx * 0.4).toFixed(1)}, -51)" stroke="#5c0d18" stroke-width="0.9">
           <path d="M 0,0 C -17,-11 -21,3 -10,7 Z" fill="#e03648"/>
           <path d="M 0,0 C 17,-11 21,3 10,7 Z" fill="#c42537"/>
           <circle cx="0" cy="0.5" r="4.2" fill="#ff5468"/>
         </g>`;
  } else if (hk === "mother") {
    extras = `<g stroke="#6b4b12" stroke-width="1.0" stroke-linejoin="round">
      <path d="M -22,-44 Q 0,-50 22,-44 L 19,-58 L 9,-50 L 0,-64 L -9,-50 L -19,-58 Z" fill="#f2cf74"/>
      <circle cx="0" cy="-52" r="2.8" fill="#c92438"/>
    </g>`;
  } else if (hk === "queen") {
    extras = `<g stroke="#5e3f0b" stroke-width="1.1" stroke-linejoin="round">
      <path d="M -26,-42 Q 0,-48 26,-42 L 24,-68 L 11,-52 L 0,-76 L -11,-52 L -24,-68 Z" fill="#eab949"/>
      <polygon points="0,-59 -4,-50 0,-43 4,-50" fill="#c8192e" stroke="none"/>
    </g>`;
  } else if (hk === "prince" || acc === "crown") {
    extras = `<path d="M -22,-46 L -18,-64 L -8,-52 L 0,-68 L 8,-52 L 18,-64 L 22,-46 Z" fill="#f2b82e"/>
              <circle cx="0" cy="-53" r="3.0" fill="#d93244"/>`;
  } else if (hk === "huntsman" || hk === "bearded_ranger") {
    const beardSvg = isSide
      ? `<path d="M -8,3 C -9,24 6,35 21,30 C 27,27 28,17 25,11 C 19,14 10,14 3,9 C -2,6 -5,3 -8,3 Z" fill="#54351f" stroke="#29180d" stroke-width="1.0"/>
         <path d="M 12,12 Q 20,10 26,13" fill="none" stroke="#6e472b" stroke-width="2.0" stroke-linecap="round"/>`
      : `<path d="M -26,9 C -25,33 -8,39 2,39 C 14,39 27,32 29,9 C 22,16 14,14 4,13 C -6,14 -16,16 -26,9 Z" fill="#54351f" stroke="#29180d" stroke-width="1.0"/>
         <path d="M -9,13 Q 3,9 16,13" fill="none" stroke="#6e472b" stroke-width="2.4" stroke-linecap="round"/>`;
    const hatSvg = acc === "none"
      ? ""
      : `<g stroke="#16291c" stroke-width="1.2" stroke-linejoin="round">
           <path d="M -42,-22 C -36,-58 -2,-68 28,-50 C 37,-44 41,-32 40,-21 Z" fill="#2b4c36"/>
           <path d="M -46,-18 C -18,-27 18,-27 46,-17 C 32,-13 -28,-13 -46,-18 Z" fill="#1d3625"/>
           <path d="M -20,-42 C -34,-58 -44,-65 -49,-68 C -39,-68 -28,-59 -13,-44 Z" fill="#b84a35" stroke="#4a1a10" stroke-width="0.9"/>
         </g>`;
    extras = `${hatSvg}${beardSvg}`;
  }
  if (acc === "glasses") {
    extras += isSide
      ? `<circle cx="20" cy="-2" r="9.5" fill="none" stroke="#242938" stroke-width="2.3"/>`
      : `<circle cx="${(-13 + fx).toFixed(1)}" cy="-2" r="9.5" fill="none" stroke="#242938" stroke-width="2.3"/>
         <circle cx="${(14 + fx * 0.7).toFixed(1)}" cy="-2" r="9.5" fill="none" stroke="#242938" stroke-width="2.3"/>
         <line x1="${(-3.5 + fx).toFixed(1)}" y1="-2" x2="${(4.5 + fx * 0.7).toFixed(1)}" y2="-2" stroke="#242938" stroke-width="2.3"/>`;
  } else if (acc === "visor") {
    extras += isSide
      ? `<path d="M 8,-14 L 38,-10 L 34,8 L 10,6 Z" fill="#42e8ff" opacity="0.42" stroke="#9cf5ff" stroke-width="2"/>`
      : `<rect x="${(-26 + fx * 0.6).toFixed(1)}" y="-13" width="54" height="20" rx="8" fill="#42e8ff" opacity="0.40" stroke="#9cf5ff" stroke-width="2"/>`;
  }

  // Style-specific Cheek Blush (anime diagonal hatch, folk cutout circles, gothic none, soft radial default)
  const blush = (hk === "huntsman" || hk === "bearded_ranger" || styleId === "gothic_woodcut")
    ? ""
    : styleId === "anime_cel"
    ? (isSide
      ? `<ellipse cx="14" cy="11" rx="9" ry="5" fill="url(#${uid}_blush)"/><path d="M 10,13 L 13,9 M 14,13 L 17,9" stroke="#f06d8e" stroke-width="1.1" opacity="0.55" stroke-linecap="round"/>`
      : `<ellipse cx="${(-20 + fx).toFixed(1)}" cy="11" rx="9.5" ry="5" fill="url(#${uid}_blush)"/><ellipse cx="${(20 + fx * 0.6).toFixed(1)}" cy="11" rx="8.5" ry="4.8" fill="url(#${uid}_blush)"/><path d="M ${(-23 + fx).toFixed(1)},13 L ${(-20 + fx).toFixed(1)},9 M ${(-19 + fx).toFixed(1)},13 L ${(-16 + fx).toFixed(1)},9 M ${(17 + fx * 0.6).toFixed(1)},13 L ${(20 + fx * 0.6).toFixed(1)},9 M ${(21 + fx * 0.6).toFixed(1)},13 L ${(24 + fx * 0.6).toFixed(1)},9" stroke="#f06d8e" stroke-width="1.1" opacity="0.52" stroke-linecap="round"/>`)
    : styleId === "paper_cutout"
    ? (isSide
      ? `<circle cx="14" cy="11" r="7.5" fill="#e87a7a" opacity="0.42"/>`
      : `<circle cx="${(-21 + fx).toFixed(1)}" cy="11" r="7.8" fill="#e87a7a" opacity="0.42"/><circle cx="${(21 + fx * 0.6).toFixed(1)}" cy="11" r="7.2" fill="#e87a7a" opacity="0.42"/>`)
    : isSide
    ? `<ellipse cx="14" cy="10" rx="10" ry="6" fill="url(#${uid}_blush)"/>`
    : `<ellipse cx="${(-21 + fx).toFixed(1)}" cy="10" rx="10.5" ry="6.2" fill="url(#${uid}_blush)"/><ellipse cx="${(21 + fx * 0.6).toFixed(1)}" cy="10" rx="9.2" ry="5.5" fill="url(#${uid}_blush)"/>`;

  const mouth = hk === "huntsman" || hk === "bearded_ranger"
    ? (isSide ? mouthSvg(20, 16, 0.65) : mouthSvg(fx * 0.75, 17, 0.76))
    : isSide
    ? mouthSvg(20.5, 17.5, 0.66)
    : mouthSvg(fx * 0.75, 18.5, 0.85);

  const headRim = "";
  const styleHeadPolish = styleId === "anime_cel"
    ? `<path d="${isSide ? "M -18,-36 L -4,-44 Q 10,-48 20,-38" : "M -30,-34 L -16,-43 Q 0,-50 18,-41"}" fill="none" stroke="#ffffff" stroke-width="2.0" opacity="0.15" stroke-linecap="round"/>`
    : styleId === "gothic_woodcut"
    ? `<path d="${isSide ? "M -22,12 L -10,20" : "M -24,10 L -16,18 M 24,10 L 16,18"}" fill="none" stroke="#0d0812" stroke-width="1.6" opacity="0.55" stroke-linecap="round"/>`
    : "";
  return `${headDefs}${backHair}${earsSvg}${face}${bangs}${styleHeadPolish}${headRim}${eyes}${noseSvg}${blush}${extras}${mouth}${lodFacialAccents}`;
}

/**
 * Commercial Storybook Illustration Pure-Vector Full-Body Actor Renderer (v17.1)
 */
export function normalizeFacing(facing) {
  if (typeof facing === "number" && Number.isFinite(facing)) return facing < 0 ? -1 : 1;
  if (typeof facing === "string") {
    const s = facing.trim().toLowerCase();
    if (s === "left" || s === "-1") return -1;
  }
  return 1;
}

export function normalizeAction(action) {
  const s = String(action || "idle").toLowerCase();
  if ([
    "idle", "walk", "run", "wave", "talk", "bow", "command", "shock",
    "sew", "prick_recoil", "wish_clasp", "cradle", "plead", "draw_blade", "lower_blade", "cower",
    "sit", "sit_sew", "sit_prick", "sit_wish", "kneel",
    "fly", "glide", "land", "takeoff", "perch", "hover", "shiver", "pluck", "spin",
  ].includes(s)) return s;
  if (/fly|soar|swoop/.test(s)) return "fly";
  if (/glide/.test(s)) return "glide";
  if (/land|alight/.test(s)) return "land";
  if (/takeoff|launch/.test(s)) return "takeoff";
  if (/perch|roost/.test(s)) return "perch";
  if (/hover|flutter/.test(s)) return "hover";
  if (/pluck|peck/.test(s)) return "pluck";
  if (/sit_sew|seated_sew/.test(s)) return "sit_sew";
  if (/sit_prick|seated_prick/.test(s)) return "sit_prick";
  if (/sit_wish|seated_wish/.test(s)) return "sit_wish";
  if (/\bsit\b|seated|chair|bench/.test(s)) return "sit";
  if (/kneel/.test(s)) return "kneel";
  if (/sew|stitch|needle|embroider/.test(s)) return "sew";
  if (/prick|flinch/.test(s)) return "prick_recoil";
  if (/wish|pray|clasp/.test(s)) return "wish_clasp";
  if (/cradle|hold_baby|nurture/.test(s)) return "cradle";
  if (/plead|beg|mercy|supplicat/.test(s)) return "plead";
  if (/draw_blade|unsheathe|threaten/.test(s)) return "draw_blade";
  if (/lower_blade|spare|sheathe|relent/.test(s)) return "lower_blade";
  if (/cower|recoil|shrink/.test(s)) return "cower";
  if (/run|flee|escape|chase/.test(s)) return "run";
  if (/walk|stride|step|patrol/.test(s)) return "walk";
  if (/wave|greet|cheer/.test(s)) return "wave";
  if (/command|order|point|anger|fury/.test(s)) return "command";
  if (/shock|gasp|fear|startle/.test(s)) return "shock";
  if (/talk|speak|question/.test(s)) return "talk";
  if (/bow|kneel/.test(s)) return "bow";
  return "idle";
}

function gazeToVec(gaze, expr = "") {
  if (typeof gaze === "object" && gaze !== null && Number.isFinite(gaze.x)) return gaze;
  const g = String(gaze || "center").toLowerCase();
  const isSol = /solemn|troubled|conflicted|guilty/.test(String(expr || "").toLowerCase());
  return {
    x: g.includes("left") ? -0.9 : g.includes("right") ? 0.9 : 0,
    y: g.includes("down") ? 0.85 : g.includes("up") ? -0.85 : (isSol ? 0.45 : 0),
  };
}

function easeInOutCubic01(u) {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * v46.0 Disney 12-Principle Nonlinear Action Curve (`disneyBeatCurve01`):
 *   - 0.00..0.16 : Subtle `-0.072` Anticipation counter-dip (winding up before striking/turning/recoiling)
 *   - 0.16..0.74 : Fast Snap acceleration peaking at `1.062` dynamic overshoot
 *   - 0.74..1.00 : Damped spring settle to `1.000`
 */
function disneyBeatCurve01(u) {
  const x = clamp01(u);
  if (x < 0.16) {
    const p = x / 0.16;
    return -0.072 * Math.sin(p * Math.PI);
  }
  if (x < 0.74) {
    const p = (x - 0.16) / 0.58;
    const s = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    return 1.062 * s;
  }
  const p = (x - 0.74) / 0.26;
  return 1 + 0.062 * Math.cos(p * Math.PI * 0.5);
}

function blendFlatPoseStates(pA, pB, alpha, view = "three_quarter") {
  const w = disneyBeatCurve01(alpha);
  const wClamped = easeInOutCubic01(alpha);
  const mix = (a, b) => a + (b - a) * w;
  const pick = wClamped < 0.5 ? pA : pB;
  const clampElbow = (deg) => (view === "side" || view === "three_quarter" ? Math.min(0, deg) : deg);
  const clampKnee = (deg) => (view === "side" || view === "three_quarter" ? Math.max(0, deg) : deg);
  return {
    ...pick,
    bobY: mix(pA.bobY, pB.bobY),
    pelvisDrop: lerp(pA.pelvisDrop || 0, pB.pelvisDrop || 0, wClamped),
    seated: wClamped < 0.5 ? Boolean(pA.seated) : Boolean(pB.seated),
    torsoLean: mix(pA.torsoLean, pB.torsoLean),
    headDeg: mix(pA.headDeg || 0, pB.headDeg || 0),
    lLegDeg: mix(pA.lLegDeg, pB.lLegDeg),
    rLegDeg: mix(pA.rLegDeg, pB.rLegDeg),
    lKneeDeg: clampKnee(mix(pA.lKneeDeg, pB.lKneeDeg)),
    rKneeDeg: clampKnee(mix(pA.rKneeDeg, pB.rKneeDeg)),
    lAnkleDeg: mix(pA.lAnkleDeg, pB.lAnkleDeg),
    rAnkleDeg: mix(pA.rAnkleDeg, pB.rAnkleDeg),
    lLegLiftY: Math.min(0, lerp(pA.lLegLiftY, pB.lLegLiftY, wClamped)),
    rLegLiftY: Math.min(0, lerp(pA.rLegLiftY, pB.rLegLiftY, wClamped)),
    lArmDeg: mix(pA.lArmDeg, pB.lArmDeg),
    lForearmDeg: clampElbow(mix(pA.lForearmDeg, pB.lForearmDeg)),
    rArmDeg: mix(pA.rArmDeg, pB.rArmDeg),
    rForearmDeg: clampElbow(mix(pA.rForearmDeg, pB.rForearmDeg)),
    mouthOpen: clamp01(lerp(pA.mouthOpen, pB.mouthOpen, wClamped)),
  };
}

/**
 * Evaluates intra-shot Pose-to-Pose Acting Breakdown (`acting_beats[]`) with automatic
 * Disney/KyoAni `Eye Lead` (eyes shift 0.18s BEFORE the head/body pose transitions!).
 */
export function evaluateIntraShotActing(beats, localT, view, speechLevel, fallback, loco = {}) {
  if (!Array.isArray(beats) || beats.length === 0) {
    const act = normalizeAction(fallback.action);
    return {
      pose: evaluateFlatVectorPose(view, act, localT, speechLevel, loco),
      expr: fallback.expr || "neutral",
      gaze: gazeToVec(fallback.gaze, fallback.expr),
      prop: fallback.prop || "",
      headOffset: Number(fallback.headTilt || 0),
    };
  }
  const sorted = [...beats].sort((a, b) => Number(a.at || 0) - Number(b.at || 0));
  let curIdx = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (localT >= Number(sorted[i].at || 0)) curIdx = i;
    else break;
  }
  const cur = sorted[curIdx];
  const prev = curIdx > 0 ? sorted[curIdx - 1] : null;
  const next = curIdx + 1 < sorted.length ? sorted[curIdx + 1] : null;

  const curAct = normalizeAction(cur.action || fallback.action);
  const curLocalT = Math.max(0, localT - Number(cur.at || 0));
  let pose = evaluateFlatVectorPose(view, curAct, curLocalT, speechLevel, loco);
  let headOffset = Number(cur.headTilt || 0);

  const blendDur = Math.max(0.12, Number(cur.blend ?? 0.38));
  if (prev && curLocalT < blendDur) {
    const prevAct = normalizeAction(prev.action || fallback.action);
    const prevLocalT = Math.max(0, localT - Number(prev.at || 0));
    const prevPose = evaluateFlatVectorPose(view, prevAct, prevLocalT, speechLevel, loco);
    const alpha = clamp01(curLocalT / blendDur);
    pose = blendFlatPoseStates(prevPose, pose, alpha, view);
    headOffset = Number(prev.headTilt || 0) + (headOffset - Number(prev.headTilt || 0)) * disneyBeatCurve01(alpha);
  }

  // Eye Lead (Thought Lead): shift gaze & micro-expression 0.18s BEFORE next physical beat!
  let expr = cur.expr || fallback.expr || "neutral";
  const curGaze = gazeToVec(cur.gaze || fallback.gaze, expr);
  let gaze = curGaze;
  const eyeLeadSec = 0.18;
  if (next) {
    const timeToNext = Number(next.at || 0) - localT;
    if (timeToNext <= eyeLeadSec && timeToNext >= 0) {
      const leadP = easeInOutCubic01(1 - timeToNext / eyeLeadSec);
      const nextGaze = gazeToVec(next.gaze || cur.gaze || fallback.gaze, next.expr || expr);
      gaze = { x: lerp(curGaze.x, nextGaze.x, leadP), y: lerp(curGaze.y, nextGaze.y, leadP) };
      if (leadP > 0.65 && next.expr) expr = next.expr;
    }
  }
  if (prev && curLocalT < 0.16) {
    // Finish settling eye lead smoothly after beat boundary
    const prevGaze = gazeToVec(prev.gaze || fallback.gaze, prev.expr || expr);
    const settleP = easeInOutCubic01(0.6 + 0.4 * (curLocalT / 0.16));
    gaze = { x: lerp(prevGaze.x, curGaze.x, settleP), y: lerp(prevGaze.y, curGaze.y, settleP) };
  }

  return {
    pose,
    expr,
    gaze,
    prop: cur.prop !== undefined ? cur.prop : (fallback.prop || ""),
    headOffset,
  };
}

// Hand-Socket Prop Library moved to ./hand-props-library.mjs

function renderCradledBabyPropSvg(uid, skinCol = "#fce8dc", skinShadow = "#e4c3b0") {
  // High-contrast, completely unoccluded royal swaddled newborn Snow White cradled in foreground arms!
  return `<g id="${uid}_baby_bundle" transform="translate(22, -10) rotate(-6)">
    <!-- Soft shadow separating royal swaddle from the Queen's light gown -->
    <ellipse cx="0" cy="12" rx="35" ry="14" fill="#1b1424" opacity="0.24"/>
    <!-- Royal crimson velvet outer blanket fold + ivory quilted inner wrap -->
    <path d="M -34,2 C -34,-12 -14,-19 14,-18 C 36,-17 42,-5 38,8 C 34,19 8,22 -18,17 C -30,14 -34,9 -34,2 Z" fill="#a81c2e" stroke="#69101d" stroke-width="1.6"/>
    <path d="M -27,1 C -26,-10 -8,-15 14,-14 C 31,-13 36,-3 32,7 C 28,15 8,17 -14,13 C -24,11 -27,6 -27,1 Z" fill="#fffaf0" stroke="#d4af37" stroke-width="1.8"/>
    <!-- Golden royal brocade sash crossing the swaddle -->
    <path d="M -16,-11 Q -6,3 0,14 M -4,-13 Q 6,1 12,13" fill="none" stroke="#d4af37" stroke-width="2.4" opacity="0.88" stroke-linecap="round"/>
    <!-- Adorable sleeping newborn Snow White head on outer right (completely clear of Mother's hair!) -->
    <circle cx="17" cy="-6" r="12.5" fill="#fff5f0" stroke="#d9bfb4" stroke-width="1.2"/>
    <path d="M 6,-11 C 9,-21 25,-21 29,-11 C 23,-15 14,-15 6,-11 Z" fill="#12141c"/>
    <circle cx="18" cy="-17.5" r="2.8" fill="#d92638"/>
    <circle cx="12.5" cy="-4.5" r="2.6" fill="#f48ca3" opacity="0.50"/>
    <circle cx="22.0" cy="-4.5" r="2.4" fill="#f48ca3" opacity="0.50"/>
    <!-- Closed peaceful sleeping eyelashes & tiny red rosebud mouth -->
    <path d="M 11.5,-7 Q 14,-5 16.5,-7 M 18.5,-7 Q 20.8,-5 23.2,-7" fill="none" stroke="#1e1b24" stroke-width="1.45" stroke-linecap="round"/>
    <circle cx="17.5" cy="-2.0" r="1.7" fill="#c81e2b"/>
    <!-- Gentle foreground cradling hand supporting the bottom edge of the royal swaddle -->
    <ellipse cx="2" cy="14" rx="9" ry="5.5" fill="${skinCol}" stroke="${skinShadow}" stroke-width="1.1"/>
  </g>`;
}

export function renderHighCraftActorSvg({
  x = 640,
  y = 600,
  scale = 1,
  view = "front",
  facing = 1,
  action = "idle",
  pose: poseAlias,
  t = 0,
  speechLevel,
  listenLevel = 0,
  expr = "neutral",
  gaze = "center",
  prop = "",
  actingBeats,
  velocityX = 0,
  walkDistPx,
  angleDeg = 0,
  landed = false,
  cameraAngle = "eye_level",
  cameraZoom = 1,
  ambientTint = "",
  ambientOpacity = 0,
  grade = "",
  interior = false,
  wind = 0.25,
  rimColor = "",
  lightDir = 0,
  spec: rawSpec,
}) {
  const spec = normalizeActorSpec(rawSpec);
  const safeX = Number.isFinite(Number(x)) ? Number(x) : 640;
  const safeY = Number.isFinite(Number(y)) ? Number(y) : 600;
  const safeScale = Number.isFinite(Number(scale)) && Number(scale) > 0 ? Number(scale) : 1;
  const safeFacing = normalizeFacing(facing);
  const safeLightDir = Number.isFinite(Number(lightDir)) ? Math.sign(Number(lightDir)) : 0;

  // v37.0/v41.0 Traced Pure-Vector Key-Pose Actor Renderer (Elevation-Aware + CV Auto-Landmarks!)
  if (rawSpec?.poseSvgs && typeof rawSpec.poseSvgs === "object" && Object.keys(rawSpec.poseSvgs).length > 0) {
    return renderTracedPoseActorSvg({
      x: safeX,
      y: safeY,
      scale: safeScale,
      facing: safeFacing,
      action: action !== "idle" ? action : (poseAlias || action),
      cameraAngle,
      t,
      speechLevel: speechLevel ?? 0,
      listenLevel: Number(listenLevel || 0),
      expr,
      actingBeats,
      rimColor,
      lightDir: safeLightDir,
      ambientOpacity,
      grade,
      interior,
      spec: { ...spec, ...rawSpec },
    });
  }

  // Dispatch v33 Multi-Species & Monumental Entity Rigs before humanoid solver!
  if (spec.rigType === "flyer") {
    return renderFlyerEntitySvg({
      x: safeX,
      y: safeY,
      scale: safeScale,
      facing: safeFacing,
      action: action !== "idle" ? action : (poseAlias || action),
      t,
      speechLevel: speechLevel ?? 0,
      listenLevel: Number(listenLevel || 0),
      expr,
      gaze: typeof gaze === "string" ? gaze : "center",
      prop,
      angleDeg,
      landed,
      rimColor,
      lightDir: safeLightDir,
      ambientShade: ambientOpacity,
      spec,
    });
  }
  if (spec.rigType === "statue") {
    return renderStatueEntitySvg({
      x: safeX,
      y: safeY,
      scale: safeScale,
      view,
      facing: safeFacing,
      t,
      speechLevel: speechLevel ?? 0,
      listenLevel: Number(listenLevel || 0),
      expr,
      gaze: typeof gaze === "string" ? gaze : "down",
      rimColor,
      lightDir: safeLightDir,
      spec,
    });
  }
  if (spec.rigType === "prop_rig") {
    return renderPropRigEntitySvg({
      x: safeX,
      y: safeY,
      scale: safeScale,
      t,
      action: action !== "idle" ? action : (poseAlias || action),
      spec,
    });
  }

  const baseAction = normalizeAction(action !== "idle" ? action : (poseAlias || action));
  const uid = `hc${++__actorUidCounter}`;

  const acting = evaluateIntraShotActing(actingBeats, t, view, speechLevel, {
    action: baseAction,
    expr,
    gaze,
    prop,
  }, { walkDistPx, velX: velocityX, scale: safeScale });
  const pose = acting.pose;
  const activeExpr = acting.expr;
  const activeGaze = acting.gaze;
  const activeProp = acting.prop;

  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const isHeroicRanger = spec.headKind === "huntsman" || spec.headKind === "bearded_ranger";
  const wMul = spec.build === "stocky" ? 1.24 : isHeroicRanger ? 1.15 : spec.build === "slim" ? 0.94 : 1.0;
  const waistMul = isHeroicRanger ? 0.96 : wMul;
  const c = spec.colors;
  const isGown = spec.outfit === "bell_gown" || spec.outfit === "robe" || spec.outfit === "hanfu";
  const isLongSleeve = spec.outfit === "tunic" || spec.outfit === "jumpsuit" || spec.outfit === "suit" || spec.outfit === "casual" || spec.outfit === "hanfu" || spec.outfit === "spacesuit";
  const isRun = baseAction === "run";
  const isCloseUpLod = Number(cameraZoom || 1) * safeScale >= 1.42;

  // Dramatic Micro-Acting Tension Physics (blade-hand conflict tremor, fearful shiver & sprint forward lean)
  const isBladeTension = baseAction === "draw_blade" || baseAction === "lower_blade" || /conflicted/.test(String(activeExpr));
  const bladeWristTremor = isBladeTension ? Math.sin(t * 24.0) * 1.35 : 0;
  const fearShiverX = (/fear|tear_plead/.test(String(activeExpr)) && (baseAction === "cower" || baseAction === "plead"))
    ? Math.sin(t * 21.0) * 0.65
    : 0;

  // Secondary Follow-Through Physics (cape/gown drag from travel velocity + wind flutter + living chest breath)
  const localVel = Number(velocityX || 0) * safeFacing;
  const clothDrag = Math.max(-22, Math.min(22, -localVel * 0.085));
  const clothFlutter = Math.sin(t * 3.4 + safeX * 0.02) * (3.8 * wind + Math.min(7, Math.abs(localVel) * 0.025));
  const capeSwayDeg = clothDrag * 0.65 + clothFlutter * 0.55;
  const hemLagX = (clothDrag * 0.48 + clothFlutter * 0.65).toFixed(1);
  const chestBreathY = (!isRun && baseAction !== "walk") ? Math.sin(t * 2.1 + safeX * 0.01) * 1.15 : 0;

  const bodiceL = (isSide ? -20 : isThreeQ ? -28 : -30) * wMul;
  const bodiceR = (isSide ? 22 : isThreeQ ? 23 : 30) * wMul;
  const waistL = (isSide ? -15 : isThreeQ ? -21 : -22) * waistMul;
  const waistR = (isSide ? 17 : isThreeQ ? 17 : 22) * waistMul;
  const legFill = isGown ? c.skin : c.bottom;
  const legShadow = isGown ? c.skinShadow : c.bottomShadow;

  const bodyDefs = `<defs>
    <linearGradient id="${uid}_top" x1="0" y1="0" x2="1" y2="0.3">
      <stop offset="0%" stop-color="${c.topShadow}"/><stop offset="42%" stop-color="${c.top}"/><stop offset="100%" stop-color="${c.top}"/>
    </linearGradient>
    <linearGradient id="${uid}_bot" x1="0" y1="0" x2="1" y2="0.2">
      <stop offset="0%" stop-color="${c.bottomShadow}"/><stop offset="45%" stop-color="${c.bottom}"/><stop offset="100%" stop-color="${c.bottom}"/>
    </linearGradient>
  </defs>`;

  const renderBoot = (shoeCol, isDark) => {
    const sole = isDark ? "#120d0a" : "#1f1610";
    if (isSide) {
      return `<path d="M -8,-5 L 8,-5 L 8,1 L 21,1 A 7.5,7.5 0 0,1 21,15 L -10,15 Z" fill="${shoeCol}"/>
              <path d="M 10,4 L 22,5" stroke="#ffffff" stroke-width="1.6" opacity="0.24" stroke-linecap="round"/>
              <rect x="-10" y="12.5" width="35" height="3.5" rx="1.5" fill="${sole}"/>`;
    }
    if (isThreeQ) {
      return `<path d="M -10,-4 L 9,-4 L 16,1 A 7.5,7 0 0,1 16,15 L -10,15 Z" fill="${shoeCol}"/>
              <rect x="-10" y="12.5" width="30" height="3.5" rx="1.5" fill="${sole}"/>`;
    }
    return `<path d="M -12,-2 A 12,8 0 0,1 12,-2 L 12,15 L -12,15 Z" fill="${shoeCol}"/>
            <rect x="-12" y="12.5" width="24" height="3.5" rx="1.5" fill="${sole}"/>`;
  };

  const renderLeg = (hipX, liftY, thighDeg, kneeDeg, ankleDeg, thighScaleY, shinScaleY, isDark) => {
    const fillCol = isDark ? legShadow : legFill;
    const shoeCol = isDark ? c.shoeShadow : c.shoe;
    const wTop = 8.8 * wMul, wKnee = 6.8 * wMul, wAnkle = 5.4 * wMul;
    const isBooted = !isGown;
    return `<g transform="translate(${hipX.toFixed(1)}, ${(-104 + liftY).toFixed(1)}) rotate(${thighDeg.toFixed(1)}) scale(1, ${thighScaleY.toFixed(2)})" stroke="none">
      <path d="M ${-wTop},0 A ${wTop},${wTop} 0 0,1 ${wTop},0 L ${wKnee},47 L ${-wKnee},47 Z" fill="${fillCol}"/>
      <g transform="translate(0, 46) rotate(${kneeDeg.toFixed(1)}) scale(1, ${shinScaleY.toFixed(2)})">
        <circle cx="0" cy="0" r="${wKnee}" fill="${fillCol}"/>
        <path d="M ${-wKnee},0 L ${-wAnkle},42 L ${wAnkle},42 L ${wKnee},0 Z" fill="${fillCol}"/>
        ${isBooted ? `<path d="M ${(-wKnee * 0.98).toFixed(1)},15 L ${(wKnee * 0.98).toFixed(1)},15 L ${(wAnkle * 1.15).toFixed(1)},42 L ${(-wAnkle * 1.15).toFixed(1)},42 Z" fill="${shoeCol}"/><rect x="${(-wKnee * 1.06).toFixed(1)}" y="13" width="${(wKnee * 2.12).toFixed(1)}" height="5.5" rx="1.8" fill="${c.shoe}"/>` : ""}
        <g transform="translate(0, 42) rotate(${ankleDeg.toFixed(1)})">${renderBoot(shoeCol, isDark)}</g>
      </g>
    </g>`;
  };

  const renderHand = (skinFill, sideSign, worldArmDeg) => {
    const tx = sideSign * 5.6;
    const isOpenGesture = /plead|shock|command|wave|wish/.test(baseAction);
    const customHandProp = (sideSign > 0 && spec.customParts?.propSvg && (!spec.customParts.propId || activeProp === spec.customParts.propId || activeProp === "custom"))
      ? `<g transform="translate(2, 4) rotate(${(-worldArmDeg * 0.65).toFixed(1)})" stroke="none">${spec.customParts.propSvg}</g>`
      : renderHandSocketPropSvg(activeProp, sideSign, uid, worldArmDeg);
    const fingersSvg = isOpenGesture
      ? `<path d="M -4.8,6 L -6.2,14.5 M -1.6,7 L -1.8,16.2 M 1.6,7 L 2.2,15.8 M 4.4,5.5 L 5.8,13.5" stroke="${skinFill}" stroke-width="2.3" stroke-linecap="round"/>
         <path d="M -4.8,6 L -6.2,14.5 M -1.6,7 L -1.8,16.2 M 1.6,7 L 2.2,15.8 M 4.4,5.5 L 5.8,13.5" stroke="${c.skinShadow}" stroke-width="0.7" stroke-linecap="round" opacity="0.7"/>`
      : `<path d="M -3.5,8.5 Q 0,11.5 3.8,8.5 M -3.0,6.0 Q 0.2,8.5 3.6,6.0" fill="none" stroke="${c.skinShadow}" stroke-width="0.9" stroke-linecap="round"/>`;
    return `<g transform="translate(0, 35)" stroke="none">
      <path d="M -5.0,-2 C -6.8,3 -6.0,9.5 -0.8,11.2 C 4.2,11.6 6.8,7 5.8,1 C 5.4,-2 2.8,-3 -5.0,-2 Z" fill="${skinFill}" stroke="${c.skinShadow}" stroke-width="0.95"/>
      ${fingersSvg}
      <ellipse cx="${tx.toFixed(1)}" cy="2.6" rx="2.5" ry="4.6" fill="${skinFill}" stroke="${c.skinShadow}" stroke-width="0.85" transform="rotate(${sideSign * -26} ${tx.toFixed(1)} 2.6)"/>
      ${customHandProp}
    </g>`;
  };

  const renderArm = (sideSign, sx, armDeg, forearmDeg, scaleY, isDark) => {
    const skinFill = isDark ? c.skinShadow : c.skin;
    const isRoyalBellSleeve = spec.outfit === "robe";
    const isRangerBracer = spec.headKind === "huntsman" || spec.headKind === "bearded_ranger";
    const armTopFill = (isLongSleeve || isRoyalBellSleeve) ? (isDark ? c.topShadow : c.top) : skinFill;
    const cuffCol = isDark ? c.accentShadow : c.accent;
    const worldArmDeg = (pose.torsoLean || 0) + armDeg + forearmDeg;
    const sleeveCap = spec.hasPuffSleeves
      ? `<g stroke="#261816" stroke-width="1.05">
           <path d="M -11,-1 C -16,6 -15,19 -8,23 L 8,23 C 15,19 16,6 11,-1 C 6,-5 -6,-5 -11,-1 Z" fill="#f7efe2"/>
           <path d="M -4,1 C -7,8 -6,16 -3,21 M 4,1 C 7,8 6,16 3,21" fill="none" stroke="#d4c3ad" stroke-width="1.3" stroke-linecap="round"/>
           <rect x="-8.2" y="21.5" width="16.4" height="3.2" rx="1.5" fill="${cuffCol}"/>
         </g>`
      : `<path d="M -8.2,0 A 8.2,8.2 0 0,1 8.2,0 L 7.2,19 L -7.2,19 Z" fill="${isDark ? c.topShadow : c.top}"/>`;
    const forearmSleeve = isRoyalBellSleeve
      ? `<path d="M -5.6,0 L -9.8,33 C -4,36 4,36 7.8,32 L 5.6,0 Z" fill="${armTopFill}"/>
         <path d="M -9.6,32.5 Q -1,35.8 7.6,31.8" fill="none" stroke="${cuffCol}" stroke-width="2.4" stroke-linecap="round"/>`
      : isRangerBracer
      ? `<path d="M -5.4,0 L -4.4,34 A 4.4,4.4 0 0,0 4.4,34 L 5.4,0 Z" fill="${armTopFill}"/>
         <path d="M -5.1,14 L -4.5,32 L 4.5,32 L 5.1,14 Z" fill="#593a24" stroke="#29190e" stroke-width="0.9"/>`
      : `<path d="M -5.2,0 L -4.0,34 A 4.0,4.0 0 0,0 4.0,34 L 5.2,0 Z" fill="${armTopFill}"/>
         ${isLongSleeve ? `<rect x="-4.8" y="29" width="9.6" height="4.5" rx="2" fill="${cuffCol}"/>` : ""}`;
    return `<g transform="translate(${sx.toFixed(1)}, -46) rotate(${armDeg.toFixed(1)}) scale(1, ${scaleY.toFixed(2)})" stroke="none">
      <path d="M -6.8,0 A 6.8,6.8 0 0,1 6.8,0 L 5.6,48 A 5.6,5.6 0 0,1 -5.6,48 Z" fill="${armTopFill}"/>
      ${sleeveCap}
      <g transform="translate(0, 48) rotate(${forearmDeg.toFixed(1)})">
        <circle cx="0" cy="0" r="5.5" fill="${armTopFill}"/>
        ${forearmSleeve}
        ${renderHand(skinFill, sideSign, worldArmDeg)}
      </g>
    </g>`;
  };

  const leftArmEl = renderArm(-1, isSide ? -3 : isThreeQ ? -29 * wMul : bodiceL - 3, pose.lArmDeg, pose.lForearmDeg, pose.lArmScaleY, pose.leftArmLayer === "back");
  const rightForearmWithTremor = (isSide || isThreeQ) ? Math.min(0, pose.rForearmDeg - Math.abs(bladeWristTremor)) : (pose.rForearmDeg + bladeWristTremor);
  const rightArmEl = renderArm(1, isSide ? 4 : isThreeQ ? 24 * wMul : bodiceR + 3, pose.rArmDeg, rightForearmWithTremor, pose.rArmScaleY, pose.rightArmLayer === "back");
  const leftLegEl = renderLeg(isSide ? 1 : isThreeQ ? -13 * wMul : -16 * wMul, pose.lLegLiftY, pose.lLegDeg, pose.lKneeDeg, pose.lAnkleDeg, pose.lThighScaleY, pose.lShinScaleY, pose.leftLegLayer === "back");
  const rightLegEl = renderLeg(isSide ? -1 : isThreeQ ? 13 * wMul : 16 * wMul, pose.rLegLiftY, pose.rLegDeg, pose.rKneeDeg, pose.rAnkleDeg, pose.rThighScaleY, pose.rShinScaleY, pose.rightLegLayer === "back");

  const capeOuterCol = spec.capeColor || (spec.headKind === "queen" ? "#1a0e2b" : spec.headKind === "huntsman" ? "#54483c" : c.topShadow);
  const capeInnerCol = spec.capeInnerColor || (spec.headKind === "queen" ? "#6e1326" : "#3b3229");
  const capeSvg = spec.hasCape
    ? `<g transform="translate(0, -184) rotate(${(pose.torsoLean * 0.5 + capeSwayDeg - (isSide ? (isRun ? 24 : 12) : 0)).toFixed(1)})" stroke="#1c1218" stroke-width="1.1">
        <path d="${isSide ? "M -12,2 C -46,44 -68,108 -64,154 L -14,150 C -6,104 -4,48 4,2 Z" : `M ${-26 * wMul},2 C ${-46 * wMul},48 ${-58 * wMul},106 ${-56 * wMul},154 L ${56 * wMul},154 C ${58 * wMul},106 ${46 * wMul},48 ${26 * wMul},2 Z`}" fill="${capeOuterCol}"/>
        <path d="${isSide ? "M -12,2 C -46,44 -68,108 -64,154 L -42,152 C -44,106 -28,48 -6,2 Z" : `M ${-26 * wMul},2 C ${-38 * wMul},48 ${-46 * wMul},106 ${-44 * wMul},154 L ${-56 * wMul},154 C ${-58 * wMul},106 ${-46 * wMul},48 ${-26 * wMul},2 Z`}" fill="${capeInnerCol}" stroke="none"/>
      </g>` : "";

  // Velvet/Silk Gradient Pleated Gown: TRUE SEATED LAP-DRAPE when seated vs Standing Bell-Gown! (Kneeling is NOT seated on a chair!)
  const pelvisDrop = Number(pose.pelvisDrop || 0);
  const isKneeling = baseAction === "kneel";
  const isSeated = !isKneeling && Boolean(pose.seated || pelvisDrop >= 30);
  const lowerOutfitSvg = isGown
    ? isSeated
      ? `<g id="${uid}_seated_gown">
         <!-- Seated gown bends forward across the thighs/lap (+56px) then cascades down over the front edge of the chair cushion! -->
         <path d="M ${waistL},-2 L ${waistR},-2 C ${38 * wMul},2 ${64 * wMul},10 ${68 * wMul},30 C ${72 * wMul},54 ${74 * wMul},78 ${72 * wMul},92 Q ${24 * wMul},100 ${-30 * wMul},90 C ${-38 * wMul},64 ${-34 * wMul},26 ${waistL},-2 Z" fill="url(#${uid}_bot)"/>
         <!-- Seated lap shadow & knee-bend fold creases -->
         <path d="M ${waistL},-2 L ${waistL * 0.4},0 C ${-14 * wMul},28 ${-16 * wMul},62 ${-14 * wMul},92 L ${-30 * wMul},90 C ${-38 * wMul},64 ${-34 * wMul},26 ${waistL},-2 Z" fill="${c.bottomShadow}" opacity="0.62"/>
         <path d="M ${-4 * wMul},16 Q ${30 * wMul},24 ${62 * wMul},30" fill="none" stroke="${c.bottomShadow}" stroke-width="3.2" opacity="0.52" stroke-linecap="round"/>
         <path d="M ${26 * wMul},28 C ${34 * wMul},52 ${36 * wMul},74 ${34 * wMul},94" fill="none" stroke="${c.bottomShadow}" stroke-width="2.6" opacity="0.48" stroke-linecap="round"/>
         <path d="M ${48 * wMul},26 C ${56 * wMul},48 ${60 * wMul},72 ${58 * wMul},92" fill="none" stroke="#ffffff" stroke-width="2.6" opacity="0.32" stroke-linecap="round"/>
         <!-- Gold & lace seated hem -->
         <path d="M ${-28 * wMul},84 Q ${24 * wMul},94 ${70 * wMul},86" fill="none" stroke="#fff7dc" stroke-width="2.4" opacity="0.55"/>
         <path d="M ${-29 * wMul},88 Q ${24 * wMul},98 ${71 * wMul},90" fill="none" stroke="${c.bottomShadow}" stroke-width="3.0" opacity="0.50"/>
         <!-- Seated slippers resting forward on the floor -->
         <ellipse cx="${(48 * wMul).toFixed(1)}" cy="95" rx="13" ry="5.5" fill="${c.shoe}"/>
         <ellipse cx="${(26 * wMul).toFixed(1)}" cy="96" rx="12" ry="5.0" fill="${c.shoeShadow}"/>
         ${rimColor ? `<path d="M ${waistR},0 C ${42 * wMul},4 ${64 * wMul},14 ${68 * wMul},32 C ${72 * wMul},54 ${73 * wMul},76 ${71 * wMul},89" fill="none" stroke="${rimColor}" stroke-width="3.0" opacity="0.48" stroke-linecap="round"/>` : ""}
        </g>`
      : `<g transform="skewX(${(Number(hemLagX) * 0.35).toFixed(2)})">
       <path d="M ${waistL},0 L ${waistR},0 C ${54 * wMul},38 ${68 * wMul},82 ${68 * wMul},108 Q 0,120 ${-68 * wMul},108 C ${-68 * wMul},82 ${-54 * wMul},38 ${waistL},0 Z" fill="url(#${uid}_bot)"/>
       <path d="M ${waistL},0 L ${waistL * 0.55},0 C ${-32 * wMul},38 ${-44 * wMul},80 ${-44 * wMul},112 L ${-68 * wMul},108 C ${-68 * wMul},82 ${-54 * wMul},38 ${waistL},0 Z" fill="${c.bottomShadow}" opacity="0.65"/>
       <path d="M ${-10 * wMul},2 C ${-16 * wMul},42 ${-22 * wMul},82 ${-20 * wMul},115" fill="none" stroke="${c.bottomShadow}" stroke-width="3.2" opacity="0.58" stroke-linecap="round"/>
       <path d="M ${8 * wMul},2 C ${12 * wMul},42 ${16 * wMul},82 ${16 * wMul},116" fill="none" stroke="${c.bottomShadow}" stroke-width="2.4" opacity="0.38" stroke-linecap="round"/>
       <path d="M ${20 * wMul},4 C ${32 * wMul},42 ${42 * wMul},82 ${44 * wMul},112" fill="none" stroke="#ffffff" stroke-width="2.6" opacity="0.28" stroke-linecap="round"/>
       ${spec.headKind === "queen" || spec.headKind === "mother"
         ? `<g opacity="0.52" stroke="${c.accent}" stroke-width="1.2" fill="none">
              <polygon points="0,20 9,34 0,48 -9,34"/>
              <polygon points="0,56 12,74 0,92 -12,74"/>
              <line x1="0" y1="4" x2="0" y2="102" stroke-dasharray="4 4"/>
            </g>`
         : spec.headKind === "snow_white"
         ? `<path d="M ${waistL},0 Q ${-10 * wMul},20 0,8 Q ${10 * wMul},20 ${waistR},0" fill="#ffffff" opacity="0.26" stroke="${c.accent}" stroke-width="1.1"/>
            <path d="M ${-56 * wMul},96 Q ${-28 * wMul},106 0,98 Q ${28 * wMul},106 ${56 * wMul},96" fill="none" stroke="#fff9eb" stroke-width="2.0" opacity="0.62"/>`
         : ""}
       <path d="M ${-66 * wMul},101 Q 0,113 ${66 * wMul},101" fill="none" stroke="#fff7dc" stroke-width="2.4" opacity="0.48"${spec.artStyle === "paper_cutout" ? ' stroke-dasharray="6 4"' : ""}/>
       <path d="M ${-67 * wMul},105 Q 0,117 ${67 * wMul},105" fill="none" stroke="${c.bottomShadow}" stroke-width="3.2" opacity="0.52"/>
       ${rimColor ? `<path d="M ${waistR},2 C ${54 * wMul},38 ${67 * wMul},82 ${67 * wMul},106" fill="none" stroke="${rimColor}" stroke-width="3.0" opacity="0.46" stroke-linecap="round"/>` : ""}
      </g>`
    : `<rect x="${waistL - 2}" y="-4" width="${waistR - waistL + 4}" height="34" rx="13" fill="${c.bottom}"/>
       <g transform="rotate(${(-pose.torsoLean).toFixed(1)}) translate(0, 135)">${pose.leftLegLayer === "front" ? leftLegEl : ""}${pose.rightLegLayer === "front" ? rightLegEl : ""}</g>`;

  // Luxury Costume Trim (embroidered bodice / royal sash / ranger strap / suit tie / hanfu / spacesuit)
  const hk = spec.headKind || "";
  const genreTrim = spec.outfit === "suit"
    ? `<polygon points="-10,-54 10,-54 0,-22" fill="#f7f9fc"/><polygon points="-3,-48 3,-48 5,-24 0,-18 -5,-24" fill="${c.accent}"/>`
    : spec.outfit === "hanfu"
    ? `<path d="M -16,-54 L 8,-10 L 14,-14 L -8,-54 Z" fill="${c.accent}"/><path d="M 16,-54 L -8,-10 L -14,-14 L 8,-54 Z" fill="#fff7eb" opacity="0.88"/>`
    : spec.outfit === "spacesuit"
    ? `<rect x="-14" y="-42" width="28" height="18" rx="4" fill="#1b263b"/><rect x="-9" y="-37" width="8" height="8" rx="2" fill="#42e8ff"/><circle cx="7" cy="-33" r="3" fill="${c.accent}"/>`
    : hk === "snow_white"
    ? `<path d="M -10,-46 Q 0,-36 10,-46" fill="none" stroke="#f5d276" stroke-width="2" opacity="0.82" stroke-linecap="round"/>
       <path d="M -7,-32 L 7,-26 M 7,-32 L -7,-26 M -6,-20 L 6,-14 M 6,-20 L -6,-14" stroke="#f5d276" stroke-width="1.5" opacity="0.65" stroke-linecap="round"/>`
    : hk === "prince"
    ? `<path d="M ${bodiceL + 4},-52 L ${waistR - 4},-4" stroke="#f2b82e" stroke-width="5" opacity="0.85" stroke-linecap="round"/>`
    : hk === "huntsman" || hk === "bearded_ranger"
    ? `<path d="M ${bodiceL + 4},-50 L ${waistR - 4},-4" stroke="#5c3a22" stroke-width="5.5" opacity="0.92" stroke-linecap="round"/>
       <path d="M ${bodiceL + 7},-46 L ${bodiceL + 9},-8 M ${bodiceR - 7},-46 L ${bodiceR - 9},-8" stroke="#9c7a54" stroke-width="1.2" stroke-dasharray="3 2.5" opacity="0.72"/>
       <circle cx="-2" cy="-28" r="3.4" fill="#c99b3b" stroke="#3b240c" stroke-width="0.9"/>`
    : hk === "queen" || hk === "mother"
    ? `<path d="M -9,-48 L 0,-10 L 9,-48" fill="none" stroke="${c.accent}" stroke-width="1.5" opacity="0.72"/>
       <polygon points="0,-46 5,-39 0,-32 -5,-39" fill="${hk === "queen" ? "#2ef2a8" : "#d92638"}" stroke="${c.accent}" stroke-width="1.1"/>`
    : "";

  const bodiceSvg = `
    <path d="M ${bodiceL},-54 C ${bodiceL - 3},-32 ${waistL - 2},-14 ${waistL},0 L ${waistR},0 C ${waistR + 2},-14 ${bodiceR + 3},-32 ${bodiceR},-54 Z" fill="url(#${uid}_top)"/>
    <path d="M ${bodiceL},-54 C ${bodiceL - 3},-32 ${waistL - 2},-14 ${waistL},0 L ${waistL * 0.55},0 C ${bodiceL * 0.55},-18 ${bodiceL * 0.55},-36 ${bodiceL * 0.58},-54 Z" fill="${c.topShadow}" opacity="0.58"/>
    ${genreTrim}
    ${spec.hasCape && spec.hasCollar ? `<circle cx="${isSide ? 6 : 0}" cy="-47" r="4.8" fill="#f2b82e"/><circle cx="${isSide ? 6 : 0}" cy="-47" r="2.3" fill="${c.accent}"/>` : ""}
    ${!isGown ? `<rect x="${isSide ? 6 : -6.5}" y="-6.5" width="13" height="12" rx="3" fill="#f0b429"/><rect x="${isSide ? 9 : -3.5}" y="-3.5" width="7" height="6" rx="1.5" fill="${c.accent}"/>` : ""}`;

  const safeListen = Number.isFinite(Number(listenLevel)) ? Math.max(0, Math.min(1, Number(listenLevel))) : 0;
  const listenHeadNod = safeListen > 0.05 ? safeListen * 3.0 + Math.sin(t * 4.6) * 0.9 : 0;
  const headNod = (pose.headDeg || 0) + acting.headOffset + listenHeadNod + (pose.mouthOpen > 0.1 ? Math.sin(t * 7.0) * 2.2 : isRun ? -4 : 0);
  const localLightSide = safeLightDir !== 0 ? safeLightDir * safeFacing : 1;
  const gradeLower = String(grade || "").toLowerCase();
  const celShadowCol = /gothic|emerald_mirror|crimson_rage/.test(gradeLower)
    ? "#110722"
    : /moonlit|night|winter_cool/.test(gradeLower)
    ? "#071426"
    : /winter_warm|golden_bloom/.test(gradeLower)
    ? "#2b150a"
    : ambientTint ? "#0c1224" : "";
  const celShadowOp = /gothic|emerald_mirror|crimson_rage|moonlit|night/.test(gradeLower)
    ? 0.28
    : /winter_cool/.test(gradeLower)
    ? 0.20
    : /winter_warm|golden_bloom/.test(gradeLower)
    ? 0.14
    : ambientOpacity > 0.05 ? 0.18 : 0;
  const bodyChiaroscuroSvg = celShadowCol && celShadowOp > 0.02
    ? (localLightSide >= 0
      ? `<path data-cel-chiaroscuro="1" d="M ${bodiceL},-54 L -2,-54 L -4,0 L ${waistL},0 Z" fill="${celShadowCol}" opacity="${celShadowOp.toFixed(2)}" stroke="none"/>`
      : `<path data-cel-chiaroscuro="1" d="M 2,-54 L ${bodiceR},-54 L ${waistR},0 L 4,0 Z" fill="${celShadowCol}" opacity="${celShadowOp.toFixed(2)}" stroke="none"/>`)
    : "";
  const rimEdgeX = localLightSide >= 0 ? bodiceR : bodiceL;
  const rimWaistX = localLightSide >= 0 ? waistR : waistL;
  const rimBulge = localLightSide >= 0 ? 3 : -3;
  const rimShoulderSvg = rimColor
    ? `<path d="M ${rimEdgeX},-52 C ${rimEdgeX + rimBulge},-32 ${rimWaistX + (rimBulge > 0 ? 2 : -2)},-14 ${rimWaistX},0" fill="none" stroke="${rimColor}" stroke-width="2.6" opacity="0.58" stroke-linecap="round"/>`
    : "";
  const shadowShiftX = (-localLightSide * 6).toFixed(1);
  const floorRimSvg = rimColor
    ? `<ellipse cx="${(localLightSide * 4).toFixed(1)}" cy="2" rx="${isSide ? 42 : 48 * wMul}" ry="7" fill="${rimColor}" opacity="0.16"/>`
    : "";
  const seatStyle = spec.seatStyle || "royal_chair";
  // Configurable Seat Furniture: royal_chair (palace default), wooden_stool (humble attic/cottage), or none (stage-painted chair!)
  const seatBackSvg = !isSeated || seatStyle === "none"
    ? ""
    : seatStyle === "wooden_stool"
    ? `<g id="${uid}_seat_stool">
        <rect x="-46" y="-82" width="88" height="12" rx="4" fill="#5c3d28" stroke="#2c1b10" stroke-width="1.8"/>
        <path d="M -38,-70 L -44,0 L -33,0 L -28,-70 Z M 26,-70 L 32,0 L 21,0 L 16,-70 Z" fill="#472e1d" stroke="#2c1b10" stroke-width="1.5"/>
        <rect x="-36" y="-28" width="62" height="6" rx="2" fill="#543723" stroke="#2c1b10" stroke-width="1.2"/>
      </g>`
    : `<g id="${uid}_seat_furniture" stroke-linejoin="round">
        <!-- Proportional Carved Mahogany & Crimson-Velvet Medieval Sewing Armchair (100% motionless at y=0) -->
        <path d="M -58,-76 L -62,-214 C -62,-234 -36,-244 -12,-244 C 12,-244 34,-234 36,-214 L 32,-76 Z" fill="#422116" stroke="#24110b" stroke-width="2.0"/>
        <path d="M -50,-82 L -53,-208 C -53,-224 -32,-233 -12,-233 C 8,-233 26,-224 27,-208 L 24,-82 Z" fill="#7a1829" stroke="#b89038" stroke-width="1.4"/>
        <path d="M -26,-243 Q -12,-256 2,-243" fill="#b89038" stroke="#5e4310" stroke-width="1.2"/>
        <!-- Far-side carved oak armrest -->
        <path d="M 12,-96 C 30,-98 44,-96 50,-90 C 53,-86 51,-82 46,-82 L 14,-84 Z" fill="#422116" stroke="#24110b" stroke-width="1.4"/>
        <!-- Plush seat cushion & oak apron -->
        <rect x="-56" y="-84" width="106" height="17" rx="6" fill="#851b2d" stroke="#b89038" stroke-width="1.5"/>
        <rect x="-58" y="-69" width="110" height="12" rx="3" fill="#3a1c12" stroke="#24110b" stroke-width="1.4"/>
        <!-- Turned oak chair legs grounded firmly at y=0 -->
        <path d="M -50,-57 L -54,0 L -43,0 L -40,-57 Z M 36,-57 L 40,0 L 29,0 L 26,-57 Z" fill="#361910" stroke="#1f0e08" stroke-width="1.2"/>
        <rect x="-46" y="-22" width="78" height="5" rx="2" fill="#3a1c12" stroke="none"/>
      </g>`;
  const seatFrontArmrestSvg = (isSeated && seatStyle === "royal_chair")
    ? `<g id="${uid}_seat_armrest_fg">
        <!-- Near-side (left) Carved Scroll Armrest tucked cleanly beside the left hip ONLY (x=-74..-22, NEVER crossing her front lap!) -->
        <path d="M -72,-96 C -54,-98 -36,-97 -24,-92 C -18,-89 -18,-82 -24,-80 C -30,-79 -36,-83 -42,-83 L -70,-84 Z" fill="#4a2419" stroke="#d4af37" stroke-width="2.2"/>
        <circle cx="-24" cy="-86" r="4.8" fill="#d4af37" stroke="#7d5910" stroke-width="1.2"/>
        <!-- Turned Front Armrest Support Post down to left cushion frame -->
        <path d="M -36,-83 C -38,-73 -37,-66 -35,-58 L -26,-58 C -27,-66 -27,-73 -27,-83 Z" fill="#3a1c14" stroke="#d4af37" stroke-width="1.5"/>
      </g>`
    : "";

  const babyPropSvg = activeProp === "baby_bundle" ? renderCradledBabyPropSvg(uid, c.skin, c.skinShadow) : "";

  const stylePack = resolveActorStylePack(spec.artStyle);
  const lineCol = stylePack.lineCol;
  const lineW = stylePack.lineW;
  const hasLine = lineCol !== "none";
  // Camera-angle foreshortening: subtle perspective compression on high_angle, imposing verticality on low_angle
  const angleMulY = cameraAngle === "high_angle" ? 0.93 : cameraAngle === "low_angle" ? 1.05 : 1.0;
  const angleMulX = cameraAngle === "high_angle" ? 1.03 : cameraAngle === "low_angle" ? 0.98 : 1.0;
  const propScaleX = stylePack.propScaleX * angleMulX;
  const propScaleY = stylePack.propScaleY * angleMulY;
  const headScaleFactor = stylePack.headScale * (cameraAngle === "high_angle" ? 1.06 : cameraAngle === "low_angle" ? 0.95 : 1.0);
  const customHeadSvg = spec.customParts?.headSvg || "";
  const customHeadgearSvg = spec.customParts?.headgearSvg || "";
  const customTorsoSvg = spec.customParts?.torsoSvg
    ? `<g data-part-slot="torso" stroke="none">${spec.customParts.torsoSvg}</g>`
    : "";
  const customSkirtSvg = spec.customParts?.skirtSvg
    ? (isSeated
      ? `<g data-part-slot="skirt" transform="translate(8, 2) rotate(-42) scale(1, 0.88)" stroke="none">${spec.customParts.skirtSvg}</g>`
      : `<g data-part-slot="skirt" transform="skewX(${(Number(hemLagX) * 0.35).toFixed(2)})" stroke="none">${spec.customParts.skirtSvg}</g>`)
    : "";
  const customCapeSvg = spec.customParts?.capeSvg
    ? `<g data-part-slot="cape" transform="translate(0, -184) rotate(${(pose.torsoLean * 0.5 + capeSwayDeg - (isSide ? (isRun ? 24 : 12) : 0)).toFixed(1)})" stroke="none">${spec.customParts.capeSvg}</g>`
    : "";
  const customHeadViseme = (customHeadSvg && pose.mouthOpen > 0.08)
    ? (() => {
        const [vx, vy, vSc = 0.85] = spec.headVisemeAnchor || [6, 14, 0.85];
        return `<g transform="translate(${vx}, ${vy}) scale(${vSc})">${mouthSvg(pose.mouthOpen, activeExpr, spec.lipColor || "#9e4a48", isSide, t)}</g>`;
      })()
    : "";
  const headSlotMarkup = customHeadSvg
    ? `<g data-part-slot="head">${customHeadSvg}${customHeadViseme}</g>`
    : `${renderHighCraftHead(spec, view, t, pose.mouthOpen, activeExpr, uid, activeGaze, rimColor, isCloseUpLod, localLightSide, celShadowCol, celShadowOp)}${customHeadgearSvg ? `<g data-part-slot="headgear" transform="translate(0, -24)">${customHeadgearSvg}</g>` : ""}`;
  const ambientFilterStyle = ambientTint && ambientOpacity > 0.02
    ? ` style="filter: brightness(${(1 - ambientOpacity * 0.42).toFixed(2)})"`
    : "";

  return `<g transform="translate(${safeX.toFixed(1)}, ${safeY.toFixed(1)}) scale(${(safeFacing * safeScale * propScaleX).toFixed(3)}, ${(safeScale * propScaleY).toFixed(3)})"${hasLine ? ` stroke="${lineCol}" stroke-width="${lineW}" stroke-linejoin="round"` : ""}${ambientFilterStyle}>
    ${bodyDefs}
    <ellipse cx="${shadowShiftX}" cy="0" rx="${isSeated ? 56 : isSide ? 52 : 58 * wMul}" ry="${cameraAngle === "high_angle" ? 14 : 10}" fill="#091224" opacity="0.48" stroke="none"/>
    ${floorRimSvg}
    ${seatBackSvg}
    <g transform="translate(0, ${(pose.bobY + pelvisDrop).toFixed(2)})">
      ${customCapeSvg || capeSvg}
      ${!isSeated ? (pose.leftLegLayer === "back" ? leftLegEl : "") : ""}${!isSeated ? (pose.rightLegLayer === "back" ? rightLegEl : "") : ""}
      ${isGown && !isSeated ? ((pose.leftLegLayer === "front" ? leftLegEl : "") + (pose.rightLegLayer === "front" ? rightLegEl : "")) : ""}
      <g transform="translate(0, ${(-135 + chestBreathY).toFixed(2)}) rotate(${pose.torsoLean.toFixed(1)})">
        ${pose.leftArmLayer === "back" ? leftArmEl : ""}${pose.rightArmLayer === "back" ? rightArmEl : ""}
        ${customSkirtSvg || lowerOutfitSvg}
        <rect x="${waistL - 1}" y="-5" width="${waistR - waistL + 2}" height="9" rx="4.5" fill="${c.accent}"/>
        ${customTorsoSvg || bodiceSvg}
        ${bodyChiaroscuroSvg}
        ${rimShoulderSvg}
        ${hk === "queen"
          ? `<path d="M ${bodiceL - 3},-50 L ${bodiceL - 18},-78 L -5,-54 Z M ${bodiceR + 3},-50 L ${bodiceR + 18},-78 L 5,-54 Z" fill="#1b0d2e" stroke="#d4af37" stroke-width="1.2"/>
             <path d="M ${bodiceL - 5},-52 L ${bodiceL - 15},-73 L -8,-54 Z M ${bodiceR + 5},-52 L ${bodiceR + 15},-73 L 8,-54 Z" fill="#7a1428" stroke="none"/>`
          : hk === "huntsman" || hk === "bearded_ranger"
          ? `<path d="M ${bodiceL - 5},-52 C ${bodiceL - 10},-45 ${bodiceL - 8},-36 ${bodiceL + 2},-38 L ${bodiceL + 8},-53 Z M ${bodiceR + 5},-52 C ${bodiceR + 10},-45 ${bodiceR + 8},-36 ${bodiceR - 2},-38 L ${bodiceR - 8},-53 Z" fill="#4f331f" stroke="#24150b" stroke-width="1.1"/>`
          : spec.hasCollar
          ? `<path d="${isSide ? "M -10,-54 Q 4,-48 16,-54" : "M -14,-54 Q 0,-46 14,-54"}" fill="none" stroke="#fff7eb" stroke-width="3.2" stroke-linecap="round"/>`
          : ""}
        <path d="M -6.2,-73 C -6.0,-62 -7.2,-54 -10.5,-51 L 10.5,-51 C 7.2,-54 6.0,-62 6.2,-73 Z" fill="${c.skin}" stroke="none"/>
        <ellipse cx="0" cy="-67" rx="6.6" ry="3.8" fill="${c.skinShadow}" opacity="0.58" stroke="none"/>
        ${pose.leftArmLayer === "front" ? leftArmEl : ""}${pose.rightArmLayer === "front" ? rightArmEl : ""}
        <g transform="translate(${fearShiverX.toFixed(2)}, -88) rotate(${headNod.toFixed(1)}) scale(${headScaleFactor.toFixed(2)})" stroke="none">${headSlotMarkup}</g>
        ${babyPropSvg}
      </g>
    </g>
    ${seatFrontArmrestSvg}
  </g>`;
}

/**
 * v37.0 Theatrical Limited-Animation Pure-Vector Pose-Sheet Actor Renderer (`renderTracedPoseActorSvg`):
 * Renders custom story-specific VTracer pure-vector character artwork (`poseSvgs` dictionary) with:
 *   - Pose-to-Pose cross-dissolve & subtle spring settle across `actingBeats` (`sew <-> grief`, `idle <-> weep`)
 *   - Monumental statue physics (`rigType === "statue"`: 0 breathing bounce, golden speech resonance halo, rolling crystal teardrops)
 *   - Living humanoid secondary motion (gentle chest breathing, sewing/dialogue micro-sway, attentive listener nod)
 *   - Live 5-Vowel Multi-Viseme Lip-Sync (`ah / ee / oh / fv`) anchored to `visemeOverlay`
 *   - Grounded contact occlusion shadow & world-space directional lighting
 */
export function renderTracedPoseActorSvg({
  x = 640,
  y = 580,
  scale = 1,
  facing = 1,
  action = "idle",
  cameraAngle = "eye_level",
  t = 0,
  speechLevel = 0,
  listenLevel = 0,
  expr = "neutral",
  actingBeats = null,
  rimColor = "",
  lightDir = 0,
  ambientOpacity = 0,
  grade = "",
  interior = false,
  spec = {},
}) {
  const poseMap = spec.poseSvgs || {};
  const keys = Object.keys(poseMap);
  if (keys.length === 0) return "";

  const isStatue = spec.rigType === "statue";
  const natFacing = spec.naturalFacing === -1 ? -1 : 1;
  const flipX = facing * natFacing;
  const localLight = lightDir !== 0 ? lightDir * flipX : 1;

  const pickPoseKey = (actStr, exprStr) => {
    if (cameraAngle === "low_angle" && poseMap.low_angle) return "low_angle";
    if (cameraAngle === "high_angle" && poseMap.high_angle) return "high_angle";
    const a = normalizeAction(actStr || "idle");
    const e = String(exprStr || "").toLowerCase();
    if (e && poseMap[e]) return e;
    if ((/tear|sad|sorrow|plead|grief/.test(e)) && a === "sit" && poseMap.grief) return "grief";
    if (poseMap[a]) return a;
    if (/sew/.test(a) && poseMap.sit_sew) return "sit_sew";
    if (/sit/.test(a) && poseMap.sit) return "sit";
    return poseMap.default ? "default" : keys[0];
  };

  let curKey = pickPoseKey(action, expr);
  let prevKey = curKey;
  let activeActStr = String(action || "idle");
  let swapAlpha = 1;
  let settlePhase = 1;

  if (Array.isArray(actingBeats) && actingBeats.length > 0) {
    let activeIdx = 0;
    for (let i = 0; i < actingBeats.length; i++) {
      if (t >= Number(actingBeats[i].at || 0)) activeIdx = i;
    }
    const curBeat = actingBeats[activeIdx];
    activeActStr = String(curBeat.action || action || "idle");
    curKey = pickPoseKey(activeActStr, curBeat.expr || expr);
    if (activeIdx > 0) {
      const prevBeat = actingBeats[activeIdx - 1];
      prevKey = pickPoseKey(prevBeat.action || action, prevBeat.expr || expr);
      const elapsed = Math.max(0, t - Number(curBeat.at || 0));
      const rawBlend = Number(curBeat.blend);
      const swapDur = Number.isFinite(rawBlend)
        ? Math.min(0.18, Math.max(0.08, rawBlend * 0.45))
        : 0.14;
      swapAlpha = clamp01(elapsed / swapDur);
      settlePhase = clamp01(elapsed / 0.34);
    }
  }

  const isTransitioning = prevKey !== curKey && settlePhase < 0.999;
  const settleDipY = (!isStatue && isTransitioning) ? Math.sin(settlePhase * Math.PI) * 2.0 : 0;
  const settleTiltDeg = (!isStatue && isTransitioning) ? Math.sin(settlePhase * Math.PI) * 1.1 : 0;

  // Secondary micro-motion:
  //   - Statues: rigid zero-breath.
  //   - Seated/Kneeling (`isSeatedNow` / `isKneelingNow`): ZERO ankle-pivot rotation (`swayDeg = 0`) so seated hems & decoupled chairs NEVER wobble!
  //   - Walking/Running: distance-locked multi-frame cel walk/run cycle (`walk_0..walk_N` / `run_0..run_N`) so feet NEVER ice-skate!
  const actLower = activeActStr.toLowerCase();
  const isSewingNow = !isStatue && /sew/.test(actLower);
  const isSeatedNow = !isStatue && (isSewingNow || /(?:^|[\s_])sit(?:$|[\s_])|cradle|seated/.test(actLower));
  const isKneelingNow = !isStatue && /kneel|cower/.test(actLower);
  const isRunningNow = !isStatue && /\brun\b|flee|sprint/.test(actLower);
  const isWalkingNow = !isStatue && !isRunningNow && /\bwalk\b|march|approach/.test(actLower);

  // v44.0 Distance-Driven Multi-Frame Cel Gait Cycle (zero foot-sliding & zero cross-fade double-image ghosting!)
  if (isWalkingNow && poseMap.walk_0 && poseMap.walk_1) {
    const passKey = poseMap.walk_pass || poseMap.idle || poseMap.default || "walk_0";
    const walkSeq = (poseMap.walk_2 && poseMap.walk_3)
      ? ["walk_0", "walk_1", "walk_2", "walk_3"]
      : ["walk_0", passKey, "walk_1", passKey];
    const stepUnitPx = Math.max(12, 23 * scale);
    const gaitIdx = Math.abs(Math.floor(x / stepUnitPx + t * 0.35)) % walkSeq.length;
    curKey = walkSeq[gaitIdx];
    prevKey = curKey;
    swapAlpha = 1;
  } else if (isRunningNow && (poseMap.run_0 || (poseMap.run && poseMap.walk_0))) {
    const runSeq = (poseMap.run_0 && poseMap.run_1)
      ? (poseMap.run_2 && poseMap.run_3 ? ["run_0", "run_1", "run_2", "run_3"] : ["run_0", "run_1"])
      : ["run", "walk_0", "run", poseMap.walk_1 ? "walk_1" : "walk_0"];
    const stepUnitPx = Math.max(15, 30 * scale);
    const gaitIdx = Math.abs(Math.floor(x / stepUnitPx + t * 0.6)) % runSeq.length;
    curKey = runSeq[gaitIdx];
    prevKey = curKey;
    swapAlpha = 1;
  }

  const stepT = Math.floor(Math.max(0, t) * 12) / 12;
  const stridePhase = stepT * (isRunningNow ? 15.5 : 9.2);
  const locoBobY = isRunningNow
    ? -Math.abs(Math.sin(stridePhase)) * 5.2
    : isWalkingNow
    ? -Math.abs(Math.sin(stridePhase)) * 2.6
    : 0;
  const locoLeanDeg = isRunningNow
    ? 4.2 + Math.sin(stridePhase) * 1.6
    : isWalkingNow
    ? 1.1 + Math.sin(stridePhase) * 0.9
    : 0;
  const breathScaleY = isStatue
    ? 1
    : isSeatedNow || isKneelingNow
    ? 1 + Math.sin(t * 2.1) * 0.0045
    : 1 + Math.sin(t * 2.2) * 0.007;
  const swayDeg = (isStatue || isSeatedNow || isKneelingNow)
    ? 0
    : locoLeanDeg
      + Math.sin(t * 1.4) * 0.35
      + settleTiltDeg
      + (listenLevel > 0.05 ? listenLevel * 1.1 : 0)
      + (speechLevel > 0.08 ? Math.sin(t * 6.4) * speechLevel * 0.75 : 0);

  const lm = (spec.poseLandmarks && spec.poseLandmarks[curKey]) || spec.autoLandmarks || null;
  // Dual-foot sole grounding: sink 3/4-stance midpoint onto the floor/pedestal top plane so BOTH boots plant firmly!
  const soleSinkLocal = (cameraAngle !== "low_angle" && lm && Number.isFinite(lm.soleSinkPx)) ? Number(lm.soleSinkPx) : 0;
  const plantedY = y + (soleSinkLocal + locoBobY) * scale;

  const uid = `tp_${Math.abs(Math.round(x * 13 + y * 7 + t * 100)) % 99991}`;
  const isNightExterior = !interior && (grade === "moonlit_teal" || grade === "night_moon" || grade === "winter_cool");
  const isWarmCandleInt = Boolean(interior) && (grade === "winter_warm" || grade === "golden_bloom");

  let shadowSvg = "";
  if (cameraAngle !== "low_angle") {
    const moonCastSvg = isNightExterior
      ? `<ellipse cx="${(-localLight * 18).toFixed(1)}" cy="${(-soleSinkLocal + 2.6).toFixed(1)}" rx="${isStatue ? 50 : 58}" ry="7.2" fill="#050c1d" opacity="0.34"/>`
      : "";
    if (lm?.leftFootAnchor && lm?.rightFootAnchor) {
      const [lx, ly] = lm.leftFootAnchor;
      const [rx, ry] = lm.rightFootAnchor;
      shadowSvg =
        moonCastSvg +
        `<ellipse cx="${(-localLight * 4).toFixed(1)}" cy="${(-soleSinkLocal + 1.5).toFixed(1)}" rx="${isStatue ? 34 : 44}" ry="5.5" fill="#070c18" opacity="0.24"/>` +
        `<ellipse cx="${lx.toFixed(1)}" cy="${(ly + 0.8).toFixed(1)}" rx="15" ry="3.6" fill="#070c18" opacity="0.42"/>` +
        `<ellipse cx="${rx.toFixed(1)}" cy="${(ry + 0.8).toFixed(1)}" rx="15" ry="3.6" fill="#070c18" opacity="0.42"/>`;
    } else {
      const shadowRx = isStatue ? 38 : 48;
      shadowSvg = moonCastSvg + `<ellipse cx="${(-localLight * 5).toFixed(1)}" cy="1.5" rx="${shadowRx}" ry="6.5" fill="#070c18" opacity="0.38"/>`;
    }
  }

  // Statue Golden Speech Resonance Halo, Auto-Aligned Rolling Crystal Teardrops & Stateful Ruby Socket
  let statueFxSvg = "";
  if (isStatue) {
    const isWeeping = Boolean(spec.weeping) || /tear|weep|cry|sad|sorrow/.test(String(expr || ""));
    const resOp = speechLevel > 0.05 ? (0.14 + speechLevel * 0.24) : (0.05 + 0.03 * Math.sin(t * 2.0));
    statueFxSvg += `<defs><radialGradient id="${uid}_aura" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffe899" stop-opacity="${resOp.toFixed(2)}"/><stop offset="100%" stop-color="#ffe899" stop-opacity="0"/></radialGradient></defs>
      <circle cx="0" cy="-152" r="96" fill="url(#${uid}_aura)"/>`;
    // Paint sapphire eye irises at auto-detected `eyeAnchors` ONLY when the traced SVG lacks native blue iris fills!
    const eyePts = !lm?.hasNativeSapphireEyes ? (spec.sapphireAnchors || lm?.eyeAnchors || null) : null;
    if (spec.hasSapphires !== false && Array.isArray(eyePts)) {
      for (const [ex, ey, er = 1.5] of eyePts) {
        statueFxSvg += `<g transform="translate(${ex}, ${ey})">
          <ellipse cx="0" cy="0.1" rx="${(er * 1.1).toFixed(1)}" ry="${(er * 0.95).toFixed(1)}" fill="#1d63dc" stroke="#0d295e" stroke-width="0.55"/>
          <circle cx="${(-er * 0.32).toFixed(1)}" cy="${(-er * 0.25).toFixed(1)}" r="${(er * 0.36).toFixed(1)}" fill="#d8f0ff"/>
        </g>`;
      }
    }
    if (isWeeping) {
      const tearPts = (lm?.tearAnchors?.length ? lm.tearAnchors : null) || spec.tearAnchors || [[-10, -212], [1, -212]];
      tearPts.forEach(([tx0, ty0], idx) => {
        const cyc = (t * 0.56 + idx * 0.48) % 1;
        const ty = ty0 + cyc * 22;
        const op = cyc < 0.14 ? cyc / 0.14 : cyc > 0.85 ? (1 - cyc) / 0.15 : 0.94;
        statueFxSvg += `<line x1="${tx0}" y1="${ty0}" x2="${tx0}" y2="${ty.toFixed(1)}" stroke="#d8f2ff" stroke-width="1.05" opacity="0.38"/>
          <g transform="translate(${tx0}, ${ty.toFixed(1)})" opacity="${op.toFixed(2)}">
            <path d="M 0,-3.8 C 2.2,-0.8 2.8,2.4 0,4.1 C -2.8,2.4 -2.2,-0.8 0,-3.8 Z" fill="#bfe8ff" stroke="#2f6b96" stroke-width="0.65"/>
            <circle cx="-0.7" cy="0.7" r="0.85" fill="#ffffff"/>
          </g>`;
      });
    }
    if (spec.hasSwordRuby === false) {
      if (lm?.rubySocket?.pathsD?.length > 0) {
        statueFxSvg += `<g data-empty-socket="sword_ruby">${lm.rubySocket.pathsD.map((d) => `<path d="${d}" fill="#5c4012" stroke="#2b1b14" stroke-width="0.95" stroke-linejoin="round"/>`).join("")}</g>`;
      } else if (spec.rubyCoverAnchor) {
        const [rx, ry] = spec.rubyCoverAnchor;
        statueFxSvg += `<circle cx="${rx}" cy="${ry}" r="5.5" fill="#4a3510" stroke="#291c05" stroke-width="1.2"/>`;
      }
    }
  }

  // v43.0 Zero-Config Periodic Cel Eyelid Blink + Auto-Viseme Lip-Sync on Living Traced Characters!
  let blinkSvg = "";
  const isHandsOnFace = curKey === "grief" || /cover|sleep|closed/.test(curKey);
  if (!isStatue && spec.enableAutoBlink !== false && !isHandsOnFace && Array.isArray(lm?.eyeAnchors) && lm.eyeAnchors.length > 0) {
    const blinkPeriod = 3.7;
    const blinkPhase = ((t + (Math.abs(Math.round(x)) % 17) * 0.19) % blinkPeriod);
    if (blinkPhase > blinkPeriod - 0.14) {
      const lidCol = spec.colors?.skin || lm.faceToneFill || "#edd0b4";
      blinkSvg = `<g data-auto-blink="1">${lm.eyeAnchors
        .map(([ex, ey, er = 1.5]) => {
          const rx = Math.max(2.1, er * 1.45);
          const ry = Math.max(1.5, er * 1.15);
          return `<ellipse cx="${ex}" cy="${ey}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${lidCol}"/><path d="M ${(ex - rx).toFixed(1)},${(ey + 0.3).toFixed(1)} Q ${ex},${(ey + ry * 0.65).toFixed(1)} ${(ex + rx).toFixed(1)},${(ey + 0.3).toFixed(1)}" fill="none" stroke="#2b1b14" stroke-width="0.95" stroke-linecap="round"/>`;
        })
        .join("")}</g>`;
    }
  }

  let visemeSvg = "";
  const activeVisemeAnchor = (spec.poseVisemeAnchors && spec.poseVisemeAnchors[curKey]) || spec.visemeAnchor || (!isHandsOnFace ? lm?.autoVisemeAnchor : null);
  if ((!isStatue || spec.hasSpeakingMouth) && speechLevel > 0.06 && activeVisemeAnchor) {
    const [vx, vy, vSc = 1] = activeVisemeAnchor;
    const m = clamp01(speechLevel);
    const VISEME_SEQ = ["ah", "ee", "oh", "ah", "fv", "ee", "oh", "ah"];
    const shape = VISEME_SEQ[Math.floor(Math.max(0, t * 24) / 3) % VISEME_SEQ.length];
    const lip = spec.lipColor || "#b53b4a";
    const cavityCol = spec.mouthInnerColor || "#5e1924";
    const skinMaskCol = lm?.faceToneFill || spec.colors?.skin || "#edd0b4";
    // Anatomically proportional Studio Ghibli cel lip-flap (delicate ~2.6px almond mouth on face; subtle glowing lip flap on Magic Mirror mask)
    const effSc = vSc * (isStatue ? 0.85 : 0.56);
    const rx = (shape === "oh" ? 1.55 + m * 0.95 : shape === "ee" ? 2.35 + m * 1.05 : 2.0 + m * 1.2) * effSc;
    const ry = (shape === "fv" ? 0.70 : shape === "ee" ? 0.95 + m * 0.95 : 1.15 + m * 1.75) * effSc;
    visemeSvg = `<g data-auto-viseme="1" transform="translate(${vx}, ${vy})">
      ${!(isStatue || spec.hasBeard) ? `<ellipse cx="0" cy="0" rx="${(rx + 0.65).toFixed(1)}" ry="${(ry + 0.55).toFixed(1)}" fill="${skinMaskCol}" opacity="0.90"/>` : ""}
      <ellipse cx="0" cy="0.15" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${cavityCol}" stroke="${lip}" stroke-width="${isStatue ? "0.95" : "0.55"}"/>
      <path d="M ${(-rx * 1.02).toFixed(1)},${(-ry * 0.16).toFixed(1)} Q 0,${(-ry * 0.95).toFixed(1)} ${(rx * 1.02).toFixed(1)},${(-ry * 0.16).toFixed(1)}" fill="none" stroke="${isStatue ? lip : "#3a1e1a"}" stroke-width="${isStatue ? "0.85" : "0.6"}" stroke-linecap="round"/>
      ${m > 0.30 ? `<ellipse cx="0" cy="${(ry * 0.34).toFixed(1)}" rx="${(rx * 0.48).toFixed(1)}" ry="${(ry * 0.28).toFixed(1)}" fill="${lip}" opacity="0.65"/>` : ""}
    </g>`;
  }

  // v39.0 Live 24fps Articulated Sewing Needle & Golden Thread Kinematics during `sit_sew` / `sew` beats!
  let sewingKinematicsSvg = "";
  if (isSewingNow && spec.enableSewingRig !== false) {
    const [sx, sy] = lm?.sewingAnchor || spec.sewingAnchor || [10, -134];
    const sewPhase = t * 6.8;
    const pull = Math.sin(sewPhase);
    const nx = sx + Math.cos(sewPhase) * 3.4;
    const ny = sy - 3.5 - Math.max(-0.45, pull) * 9.2;
    const needleDeg = -32 + pull * 24;
    const rad = (needleDeg * Math.PI) / 180;
    const eyeX = nx - Math.cos(rad) * 7.5;
    const eyeY = ny - Math.sin(rad) * 7.5;
    const tipX = nx + Math.cos(rad) * 7.5;
    const tipY = ny + Math.sin(rad) * 7.5;
    const ctrlX = (sx - 6 + eyeX) * 0.5 + 5.5;
    const ctrlY = Math.min(sy, eyeY) - (4.5 + Math.max(0, pull) * 5.0);
    const glintOp = Math.max(0, pull) * 0.85;
    sewingKinematicsSvg = `<g data-kinematics="sewing_needle">
      <path d="M ${(sx - 7).toFixed(1)},${(sy + 4).toFixed(1)} Q ${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${eyeX.toFixed(1)},${eyeY.toFixed(1)}" fill="none" stroke="#e6c365" stroke-width="1.05" stroke-linecap="round" opacity="0.92"/>
      <line x1="${eyeX.toFixed(1)}" y1="${eyeY.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="#1a1110" stroke-width="2.1" stroke-linecap="round"/>
      <line x1="${eyeX.toFixed(1)}" y1="${eyeY.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="#f0f5fa" stroke-width="1.15" stroke-linecap="round"/>
      ${glintOp > 0.25 ? `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="1.35" fill="#fffbe6" opacity="${glintOp.toFixed(2)}"/>` : ""}
    </g>`;
  }

  // v39.0 Snappy Opaque-Core Pose Swap: core silhouette stays 100% opaque (ZERO 50%+50% double-head ghosting!)
  let poseLayers = poseMap[curKey] || "";
  if (prevKey !== curKey && swapAlpha < 0.99) {
    const curOp = clamp01(swapAlpha * 1.65);
    const prevOp = swapAlpha < 0.45 ? 1 : clamp01(1 - (swapAlpha - 0.45) / 0.55);
    poseLayers = `<g opacity="${prevOp.toFixed(3)}">${poseMap[prevKey] || ""}</g><g opacity="${curOp.toFixed(3)}">${poseMap[curKey] || ""}</g>`;
  }

  // v42.0 Environmental Night / Candlelight Actor Relighting (`<feColorMatrix>`, 0 blur penalty, browser + Rust `resvg` parity!):
  // Eliminates the "bright daytime yellow character pasted onto midnight background" seam!
  let envLutDefs = "";
  let envFilterAttr = "";
  if (isNightExterior) {
    envLutDefs = `<defs><filter id="${uid}_env_lut" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.68 0.03 0.06 0 -0.02  0.03 0.73 0.11 0 0.01  0.05 0.13 0.94 0 0.07  0 0 0 1 0"/></filter></defs>`;
    envFilterAttr = ` filter="url(#${uid}_env_lut)"`;
  } else if (isWarmCandleInt) {
    const fl = (1.03 + Math.sin(t * 7.8) * 0.024).toFixed(3);
    envLutDefs = `<defs><filter id="${uid}_env_lut" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${fl} 0.02 0 0 0.01  0.01 0.97 0 0 0  0 0.01 0.88 0 -0.01  0 0 0 1 0"/></filter></defs>`;
    envFilterAttr = ` filter="url(#${uid}_env_lut)"`;
  }

  const brightFilter = ambientOpacity > 0.03
    ? ` style="filter: brightness(${(1 - ambientOpacity * 0.36).toFixed(2)})"`
    : "";

  // v44.0 Rigid Decoupled Furniture Layer (`poseMap.seat_static`): locked at 0.00deg rotation & 1.000 breath scale so wooden chairs NEVER wobble!
  let staticSeatSvg = "";
  if (isSeatedNow && poseMap.seat_static) {
    const [sdx = -18, sdy = 2, ssc = 1.06] = Array.isArray(spec.seatOffset) ? spec.seatOffset : [-18, 2, 1.06];
    const invBreathY = +(1 / Math.max(0.8, breathScaleY)).toFixed(4);
    staticSeatSvg = `<g data-static-furniture="seat" transform="scale(1, ${invBreathY}) translate(${sdx}, ${sdy}) scale(${ssc})"${envFilterAttr}>${poseMap.seat_static}</g>`;
  }

  return `<g transform="translate(${x.toFixed(1)}, ${plantedY.toFixed(1)}) scale(${(flipX * scale).toFixed(3)}, ${(scale * breathScaleY).toFixed(3)})"${brightFilter}>
    ${envLutDefs}
    ${shadowSvg}
    ${staticSeatSvg}
    <g transform="translate(0, ${settleDipY.toFixed(2)}) rotate(${swayDeg.toFixed(2)})"${envFilterAttr}>
      ${poseLayers}
      ${blinkSvg}
      ${sewingKinematicsSvg}
      ${visemeSvg}
      ${statueFxSvg}
    </g>
  </g>`;
}
