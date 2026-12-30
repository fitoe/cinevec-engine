/**
 * @cinevec/engine v50.0 — Pure-Vector Tech Demo Suite: Code Evolution, Terminal & UI Mockups (`tech-demo-renderer.mjs`)
 *
 * 100% pure-vector, zero-blur (`0 feGaussianBlur`), zero-bitmap (`0 <image>`), 4K-sharp tech & product demos:
 *   1. `renderCodeBlockOverlaySvg` — Syntax-highlighted code typing, line spotlight & Diff (`add`/`remove`) evolution
 *   2. `renderTerminalOverlaySvg`  — Authentic CLI terminal with deterministic typing command, colored stdout & blinking cursor
 *   3. `renderUiMockupOverlaySvg`  — Pure-vector `"browser"` / `"phone"` UI mockup with animated cursor & click ripples
 */

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const easeOutCubic = (u) => {
  const x = clamp01(u);
  return 1 - Math.pow(1 - x, 3);
};
const escXml = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const CODE_THEMES = {
  cinema_dark: {
    bg: "#0b1221", chrome: "#131e33", border: "#38bdf8", text: "#e2e8f0",
    kw: "#c084fc", str: "#34d399", num: "#fbbf24", com: "#64748b", fn: "#38bdf8",
    addBg: "#064e3b", delBg: "#7f1d1d", focusBg: "#1e3a5f", gutter: "#475569",
  },
  cyber_science: {
    bg: "#050d14", chrome: "#0a1c26", border: "#2ef2a8", text: "#d8fff3",
    kw: "#2ef2a8", str: "#facc15", num: "#38bdf8", com: "#4f7c78", fn: "#67e8f9",
    addBg: "#064e3b", delBg: "#7f1d1d", focusBg: "#0d353b", gutter: "#3a6966",
  },
  warm_paper: {
    bg: "#fbf5e8", chrome: "#efe5cf", border: "#b88a44", text: "#2b1b14",
    kw: "#9333ea", str: "#15803d", num: "#b45309", com: "#8c7a6b", fn: "#1d4ed8",
    addBg: "#dcfce7", delBg: "#fee2e2", focusBg: "#fef3c7", gutter: "#9ca3af",
  },
};

const KW_RE = /^(const|let|var|function|return|async|await|import|export|from|if|else|for|while|class|def|fn|pub|struct|impl|SELECT|FROM|WHERE|true|false|null|None)$/;

