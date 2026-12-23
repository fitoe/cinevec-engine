/**
 * @cinevec/engine v4.0 — Declarative Storyboard Compiler DSL
 *
 * Eliminates manual global frame arithmetic forever:
 *  - Voice cues anchor to `shotId + offsetFrames` instead of fragile global frame numbers.
 *  - Changing any shot's duration or transition overlap automatically shifts all downstream
 *    shots and voice cues in lockstep (1:1 audio-visual sync guaranteed by construction).
 *  - Returns compiled `shots`, `voiceCues`, `startMap`, `totalFrames`, and a pacing audit.
 */

import type React from "react";
import type { CinemaTransitionKind, ComposerShotSpec, ComposerVoiceCue } from "./film-composer";
import { auditPacingRhythm, type PacingAuditResult } from "./audio-sync";

export interface StoryboardVoiceBinding {
  id: string;
  speaker?: string;
  text: string;
  audioFile: string;
  /** Offset in frames from the start of the owning shot (default 8) */
  offsetFrames?: number;
  durationInFrames: number;
  volume?: number;
}

export interface StoryboardBeatSpec {
  id: string;
  name?: string;
  durationInFrames: number;
  transition?: CinemaTransitionKind;
  transitionFrames?: number;
  /** Optional voice cues anchored relative to this beat's start frame */
  voices?: StoryboardVoiceBinding[];
  /** Render factory receiving the compiled global startFrame of this beat */
  render: (ctx: { startFrame: number; durationInFrames: number; id: string }) => React.ReactNode;
}

export interface CompiledStoryboard {
  shots: ComposerShotSpec[];
  voiceCues: ComposerVoiceCue[];
  startMap: Record<string, number>;
  totalFrames: number;
  pacingAudit: PacingAuditResult;
}

export function compileStoryboard(
  beats: StoryboardBeatSpec[],
  opts?: { fps?: number }
): CompiledStoryboard {
  const fps = opts?.fps ?? 24;
  const startMap: Record<string, number> = {};
  const shots: ComposerShotSpec[] = [];
  const voiceCues: ComposerVoiceCue[] = [];

  let cursor = 0;
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    const tr = b.transition ?? "cut";
    const trF = tr !== "cut" ? (b.transitionFrames ?? 14) : 0;
    if (i > 0 && tr !== "cut") {
      cursor = Math.max(0, cursor - trF);
    }

    const startFrame = cursor;
    startMap[b.id] = startFrame;

    shots.push({
      id: b.id,
      name: b.name ?? b.id,
      durationInFrames: b.durationInFrames,
      transition: tr,
      transitionFrames: trF > 0 ? trF : undefined,
      render: () => b.render({ startFrame, durationInFrames: b.durationInFrames, id: b.id }),
    });

    if (b.voices) {
      for (const v of b.voices) {
        voiceCues.push({
          id: v.id,
          speaker: v.speaker,
          text: v.text,
          audioFile: v.audioFile,
          startFrame: startFrame + (v.offsetFrames ?? 8),
          durationInFrames: v.durationInFrames,
          volume: v.volume,
        });
      }
    }

    cursor += b.durationInFrames;
  }

  const totalFrames = cursor;
  const pacingAudit = auditPacingRhythm(shots, voiceCues, fps);

  return { shots, voiceCues, startMap, totalFrames, pacingAudit };
}
