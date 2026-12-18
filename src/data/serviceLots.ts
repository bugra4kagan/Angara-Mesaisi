import { REPAIR_SHOPS } from './bossProgression';
import { CAR_WASHES, FUEL_STATIONS } from './livingCity';
import type { CarWashDef, FuelStationDef, RepairShopDef, VehicleDef } from '../types/game';

type Box = { x: number; z: number; width: number; depth: number };
type Lot<K, S> = {
  kind: K;
  station: S;
  bay: Box;
  solids: readonly Box[];
  halfWidth: number;
  back: number;
  front: number;
};

export type ServiceLot = Lot<'fuel', FuelStationDef> | Lot<'wash', CarWashDef> | Lot<'repair', RepairShopDef>;
const fuelSolids: Box[] = [
  { x: -3.25, z: 0.45, width: 1.65, depth: 5.6 }, // pump island and pumps
  ...[-4.8, 4.8].flatMap((x) => [-0.9, 1.9].map((z) => ({ x, z, width: 0.86, depth: 0.86 }))),
  { x: 0, z: -7.1, width: 11.4, depth: 4.25 },
  { x: 9.2, z: 6.2, width: 2.45, depth: 0.7 },
];
/** Local area around the pumps and under the canopy where a stopped car can refuel, at any angle. */
export const PUMP_AREA: Box = { x: 0, z: 0.5, width: 15.4, depth: 8.4 };
const washSolids: Box[] = [
  ...[-3.6, 3.6].map((x) => ({ x, z: -0.8, width: 0.52, depth: 6.3 })),
  { x: -5.6, z: -2.6, width: 2.9, depth: 3.3 },
];
export const GARAGE_WALLS: readonly Box[] = [
  { x: -5.9, z: -3.2, width: 0.65, depth: 7.6 },
  { x: 5.9, z: -3.2, width: 0.65, depth: 7.6 },
  { x: 0, z: -6.8, width: 12.45, depth: 0.5 },
  { x: -4.6, z: 0.6, width: 2.75, depth: 0.45 },
  { x: 4.6, z: 0.6, width: 2.75, depth: 0.45 },
];

export const SERVICE_LOTS: ServiceLot[] = [
  ...FUEL_STATIONS.map((station) => ({
    kind: 'fuel' as const, station,
    bay: { x: 0, z: 0.45, width: 4.1, depth: 7.4 },
    solids: fuelSolids, halfWidth: 10.8, back: -9.4, front: 6.2,
  })),
  ...CAR_WASHES.map((station) => ({
    kind: 'wash' as const, station,
    bay: { x: 0, z: -0.8, width: 4.9, depth: 7.0 },
    solids: washSolids, halfWidth: 10, back: -13, front: 6.0,
  })),
  ...REPAIR_SHOPS.map((station) => ({
    kind: 'repair' as const, station,
    bay: { x: 0, z: -3.0, width: 5.4, depth: 7.1 },
    solids: GARAGE_WALLS, halfWidth: 8.4, back: -7.1, front: 6.2,
  })),
];

export function serviceLocal(lot: ServiceLot, x: number, z: number) {
  const { station } = lot;
  const s = Math.sin(station.rot ?? 0);
  const c = Math.cos(station.rot ?? 0);
  const dx = x - station.x;
  const dz = z - station.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export function serviceWorld(lot: ServiceLot, x: number, z: number) {
  const { station } = lot;
  const s = Math.sin(station.rot ?? 0);
  const c = Math.cos(station.rot ?? 0);
  return { x: station.x + x * c + z * s, z: station.z - x * s + z * c };
}

/** Bounds used by the chassis collision capsule and bay parking check. */
export function serviceVehicleSize(vehicle: VehicleDef) {
  return vehicle.style === 'vip' || vehicle.style === 'suv'
    ? { halfWidth: 1.24, halfLength: 2.55 }
    : { halfWidth: 1.11, halfLength: vehicle.style === 'hatchback' ? 1.95 : 2.35 };
}

export function vehicleInServiceBay(lot: ServiceLot, x: number, z: number, angle: number, vehicle: VehicleDef): boolean {
  const point = serviceLocal(lot, x, z);
  const heading = angle - (lot.station.rot ?? 0);
  const { halfWidth, halfLength } = serviceVehicleSize(vehicle);
  const sin = Math.abs(Math.sin(heading));
  const cos = Math.abs(Math.cos(heading));
  return cos >= 0.94 &&
    Math.abs(point.x - lot.bay.x) + cos * halfWidth + sin * halfLength <= lot.bay.width / 2 &&
    Math.abs(point.z - lot.bay.z) + sin * halfWidth + cos * halfLength <= lot.bay.depth / 2;
}

/** Fuel: anywhere in the pump area, with the whole car off the street. Wash and garage: inside the tunnel or building. */
export function vehicleAtService(lot: ServiceLot, x: number, z: number, angle: number, vehicle: VehicleDef): boolean {
  if (lot.kind !== 'fuel') return vehicleInServiceBay(lot, x, z, angle, vehicle);
  const point = serviceLocal(lot, x, z);
  const heading = angle - (lot.station.rot ?? 0);
  const { halfWidth, halfLength } = serviceVehicleSize(vehicle);
  const reach = Math.abs(Math.sin(heading)) * halfWidth + Math.abs(Math.cos(heading)) * halfLength;
  return point.z + reach <= lot.front + 0.3 &&
    Math.abs(point.x - PUMP_AREA.x) <= PUMP_AREA.width / 2 && Math.abs(point.z - PUMP_AREA.z) <= PUMP_AREA.depth / 2;
}

export function hitsServiceStructure(lot: ServiceLot, x: number, z: number, angle: number, vehicle: VehicleDef): boolean {
  const p = serviceLocal(lot, x, z);
  const heading = angle - (lot.station.rot ?? 0);
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const { halfWidth, halfLength } = serviceVehicleSize(vehicle);
  // Separating axes for a rotated vehicle footprint and each structural box.
  for (const box of lot.solids) {
    const dx = p.x - box.x;
    const dz = p.z - box.z;
    const hw = box.width / 2;
    const hd = box.depth / 2;
    if (Math.abs(dx) >= hw + halfWidth * Math.abs(cos) + halfLength * Math.abs(sin) ||
        Math.abs(dz) >= hd + halfWidth * Math.abs(sin) + halfLength * Math.abs(cos) ||
        Math.abs(dx * cos - dz * sin) >= halfWidth + hw * Math.abs(cos) + hd * Math.abs(sin) ||
        Math.abs(dx * sin + dz * cos) >= halfLength + hw * Math.abs(sin) + hd * Math.abs(cos)) continue;
    return true;
  }
  return false;
}
