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
