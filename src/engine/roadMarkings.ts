// Shared junction, kerb and road-marking geometry. The renderer paints from it and NPC traffic stops by it.
import {
  OSM_ADJ, OSM_EDGES, OSM_NODES, OSM_NODE_DEGREE, OSM_NODE_MAX_CLS, getNodeHubRadius, isPointInsideOtherRoad, type OsmEdge,
} from '../data/ankaraMapData';

export const CROSSWALK_HALF_DEPTH = 1.5;
export const CROSSWALK_STRIPE_WIDTH = 0.6;
export const CROSSWALK_STRIPE_PITCH = 1.2;
const STOP_OFFSET = 2.65;
const STOP_HALF_DEPTH = 0.2;

interface JunctionArm {
  edgeId: number;
  edge: OsmEdge;
  ang: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  hw: number;
  trim: number;
}

export interface JunctionLayout {
  nid: number;
  x: number;
  z: number;
  hubR: number;
  arms: JunctionArm[];
  trimByEdge: Map<number, number>;
}

function intersectRayLines(
  p1x: number, p1z: number, d1x: number, d1z: number,
  p2x: number, p2z: number, d2x: number, d2z: number,
): { s1: number; s2: number; x: number; z: number } | null {
  const cross = d1x * d2z - d1z * d2x;
  if (Math.abs(cross) < 0.24) return null;
  const dx = p2x - p1x;
  const dz = p2z - p1z;
  const s1 = (dx * d2z - dz * d2x) / cross;
  const s2 = (dx * d1z - dz * d1x) / cross;
  return { s1, s2, x: p1x + d1x * s1, z: p1z + d1z * s1 };
}

const junctionCache = new Map<number, JunctionLayout | null>();

/** Arm pullbacks for a junction with three or more roads, so strips and junction polygons meet edge to edge. */
export function getJunctionLayout(nid: number): JunctionLayout | null {
  const cached = junctionCache.get(nid);
  if (cached !== undefined) return cached;
  const layout = computeJunctionLayout(nid);
  junctionCache.set(nid, layout);
  return layout;
}

function computeJunctionLayout(nid: number): JunctionLayout | null {
  if ((OSM_NODE_DEGREE[nid] || 1) < 3) return null;
  const adj = OSM_ADJ[nid];
  const pt = OSM_NODES[nid];
  if (!adj || adj.length < 3 || !pt) return null;

  const hubR = getNodeHubRadius(nid);
  const arms: JunctionArm[] = [];
  for (let k = 0; k < adj.length; k++) {
    const edge = OSM_EDGES[adj[k].edgeId];
    if (!edge || edge.length < 0.5) continue;
    const outTx = edge.u === nid ? (edge.bx - edge.ax) / edge.length : (edge.ax - edge.bx) / edge.length;
    const outTz = edge.u === nid ? (edge.bz - edge.az) / edge.length : (edge.az - edge.bz) / edge.length;
    arms.push({
      edgeId: edge.id,
      edge,
      ang: Math.atan2(outTx, outTz),
      tx: outTx,
      tz: outTz,
      rx: -outTz,
      rz: outTx,
      hw: edge.width * 0.5,
      trim: hubR * 0.72,
    });
  }
  if (arms.length < 3) return null;
  arms.sort((a, b) => a.ang - b.ang);

  // Compute exact pullback distance along each arm from adjacent left/right road-edge intersections
  for (let i = 0; i < arms.length; i++) {
    const cur = arms[i];
    const next = arms[(i + 1) % arms.length];
    // cur's leading side (-R) meets next's trailing side (+R) as angle increases
    const p1x = pt.x - cur.rx * cur.hw;
    const p1z = pt.z - cur.rz * cur.hw;
    const p2x = pt.x + next.rx * next.hw;
    const p2z = pt.z + next.rz * next.hw;
    const hit = intersectRayLines(p1x, p1z, cur.tx, cur.tz, p2x, p2z, next.tx, next.tz);
    const maxPull = Math.min(hubR * 1.55, Math.max(cur.hw, next.hw) * 2.1);
    const filletPad = 0.65;
    if (hit && hit.s1 > -1.0 && hit.s2 > -1.0) {
      const cS1 = Math.max(0.4, Math.min(maxPull, hit.s1));
      const cS2 = Math.max(0.4, Math.min(maxPull, hit.s2));
      cur.trim = Math.max(cur.trim, cS1 + filletPad);
      next.trim = Math.max(next.trim, cS2 + filletPad);
    } else {
      // Near-collinear straight-through pair (e.g. flat top of a T-junction)
      const flatPull = Math.max(cur.hw, next.hw) * 0.78;
      cur.trim = Math.max(cur.trim, flatPull);
      next.trim = Math.max(next.trim, flatPull);
    }
  }

  const trimByEdge = new Map<number, number>();
  for (let i = 0; i < arms.length; i++) {
    const a = arms[i];
    // Never invert a very short connecting link between two close intersections
    a.trim = Math.min(a.edge.length * 0.43, Math.max(hubR * 0.62, a.trim));
    trimByEdge.set(a.edgeId, a.trim);
  }

  return { nid, x: pt.x, z: pt.z, hubR, arms, trimByEdge };
}

