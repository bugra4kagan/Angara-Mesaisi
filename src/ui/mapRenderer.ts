import {
  ANKARA_DISTRICTS,
  ANKARA_LANDMARKS,
  CHUNK_SIZE,
  OSM_NODE_DEGREE,
  OSM_NODE_MAX_CLS,
  OSM_PARKS,
  chunkDataSteps,
  getEdgesInBounds,
  getNodeHubRadius,
} from '../data/ankaraMapData';
import {
  ActiveRide,
  ActiveRoadwork,
  CareerMode,
  CustomNavTarget,
  NavRoutePoint,
  RivalEncounter,
  WaitingPassenger,
} from '../types/game';
import { REPAIR_SHOPS } from '../data/bossProgression';
import { CAR_WASHES, FUEL_STATIONS } from '../data/livingCity';
import { OSM_EDGES } from '../data/ankaraMapData';
import type { OsmEdge, OsmPark, WorldBuilding } from '../data/ankaraMapData';

export interface MapPropertyMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  isHome: boolean;
  isRented: boolean;
}

export interface VectorMapRenderOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  viewX: number;
  viewZ: number;
  zoom: number; // CSS pixels per world unit
  mode: 'minimap' | 'fullmap';
  career: CareerMode;
  playerX: number;
  playerZ: number;
  playerAngle: number;
  waitingPassengers: WaitingPassenger[];
  activeRide: ActiveRide | null;
  activeRoute: NavRoutePoint[];
  previewRoute?: NavRoutePoint[];
  customNavTarget?: CustomNavTarget | null;
  previewTarget?: CustomNavTarget | null;
  discoveredLandmarks: string[];
  ownedProperties?: MapPropertyMarker[];
  roadworks?: ActiveRoadwork[];
  rival?: RivalEncounter | null;
  elapsedSec?: number;
  headingUp?: boolean;
  mapHeading?: number;
}

// Authentic Google Maps Day Mode neutral palette (bright, crisp, zero radar darks)
const MAP_BG = '#f1f3f4';
const PARK_FILL = '#cbead2';
const PARK_STROKE = '#b3deb9';
const WATER_FILL = '#aadaff';
const WATER_STROKE = '#8dc7f5';
const BLDG_OSM_FILL = '#dfe3e8';
const BLDG_INFILL_FILL = '#e5e8ec';
const BLDG_STROKE = '#cdd3db';

const ROAD_CASING: Record<number, string> = {
  0: '#d7dce2',
  1: '#d1d7de',
  2: '#c9d0da',
  3: '#dfbf72',
  4: '#dfa944',
  5: '#d6972d',
};

const ROAD_FILL: Record<number, string> = {
  0: '#ffffff',
  1: '#ffffff',
  2: '#ffffff',
  3: '#fef4cc',
  4: '#fde293',
  5: '#fcd36a',
};

const NAV_BLUE_CASING = '#1558b0';
const NAV_BLUE_CORE = '#1a73e8';

