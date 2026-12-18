// Bundle with esbuild for Node.
import assert from 'node:assert/strict';
import { OSM_ADJ, OSM_EDGES, OSM_NODE_DEGREE, isPointInsideOtherRoad, type OsmEdge } from '../src/data/ankaraMapData';
import {
  CROSSWALK_HALF_DEPTH, CROSSWALK_STRIPE_PITCH, CROSSWALK_STRIPE_WIDTH, findCrosswalk, getJunctionLayout, getRoadMarkings, getStopLineDistance,
} from '../src/engine/roadMarkings';

const road = (angle: number, width: number, length = 45): OsmEdge => {
  const ax = 10000;
  const az = 10000;
  const bx = ax + Math.sin(angle) * length;
  const bz = az + Math.cos(angle) * length;
  return { id: -1, u: -1, v: -1, ax, az, bx, bz, mx: (ax + bx) / 2, mz: (az + bz) / 2,
    angle, width, length, clsCode: 3, speedLimitKmh: 50, speedWeight: 1 };
};

for (const angle of [0, Math.PI / 5, -Math.PI / 2]) {
  for (const width of [7.6, 10, 14]) {
    const edge = road(angle, width);
    const onAsphalt = (x: number, z: number) => {
      const lateral = -(x - edge.ax) * Math.cos(angle) + (z - edge.az) * Math.sin(angle);
      return Math.abs(lateral) < width / 2;
    };
    const u = findCrosswalk(edge, 7, 37, 1, onAsphalt);
    const v = findCrosswalk(edge, u!.inner, 37, -1, onAsphalt);
    assert(u?.stopLine && v?.stopLine);
    assert(u.stopLine.left < 0 && u.stopLine.right < 0);
    assert(v.stopLine.left > 0 && v.stopLine.right > 0);
    for (const crossing of [u, v]) {
      const kerbMargin = width / 2 - crossing.stripeLimit;
      assert(kerbMargin >= 0.4 - 1e-9 && kerbMargin < 1.01, 'Stripes are centred and stop just short of both kerbs');
      assert(Math.abs(crossing.pitch - 2 * CROSSWALK_STRIPE_WIDTH) < 1e-10, 'Gaps are as wide as stripes');
      assert(Math.abs((crossing.stripeCount - 1) * crossing.pitch + CROSSWALK_STRIPE_WIDTH - 2 * crossing.stripeLimit) < 1e-10);
      assert(crossing.pitch > CROSSWALK_STRIPE_WIDTH);
      assert(Math.abs(crossing.inner - crossing.center) > CROSSWALK_HALF_DEPTH);
    }
    assert(u.inner < v.inner, 'Center markings fit between both crossings');
    assert.equal(findCrosswalk(edge, 6, 9, 1, onAsphalt), null);
    // A narrowed/mitered sidewalk must not be painted over, even if the center is clear.
    assert.equal(findCrosswalk(edge, 7, 37, -1, (x, z) =>
      Math.abs(-(x - edge.ax) * Math.cos(angle) + (z - edge.az) * Math.sin(angle)) < width / 3), null);
  }
}
// The real map: every painted crossing and stop line must fit its road, and NPC stop points must sit before them.
let crossings = 0;
for (const e of OSM_EDGES) {
  const m = getRoadMarkings(e);
  for (const [cross, node, sign] of [[m.crossU, e.u, 1], [m.crossV, e.v, -1]] as const) {
    if (!cross) continue;
    crossings++;
    assert(OSM_NODE_DEGREE[node] >= 3 && OSM_ADJ[node].length >= 3);
    assert.equal(cross.pitch, CROSSWALK_STRIPE_PITCH);
    assert(cross.stripeCount >= 5, `crossing on ${e.name} has ${cross.stripeCount} stripes`);
    const nodeDistance = sign === 1 ? cross.center : e.length - cross.center;
    assert(nodeDistance - CROSSWALK_HALF_DEPTH >= getJunctionLayout(node)!.trimByEdge.get(e.id)!, 'Crossing lies outside the junction');
    const stop = getStopLineDistance(e, node);
    assert(stop > nodeDistance + CROSSWALK_HALF_DEPTH + 0.8, 'Vehicles stop before the crossing, not on it');
    const tx = (e.bx - e.ax) / e.length, tz = (e.bz - e.az) / e.length;
    for (const lat of [-cross.stripeLimit, 0, cross.stripeLimit]) {
      assert(!isPointInsideOtherRoad(e.ax + tx * cross.center - tz * lat, e.az + tz * cross.center + tx * lat, e, 0), e.name);
    }
    if (m.crossU && m.crossV) assert(m.lineStart < m.lineEnd);
  }
}
assert(crossings > 400, `only ${crossings} crossings`);
console.log(`${crossings} real crossings verified. Crossing dimensions, rotation, approach lanes, center-line clearance, and clipped-edge rejection passed.`);
