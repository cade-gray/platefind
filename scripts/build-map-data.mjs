// Regenerates src/data/usMap.ts, canadaMap.ts, mexicoMap.ts, northAmericaMap.ts
// and geo.ts from the bundled boundary files, all public domain: the US Census
// state topology (us-atlas states-10m), Natural Earth's 1:50m provinces filtered
// to Canada, and Natural Earth's 1:10m states filtered to Mexico (1:50m has no
// Mexican states).
// Only needs running if the boundaries or the simplification thresholds change:
//
//   npm run build:map
//
// Emits:
//   src/data/usMap.ts      – Albers USA SVG paths for the US board
//   src/data/canadaMap.ts  – Lambert conformal conic SVG paths for the Canada board
//   src/data/mexicoMap.ts  – Lambert conformal conic SVG paths for the Mexico board
//   src/data/northAmericaMap.ts – all three countries on one board, Hawaii inset
//   src/data/geo.ts        – coarse lat/lon rings + neighbour lists for "Nearby"
import fs from "node:fs";
import { geoAlbersUsa, geoArea, geoConicConformal, geoConicEqualArea, geoPath } from "d3-geo";
import { feature, neighbors } from "topojson-client";
import { topology } from "topojson-server";
import { presimplify, simplify, filter, filterAttachedWeight, filterWeight, planarRingArea } from "topojson-simplify";

const FIPS = {
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT",
  "10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL",
  "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD",
  "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE",
  "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND",
  "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD",
  "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV",
  "55": "WI", "56": "WY"
};
const OUT = new URL("../src/data/", import.meta.url).pathname;
const raw = () => JSON.parse(fs.readFileSync(new URL("./states-10m.json", import.meta.url), "utf8"));
const round = (d, p = 10) => d.replace(/-?\d+\.?\d*/g, (n) => String(Math.round(Number(n) * p) / p));
const dropDegenerate = (d) =>
  d.split("Z").filter(Boolean)
    .filter((r) => new Set(r.match(/-?\d+\.?\d*,-?\d+\.?\d*/g) || []).size >= 3)
    .join("Z") + "Z";

function simplified(weight, ring) {
  let t = presimplify(raw());
  t = simplify(t, weight);
  return filter(t, filterAttachedWeight(t, ring, filterWeight));
}

// Guard against GeoJSON whose outer rings wind counter-clockwise (RFC 7946):
// d3-geo reads those as "everything except this province", so flip any polygon
// whose spherical area comes out larger than a hemisphere.
function rewound(fc) {
  const fix = (polygon) => (geoArea({ type: "Polygon", coordinates: polygon }) > 2 * Math.PI
    ? polygon.map((ring) => [...ring].reverse()) : polygon);
  return {
    ...fc,
    features: fc.features.map((f) => ({
      ...f,
      geometry: f.geometry.type === "Polygon"
        ? { type: "Polygon", coordinates: fix(f.geometry.coordinates) }
        : { type: "MultiPolygon", coordinates: f.geometry.coordinates.map(fix) },
    })),
  };
}
const loadFC = (name) => rewound(JSON.parse(fs.readFileSync(new URL(`./${name}`, import.meta.url), "utf8")));
const canada = () => loadFC("canada-provinces-50m.json");
const mexico = () => loadFC("mexico-states-10m.json");

// Simplify at the topology level, as for the states, so neighbours shed the
// same points and no seams open. `ring` drops islands below that weight -- the
// Arctic archipelago alone is thousands of them. Features end up under
// `objects.provinces` whichever country they came from.
function canadaSimplified(weight, ring) {
  return fcSimplified(canada(), weight, ring);
}
function mexicoSimplified(weight, ring) {
  return fcSimplified(mexico(), weight, ring);
}
function fcSimplified(fc, weight, ring) {
  let t = presimplify(topology({ provinces: fc }));
  t = simplify(t, weight);
  // Natural Earth's rings wind the opposite way to us-atlas, which makes the
  // stock signed-area weight negative and silently drops every island; weigh
  // by absolute area instead.
  return filter(t, filterAttachedWeight(t, ring, (r) => Math.abs(planarRingArea(r))));
}

