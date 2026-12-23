import React, { useId } from "react";
import { evaluateClothWave, evaluateMicroMotion } from "./secondary-motion";
import { evaluateViseme } from "./viseme-engine";
import { buildHandGesturePath, resolveHandGesture } from "./hand-gestures";
import { blendPoses } from "./pose-blending";

export type RigView = "front" | "three_quarter" | "side" | "back";

export type RigEmotion = "neutral" | "happy" | "sad" | "fear" | "angry" | "wonder";

export type RigAction =
  | "idle"
  | "walk"
  | "talk"
  | "offer"
  | "phone"
  | "point"
  | "bow"
  | "kneel"
  | "shock"
  | "run"
  | "sit"
  | "cry"
  | "turn_back"
  | "hold_prop"
  | "embrace";

export interface CharacterSkin {
  name: string;
  style?: "comic" | "silhouette";
  skinColor: string;
  hairColor: string;
  topColor: string;
  bottomColor: string;
  shoeColor?: string;
  accentColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  garment?: "pants" | "coat" | "dress";
  /** Optional distinct skirt color below waist for iconic two-tone princess dresses (e.g. blue bodice + yellow skirt) */
  skirtColor?: string;
  /** Optional iconic ribbon hair bow color (e.g. Snow White red bow) */
  headBowColor?: string;
  /** Optional fairytale beard color (Dwarfs, Elders, Wizards) */
  beardColor?: string;
  /** Optional puffed royal shoulder sleeves (e.g. Snow White) */
  puffSleeves?: boolean;
  /** Optional dramatic high gothic collar (e.g. Evil Queen) */
  highCollar?: boolean;
  /** Optional directional rim-light tint tying character into scene light */
  rimLightColor?: string;
  /** Optional rich iris eye color (default deep warm chestnut "#382822") */
  eyeColor?: string;
  headgear?: "none" | "crown" | "cap" | "bob_hair" | "gnome_hat";
  /** Long flowing hair behind head & shoulders (prevents royal/female characters looking short-haired!) */
  hairStyle?: "short" | "bob" | "long";
  /** Optional flowing royal cape/cloak billowing behind torso */
  capeColor?: string;
  heightScale?: number;
  shoulderWidth?: number;
}

export interface FullBodyRigProps {
  x: number;
  groundY: number;
  facing?: 1 | -1;
  /** Optional target X coordinate the character looks/speaks/moves toward. Auto-computes `facing` and prevents unnatural `front` dialogue framing! */
  lookAtX?: number;
  /** Explicit anatomical turnaround view (if omitted, automatically resolved from `action` & `lookAtX`) */
  view?: RigView;
  /** Explicit opt-in required if a character deliberately breaks the fourth wall (`action="talk"` + `view="front"`) */
  directToCamera?: boolean;
  /** Expressive facial acting emotion (dynamically shapes brows, eyes, mouth & blush) */
  emotion?: RigEmotion;
  t: number;
  action?: RigAction;
  /** Optional previous action to cross-fade smoothly from (v12.0 Pose Blending) */
  blendFrom?: RigAction;
  /** Cross-fade progress 0..1 (0 = blendFrom, 1 = action; default 1) */
  blendAlpha?: number;
  scale?: number;
  speaking?: number;
  /** Optional horizontal travel velocity (px/frame) for secondary cape/hair drag physics */
  velocityX?: number;
  /** Optional scene light X (0..1280) for directional ground cast shadow & rim alignment */
  lightX?: number;
  /** Optional bespoke illustrated SVG/PNG override slots mounted onto the live animated FK skeleton */
  illustratedSlots?: {
    head?: React.ReactNode;
    torso?: React.ReactNode;
    backHair?: React.ReactNode;
  };
  handProp?: React.ReactNode;
  skin: CharacterSkin;
}

/**
 * Framework-level smart view & facing resolver:
 * Eliminates manual view-mismatch bugs (e.g. staring straight at the camera while talking to someone beside you,
 * or running in a flat frontal pose instead of profile).
 */
export function resolveCharacterView(opts: {
  x: number;
  facing?: 1 | -1;
  lookAtX?: number;
  view?: RigView;
  action?: RigAction;
  directToCamera?: boolean;
}): { facing: 1 | -1; view: RigView } {
  const action = opts.action ?? "idle";
  const resolvedFacing: 1 | -1 =
    opts.lookAtX !== undefined && Math.abs(opts.lookAtX - opts.x) > 8
      ? opts.lookAtX >= opts.x
        ? 1
        : -1
      : opts.facing ?? 1;

  if (opts.view) {
    // Hard framework guard: talking straight at camera without explicit opt-in auto-corrects to 3/4 view!
    if (action === "talk" && opts.view === "front" && !opts.directToCamera) {
      return { facing: resolvedFacing, view: "three_quarter" };
    }
    return { facing: resolvedFacing, view: opts.view };
  }

  // Action-driven default turnaround view
  const defaultView: RigView =
    action === "walk" || action === "run" ? "side" : "three_quarter";
  return { facing: resolvedFacing, view: defaultView };
}

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Anatomical 2-Bone IK Solver (kept exported for targeted reach props & leg strides).
 * `bendSign` (+1 or -1) locks elbow/knee bend direction so joints never hyperextend backward.
 */
export function solveAnatomicalIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.abs(len1 - len2) + 2;
  const maxDist = len1 + len2 - 0.15;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)));
  const angle1 = baseAngle + bendSign * Math.acos(cosA);

  const mid: Vec2 = {
    x: root.x + Math.cos(angle1) * len1,
    y: root.y + Math.sin(angle1) * len1,
  };
  const end: Vec2 = {
    x: root.x + (dx / Math.max(0.001, rawDist)) * dist,
    y: root.y + (dy / Math.max(0.001, rawDist)) * dist,
  };
  return { mid, end };
}

/** Forward-kinematics limb helper: angle 0 = straight DOWN (+Y), positive = FORWARD (+X). */
function fkLimb(root: Vec2, upperLen: number, lowerLen: number, upperDeg: number, elbowBendDeg: number) {
  const uRad = (upperDeg * Math.PI) / 180;
  const lRad = ((upperDeg + elbowBendDeg) * Math.PI) / 180;
  const mid: Vec2 = {
    x: root.x + Math.sin(uRad) * upperLen,
    y: root.y + Math.cos(uRad) * upperLen,
  };
  const end: Vec2 = {
    x: mid.x + Math.sin(lRad) * lowerLen,
    y: mid.y + Math.cos(lRad) * lowerLen,
  };
  return { mid, end };
}

/**
 * Seamless Tapered Organic Limb Path Builder:
 * Generates ONE continuous closed smooth silhouette from root -> joint -> tip
 * that tapers naturally (wider at shoulder/thigh, slender at wrist/ankle) with ZERO joint seams!
 */
function taperedLimbPath(a: Vec2, b: Vec2, c: Vec2, rA: number, rB: number, rC: number): string {
  const norm = (p1: Vec2, p2: Vec2): Vec2 => {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    return { x: -dy / len, y: dx / len };
  };
  const n1 = norm(a, b);
  const n2 = norm(b, c);
  const nmLen = Math.max(0.001, Math.hypot(n1.x + n2.x, n1.y + n2.y));
  const nm = { x: (n1.x + n2.x) / nmLen, y: (n1.y + n2.y) / nmLen };

  const aL = { x: a.x + n1.x * rA, y: a.y + n1.y * rA };
  const aR = { x: a.x - n1.x * rA, y: a.y - n1.y * rA };
  const bL = { x: b.x + nm.x * rB, y: b.y + nm.y * rB };
  const bR = { x: b.x - nm.x * rB, y: b.y - nm.y * rB };
  const cL = { x: c.x + n2.x * rC, y: c.y + n2.y * rC };
  const cR = { x: c.x - n2.x * rC, y: c.y - n2.y * rC };

  return [
    `M ${aL.x.toFixed(1)},${aL.y.toFixed(1)}`,
    `Q ${bL.x.toFixed(1)},${bL.y.toFixed(1)} ${cL.x.toFixed(1)},${cL.y.toFixed(1)}`,
    `A ${rC.toFixed(1)},${rC.toFixed(1)} 0 0 1 ${cR.x.toFixed(1)},${cR.y.toFixed(1)}`,
    `Q ${bR.x.toFixed(1)},${bR.y.toFixed(1)} ${aR.x.toFixed(1)},${aR.y.toFixed(1)}`,
    `A ${rA.toFixed(1)},${rA.toFixed(1)} 0 0 1 ${aL.x.toFixed(1)},${aL.y.toFixed(1)} Z`,
  ].join(" ");
}

