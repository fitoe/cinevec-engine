import React, { useMemo } from "react";

export type CrowdMode = "pedestrians" | "bicycles_1987" | "royal_guard";

export interface CrowdLayerProps {
  /** Number of procedural background/midground crowd agents (e.g. 20..120) */
  count: number;
  /** Animation time in seconds */
  t: number;
  mode?: CrowdMode;
  /** Vertical depth band [farY, nearY] on stage */
  groundRange?: [number, number];
  /** Horizontal span [minX, maxX] */
  spanX?: [number, number];
  /** Crowd flow direction: 1 = right, -1 = left, 0 = bidirectional */
  direction?: 1 | -1 | 0;
  /** Base movement speed in px/sec */
  speed?: number;
  /** Era garment color palette */
  palette?: string[];
  /** Atmospheric fog tint for distant depth fade */
  fogColor?: string;
  /** Deterministic seed */
  seed?: number;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Deterministic Procedural Crowd & Epic Scale Generator:
 * Generates 20–120+ depth-sorted, perspective-scaled, gait-staggered background/midground
 * pedestrians, 1987 bicycle streams, or royal guard formations with automatic atmospheric fog fade.
 */
export const CrowdLayer: React.FC<CrowdLayerProps> = ({
  count,
  t,
  mode = "bicycles_1987",
  groundRange = [505, 595],
  spanX = [-120, 1400],
  direction = 0,
  speed = 68,
  palette = ["#3d4a58", "#505a4d", "#5e5344", "#2e3848", "#665c4a"],
  fogColor = "#c8b896",
  seed = 42,
}) => {
  const agents = useMemo(() => {
    const list = Array.from({ length: count }).map((_, i) => {
      const r1 = seededRand(seed + i * 3.1);
      const r2 = seededRand(seed + i * 7.3 + 11);
      const r3 = seededRand(seed + i * 13.7 + 29);
      const r4 = seededRand(seed + i * 19.1 + 53);
      const depth = r1; // 0 = farthest, 1 = nearest
      const y = groundRange[0] + depth * (groundRange[1] - groundRange[0]);
      const dir: 1 | -1 = direction === 0 ? (r2 > 0.5 ? 1 : -1) : direction;
      const isBike = mode === "bicycles_1987" && r3 > 0.42;
      const scale = 0.36 + depth * 0.44;
      const spd = speed * (0.65 + depth * 0.65) * (isBike ? 1.55 : 0.78);
      const color = palette[Math.floor(r4 * palette.length) % palette.length];
      return {
        id: i,
        depth,
        y,
        x0: spanX[0] + r2 * (spanX[1] - spanX[0]),
        dir,
        isBike,
        scale,
        spd,
        phase: r3 * Math.PI * 2,
        color,
      };
    });
    // Painter's depth sort: far to near
    return list.sort((a, b) => a.y - b.y);
  }, [count, mode, groundRange[0], groundRange[1], spanX[0], spanX[1], direction, speed, seed]);

  const width = spanX[1] - spanX[0];

  return (
    <g data-layer="cinevec-crowd">
      {agents.map((a) => {
        const rawX = a.x0 + a.dir * a.spd * t - spanX[0];
        const x = spanX[0] + (((rawX % width) + width) % width);
        const stride = Math.sin(t * (a.isBike ? 7.2 : 5.4) + a.phase);
        const bob = Math.abs(Math.cos(t * 5.4 + a.phase)) * 2.5;
        // Distant agents softly dissolve into atmospheric fog
        const opacity = 0.44 + a.depth * 0.48;

        if (a.isBike) {
          return (
            <g
              key={a.id}
              transform={`translate(${x.toFixed(1)}, ${a.y.toFixed(1)}) scale(${(a.dir * a.scale).toFixed(3)}, ${a.scale.toFixed(3)})`}
              opacity={opacity}
            >
              <ellipse cx={0} cy={2} rx={42} ry={6} fill="#080a10" opacity={0.32} />
              {/* Wheels */}
              <circle cx={-28} cy={-20} r={19} fill="none" stroke="#1c222d" strokeWidth={3.5} />
              <circle cx={28} cy={-20} r={19} fill="none" stroke="#1c222d" strokeWidth={3.5} />
              {/* Frame & Handlebars */}
              <path d="M -28,-20 L -4,-44 L 22,-44 L 28,-20 M -4,-44 L 0,-20 L -28,-20 M 22,-44 L 18,-58 L 28,-62" fill="none" stroke="#222a36" strokeWidth={3.5} />
              {/* Rider (complete back/front legs & arms on bike!) */}
              <line x1={-6} y1={-56} x2={-2 + stride * 7} y2={-22} stroke={a.color} strokeWidth={8} strokeLinecap="round" />
              <line x1={-2} y1={-56} x2={4 - stride * 7} y2={-22} stroke={a.color} strokeWidth={8} strokeLinecap="round" />
              <path d="M -14,-94 L 8,-90 L 4,-52 L -16,-54 Z" fill={a.color} />
              <line x1={2} y1={-88} x2={22} y2={-62} stroke={a.color} strokeWidth={7} strokeLinecap="round" />
              <circle cx={2} cy={-106} r={11} fill="#d8c0a4" />
              <path d="M -9,-109 C -8,-120 12,-120 13,-109 Z" fill="#181d28" />
            </g>
          );
        }

        return (
          <g
            key={a.id}
            transform={`translate(${x.toFixed(1)}, ${(a.y - bob * a.scale).toFixed(1)}) scale(${(a.dir * a.scale).toFixed(3)}, ${a.scale.toFixed(3)})`}
            opacity={opacity}
          >
            <ellipse cx={0} cy={2} rx={18} ry={5} fill="#080a10" opacity={0.3} />
            {/* Back Leg & Back Arm */}
            <line x1={-3} y1={-58} x2={-stride * 18} y2={0} stroke={fogColor} strokeWidth={9} strokeLinecap="round" opacity={0.6} />
            <line x1={-3} y1={-58} x2={-stride * 18} y2={0} stroke={a.color} strokeWidth={8} strokeLinecap="round" />
            <line x1={-4} y1={-96} x2={stride * 16} y2={-62} stroke={a.color} strokeWidth={6.5} strokeLinecap="round" opacity={0.8} />
            {/* Front Leg */}
            <line x1={4} y1={-58} x2={stride * 18} y2={0} stroke={a.color} strokeWidth={9} strokeLinecap="round" />
            {/* Torso */}
            <path d="M -11,-100 L 11,-100 L 13,-54 L -13,-54 Z" fill={a.color} />
            {/* Head */}
            <circle cx={1} cy={-114} r={11} fill="#dcc2a6" />
            <path d="M -10,-116 C -10,-128 12,-128 12,-116 Z" fill="#191e2a" />
            {/* Royal Guard Spear if royal_guard */}
            {mode === "royal_guard" && (
              <line x1={14} y1={-152} x2={14} y2={0} stroke="#d4af5a" strokeWidth={3} />
            )}
            {/* Front Arm */}
            <line x1={5} y1={-95} x2={-stride * 16} y2={-60} stroke={a.color} strokeWidth={7} strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
};
