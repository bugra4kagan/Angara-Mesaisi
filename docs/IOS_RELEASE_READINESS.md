# iOS release readiness

First checked 2026-12-19 on `main` at `9956b63`, then updated the same day after the fixes below.

**Verdict: not ready for TestFlight or the App Store.** Signing and a device build are still missing.

## Still open

| # | Blocker | Evidence | Who |
|---|---|---|---|
| 1 | No distribution signing | No `DEVELOPMENT_TEAM`, provisioning profile or entitlements file | Owner, see "Signing requirements" |
| 3 | No device archive | CI only builds Debug for the Simulator | Code, once signing exists |
| 9 | Voice typing lacks its permission texts | The microphone button appears when the web view offers speech recognition, but `Info.plist` has no `NSMicrophoneUsageDescription` or `NSSpeechRecognitionUsageDescription`, so it is expected to fail on iPhone | Decide: add both texts, or hide the button on iOS |
| 10 | Minimum iOS version is too low | The project allows iOS 14, but the code is built for Safari 15 and the layout uses container units that need iOS 16 | Decide: iOS 16 is the safe minimum |

## Fixed

| # | Issue | Fix | Checked |
|---|---|---|---|
| 2 | Xcode too old in CI | The workflow selects the newest installed Xcode and stops below version 26 | Version selection tested locally. Needs a CI run |
| 4 | Privacy manifest not in the app | Added to the App target. CI fails if it is missing from the built app | Needs a CI run |
| 5 | Placeholder launch screen | Angara Mesaisi art on `#141c2e` | Images viewed. Not seen on a device |
| 6 | Test features visible | Ad cards, trial store and trial-only parts are hidden in every release build (iOS, Android, Web). Packs a player already has still work | Release build |
| 7 | Sign-in buttons that cannot work | Hidden while cloud is not configured | Release build |
| 8 | No privacy policy link | `public/privacy.html`, linked from Settings | Page and link. Public after the next deploy |

## Decisions

- **iPad:** the project targets iPhone and iPad, so iPad is reviewed too and needs its own screenshots. iPhone-only is simpler for a first release.
- **Cloud save:** if it stays off, the manifest should not declare User ID collection. If it is turned on, also declare gameplay content, add the Sign in with Apple capability, and set up token revocation for account deletion.
- **Names and logos:** the icon's car has a badge resembling a real car maker's, and "TAG" is also used by a real ride service. Check the rights before release.

## Verified

| Area | Result |
|---|---|
| Bundle identifier | `com.bugrakagan.angaramesaisi`, the same in Capacitor and Xcode |
| Version | 2.0.1 (20001), confirmed by the version test and in the CI-built app |
| Deployment target | iOS 14.0 in project and Podfile. Above Apple's current minimum of 13 |
| App icon | 1024×1024, no transparency. Its corners are black outside a drawn rounded frame and may show at the edges, so full-bleed art is safer |
| Orientation | iPhone portrait only, full screen. iPad portrait and upside down |
| Encryption declaration | `ITSAppUsesNonExemptEncryption = false` is set |
| Safe areas | Menu, driving screen, pause menu and store tested in a browser at 430×932 with simulated 59/34 px insets: no button outside the safe area. City map not covered |
| Save backup | Runs before the save is read, mirrors each save, flushes when the app goes to the background. The Preferences pod is in the Podfile. Tests: vault 11/11, recovery 5/5 |
| Payments and ads | Production is off (`productionEnabled: false`) |

## Not verified

- Anything on a physical iPhone, including real insets, performance and sound interruption.
- The save backup against real iOS storage. The tests use a simulated one. Try: play, force-quit, reopen.
- An Xcode 26 build of this project (the first CI run after the push will show it).
- The Apple Developer account and App Store Connect records.

## Signing requirements (owner)

1. Active Apple Developer Program membership.
2. Registered App ID `com.bugrakagan.angaramesaisi`, and an App Store Connect app record.
3. Team ID, an Apple Distribution certificate (`.p12` with password) and an App Store provisioning profile.
4. For CI uploads: an App Store Connect API key (`.p8`, key ID, issuer ID).
5. Store these only as encrypted GitHub Actions secrets, never in the repository.

App Store Connect also needs: privacy answers, age rating, support URL, privacy policy URL, description and screenshots.

## Minor

- The project's development region is `en` although the app is Turkish (`Info.plist` says `tr`).
- The project still uses the old "iPhone Developer" signing identity name; automatic signing will normally replace it.
- `Podfile.lock` is not committed, so pod versions are not pinned by the repository.

## Suggested order

1. Push the fixes and confirm the iOS build with Xcode 26.
2. Decide 9 and 10.
3. Owner completes the signing requirements.
4. Add the signed archive job (3) and send a TestFlight build.
5. Test on the iPhone 15 Plus, then submit.

Sources: [Apple upcoming requirements](https://developer.apple.com/news/upcoming-requirements/), [GitHub macOS 15 runner](https://github.com/actions/runner-images/blob/main/images/macos/macos-15-Readme.md).
