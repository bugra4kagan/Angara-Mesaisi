// From the repo root:
// npx --no-install esbuild scripts/verify-critical-stability.ts --bundle --platform=node --format=esm --outfile=/tmp/angara-stability.mjs
// node /tmp/angara-stability.mjs
// Firebase operations below use mocks.
import assert from 'node:assert/strict';
import {
  computeShortestRoute,
  isPointBlockedBySolid,
  KIZILAY_START_POS,
} from '../src/data/ankaraMapData';
import { REPAIR_SHOPS } from '../src/data/bossProgression';
import {
  CAR_WASHES, clampPercent, computeCleanlinessLoss, computeFuelStepDrain,
  computeMaintenanceWear, FUEL_STATIONS, getVehicleCleanliness, getVehicleFuel,
  getVehicleMaintenance,
} from '../src/data/livingCity';
import { worldDistToKm } from '../src/data/mapScale';
import { VEHICLES } from '../src/data/vehicles';
import { PREMIUM_COSMETIC_PRODUCTS } from '../src/data/monetizationCatalog';
import {
  getMonetizationConfig, MonetizationManager, SandboxStoreBillingAdapter,
} from '../src/systems/monetization';
import {
  createDefaultProfile, evaluateSaveConflict, hasLocalSafetyBackup, loadProfile,
  loadSaveEnvelope, mergeProfilesSmart, saveProfile, switchCareerProfile,
} from '../src/systems/storage';
import type { SaveEnvelope } from '../src/types/game';

const taxi = VEHICLES.filter((vehicle) => vehicle.id.startsWith('taxi_')).slice(0, 3);
const tag = VEHICLES.filter((vehicle) => vehicle.id.startsWith('tag_')).slice(0, 3);
assert.equal(taxi.length + tag.length, 6);

for (const vehicle of [...taxi, ...tag]) {
  const outcomes = [30, 60, 120].map((fps) => {
    const duration = 20;
    const dt = 1 / fps;
    const movedWorldUnits = 300 / (duration * fps);
    let fuel = 100;
    let maintenance = 100;
    let cleanliness = 100;
    for (let frame = 0; frame < duration * fps; frame++) {
      const step = { vehicle, dt, movedWorldUnits, throttle: 1, nitroActive: false, weather: 'rain' as const };
      fuel = clampPercent(fuel - computeFuelStepDrain({ ...step, maintenancePct: maintenance }));
      maintenance = clampPercent(maintenance - computeMaintenanceWear(step));
      cleanliness = clampPercent(cleanliness - computeCleanlinessLoss(step));
    }
    return [fuel, maintenance, cleanliness];
  });
  for (const row of outcomes) {
    row.forEach((value, index) => {
      assert(value < 100 && value > 0);
      assert(Math.abs(value - outcomes[0][index]) < 1e-8);
    });
  }
  console.log(vehicle.id, '1 km losses at 30/60/120 FPS', outcomes[0].map((value) => (100 - value).toFixed(2)));
}

assert.equal(worldDistToKm(0), 0);
assert.equal(worldDistToKm(300), 1);
let collisionSamples = 0;
const locations = [...FUEL_STATIONS, ...CAR_WASHES, ...REPAIR_SHOPS];
assert.equal(locations.length, 13);
for (const station of locations) {
  const x = station.entryX ?? station.x;
  const z = station.entryZ ?? station.z;
  assert(!isPointBlockedBySolid(x, z), station.id);
  const route = computeShortestRoute(KIZILAY_START_POS.x, KIZILAY_START_POS.z, x, z);
  assert(route.points.length > 2 && route.points.every((point) => point.nodeId >= 0), station.id);
  assert.equal(route.distanceKm, worldDistToKm(route.distanceWorld));
  for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1];
    const b = route.points[i];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
    for (let j = 1; j <= steps; j++) {
      const t = j / steps;
      assert(!isPointBlockedBySolid(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), station.id);
      collisionSamples++;
    }
  }
}
console.log(locations.length, 'service locations,', collisionSamples, 'collision samples');

