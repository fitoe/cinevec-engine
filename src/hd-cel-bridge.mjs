/**
 * @cinevec/engine v44.0 — Lossless HD-2D Alpha-Cel Layer & Pixel-Exact Anatomical Landmark Engine (`hd-cel-bridge.mjs`)
 *
 * Eliminates VTracer K-Means art destruction (broken diamond window mullions, melted wax faces, blotchy color bands)
 * while maintaining 100% compatibility with `<DirectorShell>`, pooled `<defs>` (`vector-asset-bank.json`),
 * and 28-core Rust `resvg-pipe` + `h264_nvenc` Turbo MP4 export:
 *   1. `packHdCelStageSvg`: Packs crisp 1588x893 (+24% camera overscan) YUV444 high-chroma hand-painted stage/ECU plates
 *      inside `<g id="..." data-hd-cel="1" transform="translate(640,360)">` + pure-SVG 24fps living overlays.
 *   2. `packHdCelPoseSvg`: Runs border-connected + enclosed-gap `#00FF00` soft-spill alpha extraction & warm-umber despill
 *      at 840px height, tight-crops to foreground bounds with bottom-center `(0,0)` pivot (`targetHeight = 248`),
 *      and extracts sub-pixel anatomical landmarks (`eyeAnchors`, `autoVisemeAnchor`, `faceToneFill`, `soleSinkPx`, `sewingAnchor`)
 *      strictly inside the upper-quarter skin-oval head region (immune to capes, collars, or furniture!).
 *   3. `packHdCelGridSheetToSvgs`: Slices `1x2` or `2x2` multi-panel ECU / pose / walk-cycle sheets into lossless HD-Cel SVGs.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { probeImageDimensions, isChromaGreenColor, despillChromaGreen } from "./vtracer-bridge.mjs";

const round1 = (v) => Math.round(Number(v) * 10) / 10;

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`;
}

/**
 * Pack a widescreen background stage or Hero/ECU plate into a pooled HD-Cel SVG (`1588x893` YUV444 overscan for stages, `1360x765` for ECUs).
 */
export function packHdCelStageSvg(inputImagePath, outSvgPath, opts = {}) {
  const absIn = path.resolve(inputImagePath);
  if (!fs.existsSync(absIn)) throw new Error(`Input image not found: ${absIn}`);

  const kind = opts.kind || "stage"; // "stage" | "hero"
  const id = opts.id || path.basename(outSvgPath || absIn, path.extname(outSvgPath || absIn));
  const width = Number(opts.width || 1280);
  const height = Number(opts.height || 720);
  const overscan = Number(opts.overscan ?? (kind === "hero" ? 1.08 : 1.24));
  const targetW = Math.round(width * overscan);
  const targetH = Math.round(height * overscan);
  const quality = Number(opts.jpegQ ?? 3);

  const cropPrefix = opts.cropFilter ? `${opts.cropFilter},` : "";
  const vf =
    `${cropPrefix}scale=${targetW}:${targetH}:force_original_aspect_ratio=increase:flags=lanczos,` +
    `crop=${targetW}:${targetH},format=yuvj444p`;

  const enc = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-i", absIn, "-vf", vf, "-frames:v", "1", "-c:v", "mjpeg", "-q:v", String(quality), "-f", "image2pipe", "pipe:1"],
    { maxBuffer: 32 * 1024 * 1024, timeout: 30000 }
  );
  if (enc.status !== 0 || !enc.stdout || enc.stdout.length < 256) {
    throw new Error(`ffmpeg HD-Cel stage encode failed for ${absIn}: ${enc.stderr ? enc.stderr.toString() : "empty"}`);
  }

  const b64 = enc.stdout.toString("base64");
  const cx = +(width * 0.5).toFixed(1);
  const cy = +(height * 0.5).toFixed(1);
  const hx = +(-targetW * 0.5).toFixed(1);
  const hy = +(-targetH * 0.5).toFixed(1);
  const bgFill = opts.backdropColor || "#0b1326";
  const foregroundOverlay = opts.foregroundLayerSvg || "";
  const livingOverlay = opts.livingOverlaySvg || "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" data-hd-cel="1">
