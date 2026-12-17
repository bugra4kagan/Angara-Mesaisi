# Angara Mesaisi — Monetization Foundation V1 Setup Guide

> **Current Status:** Production monetization (`VITE_MONETIZATION_PROD_ENABLED`) is **DISABLED by default**.
> The codebase ships with official Google AdMob **test rewarded ad units** and a **sandbox/mock billing & receipt validation** layer. **No production keys, ad unit IDs, or payment credentials are stored in GitHub.**

---

## 1. Architecture Summary

- **Rewarded Ads Only (`src/systems/monetization.ts`, `src/data/monetizationCatalog.ts`):**
  - Placements:
    - `fuel_restore_25`: +25% active vehicle fuel (max 2/day).
    - `free_car_wash`: Free %100 car wash (max 1/day).
    - `shift_bonus_20`: +20% completed-shift gross income bonus (max 1/day & max 1/shift).
  - Strictly prohibited by configuration: banner ads (`allowBanners: false`), forced interstitials (`allowInterstitials: false`).
  - Context guard: never triggered while driving (`isDriving`) or during passenger dialogue (`isDialogueOpen`).
  - Consent-first gate: Ad SDK never initializes until the player explicitly records age bracket & consent choice. Minors (`under_13`, `teen_13_17`) are forced to non-personalized ads (`npa: true`, `tagForChildDirectedTreatment` / `tagForUnderAgeOfConsent`, `maxAdContentRating: 'G' | 'PG'`).
  - Anti-duplication: single-flight request lock + persisted `consumedRewardSessions` prevents duplicate/replayed callbacks.

- **Cosmetic-Only Non-Consumable Packs (`PREMIUM_COSMETIC_PRODUCTS`):**
  1. `angara_gold_pack` (`com.bugrakagan.angaramesaisi.cosmetic.angara_gold_pack`)
  2. `vip_custom_pack` (`com.bugrakagan.angaramesaisi.cosmetic.vip_custom_pack`)
  3. `exclusive_wheels_interior` (`com.bugrakagan.angaramesaisi.cosmetic.wheels_interior_set`)
  4. `premium_portraits_pack` (`com.bugrakagan.angaramesaisi.cosmetic.portraits_accessories`)
  - No pay-to-win stat bonuses, no subscriptions, no randomized loot boxes, no hardcoded production prices.
  - Supports purchase restoration (`restoreCosmeticPurchases`), pending purchases (`pendingPurchases` for iOS Ask-to-Buy / Android slow payment methods), and receipt validation hooks.

---

## 2. External Account & Store Configuration Required Before Production Activation

### A. Google AdMob (Android & iOS — Capacitor 7)
1. Create an **AdMob** account and register Android (`com.bugrakagan.angaramesaisi`) and iOS (`com.bugrakagan.angaramesaisi`) apps.
2. Create **Rewarded** ad units ONLY (do NOT create Banner or Interstitial units).
3. Install the maintained Capacitor 7 plugin when ready for production:
   ```bash
   npm install @capacitor-community/admob@^7.0.0
   npx cap sync
   ```
4. Configure native App IDs locally / via CI secrets (never commit production IDs if keeping repo public):
   - **Android (`android/app/src/main/AndroidManifest.xml`):** add `com.google.android.gms.ads.APPLICATION_ID` meta-data injected from Gradle properties / CI secrets.
   - **iOS (`ios/App/App/Info.plist`):** add `GADApplicationIdentifier`, `SKAdNetworkItems`, and `NSUserTrackingUsageDescription` (only if personalized ads are requested for 18+ users; keep `NSPrivacyTracking = false` if strictly non-personalized).
5. Configure **Google UMP (User Messaging Platform)** funding choices for EEA/UK/Switzerland GDPR consent and verify **Families Policy / COPPA** child-directed settings.

### B. Google Play Console (Android Billing v7)
1. Enable **Google Play Billing** in Google Play Console → *Monetize → Products → In-app products*.
2. Create the 4 **One-time (non-consumable)** product SKUs matching `androidSku` in `src/data/monetizationCatalog.ts`:
   - `com.bugrakagan.angaramesaisi.cosmetic.angara_gold_pack`
   - `com.bugrakagan.angaramesaisi.cosmetic.vip_custom_pack`
   - `com.bugrakagan.angaramesaisi.cosmetic.wheels_interior_set`
   - `com.bugrakagan.angaramesaisi.cosmetic.portraits_accessories`
3. Set regional pricing in Google Play Console (prices are fetched dynamically via `ProductDetails`; never hardcode prices in client code).
4. Add license-testing Gmail accounts in Google Play Console → *Setup → License testing* to test sandbox purchases, slow test cards (Pending state), and purchase restoration.

### C. Apple App Store Connect (iOS StoreKit 2)
1. Complete Paid Applications Agreement, Tax, and Banking in **App Store Connect**.
2. Create the 4 **Non-Consumable** In-App Purchases matching `iosProductId` in `src/data/monetizationCatalog.ts`.
3. Enable the **In-App Purchase** capability in Xcode (`ios/App/App.xcodeproj`).
4. Create **Sandbox Apple Accounts** in App Store Connect → *Users and Access → Sandbox* to test purchasing, Ask-to-Buy (`pending`), and **Restore Purchases** (`Satın Alımları Geri Yükle`, required by App Store Review Guideline 3.1.1).

### D. Native Billing Plugin & Server-Side Receipt Validation
1. Install a maintained Capacitor 7 StoreKit 2 / Play Billing v7 plugin (for example `@capgo/native-purchases`):
   ```bash
   npm install @capgo/native-purchases
   npx cap sync
   ```
2. Deploy a lightweight HTTPS receipt-verification endpoint (e.g., Firebase Cloud Function):
   - **Android:** verify `purchaseToken` via Google Play Developer API (`androidpublisher.purchases.products.get`) and acknowledge purchase.
   - **iOS:** verify signed JWS transaction via Apple **App Store Server API** (`GET /inApps/v1/transactions/{transactionId}`).
3. Provide build-time environment variables **only via local `.env.local` or GitHub Actions encrypted secrets** (never commit `.env.local`):
   ```ini
   VITE_MONETIZATION_PROD_ENABLED=true
   VITE_RECEIPT_VERIFY_URL=https://<your-cloud-function-url>/verifyReceipt
   ```
4. Update **App Store Privacy Nutrition Labels** and **Google Play Data Safety** forms before submitting any release that sets `VITE_MONETIZATION_PROD_ENABLED=true`.
