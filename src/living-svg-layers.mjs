/**
 * @cinevec/engine v33.0 — Living Layered SVG Shot & Stage Animator (`living-svg-layers.mjs`)
 *
 * Eliminates the "40% static SVG picture card zoomed like a PPT" problem!
 * Any `<g data-motion="...">` layer inside `shots/*.svg` or `stages/*.svg` is dynamically
 * animated at 24fps in Remotion (even on a `locked` tripod camera!):
 *   - `fall`        : Falling teardrops, snowflakes, rain, petals (looping gravity descent + soft fade)
 *   - `rise`        : Curling candle smoke, chimney vapor, warm breath (upward drift + sine wave)
 *   - `flutter`     : Bird wings, ribbons, curtains, eyelashes (gentle high-frequency micro-oscillation)
 *   - `sway`        : Branches, reeds, lanterns, banners (organic wind pendulum)
 *   - `shimmer`     : Ruby/sapphire facets, stars, water reflections (twinkling opacity & micro-scale)
 *   - `pulse`       : Candle flames, gaslamp halos, heart/countdown glow (warm breathing opacity)
 *   - `drift`       : Night clouds, river mist, fog banks (continuous slow horizontal glide)
 *   - `parallax_bg` : Deep sky/mountains moving slower than midground
 *   - `parallax_fg` : Near foreground framing objects moving at 1.35x depth parallax
 */

