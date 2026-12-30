/**
 * @cinevec/engine — Authentic 2D Cinema Shot Grammar Engine (v22.0 · Route B)
 *
 * Replaces "1 flat wide wallpaper zoomed 1.6x" with 5 authentic 2D animation
 * cinematography templates used in Ghibli, Kyoto Animation, and commercial series:
 *   1. ESTABLISHING_WIDE  — Full detailed stage + subtle foreground depth frame + slow majestic sweep
 *   2. TWO_SHOT_STAGING   — Rule-of-Thirds spatial geography (two actors facing each other)
 *   3. OTS_REVERSE        — True 2D Over-The-Shoulder: directional depth-softened stage + hero subject + darkened foreground shoulder silhouette at 1.35x parallax
 *   4. PORTRAIT_CU        — True 2D Anime Portrait Close-Up: dedicated painterly bokeh & light-shaft mood backdrop (NEVER a zoomed wide room!) + clean single-subject portrait framing
 *   5. INSERT_ECU         — Bespoke pure-SVG prop/detail insert with macro camera motion
 */

export const SHOT_GRAMMAR_TEMPLATES = [
  "ESTABLISHING_WIDE",
  "TWO_SHOT_STAGING",
  "OTS_REVERSE",
  "PORTRAIT_CU",
  "INSERT_ECU",
  "EYES_ECU",
  "MIRROR_POV",
  "SILHOUETTE_BACKLIGHT",
  "EXPLAINER_BOARD",
  "COMPARE_SPLIT",
  "KEY_TAKEAWAY",
  "TIMELINE_SCROLL",
];

const MOOD_PALETTES = {
  winter_palace: {
    bgTop: "#13223b",
    bgMid: "#264266",
    bgBot: "#0d1628",
    orbA: "#dbeeff",
    orbB: "#ffd68a",
    beam: "#e6f4ff",
    rim: "#a8d4ff",
  },
  royal_hall: {
    bgTop: "#160d24",
    bgMid: "#2c1642",
    bgBot: "#0b0714",
    orbA: "#d4af37",
    orbB: "#8b46b5",
    beam: "#f3d58d",
    rim: "#c9a0ff",
  },
  enchanted_forest: {
    bgTop: "#0b1c26",
    bgMid: "#15363d",
    bgBot: "#081217",
    orbA: "#ffe89e",
    orbB: "#5ec4b6",
    beam: "#b9f0e4",
    rim: "#9ef0d6",
  },
  warm_cottage: {
    bgTop: "#241610",
    bgMid: "#4a2c1d",
    bgBot: "#140c08",
    orbA: "#ffb86b",
    orbB: "#ffe1a8",
    beam: "#ffd59a",
    rim: "#ffc582",
  },
  neutral_cinema: {
    bgTop: "#111a2e",
    bgMid: "#223457",
    bgBot: "#0a101f",
    orbA: "#9ec5ff",
    orbB: "#ffd580",
    beam: "#d6e8ff",
    rim: "#9bc4ff",
  },
};

export function resolveMoodKey(stagePreset = "", stageId = "", atmosphere = "") {
  const hint = `${stagePreset} ${stageId} ${atmosphere}`.toLowerCase();
  if (/(palace_window|snow|winter|castle)/.test(hint)) return "winter_palace";
  if (/(grand_hall|hall|throne|mirror|palace)/.test(hint)) return "royal_hall";
  if (/(forest|wood|glade|meadow|fireflies)/.test(hint)) return "enchanted_forest";
  if (/(cottage|tea|hearth|embers|room)/.test(hint)) return "warm_cottage";
  return "neutral_cinema";
}

export function resolveMoodRimColor(moodKey = "neutral_cinema", grade = "") {
  const g = String(grade || "").toLowerCase();
  if (g === "emerald_mirror") return "#2ef2a8";
  if (g === "crimson_rage") return "#ff6b81";
  if (g === "golden_bloom" || g === "winter_warm") return "#ffe299";
  if (g === "winter_cool") return "#b5dcff";
  if (g === "gothic_violet") return "#c89eff";
  if (g === "moonlit_teal") return "#7be6e0";
  const p = MOOD_PALETTES[moodKey] || MOOD_PALETTES.neutral_cinema;
  return p.rim || "#9ec5ff";
}

/**
 * Volumetric Diagonal Cinema God-Rays / Light Shafts rendered across the mid/actor space
 * so characters stand INSIDE the room's directional light rather than pasted on top of it.
 */
