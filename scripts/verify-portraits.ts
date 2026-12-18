// Bundle with esbuild --bundle --platform=node --loader:.webp=file --outfile=/tmp/check-portraits.cjs
import assert from 'node:assert/strict';
import { DRIVER_PORTRAIT_PRESETS, getDriverPortrait, POLICE_OFFICER_PORTRAIT, renderComicPortraitHtml } from '../src/art/portraits';
import { FAMILIAR_DRIVERS, FAMILIAR_TAG_DRIVERS, NIYAZI_ABI } from '../src/data/familiarDrivers';
import { PASSENGER_ARCHETYPES } from '../src/data/passengers';
import { PASSENGER_STORYLINES } from '../src/data/storylines';
import { RIVAL_PROFILES } from '../src/data/rivals';
import type { PortraitSpec } from '../src/types/game';

const portraits = new Map<string, string>();
function check(id: string, spec: PortraitSpec) {
  assert.equal(spec.imageUrl.split('/').pop()?.split('-')[0], id);
  assert.match(renderComicPortraitHtml(spec), /^<img .*\.webp"/);
  if (portraits.has(id)) assert.equal(portraits.get(id), spec.imageUrl);
  portraits.set(id, spec.imageUrl);
}

for (const { id, spec } of DRIVER_PORTRAIT_PRESETS) {
  check(id, spec);
  for (const career of ['taxi', 'tag'] as const) assert.equal(getDriverPortrait(career, id), spec);
}
assert.equal(PASSENGER_ARCHETYPES.length, 54);
for (const passenger of PASSENGER_ARCHETYPES) check(passenger.id, passenger.portrait);
for (const { archetype } of PASSENGER_STORYLINES) check(archetype.id, archetype.portrait);
for (const driver of [NIYAZI_ABI, ...FAMILIAR_DRIVERS, ...FAMILIAR_TAG_DRIVERS]) {
  check(driver.id, driver.portrait);
  check(driver.id, driver.archetype.portrait);
}
const rivalIds = ['pala_remzi', 'deli_metin', 'hakki_agabey', 'kazim_reis'];
RIVAL_PROFILES.forEach((rival, index) => check(rivalIds[index], rival.portrait));
check('police_officer', POLICE_OFFICER_PORTRAIT);
assert.equal(new Set(portraits.values()).size, 79);
console.log('79 distinct local WebP portraits verified');
