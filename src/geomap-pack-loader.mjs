/**
 * @cinevec/engine v51.0 — Optional Decoupled Map Pack Resolver & Loader (`geomap-pack-loader.mjs`)
 *
 * Keeps `@cinevec/engine` lean & completely domain-agnostic:
 * Heavy GeoJSON/TopoJSON datasets (Natural Earth countries, historical world borders, China dynasties)
 * live OUTSIDE the engine repository as optional add-on packs in:
 *   1. `process.env.CINEVEC_MAP_PACKS_DIR`
 *   2. `<prodDir>/maps` (when provided via `opts.baseDir`)
 *   3. `X:\map-packs` (on Windows if `X:\` exists)
 *   4. `~/.cinevec/map-packs`
 *
 * Also supports loading any arbitrary local `.geojson` / `.topojson` file path directly.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { feature as topoToFeature } from "topojson-client";

export const MAP_PACK_REGISTRY = {
  "world-atlas-110m": {
    id: "world-atlas-110m",
    label: "Natural Earth World Countries (110m TopoJSON, ~110 KB)",
    format: "topojson",
    object: "countries",
    filename: "countries-110m.json",
    url: "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json",
    license: "ISC / Public Domain (Natural Earth)",
  },
  "world-atlas-50m": {
    id: "world-atlas-50m",
    label: "Natural Earth World Countries (50m TopoJSON, ~760 KB)",
    format: "topojson",
    object: "countries",
    filename: "countries-50m.json",
    url: "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json",
    license: "ISC / Public Domain (Natural Earth)",
  },
  "world-history": {
    id: "world-history",
    label: "Historical World Basemaps (aourednik/historical-basemaps GeoJSON snapshots)",
    format: "geojson",
    years: [-2000, -1000, -500, -323, -200, -1, 100, 200, 400, 600, 800, 1000, 1279, 1400, 1492, 1500, 1530, 1600, 1650, 1715, 1783, 1815, 1880, 1900, 1914, 1920, 1938, 1945, 1960, 1994, 2010],
    urlTemplate: "https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/world_{year}.geojson",
    license: "GPL-3.0 (aourednik/historical-basemaps)",
  },
  "china-atlas": {
    id: "china-atlas",
    label: "Standard China Provinces GeoJSON (optional local add-on slot)",
    format: "geojson",
    filename: "china.geojson",
    url: "",
    license: "User-provided / compliant GeoJSON",
  },
  "china-history": {
    id: "china-history",
    label: "China Historical Dynasties GeoJSON (optional local add-on slot: qin/han/tang/song/yuan/ming/qing)",
    format: "geojson",
    dynasties: ["qin", "han", "tang", "song", "yuan", "ming", "qing"],
    url: "",
    license: "User-provided / CHGIS / compliant GeoJSON",
  },
};

const __GEO_CACHE__ = new Map();

export function getDefaultMapPacksDir() {
  if (process.env.CINEVEC_MAP_PACKS_DIR) return path.resolve(process.env.CINEVEC_MAP_PACKS_DIR);
  if (process.platform === "win32" && fs.existsSync("X:\\")) return "X:\\map-packs";
  return path.join(os.homedir(), ".cinevec", "map-packs");
}

function candidateRoots(opts = {}) {
  const roots = [];
  if (opts.packsDir) roots.push(path.resolve(opts.packsDir));
  if (opts.baseDir) {
    roots.push(path.join(path.resolve(opts.baseDir), "maps"));
    roots.push(path.resolve(opts.baseDir));
  }
  roots.push(getDefaultMapPacksDir());
  return [...new Set(roots)];
}

/**
 * Normalize either a GeoJSON (`FeatureCollection` | `Feature` | `Geometry`) or a TopoJSON (`Topology`)
 * object into a standard GeoJSON `FeatureCollection`.
 */
export function normalizeToFeatureCollection(raw, objectName = null) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.type === "Topology" && raw.objects && typeof raw.objects === "object") {
    const keys = Object.keys(raw.objects);
    const chosen = objectName && raw.objects[objectName] ? objectName : keys.includes("countries") ? "countries" : keys[0];
    if (!chosen) return null;
    const fc = topoToFeature(raw, raw.objects[chosen]);
    return fc?.type === "FeatureCollection" ? fc : { type: "FeatureCollection", features: [fc] };
  }
  if (raw.type === "FeatureCollection" && Array.isArray(raw.features)) return raw;
  if (raw.type === "Feature") return { type: "FeatureCollection", features: [raw] };
  if (raw.type && raw.coordinates) {
    return { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: raw }] };
  }
  return null;
}

