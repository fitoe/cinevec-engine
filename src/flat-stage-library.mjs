/**
 * @cinevec/engine — High-Craft Parametric Stage Library (v17.0)
 *
 * Eliminates LLM raw-SVG background roulette by providing art-directed,
 * soft-gradient, multi-plane pure-SVG stages parameterized by palette & mood.
 *
 * Presets:
 *  - `castle_exterior`  (snowy/dusk/night fortress + moon/sun halo + ridges)
 *  - `palace_window`    (framed window overlooking snow/garden + sill)
 *  - `grand_hall`       (arched hall, columns, carpet, sconces, optional magic mirror)
 *  - `forest`           (multi-plane pine/woodland forest + moon/sun halo)
 *  - `meadow_glade`     (warm sunrise/sunset blossom glade + hills + trees)
 *  - `cottage_interior` (cozy timber room + glowing fireplace + window + table)
 *  - `city_skyline`     (modern twilight/night skyline + soft atmospheric haze)
 *  - `scifi_bridge`     (starship viewport + stars + holographic console glow)
 */

function glow(id, cx, cy, r, color, opacity = 0.42) {
  return `<defs><radialGradient id="${id}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
}

export const STAGE_PRESETS = [
  "castle_exterior",
  "palace_window",
  "grand_hall",
  "forest",
  "meadow_glade",
  "cottage_interior",
  "city_skyline",
  "scifi_bridge",
];

export function renderStagePresetSvg(preset, params = {}) {
  const uid = String(params.uid || preset).replace(/[^a-zA-Z0-9_]/g, "");
  switch (preset) {
    case "castle_exterior":
      return `
        <defs><linearGradient id="${uid}_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0b1530"/><stop offset="55%" stop-color="#1e3c6b"/><stop offset="100%" stop-color="#587ea8"/></linearGradient></defs>
        <rect width="1280" height="720" fill="url(#${uid}_sky)"/>
        ${glow(`${uid}_mh`, 960, 150, 175, "#d9e8ff", 0.36)}<circle cx="960" cy="150" r="56" fill="#f5f9ff"/>
        <path d="M 0,530 Q 320,420 640,480 T 1280,450 L 1280,720 L 0,720 Z" fill="#1c3557"/>
        <g transform="translate(640,470)">
          <rect x="-150" y="-120" width="300" height="170" fill="#16213d"/>
          <rect x="-210" y="-165" width="76" height="215" fill="#121c33"/><polygon points="-222,-165 -172,-265 -122,-165" fill="#0d1426"/>
          <rect x="134" y="-165" width="76" height="215" fill="#121c33"/><polygon points="122,-165 172,-265 222,-165" fill="#0d1426"/>
          <rect x="-58" y="-215" width="116" height="265" fill="#1a2747"/><polygon points="-72,-215 0,-345 72,-215" fill="#0f172b"/>
          <rect x="-14" y="-160" width="28" height="46" rx="14" fill="#ffd97d"/><rect x="-182" y="-120" width="20" height="32" rx="10" fill="#ffd97d"/><rect x="162" y="-120" width="20" height="32" rx="10" fill="#ffd97d"/>
        </g>
        <path d="M 0,575 Q 380,520 760,565 T 1280,545 L 1280,720 L 0,720 Z" fill="#c9dcf0"/>
        <path d="M 0,635 Q 420,605 840,638 T 1280,625 L 1280,720 L 0,720 Z" fill="#eef5fc"/>`;

    case "palace_window":
      return `
        <defs>
          <linearGradient id="${uid}_rm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#151228"/><stop offset="65%" stop-color="#282246"/><stop offset="100%" stop-color="#18142b"/></linearGradient>
          <linearGradient id="${uid}_sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1c3663"/><stop offset="60%" stop-color="#5a82b5"/><stop offset="100%" stop-color="#bed2eb"/></linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#${uid}_rm)"/>
        <rect x="330" y="65" width="620" height="440" rx="18" fill="url(#${uid}_sk)"/>
        <path d="M 330,435 Q 480,385 640,425 T 950,405 L 950,505 L 330,505 Z" fill="#dbe7f5"/>
        <path d="M 330,468 Q 520,440 720,468 T 950,455 L 950,505 L 330,505 Z" fill="#f0f6fc"/>
        <g fill="#45658f"><polygon points="410,360 375,445 445,445"/><polygon points="870,350 835,445 905,445"/></g>
        <rect x="322" y="57" width="636" height="456" rx="18" fill="none" stroke="#120d1a" stroke-width="26"/>
        <rect x="630" y="57" width="20" height="456" fill="#120d1a"/><rect x="322" y="280" width="636" height="18" fill="#120d1a"/>
        <rect x="295" y="505" width="690" height="28" rx="6" fill="#191324"/>
        <rect x="0" y="560" width="1280" height="160" fill="#161224"/>`;

    case "grand_hall": {
      const mx = params.mirrorX ?? 885;
      const my = params.mirrorY ?? 295;
      const showMirror = params.showMirror !== false;
      const speaking = Boolean(params.mirrorSpeaking);
      return `
        <defs>
          <linearGradient id="${uid}_w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#110a20"/><stop offset="60%" stop-color="#271645"/><stop offset="100%" stop-color="#180f2a"/></linearGradient>
          <linearGradient id="${uid}_mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#154c79"/><stop offset="50%" stop-color="#1b7ca8"/><stop offset="100%" stop-color="#0e2c4a"/></linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#${uid}_w)"/>
        <path d="M 110,590 L 110,155 Q 240,35 370,155 L 370,590 Z" fill="#1e1236" stroke="#3c2666" stroke-width="2.5"/>
        <path d="M 510,590 L 510,105 Q 640,-10 770,105 L 770,590 Z" fill="#1e1236" stroke="#3c2666" stroke-width="2.5"/>
        <path d="M 910,590 L 910,155 Q 1040,35 1170,155 L 1170,590 Z" fill="#1e1236" stroke="#3c2666" stroke-width="2.5"/>
        <rect x="380" y="0" width="46" height="590" fill="#352059"/><rect x="854" y="0" width="46" height="590" fill="#352059"/>
        <rect x="0" y="582" width="1280" height="138" fill="#1b112f"/>
        <polygon points="480,582 800,582 960,720 320,720" fill="#6b1838" opacity="0.78"/>
        ${glow(`${uid}_cL`, 240, 264, 68, "#ffd166", 0.45)}${glow(`${uid}_cR`, 1040, 264, 68, "#ffd166", 0.45)}
        <rect x="234" y="280" width="12" height="32" rx="3" fill="#4f3768"/><path d="M 240,252 C 230,268 232,278 240,280 C 248,278 250,268 240,252 Z" fill="#ffb703"/>
        <rect x="1034" y="280" width="12" height="32" rx="3" fill="#4f3768"/><path d="M 1040,252 C 1030,268 1032,278 1040,280 C 1048,278 1050,268 1040,252 Z" fill="#ffb703"/>
        ${showMirror ? `<g transform="translate(${mx},${my})">
          ${glow(`${uid}_mh`, 0, 0, speaking ? 245 : 200, "#42e8ff", speaking ? 0.52 : 0.36)}
          <ellipse cx="0" cy="0" rx="106" ry="150" fill="#c98e1e"/><ellipse cx="-6" cy="-4" rx="102" ry="146" fill="#f0b429"/>
          <ellipse cx="0" cy="0" rx="88" ry="130" fill="#9c6a12"/><ellipse cx="0" cy="0" rx="80" ry="122" fill="url(#${uid}_mg)"/>
          <path d="M -52,-82 Q -22,-108 18,-98 Q -18,-78 -44,-40 Z" fill="#9cecff" opacity="0.22"/>
          <circle cx="0" cy="-148" r="14" fill="#f0b429"/><polygon points="0,-166 -8,-148 0,-134 8,-148" fill="#40e8d0"/>
          ${speaking ? `<ellipse cx="0" cy="-6" rx="52" ry="68" fill="none" stroke="#8fffe9" stroke-width="3" opacity="0.72"/><ellipse cx="-16" cy="-24" rx="5.5" ry="7" fill="#f2fffe"/><ellipse cx="16" cy="-24" rx="5.5" ry="7" fill="#f2fffe"/><ellipse cx="0" cy="10" rx="10" ry="7" fill="#f2fffe"/>` : ""}
        </g>` : ""}`;
    }

    case "meadow_glade":
      return `
        <defs><linearGradient id="${uid}_gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f7b29c"/><stop offset="48%" stop-color="#ffd9a0"/><stop offset="100%" stop-color="#fff4cc"/></linearGradient></defs>
        <rect width="1280" height="720" fill="url(#${uid}_gs)"/>
        ${glow(`${uid}_sun`, 640, 265, 270, "#ffe08a", 0.52)}<circle cx="640" cy="265" r="96" fill="#fff9db"/>
        <path d="M 0,485 Q 320,395 640,465 T 1280,435 L 1280,720 L 0,720 Z" fill="#c99cb8" opacity="0.55"/>
        <path d="M 0,565 Q 360,515 720,558 T 1280,535 L 1280,720 L 0,720 Z" fill="#8bb896"/>
        <path d="M 0,635 Q 420,600 840,640 T 1280,618 L 1280,720 L 0,720 Z" fill="#5e9670"/>
        <g><rect x="130" y="390" width="22" height="190" fill="#7d5342"/><circle cx="141" cy="360" r="78" fill="#ffb8c9"/><circle cx="96" cy="385" r="46" fill="#ffd1dc"/><circle cx="190" cy="382" r="44" fill="#ff9eb5"/></g>
        <g><rect x="1120" y="380" width="24" height="200" fill="#7d5342"/><circle cx="1132" cy="350" r="82" fill="#ffb8c9"/><circle cx="1082" cy="378" r="48" fill="#ffd1dc"/><circle cx="1182" cy="376" r="46" fill="#ff9eb5"/></g>`;

    case "cottage_interior":
      return `
        <defs><linearGradient id="${uid}_cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3b261c"/><stop offset="65%" stop-color="#593a28"/><stop offset="100%" stop-color="#422a1d"/></linearGradient></defs>
        <rect width="1280" height="720" fill="url(#${uid}_cw)"/>
        <rect x="0" y="0" width="1280" height="44" fill="#2b1b12"/><rect x="110" y="0" width="38" height="580" fill="#2b1b12"/><rect x="1132" y="0" width="38" height="580" fill="#2b1b12"/>
        <rect x="240" y="130" width="190" height="210" rx="12" fill="#183254" stroke="#2b1b12" stroke-width="14"/>
        <line x1="335" y1="130" x2="335" y2="340" stroke="#2b1b12" stroke-width="10"/><line x1="240" y1="235" x2="430" y2="235" stroke="#2b1b12" stroke-width="10"/>
        <circle cx="300" cy="182" r="24" fill="#fff4c4"/>
        <g transform="translate(960,290)">
          ${glow(`${uid}_fire`, 110, 215, 190, "#ff9933", 0.52)}
          <rect x="0" y="0" width="220" height="295" rx="8" fill="#4f4854"/><rect x="-14" y="0" width="248" height="24" rx="5" fill="#3b261c"/>
          <path d="M 46,295 L 46,185 A 64,64 0 0,1 174,185 L 174,295 Z" fill="#1f1410"/>
          <path d="M 110,165 C 76,225 78,278 110,285 C 142,278 144,225 110,165 Z" fill="#ff7b00"/>
          <path d="M 110,200 C 90,238 92,274 110,280 C 128,274 130,238 110,200 Z" fill="#ffd166"/>
        </g>
        <rect x="0" y="575" width="1280" height="145" fill="#301e14"/><rect x="0" y="575" width="1280" height="6" fill="#704a34"/>`;

    case "city_skyline":
      return `
        <defs><linearGradient id="${uid}_cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="60%" stop-color="#1e3a5f"/><stop offset="100%" stop-color="#e07a5f"/></linearGradient></defs>
        <rect width="1280" height="720" fill="url(#${uid}_cs)"/>
        ${glow(`${uid}_ch`, 640, 520, 320, "#f4a261", 0.34)}
        <path d="M 0,530 Q 320,475 640,515 T 1280,495 L 1280,720 L 0,720 Z" fill="#1b2a4a" opacity="0.72"/>
        <g fill="#16213e"><rect x="60" y="280" width="110" height="320"/><rect x="200" y="210" width="130" height="390"/><rect x="370" y="310" width="120" height="290"/><rect x="780" y="230" width="140" height="370"/><rect x="960" y="190" width="130" height="410"/><rect x="1120" y="300" width="110" height="300"/></g>
        <g fill="#ffd166" opacity="0.65"><rect x="225" y="245" width="16" height="22"/><rect x="265" y="245" width="16" height="22"/><rect x="815" y="270" width="18" height="24"/><rect x="995" y="235" width="18" height="24"/></g>
        <rect x="0" y="585" width="1280" height="135" fill="#101828"/>`;

    case "scifi_bridge":
      return `
        <defs><linearGradient id="${uid}_sb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#050914"/><stop offset="65%" stop-color="#0d1b36"/><stop offset="100%" stop-color="#13294b"/></linearGradient></defs>
        <rect width="1280" height="720" fill="url(#${uid}_sb)"/>
        ${glow(`${uid}_neb`, 640, 260, 290, "#38bdf8", 0.28)}
        <path d="M 0,0 L 1280,0 L 1280,110 L 1060,180 L 220,180 L 0,110 Z" fill="#111827"/>
        <path d="M 0,550 L 240,490 L 1040,490 L 1280,550 L 1280,720 L 0,720 Z" fill="#1e293b"/>
        <rect x="360" y="510" width="560" height="18" rx="9" fill="#38bdf8" opacity="0.55"/>`;

    default: // forest
      return `
        <defs><linearGradient id="${uid}_fs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#091329"/><stop offset="58%" stop-color="#173257"/><stop offset="100%" stop-color="#275070"/></linearGradient></defs>
        <rect width="1280" height="720" fill="url(#${uid}_fs)"/>
        ${glow(`${uid}_fm`, 640, 195, 235, "#fff4b8", 0.42)}<circle cx="640" cy="195" r="82" fill="#fff5c4"/>
        <path d="M 0,525 Q 320,455 640,515 T 1280,490 L 1280,720 L 0,720 Z" fill="#172c4c"/>
        ${[80, 220, 370, 520, 760, 920, 1080, 1220].map((tx, i) => `<polygon points="${tx},${310 - (i % 3) * 36} ${tx - 52},555 ${tx + 52},555" fill="#132a47"/>`).join("")}
        <path d="M 0,602 Q 360,565 720,598 T 1280,582 L 1280,720 L 0,720 Z" fill="#1c445c"/>
        <path d="M 0,656 Q 420,628 840,658 T 1280,644 L 1280,720 L 0,720 Z" fill="#15354a"/>`;
  }
}
