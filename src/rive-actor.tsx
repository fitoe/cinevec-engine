import React, { useEffect, useRef, useState } from "react";
import { useCurrentFrame, useVideoConfig, delayRender, continueRender, staticFile } from "remotion";
import RiveCanvas, { RiveCanvas as RiveRuntime } from "@rive-app/canvas-advanced";

export type RiveFraming = "full" | "medium" | "closeup";

export interface RiveActorProps {
  /** Path to `.riv` file (e.g. `staticFile("rive/marty.riv")`) */
  src: string;
  /** Optional custom path to local `rive.wasm` (defaults to `staticFile("rive/rive.wasm")`) */
  wasmUrl?: string;
  /** Optional artboard name (defaults to defaultArtboard) */
  artboard?: string;
  /** Linear animation name (if not using stateMachine) */
  animation?: string;
  /** State machine name (takes precedence over `animation`) */
  stateMachine?: string;
  /** State machine inputs (boolean / number) applied deterministically each frame */
  inputs?: Record<string, boolean | number>;
  /** Cinema framing preset: full body, medium half-body, or face close-up */
  framing?: RiveFraming;
  /** Canvas pixel dimensions */
  width?: number;
  height?: number;
  /** Optional container style (for positioning over Remotion SVG stages) */
  style?: React.CSSProperties;
}

// Singleton runtime & binary caches for instant scrubbing
let runtimePromise: Promise<RiveRuntime> | null = null;
const bufferCache = new Map<string, Promise<Uint8Array>>();

function getRuntime(wasmUrl: string): Promise<RiveRuntime> {
  if (!runtimePromise) {
    runtimePromise = (RiveCanvas as any)({
      locateFile: () => wasmUrl,
    });
  }
  return runtimePromise;
}

function getRivBytes(src: string): Promise<Uint8Array> {
  let p = bufferCache.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to fetch Rive asset: ${src} (${r.status})`);
        return r.arrayBuffer();
      })
      .then((ab) => new Uint8Array(ab));
    bufferCache.set(src, p);
  }
  return p;
}

const FRAMING_TRANSFORM: Record<RiveFraming, string> = {
  full: "scale(1) translateY(0%)",
  medium: "scale(1.55) translateY(14%)",
  closeup: "scale(2.35) translateY(24%)",
};

/**
 * `<RiveActor>` — Deterministic Frame-Driven Rive Vector Character Renderer for Remotion & `@cinevec/engine`.
 *
 * Bridges Rive's WASM Skeletal/Mesh State Machine engine to Remotion's integer `useCurrentFrame()` timeline:
 *  - Zero async drift during headless MP4 rendering (`delayRender` / `continueRender` guarded).
 *  - Works 100% offline via local `public/rive/rive.wasm`.
 *  - Supports live State Machine inputs (`isHappy`, `isSad`, `speaking`, etc.) + `full / medium / closeup` framing.
 */
export const RiveActor: React.FC<RiveActorProps> = ({
  src,
  wasmUrl,
  artboard: artboardName,
  animation: animationName,
  stateMachine: smName,
  inputs,
  framing = "full",
  width = 520,
  height = 520,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const handleRef = useRef<number | null>(null);
  if (handleRef.current === null) {
    handleRef.current = delayRender(`Loading RiveActor: ${src}`);
  }

  const resolvedWasm = wasmUrl || staticFile("rive/rive.wasm");
  const fileRef = useRef<{ runtime: RiveRuntime; file: any } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getRuntime(resolvedWasm), getRivBytes(src)])
      .then(async ([runtime, bytes]) => {
        if (cancelled) return;
        const file = await runtime.load(bytes);
        if (cancelled) {
          file.delete();
          return;
        }
        fileRef.current = { runtime, file };
        setReady(true);
      })
      .catch((err) => {
        console.error("[RiveActor] Load error:", err);
        if (handleRef.current !== null) {
          continueRender(handleRef.current);
          handleRef.current = null;
        }
      });
    return () => {
      cancelled = true;
      if (fileRef.current?.file) {
        try {
          fileRef.current.file.delete();
        } catch {}
        fileRef.current = null;
      }
    };
  }, [src, resolvedWasm]);

  useEffect(() => {
    if (!ready || !fileRef.current || !canvasRef.current) return;
    const { runtime, file } = fileRef.current;
    const canvas = canvasRef.current;
    const renderer = runtime.makeRenderer(canvas);
    const ab = artboardName ? file.artboardByName(artboardName) : file.defaultArtboard();
    if (!ab) return;

    const dt = 1 / Math.max(1, fps);
    const steps = Math.max(1, frame + 1);

    let smInst: any = null;
    let animInst: any = null;

    if (smName) {
      const sm = ab.stateMachineByName(smName);
      if (sm) {
        smInst = new runtime.StateMachineInstance(sm, ab);
        if (inputs) {
          const count = smInst.inputCount();
          for (let i = 0; i < count; i++) {
            const inp = smInst.input(i);
            if (inp && Object.prototype.hasOwnProperty.call(inputs, inp.name)) {
              const val = inputs[inp.name];
              if (typeof val === "boolean" && inp.asBool) inp.asBool().value = val;
              else if (typeof val === "number" && inp.asNumber) inp.asNumber().value = val;
            }
          }
        }
        // Deterministic frame-accurate stepping
        for (let s = 0; s < steps; s++) {
          smInst.advance(dt);
          ab.advance(dt);
        }
      }
    } else {
      const anim = animationName ? ab.animationByName(animationName) : ab.animationByIndex(0);
      if (anim) {
        animInst = new runtime.LinearAnimationInstance(anim, ab);
        const t = frame / Math.max(1, fps);
        animInst.advance(t);
        animInst.apply(1.0);
        ab.advance(dt);
      }
    }

    if (typeof (renderer as any).beginFrame === "function") {
      (renderer as any).beginFrame(true);
    } else {
      renderer.clear();
    }
    renderer.save();
    renderer.align(
      runtime.Fit.contain,
      runtime.Alignment.center,
      { minX: 0, minY: 0, maxX: width, maxY: height },
      ab.bounds
    );
    ab.draw(renderer);
    renderer.restore();
    if (typeof (renderer as any).flush === "function") {
      (renderer as any).flush();
    }
    if (typeof (runtime as any).resolveAnimationFrame === "function") {
      (runtime as any).resolveAnimationFrame();
    }

    if (smInst) smInst.delete();
    if (animInst) animInst.delete();
    ab.delete();
    if (typeof (renderer as any).delete === "function") {
      (renderer as any).delete();
    }

    // Release Remotion delayRender ONLY AFTER the canvas pixels have actually been drawn!
    if (handleRef.current !== null) {
      continueRender(handleRef.current);
      handleRef.current = null;
    }
  }, [ready, frame, fps, artboardName, animationName, smName, JSON.stringify(inputs || {}), width, height]);

  return (
    <div
      style={{
        width,
        height,
        overflow: "hidden",
        pointerEvents: "none",
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          width: "100%",
          height: "100%",
          transform: FRAMING_TRANSFORM[framing],
          transformOrigin: "center center",
        }}
      />
    </div>
  );
};
