/**
 * @cinevec/engine v41.0 — Unified Multi-Perspective Monument Pedestal Rig & Day-to-Night Vector Stage Relighter (`pedestal-and-relight.mjs`)
 *
 * Solves two fundamental 2D animation continuity problems:
 *   1. "Pedestal morphs across 6 shots & statue feet float on cliff edges":
 *      Provides ONE canonical Neo-Classical cream-limestone vector monument pedestal (`renderLockedMonumentPedestalSvg`)
 *      with 3 exact camera-elevation perspectives:
 *        - `eye_level`  : 16px foreshortened top stone trapezoid; character stands 7px INSIDE the top plane.
 *        - `high_angle` : 74px deep panoramic stone terrace slab; character & swallow stand deep inside the slab.
 *        - `low_angle`  : Upward-looking overhanging cornice soffit + `Z+1` `frontCorniceOccluderSvg` that physically
 *                         occludes the bottom 9px of the statue's boots from below (true 3D upward perspective!).
 *   2. "Dusk plaza buildings != Night plaza buildings":
 *      `relightVectorStageDayToNight(duskSvg)` deterministically transforms a pure-vector dusk town stage into its
 *      100.00% geometrically identical moonlit night counterpart (Prussian night sky + crescent moon + stars +
 *      moonlit indigo/slate walls + glowing warm candlelit windows).
 */

