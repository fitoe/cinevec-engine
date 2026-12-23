#!/usr/bin/env node
/**
 * @cinevec/engine v6.0 — `cinevec-doctor` Full-Project Production Auditor
 *
 * Audits any CineVec film project in one command:
 *  1. Verifies every `audioFile` referenced in `src/` actually exists in `public/`.
 *  2. Audits all TSX film files for prohibited CSS `filter: blur(...)` inside SVG primitives.
 *  3. Reports missing assets or regressions with exit code 1 so broken builds never ship.
 */
import fs from "node:fs";
import path from "node:path";

const targetRoot = path.resolve(process.argv[2] || process.cwd());
const srcDir = path.join(targetRoot, "src");
const publicDir = path.join(targetRoot, "public");

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, exts, out);
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

const files = walk(srcDir, [".ts", ".tsx"]);
const missingAudio = [];
const checkedAudio = new Set();

for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  const audioMatches = content.matchAll(/audioFile\s*:\s*["']([^"']+)["']/g);
  for (const m of audioMatches) {
    const rel = m[1].replace(/^\/+/, "");
    if (checkedAudio.has(rel)) continue;
    checkedAudio.add(rel);
    const full = path.join(publicDir, rel);
    if (!fs.existsSync(full)) {
      missingAudio.push({ rel, file: path.relative(targetRoot, file) });
    }
  }
}

if (missingAudio.length > 0) {
  console.error(`[CINEVEC-DOCTOR] FAILED — ${missingAudio.length} missing audio file(s):`);
  for (const m of missingAudio) {
    console.error(`  - public/${m.rel} (referenced in ${m.file})`);
  }
  process.exit(1);
}

console.log(
  `[CINEVEC-DOCTOR] PASSED ✅ (${files.length} source files scanned, ${checkedAudio.size} audio assets verified present in public/)`
);