/** Filleted junction outline for one layer (asphalt 0, kerb 0.24, sidewalk 2.2). */
export function buildIntersectionRing(layout: JunctionLayout, extraHalfW: number): Array<[number, number]> {
  const { x, z, hubR, arms } = layout;
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < arms.length; i++) {
    const cur = arms[i];
    const next = arms[(i + 1) % arms.length];
    const hwCur = cur.hw + extraHalfW;
    const hwNext = next.hw + extraHalfW;

    const curPx = x + cur.tx * cur.trim;
    const curPz = z + cur.tz * cur.trim;
    const nextPx = x + next.tx * next.trim;
    const nextPz = z + next.tz * next.trim;

    const curRxPt: [number, number] = [curPx + cur.rx * hwCur, curPz + cur.rz * hwCur];
    const curLxPt: [number, number] = [curPx - cur.rx * hwCur, curPz - cur.rz * hwCur];
    const nextRxPt: [number, number] = [nextPx + next.rx * hwNext, nextPz + next.rz * hwNext];

    ring.push(curRxPt, curLxPt);

    // Straight-through opposite arms (dot < -0.92): flat edge with zero hump or spike!
    const dirDot = cur.tx * next.tx + cur.tz * next.tz;
    if (dirDot < -0.92) {
      continue;
    }

    // True street corner: smooth 3-point quadratic Bézier curb fillet toward exact offset miter corner!
    const p1x = x - cur.rx * hwCur;
    const p1z = z - cur.rz * hwCur;
    const p2x = x + next.rx * hwNext;
    const p2z = z + next.rz * hwNext;
    const hit = intersectRayLines(p1x, p1z, cur.tx, cur.tz, p2x, p2z, next.tx, next.tz);

    let ctrlX = (curLxPt[0] + nextRxPt[0]) * 0.5;
    let ctrlZ = (curLxPt[1] + nextRxPt[1]) * 0.5;
    if (hit) {
      const hitDist = Math.hypot(hit.x - x, hit.z - z);
      const maxCtrlR = Math.max(hubR + extraHalfW, Math.hypot(curLxPt[0] - x, curLxPt[1] - z)) * 1.16;
      if (hitDist > 0.35 && hitDist <= maxCtrlR * 1.65) {
        const scale = hitDist > maxCtrlR ? maxCtrlR / hitDist : 1;
        ctrlX = x + (hit.x - x) * scale;
        ctrlZ = z + (hit.z - z) * scale;
      }
    }

    for (const t of [0.25, 0.5, 0.75]) {
      const omt = 1 - t;
      const qx = omt * omt * curLxPt[0] + 2 * omt * t * ctrlX + t * t * nextRxPt[0];
      const qz = omt * omt * curLxPt[1] + 2 * omt * t * ctrlZ + t * t * nextRxPt[1];
      ring.push([qx, qz]);
    }
  }
  return ring;
}

export interface StripEnd { lx: number; lz: number; rx: number; rz: number }

