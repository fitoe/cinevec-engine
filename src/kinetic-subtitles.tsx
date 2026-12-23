import React from "react";
import { interpolate } from "remotion";

/**
 * @cinevec/engine v8.0 — Kinetic Subtitle & Karaoke Typography Engine
 *
 * Supports 3 cinema-ready subtitle modes:
 *  - "cinema": classic theatrical bottom-third gold speaker + warm ivory text
 *  - "storybook": serif chapter look with subtle warm glow & ornamental separator
 *  - "shorts_karaoke": high-retention word/character highlight pop synced to speech progress
 */

export type KineticSubtitleStyle = "cinema" | "storybook" | "shorts_karaoke";

export interface KineticSubtitleProps {
  speaker?: string;
  text: string;
  /** Local frame within the subtitle cue (0..durationInFrames) */
  localFrame: number;
  durationInFrames: number;
  styleMode?: KineticSubtitleStyle;
  speakerColor?: string;
  highlightColor?: string;
}

/**
 * Splits Chinese/English mixed text into speakable tokens (CJK chars or Latin words)
 * and returns the currently active token index for karaoke/emphasis reveal.
 */
export function tokenizeSubtitle(text: string): string[] {
  const matches = text.match(/[\u4e00-\u9fff]|[^\u4e00-\u9fff\s]+|\s+/g);
  return matches ? matches.filter((t) => t.trim().length > 0) : [];
}

export function evaluateActiveWordIndex(text: string, progress: number): number {
  const tokens = tokenizeSubtitle(text);
  if (tokens.length === 0) return -1;
  const p = Math.max(0, Math.min(0.9999, progress));
  return Math.floor(p * tokens.length);
}

export const KineticSubtitleBar: React.FC<KineticSubtitleProps> = ({
  speaker,
  text,
  localFrame,
  durationInFrames,
  styleMode = "cinema",
  speakerColor = "#ffd470",
  highlightColor = "#ffe27a",
}) => {
  const op = interpolate(localFrame, [0, 6, Math.max(7, durationInFrames - 6), Math.max(8, durationInFrames)], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const progress = Math.max(0, Math.min(1, localFrame / Math.max(1, durationInFrames - 1)));
  const tokens = tokenizeSubtitle(text);
  const activeIdx = evaluateActiveWordIndex(text, progress);

  const isStorybook = styleMode === "storybook";
  const isKaraoke = styleMode === "shorts_karaoke";

  return (
    <div
      data-subtitle-mode={styleMode}
      style={{
        position: "absolute",
        bottom: isKaraoke ? 84 : 28,
        left: "50%",
        transform: "translateX(-50%)",
        width: isKaraoke ? "82%" : "88%",
        opacity: op,
        textAlign: "center",
        fontFamily: isStorybook
          ? '"Songti SC", "SimSun", Georgia, serif'
          : '"Microsoft YaHei", "PingFang SC", sans-serif',
        fontSize: isKaraoke ? 30 : 24,
        fontWeight: isKaraoke ? 700 : 600,
        lineHeight: 1.4,
        color: "#fdf9ee",
        letterSpacing: isStorybook ? 1.8 : 0.9,
        textShadow: "0 2px 10px rgba(0,0,0,0.98), 0 0 4px rgba(0,0,0,0.95)",
        pointerEvents: "none",
      }}
    >
      {speaker && (
        <span style={{ color: speakerColor, fontWeight: 700, marginRight: 8 }}>
          {speaker}：
        </span>
      )}
      {isKaraoke
        ? tokens.map((tok, i) => (
            <span
              key={i}
              style={{
                color: i <= activeIdx ? highlightColor : "#e6e0d4",
                opacity: i <= activeIdx ? 1 : 0.72,
                marginRight: /^[A-Za-z0-9]/.test(tok) ? 5 : 0,
              }}
            >
              {tok}
            </span>
          ))
        : text}
    </div>
  );
};
