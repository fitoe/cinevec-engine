import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { evolvePath } from "@remotion/paths";
import { CinemaOpticsLayer, type FilmLutPreset } from "./cinema-optics";

export type ExpositionMode = "newspaper_flash" | "calendar_flip" | "split_screen";

export interface ExpositionMontageProps {
  mode: ExpositionMode;
  /** Era date / masthead text (e.g. "1987年4月 · 省城日报") */
  masthead?: string;
  /** Bold headline or central event */
  headline: string;
  /** Secondary body / subheadline */
  subhead?: string;
  /** Highlighted keyword circled in live red ink (newspaper_flash) */
  circleKeyword?: string;
  /** For calendar_flip: start & end year */
  years?: [number, number];
  /** For split_screen: up to 3 panel titles & tint colors */
  panels?: Array<{ label: string; tint: string; icon?: "sun" | "box" | "lamp" }>;
  lut?: FilmLutPreset;
}

const RED_CIRCLE_PATH =
  "M 310,332 C 420,270 860,265 965,335 C 1030,382 955,442 820,450 C 610,462 340,455 292,388 C 272,360 302,326 358,314";

/**
 * High-Density Cinema Exposition Montage:
 * Replaces dry 30s voiceover dumps with theatrical newspaper red-ink circles,
 * flipping era calendars, or 3-panel split-screen montages.
 */