export function renderVolumetricLightBeamsSvg(moodKey = "neutral_cinema", uid = "beam") {
  const p = MOOD_PALETTES[moodKey] || MOOD_PALETTES.neutral_cinema;
  if (moodKey === "winter_palace") {
    return `<g id="${uid}_vol_beams" opacity="0.78">
      <defs>
        <linearGradient id="${uid}_vbw" x1="0.8" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="${p.beam}" stop-opacity="0.22"/>
          <stop offset="65%" stop-color="${p.beam}" stop-opacity="0.07"/>
          <stop offset="100%" stop-color="${p.beam}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <polygon points="740,0 1060,0 640,720 310,720" fill="url(#${uid}_vbw)"/>
      <polygon points="1090,0 1260,0 910,720 710,720" fill="url(#${uid}_vbw)" opacity="0.68"/>
    </g>`;
  }
  if (moodKey === "royal_hall") {
    return `<g id="${uid}_vol_beams" opacity="0.72">
      <defs>
        <linearGradient id="${uid}_vbh" x1="0.2" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stop-color="${p.orbB}" stop-opacity="0.18"/>
          <stop offset="55%" stop-color="${p.beam}" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="${p.beam}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <polygon points="170,0 380,0 630,720 380,720" fill="url(#${uid}_vbh)"/>
      <polygon points="760,0 960,0 1190,720 960,720" fill="url(#${uid}_vbh)" opacity="0.75"/>
    </g>`;
  }
  if (moodKey === "enchanted_forest") {
    return `<g id="${uid}_vol_beams" opacity="0.82">
      <defs>
        <linearGradient id="${uid}_vbf" x1="0.3" y1="0" x2="0.65" y2="1">
          <stop offset="0%" stop-color="${p.beam}" stop-opacity="0.20"/>
          <stop offset="62%" stop-color="${p.orbB}" stop-opacity="0.07"/>
          <stop offset="100%" stop-color="${p.orbB}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <polygon points="280,0 490,0 740,720 480,720" fill="url(#${uid}_vbf)"/>
      <polygon points="810,0 980,0 1210,720 990,720" fill="url(#${uid}_vbf)" opacity="0.65"/>
    </g>`;
  }
  return "";
}

/**
 * v29.0 Cinema Shot Grammar #6: `MIRROR_POV` — Looking OUT from inside an ornate baroque mirror!
 * Renders carved gilded mirror bezel corners, subtle diagonal glass sheen, and emerald mist edge glow.
 */
export function renderMirrorPovFrameSvg(uid = "mpov", tint = "#18d49c") {
  return `<g id="${uid}_mirror_pov_fg">
    <defs>
      <linearGradient id="${uid}_msheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.11"/>
        <stop offset="42%" stop-color="${tint}" stop-opacity="0.06"/>
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="${tint}" stop-opacity="0.04"/>
      </linearGradient>
      <radialGradient id="${uid}_mvig" cx="50%" cy="50%" r="58%">
        <stop offset="62%" stop-color="${tint}" stop-opacity="0"/>
        <stop offset="100%" stop-color="#051c16" stop-opacity="0.62"/>
      </radialGradient>
    </defs>
    <!-- Diagonal glass reflection streak -->
    <polygon points="180,0 440,0 160,720 0,720" fill="url(#${uid}_msheen)"/>
    <polygon points="880,0 1020,0 740,720 620,720" fill="url(#${uid}_msheen)" opacity="0.65"/>
    <rect width="1280" height="720" fill="url(#${uid}_mvig)"/>
    <!-- Ornate Baroque Gilded Mirror Frame Bezel around all 4 corners -->
    <path d="M 0,0 L 1280,0 L 1280,720 L 0,720 Z M 56,42 Q 640,18 1224,42 Q 1244,360 1224,678 Q 640,702 56,678 Q 36,360 56,42 Z" fill="#171110" fill-rule="evenodd"/>
    <path d="M 56,42 Q 640,18 1224,42 Q 1244,360 1224,678 Q 640,702 56,678 Q 36,360 56,42 Z" fill="none" stroke="#d4af37" stroke-width="6"/>
    <path d="M 68,54 Q 640,32 1212,54 Q 1230,360 1212,666 Q 640,688 68,666 Q 50,360 68,54 Z" fill="none" stroke="${tint}" stroke-width="2" opacity="0.48"/>
    <!-- Decorative Golden Corner Scrolls -->
    <circle cx="58" cy="46" r="14" fill="#d4af37" stroke="#7a5610" stroke-width="2"/>
    <circle cx="1222" cy="46" r="14" fill="#d4af37" stroke="#7a5610" stroke-width="2"/>
    <circle cx="58" cy="674" r="14" fill="#d4af37" stroke="#7a5610" stroke-width="2"/>
    <circle cx="1222" cy="674" r="14" fill="#d4af37" stroke="#7a5610" stroke-width="2"/>
  </g>`;
}

