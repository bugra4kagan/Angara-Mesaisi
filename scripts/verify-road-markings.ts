// Bundle with esbuild for Node.
import assert from 'node:assert/strict';
import type { OsmEdge } from '../src/data/ankaraMapData';
import { CROSSWALK_HALF_DEPTH, CROSSWALK_STRIPE_WIDTH, findCrosswalk } from '../src/engine/roadMarkings';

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
      assert(Math.abs(width / 2 - crossing.stripeLimit - 0.42) < 1e-10);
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
console.log('Crossing dimensions, rotation, approach lanes, center-line clearance, and clipped-edge rejection passed.');
