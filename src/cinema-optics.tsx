import React from "react";
import { AbsoluteFill, interpolate, Easing } from "remotion";

export type FilmLutPreset = "kodak2383" | "noir_gothic" | "retro_1987" | "nolan_steel" | "neutral";

export interface CinemaOpticsProps {
  frame: number;
  lut?: FilmLutPreset;
  /** Organic 35mm film grain intensity (0 = off, 0.08 = subtle cinema, 0.16 = gritty 16mm) */
  grain?: number;
  /** Volumetric god ray shafts intensity (0..1) */
  godRays?: number;
  /** Light source X (0..1280) for god rays & optical flare */
  lightX?: number;
  /** Light source Y (0..720) for god rays & optical flare */
  lightY?: number;
  /** God ray tint color */
  rayColor?: string;
  /** Specular halation / warm bloom tint */
  halationColor?: string;
  /** Specular halation intensity (0..1) */
  halation?: number;
  /** Optical lens vignette strength (0..1) */
  vignette?: number;
  /** Subtle anamorphic horizontal lens flare streak (0..1) */
  anamorphicFlare?: number;
  /** Anamorphic flare tint */
  flareColor?: string;
  /** Foreground bokeh dust motes count */
  bokehCount?: number;
  /** Hand-painted Cartoon Saloon / Ghibli watercolor paper texture intensity (0 = off, 0.12 = subtle storybook) */
  storybookPaper?: number;
  children: React.ReactNode;
}

const LUT_CSS: Record<FilmLutPreset, string> = {
  kodak2383: "contrast(1.12) saturate(1.14) sepia(0.08) hue-rotate(-3deg)",
  noir_gothic: "contrast(1.18) saturate(1.08) brightness(0.96)",
  retro_1987: "contrast(1.06) saturate(0.86) sepia(0.24) brightness(1.02)",
  nolan_steel: "contrast(1.16) saturate(0.82) hue-rotate(8deg) brightness(0.97)",
  neutral: "none",
};

const LUT_TINT: Record<FilmLutPreset, { shadow: string; highlight: string; opacity: number }> = {
  kodak2383: { shadow: "rgba(10, 32, 48, 0.24)", highlight: "rgba(255, 214, 150, 0.14)", opacity: 1 },
  noir_gothic: { shadow: "rgba(14, 10, 42, 0.30)", highlight: "rgba(110, 195, 255, 0.14)", opacity: 1 },
  retro_1987: { shadow: "rgba(38, 30, 16, 0.26)", highlight: "rgba(255, 224, 148, 0.18)", opacity: 1 },
  nolan_steel: { shadow: "rgba(8, 26, 46, 0.32)", highlight: "rgba(160, 215, 255, 0.12)", opacity: 1 },
  neutral: { shadow: "transparent", highlight: "transparent", opacity: 0 },
};

/**
 * Physical Depth-of-Field Plane:
 * Place background (depth=0), midground (depth=0.5), subject (depth=1.0), foreground (depth=1.5)
 * inside <RackFocusPlane> and animate `focusDepth` for true theatrical Rack Focus.
 */
export const RackFocusPlane: React.FC<{
  planeDepth: number;
  focusDepth: number;
  /** Optical aperture blur multiplier in px (default 7.5 = f/1.8 cinema prime) */
  aperture?: number;
  transform?: string;
  children: React.ReactNode;
}> = ({ planeDepth, focusDepth, aperture = 7.5, transform, children }) => {
  const coc = Math.abs(planeDepth - focusDepth) * aperture;
  const blurPx = coc < 0.35 ? 0 : Math.min(18, coc);
  return (
    <g
      transform={transform}
      style={blurPx > 0 ? { filter: `blur(${blurPx.toFixed(2)}px)` } : undefined}
    >
      {children}
    </g>
  );
};

export interface DollyZoomState {
  bgScale: number;
  midScale: number;
  fgScale: number;
  rollDeg: number;
}

/**
 * Advanced Cinema Camera Presets (Hitchcock Dolly Zoom / Dutch Angle / Crash Zoom)
 */
