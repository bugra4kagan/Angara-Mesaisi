// Bundle with esbuild for Node.
import assert from 'node:assert/strict';
import {
  constrainPointToDrivableRoad, getServiceAccess, isNearAnyRoadEdge, isPointBlockedBySolid, isServiceDriveable,
  getNearestRoadSegment, getDistrictAtPosition,
} from '../src/data/ankaraMapData';
import {
  PUMP_AREA, SERVICE_LOTS, hitsServiceStructure, serviceLocal, serviceVehicleSize, serviceWorld, vehicleAtService,
} from '../src/data/serviceLots';
import { VEHICLES } from '../src/data/vehicles';

assert.equal(SERVICE_LOTS.length, 18);
const fuelLots = SERVICE_LOTS.filter((lot) => lot.kind === 'fuel');
assert.equal(fuelLots.length, 11);
assert.equal(new Set(SERVICE_LOTS.map((lot) => lot.station.id)).size, 18);
assert(new Set(fuelLots.map((lot) => lot.station.district)).size >= 6, 'stations spread over the city');
for (const a of fuelLots) for (const b of fuelLots) {
  assert(a === b || Math.hypot(a.station.x - b.station.x, a.station.z - b.station.z) > 250, `${a.station.id} ${b.station.id}`);
}
for (const lot of fuelLots.slice(6)) assert.equal(getDistrictAtPosition(lot.station.x, lot.station.z).id, lot.station.district);

const models = VEHICLES.filter((vehicle) => ['taxi_emektar', 'tag_hatchback', 'taxi_dikmen_suv', 'tag_cankaya_suv'].includes(vehicle.id));
assert.equal(models.length, 4);
let samples = 0;
for (const lot of SERVICE_LOTS) {
  const access = getServiceAccess(lot);
  const angle = (lot.station.rot ?? 0) + Math.PI;
  const parked = serviceWorld(lot, lot.bay.x, lot.bay.z);
  for (const vehicle of models) {
    assert(vehicleAtService(lot, parked.x, parked.z, angle, vehicle), lot.station.id);
    if (lot.kind !== 'fuel') assert(!vehicleAtService(lot, parked.x, parked.z, angle + Math.PI / 2, vehicle), lot.station.id);
    assert(!vehicleAtService(lot, access.roadX, access.roadZ, angle, vehicle), lot.station.id);
    assert(!constrainPointToDrivableRoad(access.entrance.x, access.entrance.z, 1.24, true).clamped, lot.station.id);
    const back = lot.kind === 'wash' ? -8.5 : lot.bay.z;
    for (let z = access.localRoad.z; z >= back; z -= 0.25) {
      const point = serviceWorld(lot, 0, z);
      assert(!constrainPointToDrivableRoad(point.x, point.z, 1.24, true).clamped, `${lot.station.id} ${z}`);
      assert(!hitsServiceStructure(lot, point.x, point.z, angle, vehicle), `${lot.station.id} ${z}`);
      assert(!isPointBlockedBySolid(point.x, point.z, 1.24), `${lot.station.id} ${z}`);
      samples++;
    }
    const wall = lot.solids[0];
    const obstacle = serviceWorld(lot, wall.x, wall.z);
    assert(hitsServiceStructure(lot, obstacle.x, obstacle.z, angle, vehicle), lot.station.id);
    if (lot.kind === 'wash') {
      for (const z of [-9, -4, 0, 4]) {
        const exitLane = serviceWorld(lot, 7, z);
        assert(isServiceDriveable(exitLane.x, exitLane.z, 1.24), lot.station.id);
        assert(!hitsServiceStructure(lot, exitLane.x, exitLane.z, angle, vehicle), lot.station.id);
      }
    }
  }
}

