// Bundle with esbuild for Node. Store proofs below are fixtures for the server ports.
import assert from 'node:assert/strict';
import { buildCosmeticPreview, CUSTOM_PARTS } from '../src/data/customization';
import { canUseCosmeticPortrait, OFFICIAL_TEST_REWARDED_AD_UNITS, PREMIUM_COSMETIC_PRODUCTS } from '../src/data/monetizationCatalog';
import { getMonetizationConfig, MonetizationManager, SandboxStoreBillingAdapter } from '../src/systems/monetization';
import { createDefaultCustomization, createDefaultProfile, hydrateExternalProfile, switchCareerProfile, syncProfileToActiveCareer } from '../src/systems/storage';
import {
  createCosmeticVerificationService, type CosmeticVerificationPorts,
  type VerifiedCosmeticClaim, type VerifiedStorePurchase,
} from '../server/cosmeticVerification';

assert.equal(getMonetizationConfig().productionEnabled, false);
assert.equal(PREMIUM_COSMETIC_PRODUCTS.length, 4);
assert.equal(new Set(PREMIUM_COSMETIC_PRODUCTS.map((pack) => pack.androidSku)).size, 4);
assert.match(OFFICIAL_TEST_REWARDED_AD_UNITS.android, /^ca-app-pub-3940256099942544\//);
assert.match(OFFICIAL_TEST_REWARDED_AD_UNITS.ios, /^ca-app-pub-3940256099942544\//);
const demoStorage = new Map<string, string>();
const demoLedger = {
  getItem: (key: string) => demoStorage.get(key) ?? null,
  setItem: (key: string, value: string) => demoStorage.set(key, value),
};
const billing = new SandboxStoreBillingAdapter(demoLedger);
const store = new MonetizationManager({ billingAdapter: billing, onlineChecker: () => true });
const profile = createDefaultProfile();
const stock = createDefaultCustomization();
const initialWallet = profile.money;
const initialCars = [...profile.unlockedVehicles];
for (const pack of PREMIUM_COSMETIC_PRODUCTS) {
  assert(pack.unlockPartIds.every((id) => CUSTOM_PARTS.some((part) => part.id === id && part.premiumPackId === pack.productId)));
  const snapshot = JSON.stringify(profile);
  const preview = buildCosmeticPreview(stock, pack.unlockPartIds);
  assert.notDeepEqual(preview, stock);
  assert.deepEqual(preview.ownedIds, stock.ownedIds);
  assert.equal(JSON.stringify(profile), snapshot);
  assert.equal((await store.purchaseCosmeticPack(profile, pack.productId)).status, 'purchased');
  assert.equal((await store.purchaseCosmeticPack(profile, pack.productId)).status, 'already_owned');
  for (const career of ['taxi', 'tag'] as const) {
    assert(pack.unlockPartIds.every((id) => profile.careers![career].customization.ownedIds.includes(id)));
  }
}
assert.equal(profile.money, initialWallet);
assert.deepEqual(profile.unlockedVehicles, initialCars);
assert(canUseCosmeticPortrait('driver_premium_ulus', profile.monetization!.ownedCosmeticPacks));
assert(!canUseCosmeticPortrait('driver_premium_kizilay', []));
profile.driverPortraitId = 'driver_premium_ulus';
profile.monetization!.equippedPortraitFrame = 'frame_ankara_sunset';
profile.customization = buildCosmeticPreview(profile.customization!, ['rim_angara_gold_pro']);
switchCareerProfile(profile, 'tag');
profile.customization = buildCosmeticPreview(profile.customization!, ['rim_bronze_mesh']);
syncProfileToActiveCareer(profile);
const reloaded = hydrateExternalProfile(JSON.parse(JSON.stringify(profile)));
assert.equal(reloaded.driverPortraitId, 'driver_premium_ulus');
assert.equal(reloaded.monetization!.equippedPortraitFrame, 'frame_ankara_sunset');
assert.equal(reloaded.customization!.equippedRim, 'rim_bronze_mesh');
switchCareerProfile(reloaded, 'taxi');
assert.equal(reloaded.customization!.equippedRim, 'rim_angara_gold_pro');

const restored = createDefaultProfile();
const restartedBilling = new SandboxStoreBillingAdapter(demoLedger);
const restarted = new MonetizationManager({ billingAdapter: restartedBilling, onlineChecker: () => true });
const restoration = await restarted.restoreCosmeticPurchases(restored);
assert.equal(restoration.restoredProductIds.length, 4);
assert.equal((await restarted.restoreCosmeticPurchases(restored)).restoredProductIds.length, 0);
const { receipts } = await restartedBilling.restorePurchases();
assert(!((await restartedBilling.verifyReceipt({ ...receipts[0], platform: 'ios' })).valid));
assert(!((await restartedBilling.verifyReceipt({ ...receipts[0], transactionId: 'sandbox_tx_forged' })).valid));

const orphan = createDefaultProfile();
orphan.customization = buildCosmeticPreview(orphan.customization!, ['rim_angara_gold_pro']);
orphan.customization.ownedIds.push('rim_angara_gold_pro');
orphan.driverPortraitId = 'driver_premium_ulus';
store.syncCosmeticEntitlements(orphan);
assert.equal(orphan.customization.equippedRim, 'rim_stock');
assert(!orphan.customization.ownedIds.includes('rim_angara_gold_pro'));
assert.equal(orphan.driverPortraitId, undefined);
console.log('Four cosmetic packs, both careers, preview isolation, demo restoration, save compatibility and receipt rejection passed.');

const account = { uid: 'player-1', binding: 'server-issued-token-1' };
const good: VerifiedStorePurchase = {
  transactionId: 'store-orig-1', environment: 'store_test', provider: 'apple_app_store',
  appId: 'com.bugrakagan.angaramesaisi', sku: PREMIUM_COSMETIC_PRODUCTS[0].iosProductId,
  binding: account.binding, status: 'owned', verifiedAt: 1,
};
const rows = new Map<string, VerifiedCosmeticClaim>();
let fixture: VerifiedStorePurchase | null = good;
const ports: CosmeticVerificationPorts = {
  verify: async (_provider, proof) => proof === 'test-proof' ? fixture : null,
  record: async (claim) => {
    const key = [claim.environment, claim.provider, claim.transactionId].join('/');
    const prior = rows.get(key);
    if (prior && (claim.uid !== prior.uid || claim.productId !== prior.productId)) return 'owner_conflict';
    if (!prior || claim.verifiedAt > prior.verifiedAt) rows.set(key, claim);
    return 'accepted';
  },
  listOwned: async (uid, env) => [...rows.values()].filter((row) =>
    row.environment === env && row.uid === uid && row.status === 'owned').map((row) => row.productId),
};
const verifier = createCosmeticVerificationService('store_test', ports);
const production = createCosmeticVerificationService('production', ports);
const request = { provider: 'apple_app_store', proof: 'test-proof' } as const;
assert.equal(await production.verify(account, request.provider, request.proof), 'rejected');
assert.equal(await verifier.verify(account, request.provider, 'sandbox_sig_forged'), 'rejected');
assert.equal(await verifier.verify(account, request.provider, request.proof), 'owned');
assert.equal(await verifier.verify(account, request.provider, request.proof), 'owned');
assert.equal(rows.size, 1);
assert.equal(await verifier.verify({ uid: 'another-account', binding: account.binding }, request.provider, request.proof), 'rejected');
assert.equal(await verifier.verify({ ...account, binding: 'wrong' }, request.provider, request.proof), 'rejected');
assert.deepEqual((await verifier.restore(account, [request])).productIds, [PREMIUM_COSMETIC_PRODUCTS[0].productId]);
fixture = { ...good, status: 'pending', verifiedAt: 2 };
assert.equal(await verifier.verify(account, request.provider, request.proof), 'pending');
fixture = { ...good, status: 'revoked', verifiedAt: 3 };
assert.deepEqual((await verifier.restore(account, [request])).productIds, []);
fixture = good;
assert.deepEqual((await verifier.restore(account, [request])).productIds, []);
console.log('Server verification contract passed environment isolation, ownership checks, replay, pending, revocation and restore.');
