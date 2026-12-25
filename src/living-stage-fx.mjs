/**
 * Pure-Vector Living Stage & Cinema Optics Engine (`@cinevec/engine` v31.0)
 *
 * Brings 100% pure-vector scenes to life (inspired by *Song of the Sea* / *Wolfwalkers* / *Klaus*):
 *   1. Living Stage Ambient Ecology:
 *      - Interior: flickering multi-frequency candlelight pools, drifting dust motes in volumetric shafts
 *      - Exterior: flapping distant bird flock, wind-swaying foreground pine/leaf canopy fronds, drifting wind leaves
 *      - Arcane/Mirror: rising emerald-gold magic embers & breathing spectral light rings
 *   2. Directional Actor Ground Cast Shadows (eliminates flat "sticker" feel)
 *   3. Pure-Vector Cinema Optics (ZERO `<feGaussianBlur>`!):
 *      - Subtle procedural storybook paper fiber texture + 24fps organic film grain motes
 *      - Breathing volumetric light shafts + mood-matched edge atmospheric glow
 */

function fract(x) {
  return x - Math.floor(x);
}

function hash01(n) {
  return fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
}

/**
 * Animated ambient environment layer placed behind actors (midground) and in front of actors (foreground fronds/dust).
 */
export function renderLivingStageMidgroundSvg(mood, grade, t, interior = false, seed = 1) {
  const m = String(mood || "").toLowerCase();
  const g = String(grade || "").toLowerCase();
  const isMirror = m.includes("royal") || g.includes("emerald") || g.includes("crimson") || g.includes("gothic");
  const isWarm = g.includes("warm") || g.includes("golden") || m.includes("cottage");
  let out = "";

  // 1. Interior flickering candlelight wall/floor pools (alive warm breathing light!)
  if (interior && !g.includes("emerald")) {
    const flick1 = 0.78 + 0.14 * Math.sin(t * 6.7 + seed) + 0.08 * Math.sin(t * 13.9 + seed * 2.1);
    const flick2 = 0.76 + 0.16 * Math.sin(t * 5.9 + seed * 1.7) + 0.08 * Math.cos(t * 11.3);
    const col = g.includes("crimson") ? "#ff6b6b" : isWarm ? "#ffcf70" : "#ffbe6b";
    out += `<g opacity="${(0.16 * flick1).toFixed(3)}">
      <ellipse cx="210" cy="260" rx="${(165 * flick1).toFixed(1)}" ry="${(140 * flick1).toFixed(1)}" fill="${col}"/>
      <ellipse cx="210" cy="595" rx="${(190 * flick1).toFixed(1)}" ry="34" fill="${col}" opacity="0.55"/>
    </g>
    <g opacity="${(0.13 * flick2).toFixed(3)}">
      <ellipse cx="1070" cy="280" rx="${(155 * flick2).toFixed(1)}" ry="${(130 * flick2).toFixed(1)}" fill="${col}"/>
    </g>`;
  }

  // 2. Exterior distant flapping bird flock drifting across the sky!
  if (!interior) {
    const flockCount = 4;
    let birds = "";
    for (let i = 0; i < flockCount; i++) {
      const baseX = (hash01(seed * 17 + i * 31) * 900 + t * (28 + i * 5)) % 1420 - 70;
      const baseY = 88 + hash01(seed * 23 + i * 19) * 125 + Math.sin(t * 1.4 + i * 1.8) * 10;
      const flap = Math.sin(t * (7.5 + i * 0.8) + i * 2.1) * 7.5;
      const sc = 0.75 + hash01(i * 13 + 3) * 0.45;
      birds += `<g transform="translate(${baseX.toFixed(1)}, ${baseY.toFixed(1)}) scale(${sc.toFixed(2)})" opacity="0.58">
        <path d="M -14,${(-flap).toFixed(1)} Q -6,${(-4 - flap * 0.4).toFixed(1)} 0,0 Q 6,${(-4 - flap * 0.4).toFixed(1)} 14,${(-flap).toFixed(1)}" fill="none" stroke="#18263a" stroke-width="2.2" stroke-linecap="round"/>
      </g>`;
    }
    out += `<g id="lv_birds">${birds}</g>`;
  }

  // 3. Arcane/Mirror rising mystical emerald-gold embers
  if (isMirror) {
    const emberCol = g.includes("crimson") ? "#ff6b81" : "#3cf0b5";
    let embers = "";
    for (let i = 0; i < 14; i++) {
      const rx = 280 + hash01(seed * 7 + i * 41) * 720 + Math.sin(t * 1.8 + i) * 18;
      const ry = 660 - ((hash01(seed * 11 + i * 29) * 600 + t * (34 + (i % 4) * 12)) % 620);
      const r = 1.4 + (i % 3) * 1.1;
      const op = (0.28 + 0.35 * Math.sin(t * 3.1 + i * 1.5)).toFixed(2);
      embers += `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="${r.toFixed(1)}" fill="${emberCol}" opacity="${op}"/>`;
    }
    out += `<g id="lv_arcane">${embers}</g>`;
  }

  // 4. Breathing volumetric light shafts (soft diagonal pure-vector cones!)
  const rayPulse = (0.075 + 0.025 * Math.sin(t * 1.15 + seed)).toFixed(3);
  const rayCol = g.includes("emerald")
    ? "#38f2b8"
    : g.includes("crimson")
    ? "#ff7a8a"
    : (isWarm ? "#ffe59e" : "#b8dcff");
  const rayShift = (Math.sin(t * 0.55 + seed) * 14).toFixed(1);
  out += `<g opacity="${rayPulse}" transform="translate(${rayShift}, 0)">
    <polygon points="180,0 340,0 590,720 350,720" fill="${rayCol}"/>
    <polygon points="560,0 710,0 980,720 760,720" fill="${rayCol}" opacity="0.72"/>
    <polygon points="880,0 1010,0 1240,720 1070,720" fill="${rayCol}" opacity="0.55"/>
  </g>`;

  return out;
}

