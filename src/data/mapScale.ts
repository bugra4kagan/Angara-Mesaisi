// The OSM generator uses 0.30 world units per metre in central Ankara.
// The outer map is compressed, so this is the shared gameplay scale.
export const WORLD_UNITS_PER_KM = 300;

export function worldDistToKm(worldDistance: number): number {
  return Math.max(0, worldDistance) / WORLD_UNITS_PER_KM;
}
