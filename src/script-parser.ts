/**
 * @cinevec/engine v10.0 — Plain-Text Screenplay Parser & Reading-Time Estimator
 *
 * Converts lightweight human/AI screenplay text directly into structured scenes,
 * dialogue beats, and TTS-calibrated frame durations (`estimateReadingFrames`).
 *
 * Supported syntax:
 *   [SCENE: 密林月夜 | mood=winter_melancholy | camera=dialogue_ots]
 *   皇家猎人: 快往七座山那边跑吧，可怜的孩子！
 *   白雪公主: 谢谢你的仁慈。
 */

import type { ColorScriptMood } from "./color-script";
import type { CinemaShotPreset } from "./cinema-stage-camera";

export interface ParsedDialogueLine {
  speaker: string;
  text: string;
  estimatedFrames: number;
}

export interface ParsedSceneBlock {
  index: number;
  heading: string;
  mood?: ColorScriptMood;
  camera?: CinemaShotPreset;
  lines: ParsedDialogueLine[];
  estimatedTotalFrames: number;
}

/**
 * Estimates natural neural-TTS reading duration in frames for CJK + English mixed text.
 * Calibrated for ~4.2 CJK chars/sec + punctuation pauses + 16-frame breathing margin.
 */
export function estimateReadingFrames(text: string, fps = 24): number {
  const clean = text.trim();
  if (!clean) return Math.round(fps * 1.5);

  const cjkCount = (clean.match(/[\u4e00-\u9fff]/g) || []).length;
  const latinWords = (clean.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9'-]+/g) || []).length;
  const pauses = (clean.match(/[，。！？、；：,.!?;:]/g) || []).length;

  const sec = cjkCount / 4.2 + latinWords / 2.6 + pauses * 0.18 + 0.65;
  return Math.max(Math.round(fps * 1.8), Math.round(sec * fps));
}

export function parseScreenplay(raw: string, fps = 24): ParsedSceneBlock[] {
  const blocks: ParsedSceneBlock[] = [];
  let current: ParsedSceneBlock | null = null;

  const pushScene = (heading: string, mood?: ColorScriptMood, camera?: CinemaShotPreset) => {
    current = {
      index: blocks.length + 1,
      heading: heading.trim() || `Scene ${blocks.length + 1}`,
      mood,
      camera,
      lines: [],
      estimatedTotalFrames: 0,
    };
    blocks.push(current);
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;

    const sceneMatch = line.match(/^\[SCENE:\s*([^\]]+)\]$/i);
    if (sceneMatch) {
      const parts = sceneMatch[1].split("|").map((p) => p.trim());
      const heading = parts[0] || `Scene ${blocks.length + 1}`;
      let mood: ColorScriptMood | undefined;
      let camera: CinemaShotPreset | undefined;
      for (const kv of parts.slice(1)) {
        const [k, v] = kv.split("=").map((x) => x.trim());
        if (k === "mood" && v) mood = v as ColorScriptMood;
        if (k === "camera" && v) camera = v as CinemaShotPreset;
      }
      pushScene(heading, mood, camera);
      continue;
    }

    const dlgMatch = line.match(/^([^:：]{1,20})[:：]\s*(.+)$/);
    if (dlgMatch) {
      if (!current) pushScene("Opening");
      const speaker = dlgMatch[1].trim();
      const text = dlgMatch[2].trim();
      const estimatedFrames = estimateReadingFrames(text, fps);
      current!.lines.push({ speaker, text, estimatedFrames });
      current!.estimatedTotalFrames += estimatedFrames;
    }
  }

  for (const b of blocks) {
    if (b.estimatedTotalFrames === 0) {
      b.estimatedTotalFrames = Math.round(fps * 3.0);
    }
  }

  return blocks;
}
