import { GARAGE_WALLS, PUMP_AREA, SERVICE_LOTS, serviceLocal, serviceWorld, type ServiceLot } from '../data/serviceLots';
import {
  CROSSWALK_HALF_DEPTH, CROSSWALK_STRIPE_WIDTH, buildIntersectionRing, computeEdgeEndPair, getJunctionLayout, getRoadMarkings,
} from './roadMarkings';
import { getHomeAccess } from '../systems/dailyLife';
import type { AssistTruck } from '../systems/roadsideAssist';
import { bakePaintedParts, freezeStatic, mergeStaticMeshes } from './meshMerge';
import { RoadWeather } from './roadWeather';
import { getPhaseColor, getSignalHeads, type SignalColor } from './trafficSignals';
import * as THREE from 'three';
import {
  ANKARA_LANDMARKS,
  CHUNK_SIZE,
  ChunkData,
  OSM_ADJ,
  OSM_EDGES,
  OSM_NODE_DEGREE,
  OSM_NODE_MAX_CLS,
  OSM_NODE_MAX_WIDTH,
  OsmEdge,
  RADAR_ZONES,
  TrafficLightNode,
  WorldBuilding,
  getAnkaraElevation,
  getServiceAccess,
  getBuildingsNear,
  getChunkCoords,
  chunkDataSteps,
  getDistrictVisualZone,
  getEdgesInBounds,
  getLandmarkCollidersNear,
  getNearestRoadSegment,
  getNodeHubRadius,
  isNearAnyRoadEdge,
  isPointBlockedBySolid,
  isPointInsideOtherRoad,
} from '../data/ankaraMapData';
import { getComicTextureLibrary, ComicTextureLibrary } from '../art/comicTextures';
import {
  ActiveRoadwork,
  CameraSettings,
  CareerMode,
  NavRoutePoint,
  VehicleCustomizationState,
  VehicleDef,
  WaitingPassenger,
  WeatherMood,
} from '../types/game';
import type { PropertyDef } from '../types/game';
import { getCustomPart, PREMIUM_RIM_DESIGNS, PREMIUM_WRAP_STRIPES } from '../data/customization';
import { CAR_WASHES, FUEL_STATIONS } from '../data/livingCity';
import { REPAIR_SHOPS } from '../data/bossProgression';
import { LandmarkRenderHandle, buildLandmarkModel } from './LandmarkModels';

export interface TrafficCarRenderState {
  id: number;
  x: number;
  z: number;
  angle: number;
  color: string;
  isTaxi: boolean;
  isPolice?: boolean;
  bodyStyle?: 'sedan' | 'hatchback' | 'suv' | 'minibus' | 'van';
  familiarLabel?: string;
}

export interface PedestrianRenderState {
  id: number;
  x: number;
  z: number;
  color: string;
  phase: number;
}

export interface WorldRenderInput {
  dt: number;
  elapsedSec: number;
  timeMinutes: number; // 0..1440
  weather: WeatherMood;
  playerX: number;
  playerZ: number;
  playerAngle: number;
  playerSteer: number;
  playerSpeed: number;
  nitroActive: boolean;
  headlightFlash: number; // 0..1 double-pulse headlight flash intensity (visible day & night!)
  career: CareerMode;
  vehicle: VehicleDef;
  customization?: VehicleCustomizationState;
  customPlate?: { text: string; accentHex: string };
  vehicleDamage?: number;
  vehicleCleanliness?: number;
  driveInService?: { id: string; progress: number } | null;
  roadworks?: ActiveRoadwork[];
  cameraSettings: CameraSettings;
  trafficCars: TrafficCarRenderState[];
  pedestrians: PedestrianRenderState[];
  waitingPassengers: WaitingPassenger[];
  destination: { x: number; z: number; color: string; label?: string } | null;
  activeRoute: NavRoutePoint[];
  routeColor: string;
  rivalCar: { x: number; z: number; angle: number; isTagRival?: boolean } | null;
  assistTruck: AssistTruck | null;
  /** Homes the driver owns or rents; the nearest one gets a kerb-side house sign. */
  homes: PropertyDef[];
  safeZone: { x: number; z: number; radius: number } | null;
  paused?: boolean;
}

export type GraphicsQualityTier = 'high' | 'medium' | 'low';

interface ServiceVisual {
  lot: ServiceLot;
  roof: THREE.Object3D[];
  shutter?: THREE.Mesh;
  brush?: THREE.Group;
  opacity: number;
  faded: boolean;
}

const ROOF_MIN_OPACITY = 0.2;

interface TrafficLightMeshGroup {
  lamps: THREE.InstancedMesh;
  /** Three consecutive lamp instances (red, yellow, green) per entry. */
  heads: Array<{ node: TrafficLightNode; phase: 0 | 1; color: SignalColor | null }>;
}

const POLICE_BLUE_ON = new THREE.Color('#38b6ff');
const POLICE_BLUE_OFF = new THREE.Color('#123e8a');
const POLICE_RED_ON = new THREE.Color('#ff3344');
const POLICE_RED_OFF = new THREE.Color('#7a1622');
const RIVAL_TAG_COLOR = new THREE.Color('#22c55e');
const RIVAL_TAXI_COLOR = new THREE.Color('#ff3b30');

interface PassengerVisual {
  group: THREE.Group;
  sprite: THREE.Sprite;
  frames: [THREE.CanvasTexture, THREE.CanvasTexture];
  bubble: THREE.Sprite;
  ring: THREE.Mesh;
  badge?: THREE.Sprite;
}

interface LoadedChunk {
  key: string;
  cx: number;
  cz: number;
  lod: 'high' | 'low';
  group: THREE.Group;
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
  disposableInstanced: THREE.InstancedMesh[];
  trafficLights: TrafficLightMeshGroup[];
}

const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: '#141720', side: THREE.BackSide });
const INK_MAT = new THREE.MeshBasicMaterial({ color: '#141720' });
// Lightweight MeshLambertMaterial cuts Android mobile GPU fragment shader load ~65% with bright cartoon shading!
// Asphalt marks the stencil buffer; everything laid around a road is kept off the marked pixels.
const UNDER_ROAD: THREE.MaterialParameters = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc };
const ROAD_CURB_BEVEL_MAT = new THREE.MeshLambertMaterial({
  ...UNDER_ROAD,
  color: '#d1c7b2',
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: 2,
  polygonOffsetUnits: 2,
});
const POLE_MAT = new THREE.MeshLambertMaterial({ color: '#384152' });
const TREE_TRUNK_MAT = new THREE.MeshLambertMaterial({ color: '#734d2c' });
const PASSENGER_RING_GEO = new THREE.RingGeometry(1.75, 2.55, 24).rotateX(-Math.PI / 2);
const PASSENGER_RING_GOLD_MAT = new THREE.MeshBasicMaterial({
  color: '#f7c825',
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.92,
});
const PASSENGER_RING_PINK_MAT = new THREE.MeshBasicMaterial({
  color: '#d633a8',
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.92,
});
const TREE_CROWN_BASE_HEX = ['#3fb04a', '#7cc63f', '#2a9a55'];
const TREE_CROWN_MATS = TREE_CROWN_BASE_HEX.map((c) => new THREE.MeshLambertMaterial({ color: c }));
const CYPRESS_BASE_COLOR = new THREE.Color('#23834b');
const RIDGE_CAP_BASE_COLOR = new THREE.Color('#b03a1a');
const PARAPET_CAP_BASE_COLOR = new THREE.Color('#dfd2b8');
const CURB_BEVEL_BASE_COLOR = new THREE.Color('#d1c7b2');
const SNOW_TINT_COLOR = new THREE.Color('#edf6ff');
const SNOW_TREE_COLOR = new THREE.Color('#dcebf7');
const SNOW_GROUND_COLOR = new THREE.Color('#e6f1fc');

function createSnowflakeParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(240,249,255,0.92)');
  g.addColorStop(1, 'rgba(240,249,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRaindropParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(8, 0, 8, 32);
  g.addColorStop(0, 'rgba(186,230,253,0)');
  g.addColorStop(0.5, 'rgba(186,230,253,0.9)');
  g.addColorStop(1, 'rgba(224,242,254,0.2)');
  ctx.fillStyle = g;
  ctx.fillRect(6, 2, 4, 28);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
const LAMP_POST_MAT = new THREE.MeshLambertMaterial({ color: '#273042' });
const LAMP_BULB_MAT = new THREE.MeshLambertMaterial({
  color: '#fff4c2',
  emissive: '#ffd257',
  emissiveIntensity: 0.85,
});
const BUS_STOP_BLUE_MAT = new THREE.MeshLambertMaterial({ color: '#1f64bd' });
const BUS_STOP_GLASS_MAT = new THREE.MeshLambertMaterial({
  color: '#8ecae6',
  transparent: true,
  opacity: 0.55,
});
const BENCH_WOOD_MAT = new THREE.MeshLambertMaterial({ color: '#a86938' });
const CYPRESS_MAT = new THREE.MeshLambertMaterial({ color: '#23834b' });
const HISTORIC_LAMP_MAT = new THREE.MeshLambertMaterial({ color: '#4a3525' });
const HISTORIC_BULB_MAT = new THREE.MeshLambertMaterial({
  color: '#ffe599',
  emissive: '#ffaa33',
  emissiveIntensity: 0.95,
});
const BILLBOARD_PANEL_MATS = [
  new THREE.MeshLambertMaterial({ color: '#1d4ed8', emissive: '#1e40af', emissiveIntensity: 0.25 }),
  new THREE.MeshLambertMaterial({ color: '#d97706', emissive: '#b45309', emissiveIntensity: 0.25 }),
  new THREE.MeshLambertMaterial({ color: '#be123c', emissive: '#9f1239', emissiveIntensity: 0.22 }),
];
const CAFE_UMBRELLA_MATS = [
  new THREE.MeshLambertMaterial({ color: '#d9483b' }),
  new THREE.MeshLambertMaterial({ color: '#1f7a52' }),
  new THREE.MeshLambertMaterial({ color: '#e6a82e' }),
];
const CRATE_WOOD_MAT = new THREE.MeshLambertMaterial({ color: '#b57b42' });
const CRATE_METAL_MAT = new THREE.MeshLambertMaterial({ color: '#3b658a' });
const CYPRESS_GEO = new THREE.ConeGeometry(1.15, 4.4, 7);
const CYPRESS_OUTLINE_GEO = new THREE.ConeGeometry(1.26, 4.54, 7);
const UMBRELLA_GEO = new THREE.ConeGeometry(1.45, 0.72, 8);
const WATER_MAT = new THREE.MeshLambertMaterial({
  ...UNDER_ROAD,
  color: '#2d96cc',
  emissive: '#13476b',
  emissiveIntensity: 0.2,
});

// Shared unit geometries for blazing-fast chunk building / zero geometry churn
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
// Retain the original normals, UVs and winding. BoxGeometry orders faces ±X, ±Y, ±Z.
const BUILDING_BOX = UNIT_BOX.clone();
const faces = Array.from(UNIT_BOX.getIndex()!.array);
BUILDING_BOX.setIndex([...faces.slice(0, 12), ...faces.slice(24), ...faces.slice(12, 24)]);
BUILDING_BOX.clearGroups();
BUILDING_BOX.addGroup(0, 24, 0);
BUILDING_BOX.addGroup(24, 12, 1);

/**
 * True low-poly architectural 4-sloped hipped roof ("Ankara kırma çatı") with a horizontal ridge beam,
 * planar distortion-free UVs per slope, and a solid closed eaves base so roofs NEVER warp or appear hollow!
 */
function createUnitHipRoofGeometry(ridgeHalfLen = 0.24, inflate = 1.0): THREE.BufferGeometry {
  const hw = 0.5 * inflate;
  const hd = 0.5 * inflate;
  const bot = -0.5 * inflate;
  const top = 0.5 * inflate;
  const r = Math.max(0.02, ridgeHalfLen * inflate);

  // 4 base eaves corners (CCW from top) + 2 ridge endpoints along X axis
  const bl: [number, number, number] = [-hw, bot, hd];
  const br: [number, number, number] = [hw, bot, hd];
  const tr: [number, number, number] = [hw, bot, -hd];
  const tl: [number, number, number] = [-hw, bot, -hd];
  const rl: [number, number, number] = [-r, top, 0];
  const rr: [number, number, number] = [r, top, 0];

  const pos: number[] = [];
  const uv: number[] = [];
  const pushTri = (
    a: [number, number, number],
    ua: number,
    va: number,
    b: [number, number, number],
    ub: number,
    vb: number,
    c: [number, number, number],
    uc: number,
    vc: number
  ) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uv.push(ua, va, ub, vb, uc, vc);
  };

  // Front trapezoidal slope (+Z)
  pushTri(bl, 0, 0, br, 1, 0, rr, 0.5 + ridgeHalfLen, 1);
  pushTri(bl, 0, 0, rr, 0.5 + ridgeHalfLen, 1, rl, 0.5 - ridgeHalfLen, 1);
  // Back trapezoidal slope (-Z)
  pushTri(tr, 0, 0, tl, 1, 0, rl, 0.5 + ridgeHalfLen, 1);
  pushTri(tr, 0, 0, rl, 0.5 + ridgeHalfLen, 1, rr, 0.5 - ridgeHalfLen, 1);
  // Right hipped triangle (+X)
  pushTri(br, 0, 0, tr, 1, 0, rr, 0.5, 1);
  // Left hipped triangle (-X)
  pushTri(tl, 0, 0, bl, 1, 0, rl, 0.5, 1);
  // Closed underside eaves plate (prevents floating/hollow gaps from low camera angles)
  pushTri(bl, 0, 0, tl, 0, 1, tr, 1, 1);
  pushTri(bl, 0, 0, tr, 1, 1, br, 1, 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

const UNIT_HIP_ROOF = createUnitHipRoofGeometry(0.24, 1.0);
const UNIT_HIP_ROOF_OUTLINE = createUnitHipRoofGeometry(0.24, 1.045);
const CHIMNEY_MAT = new THREE.MeshLambertMaterial({ color: '#a84932' });
const CHIMNEY_CAP_MAT = new THREE.MeshLambertMaterial({ color: '#2b282b' });
const RIDGE_CAP_MAT = new THREE.MeshLambertMaterial({ color: '#b03a1a' });
const PARAPET_CAP_MAT = new THREE.MeshLambertMaterial({ color: '#dfd2b8' });
const TREE_TRUNK_GEO = new THREE.CylinderGeometry(0.24, 0.34, 2.2, 8);
const TREE_CROWN_GEO = new THREE.SphereGeometry(1.72, 12, 10);
const TREE_CROWN_OUTLINE_GEO = new THREE.SphereGeometry(1.88, 12, 10);
const LAMP_POLE_GEO = new THREE.CylinderGeometry(0.11, 0.16, 5.4, 7);
const LAMP_ARM_GEO = new THREE.BoxGeometry(0.14, 0.14, 1.35);
const LAMP_BULB_GEO = new THREE.SphereGeometry(0.32, 8, 8);
const TL_POLE_GEO = new THREE.CylinderGeometry(0.14, 0.18, 5.8, 8);
const SIGNAL_POLE_GEO = new THREE.CylinderGeometry(0.13, 0.19, 5.6, 8).translate(0, 2.8, 0);
const SIGNAL_LAMP_GEO = new THREE.CircleGeometry(0.47, 18);
const SIGNAL_POLE_MAT = new THREE.MeshLambertMaterial({ color: '#59636f' });
const SIGNAL_HOUSING_MAT = new THREE.MeshLambertMaterial({ color: '#20262e' });
const SIGNAL_BORDER_MAT = new THREE.MeshBasicMaterial({ color: '#f7c832' });
const SIGNAL_VISOR_MAT = new THREE.MeshLambertMaterial({ color: '#12161c' });
const SIGNAL_LAMP_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
const SIGNAL_LIT = { red: new THREE.Color('#ff2a1f'), yellow: new THREE.Color('#ffc21a'), green: new THREE.Color('#1fe05c') };
const SIGNAL_DARK = { red: new THREE.Color('#4a1512'), yellow: new THREE.Color('#4a3a10'), green: new THREE.Color('#0f3d1e') };
const SIGNAL_ORDER: readonly SignalColor[] = ['red', 'yellow', 'green'];

// Lightweight per-chunk vertex-accurate BufferGeometry batcher for seamless sloped comic roads & markings
class SurfaceBatch {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  indices: number[] = [];
  vertCount = 0;

  // Expects v0..v3 in upward-facing (+Y) CCW order: (v0, v1, v2) and (v0, v2, v3)
  addQuad(
    x0: number, y0: number, z0: number, u0: number, v0: number,
    x1: number, y1: number, z1: number, u1: number, v1: number,
    x2: number, y2: number, z2: number, u2: number, v2: number,
    x3: number, y3: number, z3: number, u3: number, v3: number
  ): void {
    const base = this.vertCount;
    this.positions.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
    this.normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    this.uvs.push(u0, v0, u1, v1, u2, v2, u3, v3);
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.vertCount += 4;
  }

  // Upward-facing (+Y) terrain-conforming circular hub disc (eliminates hill-clipping notches!)
  addSlopedDisc(cx: number, cz: number, yOffset: number, radius: number, segs: number, uvScale: number): void {
    const centerIdx = this.vertCount;
    const cy = getAnkaraElevation(cx, cz) + yOffset;
    this.positions.push(cx, cy, cz);
    this.normals.push(0, 1, 0);
    this.uvs.push(cx * uvScale, cz * uvScale);
    this.vertCount++;

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const px = cx + Math.cos(a) * radius;
      const pz = cz + Math.sin(a) * radius;
      const py = getAnkaraElevation(px, pz) + yOffset;
      this.positions.push(px, py, pz);
      this.normals.push(0, 1, 0);
      this.uvs.push(px * uvScale, pz * uvScale);
      this.vertCount++;
    }
    for (let i = 0; i < segs; i++) {
      // (center, next, cur) yields positive +Y normal!
      this.indices.push(centerIdx, centerIdx + 2 + i, centerIdx + 1 + i);
    }
  }

  // Upward-facing (+Y) terrain-conforming polygon fan ordered by increasing atan2(x - cx, z - cz)!
  addSlopedPolygon(cx: number, cz: number, yOffset: number, ring: Array<[number, number]>, uvScale: number): void {
    const n = ring.length;
    if (n < 3) return;
    const centerIdx = this.vertCount;
    const cy = getAnkaraElevation(cx, cz) + yOffset;
    this.positions.push(cx, cy, cz);
    this.normals.push(0, 1, 0);
    this.uvs.push(cx * uvScale, cz * uvScale);
    this.vertCount++;

    for (let i = 0; i < n; i++) {
      const [px, pz] = ring[i];
      const py = getAnkaraElevation(px, pz) + yOffset;
      this.positions.push(px, py, pz);
      this.normals.push(0, 1, 0);
      this.uvs.push(px * uvScale, pz * uvScale);
      this.vertCount++;
    }
    for (let i = 0; i < n; i++) {
      const cur = centerIdx + 1 + i;
      const next = centerIdx + 1 + ((i + 1) % n);
      this.indices.push(centerIdx, cur, next);
    }
  }

  toGeometry(): THREE.BufferGeometry | null {
    if (this.indices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

function createVehicleHeadingArrow(): { group: THREE.Group; fillMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();

  // Outer comic dark ink border chevron (cleanly readable without blocking road view)
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, 0.96);
  outerShape.lineTo(-0.78, -0.68);
  outerShape.lineTo(0, -0.26);
  outerShape.lineTo(0.78, -0.68);
  outerShape.closePath();

  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, 0.72);
  innerShape.lineTo(-0.56, -0.5);
  innerShape.lineTo(0, -0.17);
  innerShape.lineTo(0.56, -0.5);
  innerShape.closePath();

  const highlightShape = new THREE.Shape();
  highlightShape.moveTo(0, 0.46);
  highlightShape.lineTo(-0.22, -0.14);
  highlightShape.lineTo(0, -0.02);
  highlightShape.lineTo(0.22, -0.14);
  highlightShape.closePath();

  // rotateX(+PI/2) maps 2D shape +Y (arrow tip) cleanly to local +Z (vehicle forward heading!)
  const outerGeo = new THREE.ShapeGeometry(outerShape).rotateX(Math.PI / 2);
  const innerGeo = new THREE.ShapeGeometry(innerShape).rotateX(Math.PI / 2);
  const hiGeo = new THREE.ShapeGeometry(highlightShape).rotateX(Math.PI / 2);

  const outlineMat = new THREE.MeshBasicMaterial({
    color: '#141720',
    side: THREE.DoubleSide,
  });
  const fillMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    side: THREE.DoubleSide,
  });
  const hiMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const outlineMesh = new THREE.Mesh(outerGeo, outlineMat);
  const fillMesh = new THREE.Mesh(innerGeo, fillMat);
  fillMesh.position.y = 0.04;
  const hiMesh = new THREE.Mesh(hiGeo, hiMat);
  hiMesh.position.y = 0.08;

  group.add(outlineMesh, fillMesh, hiMesh);
  return { group, fillMat };
}

function makeRoundedRectShape(w: number, l: number, r: number): THREE.Shape {
  const hw = w * 0.5;
  const hl = l * 0.5;
  const rr = Math.min(r, hw * 0.9, hl * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hl);
  s.lineTo(hw - rr, -hl);
  s.quadraticCurveTo(hw, -hl, hw, -hl + rr);
  s.lineTo(hw, hl - rr);
  s.quadraticCurveTo(hw, hl, hw - rr, hl);
  s.lineTo(-hw + rr, hl);
  s.quadraticCurveTo(-hw, hl, -hw, hl - rr);
  s.lineTo(-hw, -hl + rr);
  s.quadraticCurveTo(-hw, -hl, -hw + rr, -hl);
  return s;
}

let cachedSoftShadowTex: THREE.CanvasTexture | null = null;
function getSoftCarShadowTexture(): THREE.CanvasTexture {
  if (cachedSoftShadowTex) return cachedSoftShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 60);
  g.addColorStop(0, 'rgba(10, 14, 24, 0.56)');
  g.addColorStop(0.68, 'rgba(10, 14, 24, 0.34)');
  g.addColorStop(1, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  cachedSoftShadowTex = tex;
  return tex;
}

let cachedHeadlightBeamTex: THREE.CanvasTexture | null = null;
function getHeadlightBeamTexture(): THREE.CanvasTexture {
  if (cachedHeadlightBeamTex) return cachedHeadlightBeamTex;
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 64;
  beamCanvas.height = 128;
  const bctx = beamCanvas.getContext('2d')!;
  const grad = bctx.createLinearGradient(32, 0, 32, 128);
  grad.addColorStop(0, 'rgba(255, 244, 185, 0.62)');
  grad.addColorStop(0.55, 'rgba(255, 232, 145, 0.22)');
  grad.addColorStop(1, 'rgba(255, 232, 145, 0)');
  bctx.fillStyle = grad;
  bctx.beginPath();
  bctx.moveTo(18, 0);
  bctx.lineTo(46, 0);
  bctx.lineTo(64, 128);
  bctx.lineTo(0, 128);
  bctx.closePath();
  bctx.fill();
  const tex = new THREE.CanvasTexture(beamCanvas);
  tex.needsUpdate = true;
  cachedHeadlightBeamTex = tex;
  return tex;
}

const cachedPlateTextures = new Map<string, THREE.CanvasTexture>();
function getLicensePlateTexture(plateText: string, accentHex: string): THREE.CanvasTexture {
  const key = `${plateText}|${accentHex}`;
  const hit = cachedPlateTextures.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 36;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fcf8ee';
  ctx.fillRect(0, 0, 128, 36);
  ctx.fillStyle = '#15519c';
  ctx.fillRect(0, 0, 18, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TR', 9, 26);
  ctx.strokeStyle = accentHex === '#fcf8ee' ? '#141720' : accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 125, 33);
  ctx.fillStyle = '#141720';
  ctx.font = '900 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 73, 19);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  cachedPlateTextures.set(key, tex);
  return tex;
}

function attachPremiumWheelFaces(group: THREE.Group, custom: VehicleCustomizationState, width: number, length: number, height: number): void {
  const rim = getCustomPart(custom.equippedRim);
  const design = PREMIUM_RIM_DESIGNS[rim.id];
  if (!design) return;
  const depth = 0.145;
  const face = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.028, 0.155, design.spokes > 8 ? 0.027 : 0.046),
    new THREE.MeshStandardMaterial({ color: '#fff4d0', roughness: 0.29, metalness: 0.71 }),
    design.spokes * 4,
  );
  const point = new THREE.Object3D();
  let idx = 0;
  for (const side of [-1, 1]) {
    for (const axle of [-1, 1]) {
      for (let i = 0; i < design.spokes; i++) {
        const angle = i * Math.PI * 2 / design.spokes;
        point.position.set(side * (width / 2 + 0.04 + depth), height + 0.13 * Math.cos(angle),
          axle * length * 0.3 + 0.13 * Math.sin(angle));
        point.rotation.x = angle + design.sweep;
        point.updateMatrix();
        face.setMatrixAt(idx++, point.matrix);
      }
    }
  }
  face.name = rim.id;
  group.add(face);
}

function attachVehicleCustomParts(
  group: THREE.Group,
  width: number,
  length: number,
  bodyH: number,
  cabinH: number,
  cabinZ: number,
  isTaxi: boolean,
  custom?: VehicleCustomizationState
): void {
  if (!custom) return;
  const wrapId = custom.equippedWrap || 'wrap_stock';
  const accId = custom.equippedAccessory || 'acc_none';
  const roofId = custom.equippedRoofSign || 'roof_stock';

  // Wrap stripes (always preserves yellow Taxi & green TAG base body color!)
  const premiumStripe = PREMIUM_WRAP_STRIPES[wrapId];
  if (premiumStripe || wrapId === 'wrap_stripe' || wrapId === 'wrap_ankara06') {
    const stripeCol = premiumStripe?.primary ?? (wrapId === 'wrap_ankara06' ? '#15519c' : '#1b2230');
    const subCol = premiumStripe?.pinstripe ?? (wrapId === 'wrap_ankara06' ? '#f4b41a' : '#f8fafc');
    const stripeMat = new THREE.MeshBasicMaterial({ color: stripeCol });
    const subMat = new THREE.MeshBasicMaterial({ color: subCol });
    for (const sx of [-0.2, 0.2]) {
      const hoodS = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, length * 0.28), stripeMat);
      hoodS.position.set(sx, bodyH + 0.305, length * 0.31);
      const trunkS = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, length * 0.18), stripeMat);
      trunkS.position.set(sx, bodyH + 0.305, -length * 0.36);
      group.add(hoodS, trunkS);
    }
    const centerPin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, length * 0.26), subMat);
    centerPin.position.set(0, bodyH + 0.308, length * 0.31);
    group.add(centerPin);
  }

  // Non-taxi (TAG) optional sleek roof beacon accent (subtle green/gold/LED strip — preserves TAG civilian look!)
  if (!isTaxi && roofId !== 'roof_stock') {
    const roofCol = getCustomPart(roofId).swatch;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.14, 0.26),
      new THREE.MeshStandardMaterial({ color: roofCol, emissive: roofCol, emissiveIntensity: 0.65, roughness: 0.25 })
    );
    bar.position.set(0, bodyH + cabinH + 0.34, cabinZ + 0.06);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.32), INK_MAT);
    barBase.position.set(0, bodyH + cabinH + 0.25, cabinZ + 0.06);
    bar.name = roofId;
    group.add(barBase, bar);
  }

  // Lightweight 3D accessories
  if (accId === 'acc_spoiler') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.08, 0.32), INK_MAT);
    wing.position.set(0, bodyH + 0.56, -length * 0.44);
    for (const sx of [-width * 0.3, width * 0.3]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.14), INK_MAT);
      strut.position.set(sx, bodyH + 0.4, -length * 0.43);
      group.add(strut);
    }
    group.add(wing);
  } else if (accId === 'acc_flag') {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.35, 6), INK_MAT);
    mast.position.set(width * 0.38, bodyH + 0.88, -length * 0.38);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.34, 0.54),
      new THREE.MeshBasicMaterial({ color: '#e11d48' })
    );
    flag.position.set(width * 0.38, bodyH + 1.38, -length * 0.38 - 0.26);
    group.add(mast, flag);
  } else if (accId === 'acc_fog') {
    const fogMat = new THREE.MeshBasicMaterial({ color: '#ffe55c' });
    const exhMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2, metalness: 0.75 });
    for (const side of [-1, 1]) {
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.1), fogMat);
      fog.position.set(side * (width * 0.33), 0.36, length * 0.5 + 0.16);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 8).rotateX(Math.PI / 2), exhMat);
      pipe.position.set(side * (width * 0.24), 0.26, -length * 0.5 - 0.12);
      group.add(fog, pipe);
    }
  }
  const accessory = getCustomPart(accId);
  if (accessory.premiumPackId) {
    const trim = new THREE.Group();
    trim.name = accessory.id;
    const decorate = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
      mesh.position.set(x, y, z);
      trim.add(mesh);
    };
    switch (accId) {
      case 'acc_gold_mirror':
        for (const side of [-1, 1]) {
          decorate(new THREE.BoxGeometry(0.19, 0.08, 0.2), accessory.swatch,
            side * (width / 2 + 0.16), bodyH + 0.39, cabinZ + length * 0.18);
        }
        break;
      case 'acc_velvet_dash':
        decorate(new THREE.BoxGeometry(width * 0.62, 0.06, 0.17), accessory.swatch, 0, bodyH + 0.41, cabinZ + length * 0.25);
        break;
      case 'acc_tesbih_interior': {
        const bead = new THREE.SphereGeometry(0.045, 7, 6);
        const z = cabinZ + length * 0.23;
        for (let i = -2; i <= 2; i++) {
          decorate(bead, accessory.swatch, i * 0.047, bodyH + 0.49 + i * i * 0.014, z);
        }
        break;
      }
      case 'acc_vip_interior':
      case 'acc_diplomat_badge': {
        const z = length * 0.39;
        decorate(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 12), accessory.swatch, 0, bodyH + 0.34, z);
        decorate(new THREE.CylinderGeometry(0.051, 0.051, 0.051, 10), '#faf2de', 0, bodyH + 0.353, z);
        break;
      }
    }
    group.add(trim);
  }

}

