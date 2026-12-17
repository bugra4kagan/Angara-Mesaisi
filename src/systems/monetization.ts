import { Capacitor } from '@capacitor/core';
import {
  AgeBracket,
  ConsentStatus,
  DailyRewardUsage,
  MonetizationConsentState,
  MonetizationState,
  PendingPurchaseRecord,
  PlayerProfile,
  PortraitFrameId,
  RewardedAdPlacement,
  VerifiedReceiptAudit,
} from '../types/game';
import {
  getCosmeticProduct,
  OFFICIAL_TEST_REWARDED_AD_UNITS,
  PREMIUM_COSMETIC_PRODUCTS,
  REWARDED_PLACEMENTS,
} from '../data/monetizationCatalog';
import { getNativePlatform } from './nativeBridge';

export const MONETIZATION_POLICY_VERSION = 'v1-2026-12';

/**
 * Production monetization is STRICTLY DISABLED by default.
 * Real ad units and real store billing never run unless explicitly enabled via external build-time
 * configuration AND backed by verified native Capacitor plugins + server receipt validation.
 */
export interface MonetizationRuntimeConfig {
  productionEnabled: boolean;
  sandboxEnabled: boolean;
  allowBanners: false;
  allowInterstitials: false;
  allowSubscriptions: false;
  allowRandomizedPaidRewards: false;
  receiptVerifyEndpoint: string | null;
}

function readEnvFlag(name: string): string | undefined {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    return metaEnv?.[name];
  } catch {
    return undefined;
  }
}

