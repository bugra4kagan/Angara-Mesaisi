// Release version consistency: package.json, Android, iOS and the save envelope must agree,
// and native build numbers must equal MAJOR*10000 + MINOR*100 + PATCH (always increasing).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
const version = JSON.parse(read('package.json')).version;
const lockVersion = JSON.parse(read('package-lock.json')).version;
const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
assert.ok(m, `package.json version ${version} must be MAJOR.MINOR.PATCH`);
const [maj, min, pat] = m.slice(1).map(Number);
assert.ok(min < 100 && pat < 100, 'minor/patch must stay below 100 for the build-number scheme');
const expectedBuild = maj * 10000 + min * 100 + pat;

const gradle = read('android/app/build.gradle');
const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
const storage = read('src/systems/storage.ts');
const versionCode = Number(/versionCode\s+(\d+)/.exec(gradle)?.[1]);
const versionName = /versionName\s+"([^"]+)"/.exec(gradle)?.[1];
const marketing = [...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((x) => x[1]);
const builds = [...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((x) => Number(x[1]));
const appVersion = /const APP_VERSION = '([^']+)'/.exec(storage)?.[1];
const schema = Number(/const SAVE_SCHEMA_VERSION = (\d+)/.exec(storage)?.[1]);

assert.equal(lockVersion, version, 'package-lock.json version');
assert.equal(versionName, version, 'Android versionName');
assert.equal(versionCode, expectedBuild, 'Android versionCode');
assert.ok(marketing.length >= 2 && marketing.every((v) => v === version), `iOS MARKETING_VERSION ${marketing}`);
assert.ok(builds.length >= 2 && builds.every((b) => b === expectedBuild), `iOS CURRENT_PROJECT_VERSION ${builds}`);
assert.equal(appVersion, version, 'save envelope APP_VERSION');
assert.ok(appVersion.length <= 24, 'appVersion must fit firestore.rules (<= 24 chars)');
assert.equal(schema, 2, 'save schema version must not change without a migration');
console.log(`Version ${version} (build ${expectedBuild}) consistent across web, Android, iOS and saves; schema v${schema}`);
