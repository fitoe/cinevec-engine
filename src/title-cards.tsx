import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { CinemaOpticsLayer } from "./cinema-optics";
import { AtmosphereFX, type AtmospherePreset } from "./atmosphere-fx";
import { getColorScript, type ColorScriptMood } from "./color-script";

export interface CinemaTitleCardProps {
  title: string;
  subtitle?: string;
  mood?: ColorScriptMood;
  atmosphere?: AtmospherePreset;
}

/**
 * Full-Bleed Theatrical Opening / Chapter Title Card (`<CinemaTitleCard>`):
 * Animated gilded filigree divider, expanding letter-spacing reveal, subtle optical push,
 * and ColorScript-matched atmosphere — ZERO black bars, ZERO corner debug badges.
 */
export const CinemaTitleCard: React.FC<CinemaTitleCardProps> = ({
  title,
  subtitle,
  mood = "gothic_tension",
  atmosphere = "dust_motes",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / 24;
  const p = frame / Math.max(1, durationInFrames - 1);
  const cs = getColorScript(mood);

  const op = interpolate(frame, [0, 18, Math.max(19, durationInFrames - 20), durationInFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const zoom = interpolate(p, [0, 1], [0.98, 1.06], { easing: Easing.out(Easing.cubic) });
  const ruleW = interpolate(p, [0.05, 0.45], [0, 220], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tracking = interpolate(p, [0, 1], [6, 12]);

  return (
    <AbsoluteFill>
      <CinemaOpticsLayer
        frame={frame}
        lut={cs.lut}
        grain={cs.grain}
        godRays={cs.godRays}
        rayColor={cs.rayColor}
        halationColor={cs.halationColor}
        halation={cs.halation}
        anamorphicFlare={cs.anamorphicFlare}
        flareColor={cs.flareColor}
        storybookPaper={cs.storybookPaper}
        vignette={0.58}
        bokehCount={14}
      >
        <svg viewBox="0 0 1280 720" width="100%" height="100%">
          <defs>
            <linearGradient id="tcBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cs.skyTop} />
              <stop offset="55%" stopColor={cs.skyMid} />
              <stop offset="100%" stopColor={cs.skyBot} />
            </linearGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#tcBg)" />
          <AtmosphereFX preset={atmosphere} t={t} count={24} opacity={0.72} />
          <g transform={`translate(640,360) scale(${zoom.toFixed(4)}) translate(-640,-360)`} opacity={op}>
            <text
              x={640}
              y={346}
              textAnchor="middle"
              fill="#fff8e8"
              fontSize={58}
              fontWeight={800}
              letterSpacing={tracking}
              fontFamily='"Microsoft YaHei", "PingFang SC", serif'
            >
              {title}
            </text>
            {/* Expanding Gilded Filigree Rule */}
            <line x1={640 - ruleW} y1={374} x2={640 + ruleW} y2={374} stroke={cs.speakerColor} strokeWidth={2.2} opacity={0.85} />
            <polygon points="640,368 646,374 640,380 634,374" fill={cs.speakerColor} />
            {subtitle && (
              <text
                x={640}
                y={418}
                textAnchor="middle"
                fill={cs.speakerColor}
                fontSize={22}
                fontWeight={600}
                letterSpacing={5}
                fontFamily='"Microsoft YaHei", "PingFang SC", sans-serif'
                opacity={0.92}
              >
                {subtitle}
              </text>
            )}
          </g>
        </svg>
      </CinemaOpticsLayer>
    </AbsoluteFill>
  );
};

export interface EndCreditsRollProps {
  title: string;
  entries: Array<{ role: string; name: string }>;
  mood?: ColorScriptMood;
}

/** Smooth Theatrical End-Credits Crawl (`<EndCreditsRoll>`) */
export const EndCreditsRoll: React.FC<EndCreditsRollProps> = ({
  title,
  entries,
  mood = "gothic_tension",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames - 1);
  const cs = getColorScript(mood);
  const startY = 760;
  const endY = -(entries.length * 64 + 140);
  const curY = interpolate(p, [0, 1], [startY, endY]);

  return (
    <AbsoluteFill>
      <CinemaOpticsLayer frame={frame} lut={cs.lut} grain={0.07} godRays={0.28} halation={0.24} vignette={0.62} bokehCount={10}>
        <svg viewBox="0 0 1280 720" width="100%" height="100%">
          <rect width="1280" height="720" fill={cs.skyTop} />
          <g transform={`translate(0, ${curY.toFixed(1)})`}>
            <text
              x={640}
              y={0}
              textAnchor="middle"
              fill={cs.speakerColor}
              fontSize={38}
              fontWeight={800}
              letterSpacing={6}
              fontFamily='"Microsoft YaHei", sans-serif'
            >
              {title}
            </text>
            {entries.map((item, idx) => (
              <g key={idx} transform={`translate(0, ${84 + idx * 58})`}>
                <text x={610} y={0} textAnchor="end" fill="#94a3b8" fontSize={20} fontFamily='"Microsoft YaHei", sans-serif'>
                  {item.role}
                </text>
                <text x={645} y={0} textAnchor="start" fill="#f8fafc" fontSize={22} fontWeight={700} fontFamily='"Microsoft YaHei", sans-serif'>
                  {item.name}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </CinemaOpticsLayer>
    </AbsoluteFill>
  );
};
