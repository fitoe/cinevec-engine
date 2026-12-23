import React, { createContext, useContext } from "react";
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { noise2D } from "@remotion/noise";

export type CinemaShotPreset =
  | "establishing_crane"
  | "slow_push_in"
  | "dialogue_ots"
  | "mcu_speaker"
  | "dramatic_dolly"
  | "pan_reveal"
  | "dolly_track"
  | "hero_low_angle"
  | "pull_back_finale"
  | "tension_handheld";

export type DepthBand = "far" | "mid" | "hero" | "fore";

export interface CinemaCameraContextValue {
  panX: number;
  panY: number;
  zoom: number;
  rollDeg: number;
  focusX: number;
  focusY: number;
  /** Which depth band is sharply in focus (0=far, 0.65=mid, 1.0=hero, 1.48=fore) */
  focusDepth: number;
  /** Aperture blur strength (0 = deep focus, 4..8 = cinema shallow DoF) */
  aperture: number;
}

const CameraCtx = createContext<CinemaCameraContextValue>({
  panX: 0,
  panY: 0,
  zoom: 1,
  rollDeg: 0,
  focusX: 640,
  focusY: 360,
  focusDepth: 1.0,
  aperture: 4.5,
});

const DEPTH_PARALLAX: Record<DepthBand, number> = {
  far: 0.24,
  mid: 0.62,
  hero: 1.0,
  fore: 1.52,
};

export interface CinemaStageCameraProps {
  preset?: CinemaShotPreset;
  /** Optional subject focus point X (default 640) */
  focusX?: number;
  /** Optional subject focus point Y (default 380) */
  focusY?: number;
  /** Motion intensity multiplier (default 1.0) */
  intensity?: number;
  /** Shallow depth-of-field aperture blur strength (default 4.2) */
  aperture?: number;
  /** Optional rack focus from -> to depth (e.g. [0.62, 1.0]) */
  rackFocus?: [number, number];
  /** Deterministic seed for organic handheld breathing */
  seed?: string;
  children: React.ReactNode;
}

/**
 * Engine-Level Multi-Plane Cinema Camera Rig (`<CinemaStageCamera>`):
 * Eliminates flat static tripod shots forever by driving 4 depth-separated planes
 * (`far`, `mid`, `hero`, `fore`) with true multi-plane parallax, organic handheld breathing,
 * rack-focus DoF, and 8 director-grade camera movement presets.
 */