function createHeadlightBeamMesh(width: number, length: number): THREE.Mesh {
  const beamGeo = new THREE.PlaneGeometry(width * 1.6, 7.2);
  const beamMat = new THREE.MeshBasicMaterial({
    map: getHeadlightBeamTexture(),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.12, length / 2 + 3.5);
  beam.name = 'headlightBeam';
  return beam;
}

/**
 * Stylized, clean 2.5D arcade yellow Ankara Taxi mesh:
 * rounded beveled bodywork, crisp comic ink outline, panoramic dark glass with sheen,
 * side mirrors, checkered door stripes, chrome bumpers/grille, glowing TAKSİ roof lightbox,
 * alloy-rimmed tires, and bright warm headlights + wrap-around red tail lights.
 */
function createStylizedTaxiMesh(
  bodyColor: string,
  accentColor: string,
  style: 'sedan' | 'hatchback' | 'sport' | 'suv' | 'vip',
  textures: ComicTextureLibrary,
  customization?: VehicleCustomizationState,
  customPlate?: { text: string; accentHex: string }
): THREE.Group {
  const group = new THREE.Group();
  const length = style === 'hatchback' ? 3.85 : style === 'suv' ? 4.45 : style === 'vip' ? 4.5 : 4.25;
  const width = style === 'suv' ? 2.24 : 2.12;
  const bodyH = style === 'suv' ? 0.8 : 0.72;
  const taxiYellow = bodyColor || '#ffbf00';
  const isGlossWrap = customization?.equippedWrap === 'wrap_gloss';
  const rimPart = customization ? getCustomPart(customization.equippedRim) : null;
  const platePart = customization ? getCustomPart(customization.equippedPlate) : null;
  const roofId = customization?.equippedRoofSign || 'roof_stock';

  // 1. Soft rounded ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.15, length + 1.15),
    new THREE.MeshBasicMaterial({
      map: getSoftCarShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  // 2. Sculpted rounded lower chassis + crisp dark comic outline shell
  const bodyShape = makeRoundedRectShape(width, length, 0.44);
  const chassisGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: bodyH * 0.84,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 8,
  });
  chassisGeo.rotateX(-Math.PI / 2);

  const paintMat = new THREE.MeshStandardMaterial({
    color: taxiYellow,
    // Keeps taxi yellow from turning olive under blue night light.
    emissive: '#ff9a00',
    emissiveIntensity: 0.16,
    roughness: isGlossWrap ? 0.14 : 0.34,
    metalness: isGlossWrap ? 0.36 : 0.12,
  });
  const chassisMesh = new THREE.Mesh(chassisGeo, paintMat);
  chassisMesh.position.y = 0.27;
  group.add(chassisMesh);

  const outlineGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(width + 0.08, length + 0.08, 0.48), {
    depth: bodyH * 0.88,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 8,
  });
  outlineGeo.rotateX(-Math.PI / 2);
  const chassisOutline = new THREE.Mesh(outlineGeo, OUTLINE_MAT);
  chassisOutline.position.y = 0.25;
  group.add(chassisOutline);

  // Sculpted sunlit hood & trunk top accent plate (textured comic shine + checkered edge!)
  const hoodDeck = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.82, 0.05, length * 0.86),
    new THREE.MeshStandardMaterial({
      map: textures.getCarTopTexture(taxiYellow, accentColor, true),
      emissive: '#ff9a00',
      emissiveIntensity: 0.12,
      roughness: 0.3,
      metalness: 0.1,
    })
  );
  hoodDeck.position.set(0, bodyH + 0.26, 0);
  group.add(hoodDeck);

  // 3. Sporty dark bumpers + chrome grille + Ankara 06 plates
  const bumperMat = new THREE.MeshStandardMaterial({ color: '#1b202c', roughness: 0.55, metalness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e5edf7', roughness: 0.22, metalness: 0.65 });
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.24, 0.26), bumperMat);
  frontBumper.position.set(0, 0.35, length * 0.5 + 0.05);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.24, 0.24), bumperMat);
  rearBumper.position.set(0, 0.35, -length * 0.5 - 0.04);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, 0.19, 0.1), bumperMat);
  grille.position.set(0, 0.57, length * 0.5 + 0.08);
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.46, 0.045, 0.12), chromeMat);
  grilleBar.position.set(0, 0.61, length * 0.5 + 0.09);
  const plateText = customPlate?.text || platePart?.plateText || '06 T 006';
  const plateAccent = customPlate?.accentHex || platePart?.swatch || '#f59e0b';
  const plateMat = new THREE.MeshBasicMaterial({ map: getLicensePlateTexture(plateText, plateAccent) });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.17, 0.06), plateMat);
  frontPlate.position.set(0, 0.36, length * 0.5 + 0.17);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.17, 0.06), plateMat);
  rearPlate.position.set(0, 0.36, -length * 0.5 - 0.15);
  group.add(frontBumper, rearBumper, grille, grilleBar, frontPlate, rearPlate);

  // 4. Sleek panoramic tinted cabin greenhouse + beveled yellow roof
  const cabinW = width * 0.82;
  const cabinLen = style === 'hatchback' ? length * 0.56 : style === 'suv' ? length * 0.62 : length * 0.52;
  const cabinH = style === 'suv' ? 0.62 : 0.56;
  const cabinZ = style === 'hatchback' ? -0.14 : -0.12;

  const cabinShape = makeRoundedRectShape(cabinW, cabinLen, 0.26);
  const glassGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinH * 0.86,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 6,
  });
  glassGeo.rotateX(-Math.PI / 2);
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1e3a57',
    roughness: 0.14,
    metalness: 0.45,
  });
  const cabinGlass = new THREE.Mesh(glassGeo, glassMat);
  cabinGlass.position.set(0, bodyH + 0.26, cabinZ);
  group.add(cabinGlass);

  const cabinOutlineGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(cabinW + 0.07, cabinLen + 0.07, 0.29), {
    depth: cabinH * 0.88,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 6,
  });
  cabinOutlineGeo.rotateX(-Math.PI / 2);
  const cabinOutline = new THREE.Mesh(cabinOutlineGeo, OUTLINE_MAT);
  cabinOutline.position.set(0, bodyH + 0.25, cabinZ);
  group.add(cabinOutline);

  // Glossy angled windshield highlight strip (instant stylized top-down sparkle!)
  const windHighlight = new THREE.Mesh(
    new THREE.BoxGeometry(cabinW * 0.72, 0.035, 0.24),
    new THREE.MeshBasicMaterial({ color: '#9ad4ff', transparent: true, opacity: 0.58 })
  );
  windHighlight.position.set(-0.08, bodyH + cabinH * 0.72 + 0.25, cabinZ + cabinLen * 0.43);
  windHighlight.rotation.x = 0.45;
  group.add(windHighlight);

  // Sleek beveled yellow roof cap sitting crisply atop the cabin
  const roofShape = makeRoundedRectShape(cabinW * 0.88, cabinLen * 0.7, 0.22);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 6,
  });
  roofGeo.rotateX(-Math.PI / 2);
  const roofCap = new THREE.Mesh(
    roofGeo,
    new THREE.MeshStandardMaterial({ color: '#ffd426', roughness: 0.28, metalness: 0.1 })
  );
  roofCap.position.set(0, bodyH + cabinH + 0.26, cabinZ - 0.03);
  group.add(roofCap);

  // 5. Iconic glowing TAKSİ roof lightbox on dark mounting cradle (customizable style!)
  const premiumRoof = getCustomPart(roofId).premiumPackId ? getCustomPart(roofId).swatch : null;
  const signW = roofId === 'roof_retro' ? 1.24 : roofId === 'roof_vip' || premiumRoof ? 1.12 : 0.98;
  const signH = roofId === 'roof_vip' ? 0.4 : 0.34;
  const signEmissive = premiumRoof ?? (roofId === 'roof_neon' ? '#b8f2ff' : roofId === 'roof_vip' ? '#ffd700' : '#ffdf4d');
  const signIntensity = roofId === 'roof_neon' ? 1.35 : roofId === 'roof_vip' ? 1.1 : 0.85;
  const mountBase = new THREE.Mesh(
    new THREE.BoxGeometry(signW + 0.08, 0.09, 0.44),
    roofId === 'roof_vip' || premiumRoof ? new THREE.MeshStandardMaterial({ color: premiumRoof ?? '#ffd700', roughness: 0.25, metalness: 0.65 }) : INK_MAT
  );
  mountBase.position.set(0, bodyH + cabinH + 0.4, cabinZ + 0.08);
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.carRoofTaxi,
    emissive: new THREE.Color(signEmissive),
    emissiveIntensity: signIntensity,
    roughness: 0.25,
  });
  const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.38), signMat);
  taxiSign.position.set(0, bodyH + cabinH + 0.56, cabinZ + 0.08);
  const signInkCap = new THREE.Mesh(
    new THREE.BoxGeometry(signW + 0.06, 0.055, 0.42),
    roofId === 'roof_vip' || premiumRoof ? new THREE.MeshStandardMaterial({ color: premiumRoof ?? '#ffd700', roughness: 0.2, metalness: 0.7 }) : INK_MAT
  );
  signInkCap.position.set(0, bodyH + cabinH + 0.56 + signH * 0.5 + 0.02, cabinZ + 0.08);
  taxiSign.name = roofId;
  group.add(mountBase, taxiSign, signInkCap);

  // 6. Stylized side mirrors (great top-down game-car silhouette!)
  for (const side of [-1, 1]) {
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), INK_MAT);
    mirrorStem.position.set(side * (width * 0.5 + 0.12), bodyH + 0.3, cabinZ + cabinLen * 0.34);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.18), paintMat);
    mirrorCap.position.set(side * (width * 0.5 + 0.16), bodyH + 0.32, cabinZ + cabinLen * 0.36);
    group.add(mirrorStem, mirrorCap);
  }

  // 7. Crisp black-and-white checkered taxi door band on both sides
  const checkerMat = new THREE.MeshBasicMaterial({ map: textures.taxiSideChecker });
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, length * 0.66), checkerMat);
    stripe.position.set(side * (width * 0.5 + 0.1), bodyH * 0.58 + 0.24, -0.02);
    group.add(stripe);
  }

  // 8. Chunky recessed arcade tires with customizable alloy hubcaps
  const rimMat = rimPart
    ? new THREE.MeshStandardMaterial({
        color: rimPart.swatch,
        roughness: rimPart.id === 'rim_chrome' ? 0.1 : rimPart.id === 'rim_black' ? 0.55 : 0.24,
        metalness: rimPart.id === 'rim_chrome' ? 0.9 : rimPart.id === 'rim_gold' ? 0.72 : 0.5,
      })
    : chromeMat;
  const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.28, 12);
  hubGeo.rotateZ(Math.PI / 2);
  for (const [wx, wy, wz] of [
    [-width * 0.5 - 0.04, 0.37, length * 0.3],
    [width * 0.5 + 0.04, 0.37, length * 0.3],
    [-width * 0.5 - 0.04, 0.37, -length * 0.3],
    [width * 0.5 + 0.04, 0.37, -length * 0.3],
  ]) {
    const tire = new THREE.Mesh(wheelGeo, INK_MAT);
    tire.position.set(wx, wy, wz);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.set(wx, wy, wz);
    group.add(tire, hub);
  }

  // 9. Stylized dual glowing headlights, amber front corners & vivid wrap-around red tail lights
  const headGlowMat = new THREE.MeshBasicMaterial({ color: '#fffbe0' });
  const tailGlowMat = new THREE.MeshBasicMaterial({ color: '#ff2e2e' });
  const turnSignalMat = new THREE.MeshBasicMaterial({ color: '#ff9500' });
  for (const side of [-1, 1]) {
    const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.12), INK_MAT);
    hlBezel.position.set(side * (width * 0.31), bodyH * 0.62 + 0.24, length * 0.5 + 0.06);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.17, 0.14), headGlowMat);
    hl.position.set(side * (width * 0.31), bodyH * 0.62 + 0.24, length * 0.5 + 0.08);
    const fInd = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.14), turnSignalMat);
    fInd.position.set(side * (width * 0.44), bodyH * 0.62 + 0.24, length * 0.5 + 0.05);
    const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.12), INK_MAT);
    tlBezel.position.set(side * (width * 0.3), bodyH * 0.62 + 0.24, -length * 0.5 - 0.06);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.14), tailGlowMat);
    tl.position.set(side * (width * 0.3), bodyH * 0.62 + 0.24, -length * 0.5 - 0.08);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), turnSignalMat);
    ind.position.set(side * (width * 0.44), bodyH * 0.62 + 0.24, -length * 0.5 - 0.07);
    // Crisp dark lower rocker panel trim for grounded automotive stance
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, length * 0.58), bumperMat);
    rocker.position.set(side * (width * 0.5 + 0.03), 0.31, 0);
    group.add(hlBezel, hl, fInd, tlBezel, tl, ind, rocker);
  }

  // 10. Custom garage wraps & accessories + headlight beam cone
  attachVehicleCustomParts(group, width, length, bodyH, cabinH, cabinZ, true, customization);
  if (customization) attachPremiumWheelFaces(group, customization, width, length, 0.37);
  group.add(createHeadlightBeamMesh(width, length));

  return group;
}

/**
 * Stylized, attractive 2.5D pearl-white modern TAG sedan mesh:
 * sculpted aerodynamic rounded bodywork, crisp comic ink outline, panoramic dark glass with sky sheen,
 * sleek LED daytime running light bar, full-width red LED taillight strip, side mirrors, alloy rims,
 * custom 06 Ankara plates, and subtle modern trim (preserving green TAG interface identity!).
 */
function createStylizedTagSedanMesh(
  bodyColor: string,
  style: 'sedan' | 'hatchback' | 'sport' | 'suv' | 'vip',
  customization?: VehicleCustomizationState,
  customPlate?: { text: string; accentHex: string }
): THREE.Group {
  const group = new THREE.Group();
  const length = style === 'vip' ? 4.55 : style === 'sport' ? 4.35 : 4.3;
  const width = 2.12;
  const bodyH = style === 'sport' ? 0.66 : 0.7;
  const pearlWhite = bodyColor || '#f8fafc';
  const isGlossWrap = customization?.equippedWrap === 'wrap_gloss';
  const rimPart = customization ? getCustomPart(customization.equippedRim) : null;
  const platePart = customization ? getCustomPart(customization.equippedPlate) : null;

  // 1. Soft rounded ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.15, length + 1.15),
    new THREE.MeshBasicMaterial({ map: getSoftCarShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  // 2. Aerodynamic beveled pearl-white sedan bodywork + crisp dark comic outline
  const chassisGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(width, length, 0.48), {
    depth: bodyH * 0.84,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 8,
  });
  chassisGeo.rotateX(-Math.PI / 2);
  const paintMat = new THREE.MeshStandardMaterial({
    color: pearlWhite,
    roughness: isGlossWrap ? 0.12 : 0.24,
    metalness: isGlossWrap ? 0.38 : 0.18,
  });
  const chassisMesh = new THREE.Mesh(chassisGeo, paintMat);
  chassisMesh.position.y = 0.26;
  group.add(chassisMesh);

  const outlineGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(width + 0.08, length + 0.08, 0.52), {
    depth: bodyH * 0.80,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.11,
    bevelSegments: 2,
    curveSegments: 8,
  });
  outlineGeo.rotateX(-Math.PI / 2);
  const chassisOutline = new THREE.Mesh(outlineGeo, OUTLINE_MAT);
  chassisOutline.position.y = 0.24;
  group.add(chassisOutline);

  // Subtle sculpted hood character lines (seated cleanly above hood top with zero coplanar overlap)
  const hoodLineMat = new THREE.MeshLambertMaterial({ color: '#dbe4f0' });
  for (const sx of [-0.42, 0.42]) {
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, length * 0.26), hoodLineMat);
    crease.position.set(sx, bodyH + 0.295, length * 0.31);
    group.add(crease);
  }

  // 3. Modern sporty lower diffuser, dark gloss front grille & Ankara 06 plates
  const trimMat = new THREE.MeshStandardMaterial({ color: '#181e2c', roughness: 0.38, metalness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e8eff8', roughness: 0.18, metalness: 0.78 });
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.2, 0.24), trimMat);
  frontLip.position.set(0, 0.32, length * 0.5 + 0.05);
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.22, 0.24), trimMat);
  rearDiffuser.position.set(0, 0.32, -length * 0.5 - 0.04);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, 0.18, 0.1), trimMat);
  grille.position.set(0, 0.54, length * 0.5 + 0.08);
  const grilleChrome = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.04, 0.12), chromeMat);
  grilleChrome.position.set(0, 0.61, length * 0.5 + 0.09);
  const tagPlateText = customPlate?.text || platePart?.plateText || '06 ANK 42';
  const tagPlateAccent = customPlate?.accentHex || platePart?.swatch || '#16a34a';
  const plateMat = new THREE.MeshBasicMaterial({ map: getLicensePlateTexture(tagPlateText, tagPlateAccent) });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.17, 0.06), plateMat);
  frontPlate.position.set(0, 0.34, length * 0.5 + 0.16);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.17, 0.06), plateMat);
  rearPlate.position.set(0, 0.34, -length * 0.5 - 0.15);
  group.add(frontLip, rearDiffuser, grille, grilleChrome, frontPlate, rearPlate);

  // 4. Sleek panoramic tinted cabin greenhouse + zero-z-fighting pearl-white roof & glass sunroof
  const cabinW = width * 0.82;
  const cabinLen = length * 0.55;
  const cabinH = 0.52;
  const cabinZ = -0.14;

  // Strictly separated vertical planes eliminate all roof/sunroof/outline z-fighting on mobile 16-bit depth buffers!
  const glassGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(cabinW, cabinLen, 0.28), {
    depth: cabinH * 0.76,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 2,
    curveSegments: 6,
  });
  glassGeo.rotateX(-Math.PI / 2);
  const glassMat = new THREE.MeshLambertMaterial({ color: '#18304a' });
  const cabinGlass = new THREE.Mesh(glassGeo, glassMat);
  cabinGlass.position.set(0, bodyH + 0.25, cabinZ);
  group.add(cabinGlass);

  // BackSide cabin outline ends strictly below roofCap bottom (top = bodyH + 0.675 < roofCap top = bodyH + 0.805)
  const cabinOutlineGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(cabinW + 0.07, cabinLen + 0.07, 0.31), {
    depth: cabinH * 0.74,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.065,
    bevelSegments: 2,
    curveSegments: 6,
  });
  cabinOutlineGeo.rotateX(-Math.PI / 2);
  const cabinOutline = new THREE.Mesh(cabinOutlineGeo, OUTLINE_MAT);
  cabinOutline.position.set(0, bodyH + 0.235, cabinZ);
  group.add(cabinOutline);

  // Glossy windshield reflection seated cleanly in front of windshield
  const windHighlight = new THREE.Mesh(
    new THREE.BoxGeometry(cabinW * 0.72, 0.03, 0.22),
    new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.6, depthWrite: false })
  );
  windHighlight.position.set(-0.08, bodyH + cabinH * 0.66 + 0.26, cabinZ + cabinLen * 0.45);
  windHighlight.rotation.x = 0.45;

  // Pearl-white roof cap: spans cleanly from bodyH + 0.695 to bodyH + 0.805 (completely clear of cabinGlass & outline!)
  const roofGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(cabinW * 0.88, cabinLen * 0.72, 0.24), {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 6,
  });
  roofGeo.rotateX(-Math.PI / 2);
  const roofCap = new THREE.Mesh(roofGeo, paintMat);
  roofCap.position.set(0, bodyH + 0.72, cabinZ - 0.03);

  // Dark panoramic sunroof: bottom at bodyH + 0.815 > roofCap top (0.805) + polygonOffset => ZERO black flicker!
  const sunroofMat = new THREE.MeshLambertMaterial({
    color: '#112238',
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const sunroof = new THREE.Mesh(
    new THREE.BoxGeometry(cabinW * 0.6, 0.028, cabinLen * 0.44),
    sunroofMat
  );
  sunroof.position.set(0, bodyH + 0.829, cabinZ + 0.01);
  group.add(windHighlight, roofCap, sunroof);

  // 5. Aerodynamic side mirrors + chrome window beltline trim
  for (const side of [-1, 1]) {
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.15), INK_MAT);
    mirrorStem.position.set(side * (width * 0.5 + 0.11), bodyH + 0.28, cabinZ + cabinLen * 0.34);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.17), paintMat);
    mirrorCap.position.set(side * (width * 0.5 + 0.15), bodyH + 0.3, cabinZ + cabinLen * 0.36);
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, length * 0.62), chromeMat);
    sideAccent.position.set(side * (width * 0.5 + 0.095), bodyH * 0.55 + 0.22, -0.02);
    group.add(mirrorStem, mirrorCap, sideAccent);
  }

  // 6. Modern alloy rims & recessed tires
  const rimMat = rimPart
    ? new THREE.MeshStandardMaterial({
        color: rimPart.swatch,
        roughness: rimPart.id === 'rim_chrome' ? 0.1 : rimPart.id === 'rim_black' ? 0.5 : 0.22,
        metalness: rimPart.id === 'rim_chrome' ? 0.92 : rimPart.id === 'rim_gold' ? 0.72 : 0.55,
      })
    : chromeMat;
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.25, 14).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 12).rotateZ(Math.PI / 2);
  for (const [wx, wy, wz] of [
    [-width * 0.5 - 0.04, 0.36, length * 0.3],
    [width * 0.5 + 0.04, 0.36, length * 0.3],
    [-width * 0.5 - 0.04, 0.36, -length * 0.3],
    [width * 0.5 + 0.04, 0.36, -length * 0.3],
  ]) {
    const tire = new THREE.Mesh(wheelGeo, INK_MAT);
    tire.position.set(wx, wy, wz);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.set(wx, wy, wz);
    group.add(tire, hub);
  }

  // 7. Sleek LED headlights with cyan-white DRL strip, amber signals & full-width modern red LED rear lightbar
  const ledHeadMat = new THREE.MeshBasicMaterial({ color: '#f0f9ff' });
  const ledTailMat = new THREE.MeshBasicMaterial({ color: '#ff2432' });
  const tagSignalMat = new THREE.MeshBasicMaterial({ color: '#ffa21a' });
  for (const side of [-1, 1]) {
    const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.12), INK_MAT);
    hlBezel.position.set(side * (width * 0.31), bodyH * 0.62 + 0.22, length * 0.5 + 0.06);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.14), ledHeadMat);
    hl.position.set(side * (width * 0.31), bodyH * 0.62 + 0.22, length * 0.5 + 0.08);
    const fSig = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.14), tagSignalMat);
    fSig.position.set(side * (width * 0.44), bodyH * 0.62 + 0.22, length * 0.5 + 0.05);
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, length * 0.58), INK_MAT);
    sideTrim.position.set(side * (width * 0.5 + 0.03), 0.3, 0);
    group.add(hlBezel, hl, fSig, sideTrim);
  }
  const tailBarBezel = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.18, 0.12), INK_MAT);
  tailBarBezel.position.set(0, bodyH * 0.62 + 0.22, -length * 0.5 - 0.06);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.11, 0.14), ledTailMat);
  tailBar.position.set(0, bodyH * 0.62 + 0.22, -length * 0.5 - 0.08);
  group.add(tailBarBezel, tailBar);

  // 8. Custom wraps, accessories & headlight beam cone
  attachVehicleCustomParts(group, width, length, bodyH, cabinH, cabinZ, false, customization);
  if (customization) attachPremiumWheelFaces(group, customization, width, length, 0.36);
  group.add(createHeadlightBeamMesh(width, length));

  return group;
}

const NPC_BUMPER_MAT = new THREE.MeshLambertMaterial({ color: '#1b202c' });
const NPC_RIM_DEFAULT_MAT = new THREE.MeshLambertMaterial({ color: '#cfd9e8' });
const NPC_MIRROR_GEO = new THREE.BoxGeometry(0.22, 0.14, 0.16);
const NPC_WHEEL_GEO = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 10).rotateZ(Math.PI / 2);
const NPC_HUB_GEO = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10).rotateZ(Math.PI / 2);

const SHARED_VEHICLE_MATERIALS = new Set<THREE.Material>([INK_MAT, OUTLINE_MAT, NPC_BUMPER_MAT, NPC_RIM_DEFAULT_MAT]);
const SHARED_VEHICLE_GEOMETRIES = new Set<THREE.BufferGeometry>([NPC_MIRROR_GEO, NPC_WHEEL_GEO, NPC_HUB_GEO]);

function disposeVehicleMesh(group: THREE.Group): void {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  group.traverse((child) => {
    if (child instanceof THREE.InstancedMesh) child.dispose();
    if (child instanceof THREE.Mesh) geometries.add(child.geometry);
    if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
        materials.add(material);
      }
    }
  });
  for (const geometry of geometries) if (!SHARED_VEHICLE_GEOMETRIES.has(geometry)) geometry.dispose();
  for (const material of materials) if (!SHARED_VEHICLE_MATERIALS.has(material)) material.dispose();
}

