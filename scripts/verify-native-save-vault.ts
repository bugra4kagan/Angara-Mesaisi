// From the repo root:
// npx --no-install esbuild scripts/verify-native-save-vault.ts --bundle --platform=node --format=esm --outfile=/tmp/angara-vault.mjs
// node /tmp/angara-vault.mjs
import assert from 'node:assert/strict';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  },
});
(globalThis as unknown as { window: unknown }).window = globalThis;

const MAIN = 'angara_mesaisi_save_v3';
const QUARANTINE = 'angara_mesaisi_corrupt_save_v1';
const PRIMARY = 'angara_vault_primary_v1';
const PREVIOUS = 'angara_vault_previous_v1';

const storage = await import('../src/systems/storage');
const { NativeSaveVault, vaultChecksum } = await import('../src/systems/nativeSaveVault');

const prefs = new Map<string, string>();
const adapter = {
  get: async (k: string) => prefs.get(k) ?? null,
  set: async (k: string, v: string) => void prefs.set(k, v),
};

function writeLocalProgress(trips: number, money: number): void {
  const p = storage.createDefaultProfile();
  p.taxiTrips = trips;
  p.money = money;
  storage.saveProfile(p);
}
const vaultPayload = (key = PRIMARY) => JSON.parse(prefs.get(key)!).payload as string;
const loadedMoney = () => storage.loadProfile().careers?.taxi.money;
let passed = 0;
const ok = () => void passed++;

// 1. Migration: existing local save (older app version, empty vault) is mirrored on first boot.
store.clear(); prefs.clear();
storage.setSaveCommitListener(null);
writeLocalProgress(4, 4000);
let vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'local-ok');
assert.equal(loadedMoney(), 4000);
await vault.flush();
assert.equal(vaultPayload(), store.get(MAIN), 'vault mirrors the committed local save');
ok();

// 2. WebView storage wiped: vault restores progress before the profile is read.
store.clear();
vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'restored');
assert.equal(loadedMoney(), 4000, 'progress restored after wipe');
ok();

// 3. Local main save corrupted (interrupted localStorage write): vault restores, payload quarantined.
store.set(MAIN, '{"careers":{"taxi":');
vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'restored');
assert.equal(store.get(QUARANTINE), '{"careers":{"taxi":');
assert.equal(loadedMoney(), 4000);
ok();

// 4. Rotation + interrupted vault write: a truncated primary falls back to the previous record.
writeLocalProgress(6, 6000);
await vault.flush();
assert.equal(JSON.parse(vaultPayload(PREVIOUS)).careers.taxi.money, 4000, 'previous keeps last good copy');
prefs.set(PRIMARY, prefs.get(PRIMARY)!.slice(0, 200));
store.clear();
vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'restored-previous');
assert.equal(loadedMoney(), 4000);
ok();

// 5. Checksum mismatch (bit-rot / partial payload) is rejected as well.
const rec = { format: 1, savedAt: 1, revision: 1, length: 2, checksum: vaultChecksum('{}'), payload: '{]' };
prefs.set(PRIMARY, JSON.stringify(rec));
prefs.delete(PREVIOUS);
store.clear();
vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'nothing-to-restore');
ok();

// 6. A fresh/empty profile never replaces a vault copy that holds progress.
store.clear(); prefs.clear();
writeLocalProgress(8, 8000);
vault = new NativeSaveVault();
await vault.init(adapter);
storage.loadProfile();
await vault.flush();
const before = prefs.get(PRIMARY);
storage.saveProfile(storage.createDefaultProfile());
await vault.flush();
assert.equal(prefs.get(PRIMARY), before, 'fresh save did not overwrite progress');
ok();

// 7. Unreadable payloads are never mirrored.
(vault as unknown as { schedule: (p: string, r: number) => void }).schedule('not json', 99);
await vault.flush();
assert.equal(prefs.get(PRIMARY), before);
ok();

// 8. A readable local save with progress always wins over the vault (no rollback).
store.clear(); prefs.clear();
writeLocalProgress(20, 20000);
vault = new NativeSaveVault();
await vault.init(adapter);
storage.loadProfile();
await vault.flush();
writeLocalProgress(3, 3000);
vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'local-ok');
assert.equal(loadedMoney(), 3000);
ok();

// 9. Fresh local + fresh vault: nothing changes; first launch stays a clean first launch.
store.clear(); prefs.clear();
vault = new NativeSaveVault();
assert.equal(await vault.init(adapter), 'nothing-to-restore');
assert.equal(store.has(MAIN), false);
ok();

// 10. Hung native bridge: boot continues after the timeout and no late restore happens.
store.clear(); prefs.clear();
writeLocalProgress(5, 5000);
vault = new NativeSaveVault();
await vault.init(adapter);
storage.loadProfile();
await vault.flush();
store.clear();
let release: () => void = () => undefined;
const gate = new Promise<void>((r) => (release = r));
const slow = { get: async (k: string) => { await gate; return prefs.get(k) ?? null; }, set: adapter.set };
vault = new NativeSaveVault();
assert.equal(await vault.init(slow, 50), 'nothing-to-restore');
release();
await new Promise((r) => setTimeout(r, 20));
assert.equal(store.has(MAIN), false, 'no late restore after timeout');
ok();

// 11. Web / no native bridge: vault is inactive.
vault = new NativeSaveVault();
assert.equal(await vault.init(null), 'unavailable');
ok();

storage.setSaveCommitListener(null);
console.log(`verify-native-save-vault: ${passed}/11 scenarios passed`);
