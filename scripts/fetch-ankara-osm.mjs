#!/usr/bin/env node
/**
 * Real OpenStreetMap Data Fetcher & Offline Preprocessor for "Ankara Mesaisi"
 *
 * Queries real OpenStreetMap roads, parks, water bodies, and building footprints
 * for Ankara, Türkiye during development, simplifies geometry, builds a connected
 * routable road graph, assigns real districts & landmarks, and bundles a compact
 * offline JSON asset at src/data/ankaraOsmMap.json.
 *
 * Data © OpenStreetMap contributors (ODbL - https://www.openstreetmap.org/copyright).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../src/data/ankaraOsmMap.json');
const CACHE_DIR = path.resolve(__dirname, '../.osm-cache');

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

// ==================== REAL ANKARA GEOGRAPHIC PROJECTION ====================
// Origin (0, 0) = 15 Temmuz Kızılay Milli İrade Meydanı
const ORIGIN_LAT = 39.92077;
const ORIGIN_LON = 32.85411;
const METERS_PER_DEG_LAT = 111132.0;
const METERS_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

// Conformal linear scale inside Central Ankara (r <= 5000m) -> 0.30 world units/meter
// Smooth monotone radial compression beyond 5000m so outer districts (Batıkent,
// Çayyolu, Eryaman, Ümitköy, Esenboğa) stay genuinely reachable while preserving
// exact real compass bearings, intersections, and topology!
const CORE_RADIUS_M = 5000;
const CORE_SCALE = 0.30;
const OUTER_LOG_SCALE = 880;
const OUTER_LOG_DIV = 4600;

function latLonToWorld(lat, lon) {
  const eastM = (lon - ORIGIN_LON) * METERS_PER_DEG_LON;
  const northM = (lat - ORIGIN_LAT) * METERS_PER_DEG_LAT;
  const rM = Math.hypot(eastM, northM);
  if (rM <= 0.001) return { x: 0, z: 0 };

  let rW;
  if (rM <= CORE_RADIUS_M) {
    rW = rM * CORE_SCALE;
  } else {
    rW = CORE_RADIUS_M * CORE_SCALE + OUTER_LOG_SCALE * Math.log(1 + (rM - CORE_RADIUS_M) / OUTER_LOG_DIV);
  }
  const factor = rW / rM;
  // +X = East, -Z = North (standard Three.js top-down compass!)
  return {
    x: Number((eastM * factor).toFixed(1)),
    z: Number((-northM * factor).toFixed(1)),
  };
}

// ==================== REAL GPS ANCHORS FOR DISTRICTS & LANDMARKS ====================
const DISTRICTS_GPS = [
  { id: 'kizilay', name: 'Kızılay', shortName: 'Kızılay', lat: 39.92077, lon: 32.85411, radiusM: 820 },
  { id: 'guvenpark', name: 'Güvenpark', shortName: 'Güvenpark', lat: 39.91820, lon: 32.85295, radiusM: 420 },
  { id: 'sihhiye', name: 'Sıhhiye', shortName: 'Sıhhiye', lat: 39.92885, lon: 32.85485, radiusM: 720 },
  { id: 'ulus', name: 'Ulus', shortName: 'Ulus', lat: 39.94195, lon: 32.85455, radiusM: 1150 },
  { id: 'gar', name: 'Ankara Garı', shortName: 'Gar', lat: 39.93618, lon: 32.84320, radiusM: 680 },
  { id: 'anitkabir', name: 'Anıtkabir', shortName: 'Anıtkabir', lat: 39.92505, lon: 32.83694, radiusM: 760 },
  { id: 'kocatepe', name: 'Kocatepe', shortName: 'Kocatepe', lat: 39.91685, lon: 32.86085, radiusM: 760 },
  { id: 'bahcelievler', name: 'Bahçelievler', shortName: 'Bahçeli', lat: 39.92115, lon: 32.82160, radiusM: 1200 },
  { id: 'tunali', name: 'Tunalı Hilmi', shortName: 'Tunalı', lat: 39.90395, lon: 32.86035, radiusM: 920 },
  { id: 'cankaya', name: 'Çankaya', shortName: 'Çankaya', lat: 39.89350, lon: 32.86420, radiusM: 1400 },
  { id: 'atakule', name: 'Atakule', shortName: 'Atakule', lat: 39.88612, lon: 32.85622, radiusM: 700 },
  { id: 'dikmen', name: 'Dikmen', shortName: 'Dikmen', lat: 39.88420, lon: 32.83680, radiusM: 2100 },
  { id: 'asti', name: 'AŞTİ', shortName: 'AŞTİ', lat: 39.91785, lon: 32.81240, radiusM: 880 },
  { id: 'kecioren', name: 'Keçiören', shortName: 'Keçiören', lat: 39.97880, lon: 32.86550, radiusM: 3200 },
  { id: 'etlik', name: 'Etlik', shortName: 'Etlik', lat: 39.96980, lon: 32.83420, radiusM: 2400 },
  { id: 'mamak', name: 'Mamak', shortName: 'Mamak', lat: 39.92580, lon: 32.91550, radiusM: 3600 },
  { id: 'batikent', name: 'Batıkent', shortName: 'Batıkent', lat: 39.96940, lon: 32.73050, radiusM: 3400 },
  { id: 'umitkoy', name: 'Ümitköy', shortName: 'Ümitköy', lat: 39.90050, lon: 32.70150, radiusM: 2600 },
  { id: 'cayyolu', name: 'Çayyolu', shortName: 'Çayyolu', lat: 39.88450, lon: 32.68150, radiusM: 3000 },
  { id: 'eryaman', name: 'Eryaman', shortName: 'Eryaman', lat: 39.97750, lon: 32.63350, radiusM: 3600 },
  { id: 'esenboga', name: 'Esenboğa', shortName: 'Esenboğa', lat: 40.12450, lon: 32.99350, radiusM: 4500 },
];

// All 20 iconic Ankara landmarks with verified real GPS coordinates
const LANDMARKS_GPS = [
  { id: 'lm_anitkabir', name: 'Anıtkabir', district: 'anitkabir', lat: 39.92505, lon: 32.83694, model: 'anitkabir' },
  { id: 'lm_atakule', name: 'Atakule', district: 'atakule', lat: 39.88612, lon: 32.85622, model: 'atakule' },
  { id: 'lm_kocatepe', name: 'Kocatepe Camii', district: 'kocatepe', lat: 39.91681, lon: 32.86073, model: 'kocatepe' },
  { id: 'lm_ankara_kalesi', name: 'Ankara Kalesi', district: 'ulus', lat: 39.94106, lon: 32.86452, model: 'ankara_kalesi' },
  { id: 'lm_guvenpark', name: 'Güvenpark', district: 'guvenpark', lat: 39.91825, lon: 32.85295, model: 'guvenpark' },
  { id: 'lm_guven_aniti', name: 'Güven Anıtı', district: 'guvenpark', lat: 39.91878, lon: 32.85355, model: 'guven_aniti' },
  { id: 'lm_ulus_zafer', name: 'Ulus Zafer Anıtı', district: 'ulus', lat: 39.94192, lon: 32.85458, model: 'ulus_zafer' },
  { id: 'lm_hitit_gunesi', name: 'Hitit Güneş Kursu Anıtı', district: 'sihhiye', lat: 39.92878, lon: 32.85483, model: 'hitit_gunesi' },
  { id: 'lm_ankara_gari', name: 'Ankara Garı', district: 'gar', lat: 39.93616, lon: 32.84321, model: 'ankara_gari' },
  { id: 'lm_asti', name: 'AŞTİ', district: 'asti', lat: 39.91785, lon: 32.81240, model: 'asti' },
  { id: 'lm_genclik_parki', name: 'Gençlik Parkı', district: 'ulus', lat: 39.93640, lon: 32.85040, model: 'genclik_parki' },
  { id: 'lm_kugulu_park', name: 'Kuğulu Park', district: 'tunali', lat: 39.90164, lon: 32.86026, model: 'kugulu_park' },
  { id: 'lm_segmenler_parki', name: 'Seğmenler Parkı', district: 'cankaya', lat: 39.89595, lon: 32.86175, model: 'segmenler_parki' },
  { id: 'lm_tbmm', name: 'TBMM', district: 'kizilay', lat: 39.91145, lon: 32.85090, model: 'tbmm' },
  { id: 'lm_esenboga', name: 'Esenboğa Havalimanı', district: 'esenboga', lat: 40.12450, lon: 32.99350, model: 'esenboga' },
  { id: 'lm_hamamonu', name: 'Hamamönü', district: 'ulus', lat: 39.93335, lon: 32.86485, model: 'hamamonu' },
  { id: 'lm_odtu', name: 'ODTÜ', district: 'bahcelievler', lat: 39.89140, lon: 32.78480, model: 'odtu' },
  { id: 'lm_armada', name: 'Armada', district: 'asti', lat: 39.91325, lon: 32.80915, model: 'armada' },
  { id: 'lm_ankamall', name: 'Ankamall', district: 'gar', lat: 39.95045, lon: 32.83155, model: 'ankamall' },
  { id: 'lm_ankara_sign', name: 'ANKARA Yazısı & Şehir Tabelası', district: 'kecioren', lat: 39.95620, lon: 32.86850, model: 'ankara_sign' },
];

async function queryOverpass(query, cacheName) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cachePath = path.join(CACHE_DIR, `${cacheName}.json`);
  if (fs.existsSync(cachePath)) {
    const stat = fs.statSync(cachePath);
    if (stat.size > 200) {
      console.log(`[cache] Loaded ${cacheName} (${(stat.size / 1024).toFixed(1)} KB)`);
      return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    }
  }

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      console.log(`[overpass] Fetching ${cacheName} from ${endpoint}...`);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 90000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'AnkaraMesaisiGameBuildScript/2.0 (offline map preprocessing)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        console.warn(`  HTTP ${res.status} from ${endpoint}`);
        continue;
      }
      const data = await res.json();
      if (!data.elements || data.elements.length === 0) {
        console.warn(`  Empty response from ${endpoint}`);
        continue;
      }
      fs.writeFileSync(cachePath, JSON.stringify(data));
      console.log(`  OK: ${data.elements.length} elements saved to ${cacheName}`);
      return data;
    } catch (err) {
      console.warn(`  Failed ${endpoint}: ${err.message}`);
    }
  }
  throw new Error(`All Overpass endpoints failed for ${cacheName}`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ==================== DOUGLAS-PEUCKER SIMPLIFICATION ====================
function sqSegDist(p, a, b) {
  let x = a.x;
  let z = a.z;
  let dx = b.x - x;
  let dz = b.z - z;
  if (dx !== 0 || dz !== 0) {
    const t = ((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz);
    if (t > 1) {
      x = b.x;
      z = b.z;
    } else if (t > 0) {
      x += dx * t;
      z += dz * t;
    }
  }
  dx = p.x - x;
  dz = p.z - z;
  return dx * dx + dz * dz;
}

function simplifyPolyline(pts, tol) {
  if (pts.length <= 2) return pts;
  const sqTol = tol * tol;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let maxDist = sqTol;
    let idx = -1;
    for (let i = first + 1; i < last; i++) {
      const d = sqSegDist(pts[i], pts[first], pts[last]);
      if (d > maxDist) {
        maxDist = d;
        idx = i;
      }
    }
    if (idx !== -1) {
      keep[idx] = 1;
      if (idx - first > 1) stack.push([first, idx]);
      if (last - idx > 1) stack.push([idx, last]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

// Road class priority (higher wins)
const CLASS_RANK = {
  motorway: 6,
  trunk: 5,
  primary: 4,
  secondary: 3,
  tertiary: 2,
  residential: 1,
};

function mapHighwayClass(hw) {
  if (!hw) return null;
  if (hw === 'motorway' || hw === 'motorway_link') return 'motorway';
  if (hw === 'trunk' || hw === 'trunk_link') return 'trunk';
  if (hw === 'primary' || hw === 'primary_link') return 'primary';
  if (hw === 'secondary' || hw === 'secondary_link') return 'secondary';
  if (hw === 'tertiary' || hw === 'tertiary_link') return 'tertiary';
  if (hw === 'residential' || hw === 'unclassified' || hw === 'living_street') return 'residential';
  return null;
}

function normalizeRoadName(rawName, cls, midX, midZ) {
  if (rawName && rawName.trim()) {
    let n = rawName.trim();
    // Friendly canonical Ankara aliases where OSM uses official D-road or full names
    if (/Dumlupınar/i.test(n)) return 'Eskişehir Yolu (Dumlupınar Blv.)';
    if (/Mevlana Bulvar/i.test(n)) return 'Konya Yolu (Mevlana Blv.)';
    if (/Fatih Sultan Mehmet Bulvar/i.test(n)) return 'İstanbul Yolu (FSM Blv.)';
    if (/Aşkabat Caddesi/i.test(n)) return '7. Cadde (Aşkabat Cd.)';
    if (/Şehit Ömer Halisdemir|Özal Bulvar|Esenboğa/i.test(n) && midZ < -1200) return 'Esenboğa Protokol Yolu';
    return n;
  }
  if (cls === 'motorway' || cls === 'trunk') return 'Ankara Çevre / Ana Bulvar';
  if (cls === 'primary') return 'Ankara Bulvarı';
  if (cls === 'secondary') return 'Ana Cadde';
  return 'Ankara Sokağı';
}

function getNearestDistrictId(x, z) {
  let best = 'kizilay';
  let bestScore = Infinity;
  for (const d of DISTRICTS_GPS) {
    const dw = latLonToWorld(d.lat, d.lon);
    const dist = Math.hypot(x - dw.x, z - dw.z);
    // Slightly normalize by district radius so smaller inner districts like Güvenpark win accurately
    const score = dist / Math.max(150, d.radiusM * 0.25);
    if (score < bestScore) {
      bestScore = score;
      best = d.id;
    }
  }
  return best;
}

async function main() {
  // 1. Query A: High-detail Central Ankara roads (Kızılay, Ulus, Sıhhiye, Anıtkabir, Bahçelievler, Tunalı, Tunus, Çankaya, Atakule, AŞTİ, Armada, Dikmen, Ankamall)
  const qCentralRoads = `
    [out:json][timeout:75];
    (
      way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link)$"](39.878,32.796,39.958,32.892);
      way["highway"~"^(residential|living_street|unclassified)$"]["name"](39.896,32.815,39.946,32.874);
    );
    out body;
    >;
    out skel qt;
  `;

  // 2. Query B: Greater Ankara arteries & outer districts (Keçiören, Etlik, Mamak, Batıkent, Ümitköy, Çayyolu, Eryaman, ODTÜ, Esenboğa Havalimanı)
  const qOuterRoads = `
    [out:json][timeout:75];
    (
      way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link)$"](39.860,32.605,40.138,33.010);
      way["highway"="tertiary"](39.872,32.625,39.992,32.940);
    );
    out body;
    >;
    out skel qt;
  `;

  // 3. Query C: Real Parks & Water bodies across Central + Outer Ankara
  const qParks = `
    [out:json][timeout:60];
    (
      way["leisure"="park"](39.875,32.775,39.965,32.905);
      way["natural"="water"](39.875,32.775,39.965,32.905);
      way["landuse"~"^(recreation_ground|village_green)$"](39.885,32.805,39.955,32.885);
    );
    out body;
    >;
    out skel qt;
  `;

  // 4. Query D: Real OSM Building footprints in iconic Central Ankara core (Kızılay, Güvenpark, Sıhhiye, Ulus, Hamamönü, Bahçeli 7. Cd., Tunalı, Tunus, Çankaya, Anıtkabir)
  const qBuildings = `
    [out:json][timeout:75];
    (
      way["building"](39.914,32.846,39.932,32.864);
      way["building"](39.934,32.851,39.946,32.868);
      way["building"](39.916,32.816,39.927,32.830);
      way["building"](39.898,32.854,39.911,32.866);
      way["building"](39.884,32.852,39.892,32.862);
    );
    out body;
    >;
    out skel qt;
  `;

  const centralData = await queryOverpass(qCentralRoads, 'central_roads');
  await sleep(1500);
  const outerData = await queryOverpass(qOuterRoads, 'outer_roads');
  await sleep(1500);
  const parksData = await queryOverpass(qParks, 'parks_water');
  await sleep(1500);
  const buildingsData = await queryOverpass(qBuildings, 'central_buildings');

  // ==================== MERGE & BUILD CONNECTED ROAD GRAPH ====================
  const osmNodes = new Map();
  const osmWays = new Map();

  for (const dataset of [centralData, outerData]) {
    for (const el of dataset.elements) {
      if (el.type === 'node') {
        osmNodes.set(el.id, { lat: el.lat, lon: el.lon });
      } else if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
        const cls = mapHighwayClass(el.tags?.highway);
        if (!cls) continue;
        // Skip underground tunnels/service loops if marked access=private
        if (el.tags?.access === 'private') continue;
        osmWays.set(el.id, {
          id: el.id,
          cls,
          name: el.tags?.name || el.tags?.ref || '',
          oneway: el.tags?.oneway === 'yes',
          nodes: el.nodes,
        });
      }
    }
  }
  console.log(`[graph] Raw OSM ways: ${osmWays.size}, nodes: ${osmNodes.size}`);

  // Count how many ways reference each OSM node to identify true intersections
  const nodeWayCount = new Map();
  for (const w of osmWays.values()) {
    for (let i = 0; i < w.nodes.length; i++) {
      const nid = w.nodes[i];
      nodeWayCount.set(nid, (nodeWayCount.get(nid) || 0) + 1);
    }
  }

  // Merge nearby graph vertices into a spatial hash grid to collapse dual-carriageway micro-nodes
  // Use 7.5-unit merge tolerance in core, 16-unit in outer highways
  const vertexBuckets = new Map();
  const graphNodes = []; // { id, x, z, isIntersection, rank }

  function getOrCreateGraphNode(x, z, cls) {
    const r = Math.hypot(x, z);
    const snapRadius = r < 1450 ? (cls === 'residential' ? 5.5 : 8.5) : 16.0;
    const cell = 16;
    const gx = Math.floor(x / cell);
    const gz = Math.floor(z / cell);

    let bestId = -1;
    let bestD2 = snapRadius * snapRadius;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const key = `${gx + dx},${gz + dz}`;
        const list = vertexBuckets.get(key);
        if (!list) continue;
        for (const idx of list) {
          const gn = graphNodes[idx];
          const d2 = (gn.x - x) ** 2 + (gn.z - z) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestId = idx;
          }
        }
      }
    }
    if (bestId !== -1) {
      if (CLASS_RANK[cls] > graphNodes[bestId].rank) {
        graphNodes[bestId].rank = CLASS_RANK[cls];
      }
      return bestId;
    }

    const id = graphNodes.length;
    graphNodes.push({
      id,
      x: Number(x.toFixed(1)),
      z: Number(z.toFixed(1)),
      rank: CLASS_RANK[cls],
    });
    const key = `${gx},${gz}`;
    if (!vertexBuckets.has(key)) vertexBuckets.set(key, []);
    vertexBuckets.get(key).push(id);
    return id;
  }

  // Split ways at intersections, simplify intermediate shapes, and deduplicate parallel edges
  const edgeMap = new Map(); // "minId:maxId" -> edge

  for (const w of osmWays.values()) {
    // Convert way nodes to world coords
    const pts = [];
    for (let i = 0; i < w.nodes.length; i++) {
      const n = osmNodes.get(w.nodes[i]);
      if (!n) continue;
      const p = latLonToWorld(n.lat, n.lon);
      pts.push({
        x: p.x,
        z: p.z,
        isSplit: i === 0 || i === w.nodes.length - 1 || (nodeWayCount.get(w.nodes[i]) || 0) >= 2,
      });
    }
    if (pts.length < 2) continue;

    // Slice into segments between intersections
    let segStart = 0;
    for (let i = 1; i < pts.length; i++) {
      if (!pts[i].isSplit && i < pts.length - 1) continue;
      const rawSeg = pts.slice(segStart, i + 1);
      segStart = i;

      const mid = rawSeg[Math.floor(rawSeg.length / 2)];
      const distFromOrigin = Math.hypot(mid.x, mid.z);
      const simpTol = distFromOrigin < 1500 ? 3.0 : 8.5;
      const simp = simplifyPolyline(rawSeg, simpTol);

      // Subdivide very long segments (> 95 units) so chunk streaming & traffic work smoothly
      const subdivided = [simp[0]];
      for (let k = 1; k < simp.length; k++) {
        const a = simp[k - 1];
        const b = simp[k];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d > 95) {
          const steps = Math.ceil(d / 85);
          for (let s = 1; s < steps; s++) {
            subdivided.push({
              x: Number((a.x + ((b.x - a.x) * s) / steps).toFixed(1)),
              z: Number((a.z + ((b.z - a.z) * s) / steps).toFixed(1)),
            });
          }
        }
        subdivided.push(b);
      }

      for (let k = 1; k < subdivided.length; k++) {
        const aPt = subdivided[k - 1];
        const bPt = subdivided[k];
        const u = getOrCreateGraphNode(aPt.x, aPt.z, w.cls);
        const v = getOrCreateGraphNode(bPt.x, bPt.z, w.cls);
        if (u === v) continue;

        const lo = Math.min(u, v);
        const hi = Math.max(u, v);
        const eKey = `${lo}:${hi}`;
        const existing = edgeMap.get(eKey);
        const mx = (graphNodes[u].x + graphNodes[v].x) / 2;
        const mz = (graphNodes[u].z + graphNodes[v].z) / 2;
        const roadName = normalizeRoadName(w.name, w.cls, mx, mz);

        if (!existing || CLASS_RANK[w.cls] > CLASS_RANK[existing.cls] || (!existing.named && w.name)) {
          edgeMap.set(eKey, {
            u: lo,
            v: hi,
            cls: existing && CLASS_RANK[existing.cls] > CLASS_RANK[w.cls] ? existing.cls : w.cls,
            name: w.name ? roadName : existing?.name || roadName,
            named: Boolean(w.name) || Boolean(existing?.named),
          });
        }
      }
    }
  }

  let edges = Array.from(edgeMap.values());
  console.log(`[graph] Simplified nodes: ${graphNodes.length}, edges: ${edges.length}`);

  // ==================== ENSURE SINGLE CONNECTED COMPONENT ====================
  // Build adjacency and find connected components
  function computeComponents(numNodes, edgeList) {
    const adj = Array.from({ length: numNodes }, () => []);
    for (const e of edgeList) {
      adj[e.u].push(e.v);
      adj[e.v].push(e.u);
    }
    const comp = new Int32Array(numNodes).fill(-1);
    const comps = [];
    for (let i = 0; i < numNodes; i++) {
      if (comp[i] !== -1 || adj[i].length === 0) continue;
      const cid = comps.length;
      const members = [];
      const q = [i];
      comp[i] = cid;
      while (q.length) {
        const cur = q.pop();
        members.push(cur);
        for (const nxt of adj[cur]) {
          if (comp[nxt] === -1) {
            comp[nxt] = cid;
            q.push(nxt);
          }
        }
      }
      comps.push(members);
    }
    return { comp, comps, adj };
  }

  // Bridge any large nearby components (e.g. highway ramp slightly separated by merge)
  let { comps } = computeComponents(graphNodes.length, edges);
  comps.sort((a, b) => b.length - a.length);
  const mainSet = new Set(comps[0]);
  console.log(`[graph] Largest component before bridging: ${mainSet.size} nodes (out of ${comps.length} comps)`);

  let bridged = 0;
  for (let c = 1; c < comps.length; c++) {
    if (comps[c].length < 4) continue;
    // Find closest node pair between this component and mainSet
    let bestU = -1;
    let bestV = -1;
    let bestD2 = 75 * 75;
    for (const u of comps[c]) {
      const nu = graphNodes[u];
      for (const v of mainSet) {
        const nv = graphNodes[v];
        const d2 = (nu.x - nv.x) ** 2 + (nu.z - nv.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestU = u;
          bestV = v;
        }
      }
    }
    if (bestU !== -1 && bestV !== -1) {
      edges.push({
        u: Math.min(bestU, bestV),
        v: Math.max(bestU, bestV),
        cls: 'secondary',
        name: 'Bağlantı Yolu',
        named: false,
      });
      for (const u of comps[c]) mainSet.add(u);
      bridged++;
    }
  }
  console.log(`[graph] Bridged ${bridged} components -> mainSet: ${mainSet.size} nodes`);

  // Prune nodes/edges not in mainSet and re-index compactly
  const oldToNew = new Map();
  const finalNodes = []; // [x, z] flat compact tuples!
  for (const oldId of mainSet) {
    const gn = graphNodes[oldId];
    oldToNew.set(oldId, finalNodes.length);
    finalNodes.push([gn.x, gn.z]);
  }

  const nameTable = [];
  const nameToIdx = new Map();
  function internName(name) {
    let idx = nameToIdx.get(name);
    if (idx === undefined) {
      idx = nameTable.length;
      nameTable.push(name);
      nameToIdx.set(name, idx);
    }
    return idx;
  }

  const CLASS_CODE = { motorway: 5, trunk: 4, primary: 3, secondary: 2, tertiary: 1, residential: 0 };
  const finalEdges = []; // [u, v, classCode, nameIdx]
  const seenFinalEdge = new Set();
  for (const e of edges) {
    const nu = oldToNew.get(e.u);
    const nv = oldToNew.get(e.v);
    if (nu === undefined || nv === undefined || nu === nv) continue;
    const key = nu < nv ? `${nu}:${nv}` : `${nv}:${nu}`;
    if (seenFinalEdge.has(key)) continue;
    seenFinalEdge.add(key);
    finalEdges.push([Math.min(nu, nv), Math.max(nu, nv), CLASS_CODE[e.cls] ?? 0, internName(e.name)]);
  }

  console.log(`[graph] Final connected road graph: ${finalNodes.length} nodes, ${finalEdges.length} edges, ${nameTable.length} unique street names`);

  // Helper: nearest connected road node to any world point
  function findNearestRoadNode(x, z) {
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < finalNodes.length; i++) {
      const [nx, nz] = finalNodes[i];
      const d2 = (nx - x) ** 2 + (nz - z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return { nodeId: best, dist: Math.sqrt(bestD2) };
  }

  // ==================== PROCESS REAL OSM PARKS & WATER ====================
  const parkNodes = new Map();
  for (const el of parksData.elements) {
    if (el.type === 'node') parkNodes.set(el.id, { lat: el.lat, lon: el.lon });
  }
  const parks = []; // { name, kind: 'park'|'water', cx, cz, pts: [[x,z], ...] }
  for (const el of parksData.elements) {
    if (el.type !== 'way' || !Array.isArray(el.nodes) || el.nodes.length < 4) continue;
    const isWater = el.tags?.natural === 'water';
    const rawPts = [];
    for (const nid of el.nodes) {
      const pn = parkNodes.get(nid);
      if (pn) rawPts.push(latLonToWorld(pn.lat, pn.lon));
    }
    if (rawPts.length < 4) continue;
    // Compute bbox & area
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of rawPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    if (spanX < 14 || spanZ < 14) continue; // skip tiny planters
    if (spanX > 900 || spanZ > 900) continue; // skip huge regional forest polygons

    const simp = simplifyPolyline(rawPts, 5.5);
    if (simp.length < 3) continue;
    parks.push({
      n: el.tags?.name || (isWater ? 'Gölet' : 'Park'),
      k: isWater ? 1 : 0, // 0=park, 1=water
      cx: Number(((minX + maxX) / 2).toFixed(1)),
      cz: Number(((minZ + maxZ) / 2).toFixed(1)),
      p: simp.slice(0, 20).map((pt) => [Number(pt.x.toFixed(1)), Number(pt.z.toFixed(1))]),
    });
  }
  console.log(`[parks] Real OSM parks & water polygons: ${parks.length}`);

  // ==================== PROCESS REAL OSM BUILDING FOOTPRINTS ====================
  // Build spatial grid of road segments to guarantee zero buildings ever sit ON a road!
  const ROAD_CELL = 40;
  const roadSegGrid = new Map();
  for (let ei = 0; ei < finalEdges.length; ei++) {
    const [u, v, clsCode] = finalEdges[ei];
    const [ax, az] = finalNodes[u];
    const [bx, bz] = finalNodes[v];
    const halfW = clsCode >= 4 ? 10.5 : clsCode === 3 ? 9.0 : clsCode === 2 ? 7.8 : clsCode === 1 ? 6.8 : 5.6;
    const minGx = Math.floor((Math.min(ax, bx) - halfW - 12) / ROAD_CELL);
    const maxGx = Math.floor((Math.max(ax, bx) + halfW + 12) / ROAD_CELL);
    const minGz = Math.floor((Math.min(az, bz) - halfW - 12) / ROAD_CELL);
    const maxGz = Math.floor((Math.max(az, bz) + halfW + 12) / ROAD_CELL);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const k = `${gx},${gz}`;
        if (!roadSegGrid.has(k)) roadSegGrid.set(k, []);
        roadSegGrid.get(k).push({ ax, az, bx, bz, halfW });
      }
    }
  }

  const landmarkWorldPts = LANDMARKS_GPS.map((lm) => ({
    ...lm,
    ...latLonToWorld(lm.lat, lm.lon),
  }));

  function overlapsRoadOrLandmark(cx, cz, radius) {
    // Keep landmark plazas clear of generic buildings!
    for (const lm of landmarkWorldPts) {
      const clearR = lm.model === 'anitkabir' || lm.model === 'genclik_parki' || lm.model === 'esenboga' || lm.model === 'tbmm' ? 44 : 26;
      if (Math.hypot(cx - lm.x, cz - lm.z) < clearR + radius * 0.6) return true;
    }
    const gx = Math.floor(cx / ROAD_CELL);
    const gz = Math.floor(cz / ROAD_CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = roadSegGrid.get(`${gx + dx},${gz + dz}`);
        if (!list) continue;
        for (const seg of list) {
          const d2 = sqSegDist({ x: cx, z: cz }, { x: seg.ax, z: seg.az }, { x: seg.bx, z: seg.bz });
          const minClear = seg.halfW + radius * 0.72 + 0.8;
          if (d2 < minClear * minClear) return true;
        }
      }
    }
    return false;
  }

  const bldgNodes = new Map();
  for (const el of buildingsData.elements) {
    if (el.type === 'node') bldgNodes.set(el.id, { lat: el.lat, lon: el.lon });
  }

  const buildings = []; // Compact tuple: [cx, cz, w, d, h, rotRad100, styleIdx]
  const bldgCellUsed = new Set(); // prevent overlapping/dense clutter on mobile

  for (const el of buildingsData.elements) {
    if (el.type !== 'way' || !Array.isArray(el.nodes) || el.nodes.length < 4) continue;
    const pts = [];
    for (const nid of el.nodes) {
      const bn = bldgNodes.get(nid);
      if (bn) pts.push(latLonToWorld(bn.lat, bn.lon));
    }
    if (pts.length < 4) continue;

    // Oriented bounding box using longest edge
    let cx = 0, cz = 0;
    const count = pts.length - 1;
    for (let i = 0; i < count; i++) {
      cx += pts[i].x;
      cz += pts[i].z;
    }
    cx /= count;
    cz /= count;

    // Spatial density grid (8.5 units) for rich, readable Ankara urban block density
    const cellKey = `${Math.floor(cx / 8.5)},${Math.floor(cz / 8.5)}`;
    if (bldgCellUsed.has(cellKey)) continue;

    let bestAngle = 0;
    let bestLen = 0;
    for (let i = 0; i < count; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % count];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len > bestLen) {
        bestLen = len;
        bestAngle = Math.atan2(b.z - a.z, b.x - a.x);
      }
    }
    const cosA = Math.cos(-bestAngle);
    const sinA = Math.sin(-bestAngle);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (let i = 0; i < count; i++) {
      const dx = pts[i].x - cx;
      const dz = pts[i].z - cz;
      const u = dx * cosA - dz * sinA;
      const v = dx * sinA + dz * cosA;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }

    const w = Math.min(18, Math.max(4.6, maxU - minU));
    const d = Math.min(16, Math.max(4.6, maxV - minV));
    if (maxU - minU < 2.6 || maxV - minV < 2.6) continue;

    const radius = Math.hypot(w, d) * 0.44;
    if (overlapsRoadOrLandmark(cx, cz, radius)) continue;

    const levels = Number(el.tags?.['building:levels']) || 0;
    const h = levels > 0 ? Math.min(26, Math.max(6, levels * 2.7)) : 7.5 + ((Math.abs(Math.round(cx * 3 + cz * 7)) % 7) * 1.6);
    const styleIdx = Math.abs(Math.round(cx * 11 + cz * 17)) % 10;

    bldgCellUsed.add(cellKey);
    buildings.push([
      Number(cx.toFixed(1)),
      Number(cz.toFixed(1)),
      Number(w.toFixed(1)),
      Number(d.toFixed(1)),
      Number(h.toFixed(1)),
      Math.round(bestAngle * 100),
      styleIdx,
    ]);
  }
  console.log(`[buildings] Real OSM central building footprints kept: ${buildings.length}`);

  // ==================== BUILD FINAL LANDMARKS & DISTRICTS METADATA ====================
  const districtsOut = DISTRICTS_GPS.map((d) => {
    const pos = latLonToWorld(d.lat, d.lon);
    const near = findNearestRoadNode(pos.x, pos.z);
    return {
      id: d.id,
      name: d.name,
      shortName: d.shortName,
      lat: d.lat,
      lon: d.lon,
      x: pos.x,
      z: pos.z,
      roadNode: near.nodeId,
    };
  });

  const landmarksOut = landmarkWorldPts.map((lm) => {
    const near = findNearestRoadNode(lm.x, lm.z);
    const [rx, rz] = finalNodes[near.nodeId];
    return {
      id: lm.id,
      name: lm.name,
      district: lm.district,
      model: lm.model,
      lat: lm.lat,
      lon: lm.lon,
      x: lm.x,
      z: lm.z,
      pickupX: rx,
      pickupZ: rz,
      pickupNode: near.nodeId,
      roadDist: Number(near.dist.toFixed(1)),
    };
  });

  console.log('[landmarks] Snapped road distances (world units):');
  for (const lm of landmarksOut) {
    console.log(`  - ${lm.name.padEnd(32)} (${lm.x}, ${lm.z}) -> roadDist=${lm.roadDist}`);
  }

  // Verify important named roads exist in nameTable
  const checkRoads = [
    'Atatürk',
    'Eskişehir',
    'Konya',
    'İstanbul',
    'Tunalı',
    'Tunus',
    '7. Cadde',
  ];
  console.log('[roads] Verification of required named Ankara arteries:');
  for (const q of checkRoads) {
    const matches = nameTable.filter((n) => n.toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR')));
    console.log(`  - "${q}": ${matches.length} matched names (${matches.slice(0, 3).join(', ')})`);
  }

  const bundle = {
    meta: {
      city: 'Ankara, Türkiye',
      attribution: '© OpenStreetMap contributors (ODbL)',
      license: 'ODbL-1.0',
      licenseUrl: 'https://www.openstreetmap.org/copyright',
      generatedAt: new Date().toISOString(),
      originLat: ORIGIN_LAT,
      originLon: ORIGIN_LON,
      coreRadiusM: CORE_RADIUS_M,
      coreScale: CORE_SCALE,
      outerLogScale: OUTER_LOG_SCALE,
      outerLogDiv: OUTER_LOG_DIV,
    },
    names: nameTable,
    nodes: finalNodes,
    edges: finalEdges,
    parks,
    buildings,
    districts: districtsOut,
    landmarks: landmarksOut,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(bundle));
  const sizeKb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(`\n✅ Wrote offline OpenStreetMap Ankara bundle: ${OUT_FILE} (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error('❌ OSM preprocessing failed:', err);
  process.exit(1);
});