function drawTeardropPin(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  fill: string,
  innerFill: string,
  scale = 1,
  pulse = 0
): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scale, scale);

  // Subtle ground shadow ellipse
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 5.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Optional subtle arrival/pickup pulse ring
  if (pulse > 0) {
    ctx.strokeStyle = fill;
    ctx.globalAlpha = 0.28 * (1 - pulse * 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -1, 5 + pulse * 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Classic Google Maps teardrop pin silhouette (tip at 0, 0)
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4.8, -5.8, -8.8, -9.8, -8.8, -14.8);
  ctx.arc(0, -14.8, 8.8, Math.PI, 0, false);
  ctx.bezierCurveTo(8.8, -9.8, 4.8, -5.8, 0, 0);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Crisp center hole dot
  ctx.fillStyle = innerFill;
  ctx.beginPath();
  ctx.arc(0, -14.8, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEdgeMarkerBadge(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  angleRad: number,
  fill: string
): void {
  ctx.save();
  ctx.translate(sx, sy);

  // Shadowed white pill circle on minimap edge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 1.2, 7.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
  ctx.fill();

  // Tiny directional white chevron pointing toward the off-screen target
  ctx.rotate(angleRad);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(3.4, 0);
  ctx.lineTo(-1.8, -2.5);
  ctx.lineTo(-0.7, 0);
  ctx.lineTo(-1.8, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawNavigationRoute(
  ctx: CanvasRenderingContext2D,
  pts: NavRoutePoint[],
  toSX: (wx: number) => number,
  toSY: (wz: number) => number,
  coreWidth: number,
  isPreview = false
): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(toSX(pts[0].x), toSY(pts[0].z));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(toSX(pts[i].x), toSY(pts[i].z));
    }
  };

  // Outer blue border casing (authentic Google Maps navigation line)
  trace();
  ctx.strokeStyle = isPreview ? '#2b6cb0' : NAV_BLUE_CASING;
  ctx.lineWidth = coreWidth + 3.0;
  ctx.stroke();

  // Inner vivid Google Maps blue fill
  trace();
  ctx.strokeStyle = isPreview ? '#4299f5' : NAV_BLUE_CORE;
  ctx.lineWidth = coreWidth;
  ctx.stroke();

  // Crisp directional white chevrons + turn-node markers along active route for unmistakable GPS guidance
  if (!isPreview) {
    // Highlight significant route turns (> 28 deg) with clean white-rimmed turn dots
    for (let i = 1; i < pts.length - 1; i++) {
      const ax = toSX(pts[i - 1].x);
      const ay = toSY(pts[i - 1].z);
      const bx = toSX(pts[i].x);
      const by = toSY(pts[i].z);
      const cx = toSX(pts[i + 1].x);
      const cy = toSY(pts[i + 1].z);
      const v1x = bx - ax;
      const v1y = by - ay;
      const v2x = cx - bx;
      const v2y = cy - by;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 3 || l2 < 3) continue;
      const cosAng = (v1x * v2x + v1y * v2y) / (l1 * l2);
      if (cosAng < 0.88) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = NAV_BLUE_CASING;
        ctx.beginPath();
        ctx.arc(bx, by, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const stepPx = coreWidth >= 5.5 ? 21 : 28;
    let accum = stepPx * 0.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 1.75;
    for (let i = 1; i < pts.length; i++) {
      const ax = toSX(pts[i - 1].x);
      const ay = toSY(pts[i - 1].z);
      const bx = toSX(pts[i].x);
      const by = toSY(pts[i].z);
      const segLen = Math.hypot(bx - ax, by - ay);
      if (segLen < 1) continue;
      let d = accum;
      const ang = Math.atan2(by - ay, bx - ax);
      while (d < segLen) {
        const t = d / segLen;
        const cx = ax + (bx - ax) * t;
        const cy = ay + (by - ay) * t;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-2.5, -2.5);
        ctx.lineTo(1.7, 0);
        ctx.lineTo(-2.5, 2.5);
        ctx.stroke();
        ctx.restore();
        d += stepPx;
      }
      accum = d - segLen;
    }
  }

  ctx.restore();
}

function drawPlayerNavArrow(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  arrowRotRad: number,
  career: CareerMode,
  scale = 1
): void {
  const isTaxi = career === 'taxi';
  const accentFill = isTaxi ? '#f0a500' : '#16a34a';
  const accentStroke = isTaxi ? '#1e2430' : '#0b3d1e';
  const coneColor = isTaxi ? 'rgba(244, 180, 26, 0.28)' : 'rgba(22, 163, 74, 0.25)';

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scale, scale);

  // arrowRotRad = 0 points straight UP (heading-up minimap); north-up fullmap passes (Math.PI - playerAngle)
  ctx.rotate(arrowRotRad);

  // 1. Subtle Google Maps style directional heading cone ahead of the arrow
  const coneGrad = ctx.createRadialGradient(0, -4, 2, 0, -12, 24);
  coneGrad.addColorStop(0, coneColor);
  coneGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 25, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.closePath();
  ctx.fill();

  // 2. Elevated white navigation puck with soft drop shadow & subtle career ring
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 1.4, 11.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 1.9;
  ctx.strokeStyle = accentFill;
  ctx.stroke();

  // 3. Sharp directional navigation chevron inside the puck
  ctx.beginPath();
  ctx.moveTo(0, -7.8);
  ctx.lineTo(5.9, 6.1);
  ctx.lineTo(0, 2.9);
  ctx.lineTo(-5.9, 6.1);
  ctx.closePath();
  ctx.fillStyle = accentFill;
  ctx.fill();
  ctx.lineWidth = 1.35;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = accentStroke;
  ctx.stroke();

  ctx.restore();
}

interface MinimapBaseTileCache {
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  centerX: number;
  centerZ: number;
  zoom: number;
  logicalSize: number;
  dpr: number;
  valid: boolean;
  labelEdges: OsmEdge[];
  rebuildCount: number;
  blitCount: number;
}

const minimapBaseCache: MinimapBaseTileCache = {
  canvas: null,
  ctx: null,
  centerX: 0,
  centerZ: 0,
  zoom: 0,
  logicalSize: 360,
  dpr: 2,
  valid: false,
  labelEdges: [],
  rebuildCount: 0,
  blitCount: 0,
};

export function getMinimapCacheStats(): { rebuildCount: number; blitCount: number } {
  return {
    rebuildCount: minimapBaseCache.rebuildCount,
    blitCount: minimapBaseCache.blitCount,
  };
}