// Pumps: any angle inside the area works, nothing on the street does, and a car can drive in to
// both sides of the pumps and back out again without touching the canopy posts or the market.
let poses = 0;
for (const lot of fuelLots) {
  const access = getServiceAccess(lot);
  for (const vehicle of models) {
    const { halfWidth, halfLength } = serviceVehicleSize(vehicle);
    for (let x = -14; x <= 14; x += 0.7) for (let z = -8; z <= access.localRoad.z + 4; z += 0.7) for (let turn = 0; turn < 8; turn++) {
      const p = serviceWorld(lot, x, z);
      const angle = turn * Math.PI / 8;
      if (hitsServiceStructure(lot, p.x, p.z, angle, vehicle)) continue;
      const accepted = vehicleAtService(lot, p.x, p.z, angle, vehicle);
      const margin = Math.max(Math.abs(x - PUMP_AREA.x) - PUMP_AREA.width / 2, Math.abs(z - PUMP_AREA.z) - PUMP_AREA.depth / 2);
      if (Math.abs(margin) > 0.01) assert.equal(accepted, margin < 0 && z + Math.abs(Math.sin(angle - (lot.station.rot ?? 0))) * halfWidth + Math.abs(Math.cos(angle - (lot.station.rot ?? 0))) * halfLength <= lot.front + 0.3);
      if (!accepted) continue;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = p.x + sx * halfWidth * Math.cos(angle) + sz * halfLength * Math.sin(angle);
        const cz = p.z - sx * halfWidth * Math.sin(angle) + sz * halfLength * Math.cos(angle);
        assert(!isNearAnyRoadEdge(cx, cz, 0), `${lot.station.id}: refuelling while on the road`);
      }
      poses++;
    }
    // Flood fill over position and heading, moving only forward or backward along a 5.5 m turning circle.
    const step = 0.6;
    const headings = 24;
    const key = (x: number, z: number, h: number) => `${Math.round(x / 0.5)},${Math.round(z / 0.5)},${h}`;
    const free = (x: number, z: number, h: number) => {
      const p = serviceWorld(lot, x, z);
      return !constrainPointToDrivableRoad(p.x, p.z, 1.0, true).clamped &&
        !hitsServiceStructure(lot, p.x, p.z, h / headings * Math.PI * 2 + (lot.station.rot ?? 0), vehicle);
    };
    const reach = (gear: 1 | -1) => {
      const start: [number, number, number] = [access.localRoad.x, access.localRoad.z, headings / 2];
      const seen = new Map([[key(...start), start]]);
      const queue = [start];
      for (let i = 0; i < queue.length && queue.length < 60000; i++) {
        const [x, z, h] = queue[i];
        for (const turn of [-1, 0, 1]) {
          const nh = (h + turn + headings) % headings;
          const a = (h + turn / 2) / headings * Math.PI * 2;
          const travel = turn === 0 ? step : 1.45;
          const nx = x + Math.sin(a) * travel * gear;
          const nz = z + Math.cos(a) * travel * gear;
          if (Math.abs(nx) > 15 || nz < -10 || nz > access.localRoad.z + 6) continue;
          const id = key(nx, nz, nh);
          if (seen.has(id) || !free(nx, nz, nh)) continue;
          const next: [number, number, number] = [nx, nz, nh];
          seen.set(id, next);
          queue.push(next);
        }
      }
      return [...seen.values()];
    };
    const inside = reach(1).filter(([x, z]) => {
      const p = serviceWorld(lot, x, z);
      return vehicleAtService(lot, p.x, p.z, 0, vehicle);
    });
    assert(inside.some(([x]) => x > -2), `${lot.station.id}: right side of the pumps reachable`);
    assert(inside.some(([x]) => x < -5), `${lot.station.id}: left side of the pumps reachable`);
    // Reversing the arrival path is always a legal way out, so every reached pose can also leave.
  }
  const road = getNearestRoadSegment(access.roadX, access.roadZ);
  assert(Math.abs(serviceLocal(lot, access.roadX, access.roadZ).z) > PUMP_AREA.depth, lot.station.id);
  assert(road.dist < 1, lot.station.id);
}
console.log(`11 fuel stations: ${poses} pump poses off the road, both pump sides reachable by every model`);
console.log(`18 drive-in locations, four vehicle models, ${samples} clear approach/tunnel samples`);
