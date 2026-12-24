import React, { useEffect, useRef, useState } from "react";
import { useCurrentFrame, useVideoConfig, delayRender, continueRender } from "remotion";
import * as spine from "@esotericsoftware/spine-canvas";

export interface SpineActorProps {
  /** URL or staticFile() path to Spine skeleton `.json` */
  skeletonUrl: string;
  /** URL or staticFile() path to Spine `.atlas` */
  atlasUrl: string;
  /** Animation name to play deterministically at `useCurrentFrame()` */
  animation: string;
  /** Optional Spine Skin name for instant character skin swapping! */
  skin?: string;
  /** Horizontal facing direction (1 = right, -1 = left) */
  facing?: 1 | -1;
  /** Uniform character scale (default 0.65) */
  scale?: number;
  /** Playback speed multiplier (default 1.0) */
  speed?: number;
  /** Whether animation loops (default true) */
  loop?: boolean;
  /** Optional canvas pixel dimensions (default 640x640) */
  width?: number;
  height?: number;
  /** Ground baseline offset from bottom of canvas in px (default 40) */
  groundPadding?: number;
  /** Optional CSS style for positioning over Remotion stages */
  style?: React.CSSProperties;
}

interface LoadedSpineBundle {
  skeletonData: spine.SkeletonData;
  atlas: spine.TextureAtlas;
}

const bundleCache = new Map<string, Promise<LoadedSpineBundle>>();

async function loadSpineBundle(skeletonUrl: string, atlasUrl: string): Promise<LoadedSpineBundle> {
  const key = `${skeletonUrl}|${atlasUrl}`;
  const existing = bundleCache.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const assetManager = new spine.AssetManager("");
    assetManager.loadText(skeletonUrl);
    assetManager.loadTextureAtlas(atlasUrl);

    await new Promise<void>((resolve, reject) => {
      const started = Date.now();
      const tick = () => {
        if (assetManager.hasErrors()) {
          reject(new Error(JSON.stringify(assetManager.getErrors())));
          return;
        }
        if (assetManager.isLoadingComplete()) {
          resolve();
          return;
        }
        if (Date.now() - started > 20000) {
          reject(new Error(`Timeout loading Spine assets: ${key}`));
          return;
        }
        setTimeout(tick, 20);
      };
      tick();
    });

    const atlas = assetManager.require(atlasUrl) as spine.TextureAtlas;
    const atlasLoader = new spine.AtlasAttachmentLoader(atlas);
    const skeletonJson = new spine.SkeletonJson(atlasLoader);
    const rawJson = assetManager.require(skeletonUrl) as string;
    const skeletonData = skeletonJson.readSkeletonData(JSON.parse(rawJson));
    return { skeletonData, atlas };
  })();

  bundleCache.set(key, promise);
  return promise;
}

/**
 * `<SpineActor>` — Deterministic Frame-Locked Spine 4.2 Vector/Mesh Character Renderer.
 *
 * Bridges Esoteric Software's official `@esotericsoftware/spine-canvas` runtime directly
 * to Remotion's integer `useCurrentFrame()` timeline:
 *  - Zero async drift during headless rendering (`delayRender` / `continueRender` guarded).
 *  - Instant runtime Skin Swapping via `skin="..."` prop.
 *  - 100% deterministic animation scrubbing at any FPS.
 */
export const SpineActor: React.FC<SpineActorProps> = ({
  skeletonUrl,
  atlasUrl,
  animation,
  skin,
  facing = 1,
  scale = 0.65,
  speed = 1.0,
  loop = true,
  width = 640,
  height = 640,
  groundPadding = 40,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bundle, setBundle] = useState<LoadedSpineBundle | null>(null);
  const handleRef = useRef<number | null>(null);

  if (handleRef.current === null && !bundle) {
    handleRef.current = delayRender(`Loading SpineActor: ${skeletonUrl}`);
  }

  useEffect(() => {
    let cancelled = false;
    loadSpineBundle(skeletonUrl, atlasUrl)
      .then((loaded) => {
        if (cancelled) return;
        setBundle(loaded);
        if (handleRef.current !== null) {
          continueRender(handleRef.current);
          handleRef.current = null;
        }
      })
      .catch((err) => {
        console.error("[SpineActor] Load error:", err);
        if (handleRef.current !== null) {
          continueRender(handleRef.current);
          handleRef.current = null;
        }
      });
    return () => {
      cancelled = true;
    };
  }, [skeletonUrl, atlasUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bundle) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const skeleton = new spine.Skeleton(bundle.skeletonData);
    if (skin) {
      skeleton.setSkinByName(skin);
    } else if (bundle.skeletonData.defaultSkin) {
      skeleton.setSkin(bundle.skeletonData.defaultSkin);
    }
    skeleton.setSlotsToSetupPose();

    const stateData = new spine.AnimationStateData(bundle.skeletonData);
    const state = new spine.AnimationState(stateData);
    const entry = state.setAnimation(0, animation, loop);
    if (entry) {
      entry.trackTime = (frame / Math.max(1, fps)) * speed;
    }

    state.update(0);
    state.apply(skeleton);

    skeleton.scaleX = facing * scale;
    skeleton.scaleY = -scale;
    skeleton.x = width / 2;
    skeleton.y = height - groundPadding;
    skeleton.updateWorldTransform(spine.Physics.update);

    ctx.clearRect(0, 0, width, height);
    const renderer = new spine.SkeletonRenderer(ctx);
    renderer.triangleRendering = true;
    renderer.draw(skeleton);
  }, [bundle, frame, fps, animation, skin, facing, scale, speed, loop, width, height, groundPadding]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      data-actor="spine"
      data-animation={animation}
      data-skin={skin ?? "default"}
      style={{
        display: "block",
        pointerEvents: "none",
        ...style,
      }}
    />
  );
};