export const CinemaStageCamera: React.FC<CinemaStageCameraProps> = ({
  preset = "slow_push_in",
  focusX = 640,
  focusY = 390,
  intensity = 1.0,
  aperture = 4.2,
  rackFocus,
  seed = "cinevec_cam",
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = frame / Math.max(1, durationInFrames - 1);
  const ease = Easing.inOut(Easing.cubic)(p);
  const easeOut = Easing.out(Easing.cubic)(p);
  const t = frame / 24;

  // Subtle organic cinema handheld breathing via @remotion/noise
  const hhAmp = preset === "tension_handheld" ? 6.5 : preset === "dialogue_ots" ? 2.4 : 1.6;
  const hhX = noise2D(`${seed}_x`, t * 0.55, 0) * hhAmp * intensity;
  const hhY = noise2D(`${seed}_y`, 0, t * 0.48) * hhAmp * 0.72 * intensity;
  const hhRoll = noise2D(`${seed}_r`, t * 0.4, 1.7) * (preset === "tension_handheld" ? 0.55 : 0.18) * intensity;

  let panX = 0;
  let panY = 0;
  let zoom = 1.0;
  let rollDeg = 0;

  switch (preset) {
    case "establishing_crane":
      // Sweeping crane descent from high sky down to hero ground plane
      panX = interpolate(ease, [0, 1], [-38 * intensity, 26 * intensity]);
      panY = interpolate(ease, [0, 1], [-58 * intensity, 10 * intensity]);
      zoom = interpolate(ease, [0, 1], [1.04, 1.15]);
      break;
    case "dialogue_ots":
      // Intimate medium close-up push on speaker with foreground bokeh
      panX = interpolate(ease, [0, 1], [-18 * intensity, 14 * intensity]);
      panY = interpolate(ease, [0, 1], [6, -4]);
      zoom = interpolate(ease, [0, 1], [1.14, 1.24]);
      break;
    case "mcu_speaker":
      // True cinema Medium Close-Up framing upper body & expressive face
      panX = interpolate(ease, [0, 1], [-12 * intensity, 10 * intensity]);
      panY = interpolate(ease, [0, 1], [4, -4]);
      zoom = interpolate(ease, [0, 1], [1.42, 1.56]);
      break;
    case "dramatic_dolly":
      // Emotional crescendo dolly push-in
      panX = interpolate(ease, [0, 1], [-8 * intensity, 8 * intensity]);
      panY = interpolate(ease, [0, 1], [12 * intensity, -8 * intensity]);
      zoom = interpolate(ease, [0, 1], [1.06, 1.36]);
      break;
    case "pan_reveal":
      // Smooth horizontal director pan revealing the subject from environment
      panX = interpolate(easeOut, [0, 1], [-95 * intensity, 22 * intensity]);
      panY = interpolate(ease, [0, 1], [-10, 4]);
      zoom = interpolate(ease, [0, 1], [1.12, 1.16]);
      break;
    case "dolly_track":
      // Lateral tracking dolly following moving subject (foreground whips past!)
      panX = interpolate(p, [0, 1], [-110 * intensity, 125 * intensity]);
      panY = Math.sin(t * 2.2) * 3.5;
      zoom = interpolate(ease, [0, 1], [1.08, 1.14]);
      break;
    case "hero_low_angle":
      // Dramatic slow push with ominous Dutch tilt
      panX = interpolate(ease, [0, 1], [12 * intensity, -14 * intensity]);
      panY = interpolate(ease, [0, 1], [18 * intensity, -8 * intensity]);
      zoom = interpolate(ease, [0, 1], [1.06, 1.22]);
      rollDeg = interpolate(ease, [0, 1], [-0.8 * intensity, 2.2 * intensity]);
      break;
    case "pull_back_finale":
      // Grand theatrical pullback from couple/hero to epic wide scale
      panX = interpolate(ease, [0, 1], [0, 0]);
      panY = interpolate(ease, [0, 1], [24 * intensity, -18 * intensity]);
      zoom = interpolate(ease, [0, 1], [1.26, 1.02]);
      break;
    case "tension_handheld":
      // Restless documentary-style handheld tension push
      panX = interpolate(ease, [0, 1], [-12 * intensity, 16 * intensity]);
      panY = interpolate(ease, [0, 1], [8, -8]);
      zoom = interpolate(ease, [0, 1], [1.1, 1.24]);
      rollDeg = interpolate(ease, [0, 1], [-0.6, 1.3]);
      break;
    case "slow_push_in":
    default:
      panX = interpolate(ease, [0, 1], [-16 * intensity, 16 * intensity]);
      panY = interpolate(ease, [0, 1], [8 * intensity, -6 * intensity]);
      zoom = interpolate(ease, [0, 1], [1.02, 1.15]);
      break;
  }

  const focusDepth = rackFocus
    ? interpolate(ease, [0, 1], [rackFocus[0], rackFocus[1]])
    : 1.0;

  return (
    <CameraCtx.Provider
      value={{
        panX: panX + hhX,
        panY: panY + hhY,
        zoom,
        rollDeg: rollDeg + hhRoll,
        focusX,
        focusY,
        focusDepth,
        aperture,
      }}
    >
      {children}
    </CameraCtx.Provider>
  );
};

/**
 * Depth-Aware Multi-Plane Parallax Layer (`<DepthLayer>`):
 * Place inside an `<svg>` wrapped by `<CinemaStageCamera>`.
 * Automatically applies true depth parallax (`far=0.24`, `mid=0.62`, `hero=1.0`, `fore=1.52`)
 * and physical shallow-DoF blur to foreground/background framing elements.
 */
export const DepthLayer: React.FC<{
  depth: DepthBand;
  /** Optional override to keep a layer crisp or add extra bokeh */
  blurScale?: number;
  children: React.ReactNode;
}> = ({ depth, blurScale = 1.0, children }) => {
  const cam = useContext(CameraCtx);
  const mult = DEPTH_PARALLAX[depth];

  // Differential parallax translation & depth-scaled zoom around focus point
  const tx = -cam.panX * mult;
  const ty = -cam.panY * mult;
  const z = 1 + (cam.zoom - 1) * (0.35 + mult * 0.65);

  const coc = Math.abs(mult - cam.focusDepth) * cam.aperture * blurScale;
  const blurPx = coc < 0.6 ? 0 : Math.min(12, coc);

  const transform = `translate(${(cam.focusX + tx).toFixed(2)}, ${(cam.focusY + ty).toFixed(2)}) rotate(${cam.rollDeg.toFixed(2)}) scale(${z.toFixed(4)}) translate(${(-cam.focusX).toFixed(2)}, ${(-cam.focusY).toFixed(2)})`;

  return (
    <g
      data-depth={depth}
      transform={transform}
      style={blurPx > 0 ? { filter: `blur(${blurPx.toFixed(2)}px)` } : undefined}
    >
      {children}
    </g>
  );
};
