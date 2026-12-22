/**
 * @cinevec/engine/camera — Cinemachine-Inspired Virtual Camera & Disney Multi-Plane Parallax Engine
 */
import { noise2D } from "@remotion/noise";

export interface CameraImpulseSpec {
  at: number;
  strength?: number;
  decaySec?: number;
}

export interface CinemaCameraInput {
  frame: number;
  fps: number;
  durationInFrames: number;
  seed: string;
  zoom?: [number, number];
  panX?: [number, number];
  panY?: [number, number];
  handheld?: number;
  impulse?: CameraImpulseSpec | null;
}

export interface CinemaCameraState {
  zoom: number;
  x: number;
  y: number;
  rollDeg: number;
}

export function dampedSpringProgress(p: number): number {
  const c = Math.max(0, Math.min(1, p));
  const smooth = c * c * (3 - 2 * c);
  const settle = 1 - Math.exp(-5.2 * c) * (1 + 5.2 * c * 0.45);
  return smooth * 0.55 + Math.min(1, settle) * 0.45;
}

export function evaluateCinemaCamera(input: CinemaCameraInput): CinemaCameraState {
  const {
    frame,
    fps,
    durationInFrames,
    seed,
    zoom = [1.0, 1.06],
    panX = [0, 0],
    panY = [0, 0],
    handheld = 0.28,
    impulse = null,
  } = input;

  const p = frame / Math.max(1, durationInFrames - 1);
  const sp = dampedSpringProgress(p);
  const t = frame / Math.max(1, fps);

  const curZoom = zoom[0] + (zoom[1] - zoom[0]) * sp;
  let x = panX[0] + (panX[1] - panX[0]) * sp;
  let y = panY[0] + (panY[1] - panY[0]) * sp;
  let rollDeg = 0;

  if (handheld > 0.001) {
    const nx = noise2D(`${seed}_x`, t * 0.42, 0.17);
    const ny = noise2D(`${seed}_y`, t * 0.36, 1.31);
    const nr = noise2D(`${seed}_r`, t * 0.28, 2.73);
    x += nx * 9.5 * handheld;
    y += ny * 6.0 * handheld;
    rollDeg += nr * 0.42 * handheld;
  }

  if (impulse && p >= impulse.at) {
    const dt = (p - impulse.at) * (durationInFrames / Math.max(1, fps));
    const decay = impulse.decaySec ?? 0.55;
    if (dt < decay * 2.2) {
      const env = Math.exp((-dt * 4.5) / decay);
      const strength = impulse.strength ?? 14;
      x += Math.sin(dt * 42) * strength * env;
      y += Math.cos(dt * 36) * strength * 0.72 * env;
      rollDeg += Math.sin(dt * 30) * (strength * 0.09) * env;
    }
  }

  return {
    zoom: Number(curZoom.toFixed(4)),
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    rollDeg: Number(rollDeg.toFixed(3)),
  };
}

export function planeTransform(cam: CinemaCameraState, depth = 1.0): string {
  const z = 1 + (cam.zoom - 1) * (0.35 + 0.65 * depth);
  const tx = -cam.x * depth;
  const ty = -cam.y * depth;
  const r = cam.rollDeg * (0.5 + 0.5 * depth);
  return `translate(640,360) rotate(${r.toFixed(3)}) scale(${z.toFixed(4)}) translate(${(-640 + tx).toFixed(2)},${(-360 + ty).toFixed(2)})`;
}
