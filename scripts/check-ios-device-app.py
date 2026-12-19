#!/usr/bin/env python3
"""Inspects a Release-iphoneos App.app. Read-only. Usage: check-ios-device-app.py <App.app> [--signed]"""
import json
import plistlib
import re
import subprocess
import sys
from pathlib import Path

app = Path(sys.argv[1])
signed = '--signed' in sys.argv[2:]
results = []


def check(name, ok, detail):
    results.append((name, bool(ok), detail))


def run(*cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    return p.returncode, (p.stdout + p.stderr).strip()


def plist(path):
    with open(path, 'rb') as f:
        return plistlib.load(f)


if not app.is_dir():
    print(f'::error title=Device app::{app} was not produced')
    sys.exit(1)

info = plist(app / 'Info.plist')
binary = app / info['CFBundleExecutable']
frameworks = sorted((app / 'Frameworks').glob('*.framework'))
names = [f.stem for f in frameworks]

# 1. Architecture and platform, for the app and every embedded framework
archs = {p.name: run('xcrun', 'lipo', '-archs', str(p))[1] for p in [binary, *[f / f.stem for f in frameworks]]}
check('Architecture', set(archs.values()) == {'arm64'}, ', '.join(f'{k}={v}' for k, v in archs.items()))
build = run('xcrun', 'vtool', '-show-build', str(binary))[1]
platform = re.search(r'platform (\S+)', build)
minos = re.search(r'minos (\S+)', build)
sdk = re.search(r'sdk (\S+)', build)
check('Device platform', platform and platform[1] in ('IOS', '2') and info.get('CFBundleSupportedPlatforms') == ['iPhoneOS'],
      f"platform {platform and platform[1]}, minimum iOS {minos and minos[1]}, SDK {sdk and sdk[1]}, Xcode {info.get('DTXcode')}")

# 2. Identity, iPhone and iPad
check('Version', (info['CFBundleShortVersionString'], info['CFBundleVersion']) == ('2.0.1', '20001'),
      f"{info['CFBundleIdentifier']} {info['CFBundleShortVersionString']} ({info['CFBundleVersion']})")
check('iPhone and iPad', sorted(info.get('UIDeviceFamily', [])) == [1, 2] and info.get('UISupportedInterfaceOrientations~ipad'),
      f"device family {info.get('UIDeviceFamily')}, minimum {info.get('MinimumOSVersion')}")

# 3. Release configuration
debug = [p.name for p in app.rglob('*.debug.dylib')] + [p.name for p in app.glob('__preview.dylib')]
cap = json.loads((app / 'capacitor.config.json').read_text('utf-8'))
check('Release configuration', (signed or 'Release-iphoneos' in str(app)) and not debug and not info.get('NSAppTransportSecurity')
      and not (cap.get('ios') or {}).get('webContentsDebuggingEnabled'), f'debug files {debug or "none"}, web inspector not enabled')

# 4. Privacy manifest
manifest = app / 'PrivacyInfo.xcprivacy'
pm = plist(manifest) if manifest.is_file() else {}
api = [(a['NSPrivacyAccessedAPIType'], a['NSPrivacyAccessedAPITypeReasons']) for a in pm.get('NSPrivacyAccessedAPITypes', [])]
in_fw = [str(p.relative_to(app / 'Frameworks')) for f in frameworks for p in f.rglob('PrivacyInfo.xcprivacy')]
check('Privacy manifest', ('NSPrivacyAccessedAPICategoryUserDefaults', ['CA92.1']) in api and pm.get('NSPrivacyTracking') is False
      and pm.get('NSPrivacyCollectedDataTypes') == [],
      f"tracking {pm.get('NSPrivacyTracking')}, collected data {pm.get('NSPrivacyCollectedDataTypes')}, APIs {api}, in frameworks: {in_fw or 'none'}")

# 5. Icon and launch screen
icon = {k: (info.get(k) or {}).get('CFBundlePrimaryIcon', {}).get('CFBundleIconName') for k in ('CFBundleIcons', 'CFBundleIcons~ipad')}
pngs = sorted(p.name for p in app.glob('AppIcon*.png'))
car = run('xcrun', 'assetutil', '--info', str(app / 'Assets.car'))[1]
check('App icon', set(icon.values()) == {'AppIcon'} and len(pngs) >= 2 and '"AppIcon"' in car, f'{icon}, files {pngs}')
launch = info.get('UILaunchStoryboardName')
check('Launch screen', launch and any(app.rglob(f'{launch}.storyboardc')) and '"Splash"' in car,
      f"{launch}.storyboardc, Splash image {'in' if chr(34) + 'Splash' + chr(34) in car else 'NOT in'} Assets.car")

# 6. Native save vault
linked = run('xcrun', 'otool', '-L', str(binary))[1]
public = app / 'public'
js = '\n'.join(p.read_text('utf-8') for p in sorted(public.glob('assets/*.js')))
check('Native save vault', 'CapacitorPreferences' in names and 'CapacitorPreferences' in linked
      and 'PreferencesPlugin' in cap.get('packageClassList', []) and re.search(r'''registerPlugin|["'`]Preferences["'`]''', js),
      f"linked frameworks {names}, plugins {cap.get('packageClassList')}")

# 7. Offline assets: every file index.html needs is inside the app, nothing is loaded from a remote server
html = (public / 'index.html').read_text('utf-8')
refs = re.findall(r'(?:src|href)="([^"]+)"', html)
remote = [r for r in refs if re.match(r'(https?:)?//', r)]
missing = [r for r in refs if r not in remote and not (public / r.split('?')[0].split('#')[0]).is_file()]
assets = {p.name for p in (public / 'assets').iterdir()}
named = set(re.findall(r'[\w@.-]+-[\w-]{8}\.(?:webp|png|jpg|woff2?|js|css)', js))
gone = sorted(n for n in named if n not in assets and not (public / n).exists())
check('Offline assets', not remote and not missing and not gone and not (public / 'sw.js').exists() and not (cap.get('server') or {}).get('url'),
      f'{sum(1 for p in public.rglob("*") if p.is_file())} files, {len(named)} hashed references, remote {remote or "none"}, missing {(missing + gone) or "none"}, no service worker, no server URL')

# 8. Production ads and payments stay off, and no ad or store SDK is present
# The release compiler folds both flags to false and drops their names, so read the source and then
# make sure the compiled app has no enabled flag and no real ad unit (3940256099942544 is Google's public test publisher)
source = Path('src/systems/monetization.ts').read_text('utf-8')
off = 'productionEnabled: false,' in source and 'sandboxEnabled: import.meta.env?.PROD !== true,' in source
enabled = re.findall(r'(?:production|sandbox)Enabled:(?!!1\b|false\b)[^,}]+', js)
real_ads = sorted({u for u in re.findall(r'ca-app-pub-\d+', js) if u != 'ca-app-pub-3940256099942544'})
sdk_hits = [s for s in ('StoreKit', 'GoogleMobileAds', 'AppTrackingTransparency', 'AdSupport', 'AdServices') if s in linked or s in names]
keys = [k for k in ('GADApplicationIdentifier', 'SKAdNetworkItems', 'NSUserTrackingUsageDescription') if k in info]
check('Ads and payments off', off and not enabled and not real_ads and not sdk_hits and not keys,
      f'production off in source {off}, enabled flags in app {enabled or "none"}, real ad units {real_ads or "none"}, '
      f'ad or store SDKs {sdk_hits or "none"}, ad keys {keys or "none"}')

# 9. Really unsigned, or signed for the App Store. Account and team names are never printed
code, sig = run('codesign', '-dvv', str(app))
if signed:
    valid = run('codesign', '--verify', '--deep', '--strict', str(app))[0] == 0
    raw = subprocess.run(['codesign', '-d', '--entitlements', '-', '--xml', str(app)], capture_output=True).stdout
    ent = plistlib.loads(raw) if raw.strip() else {}
    check('App Store signature', valid and 'Authority=Apple Distribution: ' in sig and (app / 'embedded.mobileprovision').is_file()
          and ent.get('application-identifier', '').endswith('.' + info['CFBundleIdentifier']) and not ent.get('get-task-allow'),
          f"valid {valid}, Apple Distribution {'Authority=Apple Distribution: ' in sig}, debugging allowed {bool(ent.get('get-task-allow'))}")
else:
    check('Unsigned', not (app / 'embedded.mobileprovision').exists() and 'TeamIdentifier=' not in sig.replace('TeamIdentifier=not set', ''),
          sig.splitlines()[-1] if sig else 'no signature')

size = sum(p.stat().st_size for p in app.rglob('*') if p.is_file()) / 1e6
failed = [r for r in results if not r[1]]
for name, ok, detail in results:
    print(f"{'PASS' if ok else 'FAIL'} {name}: {detail}")
esc = lambda s: s.replace('%', '%25').replace('\r', '').replace('\n', '%0A')
for title, group in (('Device app 1', results[:5]), ('Device app 2', results[5:])):
    print(f'::notice title={title}::' + esc('\n'.join(f"{'PASS' if ok else 'FAIL'} {n}: {d}" for n, ok, d in group)))
print(f'::notice title=Device app result::{len(results) - len(failed)}/{len(results)} checks passed, app size {size:.1f} MB')
if failed:
    print('::error title=Device app checks::' + ', '.join(r[0] for r in failed))
    sys.exit(1)
