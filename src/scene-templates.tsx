import React, { useId } from "react";
import { useCurrentFrame } from "remotion";
import { CinemaOpticsLayer } from "./cinema-optics";
import { CinemaStageCamera, DepthLayer, type CinemaShotPreset } from "./cinema-stage-camera";
import { getColorScript, type ColorScriptMood } from "./color-script";
import { AtmosphereFX, type AtmospherePreset } from "./atmosphere-fx";
import { WoodPlankPattern, StoneMasonryPattern } from "./surface-textures";
import { GlowingLantern } from "./cinema-props";
import { AtmosphericLightPool } from "./lighting-2d";

/**
 * @cinevec/engine v7.0 — 1-Call Theatrical Scene Templates
 *
 * Cuts per-scene boilerplate by ~70% while enforcing full-bleed 16:9, harmonized ColorScript
 * optics, 4-plane depth parallax, painterly surface textures & atmospheric particles.
 */

export interface CinematicSceneShellProps {
  mood: ColorScriptMood;
  camera?: CinemaShotPreset;
  focusX?: number;
  focusY?: number;
  aperture?: number;
  lightX?: number;
  lightY?: number;
  seed?: string;
  atmosphere?: AtmospherePreset;
  atmosphereCount?: number;
  children: React.ReactNode;
}

export const CinematicSceneShell: React.FC<CinematicSceneShellProps> = ({
  mood,
  camera = "establishing_crane",
  focusX = 640,
  focusY = 440,
  aperture = 3.6,
  lightX = 640,
  lightY = 110,
  seed = "scene",
  atmosphere,
  atmosphereCount = 20,
  children,
}) => {
  const frame = useCurrentFrame();
  const cs = getColorScript(mood);
  const t = frame / 24;

  return (
    <CinemaOpticsLayer
      frame={frame}
      lut={cs.lut}
      grain={cs.grain}
      godRays={cs.godRays}
      lightX={lightX}
      lightY={lightY}
      rayColor={cs.rayColor}
      halationColor={cs.halationColor}
      halation={cs.halation}
      anamorphicFlare={cs.anamorphicFlare}
      flareColor={cs.flareColor}
      storybookPaper={cs.storybookPaper}
      vignette={0.52}
      bokehCount={12}
    >
      <CinemaStageCamera preset={camera} focusX={focusX} focusY={focusY} aperture={aperture} seed={seed}>
        <svg viewBox="0 0 1280 720" width="100%" height="100%">
          {children}
          {atmosphere && (
            <DepthLayer depth="fore" blurScale={0.7}>
              <AtmosphereFX preset={atmosphere} t={t} count={atmosphereCount} opacity={0.62} />
            </DepthLayer>
          )}
        </svg>
      </CinemaStageCamera>
    </CinemaOpticsLayer>
  );
};

export interface HearthInteriorTemplateProps {
  frame: number;
  /** Render hero characters / dialogue inside the cottage hero plane */
  children?: React.ReactNode;
}

/**
 * Ready-to-shoot painterly timber & stone-hearth cottage stage.
 */
export const HearthInteriorTemplate: React.FC<HearthInteriorTemplateProps> = ({ frame, children }) => {
  const uid = useId().replace(/:/g, "");
  const fire = Math.sin((frame / 24) * 9.5);
  return (
    <>
      <defs>
        <WoodPlankPattern id={`hw_${uid}`} orientation="horizontal" />
        <WoodPlankPattern id={`hf_${uid}`} baseColor="#2e1a0f" plankDark="#22130a" plankLight="#3c2315" orientation="vertical" />
        <StoneMasonryPattern id={`hs_${uid}`} baseColor="#40322c" stoneLight="#52423a" stoneDark="#2e231e" mortarColor="#1c1410" />
      </defs>
      <DepthLayer depth="far" blurScale={0.5}>
        <rect x={-140} y={-100} width={1560} height={920} fill={`url(#hw_${uid})`} />
        <rect x={545} y={138} width={190} height={182} rx={10} fill="#16283e" />
        <circle cx={675} cy={185} r={22} fill="#eef6ff" opacity={0.85} />
      </DepthLayer>
      <DepthLayer depth="mid" blurScale={0.3}>
        <rect x={545} y={138} width={190} height={182} rx={10} fill="none" stroke="#24140a" strokeWidth={12} />
        <path d="M 178,605 L 178,425 Q 275,355 372,425 L 372,605 Z" fill={`url(#hs_${uid})`} stroke="#1e1410" strokeWidth={6} />
        <path d="M 206,605 L 206,458 Q 275,408 344,458 L 344,605 Z" fill="#180e0a" />
        <path d={`M 244,580 Q 260,${515 + fire * 10} 275,535 Q 290,${505 - fire * 10} 306,580 Z`} fill="#ff7a24" />
        <GlowingLantern x={450} y={56} frame={frame} scale={1.08} />
        <GlowingLantern x={845} y={64} frame={frame + 18} scale={0.96} />
        <rect x={-140} y={602} width={1560} height={200} fill={`url(#hf_${uid})`} />
        <AtmosphericLightPool cx={275} cy={622} rx={210} ry={34} color="#ff9d42" opacity={0.3} flicker={0.6} frame={frame} />
      </DepthLayer>
      {children && <DepthLayer depth="hero">{children}</DepthLayer>}
    </>
  );
};