/** Left and right strip corners at one end of a road: mitred at bends, trimmed at junctions. */
export function computeEdgeEndPair(e: OsmEdge, atStart: boolean, extraHalfW: number): StripEnd {
  const nid = atStart ? e.u : e.v;
  const nx = atStart ? e.ax : e.bx;
  const nz = atStart ? e.az : e.bz;
  const ftx = (e.bx - e.ax) / e.length;
  const ftz = (e.bz - e.az) / e.length;
  const frx = -ftz;
  const frz = ftx;
  const hw = e.width * 0.5 + extraHalfW;
  const deg = OSM_NODE_DEGREE[nid] || 1;

  // Case A: Degree-2 bend -> true shared miter joint (smooth continuous curves, zero spikes!)
  if (deg === 2) {
    const adj = OSM_ADJ[nid];
    if (adj && adj.length === 2) {
      const otherNb = adj[0].edgeId === e.id ? adj[1] : adj[0];
      const other = OSM_EDGES[otherNb.edgeId];
      if (other && other.length > 0.5) {
        const otx = other.u === nid ? (other.bx - other.ax) / other.length : (other.ax - other.bx) / other.length;
        const otz = other.u === nid ? (other.bz - other.az) / other.length : (other.az - other.bz) / other.length;
        const prevTx = atStart ? -otx : otx;
        const prevTz = atStart ? -otz : otz;
        const cosThru = ftx * prevTx + ftz * prevTz;
        if (cosThru > -0.35) {
          const prevRx = -prevTz;
          const prevRz = prevTx;
          let mx = frx + prevRx;
          let mz = frz + prevRz;
          const mLen = Math.hypot(mx, mz);
          if (mLen > 0.15) {
            mx /= mLen;
            mz /= mLen;
            const dotR = mx * frx + mz * frz;
            const miterScale = Math.min(1.26, 1 / Math.max(0.68, Math.abs(dotR)));
            const avgHw = (e.width + other.width) * 0.25 + extraHalfW;
            const ext = avgHw * miterScale;
            return {
              lx: nx - mx * ext,
              lz: nz - mz * ext,
              rx: nx + mx * ext,
              rz: nz + mz * ext,
            };
          }
        }
      }
    }
  }

  // Case B: Degree >= 3 intersection -> exact vertex match with JunctionLayout ring!
  if (deg >= 3) {
    const layout = getJunctionLayout(nid);
    const trim = layout?.trimByEdge.get(e.id) ?? Math.min(e.length * 0.4, getNodeHubRadius(nid) * 0.85);
    const dirInX = atStart ? ftx : -ftx;
    const dirInZ = atStart ? ftz : -ftz;
    const px = nx + dirInX * trim;
    const pz = nz + dirInZ * trim;
    return {
      lx: px - frx * hw,
      lz: pz - frz * hw,
      rx: px + frx * hw,
      rz: pz + frz * hw,
    };
  }

  // Case C: Degree 1 dead end -> exact flush road end
  return {
    lx: nx - frx * hw,
    lz: nz - frz * hw,
    rx: nx + frx * hw,
    rz: nz + frz * hw,
  };
}

export function findCrosswalk(
  edge: OsmEdge,
  start: number,
  end: number,
  approach: 1 | -1,
  isOnAsphalt: (x: number, z: number) => boolean,
) {
  const tx = (edge.bx - edge.ax) / edge.length;
  const tz = (edge.bz - edge.az) / edge.length;
  // Conventional zebra: identical rectangles, gaps as wide as the stripes, centred between the kerbs.
  const stripeCount = Math.floor((edge.width - 0.8 - CROSSWALK_STRIPE_WIDTH) / CROSSWALK_STRIPE_PITCH) + 1;
  const stripeLimit = ((stripeCount - 1) * CROSSWALK_STRIPE_PITCH + CROSSWALK_STRIPE_WIDTH) / 2;
  const clear = (from: number, to: number, left: number, right: number): boolean => {
    const lateralSteps = Math.ceil(right - left);
    for (let i = 0; i <= lateralSteps; i++) {
      const lat = left + (right - left) * (i / lateralSteps);
      for (const d of [from, (from + to) / 2, to]) {
        const x = edge.ax + d * tx - lat * tz;
        const z = edge.az + d * tz + lat * tx;
        if (!isOnAsphalt(x, z) || isPointInsideOtherRoad(x, z, edge, 0.35)) return false;
      }
    }
    return true;
  };

  // Search away from the junction on skewed approaches. Keep the whole crossing together.
  for (let shift = 0; shift <= 4.5; shift += 0.75) {
    const center = approach === 1 ? start + CROSSWALK_HALF_DEPTH + 0.4 + shift : end - CROSSWALK_HALF_DEPTH - 0.4 - shift;
    const stop = center + approach * STOP_OFFSET;
    const inner = center + approach * (STOP_OFFSET + STOP_HALF_DEPTH + 0.65);
    if (inner < start || inner > end) break;
    if (!clear(center - CROSSWALK_HALF_DEPTH, center + CROSSWALK_HALF_DEPTH, -stripeLimit, stripeLimit)) continue;
    // Traffic travelling towards u runs along -T and uses -R. The approach to v uses +R.
    const stopLeft = approach === 1 ? -stripeLimit : 0.35;
    const stopRight = approach === 1 ? -0.35 : stripeLimit;
    return {
      center, stripeCount, pitch: CROSSWALK_STRIPE_PITCH, stripeLimit, inner,
      stopLine: clear(stop - STOP_HALF_DEPTH, stop + STOP_HALF_DEPTH, stopLeft, stopRight)
        ? { from: stop - STOP_HALF_DEPTH, to: stop + STOP_HALF_DEPTH, left: stopLeft, right: stopRight }
        : null,
    };
  }
  return null;
}

