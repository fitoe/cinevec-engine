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
 * Authentic 2D Over-The-Shoulder (OTS) Darkened Foreground Shoulder & Head Silhouette.
 * Placed on the near-left (`side="left"`) or near-right (`side="right"`) edge, moving at 1.35x foreground parallax!
 */
export function renderOtsForegroundSilhouetteSvg(actorSpec = {}, side = "left", uid = "ots") {
  const isLeft = side !== "right";
  const hairCol = actorSpec?.hairColor || "#181a28";
  const coatCol = actorSpec?.colors?.topShadow || actorSpec?.colors?.top || "#1c1f30";
  const rimCol = actorSpec?.colors?.accent || "#9ec5ff";
  const flipTransform = isLeft ? "" : "translate(1280,0) scale(-1,1)";

  return `<g id="${uid}_ots_fg" transform="${flipTransform}" opacity="0.93">
    <defs>
      <linearGradient id="${uid}_ots_coat" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stop-color="#070912"/>
        <stop offset="72%" stop-color="${coatCol}"/>
        <stop offset="100%" stop-color="${rimCol}" stop-opacity="0.55"/>
      </linearGradient>
      <linearGradient id="${uid}_ots_hair" x1="0" y1="0" x2="1" y2="0.3">
        <stop offset="0%" stop-color="#06070f"/>
        <stop offset="78%" stop-color="${hairCol}"/>
        <stop offset="100%" stop-color="${rimCol}" stop-opacity="0.45"/>
      </linearGradient>
    </defs>
    <!-- Foreground darkened shoulder & upper back -->
    <path d="M -40,740 L -40,425 Q 48,370 158,395 Q 248,418 292,515 Q 325,595 342,740 Z" fill="url(#${uid}_ots_coat)"/>
    <!-- Foreground darkened back-of-head silhouette -->
    <path d="M 18,415 Q -10,330 22,235 Q 60,145 148,150 Q 225,156 238,248 Q 248,325 198,398 Q 140,422 18,415 Z" fill="url(#${uid}_ots_hair)"/>
    <!-- Crisp cinematic rim-light separating OTS silhouette from background -->
    <path d="M 148,150 Q 225,156 238,248 Q 248,325 198,398 M 158,395 Q 248,418 292,515 Q 325,595 342,740" fill="none" stroke="${rimCol}" stroke-width="3.2" opacity="0.42"/>
  </g>`;
}

/**
 * Subtle foreground depth-framing elements for ESTABLISHING_WIDE / TWO_SHOT_STAGING.
 * Creates real 3-plane 2D multiplane depth when moving at 1.28x parallax.
 */
export function renderForegroundDepthFrameSvg(moodKey = "neutral_cinema", uid = "fg") {
  if (moodKey === "enchanted_forest") {
    return `<g id="${uid}_depth_frame" opacity="0.72">
      <path d="M -20,720 L -20,460 Q 45,515 110,595 Q 150,655 185,720 Z" fill="#060f14"/>
      <path d="M 1300,720 L 1300,450 Q 1230,520 1165,600 Q 1120,660 1085,720 Z" fill="#060f14"/>
      <path d="M -20,-10 L 210,-10 Q 120,45 48,110 L -20,165 Z" fill="#060f14" opacity="0.75"/>
      <path d="M 1300,-10 L 1070,-10 Q 1160,45 1232,110 L 1300,165 Z" fill="#060f14" opacity="0.75"/>
    </g>`;
  }
  if (moodKey === "royal_hall" || moodKey === "winter_palace") {
    return `<g id="${uid}_depth_frame" opacity="0.45">
      <path d="M -15,0 L 82,0 Q 56,220 42,460 L 60,720 L -15,720 Z" fill="#060812"/>
      <path d="M 1295,0 L 1198,0 Q 1224,220 1238,460 L 1220,720 L 1295,720 Z" fill="#060812"/>
    </g>`;
  }
  return "";
}
