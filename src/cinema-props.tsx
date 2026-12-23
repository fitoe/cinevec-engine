import React, { useId } from "react";

/**
 * @cinevec/engine v5.0 — Animated Cinema Props & Magic VFX Primitives
 *
 * Reusable animated foreground/midground visual storytelling props using native SVG filters:
 *  - <GlowingLantern>: gently swaying iron lantern with flickering core & warm radial light halo
 *  - <MagicAuraRing>: rotating arcane sparkle ring for awakenings, transformations & mirror oracles
 *  - <LightLeakOverlay>: warm 35mm film-burn / anamorphic light-leak sweep for flashbacks & act turns
 */

export interface GlowingLanternProps {
  x: number;
  y: number;
  frame: number;
  scale?: number;
  glowColor?: string;
  /** Pendulum swing amplitude in degrees (default 4.5) */
  swingDeg?: number;
}

export const GlowingLantern: React.FC<GlowingLanternProps> = ({
  x,
  y,
  frame,
  scale = 1,
  glowColor = "#ffbe5c",
  swingDeg = 4.5,
}) => {
  const uid = useId().replace(/:/g, "");
  const angle = Math.sin(frame * 0.065) * swingDeg;
  const flicker = 0.88 + 0.12 * Math.sin(frame * 0.37) + 0.06 * Math.cos(frame * 0.63);

  return (
    <g
      data-prop="glowing-lantern"
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${angle.toFixed(2)}) scale(${scale})`}
    >
      <defs>
        <radialGradient id={`lanGlow_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6d4" stopOpacity={0.78 * flicker} />
          <stop offset="32%" stopColor={glowColor} stopOpacity={0.34 * flicker} />
          <stop offset="100%" stopColor={glowColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Warm Atmospheric Light Halo */}
      <circle cx={0} cy={46} r={96 * flicker} fill={`url(#lanGlow_${uid})`} style={{ mixBlendMode: "screen" }} />

      {/* Hanging Chain & Hook */}
      <line x1={0} y1={0} x2={0} y2={24} stroke="#2a2220" strokeWidth={3} />
      <path d="M -14,24 Q 0,14 14,24 Z" fill="#241c1a" stroke="#120d0c" strokeWidth={2} />

      {/* Lantern Glass Cage */}
      <rect x={-12} y={24} width={24} height={34} rx={4} fill="#ffd988" fillOpacity={0.45 * flicker} stroke="#241c1a" strokeWidth={2.5} />
      <line x1={-4} y1={24} x2={-4} y2={58} stroke="#241c1a" strokeWidth={1.6} />
      <line x1={4} y1={24} x2={4} y2={58} stroke="#241c1a" strokeWidth={1.6} />

      {/* Flickering Candle Core */}
      <ellipse cx={0} cy={44} rx={4.2 * flicker} ry={8.5 * flicker} fill="#ffe48c" />
      <ellipse cx={0} cy={46} rx={2.2} ry={4.2} fill="#ffffff" />

      {/* Base Cap */}
      <rect x={-14} y={58} width={28} height={6} rx={2} fill="#241c1a" />
    </g>
  );
};

export interface MagicAuraRingProps {
  cx: number;
  cy: number;
  frame: number;
  radius?: number;
  color?: string;
  opacity?: number;
}

export const MagicAuraRing: React.FC<MagicAuraRingProps> = ({
  cx,
  cy,
  frame,
  radius = 120,
  color = "#9ce8ff",
  opacity = 0.72,
}) => {
  const uid = useId().replace(/:/g, "");
  const rot = (frame * 1.15) % 360;
  const pulse = 0.92 + 0.08 * Math.sin(frame * 0.14);

  return (
    <g
      data-fx="magic-aura-ring"
      transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${pulse.toFixed(3)})`}
      opacity={opacity}
      style={{ mixBlendMode: "screen" }}
    >
      <defs>
        <radialGradient id={`auraG_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="68%" stopColor={color} stopOpacity="0.12" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <filter id={`auraGlow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      <circle r={radius * 1.35} fill={`url(#auraG_${uid})`} />

      {/* Outer Rotating Dashed Arcane Ring */}
      <g transform={`rotate(${rot.toFixed(1)})`} filter={`url(#auraGlow_${uid})`}>
        <circle r={radius} fill="none" stroke={color} strokeWidth={2.2} strokeDasharray="18 12" opacity={0.85} />
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i * 45 * Math.PI) / 180;
          const sx = Math.cos(a) * radius;
          const sy = Math.sin(a) * radius;
          return <circle key={i} cx={sx} cy={sy} r={3.4} fill="#ffffff" opacity={0.9} />;
        })}
      </g>

      {/* Counter-Rotating Inner Shimmer Ring */}
      <g transform={`rotate(${(-rot * 1.4).toFixed(1)})`}>
        <circle r={radius * 0.72} fill="none" stroke="#fff6d6" strokeWidth={1.4} strokeDasharray="8 14" opacity={0.68} />
      </g>
    </g>
  );
};

export interface LightLeakOverlayProps {
  /** Normalized progress 0..1 across the transition/flash */
  progress: number;
  color?: string;
  secondaryColor?: string;
  intensity?: number;
}

export const LightLeakOverlay: React.FC<LightLeakOverlayProps> = ({
  progress,
  color = "#ff9e4a",
  secondaryColor = "#ff4e6a",
  intensity = 0.55,
}) => {
  const uid = useId().replace(/:/g, "");
  const p = Math.max(0, Math.min(1, progress));
  const env = Math.sin(p * Math.PI) * intensity;
  if (env <= 0.01) return null;
  const sweepX = -260 + p * 1800;

  return (
    <g data-fx="light-leak-overlay" opacity={env} style={{ mixBlendMode: "screen" }}>
      <defs>
        <radialGradient id={`leakA_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff4d2" stopOpacity="0.9" />
          <stop offset="38%" stopColor={color} stopOpacity="0.6" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`leakB_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.65" />
          <stop offset="100%" stopColor={secondaryColor} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={sweepX} cy={360} rx={420} ry={520} fill={`url(#leakA_${uid})`} />
      <ellipse cx={sweepX - 240} cy={220} rx={360} ry={340} fill={`url(#leakB_${uid})`} />
    </g>
  );
};