/* ---------- 1. the board: Albers USA, 1000 x 560 ---------- */
{
  const topo = simplified(0.005, 0.06);
  const feats = feature(topo, topo.objects.states).features.filter((f) => FIPS[f.id]);
  const projection = geoAlbersUsa().fitExtent([[8, 8], [848, 552]], { type: "FeatureCollection", features: feats });
  const path = geoPath(projection);
  const paths = {};
  for (const f of feats) paths[FIPS[f.id]] = dropDegenerate(round(path(f)));

  // Alaska borders nothing, so it can be simplified far harder without seams
  const akTopo = simplified(0.06, 1.5);
  const ak = feature(akTopo, akTopo.objects.states).features.find((f) => f.id === "02");
  paths.AK = dropDegenerate(round(geoPath(projection)(ak)));

  const entries = Object.keys(paths).sort().map((k) => `  ${k}: ${JSON.stringify(paths[k])}`).join(",\n");
  fs.writeFileSync(OUT + "usMap.ts",
`// GENERATED by scripts/build-map-data.mjs — do not edit by hand.
// US Census state boundaries (us-atlas / TIGER), topology-simplified so shared
// borders stay stitched, then projected with d3-geo's Albers USA so Alaska and
// Hawaii sit in their conventional insets.
export const MAP_VIEWBOX = { width: 1000, height: 560 } as const;

export const STATE_PATHS: Record<string, string> = {
${entries}
};
`);
  console.log("usMap.ts", (fs.statSync(OUT + "usMap.ts").size / 1024).toFixed(1), "KB");
}

/* ---------- 1b. the Canada board: Lambert conformal conic, 1000 wide ---------- */
{
  const topo = canadaSimplified(0.01, 0.12);
  const feats = feature(topo, topo.objects.provinces).features;
  // Statistics Canada's national projection: standard parallels 49 and 77
  const projection = geoConicConformal().parallels([49, 77]).rotate([91.87, -63.39])
    .fitWidth(984, { type: "FeatureCollection", features: feats });
  const path = geoPath(projection);
  const [[, y0], [, y1]] = path.bounds({ type: "FeatureCollection", features: feats });
  projection.translate([projection.translate()[0] + 8, projection.translate()[1] - y0 + 8]);
  const height = Math.ceil(y1 - y0 + 16);
  const paths = {};
  for (const f of feats) paths[f.id] = dropDegenerate(round(path(f)));
  const pe = projection([-63.3, 46.4]).map((n) => Math.round(n * 10) / 10);

  const entries = Object.keys(paths).sort().map((k) => `  ${k}: ${JSON.stringify(paths[k])}`).join(",\n");
  fs.writeFileSync(OUT + "canadaMap.ts",
`// GENERATED by scripts/build-map-data.mjs — do not edit by hand.
// Natural Earth 1:50m provinces and territories, topology-simplified so shared
// borders stay stitched, then projected Lambert conformal conic (standard
// parallels 49° and 77°), the projection Statistics Canada uses for national maps.
export const CANADA_VIEWBOX = { width: 1000, height: ${height} } as const;

/** Where Prince Edward Island sits, for the callout tag that makes it tappable. */
export const PEI_ANCHOR: [number, number] = [${pe[0]}, ${pe[1]}];

export const PROVINCE_PATHS: Record<string, string> = {
${entries}
};
`);
  console.log("canadaMap.ts", (fs.statSync(OUT + "canadaMap.ts").size / 1024).toFixed(1), "KB, height", height);
}

/* ---------- 1b'. the Mexico board: Lambert conformal conic, 1000 wide ---------- */
{
  const topo = mexicoSimplified(0.0015, 0.004);
  const feats = feature(topo, topo.objects.provinces).features;
  // INEGI's national projection: standard parallels 17.5 and 29.5, centred on 102°W
  const projection = geoConicConformal().parallels([17.5, 29.5]).rotate([102, 0])
    .fitWidth(984, { type: "FeatureCollection", features: feats });
  const path = geoPath(projection);
  const [[, y0], [, y1]] = path.bounds({ type: "FeatureCollection", features: feats });
  projection.translate([projection.translate()[0] + 8, projection.translate()[1] - y0 + 8]);
  const height = Math.ceil(y1 - y0 + 16);
  const paths = {};
  for (const f of feats) paths[f.id] = dropDegenerate(round(path(f)));
  // The central states are too small to tap on a phone; tag them like the
  // small US states. Anchors are their projected centroids.
  const SMALL = ["CMX", "TLA", "MOR", "AGU", "QUE", "COL"];
  const anchors = Object.fromEntries(SMALL.map((code) => [code,
    path.centroid(feats.find((f) => f.id === code)).map((n) => Math.round(n * 10) / 10)]));

  const entries = Object.keys(paths).sort().map((k) => `  ${k}: ${JSON.stringify(paths[k])}`).join(",\n");
  fs.writeFileSync(OUT + "mexicoMap.ts",
`// GENERATED by scripts/build-map-data.mjs — do not edit by hand.
// Natural Earth 1:10m states, topology-simplified so shared borders stay
// stitched, then projected Lambert conformal conic (standard parallels 17.5° and
// 29.5°), INEGI's projection for national maps of Mexico.
export const MEXICO_VIEWBOX = { width: 1000, height: ${height} } as const;

/** Projected centroids of the states too small to tap, for their callout tags. */
export const MEXICO_SMALL_ANCHORS: Record<string, [number, number]> = ${JSON.stringify(anchors)};

export const MEXICO_PATHS: Record<string, string> = {
${entries}
};
`);
  console.log("mexicoMap.ts", (fs.statSync(OUT + "mexicoMap.ts").size / 1024).toFixed(1), "KB, height", height);
}