/**
 * v29.0 Cinema Shot Grammar #7: `EYES_ECU` — Authentic 2D Anime/Cinema Extreme Close-Up of Character Eyes!
 * Deterministically renders macro brows, gleaming irises with environment/mirror reflections,
 * eyelashes, and optional teardrops — breaking mid-shot monotony with dramatic emotional intensity!
 */
export function renderEyesEcuSvg(actorSpec = {}, expr = "neutral", gaze = "center", uid = "eyes", reflectColor = "#d6ecff") {
  const skin = actorSpec?.skin || actorSpec?.colors?.skin || "#fae0cc";
  const skinShadow = actorSpec?.skinShadow || actorSpec?.colors?.skinShadow || "#dfb8a4";
  const hair = actorSpec?.hairColor || "#1a1d2b";
  const iris = actorSpec?.irisColor || "#3a4c78";
  const ex = String(expr || "neutral").toLowerCase();
  const isAngry = /angry|furious|rage|wrath/.test(ex);
  const isShock = /shock|gasp|stun/.test(ex);
  const isTear = /tear|fear|sad|plead|cry/.test(ex);
  const isCold = /cold|haughty|stern/.test(ex);
  const gStr = String(gaze || "center").toLowerCase();
  const gx = gStr.includes("left") ? -14 : gStr.includes("right") ? 14 : 0;
  const gy = gStr.includes("down") ? 10 : gStr.includes("up") ? -10 : 0;
  const pR = isShock ? 24 : 36;

  const drawEye = (cx, isRight) => {
    const dir = isRight ? 1 : -1;
    const lidY = isCold ? 320 : isAngry ? 314 : isShock ? 276 : 292;
    const browPath = isAngry
      ? `M ${cx - 120 * dir},220 L ${cx + 105 * dir},264`
      : isTear
      ? `M ${cx - 115 * dir},260 Q ${cx},226 ${cx + 105 * dir},220`
      : isShock
      ? `M ${cx - 115 * dir},224 Q ${cx},186 ${cx + 110 * dir},224`
      : `M ${cx - 115 * dir},238 Q ${cx},208 ${cx + 110 * dir},238`;
    const tearDrop = isTear
      ? `<path d="M ${cx + 88 * dir},410 Q ${cx + 112 * dir},468 ${cx + 86 * dir},502 Q ${cx + 60 * dir},468 ${cx + 88 * dir},410 Z" fill="#cdeeff" opacity="0.90"/>
         <ellipse cx="${cx + 80 * dir}" cy="462" rx="6" ry="12" fill="#ffffff" opacity="0.65"/>`
      : "";
    return `<g>
      <!-- Sclera -->
      <ellipse cx="${cx}" cy="360" rx="112" ry="${isShock ? 76 : 64}" fill="#fffaf7" stroke="${skinShadow}" stroke-width="4"/>
      <!-- Iris with deep radial depth -->
      <circle cx="${cx + gx}" cy="${362 + gy}" r="${isShock ? 46 : 56}" fill="${iris}"/>
      <circle cx="${cx + gx}" cy="${362 + gy}" r="${pR}" fill="#0d101c"/>
      <!-- Specular catchlights & environmental reflection (e.g. emerald mirror glow!) -->
      <ellipse cx="${cx + gx + 18}" cy="${340 + gy}" rx="17" ry="13" fill="#ffffff" opacity="0.94"/>
      <ellipse cx="${cx + gx - 20}" cy="${382 + gy}" rx="11" ry="8" fill="${reflectColor}" opacity="0.82"/>
      <!-- Heavy upper eyelid & lush curved lash -->
      <path d="M ${cx - 122},${lidY} Q ${cx},${lidY - 42} ${cx + 122},${lidY} L ${cx + 126},250 L ${cx - 126},250 Z" fill="${skin}"/>
      <path d="${isRight ? `M ${cx - 116},${lidY + 4} Q ${cx},${lidY - 38} ${cx + 126},${lidY - 8}` : `M ${cx - 126},${lidY - 8} Q ${cx},${lidY - 38} ${cx + 116},${lidY + 4}`}" fill="none" stroke="#141622" stroke-width="11" stroke-linecap="round"/>
      <!-- Expressive Brow -->
      <path d="${browPath}" fill="none" stroke="${hair}" stroke-width="16" stroke-linecap="round"/>
      ${tearDrop}
    </g>`;
  };

  return `<g id="${uid}_eyes_ecu">
    <defs>
      <linearGradient id="${uid}_eskin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skinShadow}"/>
        <stop offset="22%" stop-color="${skin}"/>
        <stop offset="78%" stop-color="${skin}"/>
        <stop offset="100%" stop-color="${skinShadow}"/>
      </linearGradient>
      <radialGradient id="${uid}_evig" cx="50%" cy="50%" r="62%">
        <stop offset="55%" stop-color="#000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#05070e" stop-opacity="0.58"/>
      </radialGradient>
    </defs>
    <!-- Macro Face Skin Canvas -->
    <rect width="1280" height="720" fill="url(#${uid}_eskin)"/>
    <!-- Subtle Nose Bridge Shadow -->
    <path d="M 616,320 Q 640,420 622,520" fill="none" stroke="${skinShadow}" stroke-width="9" opacity="0.55" stroke-linecap="round"/>
    <!-- Left & Right Macro Illustrated Eyes -->
    ${drawEye(405, false)}
    ${drawEye(875, true)}
    <!-- Framing Hair Strands at Left/Right Edges -->
    <path d="M 0,0 L 145,0 C 125,220 95,460 120,720 L 0,720 Z" fill="${hair}"/>
    <path d="M 1280,0 L 1135,0 C 1155,220 1185,460 1160,720 L 1280,720 Z" fill="${hair}"/>
    <!-- Dramatic Cinema Letterbox-Free Top/Bottom Shadow Vignette + Environment Glow -->
    <rect width="1280" height="720" fill="${reflectColor}" opacity="0.14"/>
    <rect width="1280" height="720" fill="url(#${uid}_evig)"/>
  </g>`;
}

