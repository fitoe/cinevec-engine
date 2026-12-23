import React, { useId } from "react";
import { FullBodyRig, type CharacterSkin, type RigAction, type RigEmotion } from "./full-body-rig";
import { DirectionalCastShadow } from "./lighting-2d";

/**
 * @cinevec/engine v3.0 — Cinematic Shot Grammar & Blocking Engine
 *
 * Replaces flat puppet-theater "everyone standing at the same scale on y=540" staging with
 * real theatrical shot composition:
 *  - Over-the-Shoulder (OTS) Dialogue Framing (out-of-focus foreground back-view silhouette
 *    at scale 1.55 + sharp rule-of-thirds speaking subject with automatic eyeline lock)
 *  - Rule-of-Thirds Hero Composition Helper
 */

export interface OTSActorSpec {
  skin: CharacterSkin;
  action?: RigAction;
  emotion?: RigEmotion;
  speaking?: number;
  handProp?: React.ReactNode;
}

export interface OverTheShoulderShotProps {
  /** Which side of the frame holds the foreground listener's shoulder ("left" | "right") */
  foregroundSide: "left" | "right";
  /** Foreground character (rendered in out-of-focus `back` view at close scale) */
  foreground: OTSActorSpec;
  /** Background/midground speaking subject (rendered sharp at rule-of-thirds, facing foreground) */
  subject: OTSActorSpec;
  /** Time in seconds for animation */
  t: number;
  /** Scene light X for directional cast shadow on the subject (default 640) */
  lightX?: number;
  /** Scene light Y (default 120) */
  lightY?: number;
  /** Optional subject groundY (default 595) */
  subjectGroundY?: number;
  /** Optional subject scale (default 1.24 for cinematic MCU) */
  subjectScale?: number;
  /** Foreground optical defocus stdDeviation in px (default 4.2) */
  foregroundBlur?: number;
}

/**
 * Theatrical Over-the-Shoulder (OTS) Composition:
 * Automatically enforces the 180-degree eyeline rule, Rule-of-Thirds subject placement,
 * native SVG foreground depth-of-field blur, and grounded directional shadow.
 */
export const OverTheShoulderShot: React.FC<OverTheShoulderShotProps> = ({
  foregroundSide,
  foreground,
  subject,
  t,
  lightX = 640,
  lightY = 120,
  subjectGroundY = 595,
  subjectScale = 1.24,
  foregroundBlur = 4.2,
}) => {
  const uid = useId().replace(/:/g, "");
  const fgLeft = foregroundSide === "left";

  // Rule-of-thirds placement: subject sits at ~64% (or ~36%) looking directly toward the OTS listener
  const subjectX = fgLeft ? 810 : 470;
  const fgX = fgLeft ? 235 : 1045;
  const fgGroundY = 825; // Pushes foreground character into intimate shoulder/head framing
  const fgScale = 1.92;

  return (
    <g data-shot-grammar="over-the-shoulder" data-fg-side={foregroundSide}>
      <defs>
        <filter id={`otsBlur_${uid}`} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation={foregroundBlur} />
        </filter>
      </defs>

      {/* Sharp Midground Subject + Grounded Directional Cast Shadow */}
      <DirectionalCastShadow
        x={subjectX}
        groundY={subjectGroundY}
        lightX={lightX}
        lightY={lightY}
        height={175 * subjectScale}
      />
      <FullBodyRig
        x={subjectX}
        groundY={subjectGroundY}
        lookAtX={fgX}
        view="three_quarter"
        action={subject.action ?? (subject.speaking && subject.speaking > 0.05 ? "talk" : "idle")}
        emotion={subject.emotion ?? "neutral"}
        speaking={subject.speaking ?? 0}
        scale={subjectScale}
        t={t}
        handProp={subject.handProp}
        skin={subject.skin}
      />

      {/* Out-of-Focus Foreground Listener Shoulder/Head Silhouette (True Cinematic Depth) */}
      <g filter={`url(#otsBlur_${uid})`} opacity={0.94}>
        <FullBodyRig
          x={fgX}
          groundY={fgGroundY}
          facing={fgLeft ? 1 : -1}
          view="back"
          action={foreground.action ?? "idle"}
          emotion={foreground.emotion ?? "neutral"}
          speaking={foreground.speaking ?? 0}
          scale={fgScale}
          t={t}
          skin={foreground.skin}
        />
      </g>
    </g>
  );
};
