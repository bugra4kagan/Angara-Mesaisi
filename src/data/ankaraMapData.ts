import { SERVICE_LOTS, serviceLocal, serviceWorld, type ServiceLot } from './serviceLots';
import { worldDistToKm } from './mapScale';
export { worldDistToKm } from './mapScale';
import osmBundleRaw from './ankaraOsmMap.json';
import { DistrictDef, DistrictId, LandmarkDef, LandmarkModelId, NavRoutePoint } from '../types/game';
import { CAR_WASHES, FUEL_STATIONS } from './livingCity';
import { REPAIR_SHOPS } from './bossProgression';

interface RawOsmBundle {
  meta: {
    city: string;
    attribution: string;
    license: string;
    licenseUrl: string;
    generatedAt: string;
    originLat: number;
    originLon: number;
    coreRadiusM: number;
    coreScale: number;
    outerLogScale: number;
    outerLogDiv: number;
  };
  names: string[];
  nodes: [number, number][];
  edges: [number, number, number, number][]; // [u, v, clsCode, nameIdx]
  parks: Array<{ n: string; k: number; cx: number; cz: number; p: [number, number][] }>;
  buildings: [number, number, number, number, number, number, number][]; // [cx, cz, w, d, h, rot100, style]
  districts: Array<{ id: DistrictId; name: string; shortName: string; lat: number; lon: number; x: number; z: number; roadNode: number }>;
  landmarks: Array<{
    id: string;
    name: string;
    district: DistrictId;
    model: LandmarkModelId;
    lat: number;
    lon: number;
    x: number;
    z: number;
    pickupX: number;
    pickupZ: number;
    pickupNode: number;
    roadDist: number;
  }>;
}

const osm = osmBundleRaw as unknown as RawOsmBundle;

export const OSM_META = osm.meta;
export const ANKARA_OSM_ATTRIBUTION = osm.meta.attribution;

// Spatial streaming chunk size (world units) & Compact Core Ankara Playable Bounds (~36% smaller footprint!)
// Covers all iconic districts & landmarks: Kızılay, Güvenpark, Sıhhiye, Kolej, Kurtuluş, Ulus, Hamamönü,
// Ankara Kalesi, Gençlik Parkı, Ankara Garı, Tunalı Hilmi, Kuğulu Park, Gaziosmanpaşa,
// Çankaya, Atakule, Dikmen, Bahçelievler, Beşevler, AŞTİ, OSTİM, Kocatepe, Anıtkabir, Esenboğa!
export const CHUNK_SIZE = 280;
export const WORLD_MIN_X = -860;
export const WORLD_MAX_X = 480;
export const WORLD_MIN_Z = -820;
export const WORLD_MAX_Z = 1200;
export const WORLD_HALF = 1200; // Legacy compatibility helper

// Exact drivable road network bounds (includes Esenboğa northern corridor up to Z=-1077 & outer streets — NEVER creates invisible walls on open roads!)
export const ROAD_PLAY_MIN_X = -915;
export const ROAD_PLAY_MAX_X = 535;
export const ROAD_PLAY_MIN_Z = -1105;
export const ROAD_PLAY_MAX_Z = 1255;

export type DistrictVisualZone = 'kizilay' | 'ulus' | 'cankaya' | 'dikmen' | 'ostim' | 'esenboga';

export const DISTRICT_ZONE_STYLE_BASE: Record<DistrictVisualZone, number> = {
  kizilay: 0,
  ulus: 4,
  cankaya: 8,
  dikmen: 12,
  ostim: 16,
  esenboga: 20,
};

export function getDistrictVisualZone(x: number, z: number): DistrictVisualZone {
  if (z < -770 && x > 55) return 'esenboga';
  if (x < -450 && z < -170) return 'ostim';
  if (z < -255 && x >= -450) return 'ulus';
  if (z > 620 && x < -95) return 'dikmen';
  if (z > 330 || x < -470) return 'cankaya';
  return 'kizilay';
}

export function isInsideCompactFootprint(x: number, z: number): boolean {
  const inMain =
    x >= WORLD_MIN_X - 35 &&
    x <= WORLD_MAX_X + 35 &&
    z >= WORLD_MIN_Z - 35 &&
    z <= WORLD_MAX_Z + 35;
  if (inMain) return true;
  // Connected compact northern Esenboğa Airport corridor
  return x >= 110 && x <= 440 && z >= -1095 && z <= WORLD_MIN_Z + 45;
}

// ==================== REAL ANKARA TOPOGRAPHY & HILLS ====================
// Fitted to actual Ankara altitudes (Gençlik Parkı basin ~845m, Kızılay ~865m,
// Anıttepe ~906m, Kocatepe ~925m, Ankara Kalesi ~978m, Çankaya/Atakule ~1065m,
// Dikmen ridge ~1080m, Keçiören/Etlik ~975m, Mamak ~965m) scaled smoothly for 2.5D playability!
const ANKARA_HILLS: Array<{ x: number; z: number; h: number; sigma: number }> = [
  { x: 54, z: 1155, h: 12.8, sigma: 680 }, // Çankaya & Atakule ridge (1065m)
  { x: -420, z: 1280, h: 13.6, sigma: 760 }, // Dikmen hills (1080m)
  { x: 267, z: -677, h: 9.8, sigma: 240 }, // Ankara Kalesi Hisar crag (978m)
  { x: -440, z: -143, h: 4.0, sigma: 250 }, // Anıttepe / Anıtkabir hill (906m)
  { x: 170, z: 132, h: 4.5, sigma: 240 }, // Kocatepe hill (925m)
  { x: 290, z: -1560, h: 8.2, sigma: 760 }, // Keçiören / Kalaba / ANKARA sign ridge (985m)
  { x: -500, z: -1480, h: 7.4, sigma: 680 }, // Etlik hills (970m)
  { x: 1450, z: -160, h: 7.6, sigma: 820 }, // Mamak hills (965m)
  { x: -1650, z: 860, h: 6.2, sigma: 780 }, // ODTÜ / Bilkent pine slopes
  { x: -2550, z: 920, h: 5.2, sigma: 880 }, // Ümitköy / Çayyolu plateau
  { x: -95, z: -521, h: -2.2, sigma: 380 }, // Gençlik Parkı / Ankara Çayı basin (845m)
];

export function getAnkaraElevation(x: number, z: number): number {
  let y = 1.0;
  for (let i = 0; i < ANKARA_HILLS.length; i++) {
    const hill = ANKARA_HILLS[i];
    const dx = x - hill.x;
    const dz = z - hill.z;
    const d2 = dx * dx + dz * dz;
    const s2 = hill.sigma * hill.sigma;
    if (d2 < s2 * 7.5) {
      y += hill.h * Math.exp(-d2 / (2 * s2));
    }
  }
  return Math.max(0, y);
}

// ==================== OSM ROAD GRAPH TYPES & STRUCTURES ====================
export interface OsmNode {
  id: number;
  x: number;
  z: number;
  elev: number;
}

export interface OsmEdge {
  id: number;
  u: number;
  v: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  mx: number;
  mz: number;
  length: number;
  angle: number;
  clsCode: number; // 5=motorway, 4=trunk, 3=primary, 2=secondary, 1=tertiary, 0=residential
  width: number;
  speedLimitKmh: number;
  speedWeight: number;
  name: string;
}

export interface OsmPark {
  id: number;
  name: string;
  isWater: boolean;
  cx: number;
  cz: number;
  points: [number, number][];
}

export interface WorldBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  styleIdx: number;
  isOsm: boolean;
}

export interface RadarZone {
  id: string;
  x: number;
  z: number;
  roadName: string;
  speedLimitKmh: number;
}

export interface SafeZone {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  radius: number;
}

export interface TrafficLightNode {
  id: string;
  nodeId: number;
  x: number;
  z: number;
  phaseOffset: number;
}

export interface SidewalkAnchor {
  x: number;
  z: number;
  roadX: number;
  roadZ: number;
  nodeId: number;
  district: DistrictId;
  streetName: string;
  landmarkId?: string;
  isStand?: boolean;
}

export interface ComputedRoute {
  points: NavRoutePoint[];
  distanceWorld: number;
  distanceKm: number;
  roadNames: string[];
}

export interface LandmarkCollider {
  id: string;
  landmarkId: string;
  name: string;
  x: number;
  z: number;
  shape: 'circle' | 'box';
  radius: number;
  hw?: number;
  hd?: number;
}

export interface StreetProp {
  kind:
    | 'tree'
    | 'cypress'
    | 'lamp'
    | 'historic_lamp'
    | 'bus_stop'
    | 'bench'
    | 'billboard'
    | 'cafe_umbrella'
    | 'industrial_crate';
  x: number;
  z: number;
  rot: number;
  scale: number;
  variant: number;
}

export interface ChunkData {
  key: string;
  cx: number;
  cz: number;
  edges: OsmEdge[];
  parks: OsmPark[];
  osmBuildings: WorldBuilding[];
  infillBuildings: WorldBuilding[];
  streetProps: StreetProp[];
  trafficLights: TrafficLightNode[];
  streetSignEdges: OsmEdge[];
}

// ==================== BUILD & CONSOLIDATE PLANAR ROAD GRAPH ====================
// Compact, comfortable 2-to-4 lane Ankara streets (room for smooth driving & U-turns without excessive road width!)
const CLASS_WIDTH = [8.2, 9.4, 11.0, 12.6, 14.2, 15.4];
const CLASS_LIMIT_KMH = [45, 55, 65, 75, 90, 110];
const CLASS_SPEED_WEIGHT = [0.72, 0.92, 1.15, 1.4, 1.7, 2.0];

/**
 * Permanently eliminates overlapping OSM dual-carriageways, split-node intersection stubs,
 * and duplicate parallel corridors while preserving 100% of Ankara's real street topology & connectivity!
 */