export function evaluateAdvancedCamera(opts: {
  frame: number;
  durationInFrames: number;
  mode: "dolly_zoom" | "dutch_push" | "crash_zoom";
  intensity?: number;
}): DollyZoomState {
  const { frame, durationInFrames, mode, intensity = 1 } = opts;
  const p = Math.max(0, Math.min(1, frame / Math.max(1, durationInFrames - 1)));
  if (mode === "dolly_zoom") {
    const e = Easing.inOut(Easing.cubic)(p);
    return {
      bgScale: 1 + 0.24 * intensity * e,
      midScale: 1 + 0.04 * intensity * e,
      fgScale: 1 - 0.10 * intensity * e,
      rollDeg: interpolate(e, [0, 1], [-0.8 * intensity, 1.4 * intensity]),
    };
  }
  if (mode === "crash_zoom") {
    const e = Easing.out(Easing.exp)(p);
    const shake = p > 0.15 && p < 0.45 ? Math.sin(frame * 2.4) * 1.1 * (1 - p) : 0;
    return {
      bgScale: 1 + 0.16 * intensity * e,
      midScale: 1 + 0.26 * intensity * e,
      fgScale: 1 + 0.34 * intensity * e,
      rollDeg: shake,
    };
  }
  // dutch_push
  const e = Easing.inOut(Easing.sin)(p);
  return {
    bgScale: 1 + 0.06 * intensity * e,
    midScale: 1 + 0.12 * intensity * e,
    fgScale: 1 + 0.19 * intensity * e,
    rollDeg: interpolate(e, [0, 1], [-1.2 * intensity, 2.8 * intensity]),
  };
}

/**
 * Full-Bleed 16:9 Cinema Optics Post-Processing Pipeline:
 * Adds volumetric god rays, specular halation/bloom, anamorphic flare,
 * foreground bokeh dust, organic 24fps 35mm film grain, LUT color grading & lens vignette.
 */