/** Draws the base map. Each `yield` is a safe place to pause, so the mini map can spread a redraw over frames. */
function* drawBaseMapSteps(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerZ: number,
  zoom: number,
  minWX: number,
  maxWX: number,
  minWZ: number,
  maxWZ: number,
  mode: 'minimap' | 'full'
): Generator<void, OsmEdge[]> {
  const toLocalX = (wx: number) => (wx - centerX) * zoom;
  const toLocalY = (wz: number) => (wz - centerZ) * zoom;

  const useChunkQuery = zoom >= 0.17;
  const localParks: OsmPark[] = [];
  const localBuildings: WorldBuilding[] = [];

  if (useChunkQuery) {
    const minCX = Math.floor(minWX / CHUNK_SIZE) - 1;
    const maxCX = Math.floor(maxWX / CHUNK_SIZE) + 1;
    const minCZ = Math.floor(minWZ / CHUNK_SIZE) - 1;
    const maxCZ = Math.floor(maxWZ / CHUNK_SIZE) + 1;

    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const ch = yield* chunkDataSteps(cx, cz);
        if (!ch) continue;
        for (let i = 0; i < ch.parks.length; i++) localParks.push(ch.parks[i]);
        if (zoom >= 0.21) {
          for (let i = 0; i < ch.osmBuildings.length; i++) localBuildings.push(ch.osmBuildings[i]);
          for (let i = 0; i < ch.infillBuildings.length; i++) localBuildings.push(ch.infillBuildings[i]);
        }
      }
    }
  }

  // 1. Real OpenStreetMap Parks & Water Bodies
  const parksSource = useChunkQuery ? localParks : OSM_PARKS;
  for (let i = 0; i < parksSource.length; i++) {
    const p = parksSource[i];
    if (p.points.length < 3) continue;
    if (p.cx < minWX - 220 || p.cx > maxWX + 220 || p.cz < minWZ - 220 || p.cz > maxWZ + 220) continue;

    ctx.beginPath();
    ctx.moveTo(toLocalX(p.points[0][0]), toLocalY(p.points[0][1]));
    for (let k = 1; k < p.points.length; k++) {
      ctx.lineTo(toLocalX(p.points[k][0]), toLocalY(p.points[k][1]));
    }
    ctx.closePath();
    ctx.fillStyle = p.isWater ? WATER_FILL : PARK_FILL;
    ctx.fill();
    if (zoom >= 0.2) {
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = p.isWater ? WATER_STROKE : PARK_STROKE;
      ctx.stroke();
    }
  }

  yield;
  // 2. Actual Ankara Buildings (OSM footprints + road-aligned city blocks)
  if (localBuildings.length > 0 && zoom >= 0.21) {
    const drawOutline = zoom >= 0.3;
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = BLDG_STROKE;

    for (let i = 0; i < localBuildings.length; i++) {
      const b = localBuildings[i];
      if (b.x < minWX || b.x > maxWX || b.z < minWZ || b.z > maxWZ) continue;
      if (i % 90 === 89) yield;
      const bw = b.w * zoom;
      const bd = b.d * zoom;
      if (bw < 1.6 && bd < 1.6) continue;

      const lx = toLocalX(b.x);
      const ly = toLocalY(b.z);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(b.rot);
      ctx.fillStyle = b.isOsm ? BLDG_OSM_FILL : BLDG_INFILL_FILL;
      ctx.fillRect(-bw * 0.5, -bd * 0.5, bw, bd);
      if (drawOutline) {
        ctx.strokeRect(-bw * 0.5, -bd * 0.5, bw, bd);
      }
      ctx.restore();
    }
  }

  yield;
  // 3. Synchronized Playable Road Network (1:1 world-scale widths + sorted junction hubs)
  const minCls =
    mode === 'minimap'
      ? 0
      : zoom < 0.095
      ? 3
      : zoom < 0.17
      ? 2
      : zoom < 0.29
      ? 1
      : 0;

  const edgesSource = getEdgesInBounds(minWX, maxWX, minWZ, maxWZ);
  const buckets: OsmEdge[][] = [[], [], [], [], [], []];
  const junctionNodes = new Map<number, { x: number; z: number; cls: number; radiusPx: number }>();

  const roadCoreWidth = (cls: number, worldWidth?: number): number => {
    const wWorld = worldWidth ?? ([8.2, 9.4, 11.0, 12.6, 14.2, 15.4][cls] ?? 8.2);
    const minPx = mode === 'minimap' ? 1.8 : ([1.6, 2.1, 2.8, 3.6, 4.4, 5.2][cls] ?? 1.6);
    return Math.max(minPx, wWorld * zoom);
  };

  for (let i = 0; i < edgesSource.length; i++) {
    const e = edgesSource[i];
    if (e.clsCode < minCls) continue;
    const cls = Math.min(5, Math.max(0, e.clsCode));
    buckets[cls].push(e);

    if (OSM_NODE_DEGREE[e.u] >= 3 && !junctionNodes.has(e.u)) {
      const nCls = Math.min(5, Math.max(0, OSM_NODE_MAX_CLS[e.u] || cls));
      const rPx = Math.max(roadCoreWidth(nCls) * 0.5, getNodeHubRadius(e.u) * zoom);
      junctionNodes.set(e.u, { x: e.ax, z: e.az, cls: nCls, radiusPx: rPx });
    }
    if (OSM_NODE_DEGREE[e.v] >= 3 && !junctionNodes.has(e.v)) {
      const nCls = Math.min(5, Math.max(0, OSM_NODE_MAX_CLS[e.v] || cls));
      const rPx = Math.max(roadCoreWidth(nCls) * 0.5, getNodeHubRadius(e.v) * zoom);
      junctionNodes.set(e.v, { x: e.bx, z: e.bz, cls: nCls, radiusPx: rPx });
    }
  }

  const sortedJunctions = Array.from(junctionNodes.values()).sort((a, b) => a.cls - b.cls);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let cls = minCls; cls <= 5; cls++) {
    const list = buckets[cls];
    if (list.length === 0) continue;
    yield;
    const core = roadCoreWidth(cls, list[0].width);
    const casingExtra = cls >= 3 ? 2.2 : 1.7;
    ctx.strokeStyle = ROAD_CASING[cls] ?? '#d1d7de';
    ctx.lineWidth = core + casingExtra;
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      ctx.moveTo(toLocalX(e.ax), toLocalY(e.az));
      ctx.lineTo(toLocalX(e.bx), toLocalY(e.bz));
    }
    ctx.stroke();
  }

  yield;
  for (let i = 0; i < sortedJunctions.length; i++) {
    const jn = sortedJunctions[i];
    const lx = toLocalX(jn.x);
    const ly = toLocalY(jn.z);
    const casingPad = jn.cls >= 3 ? 1.1 : 0.85;
    ctx.fillStyle = ROAD_CASING[jn.cls] ?? '#d1d7de';
    ctx.beginPath();
    ctx.arc(lx, ly, jn.radiusPx + casingPad, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let cls = minCls; cls <= 5; cls++) {
    const list = buckets[cls];
    if (list.length === 0) continue;
    yield;
    ctx.strokeStyle = ROAD_FILL[cls] ?? '#ffffff';
    ctx.lineWidth = roadCoreWidth(cls, list[0].width);
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      ctx.moveTo(toLocalX(e.ax), toLocalY(e.az));
      ctx.lineTo(toLocalX(e.bx), toLocalY(e.bz));
    }
    ctx.stroke();
  }

  yield;
  for (let i = 0; i < sortedJunctions.length; i++) {
    const jn = sortedJunctions[i];
    const lx = toLocalX(jn.x);
    const ly = toLocalY(jn.z);
    ctx.fillStyle = ROAD_FILL[jn.cls] ?? '#ffffff';
    ctx.beginPath();
    ctx.arc(lx, ly, jn.radiusPx, 0, Math.PI * 2);
    ctx.fill();
  }

  const labelEdges: OsmEdge[] = [];
  for (let cls = 5; cls >= 2; cls--) {
    const list = buckets[cls];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.name && e.name !== 'Ankara Sokağı' && e.name !== 'Ana Cadde' && e.name !== 'Bağlantı Yolu') {
        labelEdges.push(e);
      }
    }
  }
  return labelEdges;
}

