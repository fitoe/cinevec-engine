/**
 * @cinevec/engine v33.0 — Multi-Species & Universal Entity Rig System (`entity-rigs.mjs`)
 *
 * Breaks the "humanoid-only paper-doll" ceiling by providing first-class 24fps pure-vector
 * skeletal & procedural rigs for non-human and specialized dramatic entities:
 *   1. `flyer`    — Articulated birds/winged creatures (swallow, dove, raven) with curved 2D flight arcs,
 *                   12Hz wingbeat dynamics, landing flare, perched head-tilt/beak speech, and beak-held props (`ruby`).
 *   2. `statue`   — Monumental gilded/stone/bronze statues: ZERO chest breathing, ZERO cartoon mouth flapping,
 *                   ZERO random blinking; features metallic foil specular sheen, faceted sapphire eyes,
 *                   stateful sword-hilt ruby (`hasRuby`), and physically rolling crystal teardrops (`weeping`).
 *   3. `prop_rig` — Articulated mechanical/sci-fi/symbolic entities (`radar_dish`, `droplet_probe`, `custom_parts`)
 *                   ready for hard sci-fi (*Three-Body*) and mechanical props.
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

let __entityUid = 0;

/**
 * Compute 2D curved trajectory & velocity vector for flyers and moving entities.
 * Supports `x, y -> toX, toY` plus `arcY` (negative = upward swoop arc, positive = dip swoop).
 */
export function computeEntityFlight(actor, localT, dur) {
  const x0 = Number(actor?.x ?? 640);
  const y0 = Number(actor?.y ?? 360);
  const hasToX = actor?.toX !== undefined && Number.isFinite(Number(actor.toX));
  const hasToY = actor?.toY !== undefined && Number.isFinite(Number(actor.toY));
  if (!hasToX && !hasToY) {
    return { x: x0, y: y0, vx: 0, vy: 0, angleDeg: 0, progress: 0 };
  }
  const x1 = hasToX ? Number(actor.toX) : x0;
  const y1 = hasToY ? Number(actor.toY) : y0;
  const safeDur = Math.max(0.15, Number(dur || 1));
  const act = String(actor?.action || "fly").toLowerCase();
  // Landing finishes at ~72% of shot so bird settles onto perch cleanly
  const moveSpan = act === "land" ? safeDur * 0.75 : safeDur;
  const u = clamp01(Number(localT || 0) / Math.max(0.12, moveSpan));
  const eased = act === "land" ? (1 - Math.pow(1 - u, 2.4)) : act === "takeoff" ? Math.pow(u, 1.8) : u;

  const arcY = Number.isFinite(Number(actor?.arcY)) ? Number(actor.arcY) : (hasToY ? -36 : -22);
  const parabola = 4 * eased * (1 - eased) * arcY;
  const dParabolaDu = 4 * (1 - 2 * eased) * arcY;

  const x = lerp(x0, x1, eased);
  const y = lerp(y0, y1, eased) + parabola;
  const moving = Number(localT || 0) < moveSpan;
  const vx = moving ? (x1 - x0) / moveSpan : 0;
  const vy = moving ? ((y1 - y0) + dParabolaDu) / moveSpan : 0;
  const rawAngle = moving && (Math.abs(vx) > 2 || Math.abs(vy) > 2)
    ? (Math.atan2(vy, Math.abs(vx)) * 180) / Math.PI
    : 0;
  const angleDeg = Math.max(-34, Math.min(34, rawAngle));
  return { x, y, vx, vy, angleDeg, progress: u, landed: act === "land" && u >= 0.99 };
}

/**
 * Render an articulated pure-vector Flyer (`species: "swallow" | "dove" | "raven"`).
 */