function createOutlinedVehicleMesh(
  bodyColor: string,
  accentColor: string,
  style: 'sedan' | 'hatchback' | 'sport' | 'suv' | 'vip' | 'minibus' | 'van',
  isTaxi: boolean,
  textures: ComicTextureLibrary,
  isPolice = false,
  customization?: VehicleCustomizationState,
  isTagSedan = false,
  customPlate?: { text: string; accentHex: string }
): THREE.Group {
  const playerStyle: 'sedan' | 'hatchback' | 'sport' | 'suv' | 'vip' =
    style === 'minibus' || style === 'van' ? 'suv' : style;
  if (isTaxi && !isPolice) {
    return createStylizedTaxiMesh(bodyColor, accentColor, playerStyle, textures, customization, customPlate);
  }
  if (isTagSedan && !isPolice) {
    return createStylizedTagSedanMesh(bodyColor, playerStyle, customization, customPlate);
  }

  const group = new THREE.Group();
  const isMinibus = style === 'minibus';
  const isVan = style === 'van';
  const length = isMinibus
    ? 5.1
    : isVan
    ? 4.75
    : style === 'hatchback'
    ? 3.6
    : style === 'suv'
    ? 4.4
    : style === 'vip'
    ? 4.45
    : 4.15;
  const width = isMinibus ? 2.26 : isVan ? 2.18 : style === 'suv' ? 2.22 : 2.02;
  const bodyH = isMinibus ? 1.15 : isVan ? 1.05 : style === 'suv' ? 0.85 : 0.72;

  const shadowGeo = new THREE.PlaneGeometry(width + 0.65, length + 0.65);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0b0c10',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.06;
  group.add(shadow);

  const outlineChassis = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, bodyH + 0.16, length + 0.22), OUTLINE_MAT);
  outlineChassis.position.y = bodyH / 2 + 0.2;
  group.add(outlineChassis);

  const effectiveBody = isPolice ? '#f5f8fc' : bodyColor;
  const isGlossWrap = !isPolice && customization?.equippedWrap === 'wrap_gloss';
  const carTex = isPolice ? textures.policeCarTop : textures.getCarTopTexture(bodyColor, accentColor, false);
  const sideMat = new THREE.MeshStandardMaterial({
    color: effectiveBody,
    roughness: isGlossWrap ? 0.16 : 0.48,
    metalness: isGlossWrap ? 0.34 : 0.1,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: carTex,
    roughness: isGlossWrap ? 0.16 : 0.45,
    metalness: isGlossWrap ? 0.32 : 0.1,
  });
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(width, bodyH, length),
    [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
  );
  chassis.position.y = bodyH / 2 + 0.2;
  group.add(chassis);

  const cabinLen = isMinibus
    ? length * 0.82
    : isVan
    ? length * 0.34
    : style === 'hatchback'
    ? length * 0.62
    : style === 'suv'
    ? length * 0.68
    : length * 0.52;
  const cabinH = isMinibus ? 0.84 : isVan ? 0.72 : style === 'suv' ? 0.68 : 0.56;
  const cabinZ = isMinibus ? -0.14 : isVan ? length * 0.22 : style === 'hatchback' ? -0.18 : -0.1;

  const cabinInk = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85 + 0.18, cabinH + 0.14, cabinLen + 0.18), OUTLINE_MAT);
  cabinInk.position.set(0, bodyH + cabinH / 2 + 0.18, cabinZ);
  group.add(cabinInk);

  const glassMat = new THREE.MeshStandardMaterial({ color: '#25384b', roughness: 0.22, metalness: 0.35 });
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, cabinH, cabinLen), glassMat);
  cabinGlass.position.set(0, bodyH + cabinH / 2 + 0.18, cabinZ);
  group.add(cabinGlass);

  if (isVan) {
    // Commercial Ankara cargo box behind cab
    const boxLen = length * 0.56;
    const boxH = 1.05;
    const boxZ = -length * 0.2;
    const cargoInk = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96 + 0.14, boxH + 0.14, boxLen + 0.14), OUTLINE_MAT);
    cargoInk.position.set(0, bodyH + boxH * 0.38 + 0.12, boxZ);
    const cargoBox = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.94, boxH, boxLen),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55 })
    );
    cargoBox.position.set(0, bodyH + boxH * 0.38 + 0.12, boxZ);
    group.add(cargoInk, cargoBox);
  }
  if (isMinibus) {
    // Classic Ankara Dolmuş / Minibüs blue stripe along upper band
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#1d4ed8' });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.18, length * 0.92), stripeMat);
    stripe.position.set(0, bodyH * 0.68 + 0.2, 0);
    group.add(stripe);
  }

  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.78, 0.1, cabinLen * 0.76),
    new THREE.MeshStandardMaterial({ color: effectiveBody, roughness: 0.45 })
  );
  roofCap.position.set(0, bodyH + cabinH + 0.2, cabinZ);
  group.add(roofCap);

  if (isPolice) {
    // Iconic Turkish Ankara Police Patrol red/blue lightbar & blue side stripes!
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 0.36), INK_MAT);
    barBase.position.set(0, bodyH + cabinH + 0.32, cabinZ + 0.08);
    const blueBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 0.3),
      new THREE.MeshBasicMaterial({ color: '#1d7bff' })
    );
    blueBeacon.position.set(-0.36, bodyH + cabinH + 0.4, cabinZ + 0.08);
    blueBeacon.name = 'policeBlueBeacon';
    const redBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 0.3),
      new THREE.MeshBasicMaterial({ color: '#ff2b3a' })
    );
    redBeacon.position.set(0.36, bodyH + cabinH + 0.4, cabinZ + 0.08);
    redBeacon.name = 'policeRedBeacon';
    const blueStripeMat = new THREE.MeshBasicMaterial({ color: '#1652b5' });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, length * 0.8), blueStripeMat);
    leftP.position.set(width / 2 + 0.05, bodyH * 0.55 + 0.2, 0);
    const rightP = leftP.clone();
    rightP.position.x = -width / 2 - 0.05;
    group.add(barBase, blueBeacon, redBeacon, leftP, rightP);
  } else if (style === 'sport') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.12, 0.32), INK_MAT);
    spoiler.position.set(0, bodyH + 0.35, -length / 2 + 0.24);
    group.add(spoiler);
  } else if (accentColor) {
    const hoodTrim = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.48, 0.06, 0.75),
      new THREE.MeshBasicMaterial({ color: accentColor })
    );
    hoodTrim.position.set(0, bodyH + 0.22, length * 0.28);
    group.add(hoodTrim);
  }

  // NPC automotive polish: side mirrors, dark bumpers, chrome front grille (shared zero-leak geometries/materials!)
  const npcFrontBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.2, 0.18), NPC_BUMPER_MAT);
  npcFrontBumper.position.set(0, 0.31, length / 2 + 0.05);
  const npcRearBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.2, 0.16), NPC_BUMPER_MAT);
  npcRearBumper.position.set(0, 0.31, -length / 2 - 0.04);
  const npcGrille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, 0.14, 0.08), NPC_RIM_DEFAULT_MAT);
  npcGrille.position.set(0, bodyH * 0.56 + 0.16, length / 2 + 0.07);
  group.add(npcFrontBumper, npcRearBumper, npcGrille);
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(NPC_MIRROR_GEO, NPC_BUMPER_MAT);
    mirror.position.set(side * (width * 0.48 + 0.08), bodyH + 0.32, cabinZ + cabinLen * 0.34);
    group.add(mirror);
  }

  const rimPart = !isPolice && customization ? getCustomPart(customization.equippedRim) : null;
  const rimMat = rimPart
    ? new THREE.MeshStandardMaterial({
        color: rimPart.swatch,
        roughness: rimPart.id === 'rim_chrome' ? 0.1 : 0.3,
        metalness: rimPart.id === 'rim_chrome' ? 0.9 : 0.55,
      })
    : NPC_RIM_DEFAULT_MAT;
  for (const [wx, wy, wz] of [
    [-width / 2 - 0.02, 0.35, length * 0.3],
    [width / 2 + 0.02, 0.35, length * 0.3],
    [-width / 2 - 0.02, 0.35, -length * 0.3],
    [width / 2 + 0.02, 0.35, -length * 0.3],
  ]) {
    const w = new THREE.Mesh(NPC_WHEEL_GEO, INK_MAT);
    w.position.set(wx, wy, wz);
    const h = new THREE.Mesh(NPC_HUB_GEO, rimMat);
    h.position.set(wx, wy, wz);
    group.add(w, h);
  }

  if (!isPolice && customization) {
    const platePart = getCustomPart(customization.equippedPlate);
    const pMat = new THREE.MeshBasicMaterial({
      map: getLicensePlateTexture(platePart.plateText || '06 T 006', platePart.swatch),
    });
    const fp = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.06), pMat);
    fp.position.set(0, 0.34, length / 2 + 0.1);
    const rp = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.06), pMat);
    rp.position.set(0, 0.34, -length / 2 - 0.1);
    group.add(fp, rp);
    attachVehicleCustomParts(group, width, length, bodyH, cabinH, cabinZ, false, customization);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: '#fff7c2' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#e63229' });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.12), headMat);
    hl.position.set(side * (width * 0.31), bodyH * 0.58 + 0.18, length / 2 + 0.06);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.12), tailMat);
    tl.position.set(side * (width * 0.31), bodyH * 0.58 + 0.18, -length / 2 - 0.06);
    group.add(tl);
  }

  group.add(createHeadlightBeamMesh(width, length));

  return group;
}

