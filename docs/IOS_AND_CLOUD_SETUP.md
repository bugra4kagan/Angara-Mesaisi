# Angara Mesaisi — Native iOS & Cloud Account Setup Guide

This document explains how to enable external Firebase Authentication, Cloud Firestore, Google Play Games Services, Sign in with Apple, and TestFlight signing without committing any credentials to Git.

## 1. Local Offline Development (Zero External Setup Needed)
The game runs 100% offline in Guest Mode on Web, Android, and iOS without any Firebase configuration.

## 2. Firebase Project & Firestore Security Rules
1. Create a Firebase project in the Firebase Console.
2. Enable **Authentication** providers:
   - **Google** (Web, Android SHA-1/SHA-256, iOS Bundle ID `com.bugrakagan.angaramesaisi`)
   - **Apple** (configure Services ID, Team ID, Key ID, and private `.p8` key inside Firebase Console — never commit `.p8` to Git)
   - **Play Games** (Android — link to Google Play Console Play Games Services project)
3. Enable **Cloud Firestore** and deploy `firestore.rules` from the repository root:
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Provide public Firebase client configuration via local `.env` (gitignored) or GitHub Actions repository variables/secrets:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - Optional: `VITE_APPLE_REVOKE_ENDPOINT` (HTTPS Cloud Function using Apple's `/auth/revoke` endpoint for Sign in with Apple account deletion compliance).

## 3. Native iOS (Xcode & TestFlight)
1. Bundle Identifier: `com.bugrakagan.angaramesaisi`
2. Version / Build: `2.0.1` (`20001`)
3. Portrait-only fullscreen, `PrivacyInfo.xcprivacy`, and 1024×1024 AppIcon are pre-configured in `ios/App/`.
4. On macOS, sync and open Xcode:
   ```bash
   npm ci
   npm run build:ios
   npx cap sync ios
   cd ios/App && pod install
   open App.xcworkspace
   ```
5. Add **Sign in with Apple** capability in Xcode *Signing & Capabilities* and place your private `GoogleService-Info.plist` locally in `ios/App/App/` (gitignored).
6. For future TestFlight CI uploads, configure Apple Developer signing certificates, provisioning profile, and App Store Connect API key strictly as encrypted GitHub Actions Secrets — never in the repository.