const OPEN_TAG_RE = /<g\b([^>]*?\bdata-motion=["']([a-z_]+)["'][^>]*)>/gi;

function parseNumAttr(attrs, name, fallback) {
  const m = attrs.match(new RegExp(`\\b${name}=["']([-+0-9.]+)["']`, "i"));
  return m ? Number(m[1]) : fallback;
}

/**
 * Inject live 24fps SVG `transform` / `opacity` onto any `<g data-motion="...">` groups.
 * Fast string-level pass (< 0.15ms per frame) with zero DOM parser overhead.
 */
export function animateLivingSvgLayers(svgMarkup, t = 0, cam = { tx: 0, ty: 0 }) {
  if (!svgMarkup || !svgMarkup.includes("data-motion=")) return svgMarkup;

  let layerIdx = 0;
  return svgMarkup.replace(OPEN_TAG_RE, (fullMatch, attrs, motionRaw) => {
    const kind = String(motionRaw || "").toLowerCase();
    const phase = parseNumAttr(attrs, "data-phase", (layerIdx++ * 0.37) % 1);
    const amp = parseNumAttr(attrs, "data-amp", 1);
    const speed = parseNumAttr(attrs, "data-speed", 1);
    const cx = parseNumAttr(attrs, "data-cx", 640);
    const cy = parseNumAttr(attrs, "data-cy", 360);

    let dynTransform = "";
    let dynOpacity = null;

    if (kind === "fall") {
      const cycle = (t * 0.52 * speed + phase) % 1;
      const dy = cycle * 68 * amp;
      const dx = Math.sin((t * 1.8 + phase * 6.28)) * 3.5 * amp;
      dynTransform = `translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`;
      dynOpacity = cycle < 0.12 ? cycle / 0.12 : cycle > 0.86 ? (1 - cycle) / 0.14 : 0.96;
    } else if (kind === "rise") {
      const cycle = (t * 0.38 * speed + phase) % 1;
      const dy = -cycle * 54 * amp;
      const dx = Math.sin(t * 1.5 * speed + phase * 6.28) * 7.5 * amp;
      dynTransform = `translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`;
      dynOpacity = cycle < 0.15 ? (cycle / 0.15) * 0.85 : (1 - cycle) * 0.85;
    } else if (kind === "flutter") {
      const ang = Math.sin(t * 9.5 * speed + phase * 6.28) * 3.6 * amp;
      const dy = Math.cos(t * 7.2 * speed + phase * 6.28) * 1.8 * amp;
      dynTransform = `translate(0, ${dy.toFixed(1)}) translate(${cx}, ${cy}) rotate(${ang.toFixed(2)}) translate(${-cx}, ${-cy})`;
    } else if (kind === "sway") {
      const ang = Math.sin(t * 1.75 * speed + phase * 6.28) * 2.4 * amp;
      dynTransform = `translate(${cx}, ${cy}) rotate(${ang.toFixed(2)}) translate(${-cx}, ${-cy})`;
    } else if (kind === "shimmer") {
      const wave = 0.5 + 0.5 * Math.sin(t * 4.6 * speed + phase * 6.28);
      const sc = 0.94 + wave * 0.14 * amp;
      dynTransform = `translate(${cx}, ${cy}) scale(${sc.toFixed(3)}) translate(${-cx}, ${-cy})`;
      dynOpacity = 0.48 + wave * 0.52;
    } else if (kind === "pulse") {
      const wave = 0.5 + 0.5 * Math.sin(t * 3.1 * speed + phase * 6.28);
      const sc = 0.97 + wave * 0.06 * amp;
      dynTransform = `translate(${cx}, ${cy}) scale(${sc.toFixed(3)}) translate(${-cx}, ${-cy})`;
      dynOpacity = 0.68 + wave * 0.32;
    } else if (kind === "drift") {
      const dx = Math.sin(t * 0.35 * speed + phase * 6.28) * 22 * amp;
      dynTransform = `translate(${dx.toFixed(1)}, 0)`;
    } else if (kind === "parallax_bg") {
      const px = (-Number(cam?.tx || 0) * 0.25 + Math.sin(t * 0.25) * 4) * amp;
      const py = (-Number(cam?.ty || 0) * 0.18) * amp;
      dynTransform = `translate(${px.toFixed(1)}, ${py.toFixed(1)})`;
    } else if (kind === "parallax_fg") {
      const px = (Number(cam?.tx || 0) * 0.35 + Math.sin(t * 0.6) * 3) * amp;
      const py = (Number(cam?.ty || 0) * 0.24) * amp;
      dynTransform = `translate(${px.toFixed(1)}, ${py.toFixed(1)})`;
    }

    if (!dynTransform && dynOpacity === null) return fullMatch;

    let updated = attrs;
    if (dynTransform) {
      if (/\btransform=["']([^"']*)["']/i.test(updated)) {
        updated = updated.replace(/\btransform=["']([^"']*)["']/i, (_, existing) => `transform="${existing} ${dynTransform}"`);
      } else {
        updated += ` transform="${dynTransform}"`;
      }
    }
    if (dynOpacity !== null) {
      if (/\bopacity=["']([^"']*)["']/i.test(updated)) {
        updated = updated.replace(/\bopacity=["']([-+0-9.]+)["']/i, (_, baseOp) => `opacity="${(Number(baseOp) * dynOpacity).toFixed(2)}"`);
      } else {
        updated += ` opacity="${dynOpacity.toFixed(2)}"`;
      }
    }
    return `<g${updated}>`;
  });
}

/**
 * Re-prefix all internal `id="..."`, `url(#...)`, and `href="#..."` references inside an SVG fragment
 * so foreground & background fragments extracted from the same stage file never collide in the live DOM.
 */
export function scopeSvgFragmentIds(svgMarkup, prefix) {
  if (!svgMarkup || !prefix) return svgMarkup;
  const ids = new Set();
  svgMarkup.replace(/\bid=["']([^"']+)["']/g, (_, id) => {
    ids.add(id);
    return _;
  });
  let out = svgMarkup;
  for (const id of ids) {
    const scoped = `${prefix}_${id}`;
    out = out
      .replace(new RegExp(`\\bid=["']${id}["']`, "g"), `id="${scoped}"`)
      .replace(new RegExp(`url\\(#${id}\\)`, "g"), `url(#${scoped})`)
      .replace(new RegExp(`href=["']#${id}["']`, "g"), `href="#${scoped}"`);
  }
  return out;
}

/**
 * v35.0 True 3-Plane 2.5D Scene-Graph Z-Splitter (`sky` / `contact-stage` / `contact-foreground` / `parallax-foreground`):
 * Solves camera-zoom contact tearing by separating:
 *   - `skySvg`          : `<g data-layer="sky"|"far">` -> rendered at `cam.bgTransform` (`0.62x` deep horizon parallax)
 *   - `bgSvg`           : Main architectural floor, walls, plinth, chair -> rendered at `cam.fgTransform` (`1.00x` Z=0 contact-locked with actors!)
 *   - `contactForeSvg`  : `<g data-layer="foreground">` (contact furniture like desks/sewing tables/balustrades) -> rendered IN FRONT OF actors at `cam.fgTransform` (`1.00x` Z=0 contact-locked!)
 *   - `parallaxForeSvg` : `<g data-layer="foreground-parallax">` or `<g data-layer="foreground" data-parallax="near">` -> rendered IN FRONT OF contact foreground at `cam.foreTransform` (`1.32x` near-lens parallax!)
 */
export function splitStageForegroundSvg(svgMarkup, shotId = "sh", opts = {}) {
  const autoParallax = Boolean(opts.autoParallax);
  let workingSvg = svgMarkup || "";

  // v42.0 Zero-Cost Topological Auto-Depth Sky/Cloud Parallax Splitter:
  // When `autoParallax: true` on an exterior VTracer stage without explicit `data-layer="sky"`,
  // automatically lifts the sky backdrop `<rect>`, celestial moon/stars, and upper-sky cloud `<path>`s
  // (`maxY <= -35` in center-origin coords, i.e. strictly above screenY=325 horizon!) into `skySvg` (`cam.bgTransform`),
  // while keeping ALL buildings, ground cobblestones & pedestals 100% contact-locked at Z=0 (`cam.fgTransform`)!
  if (autoParallax && workingSvg && !/\bdata-layer=["'](sky|far)["']/i.test(workingSvg)) {
    const autoSkyParts = [];
    workingSvg = workingSvg.replace(/^(\s*<rect\b[^>]*\bwidth=["']1280["'][^>]*\/>)/i, (_, bgRect) => {
      autoSkyParts.push(bgRect);
      return "";
    });
    workingSvg = workingSvg.replace(/<g\b[^>]*\bid=["'][^"']*night_sky_celestial["'][^>]*>[\s\S]*?<\/g>/gi, (celGroup) => {
      autoSkyParts.push(celGroup);
      return "";
    });
    // Extract sky-only cloud/gradient paths inside `<g transform="translate(640,360)">` whose maxY <= -42 (never touching buildings/ground!)
    const extractedCloudPaths = [];
    workingSvg = workingSvg.replace(
      /(<g\b[^>]*\btransform=["']translate\(640,360\)["'][^>]*>)([\s\S]*?)(<\/g>)/i,
      (_, openG, innerPaths, closeG) => {
        const keptPaths = innerPaths.replace(/<path\b[^>]*\/>/gi, (pTag) => {
          if (/\bfill-rule=["']evenodd["']/i.test(pTag)) return pTag;
          const dM = pTag.match(/\bd="([^"]+)"/i);
          if (!dM) return pTag;
          const re = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
          let maxY = -Infinity;
          let count = 0;
          let pm;
          while ((pm = re.exec(dM[1])) !== null) {
            const y = Number(pm[2]);
            if (y > maxY) maxY = y;
            count++;
          }
          if (count > 0 && maxY <= -45) {
            extractedCloudPaths.push(pTag);
            return "";
          }
          return pTag;
        });
        return `${openG}${keptPaths}${closeG}`;
      }
    );
    if (extractedCloudPaths.length > 0) {
      autoSkyParts.push(`<g transform="translate(640,360)">${extractedCloudPaths.join("")}</g>`);
    }
    if (autoSkyParts.length > 0) {
      workingSvg = `<g data-layer="sky">${autoSkyParts.join("")}</g>${workingSvg}`;
    }
  }

  if (!workingSvg || !/\bdata-layer=["'](sky|far|foreground|foreground-parallax)["']/i.test(workingSvg)) {
    return { skySvg: "", bgSvg: workingSvg || "", contactForeSvg: "", parallaxForeSvg: "", foreSvg: "" };
  }

  const defsBlocks = (workingSvg.match(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi) || []).join("");
  const tagRe = /<\/?g\b[^>]*>/gi;
  const ranges = [];
  let curStart = -1;
  let curDepth = 0;
  let curPlane = "";
  let m;

  while ((m = tagRe.exec(workingSvg)) !== null) {
    const tag = m[0];
    const isClose = tag.startsWith("</");
    const isSelfClosing = !isClose && /\/>\s*$/.test(tag);

    if (curStart === -1) {
      if (!isClose && !isSelfClosing) {
        const layerMatch = tag.match(/\bdata-layer=["'](sky|far|foreground|foreground-parallax)["']/i);
        if (layerMatch) {
          const rawKind = layerMatch[1].toLowerCase();
          const isNearParallax =
            rawKind === "foreground-parallax" ||
            (rawKind === "foreground" && /\bdata-parallax=["']near["']/i.test(tag));
          curPlane = (rawKind === "sky" || rawKind === "far")
            ? "sky"
            : isNearParallax
            ? "parallaxFore"
            : "contactFore";
          curStart = m.index;
          curDepth = 1;
        }
      }
    } else {
      if (isClose) {
        curDepth--;
        if (curDepth === 0) {
          ranges.push({ start: curStart, end: m.index + tag.length, plane: curPlane });
          curStart = -1;
          curPlane = "";
        }
      } else if (!isSelfClosing) {
        curDepth++;
      }
    }
  }

  if (ranges.length === 0) {
    return { skySvg: "", bgSvg: workingSvg, contactForeSvg: "", parallaxForeSvg: "", foreSvg: "" };
  }

  let bgSvg = "";
  let lastIdx = 0;
  const skyGroups = [];
  const contactForeGroups = [];
  const parallaxForeGroups = [];

  for (const r of ranges) {
    bgSvg += workingSvg.slice(lastIdx, r.start);
    const chunk = workingSvg.slice(r.start, r.end);
    if (r.plane === "sky") skyGroups.push(chunk);
    else if (r.plane === "parallaxFore") parallaxForeGroups.push(chunk);
    else contactForeGroups.push(chunk);
    lastIdx = r.end;
  }
  bgSvg += workingSvg.slice(lastIdx);

  const wrapPlane = (groups, prefix) => {
    if (groups.length === 0) return "";
    const raw = `<svg viewBox="0 0 1280 720" width="1280" height="720" overflow="visible">${defsBlocks}${groups.join("")}</svg>`;
    return scopeSvgFragmentIds(raw, `${prefix}_${shotId}`);
  };

  const skySvg = wrapPlane(skyGroups, "sky");
  const contactForeSvg = wrapPlane(contactForeGroups, "fg");
  const parallaxForeSvg = wrapPlane(parallaxForeGroups, "pfg");
  const foreSvg = `${contactForeSvg}${parallaxForeSvg}`;
  return { skySvg, bgSvg, contactForeSvg, parallaxForeSvg, foreSvg };
}
