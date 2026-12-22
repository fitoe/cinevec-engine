import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CinemaOpticsLayer, type CinemaOpticsProps } from "./cinema-optics";

export type Camera3DPreset = "orbit_push" | "dutch_arc" | "crane_reveal" | "dolly_in";

export interface Stage25DCameraSpec {
  preset?: Camera3DPreset;
  fov?: number;
  startPos?: [number, number, number];
  endPos?: [number, number, number];
  startLookAt?: [number, number, number];
  endLookAt?: [number, number, number];
  startRoll?: number;
  endRoll?: number;
}

export interface Stage25DProps {
  /** Background hex color */
  backgroundColor?: string;
  /** Exponential atmospheric fog color & density */
  fogColor?: string;
  fogDensity?: number;
  /** 3D camera rig preset or explicit start/end keyframes */
  camera?: Stage25DCameraSpec;
  /** Floating 3D dust / ember particle count */
  dustCount?: number;
  /** Primary & secondary dust colors */
  dustColors?: [string, string];
  /** Optional CinemaOptics post-processing overlay (Hybrid Ultimate Mode!) */
  optics?: Omit<CinemaOpticsProps, "frame" | "children"> | false;
  /** Three.js scene children (2.5D upright vector planes, lights, props) */
  children: React.ReactNode;
}

const CameraRig3D: React.FC<{
  frame: number;
  total: number;
  spec: Stage25DCameraSpec;
}> = ({ frame, total, spec }) => {
  const { camera } = useThree();
  const p = frame / Math.max(1, total - 1);
  const e = Easing.inOut(Easing.cubic)(p);
  const preset = spec.preset ?? "orbit_push";

  const defaults: Record<
    Camera3DPreset,
    {
      sPos: [number, number, number];
      ePos: [number, number, number];
      sLook: [number, number, number];
      eLook: [number, number, number];
      sRoll: number;
      eRoll: number;
    }
  > = {
    orbit_push: { sPos: [-1.4, 1.65, 7.6], ePos: [0.55, 1.48, 5.4], sLook: [0.5, 1.65, -1.2], eLook: [0.25, 1.72, -1.2], sRoll: -0.015, eRoll: 0.03 },
    dutch_arc: { sPos: [-1.8, 1.4, 6.8], ePos: [1.2, 1.75, 5.9], sLook: [0, 1.6, -1.0], eLook: [0, 1.65, -1.0], sRoll: -0.04, eRoll: 0.065 },
    crane_reveal: { sPos: [0, 3.6, 8.2], ePos: [0, 1.55, 5.8], sLook: [0, 1.8, -1.5], eLook: [0, 1.5, -1.0], sRoll: 0, eRoll: 0 },
    dolly_in: { sPos: [0, 1.65, 8.0], ePos: [0, 1.6, 5.1], sLook: [0, 1.65, -1.2], eLook: [0, 1.65, -1.2], sRoll: 0, eRoll: 0.012 },
  };

  const d = defaults[preset];
  const sPos = spec.startPos ?? d.sPos;
  const ePos = spec.endPos ?? d.ePos;
  const sLook = spec.startLookAt ?? d.sLook;
  const eLook = spec.endLookAt ?? d.eLook;

  camera.position.set(
    interpolate(e, [0, 1], [sPos[0], ePos[0]]),
    interpolate(e, [0, 1], [sPos[1], ePos[1]]),
    interpolate(e, [0, 1], [sPos[2], ePos[2]])
  );
  camera.lookAt(
    interpolate(e, [0, 1], [sLook[0], eLook[0]]),
    interpolate(e, [0, 1], [sLook[1], eLook[1]]),
    interpolate(e, [0, 1], [sLook[2], eLook[2]])
  );
  camera.rotation.z += interpolate(e, [0, 1], [spec.startRoll ?? d.sRoll, spec.endRoll ?? d.eRoll]);
  return null;
};

const AtmosphericDust3D: React.FC<{
  frame: number;
  count: number;
  colors: [string, string];
}> = ({ frame, count, colors }) => {
  const t = frame / 24;
  const particles = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        x: (((i * 73.1) % 100) / 100 - 0.5) * 11,
        y: (((i * 39.7) % 100) / 100) * 4.5 + 0.3,
        z: (((i * 51.3) % 100) / 100 - 0.5) * 8,
        size: 0.022 + (i % 4) * 0.013,
        color: i % 3 === 0 ? colors[0] : colors[1],
      })),
    [count, colors[0], colors[1]]
  );

  return (
    <group>
      {particles.map((pt, i) => (
        <mesh
          key={i}
          position={[
            pt.x + Math.sin(t * 0.8 + i) * 0.18,
            pt.y + ((t * 0.14 + i * 0.1) % 1.4) - 0.5,
            pt.z,
          ]}
        >
          <sphereGeometry args={[pt.size, 8, 8]} />
          <meshBasicMaterial color={pt.color} transparent opacity={0.65} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Hybrid Ultimate Cinema Stage:
 * True 3D Three.js HD-2D Perspective Stage (real lights, reflective floor, 3D fog, arc camera)
 * automatically composited through <CinemaOpticsLayer> (halation, god rays, anamorphic flare, 35mm grain, LUT).
 * Full-bleed 16:9 — ZERO black bars, ZERO corner labels.
 */
export const Stage25D: React.FC<Stage25DProps> = ({
  backgroundColor = "#070512",
  fogColor = "#0b071e",
  fogDensity = 0.085,
  camera = {},
  dustCount = 44,
  dustColors = ["#ffd480", "#78dcff"],
  optics = {},
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();

  const canvasNode = (
    <AbsoluteFill style={{ backgroundColor }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        camera={{
          fov: camera.fov ?? 42,
          near: 0.1,
          far: 60,
          position: camera.startPos ?? [-1.4, 1.65, 7.6],
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.2,
        }}
      >
        <CameraRig3D frame={frame} total={durationInFrames} spec={camera} />
        <color attach="background" args={[backgroundColor]} />
        <fogExp2 attach="fog" args={[fogColor, fogDensity]} />
        {children}
        {dustCount > 0 && <AtmosphericDust3D frame={frame} count={dustCount} colors={dustColors} />}
      </ThreeCanvas>
    </AbsoluteFill>
  );

  if (optics === false) {
    return canvasNode;
  }

  return (
    <CinemaOpticsLayer
      frame={frame}
      lut={optics.lut ?? "noir_gothic"}
      grain={optics.grain ?? 0.08}
      godRays={optics.godRays ?? 0.55}
      lightX={optics.lightX ?? 640}
      lightY={optics.lightY ?? 90}
      rayColor={optics.rayColor ?? "#88d4ff"}
      halationColor={optics.halationColor ?? "#ffbe6b"}
      halation={optics.halation ?? 0.45}
      anamorphicFlare={optics.anamorphicFlare ?? 0.42}
      flareColor={optics.flareColor ?? "#5fd4ff"}
      vignette={optics.vignette ?? 0.58}
      bokehCount={optics.bokehCount ?? 14}
    >
      {canvasNode}
    </CinemaOpticsLayer>
  );
};
