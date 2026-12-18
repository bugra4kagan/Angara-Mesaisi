// Signal timing, approach phases and pole placement, shared by the renderer and NPC traffic.
import {
  OSM_ADJ, OSM_EDGES, TRAFFIC_LIGHTS, isNearAnyRoadEdge, isPointBlockedBySolid, isInsideServiceStationLot,
  type OsmEdge, type TrafficLightNode,
} from '../data/ankaraMapData';
import { getStopLineDistance } from './roadMarkings';

export type SignalColor = 'red' | 'yellow' | 'green';

const GREEN_SEC = 7;
const YELLOW_SEC = 1.8;
const ALL_RED_SEC = 1.2;
const PHASE_SEC = GREEN_SEC + YELLOW_SEC + ALL_RED_SEC;
export const SIGNAL_CYCLE_SEC = PHASE_SEC * 2;

const signalByNode = new Map<number, TrafficLightNode>(TRAFFIC_LIGHTS.map((light) => [light.nodeId, light]));
const phaseByNode = new Map<number, Map<number, 0 | 1>>();

export function getSignalAt(nodeId: number): TrafficLightNode | undefined {
  return signalByNode.get(nodeId);
}

/** Roads roughly in line with the main road share phase 0, crossing roads get phase 1. */
export function getApproachPhase(nodeId: number, edgeId: number): 0 | 1 {
  let phases = phaseByNode.get(nodeId);
  if (!phases) {
    phases = new Map();
    const arms = OSM_ADJ[nodeId].map((nb) => OSM_EDGES[nb.edgeId]);
    const main = arms.reduce((best, e) => (e.clsCode - best.clsCode || e.width - best.width || e.length - best.length) > 0 ? e : best);
    const dir = (e: OsmEdge) => [(e.bx - e.ax) / e.length, (e.bz - e.az) / e.length];
    const [mx, mz] = dir(main);
    const aligned = arms.map((e) => { const [x, z] = dir(e); return Math.abs(x * mx + z * mz); });
    // A junction where everything runs the same way still needs two phases: the least aligned road yields.
    const limit = aligned.some((a) => a <= 0.72) ? 0.72 : Math.min(...aligned);
    arms.forEach((e, i) => phases!.set(e.id, aligned[i] > limit ? 0 : 1));
    phaseByNode.set(nodeId, phases);
  }
  return phases.get(edgeId) ?? 0;
}

export function getPhaseColor(light: TrafficLightNode, phase: 0 | 1, elapsedSec: number): SignalColor {
  const t = (elapsedSec + light.phaseOffset + (phase === 1 ? PHASE_SEC : 0)) % SIGNAL_CYCLE_SEC;
  return t < GREEN_SEC ? 'green' : t < GREEN_SEC + YELLOW_SEC ? 'yellow' : 'red';
}

export interface SignalHead {
  phase: 0 | 1;
  /** Pole foot and the heading of the traffic it faces (radians, same convention as vehicles). */
  x: number;
  z: number;
  heading: number;
  /** Sideways reach from the pole to the overhead head on wide roads, 0 for a pole-mounted signal only. */
  reach: number;
}

/** One signal per approach, on the driver's right beside the stop line; never inside a carriageway. */
export function getSignalHeads(light: TrafficLightNode): SignalHead[] {
  const heads: SignalHead[] = [];
  for (const nb of OSM_ADJ[light.nodeId] ?? []) {
    const e = OSM_EDGES[nb.edgeId];
    if (!e || e.length < 8) continue;
    const atU = e.u === light.nodeId;
    const outX = (atU ? e.bx - e.ax : e.ax - e.bx) / e.length;
    const outZ = (atU ? e.bz - e.az : e.az - e.bz) / e.length;
    const heading = Math.atan2(-outX, -outZ);
    const rightX = -Math.cos(heading);
    const rightZ = Math.sin(heading);
    const line = getStopLineDistance(e, light.nodeId);
    search: for (const side of [1, -1]) {
      for (const lateral of [1.05, 1.5]) {
        for (const back of [-0.2, 1, -1.4, 2.4, 4]) {
          const along = line + back;
          if (along > e.length - 1) continue;
          const off = (e.width / 2 + lateral) * side;
          const x = light.x + outX * along + rightX * off;
          const z = light.z + outZ * along + rightZ * off;
          if (isNearAnyRoadEdge(x, z, 0.7) || isPointBlockedBySolid(x, z, 0.45) || isInsideServiceStationLot(x, z, 0)) continue;
          heads.push({ phase: getApproachPhase(light.nodeId, e.id), x, z, heading, reach: e.width >= 10.5 ? -side * (e.width * 0.25 + lateral) : 0 });
          break search;
        }
      }
    }
  }
  return heads;
}