/* ---------- 1c. the combined board: all three countries, Hawaii inset ---------- */
{
  // Coarser than the single-country boards: everything is smaller here, and
  // the file ships in the same bundle as the other two.
  const usTopo = simplified(0.02, 0.15);
  const us = feature(usTopo, usTopo.objects.states).features
    .filter((f) => FIPS[f.id] && f.id !== "15").map((f) => ({ ...f, code: FIPS[f.id] }));
  const hiTopo = simplified(0.005, 0.01);
  const hi = feature(hiTopo, hiTopo.objects.states).features.find((f) => f.id === "15");
  const caTopo = canadaSimplified(0.04, 0.4);
  const ca = feature(caTopo, caTopo.objects.provinces).features.map((f) => ({ ...f, code: f.id }));
  const mxTopo = mexicoSimplified(0.006, 0.02);
  const mx = feature(mxTopo, mxTopo.objects.provinces).features.map((f) => ({ ...f, code: f.id }));
  const all = { type: "FeatureCollection", features: [...us, ...ca, ...mx] };

  // One conformal conic for the continent, so Alaska sits beside the Yukon
  // where it belongs instead of in the Albers USA inset.
  const projection = geoConicConformal().parallels([33, 62]).rotate([100, 0]).fitWidth(984, all);
  const path = geoPath(projection);
  const [[, y0], [, y1]] = path.bounds(all);
  projection.translate([projection.translate()[0] + 8, projection.translate()[1] - y0 + 8]);
  const height = Math.ceil(y1 - y0 + 16);
  const paths = {};
  for (const f of [...us, ...ca, ...mx]) paths[f.code] = dropDegenerate(round(path(f)));

  // Hawaii is 2,400 miles out in the Pacific: give it a boxed inset in the
  // empty sea at bottom left, at roughly the mainland's scale.
  const inset = { x: 20, y: height - 150, w: 190, h: 120 };
  const hiProjection = geoConicEqualArea().parallels([8, 18]).rotate([157, 0])
    .fitExtent([[inset.x + 10, inset.y + 10], [inset.x + inset.w - 10, inset.y + inset.h - 10]], hi);
  paths.HI = dropDegenerate(round(geoPath(hiProjection)(hi)));

  const entries = Object.keys(paths).sort().map((k) => `  ${k}: ${JSON.stringify(paths[k])}`).join(",\n");
  fs.writeFileSync(OUT + "northAmericaMap.ts",
`// GENERATED by scripts/build-map-data.mjs — do not edit by hand.
// Every state and province on one board: the same Census and Natural Earth
// boundaries as usMap.ts, canadaMap.ts and mexicoMap.ts, simplified harder, projected
// Lambert conformal conic (standard parallels 33° and 62°). Hawaii sits in an
// inset box; Alaska is in its true place beside the Yukon.
export const NORTH_AMERICA_VIEWBOX = { width: 1000, height: ${height} } as const;

export const HAWAII_INSET = ${JSON.stringify(inset)} as const;

export const NORTH_AMERICA_PATHS: Record<string, string> = {
${entries}
};
`);
  console.log("northAmericaMap.ts", (fs.statSync(OUT + "northAmericaMap.ts").size / 1024).toFixed(1), "KB, height", height);
}

