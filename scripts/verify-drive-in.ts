// Bundle with esbuild for Node.
import assert from 'node:assert/strict';
import {
  constrainPointToDrivableRoad, getServiceAccess, isPointBlockedBySolid, isServiceDriveable,
} from '../src/data/ankaraMapData';
import { SERVICE_LOTS, hitsServiceStructure, serviceWorld, vehicleInServiceBay } from '../src/data/serviceLots';
import { VEHICLES } from '../src/data/vehicles';

assert.equal(SERVICE_LOTS.length, 13);
const models = VEHICLES.filter((vehicle) => ['taxi_emektar', 'tag_hatchback', 'taxi_dikmen_suv', 'tag_cankaya_suv'].includes(vehicle.id));
assert.equal(models.length, 4);
let samples = 0;
for (const lot of SERVICE_LOTS) {
  const access = getServiceAccess(lot);
  const angle = (lot.station.rot ?? 0) + Math.PI;
  const parked = serviceWorld(lot, lot.bay.x, lot.bay.z);
  for (const vehicle of models) {
    assert(vehicleInServiceBay(lot, parked.x, parked.z, angle, vehicle), lot.station.id);
    assert(!vehicleInServiceBay(lot, parked.x, parked.z, angle + Math.PI / 2, vehicle), lot.station.id);
    assert(!vehicleInServiceBay(lot, access.roadX, access.roadZ, angle, vehicle), lot.station.id);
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
console.log(`13 drive-in locations, four vehicle models, ${samples} clear approach/tunnel samples`);
