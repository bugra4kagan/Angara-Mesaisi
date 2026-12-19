import { COSMETIC_SLOT_FIELDS, CUSTOM_PARTS } from '../data/customization';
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
  canUseCosmeticPortrait,
  getCosmeticProduct,
  OFFICIAL_TEST_REWARDED_AD_UNITS,
  PREMIUM_COSMETIC_PRODUCTS,
  REWARDED_PLACEMENTS,
} from '../data/monetizationCatalog';
import { getNativePlatform } from './nativeBridge';

export const MONETIZATION_POLICY_VERSION = 'v1-2026-12';

/** Local sandbox configuration. */
export interface MonetizationRuntimeConfig {
  productionEnabled: boolean;
  /** Shows the practice ad cards and trial store. Off in release builds: players must never see test features. */
  sandboxEnabled: boolean;
  allowBanners: false;
  allowInterstitials: false;
  allowSubscriptions: false;
  allowRandomizedPaidRewards: false;
}

export function getMonetizationConfig(): MonetizationRuntimeConfig {
  // This client supports sandbox activity only. Production requires a separate server-backed flow.
  return {
    productionEnabled: false,
    sandboxEnabled: import.meta.env?.PROD !== true,
    allowBanners: false,
    allowInterstitials: false,
    allowSubscriptions: false,
    allowRandomizedPaidRewards: false,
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
            Boolean(p && p.platform === 'sandbox' && getCosmeticProduct(p.productId) && typeof p.transactionId === 'string')
        )
      : [],
    equippedPortraitFrame,
    verifiedReceipts: Array.isArray(raw.verifiedReceipts)
      ? raw.verifiedReceipts
          .filter(
            (r): r is VerifiedReceiptAudit =>
              Boolean(r && r.platform === 'sandbox' && typeof r.transactionId === 'string' && getCosmeticProduct(r.productId))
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
  sandboxRewardGranted: boolean;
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
    error?: string;
  }> {
    const platform = getNativePlatform();
    if (platform === 'web') return { completed: false, unavailable: true };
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
        adId: OFFICIAL_TEST_REWARDED_AD_UNITS[platform],
        isTesting: true,
        npa: params.safety.nonPersonalizedOnly,
      });
      const reward = await plugin.showRewardVideoAd();
      if (reward && typeof reward.amount === 'number' && Number.isFinite(reward.amount) && reward.amount > 0) {
        return {
          completed: true,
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

export class SandboxStoreBillingAdapter implements StoreBillingAdapter {
  readonly name = 'sandbox_mock_billing';
  public nextPurchaseOutcome: 'purchased' | 'pending' | 'cancelled' | 'failed' = 'purchased';
  public forceVerificationFailure = false;
  /** What the simulated store answers the next time a waiting purchase is checked. */
  public pendingDecision: 'waiting' | 'approved' | 'declined' = 'approved';
  private sandboxOwnedReceipts: PurchaseReceiptPayload[];
  private sandboxPendingReceipts: PurchaseReceiptPayload[];

  constructor(private readonly storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    this.sandboxOwnedReceipts = this.readLedger(SandboxStoreBillingAdapter.ledgerKey);
    this.sandboxPendingReceipts = this.readLedger(SandboxStoreBillingAdapter.pendingKey);
  }

  private static readonly ledgerKey = 'angara_cosmetic_demo_ledger_v2';
  private static readonly pendingKey = 'angara_cosmetic_demo_pending_v1';

  private readLedger(key: string): PurchaseReceiptPayload[] {
    try {
      const stored: unknown = JSON.parse(this.storage?.getItem(key) ?? '[]');
      if (!Array.isArray(stored)) return [];
      const seen = new Set<string>();
      return stored.filter((receipt: PurchaseReceiptPayload) => {
        if (!receipt || receipt.platform !== 'sandbox' || !getCosmeticProduct(receipt.productId) ||
            typeof receipt.transactionId !== 'string' || !receipt.transactionId.startsWith('sandbox_tx_') ||
            receipt.receiptToken !== `sandbox_sig_${receipt.transactionId}` ||
            !Number.isSafeInteger(receipt.purchasedAt) || seen.has(receipt.productId)) return false;
        seen.add(receipt.productId);
        return true;
      }).slice(0, PREMIUM_COSMETIC_PRODUCTS.length);
    } catch {
      return [];
    }
  }

  private persistLedger(): void {
    try {
      this.storage?.setItem(SandboxStoreBillingAdapter.ledgerKey, JSON.stringify(this.sandboxOwnedReceipts));
      this.storage?.setItem(SandboxStoreBillingAdapter.pendingKey, JSON.stringify(this.sandboxPendingReceipts));
    } catch {
      // Storage may be disabled. The current session still has its demonstration receipts.
    }
  }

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
    if (!getCosmeticProduct(productId)) return { status: 'failed', error: 'unknown_product' };
    const previous = this.sandboxOwnedReceipts.find((receipt) => receipt.productId === productId);
    if (previous) return { status: 'purchased', receipt: { ...previous } };
    const txId = `sandbox_tx_${productId}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const receipt: PurchaseReceiptPayload = {
      transactionId: txId,
      productId,
      platform: 'sandbox',
      receiptToken: `sandbox_sig_${txId}`,
      purchasedAt: Date.now(),
    };
    if (this.nextPurchaseOutcome === 'pending') {
      const waiting = this.sandboxPendingReceipts.find((entry) => entry.productId === productId);
      if (waiting) return { status: 'pending', receipt: { ...waiting } };
      this.sandboxPendingReceipts.push({ ...receipt });
      this.persistLedger();
      return { status: 'pending', receipt };
    }
    this.sandboxOwnedReceipts.push({ ...receipt });
    this.persistLedger();
    return { status: 'purchased', receipt };
  }

  async restorePurchases(): Promise<{
    ok: boolean;
    receipts: PurchaseReceiptPayload[];
    pending: PendingPurchaseRecord[];
    error?: string;
  }> {
    if (this.pendingDecision !== 'waiting' && this.sandboxPendingReceipts.length > 0) {
      if (this.pendingDecision === 'approved') {
        this.sandboxOwnedReceipts.push(...this.sandboxPendingReceipts.filter((waiting) =>
          !this.sandboxOwnedReceipts.some((owned) => owned.productId === waiting.productId)));
      }
      this.sandboxPendingReceipts = [];
      this.persistLedger();
    }
    return {
      ok: true,
      receipts: this.sandboxOwnedReceipts.map((receipt) => ({ ...receipt })),
      pending: this.sandboxPendingReceipts.map((receipt) => ({
        productId: receipt.productId,
        transactionId: receipt.transactionId,
        platform: receipt.platform,
        createdAt: receipt.purchasedAt,
        status: 'pending_store_approval' as const,
      })),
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
    const valid = receipt.platform === 'sandbox' && this.sandboxOwnedReceipts.some((issued) =>
      issued.transactionId === receipt.transactionId &&
      issued.productId === receipt.productId &&
      issued.receiptToken === receipt.receiptToken
    );
    return { valid, reason: valid ? undefined : 'unknown_sandbox_receipt' };
  }
}

// ==================== MONETIZATION MANAGER (CONSENT + REWARDED + COSMETIC IAP) ====================

export class MonetizationManager {
  private adAdapter: RewardedAdAdapter;
  private billingAdapter: StoreBillingAdapter;
  private sdkInitialized = false;
  private activeAdSessionId: string | null = null;
  private activePurchaseProductId: string | null = null;
  private restoreInProgress = false;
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
   * - The daily right is used only when the reward was really applied (callback returning false gives it back)
   */
  async requestRewardedAd(
    profile: PlayerProfile,
    placement: RewardedAdPlacement,
    guard: RewardedAdGuardContext,
    onVerifiedReward: (sessionId: string) => boolean | void,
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
        sandboxRewardGranted: false,
        messageTr: 'Sürüş veya yolcu sohbeti sırasında reklam gösterilemez.',
      };
    }

    if (this.activeAdSessionId) {
      return {
        status: 'busy',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Zaten devam eden bir ödüllü reklam isteği var.',
      };
    }

    const online = guard.isOnline ?? this.isOnline();
    if (!online) {
      return {
        status: 'offline',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Çevrimdışı moddasın — reklamlar internet gerektirir. Ücretsiz oyun deneyimi kesintisiz devam eder.',
      };
    }

    if (!canInitializeAdSdk(mon.consent)) {
      return {
        status: 'consent_required',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Ödüllü reklamlar için önce Gizlilik & Reklam Tercihleri onayı gereklidir.',
      };
    }

    const quota = getDailyRewardRemaining(mon, placement, now);
    if (quota.remaining <= 0) {
      return {
        status: 'limit_reached',
        placement,
        sessionId,
        sandboxRewardGranted: false,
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
            sandboxRewardGranted: false,
            messageTr: 'Şu anda uygun ödüllü reklam bulunamadı. Daha sonra tekrar deneyebilirsin.',
          };
        }
      }

      const showRes = await this.adAdapter.showRewarded({ placement, sessionId, safety });
      if (!showRes.completed) {
        if (showRes.cancelled) {
          return {
            status: 'cancelled',
            placement,
            sessionId,
            sandboxRewardGranted: false,
            messageTr: 'Reklam tamamlanmadan kapatıldı. Ödül verilmedi, günlük hakkın düşmedi.',
          };
        }
        if (showRes.unavailable) {
          return {
            status: 'unavailable',
            placement,
            sessionId,
            sandboxRewardGranted: false,
            messageTr: 'Şu anda gösterilecek ödüllü reklam hazır değil. Ücretsiz oyuna devam edebilirsin.',
          };
        }
        return {
          status: 'failed',
          placement,
          sessionId,
          sandboxRewardGranted: false,
          messageTr: 'Reklam yüklenirken bağlantı sorunu oluştu. Ödül verilmedi, günlük hakkın düşmedi.',
        };
      }

      return this.#grantSandboxReward(profile, placement, sessionId, onVerifiedReward, now);
    } catch {
      return {
        status: 'failed',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Reklam gösterilirken bir sorun oluştu. Ödül verilmedi, günlük hakkın düşmedi.',
      };
    } finally {
      this.activeAdSessionId = null;
    }
  }

  /**
   * Grants a local sandbox benefit after the active test session completes.
   */
  #grantSandboxReward(
    profile: PlayerProfile,
    placement: RewardedAdPlacement,
    sessionId: string,
    onVerifiedReward: (sessionId: string) => boolean | void,
    now = new Date()
  ): RewardedAdResult {
    const mon = hydrateMonetizationState(profile.monetization, now);
    profile.monetization = mon;

    if (this.inMemoryConsumedSessions.has(sessionId) || mon.consumedRewardSessions.includes(sessionId)) {
      return {
        status: 'duplicate_blocked',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Bu reklam ödülü daha önce tanımlandı (tekrar engellendi).',
      };
    }

    const quota = getDailyRewardRemaining(mon, placement, now);
    if (quota.remaining <= 0) {
      return {
        status: 'limit_reached',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Günlük ödüllü reklam sınırına ulaşıldı.',
      };
    }

    // Mark consumed BEFORE invoking reward callback so re-entrant calls cannot duplicate!
    this.inMemoryConsumedSessions.add(sessionId);
    mon.consumedRewardSessions = [...mon.consumedRewardSessions, sessionId].slice(-40);
    const counter = placement === 'fuel_restore_25' ? 'fuelCount' : placement === 'free_car_wash' ? 'washCount' : 'shiftBonusCount';
    mon.dailyRewards[counter] += 1;
    profile.monetization = mon;

    let applied = false;
    try {
      applied = onVerifiedReward(sessionId) !== false;
    } catch {
      // Treated as not applied below; the session stays consumed so it can never pay out later.
    }
    if (!applied) {
      const usage = profile.monetization.dailyRewards;
      usage[counter] = Math.max(0, usage[counter] - 1);
      return {
        status: 'failed',
        placement,
        sessionId,
        sandboxRewardGranted: false,
        messageTr: 'Ödül şu anda uygulanamadı. Günlük hakkın düşmedi, tekrar deneyebilirsin.',
      };
    }

    return {
      status: 'rewarded',
      placement,
      sessionId,
      sandboxRewardGranted: true,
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
    if (profile.driverPortraitId && !canUseCosmeticPortrait(profile.driverPortraitId, mon.ownedCosmeticPacks)) {
      profile.driverPortraitId = undefined;
    }
    const syncCustomization = (custom?: PlayerProfile['customization']) => {
      if (!custom) return;
      for (const part of CUSTOM_PARTS) {
        if (!part.premiumPackId || unlockedParts.has(part.id)) continue;
        if (custom.ownedIds.includes(part.id)) custom.ownedIds = custom.ownedIds.filter((id) => id !== part.id);
        const field = COSMETIC_SLOT_FIELDS[part.slot];
        if (custom[field] === part.id) custom[field] = CUSTOM_PARTS.find((entry) => entry.slot === part.slot)!.id;
      }
      for (const id of unlockedParts) {
        if (!custom.ownedIds.includes(id)) custom.ownedIds.push(id);
      }
    };
    syncCustomization(profile.customization);
    if (profile.careers) {
      syncCustomization(profile.careers.taxi?.customization);
      syncCustomization(profile.careers.tag?.customization);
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
    let mon = hydrateMonetizationState(profile.monetization, now);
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

    if (this.activePurchaseProductId || this.restoreInProgress) {
      return {
        status: 'failed',
        productId,
        messageTr: 'Devam eden başka bir mağaza işlemi var.',
      };
    }

    const waiting = mon.pendingPurchases.find((p) => p.productId === productId);
    if (waiting) {
      return {
        status: 'pending',
        productId,
        transactionId: waiting.transactionId,
        messageTr: 'Bu paket için onay bekleyen bir işlem zaten var. İkinci bir işlem başlatılmadı.',
      };
    }

    this.activePurchaseProductId = productId;
    try {
      const res = await this.billingAdapter.purchaseProduct(productId);
      if (res.receipt && (res.receipt.platform !== 'sandbox' || res.receipt.productId !== productId)) {
        return { status: 'verification_failed', productId, messageTr: 'Deneme makbuzu bu ürünle eşleşmiyor.' };
      }
      if (res.status === 'cancelled') {
        return { status: 'cancelled', productId, messageTr: 'İşlem iptal edildi. Paket açılmadı, ücret alınmadı.' };
      }
      // Other settings may have been saved while the store answered: continue from the latest state
      mon = hydrateMonetizationState(profile.monetization, now);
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
            'İşlem mağaza onayı bekliyor. Paket henüz açılmadı; onaydan sonra “Onay durumunu kontrol et” ile açılır.',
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

      mon = hydrateMonetizationState(profile.monetization, now);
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
        messageTr: `✨ ${product.titleTr} koleksiyonuna eklendi (deneme, ücret alınmadı). Taksi ve TAG’da kullanabilirsin.`,
      };
    } catch {
      return { status: 'failed', productId, messageTr: 'Mağaza şu anda yanıt vermiyor. Paket açılmadı, ücret alınmadı.' };
    } finally {
      this.activePurchaseProductId = null;
    }
  }

  async restoreCosmeticPurchases(profile: PlayerProfile, now = new Date()): Promise<RestorePurchasesResult> {
    let mon = hydrateMonetizationState(profile.monetization, now);
    profile.monetization = mon;

    if (!this.isOnline()) {
      return {
        ok: false,
        restoredProductIds: [],
        pendingProductIds: mon.pendingPurchases.map((p) => p.productId),
        messageTr: 'Satın alımları geri yüklemek için internet bağlantısı gerekir.',
      };
    }

    if (this.restoreInProgress || this.activePurchaseProductId) {
      return { ok: false, restoredProductIds: [], pendingProductIds: [], messageTr: 'Başka bir mağaza işlemi sürüyor.' };
    }
    this.restoreInProgress = true;
    try {
      const res = await this.billingAdapter.restorePurchases();
      if (!res.ok) {
        return {
          ok: false,
          restoredProductIds: [],
          pendingProductIds: mon.pendingPurchases.map((p) => p.productId),
          messageTr: 'Mağaza geri yükleme şu anda yapılamadı.',
        };
      }

      const verifiedReceipts: PurchaseReceiptPayload[] = [];
      for (const receipt of res.receipts) {
        if (receipt.platform !== 'sandbox' || !getCosmeticProduct(receipt.productId)) continue;
        if ((await this.billingAdapter.verifyReceipt(receipt)).valid) verifiedReceipts.push(receipt);
      }

      mon = hydrateMonetizationState(profile.monetization, now);
      const wasPending = mon.pendingPurchases.length;
      const restored: string[] = [];
      for (const receipt of verifiedReceipts) {
        if (!mon.ownedCosmeticPacks.includes(receipt.productId)) {
          mon.ownedCosmeticPacks.push(receipt.productId);
          restored.push(receipt.productId);
        }
        if (!mon.verifiedReceipts.some((r) => r.transactionId === receipt.transactionId)) {
          mon.verifiedReceipts.push({
            transactionId: receipt.transactionId,
            productId: receipt.productId,
            platform: receipt.platform,
            verifiedAt: now.getTime(),
          });
        }
      }

      // The store decides what is still waiting: approved or declined purchases leave the list, so no pack stays locked
      mon.pendingPurchases = res.pending.filter((pend, index) => pend.platform === 'sandbox' &&
        getCosmeticProduct(pend.productId) && !mon.ownedCosmeticPacks.includes(pend.productId) &&
        res.pending.findIndex((p) => p.productId === pend.productId) === index);

      mon.verifiedReceipts = mon.verifiedReceipts.slice(-20);
      profile.monetization = mon;
      this.syncCosmeticEntitlements(profile);

      return {
        ok: true,
        restoredProductIds: restored,
        pendingProductIds: mon.pendingPurchases.map((p) => p.productId),
        messageTr:
          restored.length > 0
            ? `✅ ${restored.length} kozmetik paket koleksiyonuna eklendi.`
            : mon.pendingPurchases.length > 0
            ? `⏳ ${mon.pendingPurchases.length} paket hâlâ mağaza onayı bekliyor.`
            : wasPending > 0
            ? 'Bekleyen işlem onaylanmadı. Paket açılmadı, ücret alınmadı.'
            : mon.ownedCosmeticPacks.length > 0
            ? 'Mevcut tüm kozmetik paketlerin zaten hesabında aktif.'
            : 'Geri yüklenecek önceki satın alım bulunamadı.',
      };
    } catch {
      return {
        ok: false,
        restoredProductIds: [],
        pendingProductIds: hydrateMonetizationState(profile.monetization, now).pendingPurchases.map((p) => p.productId),
        messageTr: 'Mağaza geri yükleme şu anda yapılamadı.',
      };
    } finally {
      this.restoreInProgress = false;
    }
  }
}

function localDemoStore(): Storage | undefined {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export const monetization = new MonetizationManager({
  billingAdapter: new SandboxStoreBillingAdapter(localDemoStore()),
});