/**
 * v29.0 Cinema Shot Grammar #8: `SILHOUETTE_BACKLIGHT` — Dramatic Backlit Rim-Glow Backdrop!
 */
export function renderSilhouetteBacklightOverlaySvg(moodKey = "neutral_cinema", uid = "sil") {
  const p = MOOD_PALETTES[moodKey] || MOOD_PALETTES.neutral_cinema;
  return `<g id="${uid}_sil_glow">
    <defs>
      <radialGradient id="${uid}_sback" cx="50%" cy="46%" r="52%">
        <stop offset="0%" stop-color="${p.beam}" stop-opacity="0.72"/>
        <stop offset="48%" stop-color="${p.orbA}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#050812" stop-opacity="0.65"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#${uid}_sback)"/>
  </g>`;
}

/**
 * Dedicated 2D Anime Portrait Close-Up Bokeh & Light-Shaft Backdrop (1280x720).
 * Eliminates the "pasted giant character on 1.0x wide room" defect at the source!
 */
export function renderPortraitBokehBackdropSvg(moodKey = "neutral_cinema", uid = "cu") {
  const p = MOOD_PALETTES[moodKey] || MOOD_PALETTES.neutral_cinema;
  return `<g id="${uid}_portrait_bg">
    <defs>
      <linearGradient id="${uid}_pbg" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stop-color="${p.bgTop}"/>
        <stop offset="52%" stop-color="${p.bgMid}"/>
        <stop offset="100%" stop-color="${p.bgBot}"/>
      </linearGradient>
      <radialGradient id="${uid}_orb1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${p.orbA}" stop-opacity="0.42"/>
        <stop offset="55%" stop-color="${p.orbA}" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="${p.orbA}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}_orb2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${p.orbB}" stop-opacity="0.36"/>
        <stop offset="55%" stop-color="${p.orbB}" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="${p.orbB}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${uid}_beam" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.beam}" stop-opacity="0.20"/>
        <stop offset="100%" stop-color="${p.beam}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#${uid}_pbg)"/>
    <path d="M 160,0 L 440,0 L 820,720 L 480,720 Z" fill="url(#${uid}_beam)"/>
    <path d="M 760,0 L 980,0 L 1240,720 L 980,720 Z" fill="url(#${uid}_beam)" opacity="0.65"/>
    <circle cx="240" cy="210" r="190" fill="url(#${uid}_orb1)"/>
    <circle cx="1020" cy="260" r="220" fill="url(#${uid}_orb2)"/>
    <circle cx="640" cy="480" r="280" fill="url(#${uid}_orb1)" opacity="0.55"/>
    <circle cx="380" cy="520" r="120" fill="url(#${uid}_orb2)" opacity="0.7"/>
    <circle cx="880" cy="140" r="135" fill="url(#${uid}_orb1)" opacity="0.75"/>
  </g>`;
}

/**
 * Authentic 2D Over-The-Shoulder (OTS) Darkened Foreground Silhouette (v36.0 Multi-Species!).
 * Supports:
 *   - `humanoid`: Darkened foreground shoulder & back-of-head silhouette
 *   - `flyer`   : Low-angle OTS past perched/hovering bird head, beak & folded indigo wing feathers (looking UP!)
 *   - `statue`  : High-angle OTS past monumental gilded statue shoulder, cloak fold & sword pommel (looking DOWN!)
 */