/** Graceful sculpted illustrated hand with thumb contour (replaces flat circle dot!) */
function sculptedHandPath(x: number, y: number, r = 5.6): string {
  return `M ${(x - r * 0.7).toFixed(1)},${(y - r * 0.5).toFixed(1)} Q ${(x + r * 0.4).toFixed(1)},${(y - r * 1.1).toFixed(1)} ${(x + r * 1.1).toFixed(1)},${(y - r * 0.1).toFixed(1)} Q ${(x + r * 1.2).toFixed(1)},${(y + r * 0.9).toFixed(1)} ${(x - r * 0.1).toFixed(1)},${(y + r * 0.95).toFixed(1)} Q ${(x - r * 1.1).toFixed(1)},${(y + r * 0.6).toFixed(1)} ${(x - r * 0.7).toFixed(1)},${(y - r * 0.5).toFixed(1)} Z`;
}

function shadeHex(hex: string, factor = 0.78): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

export interface BiomechPose {
  /** Breathing moves ONLY chest/shoulders/head — NEVER buckles standing knees! */
  chestLift: number;
  /** Spine lean in degrees (0 = perfectly upright!) */
  torsoLeanDeg: number;
  headTiltDeg: number;
  /** Standing uses straight upright FK legs (zero accidental squatting!) */
  isKneeling: boolean;
  isWalking: boolean;
  isRunning: boolean;
  /** Optional smooth pelvis drop factor 0 (standing) .. 1 (kneel/sit) for cross-fade transitions */
  pelvisDropFactor?: number;
  /** Arm FK angles (deg): 0 = straight down, + = forward, - = backward; elbowBend >= 0 bends forward */
  frontUpperArm: number;
  frontElbowBend: number;
  backUpperArm: number;
  backElbowBend: number;
  /** Leg FK angles for upright standing poses (0 = straight vertical leg!) */
  frontThigh: number;
  frontKneeBend: number;
  backThigh: number;
  backKneeBend: number;
}

export const RIG_ACTIONS: RigAction[] = [
  "idle",
  "walk",
  "talk",
  "offer",
  "phone",
  "point",
  "bow",
  "kneel",
  "shock",
  "run",
  "sit",
  "cry",
  "turn_back",
  "hold_prop",
  "embrace",
];

export function evaluatePose(action: RigAction, t: number): BiomechPose {
  const breathe = Math.sin(t * 2.2) * 1.4;

  switch (action) {
    case "walk": {
      // Anatomical human gait cycle (matches BVH mocap walk_cycle: negative knee bend = shin swings BACK!)
      const ph = t * 5.2;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      return {
        chestLift: Math.abs(c) * 2.4,
        torsoLeanDeg: 3.0,
        headTiltDeg: -1.0 + s * 1.2,
        isKneeling: false,
        isWalking: true,
        isRunning: false,
        frontUpperArm: -s * 22,
        frontElbowBend: 14 + Math.max(0, -s) * 14,
        backUpperArm: s * 22,
        backElbowBend: 14 + Math.max(0, s) * 14,
        frontThigh: s * 24,
        frontKneeBend: -Math.max(0, -c * 24),
        backThigh: -s * 24,
        backKneeBend: -Math.max(0, c * 24),
      };
    }
    case "run": {
      // True anatomical sprint cycle (opposite arm-leg counter-swing, NEGATIVE knee flexion behind thigh!)
      const ph = t * 8.4;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      return {
        chestLift: -Math.abs(s) * 5.0,
        torsoLeanDeg: 9.0,
        headTiltDeg: -4.5,
        isKneeling: false,
        isWalking: false,
        isRunning: true,
        frontUpperArm: -s * 42 + 8,
        frontElbowBend: 58,
        backUpperArm: s * 42 + 8,
        backElbowBend: 58,
        frontThigh: s * 36 + 4,
        frontKneeBend: -(14 + Math.max(0, -c) * 44),
        backThigh: -s * 36 + 4,
        backKneeBend: -(14 + Math.max(0, c) * 44),
      };
    }
    case "offer": {
      const sway = Math.sin(t * 2.4) * 3;
      return {
        chestLift: breathe,
        torsoLeanDeg: 2.0,
        headTiltDeg: 1.0,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 48 + sway,
        frontElbowBend: 18,
        backUpperArm: -10,
        backElbowBend: 10,
        frontThigh: 3,
        frontKneeBend: 0,
        backThigh: -5,
        backKneeBend: 0,
      };
    }
    case "talk": {
      const gesture = Math.sin(t * 3.6) * 8;
      return {
        chestLift: breathe,
        torsoLeanDeg: 0.5,
        headTiltDeg: Math.sin(t * 2.1) * 2.5,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 22 + gesture,
        frontElbowBend: 24,
        backUpperArm: -8,
        backElbowBend: 8,
        frontThigh: 2.5,
        frontKneeBend: 0,
        backThigh: -4,
        backKneeBend: 0,
      };
    }
    case "phone":
      return {
        chestLift: breathe,
        torsoLeanDeg: 0,
        headTiltDeg: -3 + Math.sin(t * 1.6) * 1.5,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 18,
        frontElbowBend: 108,
        backUpperArm: -8,
        backElbowBend: 8,
        frontThigh: 2,
        frontKneeBend: 0,
        backThigh: -3,
        backKneeBend: 0,
      };
    case "point":
      return {
        chestLift: breathe,
        torsoLeanDeg: 1.5,
        headTiltDeg: 0,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 78 + Math.sin(t * 2.4) * 2,
        frontElbowBend: 6,
        backUpperArm: -10,
        backElbowBend: 10,
        frontThigh: 4,
        frontKneeBend: 0,
        backThigh: -5,
        backKneeBend: 0,
      };
    case "bow":
      // Dignified courtly nod-bow (never hunched over squatting!)
      return {
        chestLift: 0,
        torsoLeanDeg: 11,
        headTiltDeg: 8,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 14,
        frontElbowBend: 36,
        backUpperArm: -6,
        backElbowBend: 12,
        frontThigh: 3,
        frontKneeBend: 0,
        backThigh: -4,
        backKneeBend: 0,
      };
    case "kneel":
      return {
        chestLift: breathe * 0.6,
        torsoLeanDeg: 4,
        headTiltDeg: -4,
        isKneeling: true,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 32,
        frontElbowBend: 52,
        backUpperArm: 16,
        backElbowBend: 34,
        frontThigh: 72,
        frontKneeBend: -72,
        backThigh: -8,
        backKneeBend: -90,
      };
    case "shock":
      // Upright surprise recoil — NO leg buckling, NO 22 rad/s squatting jitter!
      return {
        chestLift: 1.5,
        torsoLeanDeg: -3.0,
        headTiltDeg: -4.0,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 32,
        frontElbowBend: 48,
        backUpperArm: -18,
        backElbowBend: 24,
        frontThigh: 4,
        frontKneeBend: 0,
        backThigh: -5,
        backKneeBend: 0,
      };
    case "sit":
      // Seated on bench/chair with natural upright torso & bent knees
      return {
        chestLift: breathe * 0.8,
        torsoLeanDeg: 1.5,
        headTiltDeg: Math.sin(t * 1.4) * 1.6,
        isKneeling: true,
        pelvisDropFactor: 0.72,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 22,
        frontElbowBend: 38,
        backUpperArm: 14,
        backElbowBend: 34,
        frontThigh: 76,
        frontKneeBend: -76,
        backThigh: 68,
        backKneeBend: -68,
      };
    case "cry": {
      // Bowed head + gentle sobbing chest tremor + hands raised near face (upright spine <= 5 deg)
      const sob = Math.sin(t * 6.4) * 1.8;
      return {
        chestLift: sob,
        torsoLeanDeg: 4.2,
        headTiltDeg: 9.5 + sob * 0.6,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 42,
        frontElbowBend: 78,
        backUpperArm: 34,
        backElbowBend: 72,
        frontThigh: 2,
        frontKneeBend: 0,
        backThigh: -3,
        backKneeBend: 0,
      };
    }
    case "turn_back":
      // Dramatic over-the-shoulder glance backward
      return {
        chestLift: breathe,
        torsoLeanDeg: -2.0,
        headTiltDeg: -6.5 + Math.sin(t * 1.5) * 1.4,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: -12,
        frontElbowBend: 18,
        backUpperArm: 14,
        backElbowBend: 16,
        frontThigh: 4,
        frontKneeBend: 0,
        backThigh: -5,
        backKneeBend: 0,
      };
    case "hold_prop":
      // Two-handed cradling posture (apple, velvet box, lantern, letter)
      return {
        chestLift: breathe,
        torsoLeanDeg: 1.5,
        headTiltDeg: 2.5,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 34,
        frontElbowBend: 48,
        backUpperArm: 28,
        backElbowBend: 44,
        frontThigh: 2.5,
        frontKneeBend: 0,
        backThigh: -3.5,
        backKneeBend: 0,
      };
    case "embrace":
      // Warm open-armed welcoming / reunion stance
      return {
        chestLift: breathe + 1.2,
        torsoLeanDeg: 3.0,
        headTiltDeg: -2.0,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 54,
        frontElbowBend: 24,
        backUpperArm: 42,
        backElbowBend: 22,
        frontThigh: 4,
        frontKneeBend: 0,
        backThigh: -4,
        backKneeBend: 0,
      };
    case "idle":
    default:
      return {
        chestLift: breathe,
        torsoLeanDeg: 0,
        headTiltDeg: Math.sin(t * 1.2) * 1.2,
        isKneeling: false,
        isWalking: false,
        isRunning: false,
        frontUpperArm: 5 + Math.sin(t * 1.4) * 2,
        frontElbowBend: 10,
        backUpperArm: -6 - Math.sin(t * 1.4) * 2,
        backElbowBend: 8,
        frontThigh: 2.5,
        frontKneeBend: 0,
        backThigh: -3.5,
        backKneeBend: 0,
      };
  }
}

