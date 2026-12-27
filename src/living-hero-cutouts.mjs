/**
 * @cinevec/engine v42.0 — Living Hero Cutouts & 24fps/12fps Close-Up Action Animator (`living-hero-cutouts.mjs`)
 *
 * Crosses the divide from "Motion-Comic panning static illustrations" to "True 2D Cel Animation":
 *   1. `prepareAnimatedHeroBaseSvg(rawSvg, heroAction)` — deterministically strips frozen painted birds / isolates
 *      stateful jewel sockets from pure-vector close-up plates so live rigged actors take over without ghost doubles!
 *   2. `renderLivingHeroActionOverlaySvg(heroAction, localT, dur, opts)` — renders genuine 24fps/12fps ("On-Twos")
 *      cel-animated action inside Hero/ECU shots:
 *        - `sapphire_sun_glint`      : Sweeping golden crown sheen + living sapphire eye catchlight twinkle (`sh04`)
 *        - `soaring_sunset_swallow`  : Full-closeup 12fps 5-phase Ghibli Swallow flapping & banking across clouds (`sh07`)
 *        - `teardrop_gravity_fall`   : Gravity-accelerating (`0.5*g*t^2`) stretching crystal teardrop between boots (`sh14`)
 *        - `teardrop_wing_splash`    : Expanding cel water-crown splash arc & flying droplets on wing impact (`sh16`)
 *        - `weeping_prince_hover`    : Live rolling cheek tear droplets on Prince + live 12fps hovering Swallow (`sh20`)
 *        - `seamstress_hand_stitch`  : Live 24fps articulated silver needle & golden thread pull-through arc (`sh29`)
 *        - `sick_boy_fever_breath`   : Live 24fps bedside candle flame dance & gentle chest/quilt breathing (`sh30`)
 *        - `pluck_ruby_hilt`         : Live 12fps swooping Swallow plucking the ruby out of the sword hilt at `u=0.48`,
 *                                      switching the hilt socket to empty dark-gold & flying off with the gem (`sh37`)
 *        - `moon_ruby_flight`        : Live 12fps Swallow carrying the gleaming ruby across the moonlit sky (`sh40`)
 */
import { renderFlyerEntitySvg } from "./entity-rigs.mjs";

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

function hexToRgb(hex) {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [0, 0, 0];
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parsePathBox(d) {
  const re = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let count = 0;
  let m;
  while ((m = re.exec(d)) !== null) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    count++;
  }
  if (count === 0) return null;
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
}

const DEFAULT_GHIBLI_SWALLOW_SPEC = {
  rigType: "flyer",
  species: "swallow",
  artStyle: "cel_anime",
  hairHi: "#355a96",
  colors: {
    top: "#1b3159",
    skin: "#f6f1e6",
    accent: "#c94730",
  },
};

/**
 * Strip static painted foreground flyers/droplets from a pure-vector hero SVG so the live 12fps/24fps
 * animated cutout replaces it with ZERO frozen ghost double!
 */
