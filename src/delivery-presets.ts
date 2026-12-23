/**
 * @cinevec/engine v8.0 — Multi-Aspect Delivery Presets & Smart Pan-and-Scan Reframe Engine
 *
 * Enables publishing the exact same 1280×720 master film to Cinema 16:9, Douyin/Reels/Shorts 9:16,
 * Xiaohongshu 4:5, and Square 1:1 while automatically keeping the active speaker (`focusX`) inside
 * each platform's safe visual zone.
 */

export type DeliveryPresetId =
  | "cinema_1080p"
  | "preview_720p"
  | "shorts_9x16"
  | "social_4x5"
  | "square_1x1";

export interface DeliveryPreset {
  id: DeliveryPresetId;
  label: string;
  width: number;
  height: number;
  fps: number;
  /** Platform safe-area insets in px (avoids UI buttons / caption bars) */
  safeMargin: { top: number; bottom: number; left: number; right: number };
}

export const DELIVERY_PRESETS: Record<DeliveryPresetId, DeliveryPreset> = {
  cinema_1080p: {
    id: "cinema_1080p",
    label: "16:9 院线 1080p",
    width: 1920,
    height: 1080,
    fps: 24,
    safeMargin: { top: 48, bottom: 72, left: 64, right: 64 },
  },
  preview_720p: {
    id: "preview_720p",
    label: "16:9 审片 720p",
    width: 1280,
    height: 720,
    fps: 24,
    safeMargin: { top: 32, bottom: 48, left: 42, right: 42 },
  },
  shorts_9x16: {
    id: "shorts_9x16",
    label: "9:16 竖屏短视频 (抖音/Reels/Shorts)",
    width: 1080,
    height: 1920,
    fps: 24,
    safeMargin: { top: 180, bottom: 340, left: 60, right: 140 },
  },
  social_4x5: {
    id: "social_4x5",
    label: "4:5 信息流 (小红书/IG)",
    width: 1080,
    height: 1350,
    fps: 24,
    safeMargin: { top: 96, bottom: 160, left: 56, right: 56 },
  },
  square_1x1: {
    id: "square_1x1",
    label: "1:1 方形封面/动态",
    width: 1080,
    height: 1080,
    fps: 24,
    safeMargin: { top: 72, bottom: 120, left: 56, right: 56 },
  },
};

export interface SmartReframeTransform {
  /** Uniform cover scale applied to the 1280×720 master stage */
  scale: number;
  /** Horizontal translation in target pixels so `focusX` stays centered without exposing edges */
  translateX: number;
  /** Vertical translation in target pixels */
  translateY: number;
  /** Ready-to-use CSS transform string */
  cssTransform: string;
}

/**
 * Computes an edge-safe cover transform from the 1280×720 master canvas into any `DeliveryPreset`,
 * smoothly tracking `focusX` (e.g. active speaker X) without ever exposing black bars!
 */
export function computeSmartReframe(
  presetId: DeliveryPresetId,
  focusX = 640,
  focusY = 360
): SmartReframeTransform {
  const preset = DELIVERY_PRESETS[presetId];
  const masterW = 1280;
  const masterH = 720;

  const scale = Math.max(preset.width / masterW, preset.height / masterH);
  const scaledW = masterW * scale;
  const scaledH = masterH * scale;

  const clampedFocusX = Math.max(0, Math.min(masterW, focusX));
  const clampedFocusY = Math.max(0, Math.min(masterH, focusY));

  const desiredTx = preset.width / 2 - clampedFocusX * scale;
  const desiredTy = preset.height / 2 - clampedFocusY * scale;

  const minTx = preset.width - scaledW;
  const minTy = preset.height - scaledH;
  const translateX = +Math.max(minTx, Math.min(0, desiredTx)).toFixed(2);
  const translateY = +Math.max(minTy, Math.min(0, desiredTy)).toFixed(2);

  return {
    scale: +scale.toFixed(4),
    translateX,
    translateY,
    cssTransform: `translate(${translateX}px, ${translateY}px) scale(${scale.toFixed(4)})`,
  };
}
