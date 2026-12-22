import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { CinemaOpticsLayer, type FilmLutPreset } from "./cinema-optics";

export type BrollPreset =
  | "rain_window"
  | "sunbeam_room"
  | "steaming_tea"
  | "clock_passage"
  | "skyline_timelapse";

export interface BrollShotProps {
  preset: BrollPreset;
  /** Primary mood / era tint */
  accentColor?: string;
  /** Secondary ambient glow */
  secondaryColor?: string;
  lut?: FilmLutPreset;
}

/**
 * Procedural Cinema B-Roll / Pillow Shot Library:
 * Zero-dialogue atmospheric breathers for time passage, mood transition, and L-Cut/J-Cut bridges.
 * Full-bleed 16:9 — ZERO black bars, ZERO corner labels.
 */
export const BrollShot: React.FC<BrollShotProps> = ({
  preset,
  accentColor = "#68c8ff",
  secondaryColor = "#ffb86c",
  lut,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / 24;
  const p = frame / Math.max(1, durationInFrames - 1);
  const zoom = interpolate(p, [0, 1], [1.0, 1.09], { easing: Easing.inOut(Easing.sin) });

  const resolvedLut: FilmLutPreset =
    lut ?? (preset === "rain_window" ? "nolan_steel" : preset === "sunbeam_room" || preset === "steaming_tea" ? "retro_1987" : "kodak2383");

  return (
    <AbsoluteFill>
      <CinemaOpticsLayer
        frame={frame}
        lut={resolvedLut}
        grain={0.09}
        godRays={preset === "sunbeam_room" ? 0.82 : 0.38}
        lightX={preset === "sunbeam_room" ? 320 : 640}
        lightY={preset === "sunbeam_room" ? 40 : 120}
        rayColor={preset === "sunbeam_room" ? "#ffe3a4" : accentColor}
        halationColor={secondaryColor}
        halation={0.44}
        anamorphicFlare={preset === "rain_window" ? 0.5 : 0.22}
        flareColor={accentColor}
        vignette={0.56}
        bokehCount={preset === "rain_window" ? 26 : 12}
      >
        <svg viewBox="0 0 1280 720" width="100%" height="100%">
          <g transform={`translate(640,360) scale(${zoom.toFixed(4)}) translate(-640,-360)`}>
            {preset === "rain_window" && (
              <>
                <defs>
                  <linearGradient id="rainBg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#07101f" />
                    <stop offset="55%" stopColor="#0f1f36" />
                    <stop offset="100%" stopColor="#080d18" />
                  </linearGradient>
                </defs>
                <rect width="1280" height="720" fill="url(#rainBg)" />
                {/* Out-of-focus City Streetlights & Traffic Bokeh behind Wet Glass */}
                <g style={{ filter: "blur(14px)" }}>
                  {Array.from({ length: 18 }).map((_, i) => {
                    const bx = 90 + ((i * 173) % 1120);
                    const by = 180 + ((i * 97) % 420);
                    const r = 24 + (i % 5) * 14;
                    const col = i % 3 === 0 ? "#ff8c42" : i % 3 === 1 ? accentColor : "#ff4d6d";
                    const drift = Math.sin(t * 0.9 + i) * 6;
                    return <circle key={i} cx={bx + drift} cy={by} r={r} fill={col} opacity={0.42} />;
                  })}
                </g>
                {/* Wet Glass Reflection Streaks */}
                <line x1={0} y1={140} x2={1280} y2={580} stroke="#ffffff" strokeWidth={120} opacity={0.03} />
                {/* Sharp Foreground Raindrops & Vertical Trails on Glass */}
                {Array.from({ length: 34 }).map((_, i) => {
                  const rx = 35 + ((i * 139.7) % 1210);
                  const speed = 38 + (i % 6) * 22;
                  const ry = ((i * 83 + t * speed) % 780) - 30;
                  const dropR = 3.2 + (i % 4) * 1.4;
                  return (
                    <g key={i}>
                      <line
                        x1={rx}
                        y1={ry - 48 - (i % 4) * 18}
                        x2={rx}
                        y2={ry}
                        stroke="#c8ecff"
                        strokeWidth={1.4}
                        opacity={0.28}
                      />
                      <ellipse cx={rx} cy={ry} rx={dropR * 0.78} ry={dropR * 1.25} fill="#d8f4ff" opacity={0.62} />
                      <circle cx={rx - 1} cy={ry - 1.2} r={dropR * 0.35} fill="#ffffff" opacity={0.85} />
                    </g>
                  );
                })}
                {/* Subtle Window Mullion Silhouette */}
                <rect x={0} y={0} width={28} height={720} fill="#05080f" opacity={0.88} />
                <rect x={1252} y={0} width={28} height={720} fill="#05080f" opacity={0.88} />
                <rect x={630} y={0} width={20} height={720} fill="#05080f" opacity={0.78} />
              </>
            )}

            {preset === "sunbeam_room" && (
              <>
                <rect width="1280" height="720" fill="#2c2218" />
                <rect x={0} y={480} width={1280} height={240} fill="#1f1710" />
                {/* Window Light Parallelogram Sweeping Across Wall & Floor */}
                <g opacity={0.62} style={{ filter: "blur(6px)" }}>
                  <polygon
                    points={`${180 + p * 120},110 ${560 + p * 120},150 ${760 + p * 160},680 ${290 + p * 160},640`}
                    fill="#ffe5a3"
                  />
                  {/* Mullion shadow bars */}
                  <line x1={370 + p * 120} y1={130} x2={520 + p * 160} y2={660} stroke="#2c2218" strokeWidth={18} />
                  <line x1={230 + p * 135} y1={370} x2={660 + p * 145} y2={410} stroke="#2c2218" strokeWidth={16} />
                </g>
              </>
            )}

            {preset === "steaming_tea" && (
              <>
                <rect width="1280" height="720" fill="#1a1410" />
                <rect x={0} y={490} width={1280} height={230} fill="#2e2118" />
                {/* Ceramic Enamel Mug */}
                <ellipse cx={640} cy={538} rx={98} ry={16} fill="#080604" opacity={0.55} />
                <rect x={560} y={390} width={160} height={148} rx={16} fill="#e8e2d4" stroke="#221c16" strokeWidth={4} />
                <path d="M 720,420 C 772,420 772,500 720,500" fill="none" stroke="#e8e2d4" strokeWidth={14} />
                <ellipse cx={640} cy={394} rx={78} ry={16} fill="#9e5a28" stroke="#221c16" strokeWidth={3} />
                {/* Curling Organic Steam Plumes */}
                {[0, 1, 2].map((i) => {
                  const sx = 610 + i * 30;
                  const wave = Math.sin(t * 2.2 + i * 1.9) * 26;
                  return (
                    <path
                      key={i}
                      d={`M ${sx},382 C ${sx + wave},310 ${sx - wave},230 ${sx + wave * 0.7},130`}
                      fill="none"
                      stroke="#fff4dc"
                      strokeWidth={14 - i * 2}
                      strokeLinecap="round"
                      opacity={0.22}
                      style={{ filter: "blur(8px)" }}
                    />
                  );
                })}
              </>
            )}

            {preset === "clock_passage" && (
              <>
                <rect width="1280" height="720" fill="#141822" />
                <circle cx={640} cy={360} r={220} fill="#f4ecd8" stroke="#3c2c1e" strokeWidth={22} />
                {Array.from({ length: 12 }).map((_, i) => (
                  <line
                    key={i}
                    x1={640 + Math.cos((i * Math.PI) / 6) * 165}
                    y1={360 + Math.sin((i * Math.PI) / 6) * 165}
                    x2={640 + Math.cos((i * Math.PI) / 6) * 195}
                    y2={360 + Math.sin((i * Math.PI) / 6) * 195}
                    stroke="#1c1814"
                    strokeWidth={i % 3 === 0 ? 7 : 3}
                  />
                ))}
                {/* Hour & Minute & Sweeping Second Hand */}
                <g transform={`translate(640,360) rotate(${(p * 120 - 30).toFixed(1)})`}>
                  <line x1={0} y1={16} x2={0} y2={-105} stroke="#1c1814" strokeWidth={10} strokeLinecap="round" />
                </g>
                <g transform={`translate(640,360) rotate(${(p * 720 + 40).toFixed(1)})`}>
                  <line x1={0} y1={22} x2={0} y2={-152} stroke="#1c1814" strokeWidth={6} strokeLinecap="round" />
                </g>
                <g transform={`translate(640,360) rotate(${(t * 360).toFixed(1)})`}>
                  <line x1={0} y1={28} x2={0} y2={-172} stroke="#c82834" strokeWidth={3} strokeLinecap="round" />
                </g>
                <circle cx={640} cy={360} r={11} fill="#c82834" />
              </>
            )}

            {preset === "skyline_timelapse" && (
              <>
                <defs>
                  <linearGradient id="skyTl" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f1d3a" />
                    <stop offset="55%" stopColor="#c96b4b" />
                    <stop offset="100%" stopColor="#ffd088" />
                  </linearGradient>
                </defs>
                <rect width="1280" height="720" fill="url(#skyTl)" />
                {/* Fast-drifting Clouds */}
                {[0, 1, 2, 3].map((i) => (
                  <ellipse
                    key={i}
                    cx={((i * 380 + p * 420) % 1600) - 160}
                    cy={130 + i * 52}
                    rx={190 + i * 25}
                    ry={34}
                    fill="#ffe6c4"
                    opacity={0.34}
                    style={{ filter: "blur(12px)" }}
                  />
                ))}
                {/* City Silhouette */}
                {Array.from({ length: 16 }).map((_, i) => {
                  const h = 140 + ((i * 79) % 240);
                  return (
                    <rect
                      key={i}
                      x={i * 82}
                      y={720 - h}
                      width={76}
                      height={h}
                      fill="#0d111d"
                    />
                  );
                })}
              </>
            )}
          </g>
        </svg>
      </CinemaOpticsLayer>
    </AbsoluteFill>
  );
};
