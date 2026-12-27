/**
 * Hand-Socket Prop Library & Physical Scale Registry (`@cinevec/engine`)
 *
 * Extracted from `flat-vector-runtime.mjs` for modularity.
 * Enforces real-world Head-Unit (H) proportions and gravity-leveled hand sockets (`-worldArmDeg`).
 */

export const PROP_SCALE_REGISTRY = {
  embroidery: { scaleInHeads: 0.58, minH: 0.45, maxH: 0.75, label: "Wooden embroidery hoop & silver needle" },
  baby_bundle: { scaleInHeads: 1.05, minH: 0.85, maxH: 1.25, label: "Royal swaddled newborn infant" },
  heart_box: { scaleInHeads: 0.88, minH: 0.75, maxH: 1.15, label: "3D carved royal wooden chest for heart & lungs" },
  dagger: { scaleInHeads: 0.82, minH: 0.65, maxH: 1.10, label: "Forged steel hunting dagger" },
  lantern: { scaleInHeads: 0.55, minH: 0.40, maxH: 0.75, label: "Iron & glass lantern" },
  apple: { scaleInHeads: 0.26, minH: 0.20, maxH: 0.35, label: "Apple" },
  poison_comb: { scaleInHeads: 0.38, minH: 0.28, maxH: 0.55, label: "Jeweled ornate poisoned comb" },
  ruby: { scaleInHeads: 0.22, minH: 0.14, maxH: 0.36, label: "Faceted crimson sword-hilt ruby" },
};

export function renderHandSocketPropSvg(propKind, sideSign, uid, worldArmDeg = 0) {
  const p = String(propKind || "").toLowerCase();
  if (!p || p === "none") return "";
  const levelRot = (-Number(worldArmDeg || 0)).toFixed(1);
  if (p === "embroidery") {
    if (sideSign < 0) {
      return `<g transform="translate(4, 8) rotate(-18)">
        <ellipse cx="14" cy="2" rx="22" ry="13" fill="#fcfaf5" stroke="#a67244" stroke-width="3.4"/>
        <ellipse cx="14" cy="2" rx="19" ry="10.2" fill="none" stroke="#d9a875" stroke-width="1.2"/>
        <path d="M 4,4 Q 10,-3 16,2 Q 20,6 25,0" fill="none" stroke="#c99b2e" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M 10,-1 Q 12,-5 15,-2 M 18,4 Q 21,7 23,3" fill="none" stroke="#3c6e71" stroke-width="1.3" stroke-linecap="round"/>
      </g>`;
    }
    return `<g transform="translate(-2, 7) rotate(22)">
      <path d="M 0,0 Q -10,12 -22,16" fill="none" stroke="#d4af37" stroke-width="1.3" opacity="0.88"/>
      <line x1="-2" y1="2" x2="18" y2="-10" stroke="#e9f2ff" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="18" cy="-10" r="1.8" fill="#ffffff" opacity="0.9"/>
    </g>`;
  }
  if (p === "dagger" && sideSign > 0) {
    return `<g transform="translate(2, 6) rotate(-52)">
      <rect x="-3" y="-7" width="6" height="14" rx="2" fill="#4a2e1b"/>
      <rect x="-9" y="5" width="18" height="3.5" rx="1.5" fill="#d4af37"/>
      <path d="M -4,8.5 L 4,8.5 L 1.2,44 L 0,49 L -1.8,44 Z" fill="#dce7f5" stroke="#7d92ad" stroke-width="0.9"/>
      <line x1="0.6" y1="10" x2="0.3" y2="45" stroke="#ffffff" stroke-width="1.4" opacity="0.85"/>
    </g>`;
  }
  if (p === "heart_box" && sideSign > 0) {
    return `<g id="${uid}_heart_box" transform="translate(0, 6) rotate(${levelRot}) translate(4, -6)">
      <ellipse cx="4" cy="24" rx="34" ry="8" fill="#09070f" opacity="0.35"/>
      <polygon points="-28,-16 26,-16 36,-25 -16,-25" fill="#59321e" stroke="#d4af37" stroke-width="1.8"/>
      <polygon points="26,-16 36,-25 36,12 26,22" fill="#2a150b" stroke="#b58d24" stroke-width="1.5"/>
      <rect x="-28" y="-16" width="54" height="38" rx="3" fill="#3f2113" stroke="#d4af37" stroke-width="2.1"/>
      <line x1="-28" y1="-3" x2="26" y2="-3" stroke="#d4af37" stroke-width="2.6"/>
      <line x1="26" y1="-3" x2="36" y2="-11" stroke="#b58d24" stroke-width="2.2"/>
      <path d="M -26,-14 L -18,-14 M -26,-14 L -26,-7 M 24,-14 L 16,-14 M 24,-14 L 24,-7 M -26,20 L -18,20 M -26,20 L -26,13 M 24,20 L 16,20 M 24,20 L 24,13" stroke="#f5d57a" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="-7" y="-8" width="14" height="15" rx="2.5" fill="#d4af37" stroke="#876312" stroke-width="1.2"/>
      <circle cx="0" cy="-1" r="3.4" fill="#c81e2b" stroke="#fff3cc" stroke-width="0.9"/>
    </g>`;
  }
  if (p === "apple" && sideSign > 0) {
    return `<g transform="translate(0, 8) rotate(${levelRot})">
      <circle cx="0" cy="2" r="8.5" fill="#c81e2b"/>
      <circle cx="-2.8" cy="-0.8" r="2.6" fill="#ff8a93" opacity="0.65"/>
      <path d="M 0,-6.5 Q 2,-11 5,-10" fill="none" stroke="#4a2e1b" stroke-width="1.6"/>
    </g>`;
  }
  if (p === "poison_comb" && sideSign > 0) {
    return `<g transform="translate(0, 8) rotate(${levelRot})">
      <path d="M -12,-3 Q 0,-11 12,-3 L 12,1 L -12,1 Z" fill="#c9a24b" stroke="#5a3b14" stroke-width="1.1"/>
      <path d="M -9,1 L -9,9 M -5.5,1 L -5.5,9 M -2,1 L -2,9 M 2,1 L 2,9 M 5.5,1 L 5.5,9 M 9,1 L 9,9" stroke="#d9bc6a" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="0" cy="-4.5" r="2.5" fill="#2bd999"/>
      <circle cx="-5.5" cy="-3.5" r="1.4" fill="#9b4de0"/>
      <circle cx="5.5" cy="-3.5" r="1.4" fill="#9b4de0"/>
    </g>`;
  }
  if (p === "lantern" && sideSign > 0) {
    return `<g transform="translate(0, 9) rotate(${levelRot})">
      <circle cx="0" cy="14" r="16" fill="#ffd98a" opacity="0.24"/>
      <rect x="-7" y="4" width="14" height="20" rx="3" fill="#232938" stroke="#d4af37" stroke-width="1.6"/>
      <rect x="-4.5" y="7" width="9" height="14" rx="2" fill="#ffe699"/>
    </g>`;
  }
  return "";
}
