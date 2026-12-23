import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-produce-test-"));
const scriptFile = path.join(tmpDir, "demo.txt");
const outDir = path.join(tmpDir, "out");

fs.writeFileSync(
  scriptFile,
  `[SCENE: 寒冬古堡 | mood=winter_melancholy]
旁白: 大雪纷飞的冬夜，故事由此开始。

[SCENE: 密林重逢 | camera=dialogue_ots]
白雪公主: 感谢你一路的守护。
王子: 从此我们不再分离。
`,
  "utf8"
);

execFileSync(
  process.execPath,
  [path.join(ROOT, "bin", "cinevec-produce.mjs"), scriptFile, outDir, "测试短片", "DemoShortFilm"],
  { stdio: "pipe" }
);

const tsxPath = path.join(outDir, "DemoShortFilm.tsx");
const manifestPath = path.join(outDir, "production-manifest.json");

const failures = [];
const assert = (cond, msg) => {
  if (!cond) failures.push(msg);
};

assert(fs.existsSync(tsxPath), "cinevec-produce must generate DemoShortFilm.tsx");
assert(fs.existsSync(manifestPath), "cinevec-produce must generate production-manifest.json");

const tsx = fs.readFileSync(tsxPath, "utf8");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

assert(tsx.includes("export const DemoShortFilm"), "Generated TSX must export component");
assert(tsx.includes("<CinemaFilmComposer"), "Generated TSX must use CinemaFilmComposer");
assert(manifest.shots.length === 4, `Expected 4 shots (Title + 2 Scenes + Credits), got ${manifest.shots.length}`);
assert(manifest.dialogue.length === 3, `Expected 3 dialogue lines, got ${manifest.dialogue.length}`);
assert(manifest.totalFrames > 200, `Expected totalFrames > 200 (got ${manifest.totalFrames})`);

fs.rmSync(tmpDir, { recursive: true, force: true });

if (failures.length > 0) {
  console.error("[V14-INVARIANTS] FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}

console.log("[V14-INVARIANTS] PASSED ✅ (cinevec-produce CLI end-to-end TSX + Manifest generation)");