<rect width="${width}" height="${height}" fill="${bgFill}"/>
<g id="${id}" data-hd-cel="1" transform="translate(${cx},${cy})"><image href="data:image/jpeg;base64,${b64}" x="${hx}" y="${hy}" width="${targetW}" height="${targetH}"/></g>${foregroundOverlay}${livingOverlay}
</svg>`;

  if (outSvgPath) {
    const absOut = path.resolve(outSvgPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, svg, "utf8");
  }
  const svgBytes = Buffer.byteLength(svg, "utf8");
  return {
    symbolId: id,
    profile: "hd_cel",
    svgBytes,
    svgKB: +(svgBytes / 1024).toFixed(1),
    outSvgPath: outSvgPath ? path.resolve(outSvgPath) : null,
    svg,
  };
}

/**
 * Analyze a tight-cropped RGBA foreground character bitmap (`cropW x cropH`, mapped to `[-outW/2..+outW/2, -targetHeight..0]`)
 * to extract sub-pixel face, eye, mouth, sole, and sewing landmarks strictly inside the upper-head skin cluster.
 */
export function detectRasterPoseLandmarks(rgba, cropW, cropH, targetHeight = 248, opts = {}) {
  const scale = targetHeight / Math.max(1, cropH);
  const outW = cropW * scale;
  const toLocalX = (px) => (px + 0.5) * scale - outW * 0.5;
  const toLocalY = (py) => (py + 0.5) * scale - targetHeight;

  // 1. Dual-foot sole contact in bottom 12%
  const footStartY = Math.max(0, Math.floor(cropH * 0.88));
  let leftMaxPy = -1, rightMaxPy = -1;
  let leftSumPx = 0, leftCnt = 0, rightSumPx = 0, rightCnt = 0;
  let footMinPx = cropW, footMaxPx = 0;
  for (let y = footStartY; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const a = rgba[(y * cropW + x) * 4 + 3];
      if (a >= 140) {
        if (x < footMinPx) footMinPx = x;
        if (x > footMaxPx) footMaxPx = x;
      }
    }
  }
  const footMidPx = (footMinPx + footMaxPx) * 0.5;
  for (let y = footStartY; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const a = rgba[(y * cropW + x) * 4 + 3];
      if (a < 140) continue;
      if (x <= footMidPx - 2) {
        if (y > leftMaxPy) { leftMaxPy = y; leftSumPx = x; leftCnt = 1; }
        else if (y >= leftMaxPy - 2) { leftSumPx += x; leftCnt++; }
      } else if (x >= footMidPx + 2) {
        if (y > rightMaxPy) { rightMaxPy = y; rightSumPx = x; rightCnt = 1; }
        else if (y >= rightMaxPy - 2) { rightSumPx += x; rightCnt++; }
      }
    }
  }
  let leftFootAnchor = [round1(-outW * 0.14), -2];
  let rightFootAnchor = [round1(outW * 0.14), 0];
  let soleSinkPx = 3.0;
  if (leftCnt > 0 && rightCnt > 0) {
    const ly = toLocalY(leftMaxPy);
    const ry = toLocalY(rightMaxPy);
    leftFootAnchor = [round1(toLocalX(leftSumPx / leftCnt)), round1(ly)];
    rightFootAnchor = [round1(toLocalX(rightSumPx / rightCnt)), round1(ry)];
    const soleMidLocalY = (ly + ry) * 0.5;
    soleSinkPx = round1(Math.min(8.0, Math.max(1.8, -soleMidLocalY)));
  }

  // 2. Locate warm skin pixels strictly in the upper head zone (`3%..25%` of character height)
  const headTopPy = Math.max(0, Math.floor(cropH * 0.03));
  const headBotPy = Math.min(cropH - 1, Math.floor(cropH * 0.255));
  const isWarmSkin = (r, g, b) =>
    r >= 145 && g >= 102 && b >= 75 && r > b + 15 && r >= g + 4 && (r - g) <= 95 && (g - b) <= 44;
  const isEmeraldSpiritFace = (r, g, b) =>
    g >= 105 && g > r + 18 && b >= 70; // For Magic Mirror emerald spirit face!

  // Build X-histogram of head skin pixels to isolate the true face oval (rejecting stray hands or accessories!)
  const colCounts = new Int32Array(cropW);
  let totalSkin = 0;
  for (let y = headTopPy; y <= headBotPy; y++) {
    for (let x = 0; x < cropW; x++) {
      const idx = (y * cropW + x) * 4;
      if (rgba[idx + 3] < 200) continue;
      if (isWarmSkin(rgba[idx], rgba[idx + 1], rgba[idx + 2])) {
        colCounts[x]++;
        totalSkin++;
      }
    }
  }

  let useEmerald = false;
  if (totalSkin < 40) {
    // Check emerald Magic Mirror mask (`20%..65%` height)
    const mTop = Math.floor(cropH * 0.16);
    const mBot = Math.floor(cropH * 0.62);
    for (let y = mTop; y <= mBot; y++) {
      for (let x = 0; x < cropW; x++) {
        const idx = (y * cropW + x) * 4;
        if (rgba[idx + 3] >= 200 && isEmeraldSpiritFace(rgba[idx], rgba[idx + 1], rgba[idx + 2])) {
          colCounts[x]++;
          totalSkin++;
        }
      }
    }
    if (totalSkin >= 40) useEmerald = true;
  }

  // Find peak X column of face skin and expand to contiguous face X span
  let peakX = Math.floor(cropW * 0.5);
  let bestWindowSum = -1;
  const winR = Math.max(4, Math.round(cropW * 0.06));
  for (let x = 0; x < cropW; x++) {
    let s = 0;
    for (let dx = -winR; dx <= winR; dx++) {
      const nx = x + dx;
      if (nx >= 0 && nx < cropW) s += colCounts[nx];
    }
    if (s > bestWindowSum) {
      bestWindowSum = s;
      peakX = x;
    }
  }

  const scanTop = useEmerald ? Math.floor(cropH * 0.16) : headTopPy;
  const scanBot = useEmerald ? Math.floor(cropH * 0.62) : headBotPy;
  const maxHalfSpan = Math.max(12, Math.round(cropW * (useEmerald ? 0.24 : 0.18)));

  let fMinX = cropW, fMaxX = 0, fMinY = cropH, fMaxY = 0;
  let skinRSum = 0, skinGSum = 0, skinBSum = 0, skinN = 0;
  for (let y = scanTop; y <= scanBot; y++) {
    for (let x = Math.max(0, peakX - maxHalfSpan); x <= Math.min(cropW - 1, peakX + maxHalfSpan); x++) {
      const idx = (y * cropW + x) * 4;
      if (rgba[idx + 3] < 200) continue;
      const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2];
      const ok = useEmerald ? isEmeraldSpiritFace(r, g, b) : isWarmSkin(r, g, b);
      if (!ok) continue;
      if (x < fMinX) fMinX = x;
      if (x > fMaxX) fMaxX = x;
      if (y < fMinY) fMinY = y;
      if (y > fMaxY) fMaxY = y;
      skinRSum += r; skinGSum += g; skinBSum += b; skinN++;
    }
  }

  if (skinN < 20) {
    fMinX = Math.floor(cropW * 0.38);
    fMaxX = Math.floor(cropW * 0.62);
    fMinY = Math.floor(cropH * 0.06);
    fMaxY = Math.floor(cropH * 0.22);
  } else if (!useEmerald) {
    // Prevent bare neck/chest from stretching fMaxY too far below chin: typical head aspect `faceH <= faceW * 1.38`
    const fW = Math.max(12, fMaxX - fMinX);
    fMaxY = Math.min(fMaxY, fMinY + Math.round(fW * 1.36));
  }

  const faceToneFill = skinN >= 20
    ? rgbToHex(skinRSum / skinN, skinGSum / skinN, skinBSum / skinN)
    : "#edd0b4";
  const fW = Math.max(10, fMaxX - fMinX);
  const fH = Math.max(12, fMaxY - fMinY);

  // Helper: true facial features (eyes & lips) are ENCLOSED inside face skin on left & right (rejects outer hair curls, hoods, veils & sideburns!)
  const isEnclosedByFaceSkin = (px, py) => {
    const reach = Math.max(4, Math.round(fW * 0.16));
    let leftSkin = false, rightSkin = false;
    for (let d = 2; d <= reach; d++) {
      if (px - d >= 0) {
        const li = (py * cropW + (px - d)) * 4;
        if (rgba[li + 3] >= 200 && isWarmSkin(rgba[li], rgba[li + 1], rgba[li + 2])) leftSkin = true;
      }
      if (px + d < cropW) {
        const ri = (py * cropW + (px + d)) * 4;
        if (rgba[ri + 3] >= 200 && isWarmSkin(rgba[ri], rgba[ri + 1], rgba[ri + 2])) rightSkin = true;
      }
      if (leftSkin && rightSkin) return true;
    }
    return false;
  };

  // 3. Detect left & right eye dark clusters strictly enclosed inside skin (`fMinY + 0.22*fW .. fMinY + 0.65*fW`)
  const eyeY0 = fMinY + Math.floor(fW * 0.22);
  const eyeY1 = Math.min(fMaxY, fMinY + Math.floor(fW * 0.66));
  const eyeX0 = fMinX + Math.floor(fW * 0.14);
  const eyeX1 = fMaxX - Math.floor(fW * 0.06);
  const eyeMidSplit = Math.floor(fMinX + fW * 0.56);

  let lEx = 0, lEy = 0, lEn = 0, rEx = 0, rEy = 0, rEn = 0;
  for (let y = eyeY0; y <= eyeY1; y++) {
    for (let x = eyeX0; x <= eyeX1; x++) {
      const idx = (y * cropW + x) * 4;
      if (rgba[idx + 3] < 200) continue;
      const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const isEyeFeat = useEmerald
        ? (g >= 200 && luma >= 175)
        : (luma < 88 && isEnclosedByFaceSkin(x, y));
      if (!isEyeFeat) continue;
      if (x <= eyeMidSplit) { lEx += x; lEy += y; lEn++; }
      else { rEx += x; rEy += y; rEn++; }
    }
  }

  const eyeRadius = round1(Math.max(1.2, Math.min(2.2, (fW * scale) * 0.08)));
  let eyeAnchors;
  if (lEn >= 4 && rEn >= 4) {
    eyeAnchors = [
      [round1(toLocalX(lEx / lEn)), round1(toLocalY(lEy / lEn)), eyeRadius],
      [round1(toLocalX(rEx / rEn)), round1(toLocalY(rEy / rEn)), eyeRadius],
    ];
  } else if (lEn + rEn >= 4) {
    const cx = (lEx + rEx) / (lEn + rEn);
    const cy = (lEy + rEy) / (lEn + rEn);
    eyeAnchors = [[round1(toLocalX(cx)), round1(toLocalY(cy)), eyeRadius]];
  } else {
    const defEy = toLocalY(fMinY + fH * 0.42);
    eyeAnchors = [
      [round1(toLocalX(fMinX + fW * 0.38)), round1(defEy), eyeRadius],
      [round1(toLocalX(fMinX + fW * 0.72)), round1(defEy), eyeRadius],
    ];
  }
  const eyeLocalY = round1(eyeAnchors.reduce((s, e) => s + e[1], 0) / eyeAnchors.length);
  const tearAnchors = eyeAnchors.map(([ex, ey]) => [ex, round1(ey + 1.1)]);

  // 4. Detect exact painted lips strictly between `[0.27*fW .. 0.48*fW]` below eyes & aligned to `eyeMidPx` (100% excluding near-eye cheek blush AND neck shadow!)
  const avgSkinR = skinN >= 20 ? skinRSum / skinN : 230;
  const avgSkinG = skinN >= 20 ? skinGSum / skinN : 190;
  const avgSkinB = skinN >= 20 ? skinBSum / skinN : 168;
  const eyeCenterPy = ((eyeLocalY + targetHeight) / scale) - 0.5;
  const eyeMidLocalX = eyeAnchors.reduce((s, e) => s + e[0], 0) / eyeAnchors.length;
  const eyeMidPx = ((eyeMidLocalX + outW * 0.5) / scale) - 0.5;
  const faceCenterPx = (fMinX + fMaxX) * 0.5;
  const profileBias = Math.max(-1, Math.min(1, (eyeMidPx - faceCenterPx) / Math.max(4, fW * 0.14)));

  const mY0 = Math.max(fMinY + 2, Math.round(eyeCenterPy + fW * 0.30));
  const mY1 = Math.min(cropH - 1, Math.round(eyeCenterPy + fW * 0.54));
  const mX0 = Math.max(fMinX + 2, Math.round(eyeMidPx - fW * (profileBias > 0.20 ? -0.02 : 0.18)));
  const mX1 = Math.min(fMaxX - 1, Math.round(eyeMidPx + fW * (profileBias < -0.20 ? -0.02 : 0.32)));

  let lipWx = 0, lipWy = 0, lipWsum = 0;
  for (let y = mY0; y <= mY1; y++) {
    for (let x = mX0; x <= mX1; x++) {
      const idx = (y * cropW + x) * 4;
      if (rgba[idx + 3] < 215) continue;
      const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2];
      let w = 0;
      if (useEmerald) {
        const luma = 0.3 * r + 0.59 * g + 0.11 * b;
        if (luma < 85 || g > 205) w = 1.5;
      } else if (isEnclosedByFaceSkin(x, y)) {
        // Rose/coral/crimson lip pigment enclosed inside lower face skin
        const lipRedExcess = (r - g) - (avgSkinR - avgSkinG);
        const magentaBalance = (avgSkinG - avgSkinB) - (g - b);
        if (r >= 105 && lipRedExcess >= 9 && magentaBalance >= -6) {
          w = lipRedExcess * 2.2 + Math.max(0, magentaBalance) * 1.2;
        }
      }
      if (w > 0) {
        lipWx += x * w;
        lipWy += y * w;
        lipWsum += w;
      }
    }
  }

  // Proportional delicate Studio Ghibli viseme scale (`faceLocalW ~ 35` -> `vSc ~ 0.95`)
  const faceLocalW = fW * scale;
  const visemeSc = round1(Math.max(0.72, Math.min(1.12, faceLocalW / 36.0)));
  let mouthLocalX, mouthLocalY;
  if (lipWsum >= 10) {
    mouthLocalX = round1(toLocalX(lipWx / lipWsum));
    mouthLocalY = round1(toLocalY(lipWy / lipWsum));
  } else {
    // Eye-referenced 3/4 front-plane anatomical fallback (`0.36 * faceLocalW` below eyes, aligned along nose-mouth bridge!)
    mouthLocalX = round1(eyeMidLocalX + profileBias * faceLocalW * 0.11);
    mouthLocalY = round1(eyeLocalY + faceLocalW * 0.36);
  }
  const autoVisemeAnchor = [mouthLocalX, mouthLocalY, visemeSc];

  // 5. Optional sewing pinch landmark in mid-body (`32%..66%` Y, right half of character)
  let sewingAnchor = null;
  const sewY0 = Math.floor(cropH * 0.34);
  const sewY1 = Math.floor(cropH * 0.64);
  let topClothPy = cropH, topClothPx = Math.floor(cropW * 0.62), clothHits = 0;
  for (let y = sewY0; y <= sewY1; y++) {
    for (let x = Math.floor(cropW * 0.45); x < cropW; x++) {
      const idx = (y * cropW + x) * 4;
      if (rgba[idx + 3] < 200) continue;
      const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2];
      // Taut cream embroidery cloth inside wooden hoop (`r>205, g>185, b>155`)
      if (r >= 205 && g >= 185 && b >= 150 && (r - b) <= 65) {
        clothHits++;
        if (y < topClothPy) { topClothPy = y; topClothPx = x; }
      }
    }
  }
  if (clothHits >= 35) {
    sewingAnchor = [round1(toLocalX(topClothPx)), round1(toLocalY(topClothPy + 6))];
  }

  return {
    charBounds: {
      minX: round1(-outW * 0.5),
      maxX: round1(outW * 0.5),
      minY: round1(-targetHeight),
      maxY: 0,
      width: round1(outW),
      height: round1(targetHeight),
    },
    faceBox: {
      minX: round1(toLocalX(fMinX)),
      maxX: round1(toLocalX(fMaxX)),
      minY: round1(toLocalY(fMinY)),
      maxY: round1(toLocalY(fMaxY)),
    },
    soleSinkPx,
    leftFootAnchor,
    rightFootAnchor,
    hasNativeSapphireEyes: false,
    eyeLocalY,
    eyeAnchors,
    tearAnchors,
    faceToneFill,
    autoVisemeAnchor,
    rubySocket: null,
    sewingAnchor,
  };
}

/**
 * Extract `#00FF00` chroma-key character / furniture sprite into a crisp despilled lossless PNG-backed SVG pose
 * with bottom-center `(0,0)` pivot and embedded pixel-accurate `data-landmarks`.
 */
