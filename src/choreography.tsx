import React from "react";
import { FullBodyRig, type CharacterSkin, type RigAction, type RigEmotion } from "./full-body-rig";
import type { ComposerVoiceCue } from "./film-composer";
import { evaluateSpeechEnvelope } from "./audio-sync";

export interface WalkPathSpec {
  fromX: number;
  toX: number;
  startTime?: number;
  duration: number;
  gait?: "walk" | "run";
  arriveAction?: RigAction;
}

export interface WalkPathState {
  x: number;
  facing: 1 | -1;
  action: RigAction;
  arrived: boolean;
}

/**
 * Automated Locomotion Choreography (`evaluateWalkPath`):
 * Smoothly moves a character from `fromX` to `toX` over `duration` seconds,
 * automatically faces the travel direction, and automatically transitions from
 * `"walk"`/`"run"` to `arriveAction` (`"idle"`) the exact frame they arrive —
 * permanently eliminating "moonwalking in place after arrival"!
 */
export function evaluateWalkPath(t: number, spec: WalkPathSpec): WalkPathState {
  const start = spec.startTime ?? 0;
  const dur = Math.max(0.001, spec.duration);
  const rawP = (t - start) / dur;
  const facing: 1 | -1 = spec.toX >= spec.fromX ? 1 : -1;

  if (rawP <= 0) {
    return { x: spec.fromX, facing, action: spec.arriveAction ?? "idle", arrived: false };
  }
  if (rawP >= 1) {
    return { x: spec.toX, facing, action: spec.arriveAction ?? "idle", arrived: true };
  }

  // Smooth cubic ease-in-out
  const ease = rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;
  const x = spec.fromX + (spec.toX - spec.fromX) * ease;
  return {
    x: +x.toFixed(2),
    facing,
    action: spec.gait ?? "walk",
    arrived: false,
  };
}

export interface TwoShotActor {
  speakerName: string;
  x: number;
  skin: CharacterSkin;
  scale?: number;
  emotion?: RigEmotion;
  idleAction?: RigAction;
  handProp?: React.ReactNode;
}

export interface TwoShotDialogueProps {
  left: TwoShotActor;
  right: TwoShotActor;
  groundY: number;
  globalFrame: number;
  t: number;
  voiceCues: ComposerVoiceCue[];
}

/**
 * Declarative Two-Shot Dialogue Choreography (`<TwoShotDialogue>`):
 * Automatically cross-links `lookAtX` (both actors always face each other in 3/4 view),
 * drives lip-sync from `voiceCues` via `evaluateSpeechEnvelope`, and automatically
 * switches each actor between `"talk"` and `idleAction` based on who is currently speaking!
 */
export const TwoShotDialogue: React.FC<TwoShotDialogueProps> = ({
  left,
  right,
  groundY,
  globalFrame,
  t,
  voiceCues,
}) => {
  const leftSpeak = evaluateSpeechEnvelope(globalFrame, voiceCues, left.speakerName);
  const rightSpeak = evaluateSpeechEnvelope(globalFrame, voiceCues, right.speakerName);

  return (
    <g data-choreography="two-shot-dialogue">
      <FullBodyRig
        x={left.x}
        groundY={groundY}
        lookAtX={right.x}
        t={t}
        action={leftSpeak > 0.05 ? "talk" : left.idleAction ?? "idle"}
        speaking={leftSpeak}
        emotion={left.emotion}
        scale={left.scale ?? 1}
        handProp={left.handProp}
        skin={left.skin}
      />
      <FullBodyRig
        x={right.x}
        groundY={groundY}
        lookAtX={left.x}
        t={t}
        action={rightSpeak > 0.05 ? "talk" : right.idleAction ?? "idle"}
        speaking={rightSpeak}
        emotion={right.emotion}
        scale={right.scale ?? 1}
        handProp={right.handProp}
        skin={right.skin}
      />
    </g>
  );
};
