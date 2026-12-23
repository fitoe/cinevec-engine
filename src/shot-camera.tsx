import React from "react";

/**
 * Cinema Shot Framing & 3-Tier Character LOD System (`@cinevec/engine/shot-camera`)
 *
 * Enforces real film grammar:
 *  - WS / FS (Wide / Full Shot)       -> "full"    LOD (FullBodyRig grounded 4-limb walk & crowd scale)
 *  - MS / MCU (Medium / Med Close-Up) -> "medium"  LOD (High-detail half-body: crisp face, collar, 5-viseme mouth, IK gestures)
 *  - CU / ECU (Close-Up / Macro ECU)  -> "closeup" LOD (High-detail head/face portrait or native macro ECU)
 */
export type ShotFraming = "WS" | "FS" | "MS" | "MCU" | "CU" | "ECU";
export type CharacterLodTier = "full" | "medium" | "closeup";

export function resolveCharacterLOD(framing: ShotFraming): CharacterLodTier {
  if (framing === "WS" || framing === "FS") return "full";
  if (framing === "MS" || framing === "MCU") return "medium";
  return "closeup";
}

export interface ShotCameraProps {
  framing: ShotFraming;
  /** Target focal point in 1280x720 stage coordinates (defaults to center 640, 360) */
  focusX?: number;
  focusY?: number;
  /** Subtle normalized progress 0..1 for gentle cinema push/pull */
  progress?: number;
  /** Gentle zoom push amount (kept strictly safe <= 1.25x to avoid decapitation crops) */
  push?: number;
  children: React.ReactNode;
}

const FRAMING_BASE_ZOOM: Record<ShotFraming, number> = {
  WS: 1.0,
  FS: 1.0,
  MS: 1.04,
  MCU: 1.12,
  CU: 1.22,
  ECU: 1.0, // ECU shots use native macro SVG art directly at 1.0x
};

export const ShotCamera: React.FC<ShotCameraProps> = ({
  framing,
  focusX = 640,
  focusY = 360,
  progress = 0,
  push = 0.04,
  children,
}) => {
  const z = Math.min(1.45, FRAMING_BASE_ZOOM[framing] + progress * push);
  return (
    <g transform={`translate(${focusX}, ${focusY}) scale(${z.toFixed(4)}) translate(${-focusX}, ${-focusY})`}>
      {children}
    </g>
  );
};

export interface CharacterLODProps {
  framing: ShotFraming;
  renderFull: () => React.ReactNode;
  renderMedium: () => React.ReactNode;
  renderCloseup?: () => React.ReactNode;
}

/**
 * Automatically selects the appropriate Character LOD tier based on the active ShotFraming.
 */
export const CharacterLOD: React.FC<CharacterLODProps> = ({
  framing,
  renderFull,
  renderMedium,
  renderCloseup,
}) => {
  const tier = resolveCharacterLOD(framing);
  if (tier === "full") return <>{renderFull()}</>;
  if (tier === "closeup" && renderCloseup) return <>{renderCloseup()}</>;
  return <>{renderMedium()}</>;
};