const storage = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
};
Object.assign(globalThis, { localStorage, window: { localStorage, addEventListener() {} } });
for (const career of ['taxi', 'tag'] as const) {
  storage.clear();
  const legacy = createDefaultProfile();
  const { careers: _careers, ...singleSlot } = legacy;
  localStorage.setItem('ankara_mesaisi_save_v2', JSON.stringify({ ...singleSlot, preferredCareer: career, money: 1234 }));
  const migrated = loadProfile();
  const otherCareer = career === 'taxi' ? 'tag' : 'taxi';
  assert.equal(migrated.careers![career].money, 1234);
  assert.notEqual(migrated.careers![otherCareer].money, 1234);
  const models = career === 'taxi' ? taxi : tag;
  const boss = migrated.boss!;
  boss.vehicleFuel = { [models[0].id]: 93.1234, [models[1].id]: 71.9876 };
  boss.vehicleMaintenance = { [models[0].id]: 98.1234 };
  boss.vehicleCleanliness = { [models[0].id]: 97.4321 };
  saveProfile(migrated);
  const other = switchCareerProfile(loadProfile(), otherCareer);
  assert.deepEqual(other.boss!.vehicleFuel, {});
  saveProfile(other);
  const restored = switchCareerProfile(loadProfile(), career);
  assert.equal(getVehicleFuel(restored.boss, models[0].id), 93.1234);
  assert.equal(getVehicleFuel(restored.boss, models[1].id), 71.9876);
  assert.equal(getVehicleMaintenance(restored.boss, models[0].id), 98.1234);
  assert.equal(getVehicleCleanliness(restored.boss, models[0].id), 97.4321);
}
const taxiProgress = createDefaultProfile();
const tagProgress = createDefaultProfile();
taxiProgress.careers!.taxi.trips = 21;
tagProgress.careers!.tag.trips = 14;
const combined = mergeProfilesSmart(taxiProgress, tagProgress);
assert.equal(combined.careers!.taxi.trips, 21);
assert.equal(combined.careers!.tag.trips, 14);
console.log('Taxi and TAG legacy migration, isolation, merge, and vehicle persistence passed');

const { cloudAccount } = await import('../src/systems/cloudAccount');
const uid = 'test-user';
const auth = { currentUser: { uid, providerData: [] } };
type Document = { exists(): boolean; data(): SaveEnvelope | undefined };
let cloud: SaveEnvelope | undefined;
let changeBeforeWrite: SaveEnvelope | undefined;
let rejectBatch = false;
let rejectAuth = false;
let authDeletes = 0;
let deleted: string[] = [];
let remoteWrites: string[] = [];
const snapshot = (): Document => {
  const captured = structuredClone(cloud);
  return { exists: () => Boolean(captured), data: () => captured };
};
Object.assign(cloudAccount, {
  auth,
  db: {},
  state: { ...cloudAccount.getState(), configured: true, online: true },
  firebaseAuthMod: { deleteUser: async () => {
    if (rejectAuth) throw { code: 'auth/requires-recent-login' };
    authDeletes++;
  } },
  firestoreMod: {
    doc: (_db: object, ...parts: string[]) => parts.join('/'),
    getDocFromServer: async () => snapshot(),
    writeBatch: () => {
      const queued: string[] = [];
      return {
        delete: (path: string) => queued.push(path),
        commit: async () => {
          if (rejectBatch) throw Error('mock permission denial');
          deleted = queued;
          cloud = undefined;
        },
      };
    },
    runTransaction: async (_db: object, callback: (transaction: object) => Promise<void>) => {
      if (changeBeforeWrite) cloud = changeBeforeWrite;
      const writes = new Map<string, SaveEnvelope>();
      await callback({
        get: async () => snapshot(),
        set: (path: string, value: SaveEnvelope) => writes.set(path, structuredClone(value)),
      });
      remoteWrites = [...writes.keys()];
      cloud = writes.get(`users/${uid}/saves/profile`);
    },
  },
});

