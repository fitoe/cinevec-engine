import React from "react";

/**
 * @cinevec/engine v6.0 — Procedural Painterly Surface & Material Pattern Library
 *
 * Replaces flat solid-color walls, floors, and tapestries with crisp, resolution-independent
 * storybook vector textures (Cartoon Saloon / Studio Ghibli craft):
 *  - <WoodPlankPattern>: warm timber planks with subtle plank-tone variation & grain lines
 *  - <StoneMasonryPattern>: weathered medieval ashlar stone blocks with mortar & bevel highlights
 *  - <RoyalDamaskPattern>: subtle gold-thread royal tapestry / curtain motif
 */

export interface WoodPlankPatternProps {
  id: string;
  baseColor?: string;
  plankDark?: string;
  plankLight?: string;
  grainColor?: string;
  /** Plank orientation ("horizontal" for walls, "vertical" for doors/floors) */
  orientation?: "horizontal" | "vertical";
}

export const WoodPlankPattern: React.FC<WoodPlankPatternProps> = ({
  id,
  baseColor = "#4a2b19",
  plankDark = "#3b2112",
  plankLight = "#5a3620",
  grainColor = "#24130a",
  orientation = "horizontal",
}) => {
  const isHoriz = orientation === "horizontal";
  return (
    <pattern
      id={id}
      width={isHoriz ? 240 : 96}
      height={isHoriz ? 96 : 240}
      patternUnits="userSpaceOnUse"
    >
      <rect width={isHoriz ? 240 : 96} height={isHoriz ? 96 : 240} fill={baseColor} />
      {isHoriz ? (
        <>
          <rect x={0} y={0} width={240} height={32} fill={plankLight} opacity={0.35} />
          <rect x={0} y={32} width={240} height={32} fill={plankDark} opacity={0.42} />
          <rect x={0} y={64} width={240} height={32} fill={baseColor} />
          {/* Plank seam lines */}
          <line x1={0} y1={32} x2={240} y2={32} stroke={grainColor} strokeWidth={2.2} opacity={0.75} />
          <line x1={0} y1={64} x2={240} y2={64} stroke={grainColor} strokeWidth={2.2} opacity={0.75} />
          <line x1={0} y1={95} x2={240} y2={95} stroke={grainColor} strokeWidth={2.2} opacity={0.75} />
          {/* Staggered vertical joints */}
          <line x1={88} y1={0} x2={88} y2={32} stroke={grainColor} strokeWidth={1.8} opacity={0.65} />
          <line x1={182} y1={32} x2={182} y2={64} stroke={grainColor} strokeWidth={1.8} opacity={0.65} />
          <line x1={46} y1={64} x2={46} y2={96} stroke={grainColor} strokeWidth={1.8} opacity={0.65} />
          {/* Subtle hand-drawn wood grain waves */}
          <path d="M 8,14 Q 64,10 120,16 T 232,14" fill="none" stroke={grainColor} strokeWidth={1.1} opacity={0.28} />
          <path d="M 12,48 Q 92,44 168,52 T 236,46" fill="none" stroke={grainColor} strokeWidth={1.1} opacity={0.26} />
          <path d="M 6,80 Q 76,84 152,78 T 234,82" fill="none" stroke={grainColor} strokeWidth={1.1} opacity={0.28} />
          {/* Wood knot */}
          <ellipse cx={142} cy={18} rx={7} ry={3.2} fill="none" stroke={grainColor} strokeWidth={1.2} opacity={0.32} />
        </>
      ) : (
        <>
          <rect x={0} y={0} width={32} height={240} fill={plankLight} opacity={0.35} />
          <rect x={32} y={0} width={32} height={240} fill={plankDark} opacity={0.4} />
          <line x1={32} y1={0} x2={32} y2={240} stroke={grainColor} strokeWidth={2} opacity={0.7} />
          <line x1={64} y1={0} x2={64} y2={240} stroke={grainColor} strokeWidth={2} opacity={0.7} />
          <path d="M 16,10 Q 12,80 18,150 T 14,230" fill="none" stroke={grainColor} strokeWidth={1.1} opacity={0.28} />
          <path d="M 48,14 Q 52,96 46,170 T 50,234" fill="none" stroke={grainColor} strokeWidth={1.1} opacity={0.28} />
        </>
      )}
    </pattern>
  );
};

export interface StoneMasonryPatternProps {
  id: string;
  baseColor?: string;
  stoneLight?: string;
  stoneDark?: string;
  mortarColor?: string;
}

export const StoneMasonryPattern: React.FC<StoneMasonryPatternProps> = ({
  id,
  baseColor = "#242138",
  stoneLight = "#322e4c",
  stoneDark = "#191628",
  mortarColor = "#0f0d1a",
}) => (
  <pattern id={id} width={160} height={80} patternUnits="userSpaceOnUse">
    <rect width={160} height={80} fill={mortarColor} />
    {/* Row 1 */}
    <rect x={2} y={2} width={76} height={36} rx={3} fill={baseColor} />
    <rect x={82} y={2} width={76} height={36} rx={3} fill={stoneLight} opacity={0.85} />
    {/* Subtle top bevel highlight */}
    <line x1={6} y1={4} x2={74} y2={4} stroke="#ffffff" strokeWidth={1} opacity={0.12} />
    <line x1={86} y1={4} x2={154} y2={4} stroke="#ffffff" strokeWidth={1} opacity={0.14} />
    {/* Row 2 (running bond offset) */}
    <rect x={2} y={42} width={36} height={36} rx={3} fill={stoneDark} />
    <rect x={42} y={42} width={76} height={36} rx={3} fill={baseColor} />
    <rect x={122} y={42} width={36} height={36} rx={3} fill={stoneLight} opacity={0.78} />
    <line x1={46} y1={44} x2={114} y2={44} stroke="#ffffff" strokeWidth={1} opacity={0.11} />
  </pattern>
);

export interface RoyalDamaskPatternProps {
  id: string;
  baseColor?: string;
  motifColor?: string;
  opacity?: number;
}

export const RoyalDamaskPattern: React.FC<RoyalDamaskPatternProps> = ({
  id,
  baseColor = "#4e1424",
  motifColor = "#d8a84e",
  opacity = 0.22,
}) => (
  <pattern id={id} width={64} height={64} patternUnits="userSpaceOnUse">
    <rect width={64} height={64} fill={baseColor} />
    <path
      d="M 32,8 Q 42,20 32,32 Q 22,20 32,8 Z M 32,32 Q 42,44 32,56 Q 22,44 32,32 Z M 8,32 Q 20,42 32,32 Q 20,22 8,32 Z M 32,32 Q 44,42 56,32 Q 44,22 32,32 Z"
      fill="none"
      stroke={motifColor}
      strokeWidth={1.4}
      opacity={opacity}
    />
    <circle cx={32} cy={32} r={3} fill={motifColor} opacity={opacity * 1.2} />
  </pattern>
);
