import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  MAP_PACK_REGISTRY,
  normalizeToFeatureCollection,
  resolveGeoDataForSpec,
  listMapPacks,
} from "../src/geomap-pack-loader.mjs";
import { renderGeoMapOverlaySvg } from "../src/geomap-vector-renderer.mjs";
import { CINEVEC_ENGINE_VERSION } from "../src/engine-info.ts";

console.log("=== Running v51 Optional GeoJSON/TopoJSON Packs, Historical Maps & d3-geo 3D Globe Invariants ===");

assert.ok(Number.parseFloat(CINEVEC_ENGINE_VERSION) >= 51, `Expected engine >= 51.0.0, got ${CINEVEC_ENGINE_VERSION}`);
assert.ok(MAP_PACK_REGISTRY["world-atlas-110m"] && MAP_PACK_REGISTRY["world-history"] && MAP_PACK_REGISTRY["china-history"], "Registry must expose optional map packs");

// 1. Inline GeoJSON FeatureCollection rendered via d3-geo naturalEarth1
const sampleGeoJson = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "CHN",
      properties: { NAME: "China", ISO_A3: "CHN" },
      geometry: { type: "Polygon", coordinates: [[[75, 40], [88, 48], [118, 49], [134, 48], [122, 31], [118, 24], [100, 22], [80, 31], [75, 40]]] },
    },
    {
      type: "Feature",
      id: "FRA",
      properties: { NAME: "France", ISO_A3: "FRA" },
      geometry: { type: "Polygon", coordinates: [[[-4, 48], [2, 51], [8, 49], [6, 43], [-2, 43], [-4, 48]]] },
    },
  ],
};
const inlineSvg = renderGeoMapOverlaySvg(
  { geojson: sampleGeoJson, projection: "naturalEarth1", highlights: [{ id: "CHN", color: "#38bdf8" }], routes: [{ from: "shanghai", to: "paris", label: "航线" }], pins: [{ pos: "beijing" }] },
  1.2,
  3.0,
  "ig1"
);
assert.ok(inlineSvg.includes('data-geo-source="inline"') && inlineSvg.includes('data-geo-projection="naturalearth1"'), "Inline GeoJSON must render via d3-geo naturalEarth1");
assert.ok(inlineSvg.includes('data-geo-region="CHN"') && inlineSvg.includes('data-geo-flight="1"'), "GeoJSON feature IDs and geodesic routes must render");
assert.ok(!/feGaussianBlur|<image\b|\bNaN\b/i.test(inlineSvg), "GeoJSON render must be pure vector & blur/NaN-free");

// 2. Inline TopoJSON conversion via topojson-client
const sampleTopoJson = {
  type: "Topology",
  objects: {
    countries: {
      type: "GeometryCollection",
      geometries: [
        { type: "Polygon", id: "TST", properties: { name: "Testland" }, arcs: [[0]] },
      ],
    },
  },
  arcs: [[[10, 10], [25, 10], [25, 25], [10, 25], [10, 10]]],
};
const topoFc = normalizeToFeatureCollection(sampleTopoJson, "countries");
assert.equal(topoFc.type, "FeatureCollection");
assert.equal(topoFc.features.length, 1);
const topoSvg = renderGeoMapOverlaySvg({ topojson: sampleTopoJson, projection: "mercator", highlights: [{ id: "TST" }] }, 1.0, 3.0, "tp1");
assert.ok(topoSvg.includes('data-geo-region="TST"') && topoSvg.includes('data-geo-projection="mercator"'), "TopoJSON must convert and render cleanly");

// 3. 3D Orthographic Globe + fly_to spherical rotation
const globe1 = renderGeoMapOverlaySvg(
  { geojson: sampleGeoJson, projection: "orthographic", fly_to: { from: { lon: 10, lat: 46, zoom: 1.0 }, to: { lon: 116, lat: 36, zoom: 1.3 } }, pins: [{ pos: "beijing" }] },
  0.2,
  3.0,
  "gl1"
);
const globe2 = renderGeoMapOverlaySvg(
  { geojson: sampleGeoJson, projection: "orthographic", fly_to: { from: { lon: 10, lat: 46, zoom: 1.0 }, to: { lon: 116, lat: 36, zoom: 1.3 } }, pins: [{ pos: "beijing" }] },
  2.4,
  3.0,
  "gl1"
);
assert.ok(globe1.includes('data-geo-projection="orthographic"') && globe1.includes('data-geo-sphere="1"'), "Orthographic mode must render 3D globe sphere");
assert.notEqual(globe1, globe2, "3D globe fly_to must rotate smoothly across frames");

// 4. Optional decoupled add-on pack directory (historical nearest-year resolution + China dynasty slot)
const tmpPacks = fs.mkdtempSync(path.join(os.tmpdir(), "cinevec-v51-packs-"));
try {
  const whDir = path.join(tmpPacks, "world-history");
  const chDir = path.join(tmpPacks, "china-history");
  fs.mkdirSync(whDir, { recursive: true });
  fs.mkdirSync(chDir, { recursive: true });
  fs.writeFileSync(path.join(whDir, "world_1279.geojson"), JSON.stringify(sampleGeoJson), "utf8");
  fs.writeFileSync(path.join(chDir, "tang.geojson"), JSON.stringify(sampleGeoJson), "utf8");

  const resolvedNear = resolveGeoDataForSpec({ map: "historical", year: 1290 }, { packsDir: tmpPacks });
  assert.ok(resolvedNear && resolvedNear.source === "pack:world-history" && resolvedNear.resolvedYear === 1279, "Must resolve nearest historical year snapshot from external pack");

  const histSvg = renderGeoMapOverlaySvg({ map: "world-history", year: 1290, title: "1279 欧亚大陆" }, 1.0, 3.0, "h1", { packsDir: tmpPacks });
  assert.ok(histSvg.includes('data-geo-source="pack:world-history"') && histSvg.includes("1279 CE"), "Historical map must render external pack and year badge");

  const tangResolved = resolveGeoDataForSpec({ map: "china-history", dynasty: "tang" }, { packsDir: tmpPacks });
  assert.ok(tangResolved && tangResolved.source === "pack:china-history", "China dynasty slot must load from external pack");

  const packsList = listMapPacks({ packsDir: tmpPacks });
  assert.equal(packsList.find((p) => p.id === "world-history").installed, true);
  assert.equal(packsList.find((p) => p.id === "china-history").installed, true);
  assert.equal(packsList.find((p) => p.id === "world-atlas-50m").installed, false);
} finally {
  fs.rmSync(tmpPacks, { recursive: true, force: true });
}

// 5. Graceful fallback when optional pack is NOT installed
const fallbackSvg = renderGeoMapOverlaySvg({ map: "world-history", year: 1500 }, 1.0, 3.0, "fb1", { packsDir: path.join(os.tmpdir(), "nonexistent-map-packs-xyz") });
assert.ok(fallbackSvg.includes('data-geo-source="builtin_schematic"'), "Missing optional pack must fall back cleanly to built-in schematic");

console.log("ALL v51 Optional GeoJSON/TopoJSON Packs, Historical Maps & d3-geo 3D Globe Invariants PASSED!");