/* ---------- 2. nearby: coarse lat/lon rings + adjacency ---------- */
{
  const topo = simplified(0.015, 2.5);
  const all = feature(topo, topo.objects.states).features;
  const geoms = topo.objects.states.geometries;
  const nb = neighbors(geoms);

  const adjacency = {};
  geoms.forEach((g, i) => {
    const code = FIPS[g.id];
    if (!code) return;
    adjacency[code] = nb[i].map((j) => FIPS[geoms[j].id]).filter(Boolean).sort();
  });
  // the topology has no arc between DC and Virginia across the Potomac, and
  // island states share no border at all — both matter for "what's near me"
  const EXTRA = { DC: ["VA", "MD"], VA: ["DC"], MD: ["DC"], HI: [], AK: [] };
  for (const [code, add] of Object.entries(EXTRA)) {
    adjacency[code] = [...new Set([...(adjacency[code] || []), ...add])].sort();
  }

  // Provinces: their own topology, so their shared borders come from it too.
  const caTopo = canadaSimplified(0.08, 6);
  const caGeoms = caTopo.objects.provinces.geometries;
  const caNb = neighbors(caGeoms);
  caGeoms.forEach((g, i) => { adjacency[g.id] = caNb[i].map((j) => caGeoms[j].id).sort(); });
  // Land crossings between the two countries. The topologies are separate, so
  // these have to be listed; lake-only borders (Ontario-Ohio) are left out.
  const BORDER = {
    YT: ["AK"], BC: ["AK", "ID", "MT", "WA"], AB: ["MT"], SK: ["MT", "ND"], MB: ["MN", "ND"],
    ON: ["MI", "MN", "NY"], QC: ["ME", "NH", "NY", "VT"], NB: ["ME"],
  };
  // Mexico, the same way, with the six border states' crossings into the US
  const mxTopo = mexicoSimplified(0.02, 0.3);
  const mxGeoms = mxTopo.objects.provinces.geometries;
  const mxNb = neighbors(mxGeoms);
  mxGeoms.forEach((g, i) => { adjacency[g.id] = mxNb[i].map((j) => mxGeoms[j].id).sort(); });
  // Natural Earth's outlines miss the short Nuevo León-Zacatecas border
  adjacency.NLE = [...new Set([...adjacency.NLE, "ZAC"])].sort();
  adjacency.ZAC = [...new Set([...adjacency.ZAC, "NLE"])].sort();
  Object.assign(BORDER, {
    BCN: ["AZ", "CA"], SON: ["AZ", "NM"], CHH: ["NM", "TX"], COA: ["TX"], NLE: ["TX"], TAM: ["TX"],
  });

  for (const [province, states] of Object.entries(BORDER)) {
    adjacency[province] = [...new Set([...adjacency[province], ...states])].sort();
    for (const st of states) adjacency[st] = [...new Set([...(adjacency[st] || []), province])].sort();
  }

  // D.C. is small enough that the shared simplification erodes it away
  // entirely — take its outline from the raw topology instead.
  const fineDC = feature(raw(), raw().objects.states).features.find((f) => f.id === "11");

  const caFeats = feature(caTopo, caTopo.objects.provinces).features;
  const mxFeats = feature(mxTopo, mxTopo.objects.provinces).features;
  const rings = {};
  for (const f of [...all, fineDC, ...caFeats, ...mxFeats]) {
    const code = FIPS[f.id] ?? f.id;
    if (!code) continue;
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const out = [];
    for (const poly of polys) {
      const outer = poly[0].map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
      if (outer.length >= 4) out.push(outer.flat());
    }
    rings[code] = out;
  }

  const ringEntries = Object.keys(rings).sort()
    .map((k) => `  ${k}: [${rings[k].map((r) => `[${r.join(",")}]`).join(",")}]`).join(",\n");
  const adjEntries = Object.keys(adjacency).sort()
    .map((k) => `  ${k}: [${adjacency[k].map((c) => `"${c}"`).join(", ")}]`).join(",\n");

  fs.writeFileSync(OUT + "geo.ts",
`// GENERATED by scripts/build-map-data.mjs — do not edit by hand.
// Coarse lon/lat outlines (flat [lon, lat, lon, lat, ...] per ring) and the
// shared-border adjacency list for every state and province, derived from the
// same boundaries as usMap.ts and canadaMap.ts, plus the land crossings between
// the two countries. Deliberately low resolution: this only has to answer
// "which state or province am I in, and what borders it", with no network.
export const STATE_RINGS: Record<string, number[][]> = {
${ringEntries}
};

export const STATE_NEIGHBORS: Record<string, string[]> = {
${adjEntries}
};
`);
  console.log("geo.ts", (fs.statSync(OUT + "geo.ts").size / 1024).toFixed(1), "KB");
  console.log("sample adjacency — CO:", adjacency.CO.join(","), "| ME:", adjacency.ME.join(","),
    "| ON:", adjacency.ON.join(","), "| NU:", adjacency.NU.join(","),
    "| TX:", adjacency.TX.join(","), "| CMX:", adjacency.CMX.join(","));
}
