import React, { useId } from "react";

/**
 * @cinevec/engine v3.0 — 2D Painterly Lighting, Cast Shadows & Hand-Drawn Ink-Boil Engine
 *
 * Bridges the gap between crisp geometric SVG and theatrical hand-painted 2D cinema
 * (Cartoon Saloon / Studio Ghibli / Klaus) using GPU-accelerated native SVG filters
 * (NEVER CSS filter on <g>, which breaks in headless Chromium!).
 */

export interface PainterlyInkDefsProps {
  /** Unique filter id to reference via filter="url(#...)" */
  id: string;
  /** Current timeline frame (steps at `boilFps` for authentic 8fps/12fps hand-drawn line boil) */
  frame: number;
  /** Frame rate of the composition (default 24) */
  fps?: number;
  /** Hand-drawn line boil cadence in Hz (default 8 = classic 3s animation; 0 = static paper edge) */
  boilFps?: number;
  /** Displacement intensity in px (default 1.8 = subtle organic ink; 3.5 = expressive woodcut) */
  roughness?: number;
}

/**
 * Hand-drawn ink-boil SVG filter definition.
 * Apply to any scene or character group with `filter="url(#<id>)"`.
 */
export const PainterlyInkFilter: React.FC<PainterlyInkDefsProps> = ({
  id,
  frame,
  fps = 24,
  boilFps = 8,
  roughness = 1.8,
}) => {
  const step = boilFps > 0 ? Math.floor((frame * boilFps) / Math.max(1, fps)) : 0;
  const seed = (step % 12) + 1;
  return (
    <filter id={id} x="-6%" y="-6%" width="112%" height="112%">
      <feTurbulence
        type="fractalNoise"
        baseFrequency="0.028"
        numOctaves={2}
        seed={seed}
        result="inkNoise"
      />
      <feDisplacementMap
        in="SourceGraphic"
        in2="inkNoise"
        scale={roughness}
        xChannelSelector="R"
        yChannelSelector="G"
      />
    </filter>
  );
};

export interface DirectionalCastShadowProps {
  /** Foot anchor X in stage coordinates */
  x: number;
  /** Foot anchor Y (groundY) */
  groundY: number;
  /** Scene primary light source X (0..1280) */
  lightX?: number;
  /** Scene primary light source Y (0..720) */
  lightY?: number;
  /** Character/object height in px (scales shadow length) */
  height?: number;
  /** Shadow tint color (default deep cool indigo) */
  color?: string;
  /** Peak opacity (default 0.34) */
  opacity?: number;
}

/**
 * Physically grounded directional cast shadow + ambient-occlusion contact oval.
 * Automatically projects away from `(lightX, lightY)` and softens with distance.
 */
export const DirectionalCastShadow: React.FC<DirectionalCastShadowProps> = ({
  x,
  groundY,
  lightX = 640,
  lightY = 120,
  height = 175,
  color = "#060814",
  opacity = 0.34,
}) => {
  const uid = useId().replace(/:/g, "");
  const dx = x - lightX;
  const dy = Math.max(120, groundY - lightY);
  // Perspective-clamped horizontal projection away from light
  const rawProj = (dx / dy) * height * 0.65;
  const projX = Math.max(-180, Math.min(180, rawProj));
  const length = Math.max(38, Math.abs(projX) + 42);
  const cx = x + projX * 0.48;

  return (
    <g data-fx="directional-cast-shadow">
      <defs>
        <filter id={`cshad_${uid}`} x="-40%" y="-80%" width="180%" height="260%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      {/* Elongated directional cast shadow */}
      <ellipse
        cx={cx}
        cy={groundY + 5}
        rx={length * 0.56}
        ry={10}
        fill={color}
        opacity={opacity * 0.72}
        filter={`url(#cshad_${uid})`}
      />
      {/* Crisp ambient-occlusion contact shadow directly under soles */}
      <ellipse
        cx={x}
        cy={groundY + 2}
        rx={28}
        ry={5.5}
        fill={color}
        opacity={Math.min(0.62, opacity * 1.45)}
      />
    </g>
  );
};

export interface AtmosphericLightPoolProps {
  /** Pool center X on floor */
  cx: number;
  /** Pool center Y on floor */
  cy: number;
  rx?: number;
  ry?: number;
  color?: string;
  opacity?: number;
  /** Optional subtle flicker intensity (0..1, great for hearth/candles) */
  flicker?: number;
  frame?: number;
}

/**
 * Grounded light pool (window spill, stained-glass floor projection, fireplace hearth glow).
 */
export const AtmosphericLightPool: React.FC<AtmosphericLightPoolProps> = ({
  cx,
  cy,
  rx = 220,
  ry = 48,
  color = "#ffd98a",
  opacity = 0.28,
  flicker = 0,
  frame = 0,
}) => {
  const uid = useId().replace(/:/g, "");
  const pulse = flicker > 0 ? 1 + Math.sin(frame * 0.34) * 0.1 * flicker + Math.cos(frame * 0.61) * 0.06 * flicker : 1;
  return (
    <g data-fx="atmospheric-light-pool" style={{ mixBlendMode: "screen" }}>
      <defs>
        <radialGradient id={`lpool_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity={opacity * pulse} />
          <stop offset="55%" stopColor={color} stopOpacity={opacity * 0.38 * pulse} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx * pulse} ry={ry * pulse} fill={`url(#lpool_${uid})`} />
    </g>
  );
};
