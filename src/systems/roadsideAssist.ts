// Optional paid roadside help: a service truck drives to the stopped player, then repairs on the spot or tows.
import { computeShortestRoute, getNearestRoadSegment, getServiceAccess, OSM_ADJ, OSM_NODES } from '../data/ankaraMapData';
import { SERVICE_LOTS, type ServiceLot } from '../data/serviceLots';
import { computeRepairCost, VEHICLE_CALLOUT_FEE } from '../data/bossProgression';
import { computeRefuelQuote } from '../data/livingCity';
import type { VehicleDef } from '../types/game';

export type AssistKind = 'repair' | 'tow';
export const ASSIST_FUEL_TARGET = 20;
export const ASSIST_DAMAGE_TARGET = 30;
const TRUCK_SPEED = 19;
const LANE_OFFSET = 2.1;

export interface AssistQuote {
  kind: AssistKind;
  cost: number;
  damageAfter: number;
  fuelAfter: number;
  shop: ServiceLot | null;
  /** False when the vehicle needs nothing this service provides. */
  useful: boolean;
}

function nearestShop(x: number, z: number): { lot: ServiceLot; dist: number } {
  return SERVICE_LOTS.filter((lot) => lot.kind === 'repair')
    .map((lot) => { const { entrance } = getServiceAccess(lot); return { lot, dist: Math.hypot(entrance.x - x, entrance.z - z) }; })
    .sort((a, b) => a.dist - b.dist)[0];
}

export function quoteAssist(kind: AssistKind, vehicle: VehicleDef, damage: number, fuel: number, x: number, z: number): AssistQuote {
  if (kind === 'tow') {
    const shop = nearestShop(x, z);
    return {
      kind, cost: VEHICLE_CALLOUT_FEE + Math.round(shop.dist * 0.05), damageAfter: damage, fuelAfter: fuel,
      shop: shop.lot, useful: shop.dist > 25,
    };
  }
  // Same work as a garage at 1.25× its price plus the call-out, so driving to a garage stays the cheaper choice.
  const points = Math.max(0, damage - ASSIST_DAMAGE_TARGET);
  const fix = points > 0 ? computeRepairCost(vehicle, points, 'full').cost * 1.25 : 0;
  const fuelAfter = Math.max(fuel, ASSIST_FUEL_TARGET);
  const fullTank = computeRefuelQuote(vehicle, 0, 'full', 0.62).cost;
  const fuelCost = (fuelAfter - fuel) / 100 * fullTank * 1.25;
  return {
    kind, cost: VEHICLE_CALLOUT_FEE + Math.round(fix + fuelCost), damageAfter: Math.min(damage, ASSIST_DAMAGE_TARGET),
    fuelAfter, shop: null, useful: points > 0.5 || fuelAfter - fuel > 0.5,
  };
}

export interface AssistTruck { x: number; z: number; angle: number; speed: number; working: boolean }

/** Moves the truck along real roads: arrive beside the player, wait for the work, then drive off. */
export class AssistDrive {
  readonly truck: AssistTruck = { x: 0, z: 0, angle: 0, speed: 0, working: false };
  private readonly points: Array<{ x: number; z: number }>;
  private readonly stops: number[] = [0];
  private travelled = 0;
  private readonly stopAt: number;

  constructor(playerX: number, playerZ: number) {
    let best = { score: Infinity, node: 0 };
    for (let i = 0; i < OSM_NODES.length; i++) {
      const d = Math.hypot(OSM_NODES[i].x - playerX, OSM_NODES[i].z - playerZ);
      if (d < 75 || d > 190 || !OSM_ADJ[i].length) continue;
      const score = Math.abs(d - 105);
      if (score < best.score) best = { score, node: i };
    }
    const from = OSM_NODES[best.node];
    // Routes end at junctions, so finish along the player's own street.
    const road = getNearestRoadSegment(playerX, playerZ);
    const legs = [road.edge.u, road.edge.v].map((node) => {
      const { x, z } = OSM_NODES[node];
      const points: Array<{ x: number; z: number }> = [...computeShortestRoute(from.x, from.z, x, z).points, { x, z }, { x: road.projX, z: road.projZ }];
      const length = points.reduce((sum, p, i) => i === 0 ? 0 : sum + Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z), 0);
      return { points, length };
    });
    const toPlayer = (legs[0].length <= legs[1].length ? legs[0] : legs[1]).points;
    this.points = toPlayer.filter((p, i) => i === 0 || Math.hypot(p.x - toPlayer[i - 1].x, p.z - toPlayer[i - 1].z) > 0.05);
    for (let i = 1; i < this.points.length; i++) {
      this.stops.push(this.stops[i - 1] + Math.hypot(this.points[i].x - this.points[i - 1].x, this.points[i].z - this.points[i - 1].z));
    }
    // Stop one truck length short of the point on the route closest to the player.
    let nearest = { d: Infinity, s: 0 };
    for (let s = 0; s <= this.length; s += 0.5) {
      const p = this.at(s);
      const d = Math.hypot(p.x - playerX, p.z - playerZ);
      if (d < nearest.d) nearest = { d, s };
    }
    this.stopAt = Math.max(0, nearest.s - Math.max(0, 7.5 - Math.max(0, nearest.d - 2)));
    this.place();
  }

  private get length(): number { return this.stops[this.stops.length - 1]; }

  private at(s: number): { x: number; z: number; dx: number; dz: number } {
    let i = 1;
    while (i < this.stops.length - 1 && this.stops[i] < s) i++;
    const a = this.points[i - 1];
    const b = this.points[i] ?? a;
    const len = Math.max(0.01, (this.stops[i] ?? 0) - this.stops[i - 1]);
    const t = Math.max(0, Math.min(1, (s - this.stops[i - 1]) / len));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len };
  }

  private place(dt = 1): void {
    const p = this.at(this.travelled);
    const target = Math.atan2(p.dx, p.dz);
    const turn = Math.atan2(Math.sin(target - this.truck.angle), Math.cos(target - this.truck.angle));
    this.truck.angle += dt >= 1 ? turn : turn * (1 - Math.exp(-7 * dt));
    this.truck.x = p.x - Math.cos(this.truck.angle) * LANE_OFFSET;
    this.truck.z = p.z + Math.sin(this.truck.angle) * LANE_OFFSET;
  }

  get etaSec(): number { return Math.max(0, (this.stopAt - this.travelled) / TRUCK_SPEED); }

  /** Returns true once the truck stands at the player. */
  approach(dt: number): boolean {
    const left = this.stopAt - this.travelled;
    if (left <= 0.15) { this.truck.speed = 0; return true; }
    this.truck.speed = Math.min(TRUCK_SPEED, 2 + left * 1.3);
    this.travelled = Math.min(this.stopAt, this.travelled + this.truck.speed * dt);
    this.place(dt);
    return false;
  }
}