export const CinemaOpticsLayer: React.FC<CinemaOpticsProps> = ({
  frame,
  lut = "noir_gothic",
  grain = 0.085,
  godRays = 0.55,
  lightX = 640,
  lightY = 120,
  rayColor = "#9ad8ff",
  halationColor = "#ffb86c",
  halation = 0.42,
  vignette = 0.58,
  anamorphicFlare = 0.35,
  flareColor = "#7ce0ff",
  bokehCount = 16,
  storybookPaper = 0.11,
  children,
}) => {
  const tint = LUT_TINT[lut];
  const grainSeed = (frame % 24) + 1;
  const rayDrift = Math.sin(frame * 0.045) * 18;
  const flarePulse = 0.85 + 0.15 * Math.sin(frame * 0.11);

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#04050a" }}>
      {/* Base Scene with Film LUT Color Response */}
      <AbsoluteFill style={{ filter: LUT_CSS[lut] }}>
        {children}
      </AbsoluteFill>

      {/* Dual-Tone Cinema Split-Toning (Shadows + Warm/Cool Highlights) */}
      {tint.opacity > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            background: `radial-gradient(circle at ${(lightX / 1280) * 100}% ${(lightY / 720) * 100}%, ${tint.highlight} 0%, transparent 52%, ${tint.shadow} 100%)`,
            mixBlendMode: "soft-light",
          }}
        />
      )}

      {/* Volumetric God Rays + Specular Halation + Anamorphic Streak + Foreground Bokeh */}
      <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen" }}>
        <svg viewBox="0 0 1280 720" width="100%" height="100%">
          <defs>
            <filter id="cineRayBlur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="38" />
            </filter>
            <filter id="cineFlareBlur" x="-30%" y="-100%" width="160%" height="300%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
            <linearGradient id="cineGodRayGrad" x1="0" y1="0" x2="0.22" y2="1">
              <stop offset="0%" stopColor={rayColor} stopOpacity={0} />
              <stop offset="18%" stopColor={rayColor} stopOpacity={0.18 * godRays} />
              <stop offset="55%" stopColor={rayColor} stopOpacity={0.08 * godRays} />
              <stop offset="100%" stopColor={rayColor} stopOpacity={0} />
            </linearGradient>
            <radialGradient id="cineHalation" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={halationColor} stopOpacity={0.38 * halation} />
              <stop offset="48%" stopColor={halationColor} stopOpacity={0.1 * halation} />
              <stop offset="100%" stopColor={halationColor} stopOpacity={0} />
            </radialGradient>
            <linearGradient id="cineAnamorphic" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={flareColor} stopOpacity={0} />
              <stop offset="32%" stopColor={flareColor} stopOpacity={0.14 * anamorphicFlare} />
              <stop offset="50%" stopColor="#ffffff" stopOpacity={0.42 * anamorphicFlare} />
              <stop offset="68%" stopColor={flareColor} stopOpacity={0.14 * anamorphicFlare} />
              <stop offset="100%" stopColor={flareColor} stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* Soft Off-Screen Volumetric God-Ray Shafts (diagonal, blurred, never flat-topped trapezoids) */}
          {godRays > 0 && (
            <g filter="url(#cineRayBlur)">
              <polygon
                points={`${lightX - 420 + rayDrift},-180 ${lightX - 180 + rayDrift},-180 ${lightX + 260 + rayDrift * 1.2},820 ${lightX - 180 + rayDrift},820`}
                fill="url(#cineGodRayGrad)"
              />
              <polygon
                points={`${lightX - 120 - rayDrift * 0.5},-180 ${lightX + 90 - rayDrift * 0.5},-180 ${lightX + 520 - rayDrift},820 ${lightX + 180 - rayDrift},820`}
                fill="url(#cineGodRayGrad)"
                opacity={0.7}
              />
              <polygon
                points={`${lightX + 190 + rayDrift * 0.4},-180 ${lightX + 360 + rayDrift * 0.4},-180 ${lightX + 780 + rayDrift},820 ${lightX + 520 + rayDrift},820`}
                fill="url(#cineGodRayGrad)"
                opacity={0.45}
              />
            </g>
          )}

          {/* Specular Halation / Optical Bloom */}
          {halation > 0 && (
            <circle cx={lightX} cy={lightY + 120} r={320} fill="url(#cineHalation)" />
          )}

          {/* Subtle Anamorphic Horizontal Lens Flare */}
          {anamorphicFlare > 0 && (
            <rect
              x={lightX - 480}
              y={lightY + 114}
              width={960}
              height={10}
              rx={5}
              fill="url(#cineAnamorphic)"
              opacity={flarePulse}
              filter="url(#cineFlareBlur)"
            />
          )}

          {/* Out-of-Focus Foreground Atmospheric Dust Bokeh */}
          {Array.from({ length: bokehCount }).map((_, i) => {
            const seed = (i + 1) * 97.3;
            const bx = ((seed * 13.7 + frame * (0.45 + (i % 4) * 0.22)) % 1340) - 30;
            const by = ((seed * 7.1 - frame * (0.3 + (i % 3) * 0.18)) % 760 + 760) % 760 - 20;
            const r = 3.5 + (i % 5) * 2.4;
            const op = 0.12 + 0.16 * Math.abs(Math.sin(frame * 0.05 + i));
            return (
              <circle
                key={i}
                cx={bx}
                cy={by}
                r={r}
                fill={i % 3 === 0 ? halationColor : rayColor}
                opacity={op}
                style={{ filter: `blur(${(r * 0.55).toFixed(1)}px)` }}
              />
            );
          })}
        </svg>
      </AbsoluteFill>

      {/* Optical Lens Vignette (Natural Soft Falloff — ZERO Black Bars!) */}
      {vignette > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            background: `radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 52%, rgba(2,3,8,${(0.76 * vignette).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Hand-Painted Storybook Watercolor / Rag Paper Texture (Cartoon Saloon Feel!) */}
      {storybookPaper > 0 && (
        <AbsoluteFill style={{ pointerEvents: "none", opacity: storybookPaper, mixBlendMode: "soft-light" }}>
          <svg viewBox="0 0 1280 720" width="100%" height="100%">
            <filter id="cineStorybookPaper">
              <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="4" seed="7" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0.15" />
            </filter>
            <rect width="1280" height="720" filter="url(#cineStorybookPaper)" />
          </svg>
        </AbsoluteFill>
      )}

      {/* Organic 24fps 35mm Celluloid Film Grain */}
      {grain > 0 && (
        <AbsoluteFill style={{ pointerEvents: "none", opacity: grain, mixBlendMode: "overlay" }}>
          <svg viewBox="0 0 1280 720" width="100%" height="100%">
            <filter id={`cineGrain_${grainSeed}`}>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.78"
                numOctaves="2"
                seed={grainSeed}
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="1280" height="720" filter={`url(#cineGrain_${grainSeed})`} />
          </svg>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