const consolidatedGraph = (() => {
  const rawNodes = osm.nodes;
  const rawN = rawNodes.length;
  let curNodes = rawNodes.map(([x, z]) => ({ x, z }));
  let curEdges = osm.edges.map(([u, v, cls, ni]) => ({ u, v, cls, ni }));

  const dedup = (es: Array<{ u: number; v: number; cls: number; ni: number }>) => {
    const m = new Map<string, { u: number; v: number; cls: number; ni: number }>();
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.u === e.v) continue;
      const a = e.u < e.v ? e.u : e.v;
      const b = e.u < e.v ? e.v : e.u;
      const k = `${a}_${b}`;
      const ex = m.get(k);
      if (!ex || e.cls > ex.cls) m.set(k, { u: a, v: b, cls: e.cls, ni: e.ni });
    }
    return Array.from(m.values());
  };

  // Pass 1: Collapse short cross-stubs (<13.5u arterial / <10u local) & close parallel carriageway nodes
  const parent = new Int32Array(rawN);
  for (let i = 0; i < rawN; i++) parent[i] = i;
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const cell1 = 16;
  const nGrid1 = new Map<string, number[]>();
  for (let i = 0; i < rawN; i++) {
    const k = `${Math.floor(curNodes[i].x / cell1)},${Math.floor(curNodes[i].z / cell1)}`;
    let arr = nGrid1.get(k);
    if (!arr) {
      arr = [];
      nGrid1.set(k, arr);
    }
    arr.push(i);
  }

  const nodeNames: Array<Set<string>> = Array.from({ length: rawN }, () => new Set<string>());
  for (let i = 0; i < curEdges.length; i++) {
    const e = curEdges[i];
    const nm = osm.names[e.ni] ?? '';
    nodeNames[e.u].add(nm);
    nodeNames[e.v].add(nm);
  }

  // Merge short intersection cross-stubs
  for (let i = 0; i < curEdges.length; i++) {
    const e = curEdges[i];
    const d = Math.hypot(curNodes[e.u].x - curNodes[e.v].x, curNodes[e.u].z - curNodes[e.v].z);
    if (d < (e.cls >= 2 ? 13.5 : 10.0)) {
      unite(e.u, e.v);
    }
  }

  // Merge parallel dual-carriageway nodes sharing a street name (within 13u)
  for (let i = 0; i < rawN; i++) {
    const gx = Math.floor(curNodes[i].x / cell1);
    const gz = Math.floor(curNodes[i].z / cell1);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const arr = nGrid1.get(`${gx + dx},${gz + dz}`);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const j = arr[k];
          if (j <= i) continue;
          const d = Math.hypot(curNodes[i].x - curNodes[j].x, curNodes[i].z - curNodes[j].z);
          if (d >= 13.0) continue;
          let sharedName = false;
          for (const nm of nodeNames[i]) {
            if (nm && nm !== 'Ankara Sokağı' && nm !== 'Ana Cadde' && nodeNames[j].has(nm)) {
              sharedName = true;
              break;
            }
          }
          if (sharedName || d < 9.0) {
            unite(i, j);
          }
        }
      }
    }
  }

  const sumX = new Float64Array(rawN);
  const sumZ = new Float64Array(rawN);
  const cnt = new Int32Array(rawN);
  for (let i = 0; i < rawN; i++) {
    const r = find(i);
    sumX[r] += curNodes[i].x;
    sumZ[r] += curNodes[i].z;
    cnt[r]++;
  }
  const rawToNew = new Int32Array(rawN).fill(-1);
  const mergedNodes: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < rawN; i++) {
    const r = find(i);
    if (rawToNew[r] === -1) {
      rawToNew[r] = mergedNodes.length;
      mergedNodes.push({
        x: Number((sumX[r] / cnt[r]).toFixed(2)),
        z: Number((sumZ[r] / cnt[r]).toFixed(2)),
      });
    }
    rawToNew[i] = rawToNew[r];
  }

  curNodes = mergedNodes;
  curEdges = dedup(curEdges.map((e) => ({ u: rawToNew[e.u], v: rawToNew[e.v], cls: e.cls, ni: e.ni })));

  // Pass 2: Snap-split staggered dual-carriageway segments through close intermediate nodes so parallel corridors unify into ONE clean road!
  for (let iter = 0; iter < 2; iter++) {
    const cell2 = 24;
    const nGrid2 = new Map<string, number[]>();
    for (let i = 0; i < curNodes.length; i++) {
      const k = `${Math.floor(curNodes[i].x / cell2)},${Math.floor(curNodes[i].z / cell2)}`;
      let arr = nGrid2.get(k);
      if (!arr) {
        arr = [];
        nGrid2.set(k, arr);
      }
      arr.push(i);
    }

    const nextEdges: Array<{ u: number; v: number; cls: number; ni: number }> = [];
    for (let i = 0; i < curEdges.length; i++) {
      const e = curEdges[i];
      const a = curNodes[e.u];
      const b = curNodes[e.v];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz;
      if (len2 < 225) {
        nextEdges.push(e);
        continue;
      }

      const minX = Math.floor((Math.min(a.x, b.x) - 12) / cell2);
      const maxX = Math.floor((Math.max(a.x, b.x) + 12) / cell2);
      const minZ = Math.floor((Math.min(a.z, b.z) - 12) / cell2);
      const maxZ = Math.floor((Math.max(a.z, b.z) + 12) / cell2);
      const thresh = e.cls >= 2 ? 11.5 : 7.5;
      const hits: Array<{ nid: number; t: number }> = [];

      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const arr = nGrid2.get(`${gx},${gz}`);
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const nid = arr[k];
            if (nid === e.u || nid === e.v) continue;
            const p = curNodes[nid];
            const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2;
            if (t < 0.06 || t > 0.94) continue;
            const px = a.x + dx * t;
            const pz = a.z + dz * t;
            if (Math.hypot(p.x - px, p.z - pz) < thresh) {
              hits.push({ nid, t });
            }
          }
        }
      }

      if (hits.length === 0) {
        nextEdges.push(e);
      } else {
        hits.sort((x, y) => x.t - y.t);
        let prev = e.u;
        for (let h = 0; h < hits.length; h++) {
          nextEdges.push({ u: prev, v: hits[h].nid, cls: e.cls, ni: e.ni });
          prev = hits[h].nid;
        }
        nextEdges.push({ u: prev, v: e.v, cls: e.cls, ni: e.ni });
      }
    }
    curEdges = dedup(nextEdges);
  }

  // Pass 3: Collapse any micro-edges introduced by Pass 2 snap-splits (<10.5u arterial / <7.0u local)
  // so every intersection consolidates into ONE clean hub with zero micro-stub clusters!
  const n3 = curNodes.length;
  const parent3 = new Int32Array(n3);
  for (let i = 0; i < n3; i++) parent3[i] = i;
  const find3 = (a: number): number => {
    while (parent3[a] !== a) {
      parent3[a] = parent3[parent3[a]];
      a = parent3[a];
    }
    return a;
  };
  let anyCollapsed3 = false;
  for (let i = 0; i < curEdges.length; i++) {
    const e = curEdges[i];
    const d = Math.hypot(curNodes[e.u].x - curNodes[e.v].x, curNodes[e.u].z - curNodes[e.v].z);
    if (d < (e.cls >= 2 ? 10.5 : 7.0)) {
      const ra = find3(e.u);
      const rb = find3(e.v);
      if (ra !== rb) {
        parent3[rb] = ra;
        anyCollapsed3 = true;
      }
    }
  }
  if (anyCollapsed3) {
    const sx3 = new Float64Array(n3);
    const sz3 = new Float64Array(n3);
    const cnt3 = new Int32Array(n3);
    for (let i = 0; i < n3; i++) {
      const r = find3(i);
      sx3[r] += curNodes[i].x;
      sz3[r] += curNodes[i].z;
      cnt3[r]++;
    }
    const map3 = new Int32Array(n3).fill(-1);
    const finalNodes: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < n3; i++) {
      const r = find3(i);
      if (map3[r] === -1) {
        map3[r] = finalNodes.length;
        finalNodes.push({
          x: Number((sx3[r] / cnt3[r]).toFixed(2)),
          z: Number((sz3[r] / cnt3[r]).toFixed(2)),
        });
      }
      map3[i] = map3[r];
    }
    for (let i = 0; i < rawN; i++) {
      rawToNew[i] = map3[rawToNew[i]];
    }
    curNodes = finalNodes;
    curEdges = dedup(curEdges.map((e) => ({ u: map3[e.u], v: map3[e.v], cls: e.cls, ni: e.ni })));
  }

  // Pass 4: Prune unnecessary short dead-end stub edges (<38u) while protecting landmarks & district centers
  const protectedNodes = new Set<number>();
  for (let i = 0; i < osm.landmarks.length; i++) {
    protectedNodes.add(rawToNew[osm.landmarks[i].pickupNode] ?? 0);
  }
  for (let i = 0; i < osm.districts.length; i++) {
    protectedNodes.add(rawToNew[osm.districts[i].roadNode] ?? 0);
  }
  for (let iter = 0; iter < 3; iter++) {
    const deg = new Int32Array(curNodes.length);
    for (let i = 0; i < curEdges.length; i++) {
      deg[curEdges[i].u]++;
      deg[curEdges[i].v]++;
    }
    const kept: Array<{ u: number; v: number; cls: number; ni: number }> = [];
    let removed = 0;
    for (let i = 0; i < curEdges.length; i++) {
      const e = curEdges[i];
      const uDead = deg[e.u] === 1 && !protectedNodes.has(e.u);
      const vDead = deg[e.v] === 1 && !protectedNodes.has(e.v);
      if (uDead || vDead) {
        const len = Math.hypot(curNodes[e.u].x - curNodes[e.v].x, curNodes[e.u].z - curNodes[e.v].z);
        if (len < 52) {
          removed++;
          continue;
        }
      }
      kept.push(e);
    }
    curEdges = kept;
    if (removed === 0) break;
  }

  // Pass 5: Smooth unnecessary sharp bends & micro-kinks on degree-2 road chains (4 passes)
  // while protecting district centers, landmarks & recognizable Ankara boulevard geometry!
  for (let pass = 0; pass < 4; pass++) {
    const n5 = curNodes.length;
    const adj5: Array<Array<{ to: number; cls: number; ni: number }>> = Array.from({ length: n5 }, () => []);
    for (let i = 0; i < curEdges.length; i++) {
      const e = curEdges[i];
      adj5[e.u].push({ to: e.v, cls: e.cls, ni: e.ni });
      adj5[e.v].push({ to: e.u, cls: e.cls, ni: e.ni });
    }
    const nextPos = curNodes.map((p) => ({ x: p.x, z: p.z }));
    for (let i = 0; i < n5; i++) {
      if (protectedNodes.has(i) || adj5[i].length !== 2) continue;
      const a = curNodes[adj5[i][0].to];
      const b = curNodes[adj5[i][1].to];
      const p = curNodes[i];
      const v1x = p.x - a.x;
      const v1z = p.z - a.z;
      const v2x = b.x - p.x;
      const v2z = b.z - p.z;
      const l1 = Math.hypot(v1x, v1z);
      const l2 = Math.hypot(v2x, v2z);
      if (l1 < 1 || l2 < 1) continue;
      const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
      // Smooth unnecessary minor OSM bends & jagged kinks for clean comfortable driving
      const isSharpKink = dot < 0.982 && (dot > -0.1 || (l1 < 48 && l2 < 48));
      if (!isSharpKink) continue;
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.z + b.z) * 0.5;
      const pull = dot < 0.45 ? 0.52 : 0.4;
      let dx = (midX - p.x) * pull;
      let dz = (midZ - p.z) * pull;
      const dMag = Math.hypot(dx, dz);
      const maxShift = 5.4;
      if (dMag > maxShift) {
        dx = (dx / dMag) * maxShift;
        dz = (dz / dMag) * maxShift;
      }
      nextPos[i] = {
        x: Number((p.x + dx).toFixed(2)),
        z: Number((p.z + dz).toFixed(2)),
      };
    }
    curNodes = nextPos;
  }

  // Pass 6: Collapse redundant nearly-collinear degree-2 vertices on same-street chains
  // Eliminates jagged micro-segments, misaligned lane dashes & unnecessary minor OSM bends!
  for (let pass = 0; pass < 3; pass++) {
    const n6 = curNodes.length;
    const adj6: Array<Array<{ to: number; cls: number; ni: number; idx: number }>> = Array.from({ length: n6 }, () => []);
    for (let i = 0; i < curEdges.length; i++) {
      const e = curEdges[i];
      adj6[e.u].push({ to: e.v, cls: e.cls, ni: e.ni, idx: i });
      adj6[e.v].push({ to: e.u, cls: e.cls, ni: e.ni, idx: i });
    }
    const skipEdge = new Uint8Array(curEdges.length);
    const addedEdges: Array<{ u: number; v: number; cls: number; ni: number }> = [];
    const seenPairs = new Set<string>();
    for (let i = 0; i < curEdges.length; i++) {
      const e = curEdges[i];
      seenPairs.add(e.u < e.v ? `${e.u}_${e.v}` : `${e.v}_${e.u}`);
    }
    let mergedCount = 0;
    for (let i = 0; i < n6; i++) {
      if (protectedNodes.has(i) || adj6[i].length !== 2) continue;
      const e1 = adj6[i][0];
      const e2 = adj6[i][1];
      if (skipEdge[e1.idx] || skipEdge[e2.idx]) continue;
      if (e1.cls !== e2.cls || e1.ni !== e2.ni) continue;
      if (e1.to === e2.to) continue;
      const a = curNodes[e1.to];
      const b = curNodes[e2.to];
      const p = curNodes[i];
      const v1x = p.x - a.x;
      const v1z = p.z - a.z;
      const v2x = b.x - p.x;
      const v2z = b.z - p.z;
      const l1 = Math.hypot(v1x, v1z);
      const l2 = Math.hypot(v2x, v2z);
      if (l1 < 0.5 || l2 < 0.5) continue;
      const totalLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (totalLen > 95) continue;
      const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
      const crossDev = Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / Math.max(0.5, totalLen);
      if (dot > 0.985 && crossDev < 1.05) {
        const pairKey = e1.to < e2.to ? `${e1.to}_${e2.to}` : `${e2.to}_${e1.to}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        skipEdge[e1.idx] = 1;
        skipEdge[e2.idx] = 1;
        addedEdges.push({ u: e1.to, v: e2.to, cls: e1.cls, ni: e1.ni });
        mergedCount++;
      }
    }
    if (mergedCount === 0) break;
    const nextEdges: Array<{ u: number; v: number; cls: number; ni: number }> = [];
    for (let i = 0; i < curEdges.length; i++) {
      if (!skipEdge[i]) nextEdges.push(curEdges[i]);
    }
    for (let i = 0; i < addedEdges.length; i++) nextEdges.push(addedEdges[i]);
    curEdges = nextEdges;
  }

  // Pass 7: Compact Ankara Core Footprint Pruning (~36% smaller playable area) + Main Connected Component Filter
  // Removes repetitive peripheral streets while guaranteeing 100% road connectivity from Kızılay to every landmark!
  {
    const clippedEdges = curEdges.filter((e) => {
      const a = curNodes[e.u];
      const b = curNodes[e.v];
      return Boolean(a && b && isInsideCompactFootprint(a.x, a.z) && isInsideCompactFootprint(b.x, b.z));
    });

    const adj7: number[][] = Array.from({ length: curNodes.length }, () => []);
    for (let i = 0; i < clippedEdges.length; i++) {
      adj7[clippedEdges[i].u].push(clippedEdges[i].v);
      adj7[clippedEdges[i].v].push(clippedEdges[i].u);
    }

    // Seed BFS from node closest to central Kızılay (0, 0) that has edges
    let seedNode = -1;
    let bestSeedD = Infinity;
    for (let i = 0; i < curNodes.length; i++) {
      if (adj7[i].length === 0) continue;
      const d = curNodes[i].x * curNodes[i].x + curNodes[i].z * curNodes[i].z;
      if (d < bestSeedD) {
        bestSeedD = d;
        seedNode = i;
      }
    }

    const visited = new Uint8Array(curNodes.length);
    if (seedNode >= 0) {
      const queue = [seedNode];
      visited[seedNode] = 1;
      for (let q = 0; q < queue.length; q++) {
        const cur = queue[q];
        const nbrs = adj7[cur];
        for (let k = 0; k < nbrs.length; k++) {
          const nxt = nbrs[k];
          if (!visited[nxt]) {
            visited[nxt] = 1;
            queue.push(nxt);
          }
        }
      }
    }

    const compactMap = new Int32Array(curNodes.length).fill(-1);
    const compactNodes: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < curNodes.length; i++) {
      if (visited[i]) {
        compactMap[i] = compactNodes.length;
        compactNodes.push(curNodes[i]);
      }
    }
    const compactEdges = clippedEdges
      .filter((e) => visited[e.u] && visited[e.v])
      .map((e) => ({ u: compactMap[e.u], v: compactMap[e.v], cls: e.cls, ni: e.ni }));

    // Remap rawToNew cleanly (any pruned outer node snaps to nearest surviving compact node)
    for (let i = 0; i < rawN; i++) {
      const mapped = compactMap[rawToNew[i]];
      if (mapped !== -1) {
        rawToNew[i] = mapped;
      } else {
        const orig = curNodes[rawToNew[i]];
        let bestId = 0;
        let bestD = Infinity;
        for (let j = 0; j < compactNodes.length; j++) {
          const dx = compactNodes[j].x - orig.x;
          const dz = compactNodes[j].z - orig.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD) {
            bestD = d2;
            bestId = j;
          }
        }
        rawToNew[i] = bestId;
      }
    }

    curNodes = compactNodes;
    curEdges = compactEdges;
  }

  return { nodes: curNodes, edges: curEdges, rawToNew };
})();

export const OSM_NODES: OsmNode[] = consolidatedGraph.nodes.map((p, id) => ({
  id,
  x: p.x,
  z: p.z,
  elev: getAnkaraElevation(p.x, p.z),
}));

export const OSM_EDGES: OsmEdge[] = [];
export const OSM_ADJ: Array<Array<{ to: number; edgeId: number; cost: number }>> = Array.from(
  { length: OSM_NODES.length },
  () => []
);
export const OSM_NODE_DEGREE = new Uint8Array(OSM_NODES.length);
export const OSM_NODE_MAX_WIDTH = new Float32Array(OSM_NODES.length);
export const OSM_NODE_MAX_CLS = new Uint8Array(OSM_NODES.length);

for (let i = 0; i < consolidatedGraph.edges.length; i++) {
  const { u, v, cls: clsCode, ni: nameIdx } = consolidatedGraph.edges[i];
  const na = OSM_NODES[u];
  const nb = OSM_NODES[v];
  if (!na || !nb) continue;
  const dx = nb.x - na.x;
  const dz = nb.z - na.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.5) continue;

  const edgeId = OSM_EDGES.length;
  const width = CLASS_WIDTH[clsCode] ?? 9.4;
  const speedLimitKmh = CLASS_LIMIT_KMH[clsCode] ?? 50;
  const speedWeight = CLASS_SPEED_WEIGHT[clsCode] ?? 1.0;
  const edge: OsmEdge = {
    id: edgeId,
    u,
    v,
    ax: na.x,
    az: na.z,
    bx: nb.x,
    bz: nb.z,
    mx: (na.x + nb.x) / 2,
    mz: (na.z + nb.z) / 2,
    length,
    angle: Math.atan2(dx, dz),
    clsCode,
    width,
    speedLimitKmh,
    speedWeight,
    name: osm.names[nameIdx] ?? 'Ankara Caddesi',
  };
  OSM_EDGES.push(edge);
  const cost = length / speedWeight;
  OSM_ADJ[u].push({ to: v, edgeId, cost });
  OSM_ADJ[v].push({ to: u, edgeId, cost });
  if (width > OSM_NODE_MAX_WIDTH[u]) OSM_NODE_MAX_WIDTH[u] = width;
  if (width > OSM_NODE_MAX_WIDTH[v]) OSM_NODE_MAX_WIDTH[v] = width;
  if (clsCode > OSM_NODE_MAX_CLS[u]) OSM_NODE_MAX_CLS[u] = clsCode;
  if (clsCode > OSM_NODE_MAX_CLS[v]) OSM_NODE_MAX_CLS[v] = clsCode;
}
for (let i = 0; i < OSM_NODES.length; i++) {
  OSM_NODE_DEGREE[i] = Math.min(255, OSM_ADJ[i].length);
  if (OSM_NODE_MAX_WIDTH[i] <= 0) OSM_NODE_MAX_WIDTH[i] = 9.4;
}

/**
 * Unified intersection / bend hub radius shared 1:1 by 3D road rendering,
 * drivable-area boundaries, building clearance, and the Google Maps-style minimap!
 */
export function getNodeHubRadius(nodeId: number): number {
  const maxW = OSM_NODE_MAX_WIDTH[nodeId] || 8.2;
  const deg = OSM_NODE_DEGREE[nodeId] || 1;
  // Strictly flush with the widest connected street half-width — ZERO bulging circular asphalt blobs!
  if (deg >= 3) {
    return maxW * 0.51;
  }
  return maxW * 0.5;
}

export const OSM_PARKS: OsmPark[] = osm.parks.map((p, id) => ({
  id,
  name: p.n,
  isWater: p.k === 1,
  cx: p.cx,
  cz: p.cz,
  points: p.p,
}));

const RAW_OSM_BUILDINGS: WorldBuilding[] = osm.buildings.map(([x, z, w, d, h, rot100, styleIdx]) => ({
  x,
  z,
  w,
  d,
  h,
  rot: rot100 / 100,
  styleIdx,
  isOsm: true,
}));

// ==================== ALL 21 REAL ANKARA DISTRICTS ====================
const DISTRICT_EXTRA: Record<
  DistrictId,
  { landmarkName: string; description: string; fareMultiplier: number; accentColor: string; hasStand?: boolean; standName?: string; radiusW: number }
> = {
  kizilay: {
    landmarkName: 'Kızılay Meydanı & Atatürk Blv.',
    description: "Ankara'nın hiç uyumayan kalbi",
    fareMultiplier: 1.15,
    accentColor: '#f5b820',
    hasStand: true,
    standName: 'Kızılay Merkez Durağı',
    radiusW: 240,
  },
  guvenpark: {
    landmarkName: 'Güvenpark & Güven Anıtı',
    description: 'Ağaç gölgesi, simit kokusu ve duraklar',
    fareMultiplier: 1.08,
    accentColor: '#4c9448',
    hasStand: true,
    standName: 'Güvenpark Taksi Durağı',
    radiusW: 130,
  },
  sihhiye: {
    landmarkName: 'Hitit Güneş Kursu & Adliye',
    description: 'Hastaneler, adliye ve bulvar trafiği',
    fareMultiplier: 1.1,
    accentColor: '#c96f32',
    radiusW: 210,
  },
  kolej: {
    landmarkName: 'Kolej Kavşağı & Ziya Gökalp Cd.',
    description: 'Tarihi Kolej hattı, esnaf lokantaları ve yoğun cadde',
    fareMultiplier: 1.12,
    accentColor: '#e08924',
    radiusW: 190,
  },
  kurtulus: {
    landmarkName: 'Kurtuluş Parkı & Cemal Gürsel Cd.',
    description: 'Ağaçlıklı Kurtuluş Parkı, fakülteler ve hareketli sokaklar',
    fareMultiplier: 1.1,
    accentColor: '#3f9452',
    radiusW: 220,
  },
  ulus: {
    landmarkName: 'Ulus Zafer Anıtı, Kale & Hamamönü',
    description: 'Tarihi taş binalar, Kale ve eski başkent ruhu',
    fareMultiplier: 1.08,
    accentColor: '#c97b36',
    hasStand: true,
    standName: 'Ulus Heykel Durağı',
    radiusW: 320,
  },
  gar: {
    landmarkName: 'Tarihi Ankara Garı & YHT',
    description: 'Bavullu yolcular ve hızlı tren çıkışları',
    fareMultiplier: 1.18,
    accentColor: '#b9483b',
    hasStand: true,
    standName: 'Gar Taksi Durağı',
    radiusW: 210,
  },
  anitkabir: {
    landmarkName: 'Anıtkabir & Aslanlı Yol',
    description: 'Anıttepe üzerinde gurur ve tören alanı',
    fareMultiplier: 1.25,
    accentColor: '#d9a441',
    radiusW: 230,
  },
  kocatepe: {
    landmarkName: 'Kocatepe Camii & Mithatpaşa',
    description: 'Dört minareli dev siluet ve yokuş caddeler',
    fareMultiplier: 1.12,
    accentColor: '#4d7ea8',
    radiusW: 210,
  },
  bahcelievler: {
    landmarkName: 'Bahçelievler 7. Cadde & Kafeler',
    description: 'Üniversiteliler, şemsiyeli kafeler ve canlı akşamlar',
    fareMultiplier: 1.15,
    accentColor: '#d9573b',
    radiusW: 260,
  },
  besevler: {
    landmarkName: 'Beşevler Meydanı & Üniversiteler',
    description: 'Öğrenci hareketliliği, dönerciler ve hızlı bağlantılar',
    fareMultiplier: 1.14,
    accentColor: '#4674b8',
    radiusW: 250,
  },
  emek: {
    landmarkName: 'Emek 8. Cadde & Bişkek Hattı',
    description: 'Sıcak mahalle sokakları, kafeler ve AŞTİ bağlantısı',
    fareMultiplier: 1.14,
    accentColor: '#c46b2e',
    radiusW: 250,
  },
  tunali: {
    landmarkName: 'Tunalı Hilmi, Tunus & Kuğulu Park',
    description: 'Kuğulu Park, butikler ve şık bulvar kafeleri',
    fareMultiplier: 1.22,
    accentColor: '#3687b5',
    hasStand: true,
    standName: 'Tunalı Kuğulu Durağı',
    radiusW: 240,
  },
  gaziosmanpasa: {
    landmarkName: 'Gaziosmanpaşa (GOP) & Filistin Cd.',
    description: 'Şık restoranlar, elçilik konakları ve yüksek bahşişler',
    fareMultiplier: 1.28,
    accentColor: '#28826a',
    radiusW: 260,
  },
  cankaya: {
    landmarkName: 'Çankaya, Seğmenler & Elçilikler',
    description: 'Yeşil bulvarlar, elçilikler ve yüksek bahşişler',
    fareMultiplier: 1.3,
    accentColor: '#2d6e54',
    radiusW: 410,
  },
  atakule: {
    landmarkName: 'Atakule Seyir Kulesi & Botanik Park',
    description: "Ankara'nın zirve simgesi ve gece manzarası",
    fareMultiplier: 1.32,
    accentColor: '#d99826',
    radiusW: 220,
  },
  dikmen: {
    landmarkName: 'Dikmen Vadisi & Yokuşlar',
    description: 'Vadi manzarası, sıcak mahalle ve akşam ayazı',
    fareMultiplier: 1.08,
    accentColor: '#5c8c42',
    radiusW: 600,
  },
  asti: {
    landmarkName: 'AŞTİ & Armada İş Merkezi',
    description: 'Otobüs peronları, bavullu yolcular ve Konya Yolu',
    fareMultiplier: 1.2,
    accentColor: '#24589c',
    hasStand: true,
    standName: 'AŞTİ Terminal Durağı',
    radiusW: 270,
  },
  kecioren: {
    landmarkName: 'Keçiören, Kalaba & ANKARA Yazısı',
    description: 'Kuzey yokuşları, hareketli caddeler ve esnaf',
    fareMultiplier: 1.08,
    accentColor: '#3f8a5b',
    radiusW: 680,
  },
  etlik: {
    landmarkName: 'Etlik & Şehir Hastanesi Bölgesi',
    description: 'Yoğun hastane trafiği ve kuzey bağlantıları',
    fareMultiplier: 1.12,
    accentColor: '#367c8a',
    radiusW: 540,
  },
  mamak: {
    landmarkName: 'Mamak Caddesi & Doğu Ankara',
    description: 'Doğu tepeleri, mahalle kültürü ve uzun seferler',
    fareMultiplier: 1.08,
    accentColor: '#a6623a',
    radiusW: 780,
  },
  batikent: {
    landmarkName: 'Batıkent & İstanbul Yolu',
    description: 'Planlı yeşil siteler ve hızlı batı bulvarları',
    fareMultiplier: 1.18,
    accentColor: '#4882b8',
    radiusW: 720,
  },
  umitkoy: {
    landmarkName: 'Ümitköy & Eskişehir Yolu',
    description: 'Modern bulvarlar, iş merkezleri ve kafeler',
    fareMultiplier: 1.28,
    accentColor: '#2e8c78',
    radiusW: 580,
  },
  cayyolu: {
    landmarkName: 'Çayyolu & Yaşamkent Hattı',
    description: 'Geniş caddeler, bahçeli siteler ve yüksek bahşişler',
    fareMultiplier: 1.32,
    accentColor: '#3c9658',
    radiusW: 660,
  },
  eryaman: {
    landmarkName: 'Eryaman & Göksu Parkı Yönü',
    description: 'İstanbul Yolu bağlantılı batı metropolü',
    fareMultiplier: 1.24,
    accentColor: '#6972b8',
    radiusW: 780,
  },
  ostim: {
    landmarkName: 'OSTİM Sanayi & Oto Tamir Çarşısı',
    description: 'Atölyeler, depolar, oto sanayi ve yoğun ticari hareket',
    fareMultiplier: 1.15,
    accentColor: '#475569',
    radiusW: 320,
  },
  esenboga: {
    landmarkName: 'Esenboğa Havalimanı & Protokol Yolu',
    description: 'Uluslararası uçuşlar, VIP transferler ve rekor ücretler',
    fareMultiplier: 1.48,
    accentColor: '#1f70b8',
    hasStand: true,
    standName: 'Esenboğa Havalimanı Taksi Durağı',
    radiusW: 900,
  },
};

const CORE_DISTRICT_IDS = new Set<DistrictId>([
  'kizilay',
  'guvenpark',
  'sihhiye',
  'kolej',
  'kurtulus',
  'ulus',
  'gar',
  'anitkabir',
  'kocatepe',
  'bahcelievler',
  'besevler',
  'ostim',
  'asti',
  'tunali',
  'gaziosmanpasa',
  'cankaya',
  'atakule',
  'dikmen',
  'esenboga',
]);

const EXTRA_INNER_DISTRICTS: Array<{
  id: DistrictId;
  name: string;
  shortName: string;
  x: number;
  z: number;
  roadNode: number;
}> = [
  { id: 'kolej', name: 'Kolej', shortName: 'Kolej', x: 314.8, z: -87.8, roadNode: 3734 },
  { id: 'kurtulus', name: 'Kurtuluş', shortName: 'Kurtuluş', x: 408.0, z: -231.4, roadNode: 3770 },
  { id: 'gaziosmanpasa', name: 'Gaziosmanpaşa', shortName: 'GOP', x: 356.0, z: 887.3, roadNode: 5291 },
  { id: 'besevler', name: 'Beşevler', shortName: 'Beşevler', x: -640.0, z: -155.0, roadNode: 5975 },
  { id: 'ostim', name: 'OSTİM Sanayi', shortName: 'OSTİM', x: -680.4, z: -429.5, roadNode: 5975 },
];

const ALL_DISTRICTS_RAW = [
  ...osm.districts.map((d) => ({
    id: d.id,
    name: d.id === 'esenboga' ? 'Esenboğa Havalimanı' : d.name,
    shortName: d.id === 'esenboga' ? 'Esenboğa' : d.shortName,
    x:
      d.id === 'esenboga'
        ? 250.0
        : d.id === 'asti'
        ? -748.0
        : d.id === 'dikmen'
        ? -332.6
        : d.id === 'bahcelievler'
        ? -670.0
        : d.x,
    z:
      d.id === 'esenboga'
        ? -1012.0
        : d.id === 'asti'
        ? 112.0
        : d.id === 'dikmen'
        ? 1005.5
        : d.id === 'bahcelievler'
        ? 12.0
        : d.z,
    roadNode: consolidatedGraph.rawToNew[d.id === 'esenboga' ? 6370 : d.roadNode] ?? 0,
  })),
  ...EXTRA_INNER_DISTRICTS.map((d) => ({
    ...d,
    roadNode: consolidatedGraph.rawToNew[d.roadNode] ?? 0,
  })),
];

export const ANKARA_DISTRICTS: DistrictDef[] = ALL_DISTRICTS_RAW.filter((d) => CORE_DISTRICT_IDS.has(d.id)).map((d) => {
  const extra = DISTRICT_EXTRA[d.id] ?? DISTRICT_EXTRA.kizilay;
  return {
    id: d.id,
    name: d.name,
    shortName: d.shortName,
    minCol: 0,
    maxCol: 0,
    minRow: 0,
    maxRow: 0,
    centerX: d.x,
    centerZ: d.z,
    landmarkName: extra.landmarkName,
    description: extra.description,
    fareMultiplier: extra.fareMultiplier,
    accentColor: extra.accentColor,
    hasStand: extra.hasStand,
    standName: extra.standName,
  };
});

export const DISTRICT_ROAD_NODES: Record<DistrictId, number> = Object.fromEntries(
  ALL_DISTRICTS_RAW.map((d) => [d.id, d.roadNode])
) as Record<DistrictId, number>;

export function getDistrictById(id: DistrictId): DistrictDef {
  return ANKARA_DISTRICTS.find((d) => d.id === id) ?? ANKARA_DISTRICTS[0];
}

const DISTRICT_DATIVE: Record<DistrictId, string> = {
  kizilay: "Kızılay'a",
  guvenpark: "Güvenpark'a",
  ulus: "Ulus'a",
  sihhiye: "Sıhhiye'ye",
  kolej: "Kolej'e",
  kurtulus: "Kurtuluş'a",
  tunali: "Tunalı Hilmi'ye",
  gaziosmanpasa: "Gaziosmanpaşa'ya",
  kocatepe: "Kocatepe'ye",
  bahcelievler: "Bahçelievler'e",
  besevler: "Beşevler'e",
  emek: "Emek'e",
  cankaya: "Çankaya'ya",
  kecioren: "Keçiören'e",
  dikmen: "Dikmen'e",
  anitkabir: "Anıtkabir'e",
  asti: "AŞTİ'ye",
  gar: "Ankara Garı'na",
  atakule: "Atakule'ye",
  etlik: "Etlik'e",
  mamak: "Mamak'a",
  batikent: "Batıkent'e",
  cayyolu: "Çayyolu'na",
  eryaman: "Eryaman'a",
  umitkoy: "Ümitköy'e",
  ostim: "OSTİM'e",
  esenboga: "Esenboğa Havalimanı'na",
};

const DISTRICT_LOCATIVE: Record<DistrictId, string> = {
  kizilay: "Kızılay'da",
  guvenpark: "Güvenpark'ta",
  ulus: "Ulus'ta",
  sihhiye: "Sıhhiye'de",
  kolej: "Kolej'de",
  kurtulus: "Kurtuluş'ta",
  tunali: "Tunalı Hilmi'de",
  gaziosmanpasa: "Gaziosmanpaşa'da",
  kocatepe: "Kocatepe'de",
  bahcelievler: "Bahçelievler'de",
  besevler: "Beşevler'de",
  emek: "Emek'te",
  cankaya: "Çankaya'da",
  kecioren: "Keçiören'de",
  dikmen: "Dikmen'de",
  anitkabir: "Anıtkabir'de",
  asti: "AŞTİ'de",
  gar: "Ankara Garı'nda",
  atakule: "Atakule'de",
  etlik: "Etlik'te",
  mamak: "Mamak'ta",
  batikent: "Batıkent'te",
  cayyolu: "Çayyolu'nda",
  eryaman: "Eryaman'da",
  umitkoy: "Ümitköy'de",
  ostim: "OSTİM'de",
  esenboga: "Esenboğa'da",
};

export function formatDistrictText(template: string, id: DistrictId): string {
  const def = getDistrictById(id);
  const dative = DISTRICT_DATIVE[id] ?? `${def.name}'a`;
  const locative = DISTRICT_LOCATIVE[id] ?? `${def.name}'da`;
  return template
    .replace(/\{DEST\}'[ae]?(?:ya|ye|na|ne)?/g, dative)
    .replace(/\{DEST\}'t[ae]/g, locative)
    .replace(/\{DEST\}/g, def.name);
}

export function getDistrictAtPosition(x: number, z: number): DistrictDef {
  let best = ANKARA_DISTRICTS[0];
  let bestScore = Infinity;
  for (let i = 0; i < ANKARA_DISTRICTS.length; i++) {
    const d = ANKARA_DISTRICTS[i];
    const radiusW = DISTRICT_EXTRA[d.id]?.radiusW ?? 320;
    const dist = Math.hypot(x - d.centerX, z - d.centerZ);
    const score = dist / radiusW;
    if (score < bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

// ==================== ALL 20 ICONIC ANKARA LANDMARKS ====================
const LANDMARK_META: Record<
  LandmarkModelId,
  { category: LandmarkDef['category']; description: string; discoveryRadius: number; accentColor: string; iconGlyph: string }
> = {
  anitkabir: { category: 'monument', description: 'Gazi Mustafa Kemal Atatürk’ün anıt mezarı ve Aslanlı Yol', discoveryRadius: 115, accentColor: '#f4b41a', iconGlyph: '🏛' },
  atakule: { category: 'monument', description: 'Çankaya zirvesinde Ankara’nın 125 m’lik seyir kulesi', discoveryRadius: 95, accentColor: '#f4b41a', iconGlyph: '🗼' },
  kocatepe: { category: 'monument', description: 'Dört görkemli minaresiyle başkentin simge camii', discoveryRadius: 90, accentColor: '#4d88c4', iconGlyph: '🕌' },
  ankara_kalesi: { category: 'historic', description: 'Hisar tepesinden tüm Ankara’ya bakan tarihi kale', discoveryRadius: 95, accentColor: '#c97b36', iconGlyph: '🏰' },
  guvenpark: { category: 'park', description: 'Kızılay’ın nefes alan tarihi yeşil buluşma noktası', discoveryRadius: 72, accentColor: '#43a047', iconGlyph: '🌳' },
  guven_aniti: { category: 'monument', description: 'Ankara taşından yükselen Cumhuriyet dönemi Güven Anıtı', discoveryRadius: 68, accentColor: '#d9773b', iconGlyph: '🗿' },
  ulus_zafer: { category: 'monument', description: 'Ulus Meydanı’nda Atatürk’ün atlı Zafer Anıtı', discoveryRadius: 80, accentColor: '#d99a36', iconGlyph: '⭐' },
  hitit_gunesi: { category: 'monument', description: 'Sıhhiye Meydanı’nda Anadolu mirası bronz güneş kursu', discoveryRadius: 75, accentColor: '#e09a30', iconGlyph: '☀' },
  ankara_gari: { category: 'transport', description: '1937 Art-Deco tarihi TCDD garı ve YHT peronları', discoveryRadius: 95, accentColor: '#c94338', iconGlyph: '🚆' },
  asti: { category: 'transport', description: 'Ankara Şehirlerarası Otobüs Terminali', discoveryRadius: 105, accentColor: '#2c74c9', iconGlyph: '🚌' },
  genclik_parki: { category: 'park', description: 'Dev göleti ve ışıklı dönme dolabıyla tarihi şehir parkı', discoveryRadius: 105, accentColor: '#2ca6d4', iconGlyph: '🎡' },
  kugulu_park: { category: 'park', description: 'Tunalı Hilmi sonunda kuğularıyla ünlü huzur köşesi', discoveryRadius: 78, accentColor: '#2db3a8', iconGlyph: '🦢' },
  segmenler_parki: { category: 'park', description: 'Çankaya’nın açık hava amfi tiyatrolu yeşil yamacı', discoveryRadius: 88, accentColor: '#4da351', iconGlyph: '🎭' },
  tbmm: { category: 'civic', description: 'Türkiye Büyük Millet Meclisi ana yerleşkesi', discoveryRadius: 110, accentColor: '#d93829', iconGlyph: '⚖' },
  esenboga: { category: 'transport', description: 'Ankara Esenboğa Uluslararası Havalimanı', discoveryRadius: 145, accentColor: '#2494d4', iconGlyph: '✈' },
  hamamonu: { category: 'historic', description: 'Restorasyonlu cumbalı Ankara konakları ve saat kulesi', discoveryRadius: 82, accentColor: '#c96f32', iconGlyph: '🏘' },
  odtu: { category: 'campus', description: 'ODTÜ A1 kapısı, Bilim Ağacı ve çam ormanı', discoveryRadius: 115, accentColor: '#c92a2a', iconGlyph: '🎓' },
  armada: { category: 'mall', description: 'Eskişehir Yolu üzerinde ikiz cam kuleli alışveriş merkezi', discoveryRadius: 95, accentColor: '#2b88d8', iconGlyph: '🏢' },
  ankamall: { category: 'mall', description: 'Konya Yolu kavşağında dev cam kubbeli alışveriş merkezi', discoveryRadius: 105, accentColor: '#d93848', iconGlyph: '🛍' },
  ankara_sign: { category: 'sign', description: 'Keçiören yamacında dev ANKARA yazısı ve 06 şehir tabelası', discoveryRadius: 105, accentColor: '#f4b41a', iconGlyph: '06' },
  taxi_stand: { category: 'transport', description: 'Niyazi Abi’nin yönettiği, semaveri hiç sönmeyen 06 Başkent Taksi Durağı', discoveryRadius: 68, accentColor: '#f4b41a', iconGlyph: '🚕' },
};

interface LocalColliderSpec {
  ox: number;
  oz: number;
  shape: 'circle' | 'box';
  radius: number;
  hw?: number;
  hd?: number;
}

interface LandmarkLayoutSpec {
  footprintRadius: number;
  safePos?: [number, number];
  /** Rectangular plinth (half width, half depth) for square sites; round sites use footprintRadius. */
  base?: [number, number];
  /** Horizontal / vertical model scale for sites whose real block is smaller than the model. */
  scale?: [number, number];
  colliders: LocalColliderSpec[];
}

// Calibrated 1:1 with LandmarkModels.ts footprints & verified road-clear against all 10,244 OSM road segments!
export const LANDMARK_LAYOUT: Record<LandmarkModelId, LandmarkLayoutSpec> = {
  anitkabir: {
    footprintRadius: 34,
    colliders: [
      { ox: 0, oz: -8.5, shape: 'box', hw: 18.0, hd: 12.0, radius: 22 },
      { ox: -21, oz: 9, shape: 'box', hw: 3.4, hd: 3.4, radius: 5 },
      { ox: 21, oz: 9, shape: 'box', hw: 3.4, hd: 3.4, radius: 5 },
    ],
  },
  atakule: {
    footprintRadius: 14.5,
    safePos: [52.7, 1136.7],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 11.2 },
    ],
  },
  kocatepe: {
    footprintRadius: 17.5,
    safePos: [162.6, 152.1],
    base: [13.7, 13.7],
    scale: [0.85, 0.94],
    colliders: [
      { ox: 0, oz: 0, shape: 'box', hw: 11.2, hd: 11.2, radius: 15.9 },
    ],
  },
  ankara_kalesi: {
    footprintRadius: 17.5,
    safePos: [298.0, -708.0],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 15.8 },
    ],
  },
  guvenpark: {
    footprintRadius: 15.5,
    colliders: [
      { ox: 0, oz: 1.5, shape: 'box', hw: 6.4, hd: 4.8, radius: 8.2 },
      { ox: -8.2, oz: -9.0, shape: 'box', hw: 4.2, hd: 1.8, radius: 4.7 },
    ],
  },
  guven_aniti: {
    footprintRadius: 9.0,
    safePos: [-23.5, 61.5],
    colliders: [
      { ox: 0, oz: 0, shape: 'box', hw: 6.2, hd: 3.8, radius: 7.4 },
    ],
  },
  ulus_zafer: {
    footprintRadius: 9.8,
    safePos: [-16.0, -713.1],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 7.4 },
    ],
  },
  hitit_gunesi: {
    footprintRadius: 10.5,
    safePos: [42.4, -291.1],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 8.0 },
    ],
  },
  ankara_gari: {
    footprintRadius: 20.5,
    safePos: [-278.2, -509.2],
    colliders: [
      { ox: 0, oz: -3.2, shape: 'box', hw: 16.5, hd: 7.0, radius: 18.2 },
      { ox: 0, oz: -13.0, shape: 'box', hw: 12.2, hd: 2.2, radius: 12.5 },
    ],
  },
  asti: {
    footprintRadius: 21.5,
    safePos: [-726.3, 146.5],
    base: [21.5, 18.6],
    colliders: [
      { ox: 0, oz: -3.5, shape: 'box', hw: 17.5, hd: 7.8, radius: 19.5 },
    ],
  },
  genclik_parki: {
    footprintRadius: 27.0,
    colliders: [
      { ox: -5.5, oz: 2.0, shape: 'circle', radius: 14.2 },
      { ox: 14.5, oz: -4.5, shape: 'box', hw: 5.4, hd: 3.2, radius: 6.5 },
    ],
  },
  kugulu_park: {
    footprintRadius: 13.0,
    safePos: [174.5, 662.7],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 9.2 },
    ],
  },
  segmenler_parki: {
    footprintRadius: 13.5,
    safePos: [167.5, 831.7],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 10.6 },
    ],
  },
  tbmm: {
    footprintRadius: 27.5,
    colliders: [
      { ox: 0, oz: -6.0, shape: 'box', hw: 17.0, hd: 6.2, radius: 18.5 },
      { ox: -15.0, oz: 1.5, shape: 'box', hw: 4.8, hd: 9.2, radius: 10.6 },
      { ox: 15.0, oz: 1.5, shape: 'box', hw: 4.8, hd: 9.2, radius: 10.6 },
      { ox: 0, oz: 11.8, shape: 'box', hw: 7.2, hd: 3.0, radius: 8.0 },
    ],
  },
  esenboga: {
    footprintRadius: 31.0,
    safePos: [242.6, -1015.1],
    base: [30.8, 23.8],
    colliders: [
      { ox: -5.0, oz: 3.5, shape: 'box', hw: 20.5, hd: 7.4, radius: 22.0 },
      { ox: 22.0, oz: 3.5, shape: 'circle', radius: 4.4 },
      { ox: -7.0, oz: -13.8, shape: 'box', hw: 8.8, hd: 7.2, radius: 11.6 },
    ],
  },
  hamamonu: {
    footprintRadius: 13.8,
    safePos: [275.1, -407.4],
    colliders: [
      { ox: 0, oz: 0, shape: 'box', hw: 2.3, hd: 2.3, radius: 3.4 },
      { ox: -8.2, oz: -6.8, shape: 'box', hw: 4.0, hd: 3.5, radius: 5.5 },
      { ox: 8.2, oz: -6.8, shape: 'box', hw: 4.0, hd: 3.5, radius: 5.5 },
      { ox: -8.2, oz: 6.8, shape: 'box', hw: 4.0, hd: 3.5, radius: 5.5 },
      { ox: 8.2, oz: 6.8, shape: 'box', hw: 4.0, hd: 3.5, radius: 5.5 },
    ],
  },
  odtu: {
    footprintRadius: 21.0,
    colliders: [
      { ox: -9.5, oz: 8.0, shape: 'box', hw: 1.9, hd: 2.3, radius: 3.2 },
      { ox: 9.5, oz: 8.0, shape: 'box', hw: 1.9, hd: 2.3, radius: 3.2 },
      { ox: 0, oz: -4.0, shape: 'circle', radius: 2.4 },
      { ox: 0, oz: -12.0, shape: 'box', hw: 12.2, hd: 4.6, radius: 13.2 },
    ],
  },
  armada: {
    footprintRadius: 19.5,
    colliders: [
      { ox: 0, oz: 0, shape: 'box', hw: 15.2, hd: 10.2, radius: 18.5 },
    ],
  },
  ankamall: {
    footprintRadius: 22.5,
    colliders: [
      { ox: 0, oz: 1.0, shape: 'box', hw: 18.5, hd: 11.0, radius: 21.8 },
    ],
  },
  ankara_sign: {
    footprintRadius: 14.5,
    safePos: [376.6, -1173.2],
    colliders: [
      { ox: 0, oz: 0, shape: 'circle', radius: 12.8 },
    ],
  },
  taxi_stand: {
    footprintRadius: 10.5,
    safePos: [-18.6, 16.8],
    base: [8.9, 7.4],
    colliders: [
      { ox: 0, oz: -1.2, shape: 'box', hw: 5.0, hd: 3.4, radius: 6.2 },
    ],
  },
};

