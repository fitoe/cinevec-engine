/**
 * @cinevec/engine v41.0 — Deterministic CV Auto-Landmark, Dual-Foot Sole Contact & Stateful Prop Socket Extractor (`pose-landmarks.mjs`)
 *
 * Eliminates fragile hand-guessed `[x, y]` coordinates (`sapphireAnchors`, `tearAnchors`, `rubyCoverAnchor`, `sewingAnchor`)
 * by directly analyzing the pure-vector Bézier geometry & fill colors of traced character poses:
 *   1. `eyeAnchors` & `tearAnchors` (+ `hasNativeSapphireEyes` so drawn blue eyes are never double-painted!).
 *   2. `rubySocket` (extracts exact `<path d="...">` geometry of the sword-hilt red ruby so `hasSwordRuby: false`
 *      replaces the exact jewel silhouette with a dark-gold empty bezel socket at 0.00px error!).
 *   3. `soleContact` (measures left & right boot soles separately so 3/4 stances plant BOTH feet firmly on the ground plane
 *      instead of balancing on 1px of the front toe tip!).
 *   4. `sewingAnchor` (locates the exact upper finger-pinch apex of crimson fabric on seated sewing poses).
 */

const round1 = (v) => Math.round(Number(v) * 10) / 10;

function hexToRgb(hex) {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [0, 0, 0];
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parsePathBoundsAndPoints(d) {
  const pairs = [];
  const re = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
  let m;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  while ((m = re.exec(d)) !== null) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    pairs.push([x, y]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (pairs.length === 0) return null;
  return {
    pairs,
    minX,
    maxX,
    minY,
    maxY,
    w: maxX - minX,
    h: maxY - minY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
  };
}

function clusterNearbyItems(items, distThreshold = 5.5) {
  const clusters = [];
  for (const item of items) {
    let target = null;
    for (const c of clusters) {
      if (Math.hypot(item.cx - c.cx, item.cy - c.cy) <= distThreshold) {
        target = c;
        break;
      }
    }
    if (!target) {
      clusters.push({
        items: [item],
        minX: item.minX,
        maxX: item.maxX,
        minY: item.minY,
        maxY: item.maxY,
        cx: item.cx,
        cy: item.cy,
      });
    } else {
      target.items.push(item);
      target.minX = Math.min(target.minX, item.minX);
      target.maxX = Math.max(target.maxX, item.maxX);
      target.minY = Math.min(target.minY, item.minY);
      target.maxY = Math.max(target.maxY, item.maxY);
      target.cx = (target.minX + target.maxX) * 0.5;
      target.cy = (target.minY + target.maxY) * 0.5;
    }
  }
  return clusters.sort((a, b) => a.cx - b.cx);
}

/**
 * Analyze a traced pure-vector character pose SVG fragment and extract exact anatomical & prop landmarks.
 */
export function analyzePoseSvgLandmarks(poseSvg) {
  if (!poseSvg || typeof poseSvg !== "string") return null;

  // v44.0 Fast-Path: Lossless HD-Cel poses embed sub-pixel raster-verified landmarks directly in `data-landmarks='...'`!
  const embeddedMatch = poseSvg.match(/\bdata-landmarks='([^']+)'/i) || poseSvg.match(/\bdata-landmarks="([^"]+)"/i);
  if (embeddedMatch) {
    try {
      const parsed = JSON.parse(embeddedMatch[1].replace(/&quot;/g, '"'));
      if (parsed && parsed.charBounds && Array.isArray(parsed.autoVisemeAnchor)) {
        return parsed;
      }
    } catch {}
  }

  const pathRe = /<path\b([^>]*)\/>/gi;
  const parsedPaths = [];
  let charMinX = Infinity, charMaxX = -Infinity, charMinY = Infinity, charMaxY = -Infinity;

  let pm;
  while ((pm = pathRe.exec(poseSvg)) !== null) {
    const attrs = pm[1];
    const dMatch = attrs.match(/\bd="([^"]+)"/i);
    const fillMatch = attrs.match(/\bfill="([^"]+)"/i);
    const ruleMatch = attrs.match(/\bfill-rule="([^"]+)"/i);
    if (!dMatch) continue;
    const geom = parsePathBoundsAndPoints(dMatch[1]);
    if (!geom) continue;
    const fill = fillMatch ? fillMatch[1] : "#000000";
    const [r, g, b] = hexToRgb(fill);
    const isInkRing = Boolean(ruleMatch && ruleMatch[1] === "evenodd");

    if (geom.minX < charMinX) charMinX = geom.minX;
    if (geom.maxX > charMaxX) charMaxX = geom.maxX;
    if (geom.minY < charMinY) charMinY = geom.minY;
    if (geom.maxY > charMaxY) charMaxY = geom.maxY;

    parsedPaths.push({
      d: dMatch[1],
      fill,
      r,
      g,
      b,
      isInkRing,
      ...geom,
    });
  }

  if (parsedPaths.length === 0 || !Number.isFinite(charMinY)) return null;
  const charH = Math.max(40, charMaxY - charMinY);
  const charW = Math.max(20, charMaxX - charMinX);

  // 1. Dual-Foot Sole Contact Analysis (`soleSinkPx`, `leftBoot`, `rightBoot`)
  const footBottomLimit = charMaxY - charH * 0.13;
  const footPts = [];
  for (const p of parsedPaths) {
    if (p.maxY < footBottomLimit) continue;
    for (const [x, y] of p.pairs) {
      if (y >= footBottomLimit) footPts.push([x, y]);
    }
  }
  let soleSinkPx = 3.5;
  let leftFootAnchor = [-14, -2];
  let rightFootAnchor = [14, 0];
  if (footPts.length >= 4) {
    const fMinX = Math.min(...footPts.map((pt) => pt[0]));
    const fMaxX = Math.max(...footPts.map((pt) => pt[0]));
    const fSplitX = (fMinX + fMaxX) * 0.5;
    const leftPts = footPts.filter((pt) => pt[0] <= fSplitX - 1.5);
    const rightPts = footPts.filter((pt) => pt[0] >= fSplitX + 1.5);
    if (leftPts.length > 0 && rightPts.length > 0) {
      const leftMaxY = Math.max(...leftPts.map((pt) => pt[1]));
      const rightMaxY = Math.max(...rightPts.map((pt) => pt[1]));
      const leftLowest = leftPts.filter((pt) => pt[1] >= leftMaxY - 2.5);
      const rightLowest = rightPts.filter((pt) => pt[1] >= rightMaxY - 2.5);
      const lx = leftLowest.reduce((s, pt) => s + pt[0], 0) / leftLowest.length;
      const rx = rightLowest.reduce((s, pt) => s + pt[0], 0) / rightLowest.length;
      leftFootAnchor = [round1(lx), round1(leftMaxY)];
      rightFootAnchor = [round1(rx), round1(rightMaxY)];
      // Midpoint between front boot sole (y=0) and rear boot sole (e.g. y=-8): sinking by half the rear-foot gap
      // plants BOTH boots firmly inside the pedestal top plane instead of balancing on 1 front toe pixel!
      const soleMidY = (leftMaxY + rightMaxY) * 0.5;
      soleSinkPx = round1(Math.min(8.5, Math.max(2.0, charMaxY - soleMidY)));
    }
  }

  // Compute horizontal head centerline from upper-quarter warm skin paths FIRST (never fooled by chair backrests or billowing capes!)
  const earlyHeadSkin = parsedPaths.filter(
    (p) =>
      !p.isInkRing &&
      p.cy >= charMinY + charH * 0.035 &&
      p.cy <= charMinY + charH * 0.25 &&
      p.w >= 5 &&
      p.w <= charW * 0.45 &&
      p.r >= 135 &&
      p.g >= 95 &&
      p.r > p.b + 16
  );
  const crownPaths = earlyHeadSkin.length > 0
    ? earlyHeadSkin
    : parsedPaths.filter((p) => p.cy <= charMinY + charH * 0.20 && p.w <= charW * 0.45);
  const headCenterX = crownPaths.length > 0
    ? crownPaths.reduce((s, p) => s + p.cx * Math.max(1, p.w * p.h), 0) /
      crownPaths.reduce((s, p) => s + Math.max(1, p.w * p.h), 0)
    : (charMinX + charMaxX) * 0.5;
  const maxHeadHalfW = Math.max(13, Math.min(charW * 0.20, 26));

  // 2. Head & Sapphire / Dark Eye Socket Detection (supports low-angle foreshortened heads up to top 5%!)
  const headTopY = charMinY + charH * 0.045;
  const headBotY = charMinY + charH * 0.27;
  const blueEyeCands = parsedPaths.filter(
    (p) =>
      !p.isInkRing &&
      p.cy >= headTopY &&
      p.cy <= headBotY &&
      Math.abs(p.cx - headCenterX) <= maxHeadHalfW &&
      p.w <= charW * 0.16 &&
      p.h <= charH * 0.08 &&
      p.b >= 85 &&
      p.b > p.r + 16 &&
      p.b >= p.g * 0.80
  );

  let hasNativeSapphireEyes = false;
  let eyeAnchors = [];
  let tearAnchors = [];

  if (blueEyeCands.length > 0) {
    const clusters = clusterNearbyItems(blueEyeCands, 4.5);
    hasNativeSapphireEyes = clusters.length >= 2;
    eyeAnchors = clusters.slice(0, 2).map((c) => [
      round1(c.cx),
      round1(c.cy),
      round1(Math.max(1.2, Math.min(2.6, Math.max(c.maxX - c.minX, c.maxY - c.minY) * 0.5))),
    ]);
    tearAnchors = clusters.slice(0, 2).map((c) => [round1(c.cx), round1(c.maxY + 0.7)]);
  }
  if (eyeAnchors.length < 2) {
    // Fallback: detect symmetric small dark pupil/eyelash features strictly inside the head X centerline!
    const darkEyeCands = parsedPaths.filter(
      (p) =>
        p.cy >= charMinY + charH * 0.06 &&
        p.cy <= charMinY + charH * 0.25 &&
        Math.abs(p.cx - headCenterX) <= maxHeadHalfW &&
        p.w >= 1.4 &&
        p.w <= 13 &&
        p.h >= 0.9 &&
        p.h <= 9.5 &&
        p.r < 110 &&
        p.g < 92 &&
        p.b < 88
    );
    const clusters = clusterNearbyItems(darkEyeCands, 3.6);
    let bestPair = null;
    let bestScore = Infinity;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const dy = Math.abs(clusters[i].cy - clusters[j].cy);
        const dx = Math.abs(clusters[j].cx - clusters[i].cx);
        if (dy <= 3.8 && dx >= 4.0 && dx <= 19) {
          const midPairX = (clusters[i].cx + clusters[j].cx) * 0.5;
          const score = dy * 4 + Math.abs(dx - 9.5) + Math.abs(midPairX - headCenterX) * 0.8;
          if (score < bestScore) {
            bestScore = score;
            bestPair = [clusters[i], clusters[j]];
          }
        }
      }
    }
    if (bestPair) {
      eyeAnchors = bestPair.map((c) => [round1(c.cx), round1(c.cy), 1.45]);
      tearAnchors = bestPair.map((c) => [round1(c.cx), round1(c.maxY + 0.6)]);
    } else if (eyeAnchors.length === 0) {
      const fy = round1(charMinY + charH * 0.13);
      eyeAnchors = [[round1(headCenterX - 4.8), fy, 1.4], [round1(headCenterX + 4.8), fy, 1.4]];
      tearAnchors = [[round1(headCenterX - 4.8), round1(fy + 1.5)], [round1(headCenterX + 4.8), round1(fy + 1.5)]];
    }
  }

  const eyeLocalY = eyeAnchors.length > 0
    ? round1(eyeAnchors.reduce((s, e) => s + e[1], 0) / eyeAnchors.length)
    : round1(charMinY + charH * 0.16);

  // 3. Stateful Sword-Ruby Jewel Socket Detection (`rubySocket`: exact Bézier `<path d>` list!)
  const waistTopY = charMinY + charH * 0.32;
  const waistBotY = charMinY + charH * 0.68;
  const rubyPaths = parsedPaths.filter(
    (p) =>
      !p.isInkRing &&
      p.cy >= waistTopY &&
      p.cy <= waistBotY &&
      p.w <= 20 &&
      p.h <= 20 &&
      p.r >= 125 &&
      p.r > p.g * 1.95 &&
      p.r > p.b * 1.45 &&
      p.r - p.g >= 55
  );

  let rubySocket = null;
  if (rubyPaths.length > 0) {
    const rMinX = Math.min(...rubyPaths.map((p) => p.minX));
    const rMaxX = Math.max(...rubyPaths.map((p) => p.maxX));
    const rMinY = Math.min(...rubyPaths.map((p) => p.minY));
    const rMaxY = Math.max(...rubyPaths.map((p) => p.maxY));
    rubySocket = {
      cx: round1((rMinX + rMaxX) * 0.5),
      cy: round1((rMinY + rMaxY) * 0.5),
      rx: round1(Math.max(1.8, (rMaxX - rMinX) * 0.5)),
      ry: round1(Math.max(2.0, (rMaxY - rMinY) * 0.5)),
      pathsD: rubyPaths.map((p) => p.d),
    };
  }

  // 4. Crimson Fabric Pinch / Sewing Hands Landmark (`sewingAnchor`)
  const crimsonClothPaths = parsedPaths.filter(
    (p) =>
      !p.isInkRing &&
      p.minY >= charMinY + charH * 0.34 &&
      p.cy <= charMinY + charH * 0.78 &&
      (p.w > 16 || p.h > 16) &&
      p.r >= 125 &&
      p.r > p.g * 1.72 &&
      p.r > p.b * 1.72
  );
  let sewingAnchor = null;
  if (crimsonClothPaths.length > 0) {
    // Find the highest vertex `(x, minY)` of the crimson fabric (right where her fingertips pinch the cloth!)
    let topPt = [18, -122];
    let topY = Infinity;
    for (const p of crimsonClothPaths) {
      for (const [x, y] of p.pairs) {
        if (y < topY) {
          topY = y;
          topPt = [x, y];
        }
      }
    }
    sewingAnchor = [round1(topPt[0] - 2.0), round1(topPt[1] + 2.5)];
  }

  // 5. v43.0 Zero-Config Face Skin Tone & Auto-Viseme Mouth Landmark (`faceToneFill` + `autoVisemeAnchor`):
  //    Enables automatic 24fps blinking eyelids & 5-vowel lip-sync on ANY VTraced character with 0 manual coords!
  const faceSkinCands = parsedPaths.filter(
    (p) =>
      !p.isInkRing &&
      p.minY <= eyeLocalY + charH * 0.07 &&
      p.maxY >= eyeLocalY - charH * 0.04 &&
      p.cy <= charMinY + charH * 0.30 &&
      Math.abs(p.cx - headCenterX) <= maxHeadHalfW * 0.95 &&
      p.w >= 6 &&
      p.w <= charW * 0.85 &&
      p.r >= 135 &&
      p.g >= 95 &&
      p.r > p.b + 18
  );
  const bestFaceSkin = faceSkinCands.length > 0
    ? faceSkinCands.sort((a, b) => b.w * b.h - a.w * a.h)[0]
    : null;
  const faceToneFill = bestFaceSkin ? bestFaceSkin.fill : "#edd0b4";

  // Clamp face box strictly to the head/chin zone (even when VTracer merges face + neck + bare chest into one skin path!)
  const faceMinX = bestFaceSkin ? Math.max(bestFaceSkin.minX, headCenterX - maxHeadHalfW) : headCenterX - maxHeadHalfW * 0.6;
  const faceMaxX = bestFaceSkin ? Math.min(bestFaceSkin.maxX, headCenterX + maxHeadHalfW) : headCenterX + maxHeadHalfW * 0.6;
  const faceMinY = bestFaceSkin ? Math.max(bestFaceSkin.minY, charMinY + charH * 0.03) : eyeLocalY - charH * 0.06;
  const faceMaxY = bestFaceSkin
    ? Math.min(bestFaceSkin.maxY, eyeLocalY + Math.max(15, charH * 0.095))
    : eyeLocalY + Math.max(15, charH * 0.095);
  const faceW = Math.max(6, faceMaxX - faceMinX);
  const faceH = Math.max(8, faceMaxY - faceMinY);

  const eyeMidX = eyeAnchors.length > 0
    ? eyeAnchors.reduce((s, e) => s + e[0], 0) / eyeAnchors.length
    : (faceMinX + faceMaxX) * 0.5;
  const effEyeY = eyeLocalY;

  // Prefer snapping directly onto painted lip/mouth color blobs strictly inside the clamped head-chin box (never chest/sleeves/chair!)
  const lipCands = parsedPaths.filter((p) => {
    if (p.isInkRing) return false;
    if (
      p.cx < faceMinX + 1.0 ||
      p.cx > faceMaxX - 1.0 ||
      p.cy < effEyeY + Math.max(3.5, faceH * 0.14) ||
      p.cy > faceMaxY - 0.8
    ) {
      return false;
    }
    return (
      p.w >= 1.4 &&
      p.w <= Math.max(12, faceW * 0.65) &&
      p.h >= 0.6 &&
      p.h <= Math.max(9, charH * 0.045) &&
      ((p.r >= 110 && p.r > p.g * 1.22 && p.r > p.b * 1.10) ||
        (p.g >= 150 && p.g > p.r * 1.35))
    );
  });
  const baseVisemeScale = round1(Math.max(0.84, Math.min(1.32, charH / 245)));
  const autoVisemeAnchor = lipCands.length > 0
    ? (() => {
        const targetMouthX = bestFaceSkin
          ? faceMinX + faceW * 0.62
          : eyeMidX + (eyeMidX - headCenterX) * 0.28;
        const bestLip = lipCands.sort((a, b) => Math.abs(a.cx - targetMouthX) - Math.abs(b.cx - targetMouthX))[0];
        return [round1(bestLip.cx), round1(bestLip.cy), baseVisemeScale];
      })()
    : bestFaceSkin
    ? [
        round1(faceMinX + faceW * 0.62),
        round1(effEyeY + Math.max(8.5, (faceMaxY - effEyeY) * 0.64)),
        baseVisemeScale,
      ]
    : [
        round1(eyeMidX + (eyeMidX - headCenterX) * 0.30),
        round1(effEyeY + Math.max(9.0, charH * 0.058)),
        baseVisemeScale,
      ];

  return {
    charBounds: {
      minX: round1(charMinX),
      maxX: round1(charMaxX),
      minY: round1(charMinY),
      maxY: round1(charMaxY),
      width: round1(charW),
      height: round1(charH),
    },
    soleSinkPx,
    leftFootAnchor,
    rightFootAnchor,
    hasNativeSapphireEyes,
    eyeLocalY,
    eyeAnchors,
    tearAnchors,
    faceToneFill,
    autoVisemeAnchor,
    rubySocket,
    sewingAnchor,
  };
}
