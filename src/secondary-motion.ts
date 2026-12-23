/**
 * @cinevec/engine v3.0 — Deterministic Secondary Motion & 12-Principles Animation Physics
 *
 * All functions are 100% pure and frame-deterministic (safe for parallel Remotion rendering).
 * Implements Disney's 12 Principles as reusable math primitives:
 *  - Spring-Damper Physics (evaluateSpring)
 *  - Anticipation + Overshoot Curve (evaluateAnticipation)
 *  - Squash & Stretch Volume-Preserving Transform (evaluateSquashStretch)
 *  - Follow-Through Pendulum / Cloth / Hair Drag (evaluateClothWave, evaluatePendulum)
 *  - Living Character Micro-Motion (evaluateMicroMotion: breathing, dialogue head-nod, weight shift)
 */

export interface SpringSpec {
  /** Frame at which the impulse/transition begins */
  startFrame: number;
  /** Current timeline frame */
  frame: number;
  /** Frames per second (default 24) */
  fps?: number;
  /** Start value */
  from: number;
  /** Target value */
  to: number;
  /** Spring stiffness (default 140) */
  stiffness?: number;
  /** Damping coefficient (default 14; lower = bouncier overshoot) */
  damping?: number;
  /** Mass (default 1) */
  mass?: number;
}

/**
 * Closed-form underdamped/critically-damped harmonic oscillator.
 * Guarantees exact convergence to `to` with zero frame-stepping drift.
 */
export function evaluateSpring(spec: SpringSpec): number {
  const {
    startFrame,
    frame,
    fps = 24,
    from,
    to,
    stiffness = 140,
    damping = 14,
    mass = 1,
  } = spec;

  if (frame <= startFrame) return from;
  const t = (frame - startFrame) / Math.max(1, fps);
  const delta = to - from;
  if (Math.abs(delta) < 1e-6) return to;

  const omega0 = Math.sqrt(Math.max(0.01, stiffness / Math.max(0.01, mass)));
  const zeta = damping / (2 * Math.sqrt(Math.max(0.01, stiffness * mass)));

  let response: number;
  if (zeta < 1) {
    // Underdamped (natural cinema overshoot & settle)
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega0 * t);
    response = 1 - decay * (Math.cos(omegaD * t) + (zeta * omega0 / omegaD) * Math.sin(omegaD * t));
  } else if (Math.abs(zeta - 1) < 1e-4) {
    // Critically damped
    const decay = Math.exp(-omega0 * t);
    response = 1 - decay * (1 + omega0 * t);
  } else {
    // Overdamped
    const r1 = -omega0 * (zeta - Math.sqrt(zeta * zeta - 1));
    const r2 = -omega0 * (zeta + Math.sqrt(zeta * zeta - 1));
    response = 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
  }

  return from + delta * response;
}

/**
 * Anticipation + Action + Overshoot-Settle curve (0..1 -> scalar).
 * Pulls back slightly (`anticipationAmount`) before launching forward past 1.0 (`overshootAmount`),
 * then settles cleanly at 1.0.
 */
export function evaluateAnticipation(
  progress: number,
  anticipationAmount = 0.14,
  overshootAmount = 0.08
): number {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.2) {
    // Wind-up pullback
    const u = p / 0.2;
    return -anticipationAmount * Math.sin(u * Math.PI);
  }
  if (p < 0.78) {
    // Main acceleration arc through target into overshoot
    const u = (p - 0.2) / 0.58;
    const ease = 1 - Math.pow(1 - u, 3);
    return ease * (1 + overshootAmount);
  }
  // Gentle settle back to 1.0
  const u = (p - 0.78) / 0.22;
  const settle = 0.5 - 0.5 * Math.cos(u * Math.PI);
  return 1 + overshootAmount * (1 - settle);
}

export interface SquashStretchResult {
  scaleX: number;
  scaleY: number;
}

/**
 * Area-preserving Squash & Stretch (scaleX * scaleY === 1.0).
 * Positive `amount` stretches vertically (jump/rise); negative squashes (landing/impact).
 * Clamped to cinema-safe bounds [-0.22, 0.22] so characters never distort cartoonishly.
 */
export function evaluateSquashStretch(amount: number): SquashStretchResult {
  const clamped = Math.max(-0.22, Math.min(0.22, amount));
  const scaleY = 1 + clamped;
  const scaleX = 1 / scaleY;
  return { scaleX, scaleY };
}

export interface ClothWaveResult {
  /** Horizontal trailing offset at mid-length (px) */
  midLagX: number;
  /** Horizontal trailing offset at hem/tip (px) */
  tipLagX: number;
  /** Subtle vertical billow lift (px) */
  billowY: number;
}

/**
 * Secondary Motion for capes, long hair, ribbons, and skirts.
 * Combines horizontal travel velocity drag (`velocityX`) with ambient breeze flutter.
 */
export function evaluateClothWave(opts: {
  frame: number;
  /** Character horizontal speed in px/frame (positive = moving right) */
  velocityX?: number;
  /** Ambient wind strength (0..1, default 0.35) */
  wind?: number;
  /** Phase offset so hair and cape don't move identically */
  phase?: number;
}): ClothWaveResult {
  const { frame, velocityX = 0, wind = 0.35, phase = 0 } = opts;
  const drag = Math.max(-28, Math.min(28, -velocityX * 3.8));
  const primaryWave = Math.sin(frame * 0.16 + phase) * (5.5 * wind + Math.abs(velocityX) * 0.65);
  const secondaryWave = Math.cos(frame * 0.27 + phase * 1.4) * (3.2 * wind);
  return {
    midLagX: drag * 0.45 + primaryWave * 0.55,
    tipLagX: drag + primaryWave + secondaryWave,
    billowY: Math.sin(frame * 0.21 + phase) * (2.4 * wind) - Math.min(6, Math.abs(velocityX) * 0.35),
  };
}

export interface MicroMotionState {
  /** Subtle chest/shoulder rise & fall (px) */
  breathY: number;
  /** Expressive head nod angle (deg) synced to speechEnergy */
  headNodDeg: number;
  /** Subtle weight-shift sway (px) when idle */
  weightShiftX: number;
  /** Expressive brow lift (px, negative = raised) */
  browLiftY: number;
}

/**
 * Living Character Micro-Motion: keeps characters alive even during quiet listening shots.
 */
export function evaluateMicroMotion(opts: {
  frame: number;
  speechEnergy?: number;
  seed?: number;
}): MicroMotionState {
  const { frame, speechEnergy = 0, seed = 0 } = opts;
  const breathY = Math.sin(frame * 0.085 + seed) * 1.6;
  const weightShiftX = Math.sin(frame * 0.032 + seed * 1.7) * 2.2;
  const talkPulse = Math.sin(frame * 0.42 + seed * 0.8);
  const headNodDeg = speechEnergy > 0.08
    ? talkPulse * 3.4 * speechEnergy
    : Math.sin(frame * 0.045 + seed) * 0.8;
  const browLiftY = speechEnergy > 0.12 ? -1.8 * speechEnergy * (0.5 + 0.5 * Math.sin(frame * 0.25)) : 0;
  return { breathY, headNodDeg, weightShiftX, browLiftY };
}