function drawStaticBaseMapLayer(...args: Parameters<typeof drawBaseMapSteps>): OsmEdge[] {
  const steps = drawBaseMapSteps(...args);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

interface MinimapTileBuild {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  centerX: number;
  centerZ: number;
  zoom: number;
  steps: Generator<void, OsmEdge[]>;
}
let minimapBuild: MinimapTileBuild | null = null;
let spareMinimapCanvas: HTMLCanvasElement | null = null;
const MINIMAP_SLICE_MS = 1.5;

function startMinimapBuild(viewX: number, viewZ: number, zoom: number, tileSize: number): MinimapTileBuild | null {
  const canvas = spareMinimapCanvas ?? document.createElement('canvas');
  spareMinimapCanvas = canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dpr = minimapBaseCache.dpr;
  if (canvas.width !== tileSize * dpr || canvas.height !== tileSize * dpr) {
    canvas.width = tileSize * dpr;
    canvas.height = tileSize * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = MAP_BG;
  ctx.fillRect(0, 0, tileSize, tileSize);
  ctx.translate(tileSize * 0.5, tileSize * 0.5);
  const halfWorld = (tileSize * 0.5) / Math.max(0.06, zoom) + 48 / Math.max(0.06, zoom);
  return {
    canvas, ctx, centerX: viewX, centerZ: viewZ, zoom,
    steps: drawBaseMapSteps(ctx, viewX, viewZ, zoom, viewX - halfWorld, viewX + halfWorld, viewZ - halfWorld, viewZ + halfWorld, 'minimap'),
  };
}

/**
 * The mini map blits one oversized tile. A replacement is drawn on a second canvas in small slices
 * once the player is halfway to its edge, then swapped in, so no single frame pays for the redraw.
 */
function ensureMinimapBaseTile(viewX: number, viewZ: number, zoom: number, W: number, H: number): MinimapBaseTileCache {
  const tileSize = Math.max(360, Math.ceil(Math.hypot(W, H) * 2.15));
  const safeHalfPx = tileSize * 0.5 - Math.hypot(W, H) * 0.58;
  const maxDriftWorld = Math.max(22, safeHalfPx / Math.max(0.08, zoom));
  const cache = minimapBaseCache;
  const drift = Math.hypot(viewX - cache.centerX, viewZ - cache.centerZ);
  const mustHave = !cache.valid || !cache.canvas || Math.abs(cache.zoom - zoom) > 0.001 || cache.logicalSize < tileSize || drift > maxDriftWorld;
  if (!mustHave && drift < maxDriftWorld * 0.5 && !minimapBuild) return cache;
  if (typeof document === 'undefined') return cache;

  const stale = minimapBuild &&
    (Math.abs(minimapBuild.zoom - zoom) > 0.001 || Math.hypot(viewX - minimapBuild.centerX, viewZ - minimapBuild.centerZ) > maxDriftWorld * 0.8);
  if (!minimapBuild || stale) minimapBuild = startMinimapBuild(viewX, viewZ, zoom, tileSize);
  const build = minimapBuild;
  if (!build) return cache;

  const startedAt = performance.now();
  for (;;) {
    const step = build.steps.next();
    if (step.done) {
      spareMinimapCanvas = cache.canvas;
      Object.assign(cache, {
        canvas: build.canvas, ctx: build.ctx, labelEdges: step.value, centerX: build.centerX, centerZ: build.centerZ,
        zoom, logicalSize: tileSize, valid: true, rebuildCount: cache.rebuildCount + 1,
      });
      minimapBuild = null;
      return cache;
    }
    if (!mustHave && performance.now() - startedAt > MINIMAP_SLICE_MS) return cache;
  }
}

export function renderAnkaraVectorMap(opts: VectorMapRenderOptions): void {
  const {
    ctx,
    width: W,
    height: H,
    viewX,
    viewZ,
    zoom,
    mode,
    career,
    playerX,
    playerZ,
    playerAngle,
    waitingPassengers,
    activeRide,
    activeRoute,
    previewRoute,
    customNavTarget,
    previewTarget,
    discoveredLandmarks,
    ownedProperties = [],
    rival,
    elapsedSec = 0,
    headingUp = mode === 'minimap',
    mapHeading = playerAngle,
  } = opts;

  // Heading-up rotation (Google Maps navigation mode): forward (sin a, cos a) rotates strictly UP (0, -1)!
  const useHeadingUp = Boolean(headingUp && mode === 'minimap');
  const anchorX = W * 0.5;
  const anchorY = useHeadingUp ? H * 0.56 : H * 0.5;
  const mapRot = useHeadingUp ? mapHeading - Math.PI : 0;
  const cosR = Math.cos(mapRot);
  const sinR = Math.sin(mapRot);

  // Local unrotated world-to-canvas offsets (used inside the rotated world pass)
  const toLocalX = (wx: number) => (wx - viewX) * zoom;
  const toLocalY = (wz: number) => (wz - viewZ) * zoom;

  // Final screen coordinates after heading-up rotation (used for upright pins, edge indicators & labels)
  const toScreenX = (wx: number, wz: number) => anchorX + (wx - viewX) * zoom * cosR - (wz - viewZ) * zoom * sinR;
  const toScreenY = (wx: number, wz: number) => anchorY + (wx - viewX) * zoom * sinR + (wz - viewZ) * zoom * cosR;

  const padWorld = 64 / Math.max(0.06, zoom);
  const halfDiagWorld = useHeadingUp ? (Math.hypot(W, H) * 0.62) / zoom + padWorld : 0;
  const minWX = useHeadingUp ? viewX - halfDiagWorld : viewX - (W * 0.5) / zoom - padWorld;
  const maxWX = useHeadingUp ? viewX + halfDiagWorld : viewX + (W * 0.5) / zoom + padWorld;
  const minWZ = useHeadingUp ? viewZ - halfDiagWorld : viewZ - (H * 0.5) / zoom - padWorld;
  const maxWZ = useHeadingUp ? viewZ + halfDiagWorld : viewZ + (H * 0.5) / zoom + padWorld;

  // 0. Bright neutral Google Maps land background
  ctx.fillStyle = MAP_BG;
  ctx.fillRect(0, 0, W, H);

  // ==================== ROTATED WORLD LAYER (Decoupled Offscreen Cache in Minimap Mode!) ====================
  ctx.save();
  ctx.translate(anchorX, anchorY);
  if (mapRot !== 0) ctx.rotate(mapRot);

  let labelEdges: OsmEdge[] = [];
  if (mode === 'minimap') {
    // Decoupled smooth minimap: single GPU-friendly drawImage() blit (<0.15ms) instead of redrawing all OSM geometry!
    const tile = ensureMinimapBaseTile(viewX, viewZ, zoom, W, H);
    if (tile.valid && tile.canvas) {
      const dx = (tile.centerX - viewX) * zoom;
      const dy = (tile.centerZ - viewZ) * zoom;
      ctx.drawImage(
        tile.canvas,
        dx - tile.logicalSize * 0.5,
        dy - tile.logicalSize * 0.5,
        tile.logicalSize,
        tile.logicalSize
      );
      tile.blitCount++;
      labelEdges = tile.labelEdges;
    } else {
      labelEdges = drawStaticBaseMapLayer(ctx, viewX, viewZ, zoom, minWX, maxWX, minWZ, maxWZ, 'minimap');
    }
  } else {
    labelEdges = drawStaticBaseMapLayer(ctx, viewX, viewZ, zoom, minWX, maxWX, minWZ, maxWZ, 'full');
  }

  // 5. Thick Google Maps Navigation Blue Route (rotates seamlessly with the roads!)
  if (activeRoute.length >= 2) {
    drawNavigationRoute(ctx, activeRoute, toLocalX, toLocalY, mode === 'minimap' ? 6.2 : 5.4, false);
  }
  if (previewRoute && previewRoute.length >= 2) {
    drawNavigationRoute(ctx, previewRoute, toLocalX, toLocalY, 5.4, true);
  }

  ctx.restore();
  // ==================== END ROTATED WORLD LAYER ====================

  // 4. Upright Street Name Labels (computed in screen space so text NEVER renders upside-down!)
  const placedLabels: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const tryReserveRect = (cx: number, cy: number, tw: number, th: number): boolean => {
    const rect = { x1: cx - tw * 0.5, y1: cy - th * 0.5, x2: cx + tw * 0.5, y2: cy + th * 0.5 };
    for (let i = 0; i < placedLabels.length; i++) {
      const p = placedLabels[i];
      if (rect.x1 < p.x2 && rect.x2 > p.x1 && rect.y1 < p.y2 && rect.y2 > p.y1) return false;
    }
    placedLabels.push(rect);
    return true;
  };

  if (zoom >= (mode === 'minimap' ? 0.34 : 0.42)) {
    const labeledNames = new Set<string>();
    const maxRoadLabels = mode === 'minimap' ? 3 : 10;
    let placedCount = 0;
    ctx.save();
    ctx.font =
      mode === 'minimap'
        ? 'italic 700 9.5px "Barlow Condensed", sans-serif'
        : 'italic 700 11.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < labelEdges.length && placedCount < maxRoadLabels; i++) {
      const e = labelEdges[i];
      if (labeledNames.has(e.name)) continue;
      const pxLen = e.length * zoom;
      if (pxLen < (mode === 'minimap' ? 34 : 52)) continue;

      const sx = toScreenX(e.mx, e.mz);
      const sy = toScreenY(e.mx, e.mz);
      if (sx < 18 || sx > W - 18 || sy < 18 || sy > H - 18) continue;

      const cleanName = e.name
        .replace(/Bulvarı/g, 'Blv.')
        .replace(/Caddesi/g, 'Cd.')
        .replace(/Sokağı/g, 'Sk.');
      const tw = ctx.measureText(cleanName).width + 8;
      if (!tryReserveRect(sx, sy, tw, 12)) continue;

      const axS = toScreenX(e.ax, e.az);
      const ayS = toScreenY(e.ax, e.az);
      const bxS = toScreenX(e.bx, e.bz);
      const byS = toScreenY(e.bx, e.bz);
      let ang = Math.atan2(byS - ayS, bxS - axS);
      if (ang > Math.PI * 0.5) ang -= Math.PI;
      if (ang < -Math.PI * 0.5) ang += Math.PI;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeText(cleanName, 0, 0);
      ctx.fillStyle = '#536071';
      ctx.fillText(cleanName, 0, 0);
      ctx.restore();

      labeledNames.add(e.name);
      placedCount++;
    }
    ctx.restore();
  }

  // 6. Nearby Ankara Landmarks & Full-Map District Labels (upright in screen space!)
  const discoveredSet = new Set(discoveredLandmarks);
  for (let i = 0; i < ANKARA_LANDMARKS.length; i++) {
    const lm = ANKARA_LANDMARKS[i];
    const sx = toScreenX(lm.x, lm.z);
    const sy = toScreenY(lm.x, lm.z);
    if (sx < -24 || sx > W + 24 || sy < -24 || sy > H + 24) continue;
    const isFound = discoveredSet.has(lm.id);

    if (mode === 'minimap') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isFound ? '#d97706' : '#64748b';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.arc(sx, sy + 1, 6.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 5.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isFound ? '#d97706' : '#475569';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.1, 0, Math.PI * 2);
      ctx.fill();

      if (isFound) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (zoom >= 0.24 || previewTarget?.landmarkId === lm.id) {
        ctx.save();
        ctx.font = 'italic 700 12px "Barlow Condensed", sans-serif';
        const tw = ctx.measureText(lm.name).width + 8;
        if (tryReserveRect(sx, sy - 13, tw, 13)) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.strokeText(lm.name, sx, sy - 13);
          ctx.fillStyle = isFound ? '#92400e' : '#334155';
          ctx.fillText(lm.name, sx, sy - 13);
        }
        ctx.restore();
      }
    }
  }

  // Full-screen map district labels
  if (mode === 'fullmap') {
    ctx.save();
    ctx.font = 'italic 800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of ANKARA_DISTRICTS) {
      const sx = toScreenX(d.centerX, d.centerZ);
      const sy = toScreenY(d.centerX, d.centerZ);
      if (sx < -40 || sx > W + 40 || sy < -20 || sy > H + 20) continue;
      if (zoom < 0.13 && ['guvenpark', 'kocatepe', 'sihhiye', 'gar', 'anitkabir', 'atakule'].includes(d.id)) {
        continue;
      }
      const txt = d.name.toLocaleUpperCase('tr-TR');
      const tw = ctx.measureText(txt).width + 8;
      let ly = sy + 14;
      if (!tryReserveRect(sx, ly, tw, 14)) {
        ly = sy - 16;
        if (!tryReserveRect(sx, ly, tw, 14)) continue;
      }
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeText(txt, sx, ly);
      ctx.fillStyle = '#374151';
      ctx.fillText(txt, sx, ly);
    }
    ctx.restore();
  }

  // 7. Waiting Sidewalk Passenger Pickup Markers (rotated accurately with sidewalks!)
  for (let i = 0; i < waitingPassengers.length; i++) {
    const wp = waitingPassengers[i];
    const sx = toScreenX(wp.x, wp.z);
    const sy = toScreenY(wp.x, wp.z);
    if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;

    const isVip = Boolean(wp.archetype.isTourist || wp.archetype.isVip);
    const dotColor = isVip ? '#d97706' : '#7c3aed';
    const rOuter = mode === 'minimap' ? 5.1 : 5.4;
    const rInner = mode === 'minimap' ? 3.4 : 3.6;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.beginPath();
    ctx.arc(sx, sy + 1, rOuter, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, rOuter, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(sx, sy, rInner, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7b. Player Owned / Rented Ankara Properties (crisp vector house marker!)
  for (let i = 0; i < ownedProperties.length; i++) {
    const prop = ownedProperties[i];
    const sx = toScreenX(prop.x, prop.z);
    const sy = toScreenY(prop.x, prop.z);
    if (sx < -22 || sx > W + 22 || sy < -22 || sy > H + 22) continue;
    const badgeFill = prop.isHome ? '#0f766e' : prop.isRented ? '#d97706' : '#1d4ed8';
    const r = mode === 'minimap' ? 7.2 : 8.5;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = badgeFill;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Vector house silhouette inside badge (consistent on Android & iOS)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -4.4);
    ctx.lineTo(4.6, -0.4);
    ctx.lineTo(3.2, -0.4);
    ctx.lineTo(3.2, 3.8);
    ctx.lineTo(-3.2, 3.8);
    ctx.lineTo(-3.2, -0.4);
    ctx.lineTo(-4.6, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (mode === 'fullmap') {
      ctx.save();
      ctx.font = 'italic 800 11.5px "Barlow Condensed", sans-serif';
      const label = prop.isHome ? `EVİM: ${prop.name}` : prop.name;
      const tw = ctx.measureText(label).width + 8;
      if (tryReserveRect(sx, sy - 14, tw, 13)) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeText(label, sx, sy - 14);
        ctx.fillStyle = badgeFill;
        ctx.fillText(label, sx, sy - 14);
      }
      ctx.restore();
    }
  }

  // 7c. Ankara Repair Shops (OSTİM Oto Sanayi & Servisler — compact orange wrench badge!)
  for (let i = 0; i < REPAIR_SHOPS.length; i++) {
    const shop = REPAIR_SHOPS[i];
    const sx = toScreenX(shop.x, shop.z);
    const sy = toScreenY(shop.x, shop.z);
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
    const r = mode === 'minimap' ? 6.2 : 7.8;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Crisp cross-wrench silhouette
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-3.2, -3.2);
    ctx.lineTo(3.2, 3.2);
    ctx.moveTo(2.4, -2.4);
    ctx.lineTo(-2.4, 2.4);
    ctx.stroke();
    ctx.restore();

    if (mode === 'fullmap' && zoom >= 0.16) {
      ctx.save();
      ctx.font = 'italic 800 11px "Barlow Condensed", sans-serif';
      const lbl = shop.discountPct > 0 ? `${shop.name} (-%${shop.discountPct})` : shop.name;
      const tw = ctx.measureText(lbl).width + 8;
      if (tryReserveRect(sx, sy - 13, tw, 13)) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.strokeText(lbl, sx, sy - 13);
        ctx.fillStyle = '#c2410c';
        ctx.fillText(lbl, sx, sy - 13);
      }
      ctx.restore();
    }
  }

  // 7d. Ankara Fuel Stations (crisp red fuel pump badge!)
  for (let i = 0; i < FUEL_STATIONS.length; i++) {
    const fs = FUEL_STATIONS[i];
    const sx = toScreenX(fs.x, fs.z);
    const sy = toScreenY(fs.x, fs.z);
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
    const r = mode === 'minimap' ? 6.0 : 7.6;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Crisp vector fuel pump silhouette
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3.0, -3.4, 4.4, 6.6);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-2.1, -2.5, 2.6, 2.2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(1.5, -1.6);
    ctx.lineTo(3.2, -0.4);
    ctx.lineTo(3.2, 2.6);
    ctx.stroke();
    ctx.restore();

    if (mode === 'fullmap' && zoom >= 0.16) {
      ctx.save();
      ctx.font = 'italic 800 10.5px "Barlow Condensed", sans-serif';
      const lbl = `⛽ ${fs.name}`;
      const tw = ctx.measureText(lbl).width + 8;
      if (tryReserveRect(sx, sy - 13, tw, 12)) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.strokeText(lbl, sx, sy - 13);
        ctx.fillStyle = '#b91c1c';
        ctx.fillText(lbl, sx, sy - 13);
      }
      ctx.restore();
    }
  }

  // 7e. Ankara Car Washes (crisp sky-blue water droplet badge!)
  for (let i = 0; i < CAR_WASHES.length; i++) {
    const cw = CAR_WASHES[i];
    const sx = toScreenX(cw.x, cw.z);
    const sy = toScreenY(cw.x, cw.z);
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
    const r = mode === 'minimap' ? 5.8 : 7.4;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Crisp droplet silhouette
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -4.1);
    ctx.bezierCurveTo(3.2, -0.5, 3.3, 3.6, 0, 3.8);
    ctx.bezierCurveTo(-3.3, 3.6, -3.2, -0.5, 0, -4.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (mode === 'fullmap' && zoom >= 0.17) {
      ctx.save();
      ctx.font = 'italic 800 10.5px "Barlow Condensed", sans-serif';
      const lbl = `🚿 ${cw.name}`;
      const tw = ctx.measureText(lbl).width + 8;
      if (tryReserveRect(sx, sy - 13, tw, 12)) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.strokeText(lbl, sx, sy - 13);
        ctx.fillStyle = '#0369a1';
        ctx.fillText(lbl, sx, sy - 13);
      }
      ctx.restore();
    }
  }

  // 7f. Temporary Roadworks (dashed caution road highlight + amber warning triangle!)
  const roadworks = opts.roadworks ?? [];
  for (let i = 0; i < roadworks.length; i++) {
    const rw = roadworks[i];
    const edge = OSM_EDGES[rw.edgeId];
    if (edge) {
      const ax = toScreenX(edge.ax, edge.az);
      const ay = toScreenY(edge.ax, edge.az);
      const bx = toScreenX(edge.bx, edge.bz);
      const by = toScreenY(edge.bx, edge.bz);
      ctx.save();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = mode === 'minimap' ? 5.5 : 7;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();
    }
    const sx = toScreenX(rw.x, rw.z);
    const sy = toScreenY(rw.x, rw.z);
    if (sx < -24 || sx > W + 24 || sy < -24 || sy > H + 24) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(8.2, 6.2);
    ctx.lineTo(-8.2, 6.2);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();
    ctx.fillStyle = '#111622';
    ctx.font = '900 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 1.5);
    ctx.restore();

    if (mode === 'fullmap') {
      ctx.save();
      ctx.font = 'italic 800 11px "Barlow Condensed", sans-serif';
      const lbl = `🚧 ${rw.roadName} (Yol Çalışması)`;
      const tw = ctx.measureText(lbl).width + 8;
      if (tryReserveRect(sx, sy - 15, tw, 13)) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeText(lbl, sx, sy - 15);
        ctx.fillStyle = '#c2410c';
        ctx.fillText(lbl, sx, sy - 15);
      }
      ctx.restore();
    }
  }

  // 8. Upright Active Passenger Pickup (GREEN) & Destination (RED) Teardrop Pins + Custom GPS Pin
  const pulsePhase = (elapsedSec * 1.1) % 1;

  const drawTargetPin = (wx: number, wz: number, fill: string, innerFill: string, clampToEdge: boolean) => {
    const rawX = toScreenX(wx, wz);
    const rawY = toScreenY(wx, wz);
    const margin = 12;
    const inView = rawX >= margin && rawX <= W - margin && rawY >= margin + 10 && rawY <= H - margin;

    if (inView || !clampToEdge) {
      drawTeardropPin(ctx, rawX, rawY, fill, innerFill, mode === 'minimap' ? 0.92 : 1.08, pulsePhase);
    } else {
      const clampedX = Math.max(margin, Math.min(W - margin, rawX));
      const clampedY = Math.max(margin, Math.min(H - margin, rawY));
      const ang = Math.atan2(rawY - anchorY, rawX - anchorX);
      drawEdgeMarkerBadge(ctx, clampedX, clampedY, ang, fill);
    }
  };

  if (activeRide) {
    const isPickup = activeRide.phase === 'going_to_pickup';
    const tx = isPickup ? activeRide.pickupX : activeRide.dropoffX;
    const tz = isPickup ? activeRide.pickupZ : activeRide.dropoffZ;
    drawTargetPin(
      tx,
      tz,
      isPickup ? '#16a34a' : '#ea4335',
      isPickup ? '#ffffff' : '#991b1b',
      mode === 'minimap'
    );
  } else if (customNavTarget) {
    drawTargetPin(customNavTarget.x, customNavTarget.z, '#ea4335', '#ffffff', mode === 'minimap');
  }

  if (previewTarget && mode === 'fullmap') {
    drawTeardropPin(ctx, toScreenX(previewTarget.x, previewTarget.z), toScreenY(previewTarget.x, previewTarget.z), '#1a73e8', '#ffffff', 1.12, pulsePhase);
  }

  // 9. Spotted TAG Vehicle (emerald green target) or Rival Taxi Warning Pin (red)
  if (rival && rival.active) {
    const rx = toScreenX(rival.carX, rival.carZ);
    const ry = toScreenY(rival.carX, rival.carZ);
    const cx = mode === 'minimap' ? Math.max(10, Math.min(W - 10, rx)) : rx;
    const cy = mode === 'minimap' ? Math.max(10, Math.min(H - 10, ry)) : ry;
    const isCatchTag = rival.kind === 'taxi_catch_tag';
    if (isCatchTag) {
      ctx.strokeStyle = 'rgba(22, 163, 74, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 7 + pulsePhase * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 6.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isCatchTag ? '#16a34a' : '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 10. Player Directional Navigation Arrow: centered & pointing UP in heading-up minimap, heading-synced in fullmap!
  const playerArrowRot = useHeadingUp ? 0 : Math.PI - playerAngle;
  drawPlayerNavArrow(
    ctx,
    toScreenX(playerX, playerZ),
    toScreenY(playerX, playerZ),
    playerArrowRot,
    career,
    mode === 'minimap' ? 0.96 : 1.05
  );
}