/**
 * FullBodyRig v2 — Biomechanically Upright, Grounded 10-Part Humanoid Skeleton.
 *
 * Root-Cause Guarantees:
 * 1. Upright standing poses use straight-leg Forward Kinematics locked to `groundY` (ZERO knee buckling / squatting!).
 * 2. Breathing moves ONLY chest, shoulders, and head — feet & hips stay rock-solid on the floor.
 * 3. Relaxed natural hanging arms (FK angles from gravity) — ZERO chicken-wing elbows or hunched spines.
 * 4. All 6 required `data-limb` anchors (`arm_back`, `arm_front`, `leg_back`, `leg_front`, `foot_back`, `foot_front`).
 */
export const FullBodyRig: React.FC<FullBodyRigProps> = ({
  x,
  groundY,
  facing = 1,
  lookAtX,
  view: viewProp,
  directToCamera = false,
  emotion = "neutral",
  t,
  action = "idle",
  blendFrom,
  blendAlpha = 1,
  scale = 1,
  speaking = 0,
  velocityX = 0,
  lightX,
  illustratedSlots,
  handProp,
  skin,
}) => {
  const uid = useId().replace(/:/g, "");
  const resolved = resolveCharacterView({
    x,
    facing,
    lookAtX,
    view: viewProp,
    action,
    directToCamera,
  });
  const view = resolved.view;
  const effFacing = resolved.facing;
  const frameApprox = t * 24;
  const effVel = velocityX !== 0 ? velocityX * effFacing : action === "run" ? 9.5 : action === "walk" ? 3.5 : 0;
  const capeWave = evaluateClothWave({ frame: frameApprox, velocityX: effVel, wind: 0.42, phase: 0.4 });
  const hairWave = evaluateClothWave({ frame: frameApprox, velocityX: effVel * 0.8, wind: 0.32, phase: 1.7 });
  const micro = evaluateMicroMotion({ frame: frameApprox, speechEnergy: speaking, seed: skin.name.length * 1.1 });
  const castShadowDx =
    lightX !== undefined
      ? Math.max(-54, Math.min(54, ((x - lightX) / 480) * 44)) * effFacing
      : 0;
  const basePose = evaluatePose(action, t);
  const pose =
    blendFrom && blendFrom !== action && blendAlpha < 0.999
      ? blendPoses(evaluatePose(blendFrom, t), basePose, blendAlpha)
      : basePose;
  const stroke = skin.strokeColor ?? "#1c2030";
  const sw = skin.strokeWidth ?? 1.85;
  const hScale = skin.heightScale ?? 1;
  const shoeColor = skin.shoeColor ?? "#1a1d26";
  const backTop = shadeHex(skin.topColor, 0.74);
  const backBottom = shadeHex(skin.bottomColor, 0.72);
  const backSkin = shadeHex(skin.skinColor, 0.85);
  const backShoe = shadeHex(shoeColor, 0.78);
  const topLight = shadeHex(skin.topColor, 1.18);
  const topDark = shadeHex(skin.topColor, 0.76);
  const skirtLight = skin.skirtColor ? shadeHex(skin.skirtColor, 1.14) : topLight;
  const skirtDark = skin.skirtColor ? shadeHex(skin.skirtColor, 0.78) : topDark;
  const skinShadow = shadeHex(skin.skinColor, 0.9);

  // Natural deterministic eye blinking every ~3.4 seconds (140ms blink!)
  const blinkPhase = (t + (skin.name.length * 0.73)) % 3.4;
  const isBlinking = blinkPhase > 3.26 && emotion !== "fear" && emotion !== "wonder";

  const isFront = view === "front";
  const isSide = view === "side";
  const isBack = view === "back";
  const isSym = isFront || isBack;

  // Clean classic 1:6.5 animated feature proportions
  const thighLen = 58 * hScale;
  const shinLen = 58 * hScale;
  const torsoLen = 78 * hScale;
  const upperArmLen = 38 * hScale;
  const foreArmLen = 36 * hScale;

  // Standing pelvis Y is mathematically derived from straight leg height (smoothly interpolates during kneel/sit cross-fade!)
  const standingPelvisY = -(thighLen + shinLen - 2);
  const dropFactor = pose.pelvisDropFactor ?? (pose.isKneeling ? 1 : 0);
  const pelvisY = standingPelvisY + dropFactor * (-58 * hScale - standingPelvisY) - (pose.isRunning ? 4 : 0);
  const pelvis: Vec2 = { x: 0, y: pelvisY };

  const leanRad = isSym ? 0 : (pose.torsoLeanDeg * Math.PI) / 180;
  const shoulderCenter: Vec2 = {
    x: pelvis.x + Math.sin(leanRad) * torsoLen,
    y: pelvis.y - Math.cos(leanRad) * torsoLen + pose.chestLift + micro.breathY * 0.65,
  };
  const neckTop: Vec2 = {
    x: shoulderCenter.x + Math.sin(leanRad) * 10,
    y: shoulderCenter.y - Math.cos(leanRad) * 10,
  };

  // View-specific shoulder & hip separation
  const shoulderHalfW = isSym ? 22 : isSide ? 12 : 19;
  const waistHalfW = isSym ? 19 : isSide ? 10 : 17;
  const skirtHalfW = isSym ? 44 : isSide ? 34 : 42;
  const backHip: Vec2 = { x: pelvis.x - (isSym ? 10 : isSide ? 0 : 6), y: pelvis.y };
  const frontHip: Vec2 = { x: pelvis.x + (isSym ? 10 : isSide ? 0 : 6), y: pelvis.y };
  const backShoulder: Vec2 = { x: shoulderCenter.x - (isSym ? 21 : isSide ? 0 : 8), y: shoulderCenter.y + 6 };
  const frontShoulder: Vec2 = { x: shoulderCenter.x + (isSym ? 21 : isSide ? 0 : 8), y: shoulderCenter.y + 6 };

  // Legs via biomechanical FK (front/back views use clean subtle symmetric stance!)
  const backLegRaw = isSym
    ? fkLimb(backHip, thighLen, shinLen, -3, 0)
    : fkLimb(backHip, thighLen, shinLen, pose.backThigh, pose.backKneeBend);
  const frontLegRaw = isSym
    ? fkLimb(frontHip, thighLen, shinLen, 3, 0)
    : fkLimb(frontHip, thighLen, shinLen, pose.frontThigh, pose.frontKneeBend);

  // Ground lock: anchor vertical frame so lowest foot sole always kisses y=0
  const lowestFootY = Math.max(backLegRaw.end.y, frontLegRaw.end.y);
  const groundOffset = -lowestFootY;

  const backLeg = {
    mid: { x: backLegRaw.mid.x, y: backLegRaw.mid.y + groundOffset },
    end: { x: backLegRaw.end.x, y: backLegRaw.end.y + groundOffset },
  };
  const frontLeg = {
    mid: { x: frontLegRaw.mid.x, y: frontLegRaw.mid.y + groundOffset },
    end: { x: frontLegRaw.end.x, y: frontLegRaw.end.y + groundOffset },
  };

  const pAdj = { x: pelvis.x, y: pelvis.y + groundOffset };
  const scAdj = { x: shoulderCenter.x, y: shoulderCenter.y + groundOffset };
  const ntAdj = { x: neckTop.x, y: neckTop.y + groundOffset };
  const bhAdj = { x: backHip.x, y: backHip.y + groundOffset };
  const fhAdj = { x: frontHip.x, y: frontHip.y + groundOffset };
  const bsAdj = { x: backShoulder.x, y: backShoulder.y + groundOffset };
  const fsAdj = { x: frontShoulder.x, y: frontShoulder.y + groundOffset };

  // Arms via natural hanging FK (symmetric outward rest for front/back views!)
  const backArm = isSym
    ? fkLimb(bsAdj, upperArmLen, foreArmLen, -10 - Math.sin(t * 1.4) * 2, -6)
    : fkLimb(bsAdj, upperArmLen, foreArmLen, pose.backUpperArm, pose.backElbowBend);
  const frontArm = isSym
    ? fkLimb(fsAdj, upperArmLen, foreArmLen, 10 + Math.sin(t * 1.4) * 2, 6)
    : fkLimb(fsAdj, upperArmLen, foreArmLen, pose.frontUpperArm, pose.frontElbowBend);

  const viseme = evaluateViseme({
    frame: frameApprox,
    speechEnergy: speaking,
    emotion,
    seed: skin.name.length * 0.7,
  });

  return (
    <g
      data-rig="cinevec-fullbody"
      data-view={view}
      data-character={skin.name}
      transform={`translate(${x.toFixed(1)}, ${groundY.toFixed(1)}) scale(${(effFacing * scale).toFixed(3)}, ${scale.toFixed(3)})`}
    >
      {/* Per-character Storybook Cel-Shading & Rim-Light Gradients */}
      <defs>
        <linearGradient id={`topG_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={topLight} />
          <stop offset="55%" stopColor={skin.topColor} />
          <stop offset="100%" stopColor={topDark} />
        </linearGradient>
        <linearGradient id={`skirtG_${uid}`} x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stopColor={skirtLight} />
          <stop offset="58%" stopColor={skin.skirtColor ?? skin.topColor} />
          <stop offset="100%" stopColor={skirtDark} />
        </linearGradient>
        <radialGradient id={`faceG_${uid}`} cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor={skin.skinColor} />
          <stop offset="82%" stopColor={skin.skinColor} />
          <stop offset="100%" stopColor={skinShadow} />
        </radialGradient>
      </defs>
      {/* LAYER 1: Directional Cast Shadow + Ground Contact AO Shadow */}
      {Math.abs(castShadowDx) > 2 && (
        <ellipse
          cx={castShadowDx}
          cy={4}
          rx={isSide ? 42 : 48}
          ry={8.5}
          fill="#04060d"
          opacity={0.22}
        />
      )}
      <ellipse cx={0} cy={2} rx={isSide ? 28 : 34} ry={6.5} fill="#04060d" opacity={0.42} />

      {/* LAYER 1.5: OPTIONAL FLOWING ROYAL CAPE / LONG HAIR (Secondary-Motion Physics Driven!) */}
      {!isBack && skin.capeColor && (
        <path
          data-part="cape"
          d={
            isFront
              ? `M ${(scAdj.x - 24).toFixed(1)},${(scAdj.y + 4).toFixed(1)} L ${(scAdj.x + 24).toFixed(1)},${(scAdj.y + 4).toFixed(1)} L ${(pAdj.x + 48 + capeWave.tipLagX * 0.25).toFixed(1)},${(pAdj.y + 104 + capeWave.billowY).toFixed(1)} L ${(pAdj.x - 48 + capeWave.tipLagX * 0.25).toFixed(1)},${(pAdj.y + 104 + capeWave.billowY).toFixed(1)} Z`
              : `M ${(scAdj.x - 14).toFixed(1)},${(scAdj.y + 4).toFixed(1)} Q ${(scAdj.x - 44 + capeWave.midLagX).toFixed(1)},${(pAdj.y + 18 + capeWave.billowY).toFixed(1)} ${(pAdj.x - 62 + capeWave.tipLagX).toFixed(1)},${(pAdj.y + 106 + capeWave.billowY).toFixed(1)} L ${(pAdj.x - 6 + capeWave.midLagX * 0.35).toFixed(1)},${(pAdj.y + 102).toFixed(1)} Z`
          }
          fill={skin.capeColor}
          stroke={stroke}
          strokeWidth={sw * 0.9}
          strokeLinejoin="round"
        />
      )}
      {!isBack && skin.hairStyle === "long" && (
        <path
          data-part="hair_back"
          d={
            isFront
              ? `M ${(ntAdj.x - 23).toFixed(1)},${(ntAdj.y - 28).toFixed(1)} L ${(ntAdj.x + 23).toFixed(1)},${(ntAdj.y - 28).toFixed(1)} L ${(ntAdj.x + 26 + hairWave.midLagX * 0.2).toFixed(1)},${(ntAdj.y + 68).toFixed(1)} Q ${(ntAdj.x + hairWave.tipLagX * 0.25).toFixed(1)},${(ntAdj.y + 82).toFixed(1)} ${(ntAdj.x - 26 + hairWave.midLagX * 0.2).toFixed(1)},${(ntAdj.y + 68).toFixed(1)} Z`
              : `M ${(ntAdj.x - 21).toFixed(1)},${(ntAdj.y - 30).toFixed(1)} C ${(ntAdj.x - 30 + hairWave.midLagX * 0.4).toFixed(1)},${(ntAdj.y + 12).toFixed(1)} ${(ntAdj.x - 34 + hairWave.midLagX).toFixed(1)},${(ntAdj.y + 62).toFixed(1)} ${(ntAdj.x - 16 + hairWave.tipLagX).toFixed(1)},${(ntAdj.y + 88 + hairWave.billowY * 0.5).toFixed(1)} L ${(ntAdj.x + 8 + hairWave.midLagX * 0.25).toFixed(1)},${(ntAdj.y + 72).toFixed(1)} L ${(ntAdj.x + 12).toFixed(1)},${(ntAdj.y - 26).toFixed(1)} Z`
          }
          fill={skin.hairColor}
          stroke={stroke}
          strokeWidth={sw * 0.85}
          strokeLinejoin="round"
        />
      )}

      {/* LAYER 2: BACK ARM (Seamless tapered organic silhouette + sculpted hand!) */}
      <g data-limb="arm_back">
        <path
          d={taperedLimbPath(bsAdj, backArm.mid, backArm.end, 6.2, 5.2, 4.0)}
          fill={backTop}
          stroke={stroke}
          strokeWidth={sw * 0.92}
          strokeLinejoin="round"
        />
        <path d={buildHandGesturePath(resolveHandGesture(action, false), backArm.end.x, backArm.end.y, 5.2)} fill={backSkin} stroke={stroke} strokeWidth={sw * 0.72} />
      </g>

      {/* LAYER 3: BACK LEG & BACK FOOT (Seamless tapered thigh -> slender ankle!) */}
      <g data-limb="leg_back">
        <path
          d={taperedLimbPath(bhAdj, backLeg.mid, { x: backLeg.end.x, y: backLeg.end.y - 4 }, 8.2, 6.6, 4.9)}
          fill={backBottom}
          stroke={stroke}
          strokeWidth={sw * 0.92}
          strokeLinejoin="round"
        />
      </g>
      <g data-limb="foot_back">
        <path
          d={`M ${(backLeg.end.x - 7).toFixed(1)},${(backLeg.end.y - 7).toFixed(1)} L ${(backLeg.end.x + 15).toFixed(1)},${(backLeg.end.y - 5).toFixed(1)} Q ${(backLeg.end.x + 18).toFixed(1)},${backLeg.end.y.toFixed(1)} ${(backLeg.end.x + 13).toFixed(1)},${backLeg.end.y.toFixed(1)} L ${(backLeg.end.x - 8).toFixed(1)},${backLeg.end.y.toFixed(1)} Z`}
          fill={backShoe}
          stroke={stroke}
          strokeWidth={sw * 0.8}
        />
      </g>

      {/* LAYER 4: FRONT LEG & FRONT FOOT (Seamless tapered thigh -> slender ankle!) */}
      <g data-limb="leg_front">
        <path
          d={taperedLimbPath(fhAdj, frontLeg.mid, { x: frontLeg.end.x, y: frontLeg.end.y - 4 }, 8.6, 6.9, 5.1)}
          fill={skin.bottomColor}
          stroke={stroke}
          strokeWidth={sw * 0.92}
          strokeLinejoin="round"
        />
      </g>
      <g data-limb="foot_front">
        <path
          d={`M ${(frontLeg.end.x - 7).toFixed(1)},${(frontLeg.end.y - 7).toFixed(1)} L ${(frontLeg.end.x + 16).toFixed(1)},${(frontLeg.end.y - 5).toFixed(1)} Q ${(frontLeg.end.x + 19).toFixed(1)},${frontLeg.end.y.toFixed(1)} ${(frontLeg.end.x + 14).toFixed(1)},${frontLeg.end.y.toFixed(1)} L ${(frontLeg.end.x - 8).toFixed(1)},${frontLeg.end.y.toFixed(1)} Z`}
          fill={shoeColor}
          stroke={stroke}
          strokeWidth={sw * 0.8}
        />
      </g>

      {/* LAYER 5: TORSO & GARMENT (Cel-shaded fabric gradients, waist sash & dress folds!) */}
      <g data-part="torso">
        {skin.garment === "dress" && skin.skirtColor ? (
          <>
            {/* Flowing A-line Princess Skirt with Cel-Shaded Folds */}
            <path
              d={`M ${(pAdj.x - (isSide ? 11 : 16)).toFixed(1)},${(pAdj.y - 12).toFixed(1)} L ${(pAdj.x + (isSide ? 11 : 16)).toFixed(1)},${(pAdj.y - 12).toFixed(1)} Q ${(pAdj.x + skirtHalfW - 6).toFixed(1)},${(pAdj.y + 34).toFixed(1)} ${(pAdj.x + skirtHalfW).toFixed(1)},${(pAdj.y + 78).toFixed(1)} Q ${pAdj.x.toFixed(1)},${(pAdj.y + 84).toFixed(1)} ${(pAdj.x - skirtHalfW).toFixed(1)},${(pAdj.y + 78).toFixed(1)} Q ${(pAdj.x - skirtHalfW + 6).toFixed(1)},${(pAdj.y + 34).toFixed(1)} ${(pAdj.x - (isSide ? 11 : 16)).toFixed(1)},${(pAdj.y - 12).toFixed(1)} Z`}
              fill={`url(#skirtG_${uid})`}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Soft vertical cloth drapery folds + delicate royal hem trim */}
            <path
              d={`M ${(pAdj.x - 5).toFixed(1)},${(pAdj.y - 4).toFixed(1)} Q ${(pAdj.x - 12).toFixed(1)},${(pAdj.y + 38).toFixed(1)} ${(pAdj.x - 16).toFixed(1)},${(pAdj.y + 78).toFixed(1)} M ${(pAdj.x + 6).toFixed(1)},${(pAdj.y - 4).toFixed(1)} Q ${(pAdj.x + 14).toFixed(1)},${(pAdj.y + 38).toFixed(1)} ${(pAdj.x + 19).toFixed(1)},${(pAdj.y + 77).toFixed(1)}`}
              fill="none"
              stroke={skirtDark}
              strokeWidth={1.6}
              opacity={0.42}
            />
            <path
              d={`M ${(pAdj.x - skirtHalfW + 3).toFixed(1)},${(pAdj.y + 73).toFixed(1)} Q ${pAdj.x.toFixed(1)},${(pAdj.y + 79).toFixed(1)} ${(pAdj.x + skirtHalfW - 3).toFixed(1)},${(pAdj.y + 73).toFixed(1)}`}
              fill="none"
              stroke="#fff4c8"
              strokeWidth={1.6}
              opacity={0.55}
            />
            {/* Fitted Upper Bodice with Gradient */}
            <path
              d={`M ${(scAdj.x - shoulderHalfW).toFixed(1)},${(scAdj.y + 2).toFixed(1)} Q ${scAdj.x.toFixed(1)},${(scAdj.y - 4).toFixed(1)} ${(scAdj.x + shoulderHalfW).toFixed(1)},${(scAdj.y + 2).toFixed(1)} L ${(pAdj.x + (isSide ? 11 : 16)).toFixed(1)},${(pAdj.y - 10).toFixed(1)} L ${(pAdj.x - (isSide ? 11 : 16)).toFixed(1)},${(pAdj.y - 10).toFixed(1)} Z`}
              fill={`url(#topG_${uid})`}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Waist ribbon belt */}
            <rect
              x={pAdj.x - (isSide ? 11 : 16)}
              y={pAdj.y - 14}
              width={isSide ? 22 : 32}
              height={5.5}
              rx={2}
              fill={skin.accentColor ?? "#f8f4ea"}
              stroke={stroke}
              strokeWidth={1.3}
            />
          </>
        ) : (
          <>
            <path
              d={`M ${(scAdj.x - shoulderHalfW).toFixed(1)},${(scAdj.y + 2).toFixed(1)} Q ${scAdj.x.toFixed(1)},${(scAdj.y - 4).toFixed(1)} ${(scAdj.x + shoulderHalfW).toFixed(1)},${(scAdj.y + 2).toFixed(1)} L ${(pAdj.x + (skin.garment === "dress" ? skirtHalfW - 10 : waistHalfW)).toFixed(1)},${(pAdj.y + (skin.garment === "coat" ? 36 : skin.garment === "dress" ? 72 : 12)).toFixed(1)} L ${(pAdj.x - (skin.garment === "dress" ? skirtHalfW - 10 : waistHalfW)).toFixed(1)},${(pAdj.y + (skin.garment === "coat" ? 36 : skin.garment === "dress" ? 72 : 12)).toFixed(1)} Z`}
              fill={`url(#topG_${uid})`}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Tailored waist belt with golden clasp on coats & royal gowns */}
            {skin.garment !== "pants" && (
              <g>
                <rect
                  x={pAdj.x - waistHalfW}
                  y={pAdj.y - 10}
                  width={waistHalfW * 2}
                  height={6}
                  rx={2}
                  fill={topDark}
                  stroke={stroke}
                  strokeWidth={1.3}
                />
                <rect x={pAdj.x - 3.5} y={pAdj.y - 10.5} width={7} height={7} rx={1.5} fill="#e8be58" stroke={stroke} strokeWidth={1.1} />
              </g>
            )}
          </>
        )}
        {/* Back View Full Cape Drape over shoulders */}
        {isBack && skin.capeColor && (
          <path
            data-part="cape_back"
            d={`M ${(scAdj.x - 24).toFixed(1)},${(scAdj.y + 4).toFixed(1)} Q ${scAdj.x.toFixed(1)},${(scAdj.y - 2).toFixed(1)} ${(scAdj.x + 24).toFixed(1)},${(scAdj.y + 4).toFixed(1)} L ${(pAdj.x + 48).toFixed(1)},${(pAdj.y + 102).toFixed(1)} Q ${pAdj.x.toFixed(1)},${(pAdj.y + 110).toFixed(1)} ${(pAdj.x - 48).toFixed(1)},${(pAdj.y + 102).toFixed(1)} Z`}
            fill={skin.capeColor}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        )}
        {!isBack && skin.accentColor && (
          <path
            d={`M ${(scAdj.x - (isSide ? 4 : 9)).toFixed(1)},${(scAdj.y + 1).toFixed(1)} L ${(scAdj.x + (isSide ? 5 : 1)).toFixed(1)},${(scAdj.y + 18).toFixed(1)} L ${(scAdj.x + (isSide ? 11 : 11)).toFixed(1)},${(scAdj.y + 1).toFixed(1)} Z`}
            fill={skin.accentColor}
            stroke={stroke}
            strokeWidth={sw * 0.72}
          />
        )}
        {/* Dramatic High Gothic Royal Collar (Evil Queen) */}
        {skin.highCollar && (
          <path
            d={`M ${(scAdj.x - shoulderHalfW - 4).toFixed(1)},${(scAdj.y + 2).toFixed(1)} L ${(scAdj.x - shoulderHalfW - 10).toFixed(1)},${(scAdj.y - 30).toFixed(1)} Q ${scAdj.x.toFixed(1)},${(scAdj.y - 16).toFixed(1)} ${(scAdj.x + shoulderHalfW + 10).toFixed(1)},${(scAdj.y - 30).toFixed(1)} L ${(scAdj.x + shoulderHalfW + 4).toFixed(1)},${(scAdj.y + 2).toFixed(1)} Z`}
            fill={skin.topColor}
            stroke={stroke}
            strokeWidth={sw * 0.85}
            opacity={0.94}
          />
        )}
        {/* Iconic Royal Puffed Sleeves (Snow White) */}
        {skin.puffSleeves && (
          <g>
            <ellipse cx={bsAdj.x} cy={bsAdj.y + 2} rx={9.5} ry={10.5} fill={`url(#topG_${uid})`} stroke={stroke} strokeWidth={sw * 0.8} />
            <ellipse cx={fsAdj.x} cy={fsAdj.y + 2} rx={10} ry={11} fill={`url(#topG_${uid})`} stroke={stroke} strokeWidth={sw * 0.8} />
            <ellipse cx={fsAdj.x + 1} cy={fsAdj.y + 2} rx={2.5} ry={5} fill="#d92638" opacity={0.82} />
          </g>
        )}
      </g>

      {/* LAYER 6: NECK & HEAD (Sculpted jawline, illustrated eyes with sclera/iris/lashes, rim-light & micro-nod!) */}
      <g
        data-part="head"
        transform={`translate(${ntAdj.x.toFixed(1)}, ${ntAdj.y.toFixed(1)}) rotate(${((isSym ? 0 : pose.headTiltDeg) + micro.headNodDeg * 0.65).toFixed(1)})`}
      >
        {/* Organic tapered neck + soft chin-cast shadow */}
        <path
          d="M -5,-9 Q -6,2 -9,11 L 9,11 Q 6,2 5,-9 Z"
          fill={skinShadow}
          stroke={stroke}
          strokeWidth={sw * 0.72}
        />
        <ellipse cx={0} cy={-3.5} rx={5.8} ry={2.8} fill="#1a1220" opacity={0.18} />
        {illustratedSlots?.head ? (
          <g data-slot="illustrated-head">{illustratedSlots.head}</g>
        ) : isBack ? (
          <>
            {/* BACK VIEW: Full hair covers head — ZERO facial features! */}
            <ellipse cx={0} cy={-26} rx={20} ry={22} fill={skin.hairColor} stroke={stroke} strokeWidth={sw} />
            {skin.hairStyle === "long" ? (
              <path
                d={`M -21,-24 L 21,-24 L 24,${(68 + Math.sin(t * 1.6) * 2).toFixed(1)} Q 0,80 -24,${(68 - Math.sin(t * 1.6) * 2).toFixed(1)} Z`}
                fill={skin.hairColor}
                stroke={stroke}
                strokeWidth={sw * 0.9}
              />
            ) : skin.hairStyle === "bob" || skin.headgear === "bob_hair" ? (
              <path d="M -21,-26 L 21,-26 L 22,-4 Q 0,4 -22,-4 Z" fill={skin.hairColor} stroke={stroke} strokeWidth={sw * 0.9} />
            ) : null}
          </>
        ) : (
          <>
            {/* Sculpted Storybook Head & Tapered Chin Jawline (replaces flat geometric oval!) */}
            {isSide ? (
              <path
                d="M -17,-26 C -17,-48 16,-48 17,-26 L 22,-20 L 17,-16 C 16,-4 -15,-4 -17,-26 Z"
                fill={`url(#faceG_${uid})`}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            ) : (
              <path
                data-part="sculpted_head"
                d="M -18,-30 C -18,-49 18,-49 18,-30 C 18,-14 9,-4 0,-3 C -9,-4 -18,-14 -18,-30 Z"
                fill={`url(#faceG_${uid})`}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            )}

            {/* Warm Subsurface Cheek Blush for living storybook warmth */}
            {!skin.beardColor && (
              <g data-fx="cheek-blush" opacity={emotion === "happy" || emotion === "wonder" ? 0.32 : 0.18}>
                {isFront ? (
                  <>
                    <ellipse cx={-10} cy={-18} rx={4.2} ry={2.4} fill="#e86a78" />
                    <ellipse cx={10} cy={-18} rx={4.2} ry={2.4} fill="#e86a78" />
                  </>
                ) : (
                  <ellipse cx={9} cy={-18} rx={4.2} ry={2.4} fill="#e86a78" />
                )}
              </g>
            )}

            {/* Directional Rim-Light Crescent on lit side of head (ties character into scene light!) */}
            {(lightX !== undefined || skin.rimLightColor) && (
              <path
                data-fx="rim-light"
                d={
                  (lightX !== undefined ? (lightX >= x ? 1 : -1) * effFacing : 1) >= 0
                    ? "M 5,-46 C 17,-41 20,-24 14,-11"
                    : "M -5,-46 C -17,-41 -20,-24 -14,-11"
                }
                fill="none"
                stroke={skin.rimLightColor ?? "#e6f4ff"}
                strokeWidth={2.4}
                strokeLinecap="round"
                opacity={0.52}
              />
            )}

            {/* Subtle Glistening Tear Glint on sad / fear acting */}
            {(emotion === "sad" || emotion === "fear") && (
              <circle cx={isFront ? 6.5 : 8.5} cy={-21.5} r={1.6} fill="#d8f4ff" opacity={0.85} />
            )}

            {/* Glossy Hair Crown Specular Sheen Arc */}
            <path
              d="M -10,-42 Q 0,-47 11,-41"
              fill="none"
              stroke="#ffffff"
              strokeWidth={2.2}
              strokeLinecap="round"
              opacity={0.24}
            />

            {/* Layered Hair Cap + Sculpted Fringe Locks (v11.0 Illustrated Craft) */}
            {skin.headgear === "bob_hair" || skin.hairStyle === "bob" ? (
              isFront ? (
                <g>
                  <path
                    d="M -21,-26 C -22,-54 22,-54 22,-26 L 23,-4 Q 18,-2 14,-8 L 14,-29 C 8,-37 2,-33 0,-27 C -3,-34 -9,-37 -14,-29 L -14,-8 Q -18,-2 -23,-4 Z"
                    fill={skin.hairColor}
                    stroke={stroke}
                    strokeWidth={sw * 0.8}
                    strokeLinejoin="round"
                  />
                  {/* Swept Bangs / Temple Strands */}
                  <path d="M -11,-36 Q -5,-28 -2,-32 M 3,-36 Q 8,-27 12,-31" fill="none" stroke={stroke} strokeWidth={1.15} opacity={0.45} strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <path
                    d="M -21,-26 C -22,-54 22,-54 21,-26 L 20,-7 Q 15,-5 12,-12 L 12,-31 C 5,-38 -4,-36 -11,-28 L -11,-11 Q -16,-5 -21,-7 Z"
                    fill={skin.hairColor}
                    stroke={stroke}
                    strokeWidth={sw * 0.8}
                    strokeLinejoin="round"
                  />
                  {/* Sweeping side-parted bang lock */}
                  <path d="M -6,-38 Q 4,-29 12,-33" fill="none" stroke={stroke} strokeWidth={1.2} opacity={0.45} strokeLinecap="round" />
                </g>
              )
            ) : skin.hairStyle === "long" ? (
              <g>
                <path
                  d="M -21,-24 C -22,-54 21,-54 21,-26 C 12,-36 -4,-36 -12,-26 L -12,4 L -21,10 Z"
                  fill={skin.hairColor}
                  stroke={stroke}
                  strokeWidth={sw * 0.8}
                  strokeLinejoin="round"
                />
                <path d="M -14,-34 Q -4,-28 6,-34" fill="none" stroke="#ffffff" strokeWidth={1.6} opacity={0.18} strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <path
                  d="M -19,-28 C -20,-52 21,-52 20,-28 C 12,-37 2,-33 -4,-29 C -10,-35 -15,-34 -19,-28 Z"
                  fill={skin.hairColor}
                  stroke={stroke}
                  strokeWidth={sw * 0.8}
                  strokeLinejoin="round"
                />
              </g>
            )}
            {/* Luminous Hair Crown Sheen Arc */}
            <path d="M -11,-40 Q 0,-45 11,-39" fill="none" stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" opacity={0.28} />

            {/* Expressive Feature-Film Facial Acting (v11.0: Proper 3/4 Eye Spacing, Winged Lashes, Dual Catchlights & Nose!) */}
            {skin.style !== "silhouette" && (() => {
              const eyeCoords = isFront ? [-7.4, 7.4] : isSide ? [10.6] : [-1.2, 11.0];
              const mouthX = isFront ? 0 : isSide ? 11.4 : 6.4;
              const noseX = isFront ? 0 : isSide ? 16.5 : 6.6;
              const irisCol = skin.eyeColor ?? "#362b42";
              const irisGlow = shadeHex(irisCol, 1.55);
              const browTilt = emotion === "angry" ? 2.4 : emotion === "sad" || emotion === "fear" ? -2.2 : 0;
              const browLift = emotion === "wonder" || emotion === "fear" ? -2.4 : emotion === "angry" ? 1.4 : 0;
              const eyeR = emotion === "fear" || emotion === "wonder" ? 3.2 : 2.85;
              return (
                <>
                  {/* Feature-Film Illustrated Eyes (NO heavy dark bottom outline — graceful winged upper lash + dual catchlights!) */}
                  {eyeCoords.map((ex, idx) => {
                    const perspX = !isFront && !isSide && idx === 1 ? 0.84 : 1.0;
                    const rx = (eyeR + 1.1) * perspX;
                    const ry = eyeR + 0.55;
                    return isBlinking ? (
                      <path
                        key={idx}
                        d={`M ${(ex - 3.6 * perspX).toFixed(1)},-24.8 Q ${ex.toFixed(1)},-22.4 ${(ex + 3.6 * perspX).toFixed(1)},-24.8`}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={1.9}
                        strokeLinecap="round"
                      />
                    ) : (
                      <g key={idx} data-part="illustrated_eye">
                        {/* Clean sclera without heavy bottom cartoon ring */}
                        <ellipse cx={ex} cy={-24.8} rx={rx} ry={ry} fill="#ffffff" />
                        {/* Soft subtle lower lash hint */}
                        <path
                          d={`M ${(ex - rx * 0.65).toFixed(1)},${(-24.8 + ry * 0.88).toFixed(1)} Q ${ex.toFixed(1)},${(-24.8 + ry * 1.05).toFixed(1)} ${(ex + rx * 0.65).toFixed(1)},${(-24.8 + ry * 0.88).toFixed(1)}`}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={0.75}
                          opacity={0.42}
                        />
                        {/* Rich Colored Iris + Luminous Lower Crescent + Deep Pupil */}
                        <ellipse cx={ex + (isFront ? 0 : 0.45)} cy={-24.7} rx={eyeR * 0.82 * perspX} ry={eyeR * 0.92} fill={irisCol} />
                        <ellipse cx={ex + (isFront ? 0 : 0.45)} cy={-23.5} rx={eyeR * 0.52 * perspX} ry={eyeR * 0.34} fill={irisGlow} opacity={0.62} />
                        <circle cx={ex + (isFront ? 0 : 0.45)} cy={-24.9} r={eyeR * 0.44 * perspX} fill="#0c0e18" />
                        {/* Dual Specular Catchlights (primary + sparkle) */}
                        <circle cx={ex - 0.85 * perspX} cy={-26.0} r={1.15} fill="#ffffff" />
                        <circle cx={ex + 0.8 * perspX} cy={-23.8} r={0.55} fill="#ffffff" opacity={0.85} />
                        {/* Sculpted Winged Upper Lash Line */}
                        <path
                          d={`M ${(ex - rx - 0.9).toFixed(1)},-25.6 Q ${ex.toFixed(1)},${(-28.4 - eyeR * 0.3).toFixed(1)} ${(ex + rx + 1.1).toFixed(1)},-25.5`}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={2.05}
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}

                  {/* Delicate Storybook Nose Accent (for non-bearded characters) */}
                  {!skin.beardColor && !isSide && (
                    <path
                      data-part="illustrated_nose"
                      d={
                        isFront
                          ? "M -0.8,-21.4 Q 0,-18.8 1.2,-19.2"
                          : `M ${noseX.toFixed(1)},-22.2 L ${(noseX + 1.6).toFixed(1)},-18.8 L ${(noseX - 0.4).toFixed(1)},-18.5`
                      }
                      fill="none"
                      stroke={shadeHex(skin.skinColor, 0.72)}
                      strokeWidth={1.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Sculpted Fairytale Fluffy Beard (Dwarfs, Elders, Wizards) */}
                  {skin.beardColor && (
                    <g>
                      <path
                        d={`M ${(mouthX - 15).toFixed(1)},-17 Q ${(mouthX - 18).toFixed(1)},4 ${mouthX.toFixed(1)},14 Q ${(mouthX + 18).toFixed(1)},4 ${(mouthX + 15).toFixed(1)},-17 Q ${mouthX.toFixed(1)},-11 ${(mouthX - 15).toFixed(1)},-17 Z`}
                        fill={skin.beardColor}
                        stroke={stroke}
                        strokeWidth={sw * 0.75}
                        strokeLinejoin="round"
                      />
                      {/* Rosy fairytale nose above beard */}
                      <ellipse cx={mouthX} cy={-19.5} rx={3.8} ry={2.8} fill="#e89488" stroke={stroke} strokeWidth={1.1} />
                    </g>
                  )}

                  {/* Expressive emotion-driven eyebrows */}
                  {eyeCoords.map((ex, idx) => {
                    const dir = idx === 0 && eyeCoords.length === 2 ? 1 : -1;
                    return (
                      <line
                        key={`b_${idx}`}
                        x1={ex - 3.6}
                        y1={-31 + browLift - dir * browTilt * 0.6}
                        x2={ex + 3.6}
                        y2={-31 + browLift + dir * browTilt * 0.6}
                        stroke={stroke}
                        strokeWidth={1.85}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Emotion & Multi-Viseme Lip-Sync Mouth (v7.0) */}
                  {viseme.shape !== "closed" ? (
                    <g data-viseme={viseme.shape}>
                      {viseme.shape === "oh" ? (
                        <ellipse
                          cx={mouthX}
                          cy={-13.8}
                          rx={2.9 * viseme.widthScale + 1.1}
                          ry={2.2 + viseme.openness * 3.1}
                          fill="#42121e"
                          stroke={stroke}
                          strokeWidth={1.2}
                        />
                      ) : viseme.shape === "ee" ? (
                        <>
                          <rect
                            x={mouthX - 4.8 * viseme.widthScale}
                            y={-15.4}
                            width={9.6 * viseme.widthScale}
                            height={2.2 + viseme.openness * 2.4}
                            rx={1.8}
                            fill="#42121e"
                            stroke={stroke}
                            strokeWidth={1.15}
                          />
                          <line
                            x1={mouthX - 3.6}
                            y1={-14.4}
                            x2={mouthX + 3.6}
                            y2={-14.4}
                            stroke="#fffaf2"
                            strokeWidth={1.2}
                            strokeLinecap="round"
                          />
                        </>
                      ) : viseme.shape === "fv" ? (
                        <path
                          d={`M ${(mouthX - 4.2).toFixed(1)},-14.5 Q ${mouthX.toFixed(1)},-12.6 ${(mouthX + 4.2).toFixed(1)},-14.5`}
                          fill="#fffaf2"
                          stroke={stroke}
                          strokeWidth={1.3}
                          strokeLinecap="round"
                        />
                      ) : (
                        <>
                          {/* Open "ah" viseme with upper teeth hint & warm tongue */}
                          <ellipse
                            cx={mouthX}
                            cy={-13.6}
                            rx={4.5}
                            ry={2.1 + viseme.openness * 3.6}
                            fill="#42121e"
                            stroke={stroke}
                            strokeWidth={1.2}
                          />
                          <ellipse cx={mouthX} cy={-12.1} rx={2.5} ry={1.2} fill="#c44d5c" opacity={0.75} />
                          <line
                            x1={mouthX - 2.8}
                            y1={-15.1}
                            x2={mouthX + 2.8}
                            y2={-15.1}
                            stroke="#fffaf2"
                            strokeWidth={1.15}
                            strokeLinecap="round"
                          />
                        </>
                      )}
                    </g>
                  ) : emotion === "happy" ? (
                    <path d={`M ${mouthX - 4.8},-15.5 Q ${mouthX},-10.8 ${mouthX + 4.8},-15.5`} fill="none" stroke={stroke} strokeWidth={1.85} strokeLinecap="round" />
                  ) : emotion === "sad" || emotion === "fear" ? (
                    <path d={`M ${mouthX - 4},-12.5 Q ${mouthX},-16.2 ${mouthX + 4},-12.5`} fill="none" stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
                  ) : emotion === "angry" ? (
                    <path d={`M ${mouthX - 4.5},-13.5 L ${mouthX + 4.5},-14.8`} fill="none" stroke={stroke} strokeWidth={1.85} strokeLinecap="round" />
                  ) : emotion === "wonder" ? (
                    <circle cx={mouthX} cy={-13.8} r={2.6} fill="#42121e" stroke={stroke} strokeWidth={1.2} />
                  ) : (
                    <path d={`M ${mouthX - 3.8},-15 Q ${mouthX},-12.2 ${mouthX + 3.8},-15`} fill="none" stroke={stroke} strokeWidth={1.7} strokeLinecap="round" />
                  )}
                </>
              );
            })()}
          </>
        )}

        {/* Flush golden crown with ruby center jewel */}
        {skin.headgear === "crown" && (
          <g>
            <polygon
              points="-15,-41 -13,-61 -4,-48 1,-65 7,-48 15,-59 14,-41"
              fill="#1a1226"
              stroke="#ffd470"
              strokeWidth={2.4}
            />
            <circle cx={1} cy={-46} r={2.6} fill="#e62844" />
          </g>
        )}
        {/* Iconic Drooping Fairytale Gnome / Dwarf Hat */}
        {skin.headgear === "gnome_hat" && (
          <path
            d="M -22,-36 Q -18,-72 4,-74 Q 24,-74 28,-54 Q 14,-56 10,-46 L 21,-36 Q 0,-32 -22,-36 Z"
            fill={skin.topColor}
            stroke={stroke}
            strokeWidth={sw * 0.85}
            strokeLinejoin="round"
          />
        )}
        {/* Iconic Ribbon Hair Bow (visible from front, 3/4, side, and back!) */}
        {skin.headBowColor && (
          <g transform="translate(0, -45)">
            <path d="M -16,2 C -8,-3 8,-3 16,2" fill="none" stroke={skin.headBowColor} strokeWidth={4} strokeLinecap="round" />
            <ellipse cx={-7} cy={-3} rx={7} ry={4.5} transform="rotate(-18 -7 -3)" fill={skin.headBowColor} stroke={stroke} strokeWidth={1.6} />
            <ellipse cx={7} cy={-3} rx={7} ry={4.5} transform="rotate(18 7 -3)" fill={skin.headBowColor} stroke={stroke} strokeWidth={1.6} />
            <circle cx={0} cy={-2} r={3.2} fill={skin.headBowColor} stroke={stroke} strokeWidth={1.5} />
          </g>
        )}
      </g>

      {/* LAYER 7: FRONT ARM & HAND (Seamless tapered organic silhouette + sculpted hand!) */}
      <g data-limb="arm_front">
        <path
          d={taperedLimbPath(fsAdj, frontArm.mid, frontArm.end, 6.5, 5.4, 4.2)}
          fill={`url(#topG_${uid})`}
          stroke={stroke}
          strokeWidth={sw * 0.92}
          strokeLinejoin="round"
        />
        <path d={buildHandGesturePath(resolveHandGesture(action, true), frontArm.end.x, frontArm.end.y, 5.6)} fill={skin.skinColor} stroke={stroke} strokeWidth={sw * 0.72} />
        {handProp && (
          <g transform={`translate(${frontArm.end.x.toFixed(1)}, ${frontArm.end.y.toFixed(1)})`}>
            {handProp}
          </g>
        )}
      </g>
    </g>
  );
};