export function renderOtsForegroundSilhouetteSvg(actorSpec = {}, side = "left", uid = "ots", opts = {}) {
  const isLeft = side !== "right";
  const rigType = actorSpec?.rigType || "humanoid";
  const hairCol = actorSpec?.hairColor || "#181a28";
  const coatCol = actorSpec?.colors?.topShadow || actorSpec?.colors?.top || "#1c1f30";
  const rimCol = actorSpec?.colors?.accent || "#9ec5ff";
  const flipTransform = isLeft ? "" : "translate(1280,0) scale(-1,1)";

  // v41.0 Authentic Cel-Cartoon OTS Foreground Framing:
  // When using cel_anime / traced Ghibli artwork, render real soft-darkened vector character/wing silhouettes
  // instead of legacy blocky geometric circle-balls or rectangle swords!
  if (rigType === "flyer" && actorSpec?.artStyle === "cel_anime") {
    const ox = side === "right" ? 1140 : 140;
    const sf = side === "right" ? -3.2 : 3.2;
    return `<g id="${uid}_ots_fg" transform="translate(${ox}, 605) scale(${sf}, 3.2)" opacity="0.92" style="filter: brightness(0.36) contrast(1.12)">
      <path d="M -26,8 L -64,-6 L -42,6 L -66,18 L -24,11 Z" fill="#101d36" stroke="#1a1110" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M -24,6 C -12,-8 10,-9 22,-2 C 18,9 -4,12 -24,7 Z" fill="#dce4f2" stroke="#1a1110" stroke-width="1.3"/>
      <path d="M -25,5 C -12,-9 11,-9 23,-2 C 8,-1 -6,2 -25,5 Z" fill="#182b4d" stroke="#1a1110" stroke-width="1.3"/>
      <path d="M -4,-2 C 8,-28 -18,-44 -34,-34 C -36,-18 -22,-4 -14,3 Z" fill="#1e355e" stroke="#1a1110" stroke-width="1.4" stroke-linejoin="round"/>
      <g transform="translate(19, -4) rotate(-18)">
        <circle cx="0" cy="0" r="8.4" fill="#182b4d" stroke="#1a1110" stroke-width="1.3"/>
        <path d="M -1,1 C 3,1 7,3 7,6 C 3,8 -2,7 -4,4 Z" fill="#c84630"/>
        <polygon points="7,-2.2 18,-0.5 7,1.8" fill="#1b1519"/>
      </g>
    </g>`;
  }

  if (actorSpec?.poseSvgs && (actorSpec.poseSvgs.default || actorSpec.poseSvgs.idle)) {
    const poseRef = actorSpec.poseSvgs.default || actorSpec.poseSvgs.idle;
    const ox = side === "right" ? 1145 : 135;
    const nat = actorSpec.naturalFacing === -1 ? -1 : 1;
    const faceInward = side === "right" ? -1 : 1;
    const sx = faceInward * nat * 2.55;
    return `<g id="${uid}_ots_fg" transform="translate(${ox}, 955) scale(${sx.toFixed(2)}, 2.55)" opacity="0.92" style="filter: brightness(0.32) contrast(1.15)">
      ${poseRef}
    </g>`;
  }

  if (rigType === "flyer") {
    const wingCol = actorSpec?.colors?.top || "#14223d";
    const throatCol = actorSpec?.colors?.accent || "#9e3522";
    const featherRim = "#8cb8f2";
    return `<g id="${uid}_ots_fg" transform="${flipTransform}" opacity="0.94">
      <defs>
        <linearGradient id="${uid}_ots_wing" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0%" stop-color="#050811"/>
          <stop offset="72%" stop-color="${wingCol}"/>
          <stop offset="100%" stop-color="${featherRim}" stop-opacity="0.52"/>
        </linearGradient>
      </defs>
      <!-- Foreground Perched/Hovering Swallow Wing & Shoulder framing lower corner (looking UP at monument!) -->
      <path d="M -45,740 L -45,515 C 25,485 118,502 196,558 C 252,598 298,662 330,740 Z" fill="url(#${uid}_ots_wing)"/>
      <!--Layered Primary Feather Tips -->
      <path d="M 92,520 Q 178,546 238,608 M 62,556 Q 154,586 218,652" fill="none" stroke="#060a14" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Foreground Swallow Head & Upturned Beak Silhouette gazing up toward subject -->
      <path d="M 28,532 C 12,472 44,412 104,406 C 156,402 192,438 188,488 C 185,522 154,548 112,552 Z" fill="url(#${uid}_ots_wing)"/>
      <polygon points="178,434 232,410 186,462" fill="#0c101a"/>
      <path d="M 152,472 C 172,474 185,488 178,508 C 162,516 142,506 138,492 Z" fill="${throatCol}" opacity="0.45"/>
      <!-- Crisp Moonlight Rim-Light along upturned crown, beak & wing edge -->
      <path d="M 104,406 C 154,402 184,424 188,442 L 230,411 M 145,526 C 210,564 275,628 326,736" fill="none" stroke="${featherRim}" stroke-width="3.0" opacity="0.48" stroke-linecap="round"/>
    </g>`;
  }

  if (rigType === "statue" && (actorSpec?.entityKind === "magic_mirror" || /mirror|魔镜/i.test(String(actorSpec?.name || "")))) {
    return `<g id="${uid}_ots_fg" transform="${flipTransform}" opacity="0.95">
      <defs>
        <linearGradient id="${uid}_ots_mframe" x1="0" y1="0" x2="1" y2="0.25">
          <stop offset="0%" stop-color="#05080b"/>
          <stop offset="68%" stop-color="#291b07"/>
          <stop offset="92%" stop-color="#8a621c"/>
          <stop offset="100%" stop-color="#2ef2a8" stop-opacity="0.88"/>
        </linearGradient>
      </defs>
      <!-- Baroque Gilded Floor Mirror Outer Frame & Trunnion Post in Foreground OTS -->
      <path d="M -50,740 L -50,40 C 55,48 152,118 202,248 C 236,338 232,455 192,548 L 245,578 L 268,740 Z" fill="url(#${uid}_ots_mframe)"/>
      <path d="M -30,115 C 48,132 124,205 152,320 C 174,412 162,502 118,568 L -30,610 Z" fill="#061c18"/>
      <!-- Crisp Emerald Spirit Backlight & Gilded Filigree Studs -->
      <path d="M 55,58 C 148,118 214,238 224,382 C 228,452 212,512 188,552" fill="none" stroke="#2ef2a8" stroke-width="4.2" opacity="0.68" stroke-linecap="round"/>
      <circle cx="156" cy="168" r="7" fill="#2ef2a8" opacity="0.75"/>
      <circle cx="216" cy="356" r="8" fill="#2ef2a8" opacity="0.8"/>
      <circle cx="192" cy="525" r="7" fill="#f0c869" opacity="0.7"/>
    </g>`;
  }

  if (rigType === "statue") {
    const goldShadow = "#291c06";
    const goldMid = actorSpec?.colors?.topShadow || "#7a5310";
    const goldRim = actorSpec?.hairHi || "#ffe89e";
    const hasRuby = opts.hasSwordRuby !== undefined ? Boolean(opts.hasSwordRuby) : (actorSpec?.hasSwordRuby !== false);
    return `<g id="${uid}_ots_fg" transform="${flipTransform}" opacity="0.94">
      <defs>
        <linearGradient id="${uid}_ots_gold" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0%" stop-color="#090704"/>
          <stop offset="68%" stop-color="${goldShadow}"/>
          <stop offset="92%" stop-color="${goldMid}"/>
          <stop offset="100%" stop-color="${goldRim}" stop-opacity="0.72"/>
        </linearGradient>
      </defs>
      <!-- Monumental Gilded Cloak & Shoulder framing upper/left foreground (looking DOWN from pedestal!) -->
      <path d="M -45,740 L -45,65 C 48,72 136,118 184,198 C 216,252 212,318 186,368 C 254,405 304,492 328,740 Z" fill="url(#${uid}_ots_gold)"/>
      <!-- Engraved Gold-Leaf Plate Seam & Rim Highlight -->
      <path d="M 88,102 C 154,142 198,215 186,356 M 192,374 C 258,416 302,506 325,735" fill="none" stroke="${goldRim}" stroke-width="3.4" opacity="0.52" stroke-linecap="round"/>
      <!-- Foreground Ceremonial Sword Hilt & Pommel Silhouette -->
      <g transform="translate(248, 535) rotate(16)">
        <rect x="-46" y="-8" width="92" height="16" rx="4" fill="#1f1505" stroke="${goldRim}" stroke-width="1.8" opacity="0.85"/>
        <rect x="-12" y="-56" width="24" height="48" rx="4" fill="#171004" stroke="${goldMid}" stroke-width="1.6"/>
        ${hasRuby
          ? `<polygon points="0,-88 22,-68 14,-46 -14,-46 -22,-68" fill="#8f0b24" stroke="#ff7a93" stroke-width="2.0"/>`
          : `<path d="M -14,-56 L -20,-76 M 0,-56 L 0,-78 M 14,-56 L 20,-76" fill="none" stroke="${goldRim}" stroke-width="3.0" stroke-linecap="round" opacity="0.65"/>`}
      </g>
    </g>`;
  }

  const hkOts = String(actorSpec?.headKind || "").toLowerCase();
  const otsCrownSvg = hkOts === "queen" || hkOts === "royal_hood"
    ? `<path d="M 58,158 L 72,96 L 106,134 L 138,82 L 166,132 L 198,98 L 204,164 Z" fill="#1c1306" stroke="${rimCol}" stroke-width="2.2" opacity="0.88"/>
       <path d="M 188,382 L 256,318 L 234,422 Z" fill="#10081c" stroke="${rimCol}" stroke-width="2.0" opacity="0.78"/>`
    : hkOts === "huntsman" || hkOts === "bearded_ranger"
    ? `<path d="M 12,242 C 28,142 126,118 216,166 C 244,180 258,198 264,212 C 192,202 88,214 12,242 Z" fill="#0d1a12"/>
       <path d="M 58,162 C 18,118 -8,92 -24,78 C 8,82 44,108 86,150 Z" fill="#3d1710" stroke="${rimCol}" stroke-width="1.6" opacity="0.75"/>`
    : hkOts === "snow_white"
    ? `<path d="M 128,136 C 148,108 182,116 172,144 C 194,132 206,156 182,166 Z" fill="#4a0e18" stroke="${rimCol}" stroke-width="1.8" opacity="0.82"/>`
    : "";
  const otsShoulderDetail = hkOts === "huntsman" || hkOts === "bearded_ranger"
    ? `<path d="M -35,442 C 68,392 198,418 278,498 L 254,538 C 178,468 65,448 -35,485 Z" fill="#14100c" stroke="${rimCol}" stroke-width="1.8" opacity="0.55"/>`
    : hkOts === "snow_white"
    ? `<ellipse cx="224" cy="468" rx="58" ry="44" fill="#1a1822" stroke="${rimCol}" stroke-width="2.2" opacity="0.62"/>`
    : `<path d="M 42,412 C 118,432 186,478 238,568" fill="none" stroke="#05060c" stroke-width="6" stroke-linecap="round" opacity="0.65"/>`;

  return `<g id="${uid}_ots_fg" transform="${flipTransform}" opacity="0.95">
    <defs>
      <linearGradient id="${uid}_ots_coat" x1="0" y1="0" x2="1" y2="0.35">
        <stop offset="0%" stop-color="#05070e"/>
        <stop offset="68%" stop-color="#0e1220"/>
        <stop offset="92%" stop-color="${coatCol}"/>
        <stop offset="100%" stop-color="${rimCol}" stop-opacity="0.72"/>
      </linearGradient>
      <linearGradient id="${uid}_ots_hair" x1="0" y1="0" x2="1" y2="0.28">
        <stop offset="0%" stop-color="#04050a"/>
        <stop offset="74%" stop-color="${hairCol}"/>
        <stop offset="100%" stop-color="${rimCol}" stop-opacity="0.62"/>
      </linearGradient>
    </defs>
    <!-- Sculpted 2-Tone Backlit Character Shoulder, Cloak & Collar -->
    <path d="M -45,740 L -45,418 C 46,366 164,386 242,448 C 296,492 328,586 346,740 Z" fill="url(#${uid}_ots_coat)"/>
    ${otsShoulderDetail}
    <!-- Archetype Headgear / Crown / Hood / Ribbon Bow -->
    ${otsCrownSvg}
    <!-- Sculpted Layered Back-of-Head & Cheek/Jaw Turn -->
    <path d="M 12,416 C -14,326 16,222 64,158 C 112,126 184,132 222,188 C 248,228 248,296 226,356 C 212,388 184,412 142,422 Z" fill="url(#${uid}_ots_hair)"/>
    <path d="M 176,172 C 216,214 224,284 202,354" fill="none" stroke="#05060d" stroke-width="5" opacity="0.55" stroke-linecap="round"/>
    <!-- Razor-Sharp 2-Tone Theatrical Rim-Light Cut separating Foreground OTS Actor from Midground Speaker -->
    <path d="M 138,136 C 192,142 234,186 242,256 C 246,306 232,358 204,396 M 176,396 C 254,424 306,506 344,736" fill="none" stroke="${rimCol}" stroke-width="3.6" opacity="0.64" stroke-linecap="round"/>
  </g>`;
}