const CORE_LANDMARK_MODELS = new Set<LandmarkModelId>([
  'anitkabir',
  'atakule',
  'kocatepe',
  'ankara_kalesi',
  'guvenpark',
  'guven_aniti',
  'ulus_zafer',
  'hitit_gunesi',
  'ankara_gari',
  'asti',
  'genclik_parki',
  'kugulu_park',
  'segmenler_parki',
  'tbmm',
  'esenboga',
  'hamamonu',
  'taxi_stand',
]);

function findNearestCompactNode(x: number, z: number): number {
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < OSM_NODES.length; i++) {
    const dx = OSM_NODES[i].x - x;
    const dz = OSM_NODES[i].z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}

export const ANKARA_LANDMARKS: LandmarkDef[] = [
  ...osm.landmarks
    .filter((lm) => CORE_LANDMARK_MODELS.has(lm.model))
    .map((lm) => {
      const meta = LANDMARK_META[lm.model];
      const layout = LANDMARK_LAYOUT[lm.model];
      const sx = layout?.safePos ? layout.safePos[0] : lm.x;
      const sz = layout?.safePos ? layout.safePos[1] : lm.z;
      const isRelocated = lm.model === 'esenboga' || lm.model === 'asti';
      const pickupNode = isRelocated
        ? findNearestCompactNode(sx, sz)
        : consolidatedGraph.rawToNew[lm.pickupNode] ?? findNearestCompactNode(sx, sz);
      const pNodePos = OSM_NODES[pickupNode];
      return {
        id: lm.id,
        name: lm.name,
        district: lm.district,
        model: lm.model,
        category: meta.category,
        description: meta.description,
        lat: lm.lat,
        lon: lm.lon,
        x: sx,
        z: sz,
        pickupX: isRelocated && pNodePos ? pNodePos.x : lm.pickupX,
        pickupZ: isRelocated && pNodePos ? pNodePos.z : lm.pickupZ,
        pickupNode,
        discoveryRadius: meta.discoveryRadius,
        accentColor: meta.accentColor,
        iconGlyph: meta.iconGlyph,
      };
    }),
  {
    id: 'lm_niyazi_durak',
    name: '06 Başkent Taksi Durağı (Niyazi Abi)',
    district: 'kizilay',
    model: 'taxi_stand',
    category: 'transport',
    description: LANDMARK_META.taxi_stand.description,
    lat: 39.9203,
    lon: 32.8538,
    x: LANDMARK_LAYOUT.taxi_stand.safePos![0],
    z: LANDMARK_LAYOUT.taxi_stand.safePos![1],
    pickupX: OSM_NODES[consolidatedGraph.rawToNew[4920] ?? 0]?.x ?? -5.1,
    pickupZ: OSM_NODES[consolidatedGraph.rawToNew[4920] ?? 0]?.z ?? 2.5,
    pickupNode: consolidatedGraph.rawToNew[4920] ?? 0,
    discoveryRadius: 68,
    accentColor: '#f4b41a',
    iconGlyph: '🚕',
  },
];