export function getMonetizationConfig(): MonetizationRuntimeConfig {
  const prodFlag = readEnvFlag('VITE_MONETIZATION_PROD_ENABLED') === 'true';
  const receiptUrl = readEnvFlag('VITE_RECEIPT_VERIFY_URL') || null;
  return {
    productionEnabled: prodFlag,
    sandboxEnabled: !prodFlag,
    allowBanners: false,
    allowInterstitials: false,
    allowSubscriptions: false,
    allowRandomizedPaidRewards: false,
    receiptVerifyEndpoint: receiptUrl,
  };
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultMonetizationState(now = new Date()): MonetizationState {
  return {
    consent: {
      status: 'unknown',
      ageBracket: 'unknown',
      updatedAt: 0,
      policyVersion: MONETIZATION_POLICY_VERSION,
    },
    dailyRewards: {
      dateKey: getLocalDateKey(now),
      fuelCount: 0,
      washCount: 0,
      shiftBonusCount: 0,
    },
    consumedRewardSessions: [],
    ownedCosmeticPacks: [],
    pendingPurchases: [],
    equippedPortraitFrame: 'none',
    verifiedReceipts: [],
  };
}

export function hydrateMonetizationState(
  raw?: Partial<MonetizationState> | null,
  now = new Date()
): MonetizationState {
  const def = createDefaultMonetizationState(now);
  if (!raw || typeof raw !== 'object') return def;

  const today = getLocalDateKey(now);
  const rawDaily = raw.dailyRewards;
  const sameDay = rawDaily && rawDaily.dateKey === today;
  const dailyRewards: DailyRewardUsage = sameDay
    ? {
        dateKey: today,
        fuelCount: Math.max(0, Math.min(10, Math.floor(rawDaily.fuelCount || 0))),
        washCount: Math.max(0, Math.min(10, Math.floor(rawDaily.washCount || 0))),
        shiftBonusCount: Math.max(0, Math.min(10, Math.floor(rawDaily.shiftBonusCount || 0))),
      }
    : { dateKey: today, fuelCount: 0, washCount: 0, shiftBonusCount: 0 };

  const validConsentStatus: ConsentStatus[] = [
    'unknown',
    'accepted_non_personalized',
    'accepted_personalized',
    'declined',
  ];
  const validAgeBrackets: AgeBracket[] = ['unknown', 'under_13', 'teen_13_17', 'adult_18_plus'];
  const rawConsent = raw.consent;
  const ageBracket: AgeBracket =
    rawConsent && validAgeBrackets.includes(rawConsent.ageBracket) ? rawConsent.ageBracket : 'unknown';
  let status: ConsentStatus =
    rawConsent && validConsentStatus.includes(rawConsent.status) ? rawConsent.status : 'unknown';

  // Hard child-safety enforcement: minors NEVER get personalized advertising
  if ((ageBracket === 'under_13' || ageBracket === 'teen_13_17') && status === 'accepted_personalized') {
    status = 'accepted_non_personalized';
  }

  const validFrames: PortraitFrameId[] = [
    'none',
    'frame_gold_crest',
    'frame_vip_emerald',
    'frame_ankara_sunset',
  ];
  const ownedCosmeticPacks = Array.isArray(raw.ownedCosmeticPacks)
    ? Array.from(
        new Set(
          raw.ownedCosmeticPacks.filter(
            (id): id is string => typeof id === 'string' && Boolean(getCosmeticProduct(id))
          )
        )
      )
    : [];

  let equippedPortraitFrame: PortraitFrameId =
    raw.equippedPortraitFrame && validFrames.includes(raw.equippedPortraitFrame)
      ? raw.equippedPortraitFrame
      : 'none';
  if (equippedPortraitFrame !== 'none' && !ownedCosmeticPacks.includes('premium_portraits_pack')) {
    equippedPortraitFrame = 'none';
  }

  return {
    consent: {
      status,
      ageBracket,
      updatedAt: typeof rawConsent?.updatedAt === 'number' ? rawConsent.updatedAt : 0,
      policyVersion:
        typeof rawConsent?.policyVersion === 'string' && rawConsent.policyVersion
          ? rawConsent.policyVersion
          : MONETIZATION_POLICY_VERSION,
    },
    dailyRewards,
    consumedRewardSessions: Array.isArray(raw.consumedRewardSessions)
      ? raw.consumedRewardSessions.filter((s): s is string => typeof s === 'string').slice(-40)
      : [],
    ownedCosmeticPacks,
    pendingPurchases: Array.isArray(raw.pendingPurchases)
      ? raw.pendingPurchases.filter(
          (p): p is PendingPurchaseRecord =>
            Boolean(p && typeof p.productId === 'string' && typeof p.transactionId === 'string')
        )
      : [],
    equippedPortraitFrame,
    verifiedReceipts: Array.isArray(raw.verifiedReceipts)
      ? raw.verifiedReceipts
          .filter(
            (r): r is VerifiedReceiptAudit =>
              Boolean(r && typeof r.transactionId === 'string' && typeof r.productId === 'string')
          )
          .slice(-20)
      : [],
  };
}

export function isMinorAgeBracket(bracket: AgeBracket): boolean {
  return bracket === 'under_13' || bracket === 'teen_13_17';
}

export function isPersonalizedAdsAllowed(consent: MonetizationConsentState): boolean {
  if (isMinorAgeBracket(consent.ageBracket)) return false;
  if (consent.ageBracket === 'unknown') return false;
  return consent.status === 'accepted_personalized';
}

export function canInitializeAdSdk(consent: MonetizationConsentState): boolean {
  return consent.status === 'accepted_non_personalized' || consent.status === 'accepted_personalized';
}

export interface AdRequestSafetyOptions {
  adUnitId: string;
  nonPersonalizedOnly: boolean;
  tagForChildDirectedTreatment: boolean;
  tagForUnderAgeOfConsent: boolean;
  maxAdContentRating: 'G' | 'PG';
}

export function buildSafeAdRequestOptions(
  consent: MonetizationConsentState,
  platform: 'android' | 'ios' | 'web' = getNativePlatform()
): AdRequestSafetyOptions {
  const minor = isMinorAgeBracket(consent.ageBracket);
  const under13 = consent.ageBracket === 'under_13';
  return {
    adUnitId: OFFICIAL_TEST_REWARDED_AD_UNITS[platform],
    nonPersonalizedOnly: !isPersonalizedAdsAllowed(consent),
    tagForChildDirectedTreatment: under13,
    tagForUnderAgeOfConsent: minor || consent.ageBracket === 'unknown',
    maxAdContentRating: under13 ? 'G' : 'PG',
  };
}

export function getDailyRewardRemaining(
  state: MonetizationState,
  placement: RewardedAdPlacement,
  now = new Date()
): { used: number; limit: number; remaining: number } {
  const hydrated = hydrateMonetizationState(state, now);
  const limit = REWARDED_PLACEMENTS[placement].dailyLimit;
  const used =
    placement === 'fuel_restore_25'
      ? hydrated.dailyRewards.fuelCount
      : placement === 'free_car_wash'
      ? hydrated.dailyRewards.washCount
      : hydrated.dailyRewards.shiftBonusCount;
  return { used, limit, remaining: Math.max(0, limit - used) };
}

export interface RewardedAdGuardContext {
  isDriving: boolean;
  isDialogueOpen: boolean;
  isOnline?: boolean;
}

export type RewardedAdOutcomeStatus =
  | 'rewarded'
  | 'cancelled'
  | 'unavailable'
  | 'offline'
  | 'consent_required'
  | 'limit_reached'
  | 'blocked_context'
  | 'duplicate_blocked'
  | 'busy'
  | 'failed';

export interface RewardedAdResult {
  status: RewardedAdOutcomeStatus;
  placement: RewardedAdPlacement;
  sessionId: string;
  rewardVerified: boolean;
  messageTr: string;
}

export interface RewardedAdAdapter {
  readonly name: string;
  initialize(safety: AdRequestSafetyOptions): Promise<boolean>;
  showRewarded(params: {
    placement: RewardedAdPlacement;
    sessionId: string;
    safety: AdRequestSafetyOptions;
  }): Promise<{
    completed: boolean;
    cancelled?: boolean;
    unavailable?: boolean;
    verificationToken?: string;
    error?: string;
  }>;
}

/**
 * Runtime Capacitor 7 AdMob adapter (compatible with @capacitor-community/admob on Android & iOS).
 * Strictly uses official test ad units while productionEnabled === false and never touches banners/interstitials.
 */
interface CapacitorAdMobPluginLike {
  initialize(opts: Record<string, unknown>): Promise<void>;
  prepareRewardVideoAd(opts: Record<string, unknown>): Promise<void>;
  showRewardVideoAd(): Promise<{ type?: string; amount?: number } | null>;
}

function getNativeAdMobPlugin(): CapacitorAdMobPluginLike | null {
  try {
    const plugins = (Capacitor as unknown as { Plugins?: Record<string, unknown> })?.Plugins;
    const admob = plugins?.AdMob as CapacitorAdMobPluginLike | undefined;
    if (admob && typeof admob.prepareRewardVideoAd === 'function' && typeof admob.showRewardVideoAd === 'function') {
      return admob;
    }
    return null;
  } catch {
    return null;
  }
}

export class CapacitorRewardedAdAdapter implements RewardedAdAdapter {
  readonly name = 'capacitor_admob_test';
  private initialized = false;

  async initialize(safety: AdRequestSafetyOptions): Promise<boolean> {
    const plugin = getNativeAdMobPlugin();
    if (!plugin) return false;
    try {
      await plugin.initialize({
        initializeForTesting: true,
        tagForChildDirectedTreatment: safety.tagForChildDirectedTreatment,
        tagForUnderAgeOfConsent: safety.tagForUnderAgeOfConsent,
        maxAdContentRating: safety.maxAdContentRating,
      });
      this.initialized = true;
      return true;
    } catch {
      this.initialized = false;
      return false;
    }
  }

  async showRewarded(params: {
    placement: RewardedAdPlacement;
    sessionId: string;
    safety: AdRequestSafetyOptions;
  }): Promise<{
    completed: boolean;
    cancelled?: boolean;
    unavailable?: boolean;
    verificationToken?: string;
    error?: string;
  }> {
    const plugin = getNativeAdMobPlugin();
    if (!plugin) {
      return { completed: false, unavailable: true, error: 'native_admob_plugin_not_installed' };
    }
    if (!this.initialized) {
      const ok = await this.initialize(params.safety);
      if (!ok) return { completed: false, unavailable: true, error: 'admob_init_failed' };
    }
    try {
      await plugin.prepareRewardVideoAd({
        adId: params.safety.adUnitId,
        isTesting: true,
        npa: params.safety.nonPersonalizedOnly,
      });
      const reward = await plugin.showRewardVideoAd();
      if (reward && (typeof reward.amount === 'number' ? reward.amount > 0 : true)) {
        return {
          completed: true,
          verificationToken: `admob_test_${params.sessionId}_${Date.now()}`,
        };
      }
      return { completed: false, cancelled: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/cancel|dismiss|closed/i.test(msg)) {
        return { completed: false, cancelled: true };
      }
      return { completed: false, unavailable: true, error: msg };
    }
  }
}

export type SandboxAdSimulationMode = 'rewarded' | 'cancelled' | 'unavailable' | 'failed';

export class SandboxRewardedAdAdapter implements RewardedAdAdapter {
  readonly name = 'sandbox_mock_rewarded';
  public initialized = false;
  public lastSafetyOptions: AdRequestSafetyOptions | null = null;
  public nextOutcome: SandboxAdSimulationMode = 'rewarded';

  async initialize(safety: AdRequestSafetyOptions): Promise<boolean> {
    this.initialized = true;
    this.lastSafetyOptions = safety;
    return true;
  }

  async showRewarded(params: {
    placement: RewardedAdPlacement;
    sessionId: string;
    safety: AdRequestSafetyOptions;
  }): Promise<{
    completed: boolean;
    cancelled?: boolean;
    unavailable?: boolean;
    verificationToken?: string;
    error?: string;
  }> {
    this.lastSafetyOptions = params.safety;
    if (this.nextOutcome === 'cancelled') {
      return { completed: false, cancelled: true };
    }
    if (this.nextOutcome === 'unavailable') {
      return { completed: false, unavailable: true, error: 'sandbox_no_fill' };
    }
    if (this.nextOutcome === 'failed') {
      return { completed: false, error: 'sandbox_network_error' };
    }
    return {
      completed: true,
      verificationToken: `sandbox_verified_${params.sessionId}`,
    };
  }
}

// ==================== STORE BILLING & RECEIPT VALIDATION (GOOGLE PLAY / STOREKIT 2) ====================

export interface StoreProductListing {
  productId: string;
  /** Localized formatted price from Google Play / StoreKit, or null when store is not connected (NEVER hardcoded!) */
  localizedPrice: string | null;
  currencyCode: string | null;
  availableForPurchase: boolean;
  source: 'google_play' | 'apple_storekit' | 'sandbox';
}

export interface PurchaseReceiptPayload {
  transactionId: string;
  productId: string;
  platform: 'android' | 'ios' | 'sandbox';
  receiptToken: string;
  purchasedAt: number;
}

export type PurchaseFlowStatus =
  | 'purchased'
  | 'pending'
  | 'cancelled'
  | 'already_owned'
  | 'offline'
  | 'verification_failed'
  | 'disabled'
  | 'failed';

export interface PurchaseFlowResult {
  status: PurchaseFlowStatus;
  productId: string;
  transactionId?: string;
  messageTr: string;
}

export interface RestorePurchasesResult {
  ok: boolean;
  restoredProductIds: string[];
  pendingProductIds: string[];
  messageTr: string;
}

export interface StoreBillingAdapter {
  readonly name: string;
  fetchProductListings(productIds: string[]): Promise<StoreProductListing[]>;
  purchaseProduct(productId: string): Promise<{
    status: 'purchased' | 'pending' | 'cancelled' | 'failed';
    receipt?: PurchaseReceiptPayload;
    error?: string;
  }>;
  restorePurchases(): Promise<{
    ok: boolean;
    receipts: PurchaseReceiptPayload[];
    pending: PendingPurchaseRecord[];
    error?: string;
  }>;
  verifyReceipt(receipt: PurchaseReceiptPayload): Promise<{ valid: boolean; reason?: string }>;
}

interface CapacitorPurchasesPluginLike {
  getProducts?(opts: { productIdentifiers: string[] }): Promise<{
    products?: Array<{ identifier: string; priceString?: string; currencyCode?: string }>;
  }>;
  purchaseProduct?(opts: { productIdentifier: string }): Promise<{
    transactionId?: string;
    pending?: boolean;
    receipt?: string;
  }>;
  restorePurchases?(): Promise<{
    transactions?: Array<{ productIdentifier: string; transactionId: string; receipt?: string }>;
  }>;
}

function getNativePurchasesPlugin(): CapacitorPurchasesPluginLike | null {
  try {
    const plugins = (Capacitor as unknown as { Plugins?: Record<string, unknown> })?.Plugins;
    const purchases = plugins?.NativePurchases as CapacitorPurchasesPluginLike | undefined;
    if (purchases && typeof purchases.purchaseProduct === 'function') {
      return purchases;
    }
    return null;
  } catch {
    return null;
  }
}

export class SandboxStoreBillingAdapter implements StoreBillingAdapter {
  readonly name = 'sandbox_mock_billing';
  public nextPurchaseOutcome: 'purchased' | 'pending' | 'cancelled' | 'failed' = 'purchased';
  public forceVerificationFailure = false;
  private sandboxOwnedReceipts: PurchaseReceiptPayload[] = [];

  seedRestorableReceipt(productId: string): void {
    if (this.sandboxOwnedReceipts.some((r) => r.productId === productId)) return;
    this.sandboxOwnedReceipts.push({
      transactionId: `sandbox_restore_${productId}_${Date.now()}`,
      productId,
      platform: 'sandbox',
      receiptToken: `sandbox_sig_${productId}_verified`,
      purchasedAt: Date.now(),
    });
  }

  async fetchProductListings(productIds: string[]): Promise<StoreProductListing[]> {
    const nativePlugin = getNativePurchasesPlugin();
    const platform = getNativePlatform();
    if (nativePlugin?.getProducts && getMonetizationConfig().productionEnabled) {
      try {
        const res = await nativePlugin.getProducts({ productIdentifiers: productIds });
        const byId = new Map((res.products ?? []).map((p) => [p.identifier, p]));
        return productIds.map((id) => {
          const hit = byId.get(id);
          return {
            productId: id,
            localizedPrice: hit?.priceString ?? null,
            currencyCode: hit?.currencyCode ?? null,
            availableForPurchase: Boolean(hit),
            source: platform === 'ios' ? 'apple_storekit' : 'google_play',
          };
        });
      } catch {
        // Fall through cleanly to unpriced sandbox listing
      }
    }
    return productIds.map((productId) => ({
      productId,
      localizedPrice: null,
      currencyCode: null,
      availableForPurchase: true,
      source: 'sandbox',
    }));
  }

  async purchaseProduct(productId: string): Promise<{
    status: 'purchased' | 'pending' | 'cancelled' | 'failed';
    receipt?: PurchaseReceiptPayload;
    error?: string;
  }> {
    if (this.nextPurchaseOutcome === 'cancelled') {
      return { status: 'cancelled' };
    }
    if (this.nextPurchaseOutcome === 'failed') {
      return { status: 'failed', error: 'sandbox_billing_error' };
    }
    const txId = `sandbox_tx_${productId}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const receipt: PurchaseReceiptPayload = {
      transactionId: txId,
      productId,
      platform: 'sandbox',
      receiptToken: `sandbox_sig_${txId}`,
      purchasedAt: Date.now(),
    };
    if (this.nextPurchaseOutcome === 'pending') {
      return { status: 'pending', receipt };
    }
    this.sandboxOwnedReceipts.push(receipt);
    return { status: 'purchased', receipt };
  }

  async restorePurchases(): Promise<{
    ok: boolean;
    receipts: PurchaseReceiptPayload[];
    pending: PendingPurchaseRecord[];
    error?: string;
  }> {
    return {
      ok: true,
      receipts: [...this.sandboxOwnedReceipts],
      pending: [],
    };
  }

  async verifyReceipt(receipt: PurchaseReceiptPayload): Promise<{ valid: boolean; reason?: string }> {
    if (this.forceVerificationFailure) {
      return { valid: false, reason: 'forced_verification_failure' };
    }
    if (!receipt.transactionId || !receipt.productId || !receipt.receiptToken) {
      return { valid: false, reason: 'malformed_receipt' };
    }
    if (!getCosmeticProduct(receipt.productId)) {
      return { valid: false, reason: 'unknown_product' };
    }
    const cfg = getMonetizationConfig();
    if (cfg.productionEnabled) {
      if (!cfg.receiptVerifyEndpoint) {
        return { valid: false, reason: 'missing_server_receipt_validator' };
      }
      // Production path: server-side verification hook (Google Play Developer API / Apple App Store Server API)
      try {
        const res = await fetch(cfg.receiptVerifyEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(receipt),
        });
        if (!res.ok) return { valid: false, reason: `http_${res.status}` };
        const data = (await res.json()) as { valid?: boolean; reason?: string };
        return { valid: Boolean(data.valid), reason: data.reason };
      } catch {
        return { valid: false, reason: 'verification_network_error' };
      }
    }
    // Sandbox validation ensures non-empty signed sandbox receipt token
    return {
      valid: receipt.receiptToken.startsWith('sandbox_sig_'),
      reason: receipt.receiptToken.startsWith('sandbox_sig_') ? undefined : 'invalid_sandbox_signature',
    };
  }
}

// ==================== MONETIZATION MANAGER (CONSENT + REWARDED + COSMETIC IAP) ====================

export class MonetizationManager {
  private adAdapter: RewardedAdAdapter;
  private billingAdapter: StoreBillingAdapter;
  private sdkInitialized = false;
  private activeAdSessionId: string | null = null;
  private activePurchaseProductId: string | null = null;
  private inMemoryConsumedSessions = new Set<string>();
  private onlineChecker: () => boolean;

  constructor(opts?: {
    adAdapter?: RewardedAdAdapter;
    billingAdapter?: StoreBillingAdapter;
    onlineChecker?: () => boolean;
  }) {
    const hasNativeAdMob = Boolean(getNativeAdMobPlugin());
    this.adAdapter =
      opts?.adAdapter ?? (hasNativeAdMob ? new CapacitorRewardedAdAdapter() : new SandboxRewardedAdAdapter());
    this.billingAdapter = opts?.billingAdapter ?? new SandboxStoreBillingAdapter();
    this.onlineChecker =
      opts?.onlineChecker ??
      (() => {
        try {
          return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
        } catch {
          return true;
        }
      });
  }

  getAdAdapter(): RewardedAdAdapter {
    return this.adAdapter;
  }

  getBillingAdapter(): StoreBillingAdapter {
    return this.billingAdapter;
  }

  isSdkInitialized(): boolean {
    return this.sdkInitialized;
  }

  isOnline(): boolean {
    return this.onlineChecker();
  }

  /**
   * Updates consent preferences with strict child-safety rules.
   * Minors (under_13 / teen_13_17) are forced to non-personalized ads only.
   */
  setConsent(
    profile: PlayerProfile,
    status: ConsentStatus,
    ageBracket: AgeBracket,
    now = new Date()
  ): MonetizationState {
    const mon = hydrateMonetizationState(profile.monetization, now);
    const safeStatus: ConsentStatus =
      (ageBracket === 'under_13' || ageBracket === 'teen_13_17') && status === 'accepted_personalized'
        ? 'accepted_non_personalized'
        : status;
    mon.consent = {
      status: safeStatus,
      ageBracket,
      updatedAt: now.getTime(),
      policyVersion: MONETIZATION_POLICY_VERSION,
    };
    profile.monetization = mon;
    if (!canInitializeAdSdk(mon.consent)) {
      this.sdkInitialized = false;
    }
    return mon;
  }

  /**
   * Initializes ad SDK ONLY AFTER valid user consent has been explicitly recorded.
   */
  async initializeAdSdkIfConsented(profile: PlayerProfile): Promise<boolean> {
    const mon = hydrateMonetizationState(profile.monetization);
    profile.monetization = mon;
    if (!canInitializeAdSdk(mon.consent)) {
      this.sdkInitialized = false;
      return false;
    }
    if (!this.isOnline()) return false;
    const safety = buildSafeAdRequestOptions(mon.consent);
    const ok = await this.adAdapter.initialize(safety);
    this.sdkInitialized = ok;
    return ok;
  }

  /**
   * Executes an optional rewarded ad flow with strict safety guards:
   * - Never during driving or active passenger conversations
   * - Requires online connection (graceful offline fallback)
   * - Requires explicit prior consent before initializing ad SDK
   * - Enforces daily caps (fuel 2/day, wash 1/day, shift bonus 1/day)
   * - Prevents concurrent requests & duplicate/replayed reward callbacks
   */
  async requestRewardedAd(
    profile: PlayerProfile,
    placement: RewardedAdPlacement,
    guard: RewardedAdGuardContext,
    onVerifiedReward: (sessionId: string) => void,
    now = new Date()
  ): Promise<RewardedAdResult> {
    const mon = hydrateMonetizationState(profile.monetization, now);
    profile.monetization = mon;
    const sessionId = `${placement}_${now.getTime()}_${Math.floor(Math.random() * 100000)}`;

    if (guard.isDriving || guard.isDialogueOpen) {
      return {
        status: 'blocked_context',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Sürüş veya yolcu sohbeti sırasında reklam gösterilemez.',
      };
    }

    if (this.activeAdSessionId) {
      return {
        status: 'busy',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Zaten devam eden bir ödüllü reklam isteği var.',
      };
    }

    const online = guard.isOnline ?? this.isOnline();
    if (!online) {
      return {
        status: 'offline',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Çevrimdışı moddasın — reklamlar internet gerektirir. Ücretsiz oyun deneyimi kesintisiz devam eder.',
      };
    }

    if (!canInitializeAdSdk(mon.consent)) {
      return {
        status: 'consent_required',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Ödüllü reklamlar için önce Gizlilik & Reklam Tercihleri onayı gereklidir.',
      };
    }

    const quota = getDailyRewardRemaining(mon, placement, now);
    if (quota.remaining <= 0) {
      return {
        status: 'limit_reached',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: `Bugünkü ${REWARDED_PLACEMENTS[placement].titleTr} hakkın doldu (${quota.used}/${quota.limit}). Yarın yenilenir.`,
      };
    }

    this.activeAdSessionId = sessionId;
    try {
      const safety = buildSafeAdRequestOptions(mon.consent);
      if (!this.sdkInitialized) {
        const initOk = await this.adAdapter.initialize(safety);
        this.sdkInitialized = initOk;
        if (!initOk) {
          return {
            status: 'unavailable',
            placement,
            sessionId,
            rewardVerified: false,
            messageTr: 'Şu anda uygun ödüllü reklam bulunamadı. Daha sonra tekrar deneyebilirsin.',
          };
        }
      }

      const showRes = await this.adAdapter.showRewarded({ placement, sessionId, safety });
      if (!showRes.completed || !showRes.verificationToken) {
        if (showRes.cancelled) {
          return {
            status: 'cancelled',
            placement,
            sessionId,
            rewardVerified: false,
            messageTr: 'Reklam tamamlanmadan kapatıldı — ödül verilmedi.',
          };
        }
        if (showRes.unavailable) {
          return {
            status: 'unavailable',
            placement,
            sessionId,
            rewardVerified: false,
            messageTr: 'Şu anda gösterilecek ödüllü reklam hazır değil. Ücretsiz oyuna devam edebilirsin.',
          };
        }
        return {
          status: 'failed',
          placement,
          sessionId,
          rewardVerified: false,
          messageTr: 'Reklam yüklenirken bağlantı sorunu oluştu. Ödül verilmedi.',
        };
      }

      return this.consumeVerifiedRewardCallback(profile, placement, sessionId, showRes.verificationToken, onVerifiedReward, now);
    } finally {
      this.activeAdSessionId = null;
    }
  }

  /**
   * Idempotent reward consumer — strictly prevents duplicate/replayed callbacks from granting rewards twice.
   */
  consumeVerifiedRewardCallback(
    profile: PlayerProfile,
    placement: RewardedAdPlacement,
    sessionId: string,
    verificationToken: string,
    onVerifiedReward: (sessionId: string) => void,
    now = new Date()
  ): RewardedAdResult {
    const mon = hydrateMonetizationState(profile.monetization, now);
    profile.monetization = mon;

    if (!verificationToken || verificationToken.trim().length < 6) {
      return {
        status: 'failed',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Reklam ödül doğrulaması geçersiz — ödül verilmedi.',
      };
    }

    if (this.inMemoryConsumedSessions.has(sessionId) || mon.consumedRewardSessions.includes(sessionId)) {
      return {
        status: 'duplicate_blocked',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Bu reklam ödülü daha önce tanımlandı (tekrar engellendi).',
      };
    }

    const quota = getDailyRewardRemaining(mon, placement, now);
    if (quota.remaining <= 0) {
      return {
        status: 'limit_reached',
        placement,
        sessionId,
        rewardVerified: false,
        messageTr: 'Günlük ödüllü reklam sınırına ulaşıldı.',
      };
    }

    // Mark consumed BEFORE invoking reward callback so re-entrant calls cannot duplicate!
    this.inMemoryConsumedSessions.add(sessionId);
    mon.consumedRewardSessions = [...mon.consumedRewardSessions, sessionId].slice(-40);
    if (placement === 'fuel_restore_25') mon.dailyRewards.fuelCount += 1;
    else if (placement === 'free_car_wash') mon.dailyRewards.washCount += 1;
    else if (placement === 'shift_bonus_20') mon.dailyRewards.shiftBonusCount += 1;
    profile.monetization = mon;

    onVerifiedReward(sessionId);

    return {
      status: 'rewarded',
      placement,
      sessionId,
      rewardVerified: true,
      messageTr: `${REWARDED_PLACEMENTS[placement].icon} ${REWARDED_PLACEMENTS[placement].titleTr} başarıyla tanımlandı!`,
    };
  }

  // ==================== PREMIUM COSMETICS & BILLING ====================

  async fetchCosmeticListings(): Promise<StoreProductListing[]> {
    const ids = PREMIUM_COSMETIC_PRODUCTS.map((p) => p.productId);
    if (!this.isOnline()) {
      return ids.map((productId) => ({
        productId,
        localizedPrice: null,
        currencyCode: null,
        availableForPurchase: false,
        source: 'sandbox',
      }));
    }
    return this.billingAdapter.fetchProductListings(ids);
  }

  /**
   * Unlocks all cosmetic parts of owned packs into BOTH Taxi and TAG customization inventories.
   * Never grants stats, money, speed, or pay-to-win advantages.
   */
  syncCosmeticEntitlements(profile: PlayerProfile): void {
    const mon = hydrateMonetizationState(profile.monetization);
    profile.monetization = mon;

    const unlockedParts = new Set<string>();
    for (const packId of mon.ownedCosmeticPacks) {
      const def = getCosmeticProduct(packId);
      if (!def) continue;
      for (const partId of def.unlockPartIds) unlockedParts.add(partId);
    }
    if (unlockedParts.size === 0) return;

    const addToCustom = (custom?: { ownedIds: string[] }) => {
      if (!custom) return;
      for (const id of unlockedParts) {
        if (!custom.ownedIds.includes(id)) custom.ownedIds.push(id);
      }
    };
    addToCustom(profile.customization);
    if (profile.careers) {
      addToCustom(profile.careers.taxi?.customization);
      addToCustom(profile.careers.tag?.customization);
    }
  }

  async purchaseCosmeticPack(
    profile: PlayerProfile,
    productId: string,
    now = new Date()
  ): Promise<PurchaseFlowResult> {
    const product = getCosmeticProduct(productId);
    if (!product) {
      return { status: 'failed', productId, messageTr: 'Kozmetik paketi bulunamadı.' };
    }
    const mon = hydrateMonetizationState(profile.monetization, now);
    profile.monetization = mon;

    if (mon.ownedCosmeticPacks.includes(productId)) {
      this.syncCosmeticEntitlements(profile);
      return {
        status: 'already_owned',
        productId,
        messageTr: `${product.titleTr} hesabında zaten açık.`,
      };
    }

    if (!this.isOnline()) {
      return {
        status: 'offline',
        productId,
        messageTr: 'Satın alma veya geri yükleme için internet bağlantısı gerekir. Çevrimdışı sürüşe devam edebilirsin.',
      };
    }

    if (this.activePurchaseProductId) {
      return {
        status: 'failed',
        productId,
        messageTr: 'Devam eden başka bir mağaza işlemi var.',
      };
    }

    this.activePurchaseProductId = productId;
    try {
      const res = await this.billingAdapter.purchaseProduct(productId);
      if (res.status === 'cancelled') {
        return { status: 'cancelled', productId, messageTr: 'İşlem kullanıcı tarafından iptal edildi.' };
      }
      if (res.status === 'pending' && res.receipt) {
        const exists = mon.pendingPurchases.some((p) => p.transactionId === res.receipt!.transactionId);
        if (!exists) {
          mon.pendingPurchases.push({
            productId,
            transactionId: res.receipt.transactionId,
            platform: res.receipt.platform,
            createdAt: now.getTime(),
            status: 'pending_store_approval',
          });
        }
        profile.monetization = mon;
        return {
          status: 'pending',
          productId,
          transactionId: res.receipt.transactionId,
          messageTr:
            'İşlem mağaza onayı bekliyor (Ask-to-Buy / bekleyen ödeme). Onaylandığında otomatik olarak açılacak.',
        };
      }
      if (res.status !== 'purchased' || !res.receipt) {
        return {
          status: 'failed',
          productId,
          messageTr: 'Mağaza işlemi tamamlanamadı. Hesabından tahsilat yapılmadı.',
        };
      }

      const verify = await this.billingAdapter.verifyReceipt(res.receipt);
      if (!verify.valid) {
        return {
          status: 'verification_failed',
          productId,
          transactionId: res.receipt.transactionId,
          messageTr: 'İşlem makbuzu doğrulanamadı — güvenlik nedeniyle paket açılmadı.',
        };
      }

      if (!mon.ownedCosmeticPacks.includes(productId)) {
        mon.ownedCosmeticPacks.push(productId);
      }
      mon.pendingPurchases = mon.pendingPurchases.filter((p) => p.productId !== productId);
      mon.verifiedReceipts = [
        ...mon.verifiedReceipts.filter((r) => r.transactionId !== res.receipt!.transactionId),
        {
          transactionId: res.receipt.transactionId,
          productId,
          platform: res.receipt.platform,
          verifiedAt: now.getTime(),
        },
      ].slice(-20);
      profile.monetization = mon;
      this.syncCosmeticEntitlements(profile);

      return {
        status: 'purchased',
        productId,
        transactionId: res.receipt.transactionId,
        messageTr: `✨ ${product.titleTr} (Sandbox/Test) kozmetik olarak açıldı! Garajda ve profilde kullanabilirsin.`,
      };
    } finally {
      this.activePurchaseProductId = null;
    }
  }

  async restoreCosmeticPurchases(profile: PlayerProfile, now = new Date()): Promise<RestorePurchasesResult> {
    const mon = hydrateMonetizationState(profile.monetization, now);
    profile.monetization = mon;

    if (!this.isOnline()) {
      return {
        ok: false,
        restoredProductIds: [],
        pendingProductIds: mon.pendingPurchases.map((p) => p.productId),
        messageTr: 'Satın alımları geri yüklemek için internet bağlantısı gerekir.',
      };
    }

    const res = await this.billingAdapter.restorePurchases();
    if (!res.ok) {
      return {
        ok: false,
        restoredProductIds: [],
        pendingProductIds: mon.pendingPurchases.map((p) => p.productId),
        messageTr: 'Mağaza geri yükleme şu anda yapılamadı.',
      };
    }

    const restored: string[] = [];
    for (const receipt of res.receipts) {
      const verify = await this.billingAdapter.verifyReceipt(receipt);
      if (!verify.valid) continue;
      if (!mon.ownedCosmeticPacks.includes(receipt.productId)) {
        mon.ownedCosmeticPacks.push(receipt.productId);
        restored.push(receipt.productId);
      }
      mon.pendingPurchases = mon.pendingPurchases.filter((p) => p.productId !== receipt.productId);
      if (!mon.verifiedReceipts.some((r) => r.transactionId === receipt.transactionId)) {
        mon.verifiedReceipts.push({
          transactionId: receipt.transactionId,
          productId: receipt.productId,
          platform: receipt.platform,
          verifiedAt: now.getTime(),
        });
      }
    }

    for (const pend of res.pending) {
      if (!mon.pendingPurchases.some((p) => p.transactionId === pend.transactionId)) {
        mon.pendingPurchases.push(pend);
      }
    }

    mon.verifiedReceipts = mon.verifiedReceipts.slice(-20);
    profile.monetization = mon;
    this.syncCosmeticEntitlements(profile);

    return {
      ok: true,
      restoredProductIds: restored,
      pendingProductIds: mon.pendingPurchases.map((p) => p.productId),
      messageTr:
        restored.length > 0
          ? `✅ ${restored.length} kozmetik paket başarıyla geri yüklendi.`
          : mon.ownedCosmeticPacks.length > 0
          ? 'Mevcut tüm kozmetik paketlerin zaten hesabında aktif.'
          : 'Geri yüklenecek önceki satın alım bulunamadı.',
    };
  }
}

export const monetization = new MonetizationManager();