export class CityRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private textures: ComicTextureLibrary;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;

  // Shared road & terrain materials (lightweight cartoon Lambert shading for Android 60 FPS!)
  private terrainMat: THREE.MeshLambertMaterial;
  private roadArterialMat: THREE.MeshLambertMaterial;
  private roadLocalMat: THREE.MeshLambertMaterial;
  private roadCurbMat: THREE.MeshLambertMaterial;
  private roadDashMat: THREE.MeshBasicMaterial;
  private roadWhiteLineMat: THREE.MeshBasicMaterial;
  private roadJunctionMat: THREE.MeshLambertMaterial;
  private parkMat: THREE.MeshLambertMaterial;

  // Dynamic Open-World Chunk Streaming + 20 Landmark Handles
  private worldRoot = new THREE.Group();
  private loadedChunks = new Map<string, LoadedChunk>();
  private chunkInProgress: { chunk: LoadedChunk; steps: Generator<true | undefined | void, void> } | null = null;
  private pendingChunkQueue: Array<{ key: string; cx: number; cz: number; lod: 'high' | 'low'; dist2: number }> = [];
  private lastChunkKey = '';
  private loadedLandmarks = new Map<string, LandmarkRenderHandle>();
  private lastLandmarkCheckX = 99999;
  private lastLandmarkCheckZ = 99999;

  // Dynamic 3D GPS navigation route ribbon
  private routeGroup = new THREE.Group();
  private lastRouteSig = '';

  // Player & World Entities
  private playerGroup: THREE.Group;
  private playerCarMesh: THREE.Group | null = null;
  private playerVehicleKey = '';
  private selectionRing: THREE.Mesh;
  private selectionRingMat: THREE.MeshBasicMaterial;
  private vehicleHeadingArrow: THREE.Group;
  private vehicleHeadingArrowMat: THREE.MeshBasicMaterial;
  private currentArrowYaw = Math.PI;
  private arrowYawInitialized = false;
  private nitroFlames: THREE.Group;
  private headlightFlashGroup: THREE.Group;
  private flashBeamMat: THREE.MeshBasicMaterial;
  private flashFlareMat: THREE.MeshBasicMaterial;
  private flashOuterMat: THREE.MeshBasicMaterial;

  private readonly assistTruckGroup = new THREE.Group();
  private readonly assistBeaconMat = new THREE.MeshBasicMaterial({ color: '#ff9f1a', toneMapped: false });
  private readonly homeSign = new THREE.Group();
  private rivalGroup: THREE.Group;
  private rivalTaxiMesh: THREE.Group;
  private rivalTagMesh: THREE.Group;
  private rivalRing: THREE.Mesh;

  private destBeacon: THREE.Group;
  private destPillarMat: THREE.MeshBasicMaterial;
  private destRingMat: THREE.MeshBasicMaterial;

  private safeZoneBeacon: THREE.Group;

  private shadersWarm = false;
  /** True while the game runs at a steady 30 FPS because this device cannot hold 60. */
  halfRate = false;
  private halfRateSinceMs = 0;
  private halfRateStreak = 0;
  private readonly trafficTemplates = new Map<string, THREE.Group>();
  private trafficMeshes = new Map<number, THREE.Group>();
  private pedMeshes = new Map<number, THREE.Mesh>();
  private passengerVisuals = new Map<string, PassengerVisual>();

  private cameraInitialized = false;
  private currentCamYaw = 0;
  private smoothLookAhead = 4.0;
  private smoothNitroZoom = 0;
  private smoothPlayerY = 1.0;
  private smoothHillPitch = 0;
  private smoothBodyRoll = 0;
  private currentCamPos = new THREE.Vector3(0, 65, 45);
  private currentLookAt = new THREE.Vector3(0, 1, 0);

  // Mobile Adaptive Performance & Zero-GC Scratch Pool
  private readonly isMobileTouch: boolean;
  private readonly nativeDpr: number;
  private readonly minDpr: number;
  private readonly maxDpr: number;
  private currentDpr: number;
  private qualityTier: GraphicsQualityTier = 'high';
  private manualQualityPinned = false;
  private antialiasEnabled = true;
  private frameTimeEmaMs = 16.6;
  private p95FrameMs = 16.6;
  private readonly frameTimeRing = new Float32Array(60);
  private frameRingIdx = 0;
  private frameRingFilled = 0;
  private adaptiveFrameCount = 0;
  private slowWindowStreak = 0;
  private fastWindowStreak = 0;
  private lastDprChangeMs = 0;
  private lowPerfMode = false;
  private contextLost = false;
  private lastViewportW = 390;
  private lastViewportH = 780;
  private lastLightingMinutes = -999;
  private lastLightingWeather: WeatherMood | null = null;
  private readonly roadWeather = new RoadWeather();
  private snowAccumulation = 0;
  private lastAppliedSnow = -1;
  private weatherParticlesGroup!: THREE.Group;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowDriftSin!: Float32Array;
  private snowDriftCos!: Float32Array;
  private snowMat!: THREE.PointsMaterial;
  private taxiBubbleMat!: THREE.SpriteMaterial;
  private touristBadgeMat!: THREE.SpriteMaterial;
  private vipBadgeMat!: THREE.SpriteMaterial;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private rainMat!: THREE.PointsMaterial;
  private readonly maxSnowParticles = 520;
  private readonly maxRainParticles = 360;
  private readonly tmpSnowColor = new THREE.Color();
  private readonly tmpDirtColor = new THREE.Color('#6f6252');
  private readonly tmpPaintColor = new THREE.Color();
  private playerPaintTargets: Array<{ mat: THREE.MeshLambertMaterial; baseHex: number }> = [];
  private lastAppliedCleanliness = -1;
  private serviceStationsGroup!: THREE.Group;
  private readonly serviceVisuals: ServiceVisual[] = [];
  private readonly fadedRoofMats = new Map<string, THREE.Material>();
  private serviceSpray!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private fuelHose!: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private serviceFoam!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private serviceNightGlowMats: THREE.MeshLambertMaterial[] = [];
  private serviceGroundLightMats: THREE.MeshBasicMaterial[] = [];
  private roadworkPool: THREE.Group[] = [];
  private debugCollisionEnabled = false;
  private debugCollisionGroup: THREE.Group | null = null;
  private lastDebugCollisionUpdateSec = -99;
  private lastTrafficLightUpdateSec = -1;
  private lastDestColor = '';
  private smoothedCamDt = 1 / 60;
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpBgColor = new THREE.Color();
  private readonly tmpTrafficIds = new Set<number>();
  private readonly tmpPedestrianIds = new Set<number>();
  private readonly stationBounds: Array<{ group: THREE.Object3D; box: THREE.Box3 }> = [];
  private readonly stationFrustum = new THREE.Frustum();
  private readonly stationViewProjection = new THREE.Matrix4();
  private readonly tmpPassengerUids = new Set<string>();

  constructor(container: HTMLElement, initialQuality?: GraphicsQualityTier) {
    this.textures = getComicTextureLibrary();
    this.isMobileTouch =
      typeof window !== 'undefined' &&
      (('ontouchstart' in window) || (navigator.maxTouchPoints ?? 0) > 0);
    const nativeDpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;
    this.nativeDpr = nativeDpr;
    // Preserve crisp visuals on high-DPI phones: cap at 2.0x and never drop below 1.25x on HiDPI (1.0x on 1x displays)
    this.maxDpr = Math.min(nativeDpr, 2.0);
    this.minDpr = nativeDpr >= 1.5 ? Math.min(nativeDpr, 1.25) : 1.0;

    const chosenTier: GraphicsQualityTier =
      initialQuality ?? (this.isMobileTouch ? 'medium' : 'high');
    this.qualityTier = chosenTier;
    this.manualQualityPinned = Boolean(initialQuality);
    this.lowPerfMode = chosenTier === 'low';
    this.currentDpr = this.getTargetDprForTier(chosenTier);

    // Graceful multi-tier WebGL initialization fallback for Android WebViews & weaker mobile GPUs!
    const createSafeWebGLRenderer = (): THREE.WebGLRenderer => {
      const attempts: THREE.WebGLRendererParameters[] = [
        { antialias: true, powerPreference: 'high-performance', alpha: false, stencil: true },
        { antialias: false, powerPreference: 'default', alpha: false, stencil: true },
        { antialias: false, failIfMajorPerformanceCaveat: false, alpha: false, stencil: true },
      ];
      let lastErr: unknown = null;
      for (let i = 0; i < attempts.length; i++) {
        try {
          const r = new THREE.WebGLRenderer(attempts[i]);
          this.antialiasEnabled = Boolean(attempts[i].antialias);
          return r;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error('WebGL başlatılamadı');
    };

    this.renderer = createSafeWebGLRenderer();
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping; // keeps authored paint colours instead of greying them
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.domElement.style.imageRendering = 'auto';
    this.renderer.domElement.style.touchAction = 'none';

    this.applyTextureAnisotropy();
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.resize(this.lastViewportW, this.lastViewportH);
    });
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#252d40');
    this.scene.fog = new THREE.Fog('#252d40', 140, 390);

    this.camera = new THREE.PerspectiveCamera(42, 9 / 16, 1, 680);

    // Lights
    this.ambientLight = new THREE.AmbientLight('#c7d4eb', 0.9);
    this.scene.add(this.ambientLight);
    this.hemiLight = new THREE.HemisphereLight('#d6e5ff', '#3a342c', 0.65);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight('#fff1d4', 1.18);
    this.sunLight.position.set(110, 165, 85);
    this.scene.add(this.sunLight);

    // Shared Illustrated Comic-Book City Materials (lightweight Lambert shading — fast on Android & vibrant cartoon colors!)
    this.terrainMat = new THREE.MeshLambertMaterial({
      map: this.textures.urbanGroundTile,
      vertexColors: true,
    });
    this.roadArterialMat = new THREE.MeshLambertMaterial({
      map: this.textures.roadAsphalt,
      color: '#ffffff',
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.roadLocalMat = new THREE.MeshLambertMaterial({
      map: this.textures.roadAsphalt,
      color: '#f2f5fa',
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.roadCurbMat = new THREE.MeshLambertMaterial({
      ...UNDER_ROAD,
      map: this.textures.sidewalk,
      color: '#ffffff',
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.roadDashMat = new THREE.MeshBasicMaterial({
      color: '#f8d254',
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      depthWrite: false,
    });
    this.roadWhiteLineMat = new THREE.MeshBasicMaterial({
      color: '#f2f5fa',
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      depthWrite: false,
    });
    this.roadJunctionMat = new THREE.MeshLambertMaterial({
      stencilWrite: true,
      stencilRef: 1,
      stencilZPass: THREE.ReplaceStencilOp,
      map: this.textures.roadIntersection,
      color: '#ffffff',
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.roadWeather.apply(this.roadJunctionMat);
    this.parkMat = new THREE.MeshLambertMaterial({
      ...UNDER_ROAD,
      map: this.textures.parkTile,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });

    this.scene.matrixAutoUpdate = false;
    this.worldRoot.matrixAutoUpdate = false;
    this.scene.add(this.worldRoot);
    this.scene.add(this.routeGroup);

    // Build global EDS speed radar signs on real Ankara boulevards
    this.buildRadarSigns();

    // Player group + circular selection indicator + nitro flames
    this.playerGroup = new THREE.Group();
    this.selectionRingMat = new THREE.MeshBasicMaterial({
      color: '#f4b41a',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.1, 28).rotateX(-Math.PI / 2),
      this.selectionRingMat
    );
    this.selectionRing.position.y = 0.25;
    this.playerGroup.add(this.selectionRing);

    this.nitroFlames = new THREE.Group();
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ff8a1f' });
    const coreMat = new THREE.MeshBasicMaterial({ color: '#fff3a1' });
    for (const side of [-0.45, 0.45]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.9, 6).rotateX(-Math.PI / 2), flameMat);
      f.position.set(side, 0.42, -2.9);
      const fc = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.2, 6).rotateX(-Math.PI / 2), coreMat);
      fc.position.set(side, 0.42, -2.6);
      this.nitroFlames.add(f, fc);
    }
    this.nitroFlames.visible = false;
    this.playerGroup.add(this.nitroFlames);

    // High-visibility Daytime & Nighttime Headlight Flash ("Selektör") Cones + Lens Flares
    this.headlightFlashGroup = new THREE.Group();
    const flashCanvas = document.createElement('canvas');
    flashCanvas.width = 128;
    flashCanvas.height = 256;
    const fctx = flashCanvas.getContext('2d')!;
    // rotateX(-PI/2) maps canvas top (y=0) to -Z (front bumper) and bottom (y=256) to +Z (far ahead)
    const fgrad = fctx.createLinearGradient(64, 0, 64, 256);
    fgrad.addColorStop(0, 'rgba(255, 255, 248, 0.98)');
    fgrad.addColorStop(0.28, 'rgba(255, 246, 178, 0.76)');
    fgrad.addColorStop(0.68, 'rgba(255, 236, 130, 0.28)');
    fgrad.addColorStop(1, 'rgba(255, 236, 130, 0)');
    fctx.fillStyle = fgrad;
    fctx.beginPath();
    fctx.moveTo(46, 0);
    fctx.lineTo(82, 0);
    fctx.lineTo(126, 256);
    fctx.lineTo(2, 256);
    fctx.closePath();
    fctx.fill();
    const flashTex = new THREE.CanvasTexture(flashCanvas);

    // Normal alpha-blended core + outer halo ensures unmistakable visibility in BOTH bright daytime and nighttime!
    this.flashBeamMat = new THREE.MeshBasicMaterial({
      map: flashTex,
      color: '#fffef2',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.flashOuterMat = new THREE.MeshBasicMaterial({
      map: flashTex,
      color: '#ffe066',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const flareCanvas = document.createElement('canvas');
    flareCanvas.width = 64;
    flareCanvas.height = 64;
    const flctx = flareCanvas.getContext('2d')!;
    const flgrad = flctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    flgrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    flgrad.addColorStop(0.35, 'rgba(255, 247, 178, 0.92)');
    flgrad.addColorStop(0.7, 'rgba(255, 224, 102, 0.38)');
    flgrad.addColorStop(1, 'rgba(255, 224, 102, 0)');
    flctx.fillStyle = flgrad;
    flctx.fillRect(0, 0, 64, 64);
    const flareTex = new THREE.CanvasTexture(flareCanvas);
    this.flashFlareMat = new THREE.MeshBasicMaterial({
      map: flareTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const singleConeGeo = new THREE.PlaneGeometry(3.2, 14.5).rotateX(-Math.PI / 2);
    const wideHaloGeo = new THREE.PlaneGeometry(6.8, 16.5).rotateX(-Math.PI / 2);
    const flareGeo = new THREE.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2);

    const wideHalo = new THREE.Mesh(wideHaloGeo, this.flashOuterMat);
    wideHalo.position.set(0, 0.48, 10.4);
    this.headlightFlashGroup.add(wideHalo);

    for (const side of [-0.66, 0.66]) {
      const beam = new THREE.Mesh(singleConeGeo, this.flashBeamMat);
      beam.position.set(side, 0.56, 9.5);
      beam.rotation.y = side * -0.05;
      const flare = new THREE.Mesh(flareGeo, this.flashFlareMat);
      flare.position.set(side, 0.78, 2.38);
      this.headlightFlashGroup.add(beam, flare);
    }

    this.headlightFlashGroup.visible = false;
    this.playerGroup.add(this.headlightFlashGroup);

    this.scene.add(this.playerGroup);

    // Route-guided comic navigation arrow hovering above player roof (world-space; ONLY visible when a journey/GPS route is active!)
    const headingArrow = createVehicleHeadingArrow();
    this.vehicleHeadingArrow = headingArrow.group;
    this.vehicleHeadingArrowMat = headingArrow.fillMat;
    this.vehicleHeadingArrow.scale.set(1.18, 1.18, 1.18);
    this.vehicleHeadingArrow.visible = false;
    this.scene.add(this.vehicleHeadingArrow);

    // Rival / Spotted TAG vehicle group (Yellow Taxi rival in TAG mode, Emerald TAG vehicle to chase & catch in Taxi mode)
    this.buildAssistTruck();
    this.buildHomeSign();
    this.rivalGroup = new THREE.Group();
    this.rivalTaxiMesh = createOutlinedVehicleMesh('#f2a516', '#e6392e', 'sedan', true, this.textures);
    this.rivalTagMesh = createOutlinedVehicleMesh('#f8fafc', '#16a34a', 'sedan', false, this.textures, false, undefined, true);
    const tagOverheadBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.textures.carRoofTag, transparent: true, depthTest: false })
    );
    tagOverheadBadge.scale.set(2.5, 1.08, 1);
    tagOverheadBadge.position.set(0, 3.35, 0);
    tagOverheadBadge.renderOrder = 14;
    tagOverheadBadge.name = 'tagOverheadBadge';
    this.rivalTagMesh.add(tagOverheadBadge);
    this.rivalTagMesh.visible = false;
    this.rivalGroup.add(this.rivalTaxiMesh, this.rivalTagMesh);
    this.rivalRing = new THREE.Mesh(
      new THREE.RingGeometry(2.7, 3.4, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ff3b30', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.rivalRing.position.y = 0.25;
    this.rivalGroup.add(this.rivalRing);
    this.rivalGroup.visible = false;
    this.scene.add(this.rivalGroup);

    // Subtle, clean Destination Beacon (does not obstruct surrounding streets or buildings)
    this.destBeacon = new THREE.Group();
    this.destRingMat = new THREE.MeshBasicMaterial({ color: '#2ae874', side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    this.destPillarMat = new THREE.MeshBasicMaterial({ color: '#2ae874', transparent: true, opacity: 0.22, depthWrite: false });
    const dRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.7, 28).rotateX(-Math.PI / 2), this.destRingMat);
    dRing.position.y = 0.36;
    const dPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.15, 18, 12, 1, true), this.destPillarMat);
    dPillar.position.y = 9.3;
    this.destBeacon.add(dRing, dPillar);
    this.destBeacon.visible = false;
    this.scene.add(this.destBeacon);

    // Safe Zone beacon (for humorous Rival Taxi escape)
    this.safeZoneBeacon = new THREE.Group();
    const sRing = new THREE.Mesh(
      new THREE.RingGeometry(11.5, 13.5, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#24e58a', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    sRing.position.y = 0.45;
    const sPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(12.2, 12.2, 10, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#24e58a', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    sPillar.position.y = 5.4;
    this.safeZoneBeacon.add(sRing, sPillar);
    this.safeZoneBeacon.visible = false;
    this.scene.add(this.safeZoneBeacon);

    // Shared waiting-passenger indicator sprite materials (eliminates per-passenger GPU material churn!)
    this.taxiBubbleMat = new THREE.SpriteMaterial({ map: this.textures.taxiBubble, transparent: true });
    this.touristBadgeMat = new THREE.SpriteMaterial({ map: this.textures.touristBadge, transparent: true });
    this.vipBadgeMat = new THREE.SpriteMaterial({ map: this.textures.vipBadge, transparent: true });

    // Lightweight GPU 3D Weather Particle System (1 draw call for snow, 1 for rain — scaled by graphics quality!)
    this.weatherParticlesGroup = new THREE.Group();
    this.snowPositions = new Float32Array(this.maxSnowParticles * 3);
    this.snowDriftSin = new Float32Array(this.maxSnowParticles);
    this.snowDriftCos = new Float32Array(this.maxSnowParticles);
    for (let i = 0; i < this.maxSnowParticles; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 140;
      this.snowPositions[i * 3 + 1] = Math.random() * 68;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
      const phase = Math.random() * Math.PI * 2;
      this.snowDriftSin[i] = Math.sin(phase);
      this.snowDriftCos[i] = Math.cos(phase);
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3).setUsage(THREE.DynamicDrawUsage));
    this.snowMat = new THREE.PointsMaterial({
      map: createSnowflakeParticleTexture(),
      color: '#ffffff',
      size: 1.95,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.snowPoints = new THREE.Points(snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.weatherParticlesGroup.add(this.snowPoints);

    this.rainPositions = new Float32Array(this.maxRainParticles * 3);
    for (let i = 0; i < this.maxRainParticles; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 125;
      this.rainPositions[i * 3 + 1] = Math.random() * 64;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 125;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3).setUsage(THREE.DynamicDrawUsage));
    this.rainMat = new THREE.PointsMaterial({
      map: createRaindropParticleTexture(),
      color: '#bae6fd',
      size: 2.3,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.rainPoints = new THREE.Points(rainGeo, this.rainMat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    this.weatherParticlesGroup.add(this.rainPoints);
    this.scene.add(this.weatherParticlesGroup);

    // Lightweight 3D Ankara Fuel Stations, Car Washes & Pooled Temporary Roadwork Barricades (shared geometry/materials)
    this.buildLivingCityProps();

    // Development-only collision visualization mode (?debugCollisions=1 or Ctrl+Shift+C in dev)
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      this.debugCollisionEnabled = qs.get('debugCollisions') === '1';
      window.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.shiftKey && e.code === 'KeyC') {
          this.debugCollisionEnabled = !this.debugCollisionEnabled;
          if (!this.debugCollisionEnabled && this.debugCollisionGroup) {
            this.debugCollisionGroup.visible = false;
          }
          this.lastDebugCollisionUpdateSec = -99;
        }
      });
    }

    this.resize(container.clientWidth || 390, container.clientHeight || 780);
  }

  private createStationSignTexture(
    w: number,
    h: number,
    bgHex: string,
    stripeHex: string,
    title: string,
    subtitle?: string
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, h - Math.round(h * 0.2), w, Math.round(h * 0.2));
    ctx.strokeStyle = '#141720';
    ctx.lineWidth = Math.max(4, Math.round(h * 0.07));
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fit = (text: string, weight: number, size: number, y: number): void => {
      ctx.font = `${weight} ${Math.round(size)}px "Barlow Condensed", "Arial Black", sans-serif`;
      const scale = Math.min(1, (w * 0.88) / ctx.measureText(text).width);
      if (scale < 1) ctx.font = `${weight} ${Math.floor(size * scale)}px "Barlow Condensed", "Arial Black", sans-serif`;
      ctx.fillText(text, w / 2, y);
    };
    if (subtitle) {
      fit(title, 900, h * 0.42, h * 0.36);
      ctx.fillStyle = '#fef08a';
      fit(subtitle, 800, h * 0.22, h * 0.7);
    } else {
      fit(title, 900, h * 0.54, h * 0.44);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    return tex;
  }

  /** Small flatbed tow truck: orange cab, boom with hook, striped tail and a flashing light bar. */
  private buildAssistTruck(): void {
    const paint = new THREE.MeshLambertMaterial({ color: '#ff7a1a' });
    const bed = new THREE.MeshLambertMaterial({ color: '#3d4a5c' });
    const metal = new THREE.MeshLambertMaterial({ color: '#d5dde6' });
    const glass = new THREE.MeshLambertMaterial({ color: '#7cc7ee' });
    const stripe = new THREE.MeshLambertMaterial({ color: '#ffe14d' });
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff4c4' });
    const tire = new THREE.MeshLambertMaterial({ color: '#1b1f27' });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, outline = false, tilt = 0): void => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = tilt;
      this.assistTruckGroup.add(mesh);
      if (outline) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, d + 0.16), OUTLINE_MAT);
        edge.position.copy(mesh.position);
        edge.rotation.x = tilt;
        this.assistTruckGroup.add(edge);
      }
    };
    box(2.1, 0.42, 6.0, 0, 0.72, 0, bed, true);
    box(2.12, 1.5, 1.75, 0, 1.6, 1.55, paint, true);
    box(2.06, 0.75, 0.85, 0, 1.2, 2.75, paint, true);
    box(1.8, 0.72, 0.08, 0, 1.85, 2.45, glass);
    for (const side of [-1, 1]) {
      box(0.06, 0.66, 1.1, side * 1.08, 1.82, 1.55, glass);
      box(0.36, 0.24, 0.08, side * 0.72, 1.18, 3.2, lamp);
      box(0.1, 0.34, 3.4, side * 1.02, 1.08, -1.2, stripe);
      for (const z of [-1.9, 2.1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 14).rotateZ(Math.PI / 2), tire);
        wheel.position.set(side * 1.0, 0.5, z);
        this.assistTruckGroup.add(wheel);
      }
    }
    box(0.3, 0.3, 3.6, 0, 1.95, -1.35, metal, true, 0.34);
    box(0.08, 1.1, 0.08, 0, 1.95, -3.0, metal);
    box(0.44, 0.2, 0.2, 0, 1.4, -3.0, tire);
    box(1.9, 0.2, 0.24, 0, 0.75, -3.1, stripe);
    mergeStaticMeshes(this.assistTruckGroup);
    for (const side of [-1, 1]) {
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.26, 0.34), this.assistBeaconMat);
      beacon.position.set(side * 0.5, 2.5, 1.55);
      this.assistTruckGroup.add(beacon);
    }
    this.assistTruckGroup.visible = false;
    this.scene.add(this.assistTruckGroup);
  }

  private updateAssistTruck(input: WorldRenderInput): void {
    const truck = input.assistTruck;
    this.assistTruckGroup.visible = Boolean(truck);
    if (!truck) return;
    this.assistTruckGroup.position.set(truck.x, getAnkaraElevation(truck.x, truck.z) + 0.12, truck.z);
    this.assistTruckGroup.rotation.y = truck.angle;
    this.assistBeaconMat.color.set(Math.sin(input.elapsedSec * 9) > 0 ? '#ffb21a' : '#7a3c00');
  }

  private buildHomeSign(): void {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(64, 24); ctx.lineTo(106, 62); ctx.lineTo(94, 62); ctx.lineTo(94, 102);
    ctx.lineTo(34, 102); ctx.lineTo(34, 62); ctx.lineTo(22, 62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(55, 74, 18, 28);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.6, 8).translate(0, 1.8, 0), SIGNAL_POLE_MAT);
    const board = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    board.position.y = 4.4;
    board.scale.setScalar(2.4);
    this.homeSign.add(pole, board);
    this.homeSign.visible = false;
    this.scene.add(this.homeSign);
  }

  private updateHomeSign(input: WorldRenderInput): void {
    let best = 150 * 150;
    this.homeSign.visible = false;
    for (const home of input.homes) {
      const { signX, signZ } = getHomeAccess(home);
      const d = (signX - input.playerX) ** 2 + (signZ - input.playerZ) ** 2;
      if (d >= best) continue;
      best = d;
      this.homeSign.visible = true;
      this.homeSign.position.set(signX, getAnkaraElevation(signX, signZ), signZ);
    }
  }

  private createPetrolTotemTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 384;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#14213d';
    ctx.fillRect(0, 0, 160, 384);
    // Top red ANGARA PETROL brand header
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(6, 6, 148, 118);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(6, 114, 148, 12);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 32px "Barlow Condensed", "Arial Black", sans-serif';
    ctx.fillText('ANGARA', 80, 48);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 36px "Barlow Condensed", "Arial Black", sans-serif';
    ctx.fillText('PETROL', 80, 92);
    // Digital price board rows
    const rows = [
      { label: '95 OKTAN', price: '42.90', col: '#4ade80' },
      { label: 'MOTORİN', price: '41.50', col: '#fbbf24' },
      { label: 'OTOGAZ', price: '24.80', col: '#38bdf8' },
    ];
    rows.forEach((r, idx) => {
      const y = 144 + idx * 66;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(14, y, 132, 52);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, y, 132, 52);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '800 14px Arial, sans-serif';
      ctx.fillText(r.label, 80, y + 16);
      ctx.fillStyle = r.col;
      ctx.font = '900 22px monospace';
      ctx.fillText(`${r.price} ₺`, 80, y + 40);
    });
    // 7/24 MARKET footer
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14, 344, 132, 28);
    ctx.fillStyle = '#141720';
    ctx.font = '900 17px "Barlow Condensed", Arial, sans-serif';
    ctx.fillText('7/24 AÇIK · MARKET', 80, 364);
    ctx.strokeStyle = '#0f121a';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 154, 378);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    return tex;
  }

  private buildLivingCityProps(): void {
    this.serviceStationsGroup = new THREE.Group();
    this.serviceNightGlowMats = [];
    this.serviceGroundLightMats = [];

    // Shared comic-book materials for all service stations (minimal GPU memory & draw overhead)
    const forecourtMat = new THREE.MeshLambertMaterial({ color: '#cbd5e1' });
    const apronMat = new THREE.MeshLambertMaterial({ color: '#3b4559' });
    const islandCurbMat = new THREE.MeshLambertMaterial({ color: '#94a3b8' });
    const steelNavyMat = new THREE.MeshLambertMaterial({ color: '#1e293b' });
    const safetyYellowMat = new THREE.MeshLambertMaterial({ color: '#facc15' });
    const petrolRedMat = new THREE.MeshLambertMaterial({ color: '#dc2626' });
    const canopyCeilingMat = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
    const shopWallMat = new THREE.MeshLambertMaterial({ color: '#f1e7d2' });
    const shopRoofMat = new THREE.MeshLambertMaterial({ color: '#475569' });
    const hoseMat = new THREE.MeshLambertMaterial({ color: '#181c26' });
    const chromeMat = new THREE.MeshLambertMaterial({ color: '#e2e8f0' });

    const ledStripMat = new THREE.MeshLambertMaterial({
      color: '#fffbeb',
      emissive: '#fef08a',
      emissiveIntensity: 0.75,
    });
    const shopWindowGlowMat = new THREE.MeshLambertMaterial({
      color: '#fde68a',
      emissive: '#fbbf24',
      emissiveIntensity: 0.55,
    });
    const pumpScreenMat = new THREE.MeshLambertMaterial({
      color: '#bbf7d0',
      emissive: '#4ade80',
      emissiveIntensity: 0.7,
    });
    const petrolFasciaMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(512, 96, '#dc2626', '#facc15', 'ANGARA PETROL'),
      emissive: '#7f1d1d',
      emissiveIntensity: 0.38,
    });
    const petrolTotemMat = new THREE.MeshLambertMaterial({
      map: this.createPetrolTotemTexture(),
      emissive: '#1e293b',
      emissiveIntensity: 0.45,
    });
    const marketSignMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(256, 64, '#14213d', '#facc15', 'ANGARA MARKET', '7/24 AÇIK'),
      emissive: '#1e3a8a',
      emissiveIntensity: 0.35,
    });
    const washSignMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(384, 80, '#0284c7', '#bae6fd', 'OTO YIKAMA', 'KÖPÜKLÜ · DETAYLI'),
      emissive: '#0369a1',
      emissiveIntensity: 0.4,
    });
    const repairSignMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(384, 80, '#ea580c', '#fde047', 'OTO SERVİS', 'BAKIM · ONARIM'),
      emissive: '#9a3412',
      emissiveIntensity: 0.38,
    });
    const petrolTopSignMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(512, 192, '#dc2626', '#facc15', 'ANGARA PETROL', '⛽ 7/24 AKARYAKIT'),
      emissive: '#991b1b',
      emissiveIntensity: 0.42,
    });
    const washTopSignMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(384, 160, '#0284c7', '#bae6fd', 'OTO YIKAMA', '🚿 KÖPÜKLÜ · DETAYLI'),
      emissive: '#0369a1',
      emissiveIntensity: 0.42,
    });
    const repairTopSignMat = new THREE.MeshLambertMaterial({
      map: this.createStationSignTexture(384, 160, '#ea580c', '#fde047', 'OTO SERVİS', '🔧 BAKIM & ONARIM'),
      emissive: '#9a3412',
      emissiveIntensity: 0.4,
    });
    this.serviceNightGlowMats.push(
      ledStripMat,
      shopWindowGlowMat,
      pumpScreenMat,
      petrolFasciaMat,
      petrolTotemMat,
      marketSignMat,
      washSignMat,
      repairSignMat,
      petrolTopSignMat,
      washTopSignMat,
      repairTopSignMat
    );

    const washZoneMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const repairZoneMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nightLightPoolMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.serviceGroundLightMats.push(nightLightPoolMat);

    // Shared geometries (sized & layered so canopy, pumps, hoses, signage & market are ALL readable in 2.5D!)
    const padGeo = new THREE.BoxGeometry(22.0, 0.14, 16.4);
    const canopyMainGeo = new THREE.BoxGeometry(13.4, 0.84, 5.2);
    const canopyOutlineGeo = new THREE.BoxGeometry(13.72, 0.98, 5.52);
    const canopyTrimGeo = new THREE.BoxGeometry(13.56, 0.22, 5.36);
    const fasciaSignGeo = new THREE.PlaneGeometry(11.6, 0.76);
    const topCanopySignGeo = new THREE.PlaneGeometry(12.6, 4.5);
    topCanopySignGeo.rotateX(-Math.PI / 2);
    const columnGeo = new THREE.BoxGeometry(0.56, 4.9, 0.56);
    const colBaseGeo = new THREE.BoxGeometry(0.86, 0.95, 0.86);
    const ledStripGeo = new THREE.BoxGeometry(10.6, 0.08, 0.36);
    const islandGeo = new THREE.BoxGeometry(10.2, 0.26, 1.6);
    const pumpBodyGeo = new THREE.BoxGeometry(1.15, 2.05, 0.78);
    const pumpOutGeo = new THREE.BoxGeometry(1.28, 2.16, 0.9);
    const pumpCapGeo = new THREE.BoxGeometry(1.26, 0.24, 0.88);
    const pumpScreenGeo = new THREE.BoxGeometry(0.76, 0.46, 0.82);
    const pumpHoseGeo = new THREE.TorusGeometry(0.4, 0.055, 5, 10, Math.PI * 1.15);
    const shopBodyGeo = new THREE.BoxGeometry(11.4, 3.7, 4.2);
    const shopOutGeo = new THREE.BoxGeometry(11.72, 3.88, 4.52);
    const shopBandGeo = new THREE.BoxGeometry(11.58, 0.5, 4.38);
    const shopWinGeo = new THREE.BoxGeometry(2.8, 1.75, 0.12);
    const shopDoorGeo = new THREE.BoxGeometry(1.65, 2.35, 0.14);
    const shopAwningGeo = new THREE.BoxGeometry(11.8, 0.22, 1.15);
    const marketSignGeo = new THREE.BoxGeometry(4.8, 1.05, 0.22);
    const marketTopSignGeo = new THREE.PlaneGeometry(8.8, 2.4);
    marketTopSignGeo.rotateX(-Math.PI / 2);
    const totemPostGeo = new THREE.BoxGeometry(0.24, 7.6, 0.24);
    const totemBoardGeo = new THREE.BoxGeometry(2.3, 5.4, 0.34);
    const totemOutGeo = new THREE.BoxGeometry(2.48, 5.58, 0.46);
    const lightPoolGeo = new THREE.CircleGeometry(8.5, 20);
    lightPoolGeo.rotateX(-Math.PI / 2);

    const lotById = new Map(SERVICE_LOTS.map((lot) => [lot.station.id, lot]));
    const addPaving = (group: THREE.Group, lot: ServiceLot, padGeometry: THREE.BoxGeometry): void => {
      const pad = new THREE.Mesh(padGeometry, forecourtMat);
      pad.position.set(0, 0.04, (lot.front + lot.back) / 2);
      pad.scale.set(lot.halfWidth * 2 / padGeometry.parameters.width, 1, (lot.front - lot.back) / padGeometry.parameters.depth);
      group.add(pad);
      const { apronEnd, localRoad } = getServiceAccess(lot);
      const length = apronEnd - lot.front + 0.6;
      const apron = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.12, length), apronMat);
      apron.position.set(localRoad.x * 0.35, 0.035, apronEnd - length / 2);
      group.add(apron);
    };
    const addParkingGuides = (group: THREE.Group, lot: ServiceLot, material: THREE.Material): void => {
      for (const side of [-1, 1]) {
        const guide = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, lot.bay.depth), material);
        guide.position.set(lot.bay.x + side * lot.bay.width / 2, 0.145, lot.bay.z);
        group.add(guide);
      }
    };

    // 1. ANGARA PETROL STATIONS
    for (const fs of FUEL_STATIONS) {
      const grp = new THREE.Group();
      const elev = getAnkaraElevation(fs.x, fs.z);
      grp.position.set(fs.x, elev + 0.05, fs.z);
      grp.rotation.y = fs.rot ?? 0;

      const lot = lotById.get(fs.id)!;
      addPaving(grp, lot, padGeo);
      // Painted frame of the whole area where the car can stop and refuel.
      for (const [x, z, w, d] of [
        [0, PUMP_AREA.depth / 2, PUMP_AREA.width, 0.16], [0, -PUMP_AREA.depth / 2, PUMP_AREA.width, 0.16],
        [PUMP_AREA.width / 2, 0, 0.16, PUMP_AREA.depth], [-PUMP_AREA.width / 2, 0, 0.16, PUMP_AREA.depth],
      ]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), safetyYellowMat);
        line.position.set(PUMP_AREA.x + x, 0.145, PUMP_AREA.z + z);
        grp.add(line);
      }
      const lightPool = new THREE.Mesh(lightPoolGeo, nightLightPoolMat);
      lightPool.position.set(0, 0.145, 0.5);
      grp.add(lightPool);

      // Proper illuminated canopy supported by 4 sturdy columns (centered at z = +0.5)
      const canopyZ = 0.5;
      const canopyY = 4.95;
      const canopyOut = new THREE.Mesh(canopyOutlineGeo, OUTLINE_MAT);
      canopyOut.position.set(0, canopyY, canopyZ);
      const canopy = new THREE.Mesh(canopyMainGeo, petrolRedMat);
      canopy.position.set(0, canopyY, canopyZ);
      const canopyTrim = new THREE.Mesh(canopyTrimGeo, safetyYellowMat);
      canopyTrim.position.set(0, canopyY - 0.36, canopyZ);
      const topSign = new THREE.Mesh(topCanopySignGeo, petrolTopSignMat);
      topSign.position.set(0, canopyY + 0.44, canopyZ);
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 4.6).rotateX(Math.PI / 2), canopyCeilingMat);
      ceiling.position.set(0, canopyY - 0.44, canopyZ);
      grp.add(canopyOut, canopy, canopyTrim, topSign, ceiling);

      // Illuminated ANGARA PETROL fascia signs on front & back of canopy
      const fFront = new THREE.Mesh(fasciaSignGeo, petrolFasciaMat);
      fFront.position.set(0, canopyY + 0.04, canopyZ + 2.63);
      const fBack = new THREE.Mesh(fasciaSignGeo, petrolFasciaMat);
      fBack.position.set(0, canopyY + 0.04, canopyZ - 2.63);
      fBack.rotation.y = Math.PI;
      grp.add(fFront, fBack);
      const roofParts = [canopyOut, canopy, canopyTrim, topSign, ceiling, fFront, fBack];
      this.serviceVisuals.push({ lot, roof: roofParts, opacity: 1, faded: false });

      // Nighttime under-canopy LED light strips
      for (const lz of [-1.2, 1.2]) {
        const strip = new THREE.Mesh(ledStripGeo, ledStripMat);
        strip.position.set(0, canopyY - 0.46, canopyZ + lz);
        grp.add(strip);
        roofParts.push(strip);
      }

      // 4 sturdy steel columns with yellow/navy safety bases
      for (const sx of [-4.8, 4.8]) {
        for (const sz of [-1.4, 1.4]) {
          const col = new THREE.Mesh(columnGeo, steelNavyMat);
          col.position.set(sx, 2.45, canopyZ + sz);
          const cBase = new THREE.Mesh(colBaseGeo, safetyYellowMat);
          cBase.position.set(sx, 0.52, canopyZ + sz);
          grp.add(col, cBase);
        }
      }

      const island = new THREE.Mesh(islandGeo, islandCurbMat);
      island.rotation.y = Math.PI / 2;
      island.scale.x = 5.6 / 10.2;
      island.position.set(-3.25, 0.24, 0.45);
      grp.add(island);

      for (const z of [-1.3, 0.45, 2.2]) {
        const pump = new THREE.Group();
        pump.position.set(-3.25, 0, z);
        pump.rotation.y = Math.PI / 2;
        for (const [geometry, material, y] of [
          [pumpOutGeo, OUTLINE_MAT, 1.32], [pumpBodyGeo, petrolRedMat, 1.32],
          [pumpCapGeo, safetyYellowMat, 2.42], [pumpScreenGeo, pumpScreenMat, 1.72],
        ] as const) {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.position.y = y;
          pump.add(mesh);
        }
        const hose = new THREE.Mesh(pumpHoseGeo, hoseMat);
        hose.position.set(0.58, 1.36, 0);
        hose.rotation.z = -Math.PI * 0.55;
        pump.add(hose);
        grp.add(pump);
      }

      // Small convenience store building (ANGARA MARKET) at the rear of the forecourt (z = -6.0)
      const shopZ = -7.1;
      const shopOut = new THREE.Mesh(shopOutGeo, OUTLINE_MAT);
      shopOut.position.set(0, 1.98, shopZ);
      const shopBody = new THREE.Mesh(shopBodyGeo, shopWallMat);
      shopBody.position.set(0, 1.98, shopZ);
      const shopBand = new THREE.Mesh(shopBandGeo, petrolRedMat);
      shopBand.position.set(0, 3.58, shopZ);
      const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.16, 3.9), shopRoofMat);
      shopRoof.position.set(0, 3.88, shopZ);
      const shopTopSign = new THREE.Mesh(marketTopSignGeo, marketSignMat);
      shopTopSign.position.set(0, 3.99, shopZ);
      const shopAwning = new THREE.Mesh(shopAwningGeo, safetyYellowMat);
      shopAwning.position.set(0, 2.95, shopZ + 2.45);
      const winL = new THREE.Mesh(shopWinGeo, shopWindowGlowMat);
      winL.position.set(-3.3, 1.62, shopZ + 2.12);
      const winR = new THREE.Mesh(shopWinGeo, shopWindowGlowMat);
      winR.position.set(3.3, 1.62, shopZ + 2.12);
      const door = new THREE.Mesh(shopDoorGeo, steelNavyMat);
      door.position.set(0, 1.32, shopZ + 2.12);
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.75, 0.16), shopWindowGlowMat);
      doorGlass.position.set(0, 1.45, shopZ + 2.12);
      const mSign = new THREE.Mesh(marketSignGeo, marketSignMat);
      mSign.position.set(0, 4.35, shopZ + 1.85);
      grp.add(shopOut, shopBody, shopBand, shopRoof, shopTopSign, shopAwning, winL, winR, door, doorGlass, mSign);

      // Tall illuminated roadside ANGARA PETROL totem sign at corner near road entrance
      const totX = 9.2;
      const totZ = 6.2;
      const postL = new THREE.Mesh(totemPostGeo, steelNavyMat);
      postL.position.set(totX - 0.85, 3.8, totZ);
      const postR = new THREE.Mesh(totemPostGeo, steelNavyMat);
      postR.position.set(totX + 0.85, 3.8, totZ);
      const tOut = new THREE.Mesh(totemOutGeo, OUTLINE_MAT);
      tOut.position.set(totX, 4.95, totZ);
      const tBoard = new THREE.Mesh(totemBoardGeo, petrolTotemMat);
      tBoard.position.set(totX, 4.95, totZ);
      grp.add(postL, postR, tOut, tBoard);

      this.serviceStationsGroup.add(grp);
    }

    // 2. ALL 4 REDESIGNED 3D CAR WASHES (BAŞKENT OTO YIKAMA)
    const washBlueMat = new THREE.MeshLambertMaterial({ color: '#0284c7' });
    const washLightMat = new THREE.MeshLambertMaterial({ color: '#e0f2fe' });
    const washBrushMat = new THREE.MeshLambertMaterial({ color: '#38bdf8' });
    const washGlassMat = new THREE.MeshLambertMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.45,
    });
    const washPadGeo = new THREE.BoxGeometry(15.2, 0.14, 12.8);
    const washRoofGeo = new THREE.BoxGeometry(8.8, 0.78, 7.6);
    const washRoofOutGeo = new THREE.BoxGeometry(9.08, 0.9, 7.88);
    const washTopSignGeo = new THREE.PlaneGeometry(8.0, 4.4);
    washTopSignGeo.rotateX(-Math.PI / 2);
    const washRollerGeo = new THREE.CylinderGeometry(0.46, 0.46, 5.2, 10);
    washRollerGeo.rotateZ(Math.PI / 2);

    for (const cw of CAR_WASHES) {
      const grp = new THREE.Group();
      const elev = getAnkaraElevation(cw.x, cw.z);
      grp.position.set(cw.x, elev + 0.05, cw.z);
      grp.rotation.y = cw.rot ?? 0;

      const lot = lotById.get(cw.id)!;
      addPaving(grp, lot, washPadGeo);
      addParkingGuides(grp, lot, washZoneMat);

      // Drive-through arched wash bay with 4 columns, glass splash walls & foam brush roller
      const bayZ = -0.8;
      const roofOut = new THREE.Mesh(washRoofOutGeo, OUTLINE_MAT);
      roofOut.position.set(0, 4.45, bayZ);
      const roof = new THREE.Mesh(washRoofGeo, washBlueMat);
      roof.position.set(0, 4.45, bayZ);
      const wTopSign = new THREE.Mesh(washTopSignGeo, washTopSignMat);
      wTopSign.position.set(0, 4.86, bayZ);
      const signF = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 0.72), washSignMat);
      signF.position.set(0, 4.48, bayZ + 3.84);
      const signB = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 0.72), washSignMat);
      signB.position.set(0, 4.48, bayZ - 3.84);
      signB.rotation.y = Math.PI;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.34), ledStripMat);
      strip.position.set(0, 4.02, bayZ);
      const brush = new THREE.Group();
      brush.position.set(0, 3.15, bayZ);
      const roller = new THREE.Mesh(washRollerGeo, washBrushMat);
      brush.add(roller);
      const bristleGeometry = new THREE.BoxGeometry(5.1, 0.15, 0.16);
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const bristle = new THREE.Mesh(bristleGeometry, i % 2 === 0 ? washLightMat : washBlueMat);
        bristle.rotation.x = angle;
        bristle.position.set(0, Math.cos(angle) * 0.49, Math.sin(angle) * 0.49);
        brush.add(bristle);
      }
      grp.add(roofOut, roof, wTopSign, signF, signB, strip, brush);
      this.serviceVisuals.push({ lot, roof: [roofOut, roof, wTopSign, signF, signB, strip], brush, opacity: 1, faded: false });

      for (const sx of [-3.6, 3.6]) {
        for (const sz of [-2.9, 2.9]) {
          const col = new THREE.Mesh(columnGeo, washLightMat);
          col.scale.set(0.82, 0.88, 0.82);
          col.position.set(sx, 2.2, bayZ + sz);
          grp.add(col);
        }
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 5.4), washGlassMat);
        glass.position.set(sx, 1.75, bayZ);
        grp.add(glass);
      }

      // Small cashier booth on the left side
      const boothOut = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.95, 3.3), OUTLINE_MAT);
      boothOut.position.set(-5.6, 1.55, -2.6);
      const booth = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.8, 3.1), washLightMat);
      booth.position.set(-5.6, 1.55, -2.6);
      const bWin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 0.14), shopWindowGlowMat);
      bWin.position.set(-5.6, 1.7, -1.03);
      grp.add(boothOut, booth, bWin);

      this.serviceStationsGroup.add(grp);
    }

    // 3. ALL 3 REDESIGNED 3D REPAIR SHOPS (ANGARA OTO SERVİS / OSTİM SANAYİ)
    const repairOrangeMat = new THREE.MeshLambertMaterial({ color: '#ea580c' });
    const repairDoorMat = new THREE.MeshLambertMaterial({ color: '#334155' });
    const repairPadGeo = new THREE.BoxGeometry(16.6, 0.14, 13.4);
    const repairTopSignGeo = new THREE.PlaneGeometry(10.6, 4.2);
    repairTopSignGeo.rotateX(-Math.PI / 2);

    for (const rs of REPAIR_SHOPS) {
      const grp = new THREE.Group();
      const elev = getAnkaraElevation(rs.x, rs.z);
      grp.position.set(rs.x, elev + 0.05, rs.z);
      grp.rotation.y = rs.rot ?? 0;

      const lot = lotById.get(rs.id)!;
      addPaving(grp, lot, repairPadGeo);
      addParkingGuides(grp, lot, repairZoneMat);
      for (const wall of GARAGE_WALLS) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(wall.width, 4, wall.depth), shopWallMat);
        mesh.position.set(wall.x, 2.05, wall.z);
        grp.add(mesh);
      }

      const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.38, 7.8), OUTLINE_MAT);
      garageRoof.position.set(0, 4.1, -3.05);
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(12.45, 0.55, 0.5), repairOrangeMat);
      fascia.position.set(0, 3.98, 0.69);
      const top = new THREE.Mesh(repairTopSignGeo, repairTopSignMat);
      top.position.set(0, 4.31, -3.05);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.25, 0.28), repairSignMat);
      sign.position.set(0, 4.83, 0.65);
      const door = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.58, 0.14), repairDoorMat);
      door.position.set(0, 1.83, 0.61);
      const slat = new THREE.BoxGeometry(6.38, 0.042, 0.055);
      for (let y = -1.55; y < 1.65; y += 0.26) {
        const rib = new THREE.Mesh(slat, steelNavyMat);
        rib.position.set(0, y, 0.09);
        door.add(rib);
      }
      grp.add(garageRoof, fascia, top, sign, door);
      this.serviceVisuals.push({ lot, roof: [garageRoof, fascia, top, sign], shutter: door, opacity: 1, faded: false });

      this.serviceStationsGroup.add(grp);
    }

    this.scene.add(this.serviceStationsGroup);
    this.serviceStationsGroup.updateWorldMatrix(true, true);
    this.stationBounds.length = 0;
    this.serviceStationsGroup.children.forEach((group, index) => {
      const visual = this.serviceVisuals[index];
      const moving = new Set<THREE.Object3D>(visual.roof);
      if (visual.shutter) { moving.add(visual.shutter); mergeStaticMeshes(visual.shutter); }
      if (visual.brush) moving.add(visual.brush);
      mergeStaticMeshes(group, moving);
      freezeStatic(group, [visual.shutter, visual.brush].filter((part): part is THREE.Mesh | THREE.Group => Boolean(part)));
    });
    for (const group of this.serviceStationsGroup.children) {
      this.stationBounds.push({ group, box: new THREE.Box3().setFromObject(group).expandByScalar(2) });
    }

    const makeServiceParticles = (count: number, color: string, size: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const points = new THREE.Points(geo, new THREE.PointsMaterial({
        color, size, transparent: true, opacity: 0.8, depthWrite: false,
      }));
      points.visible = false;
      points.frustumCulled = false;
      this.scene.add(points);
      return points;
    };
    this.serviceSpray = makeServiceParticles(48, '#a2e8ff', 0.14);
    this.serviceFoam = makeServiceParticles(26, '#f4ffff', 0.27);

    const hoseGeometry = new THREE.BufferGeometry();
    hoseGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3).setUsage(THREE.DynamicDrawUsage));
    this.fuelHose = new THREE.Line(hoseGeometry, new THREE.LineBasicMaterial({ color: '#181421' }));
    this.fuelHose.frustumCulled = false;
    this.fuelHose.visible = false;
    this.scene.add(this.fuelHose);

    // Pooled temporary roadwork props (max 2 active: 3 lightweight cones + striped barrier + warning sign)
    const coneGeo = new THREE.ConeGeometry(0.38, 1.05, 6);
    const barGeo = new THREE.BoxGeometry(3.4, 0.45, 0.22);
    const legGeo = new THREE.BoxGeometry(0.18, 1.15, 0.22);
    const signGeo = new THREE.ConeGeometry(0.65, 0.95, 3);
    const coneMat = new THREE.MeshLambertMaterial({ color: '#f97316' });
    const barMat = new THREE.MeshLambertMaterial({ color: '#ef4444' });
    const stripeMat = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
    const signMat = new THREE.MeshLambertMaterial({ color: '#facc15' });

    for (let p = 0; p < 2; p++) {
      const rw = new THREE.Group();
      rw.visible = false;
      for (let c = -1; c <= 1; c++) {
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(c * 1.45, 0.54, 1.15);
        rw.add(cone);
      }
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(0, 0.95, 0);
      const barStripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.47, 0.24), stripeMat);
      barStripe.position.set(0, 0.95, 0);
      const legL = new THREE.Mesh(legGeo, INK_MAT);
      legL.position.set(-1.45, 0.58, 0);
      const legR = new THREE.Mesh(legGeo, INK_MAT);
      legR.position.set(1.45, 0.58, 0);
      const signPost = new THREE.Mesh(legGeo, INK_MAT);
      signPost.position.set(1.9, 1.1, -0.5);
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(1.9, 2.0, -0.5);
      rw.add(bar, barStripe, legL, legR, signPost, sign);
      this.scene.add(rw);
      this.roadworkPool.push(rw);
    }
  }

  /** Large tablets have far more pixels than phones; sharpness above this point costs frames without being seen. */
  private screenDpr(): number {
    const maxPixels = 4_500_000;
    return Math.min(this.currentDpr, Math.sqrt(maxPixels / Math.max(1, this.lastViewportW * this.lastViewportH)));
  }

  resize(width: number, height: number): void {
    const w = Math.max(240, width);
    const h = Math.max(320, height);
    this.lastViewportW = w;
    this.lastViewportH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.screenDpr());
    this.renderer.setSize(w, h, false);
  }

  private applyTextureAnisotropy(): void {
    const cap = Math.max(1, this.renderer.capabilities.getMaxAnisotropy());
    const targetAniso = this.qualityTier === 'high' ? Math.min(8, cap) : Math.min(4, cap);
    for (const tex of [
      this.textures.roadAsphalt,
      this.textures.roadIntersection,
      this.textures.sidewalk,
      this.textures.urbanGroundTile,
      this.textures.parkTile,
    ]) {
      tex.anisotropy = targetAniso;
    }
    for (const bset of this.textures.buildingSets) {
      if (bset.wall.map) bset.wall.map.anisotropy = targetAniso;
      if (bset.roof.map) bset.roof.map.anisotropy = targetAniso;
      if (bset.pitchedRoof.map) bset.pitchedRoof.map.anisotropy = targetAniso;
    }
  }

  private getTargetDprForTier(tier: GraphicsQualityTier): number {
    if (tier === 'high') {
      return Number(Math.min(this.maxDpr, this.isMobileTouch ? Math.max(this.minDpr, 1.85) : 2.0).toFixed(2));
    }
    if (tier === 'medium') {
      return Number(Math.max(this.minDpr, Math.min(this.maxDpr, 1.55)).toFixed(2));
    }
    // Even Low quality remains clean and readable (>= 1.25x on HiDPI phones, 1.0x on 1x displays — NEVER blurry 0.85x!)
    return Number(this.minDpr.toFixed(2));
  }

  setGraphicsQuality(tier: GraphicsQualityTier, pinned = true): void {
    this.manualQualityPinned = pinned;
    const changedTier = this.qualityTier !== tier;
    this.qualityTier = tier;
    this.lowPerfMode = tier === 'low';
    this.lastLightingMinutes = -999; // Refresh fog distance immediately
    this.applyTextureAnisotropy();
    if (changedTier) {
      this.lastChunkKey = ''; // Re-evaluate chunk streaming window cleanly on next frame
    }
    const nextDpr = this.getTargetDprForTier(tier);
    if (Math.abs(nextDpr - this.currentDpr) >= 0.04) {
      this.lastDprChangeMs = performance.now();
      this.currentDpr = nextDpr;
      this.renderer.setPixelRatio(this.screenDpr());
      this.renderer.setSize(this.lastViewportW, this.lastViewportH, false);
    }
  }

  getGraphicsQuality(): GraphicsQualityTier {
    return this.qualityTier;
  }

  private updateAdaptiveResolution(dtSec: number, paused?: boolean): void {
    if (paused) return;
    const rawMs = dtSec * 1000;
    // Ignore tab-resume or modal-transition outlier frames so they never trigger unnecessary quality drops
    if (rawMs > 90 || rawMs < 2) return;

    this.frameTimeEmaMs = this.frameTimeEmaMs * 0.94 + rawMs * 0.06;
    this.frameTimeRing[this.frameRingIdx] = rawMs;
    this.frameRingIdx = (this.frameRingIdx + 1) % this.frameTimeRing.length;
    if (this.frameRingFilled < this.frameTimeRing.length) this.frameRingFilled++;

    this.adaptiveFrameCount++;
    if (this.adaptiveFrameCount < 90) return;
    this.adaptiveFrameCount = 0;

    // Compute P95 frame time over the last 60 frames
    const sampleCount = this.frameRingFilled;
    if (sampleCount > 0) {
      const sorted = Array.from(this.frameTimeRing.subarray(0, sampleCount)).sort((a, b) => a - b);
      this.p95FrameMs = sorted[Math.min(sampleCount - 1, Math.floor(sampleCount * 0.95))];
    }

    // Between 30 and 60 FPS, frames alternate between short and long. A locked 30 looks smoother than that.
    if (this.halfRate) {
      // Try the full rate again now and then, in case the phone has cooled down.
      if (performance.now() - this.halfRateSinceMs > 45000) this.halfRate = false;
      return;
    }
    const atLowest = this.qualityTier === 'low' || this.manualQualityPinned;
    this.halfRateStreak = atLowest && this.frameTimeEmaMs > 22 ? this.halfRateStreak + 1 : 0;
    if (this.halfRateStreak >= 3) {
      this.halfRateStreak = 0;
      this.halfRate = true;
      this.halfRateSinceMs = performance.now();
      return;
    }

    // If user manually selected Low/Medium/High in settings, respect their explicit choice!
    if (this.manualQualityPinned) return;

    // Hysteresis: require sustained frame pressure before stepping down, and sustained smoothness before stepping up
    const isSlow = this.frameTimeEmaMs > (this.qualityTier === 'high' ? 22.5 : 31.0);
    const isFast = this.frameTimeEmaMs < (this.qualityTier === 'low' ? 21.0 : 17.8);

    if (isSlow) {
      this.slowWindowStreak++;
      this.fastWindowStreak = 0;
    } else if (isFast) {
      this.fastWindowStreak++;
      this.slowWindowStreak = 0;
    } else {
      this.slowWindowStreak = 0;
      this.fastWindowStreak = 0;
    }

    let nextTier: GraphicsQualityTier = this.qualityTier;
    if (this.slowWindowStreak >= 2) {
      this.slowWindowStreak = 0;
      if (this.qualityTier === 'high') nextTier = 'medium';
      else if (this.qualityTier === 'medium') nextTier = 'low';
    } else if (this.fastWindowStreak >= 4) {
      this.fastWindowStreak = 0;
      if (this.qualityTier === 'low') nextTier = 'medium';
      else if (this.qualityTier === 'medium') nextTier = 'high';
    }

    if (nextTier === this.qualityTier) return;
    const nowMs = performance.now();
    // Enforce >= 6s cooldown between WebGL framebuffer reallocations to prevent resize stutter
    if (nowMs - this.lastDprChangeMs < 6000) return;

    this.setGraphicsQuality(nextTier, false);
  }

  /** Swaps a station's roof to see-through copies of its materials while it is partly faded. */
  private applyRoofOpacity(visual: ServiceVisual): void {
    const faded = visual.opacity < 0.995;
    if (!faded && !visual.faded) return;
    for (const part of visual.shutter ? [...visual.roof, visual.shutter, ...visual.shutter.children] : visual.roof) {
      const mesh = part as THREE.Mesh;
      const solid = (mesh.userData.solidMaterial ??= mesh.material) as THREE.Material;
      if (!faded) { mesh.material = solid; continue; }
      const key = `${visual.lot.station.id}|${solid.uuid}`;
      let copy = this.fadedRoofMats.get(key);
      if (!copy) {
        copy = solid.clone();
        copy.transparent = true;
        copy.depthWrite = false;
        this.fadedRoofMats.set(key, copy);
      }
      copy.opacity = visual.opacity;
      if (copy instanceof THREE.MeshLambertMaterial) copy.emissiveIntensity = (solid as THREE.MeshLambertMaterial).emissiveIntensity;
      mesh.material = copy;
    }
    visual.faded = faded;
  }

  private updateServiceVisuals(input: WorldRenderInput): void {
    this.serviceSpray.visible = false;
    this.serviceFoam.visible = false;
    this.fuelHose.visible = false;
    for (const visual of this.serviceVisuals) {
      const { lot, shutter, brush } = visual;
      const point = serviceLocal(lot, input.playerX, input.playerZ);
      // Fade the roof only while it sits between the camera and the car.
      let target = 1;
      if (Math.abs(point.x) < 16 && Math.abs(point.z) < 22) {
        const eye = serviceLocal(lot, this.camera.position.x, this.camera.position.z);
        const carY = getAnkaraElevation(input.playerX, input.playerZ) + 0.8;
        const roofY = getAnkaraElevation(lot.station.x, lot.station.z) + (lot.kind === 'fuel' ? 4.9 : 4.4);
        const t = THREE.MathUtils.clamp((roofY - carY) / Math.max(1, this.camera.position.y - carY), 0, 1);
        const rx = point.x + (eye.x - point.x) * t;
        const rz = point.z + (eye.z - point.z) * t;
        const [halfW, centerZ, halfD] = lot.kind === 'fuel' ? [6.9, 0.5, 2.8] : lot.kind === 'wash' ? [4.5, -0.8, 3.9] : [6.3, -3.05, 4.1];
        const outside = Math.max(Math.abs(rx) - halfW, Math.abs(rz - centerZ) - halfD);
        target = THREE.MathUtils.lerp(ROOF_MIN_OPACITY, 1, THREE.MathUtils.clamp((outside - 1.2) / 2.2, 0, 1));
      }
      visual.opacity = Math.abs(target - visual.opacity) < 0.004 ? target : THREE.MathUtils.damp(visual.opacity, target, 6, input.dt);
      this.applyRoofOpacity(visual);
      if (shutter) {
        const approaching = Math.abs(point.x) < 6.4 && point.z > -7.2 && point.z < 10.5;
        const doorY = approaching ? 5.7 : 1.83;
        shutter.position.y = approaching && point.z < 4
          ? doorY : THREE.MathUtils.damp(shutter.position.y, doorY, 8, input.dt);
      }
      const phase = input.driveInService?.id === lot.station.id ? input.driveInService.progress : null;
      if (brush) {
        brush.rotation.x = phase === null ? 0 : phase * Math.PI * 18;
        brush.position.z = phase === null ? -0.8 : -0.8 + Math.sin(phase * Math.PI * 4) * 2.15;
      }
      if (phase === null) continue;
      const elevation = getAnkaraElevation(input.playerX, input.playerZ);
      if (lot.kind === 'fuel') {
        this.fuelHose.visible = true;
        const from = serviceWorld(lot, -2.65, lot.bay.z);
        const to = serviceWorld(lot, point.x - 1, point.z - 0.8);
        const pos = this.fuelHose.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const t = i / (pos.count - 1);
          const slack = Math.sin(t * Math.PI) * (0.46 + Math.sin(phase * Math.PI * 6) * 0.025);
          pos.setXYZ(i, THREE.MathUtils.lerp(from.x, to.x, t), elevation + 1.42 - 0.35 * t - slack,
            THREE.MathUtils.lerp(from.z, to.z, t));
        }
        pos.needsUpdate = true;
        continue;
      }
      if (lot.kind === 'repair') {
        const pos = this.serviceSpray.geometry.getAttribute('position') as THREE.BufferAttribute;
        this.serviceSpray.visible = true;
        this.serviceSpray.material.color.setHex(0xffc26d);
        this.serviceSpray.material.opacity = 0.95;
        for (let i = 0; i < pos.count; i++) {
          const t = (phase * 9 + i * 0.17) % 1;
          const theta = i * 2.39996;
          pos.setXYZ(i, input.playerX + Math.cos(theta) * t * 1.15, elevation + 0.95 + t * (1 - t),
            input.playerZ + Math.cos(input.playerAngle) * 1.7 + Math.sin(theta) * t);
        }
        pos.needsUpdate = true;
        continue;
      }
      this.serviceSpray.material.color.setHex(0xa2e8ff);
      this.serviceSpray.material.opacity = 0.8;
      for (const [particles, foam] of [[this.serviceSpray, false], [this.serviceFoam, true]] as const) {
        particles.visible = true;
        const pos = particles.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const t = (phase * (foam ? 4 : 12) + i * 0.137) % 1;
          const theta = i * 2.39996;
          pos.setXYZ(i, input.playerX + Math.cos(theta) * (foam ? 1.6 : 2.5) * t,
            elevation + (foam ? 0.4 + 0.7 * t : 3.35 * (1 - t)),
            input.playerZ + Math.sin(theta) * (foam ? 2.65 : 3.5) * t);
        }
        pos.needsUpdate = true;
      }
    }
  }

  private buildRadarSigns(): void {
    for (const r of RADAR_ZONES) {
      const near = getNearestRoadSegment(r.x, r.z);
      const nx = Math.cos(near.edge.angle);
      const nz = -Math.sin(near.edge.angle);
      const baseOff = near.edge.width * 0.5 + 2.05;
      let sx = 0;
      let sz = 0;
      let found = false;
      for (const side of [1, -1]) {
        const cx = near.projX + nx * side * baseOff;
        const cz = near.projZ + nz * side * baseOff;
        if (!isNearAnyRoadEdge(cx, cz, 1.05) && !isPointBlockedBySolid(cx, cz, 0.75)) {
          sx = cx;
          sz = cz;
          found = true;
          break;
        }
      }
      if (!found) continue;
      const y = getAnkaraElevation(sx, sz);
      const pole = new THREE.Mesh(TL_POLE_GEO, POLE_MAT);
      pole.position.set(sx, y + 2.9, sz);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.radarSign, transparent: true }));
      sprite.position.set(sx, y + 6.4, sz);
      sprite.scale.set(3.6, 3.6, 1);
      this.scene.add(pole, sprite);
    }
  }

  /**
   * Synchronously prepares the shared 3D city world (3x3 high-detail chunk core, landmarks, lighting & camera)
   * whenever a Taxi or TAG session starts, resumes a saved shift, or switches careers.
   * Guarantees 100% visual & streaming parity on Frame 1 across both careers.
   */
  syncWorldForSession(
    playerX: number,
    playerZ: number,
    playerAngle: number,
    timeMinutes: number,
    weather: WeatherMood
  ): void {
    this.lastChunkKey = '';
    this.lastLandmarkCheckX = 99999;
    this.lastLandmarkCheckZ = 99999;
    this.lastLightingMinutes = -999;
    this.lastLightingWeather = null;
    this.cameraInitialized = false;
    this.arrowYawInitialized = false;
    this.pendingChunkQueue.length = 0;
    this.smoothHillPitch = 0;
    this.smoothBodyRoll = 0;

    this.updateStreamedChunks(playerX, playerZ, true);
    this.updateStreamedLandmarks(playerX, playerZ, true);
    this.updateLighting(timeMinutes, weather);
    // Sync initial winter snow cover immediately when starting/resuming directly in snowy weather
    this.snowAccumulation =
      weather === 'snow_heavy' ? 0.92 : weather === 'snow_light' ? 0.56 : weather === 'ayaz' ? 0.22 : 0;
    this.lastAppliedSnow = -1;
    this.applySnowAccumulation(this.snowAccumulation);
    this.roadWeather.snap(weather, this.snowAccumulation);

    this.warmUpShaders();

    const playerY = getAnkaraElevation(playerX, playerZ) + 0.16;
    this.playerGroup.position.set(playerX, playerY, playerZ);
    this.playerGroup.rotation.set(0, playerAngle, 0);
  }

  // ==================== DYNAMIC CHUNK STREAMING & LOD ====================
  private updateStreamedChunks(playerX: number, playerZ: number, forceSyncCore = false): void {
    const { cx: pcx, cz: pcz, key } = getChunkCoords(playerX, playerZ);
    const isInitialBootstrap = forceSyncCore || this.loadedChunks.size === 0;

    if (key !== this.lastChunkKey) {
      this.lastChunkKey = key;

      const needed = new Map<string, { cx: number; cz: number; lod: 'high' | 'low'; dist2: number }>();
      const pruneCorners = this.isMobileTouch || this.qualityTier !== 'high';
      const isLowQuality = this.qualityTier === 'low';
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const dist2 = dx * dx + dz * dz;
          // On Mobile or Low quality, keep compact 13-chunk diamond (3x3 high core + 4 cardinal low neighbors: -38% draw calls & GPU RAM!)
          if ((isLowQuality || (this.isMobileTouch && this.qualityTier !== 'high')) && dist2 > 4) continue;
          // On Medium / mobile, skip 4 far beyond-fog diagonal corner chunks (-16% chunk RAM & draw calls)
          if (pruneCorners && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          const cheb = Math.max(Math.abs(dx), Math.abs(dz));
          const cx = pcx + dx;
          const cz = pcz + dz;
          needed.set(`${cx},${cz}`, { cx, cz, lod: cheb <= 1 ? 'high' : 'low', dist2 });
        }
      }

      // Immediately unload chunks that left the streaming window (keep existing chunks with old LOD visible until replaced!)
      for (const [k, chunk] of this.loadedChunks) {
        if (!needed.has(k)) {
          this.disposeChunk(chunk);
          this.loadedChunks.delete(k);
        }
      }

      // Build distance-sorted streaming queue (nearest chunks load first!)
      this.pendingChunkQueue.length = 0;
      for (const [k, req] of needed) {
        const existing = this.loadedChunks.get(k);
        if (existing && existing.lod === req.lod) continue;
        this.pendingChunkQueue.push({ key: k, cx: req.cx, cz: req.cz, lod: req.lod, dist2: req.dist2 });
      }
      this.pendingChunkQueue.sort((a, b) => a.dist2 - b.dist2);

      const building = this.chunkInProgress?.chunk;
      if (building) {
        const wanted = needed.get(building.key);
        if (wanted?.lod === building.lod && !isInitialBootstrap) {
          this.pendingChunkQueue = this.pendingChunkQueue.filter((item) => item.key !== building.key);
        } else {
          this.disposeChunk(building);
          this.chunkInProgress = null;
        }
      }

      // On boot, session start or a tow, finish the surrounding 3x3 core at once so the first frame is complete.
      if (isInitialBootstrap) {
        while (this.pendingChunkQueue.length > 0 && this.pendingChunkQueue[0].dist2 <= 2) {
          this.startNextChunk();
          while (this.chunkInProgress) this.advanceChunk(Infinity);
        }
        return;
      }
    }

    // While driving, tiles are assembled in small time slices far ahead of the fog line.
    if (!this.chunkInProgress && this.pendingChunkQueue.length > 0) this.startNextChunk();
    if (this.chunkInProgress) this.advanceChunk(this.qualityTier === 'low' ? 1.6 : 2.2);
  }

  /** Compiles every material up front, hidden effects and traffic included, so nothing stalls on first sight. */
  private warmUpShaders(): void {
    if (this.shadersWarm) return;
    this.shadersWarm = true;
    this.renderer.compile(this.scene, this.camera);
    for (const car of [
      this.getTrafficVehicle('#f7f9fc', '#e6ebf2', 'sedan', false, false, false),
      this.getTrafficVehicle('#f5f8fc', '#1652b5', 'sedan', false, true, false),
      this.getTrafficVehicle('#ffbf00', '#e6ebf2', 'sedan', true, false, false),
    ]) this.renderer.compile(car, this.camera, this.scene);
  }

  private startNextChunk(): void {
    const item = this.pendingChunkQueue.shift()!;
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const chunk: LoadedChunk = {
      key: item.key, cx: item.cx, cz: item.cz, lod: item.lod, group,
      disposableGeos: [], disposableMats: [], disposableInstanced: [], trafficLights: [],
    };
    this.chunkInProgress = { chunk, steps: this.buildChunkSteps(chunk) };
  }

  /** Runs building steps for at most `budgetMs`. The previous version of a tile stays until the new one is complete. */
  private advanceChunk(budgetMs: number): void {
    const { chunk, steps } = this.chunkInProgress!;
    const startedAt = performance.now();
    for (;;) {
      const step = steps.next();
      if (step.done) {
        const previous = this.loadedChunks.get(chunk.key);
        if (previous) this.disposeChunk(previous);
        if (!chunk.group.parent) this.worldRoot.add(chunk.group);
        this.loadedChunks.set(chunk.key, chunk);
        this.chunkInProgress = null;
        return;
      }
      if (budgetMs !== Infinity && (step.value || performance.now() - startedAt > budgetMs)) return;
    }
  }

  private disposeChunk(chunk: LoadedChunk): void {
    this.worldRoot.remove(chunk.group);
    for (const g of chunk.disposableGeos) g.dispose();
    for (const m of chunk.disposableMats) m.dispose();
    for (const inst of chunk.disposableInstanced) inst.dispose();
  }

  private createInstancedBatch(
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    matrices: THREE.Matrix4[],
    group: THREE.Group,
    disposableInstanced: THREE.InstancedMesh[]
  ): void {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.frustumCulled = true;
    // Static chunk instances never move — disable per-frame matrix recomputation to save mobile CPU!
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
    disposableInstanced.push(inst);
  }

  /**
   * Builds one map tile in short steps. `yield` ends a step; `yield true` also waits for the next frame,
   * which spreads the GPU uploads of a finished tile over several frames.
   */
  private *buildChunkSteps(chunk: LoadedChunk): Generator<true | undefined | void, void> {
    const { cx, cz, lod, group, disposableGeos, disposableMats, disposableInstanced, trafficLights } = chunk;
    const data = yield* chunkDataSteps(cx, cz);
    yield;
    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;
    const centerX = x0 + CHUNK_SIZE / 2;
    const centerZ = z0 + CHUNK_SIZE / 2;

    // 1. Ankara Topographic Terrain Patch (high-res smooth mesh seated cleanly BELOW curbs & roads so hills NEVER poke through!)
    const segs = lod === 'high' ? 16 : 6;
    const terrainGeo = new THREE.PlaneGeometry(CHUNK_SIZE + 2.0, CHUNK_SIZE + 2.0, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const uv = terrainGeo.attributes.uv;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      const elev = getAnkaraElevation(wx, wz);
      pos.setY(i, elev - 0.56);
      if (uv) uv.setXY(i, wx / 18, wz / 18);

      // District-distinct warm Ankara ground tones so Kızılay, Ulus, Çankaya, Dikmen, OSTİM & Esenboğa read immediately!
      const vZone = getDistrictVisualZone(wx, wz);
      if (vZone === 'ostim') {
        col.set('#cfdbe8'); // Industrial OSTİM concrete apron
      } else if (vZone === 'esenboga') {
        col.set('#cfe3a6'); // Open Anatolian plain & airport greenway
      } else if (vZone === 'ulus') {
        col.set('#f0d8a8'); // Historic Ulus / Hamamönü warm stone
      } else if (vZone === 'cankaya') {
        col.set(elev > 9.5 ? '#c3e5a4' : '#dcefcb'); // Sunlit Çankaya landscaped parks & ivory stone
      } else if (vZone === 'dikmen') {
        col.set(elev > 10.2 ? '#b9d98a' : '#f3dbb4'); // Dikmen hillside greenery & warm residential earth
      } else {
        col.set('#f6ead0'); // Central Kızılay travertine plaza stone
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    disposableGeos.push(terrainGeo);

    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    terrainMesh.position.set(centerX, 0, centerZ);
    terrainMesh.renderOrder = -1;
    group.add(terrainMesh);

    if (!data) {
      freezeStatic(group);
      return;
    }
    yield;

    // Reusable matrix composer for GPU-instanced chunk trees, lamps & buildings (>90% fewer WebGL draw calls!)
    const dummy = new THREE.Object3D();
    const pushMatrix = (
      arr: THREE.Matrix4[],
      px: number,
      py: number,
      pz: number,
      ry: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      arr.push(dummy.matrix.clone());
    };

    const treeTrunkMats: THREE.Matrix4[] = [];
    const treeCrownMats: THREE.Matrix4[][] = TREE_CROWN_MATS.map(() => []);
    const treeCrownOutMats: THREE.Matrix4[] = [];
    const cypressMats: THREE.Matrix4[] = [];
    const cypressOutMats: THREE.Matrix4[] = [];
    const lampPoleMats: THREE.Matrix4[] = [];
    const lampArmMats: THREE.Matrix4[] = [];
    const lampBulbMats: THREE.Matrix4[] = [];
    const histPoleMats: THREE.Matrix4[] = [];
    const histBulbMats: THREE.Matrix4[] = [];
    const benchMats: THREE.Matrix4[] = [];
    const benchOutMats: THREE.Matrix4[] = [];
    const busRoofMats: THREE.Matrix4[] = [];
    const busGlassMats: THREE.Matrix4[] = [];
    const billboardPanelMats: THREE.Matrix4[][] = BILLBOARD_PANEL_MATS.map(() => []);
    const billboardFrameMats: THREE.Matrix4[] = [];
    const umbrellaTopMats: THREE.Matrix4[][] = CAFE_UMBRELLA_MATS.map(() => []);
    const crateWoodMats: THREE.Matrix4[] = [];
    const crateMetalMats: THREE.Matrix4[] = [];

    // 2. Real OSM Parks & Lakes (world-scaled seamless organic comic meadow UVs — ZERO grid!)
    for (let i = 0; i < data.parks.length; i++) {
      const pk = data.parks[i];
      if (i % 2 === 1) yield;
      if (pk.points.length < 3) continue;
      const shape = new THREE.Shape();
      shape.moveTo(pk.points[0][0] - pk.cx, -(pk.points[0][1] - pk.cz));
      for (let k = 1; k < pk.points.length; k++) {
        shape.lineTo(pk.points[k][0] - pk.cx, -(pk.points[k][1] - pk.cz));
      }
      shape.closePath();
      const pGeo = new THREE.ShapeGeometry(shape);
      pGeo.rotateX(-Math.PI / 2);

      // Scale ShapeGeometry UVs from 1m world coords to 22m organic comic grass tiles & conform smoothly to hill slope
      const pPos = pGeo.attributes.position;
      const pUv = pGeo.attributes.uv;
      const baseElev = getAnkaraElevation(pk.cx, pk.cz);
      const yOff = pk.isWater ? 0.04 : -0.02;
      for (let v = 0; v < pPos.count; v++) {
        const wx = pk.cx + pPos.getX(v);
        const wz = pk.cz + pPos.getZ(v);
        pPos.setY(v, getAnkaraElevation(wx, wz) - baseElev);
        if (pUv) {
          pUv.setXY(v, wx / 22, wz / 22);
        }
      }
      pGeo.computeVertexNormals();
      disposableGeos.push(pGeo);

      const pMesh = new THREE.Mesh(pGeo, pk.isWater ? WATER_MAT : this.parkMat);
      pMesh.position.set(pk.cx, baseElev + yOff, pk.cz);
      pMesh.renderOrder = 0;
      group.add(pMesh);

      // Lush comic park trees in high-detail chunks (batched into InstancedMesh!)
      if (lod === 'high' && !pk.isWater) {
        const treeStep = Math.max(1, Math.floor(pk.points.length / 5));
        for (let t = 0; t < pk.points.length; t += treeStep) {
          const tx = pk.points[t][0] * 0.62 + pk.cx * 0.38;
          const tz = pk.points[t][1] * 0.62 + pk.cz * 0.38;
          if (isNearAnyRoadEdge(tx, tz, 1.55) || isPointBlockedBySolid(tx, tz, 0.8)) continue;
          const ty = getAnkaraElevation(tx, tz);
          pushMatrix(treeTrunkMats, tx, ty + 1.05, tz, 0, 1, 1, 1);
          pushMatrix(treeCrownMats[(i + t) % TREE_CROWN_MATS.length], tx, ty + 3.1, tz, 0, 1, 1, 1);
          pushMatrix(treeCrownOutMats, tx, ty + 3.1, tz, 0, 1, 1, 1);
        }
      }
    }

    // 3. Real OpenStreetMap Road Network — Strict 3-Layer Vertex-Accurate Batched Comic Geometry!
    const edgesToDraw = lod === 'high' ? data.edges : data.edges.filter((e) => e.clsCode >= 2);
    yield;
    yield* this.buildBatchedRoadsForChunk(group, edgesToDraw, lod === 'high', disposableGeos);

    // 4. Real OSM Building Footprints + Dense Road-Aligned Sidewalk Infill Buildings (GPU-Instanced per style!)
    const allBuildings: WorldBuilding[] =
      lod === 'high'
        ? [...data.osmBuildings, ...data.infillBuildings]
        : [...data.osmBuildings.filter((_, idx) => idx % 2 === 0), ...data.infillBuildings.filter((_, idx) => idx % 2 === 0)];

    yield* this.buildInstancedBuildingsForChunk(group, allBuildings, lod === 'high', disposableInstanced);

    // 5. High-Detail Only: 100% GPU-Instanced District Street Props, Vegetation, Signage & Traffic Lights!
    if (lod === 'high') {
      for (let i = 0; i < data.streetProps.length; i++) {
        const prop = data.streetProps[i];
        if (i % 40 === 39) yield;
        const py = getAnkaraElevation(prop.x, prop.z) + 0.05;
        const sinR = Math.sin(prop.rot);
        const cosR = Math.cos(prop.rot);
        if (prop.kind === 'tree') {
          const sc = prop.scale;
          pushMatrix(treeTrunkMats, prop.x, py + 1.05 * sc, prop.z, 0, sc, sc, sc);
          pushMatrix(treeCrownMats[prop.variant % TREE_CROWN_MATS.length], prop.x, py + 2.95 * sc, prop.z, 0, sc, sc * 0.92, sc);
          pushMatrix(treeCrownOutMats, prop.x, py + 2.95 * sc, prop.z, 0, sc, sc * 0.92, sc);
        } else if (prop.kind === 'cypress') {
          const sc = prop.scale;
          pushMatrix(treeTrunkMats, prop.x, py + 0.7 * sc, prop.z, 0, sc * 0.7, sc * 0.7, sc * 0.7);
          pushMatrix(cypressMats, prop.x, py + 2.8 * sc, prop.z, 0, sc, sc, sc);
          pushMatrix(cypressOutMats, prop.x, py + 2.8 * sc, prop.z, 0, sc, sc, sc);
        } else if (prop.kind === 'lamp') {
          pushMatrix(lampPoleMats, prop.x, py + 2.7, prop.z, prop.rot, 1, 1, 1);
          pushMatrix(lampArmMats, prop.x + sinR * 0.55, py + 5.3, prop.z + cosR * 0.55, prop.rot, 1, 1, 1);
          pushMatrix(lampBulbMats, prop.x + sinR * 1.15, py + 5.15, prop.z + cosR * 1.15, 0, 1, 1, 1);
        } else if (prop.kind === 'historic_lamp') {
          pushMatrix(histPoleMats, prop.x, py + 2.15, prop.z, prop.rot, 0.24, 4.3, 0.24);
          pushMatrix(histBulbMats, prop.x, py + 4.45, prop.z, prop.rot, 0.62, 0.68, 0.62);
          pushMatrix(benchOutMats, prop.x, py + 4.45, prop.z, prop.rot, 0.72, 0.78, 0.72);
        } else if (prop.kind === 'bench') {
          pushMatrix(benchMats, prop.x, py + 0.34, prop.z, prop.rot, 1.9, 0.46, 0.58);
          pushMatrix(benchOutMats, prop.x, py + 0.34, prop.z, prop.rot, 2.04, 0.56, 0.7);
        } else if (prop.kind === 'bus_stop') {
          pushMatrix(busRoofMats, prop.x, py + 2.55, prop.z, prop.rot, 3.2, 0.24, 1.5);
          pushMatrix(benchOutMats, prop.x, py + 2.55, prop.z, prop.rot, 3.36, 0.34, 1.66);
          pushMatrix(busGlassMats, prop.x - sinR * 0.55, py + 1.35, prop.z - cosR * 0.55, prop.rot, 2.85, 2.05, 0.12);
          pushMatrix(benchMats, prop.x - sinR * 0.2, py + 0.55, prop.z - cosR * 0.2, prop.rot, 2.1, 0.18, 0.46);
        } else if (prop.kind === 'billboard') {
          // Kızılay commercial / OSTİM roadside comic billboard on twin posts
          pushMatrix(lampPoleMats, prop.x - cosR * 1.1, py + 2.0, prop.z + sinR * 1.1, prop.rot, 0.9, 0.72, 0.9);
          pushMatrix(lampPoleMats, prop.x + cosR * 1.1, py + 2.0, prop.z - sinR * 1.1, prop.rot, 0.9, 0.72, 0.9);
          pushMatrix(billboardFrameMats, prop.x, py + 3.85, prop.z, prop.rot, 3.35, 1.95, 0.3);
          pushMatrix(
            billboardPanelMats[prop.variant % BILLBOARD_PANEL_MATS.length],
            prop.x,
            py + 3.85,
            prop.z,
            prop.rot,
            3.12,
            1.72,
            0.34
          );
        } else if (prop.kind === 'cafe_umbrella') {
          // Çankaya / Tunalı sidewalk café parasol + round café table
          pushMatrix(histPoleMats, prop.x, py + 1.25, prop.z, 0, 0.12, 2.5, 0.12);
          pushMatrix(benchMats, prop.x, py + 0.78, prop.z, 0, 1.05, 0.12, 1.05);
          pushMatrix(
            umbrellaTopMats[prop.variant % CAFE_UMBRELLA_MATS.length],
            prop.x,
            py + 2.55,
            prop.z,
            prop.rot,
            1,
            1,
            1
          );
        } else if (prop.kind === 'industrial_crate') {
          // OSTİM stacked industrial cargo crates & blue steel drums
          pushMatrix(crateWoodMats, prop.x, py + 0.65, prop.z, prop.rot, 1.55, 1.3, 1.35);
          pushMatrix(benchOutMats, prop.x, py + 0.65, prop.z, prop.rot, 1.66, 1.4, 1.46);
          pushMatrix(
            crateMetalMats,
            prop.x + cosR * 1.25,
            py + 0.55,
            prop.z - sinR * 1.25,
            prop.rot + 0.3,
            1.05,
            1.1,
            1.05
          );
        }
      }

      yield;
      // Emit ALL district street props in compact GPU-instanced batches (massive mobile draw-call savings!)
      this.createInstancedBatch(TREE_TRUNK_GEO, TREE_TRUNK_MAT, treeTrunkMats, group, disposableInstanced);
      for (let c = 0; c < TREE_CROWN_MATS.length; c++) {
        this.createInstancedBatch(TREE_CROWN_GEO, TREE_CROWN_MATS[c], treeCrownMats[c], group, disposableInstanced);
      }
      this.createInstancedBatch(TREE_CROWN_OUTLINE_GEO, OUTLINE_MAT, treeCrownOutMats, group, disposableInstanced);
      this.createInstancedBatch(CYPRESS_GEO, CYPRESS_MAT, cypressMats, group, disposableInstanced);
      this.createInstancedBatch(CYPRESS_OUTLINE_GEO, OUTLINE_MAT, cypressOutMats, group, disposableInstanced);
      this.createInstancedBatch(LAMP_POLE_GEO, LAMP_POST_MAT, lampPoleMats, group, disposableInstanced);
      this.createInstancedBatch(LAMP_ARM_GEO, LAMP_POST_MAT, lampArmMats, group, disposableInstanced);
      this.createInstancedBatch(LAMP_BULB_GEO, LAMP_BULB_MAT, lampBulbMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, HISTORIC_LAMP_MAT, histPoleMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, HISTORIC_BULB_MAT, histBulbMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, BENCH_WOOD_MAT, benchMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, OUTLINE_MAT, benchOutMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, BUS_STOP_BLUE_MAT, busRoofMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, BUS_STOP_GLASS_MAT, busGlassMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, LAMP_POST_MAT, billboardFrameMats, group, disposableInstanced);
      for (let bp = 0; bp < BILLBOARD_PANEL_MATS.length; bp++) {
        this.createInstancedBatch(UNIT_BOX, BILLBOARD_PANEL_MATS[bp], billboardPanelMats[bp], group, disposableInstanced);
      }
      for (let cu = 0; cu < CAFE_UMBRELLA_MATS.length; cu++) {
        this.createInstancedBatch(UMBRELLA_GEO, CAFE_UMBRELLA_MATS[cu], umbrellaTopMats[cu], group, disposableInstanced);
      }
      this.createInstancedBatch(UNIT_BOX, CRATE_WOOD_MAT, crateWoodMats, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, CRATE_METAL_MAT, crateMetalMats, group, disposableInstanced);

      yield;
      // Three-lamp signals: one pole per approach at the stop line, plus an overhead head on wide roads.
      const signalPoles: THREE.Matrix4[] = [];
      const signalArms: THREE.Matrix4[] = [];
      const signalBorders: THREE.Matrix4[] = [];
      const signalHousings: THREE.Matrix4[] = [];
      const signalVisors: THREE.Matrix4[] = [];
      const signalLamps: THREE.Matrix4[] = [];
      const signalFrame = new THREE.Object3D();
      const signalPart = new THREE.Matrix4();
      const signalHeads: TrafficLightMeshGroup['heads'] = [];
      for (const tl of data.trafficLights) {
        for (const signal of getSignalHeads(tl)) {
          const py = getAnkaraElevation(signal.x, signal.z);
          const face = signal.heading + Math.PI;
          const fx = Math.sin(face);
          const fz = Math.cos(face);
          const rx = -Math.cos(signal.heading);
          const rz = Math.sin(signal.heading);
          pushMatrix(signalPoles, signal.x, py, signal.z, face, 1, signal.reach ? 1.12 : 0.96, 1);
          // Heads lean back toward the raised chase camera so the lit lamp is readable while driving.
          const addHead = (hx: number, hy: number, hz: number): void => {
            signalFrame.position.set(hx, hy, hz);
            signalFrame.rotation.set(-0.62, face, 0, 'YXZ');
            signalFrame.updateMatrix();
            const part = (arr: THREE.Matrix4[], lx: number, ly: number, lz: number, sx: number, sy: number, sz: number): void => {
              arr.push(signalPart.makeScale(sx, sy, sz).setPosition(lx, ly, lz).premultiply(signalFrame.matrix).clone());
            };
            part(signalBorders, 0, 0, 0, 1.62, 3.7, 0.1);
            part(signalHousings, 0, 0, 0, 1.36, 3.44, 0.5);
            for (let lamp = 0; lamp < 3; lamp++) {
              const ly = (1 - lamp) * 1.1;
              part(signalLamps, 0, ly, 0.27, 1, 1, 1);
              part(signalVisors, 0, ly + 0.5, 0.36, 1.02, 0.07, 0.24);
            }
            signalHeads.push({ node: tl, phase: signal.phase, color: null });
          };
          addHead(signal.x + fx * 0.3, py + 3.9, signal.z + fz * 0.3);
          if (signal.reach) {
            pushMatrix(signalArms, signal.x + rx * signal.reach * 0.5, py + 6.1, signal.z + rz * signal.reach * 0.5, face, Math.abs(signal.reach) + 0.3, 0.2, 0.2);
            addHead(signal.x + rx * signal.reach + fx * 0.2, py + 5.9, signal.z + rz * signal.reach + fz * 0.2);
          }
        }
      }
      this.createInstancedBatch(SIGNAL_POLE_GEO, SIGNAL_POLE_MAT, signalPoles, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, SIGNAL_POLE_MAT, signalArms, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, SIGNAL_BORDER_MAT, signalBorders, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, SIGNAL_HOUSING_MAT, signalHousings, group, disposableInstanced);
      this.createInstancedBatch(UNIT_BOX, SIGNAL_VISOR_MAT, signalVisors, group, disposableInstanced);
      if (signalLamps.length > 0) {
        this.createInstancedBatch(SIGNAL_LAMP_GEO, SIGNAL_LAMP_MAT, signalLamps, group, disposableInstanced);
        const lamps = disposableInstanced[disposableInstanced.length - 1];
        for (let i = 0; i < signalLamps.length; i++) lamps.setColorAt(i, SIGNAL_DARK[SIGNAL_ORDER[i % 3]]);
        trafficLights.push({ lamps, heads: signalHeads });
        this.lastTrafficLightUpdateSec = -1;
      }

      for (const e of data.streetSignEdges) {
        yield;
        const nx = Math.cos(e.angle);
        const nz = -Math.sin(e.angle);
        let sx = 0;
        let sz = 0;
        let placed = false;
        for (const side of [1, -1]) {
          const cx = e.mx + nx * side * (e.width * 0.5 + 2.05);
          const cz = e.mz + nz * side * (e.width * 0.5 + 2.05);
          if (!isNearAnyRoadEdge(cx, cz, 1.05) && !isPointBlockedBySolid(cx, cz, 0.75)) {
            sx = cx;
            sz = cz;
            placed = true;
            break;
          }
        }
        if (!placed) continue;
        const sy = getAnkaraElevation(sx, sz);
        const pole = new THREE.Mesh(TL_POLE_GEO, POLE_MAT);
        pole.position.set(sx, sy + 2.6, sz);
        const shortLabel = e.name.replace(/\s*\(.*?\)\s*/g, '').slice(0, 16);
        const signTex = this.textures.getDistrictSign(shortLabel);
        const spMat = new THREE.SpriteMaterial({ map: signTex, transparent: true });
        disposableMats.push(spMat);
        const sprite = new THREE.Sprite(spMat);
        sprite.position.set(sx, sy + 6.1, sz);
        sprite.scale.set(6.0, 2.1, 1);
        group.add(pole, sprite);
      }
    }

    freezeStatic(group);
    for (const child of group.children) child.visible = false;
    this.worldRoot.add(group);
    for (let i = 0; i < group.children.length; i++) {
      if (i % 6 === 0) yield true;
      group.children[i].visible = true;
    }
    yield true;
  }

  private pushSlopedRibbon(
    batch: SurfaceBatch,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    halfW: number,
    yOffset: number,
    uvScaleV: number,
    lateralOffset = 0,
    uStart = 0,
    uEnd = 1,
    heightAt: (x: number, z: number) => number = getAnkaraElevation
  ): void {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return;

    const tx = dx / len;
    const tz = dz / len;
    // Right-hand perpendicular R = (-tz, tx) guarantees R x T = +Y (upward front-face!)
    const rx = -tz;
    const rz = tx;

    const segs = Math.max(1, Math.ceil(len / 14));
    let distAcc = 0;
    for (let s = 0; s < segs; s++) {
      const f0 = s / segs;
      const f1 = (s + 1) / segs;
      const p0x = ax + dx * f0 + rx * lateralOffset;
      const p0z = az + dz * f0 + rz * lateralOffset;
      const p1x = ax + dx * f1 + rx * lateralOffset;
      const p1z = az + dz * f1 + rz * lateralOffset;

      const x0L = p0x - rx * halfW;
      const z0L = p0z - rz * halfW;
      const x0R = p0x + rx * halfW;
      const z0R = p0z + rz * halfW;
      const x1R = p1x + rx * halfW;
      const z1R = p1z + rz * halfW;
      const x1L = p1x - rx * halfW;
      const z1L = p1z - rz * halfW;

      // Exact per-corner elevation sampling eliminates side-slope gaps & hillside clipping on Ankara hills!
      const y0L = heightAt(x0L, z0L) + yOffset;
      const y0R = heightAt(x0R, z0R) + yOffset;
      const y1R = heightAt(x1R, z1R) + yOffset;
      const y1L = heightAt(x1L, z1L) + yOffset;

      const segLen = len / segs;
      const v0 = distAcc / uvScaleV;
      const v1 = (distAcc + segLen) / uvScaleV;
      distAcc += segLen;

      batch.addQuad(
        x0L, y0L, z0L, uStart, v0,
        x0R, y0R, z0R, uEnd, v0,
        x1R, y1R, z1R, uEnd, v1,
        x1L, y1L, z1L, uStart, v1
      );
    }
  }

  /**
   * Pushes a terrain-conforming quad strip between exact start (L0, R0) and end (L1, R1) boundary pairs.
   * Used for true mitered degree-2 road bends & cleanly trimmed intersection entries (ZERO square corner spikes!).
   */
  private pushExactStrip(
    batch: SurfaceBatch,
    l0x: number,
    l0z: number,
    r0x: number,
    r0z: number,
    l1x: number,
    l1z: number,
    r1x: number,
    r1z: number,
    yOffset: number,
    uvScaleV: number,
    uStart = 0,
    uEnd = 1,
    heightAt: (x: number, z: number) => number = getAnkaraElevation
  ): void {
    const mid0x = (l0x + r0x) * 0.5;
    const mid0z = (l0z + r0z) * 0.5;
    const mid1x = (l1x + r1x) * 0.5;
    const mid1z = (l1z + r1z) * 0.5;
    const len = Math.hypot(mid1x - mid0x, mid1z - mid0z);
    if (len < 0.12) return;

    const segs = Math.max(1, Math.ceil(len / 14));
    let distAcc = 0;
    for (let s = 0; s < segs; s++) {
      const f0 = s / segs;
      const f1 = (s + 1) / segs;
      const x0L = l0x + (l1x - l0x) * f0;
      const z0L = l0z + (l1z - l0z) * f0;
      const x0R = r0x + (r1x - r0x) * f0;
      const z0R = r0z + (r1z - r0z) * f0;
      const x1R = r0x + (r1x - r0x) * f1;
      const z1R = r0z + (r1z - r0z) * f1;
      const x1L = l0x + (l1x - l0x) * f1;
      const z1L = l0z + (l1z - l0z) * f1;

      const y0L = heightAt(x0L, z0L) + yOffset;
      const y0R = heightAt(x0R, z0R) + yOffset;
      const y1R = heightAt(x1R, z1R) + yOffset;
      const y1L = heightAt(x1L, z1L) + yOffset;

      const segLen = len / segs;
      const v0 = distAcc / uvScaleV;
      const v1 = (distAcc + segLen) / uvScaleV;
      distAcc += segLen;

      batch.addQuad(
        x0L, y0L, z0L, uStart, v0,
        x0R, y0R, z0R, uEnd, v0,
        x1R, y1R, z1R, uEnd, v1,
        x1L, y1L, z1L, uStart, v1
      );
    }
  }

  private *buildBatchedRoadsForChunk(
    group: THREE.Group,
    edges: OsmEdge[],
    highDetail: boolean,
    disposableGeos: THREE.BufferGeometry[]
  ): Generator<undefined, void> {
    if (edges.length === 0) return;

    const sidewalkBatch = new SurfaceBatch();
    const curbBevelBatch = new SurfaceBatch();
    const asphaltBatch = new SurfaceBatch();
    const whiteLineBatch = new SurfaceBatch();

    const seenNodes = new Map<number, { x: number; z: number }>();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.length < 0.5) continue;
      if (!seenNodes.has(e.u)) seenNodes.set(e.u, { x: e.ax, z: e.az });
      if (!seenNodes.has(e.v)) seenNodes.set(e.v, { x: e.bx, z: e.bz });
    }

    // Uniform layer elevations prevent road-vs-intersection seams and mobile Z-fighting
    const Y_SIDEWALK = 0.042;
    const Y_CURB = 0.088;
    const Y_ASPHALT = 0.152;
    const Y_MARKING = 0.192;

    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (i % 5 === 4) yield;
      if (e.length < 0.5) continue;

      const tx = (e.bx - e.ax) / e.length;
      const tz = (e.bz - e.az) / e.length;

      // Layer 1: Continuous mitered travertine sidewalk
      if (highDetail) {
        const sw0 = computeEdgeEndPair(e, true, 2.2);
        const sw1 = computeEdgeEndPair(e, false, 2.2);
        this.pushExactStrip(
          sidewalkBatch,
          sw0.lx, sw0.lz, sw0.rx, sw0.rz,
          sw1.lx, sw1.lz, sw1.rx, sw1.rz,
          Y_SIDEWALK,
          10,
          0,
          (e.width + 4.4) / 10
        );
      }

      // Layer 1.5: Continuous mitered concrete curb bevel
      const cb0 = computeEdgeEndPair(e, true, 0.24);
      const cb1 = computeEdgeEndPair(e, false, 0.24);
      this.pushExactStrip(
        curbBevelBatch,
        cb0.lx, cb0.lz, cb0.rx, cb0.rz,
        cb1.lx, cb1.lz, cb1.rx, cb1.rz,
        Y_CURB,
        14,
        0,
        1
      );

      // Layer 2: Continuous butt-jointed asphalt surface (exact match with intersection polygons!)
      const as0 = computeEdgeEndPair(e, true, 0);
      const as1 = computeEdgeEndPair(e, false, 0);
      this.pushExactStrip(
        asphaltBatch,
        as0.lx, as0.lz, as0.rx, as0.rz,
        as1.lx, as1.lz, as1.rx, as1.rz,
        Y_ASPHALT,
        14,
        0,
        1
      );

      // Layer 3: Crisp, evenly spaced lane markings & clean zebra crosswalks strictly clear of junctions!
      if (highDetail) {
        const rx = -tz;
        const rz = tx;

        // Paint follows the asphalt strip's own facets, so hills never swallow part of a stripe.
        const m0x = (as0.lx + as0.rx) * 0.5;
        const m0z = (as0.lz + as0.rz) * 0.5;
        const m1x = (as1.lx + as1.rx) * 0.5;
        const m1z = (as1.lz + as1.rz) * 0.5;
        const stripLen = Math.max(0.1, Math.hypot(m1x - m0x, m1z - m0z));
        const stripSegs = Math.max(1, Math.ceil(stripLen / 14));
        const facetHeights: number[] = [];
        for (let s = 0; s <= stripSegs; s++) {
          const f = s / stripSegs;
          facetHeights.push(
            getAnkaraElevation(as0.lx + (as1.lx - as0.lx) * f, as0.lz + (as1.lz - as0.lz) * f),
            getAnkaraElevation(as0.rx + (as1.rx - as0.rx) * f, as0.rz + (as1.rz - as0.rz) * f)
          );
        }
        const asphaltHeight = (x: number, z: number): number => {
          const along = Math.max(0, Math.min(stripSegs - 1e-6, (((x - m0x) * tx + (z - m0z) * tz) / stripLen) * stripSegs));
          const s = Math.floor(along);
          const f = along - s;
          const side = Math.max(0, Math.min(1, ((x - e.ax) * rx + (z - e.az) * rz) / e.width + 0.5));
          const left = facetHeights[s * 2] * (1 - f) + facetHeights[s * 2 + 2] * f;
          const right = facetHeights[s * 2 + 1] * (1 - f) + facetHeights[s * 2 + 3] * f;
          return left * (1 - side) + right * side;
        };

        const paintBand = (from: number, to: number, left: number, right: number): void => {
          this.pushExactStrip(
            whiteLineBatch,
            e.ax + tx * from + rx * left, e.az + tz * from + rz * left,
            e.ax + tx * from + rx * right, e.az + tz * from + rz * right,
            e.ax + tx * to + rx * left, e.az + tz * to + rz * left,
            e.ax + tx * to + rx * right, e.az + tz * to + rz * right,
            Y_MARKING, 8, 0, 1, asphaltHeight,
          );
        };
        const { crossU, crossV, lineStart, lineEnd } = getRoadMarkings(e);
        for (const cross of [crossU, crossV]) {
          if (!cross) continue;
          for (let i = 0; i < cross.stripeCount; i++) {
            const left = -cross.stripeLimit + i * cross.pitch;
            paintBand(cross.center - CROSSWALK_HALF_DEPTH, cross.center + CROSSWALK_HALF_DEPTH,
              left, left + CROSSWALK_STRIPE_WIDTH);
          }
          const stop = cross.stopLine;
          if (stop) paintBand(stop.from, stop.to, stop.left, stop.right);
        }
        const usableLen = lineEnd - lineStart;

        const isSegmentClear = (d0: number, d1: number, lat: number, pad: number): boolean => {
          const dm = (d0 + d1) * 0.5;
          return (
            !isPointInsideOtherRoad(e.ax + tx * d0 + rx * lat, e.az + tz * d0 + rz * lat, e, pad) &&
            !isPointInsideOtherRoad(e.ax + tx * dm + rx * lat, e.az + tz * dm + rz * lat, e, pad) &&
            !isPointInsideOtherRoad(e.ax + tx * d1 + rx * lat, e.az + tz * d1 + rz * lat, e, pad)
          );
        };

        // 1. Clean continuous shoulder edge lines ONLY on wide multi-lane boulevards (never fragmented stubs!)
        if (e.clsCode >= 4 && e.width >= 13.0 && usableLen >= 10.0) {
          const edgeLat = e.width * 0.455;
          for (const side of [-1, 1]) {
            const lat = edgeLat * side;
            const samples = Math.max(3, Math.ceil(usableLen / 7.5));
            let allClear = true;
            for (let s = 0; s <= samples; s++) {
              const d = lineStart + (s / samples) * usableLen;
              if (isPointInsideOtherRoad(e.ax + tx * d + rx * lat, e.az + tz * d + rz * lat, e, 0.55)) {
                allClear = false;
                break;
              }
            }
            if (allClear) {
              this.pushSlopedRibbon(
                whiteLineBatch,
                e.ax + tx * lineStart,
                e.az + tz * lineStart,
                e.ax + tx * lineEnd,
                e.az + tz * lineEnd,
                0.11,
                Y_MARKING,
                8,
                lat,
                0,
                1,
                asphaltHeight
              );
            }
          }
        }

        // 2. Evenly distributed, symmetric dashed center/lane lines (ZERO chopped half-dash stubs!)
        const dashLen = e.clsCode >= 2 ? 3.2 : 2.5;
        const gapLen = e.clsCode >= 2 ? 3.4 : 3.2;
        const pitch = dashLen + gapLen;
        if (usableLen >= dashLen + 0.6) {
          const dashCount = Math.floor((usableLen + gapLen) / pitch);
          if (dashCount >= 1) {
            const runLen = dashCount * dashLen + (dashCount - 1) * gapLen;
            const runStart = lineStart + (usableLen - runLen) * 0.5;
            const isMultiLane = e.clsCode >= 4 && e.width >= 13.0;
            const dashOffsets = isMultiLane ? [-e.width * 0.23, e.width * 0.23] : [0];
            const dashHalfW = e.clsCode >= 2 ? 0.135 : 0.11;

            // Wide multi-lane boulevards get a crisp continuous center divider line between opposing flows
            if (isMultiLane && usableLen >= 8.0 && isSegmentClear(lineStart, lineEnd, 0, 0.55)) {
              for (const medLat of [-0.17, 0.17]) {
                this.pushSlopedRibbon(
                  whiteLineBatch,
                  e.ax + tx * lineStart,
                  e.az + tz * lineStart,
                  e.ax + tx * lineEnd,
                  e.az + tz * lineEnd,
                  0.085,
                  Y_MARKING,
                  8,
                  medLat,
                  0,
                  1,
                  asphaltHeight
                );
              }
            }

            for (let o = 0; o < dashOffsets.length; o++) {
              const latOff = dashOffsets[o];
              for (let k = 0; k < dashCount; k++) {
                const d0 = runStart + k * pitch;
                const d1 = d0 + dashLen;
                if (!isSegmentClear(d0, d1, latOff, 0.55)) continue;
                this.pushSlopedRibbon(
                  whiteLineBatch,
                  e.ax + tx * d0,
                  e.az + tz * d0,
                  e.ax + tx * d1,
                  e.az + tz * d1,
                  dashHalfW,
                  Y_MARKING,
                  6,
                  latOff,
                  0,
                  1,
                  asphaltHeight
                );
              }
            }
          }
        }
      }
    }

    const addRoundJoin = (pt: { x: number; z: number }, r: number): void => {
      if (highDetail) sidewalkBatch.addSlopedDisc(pt.x, pt.z, Y_SIDEWALK - 0.02, r + 2.2, 16, 0.1);
      curbBevelBatch.addSlopedDisc(pt.x, pt.z, Y_CURB - 0.02, r + 0.24, 16, 1 / 14);
      asphaltBatch.addSlopedDisc(pt.x, pt.z, Y_ASPHALT - 0.02, r, 16, 1 / 14);
    };

    // Emit smooth filleted intersection polygons (deg >= 3) & flush dead-end caps (deg === 1)
    let nodesDone = 0;
    for (const [nid, pt] of seenNodes) {
      if (++nodesDone % 12 === 0) yield;
      const deg = OSM_NODE_DEGREE[nid] || 1;
      if (deg >= 3) {
        const layout = getJunctionLayout(nid);
        if (layout) {
          if (highDetail) {
            const swRing = buildIntersectionRing(layout, 2.2);
            sidewalkBatch.addSlopedPolygon(pt.x, pt.z, Y_SIDEWALK, swRing, 0.1);
          }
          const cbRing = buildIntersectionRing(layout, 0.24);
          curbBevelBatch.addSlopedPolygon(pt.x, pt.z, Y_CURB, cbRing, 1 / 14);
          const asRing = buildIntersectionRing(layout, 0);
          asphaltBatch.addSlopedPolygon(pt.x, pt.z, Y_ASPHALT, asRing, 1 / 14);
          addRoundJoin(pt, layout.hubR);
        }
      } else if (deg === 1) {
        const adj = OSM_ADJ[nid];
        const incEdge = adj && adj[0] ? OSM_EDGES[adj[0].edgeId] : null;
        const r = incEdge ? incEdge.width * 0.5 : getNodeHubRadius(nid);
        if (highDetail) {
          sidewalkBatch.addSlopedDisc(pt.x, pt.z, Y_SIDEWALK, r + 2.2, 14, 0.1);
        }
        curbBevelBatch.addSlopedDisc(pt.x, pt.z, Y_CURB, r + 0.24, 14, 1 / 14);
        asphaltBatch.addSlopedDisc(pt.x, pt.z, Y_ASPHALT, r, 14, 1 / 14);
      } else {
        // Bends: a round join under the mitred strips closes the wedge on the outer side of the curve.
        const adj = OSM_ADJ[nid];
        const eA = adj?.length === 2 ? OSM_EDGES[adj[0].edgeId] : null;
        const eB = adj?.length === 2 ? OSM_EDGES[adj[1].edgeId] : null;
        if (eA && eB && eA.length > 0.5 && eB.length > 0.5) {
          const sign = (eA.u === nid ? 1 : -1) * (eB.u === nid ? 1 : -1);
          const dot = sign * ((eA.bx - eA.ax) * (eB.bx - eB.ax) + (eA.bz - eA.az) * (eB.bz - eB.az)) / (eA.length * eB.length);
          if (dot > -0.985) addRoundJoin(pt, Math.max(eA.width, eB.width) * 0.5);
        }
      }
    }

    const addBatchMesh = (batch: SurfaceBatch, mat: THREE.Material, order: number) => {
      const geo = batch.toGeometry();
      if (!geo) return;
      disposableGeos.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = order;
      group.add(mesh);
    };

    // Asphalt first: it marks the stencil, and paving, kerbs, lawns and ponds never draw over a marked pixel.
    yield;
    addBatchMesh(asphaltBatch, this.roadJunctionMat, -3);
    yield;
    addBatchMesh(sidewalkBatch, this.roadCurbMat, 1);
    yield;
    addBatchMesh(curbBevelBatch, ROAD_CURB_BEVEL_MAT, 2);
    addBatchMesh(whiteLineBatch, this.roadWhiteLineMat, 3);
  }

  private *buildInstancedBuildingsForChunk(
    group: THREE.Group,
    buildings: WorldBuilding[],
    highDetail: boolean,
    disposableInstanced: THREE.InstancedMesh[]
  ): Generator<undefined, void> {
    if (buildings.length === 0) return;

    const styleCount = this.textures.buildingSets.length;
    const bodyByStyle: THREE.Matrix4[][] = Array.from({ length: styleCount }, () => []);
    const hipRoofByStyle: THREE.Matrix4[][] = Array.from({ length: styleCount }, () => []);
    const boxOutlines: THREE.Matrix4[] = [];
    const hipRoofOutlines: THREE.Matrix4[] = [];
    const ridgeCaps: THREE.Matrix4[] = [];
    const chimneys: THREE.Matrix4[] = [];
    const chimneyCaps: THREE.Matrix4[] = [];
    const parapets: THREE.Matrix4[] = [];

    const dummy = new THREE.Object3D();
    const pushM = (
      arr: THREE.Matrix4[],
      px: number,
      py: number,
      pz: number,
      ry: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      arr.push(dummy.matrix.clone());
    };

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (i % 25 === 24) yield;
      const cosR = Math.cos(b.rot);
      const sinR = Math.sin(b.rot);
      const hw = b.w * 0.5;
      const hd = b.d * 0.5;
      const cElev = getAnkaraElevation(b.x, b.z);
      let minElev = cElev;
      let maxElev = cElev;
      if (highDetail) {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cx = b.x + sx * hw * cosR - sz * hd * sinR;
            const cz = b.z + sx * hw * sinR + sz * hd * cosR;
            const e = getAnkaraElevation(cx, cz);
            if (e < minElev) minElev = e;
            if (e > maxElev) maxElev = e;
          }
        }
      }

      const styleSlot = b.styleIdx % styleCount;
      const h = b.h;
      const baseBottom = minElev - 1.8;
      const roofTop = maxElev + h;
      const totalH = Math.max(4.5, roofTop - baseBottom);
      const midY = (baseBottom + roofTop) * 0.5;

      pushM(bodyByStyle[styleSlot], b.x, midY, b.z, -b.rot, b.w, totalH, b.d);

      if (highDetail) {
        pushM(boxOutlines, b.x, midY, b.z, -b.rot, b.w + 0.32, totalH + 0.22, b.d + 0.32);

        const zoneIdx = Math.floor(styleSlot / 4); // 0=Kızılay, 1=Ulus, 2=Çankaya, 3=Dikmen, 4=OSTİM, 5=Esenboğa
        const localStyle = styleSlot % 4;
        const roofHash = Math.abs(Math.round(b.x * 7 + b.z * 11 + b.styleIdx));
        const isModernTower = h >= 19.0 || (localStyle === 3 && (zoneIdx === 0 || zoneIdx === 2 || zoneIdx === 5));
        // District-authentic roof silhouettes:
        // Modern High-Rise Towers / Residences: sleek stepped architectural crowns (never red tile pitched roofs!)
        // Ulus (1): predominantly traditional hipped red-tile roofs; Dikmen (3): colorful mixed hipped + çekme kat;
        // OSTİM (4): low-pitch steel warehouse roofs + vented flat roofs; Kızılay (0) / Çankaya (2) / Esenboğa (5): modern parapets + terraces!
        const usePitchedRoof = isModernTower
          ? false
          : zoneIdx === 1
          ? roofHash % 5 !== 0
          : zoneIdx === 3
          ? roofHash % 3 !== 0
          : zoneIdx === 4
          ? roofHash % 2 === 0
          : zoneIdx === 2
          ? roofHash % 4 === 0
          : zoneIdx === 0
          ? roofHash % 5 === 0
          : false;
        const useSteppedAttic = !usePitchedRoof && !isModernTower && (zoneIdx === 2 || zoneIdx === 3 || zoneIdx === 0) && roofHash % 2 === 0;

        if (usePitchedRoof) {
          // Classic hipped roof ("kırma çatı") — lower pitch on OSTİM industrial halls, steeper on historic Ulus!
          const swapRidgeAxis = b.d > b.w * 1.05;
          const roofRot = swapRidgeAxis ? -b.rot + Math.PI * 0.5 : -b.rot;
          const longSpan = swapRidgeAxis ? b.d : b.w;
          const shortSpan = swapRidgeAxis ? b.w : b.d;
          const pitchFactor = zoneIdx === 4 ? 0.16 : zoneIdx === 1 ? 0.31 : 0.26;
          const roofH = Math.min(2.95, Math.max(1.1, shortSpan * pitchFactor));
          const roofW = longSpan + 0.52;
          const roofD = shortSpan + 0.52;
          const roofY = roofTop + roofH * 0.5 - 0.06;
          pushM(hipRoofByStyle[styleSlot], b.x, roofY, b.z, roofRot, roofW, roofH, roofD);
          pushM(hipRoofOutlines, b.x, roofY, b.z, roofRot, roofW, roofH, roofD);

          // Crisp ridge cap beam running neatly along the roof crest
          pushM(ridgeCaps, b.x, roofTop + roofH - 0.02, b.z, roofRot, roofW * 0.49, 0.22, 0.28);

          // Grounded brick chimney on residential/historic roofs (skipped on industrial steel sheds)
          if (zoneIdx !== 4) {
            const chimOx = b.w * 0.16;
            const chimOz = -b.d * 0.12;
            const cx = b.x + chimOx * cosR - chimOz * sinR;
            const cz = b.z + chimOx * sinR + chimOz * cosR;
            const chimH = roofH * 0.72 + 0.85;
            const chimCenterY = roofTop + chimH * 0.5;
            pushM(chimneys, cx, chimCenterY, cz, -b.rot, 0.92, chimH, 0.92);
            pushM(chimneyCaps, cx, roofTop + chimH + 0.08, cz, -b.rot, 1.08, 0.18, 1.08);
          }
        } else {
          // Flat travertine / modern parapet apartment, commercial office, or industrial warehouse roof
          const rimT = 0.44;
          const rimH = zoneIdx === 0 || zoneIdx === 5 ? 0.62 : 0.46;
          const rimY = roofTop + rimH * 0.5 - 0.04;
          const halfW = b.w * 0.5 - rimT * 0.5 + 0.08;
          const halfD = b.d * 0.5 - rimT * 0.5 + 0.08;

          for (const sz of [-halfD, halfD]) {
            const wx = b.x - sz * sinR;
            const wz = b.z + sz * cosR;
            pushM(parapets, wx, rimY, wz, -b.rot, b.w + 0.22, rimH, rimT);
          }
          for (const sx of [-halfW, halfW]) {
            const wx = b.x + sx * cosR;
            const wz = b.z + sx * sinR;
            pushM(parapets, wx, rimY, wz, -b.rot, rimT, rimH, Math.max(0.5, b.d - rimT * 1.6));
          }

          if (isModernTower && b.w >= 6.8 && b.d >= 6.2) {
            // Modern high-rise residence / office tower stepped crown & mechanical skybox (ZERO extra draw calls!)
            const crownW = b.w * 0.7;
            const crownD = b.d * 0.7;
            const crownH = 2.15;
            const crownY = roofTop + crownH * 0.5 - 0.04;
            pushM(bodyByStyle[styleSlot], b.x, crownY, b.z, -b.rot, crownW, crownH, crownD);
            pushM(boxOutlines, b.x, crownY, b.z, -b.rot, crownW + 0.24, crownH + 0.16, crownD + 0.24);
            const mechW = crownW * 0.48;
            const mechD = crownD * 0.48;
            const mechH = 1.25;
            pushM(parapets, b.x, roofTop + crownH + mechH * 0.5 - 0.05, b.z, -b.rot, mechW, mechH, mechD);
          } else if (useSteppedAttic && b.w >= 7 && b.d >= 6.5) {
            // Stepped nostalgic Ankara attic terrace ("çekme kat")
            const attW = b.w * 0.64;
            const attD = b.d * 0.64;
            const attH = 1.65;
            const attY = roofTop + attH * 0.5 - 0.05;
            pushM(parapets, b.x, attY, b.z, -b.rot, attW, attH, attD);
            pushM(boxOutlines, b.x, attY, b.z, -b.rot, attW + 0.22, attH + 0.16, attD + 0.22);
            const swapAtt = attD > attW * 1.05;
            const attRot = swapAtt ? -b.rot + Math.PI * 0.5 : -b.rot;
            const capH = 1.15;
            const capY = roofTop + attH + capH * 0.5 - 0.1;
            pushM(
              hipRoofByStyle[styleSlot],
              b.x,
              capY,
              b.z,
              attRot,
              (swapAtt ? attD : attW) + 0.45,
              capH,
              (swapAtt ? attW : attD) + 0.45
            );
            pushM(
              hipRoofOutlines,
              b.x,
              capY,
              b.z,
              attRot,
              (swapAtt ? attD : attW) + 0.45,
              capH,
              (swapAtt ? attW : attD) + 0.45
            );
          } else if (b.w >= 6.5 && b.d >= 6) {
            // Classic stairwell penthouse / industrial roof exhaust box + grounded chimney
            const pentW = Math.min(3.3, b.w * 0.31);
            const pentD = Math.min(3.1, b.d * 0.31);
            const pentH = zoneIdx === 0 ? 1.8 : 1.35;
            const pentOx = b.w * 0.18;
            const pentOz = b.d * 0.16;
            const px = b.x + pentOx * cosR - pentOz * sinR;
            const pz = b.z + pentOx * sinR + pentOz * cosR;
            pushM(parapets, px, roofTop + pentH * 0.5 - 0.04, pz, -b.rot, pentW, pentH, pentD);
            pushM(boxOutlines, px, roofTop + pentH * 0.5 - 0.04, pz, -b.rot, pentW + 0.2, pentH + 0.14, pentD + 0.2);

            const chimOx = -b.w * 0.22;
            const chimOz = -b.d * 0.18;
            const cx = b.x + chimOx * cosR - chimOz * sinR;
            const cz = b.z + chimOx * sinR + chimOz * cosR;
            pushM(chimneys, cx, roofTop + 0.62, cz, -b.rot, 0.88, 1.3, 0.88);
            pushM(chimneyCaps, cx, roofTop + 1.32, cz, -b.rot, 1.04, 0.16, 1.04);
          }
        }
      }
    }

    for (let s = 0; s < styleCount; s++) {
      if (s % 6 === 0) yield;
      const set = this.textures.buildingSets[s];
      this.createInstancedBatch(
        BUILDING_BOX,
        [set.wall, set.roof],
        bodyByStyle[s],
        group,
        disposableInstanced
      );
      this.createInstancedBatch(UNIT_HIP_ROOF, set.pitchedRoof, hipRoofByStyle[s], group, disposableInstanced);
    }
    yield;
    this.createInstancedBatch(UNIT_BOX, OUTLINE_MAT, boxOutlines, group, disposableInstanced);
    this.createInstancedBatch(UNIT_HIP_ROOF_OUTLINE, OUTLINE_MAT, hipRoofOutlines, group, disposableInstanced);
    this.createInstancedBatch(UNIT_BOX, RIDGE_CAP_MAT, ridgeCaps, group, disposableInstanced);
    this.createInstancedBatch(UNIT_BOX, CHIMNEY_MAT, chimneys, group, disposableInstanced);
    this.createInstancedBatch(UNIT_BOX, CHIMNEY_CAP_MAT, chimneyCaps, group, disposableInstanced);
    this.createInstancedBatch(UNIT_BOX, PARAPET_CAP_MAT, parapets, group, disposableInstanced);
  }

  // ==================== DYNAMIC 20 LANDMARK STREAMING ====================
  private updateStreamedLandmarks(playerX: number, playerZ: number, allAtOnce = false): void {
    if (Math.hypot(playerX - this.lastLandmarkCheckX, playerZ - this.lastLandmarkCheckZ) < 60) return;
    this.lastLandmarkCheckX = playerX;
    this.lastLandmarkCheckZ = playerZ;

    const LOAD_DIST = 560;
    const UNLOAD_DIST = 760;

    for (let i = 0; i < ANKARA_LANDMARKS.length; i++) {
      const lm = ANKARA_LANDMARKS[i];
      const dist = Math.hypot(lm.x - playerX, lm.z - playerZ);
      const existing = this.loadedLandmarks.get(lm.id);
      if (!existing && dist < LOAD_DIST) {
        const baseY = getAnkaraElevation(lm.x, lm.z);
        const handle = buildLandmarkModel(lm, baseY, this.textures);
        const { ferrisWheel, radarDish, flags = [] } = handle.animatedParts ?? {};
        const moving = [ferrisWheel, radarDish, ...flags].filter((part): part is THREE.Object3D => Boolean(part));
        mergeStaticMeshes(handle.group, new Set(moving));
        freezeStatic(handle.group, moving);
        this.scene.add(handle.group);
        this.loadedLandmarks.set(lm.id, handle);
        if (!allAtOnce) {
          this.lastLandmarkCheckX = 99999; // one model per frame; look for the next one straight away
          return;
        }
      } else if (existing && dist > UNLOAD_DIST) {
        this.scene.remove(existing.group);
        existing.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry && obj.geometry !== UNIT_BOX) {
            obj.geometry.dispose();
          }
        });
        this.loadedLandmarks.delete(lm.id);
      }
    }
  }

  // ==================== IN-WORLD ROAD ROUTE LINE DISABLED (MINIMAP + ROOF ARROW ONLY) ====================
  private syncNavigationRoute(_route: NavRoutePoint[], _color: string): void {
    if (this.routeGroup.children.length === 0) return;
    this.lastRouteSig = '';
    while (this.routeGroup.children.length > 0) {
      const child = this.routeGroup.children[0] as THREE.Mesh;
      this.routeGroup.remove(child);
      if (child.geometry && child.geometry !== UNIT_BOX) {
        child.geometry.dispose();
      }
      if (child.material && child.material instanceof THREE.Material) {
        child.material.dispose();
      }
    }
  }

  private ensurePlayerMesh(
    vehicle: VehicleDef,
    career: CareerMode,
    customization?: VehicleCustomizationState,
    customPlate?: { text: string; accentHex: string }
  ): void {
    const custKey = customization
      ? `${customization.equippedRim}|${customization.equippedWrap}|${customization.equippedPlate}|${customization.equippedRoofSign}|${customization.equippedAccessory}`
      : 'default';
    const plateKey = customPlate ? `${customPlate.text}|${customPlate.accentHex}` : vehicle.plate;
    const key = `${vehicle.id}|${career}|${custKey}|${plateKey}`;
    if (this.playerVehicleKey === key && this.playerCarMesh) return;
    if (this.playerCarMesh) {
      this.playerGroup.remove(this.playerCarMesh);
      disposeVehicleMesh(this.playerCarMesh);
    }
    this.playerCarMesh = createOutlinedVehicleMesh(
      vehicle.color,
      vehicle.accentColor,
      vehicle.style,
      career === 'taxi',
      this.textures,
      false,
      customization,
      career === 'tag',
      customPlate
    );
    // Attach lightweight non-graphic engine steam puffs (visible only at >= 65% damage)
    const steamGroup = new THREE.Group();
    steamGroup.name = 'damageSteamGroup';
    steamGroup.visible = false;
    const puffGeo = new THREE.SphereGeometry(0.24, 6, 5);
    const puffMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(puffGeo, puffMat);
      p.position.set((i - 1) * 0.22, 1.15 + i * 0.28, 1.55);
      steamGroup.add(p);
    }
    this.playerCarMesh.add(steamGroup);
    this.playerGroup.add(this.playerCarMesh);
    this.playerVehicleKey = key;

    // Cache player body paint materials once per vehicle rebuild for zero-overhead dirt tinting!
    this.playerPaintTargets = [];
    const baseHexRef = new THREE.Color(vehicle.color).getHex();
    const seenMats = new Set<THREE.Material>();
    this.playerCarMesh.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material;
      if (!(mat instanceof THREE.MeshLambertMaterial) || seenMats.has(mat)) return;
      if (mat.color.getHex() === baseHexRef || (!mat.map && mat.color.getHSL({ h: 0, s: 0, l: 0 }).l > 0.36)) {
        // Clone shared paint material once on the player mesh so NPC vehicles are never tinted!
        const cloned = mat.clone();
        obj.material = cloned;
        seenMats.add(cloned);
        this.playerPaintTargets.push({ mat: cloned, baseHex: cloned.color.getHex() });
      }
    });
    this.lastAppliedCleanliness = -1;
    this.selectionRingMat.color.set(career === 'taxi' ? '#f4b41a' : '#24c96b');
    this.vehicleHeadingArrowMat.color.set(career === 'taxi' ? '#facc15' : '#22c55e');
  }

  private syncDebugCollisionOverlay(px: number, pz: number): void {
    if (!this.debugCollisionGroup) {
      this.debugCollisionGroup = new THREE.Group();
      this.scene.add(this.debugCollisionGroup);
    }
    this.debugCollisionGroup.visible = true;
    while (this.debugCollisionGroup.children.length > 0) {
      const ch = this.debugCollisionGroup.children[0] as THREE.Mesh;
      this.debugCollisionGroup.remove(ch);
      ch.geometry?.dispose?.();
    }
    const bMat = new THREE.MeshBasicMaterial({ color: '#ff2d55', wireframe: true });
    const lMat = new THREE.MeshBasicMaterial({ color: '#00e5ff', wireframe: true });
    const rMat = new THREE.MeshBasicMaterial({ color: '#39ff14', wireframe: true });

    for (const b of getBuildingsNear(px, pz)) {
      if (Math.hypot(b.x - px, b.z - pz) > 85) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3.2, b.d), bMat);
      m.position.set(b.x, getAnkaraElevation(b.x, b.z) + 1.8, b.z);
      m.rotation.y = b.rot;
      this.debugCollisionGroup.add(m);
    }
    for (const c of getLandmarkCollidersNear(px, pz, 85)) {
      const geo =
        c.shape === 'circle'
          ? new THREE.CylinderGeometry(c.radius, c.radius, 3.6, 12)
          : new THREE.BoxGeometry((c.hw ?? c.radius) * 2, 3.6, (c.hd ?? c.radius) * 2);
      const m = new THREE.Mesh(geo, lMat);
      m.position.set(c.x, getAnkaraElevation(c.x, c.z) + 2.0, c.z);
      this.debugCollisionGroup.add(m);
    }
    for (const e of getEdgesInBounds(px - 80, px + 80, pz - 80, pz + 80)) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(e.width - 1.8, 0.25, e.length), rMat);
      m.position.set(e.mx, getAnkaraElevation(e.mx, e.mz) + 0.45, e.mz);
      m.rotation.y = e.angle;
      this.debugCollisionGroup.add(m);
    }
  }

  private updateLighting(timeMinutes: number, weather: WeatherMood): void {
    // Skip redundant lighting & material iterations when time/weather haven't meaningfully changed (saves mobile CPU!)
    if (
      this.lastLightingWeather === weather &&
      Math.abs(timeMinutes - this.lastLightingMinutes) < 0.65
    ) {
      return;
    }
    this.lastLightingMinutes = timeMinutes;
    this.lastLightingWeather = weather;

    const hour = (timeMinutes % 1440) / 60;
    let nightFactor = 0;
    let bgHex = '#232a3c';
    let sunHex = '#fff2d2';
    let ambHex = '#c8d6ee';
    let sunIntensity = 1.25;
    let ambIntensity = 0.9;

    if (hour < 5.5) {
      // Crisp early-morning Ankara dawn: warm glowing windows & streetlamps while roads & facades stay clearly readable!
      nightFactor = 0.56;
      bgHex = '#3b4a66';
      sunHex = '#ffdcb0';
      ambHex = '#bdd0eb';
      sunIntensity = 1.24;
      ambIntensity = 1.12;
    } else if (hour < 8.0) {
      const t = (hour - 5.5) / 2.5;
      nightFactor = 0.56 * (1 - t);
      bgHex = t < 0.5 ? '#5f7aa3' : '#79a6d3';
      sunHex = '#ffe4b8';
      ambHex = '#d1dff0';
      sunIntensity = 1.28 + t * 0.32;
      ambIntensity = 1.12 + t * 0.12;
    } else if (hour < 16.5) {
      nightFactor = 0.04;
      bgHex = '#7fb6e6';
      sunHex = '#fff4d6';
      ambHex = '#e2eefb';
      sunIntensity = 1.56;
      ambIntensity = 1.22;
    } else if (hour < 19.5) {
      // Rich golden-amber Ankara sunset transitioning into warm twilight
      const t = (hour - 16.5) / 3.0;
      nightFactor = t * 0.62;
      bgHex = t < 0.45 ? '#d08a68' : t < 0.78 ? '#8a5f88' : '#3b4778';
      sunHex = t < 0.6 ? '#ff9f58' : '#ffb878';
      ambHex = t < 0.55 ? '#e0b8ab' : '#b8b2cf';
      sunIntensity = 1.44 - t * 0.38;
      ambIntensity = 1.14 - t * 0.08;
    } else {
      // Crisp readable Ankara night with warm lit windows & vivid headlight pools
      nightFactor = 0.72;
      bgHex = '#27355c';
      sunHex = '#cdd6ee';
      ambHex = '#b3bedd';
      sunIntensity = 1.05;
      ambIntensity = 1.02;
    }

    if (weather === 'ayaz') {
      sunIntensity *= 0.94;
      ambHex = '#cde4fc';
    } else if (weather === 'cloudy') {
      sunIntensity *= 0.78;
      ambIntensity *= 1.02;
      ambHex = '#c2cedb';
      bgHex = hour >= 8 && hour < 17 ? '#97adc4' : '#3b4a68';
    } else if (weather === 'fog') {
      sunIntensity *= 0.72;
      ambIntensity *= 1.06;
      ambHex = '#cfdce8';
      bgHex = hour >= 7.5 && hour < 17.5 ? '#9eb0c2' : '#4a5a6e';
    } else if (weather === 'snow_light') {
      sunIntensity *= 0.86;
      ambIntensity *= 1.08;
      ambHex = '#d9eafc';
      bgHex = hour >= 7.5 && hour < 17.5 ? '#9eb7d1' : '#3f526e';
    } else if (weather === 'snow_heavy') {
      sunIntensity *= 0.76;
      ambIntensity *= 1.12;
      ambHex = '#dcebfa';
      bgHex = hour >= 7.5 && hour < 17.5 ? '#b6c9dc' : '#4d627d';
      nightFactor = Math.max(nightFactor, 0.28);
    } else if (weather === 'rain') {
      sunIntensity *= 0.8;
      ambIntensity *= 0.94;
      ambHex = hour >= 7 && hour < 18 ? '#bdd2e8' : '#b4bfd8';
      bgHex = hour >= 7 && hour < 18 ? '#6f8dab' : '#2c3d5e';
      nightFactor = Math.max(nightFactor, 0.34);
    }

    this.tmpBgColor.set(bgHex);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.tmpBgColor);
    } else {
      this.scene.background = this.tmpBgColor.clone();
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.tmpBgColor);
      const perfScale = this.qualityTier === 'low' ? 0.84 : this.qualityTier === 'medium' ? 0.93 : 1.0;
      const fogNear =
        weather === 'fog'
          ? 76
          : weather === 'snow_heavy'
          ? 105
          : weather === 'snow_light'
          ? 135
          : weather === 'rain'
          ? 145
          : weather === 'cloudy'
          ? 162
          : weather === 'ayaz'
          ? 145
          : 190;
      const fogFar =
        weather === 'fog'
          ? 245
          : weather === 'snow_heavy'
          ? 295
          : weather === 'snow_light'
          ? 345
          : weather === 'rain'
          ? 365
          : weather === 'cloudy'
          ? 410
          : weather === 'ayaz'
          ? 360
          : 465;
      this.scene.fog.near = fogNear * perfScale;
      this.scene.fog.far = fogFar * perfScale;
    }
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunIntensity;
    this.ambientLight.color.set(ambHex);
    this.ambientLight.intensity = ambIntensity;

    this.roadWeather.setLight(this.tmpBgColor, nightFactor);
    this.textures.setNightFactor(nightFactor);
    LAMP_BULB_MAT.emissiveIntensity = Math.max(0.18, nightFactor * 1.4);
    const stationGlow = Math.max(0.32, 0.36 + nightFactor * 0.95);
    for (let i = 0; i < this.serviceNightGlowMats.length; i++) {
      this.serviceNightGlowMats[i].emissiveIntensity = stationGlow;
    }
    const poolOpacity = Math.max(0.05, Math.min(0.38, 0.04 + nightFactor * 0.45));
    for (let i = 0; i < this.serviceGroundLightMats.length; i++) {
      this.serviceGroundLightMats[i].opacity = poolOpacity;
    }
    const beamOpacity = Math.max(0.08, Math.min(0.75, nightFactor * 0.82));
    if (this.playerCarMesh) {
      let b = this.playerCarMesh.userData.headlightBeam as THREE.Mesh | null | undefined;
      if (b === undefined) {
        b = (this.playerCarMesh.getObjectByName('headlightBeam') as THREE.Mesh | undefined) ?? null;
        this.playerCarMesh.userData.headlightBeam = b;
      }
      if (b && b.material instanceof THREE.MeshBasicMaterial) b.material.opacity = beamOpacity;
    }
    for (const mesh of this.trafficMeshes.values()) {
      let b = mesh.userData.headlightBeam as THREE.Mesh | null | undefined;
      if (b === undefined) {
        b = (mesh.getObjectByName('headlightBeam') as THREE.Mesh | undefined) ?? null;
        mesh.userData.headlightBeam = b;
      }
      if (b && b.material instanceof THREE.MeshBasicMaterial) b.material.opacity = beamOpacity * 0.75;
    }
  }

  /** One merged model per colour and body style; every car on the road is a cheap copy of its template. */
  private getTrafficVehicle(color: string, accent: string, style: 'sedan' | 'hatchback' | 'suv' | 'minibus' | 'van', isTaxi: boolean, isPolice: boolean, isTag: boolean): THREE.Group {
    const key = `${color}|${accent}|${style}|${isTaxi}|${isPolice}|${isTag}`;
    let template = this.trafficTemplates.get(key);
    if (!template) {
      template = createOutlinedVehicleMesh(color, accent, style, isTaxi, this.textures, isPolice, undefined, isTag);
      const named = ['headlightBeam', 'policeBlueBeacon', 'policeRedBeacon'].map((name) => template!.getObjectByName(name));
      bakePaintedParts(template, new Set(named.filter((part): part is THREE.Object3D => Boolean(part))));
      this.trafficTemplates.set(key, template);
    }
    return template.clone();
  }

  private syncTraffic(cars: TrafficCarRenderState[], elapsedSec: number): void {
    const activeIds = this.tmpTrafficIds;
    activeIds.clear();
    const flashOn = Math.floor(elapsedSec * 7.5) % 2 === 0;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      activeIds.add(car.id);
      let mesh = this.trafficMeshes.get(car.id);
      if (!mesh) {
        const isFriendlyTag = Boolean(car.familiarLabel && !car.isTaxi && !car.isPolice);
        const npcStyle: 'sedan' | 'hatchback' | 'suv' | 'minibus' | 'van' =
          car.isPolice || isFriendlyTag || car.familiarLabel
            ? 'sedan'
            : car.bodyStyle ?? (car.id % 5 === 0 ? 'suv' : car.id % 5 === 1 ? 'hatchback' : 'sedan');
        mesh = this.getTrafficVehicle(
          car.color, car.isPolice ? '#1652b5' : isFriendlyTag ? '#22c55e' : '#e6ebf2', npcStyle, car.isTaxi, Boolean(car.isPolice), isFriendlyTag,
        );
        mesh.userData.headlightBeam = (mesh.getObjectByName('headlightBeam') as THREE.Mesh | undefined) ?? null;
        if (car.isPolice) {
          mesh.userData.policeBlue = (mesh.getObjectByName('policeBlueBeacon') as THREE.Mesh | undefined) ?? null;
          mesh.userData.policeRed = (mesh.getObjectByName('policeRedBeacon') as THREE.Mesh | undefined) ?? null;
        }
        if (car.familiarLabel) {
          const nameplate = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.textures.getDriverNameplate(car.familiarLabel),
              transparent: true,
              depthTest: false,
            })
          );
          nameplate.scale.set(2.8, 1.05, 1);
          nameplate.position.set(0, 3.25, 0);
          nameplate.renderOrder = 13;
          mesh.userData.nameplate = nameplate;
          mesh.add(nameplate);
        }
        this.scene.add(mesh);
        this.trafficMeshes.set(car.id, mesh);
      }
      if (car.isPolice) {
        const b = mesh.userData.policeBlue as THREE.Mesh | null | undefined;
        const r = mesh.userData.policeRed as THREE.Mesh | null | undefined;
        if (b && b.material instanceof THREE.MeshBasicMaterial) {
          b.material.color.copy(flashOn ? POLICE_BLUE_ON : POLICE_BLUE_OFF);
        }
        if (r && r.material instanceof THREE.MeshBasicMaterial) {
          r.material.color.copy(flashOn ? POLICE_RED_OFF : POLICE_RED_ON);
        }
      }
      const y = getAnkaraElevation(car.x, car.z) + 0.14;
      mesh.position.set(car.x, y, car.z);
      mesh.rotation.y = car.angle;
    }
    for (const [id, mesh] of this.trafficMeshes) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.trafficMeshes.delete(id);
        (mesh.userData.nameplate as THREE.Sprite | undefined)?.material.dispose();
      }
    }
  }

  private syncPedestrians(peds: PedestrianRenderState[]): void {
    if (peds.length === 0 && this.pedMeshes.size === 0) return;
    const active = this.tmpPedestrianIds;
    active.clear();
    for (const p of peds) {
      active.add(p.id);
      let mesh = this.pedMeshes.get(p.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.32, 0.7, 4, 8),
          new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.8 })
        );
        this.scene.add(mesh);
        this.pedMeshes.set(p.id, mesh);
      }
      const y = getAnkaraElevation(p.x, p.z);
      mesh.position.set(p.x, y + 0.95 + Math.abs(Math.sin(p.phase)) * 0.14, p.z);
    }
    for (const [id, mesh] of this.pedMeshes) {
      if (!active.has(id)) {
        this.scene.remove(mesh);
        this.pedMeshes.delete(id);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    }
  }

  private syncWaitingPassengers(passengers: WaitingPassenger[], elapsedSec: number): void {
    const active = this.tmpPassengerUids;
    active.clear();
    for (let i = 0; i < passengers.length; i++) {
      const wp = passengers[i];
      active.add(wp.uid);
      let vis = this.passengerVisuals.get(wp.uid);
      if (!vis) {
        const group = new THREE.Group();
        const isTourist = Boolean(wp.archetype.isTourist);
        const isVip = Boolean(wp.archetype.isVip);

        const ring = new THREE.Mesh(
          PASSENGER_RING_GEO,
          isTourist || isVip ? PASSENGER_RING_GOLD_MAT : PASSENGER_RING_PINK_MAT
        );
        ring.position.y = 0.36;
        group.add(ring);

        const isThobe = wp.archetype.portrait.hat === 'ghutra';
        const hatColor = wp.archetype.portrait.hat === 'hardhat' ? '#f7c825' : '#52493f';
        const frames = this.textures.getPassengerSpriteFrames(
          wp.archetype.spriteColor,
          Boolean(wp.archetype.portrait.hat && wp.archetype.portrait.hat !== 'none'),
          hatColor,
          wp.archetype.portrait.gender,
          wp.archetype.portrait.hairColor,
          isThobe
        );
        // ~30% larger expressive comic-book caricature street passengers!
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: frames[0], transparent: true }));
        sprite.scale.set(3.85, 4.75, 1);
        sprite.position.y = 2.65;
        group.add(sprite);

        const bubble = new THREE.Sprite(this.taxiBubbleMat);
        bubble.scale.set(3.8, 1.6, 1);
        bubble.position.set(0.4, 5.45, 0);
        group.add(bubble);

        let badge: THREE.Sprite | undefined;
        if (isTourist || isVip) {
          badge = new THREE.Sprite(isTourist ? this.touristBadgeMat : this.vipBadgeMat);
          badge.scale.set(4.5, 1.6, 1);
          badge.position.set(0, 6.85, 0);
          group.add(badge);
        }

        this.scene.add(group);
        vis = { group, sprite, frames, bubble, ring, badge };
        this.passengerVisuals.set(wp.uid, vis);
      }

      const y = getAnkaraElevation(wp.x, wp.z);
      vis.group.position.set(wp.x, y, wp.z);
      const frameIdx = Math.floor(elapsedSec * 3.2 + wp.wavePhase) % 2;
      if (vis.sprite.material.map !== vis.frames[frameIdx]) {
        vis.sprite.material.map = vis.frames[frameIdx];
        vis.sprite.material.needsUpdate = true;
      }
      const bob = Math.sin(elapsedSec * 4.5 + wp.wavePhase);
      vis.sprite.position.y = 2.6 + Math.abs(bob) * 0.26;
      vis.bubble.position.y = 5.45 + bob * 0.16;
      const pulse = 1 + Math.sin(elapsedSec * 5 + wp.wavePhase) * 0.1;
      vis.ring.scale.set(pulse, pulse, 1);
    }

    for (const [uid, vis] of this.passengerVisuals) {
      if (!active.has(uid)) {
        this.scene.remove(vis.group);
        // Only dispose per-passenger sprite material; ring geometry & bubble/badge materials are shared!
        vis.sprite.material.dispose();
        this.passengerVisuals.delete(uid);
      }
    }
  }

  private computeNextRouteGuidePoint(input: WorldRenderInput): { x: number; z: number } | null {
    const route = input.activeRoute;
    if (route.length >= 2) {
      // Find closest projection along the upcoming segments of the active GPS polyline
      const scanLimit = Math.min(route.length - 1, 10);
      let bestSeg = 0;
      let bestT = 0;
      let bestD2 = Infinity;
      let bestX = route[0].x;
      let bestZ = route[0].z;

      for (let i = 0; i < scanLimit; i++) {
        const a = route[i];
        const b = route[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len2 = dx * dx + dz * dz;
        const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((input.playerX - a.x) * dx + (input.playerZ - a.z) * dz) / len2)) : 0;
        const cx = a.x + dx * t;
        const cz = a.z + dz * t;
        const d2 = (input.playerX - cx) ** 2 + (input.playerZ - cz) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestSeg = i;
          bestT = t;
          bestX = cx;
          bestZ = cz;
        }
      }

      // March forward ~20 world units along the GPS polyline so the roof arrow clearly previews where to drive/turn next!
      let remaining = 20;
      let curX = bestX;
      let curZ = bestZ;
      for (let i = bestSeg; i < route.length - 1; i++) {
        const nextPt = route[i + 1];
        const segDx = nextPt.x - curX;
        const segDz = nextPt.z - curZ;
        const segLen = Math.hypot(segDx, segDz);
        if (segLen >= remaining && segLen > 1e-4) {
          const frac = remaining / segLen;
          return { x: curX + segDx * frac, z: curZ + segDz * frac };
        }
        remaining -= segLen;
        curX = nextPt.x;
        curZ = nextPt.z;
        void bestT;
      }
      const last = route[route.length - 1];
      return { x: last.x, z: last.z };
    }

    if (input.safeZone) {
      return { x: input.safeZone.x, z: input.safeZone.z };
    }
    if (input.destination) {
      return { x: input.destination.x, z: input.destination.z };
    }
    return null;
  }

  /**
   * Smoothly whitens shared rooftops, sidewalks, trees, parks & ground tiles during snowfall
   * and animates lightweight GPU 3D snow/rain particles scaled by graphics quality (1 draw call max!).
   */
  private applySnowAccumulation(level: number): void {
    const s = Math.max(0, Math.min(1, level));
    if (Math.abs(s - this.lastAppliedSnow) < 0.014) return;
    this.lastAppliedSnow = s;

    // 1. Building flat & pitched roofs (shared material sets!)
    this.textures.setSnowFactor(s);
    PARAPET_CAP_MAT.color.copy(PARAPET_CAP_BASE_COLOR).lerp(SNOW_TINT_COLOR, s * 0.88);
    RIDGE_CAP_MAT.color.copy(RIDGE_CAP_BASE_COLOR).lerp(SNOW_TINT_COLOR, s * 0.82);
    ROAD_CURB_BEVEL_MAT.color.copy(CURB_BEVEL_BASE_COLOR).lerp(SNOW_TINT_COLOR, s * 0.85);

    // 2. Sidewalks, urban ground & park lawns (keep road asphalt dark & crisp for safe driving!)
    this.roadCurbMat.emissive.setRGB(0.84 * s, 0.91 * s, 1.0 * s);
    this.roadCurbMat.emissiveIntensity = s * 0.56;
    this.terrainMat.color.setRGB(1, 1, 1).lerp(SNOW_GROUND_COLOR, s * 0.42);
    this.terrainMat.emissive.setRGB(0.82 * s, 0.9 * s, 0.98 * s);
    this.terrainMat.emissiveIntensity = s * 0.5;
    this.parkMat.emissive.setRGB(0.84 * s, 0.92 * s, 1.0 * s);
    this.parkMat.emissiveIntensity = s * 0.62;

    // 3. Trees & cypress foliage gradually frost over with winter snow
    for (let i = 0; i < TREE_CROWN_MATS.length; i++) {
      this.tmpSnowColor.set(TREE_CROWN_BASE_HEX[i]).lerp(SNOW_TREE_COLOR, s * 0.78);
      TREE_CROWN_MATS[i].color.copy(this.tmpSnowColor);
      TREE_CROWN_MATS[i].emissive.setRGB(0.75 * s, 0.86 * s, 0.96 * s);
      TREE_CROWN_MATS[i].emissiveIntensity = s * 0.28;
    }
    CYPRESS_MAT.color.copy(CYPRESS_BASE_COLOR).lerp(SNOW_TREE_COLOR, s * 0.72);
    CYPRESS_MAT.emissive.setRGB(0.72 * s, 0.84 * s, 0.95 * s);
    CYPRESS_MAT.emissiveIntensity = s * 0.24;
  }

  private updateWeatherEffects(
    weather: WeatherMood,
    playerX: number,
    playerY: number,
    playerZ: number,
    dt: number,
    elapsedSec: number,
    paused?: boolean
  ): void {
    const targetSnow =
      weather === 'snow_heavy' ? 1.0 : weather === 'snow_light' ? 0.62 : weather === 'ayaz' ? 0.25 : 0;
    const rate = targetSnow > this.snowAccumulation ? (weather === 'snow_heavy' ? 0.075 : 0.045) : 0.055;
    if (!paused) {
      if (this.snowAccumulation < targetSnow) {
        this.snowAccumulation = Math.min(targetSnow, this.snowAccumulation + rate * dt);
      } else if (this.snowAccumulation > targetSnow) {
        this.snowAccumulation = Math.max(targetSnow, this.snowAccumulation - rate * dt);
      }
    }
    this.applySnowAccumulation(this.snowAccumulation);
    if (!paused) this.roadWeather.update(weather, this.snowAccumulation, dt, elapsedSec);

    this.weatherParticlesGroup.position.set(playerX, playerY, playerZ);

    const isSnow = weather === 'snow_light' || weather === 'snow_heavy' || weather === 'ayaz';
    const isRain = weather === 'rain';

    if (isSnow) {
      const tierCount =
        this.qualityTier === 'low' ? 160 : this.qualityTier === 'medium' ? 320 : this.maxSnowParticles;
      const activeCount =
        weather === 'snow_heavy'
          ? tierCount
          : weather === 'snow_light'
          ? Math.round(tierCount * 0.58)
          : Math.round(tierCount * 0.28);
      this.snowPoints.visible = true;
      this.snowPoints.geometry.setDrawRange(0, activeCount);
      this.snowMat.size = weather === 'snow_heavy' ? 2.25 : 1.75;
      this.snowMat.opacity = weather === 'snow_heavy' ? 0.95 : weather === 'snow_light' ? 0.82 : 0.52;

      if (!paused) {
        // Compute only 2 trig calls per frame (instead of 1,040!) using sin(A+B) / cos(A+B) identities!
        const fallSpeed = weather === 'snow_heavy' ? 14.5 : 8.8;
        const windX = weather === 'snow_heavy' ? 5.2 : 2.2;
        const sinT = Math.sin(elapsedSec * 1.6);
        const cosT = Math.cos(elapsedSec * 1.6);
        const pos = this.snowPositions;
        const dSin = this.snowDriftSin;
        const dCos = this.snowDriftCos;
        for (let i = 0; i < activeCount; i++) {
          const i3 = i * 3;
          const ps = dSin[i];
          const pc = dCos[i];
          const swayX = sinT * pc + cosT * ps;
          const swayZ = cosT * pc - sinT * ps;
          pos[i3] += (windX + swayX * 2.4) * dt;
          pos[i3 + 1] -= (fallSpeed + (i & 3) * 1.1) * dt;
          pos[i3 + 2] += swayZ * 1.8 * dt;
          if (pos[i3 + 1] < -2) pos[i3 + 1] = 64 + (i & 7);
          if (pos[i3] > 70) pos[i3] -= 140;
          else if (pos[i3] < -70) pos[i3] += 140;
          if (pos[i3 + 2] > 70) pos[i3 + 2] -= 140;
          else if (pos[i3 + 2] < -70) pos[i3 + 2] += 140;
        }
        const attr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
        attr.clearUpdateRanges();
        if (activeCount < attr.count) attr.addUpdateRange(0, activeCount * 3);
        attr.needsUpdate = true;
      }
    } else {
      this.snowPoints.visible = false;
    }

    if (isRain) {
      const activeRain =
        this.qualityTier === 'low' ? 120 : this.qualityTier === 'medium' ? 240 : this.maxRainParticles;
      this.rainPoints.visible = true;
      this.rainPoints.geometry.setDrawRange(0, activeRain);
      if (!paused) {
        const pos = this.rainPositions;
        const dxRain = 6.2 * dt;
        const dyRain = 46.0 * dt;
        for (let i = 0; i < activeRain; i++) {
          const i3 = i * 3;
          pos[i3] += dxRain;
          pos[i3 + 1] -= dyRain;
          if (pos[i3 + 1] < -2) {
            pos[i3 + 1] = 60 + (i & 7);
            if (pos[i3] > 62.5) pos[i3] -= 125;
          }
        }
        const attr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
        attr.clearUpdateRanges();
        if (activeRain < attr.count) attr.addUpdateRange(0, activeRain * 3);
        attr.needsUpdate = true;
      }
    } else {
      this.rainPoints.visible = false;
    }
  }

  render(input: WorldRenderInput): void {
    if (this.contextLost) return;
    this.updateAdaptiveResolution(input.dt || 0.016, input.paused);
    this.ensurePlayerMesh(input.vehicle, input.career, input.customization, input.customPlate);
    this.updateServiceVisuals(input);
    const dmg = input.vehicleDamage ?? 0;
    const steamGroup = this.playerCarMesh?.getObjectByName('damageSteamGroup');
    if (steamGroup) {
      steamGroup.visible = dmg >= 65;
      if (steamGroup.visible) {
        for (let i = 0; i < steamGroup.children.length; i++) {
          const p = steamGroup.children[i];
          const phase = (input.elapsedSec * 1.8 + i * 0.33) % 1;
          p.position.y = 1.05 + phase * 1.15;
          const sc = 0.65 + phase * 0.85;
          p.scale.set(sc, sc, sc);
        }
      }
    }

    // Lightweight visual dirt tint (zero extra shaders/geometry, updates only on integer % changes!)
    const cleanBucket = Math.round(Math.max(0, Math.min(100, input.vehicleCleanliness ?? 100)) / 3) * 3;
    if (cleanBucket !== this.lastAppliedCleanliness && this.playerPaintTargets.length > 0) {
      this.lastAppliedCleanliness = cleanBucket;
      const dirtFactor = cleanBucket >= 75 ? 0 : ((75 - cleanBucket) / 75) * 0.32;
      for (let i = 0; i < this.playerPaintTargets.length; i++) {
        const t = this.playerPaintTargets[i];
        this.tmpPaintColor.setHex(t.baseHex);
        if (dirtFactor > 0.005) {
          this.tmpPaintColor.lerp(this.tmpDirtColor, dirtFactor);
        }
        t.mat.color.copy(this.tmpPaintColor);
      }
    }

    // Sync lightweight pooled temporary roadwork barriers/cones
    const rws = input.roadworks;
    for (let i = 0; i < this.roadworkPool.length; i++) {
      const grp = this.roadworkPool[i];
      const rw = rws && rws[i];
      if (rw) {
        grp.visible = true;
        grp.position.set(rw.x, getAnkaraElevation(rw.x, rw.z) + 0.08, rw.z);
        grp.rotation.y = rw.angle;
      } else {
        grp.visible = false;
      }
    }

    // Dev-only collision overlay (zero cost when disabled or in production)
    if (import.meta.env.DEV && this.debugCollisionEnabled && input.elapsedSec - this.lastDebugCollisionUpdateSec > 0.35) {
      this.lastDebugCollisionUpdateSec = input.elapsedSec;
      this.syncDebugCollisionOverlay(input.playerX, input.playerZ);
    }
    this.updateLighting(input.timeMinutes, input.weather);

    // 1. Dynamic Chunk Streaming & 20 Landmarks Streaming
    this.updateStreamedChunks(input.playerX, input.playerZ);
    this.updateStreamedLandmarks(input.playerX, input.playerZ);
    this.syncNavigationRoute(input.activeRoute, input.routeColor);

    // 2. Smooth delta-time vehicle pitch & body roll + elevation + GPU dynamic weather!
    const animDt = Math.min(0.05, Math.max(0.004, input.dt || 0.016));
    const playerY = getAnkaraElevation(input.playerX, input.playerZ) + 0.16;
    this.updateWeatherEffects(input.weather, input.playerX, playerY, input.playerZ, animDt, input.elapsedSec, input.paused);
    const aheadY = getAnkaraElevation(
      input.playerX + Math.sin(input.playerAngle) * 3.5,
      input.playerZ + Math.cos(input.playerAngle) * 3.5
    ) + 0.16;
    const targetPitch = Math.atan2(aheadY - playerY, 3.5);
    const targetRoll = -input.playerSteer * Math.min(1, Math.abs(input.playerSpeed) / 18) * 0.08;
    const vehLerp = 1 - Math.exp(-10.5 * animDt);
    this.smoothHillPitch += (targetPitch - this.smoothHillPitch) * vehLerp;
    this.smoothBodyRoll += (targetRoll - this.smoothBodyRoll) * vehLerp;

    this.playerGroup.position.set(input.playerX, playerY, input.playerZ);
    this.playerGroup.rotation.order = 'YXZ';
    this.playerGroup.rotation.y = input.playerAngle;
    this.playerGroup.rotation.x = -this.smoothHillPitch;
    if (this.playerCarMesh) {
      this.playerCarMesh.rotation.z = this.smoothBodyRoll;
    }

    const ringPulse = 1 + Math.sin(input.elapsedSec * 5) * 0.04;
    this.selectionRing.scale.set(ringPulse, ringPulse, 1);
    this.nitroFlames.visible = input.nitroActive;
    if (input.nitroActive) {
      const fScale = 0.85 + Math.sin(input.elapsedSec * 36) * 0.28;
      this.nitroFlames.scale.set(1, 1, fScale);
    }

    // High-visibility Daytime & Nighttime Headlight Flash ("Selektör") animation!
    const flash = Math.max(0, Math.min(1, input.headlightFlash));
    if (flash > 0.01) {
      this.headlightFlashGroup.visible = true;
      this.flashBeamMat.opacity = flash * 0.92;
      this.flashOuterMat.opacity = flash * 0.85;
      this.flashFlareMat.opacity = Math.min(1, flash * 1.15);
      const reach = 0.78 + flash * 0.34;
      this.headlightFlashGroup.scale.set(0.92 + flash * 0.14, 1, reach);
      if (this.playerCarMesh) {
        let b = this.playerCarMesh.userData.headlightBeam as THREE.Mesh | null | undefined;
        if (b === undefined) {
          b = (this.playerCarMesh.getObjectByName('headlightBeam') as THREE.Mesh | undefined) ?? null;
          this.playerCarMesh.userData.headlightBeam = b;
        }
        if (b && b.material instanceof THREE.MeshBasicMaterial) {
          b.material.opacity = Math.max(b.material.opacity, flash * 0.95);
        }
      }
    } else {
      this.headlightFlashGroup.visible = false;
    }

    // 3. Animate loaded chunk traffic lights at 5 Hz (only update GPU color uniform on actual phase flip!)
    if (input.elapsedSec - this.lastTrafficLightUpdateSec >= 0.2 || this.lastTrafficLightUpdateSec < 0) {
      this.lastTrafficLightUpdateSec = input.elapsedSec;
      for (const ch of this.loadedChunks.values()) {
        for (let i = 0; i < ch.trafficLights.length; i++) {
          const tl = ch.trafficLights[i];
          let changed = false;
          for (let h = 0; h < tl.heads.length; h++) {
            const head = tl.heads[h];
            const color = getPhaseColor(head.node, head.phase, input.elapsedSec);
            if (head.color === color) continue;
            head.color = color;
            changed = true;
            for (let lamp = 0; lamp < 3; lamp++) {
              const name = SIGNAL_ORDER[lamp];
              tl.lamps.setColorAt(h * 3 + lamp, name === color ? SIGNAL_LIT[name] : SIGNAL_DARK[name]);
            }
          }
          if (changed && tl.lamps.instanceColor) tl.lamps.instanceColor.needsUpdate = true;
        }
      }
    }

    // 4. Animate iconic landmark elements (Ferris Wheel, ATC radar, Turkish flags!)
    for (const handle of this.loadedLandmarks.values()) {
      const anim = handle.animatedParts;
      if (!anim) continue;
      if (anim.ferrisWheel) anim.ferrisWheel.rotation.z = input.elapsedSec * 0.35;
      if (anim.radarDish) anim.radarDish.rotation.y = input.elapsedSec * 1.4;
      if (anim.flags) {
        for (let i = 0; i < anim.flags.length; i++) {
          anim.flags[i].rotation.y = Math.sin(input.elapsedSec * 3.2 + i) * 0.24;
        }
      }
    }

    // 5. Sync NPCs, Police Patrols, Rival, Beacons
    this.syncTraffic(input.trafficCars, input.elapsedSec);
    this.syncPedestrians(input.pedestrians);
    this.syncWaitingPassengers(input.waitingPassengers, input.elapsedSec);

    if (input.rivalCar) {
      this.rivalGroup.visible = true;
      const isTagRival = Boolean(input.rivalCar.isTagRival);
      this.rivalTaxiMesh.visible = !isTagRival;
      this.rivalTagMesh.visible = isTagRival;
      if (this.rivalRing.material instanceof THREE.MeshBasicMaterial) {
        this.rivalRing.material.color.copy(isTagRival ? RIVAL_TAG_COLOR : RIVAL_TAXI_COLOR);
      }
      if (isTagRival) {
        let badge = this.rivalTagMesh.userData.tagOverheadBadge as THREE.Object3D | null | undefined;
        if (badge === undefined) {
          badge = this.rivalTagMesh.getObjectByName('tagOverheadBadge') ?? null;
          this.rivalTagMesh.userData.tagOverheadBadge = badge;
        }
        if (badge) badge.position.y = 3.35 + Math.sin(input.elapsedSec * 5.2) * 0.22;
      }
      const ry = getAnkaraElevation(input.rivalCar.x, input.rivalCar.z) + 0.16;
      this.rivalGroup.position.set(input.rivalCar.x, ry, input.rivalCar.z);
      this.rivalGroup.rotation.y = input.rivalCar.angle;
      const rp = 1 + Math.sin(input.elapsedSec * 12) * 0.12;
      this.rivalRing.scale.set(rp, rp, 1);
    } else {
      this.rivalGroup.visible = false;
    }

    this.updateAssistTruck(input);
    this.updateHomeSign(input);

    if (input.destination) {
      const dy = getAnkaraElevation(input.destination.x, input.destination.z);
      this.destBeacon.visible = true;
      this.destBeacon.position.set(input.destination.x, dy, input.destination.z);
      if (this.lastDestColor !== input.destination.color) {
        this.lastDestColor = input.destination.color;
        this.destRingMat.color.set(input.destination.color);
        this.destPillarMat.color.set(input.destination.color);
      }
      const dp = 1 + Math.sin(input.elapsedSec * 5) * 0.1;
      this.destBeacon.scale.set(dp, 1, dp);
    } else {
      this.destBeacon.visible = false;
    }

    if (input.safeZone) {
      const sy = getAnkaraElevation(input.safeZone.x, input.safeZone.z);
      this.safeZoneBeacon.visible = true;
      this.safeZoneBeacon.position.set(input.safeZone.x, sy, input.safeZone.z);
      const sp = 1 + Math.sin(input.elapsedSec * 7) * 0.08;
      this.safeZoneBeacon.scale.set(sp, 1, sp);
    } else {
      this.safeZoneBeacon.visible = false;
    }

    // Smooth frame-paced dt for jitter-free 2.5D camera & roof arrow tracking on mobile 30/60/120Hz displays
    const rawDt = Math.min(0.05, Math.max(0.004, input.dt || 0.016));
    this.smoothedCamDt = this.smoothedCamDt * 0.72 + rawDt * 0.28;
    const dt = this.smoothedCamDt;
    const guideTarget = this.computeNextRouteGuidePoint(input);
    if (guideTarget) {
      const dx = guideTarget.x - input.playerX;
      const dz = guideTarget.z - input.playerZ;
      if (dx * dx + dz * dz > 1.0) {
        const targetArrowYaw = Math.atan2(dx, dz);
        if (!this.arrowYawInitialized) {
          this.currentArrowYaw = targetArrowYaw;
          this.arrowYawInitialized = true;
        } else {
          let diff = targetArrowYaw - this.currentArrowYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.currentArrowYaw += diff * (1 - Math.exp(-12.5 * dt));
        }
      }
      this.vehicleHeadingArrow.visible = true;
      const bobY = Math.sin(input.elapsedSec * 4.5) * 0.1;
      const leadDist = 0.72;
      this.vehicleHeadingArrow.position.set(
        input.playerX + Math.sin(this.currentArrowYaw) * leadDist,
        playerY + 2.72 + bobY,
        input.playerZ + Math.cos(this.currentArrowYaw) * leadDist
      );
      this.vehicleHeadingArrow.rotation.set(0, this.currentArrowYaw, 0);
    } else {
      this.vehicleHeadingArrow.visible = false;
      this.arrowYawInitialized = false;
    }

    // 6. Smooth, Frame-Rate-Independent 2.5D / 2D Camera Tracking!
    const camCfg = input.cameraSettings;
    const baseDist = 84 / Math.max(0.55, Math.min(1.5, camCfg.zoom));
    const targetNitroZoom = input.nitroActive ? 5.2 : 0;
    this.smoothNitroZoom += (targetNitroZoom - this.smoothNitroZoom) * (1 - Math.exp(-4.5 * dt));
    const speedZoomBoost = Math.min(12.5, Math.abs(input.playerSpeed) * 0.24 + this.smoothNitroZoom);
    const dist = baseDist + speedZoomBoost;

    // Always retain the 2.5D tilted camera (preserving angle, tilt & zoom adjustments!)
    const effectiveTilt = Math.max(0.22, Math.min(1.0, camCfg.tilt));
    const pitchAngle = Math.PI / 2 - effectiveTilt * 0.88;

    const targetYaw = camCfg.followHeading
      ? input.playerAngle + Math.PI + (camCfg.rotation * Math.PI) / 180
      : (camCfg.rotation * Math.PI) / 180;

    // Gentle speed-aware yaw tracking: responsive while cruising, calm when parked/reversing (no dizzy spins!)
    const yawRate = camCfg.followHeading ? (input.playerSpeed > 1.5 ? 4.8 : 1.75) : 6.0;
    let yawDiff = targetYaw - this.currentCamYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const desiredLookAhead = camCfg.followHeading
      ? 3.8 + Math.min(6.4, Math.max(0, input.playerSpeed) * 0.22)
      : 1.5;

    const snapNeeded =
      !this.cameraInitialized ||
      Math.hypot(input.playerX - this.currentLookAt.x, input.playerZ - this.currentLookAt.z) > 95;

    if (snapNeeded) {
      this.cameraInitialized = true;
      this.currentCamYaw = targetYaw;
      this.smoothLookAhead = desiredLookAhead;
      this.smoothNitroZoom = targetNitroZoom;
      this.smoothPlayerY = playerY;
    } else {
      this.currentCamYaw += yawDiff * (1 - Math.exp(-yawRate * dt));
      this.smoothLookAhead += (desiredLookAhead - this.smoothLookAhead) * (1 - Math.exp(-3.8 * dt));
      this.smoothPlayerY += (playerY - this.smoothPlayerY) * (1 - Math.exp(-6.5 * dt));
    }

    const horizDist = Math.cos(pitchAngle) * dist;
    const vertHeight = Math.sin(pitchAngle) * dist;

    const desiredLookX = input.playerX + Math.sin(input.playerAngle) * this.smoothLookAhead;
    const desiredLookZ = input.playerZ + Math.cos(input.playerAngle) * this.smoothLookAhead;

    const desiredCamX = desiredLookX + Math.sin(this.currentCamYaw) * horizDist;
    const desiredCamZ = desiredLookZ + Math.cos(this.currentCamYaw) * horizDist;

    if (snapNeeded) {
      this.currentCamPos.set(desiredCamX, this.smoothPlayerY + vertHeight, desiredCamZ);
      this.currentLookAt.set(desiredLookX, this.smoothPlayerY + 0.8, desiredLookZ);
    } else {
      const posAlpha = 1 - Math.exp(-7.2 * dt);
      const lookAlpha = 1 - Math.exp(-9.2 * dt);
      this.tmpVecA.set(desiredCamX, this.smoothPlayerY + vertHeight, desiredCamZ);
      this.tmpVecB.set(desiredLookX, this.smoothPlayerY + 0.8, desiredLookZ);
      this.currentCamPos.lerp(this.tmpVecA, posAlpha);
      this.currentLookAt.lerp(this.tmpVecB, lookAlpha);
    }

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    this.camera.updateMatrixWorld();
    this.stationViewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.stationFrustum.setFromProjectionMatrix(this.stationViewProjection);
    for (const station of this.stationBounds) station.group.visible = this.stationFrustum.intersectsBox(station.box);
    this.renderer.render(this.scene, this.camera);
  }

  projectToScreen(worldX: number, worldY: number, worldZ: number, width: number, height: number): { x: number; y: number; visible: boolean } {
    const elev = getAnkaraElevation(worldX, worldZ);
    this.tmpVecA.set(worldX, elev + worldY, worldZ);
    this.tmpVecA.project(this.camera);
    const visible = this.tmpVecA.z < 1 && this.tmpVecA.x >= -1.2 && this.tmpVecA.x <= 1.2 && this.tmpVecA.y >= -1.2 && this.tmpVecA.y <= 1.2;
    return {
      x: (this.tmpVecA.x * 0.5 + 0.5) * width,
      y: (-this.tmpVecA.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  getPerformanceStats(): {
    fps: number;
    emaFrameMs: number;
    p95FrameMs: number;
    dpr: number;
    nativeDpr: number;
    minDpr: number;
    maxDpr: number;
    qualityTier: GraphicsQualityTier;
    lowPerfMode: boolean;
    drawCalls: number;
    triangles: number;
    renderWidth: number;
    renderHeight: number;
    loadedChunks: number;
    pendingChunks: number;
    antialias: boolean;
  } {
    const ema = Math.max(1, this.frameTimeEmaMs);
    return {
      fps: Number((1000 / ema).toFixed(1)),
      emaFrameMs: Number(ema.toFixed(1)),
      p95FrameMs: Number(this.p95FrameMs.toFixed(1)),
      dpr: this.currentDpr,
      nativeDpr: this.nativeDpr,
      minDpr: this.minDpr,
      maxDpr: this.maxDpr,
      qualityTier: this.qualityTier,
      lowPerfMode: this.lowPerfMode,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      renderWidth: this.renderer.domElement.width,
      renderHeight: this.renderer.domElement.height,
      loadedChunks: this.loadedChunks.size,
      pendingChunks: this.pendingChunkQueue.length,
      antialias: this.antialiasEnabled,
    };
  }

  getCameraYaw(): number {
    return this.currentCamYaw;
  }

  getLoadedChunkCount(): number {
    return this.loadedChunks.size;
  }

  dispose(): void {
    for (const ch of this.loadedChunks.values()) this.disposeChunk(ch);
    this.loadedChunks.clear();
    if (this.playerCarMesh) disposeVehicleMesh(this.playerCarMesh);
    for (const template of this.trafficTemplates.values()) disposeVehicleMesh(template);
    this.trafficTemplates.clear();
    this.trafficMeshes.clear();
    for (const mesh of this.pedMeshes.values()) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.pedMeshes.clear();
    this.renderer.dispose();
  }
}
