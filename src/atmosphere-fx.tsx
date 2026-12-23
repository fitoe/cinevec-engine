import React from "react";

export type AtmospherePreset =
  | "snow"
  | "fireflies"
  | "embers"
  | "petals"
  | "rain"
  | "dust_motes"
  | "magic_sparkles";

export interface AtmosphereFXProps {
  preset: AtmospherePreset;
  /** Animation time in seconds */
  t: number;
  /** Particle count (default 28) */
  count?: number;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Optional custom primary tint */
  color?: string;
}

/**
 * Unified Procedural Weather & Atmospheric Particle Engine (`<AtmosphereFX>`):
 * Drop into any SVG `<DepthLayer>` to add deterministic cinema-grade snow, fireflies,
 * hearth embers, drifting wedding petals, slanted rain, sunbeam dust motes, or magic sparkles.
 */
export const AtmosphereFX: React.FC<AtmosphereFXProps> = ({
  preset,
  t,
  count = 28,
  opacity = 0.82,
  color,
}) => {
  return (
    <g data-fx={`atmosphere_${preset}`} opacity={opacity} style={{ pointerEvents: "none" }}>
      {Array.from({ length: count }).map((_, i) => {
        const seed = (i + 1) * 73.17;

        if (preset === "snow") {
          const sx = ((seed * 19.3 + t * (22 + (i % 5) * 10) + Math.sin(t * 1.1 + i) * 26) % 1340 + 1340) % 1340 - 30;
          const sy = ((seed * 11.7 + t * (48 + (i % 4) * 20)) % 760) - 20;
          return <circle key={i} cx={sx} cy={sy} r={1.8 + (i % 4) * 1.1} fill={color ?? "#eef7ff"} opacity={0.45 + (i % 3) * 0.2} />;
        }

        if (preset === "fireflies") {
          const fx = 100 + ((i * 157) % 1080) + Math.sin(t * 1.3 + i) * 32;
          const fy = 200 + ((i * 89) % 410) + Math.cos(t * 1.05 + i) * 20;
          const pulse = 0.22 + 0.68 * Math.abs(Math.sin(t * 2.1 + i * 0.9));
          return <circle key={i} cx={fx} cy={fy} r={2.8 + (i % 3) * 0.9} fill={color ?? "#d8ff9a"} opacity={pulse} />;
        }

        if (preset === "embers") {
          const ex = 120 + ((i * 97) % 1040) + Math.sin(t * 2.3 + i) * 20;
          const ey = 690 - ((t * (42 + (i % 4) * 16) + i * 73) % 620);
          return <circle key={i} cx={ex} cy={ey} r={2.0 + (i % 3) * 1.1} fill={color ?? (i % 2 === 0 ? "#ffd878" : "#ff8842")} opacity={0.62} />;
        }

        if (preset === "petals") {
          const px = ((i * 137 + t * (28 + (i % 4) * 12) + Math.sin(t * 2 + i) * 34) % 1340) - 30;
          const py = ((i * 93 + t * (46 + (i % 3) * 18)) % 760) - 20;
          const rot = (t * 95 + i * 47) % 360;
          return (
            <ellipse
              key={i}
              cx={px}
              cy={py}
              rx={6.4}
              ry={3.2}
              transform={`rotate(${rot.toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})`}
              fill={color ?? (i % 2 === 0 ? "#ffb4c8" : "#ffe08c")}
              opacity={0.78}
            />
          );
        }

        if (preset === "rain") {
          const rx = ((seed * 23.1 - t * 90) % 1360 + 1360) % 1360 - 40;
          const ry = ((seed * 13.3 + t * (420 + (i % 4) * 90)) % 780) - 40;
          return (
            <line
              key={i}
              x1={rx}
              y1={ry}
              x2={rx - 7}
              y2={ry + 28}
              stroke={color ?? "#b8e4ff"}
              strokeWidth={1.4}
              opacity={0.38}
            />
          );
        }

        if (preset === "magic_sparkles") {
          const mx = 160 + ((i * 141) % 960) + Math.sin(t * 1.6 + i) * 24;
          const my = 120 + ((i * 83) % 480) + Math.cos(t * 1.4 + i) * 18;
          const s = 2.5 + Math.abs(Math.sin(t * 3.4 + i)) * 5.5;
          return (
            <path
              key={i}
              d={`M ${mx},${my - s} L ${mx + s * 0.28},${my - s * 0.28} L ${mx + s},${my} L ${mx + s * 0.28},${my + s * 0.28} L ${mx},${my + s} L ${mx - s * 0.28},${my + s * 0.28} L ${mx - s},${my} L ${mx - s * 0.28},${my - s * 0.28} Z`}
              fill={color ?? (i % 2 === 0 ? "#a0f0ff" : "#ffe48c")}
              opacity={0.76}
            />
          );
        }

        // dust_motes
        const dx = ((seed * 17.3 + t * 14) % 1320) - 20;
        const dy = ((seed * 9.7 - t * 8) % 740 + 740) % 740 - 10;
        return <circle key={i} cx={dx} cy={dy} r={2.4 + (i % 4) * 1.2} fill={color ?? "#fff0c8"} opacity={0.28} />;
      })}
    </g>
  );
};