const local = loadSaveEnvelope();
const divergent = structuredClone(local);
divergent.profile.username = 'Different settings';
assert.equal(evaluateSaveConflict(local, divergent).action, 'conflict');
const reordered = structuredClone(local);
reordered.profile = Object.fromEntries(Object.entries(reordered.profile).reverse()) as typeof local.profile;
assert.equal(evaluateSaveConflict(local, reordered).action, 'in_sync');
cloud = divergent;
const conflict = (await cloudAccount.backupNow()).conflict!;
assert(conflict);
assert.equal(remoteWrites.length, 0);
auth.currentUser.uid = 'other-user';
assert.equal((await cloudAccount.resolveConflict(conflict, 'use_local')).ok, false);
auth.currentUser.uid = uid;
changeBeforeWrite = { ...divergent, revision: divergent.revision + 1 };
assert.equal((await cloudAccount.resolveConflict(conflict, 'use_local')).ok, false);
assert.equal(remoteWrites.length, 0);
assert.equal(cloud.revision, changeBeforeWrite.revision);
assert.equal(loadSaveEnvelope().revision, local.revision);
changeBeforeWrite = undefined;
const currentConflict = (await cloudAccount.backupNow()).conflict!;
assert(currentConflict);
assert((await cloudAccount.resolveConflict(currentConflict, 'use_local')).ok);
assert(hasLocalSafetyBackup());
assert.equal(cloud.revision, currentConflict.cloudRevision + 1);
assert.equal(remoteWrites.length, 2);
const localUpdate = loadProfile();
localUpdate.username = 'Updated locally';
saveProfile(localUpdate);
assert((await cloudAccount.backupNow()).ok);
assert.equal(cloud.profile.username, 'Updated locally');

rejectBatch = true;
assert.equal((await cloudAccount.deleteCloudAccount()).ok, false);
assert.equal(authDeletes, 0);
assert.equal(deleted.length, 0);
rejectBatch = false;
rejectAuth = true;
assert.equal((await cloudAccount.deleteCloudAccount()).ok, false);
assert.equal(authDeletes, 0);
assert.equal(deleted.length, 4);
assert.equal((await cloudAccount.backupNow()).ok, false);
rejectAuth = false;
assert((await cloudAccount.deleteCloudAccount()).ok);
assert.equal(authDeletes, 1);
assert.deepEqual(deleted, ['saves/profile', 'backups/snap_0', 'backups/snap_1', 'backups/snap_2'].map((path) => `users/${uid}/${path}`));
assert.equal(loadProfile().username, 'Updated locally');
console.log('Cloud conflict, transaction race, UID guard, deletion failures and retry passed');

assert.equal(getMonetizationConfig().productionEnabled, false);
const billing = new SandboxStoreBillingAdapter();
const productId = PREMIUM_COSMETIC_PRODUCTS[0].productId;
const { receipt } = await billing.purchaseProduct(productId);
assert(receipt && (await billing.verifyReceipt(receipt)).valid);
assert.equal((await billing.verifyReceipt({ ...receipt, platform: 'android' })).valid, false);
assert.equal((await billing.verifyReceipt({ ...receipt, transactionId: 'made-up' })).valid, false);
const profile = createDefaultProfile();
const manager = new MonetizationManager({
  onlineChecker: () => true,
  billingAdapter: billing,
  adAdapter: {
    name: 'mock_test',
    initialize: async () => true,
    showRewarded: async () => ({ completed: false, verificationToken: 'client_token' }),
  },
});
assert((await manager.purchaseCosmeticPack(profile, productId)).status === 'purchased');
profile.monetization!.consent.status = 'accepted_non_personalized';
profile.monetization!.consent.ageBracket = 'adult_18_plus';
let rewards = 0;
const guard = { isDriving: false, isDialogueOpen: false };
assert.equal((await manager.requestRewardedAd(profile, 'fuel_restore_25', guard, () => rewards++)).sandboxRewardGranted, false);
assert.equal(rewards, 0);
const sandbox = new MonetizationManager({ onlineChecker: () => true });
const day = new Date(2026, 0, 1);
for (let i = 0; i < 3; i++) {
  await sandbox.requestRewardedAd(profile, 'fuel_restore_25', guard, () => rewards++, day);
}
assert.equal(rewards, 2);
console.log('Sandbox receipts, forged reward rejection, and sandbox reward cap passed');