export const ExpositionMontage: React.FC<ExpositionMontageProps> = ({
  mode,
  masthead = "1987年 春 · 经济特刊",
  headline,
  subhead = "个体工商与美容护理行业悄然兴起，首批敢吃螃蟹的人走上街头",
  years = [1987, 1994],
  panels = [
    { label: "清晨 · 老街派单", tint: "#d4b47c", icon: "sun" },
    { label: "午后 · 奔波进货", tint: "#5b8fa8", icon: "box" },
    { label: "深夜 · 复盘账本", tint: "#3b4c7a", icon: "lamp" },
  ],
  lut = "retro_1987",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames - 1);

  const zoom = interpolate(p, [0, 1], [1.0, 1.14], { easing: Easing.out(Easing.cubic) });
  const circleProgress = interpolate(p, [0.22, 0.72], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const evolvedCircle = evolvePath(circleProgress, RED_CIRCLE_PATH);

  const curYear = Math.round(interpolate(p, [0.1, 0.85], [years[0], years[1]], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  return (
    <AbsoluteFill>
      <CinemaOpticsLayer
        frame={frame}
        lut={lut}
        grain={0.12}
        godRays={0.25}
        halation={0.24}
        anamorphicFlare={0}
        vignette={0.62}
        bokehCount={6}
      >
        {mode === "newspaper_flash" && (
          <svg viewBox="0 0 1280 720" width="100%" height="100%">
            <rect width="1280" height="720" fill="#231c14" />
            <g transform={`translate(640,360) rotate(-2.4) scale(${zoom.toFixed(4)}) translate(-640,-360)`}>
              {/* Aged Newsprint Sheet */}
              <rect x={140} y={56} width={1000} height={608} rx={4} fill="#ece2c8" stroke="#3b3022" strokeWidth={3} />
              {/* Masthead */}
              <text
                x={640}
                y={128}
                textAnchor="middle"
                fill="#221c16"
                fontSize={30}
                fontWeight={800}
                letterSpacing={10}
                fontFamily='"Microsoft YaHei", "SimSun", serif'
              >
                {masthead}
              </text>
              <line x1={190} y1={152} x2={1090} y2={152} stroke="#221c16" strokeWidth={4} />
              <line x1={190} y1={160} x2={1090} y2={160} stroke="#221c16" strokeWidth={1.5} />

              {/* Main Bold Headline */}
              <text
                x={640}
                y={388}
                textAnchor="middle"
                fill="#161310"
                fontSize={62}
                fontWeight={900}
                letterSpacing={3}
                fontFamily='"Microsoft YaHei", "PingFang SC", sans-serif'
              >
                {headline}
              </text>

              {/* Subhead */}
              <text
                x={640}
                y={496}
                textAnchor="middle"
                fill="#3c342a"
                fontSize={24}
                fontWeight={600}
                fontFamily='"Microsoft YaHei", "PingFang SC", sans-serif'
              >
                {subhead}
              </text>

              {/* Decorative Newspaper Columns */}
              {[210, 505, 800].map((cx, i) => (
                <g key={i} opacity={0.32}>
                  {[0, 1, 2, 3].map((row) => (
                    <rect key={row} x={cx} y={540 + row * 22} width={250 - (row === 3 ? 60 : 0)} height={10} fill="#3a3126" />
                  ))}
                  {[0, 1, 2].map((row) => (
                    <rect key={`t${row}`} x={cx} y={190 + row * 22} width={250} height={10} fill="#3a3126" />
                  ))}
                </g>
              ))}

              {/* Animated Hand-Drawn Red Marker Circle via @remotion/paths evolvePath */}
              <path
                d={RED_CIRCLE_PATH}
                fill="none"
                stroke="#c9242b"
                strokeWidth={9}
                strokeLinecap="round"
                strokeDasharray={evolvedCircle.strokeDasharray}
                strokeDashoffset={evolvedCircle.strokeDashoffset}
                opacity={circleProgress > 0.01 ? 0.9 : 0}
              />
            </g>
          </svg>
        )}

        {mode === "calendar_flip" && (
          <svg viewBox="0 0 1280 720" width="100%" height="100%">
            <rect width="1280" height="720" fill="#18130e" />
            <g transform={`translate(640,360) scale(${zoom.toFixed(4)}) translate(-640,-360)`}>
              <rect x={410} y={120} width={460} height={480} rx={12} fill="#f4ecd6" stroke="#2c2218" strokeWidth={5} />
              <rect x={410} y={120} width={460} height={105} rx={12} fill="#b8242a" />
              <circle cx={510} cy={156} r={12} fill="#18130e" />
              <circle cx={770} cy={156} r={12} fill="#18130e" />
              <text
                x={640}
                y={410}
                textAnchor="middle"
                fill="#1d1812"
                fontSize={132}
                fontWeight={900}
                fontFamily='"Microsoft YaHei", sans-serif'
              >
                {curYear}
              </text>
              <text
                x={640}
                y={520}
                textAnchor="middle"
                fill="#6a5844"
                fontSize={28}
                fontWeight={700}
                fontFamily='"Microsoft YaHei", sans-serif'
              >
                {headline}
              </text>
            </g>
          </svg>
        )}

        {mode === "split_screen" && (
          <svg viewBox="0 0 1280 720" width="100%" height="100%">
            <rect width="1280" height="720" fill="#090b10" />
            {panels.slice(0, 3).map((panel, idx) => {
              const x0 = idx * 428;
              const slideIn = interpolate(p, [idx * 0.14, idx * 0.14 + 0.25], [40, 0], {
                easing: Easing.out(Easing.cubic),
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              const op = interpolate(p, [idx * 0.14, idx * 0.14 + 0.2], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <g key={idx} transform={`translate(0, ${slideIn.toFixed(1)})`} opacity={op}>
                  <rect x={x0 + 6} y={8} width={416} height={704} fill={panel.tint} opacity={0.28} />
                  <rect x={x0 + 6} y={8} width={416} height={704} fill="none" stroke={panel.tint} strokeWidth={3} opacity={0.6} />
                  <circle cx={x0 + 214} cy={310} r={82} fill={panel.tint} opacity={0.35} />
                  <text
                    x={x0 + 214}
                    y={465}
                    textAnchor="middle"
                    fill="#f8f4e8"
                    fontSize={30}
                    fontWeight={800}
                    fontFamily='"Microsoft YaHei", sans-serif'
                  >
                    {panel.label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </CinemaOpticsLayer>
    </AbsoluteFill>
  );
};
