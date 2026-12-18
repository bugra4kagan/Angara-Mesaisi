// Bundle with esbuild for Node. This seeded shift model excludes ads and one-off mission rewards.
import assert from 'node:assert/strict';
import {
  ANKARA_PROPERTIES, computeBusinessShiftSettlement, createDefaultBossState, getBusinessTiers, TAXI_LICENSE_PRICE,
} from '../src/data/bossProgression';
import { computeShortestRoute, ANKARA_LANDMARKS, KIZILAY_START_POS } from '../src/data/ankaraMapData';
import {
  computeCarWashQuote, computeCleanlinessLoss, computeFuelStepDrain, computeMaintenanceServiceQuote,
  computeMaintenanceWear, computeRefuelQuote,
} from '../src/data/livingCity';
import { WORLD_UNITS_PER_KM } from '../src/data/mapScale';
import { VEHICLES, VEHICLE_CLASS_META } from '../src/data/vehicles';
import {
  affordableOperatingFee, computeRealisticRideTip, settleTaxiMeter, taxiMeterIncrement, TAXI_PLATE_FEES, TAXI_STAND_FEE,
} from '../src/systems/economy';

let seed = 981478;
function random(): number {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

const routes = ANKARA_LANDMARKS.flatMap((l) => {
  const route = computeShortestRoute(KIZILAY_START_POS.x, KIZILAY_START_POS.z, l.pickupX, l.pickupZ);
  const quoteKm = Math.max(0.8, Math.hypot(l.pickupX - KIZILAY_START_POS.x, l.pickupZ - KIZILAY_START_POS.z) / WORLD_UNITS_PER_KM);
  return route.distanceKm >= 0.8 && route.distanceKm <= 3.5 ? [{ km: route.distanceKm, quoteKm }] : [];
});
assert(routes.length >= 4);

const shifts = 500;
function simulate(legacy: boolean) {
  seed = 981478;
  for (const career of ['taxi', 'tag'] as const) {
    const models = VEHICLES.filter((v) => v.career === career);
    const classes = [models[0], models[2], models.at(-1)!];
    const totals = { gross: 0, tips: 0, fleetIncome: 0, fuel: 0, maintenance: 0, washing: 0, license: 0, stand: 0, rent: 0, business: 0, net: 0 };
    const starterNet: number[] = [];
    for (let shift = 0; shift < shifts; shift++) {
      const vehicle = classes[shift % 3];
      const difficulty = (['easy', 'medium', 'hard'] as const)[Math.floor(shift / 3) % 3];
      const trips = (difficulty === 'easy' ? 6 : difficulty === 'medium' ? 5 : 4) + Math.floor(random() * 2);
      const weather = random() < 0.28 ? 'rain' : 'clear';
      const cls = VEHICLE_CLASS_META[vehicle.vehicleClass!];
      const boss = createDefaultBossState(career);
      const hasBusiness = shift % 5 === 0 && vehicle !== classes[0];
      const ownsLicense = career === 'taxi' && hasBusiness;
      const spare = models.find((v) => v.id !== vehicle.id)!;
      if (hasBusiness) {
        boss.businessLevel = 1;
        boss.hiredDrivers.push({ id: 'model_driver', name: 'Model driver', career, assignedVehicleId: spare.id,
          skill: 1.03, shiftSalary: 110, totalEarned: 0 });
      }

      let gross = 0, tips = 0;
      let drain = 0;
      let wear = 0;
      let dirt = 0;
      for (let ride = 0; ride < trips; ride++) {
        const route = routes[Math.floor(random() * routes.length)];
        const seconds = route.km * (difficulty === 'hard' ? 65 : 53);
        const rushHour = random() < 0.32;
        const zoneMultiplier = rushHour ? 1.16 : 1;
        const quote = (52 + route.quoteKm * 43) * cls.fareMultiplier * zoneMultiplier;
        const meter = legacy
          ? Math.max(quote * 0.8, Math.round(38 + route.km * WORLD_UNITS_PER_KM * 0.56 + seconds * (rushHour ? 1.18 : 0.6)))
          : settleTaxiMeter(quote, 38 + taxiMeterIncrement(route.km, seconds, rushHour));
        const fare = career === 'taxi' ? meter : Math.round((42 + route.quoteKm * 35) * zoneMultiplier * cls.fareMultiplier);
        const tip = computeRealisticRideTip({ baseFare: fare, satisfaction: 84, crashCount: 0, hardBrakeCount: 1,
          chattedCount: 1, tipGenerosity: 1, vehicleTipBonus: vehicle.tipBonus ?? 0, rng: random }).tip;
        tips += tip;
        gross += Math.round(fare + tip);
        const drive = { vehicle, movedWorldUnits: (route.km + 0.35) * WORLD_UNITS_PER_KM, weather, nitroActive: false };
        wear += computeMaintenanceWear(drive);
        drain += computeFuelStepDrain({ ...drive, dt: seconds + 15, throttle: 0.55, maintenancePct: 100 - wear });
        dirt += computeCleanlinessLoss({ ...drive, dt: seconds + 15 });
      }

      // Price consumed resources at the station/service quote, including topping up multiple tanks if needed.
      const fuel = Math.floor(drain / 100) * computeRefuelQuote(vehicle, 0, 'full', 0.62).cost +
        computeRefuelQuote(vehicle, 100 - drain % 100, 'full', 0.62).cost;
      const maintenance = computeMaintenanceServiceQuote(vehicle, 100 - wear, 'full').cost;
      const washing = dirt > 20 ? computeCarWashQuote(vehicle, 100 - dirt, 'standard').cost : 0;
      const license = career === 'taxi' && !ownsLicense ? TAXI_PLATE_FEES[difficulty] * (legacy ? 5 : 4) : 0;
      const stand = career === 'taxi' && !hasBusiness ? TAXI_STAND_FEE * (legacy ? 4 : 3) : 0;
      const rent = shift % 7 === 0 ? ANKARA_PROPERTIES[0].rentPerShift! : 0;
      const settlement = computeBusinessShiftSettlement(career, boss, [vehicle.id, spare.id], vehicle.id);
      const fleetSettlements = hasBusiness ? (legacy ? 7 : Math.min(7, trips)) : 0;
      const fleetNet = legacy
        ? settlement.activeDrivers * Math.max(25, Math.min(175, settlement.net))
        : settlement.net;
      gross += (fleetNet + settlement.salaries + settlement.maintenance) * fleetSettlements;
      const business = (settlement.salaries + settlement.maintenance) * fleetSettlements;
      const net = gross - fuel - maintenance - washing - license - stand - rent - business;
      for (const [key, val] of Object.entries({ gross, tips, fleetIncome: fleetNet * fleetSettlements, fuel, maintenance, washing, license, stand, rent, business, net })) {
        totals[key as keyof typeof totals] += val;
      }
      if (vehicle === classes[0] && !rent) starterNet.push(net);
    }
    console.log(legacy ? 'before' : 'after', career, 'mean TL per shift',
      Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(v / shifts)])),
      'starter net range', Math.min(...starterNet), Math.max(...starterNet));
    if (!legacy) assert(Math.min(...starterNet) > 0);
    const upgrade = models.find((v) => v.price > 0)!;
    console.log(career, 'first upgrade', upgrade.price, 'license', career === 'taxi' ? TAXI_LICENSE_PRICE : 'exempt',
      'first business', getBusinessTiers(career)[1].price, 'entry property', ANKARA_PROPERTIES[0].buyPrice);
  }
}
simulate(true);
simulate(false);

assert.equal(affordableOperatingFee(8, 40), 8);
assert.equal(affordableOperatingFee(-20, 40), 0);
assert.equal(settleTaxiMeter(100, 1e6), 125);
const testBoss = createDefaultBossState('taxi');
testBoss.businessLevel = 3;
const base = { name: 'Test', career: 'taxi' as const, assignedVehicleId: 'taxi_ulus_klasik', skill: 1.05, shiftSalary: 100, totalEarned: 0 };
testBoss.hiredDrivers = [{ ...base, id: 'one' }, { ...base, id: 'two' }, { ...base, id: 'three', assignedVehicleId: 'tag_hatchback' }];
const result = computeBusinessShiftSettlement('taxi', testBoss, ['taxi_ulus_klasik', 'tag_hatchback'], 'taxi_emektar');
assert.equal(result.activeDrivers, 1);
assert(result.net > 0 && result.net <= 100);
