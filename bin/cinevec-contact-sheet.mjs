#!/usr/bin/env node
/**
 * Automated 3x2 Visual QA Contact Sheet Generator (`bin/cinevec-contact-sheet.mjs`)
 *
 * Renders 6 evenly-spaced keyframe stills across any Remotion composition and stitches
 * them into a single 1920x720 3x2 Contact Sheet PNG via FFmpeg for 1-glance Director QA.
 *
 * Usage:
 *   node cinevec-contact-sheet.mjs <compositionId> <totalFrames> <outPng> [projectDir]
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const [, , compId, totalFramesArg, outPng, projectDirArg] = process.argv;
if (!compId || !totalFramesArg || !outPng) {
  console.error("Usage: cinevec-contact-sheet <compositionId> <totalFrames> <outPng> [projectDir]");
  process.exit(1);
}

const totalFrames = Math.max(10, parseInt(totalFramesArg, 10));
const projectDir = path.resolve(projectDirArg || process.cwd());
const absOut = path.resolve(outPng);
fs.mkdirSync(path.dirname(absOut), { recursive: true });

const ratios = [0.05, 0.22, 0.4, 0.58, 0.76, 0.93];
const frames = ratios.map((r) => Math.min(totalFrames - 1, Math.max(0, Math.round(totalFrames * r))));
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec_cs_"));

console.log(`[ContactSheet] Rendering 6 keyframes for ${compId} (${frames.join(", ")})...`);

try {
  const isWin = process.platform === "win32";
  const npxCmd = isWin ? "npx.cmd" : "npx";

  frames.forEach((f, idx) => {
    const outFile = path.join(tmpDir, `f_${idx}.png`);
    execFileSync(
      npxCmd,
      ["remotion", "still", "src/index.ts", compId, outFile, `--frame=${f}`, "--gl=angle"],
      { cwd: projectDir, stdio: "inherit", shell: isWin }
    );
  });

  // Stitch into crisp 1920x720 3x2 grid via FFmpeg
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      path.join(tmpDir, "f_%d.png"),
      "-filter_complex",
      "scale=640:360,tile=3x2:padding=4:margin=4:color=0x11131c",
      "-frames:v",
      "1",
      absOut,
    ],
    { stdio: "inherit" }
  );

  console.log(`[ContactSheet] PASSED ✅ -> ${absOut}`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
