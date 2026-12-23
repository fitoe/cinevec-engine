#!/usr/bin/env node
/**
 * Declarative Film Composer Math Invariant Tests (`tests/composer-invariants.mjs`)
 * Guarantees `computeFilmDuration` matches TransitionSeries overlap math to the exact frame.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, "..");
const SRC_FILE = path.join(ENGINE_ROOT, "src", "film-composer.tsx");

const esbuildCandidates = [
  path.join(ENGINE_ROOT, "node_modules", "esbuild", "lib", "main.js"),
  path.resolve(ENGINE_ROOT, "..", "cinevec-remotion", "node_modules", "esbuild", "lib", "main.js"),
];
const esbuildPath = esbuildCandidates.find((p) => fs.existsSync(p));
const { build } = await import(pathToFileURL(esbuildPath).href);

const shimPlugin = {
  name: "remotion-noop-shim",
  setup(b) {
    b.onResolve({ filter: /^(react(\/jsx-runtime)?|remotion|@remotion\/.*)$/ }, (args) => ({
      path: args.path,
      namespace: "shim",
    }));
    b.onLoad({ filter: /.*/, namespace: "shim" }, () => ({
      contents: `
        export default {};
        export const Fragment = Symbol('F');
        export const jsx = () => null;
        export const jsxs = () => null;
        export const AbsoluteFill = () => null;
        export const Audio = () => null;
        export const Sequence = () => null;
        export const staticFile = (x) => x;
        export const useCurrentFrame = () => 0;
        export const useVideoConfig = () => ({ durationInFrames: 100 });
        export const interpolate = () => 1;
        export const TransitionSeries = () => null;
        export const linearTiming = () => ({});
        export const fade = () => ({});
        export const slide = () => ({});
      `,
      loader: "js",
    }));
  },
};

const tmpOut = path.join(os.tmpdir(), `cinevec_composer_test_${Date.now()}.mjs`);
await build({
  entryPoints: [SRC_FILE],
  bundle: true,
  format: "esm",
  outfile: tmpOut,
  jsx: "automatic",
  plugins: [shimPlugin],
});

const { computeFilmDuration } = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

const cases = [
  {
    name: "cut_only",
    shots: [{ durationInFrames: 100 }, { durationInFrames: 80 }, { durationInFrames: 60 }],
    expected: 240,
  },
  {
    name: "fade_and_slide_overlaps",
    shots: [
      { durationInFrames: 100, transition: "fade", transitionFrames: 20 }, // first shot ignores incoming transition!
      { durationInFrames: 80, transition: "fade", transitionFrames: 16 },
      { durationInFrames: 90, transition: "slide_left", transitionFrames: 12 },
      { durationInFrames: 50, transition: "cut" },
    ],
    expected: 100 + 80 - 16 + 90 - 12 + 50,
  },
];

for (const c of cases) {
  const got = computeFilmDuration(c.shots);
  if (got !== c.expected) {
    console.error(`[COMPOSER-INVARIANTS] FAILED ❌ (${c.name}): expected ${c.expected}, got ${got}`);
    process.exit(1);
  }
}

console.log(`[COMPOSER-INVARIANTS] PASSED ✅ (${cases.length} exact TransitionSeries duration invariants verified)`);
