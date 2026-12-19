#!/usr/bin/env python3
"""Checks a decoded App Store provisioning profile and points the App target at it.

Usage: prepare-ios-signing.py <profile.plist> <project.pbxproj> <ExportOptions.plist>
Runs on the CI machine only: the edited project file must never be committed.
Prints uuid=... for the workflow. Never prints the team, certificate or account name.
"""
import plistlib
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

BUNDLE_ID = 'com.bugrakagan.angaramesaisi'


def stop(message):
    print(f'::error title=iOS signing::{message}')
    sys.exit(1)


profile_path, project_path, export_path = map(Path, sys.argv[1:4])
profile = plistlib.loads(profile_path.read_bytes())
entitlements = profile.get('Entitlements', {})
uuid = profile.get('UUID', '')
team = (profile.get('TeamIdentifier') or [''])[0]

if not re.fullmatch(r'[0-9A-Fa-f-]{36}', uuid) or not re.fullmatch(r'[A-Z0-9]{10}', team):
    stop('The provisioning profile has no valid UUID or team.')
if profile['ExpirationDate'] <= datetime.now(timezone.utc).replace(tzinfo=None):
    stop('The provisioning profile has expired.')
if not entitlements.get('application-identifier', '').endswith('.' + BUNDLE_ID):
    stop(f'The provisioning profile is not for {BUNDLE_ID}.')
if 'ProvisionedDevices' in profile or profile.get('ProvisionsAllDevices') or entitlements.get('get-task-allow'):
    stop('This is a development, ad hoc or enterprise profile. An App Store profile is needed.')

# Only the two App target configurations contain this line. Setting it here rather than on the
# xcodebuild command line keeps the profile away from the CocoaPods targets, which reject one.
text = project_path.read_bytes().decode('utf-8')
settings = (
    'CODE_SIGN_STYLE = Manual;',
    'CODE_SIGN_IDENTITY = "Apple Distribution";',
    '"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";',
    f'DEVELOPMENT_TEAM = {team};',
    f'PROVISIONING_PROFILE_SPECIFIER = "{uuid}";',
)
text, count = re.subn(r'CODE_SIGN_STYLE = Automatic;', ' '.join(settings), text)
if count != 2:
    stop(f'Expected 2 App target signing settings in the Xcode project, found {count}.')
project_path.write_bytes(text.encode('utf-8'))

export_path.write_bytes(plistlib.dumps({
    'method': 'app-store-connect',
    'destination': 'export',
    'signingStyle': 'manual',
    'signingCertificate': 'Apple Distribution',
    'teamID': team,
    'provisioningProfiles': {BUNDLE_ID: uuid},
    'manageAppVersionAndBuildNumber': False,
    'uploadSymbols': True,
}))
print(f'uuid={uuid}')
