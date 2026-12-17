# Angara Mesaisi premium cosmetics

## Current build

Production ads and payments are disabled in code. The free, fixed-content demo packs use the existing product IDs. The device-local demo ledger can restore the current installation’s packs after restarting the app. Existing saves keep their cosmetic ownership and equipped selections. Previews work with no purchase. Demo saves and receipts are editable client data and provide no production entitlement.

Rewarded fuel, wash, and shift-bonus placements remain optional. The native adapter accepts Google’s published rewarded test units only. The web and unconfigured native builds use a local reward simulation.

## Required for official sandbox testing

| Service | Required external setup |
|---|---|
| Google Play Billing | Create the four existing one-time non-consumable SKUs in Play Console. Add a Play Billing bridge compatible with this Capacitor version and the Play target SDK. Distribute a signed internal test build to license testers and verify purchase, pending, acknowledgement, restore, and refund states using Google’s test payment methods. |
| StoreKit | Register the bundle and matching non-consumables in App Store Connect. Configure signing and a StoreKit 2 bridge. Exercise the flow with a StoreKit configuration and with sandbox testers through a signed device build. Verify restored, pending, revoked, and refunded transactions. |
| AdMob | Install and sync a compatible native AdMob bridge. Configure the test app IDs and the official rewarded test units for Android and iOS. Verify consent mapping, non-personalized test requests, and the earned-reward event on both platforms. Production IDs and live ad requests stay disabled. |
| Verification backend | Configure the Google Play Developer API service account and App Store Server API integration in a secure server environment. Provision authenticated callable endpoints, a transactional database, and an entitlement store separate from player saves. Firebase ID tokens can authenticate the game account. Store credentials stay server-side. |

The existing repository does not contain native billing or AdMob SDKs. No official transaction, store listing, receipt verification request, or native ad request has run in the current build.

## Verification and restore contract

[The server-side service](../server/cosmeticVerification.ts) accepts an authenticated account and opaque proof. A trusted provider adapter returns the current purchase state, verified app and SKU, store environment, stable transaction identity, and provider-bound account identity. The service checks those fields against its configured environment and catalog before recording ownership. Restore re-verifies supplied purchases and returns the account’s active entitlements in that same environment.

The deployment must supply the provider and persistence adapters. The callable endpoint derives the UID and Play obfuscated account binding or Apple appAccountToken from trusted account records. The transaction adapter uses a unique provider, environment, and transaction key, rejects conflicting owners or SKUs, and processes ordered status updates without duplicating a grant. Acknowledge applicable Play purchases after recording the grant. Apply trusted refund and revocation notifications to the same ledger and reconcile periodically with the provider. Use separate test and production credentials, deployments, and storage. Verification must reject a client-supplied environment and any locally issued demo receipt.

The shipping client reads the demo model only. A future production client must read server-owned entitlements through an authenticated endpoint and keep its offline cache scoped to the account and environment. Importing a gameplay save or demo transaction must never grant a production item. Production activation requires end-to-end store tests and review of consent, ad disclosures, and native configuration.
