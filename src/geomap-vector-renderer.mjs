/**
 * @cinevec/engine v50.0 — Pure-Vector GeoMap, Flight Arcs & Fly-To Camera Renderer (`geomap-vector-renderer.mjs`)
 *
 * 100% pure-vector, zero-blur (`0 feGaussianBlur`), zero-bitmap (`0 <image>`), zero external network fetches.
 * Supports:
 *   - Built-in World & China simplified vector continent/region polygons + major global & Chinese city coordinates
 *   - Regional highlight coloring with label badges (`highlights[]`)
 *   - 24fps animated quadratic Bézier flight/migration/supply-chain arcs with glowing traveling packets (`routes[]`)
 *   - Pulsing radar pin markers (`pins[]`)
 *   - Smooth `fly_to: { from: { lon, lat, zoom }, to: { lon, lat, zoom } }` geographic camera push/pan
 */

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const easeInOutCubic = (u) => {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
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

const THEMES = {
  cinema_dark: {
    ocean: "#071222",
    grid: "#1e3a5f",
    land: "#162842",
    landStroke: "#3b82f6",
    border: "#38bdf8",
    text: "#f1f5f9",
    sub: "#94a3b8",
    accent: "#38bdf8",
    route: "#fbbf24",
    pin: "#f43f5e",
  },
  warm_paper: {
    ocean: "#e8dec8",
    grid: "#c9b896",
    land: "#d7c39e",
    landStroke: "#8a6d43",
    border: "#a17c42",
    text: "#2b1b14",
    sub: "#6e5544",
    accent: "#c43c2b",
    route: "#b45309",
    pin: "#991b1b",
  },
  cyber_science: {
    ocean: "#040d14",
    grid: "#11404a",
    land: "#0a222b",
    landStroke: "#2ef2a8",
    border: "#2ef2a8",
    text: "#e2fff6",
    sub: "#7dd3c0",
    accent: "#2ef2a8",
    route: "#facc15",
    pin: "#38bdf8",
  },
};

export const GEO_CITIES = {
  beijing: [116.4, 39.9, "北京"],
  shanghai: [121.5, 31.2, "上海"],
  shenzhen: [114.1, 22.5, "深圳"],
  guangzhou: [113.3, 23.1, "广州"],
  chengdu: [104.1, 30.7, "成都"],
  xian: [108.9, 34.3, "西安"],
  wuhan: [114.3, 30.6, "武汉"],
  hongkong: [114.2, 22.3, "香港"],
  taipei: [121.5, 25.0, "台北"],
  urumqi: [87.6, 43.8, "乌鲁木齐"],
  lhasa: [91.1, 29.6, "拉萨"],
  harbin: [126.6, 45.8, "哈尔滨"],
  tokyo: [139.7, 35.7, "东京"],
  seoul: [127.0, 37.6, "首尔"],
  singapore: [103.8, 1.35, "新加坡"],
  delhi: [77.2, 28.6, "新德里"],
  dubai: [55.3, 25.2, "迪拜"],
  moscow: [37.6, 55.8, "莫斯科"],
  london: [-0.1, 51.5, "伦敦"],
  paris: [2.35, 48.9, "巴黎"],
  berlin: [13.4, 52.5, "柏林"],
  cairo: [31.2, 30.0, "开罗"],
  nairobi: [36.8, -1.3, "内罗毕"],
  newyork: [-74.0, 40.7, "纽约"],
  sanfrancisco: [-122.4, 37.8, "旧金山"],
  saopaulo: [-46.6, -23.5, "圣保罗"],
  sydney: [151.2, -33.9, "悉尼"],
};

// Lightweight stylized pure-vector Geo polygons ([lon, lat] rings)
const WORLD_REGIONS = [
  {
    id: "north_america",
    name: "北美洲",
    ring: [[-165, 65], [-140, 70], [-100, 70], [-65, 58], [-55, 47], [-75, 35], [-82, 25], [-98, 22], [-105, 19], [-85, 10], [-95, 16], [-115, 32], [-125, 49], [-150, 60]],
  },
  {
    id: "south_america",
    name: "南美洲",
    ring: [[-80, 10], [-62, 10], [-35, -6], [-40, -22], [-58, -38], [-68, -54], [-74, -46], [-71, -18], [-81, -4]],
  },
  {
    id: "europe",
    name: "欧洲",
    ring: [[-10, 37], [-8, 43], [-4, 48], [2, 51], [10, 58], [28, 70], [45, 66], [42, 47], [28, 41], [18, 40], [12, 44], [5, 43], [-5, 36]],
  },
  {
    id: "uk",
    name: "英国",
    ring: [[-6, 50], [-2, 50], [1, 52], [-1, 58], [-5, 57]],
  },
  {
    id: "africa",
    name: "非洲",
    ring: [[-16, 16], [-8, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10], [34, -26], [20, -35], [12, -18], [9, 4], [-8, 5]],
  },
  {
    id: "middle_east",
    name: "中东",
    ring: [[34, 32], [44, 37], [58, 26], [56, 16], [44, 13], [36, 22]],
  },
  {
    id: "asia",
    name: "亚欧大陆",
    ring: [[44, 66], [90, 72], [140, 68], [170, 64], [142, 46], [130, 42], [120, 40], [100, 42], [75, 42], [58, 38], [45, 46]],
  },
  {
    id: "china",
    name: "中国",
    ring: [[75, 40], [88, 48], [118, 49], [134, 48], [126, 40], [122, 31], [118, 24], [109, 20], [100, 22], [92, 28], [80, 31]],
  },
  {
    id: "india",
    name: "印度",
    ring: [[68, 24], [78, 32], [89, 26], [86, 18], [77, 8], [72, 20]],
  },
  {
    id: "southeast_asia",
    name: "东南亚",
    ring: [[96, 21], [108, 20], [109, 11], [103, 2], [98, 12]],
  },
  {
    id: "japan",
    name: "日本",
    ring: [[130, 31], [136, 34], [141, 38], [145, 44], [140, 42], [135, 36]],
  },
  {
    id: "oceania",
    name: "大洋洲",
    ring: [[114, -22], [130, -12], [143, -11], [153, -26], [148, -38], [135, -35], [115, -34]],
  },
];

const CHINA_REGIONS = [
  { id: "northwest", name: "西北", ring: [[75, 40], [88, 48], [104, 42], [108, 34], [98, 33], [84, 36]] },
  { id: "southwest", name: "西南", ring: [[80, 32], [98, 33], [108, 32], [107, 23], [98, 22], [88, 28]] },
  { id: "north", name: "华北", ring: [[104, 42], [120, 46], [120, 37], [114, 35], [108, 36]] },
  { id: "northeast", name: "东北", ring: [[120, 49], [134, 48], [130, 40], [121, 39], [118, 45]] },
  { id: "central", name: "华中", ring: [[108, 35], [116, 35], [116, 26], [109, 26]] },
  { id: "east", name: "华东", ring: [[116, 37], [122, 34], [122, 26], [116, 25]] },
  { id: "south", name: "华南", ring: [[106, 26], [117, 25], [116, 21], [108, 20]] },
  { id: "taiwan", name: "台湾", ring: [[120.2, 22.0], [121.8, 25.2], [122.0, 24.4], [120.9, 21.9]] },
];

export function resolveGeoCoord(input) {
  if (Array.isArray(input) && input.length >= 2) {
    return { lon: Number(input[0]), lat: Number(input[1]), label: input[2] ? String(input[2]) : "" };
  }
  const key = String(input || "").toLowerCase().replace(/[\s_-]+/g, "");
  const found = GEO_CITIES[key];
  if (found) return { lon: found[0], lat: found[1], label: found[2] };
  return { lon: 116.4, lat: 39.9, label: String(input || "") };
}

function getBounds(mapKind) {
  if (String(mapKind || "world").toLowerCase() === "china") {
    return { minLon: 72, maxLon: 138, minLat: 16, maxLat: 54 };
  }
  return { minLon: -175, maxLon: 175, minLat: -58, maxLat: 76 };
}

export function projectLonLat(lon, lat, bw, bh, bounds) {
  const padX = 26, padY = 54;
  const uw = bw - padX * 2;
  const uh = bh - padY - 26;
  const x = padX + ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * uw;
  const y = padY + ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * uh;
  return [x, y];
}

/**
 * Render Pure-Vector GeoMap Overlay (`shot.geomap`)
 */
export function renderGeoMapOverlaySvg(spec, localT = 0, dur = 4.0, shotId = "geo") {
  if (!spec) return "";
  const th = THEMES[spec.theme] || THEMES.cinema_dark;
  const box = spec.box || {};
  const bx = Number.isFinite(Number(box.x)) ? Number(box.x) : 90;
  const by = Number.isFinite(Number(box.y)) ? Number(box.y) : 64;
  const bw = Math.max(280, Number.isFinite(Number(box.w)) ? Number(box.w) : 1100);
  const bh = Math.max(220, Number.isFinite(Number(box.h)) ? Number(box.h) : 560);
  const mapKind = String(spec.map || "world").toLowerCase();
  const bounds = getBounds(mapKind);
  const regions = Array.isArray(spec.regions) && spec.regions.length > 0
    ? spec.regions
    : mapKind === "china"
    ? CHINA_REGIONS
    : WORLD_REGIONS;

  const uid = `geo_${String(shotId).replace(/[^a-zA-Z0-9_]/g, "")}`;
  const t = Math.max(0, Number(localT || 0));
  const safeDur = Math.max(0.5, Number(dur || 4.0));

  // Optional smooth fly-to geographic camera transform
  let camTransform = "";
  if (spec.fly_to && spec.fly_to.to) {
    const u = easeInOutCubic(clamp01((t - Number(spec.fly_to.delay ?? 0.15)) / Math.max(0.4, Number(spec.fly_to.duration ?? safeDur * 0.72))));
    const fromPt = spec.fly_to.from
      ? { ...resolveGeoCoord(spec.fly_to.from.pos || [spec.fly_to.from.lon ?? 0, spec.fly_to.from.lat ?? 15]), zoom: Number(spec.fly_to.from.zoom ?? 1) }
      : { lon: (bounds.minLon + bounds.maxLon) / 2, lat: (bounds.minLat + bounds.maxLat) / 2, zoom: 1 };
    const toPt = {
      ...resolveGeoCoord(spec.fly_to.to.pos || [spec.fly_to.to.lon ?? 116.4, spec.fly_to.to.lat ?? 39.9]),
      zoom: Number(spec.fly_to.to.zoom ?? 2.2),
    };
    const curLon = fromPt.lon + (toPt.lon - fromPt.lon) * u;
    const curLat = fromPt.lat + (toPt.lat - fromPt.lat) * u;
    const curZoom = fromPt.zoom + (toPt.zoom - fromPt.zoom) * u;
    const [fx, fy] = projectLonLat(curLon, curLat, bw, bh, bounds);
    camTransform = `translate(${(bw * 0.5).toFixed(1)}, ${(bh * 0.52).toFixed(1)}) scale(${curZoom.toFixed(3)}) translate(${(-fx).toFixed(1)}, ${(-fy).toFixed(1)})`;
  }

  // Lat/Lon graticule grid
  let gridSvg = "";
  for (let i = 1; i <= 5; i++) {
    const gy = 54 + (i / 6) * (bh - 80);
    gridSvg += `<line x1="20" y1="${gy.toFixed(1)}" x2="${bw - 20}" y2="${gy.toFixed(1)}" stroke="${th.grid}" stroke-opacity="0.32" stroke-width="1"/>`;
  }
  for (let i = 1; i <= 7; i++) {
    const gx = 26 + (i / 8) * (bw - 52);
    gridSvg += `<line x1="${gx.toFixed(1)}" y1="54" x2="${gx.toFixed(1)}" y2="${bh - 26}" stroke="${th.grid}" stroke-opacity="0.32" stroke-width="1"/>`;
  }

  // Highlight lookup
  const hiMap = new Map();
  for (const h of spec.highlights || []) {
    if (h?.id) hiMap.set(String(h.id).toLowerCase(), h);
  }

  // Regions
  const regionSvg = regions.map((r) => {
    const pts = (r.ring || []).map(([lon, lat]) => {
      const [px, py] = projectLonLat(lon, lat, bw, bh, bounds);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    }).join(" ");
    const hi = hiMap.get(String(r.id).toLowerCase());
    const hiPulse = hi ? 0.62 + 0.24 * Math.sin(t * 3.2) : 1;
    const fill = hi ? (hi.color || th.accent) : th.land;
    const fillOp = hi ? (Number(hi.opacity ?? 0.72) * hiPulse).toFixed(2) : "0.92";
    const stroke = hi ? "#ffffff" : th.landStroke;
    const sw = hi ? "2.0" : "1.2";
    return `<polygon data-geo-region="${escXml(r.id)}" points="${pts}" fill="${fill}" fill-opacity="${fillOp}" stroke="${stroke}" stroke-opacity="${hi ? "0.9" : "0.52"}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  }).join("");

  // Animated Bezier flight/migration routes
  const routesSvg = (spec.routes || []).map((rt, idx) => {
    const a = resolveGeoCoord(rt.from);
    const b = resolveGeoCoord(rt.to);
    const [x1, y1] = projectLonLat(a.lon, a.lat, bw, bh, bounds);
    const [x2, y2] = projectLonLat(b.lon, b.lat, bw, bh, bounds);
    const mx = (x1 + x2) / 2;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const my = (y1 + y2) / 2 - Math.min(110, dist * 0.26);
    const col = rt.color || th.route;
    const delay = Number(rt.delay ?? idx * 0.22);
    const progress = easeOutCubic(clamp01((t - delay) / Math.max(0.6, safeDur * 0.55)));
    if (progress <= 0.01) return "";
    // Sample quadratic Bezier up to progress
    const segs = 22;
    const pathPts = [];
    for (let s = 0; s <= segs; s++) {
      const p = (s / segs) * progress;
      const omt = 1 - p;
      const px = omt * omt * x1 + 2 * omt * p * mx + p * p * x2;
      const py = omt * omt * y1 + 2 * omt * p * my + p * p * y2;
      pathPts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    // Traveling signal packet along route
    const headP = ((t * 0.55 + idx * 0.27) % 1) * progress;
    const homt = 1 - headP;
    const hx = homt * homt * x1 + 2 * homt * headP * mx + headP * headP * x2;
    const hy = homt * homt * y1 + 2 * homt * headP * my + headP * headP * y2;
    return `<g data-geo-flight="1">
      <path d="M ${x1.toFixed(1)},${y1.toFixed(1)} Q ${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-opacity="0.24" stroke-width="1.8" stroke-dasharray="5 5"/>
      <polyline points="${pathPts.join(" ")}" fill="none" stroke="${col}" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="8.5" fill="${col}" opacity="0.25"/>
      <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="4.2" fill="#ffffff" stroke="${col}" stroke-width="2"/>
      ${rt.label && progress > 0.65 ? `<text x="${mx.toFixed(1)}" y="${(my - 8).toFixed(1)}" text-anchor="middle" fill="${col}" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700">${escXml(rt.label)}</text>` : ""}
    </g>`;
  }).join("");

  // Pulsing radar pins
  const pinsSvg = (spec.pins || []).map((pin, idx) => {
    const pt = resolveGeoCoord(pin.pos || pin.city);
    const [px, py] = projectLonLat(pt.lon, pt.lat, bw, bh, bounds);
    const col = pin.color || th.pin;
    const delay = Number(pin.delay ?? idx * 0.14);
    const u = easeOutCubic(clamp01((t - delay) / 0.35));
    if (u <= 0.01) return "";
    const ringR = (8 + ((t * 18 + idx * 7) % 16)).toFixed(1);
    const ringOp = (0.72 * (1 - ((t * 18 + idx * 7) % 16) / 16)).toFixed(2);
    const lbl = pin.label || pt.label;
    return `<g data-geo-pin="1" opacity="${u.toFixed(3)}">
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${ringR}" fill="none" stroke="${col}" stroke-width="1.8" opacity="${ringOp}"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="${col}" stroke="#ffffff" stroke-width="1.6"/>
      ${lbl ? `<rect x="${(px + 9).toFixed(1)}" y="${(py - 12).toFixed(1)}" width="${Math.max(54, lbl.length * 14 + 16)}" height="24" rx="6" fill="${th.ocean}" fill-opacity="0.88" stroke="${col}" stroke-width="1.2"/><text x="${(px + 17).toFixed(1)}" y="${(py + 4).toFixed(1)}" fill="${th.text}" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700">${escXml(lbl)}</text>` : ""}
    </g>`;
  }).join("");

  return `<g data-explainer-geomap="${escXml(mapKind)}"${spec.magic_id ? ` data-magic-id="${escXml(spec.magic_id)}"` : ""} transform="translate(${bx}, ${by})">
    <defs><clipPath id="${uid}_clip"><rect x="4" y="46" width="${bw - 8}" height="${bh - 50}" rx="12"/></clipPath></defs>
    <rect x="0" y="0" width="${bw}" height="${bh}" rx="18" fill="${th.ocean}" fill-opacity="0.94" stroke="${th.border}" stroke-opacity="0.45" stroke-width="2"/>
    ${spec.title ? `<text x="26" y="34" fill="${th.accent}" font-family="Microsoft YaHei, sans-serif" font-size="20" font-weight="700">${escXml(spec.title)}</text>` : ""}
    <g clip-path="url(#${uid}_clip)">
      <g${camTransform ? ` transform="${camTransform}"` : ""}>
        ${gridSvg}
        ${regionSvg}
        ${routesSvg}
        ${pinsSvg}
      </g>
    </g>
  </g>`;
}
