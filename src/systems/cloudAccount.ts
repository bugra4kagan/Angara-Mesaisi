import {
  AuthProviderId,
  CloudAccountState,
  ConflictResolutionStrategy,
  PlayerProfile,
  SaveConflictSummary,
  SaveEnvelope,
} from '../types/game';
import { getNativePlatform } from './nativeBridge';
import {
  evaluateSaveConflict,
  hasLocalSafetyBackup,
  loadProfile,
  loadSaveEnvelope,
  mergeProfilesSmart,
  restoreLocalSafetyBackup,
  saveLocalSafetyBackup,
  saveProfileFromEnvelope,
} from './storage';

interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface CloudSyncResult {
  ok: boolean;
  message: string;
  updatedProfile?: PlayerProfile;
  conflict?: SaveConflictSummary;
}

const META_KEY = 'angara_mesaisi_cloud_meta_v1';

interface StoredCloudMeta {
  lastSyncedAt: number | null;
  lastSyncedRevision: number;
  pendingSync: boolean;
  backupSlotIdx: number;
}

function readCloudMeta(): StoredCloudMeta {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredCloudMeta>;
      return {
        lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
        lastSyncedRevision: typeof parsed.lastSyncedRevision === 'number' ? parsed.lastSyncedRevision : 0,
        pendingSync: Boolean(parsed.pendingSync),
        backupSlotIdx: typeof parsed.backupSlotIdx === 'number' ? parsed.backupSlotIdx % 3 : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { lastSyncedAt: null, lastSyncedRevision: 0, pendingSync: false, backupSlotIdx: 0 };
}

function writeCloudMeta(meta: StoredCloudMeta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function getFirebaseClientConfig(): FirebaseClientConfig | null {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const apiKey = (env.VITE_FIREBASE_API_KEY ?? '').trim();
  const authDomain = (env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim();
  const projectId = (env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
  const appId = (env.VITE_FIREBASE_APP_ID ?? '').trim();
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim() || undefined,
    messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim() || undefined,
    appId,
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseClientConfig() !== null;
}

function mapFirebaseProviders(providerData: Array<{ providerId?: string }> | undefined): AuthProviderId[] {
  if (!Array.isArray(providerData)) return [];
  const out = new Set<AuthProviderId>();
  for (const p of providerData) {
    if (p.providerId === 'google.com') out.add('google');
    else if (p.providerId === 'apple.com') out.add('apple');
    else if (p.providerId === 'playgames.google.com') out.add('play_games');
  }
  return Array.from(out);
}

function formatAuthErrorTr(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Giriş penceresi kapatıldı. Dilediğin zaman tekrar deneyebilirsin.';
  }
  if (code === 'auth/credential-already-in-use' || code === 'auth/account-exists-with-different-credential') {
    return 'Bu hesap başka bir oyuncu kaydına zaten bağlı. Çift hesap oluşmaması için engellendi — mevcut hesabınla giriş yapabilirsin.';
  }
  if (code === 'auth/provider-already-linked') {
    return 'Bu giriş yöntemi hesabına zaten bağlı.';
  }
  if (code === 'auth/network-request-failed') {
    return 'İnternet bağlantısı yok. Oyun çevrimdışı devam ediyor, bağlantı gelince yedeklenecek.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Güvenlik gereği hesap silmeden önce yeniden giriş yapman gerekiyor.';
  }
  if (code === 'permission-denied') {
    return 'Bulut erişim izni reddedildi. Lütfen tekrar giriş yap.';
  }
  const msg = err instanceof Error ? err.message : '';
  return msg ? `Bulut işlemi tamamlanamadı: ${msg}` : 'Bulut işlemi şu an tamamlanamadı. Yerel kaydın güvende.';
}

type StateListener = (state: CloudAccountState) => void;
type ProfileRestoredListener = (profile: PlayerProfile, note: string) => void;

/**
 * Offline-First Account Linking & Cross-Platform Cloud Save Manager.
 * - Game ALWAYS runs & saves locally first without requiring internet or login.
 * - Lazy-loads Firebase Auth + Cloud Firestore ONLY when VITE_FIREBASE_* config is provided.
 * - Never performs per-frame network calls; syncs on sign-in, manual action, connectivity return, or debounced shift saves.
 * - Supports Google Sign-In, Sign in with Apple (with revocation hook), and Google Play Games Services.
 * - Prevents duplicate accounts & prevents older cloud/local saves from overwriting newer Taxi or TAG progress.
 */
class CloudAccountService {
  private initialized = false;
  private initPromise: Promise<boolean> | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private auth: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private db: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private firebaseAuthMod: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private firestoreMod: any = null;

  private meta: StoredCloudMeta = readCloudMeta();
  private state: CloudAccountState;
  private listeners = new Set<StateListener>();
  private profileListeners = new Set<ProfileRestoredListener>();
  private autoSyncTimer: number | null = null;
  private lastAutoSyncMs = 0;

  constructor() {
    const configured = isFirebaseConfigured();
    const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
    this.state = {
      mode: 'guest',
      uid: null,
      displayName: null,
      email: null,
      linkedProviders: [],
      configured,
      online,
      status: !configured ? 'unconfigured' : !online ? 'offline' : 'idle',
      lastSyncedAt: this.meta.lastSyncedAt,
      lastError: null,
      pendingSync: this.meta.pendingSync,
      hasLocalSafetyBackup: hasLocalSafetyBackup(),
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.patchState({
          online: true,
          status: !this.state.configured ? 'unconfigured' : 'idle',
        });
        if (this.state.mode === 'authenticated' && this.meta.pendingSync) {
          void this.backupNow(true);
        }
      });
      window.addEventListener('offline', () => {
        this.patchState({
          online: false,
          status: this.state.configured ? 'offline' : 'unconfigured',
        });
      });
    }
  }

  getState(): CloudAccountState {
    return {
      ...this.state,
      linkedProviders: [...this.state.linkedProviders],
      hasLocalSafetyBackup: hasLocalSafetyBackup(),
    };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  onProfileRestored(listener: ProfileRestoredListener): () => void {
    this.profileListeners.add(listener);
    return () => this.profileListeners.delete(listener);
  }

  private patchState(partial: Partial<CloudAccountState>): void {
    this.state = {
      ...this.state,
      ...partial,
      hasLocalSafetyBackup: hasLocalSafetyBackup(),
    };
    const snap = this.getState();
    for (const cb of this.listeners) cb(snap);
  }

  async init(): Promise<boolean> {
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;

    const cfg = getFirebaseClientConfig();
    if (!cfg) {
      this.patchState({ configured: false, status: 'unconfigured' });
      return false;
    }

    this.initPromise = (async () => {
      try {
        const [appMod, authMod, fsMod] = await Promise.all([
          import('firebase/app'),
          import('firebase/auth'),
          import('firebase/firestore'),
        ]);
        const app = appMod.getApps().length > 0 ? appMod.getApp() : appMod.initializeApp(cfg);
        this.firebaseAuthMod = authMod;
        this.firestoreMod = fsMod;
        this.auth = authMod.getAuth(app);
        this.db = fsMod.getFirestore(app);
        this.initialized = true;

        authMod.onAuthStateChanged(this.auth, (user) => {
          if (user) {
            this.patchState({
              mode: 'authenticated',
              uid: user.uid,
              displayName: user.displayName ?? null,
              email: user.email ?? null,
              linkedProviders: mapFirebaseProviders(user.providerData),
              status: this.state.online ? 'idle' : 'offline',
              lastError: null,
            });
            // Non-blocking background sync check on authenticated startup / reconnect
            if (this.state.online) {
              void this.syncOnSignIn();
            }
          } else {
            this.patchState({
              mode: 'guest',
              uid: null,
              displayName: null,
              email: null,
              linkedProviders: [],
              status: this.state.online ? 'idle' : 'offline',
            });
          }
        });
        return true;
      } catch (err) {
        this.patchState({
          status: 'error',
          lastError: formatAuthErrorTr(err),
        });
        return false;
      }
    })();

    return this.initPromise;
  }

  /**
   * Marks local progress as needing background cloud sync when online & authenticated.
   * Strictly debounced (>= 30s) — NEVER runs per-frame and never blocks local play.
   */
  scheduleAutoSync(): void {
    const env = loadSaveEnvelope();
    this.meta.pendingSync = env.revision > this.meta.lastSyncedRevision;
    writeCloudMeta(this.meta);
    this.patchState({ pendingSync: this.meta.pendingSync });

    if (!this.state.configured || this.state.mode !== 'authenticated' || !this.state.online) {
      return;
    }
    const elapsed = Date.now() - this.lastAutoSyncMs;
    const delayMs = elapsed >= 30000 ? 3500 : Math.max(3500, 30000 - elapsed);
    if (this.autoSyncTimer !== null) {
      window.clearTimeout(this.autoSyncTimer);
    }
    this.autoSyncTimer = window.setTimeout(() => {
      this.autoSyncTimer = null;
      if (this.state.mode === 'authenticated' && this.state.online) {
        void this.backupNow(true);
      }
    }, delayMs);
  }

  private buildProvider(providerId: AuthProviderId) {
    const authMod = this.firebaseAuthMod;
    if (providerId === 'google') {
      const p = new authMod.GoogleAuthProvider();
      p.setCustomParameters({ prompt: 'select_account' });
      return p;
    }
    if (providerId === 'apple') {
      const p = new authMod.OAuthProvider('apple.com');
      p.addScope('email');
      p.addScope('name');
      return p;
    }
    const p = new authMod.OAuthProvider('playgames.google.com');
    return p;
  }

  /**
   * Signs in with a provider (Google, Apple, or Google Play Games) OR links an additional provider
   * to the currently authenticated persistent UID — preserving local progress & preventing duplicate accounts!
   */
  async signInOrLinkProvider(providerId: AuthProviderId): Promise<CloudSyncResult> {
    const platform = getNativePlatform();
    if (providerId === 'play_games' && platform === 'ios') {
      return {
        ok: false,
        message: 'Google Play Oyunlar yalnızca Android cihazlarda desteklenir. iOS’ta Apple veya Google ile bağlayabilirsin.',
      };
    }
    if (!this.state.online) {
      return {
        ok: false,
        message: 'İnternet bağlantısı yok. Çevrimdışı olarak Misafir Modunda oynamaya devam edebilirsin.',
      };
    }
    if (!this.state.configured) {
      return {
        ok: false,
        message:
          'Firebase bulut yapılandırması bu derlemede henüz tanımlanmadı (VITE_FIREBASE_*). Yerel kayıtların tamamen güvende ve çevrimdışı çalışıyor.',
      };
    }

    const ready = await this.init();
    if (!ready || !this.auth || !this.firebaseAuthMod) {
      return { ok: false, message: this.state.lastError ?? 'Bulut servisi başlatılamadı.' };
    }

    this.patchState({ status: 'syncing', lastError: null });
    try {
      const provider = this.buildProvider(providerId);
      const currentUser = this.auth.currentUser;

      // Check optional native Capacitor FirebaseAuthentication bridge for native Google/Apple/Play Games tokens
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const capPlugins = (window as unknown as { Capacitor?: { Plugins?: Record<string, any> } }).Capacitor?.Plugins;
      const nativeAuth = capPlugins?.FirebaseAuthentication;

      if (currentUser) {
        if (this.state.linkedProviders.includes(providerId)) {
          this.patchState({ status: 'idle' });
          return { ok: true, message: 'Bu giriş yöntemi zaten hesabına bağlı.' };
        }
        await this.firebaseAuthMod.linkWithPopup(currentUser, provider);
        this.patchState({
          linkedProviders: mapFirebaseProviders(currentUser.providerData),
          status: 'idle',
        });
        const syncRes = await this.backupNow(false);
        return {
          ok: true,
          message: `Yeni giriş yöntemi hesabına bağlandı! ${syncRes.message}`,
        };
      }

      if (nativeAuth && platform !== 'web') {
        if (providerId === 'google' && typeof nativeAuth.signInWithGoogle === 'function') {
          const nativeRes = await nativeAuth.signInWithGoogle();
          const idToken = nativeRes?.credential?.idToken;
          if (idToken) {
            const cred = this.firebaseAuthMod.GoogleAuthProvider.credential(idToken);
            await this.firebaseAuthMod.signInWithCredential(this.auth, cred);
          } else {
            await this.firebaseAuthMod.signInWithPopup(this.auth, provider);
          }
        } else if (providerId === 'apple' && typeof nativeAuth.signInWithApple === 'function') {
          const nativeRes = await nativeAuth.signInWithApple();
          const idToken = nativeRes?.credential?.idToken;
          const rawNonce = nativeRes?.credential?.nonce;
          if (idToken) {
            const cred = new this.firebaseAuthMod.OAuthProvider('apple.com').credential({
              idToken,
              rawNonce,
            });
            await this.firebaseAuthMod.signInWithCredential(this.auth, cred);
          } else {
            await this.firebaseAuthMod.signInWithPopup(this.auth, provider);
          }
        } else {
          await this.firebaseAuthMod.signInWithPopup(this.auth, provider);
        }
      } else {
        await this.firebaseAuthMod.signInWithPopup(this.auth, provider);
      }

      const signedUser = this.auth.currentUser;
      this.patchState({
        mode: signedUser ? 'authenticated' : 'guest',
        uid: signedUser?.uid ?? null,
        displayName: signedUser?.displayName ?? null,
        email: signedUser?.email ?? null,
        linkedProviders: mapFirebaseProviders(signedUser?.providerData),
      });

      return await this.syncOnSignIn();
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }

  private async fetchCloudEnvelope(uid: string): Promise<SaveEnvelope | null> {
    if (!this.db || !this.firestoreMod) return null;
    const { doc, getDoc } = this.firestoreMod;
    const ref = doc(this.db, 'users', uid, 'saves', 'profile');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<SaveEnvelope> | undefined;
    if (!data || !data.profile) return null;
    return {
      schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : 1,
      revision: typeof data.revision === 'number' ? data.revision : 1,
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
      deviceId: typeof data.deviceId === 'string' ? data.deviceId : 'cloud',
      platform: data.platform === 'android' || data.platform === 'ios' ? data.platform : 'web',
      appVersion: typeof data.appVersion === 'string' ? data.appVersion : '2.0.0',
      profile: data.profile,
    };
  }

  private async uploadEnvelopeToCloud(uid: string, envelope: SaveEnvelope, writeBackupSlot: boolean): Promise<void> {
    const { doc, setDoc } = this.firestoreMod;
    const cleanPayload = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    const mainRef = doc(this.db, 'users', uid, 'saves', 'profile');
    await setDoc(mainRef, cleanPayload, { merge: false });

    if (writeBackupSlot) {
      const slot = this.meta.backupSlotIdx % 3;
      const backupRef = doc(this.db, 'users', uid, 'backups', `snap_${slot}`);
      await setDoc(backupRef, cleanPayload, { merge: false });
      this.meta.backupSlotIdx = (slot + 1) % 3;
    }

    const now = Date.now();
    this.meta.lastSyncedAt = now;
    this.meta.lastSyncedRevision = envelope.revision;
    this.meta.pendingSync = false;
    writeCloudMeta(this.meta);
    this.lastAutoSyncMs = now;
    this.patchState({
      status: 'synced',
      lastSyncedAt: now,
      pendingSync: false,
      lastError: null,
    });
  }

  /**
   * Smart sign-in synchronization:
   * - First link with empty cloud → preserves & uploads local progress automatically.
   * - Newer/richer cloud save (e.g. reinstall or Android ↔ iOS migration) → saves local safety backup & restores cleanly.
   * - Diverged offline progress → returns conflict summary with smart per-career merge recommendation.
   */
  async syncOnSignIn(): Promise<CloudSyncResult> {
    if (!this.auth?.currentUser || !this.db) {
      return { ok: false, message: 'Önce bir hesap bağlamalısın.' };
    }
    if (!this.state.online) {
      this.patchState({ status: 'offline' });
      return { ok: false, message: 'İnternet yok — çevrimdışı yerel kaydın kullanılıyor.' };
    }

    this.patchState({ status: 'syncing', lastError: null });
    try {
      const uid = this.auth.currentUser.uid as string;
      const localEnv = loadSaveEnvelope();
      const cloudEnv = await this.fetchCloudEnvelope(uid);

      if (!cloudEnv) {
        await this.uploadEnvelopeToCloud(uid, localEnv, true);
        return {
          ok: true,
          message: 'Mevcut yerel Taksi ve TAG ilerlemen güvenle buluta yedeklendi!',
        };
      }

      const evalRes = evaluateSaveConflict(localEnv, cloudEnv);
      if (evalRes.action === 'in_sync') {
        this.meta.lastSyncedAt = Date.now();
        this.meta.lastSyncedRevision = Math.max(localEnv.revision, cloudEnv.revision);
        this.meta.pendingSync = false;
        writeCloudMeta(this.meta);
        this.patchState({ status: 'synced', lastSyncedAt: this.meta.lastSyncedAt, pendingSync: false });
        return { ok: true, message: 'Bulut kaydın cihazınla zaten güncel.' };
      }

      if (evalRes.action === 'use_local') {
        await this.uploadEnvelopeToCloud(uid, localEnv, true);
        return { ok: true, message: 'Daha güncel olan yerel kaydın buluta aktarıldı!' };
      }

      if (evalRes.action === 'use_cloud') {
        saveLocalSafetyBackup(localEnv);
        const restored = saveProfileFromEnvelope(cloudEnv);
        this.meta.lastSyncedAt = Date.now();
        this.meta.lastSyncedRevision = cloudEnv.revision;
        this.meta.pendingSync = false;
        writeCloudMeta(this.meta);
        this.patchState({ status: 'synced', lastSyncedAt: this.meta.lastSyncedAt, pendingSync: false });
        for (const cb of this.profileListeners) cb(restored, 'Buluttaki güncel ilerlemen geri yüklendi!');
        return {
          ok: true,
          message: 'Buluttaki daha güncel Taksi & TAG kaydın otomatik geri yüklendi!',
          updatedProfile: restored,
        };
      }

      this.patchState({ status: 'conflict' });
      return {
        ok: false,
        message: 'Cihazdaki ve buluttaki kayıtlar farklı ilerlemeler içeriyor. Nasıl birleştireceğini seç.',
        conflict: evalRes.conflict,
      };
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }

  async backupNow(silent = false): Promise<CloudSyncResult> {
    if (!this.state.configured) {
      return { ok: false, message: 'Firebase yapılandırması aktif değil; yerel kaydın cihazda güvende.' };
    }
    if (!this.state.online) {
      this.meta.pendingSync = true;
      writeCloudMeta(this.meta);
      this.patchState({ status: 'offline', pendingSync: true });
      return { ok: false, message: 'Çevrimdışısın — bağlantı gelince otomatik yedeklenecek.' };
    }
    if (!this.auth?.currentUser || !this.db) {
      return { ok: false, message: 'Buluta yedeklemek için önce bir hesap bağlamalısın.' };
    }

    this.patchState({ status: 'syncing', lastError: null });
    try {
      const uid = this.auth.currentUser.uid as string;
      const localEnv = loadSaveEnvelope();
      const cloudEnv = await this.fetchCloudEnvelope(uid);
      if (cloudEnv) {
        const check = evaluateSaveConflict(localEnv, cloudEnv);
        if (check.action === 'use_cloud' || check.action === 'conflict') {
          this.patchState({ status: 'conflict' });
          return {
            ok: false,
            message: 'Bulutta daha yeni veya farklı bir kayıt bulundu. Eski verinin üzerine yazılmaması için seçim yap.',
            conflict: check.conflict ?? {
              localRevision: localEnv.revision,
              cloudRevision: cloudEnv.revision,
              localUpdatedAt: localEnv.updatedAt,
              cloudUpdatedAt: cloudEnv.updatedAt,
              localSummary: `Yerel rev.${localEnv.revision}`,
              cloudSummary: `Bulut rev.${cloudEnv.revision}`,
              recommended: 'merge_best',
              localEnvelope: localEnv,
              cloudEnvelope: cloudEnv,
            },
          };
        }
      }
      await this.uploadEnvelopeToCloud(uid, localEnv, !silent);
      return { ok: true, message: 'Taksi ve TAG kariyerlerin buluta yedeklendi!' };
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }

  async restoreFromCloud(): Promise<CloudSyncResult> {
    if (!this.state.configured || !this.auth?.currentUser || !this.db) {
      return { ok: false, message: 'Buluttan geri yüklemek için giriş yapmış olmalısın.' };
    }
    if (!this.state.online) {
      return { ok: false, message: 'İnternet bağlantısı olmadan buluttan geri yükleme yapılamaz.' };
    }

    this.patchState({ status: 'syncing', lastError: null });
    try {
      const uid = this.auth.currentUser.uid as string;
      const localEnv = loadSaveEnvelope();
      const cloudEnv = await this.fetchCloudEnvelope(uid);
      if (!cloudEnv) {
        this.patchState({ status: 'idle' });
        return { ok: false, message: 'Bu hesap için bulutta kayıtlı bir yedek bulunamadı.' };
      }

      const check = evaluateSaveConflict(localEnv, cloudEnv);
      if (check.action === 'use_local' || check.action === 'conflict') {
        this.patchState({ status: 'conflict' });
        return {
          ok: false,
          message: 'Cihazındaki ilerleme buluttakinden farklı veya daha yeni. Çakışma çözümünü seç.',
          conflict: check.conflict ?? {
            localRevision: localEnv.revision,
            cloudRevision: cloudEnv.revision,
            localUpdatedAt: localEnv.updatedAt,
            cloudUpdatedAt: cloudEnv.updatedAt,
            localSummary: `Yerel rev.${localEnv.revision}`,
            cloudSummary: `Bulut rev.${cloudEnv.revision}`,
            recommended: 'merge_best',
            localEnvelope: localEnv,
            cloudEnvelope: cloudEnv,
          },
        };
      }

      saveLocalSafetyBackup(localEnv);
      const restored = saveProfileFromEnvelope(cloudEnv);
      this.meta.lastSyncedAt = Date.now();
      this.meta.lastSyncedRevision = cloudEnv.revision;
      this.meta.pendingSync = false;
      writeCloudMeta(this.meta);
      this.patchState({ status: 'synced', lastSyncedAt: this.meta.lastSyncedAt, pendingSync: false });
      for (const cb of this.profileListeners) cb(restored, 'Bulut yedeğin başarıyla geri yüklendi!');
      return { ok: true, message: 'Bulut yedeğin başarıyla geri yüklendi!', updatedProfile: restored };
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }

  async resolveConflict(
    conflict: SaveConflictSummary,
    strategy: ConflictResolutionStrategy
  ): Promise<CloudSyncResult> {
    if (!this.auth?.currentUser || !this.db) {
      return { ok: false, message: 'Hesap oturumu bulunamadı.' };
    }
    this.patchState({ status: 'syncing', lastError: null });
    try {
      const uid = this.auth.currentUser.uid as string;
      saveLocalSafetyBackup(conflict.localEnvelope);

      let finalEnvelope: SaveEnvelope;
      if (strategy === 'use_local') {
        finalEnvelope = {
          ...conflict.localEnvelope,
          revision: Math.max(conflict.localRevision, conflict.cloudRevision) + 1,
          updatedAt: Date.now(),
        };
      } else if (strategy === 'use_cloud') {
        finalEnvelope = {
          ...conflict.cloudEnvelope,
          revision: Math.max(conflict.localRevision, conflict.cloudRevision) + 1,
          updatedAt: Date.now(),
        };
      } else {
        const mergedProfile = mergeProfilesSmart(conflict.localEnvelope.profile, conflict.cloudEnvelope.profile);
        finalEnvelope = {
          ...conflict.localEnvelope,
          revision: Math.max(conflict.localRevision, conflict.cloudRevision) + 1,
          updatedAt: Date.now(),
          profile: mergedProfile,
        };
      }

      const savedProfile = saveProfileFromEnvelope(finalEnvelope);
      await this.uploadEnvelopeToCloud(uid, finalEnvelope, true);
      const note =
        strategy === 'merge_best'
          ? 'Taksi ve TAG kariyerlerinin en güncel kısımları akıllıca birleştirildi!'
          : strategy === 'use_cloud'
          ? 'Bulut kaydı seçildi ve geri yüklendi!'
          : 'Yerel cihaz kaydın seçildi ve buluta aktarıldı!';
      for (const cb of this.profileListeners) cb(savedProfile, note);
      return { ok: true, message: note, updatedProfile: savedProfile };
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }

  restoreSafetyBackup(): CloudSyncResult {
    const restored = restoreLocalSafetyBackup();
    if (!restored) {
      return { ok: false, message: 'Geri alınabilecek yerel güvenlik yedeği bulunamadı.' };
    }
    for (const cb of this.profileListeners) cb(restored, 'Önceki yerel güvenlik yedeğin geri yüklendi!');
    return {
      ok: true,
      message: 'Önceki yerel güvenlik yedeğin başarıyla geri yüklendi!',
      updatedProfile: restored,
    };
  }

  async signOutAccount(): Promise<CloudSyncResult> {
    if (!this.auth || !this.firebaseAuthMod) {
      this.patchState({ mode: 'guest', uid: null, displayName: null, email: null, linkedProviders: [] });
      return { ok: true, message: 'Misafir moduna geçildi. Yerel kayıtların cihazda korunuyor.' };
    }
    try {
      await this.firebaseAuthMod.signOut(this.auth);
      this.patchState({
        mode: 'guest',
        uid: null,
        displayName: null,
        email: null,
        linkedProviders: [],
        status: this.state.online ? 'idle' : 'offline',
        lastError: null,
      });
      return { ok: true, message: 'Çıkış yapıldı. Yerel Taksi ve TAG kayıtların cihazda saklı.' };
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }

  /**
   * Secure App Store & Google Play compliant account deletion:
   * 1. Deletes Firestore per-user saves & rolling backups (`users/{uid}/saves/profile`, `backups/snap_0..2`).
   * 2. Calls configured Sign in with Apple token revocation endpoint if user linked Apple.
   * 3. Permanently deletes the Firebase Authentication account.
   * 4. Preserves local offline play as a fresh guest unless user also resets local storage.
   */
  async deleteCloudAccount(): Promise<CloudSyncResult> {
    if (!this.auth?.currentUser || !this.db || !this.firestoreMod || !this.firebaseAuthMod) {
      return { ok: false, message: 'Silinecek aktif bir bulut hesabı bulunamadı.' };
    }
    if (!this.state.online) {
      return { ok: false, message: 'Hesap silme işlemi için internet bağlantısı gerekir.' };
    }

    this.patchState({ status: 'syncing', lastError: null });
    try {
      const user = this.auth.currentUser;
      const uid = user.uid as string;
      const hadApple = mapFirebaseProviders(user.providerData).includes('apple');

      // 1. Optional Apple Sign-In token revocation hook (required by App Store Guideline 5.1.1(v))
      const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
      const revokeEndpoint = (env.VITE_APPLE_REVOKE_ENDPOINT ?? '').trim();
      if (hadApple && revokeEndpoint) {
        try {
          const idToken = await user.getIdToken();
          await fetch(revokeEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ uid }),
          });
        } catch {
          // Non-blocking fallback: still proceed with Firestore & Auth deletion
        }
      }

      // 2. Purge all user documents in Firestore
      const { doc, deleteDoc } = this.firestoreMod;
      const paths = [
        doc(this.db, 'users', uid, 'saves', 'profile'),
        doc(this.db, 'users', uid, 'backups', 'snap_0'),
        doc(this.db, 'users', uid, 'backups', 'snap_1'),
        doc(this.db, 'users', uid, 'backups', 'snap_2'),
      ];
      await Promise.allSettled(paths.map((ref) => deleteDoc(ref)));

      // 3. Delete Firebase Auth account
      await this.firebaseAuthMod.deleteUser(user);

      this.meta.lastSyncedAt = null;
      this.meta.lastSyncedRevision = 0;
      this.meta.pendingSync = false;
      writeCloudMeta(this.meta);

      this.patchState({
        mode: 'guest',
        uid: null,
        displayName: null,
        email: null,
        linkedProviders: [],
        status: 'idle',
        lastSyncedAt: null,
        pendingSync: false,
        lastError: null,
      });

      return {
        ok: true,
        message: 'Bulut hesabın ve yedeklerin kalıcı olarak silindi. Misafir modunda devam edebilirsin.',
        updatedProfile: loadProfile(),
      };
    } catch (err) {
      const msg = formatAuthErrorTr(err);
      this.patchState({ status: 'error', lastError: msg });
      return { ok: false, message: msg };
    }
  }
}

export const cloudAccount = new CloudAccountService();