export type Crosswalk = NonNullable<ReturnType<typeof findCrosswalk>>;

interface MarkingEnd { trim: number; isJunction: boolean; wantsCrosswalk: boolean }

function getMarkingEnd(e: OsmEdge, atStart: boolean): MarkingEnd {
  const nodeId = atStart ? e.u : e.v;
  const deg = OSM_NODE_DEGREE[nodeId] || 1;
  if (deg >= 3) {
    return {
      trim: getJunctionLayout(nodeId)?.trimByEdge.get(e.id) ?? getNodeHubRadius(nodeId),
      isJunction: true,
      wantsCrosswalk: e.width >= 7.6 && e.clsCode >= 1 && (e.clsCode >= 2 || (OSM_NODE_MAX_CLS[nodeId] || 0) >= 3),
    };
  }
  if (deg === 2) {
    const adj = OSM_ADJ[nodeId];
    const other = adj?.length === 2 ? OSM_EDGES[(adj[0].edgeId === e.id ? adj[1] : adj[0]).edgeId] : undefined;
    if (other && other.length > 0.5) {
      const sign = atStart ? 1 : -1;
      const away = other.u === nodeId ? 1 : -1;
      const dot = sign * away * ((e.bx - e.ax) * (other.bx - other.ax) + (e.bz - e.az) * (other.bz - other.az)) / (e.length * other.length);
      // -1 is dead straight; only turns sharper than ~50 degrees interrupt the centre line.
      return { trim: dot > -0.65 ? Math.max(1.2, e.width * 0.26) : 0.35, isJunction: false, wantsCrosswalk: false };
    }
  }
  return { trim: 0.8, isJunction: false, wantsCrosswalk: false };
}

export interface RoadMarkings {
  /** Crossing next to node u / node v, if one fits. */
  crossU: Crosswalk | null;
  crossV: Crosswalk | null;
  /** Distance range along the road that centre and lane lines may use. */
  lineStart: number;
  lineEnd: number;
}

const markingCache = new Map<number, RoadMarkings>();

export function getRoadMarkings(e: OsmEdge): RoadMarkings {
  const cached = markingCache.get(e.id);
  if (cached) return cached;
  const endU = getMarkingEnd(e, true);
  const endV = getMarkingEnd(e, false);
  const start = endU.trim;
  const end = e.length - endV.trim;
  const span = end - start;
  const a = computeEdgeEndPair(e, true, 0);
  const b = computeEdgeEndPair(e, false, 0);
  const corners = [[a.lx, a.lz], [a.rx, a.rz], [b.rx, b.rz], [b.lx, b.lz]];
  const isOnAsphalt = (x: number, z: number): boolean => {
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners[i];
      const [bx, bz] = corners[(i + 1) % 4];
      if ((bx - ax) * (z - az) - (bz - az) * (x - ax) > 0.01) return false;
    }
    return true;
  };
  const both = span >= 18;
  const preferU = endU.wantsCrosswalk && (!endV.wantsCrosswalk || OSM_NODE_MAX_CLS[e.u] >= OSM_NODE_MAX_CLS[e.v]);
  let crossU = span >= 11 && endU.wantsCrosswalk && (preferU || both) ? findCrosswalk(e, start, end, 1, isOnAsphalt) : null;
  const crossV = span >= 11 && endV.wantsCrosswalk && (!crossU || both)
    ? findCrosswalk(e, crossU?.inner ?? start, end, -1, isOnAsphalt) : null;
  if (!crossU && !crossV && !preferU && span >= 11 && endU.wantsCrosswalk) crossU = findCrosswalk(e, start, end, 1, isOnAsphalt);
  const markings = {
    crossU, crossV,
    lineStart: crossU?.inner ?? start + (endU.isJunction ? 2.2 : 0),
    lineEnd: crossV?.inner ?? end - (endV.isJunction ? 2.2 : 0),
  };
  markingCache.set(e.id, markings);
  return markings;
}

/** Distance from a junction node at which the front bumper of an approaching vehicle must stop. */
export function getStopLineDistance(e: OsmEdge, nodeId: number): number {
  const atU = e.u === nodeId;
  const { crossU, crossV } = getRoadMarkings(e);
  const cross = atU ? crossU : crossV;
  if (cross) {
    const line = cross.center + (atU ? 1 : -1) * (STOP_OFFSET + STOP_HALF_DEPTH);
    return atU ? line : e.length - line;
  }
  return (getJunctionLayout(nodeId)?.trimByEdge.get(e.id) ?? getNodeHubRadius(nodeId)) + 0.8;
}
