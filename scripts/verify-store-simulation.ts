/** Simulated purchases and rewarded ads: every outcome, in the mock adapters only. No network, no real payment, no real ad. */
import { strict as assert } from 'node:assert';
import { PREMIUM_COSMETIC_PRODUCTS, REWARDED_PLACEMENTS } from '../src/data/monetizationCatalog';
import { createDefaultProfile, hydrateExternalProfile } from '../src/systems/storage';
import {
  getDailyRewardRemaining, getMonetizationConfig, MonetizationManager,
  SandboxRewardedAdAdapter, SandboxStoreBillingAdapter,
} from '../src/systems/monetization';
import type { PlayerProfile, RewardedAdPlacement } from '../src/types/game';

assert.equal(getMonetizationConfig().productionEnabled, false);

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
}
const ids = PREMIUM_COSMETIC_PRODUCTS.map((pack) => pack.productId);
assert.equal(ids.length, 4);
const storage = new MemoryStorage();
let online = true;
const billing = new SandboxStoreBillingAdapter(storage);
const shop = new MonetizationManager({ billingAdapter: billing, onlineChecker: () => online });
const owned = (p: PlayerProfile) => p.monetization!.ownedCosmeticPacks;
const ownsParts = (p: PlayerProfile, id: string) => {
  const parts = PREMIUM_COSMETIC_PRODUCTS.find((pack) => pack.productId === id)!.unlockPartIds;
  return (['taxi', 'tag'] as const).map((career) => parts.every((part) => p.careers![career].customization.ownedIds.includes(part)));
};

// ---- Purchases: cancel, failure, offline, rejected receipt and a crashing store never unlock anything, for each pack
const buyer = createDefaultProfile();
for (const id of ids) {
  for (const outcome of ['cancelled', 'failed'] as const) {
    billing.nextPurchaseOutcome = outcome;
    assert.equal((await shop.purchaseCosmeticPack(buyer, id)).status, outcome);
  }
  billing.nextPurchaseOutcome = 'purchased';
  online = false;
  assert.equal((await shop.purchaseCosmeticPack(buyer, id)).status, 'offline');
  assert.equal((await shop.restoreCosmeticPurchases(buyer)).ok, false);
  online = true;
  assert.deepEqual(owned(buyer), []);
  assert.deepEqual(buyer.monetization!.pendingPurchases, []);
  assert.deepEqual(ownsParts(buyer, id), [false, false]);
}
assert.equal((await shop.purchaseCosmeticPack(buyer, 'not_a_pack')).status, 'failed');
const unverified = new SandboxStoreBillingAdapter();
unverified.forceVerificationFailure = true;
const unverifiedShop = new MonetizationManager({ billingAdapter: unverified, onlineChecker: () => true });
assert.equal((await unverifiedShop.purchaseCosmeticPack(buyer, ids[0])).status, 'verification_failed');
assert.equal((await unverifiedShop.restoreCosmeticPurchases(buyer)).restoredProductIds.length, 0);
assert.deepEqual(owned(buyer), []);
const crashing = new SandboxStoreBillingAdapter();
crashing.purchaseProduct = async () => { throw new Error('store crashed'); };
crashing.restorePurchases = async () => { throw new Error('store crashed'); };
const crashingShop = new MonetizationManager({ billingAdapter: crashing, onlineChecker: () => true });
for (let i = 0; i < 2; i++) { // the second try must not be blocked by the first crash
  assert.match((await crashingShop.purchaseCosmeticPack(buyer, ids[0])).messageTr, /yanıt vermiyor/);
  assert.match((await crashingShop.restoreCosmeticPurchases(buyer)).messageTr, /yapılamadı/);
}