/**
 * Load & cache a local GeoJSON/TopoJSON file from disk.
 */
export function loadGeoFile(filePath, opts = {}) {
  const abs = opts.baseDir && !path.isAbsolute(filePath)
    ? path.resolve(opts.baseDir, filePath)
    : path.resolve(filePath);
  if (!fs.existsSync(abs)) return null;
  const cacheKey = `${abs}::${opts.object || ""}`;
  if (__GEO_CACHE__.has(cacheKey)) return __GEO_CACHE__.get(cacheKey);
  const raw = JSON.parse(fs.readFileSync(abs, "utf8"));
  const fc = normalizeToFeatureCollection(raw, opts.object || null);
  if (fc) {
    if (__GEO_CACHE__.size >= 24) {
      __GEO_CACHE__.delete(__GEO_CACHE__.keys().next().value);
    }
    __GEO_CACHE__.set(cacheKey, fc);
  }
  return fc;
}

function formatHistoryYearToken(year) {
  const n = Number(year);
  if (!Number.isFinite(n)) return String(year || "").toLowerCase().trim();
  if (n < 0) return `bc${Math.abs(Math.round(n))}`;
  return String(Math.round(n));
}

function parseHistoryFilenameYear(fname) {
  const m = String(fname).match(/world_(bc)?(\d+)\.(?:geo)?json$/i);
  if (!m) return null;
  const val = Number(m[2]);
  return m[1] ? -val : val;
}

/**
 * Resolve an optional add-on map pack (`world-atlas-110m`, `world-atlas-50m`, `world-history`,
 * `china-atlas`, `china-history`) or file path to a GeoJSON `FeatureCollection`.
 * Returns `{ fc, source, resolvedPath, resolvedYear }` or `null` if not installed.
 */
export function resolveGeoDataForSpec(spec = {}, opts = {}) {
  const objectName = spec.object || null;

  // 1. Inline GeoJSON or TopoJSON object
  const inlineData = spec.topojson || spec.geojson;
  if (inlineData && typeof inlineData === "object") {
    const fc = normalizeToFeatureCollection(inlineData, objectName);
    if (fc) return { fc, source: "inline", resolvedPath: null, resolvedYear: spec.year ?? null };
  }

  // 2. Explicit file path
  if (typeof inlineData === "string" && inlineData.trim()) {
    const fc = loadGeoFile(inlineData.trim(), { baseDir: opts.baseDir, object: objectName });
    if (fc) return { fc, source: "file", resolvedPath: inlineData.trim(), resolvedYear: spec.year ?? null };
  }

  // 3. Optional Map Pack lookup (`spec.pack` or `spec.map`)
  const mapKey = String(spec.pack || spec.map || "").toLowerCase().trim();
  const roots = candidateRoots({ packsDir: opts.packsDir || spec.packsDir, baseDir: opts.baseDir });

  if (mapKey === "world-history" || mapKey === "historical") {
    const targetYear = spec.year !== undefined ? Number(spec.year) : 1500;
    for (const root of roots) {
      const dir = path.join(root, "world-history");
      if (!fs.existsSync(dir)) continue;
      // Exact match first
      const token = formatHistoryYearToken(targetYear);
      for (const exactName of [`world_${token}.geojson`, `world_${token}.json`, `${token}.geojson`]) {
        const fp = path.join(dir, exactName);
        if (fs.existsSync(fp)) {
          const fc = loadGeoFile(fp, { object: objectName });
          if (fc) return { fc, source: "pack:world-history", resolvedPath: fp, resolvedYear: targetYear };
        }
      }
      // Nearest snapshot fallback
      const files = fs.readdirSync(dir).filter((f) => /\.(?:geo)?json$/i.test(f));
      let best = null;
      let bestDist = Infinity;
      for (const f of files) {
        const y = parseHistoryFilenameYear(f);
        if (y === null) continue;
        const d = Math.abs(y - targetYear);
        if (d < bestDist) {
          bestDist = d;
          best = { fp: path.join(dir, f), year: y };
        }
      }
      if (best) {
        const fc = loadGeoFile(best.fp, { object: objectName });
        if (fc) return { fc, source: "pack:world-history", resolvedPath: best.fp, resolvedYear: best.year };
      }
    }
    return null;
  }

  if (mapKey === "china-history") {
    const dynasty = String(spec.dynasty || spec.year || "tang").toLowerCase().trim();
    for (const root of roots) {
      const dir = path.join(root, "china-history");
      if (!fs.existsSync(dir)) continue;
      for (const name of [`${dynasty}.geojson`, `${dynasty}.json`, `china_${dynasty}.geojson`]) {
        const fp = path.join(dir, name);
        if (fs.existsSync(fp)) {
          const fc = loadGeoFile(fp, { object: objectName });
          if (fc) return { fc, source: "pack:china-history", resolvedPath: fp, resolvedYear: dynasty };
        }
      }
    }
    return null;
  }

  if (mapKey === "china-atlas" || mapKey === "china") {
    for (const root of roots) {
      for (const rel of [path.join("china-atlas", "china.geojson"), path.join("china-atlas", "china.json"), "china.geojson"]) {
        const fp = path.join(root, rel);
        if (fs.existsSync(fp)) {
          const fc = loadGeoFile(fp, { object: objectName });
          if (fc) return { fc, source: "pack:china-atlas", resolvedPath: fp, resolvedYear: null };
        }
      }
    }
    return null;
  }

  if (mapKey === "world-atlas" || mapKey === "world-atlas-50m" || mapKey === "world-atlas-110m" || mapKey === "world") {
    const prefer50 = mapKey === "world-atlas-50m" || spec.detail === "50m";
    const order = prefer50
      ? ["world-atlas-50m", "world-atlas-110m"]
      : ["world-atlas-110m", "world-atlas-50m"];
    for (const pid of order) {
      const reg = MAP_PACK_REGISTRY[pid];
      for (const root of roots) {
        for (const fp of [path.join(root, pid, reg.filename), path.join(root, reg.filename)]) {
          if (fs.existsSync(fp)) {
            const fc = loadGeoFile(fp, { object: objectName || reg.object });
            if (fc) return { fc, source: `pack:${pid}`, resolvedPath: fp, resolvedYear: null };
          }
        }
      }
    }
    return null;
  }

  return null;
}

