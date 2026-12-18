// From the repo root:
// npx --no-install esbuild scripts/verify-save-recovery.ts --bundle --platform=node --format=esm --outfile=/tmp/angara-save-recovery.mjs
// node /tmp/angara-save-recovery.mjs
import assert from 'node:assert/strict';

const store = new Map<string, string>();
const localStorageMock = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};
(globalThis as unknown as { window: unknown }).window = globalThis;
Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock, configurable: true });

const MAIN = 'angara_mesaisi_save_v3';
const TAXI = 'angara_mesaisi_career_taxi_v1';
const QUARANTINE = 'angara_mesaisi_corrupt_save_v1';

const storage = await import('../src/systems/storage');

function seed(units: number): void {
  store.clear();
  const p = storage.createDefaultProfile();
  p.money = units * 1000;
  storage.saveProfile(p);
}

// 1. A valid save loads unchanged.
seed(7);
assert.equal(storage.loadProfile().careers?.taxi.money, 7000, 'valid save keeps progress');

// 2. Unreadable main save: recovered from per-career copy, raw payload quarantined.
seed(9);
store.set(MAIN, '{"broken":');
const recovered = storage.loadProfile();
assert.equal(recovered.careers?.taxi.money, 9000, 'career copy restores progress');
assert.equal(store.get(QUARANTINE), '{"broken":', 'corrupt payload is quarantined');
assert.doesNotThrow(() => JSON.parse(store.get(MAIN)!), 'main save rewritten as valid JSON');

// 3. Unreadable main save and career copies: local safety backup is used.
seed(11);
storage.saveLocalSafetyBackup(storage.loadSaveEnvelope());
store.set(MAIN, 'not json');
store.set(TAXI, 'not json');
store.delete('angara_mesaisi_career_tag_v1');
assert.equal(storage.loadProfile().careers?.taxi.money, 11000, 'safety backup restores progress');

// 4. Nothing recoverable: fresh profile, but corrupt payload is still kept.
store.clear();
store.set(MAIN, '{{{');
assert.equal(storage.loadProfile().careers?.taxi.money, storage.createDefaultProfile().money, 'fresh profile when nothing recoverable');
assert.equal(store.get(QUARANTINE), '{{{', 'unrecoverable payload preserved');

// 5. No save at all: fresh profile, no quarantine.
store.clear();
storage.loadProfile();
assert.equal(store.has(QUARANTINE), false, 'no quarantine on first launch');

console.log('verify-save-recovery: 5/5 scenarios passed');