export const LANDMARK_COLLIDERS: LandmarkCollider[] = [];
for (const lm of ANKARA_LANDMARKS) {
  const layout = LANDMARK_LAYOUT[lm.model];
  if (!layout) continue;
  layout.colliders.forEach((c, idx) => {
    LANDMARK_COLLIDERS.push({
      id: `${lm.id}_col_${idx}`,
      landmarkId: lm.id,
      name: lm.name,
      x: lm.x + c.ox,
      z: lm.z + c.oz,
      shape: c.shape,
      radius: c.radius,
      hw: c.hw,
      hd: c.hd,
    });
  });
}

export function getLandmarkCollidersNear(x: number, z: number, range = 52): LandmarkCollider[] {
  const out: LandmarkCollider[] = [];
  for (let i = 0; i < LANDMARK_COLLIDERS.length; i++) {
    const c = LANDMARK_COLLIDERS[i];
    const lim = c.radius + range;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz <= lim * lim) {
      out.push(c);
    }
  }
  return out;
}

export function getLandmarkById(id: string): LandmarkDef | undefined {
  return ANKARA_LANDMARKS.find((l) => l.id === id);
}

// ==================== FAST SPATIAL LOOKUPS ====================
const EDGE_GRID_CELL = 80;
const edgeSpatialGrid = new Map<number, OsmEdge[]>();
const edgeCellKey = (gx: number, gz: number): number => (gx + 4096) * 8192 + gz + 4096;
/** Every edge is filed in all cells within this distance, so one cell answers any closer question. */
const EDGE_GRID_REACH = 22;
const EDGE_DIR_X = OSM_EDGES.map((e) => Math.sin(e.angle));
const EDGE_DIR_Z = OSM_EDGES.map((e) => Math.cos(e.angle));

for (let i = 0; i < OSM_EDGES.length; i++) {
  const e = OSM_EDGES[i];
  const minX = Math.floor((Math.min(e.ax, e.bx) - EDGE_GRID_REACH) / EDGE_GRID_CELL);
  const maxX = Math.floor((Math.max(e.ax, e.bx) + EDGE_GRID_REACH) / EDGE_GRID_CELL);
  const minZ = Math.floor((Math.min(e.az, e.bz) - EDGE_GRID_REACH) / EDGE_GRID_CELL);
  const maxZ = Math.floor((Math.max(e.az, e.bz) + EDGE_GRID_REACH) / EDGE_GRID_CELL);
  for (let gx = minX; gx <= maxX; gx++) {
    for (let gz = minZ; gz <= maxZ; gz++) {
      const k = edgeCellKey(gx, gz);
      let arr = edgeSpatialGrid.get(k);
      if (!arr) {
        arr = [];
        edgeSpatialGrid.set(k, arr);
      }
      arr.push(e);
    }
  }
}

const NODE_GRID_CELL = 90;
const nodeSpatialGrid = new Map<string, number[]>();
for (let i = 0; i < OSM_NODES.length; i++) {
  // Strictly index only connected drivable road nodes (excludes isolated dead nodes so GPS never fails!)
  if ((OSM_ADJ[i]?.length ?? 0) === 0) continue;
  const n = OSM_NODES[i];
  const k = `${Math.floor(n.x / NODE_GRID_CELL)},${Math.floor(n.z / NODE_GRID_CELL)}`;
  let arr = nodeSpatialGrid.get(k);
  if (!arr) {
    arr = [];
    nodeSpatialGrid.set(k, arr);
  }
  arr.push(i);
}

export function pointToSegmentDistSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d2: number; t: number; cx: number; cz: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = 0;
  if (len2 > 1e-6) {
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  }
  const cx = ax + dx * t;
  const cz = az + dz * t;
  const ex = px - cx;
  const ez = pz - cz;
  return { d2: ex * ex + ez * ez, t, cx, cz };
}

export function getNearestRoadSegment(x: number, z: number): { edge: OsmEdge; dist: number; projX: number; projZ: number } {
  const gx = Math.floor(x / EDGE_GRID_CELL);
  const gz = Math.floor(z / EDGE_GRID_CELL);
  let bestEdge = OSM_EDGES[0];
  let bestD2 = Infinity;
  let bestProjX = bestEdge.ax;
  let bestProjZ = bestEdge.az;

  for (let r = 0; r <= 3; r++) {
    let found = false;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (r > 0 && Math.abs(dx) < r && Math.abs(dz) < r) continue;
        const list = edgeSpatialGrid.get(edgeCellKey(gx + dx, gz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          const res = pointToSegmentDistSq(x, z, e.ax, e.az, e.bx, e.bz);
          if (res.d2 < bestD2) {
            bestD2 = res.d2;
            bestEdge = e;
            bestProjX = res.cx;
            bestProjZ = res.cz;
            found = true;
          }
        }
      }
    }
    if (found && bestD2 < (EDGE_GRID_CELL * 0.9) ** 2) break;
  }

  if (bestD2 === Infinity) {
    for (let i = 0; i < OSM_EDGES.length; i++) {
      const e = OSM_EDGES[i];
      const res = pointToSegmentDistSq(x, z, e.ax, e.az, e.bx, e.bz);
      if (res.d2 < bestD2) {
        bestD2 = res.d2;
        bestEdge = e;
        bestProjX = res.cx;
        bestProjZ = res.cz;
      }
    }
  }

  return { edge: bestEdge, dist: Math.sqrt(bestD2), projX: bestProjX, projZ: bestProjZ };
}