export function renderFlyerEntitySvg({
  x = 640,
  y = 360,
  scale = 1,
  facing = 1,
  action = "fly",
  t = 0,
  speechLevel = 0,
  listenLevel = 0,
  expr = "neutral",
  gaze = "center",
  prop = "",
  angleDeg = 0,
  landed = false,
  rimColor = "",
  lightDir = 0,
  ambientShade = 0,
  spec = {},
}) {
  const uid = `fly${++__entityUid}`;
  const species = String(spec.species || "swallow").toLowerCase();
  const act = landed ? "perch" : String(action || "perch").toLowerCase();
  const isFlying = /fly|glide|hover|pluck|takeoff|swoop/.test(act) || (act === "land" && !landed);
  const isHover = /hover|pluck/.test(act) || (act === "land" && !landed);
  const isGlide = act === "glide";

  const backCol = spec.colors?.top || (species === "dove" ? "#eef3fa" : species === "raven" ? "#171a26" : "#182b4d");
  const backHi = spec.hairHi || (species === "dove" ? "#ffffff" : species === "raven" ? "#2e354d" : "#2f4f85");
  const bellyCol = spec.colors?.skin || (species === "raven" ? "#232738" : "#f6f2e9");
  const throatCol = spec.colors?.accent || (species === "dove" ? "#d9e2f0" : species === "raven" ? "#39304a" : "#c84630");
  const isCelGhibli = spec.artStyle === "cel_anime";
  const lineCol = spec.lineCol || (isCelGhibli ? "#2b1b14" : "#1a1110");
  const sf = facing < 0 ? -1 : 1;
  const localLight = lightDir !== 0 ? lightDir * sf : 1;

  // v42.0 Traditional 12fps "On-Twos" Keyframed Cel Wingbeat Timing for Ghibli cel_anime flyers!
  const animT = (isCelGhibli && isFlying && !isGlide) ? Math.floor(Math.max(0, t) * 12) / 12 : t;
  const wingFreq = isHover ? 19.0 : isGlide ? 3.2 : 14.5;
  const flap = isGlide ? 0.35 + 0.12 * Math.sin(animT * wingFreq) : Math.sin(animT * wingFreq);
  const beakOpen = speechLevel > 0.06 ? Math.min(1, speechLevel) * 7.5 : 0;
  const listenNod = listenLevel > 0.05 ? -listenLevel * 5.2 + Math.sin(t * 5.5) * 1.4 : 0;
  const listenBlink = listenLevel <= 0.04 && (t % 3.4) > 3.25;
  const headTilt = (gaze === "up" ? -18 : gaze === "down" ? 14 : (act === "perch" ? Math.sin(t * 2.4) * 4 : 0)) + listenNod;
  const hasRuby = prop === "ruby" || spec.hasRubyInBeak;

  const rubySvg = hasRuby
    ? `<g transform="translate(17.2, ${(1.0 + beakOpen * 0.25).toFixed(1)})">
        <circle cx="0" cy="0" r="10.2" fill="#ff4d6d" opacity="0.24" stroke="none"/>
        <polygon points="0,-6.8 5.8,-1.8 4.0,5.8 -4.0,5.8 -5.8,-1.8" fill="#e01138" stroke="${lineCol}" stroke-width="1.2" stroke-linejoin="round"/>
        <polygon points="0,-6.8 4.8,-1.8 0,2.0 -3.0,-1.8" fill="#ff7a93" opacity="0.92" stroke="none"/>
        <circle cx="-1.5" cy="-2.4" r="1.35" fill="#ffffff" stroke="none"/>
      </g>`
    : "";

  if (isCelGhibli && species === "swallow") {
    // v42.0 Hand-Crafted Studio Ghibli 5-Phase Cel-Shaded Swallow Rig (100% style match from WS to 5.4x ECU!)
    const wingPhase = Math.round(((flap + 1) * 0.5) * 4); // 0=deep downstroke, 1=down-mid, 2=level glide, 3=up-sweep, 4=high upstroke
    const FAR_WINGS = [
      "M -2,1 C 8,16 2,30 -16,34 C -14,20 -10,9 -9,1 Z",
      "M -2,-1 C 8,8 0,18 -18,21 C -15,11 -11,4 -9,0 Z",
      "M -3,-3 C 8,-10 -4,-16 -24,-14 C -19,-7 -13,-2 -10,0 Z",
      "M -3,-4 C 8,-22 -6,-34 -24,-36 C -20,-21 -15,-9 -10,-1 Z",
      "M -2,-5 C 12,-30 2,-46 -16,-50 C -18,-33 -15,-16 -10,-1 Z",
    ];
    const NEAR_WINGS = [
      "M 1,1 C 14,18 6,36 -18,44 C -20,34 -18,22 -14,12 C -19,18 -24,25 -28,28 C -26,16 -20,6 -13,2 Z",
      "M 1,0 C 14,10 2,22 -24,26 C -23,18 -19,10 -14,4 Z",
      "M 1,-2 C 14,-8 -4,-16 -34,-15 C -30,-7 -22,-1 -13,3 Z",
      "M 1,-3 C 14,-24 -2,-38 -28,-42 C -27,-31 -23,-20 -17,-11 C -23,-17 -29,-24 -34,-27 C -31,-14 -22,-4 -13,2 Z",
      "M 2,-4 C 18,-32 8,-52 -16,-58 C -20,-45 -19,-31 -16,-19 C -22,-27 -27,-36 -31,-41 C -30,-25 -23,-10 -13,2 Z",
    ];
    const COVERT_BANDS = [
      "M -1,2 C 7,12 2,21 -12,25 C -12,15 -9,7 -7,2 Z",
      "M -1,0 C 7,6 0,12 -14,14 C -12,8 -9,3 -7,1 Z",
      "M -1,-2 C 7,-6 -3,-10 -18,-9 C -15,-4 -11,-1 -7,1 Z",
      "M -1,-3 C 8,-14 -1,-23 -16,-25 C -15,-15 -12,-7 -7,1 Z",
      "M 0,-3 C 10,-19 4,-31 -10,-35 C -12,-23 -11,-11 -7,1 Z",
    ];

    if (isFlying) {
      const bodyBob = (flap * -2.6).toFixed(1);
      const tailDrag = (flap * 4.5).toFixed(1);
      const tilt = isHover ? -17 : angleDeg;
      return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${(sf * scale).toFixed(3)}, ${scale.toFixed(3)})">
        <g transform="translate(0, ${bodyBob}) rotate(${tilt.toFixed(1)})" stroke="${lineCol}" stroke-linejoin="round" stroke-linecap="round">
          <!-- Far Wing (2-tone deep slate indigo) -->
          <path d="${FAR_WINGS[wingPhase]}" fill="#11203d" stroke-width="1.35"/>
          <!-- Forked Swallow Tail Streamers with Secondary Drag -->
          <g transform="translate(-18, 3) rotate(${tailDrag}) translate(18, -3)">
            <path d="M -17,0 L -56,-12 L -35,1 L -58,13 L -17,5 Z" fill="${backCol}" stroke-width="1.35"/>
            <path d="M -22,1 L -45,-7 M -22,4 L -47,9" fill="none" stroke="${backHi}" stroke-width="0.9" opacity="0.7"/>
          </g>
          <!-- Sculpted Cream Belly & Warm Cel Shadow -->
          <path d="M -22,2 C -12,-9 9,-10 21,-3 C 17,9 -3,12 -22,4 Z" fill="${bellyCol}" stroke-width="1.35"/>
          <path d="M -21,4 C -6,9 12,8 19,1 C 14,9 -4,11 -21,4 Z" fill="#dfd7c8" stroke="none"/>
          <!-- Sleek Glossy Indigo Back Saddle & Sheen -->
          <path d="M -23,2 C -12,-10 10,-10 21,-3 C 8,-1 -6,1 -23,2 Z" fill="${backCol}" stroke-width="1.3"/>
          <path d="M -14,-5 C -3,-8 8,-8 16,-4 C 6,-4 -5,-3 -14,-5 Z" fill="${backHi}" stroke="none" opacity="0.82"/>
          <!-- Near Keyframed Ghibli Wing + Pale Secondary Covert Highlight -->
          <path d="${NEAR_WINGS[wingPhase]}" fill="${backCol}" stroke-width="1.45"/>
          <path d="${COVERT_BANDS[wingPhase]}" fill="${backHi}" stroke="none" opacity="0.75"/>
          <!-- Expressive Ghibli Swallow Head, Russet Gorget & Twin-Catchlight Eye -->
          <g transform="translate(18.5, -3.2) rotate(${(headTilt * 0.5).toFixed(1)})">
            <path d="M -8.2,1 C -8.5,-5.5 -3.5,-9.2 2.5,-8.6 C 7.8,-8.0 10.2,-3.8 9.2,1.8 C 7.8,6.8 1.5,8.5 -4.5,6.5 C -7.2,5.4 -8.1,3.2 -8.2,1 Z" fill="${backCol}" stroke-width="1.35"/>
            <path d="M -3.5,-6.6 C 0.5,-8.0 5.0,-7.2 7.2,-4.6" fill="none" stroke="${backHi}" stroke-width="1.2" opacity="0.8"/>
            <path d="M -1.8,0.8 C 3.2,0.4 8.2,2.2 8.5,5.6 C 4.5,8.4 -1.5,7.8 -4.2,4.6 Z" fill="${throatCol}" stroke="none"/>
            <!-- Tapered Cartoon Upper & Lower Beak -->
            <path d="M 7.2,-2.2 L 17.8,-0.2 L 7.4,1.6 Z" fill="#2a2024" stroke-width="1.1"/>
            <path d="M 7.2,1.5 L 16.4,${(2.3 + beakOpen * 0.45).toFixed(1)} L 6.6,${(3.4 + beakOpen * 0.3).toFixed(1)} Z" fill="#1d1518" stroke-width="1.0"/>
            <!-- Large Expressive Ghibli Bird Eye -->
            <ellipse cx="2.8" cy="-2.1" rx="2.35" ry="2.45" fill="#121016" stroke="none"/>
            <circle cx="3.5" cy="-2.9" r="0.92" fill="#ffffff" stroke="none"/>
            <circle cx="2.1" cy="-1.2" r="0.45" fill="#bfe4ff" stroke="none"/>
            ${rimColor ? `<path d="M -5,-7.6 Q 2,-9.5 8,-4.5" fill="none" stroke="${rimColor}" stroke-width="1.25" opacity="0.72"/>` : ""}
            ${rubySvg}
          </g>
        </g>
      </g>`;
    }
  }

  const defs = `<defs>
    <linearGradient id="${uid}_back" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${backHi}"/><stop offset="55%" stop-color="${backCol}"/><stop offset="100%" stop-color="#0c1528"/>
    </linearGradient>
    <linearGradient id="${uid}_wing" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${backHi}"/><stop offset="100%" stop-color="#0d172c"/>
    </linearGradient>
  </defs>`;

  let bodyMarkup = "";
  if (isFlying) {
    // Aerodynamic flying swallow with swept forked tail & dual articulated flapping wings
    const wingY = (-flap * 34).toFixed(1);
    const farWingY = (-flap * 26 - 7).toFixed(1);
    const wingMidY = (-flap * 18 - 8).toFixed(1);
    const bodyBob = (flap * -2.8).toFixed(1);
    const tailDrag = (flap * 4.2).toFixed(1);
    const tilt = isHover ? -16 : angleDeg;
    bodyMarkup = `<g transform="translate(0, ${bodyBob}) rotate(${tilt.toFixed(1)})">
      <!-- Far Wing (behind body) -->
      <path d="M -4,-4 Q 6,${farWingY} -22,${(Number(farWingY) * 1.15).toFixed(1)} Q -18,${(Number(farWingY) * 0.5).toFixed(1)} -12,0 Z" fill="#101d36" stroke="${lineCol}" stroke-width="1.2"/>
      <!-- Signature Forked Swallow Tail Streamers with Aerodynamic Hinge Drag -->
      <g transform="translate(-18, 3) rotate(${tailDrag}) translate(18, -3)">
        <path d="M -18,1 L -54,-11 L -34,1 L -56,12 L -18,5 Z" fill="url(#${uid}_back)" stroke="${lineCol}" stroke-width="1.3" stroke-linejoin="round"/>
      </g>
      <!-- Sleek Streamlined Belly & Back -->
      <path d="M -22,2 C -12,-9 8,-10 20,-3 C 16,8 -4,11 -22,4 Z" fill="${bellyCol}" stroke="${lineCol}" stroke-width="1.3"/>
      <path d="M -23,2 C -12,-10 10,-10 21,-3 C 8,-2 -6,0 -23,2 Z" fill="url(#${uid}_back)" stroke="${lineCol}" stroke-width="1.2"/>
      <!-- Near Articulated Primary Wing with Hand-Ink Feather Barbs -->
      <path d="M -2,-2 Q 10,${wingMidY} -28,${wingY} Q -32,${(Number(wingY) * 0.55).toFixed(1)} -14,3 Z" fill="url(#${uid}_wing)" stroke="${lineCol}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M -5,-1 Q -12,${(Number(wingY) * 0.52).toFixed(1)} -23,${(Number(wingY) * 0.82).toFixed(1)} M -9,1 Q -16,${(Number(wingY) * 0.42).toFixed(1)} -25,${(Number(wingY) * 0.62).toFixed(1)}" fill="none" stroke="${lineCol}" stroke-width="1.05" stroke-linecap="round" opacity="0.82"/>
      <!-- Head, Russet Throat & Expressive Eye -->
      <g transform="translate(18, -3) rotate(${(headTilt * 0.5).toFixed(1)})">
        <circle cx="0" cy="0" r="8.2" fill="url(#${uid}_back)" stroke="${lineCol}" stroke-width="1.3"/>
        <path d="M -1,1 C 3,1 7,3 7,6 C 3,8 -2,7 -4,4 Z" fill="${throatCol}"/>
        <!-- Upper & Lower Beak -->
        <polygon points="7,-2 17,0 7,1.5" fill="#231c21"/>
        <polygon points="7,1.5 16,${(2.2 + beakOpen * 0.45).toFixed(1)} 6.5,${(3.2 + beakOpen * 0.3).toFixed(1)}" fill="#181217"/>
        <circle cx="2.6" cy="-2.0" r="2.1" fill="#0d0e17"/>
        <circle cx="3.3" cy="-2.7" r="0.8" fill="#ffffff"/>
        ${rubySvg}
      </g>
    </g>`;
  } else {
    // Perched swallow: delicate talons gripping (0,0), folded wing primaries, forked tail resting down, lively head turns!
    const shiver = act === "shiver" ? Math.sin(t * 28) * 1.4 : 0;
    const breath = Math.sin(t * 3.8) * 0.7;
    const shadowX = (-localLight * 2.5).toFixed(1);
    const rimArc = localLight >= 0 ? "M -4,-8 Q 3,-10 8,-4" : "M -8,-4 Q -4,-10 3,-8";
    bodyMarkup = `<g transform="translate(${shiver.toFixed(1)}, 0)">
      <!-- Grounded Perch Contact Occlusion Shadow -->
      <ellipse cx="${shadowX}" cy="1.2" rx="11.5" ry="2.6" fill="#070c18" opacity="0.34"/>
      <!-- Delicate Bird Legs & Talons anchored precisely at y=0 perch -->
      <path d="M -3,-11 L -2,0 M -5,0 L 2,0 M 3,-11 L 4,0 M 1,0 L 8,0" stroke="#2c2220" stroke-width="1.6" stroke-linecap="round"/>
      <!-- Resting Forked Tail Extending Below Perch -->
      <path d="M -12,-14 L -36,6 L -22,-5 L -32,12 L -9,-10 Z" fill="url(#${uid}_back)" stroke="${lineCol}" stroke-width="1.3" stroke-linejoin="round"/>
      <!-- Cream Breast & Rounded Perched Body -->
      <g transform="translate(0, ${breath.toFixed(2)})">
        <ellipse cx="0" cy="-19" rx="13" ry="11" transform="rotate(-24 0 -19)" fill="${bellyCol}" stroke="${lineCol}" stroke-width="1.35"/>
        <!-- Folded Indigo Wing Primaries with Hand-Ink Feather Barbs -->
        <path d="M -13,-14 C -8,-28 6,-30 11,-24 C 4,-15 -8,-10 -18,-8 Z" fill="url(#${uid}_wing)" stroke="${lineCol}" stroke-width="1.5"/>
        <path d="M 3,-23 C -2,-17 -9,-13 -15,-10 M 0,-25 C -5,-20 -10,-16 -14,-13" fill="none" stroke="${lineCol}" stroke-width="1.05" stroke-linecap="round" opacity="0.82"/>
        <!-- Head, Russet Chin, Eye & Speaking Beak -->
        <g transform="translate(8, -30) rotate(${headTilt.toFixed(1)})">
          <circle cx="0" cy="0" r="8.6" fill="url(#${uid}_back)" stroke="${lineCol}" stroke-width="1.35"/>
          <path d="M -1,2 C 4,1 8,3 8,7 C 4,9 -2,8 -4,5 Z" fill="${throatCol}"/>
          <polygon points="7.5,-2 17.5,-0.5 7.5,1.5" fill="#231c21"/>
          <polygon points="7.2,1.5 16.5,${(2.2 + beakOpen * 0.5).toFixed(1)} 6.8,${(3.4 + beakOpen * 0.35).toFixed(1)}" fill="#181217"/>
          ${listenBlink
            ? `<path d="M 0.6,-2.1 Q 2.8,-0.8 5.0,-2.1" fill="none" stroke="#0d0e17" stroke-width="1.4" stroke-linecap="round"/>`
            : `<circle cx="2.8" cy="-2.2" r="2.3" fill="#0d0e17"/><circle cx="3.5" cy="-2.9" r="0.85" fill="#ffffff"/>`}
          ${rimColor ? `<path d="${rimArc}" fill="none" stroke="${rimColor}" stroke-width="1.4" opacity="0.68" stroke-linecap="round"/>` : ""}
          ${rubySvg}
        </g>
      </g>
    </g>`;
  }

  const shadeOverlay = ambientShade > 0.02
    ? `<g opacity="${Math.min(0.45, ambientShade).toFixed(2)}"><circle cx="0" cy="-16" r="1" fill="none"/></g>`
    : "";

  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${(sf * scale).toFixed(3)}, ${scale.toFixed(3)})">
    ${defs}${bodyMarkup}${shadeOverlay}
  </g>`;
}

/**
 * Render a Monumental Statue Entity (`rigType: "statue"` — e.g. Gilded Happy Prince).
 * Strictly enforces statue physics:
 *   - 0 chest breathing, 0 body bobbing, 0 cape flutter, 0 random blinking, 0 cartoon mouth flapping!
 *   - Expresses speech & emotion through subtle golden aura resonance, sapphire eye gleam, and rolling crystal teardrops!
 */
export function renderStatueEntitySvg({
  x = 640,
  y = 560,
  scale = 1,
  view = "three_quarter",
  facing = 1,
  t = 0,
  speechLevel = 0,
  expr = "solemn",
  gaze = "down",
  rimColor = "#ffe599",
  lightDir = 0,
  spec = {},
}) {
  const uid = `st${++__entityUid}`;
  const isMagicMirror =
    spec.entityKind === "magic_mirror" ||
    /mirror|魔镜/i.test(String(spec.name || spec.id || ""));

  if (isMagicMirror) {
    // v45.0 100% Pure-Vector Theatrical Baroque Floor Magic Mirror & Speaking Emerald Spirit Mask Rig
    // Stand & bronze frame have 0.00px breathing/wobble; inner emerald mist swirls at 24fps and spirit mask tracks gaze & 5-vowel speech!
    const sfMirror = facing < 0 ? -1 : 1;
    const gStrM = String(gaze || "left").toLowerCase();
    const mgx = (gStrM.includes("left") ? -2.2 : gStrM.includes("right") ? 2.2 : 0) * sfMirror;
    const mgy = gStrM.includes("down") ? 1.4 : gStrM.includes("up") ? -1.4 : 0;
    const mOpen = speechLevel > 0.06 ? clamp01(speechLevel) : 0;
    const mistA = (Math.sin(t * 1.9) * 8).toFixed(1);
    const mistB = (Math.cos(t * 1.5) * 9).toFixed(1);
    const pulseOp = (0.18 + (mOpen > 0 ? mOpen * 0.28 : 0.06 * Math.sin(t * 2.4))).toFixed(2);
    const VISEME_SEQ = ["ah", "ee", "oh", "ah", "fv", "ee", "oh", "ah"];
    const vShape = VISEME_SEQ[Math.floor(Math.max(0, t * 24) / 3) % VISEME_SEQ.length];
    const mRx = mOpen > 0 ? (vShape === "oh" ? 3.4 + mOpen * 1.8 : vShape === "ee" ? 5.6 + mOpen * 2.0 : 4.6 + mOpen * 2.2) : 5.2;
    const mRy = mOpen > 0 ? (vShape === "fv" ? 1.1 : vShape === "ee" ? 1.6 + mOpen * 1.8 : 2.0 + mOpen * 3.6) : 0.8;

    return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)}, ${scale.toFixed(3)})">
      <defs>
        <linearGradient id="${uid}_bronze" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f2cf78"/><stop offset="45%" stop-color="#b88732"/><stop offset="100%" stop-color="#5e3e10"/>
        </linearGradient>
        <radialGradient id="${uid}_glass" cx="50%" cy="44%" r="58%">
          <stop offset="0%" stop-color="#15473e"/><stop offset="65%" stop-color="#092420"/><stop offset="100%" stop-color="#041110"/>
        </radialGradient>
        <radialGradient id="${uid}_aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#2ef2a8" stop-opacity="${pulseOp}"/><stop offset="100%" stop-color="#2ef2a8" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <!-- Floor contact shadow -->
      <ellipse cx="0" cy="2" rx="54" ry="8" fill="#060913" opacity="0.48"/>
      <!-- Ambient emerald resonance halo -->
      <circle cx="0" cy="-148" r="118" fill="url(#${uid}_aura)"/>
      <!-- Rigid Carved Lion-Claw Bronze Pedestal & Trunnion Yoke -->
      <g stroke="#2a1a08" stroke-width="1.5" stroke-linejoin="round">
        <path d="M -46,0 C -36,-12 -20,-16 -12,-28 L 12,-28 C 20,-16 36,-12 46,0 L 32,2 C 22,-5 12,-8 0,-8 C -12,-8 -22,-5 -32,2 Z" fill="url(#${uid}_bronze)"/>
        <rect x="-11" y="-62" width="22" height="36" rx="4" fill="url(#${uid}_bronze)"/>
        <ellipse cx="0" cy="-44" rx="15" ry="5" fill="#d9a84e"/>
        <!-- Yoke arms holding the oval mirror -->
        <path d="M -8,-58 C -58,-64 -78,-104 -76,-148 L -68,-148 C -70,-108 -52,-72 -6,-66 Z" fill="url(#${uid}_bronze)"/>
        <path d="M 8,-58 C 58,-64 78,-104 76,-148 L 68,-148 C 70,-108 52,-72 6,-66 Z" fill="url(#${uid}_bronze)"/>
        <circle cx="-73" cy="-148" r="5.5" fill="#f0c869"/><circle cx="73" cy="-148" r="5.5" fill="#f0c869"/>
        <!-- Ornate Baroque Dragon-Crest Outer Frame -->
        <path d="M 0,-256 L -14,-236 L -28,-242 L -22,-224 L 22,-224 L 28,-242 L 14,-236 Z" fill="url(#${uid}_bronze)"/>
        <ellipse cx="0" cy="-148" rx="65" ry="88" fill="url(#${uid}_bronze)"/>
        <ellipse cx="0" cy="-148" rx="56" ry="79" fill="#6e4914"/>
        <ellipse cx="0" cy="-148" rx="52" ry="75" fill="url(#${uid}_glass)"/>
        <!-- Emerald cabochon jewels at cardinal points -->
        <circle cx="0" cy="-239" r="4.2" fill="#2ef2a8"/><circle cx="-60" cy="-148" r="3.6" fill="#2ef2a8"/><circle cx="60" cy="-148" r="3.6" fill="#2ef2a8"/><circle cx="0" cy="-64" r="3.8" fill="#2ef2a8"/>
      </g>
      <!-- Swirling 24fps Emerald Mist Ribbons inside Mirror Glass -->
      <g opacity="0.45">
        <ellipse cx="${mistA}" cy="-148" rx="38" ry="58" fill="none" stroke="#2ef2a8" stroke-width="2.2" stroke-dasharray="18 12"/>
        <ellipse cx="${mistB}" cy="-146" rx="44" ry="64" fill="none" stroke="#18a87c" stroke-width="1.6" stroke-dasharray="24 14"/>
      </g>
      <!-- Sculpted Theatrical Emerald Spirit Mask -->
      <g transform="translate(${(mgx * 0.6).toFixed(1)}, ${(-148 + Math.sin(t * 1.7) * 1.6).toFixed(1)})">
        <path d="M -25,-20 C -25,-40 -12,-48 0,-48 C 12,-48 25,-40 25,-20 C 24,6 15,26 0,36 C -15,26 -24,6 -25,-20 Z" fill="#1c6b58" stroke="#42e6b0" stroke-width="1.3" opacity="0.92"/>
        <path d="M 0,-47 C 12,-47 23,-39 23,-20 C 22,5 14,24 0,35 Z" fill="#11473b" opacity="0.52"/>
        <!-- Solemn arched brows -->
        <path d="M -18,-17 Q -10,-23 -3,-17 M 3,-17 Q 10,-23 18,-17" fill="none" stroke="#85ffd2" stroke-width="1.8" stroke-linecap="round"/>
        <!-- Glowing jade spirit eyes tracking speaker -->
        <ellipse cx="-10.5" cy="-10" rx="5.6" ry="3.4" fill="#08241e" stroke="#5cf2be" stroke-width="1.0"/>
        <ellipse cx="10.5" cy="-10" rx="5.6" ry="3.4" fill="#08241e" stroke="#5cf2be" stroke-width="1.0"/>
        <circle cx="${(-10.5 + mgx * 0.55).toFixed(1)}" cy="${(-10 + mgy * 0.4).toFixed(1)}" r="2.2" fill="#a8ffe0"/>
        <circle cx="${(10.5 + mgx * 0.55).toFixed(1)}" cy="${(-10 + mgy * 0.4).toFixed(1)}" r="2.2" fill="#a8ffe0"/>
        <!-- Sculpted nose bridge -->
        <path d="M 0,-11 L -2.2,5 Q 0,7.5 2.4,5" fill="none" stroke="#75f0c4" stroke-width="1.35" stroke-linecap="round"/>
        <!-- Live 24fps 5-Vowel Speaking Spirit Mouth -->
        ${mOpen > 0
          ? `<g data-auto-viseme="1" data-viseme-open="1" transform="translate(0, 17.5)">
              <ellipse cx="0" cy="0" rx="${mRx.toFixed(1)}" ry="${mRy.toFixed(1)}" fill="#051c17" stroke="#5cf2be" stroke-width="1.3"/>
              <ellipse cx="0" cy="${(mRy * 0.3).toFixed(1)}" rx="${(mRx * 0.5).toFixed(1)}" ry="${(mRy * 0.3).toFixed(1)}" fill="#29b88a" opacity="0.65"/>
            </g>`
          : `<path d="M -6.5,17.5 Q 0,19.5 6.5,17.5" fill="none" stroke="#6ef7c8" stroke-width="1.6" stroke-linecap="round"/>`}
      </g>
      <!-- Diagonal Specular Glass Glint -->
      <path d="M -32,-202 L -18,-208 L 24,-96 L 10,-90 Z" fill="#ffffff" opacity="0.07"/>
    </g>`;
  }
  const isSide = view === "side";
  const isThreeQ = view === "three_quarter";
  const sf = facing < 0 ? -1 : 1;
  const localLight = lightDir !== 0 ? lightDir * sf : 1;
  const ex = String(expr || "solemn").toLowerCase();
  const isWeeping = Boolean(spec.weeping) || /tear|weep|cry|sad|sorrow/.test(ex);
  const hasSapphires = spec.hasSapphires !== false;
  const hasSwordRuby = spec.hasSwordRuby !== false;
  const hasPedestal = spec.hasPedestal !== false;

  const goldLight = spec.hairHi || "#fff0a6";
  const goldMid = spec.colors?.skin || "#f0c248";
  const goldDeep = spec.colors?.topShadow || "#a87616";
  const lineCol = "#3d2808";
  const resonance = speechLevel > 0.05 ? 0.14 + speechLevel * 0.24 : 0.06 + 0.04 * Math.sin(t * 2.0);
  const shimmerX = -18 + ((t * 16) % 56);

  const gStr = String(gaze || "down").toLowerCase();
  const gx = gStr.includes("left") ? -1.4 : gStr.includes("right") ? 1.4 : 0;
  const gy = gStr.includes("down") ? 1.3 : gStr.includes("up") ? -1.2 : 0;

  // Continuous rolling crystal teardrops down the gilded cheeks when weeping!
  const renderRollingTear = (startX, startY, phaseOffset) => {
    if (!isWeeping) return "";
    const cycle = (t * 0.58 + phaseOffset) % 1;
    const ty = startY + cycle * 28;
    const op = cycle < 0.15 ? cycle / 0.15 : cycle > 0.85 ? (1 - cycle) / 0.15 : 0.92;
    const rScale = 0.75 + 0.35 * Math.sin(cycle * Math.PI);
    return `<line x1="${startX.toFixed(1)}" y1="${startY.toFixed(1)}" x2="${startX.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#d8f2ff" stroke-width="1.1" opacity="0.32" stroke-linecap="round"/>
    <g transform="translate(${startX.toFixed(1)}, ${ty.toFixed(1)}) scale(${rScale.toFixed(2)})" opacity="${op.toFixed(2)}">
      <path d="M 0,-5 C 3,-1 3.8,3 0,5.2 C -3.8,3 -3,-1 0,-5 Z" fill="#bfe8ff" stroke="#4a8db8" stroke-width="0.7"/>
      <circle cx="-0.9" cy="1.0" r="1.1" fill="#ffffff"/>
    </g>`;
  };

  const renderSapphireEye = (cx, cy, rx) => {
    if (!hasSapphires) {
      // Plucked hollow lead eye socket (for later acts!)
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="4.6" fill="#3a3d47" stroke="${lineCol}" stroke-width="1.3"/>`;
    }
    return `<g>
      <ellipse cx="${cx}" cy="${cy}" rx="${(rx * 1.15).toFixed(1)}" ry="5.4" fill="#e8f3ff" stroke="${lineCol}" stroke-width="1.2"/>
      <polygon points="${cx + gx},${cy - 4.4 + gy} ${cx + rx * 0.88 + gx},${cy + gy} ${cx + gx},${cy + 4.4 + gy} ${cx - rx * 0.88 + gx},${cy + gy}" fill="#1b62db" stroke="#0b2d78" stroke-width="0.8"/>
      <polygon points="${cx + gx},${cy - 2.4 + gy} ${cx + rx * 0.45 + gx},${cy + gy} ${cx + gx},${cy + 2.4 + gy} ${cx - rx * 0.45 + gx},${cy + gy}" fill="#6eb2ff"/>
      <circle cx="${(cx + 1.4 + gx).toFixed(1)}" cy="${(cy - 1.5 + gy).toFixed(1)}" r="1.3" fill="#ffffff"/>
    </g>`;
  };

  const fx = isThreeQ ? 5 : 0;
  const eyesMarkup = isSide
    ? renderSapphireEye(17, -196, 4.2) + renderRollingTear(18, -189, 0.0)
    : renderSapphireEye(-11 + fx, -196, 4.6) + renderSapphireEye(12 + fx * 0.7, -196, isThreeQ ? 4.0 : 4.6)
      + renderRollingTear(-11 + fx, -189, 0.0) + renderRollingTear(13 + fx * 0.7, -189, 0.48);

  const pedestalSvg = hasPedestal
    ? `<g id="${uid}_plinth">
        <rect x="-54" y="0" width="108" height="16" rx="2" fill="#d9cbb8" stroke="#5c4f42" stroke-width="1.6"/>
        <rect x="-46" y="16" width="92" height="140" fill="#cbbba6" stroke="#5c4f42" stroke-width="1.6"/>
        <line x1="-26" y1="22" x2="-26" y2="150" stroke="#9e8d79" stroke-width="2"/>
        <line x1="0" y1="22" x2="0" y2="150" stroke="#9e8d79" stroke-width="2"/>
        <line x1="26" y1="22" x2="26" y2="150" stroke="#9e8d79" stroke-width="2"/>
      </g>`
    : "";

  const swordHiltSvg = `<g transform="translate(${isSide ? -4 : -28}, -92) rotate(14)">
    <!-- Ceremonial Gilded Sword Scabbard & Crossguard -->
    <rect x="-3.5" y="0" width="7" height="68" rx="2" fill="url(#${uid}_goldDark)" stroke="${lineCol}" stroke-width="1.3"/>
    <rect x="-13" y="-3" width="26" height="5.5" rx="2" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.3"/>
    <rect x="-3" y="-17" width="6" height="14" rx="1.5" fill="url(#${uid}_goldDark)" stroke="${lineCol}" stroke-width="1.2"/>
    ${hasSwordRuby
      ? `<g transform="translate(0, -21)">
          <circle cx="0" cy="0" r="10" fill="#ff2a55" opacity="${(0.22 + 0.14 * Math.sin(t * 3.4)).toFixed(2)}"/>
          <polygon points="0,-7.5 6.8,-2 4.5,6.5 -4.5,6.5 -6.8,-2" fill="#d40e32" stroke="#4d0311" stroke-width="1.2"/>
          <polygon points="0,-7.5 5,-2 0,2.5 -3.5,-2" fill="#ff7a93" opacity="0.88"/>
          <circle cx="-1.8" cy="-2.5" r="1.5" fill="#ffffff"/>
        </g>`
      : `<g transform="translate(0, -20)">
          <circle cx="0" cy="0" r="4.6" fill="#3a2a0d" stroke="${lineCol}" stroke-width="1.2"/>
          <path d="M -4.2,2.5 L -6.2,-4.5 M 0,3.2 L 0,-5.5 M 4.2,2.5 L 6.2,-4.5" fill="none" stroke="${goldLight}" stroke-width="1.3" stroke-linecap="round"/>
        </g>`}
  </g>`;

  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${(sf * scale).toFixed(3)}, ${scale.toFixed(3)})">
    <defs>
      <linearGradient id="${uid}_gold" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stop-color="${goldDeep}"/>
        <stop offset="38%" stop-color="${goldMid}"/>
        <stop offset="68%" stop-color="${goldLight}"/>
        <stop offset="100%" stop-color="${goldDeep}"/>
      </linearGradient>
      <linearGradient id="${uid}_goldDark" x1="0" y1="0" x2="1" y2="0.8">
        <stop offset="0%" stop-color="#78510a"/>
        <stop offset="52%" stop-color="${goldMid}"/>
        <stop offset="100%" stop-color="#5e3e06"/>
      </linearGradient>
      <radialGradient id="${uid}_aura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe899" stop-opacity="${resonance.toFixed(2)}"/>
        <stop offset="100%" stop-color="#ffe899" stop-opacity="0"/>
      </radialGradient>
    </defs>
    ${pedestalSvg}
    <!-- Grounded Marble Plinth Contact Occlusion Shadow -->
    <ellipse cx="${(-localLight * 5).toFixed(1)}" cy="1.2" rx="36" ry="5.5" fill="#080d1a" opacity="0.36"/>
    <!-- Telepathic Golden Heart Resonance Halo (replaces cartoon flapping jaw when speaking!) -->
    <circle cx="0" cy="-148" r="95" fill="url(#${uid}_aura)"/>
    <!-- Rigid Sculpted Gilded Cloak (0 wind flutter — carved metal drapery!) -->
    <path d="M -30,-166 C -52,-120 -56,-52 -48,-4 L 42,-4 C 46,-54 42,-120 28,-166 Z" fill="url(#${uid}_goldDark)" stroke="${lineCol}" stroke-width="1.7" stroke-linejoin="round"/>
    <!-- Gilded Boots Fastened Forever to Plinth at y=0 -->
    <path d="M -22,-66 L -18,0 L -4,0 L -6,-66 Z M 6,-66 L 5,0 L 20,0 L 18,-66 Z" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.5"/>
    <rect x="-23" y="-6" width="21" height="6" rx="2" fill="${goldDeep}" stroke="${lineCol}" stroke-width="1.3"/>
    <rect x="3" y="-6" width="21" height="6" rx="2" fill="${goldDeep}" stroke="${lineCol}" stroke-width="1.3"/>
    <!-- Sculpted Gilded Royal Tunic & Gold-Leaf Seam Lines -->
    <path d="M -28,-166 L 26,-166 L 32,-64 L -32,-64 Z" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.6" stroke-linejoin="round"/>
    <line x1="0" y1="-164" x2="0" y2="-64" stroke="${lineCol}" stroke-width="1.1" opacity="0.55"/>
    <line x1="-26" y1="-114" x2="26" y2="-114" stroke="${goldDeep}" stroke-width="3.5"/>
    <!-- Rigid Sculpted Arms (Right hand resting calmly on sword pommel, Left arm poised serenely) -->
    <path d="M -28,-162 L -38,-112 L -28,-96 L -20,-102 L -20,-152 Z" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.5"/>
    <path d="M 26,-162 L 35,-112 L 26,-88 L 18,-92 L 19,-152 Z" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.5"/>
    ${swordHiltSvg}
    <!-- Neck & Sculpted Gilded Prince Head (0 head bob, fixed solemn tilt) -->
    <rect x="-7" y="-180" width="14" height="18" rx="4" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.3"/>
    <path d="${isSide ? "M -14,-218 C 12,-222 28,-208 27,-186 C 26,-170 12,-162 -6,-164 C -20,-166 -24,-182 -22,-198 Z" : `M -26,-202 C -26,-222 -14,-228 ${fx * 0.3},-228 C ${14 + fx * 0.3},-228 26,-222 26,-202 C 26,-180 15,-164 0,-163 C -15,-164 -26,-180 -26,-202 Z`}" fill="url(#${uid}_gold)" stroke="${lineCol}" stroke-width="1.6"/>
    <!-- Subtle Metallic Foil Shimmer Band -->
    <line x1="${shimmerX.toFixed(1)}" y1="-160" x2="${(shimmerX + 12).toFixed(1)}" y2="-70" stroke="#ffffff" stroke-width="2.2" opacity="0.18" stroke-linecap="round"/>
    <!-- Sculpted Golden Curls & Royal Crown -->
    <path d="M -28,-204 C -28,-228 -12,-236 0,-236 C 12,-236 28,-228 28,-204 C 18,-215 8,-218 0,-210 C -8,-218 -18,-215 -28,-204 Z" fill="url(#${uid}_goldDark)" stroke="${lineCol}" stroke-width="1.4"/>
    <path d="M -20,-226 L -16,-244 L -7,-233 L 0,-249 L 7,-233 L 16,-244 L 20,-226 Z" fill="${goldLight}" stroke="${lineCol}" stroke-width="1.4"/>
    ${eyesMarkup}
    <!-- Serene Engraved Statue Nose & Closed Melancholic Lips (NEVER flaps open!) -->
    <path d="${isSide ? "M 24,-198 L 29,-190 L 24,-187" : `M ${fx * 0.7},-195 L ${fx * 0.7 + 2},-187 L ${fx * 0.7 - 1},-186`}" fill="none" stroke="${lineCol}" stroke-width="1.3" stroke-linecap="round"/>
    <path d="${isSide ? "M 16,-178 Q 21,-180 25,-177" : `M ${-6 + fx * 0.7},-177 Q ${fx * 0.7},-179.5 ${6 + fx * 0.7},-177`}" fill="none" stroke="${lineCol}" stroke-width="1.5" stroke-linecap="round"/>
    ${rimColor ? `<path d="${localLight >= 0 ? "M 20,-224 C 30,-206 30,-182 22,-166 M 27,-160 C 37,-128 33,-94 26,-66" : "M -20,-224 C -30,-206 -30,-182 -22,-166 M -29,-160 C -40,-128 -36,-94 -30,-66"}" fill="none" stroke="${rimColor}" stroke-width="2.1" opacity="0.62" stroke-linecap="round"/>` : ""}
  </g>`;
}

/**
 * Render an Articulated Prop/Sci-Fi Rig (`rigType: "prop_rig"` — radar dishes, probes, custom SVG parts).
 */
export function renderPropRigEntitySvg({
  x = 640,
  y = 560,
  scale = 1,
  t = 0,
  action = "idle",
  spec = {},
}) {
  const uid = `pr${++__entityUid}`;
  const subtype = String(spec.subtype || "radar_dish").toLowerCase();
  if (spec.customParts?.bodySvg) {
    const rot = action === "spin" ? (t * 45) % 360 : Math.sin(t * 1.8) * 3;
    return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)})">${spec.customParts.bodySvg}</g>`;
  }
  if (subtype === "droplet_probe") {
    const hoverY = Math.sin(t * 2.6) * 8;
    return `<g transform="translate(${x.toFixed(1)}, ${(y + hoverY).toFixed(1)}) scale(${scale.toFixed(3)})">
      <defs>
        <linearGradient id="${uid}_chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#9ec5eb"/><stop offset="75%" stop-color="#1c2b42"/><stop offset="100%" stop-color="#d8ecff"/>
        </linearGradient>
      </defs>
      <path d="M -52,0 C -52,-24 -18,-30 16,-14 C 42,-3 68,0 82,0 C 68,0 42,3 16,14 C -18,30 -52,24 -52,0 Z" fill="url(#${uid}_chrome)" stroke="#5c7fa6" stroke-width="1.2"/>
      <ellipse cx="-24" cy="-9" rx="18" ry="5" fill="#ffffff" opacity="0.85"/>
    </g>`;
  }
  // Default: Articulated Radio Telescope Dish (`radar_dish`)
  const dishSweep = -24 + Math.sin(t * 0.45) * 14;
  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)})">
    <polygon points="-38,0 -14,-92 14,-92 38,0" fill="#253042" stroke="#111722" stroke-width="2"/>
    <line x1="-26" y1="-32" x2="22" y2="-64" stroke="#425470" stroke-width="2.2"/>
    <line x1="26" y1="-32" x2="-22" y2="-64" stroke="#425470" stroke-width="2.2"/>
    <g transform="translate(0, -96) rotate(${dishSweep.toFixed(1)})">
      <path d="M -86,-36 Q 0,34 86,-36 Z" fill="#dce6f2" stroke="#1a2436" stroke-width="2.2"/>
      <line x1="-58" y1="-26" x2="0" y2="-82" stroke="#536884" stroke-width="2"/>
      <line x1="58" y1="-26" x2="0" y2="-82" stroke="#536884" stroke-width="2"/>
      <circle cx="0" cy="-84" r="4.5" fill="#ff3355"/>
    </g>
  </g>`;
}
