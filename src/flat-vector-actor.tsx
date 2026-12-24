import React from "react";
import {
  evaluateFlatVectorPose,
  type FlatActorBuild,
  type FlatActorOutfit,
  type FlatActorView,
  type FlatActorAction,
  type FlatVectorPoseState,
} from "./flat-vector-pose";

export {
  evaluateFlatVectorPose,
  type FlatActorBuild,
  type FlatActorOutfit,
  type FlatActorView,
  type FlatActorAction,
  type FlatVectorPoseState,
};

export interface FlatActorColors {
  skin: string;
  skinShadow?: string;
  top: string;
  topShadow?: string;
  bottom: string;
  bottomShadow?: string;
  accent: string;
  accentShadow?: string;
  shoe: string;
  shoeShadow?: string;
  hair?: string;
  hairHighlight?: string;
}

export interface FlatHeadSlot {
  /** Transparent SVG URL for front view (generated via gen-flat-svg --kind head --view front) */
  frontUrl?: string;
  /** Transparent SVG URL for side view (generated via gen-flat-svg --kind head --view side) */
  sideUrl?: string;
  /** Optional 3/4 view SVG URL */
  threeQuarterUrl?: string;
  /** Optional back view SVG URL */
  backUrl?: string;
  /** Uniform scale multiplier for the SVG head (default 1.0) */
  scale?: number;
  /** Vertical alignment tweak in local head px (default -10) */
  offsetY?: number;
}

export interface FlatHandPropSlot {
  /** Transparent SVG URL for a held prop (generated via gen-flat-svg --kind prop) */
  url: string;
  /** Which hand holds the prop (default "right") */
  hand?: "left" | "right";
  /** Uniform scale multiplier (default 1.0) */
  scale?: number;
  /** Local offset from wrist pivot in px */
  offsetX?: number;
  offsetY?: number;
}

export interface FlatActorSpec {
  id: string;
  build?: FlatActorBuild;
  outfit: FlatActorOutfit;
  colors: FlatActorColors;
  hasCape?: boolean;
  hasCollar?: boolean;
  hasPuffSleeves?: boolean;
  hasRibbonBow?: boolean;
  /** Plug any AI-generated transparent flat-vector SVG head onto the Head bone */
  headSlot?: FlatHeadSlot;
  /** Plug any AI-generated transparent flat-vector SVG prop onto the Hand bone */
  handPropSlot?: FlatHandPropSlot;
}

export interface FlatVectorActorProps {
  spec: FlatActorSpec;
  x: number;
  y: number;
  scale?: number;
  view?: FlatActorView;
  facing?: 1 | -1;
  action?: FlatActorAction;
  frame: number;
  fps?: number;
  /** Optional 0..1 speech envelope for real lip-sync */
  speechLevel?: number;
}

/**
 * `<FlatVectorActor>` — Universal Multi-Genre Minimalist Flat-Vector 2D Rig (v15).
 *
 * Features:
 *  - 4 distinct, anatomically verified 2D views (`front`, `three_quarter`, `side`, `back`)
 *    with strict bilateral symmetry in front/back, true near/far Z-order in 3/4, and
 *    forward-only elbow lock in side view.
 *  - 6 built-in actions (`idle`, `walk`, `run`, `wave`, `talk`, `bow`) + lip-sync & blink.
 *  - Drop-in AI SVG Slots (`headSlot`, `handPropSlot`) compatible with `gen-flat-svg`.
 */