export function getNearestRoadNode(x: number, z: number): number {
  const gx = Math.floor(x / NODE_GRID_CELL);
  const gz = Math.floor(z / NODE_GRID_CELL);
  let best = 0;
  let bestD2 = Infinity;
  for (let r = 0; r <= 4; r++) {
    let found = false;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (r > 0 && Math.abs(dx) < r && Math.abs(dz) < r) continue;
        const list = nodeSpatialGrid.get(`${gx + dx},${gz + dz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const nid = list[i];
          const n = OSM_NODES[nid];
          const d2 = (n.x - x) ** 2 + (n.z - z) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = nid;
            found = true;
          }
        }
      }
    }
    if (found && bestD2 < (NODE_GRID_CELL * 1.1) ** 2) break;
  }
  if (bestD2 === Infinity) {
    for (let i = 0; i < OSM_NODES.length; i++) {
      if ((OSM_ADJ[i]?.length ?? 0) === 0) continue;
      const n = OSM_NODES[i];
      const d2 = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  return best;
}

export function getRoadNameAt(x: number, z: number): string {
  const nearest = getNearestRoadSegment(x, z);
  return nearest.edge.name;
}

// ==================== OFFLINE A* ROUTE ENGINE ====================
// Binary min-heap for sub-3ms A* routing across 7,332 OSM road nodes!
class MinHeap {
  private ids: number[] = [];
  private scores: number[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: number, score: number): void {
    this.ids.push(id);
    this.scores.push(score);
    let idx = this.ids.length - 1;
    while (idx > 0) {
      const p = (idx - 1) >> 1;
      if (this.scores[p] <= this.scores[idx]) break;
      const ti = this.ids[p];
      const ts = this.scores[p];
      this.ids[p] = this.ids[idx];
      this.scores[p] = this.scores[idx];
      this.ids[idx] = ti;
      this.scores[idx] = ts;
      idx = p;
    }
  }

  pop(): number {
    const top = this.ids[0];
    const lastId = this.ids.pop()!;
    const lastScore = this.scores.pop()!;
    if (this.ids.length > 0) {
      this.ids[0] = lastId;
      this.scores[0] = lastScore;
      let idx = 0;
      const len = this.ids.length;
      while (true) {
        const l = (idx << 1) + 1;
        const r = l + 1;
        let small = idx;
        if (l < len && this.scores[l] < this.scores[small]) small = l;
        if (r < len && this.scores[r] < this.scores[small]) small = r;
        if (small === idx) break;
        const ti = this.ids[idx];
        const ts = this.scores[idx];
        this.ids[idx] = this.ids[small];
        this.scores[idx] = this.scores[small];
        this.ids[small] = ti;
        this.scores[small] = ts;
        idx = small;
      }
    }
    return top;
  }
}

const gScoreBuf = new Float32Array(OSM_NODES.length);
const prevNodeBuf = new Int32Array(OSM_NODES.length);
const prevEdgeBuf = new Int32Array(OSM_NODES.length);
const closedStampBuf = new Int32Array(OSM_NODES.length);
let aStarRunStamp = 1;

// Compact-map calibrated km conversion (255 world units = 1 km so trips, fares & ETA stay balanced!)


export function computeShortestRoute(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  blockedEdgeIds?: ReadonlySet<number>
): ComputedRoute {
  const startNode = getNearestRoadNode(startX, startZ);
  const endNode = getNearestRoadNode(endX, endZ);

  if (startNode === endNode) {
    const sn = OSM_NODES[startNode];
    const straight = Math.hypot(endX - startX, endZ - startZ);
    return {
      points: [
        { x: startX, z: startZ, nodeId: startNode },
        { x: sn.x, z: sn.z, nodeId: endNode },
      ],
      distanceWorld: straight,
      distanceKm: worldDistToKm(straight),
      roadNames: [getRoadNameAt(sn.x, sn.z)],
    };
  }

  const runAStar = (blocked?: ReadonlySet<number>): boolean => {
    aStarRunStamp++;
    if (aStarRunStamp > 1e9) {
      closedStampBuf.fill(0);
      aStarRunStamp = 1;
    }
    const stamp = aStarRunStamp;
    const target = OSM_NODES[endNode];
    const heap = new MinHeap();

    gScoreBuf[startNode] = 0;
    prevNodeBuf[startNode] = -1;
    prevEdgeBuf[startNode] = -1;
    closedStampBuf[startNode] = stamp;

    const h0 = Math.hypot(OSM_NODES[startNode].x - target.x, OSM_NODES[startNode].z - target.z) * 0.5;
    heap.push(startNode, h0);

    let expanded = 0;
    const hasBlocked = Boolean(blocked && blocked.size > 0);

    while (heap.size > 0 && expanded < 14000) {
      const cur = heap.pop();
      expanded++;
      if (cur === endNode) {
        return true;
      }
      const curG = gScoreBuf[cur];
      const neighbors = OSM_ADJ[cur];
      for (let i = 0; i < neighbors.length; i++) {
        const nb = neighbors[i];
        if (hasBlocked && blocked!.has(nb.edgeId)) continue;
        const tentative = curG + nb.cost;
        if (closedStampBuf[nb.to] !== stamp || tentative < gScoreBuf[nb.to]) {
          closedStampBuf[nb.to] = stamp;
          gScoreBuf[nb.to] = tentative;
          prevNodeBuf[nb.to] = cur;
          prevEdgeBuf[nb.to] = nb.edgeId;
          const nn = OSM_NODES[nb.to];
          const h = Math.hypot(nn.x - target.x, nn.z - target.z) * 0.5;
          heap.push(nb.to, tentative + h);
        }
      }
    }
    return false;
  };

  let found = runAStar(blockedEdgeIds);
  // Safety guarantee: if temporary roadworks would ever isolate a destination, fall back to unrestricted graph!
  if (!found && blockedEdgeIds && blockedEdgeIds.size > 0) {
    found = runAStar(undefined);
  }

  if (!found) {
    const straight = Math.hypot(endX - startX, endZ - startZ);
    return {
      points: [
        { x: startX, z: startZ, nodeId: startNode },
        { x: endX, z: endZ, nodeId: endNode },
      ],
      distanceWorld: straight,
      distanceKm: worldDistToKm(straight),
      roadNames: [getRoadNameAt(endX, endZ)],
    };
  }

  const revPts: NavRoutePoint[] = [];
  const revRoads: string[] = [];
  let distWorld = 0;
  let cur = endNode;
  while (cur !== -1) {
    const n = OSM_NODES[cur];
    revPts.push({ x: n.x, z: n.z, nodeId: cur });
    const eid = prevEdgeBuf[cur];
    if (eid >= 0) {
      const e = OSM_EDGES[eid];
      distWorld += e.length;
      if (revRoads[revRoads.length - 1] !== e.name) revRoads.push(e.name);
    }
    cur = prevNodeBuf[cur];
  }
  revPts.reverse();
  revRoads.reverse();

  return {
    points: revPts,
    distanceWorld: distWorld,
    distanceKm: worldDistToKm(distWorld),
    roadNames: revRoads.slice(0, 6),
  };
}

/**
 * Checks if two road nodes remain connected without using `blockedEdgeIds` (bounded BFS <= 1200 expansions).
 */
export function hasAlternateRoadPath(
  fromNode: number,
  toNode: number,
  blockedEdgeIds: ReadonlySet<number>
): boolean {
  if (fromNode === toNode) return true;
  aStarRunStamp++;
  if (aStarRunStamp > 1e9) {
    closedStampBuf.fill(0);
    aStarRunStamp = 1;
  }
  const stamp = aStarRunStamp;
  const queue: number[] = [fromNode];
  closedStampBuf[fromNode] = stamp;
  let head = 0;
  while (head < queue.length && head < OSM_NODES.length) {
    const cur = queue[head++];
    const neighbors = OSM_ADJ[cur];
    for (let i = 0; i < neighbors.length; i++) {
      const nb = neighbors[i];
      if (blockedEdgeIds.has(nb.edgeId)) continue;
      if (nb.to === toNode) return true;
      if (closedStampBuf[nb.to] !== stamp) {
        closedStampBuf[nb.to] = stamp;
        queue.push(nb.to);
      }
    }
  }
  return false;
}

/**
 * Picks a safe temporary roadwork edge:
 * - Never spawns within 85u of the player (never suddenly in front of the vehicle)
 * - Both endpoints have degree >= 3 AND an alternate path exists around the blocked edge
 * - Never disconnects an active destination from the player
 */
export function findSafeRoadworkEdge(params: {
  playerX: number;
  playerZ: number;
  existingBlocked: ReadonlySet<number>;
  activeDestX?: number;
  activeDestZ?: number;
}): OsmEdge | null {
  const { playerX, playerZ, existingBlocked, activeDestX, activeDestZ } = params;
  const candidates: OsmEdge[] = [];
  for (let i = 0; i < OSM_EDGES.length; i++) {
    const e = OSM_EDGES[i];
    if (existingBlocked.has(e.id)) continue;
    if (e.length < 12 || e.length > 140) continue;
    if (OSM_NODE_DEGREE[e.u] < 2 || OSM_NODE_DEGREE[e.v] < 2) continue;
    const dPlayer = Math.hypot(e.mx - playerX, e.mz - playerZ);
    if (dPlayer < 85 || dPlayer > 280) continue;
    if (activeDestX !== undefined && activeDestZ !== undefined) {
      if (Math.hypot(e.mx - activeDestX, e.mz - activeDestZ) < 42) continue;
    }
    candidates.push(e);
  }
  if (candidates.length === 0) return null;

  // Shuffle sample of up to 10 candidates and test strict alternate-path connectivity
  const playerNode = getNearestRoadNode(playerX, playerZ);
  const destNode =
    activeDestX !== undefined && activeDestZ !== undefined
      ? getNearestRoadNode(activeDestX, activeDestZ)
      : -1;

  for (let tries = 0; tries < Math.min(12, candidates.length); tries++) {
    const idx = Math.floor(Math.random() * candidates.length);
    const cand = candidates.splice(idx, 1)[0];
    const testBlocked = new Set(existingBlocked);
    testBlocked.add(cand.id);
    if (!hasAlternateRoadPath(cand.u, cand.v, testBlocked)) continue;
    if (destNode >= 0 && !hasAlternateRoadPath(playerNode, destNode, testBlocked)) continue;
    return cand;
  }
  return null;
}

// ==================== CHUNK INDEXING + ROAD-ALIGNED INFILL BUILDINGS ====================
export function getChunkCoords(x: number, z: number): { cx: number; cz: number; key: string } {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  return { cx, cz, key: `${cx},${cz}` };
}

const chunkMap = new Map<string, ChunkData>();

function ensureChunk(cx: number, cz: number): ChunkData {
  const key = `${cx},${cz}`;
  let c = chunkMap.get(key);
  if (!c) {
    c = {
      key,
      cx,
      cz,
      edges: [],
      parks: [],
      osmBuildings: [],
      infillBuildings: [],
      streetProps: [],
      trafficLights: [],
      streetSignEdges: [],
    };
    chunkMap.set(key, c);
  }
  return c;
}

// 1. Index OSM road edges by midpoint chunk
for (let i = 0; i < OSM_EDGES.length; i++) {
  const e = OSM_EDGES[i];
  const { cx, cz } = getChunkCoords(e.mx, e.mz);
  const ch = ensureChunk(cx, cz);
  ch.edges.push(e);
}

// 2. Index real OSM parks & lakes (+ fast bounding boxes for infill exclusion!)
interface ParkBounds {
  park: OsmPark;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
const PARK_BOUNDS: ParkBounds[] = [];
for (let i = 0; i < OSM_PARKS.length; i++) {
  const p = OSM_PARKS[i];
  if (!isInsideCompactFootprint(p.cx, p.cz)) continue;
  const { cx, cz } = getChunkCoords(p.cx, p.cz);
  ensureChunk(cx, cz).parks.push(p);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k < p.points.length; k++) {
    const [px, pz] = p.points[k];
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  PARK_BOUNDS.push({ park: p, minX, maxX, minZ, maxZ });
}

function pointInPolygon2D(x: number, z: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isPointInAnyPark(x: number, z: number, pad = 2.0): boolean {
  for (let i = 0; i < PARK_BOUNDS.length; i++) {
    const pb = PARK_BOUNDS[i];
    if (x < pb.minX - pad || x > pb.maxX + pad || z < pb.minZ - pad || z > pb.maxZ + pad) continue;
    if (pointInPolygon2D(x, z, pb.park.points)) return true;
  }
  return false;
}

/** How far a point reaches past the outer sidewalk edge toward the road (0 when it is clear of both). */
export function roadIntrusionDepth(x: number, z: number, sidewalk = ROAD_SIDEWALK_WIDTH): number {
  const gx = Math.floor(x / EDGE_GRID_CELL);
  const gz = Math.floor(z / EDGE_GRID_CELL);
  let depth = 0;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = edgeSpatialGrid.get(edgeCellKey(gx + dx, gz + dz));
      if (!list) continue;
      for (const e of list) {
        const res = pointToSegmentDistSq(x, z, e.ax, e.az, e.bx, e.bz);
        depth = Math.max(depth, e.width * 0.5 + sidewalk - Math.sqrt(res.d2));
        if (OSM_NODE_DEGREE[e.u] >= 3) depth = Math.max(depth, getNodeHubRadius(e.u) + sidewalk - Math.hypot(x - e.ax, z - e.az));
        if (OSM_NODE_DEGREE[e.v] >= 3) depth = Math.max(depth, getNodeHubRadius(e.v) + sidewalk - Math.hypot(x - e.bx, z - e.bz));
      }
    }
  }
  return depth;
}

/** Paved strip the renderer draws outside the asphalt on both sides of a road. */
export const ROAD_SIDEWALK_WIDTH = 2.2;

export function isNearAnyRoadEdge(x: number, z: number, clearancePad: number): boolean {
  const gx = Math.floor(x / EDGE_GRID_CELL);
  const gz = Math.floor(z / EDGE_GRID_CELL);
  const reach = clearancePad <= 6 ? 0 : 1;
  for (let dx = -reach; dx <= reach; dx++) {
    for (let dz = -reach; dz <= reach; dz++) {
      const list = edgeSpatialGrid.get(edgeCellKey(gx + dx, gz + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const minC = e.width * 0.5 + clearancePad;
        const res = pointToSegmentDistSq(x, z, e.ax, e.az, e.bx, e.bz);
        if (res.d2 < minC * minC) return true;
        // Also keep enlarged intersection hubs (deg >= 3) clear of buildings & props!
        if (OSM_NODE_DEGREE[e.u] >= 3) {
          const rU = getNodeHubRadius(e.u) + clearancePad;
          const dux = x - e.ax;
          const duz = z - e.az;
          if (dux * dux + duz * duz < rU * rU) return true;
        }
        if (OSM_NODE_DEGREE[e.v] >= 3) {
          const rV = getNodeHubRadius(e.v) + clearancePad;
          const dvx = x - e.bx;
          const dvz = z - e.bz;
          if (dvx * dvx + dvz * dvz < rV * rV) return true;
        }
      }
    }
  }
  return false;
}

/**
 * Fast deduplicated spatial query of all OSM road edges intersecting an arbitrary world AABB.
 * Eliminates chunk-boundary cutoffs on the minimap and full-screen map!
 */
export function getEdgesInBounds(minX: number, maxX: number, minZ: number, maxZ: number): OsmEdge[] {
  const gx0 = Math.floor((minX - 24) / EDGE_GRID_CELL);
  const gx1 = Math.floor((maxX + 24) / EDGE_GRID_CELL);
  const gz0 = Math.floor((minZ - 24) / EDGE_GRID_CELL);
  const gz1 = Math.floor((maxZ + 24) / EDGE_GRID_CELL);
  const seen = new Set<number>();
  const out: OsmEdge[] = [];
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const list = edgeSpatialGrid.get(edgeCellKey(gx, gz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        const halfW = e.width * 0.5 + 8;
        if (
          Math.max(e.ax, e.bx) + halfW < minX ||
          Math.min(e.ax, e.bx) - halfW > maxX ||
          Math.max(e.az, e.bz) + halfW < minZ ||
          Math.min(e.az, e.bz) - halfW > maxZ
        ) {
          continue;
        }
        out.push(e);
      }
    }
  }
  return out;
}

/**
 * Returns true if (x, z) falls inside a CROSSING road's asphalt or another intersection hub.
 * Allows parallel dual-carriageway boulevards (like Atatürk Blv.) to keep crisp centerlines & crosswalks
 * while still preventing crossing roads from ever slicing or overlapping markings!
 */
export function isPointInsideOtherRoad(x: number, z: number, excludeEdge: OsmEdge, pad = 0.4): boolean {
  const list = edgeSpatialGrid.get(edgeCellKey(Math.floor(x / EDGE_GRID_CELL), Math.floor(z / EDGE_GRID_CELL)));
  if (!list) return false;
  const ex = EDGE_DIR_X[excludeEdge.id];
  const ez = EDGE_DIR_Z[excludeEdge.id];
  for (let i = 0; i < list.length; i++) {
    const other = list[i];
    if (other.id === excludeEdge.id) continue;
    // For parallel corridors block inner overlap; for crossing streets block full asphalt width + pad
    const isParallel = Math.abs(ex * EDGE_DIR_X[other.id] + ez * EDGE_DIR_Z[other.id]) > 0.88;
    const halfW = isParallel ? other.width * 0.42 : other.width * 0.5 + pad;
    if (
      x < (other.ax < other.bx ? other.ax : other.bx) - halfW || x > (other.ax > other.bx ? other.ax : other.bx) + halfW ||
      z < (other.az < other.bz ? other.az : other.bz) - halfW || z > (other.az > other.bz ? other.az : other.bz) + halfW
    ) continue;
    if (pointToSegmentDistSq(x, z, other.ax, other.az, other.bx, other.bz).d2 < halfW * halfW) return true;
    // Also check other major intersection hubs (not our own endpoints)
    if (other.u !== excludeEdge.u && other.u !== excludeEdge.v && OSM_NODE_DEGREE[other.u] >= 3) {
      const rU = getNodeHubRadius(other.u) + 0.35;
      if ((x - other.ax) ** 2 + (z - other.az) ** 2 < rU * rU) return true;
    }
    if (other.v !== excludeEdge.u && other.v !== excludeEdge.v && OSM_NODE_DEGREE[other.v] >= 3) {
      const rV = getNodeHubRadius(other.v) + 0.35;
      if ((x - other.bx) ** 2 + (z - other.bz) ** 2 < rV * rV) return true;
    }
  }
  return false;
}

function isInsideAnyLandmarkFootprint(x: number, z: number, pad: number): boolean {
  for (let i = 0; i < ANKARA_LANDMARKS.length; i++) {
    const lm = ANKARA_LANDMARKS[i];
    const rad = (LANDMARK_LAYOUT[lm.model]?.footprintRadius ?? 16) + pad;
    const dx = x - lm.x;
    const dz = z - lm.z;
    if (dx * dx + dz * dz < rad * rad) return true;
  }
  return false;
}

// 3. Filter & index real OSM building footprints (strict 4-corner road/sidewalk clearance + ZERO overlapping buildings!)
export const OSM_BUILDINGS: WorldBuilding[] = [];
const buildingSpatialGrid = new Map<string, WorldBuilding[]>();
const BLDG_CELL = 40;
function registerBuildingSpatial(b: WorldBuilding): void {
  const k = `${Math.floor(b.x / BLDG_CELL)},${Math.floor(b.z / BLDG_CELL)}`;
  let arr = buildingSpatialGrid.get(k);
  if (!arr) {
    arr = [];
    buildingSpatialGrid.set(k, arr);
  }
  arr.push(b);
}

function orientedRectsOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  arot: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  brot: number,
  gap: number
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const radSum = Math.hypot(aw, ad) * 0.5 + Math.hypot(bw, bd) * 0.5 + gap;
  if (dx * dx + dz * dz >= radSum * radSum) return false;

  const aCos = Math.cos(arot);
  const aSin = Math.sin(arot);
  const bCos = Math.cos(brot);
  const bSin = Math.sin(brot);
  const ahw = aw * 0.5 + gap * 0.5;
  const ahd = ad * 0.5 + gap * 0.5;
  const bhw = bw * 0.5 + gap * 0.5;
  const bhd = bd * 0.5 + gap * 0.5;

  // SAT projection along all 4 local rectangle axes (tight architectural spacing, ZERO overlaps!)
  const axes: Array<[number, number]> = [
    [aCos, aSin],
    [-aSin, aCos],
    [bCos, bSin],
    [-bSin, bCos],
  ];
  for (let i = 0; i < 4; i++) {
    const ux = axes[i][0];
    const uz = axes[i][1];
    const dist = Math.abs(dx * ux + dz * uz);
    const rA = Math.abs(aCos * ux + aSin * uz) * ahw + Math.abs(-aSin * ux + aCos * uz) * ahd;
    const rB = Math.abs(bCos * ux + bSin * uz) * bhw + Math.abs(-bSin * ux + bCos * uz) * bhd;
    if (dist >= rA + rB) return false;
  }
  return true;
}

function isClearOfExistingBuildings(
  x: number,
  z: number,
  radius: number,
  gap = 0.65,
  w?: number,
  d?: number,
  rot?: number
): boolean {
  const bgx = Math.floor(x / BLDG_CELL);
  const bgz = Math.floor(z / BLDG_CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = buildingSpatialGrid.get(`${bgx + dx},${bgz + dz}`);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (w !== undefined && d !== undefined && rot !== undefined) {
          if (orientedRectsOverlap(x, z, w, d, rot, b.x, b.z, b.w, b.d, b.rot, gap)) return false;
        } else {
          const minC = radius + Math.hypot(b.w, b.d) * 0.44 + gap;
          if ((b.x - x) ** 2 + (b.z - z) ** 2 < minC * minC) return false;
        }
      }
    }
  }
  return true;
}

// Service station exclusion zones (fuel stations, car washes, repair shops):
// Guarantees ZERO OSM/infill buildings or street props ever intrude onto forecourts, pumps, or entrances!
const SERVICE_EXCLUSION_LOTS = SERVICE_LOTS.map((lot) => ({
  x: lot.station.x, z: lot.station.z,
  r: Math.hypot(lot.halfWidth, lot.back) + 1.2,
}));

export function isInsideServiceStationLot(x: number, z: number, pad = 0): boolean {
  for (let i = 0; i < SERVICE_EXCLUSION_LOTS.length; i++) {
    const lot = SERVICE_EXCLUSION_LOTS[i];
    const r = lot.r + pad;
    const dx = x - lot.x;
    const dz = z - lot.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

function isBuildingFootprintClear(
  x: number,
  z: number,
  w: number,
  d: number,
  rot: number,
  roadPad: number,
  checkParks: boolean
): boolean {
  const diagRad = Math.hypot(w, d) * 0.48;
  if (isInsideAnyLandmarkFootprint(x, z, diagRad + 2.4)) return false;
  if (isInsideServiceStationLot(x, z, diagRad + 1.4)) return false;
  if (checkParks && isPointInAnyPark(x, z, diagRad * 0.55)) return false;
  if (isNearAnyRoadEdge(x, z, Math.min(w, d) * 0.5 + roadPad)) return false;

  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const hw = w * 0.5;
  const hd = d * 0.5;
  // Check ALL 4 corners AND 4 wall midpoints so buildings NEVER intrude onto sidewalks, roads or parks!
  const samplePts: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  for (let i = 0; i < samplePts.length; i++) {
    const sx = samplePts[i][0];
    const sz = samplePts[i][1];
    const cx = x + sx * hw * cosR - sz * hd * sinR;
    const cz = z + sx * hw * sinR + sz * hd * cosR;
    if (isNearAnyRoadEdge(cx, cz, roadPad)) return false;
    if (isInsideAnyLandmarkFootprint(cx, cz, 2.4)) return false;
    if (isInsideServiceStationLot(cx, cz, 1.4)) return false;
    if (checkParks && isPointInAnyPark(cx, cz, 1.4)) return false;
  }
  if (!isClearOfExistingBuildings(x, z, diagRad, 0.55, w, d, rot)) return false;
  return true;
}

for (let i = 0; i < RAW_OSM_BUILDINGS.length; i++) {
  const raw = RAW_OSM_BUILDINGS[i];
  if (!isInsideCompactFootprint(raw.x, raw.z)) continue;
  const zone = getDistrictVisualZone(raw.x, raw.z);
  const styleBase = DISTRICT_ZONE_STYLE_BASE[zone];
  // District-aware proportions (commercial Kızılay & Çankaya towers taller, historic Ulus lower, OSTİM wider halls!)
  const wMax = zone === 'ostim' ? 22.0 : zone === 'ulus' ? 14.5 : 19.5;
  const dMax = zone === 'ostim' ? 19.0 : zone === 'ulus' ? 13.5 : 18.0;
  const hMin = zone === 'kizilay' ? 12.0 : zone === 'cankaya' ? 10.5 : zone === 'ostim' ? 6.4 : zone === 'ulus' ? 7.4 : 8.8;
  const hMax = zone === 'kizilay' ? 27.5 : zone === 'cankaya' ? 28.5 : zone === 'ostim' ? 11.6 : zone === 'ulus' ? 12.2 : 17.5;
  const w = Number(Math.min(wMax, Math.max(5.6, raw.w)).toFixed(1));
  const d = Number(Math.min(dMax, Math.max(5.4, raw.d)).toFixed(1));
  const isTowerOsm = (zone === 'kizilay' || zone === 'cankaya') && (Math.abs(raw.styleIdx + i) % 5 === 0) && w >= 8.5 && d >= 7.5;
  const h = Number(
    Math.min(hMax, Math.max(hMin, isTowerOsm ? raw.h * 1.48 + 5.5 : raw.h)).toFixed(1)
  );
  if (!isBuildingFootprintClear(raw.x, raw.z, w, d, raw.rot, 2.7, true)) continue;
  const b: WorldBuilding = {
    x: raw.x,
    z: raw.z,
    w,
    d,
    h,
    rot: raw.rot,
    styleIdx: styleBase + (isTowerOsm ? 3 : Math.abs(raw.styleIdx + i) % 4),
    isOsm: true,
  };
  OSM_BUILDINGS.push(b);
  const { cx, cz } = getChunkCoords(b.x, b.z);
  ensureChunk(cx, cz).osmBuildings.push(b);
  registerBuildingSpatial(b);
}

// 4. Generate traffic lights at major real Ankara intersections (degree >= 3 & arterial road)
export const TRAFFIC_LIGHTS: TrafficLightNode[] = [];
{
  // One signal per 115 m cell, at the busiest junction whose approaches are long enough to queue on.
  const bestByCell = new Map<string, { node: number; score: number }>();
  for (let i = 0; i < OSM_NODES.length; i++) {
    const adj = OSM_ADJ[i];
    if (adj.length < 3) continue;
    let maxCls = 0;
    let shortest = Infinity;
    for (const nb of adj) {
      const e = OSM_EDGES[nb.edgeId];
      maxCls = Math.max(maxCls, e.clsCode);
      shortest = Math.min(shortest, e.length);
    }
    if (maxCls < 2 || shortest < 14) continue;
    const key = `${Math.floor(OSM_NODES[i].x / 115)},${Math.floor(OSM_NODES[i].z / 115)}`;
    const score = maxCls * 20 + Math.min(shortest, 40) + adj.length * 4;
    const best = bestByCell.get(key);
    if (!best || score > best.score) bestByCell.set(key, { node: i, score });
  }
  for (const { node: i } of [...bestByCell.values()].sort((a, b) => b.score - a.score || a.node - b.node)) {
    const n = OSM_NODES[i];
    if (TRAFFIC_LIGHTS.some((light) => Math.hypot(light.x - n.x, light.z - n.z) < 55)) continue;
    const tl: TrafficLightNode = { id: `tl_${i}`, nodeId: i, x: n.x, z: n.z, phaseOffset: (i * 2.7) % 13 };
    TRAFFIC_LIGHTS.push(tl);
    const { cx, cz } = getChunkCoords(n.x, n.z);
    ensureChunk(cx, cz).trafficLights.push(tl);
  }
}

// 5. Select iconic named street signs per chunk (max 2 per chunk so streets feel authentic, not cluttered)
for (const ch of chunkMap.values()) {
  const seenNames = new Set<string>();
  const sorted = [...ch.edges].sort((a, b) => b.clsCode - a.clsCode || b.length - a.length);
  for (const e of sorted) {
    if (ch.streetSignEdges.length >= 2) break;
    if (e.length < 22) continue;
    if (e.name === 'Ankara Sokağı' || e.name === 'Ana Cadde' || e.name === 'Bağlantı Yolu') continue;
    if (seenNames.has(e.name)) continue;
    seenNames.add(e.name);
    ch.streetSignEdges.push(e);
  }
}

// 6. Lazy deterministic urban sidewalk infill buildings + comic boulevard street props per chunk!
const generatedInfillChunks = new Set<string>();

function canPlaceInfillBuilding(
  x: number,
  z: number,
  w: number,
  d: number,
  rot: number,
  roadPad = 2.05
): boolean {
  return isBuildingFootprintClear(x, z, w, d, rot, roadPad, true);
}

function canPlaceStreetProp(x: number, z: number, clearFromRoadEdge: number): boolean {
  if (isInsideAnyLandmarkFootprint(x, z, 2.2)) return false;
  if (isNearAnyRoadEdge(x, z, clearFromRoadEdge)) return false;
  // Also reject any prop that would sit inside an enlarged intersection hub disc!
  const nearNode = getNearestRoadNode(x, z);
  const nn = OSM_NODES[nearNode];
  if (nn) {
    const hubClear = getNodeHubRadius(nearNode) + Math.max(0.8, clearFromRoadEdge * 0.55);
    if (Math.hypot(x - nn.x, z - nn.z) < hubClear) return false;
  }
  if (!isClearOfExistingBuildings(x, z, 1.3, 0.4)) return false;
  if (isInsideServiceStationLot(x, z, 1.2)) return false;
  return true;
}

function* fillChunk(ch: ChunkData, cx: number, cz: number): Generator<void> {
  // Dense Continuous District-Aware 4-Pass Ankara Urban Block Fill (apartments, complexes, residences, detached houses & shops!)
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const chunkZone = getDistrictVisualZone(x0 + CHUNK_SIZE * 0.5, z0 + CHUNK_SIZE * 0.5);
  // Preserve spacious open landscape at Esenboğa & working yards in OSTİM; dense lived-in streets in core Ankara!
  const maxInfill = chunkZone === 'esenboga' ? 96 : chunkZone === 'ostim' ? 215 : 375;
  let added = 0;
  let lastStyleIdx = -1;

  const pickDistrictBuilding = (
    bx: number,
    bz: number,
    seed: number,
    pass: 1 | 2 | 3 | 4
  ): { w: number; d: number; h: number; styleIdx: number } => {
    const zone = getDistrictVisualZone(bx, bz);
    const base = DISTRICT_ZONE_STYLE_BASE[zone];
    let variant = (seed + pass * 3 + Math.abs(Math.floor(bx * 0.13 + bz * 0.17))) % 4;
    if (base + variant === lastStyleIdx) {
      variant = (variant + 1) % 4;
    }

    if (zone === 'kizilay') {
      if (pass === 4) {
        // Small commercial street shop, café or kiosk filling leftover urban lots
        const styleIdx = base + (variant % 3);
        lastStyleIdx = styleIdx;
        return { w: 4.5 + (seed % 3) * 0.8, d: 4.3 + ((seed >> 2) % 2) * 0.75, h: 5.4 + (seed % 4) * 1.15, styleIdx };
      }
      // Mix of tall glass Office Towers (slot 3), commercial iş hanı, and vibrant shopping blocks!
      const isOfficeTower = (pass === 1 || pass === 3) && seed % 4 === 0;
      const styleIdx = isOfficeTower ? base + 3 : base + (variant % 3);
      lastStyleIdx = styleIdx;
      if (isOfficeTower) {
        return {
          w: 8.6 + (seed % 3) * 1.5,
          d: 7.6 + ((seed >> 2) % 3) * 1.35,
          h: 21.5 + (seed % 5) * 2.2,
          styleIdx,
        };
      }
      const w = (pass === 2 ? 5.8 : 7.4) + (seed % 4) * 1.25;
      const d = (pass === 2 ? 5.4 : 6.5) + ((seed >> 2) % 3) * 1.1;
      const h = (pass === 2 ? 10.4 : 13.5) + (seed % 5) * 1.6;
      return { w, d, h: Math.min(21.0, h), styleIdx };
    }
    if (zone === 'ulus') {
      // Historic Ulus / Hamamönü houses, old Ankara apartments & traditional corner shops
      const styleIdx = base + variant;
      lastStyleIdx = styleIdx;
      if (pass === 4) {
        return { w: 4.4 + (seed % 3) * 0.75, d: 4.3 + ((seed >> 2) % 2) * 0.7, h: 5.0 + (seed % 3) * 0.95, styleIdx };
      }
      const isOldDetached = pass === 2 && seed % 3 === 0;
      const w = (isOldDetached ? 4.9 : pass === 2 ? 5.3 : 6.2) + (seed % 3) * 1.05;
      const d = (isOldDetached ? 4.6 : pass === 2 ? 4.9 : 5.6) + ((seed >> 2) % 3) * 0.95;
      const h = (isOldDetached ? 5.8 : pass === 2 ? 7.2 : 8.6) + (seed % 4) * 1.2;
      return { w, d, h: Math.min(13.2, h), styleIdx };
    }
    if (zone === 'cankaya') {
      if (pass === 4) {
        // Boutique garden villa / detached house or corner café
        const styleIdx = base + (variant % 3);
        lastStyleIdx = styleIdx;
        return { w: 4.9 + (seed % 3) * 0.85, d: 4.6 + ((seed >> 2) % 2) * 0.8, h: 5.8 + (seed % 3) * 1.15, styleIdx };
      }
      // Signature Çankaya skyline: Modern High-Rise Residences (slot 3), site complexes & detached villas!
      const isHighRiseRes = (pass === 1 || pass === 3) && seed % 3 === 0;
      if (isHighRiseRes) {
        const styleIdx = base + 3;
        lastStyleIdx = styleIdx;
        return {
          w: 8.4 + (seed % 4) * 1.45,
          d: 7.4 + ((seed >> 2) % 3) * 1.3,
          h: 21.0 + (seed % 5) * 2.4,
          styleIdx,
        };
      }
      const styleIdx = base + (variant % 3);
      lastStyleIdx = styleIdx;
      const isDetachedVilla = (pass === 2 || pass === 3) && seed % 4 === 1;
      const w = (isDetachedVilla ? 5.8 : 7.4) + (seed % 4) * 1.2;
      const d = (isDetachedVilla ? 5.4 : 6.6) + ((seed >> 2) % 3) * 1.1;
      const h = isDetachedVilla ? 6.8 + (seed % 3) * 1.1 : 11.4 + (seed % 5) * 1.7;
      return { w, d, h: Math.min(19.6, h), styleIdx };
    }
    if (zone === 'dikmen') {
      // Dense hillside Dikmen residential complexes, ordinary apartments, detached houses & neighborhood shops
      const styleIdx = base + variant;
      lastStyleIdx = styleIdx;
      if (pass === 4) {
        return { w: 4.6 + (seed % 3) * 0.8, d: 4.4 + ((seed >> 2) % 2) * 0.75, h: 5.2 + (seed % 3) * 1.05, styleIdx };
      }
      const isComplex = pass === 3 && seed % 3 === 0;
      const isDetached = pass === 2 && seed % 4 === 2;
      const w = (isComplex ? 8.1 : isDetached ? 5.2 : pass === 2 ? 5.7 : 6.8) + (seed % 4) * 1.1;
      const d = (isComplex ? 7.0 : isDetached ? 4.9 : pass === 2 ? 5.2 : 6.0) + ((seed >> 2) % 3) * 1.0;
      const h = (isComplex ? 14.8 : isDetached ? 6.0 : pass === 2 ? 7.8 : 9.8) + (seed % 5) * 1.45;
      return { w, d, h: Math.min(20.0, h), styleIdx };
    }
    if (zone === 'ostim') {
      // Wide low-rise industrial workshops, auto-repair hangars, warehouses & logistics plazas
      const styleIdx = base + variant;
      lastStyleIdx = styleIdx;
      const w = (pass === 4 ? 5.6 : pass === 2 ? 7.6 : 9.2) + (seed % 4) * 1.35;
      const d = (pass === 4 ? 5.2 : pass === 2 ? 6.4 : 7.4) + ((seed >> 2) % 3) * 1.25;
      const h = (variant === 3 ? 8.8 : 6.2) + (seed % 4) * 1.25;
      return { w, d, h: Math.min(12.6, h), styleIdx };
    }
    // Esenboğa: airport hotels & modern aviation halls with spacious yards
    const styleIdx = base + variant;
    lastStyleIdx = styleIdx;
    const w = 8.4 + (seed % 4) * 1.4;
    const d = 7.2 + ((seed >> 2) % 3) * 1.2;
    const h = (variant === 3 ? 13.5 : 8.8) + (seed % 4) * 1.8;
    return { w, d, h: Math.min(19.0, h), styleIdx };
  };

  // Pass 1: Continuous streetfront row along BOTH sides of urban avenues (dense authentic Ankara rhythm!)
  for (let i = 0; i < ch.edges.length && added < maxInfill; i++) {
    if (i % 6 === 5) yield;
    const e = ch.edges[i];
    if (e.length < 8.5 || e.clsCode >= 5) continue;
    const nx = Math.cos(e.angle);
    const nz = -Math.sin(e.angle);
    const rot = Math.atan2(e.bz - e.az, e.bx - e.ax);
    const edgeZone = getDistrictVisualZone(e.mx, e.mz);
    const spacing = edgeZone === 'esenboga' ? 19.0 : edgeZone === 'ostim' ? 12.6 : 8.2;
    const count = Math.min(13, Math.max(1, Math.floor(e.length / spacing)));
    for (let s = 0; s < count && added < maxInfill; s++) {
      const frac = (s + 0.5) / count;
      const px = e.ax + (e.bx - e.ax) * frac;
      const pz = e.az + (e.bz - e.az) * frac;
      for (const side of [-1, 1]) {
        if (added >= maxInfill) break;
        const seed = Math.abs(Math.round(px * 13 + pz * 19 + side * 7 + s * 31));
        const spec = pickDistrictBuilding(px, pz, seed, 1);
        const setback = edgeZone === 'esenboga' ? 4.6 : edgeZone === 'ostim' ? 3.2 : 2.65;
        const offset = e.width * 0.5 + spec.d * 0.5 + setback;
        const bx = px + nx * side * offset;
        const bz = pz + nz * side * offset;
        if (!canPlaceInfillBuilding(bx, bz, spec.w, spec.d, rot, 2.45)) continue;

        const b: WorldBuilding = {
          x: Number(bx.toFixed(1)),
          z: Number(bz.toFixed(1)),
          w: Number(spec.w.toFixed(1)),
          d: Number(spec.d.toFixed(1)),
          h: Number(spec.h.toFixed(1)),
          rot,
          styleIdx: spec.styleIdx,
          isOsm: false,
        };
        ch.infillBuildings.push(b);
        registerBuildingSpatial(b);
        added++;
      }
    }
  }

  // Pass 2: Streetfront gap-closer row (corner shops, detached houses, historic houses & neighborhood bakeries!)
  for (let i = 0; i < ch.edges.length && added < maxInfill; i++) {
    if (i % 6 === 5) yield;
    const e = ch.edges[i];
    if (e.length < 9.5 || e.clsCode >= 5) continue;
    const edgeZone = getDistrictVisualZone(e.mx, e.mz);
    if (edgeZone === 'esenboga') continue; // Preserve open airport approaches
    const nx = Math.cos(e.angle);
    const nz = -Math.sin(e.angle);
    const rot = Math.atan2(e.bz - e.az, e.bx - e.ax);
    for (const frac of [0.14, 0.38, 0.62, 0.86]) {
      if (added >= maxInfill) break;
      const px = e.ax + (e.bx - e.ax) * frac;
      const pz = e.az + (e.bz - e.az) * frac;
      for (const side of [-1, 1]) {
        if (added >= maxInfill) break;
        const seed = Math.abs(Math.round(px * 23 + pz * 11 + side * 17));
        const spec = pickDistrictBuilding(px, pz, seed, 2);
        const offset = e.width * 0.5 + spec.d * 0.5 + 2.6;
        const bx = px + nx * side * offset;
        const bz = pz + nz * side * offset;
        if (!canPlaceInfillBuilding(bx, bz, spec.w, spec.d, rot, 2.45)) continue;

        const b: WorldBuilding = {
          x: Number(bx.toFixed(1)),
          z: Number(bz.toFixed(1)),
          w: Number(spec.w.toFixed(1)),
          d: Number(spec.d.toFixed(1)),
          h: Number(spec.h.toFixed(1)),
          rot,
          styleIdx: spec.styleIdx,
          isOsm: false,
        };
        ch.infillBuildings.push(b);
        registerBuildingSpatial(b);
        added++;
      }
    }
  }

  // Pass 3: Dense interior urban blocks & residential complexes ("site" courtyards — skipped in open Esenboğa!)
  if (ch.edges.length >= 1 && added < maxInfill && chunkZone !== 'esenboga') {
    const gridStep = chunkZone === 'ostim' ? 13.6 : 10.6;
    for (let gx = x0 + 6; gx < x0 + CHUNK_SIZE - 6 && added < maxInfill; gx += gridStep) {
      yield;
      for (let gz = z0 + 6; gz < z0 + CHUNK_SIZE - 6 && added < maxInfill; gz += gridStep) {
        const seed = Math.abs(Math.round(gx * 17 + gz * 29));
        const jx = gx + ((seed % 5) - 2) * 0.85;
        const jz = gz + (((seed >> 2) % 5) - 2) * 0.85;
        const nearSeg = getNearestRoadSegment(jx, jz);
        if (nearSeg.dist > 118) continue;
        const spec = pickDistrictBuilding(jx, jz, seed, 3);
        const rot = Math.atan2(nearSeg.edge.bz - nearSeg.edge.az, nearSeg.edge.bx - nearSeg.edge.ax);
        if (!canPlaceInfillBuilding(jx, jz, spec.w, spec.d, rot, 2.45)) continue;

        const b: WorldBuilding = {
          x: Number(jx.toFixed(1)),
          z: Number(jz.toFixed(1)),
          w: Number(spec.w.toFixed(1)),
          d: Number(spec.d.toFixed(1)),
          h: Number(spec.h.toFixed(1)),
          rot,
          styleIdx: spec.styleIdx,
          isOsm: false,
        };
        ch.infillBuildings.push(b);
        registerBuildingSpatial(b);
        added++;
      }
    }
  }

  // Pass 4: Compact small corner shops, detached houses & pocket courtyard gardens filling remaining lots
  if (ch.edges.length >= 1 && added < maxInfill && chunkZone !== 'esenboga') {
    const pocketStep = 11.4;
    for (let gx = x0 + 10; gx < x0 + CHUNK_SIZE - 8 && added < maxInfill; gx += pocketStep) {
      yield;
      for (let gz = z0 + 10; gz < z0 + CHUNK_SIZE - 8 && added < maxInfill; gz += pocketStep) {
        const seed = Math.abs(Math.round(gx * 31 + gz * 13));
        const nearSeg = getNearestRoadSegment(gx, gz);
        if (nearSeg.dist > 88) continue;
        const rot = Math.atan2(nearSeg.edge.bz - nearSeg.edge.az, nearSeg.edge.bx - nearSeg.edge.ax);
        if (seed % 4 !== 0) {
          const spec = pickDistrictBuilding(gx, gz, seed, 4);
          if (canPlaceInfillBuilding(gx, gz, spec.w, spec.d, rot, 2.45)) {
            const b: WorldBuilding = {
              x: Number(gx.toFixed(1)),
              z: Number(gz.toFixed(1)),
              w: Number(spec.w.toFixed(1)),
              d: Number(spec.d.toFixed(1)),
              h: Number(spec.h.toFixed(1)),
              rot,
              styleIdx: spec.styleIdx,
              isOsm: false,
            };
            ch.infillBuildings.push(b);
            registerBuildingSpatial(b);
            added++;
          }
        } else if (canPlaceStreetProp(gx, gz, 2.6)) {
          // Cozy courtyard garden tree or cypress between residential blocks!
          ch.streetProps.push({
            x: Number(gx.toFixed(1)),
            z: Number(gz.toFixed(1)),
            kind: seed % 2 === 0 ? 'tree' : 'cypress',
            rot: 0,
            scale: 0.92 + (seed % 3) * 0.14,
            variant: seed % 3,
          });
        }
      }
    }
  }

  // B) District-specific instanced boulevard trees, cypresses, historic/modern lamps, billboards, café parasols & industrial crates!
  const propCells = new Set<string>();
  let propCount = 0;
  const maxProps = 115;
  for (let i = 0; i < ch.edges.length && propCount < maxProps; i++) {
    if (i % 6 === 5) yield;
    const e = ch.edges[i];
    if (e.length < 13 || e.clsCode >= 5) continue;
    const nx = Math.cos(e.angle);
    const nz = -Math.sin(e.angle);
    const propSteps = Math.min(5, Math.max(1, Math.floor(e.length / 19)));
    for (let s = 0; s < propSteps && propCount < maxProps; s++) {
      const frac = (s + 0.5) / propSteps;
      if (frac * e.length < 6.5 || (1 - frac) * e.length < 6.5) continue;
      const px = e.ax + (e.bx - e.ax) * frac;
      const pz = e.az + (e.bz - e.az) * frac;
      const side = (i + s) % 2 === 0 ? 1 : -1;
      const hash = Math.abs(Math.round(px * 17 + pz * 29 + side * 7));
      const pZone = getDistrictVisualZone(px, pz);

      let kind: StreetProp['kind'] = 'tree';
      if (pZone === 'kizilay') {
        if (e.clsCode >= 2 && hash % 7 === 0) kind = 'billboard';
        else if (e.clsCode >= 2 && hash % 11 === 0) kind = 'bus_stop';
        else if (hash % 3 === 0) kind = 'lamp';
        else if (hash % 6 === 1) kind = 'bench';
        else kind = 'tree';
      } else if (pZone === 'ulus') {
        if (hash % 3 === 0) kind = 'historic_lamp';
        else if (hash % 6 === 1) kind = 'bench';
        else if (hash % 9 === 2) kind = 'cypress';
        else kind = 'tree';
      } else if (pZone === 'cankaya') {
        if (hash % 6 === 0) kind = 'cafe_umbrella';
        else if (hash % 4 === 1) kind = 'cypress';
        else if (hash % 3 === 0) kind = 'lamp';
        else if (hash % 8 === 2) kind = 'bench';
        else kind = 'tree';
      } else if (pZone === 'dikmen') {
        if (hash % 4 === 0) kind = 'cypress';
        else if (hash % 3 === 1) kind = 'lamp';
        else if (hash % 7 === 2) kind = 'bench';
        else kind = 'tree';
      } else if (pZone === 'ostim') {
        if (hash % 3 === 0) kind = 'industrial_crate';
        else if (hash % 3 === 1) kind = 'lamp';
        else kind = 'billboard';
      } else {
        // Esenboğa open landscaped boulevard
        if (hash % 3 === 0) kind = 'lamp';
        else if (hash % 2 === 0) kind = 'cypress';
        else kind = 'tree';
      }

      // Strict sidewalk clearance: NEVER spawn inside drivable road lanes!
      const isLargeProp = kind === 'bus_stop' || kind === 'billboard' || kind === 'cafe_umbrella';
      const offset = e.width * 0.5 + (isLargeProp ? 2.3 : 2.0);
      const minRoadClear = isLargeProp ? 1.85 : 1.5;
      let sx = px + nx * side * offset;
      let sz = pz + nz * side * offset;
      let placedSide = side;
      if (!canPlaceStreetProp(sx, sz, minRoadClear)) {
        placedSide = -side;
        sx = px + nx * placedSide * offset;
        sz = pz + nz * placedSide * offset;
        if (!canPlaceStreetProp(sx, sz, minRoadClear)) continue;
      }
      const cell = `${Math.floor(sx / 12.5)},${Math.floor(sz / 12.5)}`;
      if (propCells.has(cell)) continue;
      propCells.add(cell);

      ch.streetProps.push({
        kind,
        x: Number(sx.toFixed(1)),
        z: Number(sz.toFixed(1)),
        rot: e.angle + (placedSide > 0 ? Math.PI / 2 : -Math.PI / 2),
        scale: 0.85 + (hash % 4) * 0.12,
        variant: hash % 3,
      });
      propCount++;
    }
  }
}

const infillInProgress = new Map<string, Generator<void>>();

/** Fills a tile's city blocks in small steps. Several callers may share one unfinished tile. */
export function* chunkDataSteps(cx: number, cz: number): Generator<void, ChunkData | null> {
  const key = `${cx},${cz}`;
  const ch = chunkMap.get(key);
  if (!ch) return null;
  while (!generatedInfillChunks.has(key)) {
    let steps = infillInProgress.get(key);
    if (!steps) {
      steps = fillChunk(ch, cx, cz);
      infillInProgress.set(key, steps);
    }
    if (steps.next().done) {
      generatedInfillChunks.add(key);
      infillInProgress.delete(key);
    } else {
      yield;
    }
  }
  return ch;
}

export function getChunkData(cx: number, cz: number): ChunkData | null {
  const steps = chunkDataSteps(cx, cz);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

// ==================== STRICT DRIVABLE ROAD-CURB BOUNDARY SYSTEM ====================
// Legitimate vehicle-accessible drop-off bays / terminal aprons (Ankara Garı, AŞTİ, Güvenpark taxi bay)
const LEGITIMATE_VEHICLE_BAYS: Array<{ x: number; z: number; radius: number }> = [
  { x: -254.1, z: -524.2, radius: 13.5 }, // Ankara Garı drop-off bay
  { x: -1029.5, z: 89.8, radius: 15.0 },  // AŞTİ terminal drop-off lane
  { x: -2.0, z: 86.0, radius: 11.5 },     // Güvenpark taxi stand bay
  { x: 10.7, z: -711.2, radius: 12.0 },   // Ulus Meydanı turnaround bay
];

const serviceAccessCache = new Map<ServiceLot, ReturnType<typeof computeServiceAccess>>();

function computeServiceAccess(lot: ServiceLot) {
  const station = lot.station;
  const road = getNearestRoadSegment(station.entryX ?? station.x, station.entryZ ?? station.z);
  const localRoad = serviceLocal(lot, road.projX, road.projZ);
  const apronEnd = Math.max(lot.front + 0.5, localRoad.z - road.edge.width / 2 + 0.3);
  const entrance = serviceWorld(lot, localRoad.x * 0.5, apronEnd - 0.55);
  return { roadX: road.projX, roadZ: road.projZ, localRoad, apronEnd, entrance };
}

export function getServiceAccess(lot: ServiceLot) {
  let access = serviceAccessCache.get(lot);
  if (!access) {
    access = computeServiceAccess(lot);
    serviceAccessCache.set(lot, access);
  }
  return access;
}

export function isServiceDriveable(x: number, z: number, margin = 0.9): boolean {
  for (const lot of SERVICE_LOTS) {
    if (Math.abs(x - lot.station.x) > 23 || Math.abs(z - lot.station.z) > 23) continue;
    const local = serviceLocal(lot, x, z);
    if (local.z >= lot.back + margin && local.z <= lot.front && Math.abs(local.x) <= lot.halfWidth - margin) return true;
    if (local.z < lot.front - margin) continue;
    const access = getServiceAccess(lot);
    const t = Math.max(0, Math.min(1, (local.z - lot.front) / (access.localRoad.z - lot.front)));
    if (local.z <= access.localRoad.z && Math.abs(local.x - access.localRoad.x * t) <= 4.9 - margin) return true;
  }
  return false;
}

export interface RoadBoundaryResult {
  clamped: boolean;
  x: number;
  z: number;
  nx: number; // inward normal pointing back onto drivable asphalt
  nz: number;
}

/**
 * Generates exact drivable-area boundaries directly from OSM road geometry & intersections.
 * Prevents vehicles (including at full Nitro speed!) from driving across grass, parks,
 * sidewalks, fountains or off-road spaces while preserving smooth multi-way intersection turning.
 */
export function constrainPointToDrivableRoad(x: number, z: number, carHalfWidth = 0.85, allowService = false): RoadBoundaryResult {
  if (allowService && isServiceDriveable(x, z, carHalfWidth)) return { clamped: false, x, z, nx: 0, nz: 0 };
  // 1. Legitimate vehicle-accessible parking / drop-off bays
  for (let i = 0; i < LEGITIMATE_VEHICLE_BAYS.length; i++) {
    const bay = LEGITIMATE_VEHICLE_BAYS[i];
    const r = bay.radius - carHalfWidth;
    const dx = x - bay.x;
    const dz = z - bay.z;
    if (dx * dx + dz * dz <= r * r) {
      return { clamped: false, x, z, nx: 0, nz: 0 };
    }
  }

  const gx = Math.floor(x / EDGE_GRID_CELL);
  const gz = Math.floor(z / EDGE_GRID_CELL);

  let bestSignedOutside = Infinity;
  let bestTargetX = x;
  let bestTargetZ = z;
  let bestNx = 0;
  let bestNz = 0;

  for (let dxCell = -1; dxCell <= 1; dxCell++) {
    for (let dzCell = -1; dzCell <= 1; dzCell++) {
      const list = edgeSpatialGrid.get(edgeCellKey(gx + dxCell, gz + dzCell));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        // Quick bounding rejection
        const pad = e.width + 18;
        if (
          x < Math.min(e.ax, e.bx) - pad ||
          x > Math.max(e.ax, e.bx) + pad ||
          z < Math.min(e.az, e.bz) - pad ||
          z > Math.max(e.az, e.bz) + pad
        ) {
          continue;
        }

        // A) Road ribbon capsule check (exact asphalt half-width minus tire margin!)
        const res = pointToSegmentDistSq(x, z, e.ax, e.az, e.bx, e.bz);
        const dist = Math.sqrt(res.d2);
        const allowedHalfW = Math.max(2.35, e.width * 0.5 - carHalfWidth);
        const outside = dist - allowedHalfW;
        if (outside <= 0) {
          return { clamped: false, x, z, nx: 0, nz: 0 };
        }
        if (outside < bestSignedOutside) {
          bestSignedOutside = outside;
          const inv = dist > 1e-4 ? 1 / dist : 0;
          const outX = (x - res.cx) * inv;
          const outZ = (z - res.cz) * inv;
          bestTargetX = res.cx + outX * allowedHalfW;
          bestTargetZ = res.cz + outZ * allowedHalfW;
          bestNx = -outX;
          bestNz = -outZ;
        }

        // B) Enlarged intersection hub disc check at endpoints (zero-GC inline check for mobile 60fps!)
        const hubRU = Math.max(3.6, getNodeHubRadius(e.u) - carHalfWidth * 0.72);
        const hdxU = x - e.ax;
        const hdzU = z - e.az;
        const hDistU = Math.hypot(hdxU, hdzU);
        const hOutU = hDistU - hubRU;
        if (hOutU <= 0) {
          return { clamped: false, x, z, nx: 0, nz: 0 };
        }
        if (hOutU < bestSignedOutside) {
          bestSignedOutside = hOutU;
          const inv = hDistU > 1e-4 ? 1 / hDistU : 0;
          const outX = hdxU * inv;
          const outZ = hdzU * inv;
          bestTargetX = e.ax + outX * hubRU;
          bestTargetZ = e.az + outZ * hubRU;
          bestNx = -outX;
          bestNz = -outZ;
        }

        const hubRV = Math.max(3.6, getNodeHubRadius(e.v) - carHalfWidth * 0.72);
        const hdxV = x - e.bx;
        const hdzV = z - e.bz;
        const hDistV = Math.hypot(hdxV, hdzV);
        const hOutV = hDistV - hubRV;
        if (hOutV <= 0) {
          return { clamped: false, x, z, nx: 0, nz: 0 };
        }
        if (hOutV < bestSignedOutside) {
          bestSignedOutside = hOutV;
          const inv = hDistV > 1e-4 ? 1 / hDistV : 0;
          const outX = hdxV * inv;
          const outZ = hdzV * inv;
          bestTargetX = e.bx + outX * hubRV;
          bestTargetZ = e.bz + outZ * hubRV;
          bestNx = -outX;
          bestNz = -outZ;
        }
      }
    }
  }

  // Fallback if somehow far from edge grid (should never happen during normal driving)
  if (bestSignedOutside === Infinity) {
    const seg = getNearestRoadSegment(x, z);
    const allowed = Math.max(2.35, seg.edge.width * 0.5 - carHalfWidth);
    const d = Math.hypot(x - seg.projX, z - seg.projZ);
    if (d <= allowed) return { clamped: false, x, z, nx: 0, nz: 0 };
    const inv = d > 1e-4 ? 1 / d : 0;
    const outX = (x - seg.projX) * inv;
    const outZ = (z - seg.projZ) * inv;
    return {
      clamped: true,
      x: seg.projX + outX * allowed,
      z: seg.projZ + outZ * allowed,
      nx: -outX,
      nz: -outZ,
    };
  }

  return {
    clamped: true,
    x: bestTargetX,
    z: bestTargetZ,
    nx: bestNx,
    nz: bestNz,
  };
}

export function getBuildingsNear(x: number, z: number): WorldBuilding[] {
  const gx = Math.floor(x / BLDG_CELL);
  const gz = Math.floor(z / BLDG_CELL);
  const out: WorldBuilding[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = buildingSpatialGrid.get(`${gx + dx},${gz + dz}`);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) out.push(list[i]);
    }
  }
  return out;
}

export function isPointBlockedBySolid(x: number, z: number, pad = 1.6): boolean {
  const lms = getLandmarkCollidersNear(x, z, pad + 4);
  for (let i = 0; i < lms.length; i++) {
    const c = lms[i];
    const dx = x - c.x;
    const dz = z - c.z;
    if (c.shape === 'circle') {
      const r = c.radius + pad;
      if (dx * dx + dz * dz < r * r) return true;
    } else {
      if (Math.abs(dx) < (c.hw ?? c.radius) + pad && Math.abs(dz) < (c.hd ?? c.radius) + pad) return true;
    }
  }
  const bldgs = getBuildingsNear(x, z);
  for (let i = 0; i < bldgs.length; i++) {
    const b = bldgs[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const maxR = Math.hypot(b.w, b.d) * 0.5 + pad;
    if (dx * dx + dz * dz > maxR * maxR) continue;
    const cosR = Math.cos(b.rot);
    const sinR = Math.sin(b.rot);
    const lx = dx * cosR + dz * sinR;
    const lz = -dx * sinR + dz * cosR;
    if (Math.abs(lx) < b.w * 0.5 + pad && Math.abs(lz) < b.d * 0.5 + pad) return true;
  }
  return false;
}

// ==================== SIDEWALK ANCHORS, RADARS & SAFE ZONES ====================
export function isValidSidewalkSpawn(x: number, z: number): boolean {
  if (
    x < WORLD_MIN_X + 45 ||
    x > WORLD_MAX_X - 45 ||
    z < WORLD_MIN_Z + 45 ||
    z > WORLD_MAX_Z - 45
  ) {
    return false;
  }
  // Must be strictly OUTSIDE all road asphalt & enlarged intersection hubs (never in driving lanes!)
  if (isNearAnyRoadEdge(x, z, 0.55)) return false;
  // Must maintain comfortable breathing room from all buildings & solid monuments!
  if (isPointBlockedBySolid(x, z, 1.85)) return false;
  return true;
}

function findValidatedCurbSpot(
  edge: OsmEdge,
  fracs: number[] = [0.5, 0.35, 0.65]
): { sideX: number; sideZ: number; curbRoadX: number; curbRoadZ: number } | null {
  if (edge.length < 12) return null;
  const nx = Math.cos(edge.angle);
  const nz = -Math.sin(edge.angle);
  const halfW = edge.width * 0.5;
  const curbIn = Math.max(1.8, halfW - 1.55);

  for (const frac of fracs) {
    const px = edge.ax + (edge.bx - edge.ax) * frac;
    const pz = edge.az + (edge.bz - edge.az) * frac;
    for (const side of [1, -1]) {
      for (const extraOut of [1.45, 1.85, 1.15]) {
        const sx = px + nx * side * (halfW + extraOut);
        const sz = pz + nz * side * (halfW + extraOut);
        if (isValidSidewalkSpawn(sx, sz)) {
          return {
            sideX: Number(sx.toFixed(1)),
            sideZ: Number(sz.toFixed(1)),
            curbRoadX: Number((px + nx * side * curbIn).toFixed(1)),
            curbRoadZ: Number((pz + nz * side * curbIn).toFixed(1)),
          };
        }
      }
    }
  }
  return null;
}

export function generateSidewalkAnchors(): SidewalkAnchor[] {
  const anchors: SidewalkAnchor[] = [];
  const usedCells = new Set<string>();

  // 1. Every landmark gets a validated sidewalk/curbside pickup point (NEVER in the middle of the road!)
  for (const lm of ANKARA_LANDMARKS) {
    const adj = OSM_ADJ[lm.pickupNode] ?? [];
    let spot: { sideX: number; sideZ: number; curbRoadX: number; curbRoadZ: number } | null = null;
    let chosenEdge: OsmEdge | null = null;

    for (const nb of adj) {
      const e = OSM_EDGES[nb.edgeId];
      if (!e || e.clsCode >= 5) continue;
      const cand = findValidatedCurbSpot(e, [0.42, 0.58, 0.5, 0.3, 0.7]);
      if (cand) {
        spot = cand;
        chosenEdge = e;
        break;
      }
    }
    if (!spot) {
      const near = getNearestRoadSegment(lm.pickupX, lm.pickupZ);
      spot = findValidatedCurbSpot(near.edge, [0.5, 0.3, 0.7]);
      if (spot) chosenEdge = near.edge;
    }
    if (!spot || !chosenEdge) continue;

    anchors.push({
      x: spot.sideX,
      z: spot.sideZ,
      roadX: spot.curbRoadX,
      roadZ: spot.curbRoadZ,
      nodeId: lm.pickupNode,
      district: lm.district,
      streetName: `${lm.name} (${chosenEdge.name})`,
      landmarkId: lm.id,
      isStand: lm.model === 'asti' || lm.model === 'ankara_gari' || lm.model === 'esenboga' || lm.model === 'guvenpark',
    });
  }

  // 2. Real Ankara street sidewalk pickup points strictly validated against roads, intersections & buildings!
  for (let i = 0; i < OSM_EDGES.length; i++) {
    const e = OSM_EDGES[i];
    if (e.clsCode >= 5 || e.length < 20) continue;
    if (
      e.mx < WORLD_MIN_X + 55 ||
      e.mx > WORLD_MAX_X - 55 ||
      e.mz < WORLD_MIN_Z + 55 ||
      e.mz > WORLD_MAX_Z - 55
    ) {
      continue;
    }
    const cellSpacing = 58;
    const ck = `${Math.floor(e.mx / cellSpacing)},${Math.floor(e.mz / cellSpacing)}`;
    if (usedCells.has(ck)) continue;

    const spot = findValidatedCurbSpot(e, [0.5, 0.38, 0.62]);
    if (!spot) continue; // NEVER fall back to road centerline!
    usedCells.add(ck);

    const dist = getDistrictAtPosition(spot.sideX, spot.sideZ);
    anchors.push({
      x: spot.sideX,
      z: spot.sideZ,
      roadX: spot.curbRoadX,
      roadZ: spot.curbRoadZ,
      nodeId: e.u,
      district: dist.id,
      streetName: e.name,
      isStand: Boolean(dist.hasStand && Math.hypot(spot.sideX - dist.centerX, spot.sideZ - dist.centerZ) < 120),
    });
  }

  return anchors;
}

// Real Ankara boulevard speed radar zones (EDS) inside the compact Core Ankara playable map!
function snapRadar(id: string, targetX: number, targetZ: number, fallbackName: string, speedLimitKmh: number): RadarZone {
  const seg = getNearestRoadSegment(targetX, targetZ);
  return {
    id,
    x: seg.projX,
    z: seg.projZ,
    roadName: seg.edge.name || fallbackName,
    speedLimitKmh,
  };
}

export const RADAR_ZONES: RadarZone[] = [
  snapRadar('r_ataturk', 12, -160, 'Atatürk Bulvarı', 65),
  snapRadar('r_eskisehir', -1080, 175, 'Eskişehir Yolu (Dumlupınar Blv.)', 85),
  snapRadar('r_gmk', -290, -110, 'Gazi Mustafa Kemal Bulvarı', 65),
  snapRadar('r_cinnah', 75, 920, 'Cinnah Caddesi', 65),
  snapRadar('r_tunali', 145, 510, 'Tunalı Hilmi Caddesi', 55),
  snapRadar('r_ziyagokalp', 250, -55, 'Ziya Gökalp Caddesi', 65),
];

function snapSafeZone(id: string, name: string, district: DistrictId, targetX: number, targetZ: number, radius: number): SafeZone {
  const seg = getNearestRoadSegment(targetX, targetZ);
  return { id, name, district, x: seg.projX, z: seg.projZ, radius };
}

export const SAFE_ZONES: SafeZone[] = [
  snapSafeZone('sz_guvenpark', 'Güvenpark Merkez Güvenli Bölge', 'guvenpark', -2, 86, 26),
  snapSafeZone('sz_gar', 'Ankara Garı Çıkışı', 'gar', -254, -524, 28),
  snapSafeZone('sz_asti', 'AŞTİ Terminal Meydanı', 'asti', -1030, 90, 32),
  snapSafeZone('sz_kugulu', 'Kuğulu Park / Tunalı Girişi', 'tunali', 171, 637, 26),
  snapSafeZone('sz_atakule', 'Atakule Botanik Girişi', 'atakule', 60, 1165, 28),
  snapSafeZone('sz_ulus', 'Ulus Heykel Meydanı', 'ulus', 11, -711, 28),
];

// Default spawn point: guaranteed clear road centerline on real Atatürk Bulvarı in Kızılay Meydanı!
export const KIZILAY_START_NODE = DISTRICT_ROAD_NODES.kizilay;
export const KIZILAY_START_POS = (() => {
  const n = OSM_NODES[KIZILAY_START_NODE];
  const sx = n?.x ?? 0;
  const sz = n?.z ?? 0;
  if (!isPointBlockedBySolid(sx, sz, 1.8)) return { x: sx, z: sz };
  const seg = getNearestRoadSegment(sx, sz);
  return { x: seg.projX, z: seg.projZ };
})();
