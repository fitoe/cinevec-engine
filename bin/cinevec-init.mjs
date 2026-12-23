#!/usr/bin/env node
/**
 * Zero-Boilerplate Show Project Scaffolder (`bin/cinevec-init.mjs`)
 *
 * Scaffolds a brand-new production-grade 16:9 full-bleed show project wired directly
 * to `@cinevec/engine` v2.2+ (`CinemaFilmComposer`, `CinemaStageCamera`, `FullBodyRig`,
 * `AtmosphereFX`, `cinevec-preview`, `cinevec-qa`, and `cinevec-contact-sheet`).
 *
 * Usage:
 *   cinevec-init <targetDir> --title "<Show Title>" [--engine-path "../../cinevec-engine"]
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const targetArg = args[0];
if (!targetArg || targetArg.startsWith("-")) {
  console.error('Usage: cinevec-init <targetDir> --title "<Show Title>" [--engine-path "<relPath>"]');
  process.exit(1);
}

const getFlag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const targetDir = path.resolve(targetArg);
const slug = path.basename(targetDir);
const title = getFlag("--title", slug);
const engineRel = getFlag("--engine-path", "../../cinevec-engine");

fs.mkdirSync(path.join(targetDir, "src"), { recursive: true });
fs.mkdirSync(path.join(targetDir, "public", "audio"), { recursive: true });

const write = (rel, content) => {
  const full = path.join(targetDir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
};

write(
  "package.json",
  JSON.stringify(
    {
      name: `show-${slug}`,
      version: "1.0.0",
      private: true,
      description: `${title} — Powered by @cinevec/engine v2.2`,
      scripts: {
        preview: "cinevec-preview --port 7880",
        verify: `npm --prefix ${engineRel} test && cinevec-qa --rig src/Ep01Film.tsx`,
        "contact-sheet": "cinevec-contact-sheet Ep01 144 out/qa_contact_sheet.png .",
      },
      dependencies: {
        "@cinevec/engine": `file:${engineRel}`,
        "@remotion/cli": "^4.0.240",
        "@remotion/noise": "4.0.551",
        "@remotion/paths": "4.0.551",
        "@remotion/player": "4.0.551",
        "@remotion/transitions": "^4.0.240",
        react: "^18.3.1",
        "react-dom": "^18.3.1",
        remotion: "^4.0.240",
      },
    },
    null,
    2
  ) + "\n"
);

write(
  "remotion.config.ts",
  `import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.overrideWebpackConfig((cfg) => ({
  ...cfg,
  resolve: {
    ...cfg.resolve,
    modules: [path.resolve(process.cwd(), "node_modules"), ...(cfg.resolve?.modules ?? ["node_modules"])],
  },
}));
`
);

write(
  "src/Ep01Film.tsx",
  `import React from "react";
import { useCurrentFrame } from "remotion";
import {
  CinemaFilmComposer,
  CinemaOpticsLayer,
  CinemaStageCamera,
  DepthLayer,
  FullBodyRig,
  AtmosphereFX,
  computeFilmDuration,
  type ComposerShotSpec,
} from "@cinevec/engine";

const OpeningScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / 24;
  return (
    <CinemaOpticsLayer frame={frame} lut="kodak2383" grain={0.08} godRays={0.55} storybookPaper={0.11}>
      <CinemaStageCamera preset="establishing_crane" focusX={640} focusY={420}>
        <svg viewBox="0 0 1280 720" width="100%" height="100%">
          <DepthLayer depth="far">
            <rect x={-140} y={-100} width={1560} height={920} fill="#182238" />
          </DepthLayer>
          <DepthLayer depth="mid">
            <rect x={-140} y={560} width={1560} height={240} fill="#141824" />
          </DepthLayer>
          <DepthLayer depth="hero">
            <FullBodyRig
              x={640}
              groundY={620}
              t={t}
              action="idle"
              emotion="wonder"
              skin={{
                name: "protagonist",
                skinColor: "#f6e0cc",
                hairColor: "#141824",
                topColor: "#2d4c78",
                bottomColor: "#1e2636",
                accentColor: "#f2d89a",
                garment: "coat",
              }}
            />
          </DepthLayer>
          <DepthLayer depth="fore">
            <AtmosphereFX preset="dust_motes" t={t} count={18} />
          </DepthLayer>
        </svg>
      </CinemaStageCamera>
    </CinemaOpticsLayer>
  );
};

const SHOTS: ComposerShotSpec[] = [
  { id: "S01", name: "Opening", durationInFrames: 144, render: () => <OpeningScene /> },
];

export const EP01_FRAMES = computeFilmDuration(SHOTS);

export const Ep01Film: React.FC = () => <CinemaFilmComposer shots={SHOTS} />;
`
);

write(
  "src/Root.tsx",
  `import React from "react";
import { Composition } from "remotion";
import { Ep01Film, EP01_FRAMES } from "./Ep01Film";

export const RemotionRoot: React.FC = () => (
  <Composition id="Ep01" component={Ep01Film} durationInFrames={EP01_FRAMES} fps={24} width={1280} height={720} />
);
`
);

write(
  "src/index.ts",
  `import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";
registerRoot(RemotionRoot);
`
);

write(
  "src/director-app.tsx",
  `import { mountDirectorShell } from "@cinevec/engine";
import { Ep01Film, EP01_FRAMES } from "./Ep01Film";

mountDirectorShell({
  projectName: ${JSON.stringify(title)},
  episodes: [
    { id: "Ep01", title: ${JSON.stringify(title)}, label: "第一集", subtitle: "16:9 全画幅 · @cinevec/engine v2.2", frames: EP01_FRAMES, component: Ep01Film },
  ],
});
`
);

console.log(`[cinevec-init] Scaffolded show "${title}" -> ${targetDir}`);
console.log("  Next: npm install && npm run verify && npm run preview");