// ---- Pending: nothing unlocks while waiting; it survives a save and app restart; no second order; then approved for both careers
for (const id of ids) {
  billing.nextPurchaseOutcome = 'pending';
  billing.pendingDecision = 'waiting';
  const first = await shop.purchaseCosmeticPack(buyer, id);
  assert.equal(first.status, 'pending');
  billing.nextPurchaseOutcome = 'purchased';
  const again = await shop.purchaseCosmeticPack(buyer, id);
  assert.equal(again.status, 'pending');
  assert.equal(again.transactionId, first.transactionId);
  assert(!owned(buyer).includes(id));
  assert.deepEqual(ownsParts(buyer, id), [false, false]);
}
const savedPending = hydrateExternalProfile(JSON.parse(JSON.stringify(buyer)));
assert.equal(savedPending.monetization!.pendingPurchases.length, 4);
const reopenedBilling = new SandboxStoreBillingAdapter(storage);
const reopenedShop = new MonetizationManager({ billingAdapter: reopenedBilling, onlineChecker: () => true });
reopenedBilling.pendingDecision = 'waiting';
const still = await reopenedShop.restoreCosmeticPurchases(savedPending);
assert.deepEqual(still.restoredProductIds, []);
assert.equal(still.pendingProductIds.length, 4);
reopenedBilling.pendingDecision = 'approved';
const approved = await reopenedShop.restoreCosmeticPurchases(savedPending);
assert.deepEqual([...approved.restoredProductIds].sort(), [...ids].sort());
assert.deepEqual(approved.pendingProductIds, []);
for (const id of ids) assert.deepEqual(ownsParts(savedPending, id), [true, true]);
assert.equal((await reopenedShop.restoreCosmeticPurchases(savedPending)).restoredProductIds.length, 0);
assert.equal((await reopenedShop.purchaseCosmeticPack(savedPending, ids[0])).status, 'already_owned');
const reinstalled = createDefaultProfile();
assert.equal((await reopenedShop.restoreCosmeticPurchases(reinstalled)).restoredProductIds.length, 4);

// Declined, or forgotten by the store (older saves): the pack unlocks nothing and can be bought again
for (const forget of [false, true]) {
  const refused = createDefaultProfile();
  let desk = new SandboxStoreBillingAdapter();
  desk.nextPurchaseOutcome = 'pending';
  let refusedShop = new MonetizationManager({ billingAdapter: desk, onlineChecker: () => true });
  await refusedShop.purchaseCosmeticPack(refused, ids[1]);
  if (forget) {
    desk = new SandboxStoreBillingAdapter();
    refusedShop = new MonetizationManager({ billingAdapter: desk, onlineChecker: () => true });
  }
  desk.pendingDecision = 'declined';
  const answer = await refusedShop.restoreCosmeticPurchases(refused);
  assert.match(answer.messageTr, /onaylanmadı/);
  assert.deepEqual(owned(refused), []);
  assert.deepEqual(refused.monetization!.pendingPurchases, []);
  desk.nextPurchaseOutcome = 'purchased';
  assert.equal((await refusedShop.purchaseCosmeticPack(refused, ids[1])).status, 'purchased');
}

// Two taps at once: one order. Settings saved while the store answers are kept.
const hasty = createDefaultProfile();
const slow = new SandboxStoreBillingAdapter();
const answerNow = slow.purchaseProduct.bind(slow);
let release = () => {};
slow.purchaseProduct = async (id) => { await new Promise<void>((done) => { release = done; }); return answerNow(id); };
const hastyShop = new MonetizationManager({ billingAdapter: slow, onlineChecker: () => true });
const firstTap = hastyShop.purchaseCosmeticPack(hasty, ids[0]);
assert.equal((await hastyShop.purchaseCosmeticPack(hasty, ids[0])).status, 'failed');
assert.equal((await hastyShop.restoreCosmeticPurchases(hasty)).ok, false);
hastyShop.setConsent(hasty, 'declined', 'adult_18_plus');
release();
assert.equal((await firstTap).status, 'purchased');
assert.equal(hasty.monetization!.consent.status, 'declined');
assert.deepEqual(owned(hasty), [ids[0]]);
assert.equal((await slow.restorePurchases()).receipts.length, 1);