export function prepareAnimatedHeroBaseSvg(rawSvg, heroAction = "") {
  if (!rawSvg || !heroAction) return { svg: rawSvg, meta: null };

  if (heroAction === "weeping_prince_hover") {
    // In `hp_hero_prince_weeping.svg` (center origin 640,360):
    //   - Path [1] (`#122d4d`) paints clean midnight sky across `x = -102..640`.
    //   - Weeping Golden Prince occupies `x <= 151`.
    //   - Frozen painted bird + its ink lines occupy `minX >= 180`.
    const cleaned = rawSvg.replace(/<path\b[^>]*\/>/gi, (tag) => {
      const dM = tag.match(/\bd="([^"]+)"/i);
      if (!dM) return tag;
      const box = parsePathBox(dM[1]);
      if (!box) return tag;
      if (box.minX > 156 && box.w < 520) return "";
      return tag;
    });
    return { svg: cleaned, meta: null };
  }

  if (heroAction === "soaring_sunset_swallow") {
    // In `hp_ecu_swallow_portrait.svg`: paths [1] & [2] contoured around the original static bird (`x = -234..482`),
    // leaving a bird-shaped sky cutout if only the bird paths are deleted.
    // Solution: lay a clean Ghibli twilight-to-golden-peach sunset cloud backdrop underneath, and keep ONLY the outer
    // painted sunset cloud banks (`maxX <= -205 || minX >= 360 || minY >= 130 || maxY <= -185`) so zero bird ghost remains!
    const keptOuterClouds = [];
    rawSvg.replace(/<path\b[^>]*\/>/gi, (tag) => {
      const dM = tag.match(/\bd="([^"]+)"/i);
      const fillM = tag.match(/\bfill="(#[0-9a-f]{6})"/i);
      if (!dM || !fillM) return tag;
      const box = parsePathBox(dM[1]);
      if (!box) return tag;
      const [r, g, b] = hexToRgb(fillM[1]);
      // Reject dark bird/ink tones (`r < 145 && g < 120`)
      if (r < 145 && g < 120) return tag;
      const isOuterCloud =
        box.maxX <= -200 ||
        box.minX >= 245 ||
        (box.minY >= 88 && box.maxX <= 25) ||
        (box.minY >= 132 && box.minX >= -80) ||
        box.maxY <= -184;
      if (isOuterCloud) keptOuterClouds.push(tag);
      return tag;
    });
    const cleanSunsetSvg = `<g id="hp_ecu_swallow_sunset_clean" transform="translate(640,360)">
      <rect x="-640" y="-360" width="1280" height="720" fill="#f0b982"/>
      <path d="M -640,-360 L 640,-360 L 640,-75 Q 320,-115 40,-78 Q -280,-42 -640,-95 Z" fill="#b89cad"/>
      <path d="M -640,-155 Q -310,-205 -10,-152 Q 290,-100 640,-162 L 640,95 Q 290,55 -30,98 Q -340,135 -640,85 Z" fill="#e6a882"/>
      <path d="M -460,55 Q -210,12 65,58 Q 330,104 640,62 L 640,360 L -640,360 L -640,92 Z" fill="#f2be86"/>
      <ellipse cx="-165" cy="195" rx="340" ry="95" fill="#f8d691" opacity="0.72"/>
      <ellipse cx="195" cy="-45" rx="280" ry="72" fill="#e3a689" opacity="0.65"/>
      ${keptOuterClouds.join("")}
    </g>`;
    return { svg: cleanSunsetSvg, meta: null };
  }

  if (heroAction === "teardrop_gravity_fall") {
    // In `hp_ecu_teardrop_fall.svg`: strip the frozen mid-air teardrop (`x = -82..88, y = -272..-18`) AND
    // patch the `#152843` night sky corridor (`x = -110..110, y = -330..38`) strictly between the two golden statue legs
    // (`x < -128` and `x > 131`) so VTracer's outer teardrop contour ring vanishes 100%!
    let cleaned = rawSvg.replace(/<path\b[^>]*\/>/gi, (tag) => {
      const dM = tag.match(/\bd="([^"]+)"/i);
      if (!dM) return tag;
      const box = parsePathBox(dM[1]);
      if (!box) return tag;
      if (box.minX > -88 && box.maxX < 92 && box.minY > -278 && box.maxY < -12 && box.w < 175) {
        return "";
      }
      return tag;
    });
    cleaned = cleaned.replace(
      /<\/g>\s*$/i,
      `<rect x="-108" y="-335" width="216" height="372" rx="44" fill="#152843"/></g>`
    );
    return { svg: cleaned, meta: null };
  }

  if (heroAction === "moon_ruby_flight") {
    // Strip the frozen center swallow (`minX >= -465..220, maxY < 165`) from `hp_hero_ruby_flight.svg`,
    // keeping the full night sky (`w > 1100`), all bottom city rooftops (`minY >= 150 || maxY >= 300`), and upper-right crescent moon (`minX > 210 && maxY < -40`)!
    const cleaned = rawSvg.replace(/<path\b[^>]*\/>/gi, (tag) => {
      const dM = tag.match(/\bd="([^"]+)"/i);
      if (!dM) return tag;
      const box = parsePathBox(dM[1]);
      if (!box) return tag;
      if (box.w > 1100 && box.h > 650) return tag; // Full night sky backdrop
      if (box.minY >= 150 || box.maxY >= 300) return tag; // Bottom city rooftops & lit windows
      if (box.minX > 205 && box.maxY < -35) return tag; // Upper-right crescent moon & stars
      if (box.maxY < 168 && box.maxX < 250) return ""; // Center-left frozen swallow + ink
      return tag;
    });
    return { svg: cleaned, meta: null };
  }

  if (heroAction === "pluck_ruby_hilt") {
    // In `hp_ecu_beak_pluck_ruby.svg`:
    //   - Path [0] (`#0c2b4a`) is the full 1280x720 midnight sky.
    //   - Golden sword hilt enters from bottom-right (`minX >= 160`).
    //   - Crimson ruby facets (`#76131d`, `#bc313e`, `#ad202e`, etc.) sit at the pommel tip (`cx ≈ 110..215, cy ≈ 10..75`).
    //   - Frozen swallow (and merged `[1]` `#9c6f32` shadow contour `minX = -458`) extend into `minX < 95`!
    const rubyDs = [];
    let rubyCx = 785;
    let rubyCy = 402;
    const cleaned = rawSvg.replace(/<path\b[^>]*\/>/gi, (tag) => {
      const fillM = tag.match(/\bfill="(#[0-9a-f]{6})"/i);
      const dM = tag.match(/\bd="([^"]+)"/i);
      if (!fillM || !dM) return tag;
      const [r, g, b] = hexToRgb(fillM[1]);
      const box = parsePathBox(dM[1]);
      if (!box) return tag;
      if (box.w >= 1260 && box.h >= 700) return tag; // Keep full `#0c2b4a` midnight sky

      // Detect crimson ruby facets on the hilt (`#76131d`, `#bc313e`, `#ad202e`, bright ruby highlights)
      const isRubyFacet = r >= 105 && r > g * 2.1 && r > b * 1.75 && box.minX > -40 && box.maxX < 260 && box.maxY < 165;
      if (isRubyFacet) {
        if (box.minX >= 95) {
          rubyDs.push({ d: dM[1], fill: fillM[1], cx: box.cx + 640, cy: box.cy + 360 });
        }
        return ""; // Rendered dynamically by `renderLivingHeroActionOverlaySvg` up until `u = 0.48`!
      }

      // Any path reaching left of `x = 95` (`screenX < 735`) belongs to the frozen swallow (or merged bird+hilt shadow `[1]`)!
      if (box.minX < 95) return "";
      return tag;
    });
    if (rubyDs.length > 0) {
      rubyCx = rubyDs.reduce((s, p) => s + p.cx, 0) / rubyDs.length;
      rubyCy = rubyDs.reduce((s, p) => s + p.cy, 0) / rubyDs.length;
    }
    return { svg: cleaned, meta: { rubyDs, rubyCx, rubyCy } };
  }

  return { svg: rawSvg, meta: null };
}