/**
 * Animated foreground depth framing layer (swaying foliage fronds for exteriors + floating sunlit dust motes).
 */
export function renderLivingStageForegroundSvg(mood, grade, t, interior = false, seed = 1) {
  const g = String(grade || "").toLowerCase();
  let out = "";

  // 1. Drifting atmospheric dust motes / wind leaves catching light
  const moteCount = interior ? 18 : 16;
  const moteCol = g.includes("emerald")
    ? "#6effcc"
    : g.includes("crimson")
    ? "#ffb3be"
    : (interior ? "#fff0c4" : "#e2f5ff");
  let motes = "";
  for (let i = 0; i < moteCount; i++) {
    const x = (hash01(seed * 13 + i * 53) * 1280 + t * (interior ? 11 : 32) * (0.6 + (i % 3) * 0.3)) % 1300 - 10;
    const y = (hash01(seed * 19 + i * 37) * 680 + Math.sin(t * (1.2 + (i % 4) * 0.3) + i * 2.3) * 22 + (interior ? -t * 6 : t * 14)) % 720;
    const safeY = y < 0 ? y + 720 : y;
    const r = interior ? (1.2 + (i % 3) * 0.85) : (1.8 + (i % 3) * 1.1);
    const op = (0.24 + 0.30 * Math.abs(Math.sin(t * 2.2 + i * 1.7))).toFixed(2);
    if (!interior && i % 4 === 0) {
      // Tiny drifting wind leaf silhouette
      const rot = ((t * 48 + i * 71) % 360).toFixed(0);
      motes += `<ellipse cx="${x.toFixed(1)}" cy="${safeY.toFixed(1)}" rx="5.5" ry="2.2" fill="#2b4a3e" opacity="0.52" transform="rotate(${rot} ${x.toFixed(1)} ${safeY.toFixed(1)})"/>`;
    } else {
      motes += `<circle cx="${x.toFixed(1)}" cy="${safeY.toFixed(1)}" r="${r.toFixed(1)}" fill="${moteCol}" opacity="${op}"/>`;
    }
  }
  out += `<g id="lv_motes">${motes}</g>`;

  // 2. Wind-swaying foreground framing foliage silhouettes (exteriors ONLY!) — adds instant cinema depth!
  if (!interior) {
    const swayL = (Math.sin(t * 1.45 + seed) * 3.4).toFixed(2);
    const swayR = (Math.sin(t * 1.32 + seed + 1.4) * 3.8).toFixed(2);
    out += `<g id="lv_fg_fronds" opacity="0.86">
      <g transform="translate(-10, -10) rotate(${swayL})">
        <path d="M 0,0 C 58,28 112,68 148,132 C 110,118 78,94 42,74 C 66,112 88,154 96,204 C 54,174 24,132 0,92 Z" fill="#0b151e"/>
        <path d="M 0,18 C 82,22 162,48 216,90 C 160,86 116,74 72,62 Z" fill="#101f2b"/>
      </g>
      <g transform="translate(1290, -10) rotate(${swayR})">
        <path d="M 0,0 C -64,32 -120,76 -156,144 C -114,126 -82,102 -46,80 C -72,120 -94,164 -102,216 C -58,184 -26,138 0,96 Z" fill="#0b151e"/>
        <path d="M 0,20 C -88,24 -170,52 -226,96 C -168,90 -122,76 -76,64 Z" fill="#101f2b"/>
      </g>
    </g>`;
  }

  return out;
}

/**
 * Directional floor cast shadow anchored to each actor's real world X/Y — grounds characters into the stage!
 */
export function renderActorCastShadowSvg(x, y, scale = 1, lightDir = 1) {
  const sx = Number(x) || 640;
  const sy = (Number(y) || 585) + 4;
  const skew = lightDir >= 0 ? -34 : 34;
  const rx = (52 * scale).toFixed(1);
  const ry = (11 * scale).toFixed(1);
  const offX = (lightDir >= 0 ? 22 : -22) * scale;
  return `<ellipse cx="${(sx + offX).toFixed(1)}" cy="${sy.toFixed(1)}" rx="${rx}" ry="${ry}" fill="#050812" opacity="0.34" transform="skewX(${skew})"/>`;
}

/**
 * Pure-Vector Storybook Paper Fiber & 24fps Organic Film Grain Overlay (ZERO raster / ZERO `<feGaussianBlur>`!).
 */
export function renderPureVectorOpticsOverlaySvg(frame = 0) {
  // Deterministic 24fps subtle grain micro-jitter (shifts every 2 frames like 12fps animated cinema stock!)
  const f2 = Math.floor(frame / 2);
  const gx = ((f2 * 37) % 19) - 9;
  const gy = ((f2 * 53) % 17) - 8;
  let specks = "";
  for (let i = 0; i < 22; i++) {
    const px = ((hash01(f2 * 13 + i * 29) * 1280)).toFixed(0);
    const py = ((hash01(f2 * 17 + i * 43) * 720)).toFixed(0);
    const col = i % 2 === 0 ? "#ffffff" : "#000000";
    specks += `<rect x="${px}" y="${py}" width="2" height="2" fill="${col}" opacity="0.065"/>`;
  }
  return `<g pointer-events="none">
    <rect x="-12" y="-12" width="1304" height="744" fill="url(#ds_paper_weave)" opacity="0.045" transform="translate(${gx},${gy})"/>
    ${specks}
  </g>`;
}
