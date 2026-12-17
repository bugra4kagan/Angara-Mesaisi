import { isPointInsideOtherRoad, type OsmEdge } from '../data/ankaraMapData';

export const CROSSWALK_HALF_DEPTH = 1.05;
export const CROSSWALK_STRIPE_WIDTH = 0.64;
const STOP_OFFSET = 1.95;
const STOP_HALF_DEPTH = 0.2;

export function findCrosswalk(
  edge: OsmEdge,
  start: number,
  end: number,
  approach: 1 | -1,
  isOnAsphalt: (x: number, z: number) => boolean,
) {
  const tx = (edge.bx - edge.ax) / edge.length;
  const tz = (edge.bz - edge.az) / edge.length;
  const stripeLimit = edge.width / 2 - 0.42;
  const stripeCount = Math.max(4, Math.round((2 * stripeLimit - CROSSWALK_STRIPE_WIDTH) / 1.42) + 1);
  const pitch = (2 * stripeLimit - CROSSWALK_STRIPE_WIDTH) / (stripeCount - 1);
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
  for (let shift = 0; shift <= 3; shift += 0.75) {
    const center = approach === 1 ? start + 1.7 + shift : end - 1.7 - shift;
    const stop = center + approach * STOP_OFFSET;
    const inner = center + approach * (STOP_OFFSET + STOP_HALF_DEPTH + 0.65);
    if (inner < start || inner > end) break;
    if (!clear(center - CROSSWALK_HALF_DEPTH, center + CROSSWALK_HALF_DEPTH, -stripeLimit, stripeLimit)) continue;
    // Traffic travelling towards u runs along -T and uses -R. The approach to v uses +R.
    const stopLeft = approach === 1 ? -stripeLimit : 0.35;
    const stopRight = approach === 1 ? -0.35 : stripeLimit;
    return {
      center, stripeCount, pitch, stripeLimit, inner,
      stopLine: clear(stop - STOP_HALF_DEPTH, stop + STOP_HALF_DEPTH, stopLeft, stopRight)
        ? { from: stop - STOP_HALF_DEPTH, to: stop + STOP_HALF_DEPTH, left: stopLeft, right: stopRight }
        : null,
    };
  }
  return null;
}