/**
 * List registered optional map packs and whether they are installed locally.
 */
export function listMapPacks(opts = {}) {
  const roots = candidateRoots(opts);
  const packsDir = roots[0];
  return Object.values(MAP_PACK_REGISTRY).map((reg) => {
    let installed = false;
    let files = [];
    for (const root of roots) {
      const dir = path.join(root, reg.id);
      if (fs.existsSync(dir)) {
        const found = fs.readdirSync(dir).filter((f) => /\.(?:geo)?json$/i.test(f));
        if (found.length > 0) {
          installed = true;
          files = found;
          break;
        }
      } else if (reg.filename && fs.existsSync(path.join(root, reg.filename))) {
        installed = true;
        files = [reg.filename];
        break;
      }
    }
    return {
      id: reg.id,
      label: reg.label,
      format: reg.format,
      installed,
      fileCount: files.length,
      sampleFiles: files.slice(0, 6),
      targetDir: path.join(packsDir, reg.id),
      license: reg.license,
      downloadable: Boolean(reg.url || reg.urlTemplate),
    };
  });
}

/**
 * Download an optional downloadable map pack into `packsDir/<packId>/` via Node `fetch`.
 */
export async function installMapPack(packId, opts = {}) {
  const reg = MAP_PACK_REGISTRY[packId];
  if (!reg) {
    throw new Error(`Unknown map pack '${packId}'. Available: ${Object.keys(MAP_PACK_REGISTRY).join(", ")}`);
  }
  const packsDir = opts.packsDir ? path.resolve(opts.packsDir) : getDefaultMapPacksDir();
  const destDir = path.join(packsDir, reg.id);
  fs.mkdirSync(destDir, { recursive: true });

  if (reg.id === "world-history") {
    const years = Array.isArray(opts.years) && opts.years.length > 0
      ? opts.years
      : [100, 600, 1279, 1500, 1715, 1815, 1914, 1938, 1994];
    const downloaded = [];
    for (const y of years) {
      const token = formatHistoryYearToken(y);
      const url = reg.urlTemplate.replace("{year}", token);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
      const text = await res.text();
      const outFp = path.join(destDir, `world_${token}.geojson`);
      fs.writeFileSync(outFp, text, "utf8");
      downloaded.push(outFp);
    }
    return { id: reg.id, destDir, files: downloaded };
  }

  if (!reg.url) {
    return {
      id: reg.id,
      destDir,
      files: [],
      note: `Pack '${reg.id}' is a local user-provided slot. Drop compliant .geojson files into ${destDir}`,
    };
  }

  const res = await fetch(reg.url);
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${reg.url}`);
  const text = await res.text();
  const outFp = path.join(destDir, reg.filename);
  fs.writeFileSync(outFp, text, "utf8");
  return { id: reg.id, destDir, files: [outFp] };
}