function hexToRgb(hex) {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${cl(r).toString(16).padStart(2, "0")}${cl(g).toString(16).padStart(2, "0")}${cl(b).toString(16).padStart(2, "0")}`;
}

/**
 * Render the single locked architectural Neo-Classical stone monument pedestal in 1 of 3 exact camera elevations.
 *
 * Returns `{ backPlinthSvg, frontCorniceOccluderSvg, footPlantY }`:
 *   - `backPlinthSvg` goes onto the stage background layer (`Z=0` behind actors).
 *   - `frontCorniceOccluderSvg` goes into `CONTACT_FORE_SVGS` (`Z+1` in front of actor boot soles on `low_angle`!).
 *   - `footPlantY` is the exact `ground_y` where actors plant their soles.
 */
export function renderLockedMonumentPedestalSvg(elevation = "eye_level", opts = {}) {
  const cx = Number(opts.cx ?? 640);
  const scale = Number(opts.scale ?? 1.0);
  const isNight = Boolean(opts.isNight);
  const lightSide = opts.keyLightSide === "right" ? 1 : -1;
  const line = "#2b1b14";

  // Unified Ghibli cel-shaded limestone palette (dusk golden-cream vs moonlit cool slate-ivory)
  const pal = isNight
    ? {
        topPlane: "#93a9c9",
        litFace: "#7f96b8",
        midFace: "#63799c",
        shadeFace: "#495c7d",
        deepSoffit: "#344461",
        panelInset: "#566b8c",
        highlight: "#b8cde8",
      }
    : {
        topPlane: "#f6ead4",
        litFace: "#eddcc0",
        midFace: "#d9c3a1",
        shadeFace: "#bfa582",
        deepSoffit: "#9c8262",
        panelInset: "#cfb794",
        highlight: "#fff6e5",
      };

  const leftFace = lightSide < 0 ? pal.litFace : pal.shadeFace;
  const frontFace = pal.midFace;
  const rightTrim = lightSide > 0 ? pal.litFace : pal.shadeFace;

  if (elevation === "high_angle") {
    // Reverse high-angle looking slightly down across the broad flat top terrace of the column
    const footY = Number(opts.footY ?? 544);
    const topBackY = footY - 34;
    const topFrontY = footY + 34;
    const wBack = 250 * scale;
    const wFront = 304 * scale;
    const wShaft = 266 * scale;

    const backPlinthSvg = `<g id="locked_pedestal_high_angle" stroke="${line}" stroke-width="2.1" stroke-linejoin="round">
      <!-- Column Shaft Extending to Bottom -->
      <rect x="${(cx - wShaft).toFixed(1)}" y="${(topFrontY + 22).toFixed(1)}" width="${(wShaft * 2).toFixed(1)}" height="${Math.max(40, 730 - topFrontY).toFixed(1)}" fill="${frontFace}"/>
      <rect x="${(cx - wShaft + 26).toFixed(1)}" y="${(topFrontY + 42).toFixed(1)}" width="${(wShaft * 2 - 52).toFixed(1)}" height="${Math.max(24, 710 - topFrontY).toFixed(1)}" fill="${pal.panelInset}" stroke-width="1.6"/>
      <!-- Stepped Overhanging Capital Molding -->
      <polygon points="${(cx - wFront + 8).toFixed(1)},${(topFrontY + 12).toFixed(1)} ${(cx + wFront - 8).toFixed(1)},${(topFrontY + 12).toFixed(1)} ${(cx + wShaft + 6).toFixed(1)},${(topFrontY + 26).toFixed(1)} ${(cx - wShaft - 6).toFixed(1)},${(topFrontY + 26).toFixed(1)}" fill="${pal.deepSoffit}"/>
      <rect x="${(cx - wFront).toFixed(1)}" y="${topFrontY.toFixed(1)}" width="${(wFront * 2).toFixed(1)}" height="13" rx="1.5" fill="${leftFace}"/>
      <!-- Broad Foreshortened Top Limestone Platform (actors stand deep inside at footY!) -->
      <polygon points="${(cx - wBack).toFixed(1)},${topBackY.toFixed(1)} ${(cx + wBack).toFixed(1)},${topBackY.toFixed(1)} ${(cx + wFront).toFixed(1)},${topFrontY.toFixed(1)} ${(cx - wFront).toFixed(1)},${topFrontY.toFixed(1)}" fill="${pal.topPlane}"/>
      <!-- Inner Carved Platform Border Line -->
      <polygon points="${(cx - wBack + 18).toFixed(1)},${(topBackY + 8).toFixed(1)} ${(cx + wBack - 18).toFixed(1)},${(topBackY + 8).toFixed(1)} ${(cx + wFront - 22).toFixed(1)},${(topFrontY - 9).toFixed(1)} ${(cx - wFront + 22).toFixed(1)},${(topFrontY - 9).toFixed(1)}" fill="none" stroke="${pal.shadeFace}" stroke-width="1.3"/>
      <line x1="${(cx - wFront + 2).toFixed(1)}" y1="${(topFrontY + 1.5).toFixed(1)}" x2="${(cx + wFront - 2).toFixed(1)}" y2="${(topFrontY + 1.5).toFixed(1)}" stroke="${pal.highlight}" stroke-width="1.6"/>
    </g>`;

    return { backPlinthSvg, frontCorniceOccluderSvg: "", footPlantY: footY };
  }

  if (elevation === "low_angle") {
    // Upward-looking camera from below the monument:
    //   - Top flat plane is INVISIBLE from below!
    //   - Overhanging upper stone cornice lip (`frontCorniceOccluderSvg`) renders at Z+1 in front of the statue's boot soles!
    const footY = Number(opts.footY ?? 596);
    const lipTopY = footY - 9;
    const lipBotY = footY + 5;
    const soffitBotY = footY + 22;
    const wCap = 178 * scale;
    const wMid = 156 * scale;
    const wShaft = 136 * scale;

    const backPlinthSvg = `<g id="locked_pedestal_low_angle_shaft" stroke="${line}" stroke-width="2.1" stroke-linejoin="round">
      <!-- Tall Monument Column Shaft -->
      <rect x="${(cx - wShaft).toFixed(1)}" y="${(soffitBotY + 12).toFixed(1)}" width="${(wShaft * 2).toFixed(1)}" height="${Math.max(40, 735 - soffitBotY).toFixed(1)}" fill="${frontFace}"/>
      <!-- Side Light/Shade Chamfer Band -->
      <rect x="${(cx - wShaft).toFixed(1)}" y="${(soffitBotY + 12).toFixed(1)}" width="${(26 * scale).toFixed(1)}" height="${Math.max(40, 735 - soffitBotY).toFixed(1)}" fill="${leftFace}" stroke="none"/>
      <rect x="${(cx + wShaft - 24 * scale).toFixed(1)}" y="${(soffitBotY + 12).toFixed(1)}" width="${(24 * scale).toFixed(1)}" height="${Math.max(40, 735 - soffitBotY).toFixed(1)}" fill="${rightTrim}" stroke="none"/>
      <rect x="${(cx - wShaft).toFixed(1)}" y="${(soffitBotY + 12).toFixed(1)}" width="${(wShaft * 2).toFixed(1)}" height="${Math.max(40, 735 - soffitBotY).toFixed(1)}" fill="none"/>
      <!-- Recessed Classical Panel -->
      <rect x="${(cx - wShaft + 24 * scale).toFixed(1)}" y="${(soffitBotY + 30).toFixed(1)}" width="${((wShaft - 24 * scale) * 2).toFixed(1)}" height="${Math.max(30, 725 - soffitBotY).toFixed(1)}" fill="${pal.panelInset}" stroke-width="1.6"/>
      <!-- Lower Necking Molding & Upward-Visible Dark Underside Soffit -->
      <rect x="${(cx - wMid + 6).toFixed(1)}" y="${soffitBotY.toFixed(1)}" width="${((wMid - 6) * 2).toFixed(1)}" height="13" rx="1.5" fill="${frontFace}"/>
      <polygon points="${(cx - wCap + 4).toFixed(1)},${lipBotY.toFixed(1)} ${(cx + wCap - 4).toFixed(1)},${lipBotY.toFixed(1)} ${(cx + wMid).toFixed(1)},${soffitBotY.toFixed(1)} ${(cx - wMid).toFixed(1)},${soffitBotY.toFixed(1)}" fill="${pal.deepSoffit}"/>
    </g>`;

    // Z+1 Foreground Cornice Lip: physically occludes the bottom ~9px of the statue's boots as seen from below!
    const frontCorniceOccluderSvg = `<g id="locked_pedestal_low_angle_cornice_fg" data-layer="foreground" stroke="${line}" stroke-width="2.1" stroke-linejoin="round">
      <rect x="${(cx - wCap).toFixed(1)}" y="${lipTopY.toFixed(1)}" width="${(wCap * 2).toFixed(1)}" height="${(lipBotY - lipTopY).toFixed(1)}" rx="1.5" fill="${leftFace}"/>
      <line x1="${(cx - wCap + 3).toFixed(1)}" y1="${(lipTopY + 2).toFixed(1)}" x2="${(cx + wCap - 3).toFixed(1)}" y2="${(lipTopY + 2).toFixed(1)}" stroke="${pal.highlight}" stroke-width="1.5"/>
    </g>`;

    return { backPlinthSvg, frontCorniceOccluderSvg, footPlantY: footY };
  }

  // Default: `eye_level` (used by `plaza_skyline_dusk`, `plaza_night_skyline`, `plaza_night_wide`)
  const footY = Number(opts.footY ?? 516);
  const baseBotY = Number(opts.baseBotY ?? Math.min(706, footY + 156 * scale));
  const topBackY = footY - 9 * scale;
  const topFrontY = footY + 7 * scale;
  const capBotY = topFrontY + 11 * scale;
  const soffitBotY = capBotY + 10 * scale;
  const step1TopY = baseBotY - 26 * scale;
  const step2TopY = baseBotY - 13 * scale;

  const wTopBack = 104 * scale;
  const wCap = 122 * scale;
  const wShaft = 98 * scale;
  const wStep1 = 126 * scale;
  const wStep2 = 148 * scale;

  const backPlinthSvg = `<g id="locked_pedestal_eye_level" stroke="${line}" stroke-width="2.0" stroke-linejoin="round">
    <!-- Ground Ambient Contact Shadow on Plaza Cobblestones -->
    <ellipse cx="${(cx - lightSide * 18 * scale).toFixed(1)}" cy="${(baseBotY + 3).toFixed(1)}" rx="${(wStep2 * 1.16).toFixed(1)}" ry="${(11 * scale).toFixed(1)}" fill="#091122" opacity="0.34" stroke="none"/>
    <!-- Two-Tier Stepped Monument Base -->
    <rect x="${(cx - wStep2).toFixed(1)}" y="${step2TopY.toFixed(1)}" width="${(wStep2 * 2).toFixed(1)}" height="${(baseBotY - step2TopY).toFixed(1)}" rx="1.5" fill="${frontFace}"/>
    <rect x="${(cx - wStep1).toFixed(1)}" y="${step1TopY.toFixed(1)}" width="${(wStep1 * 2).toFixed(1)}" height="${(step2TopY - step1TopY).toFixed(1)}" rx="1.5" fill="${leftFace}"/>
    <!-- Main Classical Limestone Column Shaft -->
    <rect x="${(cx - wShaft).toFixed(1)}" y="${soffitBotY.toFixed(1)}" width="${(wShaft * 2).toFixed(1)}" height="${Math.max(24, step1TopY - soffitBotY).toFixed(1)}" fill="${frontFace}"/>
    <rect x="${(cx - wShaft).toFixed(1)}" y="${soffitBotY.toFixed(1)}" width="${(18 * scale).toFixed(1)}" height="${Math.max(24, step1TopY - soffitBotY).toFixed(1)}" fill="${leftFace}" stroke="none"/>
    <rect x="${(cx + wShaft - 16 * scale).toFixed(1)}" y="${soffitBotY.toFixed(1)}" width="${(16 * scale).toFixed(1)}" height="${Math.max(24, step1TopY - soffitBotY).toFixed(1)}" fill="${rightTrim}" stroke="none"/>
    <rect x="${(cx - wShaft).toFixed(1)}" y="${soffitBotY.toFixed(1)}" width="${(wShaft * 2).toFixed(1)}" height="${Math.max(24, step1TopY - soffitBotY).toFixed(1)}" fill="none"/>
    <!-- Recessed Framed Tablet -->
    <rect x="${(cx - wShaft + 18 * scale).toFixed(1)}" y="${(soffitBotY + 14 * scale).toFixed(1)}" width="${((wShaft - 18 * scale) * 2).toFixed(1)}" height="${Math.max(12, step1TopY - soffitBotY - 28 * scale).toFixed(1)}" fill="${pal.panelInset}" stroke-width="1.5"/>
    <!-- Capital Cyma Molding & Overhanging Cornice -->
    <polygon points="${(cx - wCap + 5 * scale).toFixed(1)},${capBotY.toFixed(1)} ${(cx + wCap - 5 * scale).toFixed(1)},${capBotY.toFixed(1)} ${(cx + wShaft + 3 * scale).toFixed(1)},${soffitBotY.toFixed(1)} ${(cx - wShaft - 3 * scale).toFixed(1)},${soffitBotY.toFixed(1)}" fill="${pal.deepSoffit}"/>
    <rect x="${(cx - wCap).toFixed(1)}" y="${topFrontY.toFixed(1)}" width="${(wCap * 2).toFixed(1)}" height="${(capBotY - topFrontY).toFixed(1)}" rx="1.5" fill="${leftFace}"/>
    <!-- Foreshortened Top Limestone Platform (statue stands 7px INSIDE at footY!) -->
    <polygon points="${(cx - wTopBack).toFixed(1)},${topBackY.toFixed(1)} ${(cx + wTopBack).toFixed(1)},${topBackY.toFixed(1)} ${(cx + wCap).toFixed(1)},${topFrontY.toFixed(1)} ${(cx - wCap).toFixed(1)},${topFrontY.toFixed(1)}" fill="${pal.topPlane}"/>
    <line x1="${(cx - wCap + 2).toFixed(1)}" y1="${(topFrontY + 1.5).toFixed(1)}" x2="${(cx + wCap - 2).toFixed(1)}" y2="${(topFrontY + 1.5).toFixed(1)}" stroke="${pal.highlight}" stroke-width="1.4"/>
  </g>`;

  return { backPlinthSvg, frontCorniceOccluderSvg: "", footPlantY: footY };
}

/**
 * Deterministically transform a pure-vector dusk/day stage SVG into its 100.00% geometrically identical
 * moonlit night version (Prussian blue sky, moon & stars, cool slate-indigo architecture, warm lit windows).
 */
export function relightVectorStageDayToNight(duskSvg, opts = {}) {
  if (!duskSvg || typeof duskSvg !== "string") return duskSvg;

  const transformPathTag = (tag) => {
    const fillM = tag.match(/\bfill="(#[0-9a-f]{6})"/i);
    if (!fillM) return tag;
    const rgb = hexToRgb(fillM[1]);
    if (!rgb) return tag;
    const [r, g, b] = rgb;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Keep dark cartoon ink outlines untouched!
    if (lum < 48) return tag;

    // Check vertical region from `d="..."` (centered around (0,0) inside translate(640,360))
    const dM = tag.match(/\bd="([^"]+)"/i);
    let avgY = 0;
    let minY = 0;
    let maxY = 0;
    let wSpan = 999;
    let hSpan = 999;
    if (dM) {
      const ys = [];
      const xs = [];
      const re = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
      let pm;
      while ((pm = re.exec(dM[1])) !== null) {
        xs.push(Number(pm[1]));
        ys.push(Number(pm[2]));
      }
      if (ys.length > 0) {
        minY = Math.min(...ys);
        maxY = Math.max(...ys);
        avgY = (minY + maxY) * 0.5;
        wSpan = Math.max(...xs) - Math.min(...xs);
        hSpan = maxY - minY;
      }
    }

    // Small warm bright window panes inside buildings -> keep glowing warm candle-gold at night!
    const isSmallWindow = wSpan >= 3 && wSpan <= 36 && hSpan >= 4 && hSpan <= 44 && avgY > -150 && avgY < 165;
    if (isSmallWindow && r > 185 && g > 135 && r > b + 35) {
      return tag.replace(fillM[0], `fill="#f6c86a"`);
    }

    // Sky & Sunset Clouds (bright warm peach/pink/gold in upper half `avgY < -15 && maxY < 110 && lum > 132`)
    const isWarmSkyOrCloud = avgY < -10 && maxY < 125 && lum > 125 && r >= g && r > b + 12;
    if (isWarmSkyOrCloud) {
      const t = Math.max(0, Math.min(1, (lum - 125) / 130));
      const nr = Math.round(14 + t * 24);
      const ng = Math.round(29 + t * 44);
      const nb = Math.round(62 + t * 68);
      return tag.replace(fillM[0], `fill="${rgbToHex(nr, ng, nb)}"`);
    }

    // Architecture, Slate Roofs & Cobblestone Plaza -> Cinema Prussian Day-for-Night Cool Slate-Indigo Grade
    const normL = Math.pow(Math.max(0, Math.min(1, lum / 255)), 1.08);
    const nr = Math.round(18 + normL * 78 + (r - lum) * 0.14);
    const ng = Math.round(28 + normL * 98 + (g - lum) * 0.16);
    const nb = Math.round(48 + normL * 136 + Math.max(0, b - lum) * 0.25);
    return tag.replace(fillM[0], `fill="${rgbToHex(nr, ng, nb)}"`);
  };

  let out = duskSvg
    .replace(/<rect\b([^>]*)\bfill="#[0-9a-f]{6}"([^>]*)\/>/gi, `<rect$1fill="#0d1b38"$2/>`)
    .replace(/<path\b[^>]*\/>/gi, transformPathTag);

  // Add clean Ghibli crescent moon & crisp starlight in the night sky (unless opted out)
  if (opts.addMoon !== false) {
    const moonX = Number(opts.moonX ?? 440);
    const moonY = Number(opts.moonY ?? 108);
    const moonSvg = `<g id="v41_night_sky_celestial">
      <circle cx="${moonX}" cy="${moonY}" r="36" fill="#9ec5ff" opacity="0.14"/>
      <path d="M ${moonX - 8},${moonY - 22} A 23,23 0 1,0 ${moonX + 18},${moonY + 14} A 18,18 0 1,1 ${moonX - 8},${moonY - 22} Z" fill="#fff6d6" stroke="#2b1b14" stroke-width="1.3" stroke-linejoin="round"/>
      <circle cx="180" cy="76" r="1.7" fill="#fffbe8" opacity="0.88"/>
      <circle cx="310" cy="62" r="1.4" fill="#d9ecff" opacity="0.82"/>
      <circle cx="570" cy="74" r="1.6" fill="#fffbe8" opacity="0.85"/>
      <circle cx="790" cy="68" r="1.8" fill="#fffbe8" opacity="0.90"/>
      <circle cx="1060" cy="86" r="1.5" fill="#d9ecff" opacity="0.82"/>
    </g>`;
    // Insert moon right after the main `<g id="..." transform="translate(640,360)">...</g>` or before `</svg>`
    out = out.replace(/<\/svg>\s*$/i, `${moonSvg}\n</svg>`);
  }

  return out;
}

/**
 * Deterministically transform a pure-vector moonlit night sky stage SVG into a warm golden-pink sunset dusk sky
 * (preserving 100.00% identical Gothic church spire corner geometry while hiding stars/full moon).
 */
export function relightVectorStageNightToDusk(nightSvg) {
  if (!nightSvg || typeof nightSvg !== "string") return nightSvg;

  const transformPathTag = (tag) => {
    const fillM = tag.match(/\bfill="(#[0-9a-f]{6})"/i);
    if (!fillM) return tag;
    const rgb = hexToRgb(fillM[1]);
    if (!rgb) return tag;
    const [r, g, b] = rgb;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Keep true dark neutral/warm cartoon ink outlines (`lum < 26` and NOT blue night sky),
    // while converting deep zenith Prussian blue night sky (`b > r + 14`) into warm dusk coral-rose!
    if (lum < 26 && !(b > r + 14)) return tag;

    const dM = tag.match(/\bd="([^"]+)"/i);
    let wSpan = 999;
    let hSpan = 999;
    let avgY = 0;
    if (dM) {
      const xs = [];
      const ys = [];
      const re = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
      let pm;
      while ((pm = re.exec(dM[1])) !== null) {
        xs.push(Number(pm[1]));
        ys.push(Number(pm[2]));
      }
      if (xs.length > 0) {
        wSpan = Math.max(...xs) - Math.min(...xs);
        hSpan = Math.max(...ys) - Math.min(...ys);
        avgY = (Math.min(...ys) + Math.max(...ys)) * 0.5;
      }
    }

    // Dissolve bright white moon & tiny star specks into the warm sunset sky glow
    if (lum > 185 && wSpan < 190 && hSpan < 190 && avgY < 40) {
      return tag.replace(fillM[0], `fill="#f9c88b"`);
    }

    // Deep blue sky & blue-gray clouds -> warm Ghibli sunset apricot, coral & golden peach!
    const t = Math.max(0, Math.min(1, lum / 145));
    if (avgY > 210 && lum < 95) {
      // Corner Gothic spires at bottom edges: warm dusk plum-slate silhouette
      const nr = Math.round(68 + t * 55);
      const ng = Math.round(52 + t * 44);
      const nb = Math.round(64 + t * 42);
      return tag.replace(fillM[0], `fill="${rgbToHex(nr, ng, nb)}"`);
    }
    const nr = Math.round(218 + t * 36);
    const ng = Math.round(142 + t * 68);
    const nb = Math.round(112 + t * 58);
    return tag.replace(fillM[0], `fill="${rgbToHex(nr, ng, nb)}"`);
  };

  return nightSvg
    .replace(/<rect\b([^>]*)\bfill="#[0-9a-f]{6}"([^>]*)\/>/gi, `<rect$1fill="#e59a74"$2/>`)
    .replace(/<path\b[^>]*\/>/gi, transformPathTag);
}
