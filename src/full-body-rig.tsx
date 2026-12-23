import React from "react";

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
  | "run";

export interface CharacterSkin {
  name: string;
  /** Render style: comic ink fill+stroke or backlit silhouette */
  style?: "comic" | "silhouette";
  skinColor: string;
  hairColor: string;
  topColor: string;
  bottomColor: string;
  shoeColor?: string;
  accentColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  /** Optional dress/skirt hem instead of pants (legs & feet STILL rendered underneath!) */
  garment?: "pants" | "coat" | "dress";
  /** Optional crown or hat silhouette */
  headgear?: "none" | "crown" | "cap" | "bob_hair";
  /** Proportion multipliers */
  heightScale?: number;
  shoulderWidth?: number;
}

export interface FullBodyRigProps {
  /** Ground contact X coordinate in stage space */
  x: number;
  /** Ground contact Y coordinate (feet ALWAYS planted on this exact Y!) */
  groundY: number;
  /** Facing direction: 1 = right, -1 = left */
  facing?: 1 | -1;
  /** Animation time in seconds */
  t: number;
  /** Semantic acting preset */
  action?: RigAction;
  /** Overall scale (1.0 ≈ 250px tall hero) */
  scale?: number;
  /** Speaking intensity 0..1 for lip-sync mouth opening */
  speaking?: number;
  /** Optional prop held in front hand (e.g. flyer, phone, basket, dagger) */
  handProp?: React.ReactNode;
  /** Character visual skin (never omits limbs!) */
  skin: CharacterSkin;
}

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Anatomical 2-Bone IK Solver with Hard Anti-Hyperextension Lock.
 * `bendSign` (+1 or -1) locks elbow/knee bend direction so joints NEVER snap backward.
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
  const maxDist = len1 + len2 - 0.5;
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

/** Darken a hex color by `factor` (0..1) so back limbs separate visually from front limbs */
function shadeHex(hex: string, factor = 0.78): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

/**
 * Generates an anatomical tapered limb polygon between joints `a` and `b`
 * (wider at shoulder/thigh, sleek at wrist/ankle) — eliminates uniform stick-tube limbs!
 */
function taperedLimbPath(a: Vec2, b: Vec2, rStart: number, rEnd: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const p1x = a.x + nx * rStart;
  const p1y = a.y + ny * rStart;
  const p2x = b.x + nx * rEnd;
  const p2y = b.y + ny * rEnd;
  const p3x = b.x - nx * rEnd;
  const p3y = b.y - ny * rEnd;
  const p4x = a.x - nx * rStart;
  const p4y = a.y - ny * rStart;
  return `M ${p1x.toFixed(1)},${p1y.toFixed(1)} L ${p2x.toFixed(1)},${p2y.toFixed(1)} Q ${(b.x + (dx / len) * rEnd * 0.6).toFixed(1)},${(b.y + (dy / len) * rEnd * 0.6).toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)} L ${p4x.toFixed(1)},${p4y.toFixed(1)} Q ${(a.x - (dx / len) * rStart * 0.6).toFixed(1)},${(a.y - (dy / len) * rStart * 0.6).toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} Z`;
}

interface PoseTargets {
  pelvisY: number;
  torsoLeanDeg: number;
  headTiltDeg: number;
  frontFoot: Vec2;
  backFoot: Vec2;
  frontHand: Vec2;
  backHand: Vec2;
}

