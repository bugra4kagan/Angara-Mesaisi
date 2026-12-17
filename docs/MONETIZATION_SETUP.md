# Angara Mesaisi — Monetization Foundation V1 Setup Guide

> **Current Status:** Production monetization is disabled in code. Environment variables cannot enable it.
> The codebase ships with official Google AdMob **test rewarded ad units** and a **sandbox billing and in-memory test receipts** layer. **No production keys, ad unit IDs, or payment credentials are stored in GitHub.**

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
  - Supports purchase restoration (`restoreCosmeticPurchases`), pending purchases (`pendingPurchases` for iOS Ask-to-Buy / Android slow payment methods), and test receipt checks.

---

## 2. Production verification requirements

- Use a server-owned entitlement ledger bound to the authenticated game account. Treat existing cosmetic ownership, client Firestore saves, test transactions, and prior reward counters as sandbox state.
- Verify purchases with the platform server APIs. Check the app, SKU, environment, purchase state, account binding, and unique transaction ID before granting ownership. Handle duplicate requests, refunds, revocations, pending purchases, and restoration.
- Verify provider-signed rewarded-ad callbacks on the server. Bind each callback to an account, placement, and server-issued session. Enforce quotas and grant each reward at most once. Client completion events apply to local sandbox play.
- Exercise both platforms with store and ad test integrations before considering production activation.
