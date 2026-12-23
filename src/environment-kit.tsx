import React, { useId } from "react";

/**
 * @cinevec/engine v3.0 — Painterly Feature-Film Environment Kit
 *
 * Reusable, multi-layered, atmospherically-perspectived SVG backdrops designed for
 * Cartoon Saloon / Studio Ghibli visual depth (never flat geometric silhouettes):
 *  - <StarrySkyBackdrop>: celestial gradient, twinkling starfield, moon halo, drifting cloud strata
 *  - <AtmosphericMountains>: 4-layer aerial-perspective ridges with snow/moon rims & drifting valley mist
 *  - <EnchantedForestLayer>: multi-depth gnarled silhouettes, layered foliage clusters, foreground framing branches
 *  - <GothicArchInterior>: vaulted stone arches, stained-glass rose window, flickering sconces, perspective stone floor
 */

export interface StarrySkyBackdropProps {
  frame: number;
  skyTop?: string;
  skyMid?: string;
  skyBot?: string;
  moonX?: number;
  moonY?: number;
  moonRadius?: number;
  moonColor?: string;
  starCount?: number;
  showClouds?: boolean;
}

export const StarrySkyBackdrop: React.FC<StarrySkyBackdropProps> = ({
  frame,
  skyTop = "#0a1428",
  skyMid = "#243b60",
  skyBot = "#7a8aa8",
  moonX = 940,
  moonY = 148,
  moonRadius = 56,
  moonColor = "#fff3d6",
  starCount = 42,
  showClouds = true,
}) => {
  const uid = useId().replace(/:/g, "");
  const cloudDrift = (frame * 0.32) % 1400;

  return (
    <g data-env="starry-sky-backdrop">
      <defs>
        <linearGradient id={`skyG_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="56%" stopColor={skyMid} />
          <stop offset="100%" stopColor={skyBot} />
        </linearGradient>
        <radialGradient id={`moonHalo_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={moonColor} stopOpacity="0.52" />
          <stop offset="38%" stopColor={moonColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor={moonColor} stopOpacity="0" />
        </radialGradient>
        <filter id={`cloudBlur_${uid}`} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>

      <rect x={-40} y={-40} width={1360} height={800} fill={`url(#skyG_${uid})`} />

      {/* Twinkling Starfield */}
      {Array.from({ length: starCount }).map((_, i) => {
        const sx = ((i * 197.3 + 41) % 1260) + 10;
        const sy = ((i * 89.7 + 19) % 360) + 14;
        const r = 0.9 + (i % 3) * 0.65;
        const tw = 0.35 + 0.6 * Math.abs(Math.sin(frame * 0.045 + i * 1.3));
        return <circle key={i} cx={sx} cy={sy} r={r} fill="#fff9eb" opacity={tw} />;
      })}

      {/* Moon & Atmospheric Corona */}
      {moonRadius > 0 && (
        <g>
          <circle cx={moonX} cy={moonY} r={moonRadius * 3.8} fill={`url(#moonHalo_${uid})`} />
          <circle cx={moonX} cy={moonY} r={moonRadius} fill={moonColor} opacity={0.95} />
          <circle cx={moonX - moonRadius * 0.24} cy={moonY - moonRadius * 0.14} r={moonRadius * 0.22} fill="#d8cca8" opacity={0.22} />
          <circle cx={moonX + moonRadius * 0.28} cy={moonY + moonRadius * 0.18} r={moonRadius * 0.16} fill="#d8cca8" opacity={0.18} />
        </g>
      )}

      {/* Drifting Painterly Cloud Strata */}
      {showClouds && (
        <g filter={`url(#cloudBlur_${uid})`} opacity={0.28}>
          <ellipse cx={((260 + cloudDrift) % 1560) - 140} cy={175} rx={210} ry={28} fill={skyBot} />
          <ellipse cx={((780 + cloudDrift * 0.7) % 1560) - 140} cy={225} rx={260} ry={32} fill={moonColor} opacity={0.55} />
          <ellipse cx={((1140 + cloudDrift * 1.1) % 1560) - 140} cy={140} rx={180} ry={22} fill={skyBot} />
        </g>
      )}
    </g>
  );
};

export interface AtmosphericMountainsProps {
  frame: number;
  farColor?: string;
  midColor?: string;
  nearColor?: string;
  mistColor?: string;
  rimHighlight?: string;
  horizonY?: number;
}

export const AtmosphericMountains: React.FC<AtmosphericMountainsProps> = ({
  frame,
  farColor = "#2a3e62",
  midColor = "#1d2c4a",
  nearColor = "#121b30",
  mistColor = "#98b8dc",
  rimHighlight = "#d6ecff",
  horizonY = 580,
}) => {
  const uid = useId().replace(/:/g, "");
  const mistDrift = Math.sin(frame * 0.018) * 34;

  return (
    <g data-env="atmospheric-mountains">
      <defs>
        <linearGradient id={`mistG_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mistColor} stopOpacity="0" />
          <stop offset="50%" stopColor={mistColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={mistColor} stopOpacity="0" />
        </linearGradient>
        <filter id={`mMist_${uid}`} x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>

      {/* Far Alpine Peaks (high atmospheric haze) */}
      <path
        d={`M -60,${horizonY} L 120,330 L 290,415 L 510,275 L 720,395 L 920,255 L 1140,365 L 1340,295 L 1340,${horizonY + 120} L -60,${horizonY + 120} Z`}
        fill={farColor}
        opacity={0.78}
      />
      {/* Subtle Snow/Moonlight Ridge Rim on Far Peaks */}
      <path
        d="M 120,330 L 164,352 M 510,275 L 568,308 M 920,255 L 986,294"
        stroke={rimHighlight}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.45}
      />

      {/* Mid-Valley Mist Band */}
      <rect
        x={-80 + mistDrift}
        y={395}
        width={1440}
        height={110}
        fill={`url(#mistG_${uid})`}
        filter={`url(#mMist_${uid})`}
      />

      {/* Midground Mountain Massif */}
      <path
        d={`M -60,${horizonY + 20} Q 180,350 380,455 Q 640,310 880,440 Q 1080,340 1340,420 L 1340,${horizonY + 140} L -60,${horizonY + 140} Z`}
        fill={midColor}
      />
      <path
        d="M 640,382 Q 755,375 880,440"
        fill="none"
        stroke={rimHighlight}
        strokeWidth={2.5}
        opacity={0.32}
      />

      {/* Near Foothill Silhouette + Foreground Summit Plateau */}
      <path
        d={`M -60,${horizonY + 40} Q 240,465 540,515 Q 890,455 1340,520 L 1340,760 L -60,760 Z`}
        fill={nearColor}
      />
      {/* Drifting Low Valley Mist */}
      <rect
        x={-80 - mistDrift * 0.8}
        y={500}
        width={1440}
        height={95}
        fill={`url(#mistG_${uid})`}
        filter={`url(#mMist_${uid})`}
        opacity={0.75}
      />
    </g>
  );
};

export interface GothicArchInteriorProps {
  frame: number;
  wallColor?: string;
  archColor?: string;
  floorColor?: string;
  roseTint?: string;
  showSconces?: boolean;
  floorY?: number;
}

export const GothicArchInterior: React.FC<GothicArchInteriorProps> = ({
  frame,
  wallColor = "#1a1428",
  archColor = "#2b2042",
  floorColor = "#241b36",
  roseTint = "#f6c878",
  showSconces = true,
  floorY = 560,
}) => {
  const uid = useId().replace(/:/g, "");
  const flicker = 0.86 + 0.14 * Math.sin(frame * 0.42);

  return (
    <g data-env="gothic-arch-interior">
      <defs>
        <linearGradient id={`gWall_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={wallColor} />
          <stop offset="100%" stopColor={archColor} />
        </linearGradient>
        <linearGradient id={`gFloor_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={floorColor} />
          <stop offset="100%" stopColor="#0e0a18" />
        </linearGradient>
        <radialGradient id={`sconceGlow_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffcf78" stopOpacity={0.72 * flicker} />
          <stop offset="45%" stopColor="#ff8c38" stopOpacity={0.22 * flicker} />
          <stop offset="100%" stopColor="#ff8c38" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Vaulted Back Wall */}
      <rect x={-40} y={-40} width={1360} height={floorY + 60} fill={`url(#gWall_${uid})`} />

      {/* Three Pointed Gothic Arches */}
      {[210, 640, 1070].map((cx, i) => (
        <g key={i}>
          <path
            d={`M ${cx - 175},${floorY} L ${cx - 175},240 Q ${cx - 175},110 ${cx},58 Q ${cx + 175},110 ${cx + 175},240 L ${cx + 175},${floorY} Z`}
            fill="#0c0918"
            opacity={0.42}
            stroke={archColor}
            strokeWidth={14}
          />
          {/* Stone Ribs */}
          <path
            d={`M ${cx - 148},${floorY} L ${cx - 148},246 Q ${cx - 148},136 ${cx},92 Q ${cx + 148},136 ${cx + 148},246 L ${cx + 148},${floorY}`}
            fill="none"
            stroke="#3d305c"
            strokeWidth={3}
            opacity={0.55}
          />
        </g>
      ))}

      {/* Central Stained-Glass Rose Window */}
      <g transform="translate(640, 210)">
        <circle r={74} fill="#140e24" stroke="#483868" strokeWidth={7} />
        {Array.from({ length: 12 }).map((_, i) => {
          const ang = (i * 30 * Math.PI) / 180;
          return (
            <ellipse
              key={i}
              cx={Math.cos(ang) * 38}
              cy={Math.sin(ang) * 38}
              rx={16}
              ry={9}
              transform={`rotate(${i * 30} ${Math.cos(ang) * 38} ${Math.sin(ang) * 38})`}
              fill={i % 2 === 0 ? roseTint : "#e07a90"}
              opacity={0.78}
            />
          );
        })}
        <circle r={18} fill="#fff3c8" opacity={0.9} />
      </g>

      {/* Flickering Wall Sconces */}
      {showSconces &&
        [425, 855].map((sx, i) => (
          <g key={i} transform={`translate(${sx}, 340)`}>
            <circle r={78} fill={`url(#sconceGlow_${uid})`} />
            <rect x={-5} y={8} width={10} height={28} rx={3} fill="#463a5c" />
            <ellipse cx={0} cy={-2} rx={6 * flicker} ry={13 * flicker} fill="#ffe498" />
            <ellipse cx={0} cy={2} rx={3} ry={6} fill="#ffffff" />
          </g>
        ))}

      {/* Perspective Stone Tile Floor */}
      <rect x={-40} y={floorY} width={1360} height={760 - floorY} fill={`url(#gFloor_${uid})`} />
      {[-420, -240, -90, 90, 240, 420].map((dx, i) => (
        <line
          key={i}
          x1={640 + dx * 0.55}
          y1={floorY}
          x2={640 + dx * 1.85}
          y2={740}
          stroke="#4c3c6e"
          strokeWidth={1.6}
          opacity={0.3}
        />
      ))}
      <line x1={-40} y1={floorY} x2={1320} y2={floorY} stroke="#5a487e" strokeWidth={2.5} opacity={0.45} />
    </g>
  );
};

export interface EnchantedForestLayerProps {
  frame: number;
  farTreeColor?: string;
  midTreeColor?: string;
  foreBranchColor?: string;
  canopyTint?: string;
  groundY?: number;
}

export const EnchantedForestLayer: React.FC<EnchantedForestLayerProps> = ({
  frame,
  farTreeColor = "#162638",
  midTreeColor = "#0f1c2b",
  foreBranchColor = "#080f1a",
  canopyTint = "#223b52",
  groundY = 580,
}) => {
  const uid = useId().replace(/:/g, "");
  const sway = Math.sin(frame * 0.04) * 5;

  return (
    <g data-env="enchanted-forest-layer">
      <defs>
        <filter id={`fgBlur_${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      {/* Distant Misty Pine / Oak Trunks (leaves natural central moonlit clearing) */}
      {[95, 245, 410, 870, 1030, 1185].map((tx, i) => (
        <g key={i} opacity={0.55}>
          <rect x={tx - 14} y={120 + (i % 3) * 35} width={28} height={groundY - 100} fill={farTreeColor} />
          <ellipse cx={tx} cy={140 + (i % 3) * 28} rx={78} ry={58} fill={canopyTint} opacity={0.75} />
        </g>
      ))}

      {/* Midground Gnarled Fairytale Trunks */}
      {[160, 1110].map((tx, i) => (
        <g key={i}>
          <path
            d={`M ${tx - 34},${groundY + 12} Q ${tx - 18},360 ${tx - 24},80 L ${tx + 24},80 Q ${tx + 18},360 ${tx + 38},${groundY + 12} Z`}
            fill={midTreeColor}
          />
          <ellipse cx={tx + sway * 0.5} cy={95} rx={165} ry={88} fill={midTreeColor} />
        </g>
      ))}

      {/* Forest Floor */}
      <path
        d={`M -40,${groundY} Q 340,${groundY - 18} 640,${groundY + 6} Q 960,${groundY - 14} 1320,${groundY + 4} L 1320,760 L -40,760 Z`}
        fill={midTreeColor}
      />

      {/* Out-of-Focus Foreground Framing Foliage (Depth-of-Field Vignette) */}
      <g filter={`url(#fgBlur_${uid})`} opacity={0.85}>
        <path
          d={`M -40,-20 Q 120,65 ${235 + sway},135 Q 110,165 -40,210 Z`}
          fill={foreBranchColor}
        />
        <path
          d={`M 1320,-20 Q 1160,70 ${1045 - sway},145 Q 1175,175 1320,215 Z`}
          fill={foreBranchColor}
        />
      </g>
    </g>
  );
};
