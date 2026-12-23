import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { evaluateAudioDucking } from "./sound-design";

export type CinemaTransitionKind = "cut" | "fade" | "slide_left" | "slide_right";

export interface ComposerShotSpec {
  id: string;
  name: string;
  durationInFrames: number;
  /** Transition entering THIS shot from the previous shot (default: "cut") */
  transition?: CinemaTransitionKind;
  transitionFrames?: number;
  render: () => React.ReactNode;
}

export interface ComposerVoiceCue {
  id: string;
  speaker?: string;
  text: string;
  audioFile: string;
  startFrame: number;
  durationInFrames: number;
  volume?: number;
}

export interface ComposerSfxCue {
  id: string;
  audioFile: string;
  startFrame: number;
  durationInFrames: number;
  volume?: number;
}

export interface ComposerBgmSpec {
  audioFile: string;
  baseVolume?: number;
  duckVolume?: number;
}

export interface CinemaFilmComposerProps {
  shots: ComposerShotSpec[];
  voiceCues?: ComposerVoiceCue[];
  sfxCues?: ComposerSfxCue[];
  bgm?: ComposerBgmSpec;
  /** Optional subtitle speaker highlight color (default "#ffd470") */
  speakerColor?: string;
}

/**
 * Exact deterministic film duration calculator:
 * Eliminates manual frame-sum math and guarantees ZERO trailing black frames!
 */
export function computeFilmDuration(shots: Array<Pick<ComposerShotSpec, "durationInFrames" | "transition" | "transitionFrames">>): number {
  let total = 0;
  for (let i = 0; i < shots.length; i++) {
    total += shots[i].durationInFrames;
    if (i > 0 && shots[i].transition && shots[i].transition !== "cut") {
      total -= shots[i].transitionFrames ?? 14;
    }
  }
  return Math.max(1, total);
}

const ComposerSubtitle: React.FC<{ speaker?: string; text: string; speakerColor: string }> = ({
  speaker,
  text,
  speakerColor,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const op = interpolate(frame, [0, 6, durationInFrames - 6, durationInFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        bottom: 28,
        left: "50%",
        transform: "translateX(-50%)",
        width: "88%",
        opacity: op,
        textAlign: "center",
        fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif',
        fontSize: 24,
        fontWeight: 600,
        lineHeight: 1.38,
        color: "#fdf9ee",
        letterSpacing: 0.9,
        textShadow: "0 2px 10px rgba(0,0,0,0.98), 0 0 4px rgba(0,0,0,0.95)",
        pointerEvents: "none",
      }}
    >
      {speaker && <span style={{ color: speakerColor, fontWeight: 700, marginRight: 8 }}>{speaker}：</span>}
      {text}
    </div>
  );
};

/**
 * Universal Declarative Multi-Track Film Composer (`<CinemaFilmComposer>`):
 * Eliminates 120+ lines of repetitive episode boilerplate by unifying:
 *  - Exact TransitionSeries visual assembly (`cut`, `fade`, `slide_left`, `slide_right`)
 *  - Auto-ducking atmospheric BGM with smooth edge fades
 *  - Procedural Foley SFX track
 *  - Decoupled Audio-First L-Cut/J-Cut voice & full-bleed borderless subtitles
 *  - ZERO black letterbox bars & ZERO corner debug badges
 */
export const CinemaFilmComposer: React.FC<CinemaFilmComposerProps> = ({
  shots,
  voiceCues = [],
  sfxCues = [],
  bgm,
  speakerColor = "#ffd470",
}) => {
  const totalFrames = computeFilmDuration(shots);

  const duckCues = voiceCues.map((c) => ({
    startFrame: c.startFrame,
    durationFrames: c.durationInFrames,
  }));

  const bgmVolume = (f: number) => {
    const base = bgm?.baseVolume ?? 0.38;
    const duckRatio = (bgm?.duckVolume ?? 0.14) / Math.max(0.01, base);
    return evaluateAudioDucking(f, duckCues, {
      baseVolume: base,
      duckedVolume: Math.max(0.1, Math.min(1, duckRatio)),
      attackFrames: 10,
      releaseFrames: 18,
      fadeInFrames: 28,
      fadeOutFrames: 48,
      totalFrames,
    });
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#05060c" }}>
      <TransitionSeries>
        {shots.map((shot, idx) => {
          const tKind = idx > 0 ? shot.transition ?? "cut" : "cut";
          const tDur = shot.transitionFrames ?? 14;
          const presentation =
            tKind === "slide_left"
              ? slide({ direction: "from-right" })
              : tKind === "slide_right"
                ? slide({ direction: "from-left" })
                : fade();

          return (
            <React.Fragment key={shot.id}>
              {tKind !== "cut" && (
                <TransitionSeries.Transition
                  presentation={presentation}
                  timing={linearTiming({ durationInFrames: tDur })}
                />
              )}
              <TransitionSeries.Sequence durationInFrames={shot.durationInFrames} name={`${shot.id}_${shot.name}`}>
                {shot.render()}
              </TransitionSeries.Sequence>
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      {bgm && <Audio src={staticFile(bgm.audioFile)} volume={bgmVolume} loop />}

      {sfxCues.map((s) => (
        <Sequence key={s.id} from={s.startFrame} durationInFrames={s.durationInFrames} name={`SFX_${s.id}`}>
          <Audio src={staticFile(s.audioFile)} volume={s.volume ?? 0.72} />
        </Sequence>
      ))}

      {voiceCues.map((v) => (
        <Sequence key={v.id} from={v.startFrame} durationInFrames={v.durationInFrames} name={`VO_${v.id}`}>
          <Audio src={staticFile(v.audioFile)} volume={v.volume ?? 0.96} />
          <ComposerSubtitle speaker={v.speaker} text={v.text} speakerColor={speakerColor} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