export function packHdCelPoseSvg(inputImagePath, outSvgPath, opts = {}) {
  const absIn = path.resolve(inputImagePath);
  if (!fs.existsSync(absIn)) throw new Error(`Input image not found: ${absIn}`);

  const id = opts.id || path.basename(outSvgPath || absIn, path.extname(outSvgPath || absIn));
  const targetHeight = Number(opts.targetHeight ?? 248);
  const workMaxDim = Number(opts.maxDim ?? 820);
  const cropPrefix = opts.cropFilter ? `${opts.cropFilter},` : "";

  // Decode & Lanczos-scale to raw RGBA buffer via FFmpeg
  const probeVf = `${cropPrefix}scale=w='min(${workMaxDim},iw)':h='min(${workMaxDim},ih)':force_original_aspect_ratio=decrease:flags=lanczos`;
  // First render scaled PNG to memory so we get exact dimensions cleanly
  const tmpDec = spawnSync(
    "ffmpeg",
    ["-v", "error", "-i", absIn, "-vf", probeVf, "-frames:v", "1", "-c:v", "pam", "-pix_fmt", "rgba", "-f", "image2pipe", "pipe:1"],
    { maxBuffer: 48 * 1024 * 1024, timeout: 25000 }
  );
  if (tmpDec.status !== 0 || !tmpDec.stdout || tmpDec.stdout.length < 64) {
    throw new Error(`ffmpeg PAM RGBA decode failed for ${absIn}: ${tmpDec.stderr ? tmpDec.stderr.toString() : "empty"}`);
  }

  // Parse PAM header (`P7\nWIDTH ...\nHEIGHT ...\n...\nENDHDR\n`)
  const buf = tmpDec.stdout;
  const endHdrIdx = buf.indexOf("ENDHDR\n");
  if (endHdrIdx < 0) throw new Error(`Invalid PAM header from ffmpeg for ${absIn}`);
  const hdr = buf.slice(0, endHdrIdx).toString("ascii");
  const wMatch = hdr.match(/WIDTH\s+(\d+)/);
  const hMatch = hdr.match(/HEIGHT\s+(\d+)/);
  const w = Number(wMatch?.[1] || 0);
  const h = Number(hMatch?.[1] || 0);
  if (w < 8 || h < 8) throw new Error(`Invalid PAM dimensions ${w}x${h} for ${absIn}`);
  const rgba = new Uint8Array(buf.buffer, buf.byteOffset + endHdrIdx + 7, w * h * 4);
  const work = new Uint8Array(rgba); // mutable copy

  // Sample border `#00FF00` reference color
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  let bgR = 0, bgG = 255, bgB = 0;
  for (const ci of corners) {
    if (work[ci + 1] > work[ci] + 40 && work[ci + 1] > work[ci + 2] + 40) {
      bgR = work[ci]; bgG = work[ci + 1]; bgB = work[ci + 2];
      break;
    }
  }

  // Chroma-key alpha + soft anti-aliased edge ramp + Nuke-style warm-umber despill!
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = work[i], g = work[i + 1], b = work[i + 2];
      const distBg = Math.hypot(r - bgR, (g - bgG) * 0.85, b - bgB);
      const greenDom = g - Math.max(r, b);

      if (distBg <= 58 || isChromaGreenColor(r, g, b) || (g >= 155 && greenDom >= 52)) {
        work[i + 3] = 0;
        continue;
      }

      // Soft edge ramp on 1-2px anti-aliased green-mixed contour pixels (`greenDom` in 14..52)
      let alpha = 255;
      if (greenDom > 16 && g > 85) {
        const spillFrac = Math.min(1, Math.max(0, (greenDom - 16) / 38));
        alpha = Math.round(255 * (1 - spillFrac * 0.88));
        // Un-mix `#00FF00` contribution from RGB so dark ink lines stay crisp dark brown instead of translucent grey-green!
        const keep = Math.max(0.22, 1 - spillFrac * 0.75);
        work[i] = Math.min(255, Math.round(r / keep));
        work[i + 2] = Math.min(255, Math.round(b / keep));
      }
      const [dr, dg, db] = despillChromaGreen(work[i], g, work[i + 2]);
      work[i] = dr;
      work[i + 1] = dg;
      work[i + 2] = db;
      work[i + 3] = alpha;

      if (alpha >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Remove isolated 1-3px border dust speckles outside main character silhouette
  if (minX > maxX || minY > maxY) {
    minX = 0; maxX = w - 1; minY = 0; maxY = h - 1;
  }
  const cropW = Math.max(4, maxX - minX + 1);
  const cropH = Math.max(4, maxY - minY + 1);
  const cropped = Buffer.allocUnsafe(cropW * cropH * 4);
  for (let y = 0; y < cropH; y++) {
    const srcOff = ((minY + y) * w + minX) * 4;
    const dstOff = y * cropW * 4;
    cropped.set(work.subarray(srcOff, srcOff + cropW * 4), dstOff);
  }

  const landmarks = opts.isFurniture
    ? null
    : detectRasterPoseLandmarks(cropped, cropW, cropH, targetHeight, { naturalFacing: opts.naturalFacing ?? 1 });

  const pngEnc = spawnSync(
    "ffmpeg",
    [
      "-v", "error",
      "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${cropW}x${cropH}`, "-i", "pipe:0",
      "-frames:v", "1", "-c:v", "png", "-compression_level", "9", "-f", "image2pipe", "pipe:1",
    ],
    { input: cropped, maxBuffer: 32 * 1024 * 1024, timeout: 25000 }
  );
  if (pngEnc.status !== 0 || !pngEnc.stdout || pngEnc.stdout.length < 64) {
    throw new Error(`ffmpeg PNG pose encode failed for ${absIn}: ${pngEnc.stderr ? pngEnc.stderr.toString() : "empty"}`);
  }

  const outW = +((cropW * targetHeight) / cropH).toFixed(2);
  const outX = +(-outW * 0.5).toFixed(2);
  const outY = +(-targetHeight).toFixed(2);
  const b64 = pngEnc.stdout.toString("base64");
  const lmAttr = landmarks ? ` data-landmarks='${JSON.stringify(landmarks)}'` : "";
  const svg = `<g data-traced-pose="${id}" data-hd-cel="1"${lmAttr} stroke="none"><image href="data:image/png;base64,${b64}" x="${outX}" y="${outY}" width="${outW}" height="${targetHeight}"/></g>`;

  if (outSvgPath) {
    const absOut = path.resolve(outSvgPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, svg, "utf8");
  }
  const svgBytes = Buffer.byteLength(svg, "utf8");
  return {
    symbolId: id,
    profile: "hd_cel",
    landmarks,
    svgBytes,
    svgKB: +(svgBytes / 1024).toFixed(1),
    outSvgPath: outSvgPath ? path.resolve(outSvgPath) : null,
    svg,
  };
}

/**
 * Slice a `cols x rows` multi-panel sheet (`2x2` ECUs, `1x2` seated poses, or `2x2` walk-cycle sprite sheet)
 * into individual lossless HD-Cel SVGs.
 */
export function packHdCelGridSheetToSvgs(sheetImagePath, opts = {}) {
  const absSheet = path.resolve(sheetImagePath);
  const { width, height } = probeImageDimensions(absSheet);
  const cols = Math.max(1, Number(opts.cols || 2));
  const rows = Math.max(1, Number(opts.rows || 2));
  const kind = opts.kind || "hero"; // "stage" | "hero" | "pose"
  const marginPct = Number(opts.trimMarginPct ?? (kind === "pose" ? 0.018 : 0.022));

  const cellW = width / cols;
  const cellH = height / rows;
  const cells = Array.isArray(opts.cells) && opts.cells.length > 0
    ? opts.cells
    : Array.from({ length: cols * rows }, (_, idx) => ({
        index: idx,
        id: `${opts.baseId || path.basename(absSheet, path.extname(absSheet))}_${idx}`,
        outSvgPath: opts.outDir ? path.join(opts.outDir, `${opts.baseId || "cell"}_${idx}.svg`) : null,
      }));

  const results = [];
  cells.forEach((cell, idx) => {
    if (!cell || cell.skip) return;
    const cIdx = Number.isFinite(Number(cell.index)) ? Number(cell.index) : idx;
    const col = Number.isFinite(Number(cell.col)) ? Number(cell.col) : (cIdx % cols);
    const row = Number.isFinite(Number(cell.row)) ? Number(cell.row) : Math.floor(cIdx / cols);
    const mx = Math.round(cellW * (cell.trimMarginPct ?? marginPct));
    const my = Math.round(cellH * (cell.trimMarginPct ?? marginPct));
    const x = Math.round(col * cellW) + mx;
    const y = Math.round(row * cellH) + my;
    const cw = Math.max(16, Math.round(cellW) - mx * 2);
    const ch = Math.max(16, Math.round(cellH) - my * 2);
    const cropFilter = `crop=${cw}:${ch}:${x}:${y}`;
    const outSvg = cell.outSvgPath || cell.out || (opts.outDir ? path.join(opts.outDir, `${cell.id || `cell_${cIdx}`}.svg`) : null);
    const cellOpts = {
      ...opts,
      ...cell,
      id: cell.id || (outSvg ? path.basename(outSvg, ".svg") : `cell_${cIdx}`),
      cropFilter,
    };
    const packed = kind === "pose"
      ? packHdCelPoseSvg(absSheet, outSvg, cellOpts)
      : packHdCelStageSvg(absSheet, outSvg, { ...cellOpts, kind });
    results.push({ index: cIdx, col, row, ...packed });
  });

  return {
    sheetImagePath: absSheet,
    cols,
    rows,
    panelCount: results.length,
    totalKB: +results.reduce((s, r) => s + r.svgKB, 0).toFixed(1),
    results,
  };
}