function highlightLineTspans(lineStr, th) {
  const str = String(lineStr || "");
  if (/^\s*(\/\/|#|--)/.test(str)) {
    return `<tspan fill="${th.com}">${escXml(str)}</tspan>`;
  }
  const tokens = str.match(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b|[^\s"'\w]+|\s+)/g) || [str];
  return tokens.map((tok, i) => {
    if (/^["'`]/.test(tok)) return `<tspan fill="${th.str}">${escXml(tok)}</tspan>`;
    if (/^\d/.test(tok)) return `<tspan fill="${th.num}">${escXml(tok)}</tspan>`;
    if (KW_RE.test(tok)) return `<tspan fill="${th.kw}" font-weight="700">${escXml(tok)}</tspan>`;
    const next = tokens[i + 1] || "";
    if (/^[A-Za-z_]/.test(tok) && next.startsWith("(")) return `<tspan fill="${th.fn}">${escXml(tok)}</tspan>`;
    return `<tspan fill="${th.text}">${escXml(tok)}</tspan>`;
  }).join("");
}

/**
 * 1. Pure-Vector Syntax-Highlighted Code Block & Diff Evolution (`shot.code_block`)
 */
export function renderCodeBlockOverlaySvg(spec, localT = 0, dur = 4.0, shotId = "cb") {
  if (!spec) return "";
  const th = CODE_THEMES[spec.theme] || CODE_THEMES.cinema_dark;
  const box = spec.box || {};
  const bx = Number.isFinite(Number(box.x)) ? Number(box.x) : 110;
  const by = Number.isFinite(Number(box.y)) ? Number(box.y) : 78;
  const bw = Math.max(320, Number.isFinite(Number(box.w)) ? Number(box.w) : 1060);
  const bh = Math.max(200, Number.isFinite(Number(box.h)) ? Number(box.h) : 530);

  const rawLines = Array.isArray(spec.lines)
    ? spec.lines.map((l) => (typeof l === "string" ? { text: l, diff: "ctx" } : l))
    : String(spec.code || "").split(/\r?\n/).map((text) => ({ text, diff: "ctx" }));
  if (rawLines.length === 0) return "";

  const t = Math.max(0, Number(localT || 0));
  const safeDur = Math.max(0.5, Number(dur || 4.0));
  const mode = String(spec.animate || "type").toLowerCase();
  const focusSet = new Set((spec.focus_lines || []).map(Number));
  const fontSize = Number(spec.fontSize || (rawLines.length > 14 ? 14 : 17));
  const lineH = Math.round(fontSize * 1.68);
  const totalChars = Math.max(1, rawLines.reduce((acc, l) => acc + String(l.text || "").length + 2, 0));
  const revealChars = mode === "none" ? totalChars : Math.floor(totalChars * clamp01(t / Math.max(0.6, safeDur * 0.72)));

  let consumed = 0;
  let rowsSvg = "";
  rawLines.forEach((lineObj, idx) => {
    const y = 74 + idx * lineH;
    if (y > bh - 14) return;
    const text = String(lineObj.text || "");
    const visibleLen = mode === "type" ? Math.max(0, Math.min(text.length, revealChars - consumed)) : text.length;
    consumed += text.length + 2;
    const shown = text.slice(0, visibleLen);
    const lineNo = idx + 1;
    const isFocused = focusSet.size > 0 && focusSet.has(lineNo);
    const dimmed = focusSet.size > 0 && !isFocused;

    let rowBg = "";
    let gutterMark = String(lineNo).padStart(2, " ");
    let gutterCol = th.gutter;
    if (lineObj.diff === "add") {
      rowBg = `<rect x="8" y="${y - fontSize - 2}" width="${bw - 16}" height="${lineH - 2}" rx="4" fill="${th.addBg}" fill-opacity="0.58"/>`;
      gutterMark = "+ ";
      gutterCol = "#34d399";
    } else if (lineObj.diff === "remove") {
      rowBg = `<rect x="8" y="${y - fontSize - 2}" width="${bw - 16}" height="${lineH - 2}" rx="4" fill="${th.delBg}" fill-opacity="0.52"/>`;
      gutterMark = "- ";
      gutterCol = "#fb7185";
    } else if (isFocused) {
      rowBg = `<rect x="8" y="${y - fontSize - 2}" width="${bw - 16}" height="${lineH - 2}" rx="4" fill="${th.focusBg}" fill-opacity="0.72"/>`;
    }

    rowsSvg += `<g opacity="${dimmed ? "0.38" : "1"}">
      ${rowBg}
      <text x="24" y="${y}" fill="${gutterCol}" font-family="Consolas, monospace" font-size="${fontSize - 2}">${escXml(gutterMark)}</text>
      <text x="64" y="${y}" font-family="Consolas, Microsoft YaHei, monospace" font-size="${fontSize}" xml:space="preserve">${highlightLineTspans(shown, th)}</text>
    </g>`;
  });

  const cursorBlink = Math.floor(t * 3.5) % 2 === 0 ? 0.9 : 0.15;
  const uid = `cb_${String(shotId).replace(/[^a-zA-Z0-9_]/g, "")}`;
  return `<g data-tech-code="1"${spec.magic_id ? ` data-magic-id="${escXml(spec.magic_id)}"` : ""} transform="translate(${bx}, ${by})">
    <defs><clipPath id="${uid}_clip"><rect x="4" y="42" width="${bw - 8}" height="${bh - 46}" rx="10"/></clipPath></defs>
    <rect x="0" y="0" width="${bw}" height="${bh}" rx="16" fill="${th.bg}" fill-opacity="0.95" stroke="${th.border}" stroke-opacity="0.46" stroke-width="2"/>
    <path d="M 16,0 H ${bw - 16} Q ${bw},0 ${bw},16 V 40 H 0 V 16 Q 0,0 16,0 Z" fill="${th.chrome}"/>
    <circle cx="22" cy="20" r="6" fill="#fb7185"/><circle cx="42" cy="20" r="6" fill="#fbbf24"/><circle cx="62" cy="20" r="6" fill="#34d399"/>
    <text x="${(bw / 2).toFixed(1)}" y="25" text-anchor="middle" fill="${th.text}" fill-opacity="0.82" font-family="Consolas, Microsoft YaHei, sans-serif" font-size="14" font-weight="600">${escXml(spec.title || spec.filename || "main.ts")}</text>
    <g clip-path="url(#${uid}_clip)">${rowsSvg}</g>
    <rect x="${bw - 24}" y="${bh - 22}" width="8" height="14" rx="2" fill="${th.border}" opacity="${cursorBlink}"/>
  </g>`;
}

/**
 * 2. Pure-Vector Animated CLI Terminal (`shot.terminal`)
 */
export function renderTerminalOverlaySvg(spec, localT = 0, dur = 3.5) {
  if (!spec) return "";
  const th = CODE_THEMES[spec.theme] || CODE_THEMES.cinema_dark;
  const box = spec.box || {};
  const bx = Number.isFinite(Number(box.x)) ? Number(box.x) : 130;
  const by = Number.isFinite(Number(box.y)) ? Number(box.y) : 100;
  const bw = Math.max(320, Number.isFinite(Number(box.w)) ? Number(box.w) : 1020);
  const bh = Math.max(200, Number.isFinite(Number(box.h)) ? Number(box.h) : 480);
  const t = Math.max(0, Number(localT || 0));
  const safeDur = Math.max(0.5, Number(dur || 3.5));

  const prompt = String(spec.prompt || "$ ");
  const cmd = String(spec.command || "npx cinevec-studio check ./film");
  const cmdDur = Math.min(1.1, safeDur * 0.35);
  const typedCmd = cmd.slice(0, Math.floor(cmd.length * clamp01(t / Math.max(0.25, cmdDur))));
  const outputs = Array.isArray(spec.outputs) ? spec.outputs : [];
  const outStart = cmdDur + 0.15;

  let linesSvg = `<text x="24" y="76" font-family="Consolas, Microsoft YaHei, monospace" font-size="18">
    <tspan fill="${th.kw}" font-weight="700">${escXml(prompt)}</tspan><tspan fill="${th.text}">${escXml(typedCmd)}</tspan>
  </text>`;

  outputs.forEach((out, idx) => {
    const item = typeof out === "string" ? { text: out, kind: "info" } : out;
    const appearAt = outStart + idx * Math.max(0.18, (safeDur - outStart - 0.3) / Math.max(1, outputs.length));
    if (t < appearAt) return;
    const y = 114 + idx * 30;
    if (y > bh - 18) return;
    const col = item.kind === "ok" ? "#34d399" : item.kind === "err" ? "#fb7185" : item.kind === "warn" ? "#fbbf24" : th.text;
    linesSvg += `<text x="24" y="${y}" fill="${col}" font-family="Consolas, Microsoft YaHei, monospace" font-size="16">${escXml(item.text || "")}</text>`;
  });

  const blink = Math.floor(t * 4) % 2 === 0 ? 0.95 : 0.1;
  return `<g data-tech-terminal="1"${spec.magic_id ? ` data-magic-id="${escXml(spec.magic_id)}"` : ""} transform="translate(${bx}, ${by})">
    <rect x="0" y="0" width="${bw}" height="${bh}" rx="16" fill="#060b14" fill-opacity="0.96" stroke="${th.border}" stroke-opacity="0.48" stroke-width="2"/>
    <path d="M 16,0 H ${bw - 16} Q ${bw},0 ${bw},16 V 40 H 0 V 16 Q 0,0 16,0 Z" fill="${th.chrome}"/>
    <circle cx="22" cy="20" r="6" fill="#fb7185"/><circle cx="42" cy="20" r="6" fill="#fbbf24"/><circle cx="62" cy="20" r="6" fill="#34d399"/>
    <text x="${(bw / 2).toFixed(1)}" y="25" text-anchor="middle" fill="${th.text}" fill-opacity="0.8" font-family="Consolas, sans-serif" font-size="14">${escXml(spec.title || "terminal — zsh")}</text>
    ${linesSvg}
    <rect x="${(24 + (prompt.length + typedCmd.length) * 10.6).toFixed(1)}" y="60" width="10" height="20" rx="2" fill="${th.border}" opacity="${t < outStart ? blink : 0}"/>
  </g>`;
}

/**
 * 3. Pure-Vector Device UI Mockup (`"browser"` | `"phone"`) with Animated Cursor & Click Ripples (`shot.ui_mockup`)
 */
export function renderUiMockupOverlaySvg(spec, localT = 0, dur = 3.5) {
  if (!spec) return "";
  const th = CODE_THEMES[spec.theme] || CODE_THEMES.cinema_dark;
  const device = String(spec.device || "browser").toLowerCase();
  const isPhone = device === "phone";
  const box = spec.box || {};
  const bx = Number.isFinite(Number(box.x)) ? Number(box.x) : (isPhone ? 470 : 140);
  const by = Number.isFinite(Number(box.y)) ? Number(box.y) : (isPhone ? 52 : 76);
  const bw = Math.max(240, Number.isFinite(Number(box.w)) ? Number(box.w) : (isPhone ? 340 : 1000));
  const bh = Math.max(240, Number.isFinite(Number(box.h)) ? Number(box.h) : (isPhone ? 616 : 540));
  const t = Math.max(0, Number(localT || 0));
  const cards = Array.isArray(spec.cards) ? spec.cards : [
    { title: "核心指标", value: "99.98%", accent: "#38bdf8" },
    { title: "响应延迟", value: "12 ms", accent: "#34d399" },
  ];

  // Interpolate animated cursor along cursor_path
  const cpath = Array.isArray(spec.cursor_path) && spec.cursor_path.length > 0
    ? spec.cursor_path
    : [
        { x: bw * 0.28, y: bh * 0.72, t: 0.2 },
        { x: bw * 0.56, y: bh * 0.48, t: Math.min(1.4, dur * 0.5), click: true },
      ];
  let cx = cpath[0].x, cy = cpath[0].y;
  let clickRipple = "";
  for (let i = 0; i < cpath.length; i++) {
    const cur = cpath[i];
    const next = cpath[i + 1];
    if (next && t >= cur.t && t <= next.t) {
      const u = easeOutCubic((t - cur.t) / Math.max(0.05, next.t - cur.t));
      cx = cur.x + (next.x - cur.x) * u;
      cy = cur.y + (next.y - cur.y) * u;
    } else if (!next && t >= cur.t) {
      cx = cur.x;
      cy = cur.y;
    }
    if (cur.click && t >= cur.t && t < cur.t + 0.65) {
      const ru = clamp01((t - cur.t) / 0.65);
      clickRipple += `<circle data-ui-click-ripple="1" cx="${cur.x}" cy="${cur.y}" r="${(8 + ru * 34).toFixed(1)}" fill="none" stroke="${th.border}" stroke-width="2.6" opacity="${(1 - ru).toFixed(2)}"/>`;
    }
  }

  const headerSvg = isPhone
    ? `<rect x="${(bw / 2 - 44).toFixed(1)}" y="14" width="88" height="18" rx="9" fill="#020617"/>
       <text x="${(bw / 2).toFixed(1)}" y="64" text-anchor="middle" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="18" font-weight="800">${escXml(spec.title || "App Preview")}</text>`
    : `<path d="M 16,0 H ${bw - 16} Q ${bw},0 ${bw},16 V 44 H 0 V 16 Q 0,0 16,0 Z" fill="${th.chrome}"/>
       <circle cx="22" cy="22" r="6" fill="#fb7185"/><circle cx="42" cy="22" r="6" fill="#fbbf24"/><circle cx="62" cy="22" r="6" fill="#34d399"/>
       <rect x="96" y="10" width="${bw - 130}" height="24" rx="12" fill="${th.bg}" stroke="${th.border}" stroke-opacity="0.35" stroke-width="1"/>
       <text x="116" y="27" fill="${th.text}" fill-opacity="0.75" font-family="Consolas, sans-serif" font-size="13">${escXml(spec.url || "https://app.cinevec.studio")}</text>`;

  const bodyTop = isPhone ? 88 : 74;
  const cols = isPhone ? 1 : Math.min(3, Math.max(1, cards.length));
  const cardW = (bw - 48 - (cols - 1) * 18) / cols;
  const cardH = isPhone ? 118 : 148;
  const cardsSvg = cards.map((c, idx) => {
    const colIdx = idx % cols;
    const rowIdx = Math.floor(idx / cols);
    const x = 24 + colIdx * (cardW + 18);
    const y = bodyTop + rowIdx * (cardH + 18);
    const acc = c.accent || th.border;
    return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
      <rect x="0" y="0" width="${cardW.toFixed(1)}" height="${cardH}" rx="14" fill="${th.chrome}" stroke="${acc}" stroke-opacity="0.52" stroke-width="1.8"/>
      <text x="18" y="34" fill="${th.text}" fill-opacity="0.72" font-family="Microsoft YaHei, sans-serif" font-size="14" font-weight="600">${escXml(c.title || "")}</text>
      <text x="18" y="84" fill="${acc}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="32" font-weight="800">${escXml(c.value || "")}</text>
      ${c.sub ? `<text x="18" y="112" fill="${th.text}" fill-opacity="0.56" font-family="Microsoft YaHei, sans-serif" font-size="12">${escXml(c.sub)}</text>` : ""}
    </g>`;
  }).join("");

  const ctaY = bh - 76;
  const ctaBtn = spec.cta
    ? `<rect x="${(bw / 2 - 110).toFixed(1)}" y="${ctaY}" width="220" height="46" rx="23" fill="${th.border}"/>
       <text x="${(bw / 2).toFixed(1)}" y="${ctaY + 29}" text-anchor="middle" fill="#06101d" font-family="Microsoft YaHei, sans-serif" font-size="16" font-weight="800">${escXml(spec.cta)}</text>`
    : "";

  const cursorSvg = `<g data-ui-cursor="1" transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)})">
    <path d="M 0,0 L 0,24 L 6,18 L 12,28 L 16,26 L 10,16 L 18,16 Z" fill="#ffffff" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
  </g>`;

  return `<g data-tech-mockup="${escXml(device)}"${spec.magic_id ? ` data-magic-id="${escXml(spec.magic_id)}"` : ""} transform="translate(${bx}, ${by})">
    <rect x="0" y="0" width="${bw}" height="${bh}" rx="${isPhone ? 36 : 16}" fill="${th.bg}" fill-opacity="0.96" stroke="${th.border}" stroke-opacity="0.62" stroke-width="${isPhone ? 4 : 2}"/>
    ${headerSvg}
    ${cardsSvg}
    ${ctaBtn}
    ${clickRipple}
    ${cursorSvg}
  </g>`;
}
