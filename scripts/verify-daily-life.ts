// Energy, rest, daily rent and paid roadside help: balance, limits and save compatibility.
import assert from 'node:assert/strict';
import { ANKARA_PROPERTIES, computeRepairCost, createDefaultBossState, hydrateBossState } from '../src/data/bossProgression';
import { isNearAnyRoadEdge, OSM_EDGES, OSM_NODES } from '../src/data/ankaraMapData';
import { VEHICLES } from '../src/data/vehicles';
import {
  CAR_REST, ENERGY_PER_HOUR, LOUNGE_REST, MAX_UNPAID_RENT_DAYS, fatigueFactor, findHomeAt, getDriverHomes, getEnergy,
  getHomeAccess, homeRestSpot, restQuote, settleDailyRent,
} from '../src/systems/dailyLife';
import { AssistDrive, ASSIST_DAMAGE_TARGET, quoteAssist } from '../src/systems/roadsideAssist';

assert.equal(ANKARA_PROPERTIES.length, 32);
for (const career of ['taxi', 'tag'] as const) {
  // Saves from before this feature open rested, rent-free of arrears and with the same homes.
  const { energy: _energy, unpaidRentDays: _unpaid, ...older } = createDefaultBossState(career);
  const migrated = hydrateBossState(career, { ...older, ownedPropertyIds: ['prop_dikmen_flat'], homePropertyId: 'prop_dikmen_flat' });
  assert.equal(migrated.energy, 100);
  assert.equal(migrated.unpaidRentDays, 0);
  assert.deepEqual(migrated.ownedPropertyIds, ['prop_dikmen_flat']);
  assert.equal(hydrateBossState(career, { ...older, energy: 41.5 }).energy, 41.5);
  assert.equal(hydrateBossState(career, { ...older, energy: Number.NaN }).energy, 100);
  assert.equal(hydrateBossState(career, { ...older, energy: -8 }).energy, 0);
}

// Rest: better homes are faster, everybody has a free option, and nobody is ever stuck.
for (const home of ANKARA_PROPERTIES) {
  const spot = homeRestSpot(home);
  assert(spot.perHour > LOUNGE_REST.perHour && LOUNGE_REST.perHour > CAR_REST.perHour, home.id);
  assert.equal(restQuote(spot, 0, 99).energyAfter, 100, home.id);
  const access = getHomeAccess(home);
  assert(!isNearAnyRoadEdge(access.signX, access.signZ, 0), `${home.id}: sign on the road`);
  const boss = { ...createDefaultBossState('taxi'), ownedPropertyIds: [home.id] };
  assert.equal(findHomeAt(boss, access.x, access.z)?.id, home.id);
  assert.equal(findHomeAt(boss, access.x + 60, access.z), null);
  assert(home.rentPerDay === null || home.rentPerDay < home.buyPrice / 12, `${home.id}: rent balance`);
}
const rate = (id: string) => homeRestSpot(ANKARA_PROPERTIES.find((p) => p.category === id)!).perHour;
assert(rate('villa') > rate('residence') && rate('residence') > rate('apartment') && rate('apartment') > rate('old_apartment'));
assert.equal(CAR_REST.costPerHour, 0);
assert(restQuote(CAR_REST, 0, 99).energyAfter >= 60);
assert.deepEqual(restQuote(CAR_REST, 90, 5), { hours: 0, cost: 0, energyAfter: 90 });
assert(restQuote(LOUNGE_REST, 20, 99).cost <= 60);
assert.equal(fatigueFactor(100), 1);
assert(fatigueFactor(0) >= 0.85 && fatigueFactor(0) < 1);
assert(100 / ENERGY_PER_HOUR >= 16);

// Daily rent: paid once per day, arrears collected later, no debt, lease ends after three missed days.
const tenant = { ...createDefaultBossState('tag'), rentedPropertyId: 'prop_dikmen_flat', homePropertyId: 'prop_dikmen_flat' };
const rent = ANKARA_PROPERTIES.find((p) => p.id === 'prop_dikmen_flat')!.rentPerDay!;
assert.equal(settleDailyRent(tenant, 1000)!.paid, rent);
assert.equal(settleDailyRent(tenant, rent - 1)!.paid, 0);
assert.equal(tenant.unpaidRentDays, 1);
assert.equal(settleDailyRent(tenant, 1000)!.paid, rent * 2);
assert.equal(tenant.unpaidRentDays, 0);
for (let day = 1; day <= MAX_UNPAID_RENT_DAYS; day++) {
  const result = settleDailyRent(tenant, 0)!;
  assert.equal(result.paid, 0);
  assert.equal(result.leaseEnded, day === MAX_UNPAID_RENT_DAYS);
}
assert.equal(tenant.rentedPropertyId, null);
assert.equal(tenant.homePropertyId, null);
assert.equal(settleDailyRent(tenant, 500), null);
assert.deepEqual(getDriverHomes(tenant), []);
assert.equal(getEnergy({}), 100);

// Roadside help: always dearer than a garage for the same work, never offered when useless, truck reaches everyone.
for (const vehicle of VEHICLES) {
  for (const damage of [45, 70, 99]) {
    const quote = quoteAssist('repair', vehicle, damage, 100, 0, 0);
    assert(quote.useful && quote.damageAfter === ASSIST_DAMAGE_TARGET);
    assert(quote.cost > computeRepairCost(vehicle, damage - ASSIST_DAMAGE_TARGET, 'full').cost, vehicle.id);
  }
  assert(!quoteAssist('repair', vehicle, 10, 80, 0, 0).useful);
}
let drives = 0;
// Junctions, and points beside the middle of long streets.
const places = [
  ...OSM_NODES.filter((_, i) => i % 97 === 0).map(({ x, z }) => ({ x, z })),
  ...OSM_EDGES.filter((e) => e.length > 34).filter((_, i) => i % 9 === 0)
    .map((e) => ({ x: e.mx + Math.cos(e.angle) * 2, z: e.mz - Math.sin(e.angle) * 2 })),
];
for (let i = 0; i < places.length; i++) {
  const { x, z } = places[i];
  const drive = new AssistDrive(x, z);
  let seconds = 0;
  let last = { ...drive.truck };
  while (!drive.approach(1 / 30)) {
    seconds += 1 / 30;
    assert(Math.hypot(drive.truck.x - last.x, drive.truck.z - last.z) < 2.6, `place ${i}: truck jumped`);
    last = { ...drive.truck };
    assert(seconds < 60, `place ${i}: truck too slow`);
  }
  const gap = Math.hypot(drive.truck.x - x, drive.truck.z - z);
  assert(gap < 14 && gap > 2, `place ${i}: stops ${gap.toFixed(1)} from the player`);
  drives++;
}
console.log(`32 homes, rest and rent rules, ${VEHICLES.length} vehicles and ${drives} tow-truck drives verified`);
