import type { ComposerShotSpec, ComposerVoiceCue } from "./film-composer";
import { computeFilmDuration } from "./film-composer";

/**
 * Automatic Audio-First Lip-Sync Envelope (`evaluateSpeechEnvelope`):
 * Returns 0 when the character is silent, smoothly ramps on sentence entry/exit,
 * and outputs natural syllable modulation (0.35..1.0) ONLY while that exact speaker is talking.
 * Eliminates manual mouth-flapping during silent pauses!
 */
export function evaluateSpeechEnvelope(
  globalFrame: number,
  voiceCues: ComposerVoiceCue[],
  speakerName: string
): number {
  for (const cue of voiceCues) {
    if (cue.speaker !== speakerName) continue;
    const end = cue.startFrame + cue.durationInFrames;
    if (globalFrame >= cue.startFrame && globalFrame <= end) {
      const local = globalFrame - cue.startFrame;
      const remain = end - globalFrame;
      const rampIn = Math.min(1, local / 4);
      const rampOut = Math.min(1, remain / 4);
      const env = Math.min(rampIn, rampOut);
      const syllable = 0.45 + 0.55 * Math.abs(Math.sin(local * 0.62) * Math.cos(local * 0.23));
      return +(env * syllable).toFixed(3);
    }
  }
  return 0;
}

export interface PacingAuditResult {
  passed: boolean;
  totalFrames: number;
  totalSeconds: number;
  shotCount: number;
  avgShotSeconds: number;
  warnings: string[];
  failures: string[];
}

/**
 * Automated Director Pacing & Audio-Sync Auditor (`auditPacingRhythm`):
 * Catches common film-assembly bugs before rendering:
 *  1. Voice cue extends past film end (audio cut off!)
 *  2. Overlapping voice cues (two characters talking over each other accidentally!)
 *  3. Robotic / PPT-like slow pacing (avg shot duration > 9.0s on multi-shot films)
 */
export function auditPacingRhythm(
  shots: Array<Pick<ComposerShotSpec, "id" | "durationInFrames" | "transition" | "transitionFrames">>,
  voiceCues: ComposerVoiceCue[],
  fps = 24
): PacingAuditResult {
  const totalFrames = computeFilmDuration(shots);
  const totalSeconds = +(totalFrames / fps).toFixed(2);
  const avgShotSeconds = shots.length ? +(totalSeconds / shots.length).toFixed(2) : 0;
  const failures: string[] = [];
  const warnings: string[] = [];

  const sortedVo = [...voiceCues].sort((a, b) => a.startFrame - b.startFrame);
  for (let i = 0; i < sortedVo.length; i++) {
    const cur = sortedVo[i];
    const curEnd = cur.startFrame + cur.durationInFrames;
    if (curEnd > totalFrames + 2) {
      failures.push(`VOICE_TRUNCATED_FAIL (${cur.id}): ends at frame ${curEnd} > film duration ${totalFrames}`);
    }
    if (i > 0) {
      const prev = sortedVo[i - 1];
      const prevEnd = prev.startFrame + prev.durationInFrames;
      if (cur.startFrame < prevEnd - 4) {
        failures.push(`VOICE_OVERLAP_FAIL (${prev.id} -> ${cur.id}): overlap of ${prevEnd - cur.startFrame} frames`);
      }
    }
  }

  if (shots.length >= 6 && avgShotSeconds > 9.0) {
    warnings.push(`SLOW_PACING_WARN: avgShotSeconds=${avgShotSeconds}s (> 9.0s). Consider inserting B-Roll or MCU cutaways.`);
  }

  return {
    passed: failures.length === 0,
    totalFrames,
    totalSeconds,
    shotCount: shots.length,
    avgShotSeconds,
    warnings,
    failures,
  };
}
