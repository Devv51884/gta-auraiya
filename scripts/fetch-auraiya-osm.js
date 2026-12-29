#!/usr/bin/env node
/**
 * Fetches real-world Auraiya (UP 79) road, bridge, waterway & landmark geometry
 * from OpenStreetMap (Overpass API), projects GPS (lat, lon) -> metric (x, z)
 * centered at Subhash Chowk (0, 0, 0), simplifies polylines with Douglas-Peucker,
 * and saves lightweight JSON to public/data/auraiya_map.json.
 *
 * Run: node scripts/fetch-auraiya-osm.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '..', 'public', 'data', 'auraiya_map.json');

// Real-world Auraiya center (Subhash Chowk, UP 79)
const ORIGIN_LAT = 26.4631;
const ORIGIN_LON = 79.5112;
const M_PER_DEG_LAT = 111320;
const M_PER_DEG_LON = 111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

// Bounding box covering Auraiya city, NH-19 flyovers, Nehar, Schools & Yamuna River
const BBOX = {
  south: 26.425,
  west: 79.475,
  north: 26.495,
  east: 79.555,
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

function project(lat, lon) {
  const x = +((lon - ORIGIN_LON) * M_PER_DEG_LON).toFixed(1);
  // North = -Z, South = +Z in Three.js world space
  const z = +(-(lat - ORIGIN_LAT) * M_PER_DEG_LAT).toFixed(1);
  return [x, z];
}

// Douglas-Peucker polyline simplification in metric (x, z) space
function perpDist(p, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
}

function simplifyDP(pts, eps = 3.5) {
  if (pts.length <= 2) return pts;
  let maxD = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps) {
    const left = simplifyDP(pts.slice(0, idx + 1), eps);
    const right = simplifyDP(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[pts.length - 1]];
}

function widthForHighway(hw) {
  if (hw === 'motorway' || hw === 'trunk') return 26;
  if (hw === 'primary') return 20;
  if (hw === 'secondary') return 14;
  if (hw === 'tertiary') return 11;
  if (hw === 'unclassified' || hw === 'service') return 7.5;
  return 5.5; // residential / living_street / narrow gali
}

function buildQuery() {
  const bb = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  return `
[out:json][timeout:25];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](${bb});
  way["waterway"~"^(river|canal|stream)$"](${bb});
  node["name"]["place"](${bb});
  node["name"]["amenity"~"^(courthouse|police|bus_station|school|marketplace|fuel|place_of_worship)$"](${bb});
  way["name"]["landuse"~"^(retail|commercial|recreation_ground)$"](${bb});
);
out body;
>;
out skel qt;
`.trim();
}

async function fetchFromOverpass() {
  const query = buildQuery();
  for (const url of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
    try {
      console.log(`Querying ${url} ...`);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'GTA-Auraiya-UP79-MapSync/1.0',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        console.warn(`  HTTP ${res.status} from ${url}`);
        continue;
      }
      const data = await res.json();
      if (data?.elements?.length) {
        console.log(`  Received ${data.elements.length} OSM elements.`);
        return { data, source: url };
      }
    } catch (err) {
      clearTimeout(timer);
      console.warn(`  Failed (${url}): ${err.message}`);
    }
  }
  return null;
}

function processOSM(raw) {
  const nodes = new Map();
  for (const el of raw.elements) {
    if (el.type === 'node') nodes.set(el.id, el);
  }

  const roads = [];
  const bridges = [];
  const waterways = [];
  const landmarks = [];

  for (const el of raw.elements) {
    const tags = el.tags || {};

    if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
      const pts = [];
      for (const nid of el.nodes) {
        const n = nodes.get(nid);
        if (n) pts.push(project(n.lat, n.lon));
      }
      if (pts.length < 2) continue;

      if (tags.highway) {
        const simple = simplifyDP(pts, tags.highway === 'residential' ? 4.0 : 2.5);
        if (simple.length < 2) continue;
        const w = widthForHighway(tags.highway);
        const item = {
          id: `w_${el.id}`,
          hw: tags.highway,
          name: tags.name || tags['name:en'] || '',
          hi: tags['name:hi'] || '',
          width: w,
          bridge: tags.bridge === 'yes' || tags.bridge === 'viaduct',
          pts: simple,
        };
        roads.push(item);
        if (item.bridge) bridges.push(item);
      } else if (tags.waterway) {
        const simple = simplifyDP(pts, 4.5);
        waterways.push({
          id: `wt_${el.id}`,
          type: tags.waterway,
          name: tags.name || tags['name:en'] || '',
          width: tags.waterway === 'river' ? 76 : tags.waterway === 'canal' ? 22 : 10,
          pts: simple,
        });
      } else if (tags.landuse && tags.name) {
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        landmarks.push({ id: `lu_${el.id}`, name: tags.name, type: tags.landuse, x: +cx.toFixed(1), z: +cz.toFixed(1) });
      }
    }

    if (el.type === 'node' && tags.name) {
      if (tags.place || tags.amenity) {
        const [x, z] = project(el.lat, el.lon);
        landmarks.push({
          id: `n_${el.id}`,
          name: tags.name,
          hi: tags['name:hi'] || '',
          type: tags.amenity || tags.place,
          x,
          z,
        });
      }
    }
  }

  // Cap residential ways to keep mobile JSON fast & clean
  const majorRoads = roads.filter((r) => r.hw !== 'residential');
  const minorRoads = roads.filter((r) => r.hw === 'residential').slice(0, 140);

  return {
    meta: {
      source: 'openstreetmap-overpass',
      fetchedAt: new Date().toISOString(),
      origin: { name: 'Subhash Chowk, Auraiya (UP 79)', lat: ORIGIN_LAT, lon: ORIGIN_LON },
      bbox: BBOX,
      counts: {
        roads: majorRoads.length + minorRoads.length,
        bridges: bridges.length,
        waterways: waterways.length,
        landmarks: landmarks.length,
      },
    },
    roads: [...majorRoads, ...minorRoads],
    bridges,
    waterways,
    landmarks,
  };
}

function buildFallbackMap() {
  return {
    meta: {
      source: 'auraiya-curated-fallback',
      fetchedAt: new Date().toISOString(),
      origin: { name: 'Subhash Chowk, Auraiya (UP 79)', lat: ORIGIN_LAT, lon: ORIGIN_LON },
      bbox: BBOX,
      note: 'Fallback real-scale Auraiya road graph (Overpass API unreachable at script run time).',
    },
    roads: [
      { id: 'nh19_main', hw: 'trunk', name: 'NH-19 Highway', hi: 'एनएच-19', width: 26, bridge: false, pts: [[-900, -240], [-230, -240], [20, -240], [260, -240], [900, -240]] },
      { id: 'sanjay_numaish_jamal', hw: 'secondary', name: 'Sanjay Gate - Numaish Maidan - Jamalsahay Rd', hi: 'संजय गेट - नुमाइश - जमालशाह', width: 15, bridge: false, pts: [[0, 0], [96, 0], [260, 0], [348, 150], [348, 305], [460, 305]] },
      { id: 'ladies_homeganj', hw: 'secondary', name: 'Ladies Market - Homeganj Rd', hi: 'लेडीज मार्केट - होमगंज', width: 12, bridge: false, pts: [[96, 0], [96, -54], [20, -88], [-115, -88]] },
      { id: 'homeganj_tehsil', hw: 'tertiary', name: 'Homeganj - Tehsil Branch', hi: 'तहसील मार्ग', width: 11, bridge: false, pts: [[-115, -88], [-185, -88], [-185, -155]] },
      { id: 'jalaun_corridor', hw: 'primary', name: 'Jalaun Chauraha Road', hi: 'जालौन रोड', width: 18, bridge: false, pts: [[-230, -420], [-230, -240], [-230, 0], [-230, 195], [-230, 345], [-230, 520]] },
      { id: 'khanpur_corridor', hw: 'primary', name: 'Khanpur - Subhash Chowk - JC Chauraha Rd', hi: 'खानपुर - सुभाष चौक - जे.सी. चौराहा', width: 18, bridge: false, pts: [[20, -460], [20, -240], [0, 0], [0, 195], [0, 480]] },
      { id: 'dayalpur_corridor', hw: 'secondary', name: 'Dayalpur Road', hi: 'दयालपुर रोड', width: 15, bridge: false, pts: [[260, -420], [260, -240], [260, 0], [260, 195], [260, 375]] },
      { id: 'tilak_nagar_ring', hw: 'tertiary', name: 'Tilak Nagar - JC East Link', hi: 'तिलक नगर लिंक', width: 12, bridge: false, pts: [[0, 195], [108, 195], [108, 72], [96, 0]] },
    ],
    bridges: [
      { id: 'br_khanpur', hw: 'trunk', name: 'Khanpur Chauraha Overbridge', hi: 'खानपुर ओवरब्रिज', width: 22, length: 1000, deckY: 6.8, rampLen: 140, pts: [[-480, -240], [520, -240]] },
      { id: 'br_jalaun', hw: 'trunk', name: 'Jalaun Chauraha Overbridge', hi: 'जालौन चौराहा ओवरब्रिज', width: 22, length: 700, deckY: 6.8, rampLen: 120, pts: [[-580, -240], [120, -240]] },
      { id: 'br_dayalpur', hw: 'trunk', name: 'Dayalpur Overbridge', hi: 'दयालपुर ओवरब्रिज', width: 22, length: 500, deckY: 6.4, rampLen: 100, pts: [[10, -240], [510, -240]] },
      { id: 'br_yamuna', hw: 'primary', name: 'Yamuna Bridge', hi: 'यमुना पुल', width: 18, length: 420, deckY: 5.5, rampLen: 60, pts: [[-230, 355], [-230, 560]] },
    ],
    waterways: [
      { id: 'wt_nehar', type: 'canal', name: 'Nehar (Etawah Branch Canal)', width: 24, pts: [[-900, -342], [900, -342]] },
      { id: 'wt_yamuna', type: 'river', name: 'Yamuna River', width: 84, pts: [[-900, 416], [0, 422], [900, 416]] },
    ],
    landmarks: [
      { id: 'lm_subhash', name: 'Subhash Chowk', hi: 'सुभाष चौक', type: 'chowk', x: 0, z: 0 },
      { id: 'lm_sanjay', name: 'Sanjay Gate', hi: 'संजय गेट', type: 'gate', x: 96, z: 0 },
      { id: 'lm_ladies', name: 'Ladies Market', hi: 'लेडीज मार्केट', type: 'marketplace', x: 96, z: -54 },
      { id: 'lm_numaish', name: 'Numaish Maidan', hi: 'नुमाइश मैदान', type: 'recreation_ground', x: 348, z: 305 },
      { id: 'lm_jamalsahay', name: 'Jamalsahay', hi: 'जमालशाह', type: 'place', x: 445, z: 305 },
      { id: 'lm_homeganj', name: 'Homeganj', hi: 'होमगंज', type: 'place', x: -115, z: -88 },
      { id: 'lm_tehsil', name: 'Tehsil Auraiya', hi: 'तहसील औरैया', type: 'courthouse', x: -185, z: -155 },
      { id: 'lm_tilak', name: 'Tilak Nagar', hi: 'तिलक नगर', type: 'place', x: 108, z: 72 },
      { id: 'lm_jc', name: 'JC Chauraha', hi: 'जे.सी. चौराहा', type: 'chowk', x: 0, z: 195 },
      { id: 'lm_jalaun', name: 'Jalaun Chauraha', hi: 'जालौन चौराहा', type: 'flyover', x: -230, z: -240 },
      { id: 'lm_khanpur', name: 'Khanpur Chauraha', hi: 'खानपुर चौराहा', type: 'flyover', x: 20, z: -240 },
      { id: 'lm_dayalpur', name: 'Dayalpur Chauraha', hi: 'दयालपुर चौराहा', type: 'flyover', x: 260, z: -240 },
    ],
  };
}

async function main() {
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const fetched = await fetchFromOverpass();
  const payload = fetched ? processOSM(fetched.data) : buildFallbackMap();
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`Saved ${OUT_PATH} (${kb} KB) [source: ${payload.meta.source}]`);
}

main().catch((err) => {
  console.error('OSM fetch script failed:', err);
  process.exit(1);
});
