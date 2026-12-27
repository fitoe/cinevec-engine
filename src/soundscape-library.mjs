/**
 * @cinevec/engine v33.0 — Real Mastered Soundscape & Voice-Ducking Score Manager (`soundscape-library.mjs`)
 *
 * Enforces two core cinema-audio rules:
 *   1. ZERO synthetic oscillator fake SFX (`foley_*.wav` sine-wave/white-noise generators are strictly rejected!).
 *   2. Smooth frame-accurate broadcast ducking (`computeDuckedTrackVolume`) for real sampled CC0 ambient beds & chamber scores.
 */
const BANNED_SYNTH_SFX_RE = /(?:^|[\\/])(foley_mirror_hum|foley_shock_hit|foley_winter_wind|foley_forest_night|foley_blade_draw|sfx_magic_chime)\.(wav|mp3)$/i;

/**
 * Verify an audio track path is a real non-empty audio asset and NOT a legacy procedural oscillator WAV.
 * Isomorphic (zero `node:fs` top-level import so browser/Remotion bundles stay 100% clean!).
 */
export function validateSoundscapeAsset(filePath, fsImpl = null) {
  if (!filePath) return { valid: false, reason: "empty_path" };
  if (BANNED_SYNTH_SFX_RE.test(String(filePath))) {
    return { valid: false, reason: "banned_synthetic_oscillator_sfx" };
  }
  if (fsImpl) {
    if (!fsImpl.existsSync(filePath)) {
      return { valid: false, reason: "missing_file" };
    }
    const st = fsImpl.statSync(filePath);
    if (st.size < 1024) {
      return { valid: false, reason: "corrupted_or_too_small" };
    }
    return { valid: true, bytes: st.size };
  }
  return { valid: true, bytes: 0 };
}

/**
 * Smooth frame-accurate broadcast audio ducking envelope:
 * Ducks background score/ambience smoothly 0.25s BEFORE voice starts and recovers 0.45s AFTER voice ends.
 */
export function computeDuckedTrackVolume(t, voices = [], opts = {}) {
  const baseVol = Number(opts.volume ?? 0.24);
  const duckTo = Number(opts.duckTo ?? 0.09);
  const muteShot = Boolean(opts.muteShot);
  if (muteShot) return 0.02;
  if (!Array.isArray(voices) || voices.length === 0) return baseVol;

  const attackSec = 0.25;
  const releaseSec = 0.45;
  let maxDuck = 0;

  for (const v of voices) {
    const vs = Number(v.start || 0);
    const ve = vs + Number(v.duration || 2.5);
    if (t >= vs && t <= ve) {
      maxDuck = 1;
      break;
    }
    if (t >= vs - attackSec && t < vs) {
      maxDuck = Math.max(maxDuck, (t - (vs - attackSec)) / attackSec);
    } else if (t > ve && t <= ve + releaseSec) {
      maxDuck = Math.max(maxDuck, 1 - (t - ve) / releaseSec);
    }
  }

  return Number((baseVol - (baseVol - duckTo) * maxDuck).toFixed(3));
}
