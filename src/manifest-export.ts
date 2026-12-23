/**
 * @cinevec/engine v7.0 — Machine-Readable Production Manifest Exporter
 *
 * Generates a standardized JSON production manifest (EDL + timecoded subtitle script +
 * continuity quality report) from any film's shots & voice cues.
 */

import type { ComposerShotSpec, ComposerVoiceCue } from "./film-composer";
import { auditFilmContinuity, type ContinuityAuditReport, type ContinuityShotMeta } from "./continuity-audit";

export interface ManifestShotEntry {
  id: string;
  name: string;
  startFrame: number;
  endFrame: number;
  durationInFrames: number;
  startTimecode: string;
  endTimecode: string;
}

export interface ManifestDialogueEntry {
  id: string;
  speaker: string;
  text: string;
  audioFile: string;
  startFrame: number;
  endFrame: number;
  startTimecode: string;
}

export interface FilmProductionManifest {
  title: string;
  fps: number;
  totalFrames: number;
  totalDurationSec: number;
  shots: ManifestShotEntry[];
  dialogue: ManifestDialogueEntry[];
  continuity: ContinuityAuditReport;
}

export function formatTimecode(frame: number, fps = 24): string {
  const safe = Math.max(0, Math.round(frame));
  const totalSec = Math.floor(safe / fps);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const remFrames = safe % fps;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(remFrames).padStart(2, "0")}`;
}

export function exportFilmManifest(opts: {
  title: string;
  fps?: number;
  shots: Array<Pick<ComposerShotSpec, "id" | "name" | "durationInFrames" | "transition" | "transitionFrames"> & Partial<ContinuityShotMeta>>;
  voiceCues: ComposerVoiceCue[];
}): FilmProductionManifest {
  const fps = opts.fps ?? 24;
  const shots: ManifestShotEntry[] = [];
  let cursor = 0;

  for (let i = 0; i < opts.shots.length; i++) {
    const s = opts.shots[i];
    if (i > 0 && s.transition && s.transition !== "cut") {
      cursor = Math.max(0, cursor - (s.transitionFrames ?? 14));
    }
    const startFrame = cursor;
    const endFrame = cursor + s.durationInFrames;
    shots.push({
      id: s.id,
      name: s.name,
      startFrame,
      endFrame,
      durationInFrames: s.durationInFrames,
      startTimecode: formatTimecode(startFrame, fps),
      endTimecode: formatTimecode(endFrame, fps),
    });
    cursor = endFrame;
  }

  const dialogue: ManifestDialogueEntry[] = opts.voiceCues.map((v) => ({
    id: v.id,
    speaker: v.speaker ?? "旁白",
    text: v.text,
    audioFile: v.audioFile,
    startFrame: v.startFrame,
    endFrame: v.startFrame + v.durationInFrames,
    startTimecode: formatTimecode(v.startFrame, fps),
  }));

  const continuity = auditFilmContinuity(
    opts.shots.map((s) => ({
      id: s.id,
      durationInFrames: s.durationInFrames,
      kind: s.kind,
      cameraPreset: s.cameraPreset,
      mood: s.mood,
    })),
    { fps }
  );

  return {
    title: opts.title,
    fps,
    totalFrames: cursor,
    totalDurationSec: +(cursor / fps).toFixed(2),
    shots,
    dialogue,
    continuity,
  };
}