/**
 * Render live 24fps / 12fps ("On-Twos") animated foreground action inside Hero & ECU close-up shots!
 */
export function renderLivingHeroActionOverlaySvg(heroAction, localT, dur, opts = {}) {
  if (!heroAction) return "";
  const safeDur = Math.max(0.2, Number(dur || 3));
  const u = clamp01(Number(localT || 0) / safeDur);
  const meta = opts.heroMeta || null;

  if (heroAction === "sapphire_sun_glint") {
    // Moving warm golden sun-sheen + twinkling sapphire catchlights on Prince close-up (`sh04`)
    const glintX = lerp(470, 810, u);
    const pulse = 0.55 + 0.45 * Math.sin(localT * 4.2);
    return `<g id="hero_act_sapphire_glint" pointer-events="none">
      <polygon points="${(glintX - 65).toFixed(1)},0 ${(glintX + 35).toFixed(1)},0 ${(glintX - 115).toFixed(1)},720 ${(glintX - 215).toFixed(1)},720" fill="#fff6d6" opacity="0.07"/>
      <g transform="translate(592, 294) scale(${(0.85 + pulse * 0.35).toFixed(2)})" opacity="${(0.55 + pulse * 0.42).toFixed(2)}">
        <path d="M 0,-7 L 1.8,-1.8 L 7,0 L 1.8,1.8 L 0,7 L -1.8,1.8 L -7,0 L -1.8,-1.8 Z" fill="#ffffff"/>
      </g>
      <g transform="translate(708, 300) scale(${(0.80 + pulse * 0.32).toFixed(2)})" opacity="${(0.50 + pulse * 0.42).toFixed(2)}">
        <path d="M 0,-6 L 1.6,-1.6 L 6,0 L 1.6,1.6 L 0,6 L -1.6,1.6 L -6,0 L -1.6,-1.6 Z" fill="#ffffff"/>
      </g>
    </g>`;
  }

  if (heroAction === "soaring_sunset_swallow") {
    // Full close-up 12fps On-Twos Ghibli Swallow soaring & banking gracefully across sunset clouds (`sh07`)!
    const bx = lerp(430, 790, u);
    const by = lerp(405, 315, u) + Math.sin(localT * 2.6) * 18;
    const bankDeg = -11 + Math.cos(localT * 2.6) * 6;
    return `<g id="hero_act_sunset_swallow">
      ${renderFlyerEntitySvg({
        x: bx,
        y: by,
        scale: 5.4,
        facing: 1,
        action: "fly",
        t: localT,
        angleDeg: bankDeg,
        rimColor: "#ffd996",
        lightDir: -1,
        spec: DEFAULT_GHIBLI_SWALLOW_SPEC,
      })}
    </g>`;
  }

  if (heroAction === "teardrop_gravity_fall") {
    // Gravity-accelerating (`u^2`) crystal teardrop falling across the full shot duration between the golden legs (`sh14`)!
    const fallU = clamp01(u / 0.90);
    const accel = fallU * fallU * 0.72 + fallU * 0.28;
    const dropY = lerp(75, 520, accel);
    const stretchY = 1 + fallU * 0.36;
    const squashX = 1 / Math.sqrt(stretchY);
    const op = u < 0.06 ? u / 0.06 : u > 0.92 ? (1 - u) / 0.08 : 0.96;
    return `<g id="hero_act_tear_fall" pointer-events="none">
      <line x1="640" y1="${Math.max(42, dropY - 82 * stretchY).toFixed(1)}" x2="640" y2="${dropY.toFixed(1)}" stroke="#d6f2ff" stroke-width="2.6" opacity="${(op * 0.45).toFixed(2)}" stroke-linecap="round"/>
      <g transform="translate(640, ${dropY.toFixed(1)}) scale(${squashX.toFixed(3)}, ${stretchY.toFixed(3)})" opacity="${op.toFixed(2)}">
        <path d="M 0,-22 C 11,-5 15,11 0,20 C -15,11 -11,-5 0,-22 Z" fill="#bfeaff" stroke="#2b1b14" stroke-width="1.8"/>
        <path d="M -4,-10 C -7,-2 -7,6 -2,12" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="-4" cy="5" r="3.2" fill="#ffffff"/>
      </g>
    </g>`;
  }

  if (heroAction === "teardrop_wing_splash") {
    // Cel-animated expanding water-crown splash droplets bursting on the Swallow's wing (`sh16`)!
    const spU = clamp01((localT - 0.06) / Math.min(0.82, safeDur * 0.72));
    if (spU <= 0 || spU >= 1) return "";
    const ease = 1 - Math.pow(1 - spU, 2.2);
    const fade = spU < 0.2 ? spU / 0.2 : 1 - (spU - 0.2) / 0.8;
    const cx = 445;
    const cy = 415;
    const angles = [-142, -112, -82, -52, -26];
    const drops = angles.map((deg, i) => {
      const rad = (deg * Math.PI) / 180;
      const dist = (24 + (i % 2) * 16) + ease * (78 + (i % 3) * 22);
      const dx = Math.cos(rad) * dist;
      const dy = Math.sin(rad) * dist + spU * spU * 38;
      const r = (5.2 - ease * 2.4) * (i % 2 === 0 ? 1.1 : 0.85);
      return `<g transform="translate(${(cx + dx).toFixed(1)}, ${(cy + dy).toFixed(1)}) rotate(${(deg + 90).toFixed(0)})">
        <ellipse cx="0" cy="0" rx="${Math.max(1.4, r * 0.72).toFixed(1)}" ry="${Math.max(2.0, r * 1.25).toFixed(1)}" fill="#d8f3ff" stroke="#2b1b14" stroke-width="1.2"/>
        <circle cx="-0.6" cy="-0.8" r="${Math.max(0.7, r * 0.3).toFixed(1)}" fill="#ffffff"/>
      </g>`;
    }).join("");
    const ringRx = 14 + ease * 46;
    const ringRy = 6 + ease * 17;
    return `<g id="hero_act_wing_splash" opacity="${fade.toFixed(2)}" pointer-events="none">
      <ellipse cx="${cx}" cy="${cy}" rx="${ringRx.toFixed(1)}" ry="${ringRy.toFixed(1)}" fill="none" stroke="#e6f7ff" stroke-width="${(3.2 - ease * 2.0).toFixed(1)}"/>
      ${drops}
    </g>`;
  }

  if (heroAction === "weeping_prince_hover") {
    // `sh20`: Live rolling translucent teardrops down the Prince's cheek on the left +
    // LIVE 12fps flapping hovering Ghibli Swallow on the right!
    const tCyc1 = (localT * 0.48) % 1;
    const tCyc2 = (localT * 0.48 + 0.52) % 1;
    const tear1Y = lerp(318, 520, tCyc1 * tCyc1 * 0.65 + tCyc1 * 0.35);
    const tear1X = lerp(522, 504, tCyc1);
    const tear1Op = tCyc1 < 0.12 ? tCyc1 / 0.12 : tCyc1 > 0.85 ? (1 - tCyc1) / 0.15 : 0.92;
    const tear2Y = lerp(322, 495, tCyc2 * tCyc2 * 0.65 + tCyc2 * 0.35);
    const tear2X = lerp(652, 660, tCyc2);
    const tear2Op = tCyc2 < 0.12 ? tCyc2 / 0.12 : tCyc2 > 0.85 ? (1 - tCyc2) / 0.15 : 0.88;

    const hoverX = 1005 + Math.sin(localT * 2.1) * 14;
    const hoverY = 342 + Math.cos(localT * 3.2) * 11;
    return `<g id="hero_act_weeping_hover">
      <!-- Live 24fps Rolling Cheek Teardrops on Weeping Prince -->
      <g transform="translate(${tear1X.toFixed(1)}, ${tear1Y.toFixed(1)})" opacity="${tear1Op.toFixed(2)}">
        <path d="M 0,-11 C 5.5,-2 7,6 0,10.5 C -7,6 -5.5,-2 0,-11 Z" fill="#bfeaff" stroke="#2b5f8a" stroke-width="1.2"/>
        <circle cx="-1.8" cy="2.2" r="2.1" fill="#ffffff"/>
      </g>
      <g transform="translate(${tear2X.toFixed(1)}, ${tear2Y.toFixed(1)})" opacity="${tear2Op.toFixed(2)}">
        <path d="M 0,-9 C 4.5,-2 5.8,5 0,8.8 C -5.8,5 -4.5,-2 0,-9 Z" fill="#bfeaff" stroke="#2b5f8a" stroke-width="1.1"/>
        <circle cx="-1.4" cy="1.8" r="1.7" fill="#ffffff"/>
      </g>
      <!-- Live 12fps On-Twos Hovering Ghibli Swallow Gazing Tenderly at Prince -->
      ${renderFlyerEntitySvg({
        x: hoverX,
        y: hoverY,
        scale: 4.35,
        facing: -1,
        action: "hover",
        t: localT,
        listenLevel: 0.45,
        gaze: "center",
        rimColor: "#9ed0ff",
        lightDir: -1,
        spec: DEFAULT_GHIBLI_SWALLOW_SPEC,
      })}
    </g>`;
  }

  if (heroAction === "seamstress_hand_stitch") {
    // `sh29`: Live 24fps articulated large silver sewing needle & golden embroidery thread pulling through crimson satin!
    const phase = localT * 6.4;
    const pull = Math.sin(phase);
    const fabricPinchX = 612;
    const fabricPinchY = 358;
    const handTipX = 695 + Math.cos(phase) * 14;
    const handTipY = 262 - Math.max(-0.35, pull) * 34;
    const needleAngle = -34 + pull * 19;
    const rad = (needleAngle * Math.PI) / 180;
    const eyeX = handTipX - Math.cos(rad) * 34;
    const eyeY = handTipY - Math.sin(rad) * 34;
    const tipX = handTipX + Math.cos(rad) * 36;
    const tipY = handTipY + Math.sin(rad) * 36;
    const loopCtrlX = (fabricPinchX + eyeX) * 0.5 + 32;
    const loopCtrlY = Math.min(fabricPinchY, eyeY) - (26 + Math.max(0, pull) * 28);
    const candleFlicker = 0.10 + 0.05 * Math.sin(localT * 9.2);

    return `<g id="hero_act_hand_stitch" pointer-events="none">
      <!-- Warm Candlelight Flicker Rim Glow -->
      <circle cx="580" cy="320" r="340" fill="#ffd484" opacity="${candleFlicker.toFixed(3)}"/>
      <!-- Flowing Golden Silk Thread Loop -->
      <path d="M ${fabricPinchX},${fabricPinchY} Q ${loopCtrlX.toFixed(1)},${loopCtrlY.toFixed(1)} ${eyeX.toFixed(1)},${eyeY.toFixed(1)}" fill="none" stroke="#2b1b14" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M ${fabricPinchX},${fabricPinchY} Q ${loopCtrlX.toFixed(1)},${loopCtrlY.toFixed(1)} ${eyeX.toFixed(1)},${eyeY.toFixed(1)}" fill="none" stroke="#f5cf6e" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Articulated Glinting Silver Needle -->
      <line x1="${eyeX.toFixed(1)}" y1="${eyeY.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="#2b1b14" stroke-width="5.6" stroke-linecap="round"/>
      <line x1="${eyeX.toFixed(1)}" y1="${eyeY.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="#eef5fc" stroke-width="3.0" stroke-linecap="round"/>
      ${pull > 0.2 ? `<circle cx="${handTipX.toFixed(1)}" cy="${handTipY.toFixed(1)}" r="4.2" fill="#fffbe8" opacity="${(pull * 0.85).toFixed(2)}"/>` : ""}
    </g>`;
  }

  if (heroAction === "sick_boy_fever_breath") {
    // `sh30`: Live 24fps feverish chest/quilt breathing contour + dancing bedside candle glow!
    const breath = Math.sin(localT * 3.4);
    const liftY = -Math.max(0, breath) * 5.5;
    const candle = 0.14 + 0.06 * Math.sin(localT * 8.6) + 0.03 * Math.cos(localT * 13.1);
    return `<g id="hero_act_sick_boy" pointer-events="none">
      <!-- Warm Flickering Bedside Candle Halo -->
      <circle cx="145" cy="420" r="240" fill="#ffd27d" opacity="${candle.toFixed(3)}"/>
      <!-- Subtle Breathing Quilt Rise Crest & Fever Sweat Drop Sheen -->
      <g transform="translate(0, ${liftY.toFixed(2)})" opacity="${(0.45 + 0.25 * Math.max(0, breath)).toFixed(2)}">
        <path d="M 485,435 Q 655,392 845,448" fill="none" stroke="#fff0d4" stroke-width="3.2" stroke-linecap="round" opacity="0.45"/>
      </g>
    </g>`;
  }

  if (heroAction === "pluck_ruby_hilt") {
    // `sh37`: Live 12fps Ghibli Swallow swoops in, plucks the crimson ruby out of the sword hilt at `u = 0.48`,
    // turning the hilt socket dark-gold empty and banking away with the ruby gleaming in its beak!
    const pluckU = 0.48;
    const plucked = u >= pluckU;
    const rubyCx = meta?.rubyCx ?? 684;
    const rubyCy = meta?.rubyCy ?? 410;
    const rubyDs = meta?.rubyDs || [];

    // Beak tip at `(18.5 + 17.2) * scale = 35.7 * 4.5 ≈ +160px` horizontally from bird origin!
    let birdX, birdY, bankDeg, birdFacing;
    if (!plucked) {
      const p = clamp01(u / pluckU);
      const ease = 1 - Math.pow(1 - p, 2.2);
      birdX = lerp(285, rubyCx - 156, ease);
      birdY = lerp(245, rubyCy + 6, ease);
      bankDeg = lerp(12, -6, ease);
      birdFacing = 1;
    } else {
      const p = clamp01((u - pluckU) / (1 - pluckU));
      const ease = Math.pow(p, 1.5);
      // After plucking (`p > 0.14`), the Swallow banks and turns left (`facing = -1`) to soar off into the night sky!
      birdFacing = p < 0.14 ? 1 : -1;
      birdX = p < 0.14 ? lerp(rubyCx - 156, rubyCx - 175, p / 0.14) : lerp(rubyCx - 95, 355, (ease - 0.05) / 0.95);
      birdY = lerp(rubyCy + 4, 180, ease);
      bankDeg = p < 0.14 ? -12 : lerp(-8, -22, ease);
    }

    // Hilt Ruby Socket: gleaming red before `u = 0.48`, empty recessed dark-gold socket after `u = 0.48`!
    const hiltSocketSvg = rubyDs.length > 0
      ? `<g transform="translate(640, 360)">${rubyDs
          .map((rp) =>
            plucked
              ? `<path d="${rp.d}" fill="#4f370f" stroke="#2b1b14" stroke-width="1.6"/>`
              : `<path d="${rp.d}" fill="${rp.fill}"/>`
          )
          .join("")}</g>`
      : (!plucked
          ? `<polygon points="${rubyCx},${rubyCy - 24} ${rubyCx + 20},${rubyCy - 6} ${rubyCx + 13},${rubyCy + 20} ${rubyCx - 13},${rubyCy + 20} ${rubyCx - 20},${rubyCy - 6}" fill="#e01138" stroke="#2b1b14" stroke-width="2.2"/>`
          : `<polygon points="${rubyCx},${rubyCy - 22} ${rubyCx + 18},${rubyCy - 5} ${rubyCx + 12},${rubyCy + 18} ${rubyCx - 12},${rubyCy + 18} ${rubyCx - 18},${rubyCy - 5}" fill="#4f370f" stroke="#2b1b14" stroke-width="2.0"/>`);

    const flashDist = Math.abs(u - pluckU);
    const sparkOp = flashDist < 0.11 ? (1 - flashDist / 0.11) * 0.92 : 0;
    const sparkSvg = sparkOp > 0.02
      ? `<g transform="translate(${rubyCx.toFixed(1)}, ${rubyCy.toFixed(1)}) scale(${(1.5 - flashDist * 6).toFixed(2)})" opacity="${sparkOp.toFixed(2)}">
          <circle cx="0" cy="0" r="28" fill="#ff758f" opacity="0.35"/>
          <path d="M 0,-32 L 5,-5 L 32,0 L 5,5 L 0,32 L -5,5 L -32,0 L -5,-5 Z" fill="#fff5f7"/>
        </g>`
      : "";

    return `<g id="hero_act_pluck_ruby">
      ${hiltSocketSvg}
      ${renderFlyerEntitySvg({
        x: birdX,
        y: birdY,
        scale: 4.5,
        facing: birdFacing,
        action: plucked ? "fly" : "hover",
        t: localT,
        prop: plucked ? "ruby" : "",
        angleDeg: bankDeg,
        rimColor: "#ff9eb0",
        lightDir: 1,
        spec: DEFAULT_GHIBLI_SWALLOW_SPEC,
      })}
      ${sparkSvg}
    </g>`;
  }

  if (heroAction === "moon_ruby_flight") {
    // `sh40`: Live 12fps flapping Ghibli Swallow carrying the sparkling red ruby in a sweeping arc toward the crescent moon!
    const fx = lerp(290, 940, u);
    const fy = lerp(475, 225, u) - Math.sin(u * Math.PI) * 58;
    const sc = lerp(4.4, 2.7, u);
    const bank = -16 + Math.cos(u * Math.PI) * 7;
    return `<g id="hero_act_moon_flight">
      ${renderFlyerEntitySvg({
        x: fx,
        y: fy,
        scale: sc,
        facing: 1,
        action: "fly",
        t: localT,
        prop: "ruby",
        angleDeg: bank,
        rimColor: "#b8dcff",
        lightDir: 1,
        spec: DEFAULT_GHIBLI_SWALLOW_SPEC,
      })}
    </g>`;
  }

  return "";
}
