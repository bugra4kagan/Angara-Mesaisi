import { PREMIUM_COSMETIC_PRODUCTS } from '../src/data/monetizationCatalog';

export type StoreProvider = 'google_play' | 'apple_app_store';
export type StoreEnvironment = 'store_test' | 'production';

export interface AuthenticatedStoreAccount {
  uid: string;
  // Server-issued obfuscated Play account ID or Apple appAccountToken, kept in the account record.
  binding: string;
}

export interface VerifiedStorePurchase {
  transactionId: string; // Original transaction ID on Apple, stable purchase identity on Play.
  provider: StoreProvider;
  environment: StoreEnvironment;
  appId: string;
  sku: string;
  binding: string;
  status: 'owned' | 'pending' | 'revoked';
  verifiedAt: number; // Provider event version/time, suitable for ordering older deliveries.
}

export interface VerifiedCosmeticClaim extends VerifiedStorePurchase {
  uid: string;
  productId: string;
}

export interface CosmeticVerificationPorts {
  // Trusted server adapter. Verifies authentic provider data and returns current state.
  verify(provider: StoreProvider, proof: string): Promise<VerifiedStorePurchase | null>;
  // Server-only transaction. A provider/environment/transaction key is unique. Atomically refuse
  // another owner or SKU and ignore older status updates before refreshing the active projection.
  record(claim: VerifiedCosmeticClaim): Promise<'accepted' | 'owner_conflict'>;
  // Return active non-revoked products in this environment for this account.
  listOwned(uid: string, environment: StoreEnvironment): Promise<readonly string[]>;
}

const APP_ID = 'com.bugrakagan.angaramesaisi';

export function createCosmeticVerificationService(environment: StoreEnvironment, ports: CosmeticVerificationPorts) {
  const verify = async (account: AuthenticatedStoreAccount, provider: StoreProvider, proof: string) => {
    if (!account.uid || !account.binding || !proof || proof.length > 32_768 ||
        (provider !== 'google_play' && provider !== 'apple_app_store')) return 'rejected';
    const purchase = await ports.verify(provider, proof);
    if (!purchase || purchase.provider !== provider || purchase.environment !== environment ||
        purchase.appId !== APP_ID || purchase.binding !== account.binding || !purchase.transactionId ||
        !Number.isSafeInteger(purchase.verifiedAt) || purchase.verifiedAt <= 0) return 'rejected';

    const pack = PREMIUM_COSMETIC_PRODUCTS.find((product) =>
      (provider === 'google_play' ? product.androidSku : product.iosProductId) === purchase.sku);
    if (!pack) return 'rejected';
    if (purchase.status === 'pending') return 'pending';
    if (purchase.status !== 'owned' && purchase.status !== 'revoked') return 'rejected';
    const result = await ports.record({ ...purchase, uid: account.uid, productId: pack.productId });
    return result === 'accepted' ? purchase.status : 'rejected';
  };

  return {
    verify,
    async restore(account: AuthenticatedStoreAccount, purchases: readonly { provider: StoreProvider; proof: string }[]) {
      if (!account.uid || !account.binding || purchases.length > 50) throw new Error('Invalid restore request');
      const results = [];
      for (const purchase of purchases) results.push(await verify(account, purchase.provider, purchase.proof));
      return { results, productIds: await ports.listOwned(account.uid, environment) };
    },
  };
}