// ---- Rewarded ads
const placements = Object.keys(REWARDED_PLACEMENTS) as RewardedAdPlacement[];
const guard = { isDriving: false, isDialogueOpen: false };
const day1 = new Date(); // loading a save always counts with the real current day
const day2 = new Date(day1.getFullYear(), day1.getMonth(), day1.getDate() + 1, 12);
const consented = () => {
  const profile = createDefaultProfile();
  new MonetizationManager().setConsent(profile, 'accepted_non_personalized', 'adult_18_plus', day1);
  return profile;
};
for (const placement of placements) {
  const policy = REWARDED_PLACEMENTS[placement];
  const adapter = new SandboxRewardedAdAdapter();
  const ads = new MonetizationManager({ adAdapter: adapter, onlineChecker: () => online });
  const viewer = consented();
  const wallet = viewer.money;
  let paid = 0;
  const watch = (day = day1, context: Parameters<typeof ads.requestRewardedAd>[2] = guard, result?: boolean) =>
    ads.requestRewardedAd(viewer, placement, context, () => { paid++; return result; }, day);
  const left = (day = day1) => getDailyRewardRemaining(viewer.monetization!, placement, day).remaining;

  // No reward and no lost daily right: cancelled, failed, no ad, crash, offline, driving, talking, no consent
  for (const outcome of ['cancelled', 'failed', 'unavailable'] as const) {
    adapter.nextOutcome = outcome;
    const result = await watch();
    assert.equal(result.status, outcome);
    assert.equal(result.sandboxRewardGranted, false);
  }
  adapter.nextOutcome = 'rewarded';
  const show = adapter.showRewarded.bind(adapter);
  adapter.showRewarded = async () => { throw new Error('sdk crashed'); };
  assert.equal((await watch()).status, 'failed');
  adapter.showRewarded = show;
  online = false;
  assert.equal((await watch()).status, 'offline');
  online = true;
  assert.equal((await watch(day1, { ...guard, isDriving: true })).status, 'blocked_context');
  assert.equal((await watch(day1, { ...guard, isDialogueOpen: true })).status, 'blocked_context');
  ads.setConsent(viewer, 'declined', 'adult_18_plus', day1);
  assert.equal((await watch()).status, 'consent_required');
  assert.equal(ads.isSdkInitialized(), false);
  ads.setConsent(viewer, 'accepted_personalized', 'teen_13_17', day1);
  assert.equal(viewer.monetization!.consent.status, 'accepted_non_personalized');
  assert.equal(paid, 0);
  assert.equal(left(), policy.dailyLimit);

  // The game could not apply the reward: the right is returned
  const refused = await watch(day1, guard, false);
  assert.equal(refused.status, 'failed');
  assert.equal(refused.sandboxRewardGranted, false);
  assert.equal(left(), policy.dailyLimit);
  paid = 0;

  // Completed: exactly one reward per ad, even with a double tap, up to the daily limit, and again the next day
  for (let i = 0; i < policy.dailyLimit; i++) {
    const [one, two] = await Promise.all([watch(), watch()]);
    assert.equal(one.status, 'rewarded');
    assert.equal(two.status, 'busy');
    assert.equal(paid, i + 1);
  }
  assert.equal((await watch()).status, 'limit_reached');
  const reloaded = hydrateExternalProfile(JSON.parse(JSON.stringify(viewer)));
  const restartedAds = new MonetizationManager({ onlineChecker: () => true });
  assert.equal((await restartedAds.requestRewardedAd(reloaded, placement, guard, () => { paid++; }, day1)).status, 'limit_reached');
  assert.equal(paid, policy.dailyLimit);
  assert.equal((await watch(day2)).status, 'rewarded');
  assert.equal(viewer.money, wallet); // the manager itself never touches money

  // Text shown before watching: optional, free, daily limit, and what happens on cancel
  assert.match(policy.disclosureTr, /İsteğe bağlı/);
  assert.match(policy.disclosureTr, new RegExp(`Günde en fazla ${policy.dailyLimit} kez`));
  assert.match(policy.disclosureTr, /İptal edersen ödül verilmez/);
}

// A replayed session id pays once
const replay = consented();
const fixedRandom = Math.random;
Math.random = () => 0.5;
let replays = 0;
const replayAds = new MonetizationManager({ onlineChecker: () => true });
const pay = () => { replays++; };
assert.equal((await replayAds.requestRewardedAd(replay, 'fuel_restore_25', guard, pay, day1)).status, 'rewarded');
assert.equal((await replayAds.requestRewardedAd(replay, 'fuel_restore_25', guard, pay, day1)).status, 'duplicate_blocked');
Math.random = fixedRandom;
assert.equal(replays, 1);

console.log('Simulated store and ads: 4 packs through cancel, failure, offline, pending, approval, decline and restore; 3 rewards through every ad outcome without duplicates');