export const FlatVectorActor: React.FC<FlatVectorActorProps> = ({
  spec,
  x,
  y,
  scale = 1.0,
  view = "front",
  facing = 1,
  action = "idle",
  frame,
  fps = 24,
  speechLevel,
}) => {
  const t = frame / Math.max(1, fps);
  const pose = evaluateFlatVectorPose(view, action, t, speechLevel);

  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const isBack = view === "back";
  const isFrontOrBack = view === "front" || isBack;
  const wMul = spec.build === "stocky" ? 1.22 : spec.build === "slim" ? 0.94 : 1.0;

  const c = spec.colors;
  const skinShadow = c.skinShadow ?? c.skin;
  const topShadow = c.topShadow ?? c.top;
  const bottomShadow = c.bottomShadow ?? c.bottom;
  const accentShadow = c.accentShadow ?? c.accent;
  const shoeShadow = c.shoeShadow ?? c.shoe;
  const hairCol = c.hair ?? "#192136";
  const hairHi = c.hairHighlight ?? "#354873";

  const headImgUrl = isSide
    ? spec.headSlot?.sideUrl ?? spec.headSlot?.frontUrl
    : isThreeQ
    ? spec.headSlot?.threeQuarterUrl ?? spec.headSlot?.frontUrl
    : isBack
    ? spec.headSlot?.backUrl
    : spec.headSlot?.frontUrl;
  const headSlotScale = spec.headSlot?.scale ?? 1.0;
  const headSlotOffsetY = spec.headSlot?.offsetY ?? -10;

  const propSlot = spec.handPropSlot;
  const isRightProp = Boolean(propSlot && (propSlot.hand ?? "right") === "right");
  const isLeftProp = Boolean(propSlot && propSlot.hand === "left");

  const isGown = spec.outfit === "bell_gown" || spec.outfit === "robe";
  const legFill = isGown ? c.skin : c.bottom;
  const legShadow = isGown ? skinShadow : bottomShadow;
  const armSleeveFill = spec.outfit === "jumpsuit" || spec.outfit === "tunic" ? c.top : c.skin;
  const armSleeveShadow = spec.outfit === "jumpsuit" || spec.outfit === "tunic" ? topShadow : skinShadow;

  const bodiceL = (isSide ? -20 : isThreeQ ? -28 : -30) * wMul;
  const bodiceR = (isSide ? 22 : isThreeQ ? 23 : 30) * wMul;
  const waistL = (isSide ? -15 : isThreeQ ? -22 : -23) * wMul;
  const waistR = (isSide ? 17 : isThreeQ ? 18 : 23) * wMul;

  const shoePath = isSide
    ? "M -8,-3 L 20,-3 A 8.5,8.5 0 0,1 20,16 L -10,16 Z"
    : isThreeQ
    ? "M -10,-2 L 16,-2 A 8.5,8 0 0,1 16,16 L -10,16 Z"
    : "M -12,-1 A 12,8.5 0 0,1 12,-1 L 12,16 L -12,16 Z";

  const renderLeg = (
    hipX: number,
    liftY: number,
    thighDeg: number,
    kneeDeg: number,
    ankleDeg: number,
    thighScaleY: number,
    shinScaleY: number,
    isDarker: boolean
  ) => {
    const fillCol = isDarker ? legShadow : legFill;
    const shoeCol = isDarker ? shoeShadow : c.shoe;
    const wTop = 8.2 * wMul;
    const wKnee = 6.6 * wMul;
    const wAnkle = 5.4 * wMul;
    return (
      <g
        transform={`translate(${hipX.toFixed(1)}, ${(-104 + liftY).toFixed(1)}) rotate(${thighDeg.toFixed(1)}) scale(1, ${thighScaleY.toFixed(2)})`}
      >
        <path
          d={`M ${-wTop},0 A ${wTop},${wTop} 0 0,1 ${wTop},0 L ${wKnee},46 A ${wKnee},${wKnee} 0 0,1 ${-wKnee},46 Z`}
          fill={fillCol}
        />
        <g transform={`translate(0, 46) rotate(${kneeDeg.toFixed(1)}) scale(1, ${shinScaleY.toFixed(2)})`}>
          <circle cx="0" cy="0" r={wKnee} fill={fillCol} />
          <path
            d={`M ${-wKnee},0 L ${-wAnkle},42 A ${wAnkle},${wAnkle} 0 0,0 ${wAnkle},42 L ${wKnee},0 Z`}
            fill={fillCol}
          />
          <g transform={`translate(0, 42) rotate(${ankleDeg.toFixed(1)})`}>
            <path d={shoePath} fill={shoeCol} />
          </g>
        </g>
      </g>
    );
  };

  const leftLegEl = renderLeg(
    isSide ? 1 : isThreeQ ? -13 * wMul : -16 * wMul,
    pose.lLegLiftY,
    pose.lLegDeg,
    pose.lKneeDeg,
    pose.lAnkleDeg,
    pose.lThighScaleY,
    pose.lShinScaleY,
    pose.leftLegLayer === "back"
  );
  const rightLegEl = renderLeg(
    isSide ? -1 : isThreeQ ? 13 * wMul : 16 * wMul,
    pose.rLegLiftY,
    pose.rLegDeg,
    pose.rKneeDeg,
    pose.rAnkleDeg,
    pose.rThighScaleY,
    pose.rShinScaleY,
    pose.rightLegLayer === "back"
  );

  const renderArm = (
    sideSign: -1 | 1,
    shoulderX: number,
    armDeg: number,
    forearmDeg: number,
    scaleY: number,
    isDarkerBack: boolean,
    hasProp: boolean
  ) => {
    const sleeveFill = isDarkerBack ? topShadow : c.top;
    const stripeCol = isDarkerBack ? accentShadow : c.accent;
    const upperFill = isDarkerBack ? armSleeveShadow : armSleeveFill;
    const skinFill = isDarkerBack ? skinShadow : c.skin;
    return (
      <g
        transform={`translate(${shoulderX.toFixed(1)}, -46) rotate(${armDeg.toFixed(1)}) scale(1, ${scaleY.toFixed(2)})`}
      >
        {spec.hasPuffSleeves && (
          <>
            <ellipse cx="0" cy="8" rx="16.5" ry="18.5" fill={sleeveFill} />
            <path
              d={`M ${-5 * sideSign},2 Q ${-9 * sideSign},10 ${-5 * sideSign},18`}
              fill="none"
              stroke={stripeCol}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d={`M ${5 * sideSign},2 Q ${1 * sideSign},10 ${4 * sideSign},18`}
              fill="none"
              stroke={stripeCol}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          </>
        )}
        <path
          d={
            spec.hasPuffSleeves
              ? "M -6.5,18 L -5.5,48 A 5.5,5.5 0 0,0 5.5,48 L 6.5,18 Z"
              : "M -7,0 A 7,7 0 0,1 7,0 L 5.5,48 A 5.5,5.5 0 0,1 -5.5,48 Z"
          }
          fill={upperFill}
        />
        <g transform={`translate(0, 48) rotate(${forearmDeg.toFixed(1)})`}>
          <path d="M -5.5,0 L -4.8,35 A 4.8,4.8 0 0,0 4.8,35 L 5.5,0 Z" fill={upperFill} />
          <ellipse cx="0" cy="39" rx="7.5" ry="8.5" fill={skinFill} />
          {hasProp && propSlot && (
            <g
              transform={`translate(${propSlot.offsetX ?? 0}, ${propSlot.offsetY ?? 42}) rotate(${(
                -armDeg -
                forearmDeg -
                pose.torsoLean
              ).toFixed(1)})`}
            >
              <image
                href={propSlot.url}
                x={-44 * (propSlot.scale ?? 1.0)}
                y={-12 * (propSlot.scale ?? 1.0)}
                width={88 * (propSlot.scale ?? 1.0)}
                height={88 * (propSlot.scale ?? 1.0)}
                preserveAspectRatio="xMidYMid meet"
              />
            </g>
          )}
        </g>
      </g>
    );
  };

  const leftArmEl = renderArm(
    -1,
    isSide ? -3 : isThreeQ ? -29 * wMul : bodiceL - 3,
    pose.lArmDeg,
    pose.lForearmDeg,
    pose.lArmScaleY,
    isSide,
    isLeftProp
  );
  const rightArmEl = renderArm(
    1,
    isSide ? 4 : isThreeQ ? 24 * wMul : bodiceR + 3,
    pose.rArmDeg,
    pose.rForearmDeg,
    pose.rArmScaleY,
    isThreeQ,
    isRightProp
  );

  const renderCape = () => {
    if (!spec.hasCape) return null;
    return (
      <g transform={`translate(0, ${isBack ? -184 : -186}) rotate(${pose.capeAngle.toFixed(1)})`}>
        {isBack ? (
          <>
            <path
              d={`M ${-30 * wMul},0 C ${-52 * wMul},48 ${-68 * wMul},104 ${-66 * wMul},144 Q 0,154 ${66 * wMul},144 C ${68 * wMul},104 ${52 * wMul},48 ${30 * wMul},0 Z`}
              fill={c.accent}
            />
            <path
              d={`M ${-30 * wMul},0 C ${-44 * wMul},48 ${-54 * wMul},104 ${-52 * wMul},146 L ${-66 * wMul},144 C ${-68 * wMul},104 ${-52 * wMul},48 ${-30 * wMul},0 Z M ${30 * wMul},0 C ${44 * wMul},48 ${54 * wMul},104 ${52 * wMul},146 L ${66 * wMul},144 C ${68 * wMul},104 ${52 * wMul},48 ${30 * wMul},0 Z`}
              fill={accentShadow}
              opacity="0.65"
            />
            {spec.hasRibbonBow && (
              <>
                <path d="M -8,44 L -24,96 L -12,92 L -2,48 Z M 8,44 L 24,96 L 12,92 L 2,48 Z" fill={c.accent} />
                <ellipse cx="-14" cy="46" rx="13" ry="8" fill={c.accent} />
                <ellipse cx="14" cy="46" rx="13" ry="8" fill={c.accent} />
                <circle cx="0" cy="46" r="6" fill="#ff5c72" />
              </>
            )}
          </>
        ) : isSide ? (
          <>
            <path d="M -12,2 C -50,44 -74,108 -70,152 L -14,148 C -6,104 -4,48 4,2 Z" fill={c.accent} />
            <path d="M -12,2 C -50,44 -74,108 -70,152 L -44,150 C -48,106 -30,48 -6,2 Z" fill={accentShadow} />
          </>
        ) : isThreeQ ? (
          <>
            <path
              d={`M ${-28 * wMul},0 C ${-60 * wMul},50 ${-76 * wMul},110 ${-72 * wMul},152 L ${50 * wMul},152 C ${54 * wMul},110 ${40 * wMul},50 ${22 * wMul},0 Z`}
              fill={c.accent}
            />
            <path
              d={`M ${-12 * wMul},0 L ${-28 * wMul},0 C ${-60 * wMul},50 ${-76 * wMul},110 ${-72 * wMul},152 L ${-24 * wMul},152 Z`}
              fill={accentShadow}
            />
          </>
        ) : (
          <>
            <path
              d={`M ${-34 * wMul},0 C ${-58 * wMul},50 ${-74 * wMul},110 ${-70 * wMul},152 L ${70 * wMul},152 C ${74 * wMul},110 ${58 * wMul},50 ${34 * wMul},0 Z`}
              fill={c.accent}
            />
            <path
              d={`M ${-34 * wMul},0 C ${-48 * wMul},50 ${-58 * wMul},110 ${-56 * wMul},152 L ${-70 * wMul},152 C ${-74 * wMul},110 ${-58 * wMul},50 ${-34 * wMul},0 Z M ${34 * wMul},0 C ${48 * wMul},50 ${58 * wMul},110 ${56 * wMul},152 L ${70 * wMul},152 C ${74 * wMul},110 ${58 * wMul},50 ${34 * wMul},0 Z`}
              fill={accentShadow}
            />
          </>
        )}
      </g>
    );
  };

  const fx = isThreeQ ? 7 : 0;

  return (
    <g
      data-actor={`flat_vector_${spec.id}`}
      data-view={view}
      data-action={action}
      transform={`translate(${x}, ${y}) scale(${facing * scale}, ${scale})`}
    >
      <ellipse cx="0" cy="0" rx={isSide ? 54 : 64 * wMul} ry="11" fill="#0b1d2e" opacity="0.52" />

      <g transform={`translate(0, ${pose.bobY.toFixed(2)})`}>
        {!isBack && renderCape()}

        {/* Back/Far Leg (always behind torso/pelvis) */}
        {pose.leftLegLayer === "back" && leftLegEl}
        {pose.rightLegLayer === "back" && rightLegEl}
        {/* For gowns, both legs stay behind the skirt */}
        {isGown && pose.leftLegLayer === "front" && leftLegEl}
        {isGown && pose.rightLegLayer === "front" && rightLegEl}

        {/* Torso + Outfit + Anatomically Ordered Arms & Near Leg */}
        <g transform={`translate(0, -135) rotate(${pose.torsoLean.toFixed(1)})`}>
          {pose.leftArmLayer === "back" && leftArmEl}
          {pose.rightArmLayer === "back" && rightArmEl}

          {isGown ? (
            <g transform={`scale(${pose.skirtScaleX.toFixed(3)}, 1) skewX(${pose.skirtSkewX.toFixed(1)})`}>
              {isSide ? (
                <>
                  <path d={`M ${waistL},0 L ${waistR},0 C 44,36 56,80 54,108 Q 2,118 -50,108 C -48,76 -36,36 ${waistL},0 Z`} fill={c.bottom} />
                  <path d={`M ${waistL},0 L -4,0 C -18,38 -26,78 -24,111 L -50,108 C -48,76 -36,36 ${waistL},0 Z`} fill={bottomShadow} />
                </>
              ) : isThreeQ ? (
                <>
                  <path d={`M ${waistL},0 L ${waistR},0 C ${54 * wMul},38 ${68 * wMul},82 ${66 * wMul},108 Q 4,120 ${-64 * wMul},108 C ${-64 * wMul},82 ${-48 * wMul},38 ${waistL},0 Z`} fill={c.bottom} />
                  <path d={`M ${waistL},0 L -8,0 C ${-26 * wMul},38 ${-38 * wMul},80 ${-36 * wMul},113 L ${-64 * wMul},108 C ${-64 * wMul},82 ${-48 * wMul},38 ${waistL},0 Z`} fill={bottomShadow} />
                </>
              ) : (
                <>
                  <path d={`M ${-23 * wMul},0 L ${23 * wMul},0 C ${56 * wMul},38 ${72 * wMul},82 ${72 * wMul},108 Q 0,120 ${-72 * wMul},108 C ${-72 * wMul},82 ${-56 * wMul},38 ${-23 * wMul},0 Z`} fill={c.bottom} />
                  <path d={`M ${-23 * wMul},0 L ${-13 * wMul},0 C ${-34 * wMul},38 ${-48 * wMul},80 ${-48 * wMul},113 L ${-72 * wMul},108 C ${-72 * wMul},82 ${-56 * wMul},38 ${-23 * wMul},0 Z M ${23 * wMul},0 L ${13 * wMul},0 C ${34 * wMul},38 ${48 * wMul},80 ${48 * wMul},113 L ${72 * wMul},108 C ${72 * wMul},82 ${56 * wMul},38 ${23 * wMul},0 Z`} fill={bottomShadow} />
                </>
              )}
            </g>
          ) : (
            <>
              <rect x={waistL - 2} y="-4" width={waistR - waistL + 4} height="34" rx="13" fill={c.bottom} />
              {/* For trousered characters, near leg renders cleanly in front of pelvis & far leg */}
              <g transform={`rotate(${(-pose.torsoLean).toFixed(1)}) translate(0, 135)`}>
                {pose.leftLegLayer === "front" && leftLegEl}
                {pose.rightLegLayer === "front" && rightLegEl}
              </g>
            </>
          )}

          <rect x={waistL - 1} y="-5" width={waistR - waistL + 2} height="9" rx="4.5" fill={c.accent} />

          {/* View-Specific Bodice */}
          {isSide ? (
            <>
              <path d="M -20,-54 C -24,-34 -20,-16 -15,0 L 17,0 C 24,-18 26,-36 20,-54 Z" fill={c.top} />
              <path d="M -20,-54 C -24,-34 -20,-16 -15,0 L -4,0 C -8,-18 -10,-36 -8,-54 Z" fill={topShadow} />
            </>
          ) : isThreeQ ? (
            <>
              <path d={`M ${bodiceL},-54 L ${bodiceR},-54 L ${waistR},0 L ${waistL},0 Z`} fill={c.top} />
              <path d={`M ${bodiceL},-54 L -8,-54 L -8,0 L ${waistL},0 Z`} fill={topShadow} />
            </>
          ) : (
            <>
              <path d={`M ${bodiceL},-54 L ${bodiceR},-54 L ${waistR},0 L ${waistL},0 Z`} fill={c.top} />
              <path d={`M ${bodiceL},-54 L ${bodiceL * 0.6},-54 L ${waistL * 0.65},0 L ${waistL},0 Z M ${bodiceR},-54 L ${bodiceR * 0.6},-54 L ${waistR * 0.65},0 L ${waistR},0 Z`} fill={topShadow} />
            </>
          )}

          {spec.outfit === "jumpsuit" && (
            <rect x={isSide ? -14 : -18 * wMul} y="-36" width={isSide ? 28 : 36 * wMul} height="9" rx="4.5" fill={c.accent} />
          )}

          {spec.hasCollar && (
            <path
              d={
                isBack
                  ? "M -28,-54 Q 0,-68 28,-54 Q 0,-48 -28,-54 Z"
                  : isSide
                  ? "M -22,-54 L -30,-70 L -4,-54 Z"
                  : isThreeQ
                  ? "M -28,-54 L -36,-72 L -6,-54 Z M 23,-54 L 27,-66 L 9,-54 Z"
                  : `M ${bodiceL - 2},-54 L ${bodiceL - 8},-72 L -10,-54 Z M ${bodiceR + 2},-54 L ${bodiceR + 8},-72 L 10,-54 Z`
              }
              fill="#fff9ec"
            />
          )}

          <rect x="-8" y="-72" width="16" height="22" rx="7" fill={skinShadow} />

          {pose.leftArmLayer === "front" && leftArmEl}
          {pose.rightArmLayer === "front" && rightArmEl}

          {isBack && <g transform="translate(0, 135)">{renderCape()}</g>}

          {/* Head Bone */}
          <g transform={`translate(0, -104) rotate(${pose.headTilt.toFixed(1)})`}>
            {headImgUrl ? (
              <image
                href={headImgUrl}
                x={-68 * headSlotScale}
                y={(-68 + headSlotOffsetY) * headSlotScale}
                width={136 * headSlotScale}
                height={136 * headSlotScale}
                preserveAspectRatio="xMidYMid meet"
              />
            ) : isBack ? (
              <g>
                <path d="M -54,-6 C -56,-52 -24,-68 0,-68 C 24,-68 56,-52 54,-6 C 56,22 40,38 22,36 L -22,36 C -40,38 -56,22 -54,-6 Z" fill={hairCol} />
                <path d="M 0,-68 C 24,-68 56,-52 54,-6 C 56,22 40,38 22,36 L 0,36 Z" fill="#121829" opacity="0.55" />
                <path d="M -30,-44 Q 0,-56 30,-44 Q 0,-46 -30,-44 Z" fill={hairHi} opacity="0.72" />
                {spec.hasRibbonBow && (
                  <>
                    <path d="M -46,-32 Q 0,-50 46,-32 L 44,-22 Q 0,-38 -44,-22 Z" fill={c.accent} />
                    <g transform="translate(0, -40)">
                      <path d="M 0,0 L -24,-12 C -28,-2 -24,8 -16,10 L 0,2 Z" fill={c.accent} />
                      <path d="M 0,0 L 24,-12 C 28,-2 24,8 16,10 L 0,2 Z" fill={accentShadow} />
                      <circle cx="0" cy="1" r="6.5" fill="#ff5468" />
                    </g>
                  </>
                )}
              </g>
            ) : isSide ? (
              <g>
                <path d="M -42,-4 C -48,-46 -12,-64 26,-52 C 44,-44 46,-18 36,10 C 28,28 -18,38 -36,24 C -46,16 -46,8 -42,-4 Z" fill={hairCol} />
                <path d="M -26,-46 Q 2,-56 24,-44 Q 0,-47 -26,-46 Z" fill={hairHi} opacity="0.7" />
                <path d="M -18,-36 C 14,-40 38,-22 36,4 C 34,26 14,38 -8,36 C -26,34 -32,14 -30,-8 C -28,-24 -24,-34 -18,-36 Z" fill={c.skin} />
                <path d="M -36,-22 C -26,-56 20,-62 40,-34 C 24,-38 8,-34 -4,-20 C -14,-10 -24,-6 -36,-22 Z" fill={hairCol} />
                {spec.hasRibbonBow && (
                  <>
                    <path d="M -34,-36 Q 2,-56 36,-36 Q 34,-46 2,-60 Q -32,-46 -34,-36 Z" fill={c.accent} />
                    <g transform="translate(2, -55)">
                      <path d="M 0,0 L -22,-11 C -26,-2 -22,7 -14,9 L 0,2 Z" fill={c.accent} />
                      <path d="M 0,0 L 20,-11 C 24,-2 20,7 12,9 L 0,2 Z" fill={accentShadow} />
                      <circle cx="0" cy="1" r="6" fill="#ff5468" />
                    </g>
                  </>
                )}
                {pose.blink ? (
                  <path d="M 14,-2 Q 21,2 27,-2" fill="none" stroke="#1b2033" strokeWidth="2.8" strokeLinecap="round" />
                ) : (
                  <>
                    <ellipse cx="21" cy="-2" rx="4.5" ry="6.2" fill="#1b2033" />
                    <circle cx="22.8" cy="-4.2" r="1.8" fill="#ffffff" />
                  </>
                )}
                <path d="M 14,-13 Q 21,-17 28,-13" fill="none" stroke="#1b2033" strokeWidth="2.2" strokeLinecap="round" />
                <ellipse cx="14" cy="10" rx="7" ry="4" fill="#f79bb0" opacity="0.55" />
                {pose.mouthOpen > 0.2 ? (
                  <ellipse cx="28" cy="18" rx="5.2" ry={3 + pose.mouthOpen * 5} fill="#c93b52" />
                ) : (
                  <path d="M 24,18 Q 30,22 34,17" fill="none" stroke="#c94b5e" strokeWidth="2.6" strokeLinecap="round" />
                )}
              </g>
            ) : (
              <g>
                <path
                  d={
                    isThreeQ
                      ? "M -54,-2 C -56,-50 -20,-66 4,-66 C 24,-66 46,-48 44,-6 C 45,16 36,30 22,32 L -26,34 C -44,36 -56,22 -54,-2 Z"
                      : "M -52,-4 C -54,-50 -24,-66 0,-66 C 24,-66 54,-50 52,-4 C 54,22 40,36 22,34 L -22,34 C -40,36 -54,22 -52,-4 Z"
                  }
                  fill={hairCol}
                />
                <path d="M -28,-46 Q 0,-56 26,-44 Q 0,-48 -28,-46 Z" fill={hairHi} opacity="0.7" />
                <path
                  d={
                    isThreeQ
                      ? "M -34,-14 C -34,-40 -14,-48 4,-48 C 24,-48 39,-36 39,-12 C 39,16 24,38 4,38 C -16,38 -34,16 -34,-14 Z"
                      : "M -38,-14 C -38,-40 -20,-48 0,-48 C 20,-48 38,-40 38,-14 C 38,16 20,38 0,38 C -20,38 -38,16 -38,-14 Z"
                  }
                  fill={c.skin}
                />
                <path
                  d={
                    isThreeQ
                      ? "M -44,-14 C -44,-54 -12,-64 4,-64 C 22,-64 42,-52 42,-18 C 30,-32 18,-36 8,-26 C -4,-36 -24,-30 -44,-14 Z"
                      : "M -42,-16 C -42,-54 -14,-64 0,-64 C 14,-64 42,-54 42,-16 C 26,-32 10,-36 0,-26 C -10,-36 -26,-32 -42,-16 Z"
                  }
                  fill={hairCol}
                />
                {spec.hasRibbonBow && (
                  <>
                    <path d="M -38,-36 Q 0,-58 38,-36 Q 36,-46 0,-62 Q -36,-46 -38,-36 Z" fill={c.accent} />
                    <g transform={`translate(${isThreeQ ? 6 : 0}, -56)`}>
                      <path d="M 0,0 L -24,-12 C -28,-2 -24,8 -16,10 L 0,2 Z" fill={c.accent} />
                      <path
                        d={`M 0,0 L ${isThreeQ ? "19,-11 C 23,-2 19,7 12,9" : "24,-12 C 28,-2 24,8 16,10"} L 0,2 Z`}
                        fill={accentShadow}
                      />
                      <circle cx="0" cy="1" r="6.2" fill="#ff5468" />
                    </g>
                  </>
                )}
                {pose.blink ? (
                  <>
                    <path d={`M ${-18 + fx},-2 Q ${-12 + fx},3 ${-5 + fx},-2`} fill="none" stroke="#1b2033" strokeWidth="2.8" strokeLinecap="round" />
                    <path d={`M ${10 + fx * 0.72},-2 Q ${16 + fx * 0.72},3 ${22 + fx * 0.72},-2`} fill="none" stroke="#1b2033" strokeWidth="2.8" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    <ellipse cx={-12 + fx} cy="-2" rx={pose.nearEyeRx} ry="6.8" fill="#1b2033" />
                    <circle cx={-10.2 + fx} cy="-4.5" r="2.0" fill="#ffffff" />
                    <ellipse cx={16 + fx * 0.72} cy="-2" rx={pose.farEyeRx} ry="6.5" fill="#1b2033" />
                    <circle cx={17.4 + fx * 0.72} cy="-4.4" r="1.7" fill="#ffffff" />
                  </>
                )}
                <path d={`M ${-19 + fx},-14 Q ${-12 + fx},-19 ${-5 + fx},-14`} fill="none" stroke="#1b2033" strokeWidth="2.2" strokeLinecap="round" />
                <path d={`M ${10 + fx * 0.72},-14 Q ${16 + fx * 0.72},-19 ${22 + fx * 0.72},-14`} fill="none" stroke="#1b2033" strokeWidth="2.1" strokeLinecap="round" />
                <ellipse cx={-18 + fx} cy="10" rx="7.2" ry="4.0" fill="#f79bb0" opacity="0.52" />
                <ellipse cx={22 + fx * 0.65} cy="10" rx="5.5" ry="3.6" fill="#f79bb0" opacity="0.45" />
                {pose.mouthOpen > 0.2 ? (
                  <>
                    <ellipse cx={fx * 0.9} cy="18" rx={isThreeQ ? 7.0 : 8.0} ry={3.5 + pose.mouthOpen * 6.0} fill="#c93b52" />
                    <path d={`M ${-4 + fx * 0.9},21 Q ${fx * 0.9},24 ${4 + fx * 0.9},21`} fill="#ff8fa3" />
                  </>
                ) : (
                  <path d={`M ${-7 + fx * 0.9},17 Q ${fx * 0.9},24 ${8 + fx * 0.9},17`} fill="none" stroke="#c94b5e" strokeWidth="2.8" strokeLinecap="round" />
                )}
              </g>
            )}
          </g>
        </g>
      </g>
    </g>
  );
};
