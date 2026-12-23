/**
 * @cinevec/engine v5.0 — Automated Cinematography & Continuity Auditor
 *
 * Scores a film's visual & editorial craft (0..100) before rendering:
 *  - Detects consecutive identical camera presets (visual monotony)
 *  - Detects missing B-Roll / montage breathers on multi-act films
 *  - Verifies shot-duration rhythm variance (avoids robotic identical-length slides)
 *  - Produces actionable Director Notes for AI or human editors
 */

export interface ContinuityShotMeta {
  id: string;
  durationInFrames: number;
  kind?: "narrative" | "broll" | "montage" | "title" | "credits";
  cameraPreset?: string;
  mood?: string;
}

export interface ContinuityAuditReport {
  score: number;
  shotCount: number;
  brollOrMontageCount: number;
  maxConsecutiveSameCamera: number;
  durationStdDevSec: number;
  notes: string[];
  passed: boolean;
}

export function auditFilmContinuity(
  shots: ContinuityShotMeta[],
  opts?: { fps?: number; minScore?: number }
): ContinuityAuditReport {
  const fps = opts?.fps ?? 24;
  const minScore = opts?.minScore ?? 70;
  const notes: string[] = [];
  let score = 100;

  const shotCount = shots.length;
  if (shotCount === 0) {
    return {
      score: 0,
      shotCount: 0,
      brollOrMontageCount: 0,
      maxConsecutiveSameCamera: 0,
      durationStdDevSec: 0,
      notes: ["Empty film: zero shots provided."],
      passed: false,
    };
  }

  // 1. Check consecutive identical camera presets
  let maxRun = 1;
  let curRun = 1;
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1].cameraPreset;
    const cur = shots[i].cameraPreset;
    if (prev && cur && prev === cur) {
      curRun++;
      if (curRun > maxRun) maxRun = curRun;
    } else {
      curRun = 1;
    }
  }
  if (maxRun >= 4) {
    score -= 18;
    notes.push(`Monotonous camera: ${maxRun} consecutive shots share the same camera preset.`);
  }

  // 2. Check B-Roll / Montage breathing room on films >= 8 shots
  const brollOrMontageCount = shots.filter((s) => s.kind === "broll" || s.kind === "montage").length;
  if (shotCount >= 8 && brollOrMontageCount === 0) {
    score -= 20;
    notes.push("Zero B-Roll or Montage breathers in an 8+ shot film — add atmospheric inserts for cinema rhythm.");
  }

  // 3. Check shot duration rhythm variance (prevents robotic PPT slides)
  const durs = shots.map((s) => s.durationInFrames / fps);
  const mean = durs.reduce((a, b) => a + b, 0) / durs.length;
  const variance = durs.reduce((a, d) => a + (d - mean) ** 2, 0) / durs.length;
  const stdDev = +Math.sqrt(variance).toFixed(2);
  if (shotCount >= 5 && stdDev < 0.4) {
    score -= 15;
    notes.push(`Robotic shot rhythm: duration stdDev is only ${stdDev}s — mix quick 2s inserts with 6-10s dramatic takes.`);
  }

  // 4. Mood progression diversity
  const uniqueMoods = new Set(shots.map((s) => s.mood).filter(Boolean));
  if (shotCount >= 10 && uniqueMoods.size === 1) {
    score -= 10;
    notes.push("Single color-script mood across entire 10+ shot film — introduce emotional color progression.");
  }

  score = Math.max(0, Math.min(100, score));
  return {
    score,
    shotCount,
    brollOrMontageCount,
    maxConsecutiveSameCamera: maxRun,
    durationStdDevSec: stdDev,
    notes,
    passed: score >= minScore,
  };
}
