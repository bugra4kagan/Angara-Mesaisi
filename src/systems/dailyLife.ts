// Driver energy, rest spots and daily rent. Pure rules: no timers, no real-world waiting, no purchases.
import { getPropertyById } from '../data/bossProgression';
import { getNearestRoadSegment } from '../data/ankaraMapData';
import type { BossCareerState, PropertyCategory, PropertyDef } from '../types/game';

export const ENERGY_PER_HOUR = 5; // a rested driver lasts about 20 in-game hours
export const TIRED_BELOW = 25;
export const MAX_UNPAID_RENT_DAYS = 3;
export const MAX_REST_HOURS = 10;
const HOME_VISIT_RADIUS = 14;

export type RestSpotKind = 'home' | 'lounge' | 'car';
export interface RestSpot {
  kind: RestSpotKind;
  label: string;
  perHour: number;
  /** Energy this spot can bring the driver up to. */
  cap: number;
  costPerHour: number;
}

const HOME_REST_PER_HOUR: Record<PropertyCategory, number> = {
  old_apartment: 14, apartment: 16, detached_house: 18, complex: 19, luxury_apartment: 20, residence: 23, villa: 27,
};

export const CAR_REST: RestSpot = { kind: 'car', label: 'Araçta kestir', perHour: 8, cap: 65, costPerHour: 0 };
export const LOUNGE_REST: RestSpot = { kind: 'lounge', label: 'İstasyon dinlenme odası', perHour: 12, cap: 90, costPerHour: 8 };

export function homeRestSpot(property: PropertyDef): RestSpot {
  return { kind: 'home', label: property.name, perHour: HOME_REST_PER_HOUR[property.category], cap: 100, costPerHour: 0 };
}

export function getEnergy(boss: Pick<BossCareerState, 'energy'>): number {
  return typeof boss.energy === 'number' && Number.isFinite(boss.energy) ? Math.max(0, Math.min(100, boss.energy)) : 100;
}

/** 1 when rested; falls gently to 0.86 for an exhausted driver, who can always keep driving. */
export function fatigueFactor(energy: number): number {
  return energy >= TIRED_BELOW ? 1 : 0.86 + 0.14 * (energy / TIRED_BELOW);
}

/** Whole hours needed to get as rested as this spot allows (0 when resting here would not help). */
export function hoursToRest(spot: RestSpot, energy: number): number {
  return Math.max(0, Math.min(MAX_REST_HOURS, Math.ceil((spot.cap - energy) / spot.perHour - 1e-6)));
}

export function restQuote(spot: RestSpot, energy: number, hours: number): { hours: number; cost: number; energyAfter: number } {
  const used = Math.max(0, Math.min(hoursToRest(spot, energy), Math.floor(hours)));
  return { hours: used, cost: used * spot.costPerHour, energyAfter: Math.max(energy, Math.min(spot.cap, energy + used * spot.perHour)) };
}

/** Homes the driver can currently use: everything owned plus the rented one. */
export function getDriverHomes(boss: BossCareerState): PropertyDef[] {
  return [...new Set([...boss.ownedPropertyIds, boss.rentedPropertyId])]
    .map((id) => (id ? getPropertyById(id) : undefined))
    .filter((home): home is PropertyDef => Boolean(home));
}

const accessCache = new Map<string, { x: number; z: number; signX: number; signZ: number }>();
/** Kerb-side stopping point in front of a property, and where its house sign stands. */
export function getHomeAccess(property: PropertyDef): { x: number; z: number; signX: number; signZ: number } {
  let access = accessCache.get(property.id);
  if (!access) {
    const road = getNearestRoadSegment(property.x, property.z);
    const dx = property.x - road.projX;
    const dz = property.z - road.projZ;
    const len = Math.hypot(dx, dz);
    const nx = len > 0.5 ? dx / len : -(road.edge.bz - road.edge.az) / road.edge.length;
    const nz = len > 0.5 ? dz / len : (road.edge.bx - road.edge.ax) / road.edge.length;
    const side = road.edge.width / 2 + 1.1;
    access = { x: road.projX, z: road.projZ, signX: road.projX + nx * side, signZ: road.projZ + nz * side };
    accessCache.set(property.id, access);
  }
  return access;
}

export function findHomeAt(boss: BossCareerState, x: number, z: number, radius = HOME_VISIT_RADIUS): PropertyDef | null {
  let best: PropertyDef | null = null;
  let bestDist = radius;
  for (const home of getDriverHomes(boss)) {
    const access = getHomeAccess(home);
    const dist = Math.hypot(access.x - x, access.z - z);
    if (dist <= bestDist) { best = home; bestDist = dist; }
  }
  return best;
}

export interface RentSettlement { property: PropertyDef; paid: number; unpaidDays: number; leaseEnded: boolean }

/** One in-game day of rent. Money never goes negative; after three missed days the lease simply ends. */
export function settleDailyRent(boss: BossCareerState, money: number): RentSettlement | null {
  const property = boss.rentedPropertyId && !boss.ownedPropertyIds.includes(boss.rentedPropertyId)
    ? getPropertyById(boss.rentedPropertyId) : undefined;
  if (!property || property.rentPerDay === null) return null;
  const owed = Math.max(0, Math.floor(boss.unpaidRentDays ?? 0)) + 1;
  const days = Math.min(owed, Math.max(0, Math.floor(money / property.rentPerDay)));
  const unpaidDays = owed - days;
  const leaseEnded = unpaidDays >= MAX_UNPAID_RENT_DAYS;
  boss.unpaidRentDays = leaseEnded ? 0 : unpaidDays;
  if (leaseEnded) {
    boss.rentedPropertyId = null;
    if (boss.homePropertyId === property.id) boss.homePropertyId = boss.ownedPropertyIds[boss.ownedPropertyIds.length - 1] ?? null;
  }
  return { property, paid: days * property.rentPerDay, unpaidDays, leaseEnded };
}