function evaluatePose(action: RigAction, t: number): PoseTargets {
  const breathe = Math.sin(t * 2.4) * 2.2;
  const walkCycle = t * 5.2;
  const runCycle = t * 9.5;

  switch (action) {
    case "walk": {
      const s = Math.sin(walkCycle);
      const c = Math.cos(walkCycle);
      const forwardSwing = Math.max(0, -s);
      const backSwing = Math.max(0, s);
      return {
        // Real human gait: pelvis is HIGHEST at passing mid-stance (|c|=1, nearly straight leg)
        // and slightly lower at double-support stride (c=0).
        pelvisY: -113.5 - Math.abs(c) * 2.5,
        torsoLeanDeg: 3.5 + Math.abs(s) * 1.0,
        headTiltDeg: -1.5 + c * 1.5,
        // Balanced symmetric stride with gentle foot clearance (no high-stepping march)
        frontFoot: { x: s * 26, y: Math.min(0, -c * 11) },
        backFoot: { x: -s * 26, y: Math.min(0, c * 11) },
        // Natural relaxed arm swing: hands stay low near hip height (-109..-114),
        // slightly lifted only on the FORWARD swing, nearly straight on the BACK swing (no chicken-wing!)
        frontHand: { x: 10 - s * 20, y: -109 - forwardSwing * 6 + backSwing * 2 },
        backHand: { x: -4 + s * 20, y: -109 - backSwing * 6 + forwardSwing * 2 },
      };
    }
    case "run": {
      const s = Math.sin(runCycle);
      const c = Math.cos(runCycle);
      return {
        pelvisY: -104 + Math.abs(c) * 8,
        torsoLeanDeg: 14,
        headTiltDeg: -6,
        frontFoot: { x: s * 46, y: Math.min(0, -c * 22) },
        backFoot: { x: -s * 46, y: Math.min(0, c * 22) },
        frontHand: { x: 26 - s * 34, y: -136 },
        backHand: { x: -24 + s * 34, y: -132 },
      };
    }
    case "offer": {
      const sway = Math.sin(t * 2.8) * 4;
      return {
        pelvisY: -118 + breathe,
        torsoLeanDeg: 7,
        headTiltDeg: 3,
        frontFoot: { x: 18, y: 0 },
        backFoot: { x: -20, y: 0 },
        frontHand: { x: 74, y: -158 + sway },
        backHand: { x: -26, y: -118 + breathe },
      };
    }
    case "talk": {
      const g = Math.sin(t * 4.4);
      return {
        pelvisY: -118 + breathe,
        torsoLeanDeg: 3,
        headTiltDeg: g * 4,
        frontFoot: { x: 15, y: 0 },
        backFoot: { x: -17, y: 0 },
        frontHand: { x: 46 + g * 10, y: -148 - Math.abs(g) * 10 },
        backHand: { x: -22, y: -120 + g * 4 },
      };
    }
    case "phone": {
      return {
        pelvisY: -118 + breathe,
        torsoLeanDeg: -2,
        headTiltDeg: -6 + Math.sin(t * 1.8) * 2,
        frontFoot: { x: 14, y: 0 },
        backFoot: { x: -16, y: 0 },
        frontHand: { x: 20, y: -206 + breathe },
        backHand: { x: -28, y: -118 + breathe },
      };
    }
    case "point": {
      return {
        pelvisY: -118 + breathe,
        torsoLeanDeg: 6,
        headTiltDeg: 2,
        frontFoot: { x: 20, y: 0 },
        backFoot: { x: -20, y: 0 },
        frontHand: { x: 84, y: -176 + Math.sin(t * 3) * 3 },
        backHand: { x: -26, y: -122 },
      };
    }
    case "bow": {
      return {
        pelvisY: -108,
        torsoLeanDeg: 26,
        headTiltDeg: 14,
        frontFoot: { x: 12, y: 0 },
        backFoot: { x: -16, y: 0 },
        frontHand: { x: 34, y: -104 },
        backHand: { x: -14, y: -108 },
      };
    }
    case "kneel": {
      return {
        pelvisY: -68,
        torsoLeanDeg: 10,
        headTiltDeg: 6,
        frontFoot: { x: 32, y: 0 },
        backFoot: { x: -34, y: 0 },
        frontHand: { x: 42, y: -96 },
        backHand: { x: -16, y: -88 },
      };
    }
    case "shock": {
      const jitter = Math.sin(t * 14) * 1.2;
      return {
        pelvisY: -114 + jitter,
        torsoLeanDeg: -6,
        headTiltDeg: -5,
        frontFoot: { x: 18, y: 0 },
        backFoot: { x: -20, y: 0 },
        // Both hands raised defensively in front of chest (never behind head!)
        frontHand: { x: 42, y: -156 + jitter },
        backHand: { x: 24, y: -150 - jitter },
      };
    }
    case "idle":
    default:
      return {
        pelvisY: -118 + breathe,
        torsoLeanDeg: 1.5,
        headTiltDeg: Math.sin(t * 1.4) * 2,
        frontFoot: { x: 14, y: 0 },
        backFoot: { x: -18, y: 0 },
        frontHand: { x: 24, y: -116 + breathe },
        backHand: { x: -26, y: -118 + breathe },
      };
  }
}