/**
 * Multiplane Foreground Depth-Framing & Real Pass-Behind Occluders (`1.52x` parallax!).
 * When `fgOccluder` is `"pass_trunks"`, `"hall_pillar"`, or `"window_mullion"`, characters
 * physically walk/run BEHIND foreground columns, mullions, or tree trunks!
 */
export function renderForegroundDepthFrameSvg(moodKey = "neutral_cinema", uid = "fg", fgOccluder = "") {
  const occ = String(fgOccluder || "").toLowerCase();
  if (moodKey === "enchanted_forest") {
    const midTrunk = occ === "pass_trunks"
      ? `<g>
          <path d="M 488,-20 C 498,190 482,460 462,740 L 558,740 C 540,465 548,195 562,-20 Z" fill="#040b0f"/>
          <path d="M 556,-20 C 544,195 538,465 554,740" fill="none" stroke="#5ec4b6" stroke-width="2.6" opacity="0.34"/>
          <path d="M 488,120 Q 410,165 350,145 Q 415,135 490,95 Z" fill="#040b0f"/>
        </g>`
      : "";
    return `<g id="${uid}_depth_frame">
      <path d="M -45,740 L -45,-20 L 118,-20 C 92,190 88,450 132,740 Z" fill="#040b0f"/>
      <path d="M 116,-20 C 90,190 86,450 130,740" fill="none" stroke="#5ec4b6" stroke-width="2.4" opacity="0.30"/>
      <path d="M 1325,740 L 1325,-20 L 1168,-20 C 1196,210 1194,460 1146,740 Z" fill="#040b0f"/>
      <path d="M 1170,-20 C 1198,210 1196,460 1148,740" fill="none" stroke="#5ec4b6" stroke-width="2.2" opacity="0.26"/>
      <path d="M -30,735 Q 85,630 225,735 Z M 1045,735 Q 1185,625 1315,735 Z" fill="#051116"/>
      <path d="M -20,-15 L 280,-15 Q 165,55 82,132 L -20,185 Z" fill="#040b0f"/>
      <path d="M 1300,-15 L 1010,-15 Q 1135,55 1212,132 L 1300,185 Z" fill="#040b0f"/>
      ${midTrunk}
    </g>`;
  }
  if (moodKey === "royal_hall") {
    const midPillar = occ === "hall_pillar"
      ? `<g>
          <!-- 100% opaque solid sculpted Gothic stone column (never semi-transparent!) -->
          <rect x="905" y="-20" width="76" height="760" fill="#090714"/>
          <rect x="916" y="-20" width="16" height="760" fill="#130e24"/>
          <rect x="946" y="-20" width="10" height="760" fill="#05040c"/>
          <line x1="905" y1="-20" x2="905" y2="740" stroke="#c89eff" stroke-width="2.4" opacity="0.36"/>
          <rect x="895" y="655" width="96" height="85" rx="4" fill="#07050f" stroke="#2c1d45" stroke-width="1.6"/>
        </g>`
      : "";
    return `<g id="${uid}_depth_frame">
      <path d="M -35,0 L 98,0 Q 76,220 72,480 L 92,720 L -35,720 Z" fill="#07050f"/>
      <path d="M 96,0 Q 74,220 70,480 L 90,720" fill="none" stroke="#c89eff" stroke-width="2.0" opacity="0.28"/>
      <path d="M 1315,0 L 1184,0 Q 1206,220 1210,480 L 1190,720 L 1315,720 Z" fill="#07050f"/>
      <circle cx="96" cy="585" r="46" fill="#ffb86b" opacity="0.12"/>
      <circle cx="1184" cy="585" r="46" fill="#ffb86b" opacity="0.12"/>
      ${midPillar}
    </g>`;
  }
  if (moodKey === "winter_palace") {
    const mullion = occ === "window_mullion"
      ? `<g>
          <!-- 100% opaque solid carved ebony window mullion -->
          <rect x="862" y="-20" width="38" height="760" fill="#0a0d17"/>
          <rect x="870" y="-20" width="8" height="760" fill="#181f33"/>
          <line x1="862" y1="-20" x2="862" y2="740" stroke="#b5dcff" stroke-width="2.2" opacity="0.36"/>
        </g>`
      : "";
    return `<g id="${uid}_depth_frame">
      <path d="M -30,0 L 94,0 C 78,210 68,460 88,720 L -30,720 Z" fill="#0a0e1a"/>
      <path d="M 92,0 C 76,210 66,460 86,720" fill="none" stroke="#b5dcff" stroke-width="2.0" opacity="0.32"/>
      <path d="M 1310,0 L 1192,0 C 1208,210 1216,460 1198,720 L 1310,720 Z" fill="#0a0e1a"/>
      <circle cx="165" cy="145" r="34" fill="#e6f4ff" opacity="0.10"/>
      <circle cx="1115" cy="560" r="44" fill="#e6f4ff" opacity="0.10"/>
      ${mullion}
    </g>`;
  }
  return "";
}
