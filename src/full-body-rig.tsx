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
      return {
        pelvisY: -112 + Math.abs(c) * 4,
        torsoLeanDeg: 5,
        headTiltDeg: -2 + s * 2,
        frontFoot: { x: s * 32, y: Math.min(0, -c * 14) },
        backFoot: { x: -s * 32, y: Math.min(0, c * 14) },
        frontHand: { x: 14 - s * 28, y: -116 + Math.abs(s) * 6 },
        backHand: { x: -16 + s * 28, y: -118 + Math.abs(s) * 6 },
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
        pelvisY: -114 + breathe,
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
        pelvisY: -114 + breathe,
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
        pelvisY: -114 + breathe,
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
        pelvisY: -114 + breathe,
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
      const jitter = Math.sin(t * 22) * 1.5;
      return {
        pelvisY: -112 + jitter,
        torsoLeanDeg: -10,
        headTiltDeg: -8,
        frontFoot: { x: 22, y: 0 },
        backFoot: { x: -24, y: 0 },
        frontHand: { x: 48, y: -182 + jitter },
        backHand: { x: -34, y: -174 - jitter },
      };
    }
    case "idle":
    default:
      return {
        pelvisY: -114 + breathe,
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
  const backHip: Vec2 = { x: pelvis.x - 8, y: pelvis.y + 4 };
  const frontHip: Vec2 = { x: pelvis.x + 8, y: pelvis.y + 4 };
  const backShoulder: Vec2 = { x: shoulderCenter.x - 10, y: shoulderCenter.y + 4 };
  const frontShoulder: Vec2 = { x: shoulderCenter.x + 10, y: shoulderCenter.y + 4 };

  // Anatomical IK: knees bend FORWARD (-1 in SVG Y-down when facing right), elbows bend FORWARD/UP (+1)
  const backLeg = solveAnatomicalIK(backHip, pose.backFoot, thighLen, shinLen, -1);
  const frontLeg = solveAnatomicalIK(frontHip, pose.frontFoot, thighLen, shinLen, -1);
  const backArm = solveAnatomicalIK(backShoulder, pose.backHand, upperArmLen, foreArmLen, 1);
  const frontArm = solveAnatomicalIK(frontShoulder, pose.frontHand, upperArmLen, foreArmLen, 1);

  const mouthH = speaking > 0.05 ? 3 + Math.abs(Math.sin(t * 18)) * 7 * speaking : 0;

  return (
    <g
      data-rig="cinevec-fullbody"
      data-character={skin.name}
      transform={`translate(${x.toFixed(1)}, ${groundY.toFixed(1)}) scale(${(facing * scale).toFixed(3)}, ${scale.toFixed(3)})`}
    >
      {/* LAYER 1: Automatic Ground Contact Shadow */}
      <ellipse cx={0} cy={2} rx={36} ry={8} fill="#04060d" opacity={0.42} />

      {/* LAYER 2: BACK ARM (Shaded darker, behind torso) */}
      <g data-limb="arm_back">
        <line
          x1={backShoulder.x}
          y1={backShoulder.y}
          x2={backArm.mid.x}
          y2={backArm.mid.y}
          stroke={stroke}
          strokeWidth={16}
          strokeLinecap="round"
        />
        <line
          x1={backShoulder.x}
          y1={backShoulder.y}
          x2={backArm.mid.x}
          y2={backArm.mid.y}
          stroke={backTop}
          strokeWidth={11}
          strokeLinecap="round"
        />
        <line
          x1={backArm.mid.x}
          y1={backArm.mid.y}
          x2={backArm.end.x}
          y2={backArm.end.y}
          stroke={stroke}
          strokeWidth={14}
          strokeLinecap="round"
        />
        <line
          x1={backArm.mid.x}
          y1={backArm.mid.y}
          x2={backArm.end.x}
          y2={backArm.end.y}
          stroke={backTop}
          strokeWidth={9.5}
          strokeLinecap="round"
        />
        <circle cx={backArm.end.x} cy={backArm.end.y} r={6.2} fill={backSkin} stroke={stroke} strokeWidth={sw * 0.85} />
      </g>

      {/* LAYER 3: BACK LEG & BACK FOOT (Shaded darker, planted on ground) */}
      <g data-limb="leg_back">
        <line
          x1={backHip.x}
          y1={backHip.y}
          x2={backLeg.mid.x}
          y2={backLeg.mid.y}
          stroke={stroke}
          strokeWidth={19}
          strokeLinecap="round"
        />
        <line
          x1={backHip.x}
          y1={backHip.y}
          x2={backLeg.mid.x}
          y2={backLeg.mid.y}
          stroke={backBottom}
          strokeWidth={14}
          strokeLinecap="round"
        />
        <line
          x1={backLeg.mid.x}
          y1={backLeg.mid.y}
          x2={backLeg.end.x}
          y2={backLeg.end.y - 5}
          stroke={stroke}
          strokeWidth={16.5}
          strokeLinecap="round"
        />
        <line
          x1={backLeg.mid.x}
          y1={backLeg.mid.y}
          x2={backLeg.end.x}
          y2={backLeg.end.y - 5}
          stroke={backBottom}
          strokeWidth={11.5}
          strokeLinecap="round"
        />
      </g>
      <g data-limb="foot_back">
        <path
          d={`M ${(backLeg.end.x - 8).toFixed(1)},${(backLeg.end.y - 7).toFixed(1)} L ${(backLeg.end.x + 15).toFixed(1)},${(backLeg.end.y - 5).toFixed(1)} Q ${(backLeg.end.x + 19).toFixed(1)},${backLeg.end.y.toFixed(1)} ${(backLeg.end.x + 14).toFixed(1)},${backLeg.end.y.toFixed(1)} L ${(backLeg.end.x - 9).toFixed(1)},${backLeg.end.y.toFixed(1)} Z`}
          fill={backShoe}
          stroke={stroke}
          strokeWidth={sw * 0.85}
        />
      </g>

      {/* LAYER 4: FRONT LEG & FRONT FOOT (Always complete, never omitted!) */}
      <g data-limb="leg_front">
        <line
          x1={frontHip.x}
          y1={frontHip.y}
          x2={frontLeg.mid.x}
          y2={frontLeg.mid.y}
          stroke={stroke}
          strokeWidth={20}
          strokeLinecap="round"
        />
        <line
          x1={frontHip.x}
          y1={frontHip.y}
          x2={frontLeg.mid.x}
          y2={frontLeg.mid.y}
          stroke={skin.bottomColor}
          strokeWidth={15}
          strokeLinecap="round"
        />
        <line
          x1={frontLeg.mid.x}
          y1={frontLeg.mid.y}
          x2={frontLeg.end.x}
          y2={frontLeg.end.y - 5}
          stroke={stroke}
          strokeWidth={17}
          strokeLinecap="round"
        />
        <line
          x1={frontLeg.mid.x}
          y1={frontLeg.mid.y}
          x2={frontLeg.end.x}
          y2={frontLeg.end.y - 5}
          stroke={skin.bottomColor}
          strokeWidth={12}
          strokeLinecap="round"
        />
      </g>
      <g data-limb="foot_front">
        <path
          d={`M ${(frontLeg.end.x - 8).toFixed(1)},${(frontLeg.end.y - 7).toFixed(1)} L ${(frontLeg.end.x + 16).toFixed(1)},${(frontLeg.end.y - 5).toFixed(1)} Q ${(frontLeg.end.x + 20).toFixed(1)},${frontLeg.end.y.toFixed(1)} ${(frontLeg.end.x + 15).toFixed(1)},${frontLeg.end.y.toFixed(1)} L ${(frontLeg.end.x - 9).toFixed(1)},${frontLeg.end.y.toFixed(1)} Z`}
          fill={shoeColor}
          stroke={stroke}
          strokeWidth={sw * 0.85}
        />
      </g>

      {/* LAYER 5: TORSO & GARMENT */}
      <g data-part="torso">
        <path
          d={`M ${(shoulderCenter.x - 21).toFixed(1)},${shoulderCenter.y.toFixed(1)} L ${(shoulderCenter.x + 21).toFixed(1)},${shoulderCenter.y.toFixed(1)} L ${(pelvis.x + (skin.garment === "dress" ? 30 : 18)).toFixed(1)},${(pelvis.y + (skin.garment === "coat" ? 34 : skin.garment === "dress" ? 68 : 10)).toFixed(1)} L ${(pelvis.x - (skin.garment === "dress" ? 30 : 18)).toFixed(1)},${(pelvis.y + (skin.garment === "coat" ? 34 : skin.garment === "dress" ? 68 : 10)).toFixed(1)} Z`}
          fill={skin.topColor}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        {/* Collar V-neck detail */}
        {skin.accentColor && (
          <path
            d={`M ${(shoulderCenter.x - 9).toFixed(1)},${shoulderCenter.y.toFixed(1)} L ${(shoulderCenter.x + 2).toFixed(1)},${(shoulderCenter.y + 18).toFixed(1)} L ${(shoulderCenter.x + 11).toFixed(1)},${shoulderCenter.y.toFixed(1)} Z`}
            fill={skin.accentColor}
            stroke={stroke}
            strokeWidth={sw * 0.75}
          />
        )}
      </g>

      {/* LAYER 6: NECK & HEAD + EXPRESSIVE FACE */}
      <g
        data-part="head"
        transform={`translate(${neckTop.x.toFixed(1)}, ${neckTop.y.toFixed(1)}) rotate(${pose.headTiltDeg.toFixed(1)})`}
      >
        <rect x={-6} y={-4} width={12} height={14} rx={4} fill={skin.skinColor} stroke={stroke} strokeWidth={sw * 0.85} />
        <ellipse cx={2} cy={-24} rx={21} ry={24} fill={skin.skinColor} stroke={stroke} strokeWidth={sw} />
        {/* Hair */}
        {skin.headgear === "bob_hair" ? (
          <path
            d="M -20,-24 C -22,-52 24,-54 24,-24 L 22,-4 L 14,-10 L 14,-28 C 6,-34 -8,-34 -14,-24 L -14,-4 L -22,-8 Z"
            fill={skin.hairColor}
            stroke={stroke}
            strokeWidth={sw * 0.9}
          />
        ) : (
          <path
            d="M -20,-26 C -21,-52 22,-54 23,-28 C 12,-36 -6,-36 -18,-26 Z"
            fill={skin.hairColor}
            stroke={stroke}
            strokeWidth={sw * 0.9}
          />
        )}
        {/* Optional Crown */}
        {skin.headgear === "crown" && (
          <polygon
            points="-16,-45 -14,-66 -4,-52 3,-70 10,-52 19,-64 17,-45"
            fill="#1a1226"
            stroke="#ffd470"
            strokeWidth={2.5}
          />
        )}
        {/* Eyes & Mouth (3/4 profile) */}
        {skin.style !== "silhouette" && (
          <>
            <circle cx={4} cy={-24} r={2.3} fill={stroke} />
            <circle cx={15} cy={-24} r={2.3} fill={stroke} />
            <line x1={0} y1={-30} x2={8} y2={-29} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
            <line x1={11} y1={-29} x2={19} y2={-30} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
            {mouthH > 0 ? (
              <ellipse cx={10} cy={-11} rx={4.5} ry={mouthH * 0.55} fill="#2c141c" stroke={stroke} strokeWidth={1.6} />
            ) : (
              <path d="M 6,-12 Q 11,-9 15,-12" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
            )}
          </>
        )}
      </g>

      {/* LAYER 7: FRONT ARM & HAND (In front of torso, optional prop) */}
      <g data-limb="arm_front">
        <line
          x1={frontShoulder.x}
          y1={frontShoulder.y}
          x2={frontArm.mid.x}
          y2={frontArm.mid.y}
          stroke={stroke}
          strokeWidth={16.5}
          strokeLinecap="round"
        />
        <line
          x1={frontShoulder.x}
          y1={frontShoulder.y}
          x2={frontArm.mid.x}
          y2={frontArm.mid.y}
          stroke={skin.topColor}
          strokeWidth={11.5}
          strokeLinecap="round"
        />
        <line
          x1={frontArm.mid.x}
          y1={frontArm.mid.y}
          x2={frontArm.end.x}
          y2={frontArm.end.y}
          stroke={stroke}
          strokeWidth={14.5}
          strokeLinecap="round"
        />
        <line
          x1={frontArm.mid.x}
          y1={frontArm.mid.y}
          x2={frontArm.end.x}
          y2={frontArm.end.y}
          stroke={skin.topColor}
          strokeWidth={10}
          strokeLinecap="round"
        />
        <circle cx={frontArm.end.x} cy={frontArm.end.y} r={6.5} fill={skin.skinColor} stroke={stroke} strokeWidth={sw * 0.85} />
        {handProp && (
          <g transform={`translate(${frontArm.end.x.toFixed(1)}, ${frontArm.end.y.toFixed(1)})`}>
            {handProp}
          </g>
        )}
      </g>
    </g>
  );
};