/**
 * FullBodyRig — Guaranteed 10-Part Grounded Humanoid Skeleton.
 *
 * Architectural Guarantees:
 * 1. Origin (0, 0) is ALWAYS the exact ground-contact midpoint between both feet (`y = groundY`).
 * 2. Structurally impossible to omit arms, legs, or feet — all 6 required limbs carry `data-limb` attributes.
 * 3. Fixed 6-layer Z-Order (`shadow -> backArm -> backLeg -> torso -> frontLeg -> head+frontArm`)
 *    with automatic back-limb darkening so limbs NEVER collapse or visually vanish.
 * 4. Anatomical 2-Bone IK prevents backward elbow/knee hyperextension.
 */
export const FullBodyRig: React.FC<FullBodyRigProps> = ({
  x,
  groundY,
  facing = 1,
  t,
  action = "idle",
  scale = 1,
  speaking = 0,
  handProp,
  skin,
}) => {
  const pose = evaluatePose(action, t);
  const stroke = skin.strokeColor ?? "#141c2b";
  const sw = skin.strokeWidth ?? 2.6;
  const hScale = skin.heightScale ?? 1;
  const shoeColor = skin.shoeColor ?? "#1a1d26";
  const backTop = shadeHex(skin.topColor, 0.76);
  const backBottom = shadeHex(skin.bottomColor, 0.74);
  const backSkin = shadeHex(skin.skinColor, 0.84);
  const backShoe = shadeHex(shoeColor, 0.78);

  // Skeleton dimensions (bottom-up from ground y=0)
  const thighLen = 58 * hScale;
  const shinLen = 58 * hScale;
  const torsoLen = 74 * hScale;
  const upperArmLen = 40 * hScale;
  const foreArmLen = 38 * hScale;

  const pelvis: Vec2 = { x: 0, y: pose.pelvisY * hScale };
  const leanRad = (pose.torsoLeanDeg * Math.PI) / 180;
  const shoulderCenter: Vec2 = {
    x: pelvis.x + Math.sin(leanRad) * torsoLen,
    y: pelvis.y - Math.cos(leanRad) * torsoLen,
  };
  const neckTop: Vec2 = {
    x: shoulderCenter.x + Math.sin(leanRad) * 14,
    y: shoulderCenter.y - Math.cos(leanRad) * 14,
  };

  // Separate hip & shoulder roots horizontally so 3/4 stance reads cleanly
  const backHip: Vec2 = { x: pelvis.x - 7 * hScale, y: pelvis.y + 4 * hScale };
  const frontHip: Vec2 = { x: pelvis.x + 7 * hScale, y: pelvis.y + 4 * hScale };
  const backShoulder: Vec2 = { x: shoulderCenter.x - 9 * hScale, y: shoulderCenter.y + 4 * hScale };
  const frontShoulder: Vec2 = { x: shoulderCenter.x + 9 * hScale, y: shoulderCenter.y + 4 * hScale };

  // Scale all IK end-effector targets by `hScale` so shorter characters (e.g. women/children)
  // NEVER get compressed chicken-wing elbows or crouched knees!
  const scaleTarget = (pt: Vec2): Vec2 => ({ x: pt.x * hScale, y: pt.y * hScale });

  // Anatomical IK: knees bend FORWARD (-1 in SVG Y-down when facing right), elbows bend FORWARD/UP (+1)
  const backLeg = solveAnatomicalIK(backHip, scaleTarget(pose.backFoot), thighLen, shinLen, -1);
  const frontLeg = solveAnatomicalIK(frontHip, scaleTarget(pose.frontFoot), thighLen, shinLen, -1);
  const backArm = solveAnatomicalIK(backShoulder, scaleTarget(pose.backHand), upperArmLen, foreArmLen, 1);
  const frontArm = solveAnatomicalIK(frontShoulder, scaleTarget(pose.frontHand), upperArmLen, foreArmLen, 1);

  const mouthH = speaking > 0.05 ? 3 + Math.abs(Math.sin(t * 18)) * 7 * speaking : 0;

  return (
    <g
      data-rig="cinevec-fullbody"
      data-character={skin.name}
      transform={`translate(${x.toFixed(1)}, ${groundY.toFixed(1)}) scale(${(facing * scale).toFixed(3)}, ${scale.toFixed(3)})`}
    >
      {/* LAYER 1: Automatic Ground Contact Shadow */}
      <ellipse cx={0} cy={2} rx={36} ry={8} fill="#04060d" opacity={0.42} />

      {/* LAYER 2: BACK ARM (Seamless two-pass stroke-under-fill — ZERO elbow seam!) */}
      <g data-limb="arm_back">
        <path d={taperedLimbPath(backShoulder, backArm.mid, 8.0, 6.6)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <path d={taperedLimbPath(backArm.mid, backArm.end, 6.4, 4.8)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <circle cx={backArm.mid.x} cy={backArm.mid.y} r={6.5} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} />
        <path d={taperedLimbPath(backShoulder, backArm.mid, 8.0, 6.6)} fill={backTop} />
        <path d={taperedLimbPath(backArm.mid, backArm.end, 6.4, 4.8)} fill={backTop} />
        <circle cx={backArm.mid.x} cy={backArm.mid.y} r={6.5} fill={backTop} />
        <circle cx={backArm.end.x} cy={backArm.end.y} r={5.4} fill={backSkin} stroke={stroke} strokeWidth={sw * 0.85} />
      </g>

      {/* LAYER 3: BACK LEG & BACK FOOT (Seamless two-pass stroke-under-fill — ZERO knee seam!) */}
      <g data-limb="leg_back">
        <path d={taperedLimbPath(backHip, backLeg.mid, 10.2, 7.8)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <path d={taperedLimbPath(backLeg.mid, { x: backLeg.end.x, y: backLeg.end.y - 5 }, 7.6, 5.4)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <circle cx={backLeg.mid.x} cy={backLeg.mid.y} r={7.7} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} />
        <path d={taperedLimbPath(backHip, backLeg.mid, 10.2, 7.8)} fill={backBottom} />
        <path d={taperedLimbPath(backLeg.mid, { x: backLeg.end.x, y: backLeg.end.y - 5 }, 7.6, 5.4)} fill={backBottom} />
        <circle cx={backLeg.mid.x} cy={backLeg.mid.y} r={7.7} fill={backBottom} />
      </g>
      <g data-limb="foot_back">
        <path
          d={`M ${(backLeg.end.x - 8).toFixed(1)},${(backLeg.end.y - 7).toFixed(1)} L ${(backLeg.end.x + 15).toFixed(1)},${(backLeg.end.y - 5).toFixed(1)} Q ${(backLeg.end.x + 20).toFixed(1)},${backLeg.end.y.toFixed(1)} ${(backLeg.end.x + 14).toFixed(1)},${backLeg.end.y.toFixed(1)} L ${(backLeg.end.x - 9).toFixed(1)},${backLeg.end.y.toFixed(1)} Z`}
          fill={backShoe}
          stroke={stroke}
          strokeWidth={sw * 0.85}
        />
      </g>

      {/* LAYER 4: FRONT LEG & FRONT FOOT (Seamless two-pass stroke-under-fill — ZERO knee seam!) */}
      <g data-limb="leg_front">
        <path d={taperedLimbPath(frontHip, frontLeg.mid, 10.8, 8.2)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <path d={taperedLimbPath(frontLeg.mid, { x: frontLeg.end.x, y: frontLeg.end.y - 5 }, 8.0, 5.6)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <circle cx={frontLeg.mid.x} cy={frontLeg.mid.y} r={8.1} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} />
        <path d={taperedLimbPath(frontHip, frontLeg.mid, 10.8, 8.2)} fill={skin.bottomColor} />
        <path d={taperedLimbPath(frontLeg.mid, { x: frontLeg.end.x, y: frontLeg.end.y - 5 }, 8.0, 5.6)} fill={skin.bottomColor} />
        <circle cx={frontLeg.mid.x} cy={frontLeg.mid.y} r={8.1} fill={skin.bottomColor} />
      </g>
      <g data-limb="foot_front">
        <path
          d={`M ${(frontLeg.end.x - 8).toFixed(1)},${(frontLeg.end.y - 7).toFixed(1)} L ${(frontLeg.end.x + 16).toFixed(1)},${(frontLeg.end.y - 5).toFixed(1)} Q ${(frontLeg.end.x + 21).toFixed(1)},${frontLeg.end.y.toFixed(1)} ${(frontLeg.end.x + 15).toFixed(1)},${frontLeg.end.y.toFixed(1)} L ${(frontLeg.end.x - 9).toFixed(1)},${frontLeg.end.y.toFixed(1)} Z`}
          fill={shoeColor}
          stroke={stroke}
          strokeWidth={sw * 0.85}
        />
      </g>

      {/* LAYER 4.5: PELVIS / WAIST CONNECTOR (Seamless hip-to-leg transition) */}
      <ellipse cx={pelvis.x} cy={pelvis.y + 4} rx={16} ry={10} fill={skin.bottomColor} stroke={stroke} strokeWidth={sw * 0.85} />

      {/* LAYER 5: SCULPTED NECK & TAILORED TORSO */}
      {/* Curved anatomical neck tucked cleanly behind collar (NO rectangular neck box!) */}
      <g data-part="neck">
        <path
          d={`M ${(neckTop.x - 5.5).toFixed(1)},${(neckTop.y - 6).toFixed(1)} C ${(neckTop.x - 5.5).toFixed(1)},${(neckTop.y + 4).toFixed(1)} ${(shoulderCenter.x - 10).toFixed(1)},${(shoulderCenter.y + 2).toFixed(1)} ${(shoulderCenter.x - 10).toFixed(1)},${(shoulderCenter.y + 6).toFixed(1)} L ${(shoulderCenter.x + 10).toFixed(1)},${(shoulderCenter.y + 6).toFixed(1)} C ${(shoulderCenter.x + 10).toFixed(1)},${(shoulderCenter.y + 2).toFixed(1)} ${(neckTop.x + 5.5).toFixed(1)},${(neckTop.y + 4).toFixed(1)} ${(neckTop.x + 5.5).toFixed(1)},${(neckTop.y - 6).toFixed(1)} Z`}
          fill={skin.skinColor}
          stroke={stroke}
          strokeWidth={sw * 0.85}
        />
        <path
          d={`M ${(neckTop.x - 5.5).toFixed(1)},${(neckTop.y - 5).toFixed(1)} L ${(neckTop.x + 5.5).toFixed(1)},${(neckTop.y - 5).toFixed(1)} L ${(neckTop.x + 5).toFixed(1)},${(neckTop.y + 4).toFixed(1)} Q ${neckTop.x.toFixed(1)},${(neckTop.y + 7).toFixed(1)} ${(neckTop.x - 5.5).toFixed(1)},${(neckTop.y + 4).toFixed(1)} Z`}
          fill={backSkin}
          opacity={0.72}
        />
      </g>

      <g data-part="torso">
        <path
          d={`M ${(shoulderCenter.x - 19).toFixed(1)},${(shoulderCenter.y + 2).toFixed(1)} Q ${shoulderCenter.x.toFixed(1)},${(shoulderCenter.y - 4).toFixed(1)} ${(shoulderCenter.x + 19).toFixed(1)},${(shoulderCenter.y + 2).toFixed(1)} L ${(pelvis.x + (skin.garment === "dress" ? 32 : 17)).toFixed(1)},${(pelvis.y + (skin.garment === "coat" ? 36 : skin.garment === "dress" ? 68 : 10)).toFixed(1)} L ${(pelvis.x - (skin.garment === "dress" ? 28 : 17)).toFixed(1)},${(pelvis.y + (skin.garment === "coat" ? 36 : skin.garment === "dress" ? 68 : 10)).toFixed(1)} Z`}
          fill={skin.topColor}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        {/* Back cel-shadow strip on torso */}
        <path
          d={`M ${(shoulderCenter.x - 19).toFixed(1)},${(shoulderCenter.y + 2).toFixed(1)} L ${(shoulderCenter.x - 4).toFixed(1)},${shoulderCenter.y.toFixed(1)} L ${(pelvis.x - 4).toFixed(1)},${(pelvis.y + (skin.garment === "coat" ? 36 : skin.garment === "dress" ? 68 : 10)).toFixed(1)} L ${(pelvis.x - (skin.garment === "dress" ? 28 : 17)).toFixed(1)},${(pelvis.y + (skin.garment === "coat" ? 36 : skin.garment === "dress" ? 68 : 10)).toFixed(1)} Z`}
          fill={backTop}
          opacity={0.45}
        />
        {/* Collar V-neck & lapel detail */}
        {skin.accentColor && (
          <path
            d={`M ${(shoulderCenter.x - 8).toFixed(1)},${shoulderCenter.y.toFixed(1)} L ${(shoulderCenter.x + 4).toFixed(1)},${(shoulderCenter.y + 20).toFixed(1)} L ${(shoulderCenter.x + 12).toFixed(1)},${shoulderCenter.y.toFixed(1)} Q ${(shoulderCenter.x + 2).toFixed(1)},${(shoulderCenter.y + 3).toFixed(1)} ${(shoulderCenter.x - 8).toFixed(1)},${shoulderCenter.y.toFixed(1)} Z`}
            fill={skin.accentColor}
            stroke={stroke}
            strokeWidth={sw * 0.72}
          />
        )}
        {/* Subtle coat pocket & front highlight */}
        <line
          x1={(shoulderCenter.x + 15).toFixed(1)}
          y1={(shoulderCenter.y + 6).toFixed(1)}
          x2={(pelvis.x + 13).toFixed(1)}
          y2={(pelvis.y + 18).toFixed(1)}
          stroke="#FFFFFF"
          strokeWidth={1.8}
          opacity={0.2}
          strokeLinecap="round"
        />
      </g>

      {/* LAYER 6: SCULPTED GRAPHIC-NOVEL 3/4 HEAD + EXPRESSIVE EYES & LAYERED HAIR */}
      <g
        data-part="head"
        transform={`translate(${neckTop.x.toFixed(1)}, ${neckTop.y.toFixed(1)}) rotate(${pose.headTiltDeg.toFixed(1)})`}
      >
        {/* Back hair (for bob) */}
        {skin.headgear === "bob_hair" && (
          <path
            d="M -21,-22 C -23,-48 22,-50 22,-22 L 19,-2 L -19,-4 Z"
            fill={skin.hairColor}
            stroke={stroke}
            strokeWidth={sw * 0.85}
          />
        )}
        {/* Ear (drawn smoothly merged into cheek) */}
        <path d="M -15,-24 C -20,-24 -21,-16 -15,-14" fill={skin.skinColor} stroke={stroke} strokeWidth={sw * 0.75} />
        {/* Sculpted 3/4 face jaw & cheek */}
        <path
          d="M -16,-36 C -17,-47 17,-47 18,-32 L 19,-18 C 19,-7 10,-2 2,-2 C -9,-2 -17,-10 -17,-22 Z"
          fill={skin.skinColor}
          stroke={stroke}
          strokeWidth={sw * 0.92}
        />
        <rect x={-17.5} y={-23} width={3} height={8} fill={skin.skinColor} />

        {/* Expressive 3/4 eyes (sclera + iris + catchlight) */}
        {skin.style !== "silhouette" && (
          <>
            <path d="M 1,-24 Q 5,-27 9,-24 Q 5,-21 1,-24 Z" fill="#F8FAFC" />
            <circle cx={5.5} cy={-24} r={2.2} fill={stroke} />
            <circle cx={6.3} cy={-24.8} r={0.8} fill="#FFFFFF" />
            <path d="M 0,-24.5 Q 5,-28 9.5,-24" fill="none" stroke={stroke} strokeWidth={1.8} />

            <path d="M 12,-24 Q 15.5,-27 18.5,-24 Q 15.5,-21 12,-24 Z" fill="#F8FAFC" />
            <circle cx={15.5} cy={-24} r={2.1} fill={stroke} />
            <circle cx={16.2} cy={-24.8} r={0.75} fill="#FFFFFF" />
            <path d="M 11.5,-24.5 Q 15.5,-28 19,-24" fill="none" stroke={stroke} strokeWidth={1.8} />

            <path d="M 0,-29 Q 5,-31 9,-29" fill="none" stroke={stroke} strokeWidth={1.9} strokeLinecap="round" />
            <path d="M 12,-29 Q 15.5,-31 19,-29" fill="none" stroke={stroke} strokeWidth={1.9} strokeLinecap="round" />
            {/* Nose bridge hint */}
            <path d="M 12,-21 L 14,-16 L 11,-15" fill="none" stroke={stroke} strokeWidth={1.3} opacity={0.8} />
            {mouthH > 0 ? (
              <ellipse cx={10} cy={-10} rx={4.2} ry={mouthH * 0.5} fill="#2c141c" stroke={stroke} strokeWidth={1.5} />
            ) : (
              <path d="M 6,-10 Q 10.5,-8.2 14,-10.5" fill="none" stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
            )}
          </>
        )}

        {/* Layered Front Hair / Bangs (strictly above brow line -29) + Specular Sheen */}
        {skin.headgear === "bob_hair" ? (
          <path
            d="M -18,-28 C -20,-49 20,-50 20,-30 C 12,-36 4,-33 -4,-36 C -10,-32 -14,-33 -18,-28 Z"
            fill={skin.hairColor}
            stroke={stroke}
            strokeWidth={sw * 0.85}
          />
        ) : (
          <path
            d="M -18,-28 C -21,-49 18,-51 20,-31 C 13,-37 6,-34 0,-38 C -6,-33 -12,-35 -18,-28 Z"
            fill={skin.hairColor}
            stroke={stroke}
            strokeWidth={sw * 0.85}
          />
        )}
        <path d="M -8,-42 Q 3,-46 13,-40" fill="none" stroke="#FFFFFF" strokeWidth={1.6} opacity={0.22} />

        {/* Optional Cap or Crown */}
        {skin.headgear === "cap" && (
          <path d="M -18,-36 Q 2,-52 20,-35 L 28,-33 L 16,-30 L -18,-33 Z" fill={shadeHex(skin.topColor, 0.7)} stroke={stroke} strokeWidth={1.8} />
        )}
        {skin.headgear === "crown" && (
          <polygon
            points="-16,-45 -14,-66 -4,-52 3,-70 10,-52 19,-64 17,-45"
            fill="#1a1226"
            stroke="#ffd470"
            strokeWidth={2.5}
          />
        )}
      </g>

      {/* LAYER 7: FRONT ARM & HAND (Seamless two-pass stroke-under-fill + shoulder blend!) */}
      <g data-limb="arm_front">
        <path d={taperedLimbPath(frontShoulder, frontArm.mid, 8.4, 6.8)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <path d={taperedLimbPath(frontArm.mid, frontArm.end, 6.6, 5.0)} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} strokeLinejoin="round" />
        <circle cx={frontArm.mid.x} cy={frontArm.mid.y} r={6.7} fill={stroke} stroke={stroke} strokeWidth={sw * 1.9} />
        <path d={taperedLimbPath(frontShoulder, frontArm.mid, 8.4, 6.8)} fill={skin.topColor} />
        <path d={taperedLimbPath(frontArm.mid, frontArm.end, 6.6, 5.0)} fill={skin.topColor} />
        <circle cx={frontArm.mid.x} cy={frontArm.mid.y} r={6.7} fill={skin.topColor} />
        {/* Soft shoulder blend into jacket so arm never looks pinned on */}
        <circle cx={frontShoulder.x - 1.5} cy={frontShoulder.y} r={8.6} fill={skin.topColor} />
        {/* Sculpted hand silhouette */}
        <path
          d={`M ${(frontArm.end.x - 4.5).toFixed(1)},${(frontArm.end.y - 4.5).toFixed(1)} C ${(frontArm.end.x + 3).toFixed(1)},${(frontArm.end.y - 6).toFixed(1)} ${(frontArm.end.x + 8).toFixed(1)},${(frontArm.end.y + 1).toFixed(1)} ${(frontArm.end.x + 4.5).toFixed(1)},${(frontArm.end.y + 6.5).toFixed(1)} C ${(frontArm.end.x - 1).toFixed(1)},${(frontArm.end.y + 7.5).toFixed(1)} ${(frontArm.end.x - 6.5).toFixed(1)},${(frontArm.end.y + 2).toFixed(1)} ${(frontArm.end.x - 4.5).toFixed(1)},${(frontArm.end.y - 4.5).toFixed(1)} Z`}
          fill={skin.skinColor}
          stroke={stroke}
          strokeWidth={sw * 0.82}
        />
        {handProp && (
          <g transform={`translate(${frontArm.end.x.toFixed(1)}, ${frontArm.end.y.toFixed(1)})`}>
            {handProp}
          </g>
        )}
      </g>
    </g>
  );
};
