/**
 * Native save vault: an extra recovery layer for Android & iOS.
 *
 * localStorage stays the primary, synchronous save. Every committed local save is mirrored
 * (debounced) into Capacitor Preferences (SharedPreferences / UserDefaults), which survives
 * WebView storage eviction. Records are checksummed and kept in two slots (primary + previous),
 * so an interrupted vault write falls back to the last good copy.
 *
 * Safety rules:
 * - Unreadable payloads are never mirrored.
 * - A save with no progress (fresh profile) never replaces a vault copy that has progress.
 * - The vault only restores when the local save is missing, unreadable, or a fresh profile
 *   while the vault holds real progress. A readable local save with progress always wins.
 */
import {
  freshProfileScore,
  readRawMainSave,
  restoreRawMainSave,
  scoreRawSave,
  setSaveCommitListener,
} from './storage';

export interface VaultAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export type VaultRestoreOutcome = 'unavailable' | 'local-ok' | 'restored' | 'restored-previous' | 'nothing-to-restore';

const PRIMARY_KEY = 'angara_vault_primary_v1';
const PREVIOUS_KEY = 'angara_vault_previous_v1';
const RECORD_FORMAT = 1;
const MIRROR_DEBOUNCE_MS = 600;
const RESTORE_TIMEOUT_MS = 4000;

interface VaultRecord {
  format: number;
  savedAt: number;
  revision: number;
  length: number;
  checksum: string;
  payload: string;
}

export function vaultChecksum(text: string): string {
  // FNV-1a 32-bit: cheap integrity check for truncated / partially written records.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

interface ValidRecord {
  record: VaultRecord;
  raw: string;
  score: number;
}

function parseRecord(raw: string | null): ValidRecord | null {
  if (!raw) return null;
  try {
    const record = JSON.parse(raw) as VaultRecord;
    if (!record || record.format !== RECORD_FORMAT || typeof record.payload !== 'string') return null;
    if (record.payload.length !== record.length || vaultChecksum(record.payload) !== record.checksum) return null;
    const score = scoreRawSave(record.payload);
    if (score === null) return null;
    return { record, raw, score };
  } catch {
    return null;
  }
}

export class NativeSaveVault {
  private adapter: VaultAdapter | null = null;
  private pending: { payload: string; revision: number } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private chain: Promise<void> = Promise.resolve();
  private restoreCancelled = false;

  /** Restores the local save from the vault if needed, then starts mirroring local saves. */
  async init(adapter: VaultAdapter | null, timeoutMs = RESTORE_TIMEOUT_MS): Promise<VaultRestoreOutcome> {
    this.adapter = adapter;
    if (!adapter) return 'unavailable';
    let outcome: VaultRestoreOutcome = 'nothing-to-restore';
    let timer: ReturnType<typeof setTimeout> | null = null;
    // A hung native bridge must never block boot, nor restore late over a running game.
    const timeout = new Promise<VaultRestoreOutcome>((resolve) => {
      timer = setTimeout(() => {
        this.restoreCancelled = true;
        resolve('nothing-to-restore');
      }, timeoutMs);
    });
    try {
      outcome = await Promise.race([this.restoreIfNeeded(adapter), timeout]);
    } catch {
      outcome = 'nothing-to-restore';
    } finally {
      if (timer) clearTimeout(timer);
    }
    setSaveCommitListener((payload, revision) => this.schedule(payload, revision));
    return outcome;
  }

  private async restoreIfNeeded(adapter: VaultAdapter): Promise<VaultRestoreOutcome> {
    const fresh = freshProfileScore();
    const localScore = scoreRawSave(readRawMainSave());
    if (localScore !== null && localScore > fresh) return 'local-ok';

    const primary = parseRecord(await adapter.get(PRIMARY_KEY));
    const previous = primary ? null : parseRecord(await adapter.get(PREVIOUS_KEY));
    const best = primary ?? previous;
    if (!best) return localScore !== null ? 'local-ok' : 'nothing-to-restore';
    // A readable fresh local save is only replaced when the vault really holds progress.
    if (localScore !== null && best.score <= fresh) return 'local-ok';
    if (this.restoreCancelled) return 'nothing-to-restore';
    if (!restoreRawMainSave(best.record.payload, best.record.revision)) return 'nothing-to-restore';
    return primary ? 'restored' : 'restored-previous';
  }

  private schedule(payload: string, revision: number): void {
    this.pending = { payload, revision };
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, MIRROR_DEBOUNCE_MS);
  }

  /** Writes any pending mirror now (call on app background). Resolves when the write settles. */
  flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const job = this.pending;
    this.pending = null;
    if (job && this.adapter) {
      const adapter = this.adapter;
      this.chain = this.chain.then(() => this.write(adapter, job.payload, job.revision)).catch(() => undefined);
    }
    return this.chain;
  }

  private async write(adapter: VaultAdapter, payload: string, revision: number): Promise<void> {
    const score = scoreRawSave(payload);
    if (score === null) return;
    const currentRaw = await adapter.get(PRIMARY_KEY);
    const current = parseRecord(currentRaw);
    if (current && current.record.payload === payload) return;
    if (score <= freshProfileScore() && current && current.score > freshProfileScore()) return;
    const record: VaultRecord = {
      format: RECORD_FORMAT,
      savedAt: Date.now(),
      revision,
      length: payload.length,
      checksum: vaultChecksum(payload),
      payload,
    };
    // Keep the last good copy before replacing it, so an interrupted write can fall back.
    if (current) await adapter.set(PREVIOUS_KEY, current.raw);
    await adapter.set(PRIMARY_KEY, JSON.stringify(record));
  }
}

export const nativeSaveVault = new NativeSaveVault();

/** Capacitor Preferences adapter, only on native Android / iOS. */
export async function createPreferencesAdapter(): Promise<VaultAdapter | null> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return null;
    const { Preferences } = await import('@capacitor/preferences');
    return {
      get: async (key) => (await Preferences.get({ key })).value,
      set: async (key, value) => {
        await Preferences.set({ key, value });
      },
    };
  } catch {
    return null;
  }
}
