import type { CareerMode, DistrictId } from '../types/game';

const goals = ['Sefer tamamla', 'Kazasız götür', '4 yıldız veya üstü al', 'Farklı semtlere götür', 'Zamanında var'];
type Period = { key: number; count: number; districts: DistrictId[] };
export interface CareerRecord {
  rides: number; km: number; tips: number; best: number; safe: number;
  punctual: number; returns: number; stars: number; rewards: number;
  daily?: Period; weekly?: Period;
}

export function missions(career: CareerMode, record?: CareerRecord, now = Date.now()) {
  // Ankara UTC+3, weeks start Monday. Offset the careers and avoid paired duplicates.
  const day = Math.floor((now + 10800000) / 86400000);
  const week = Math.floor((day + 3) / 7);
  const offset = career === 'taxi' ? 0 : 3;
  const weekly = (week + offset) % 5;
  const daily = ((day + offset) % 4 + weekly + 1) % 5;
  return (['daily', 'weekly'] as const).map(kind => {
    const short = kind === 'daily';
    const key = short ? day : week;
    const id = short ? daily : weekly;
    const previous = record?.[kind];
    const state: Period = previous && previous.key >= key ? previous : {key, count: 0, districts: []};
    const target = (short ? [3, 2, 2, 2, 2] : [14, 10, 9, 6, 9])[id];
    return {kind, id, label: goals[id], target, reward: short ? 30 : 100, state, key};
  });
}

export function recordTrip(career: CareerMode, old: CareerRecord | undefined, trip: {
  km: number; tip: number; fare: number; safe: boolean; punctual: boolean;
  returning: boolean; stars: number; district: DistrictId;
}, now = Date.now()) {
  const record = old ?? {rides:0, km:0, tips:0, best:0, safe:0, punctual:0, returns:0, stars:0, rewards:0};
  record.rides++;
  record.km += trip.km;
  record.tips += trip.tip;
  record.best = Math.max(record.best, trip.fare);
  record.safe += Number(trip.safe);
  record.punctual += Number(trip.punctual);
  record.returns += Number(trip.returning);
  record.stars += trip.stars;
  let bonus = 0;
  for (const goal of missions(career, record, now)) {
    const {state, key, target, id} = goal;
    if (state.key !== key || state.count >= target) continue;
    record[goal.kind] = state;
    if (![true, trip.safe, trip.stars >= 4, !state.districts.includes(trip.district), trip.punctual][id]) continue;
    if (id === 3) state.districts.push(trip.district);
    if (++state.count === target) bonus += goal.reward;
  }
  record.rewards += bonus;
  return {record, bonus};
}

export function demand(district: DistrictId, minutes: number) {
  const h = minutes / 60;
  if (h >= 7 && h < 10) return /^(kecioren|dikmen|batikent|mamak|emek)$/.test(district) ? 3 : 1;
  if (h >= 10 && h < 17) return /^(ulus|sihhiye|kolej|kizilay)$/.test(district) ? 2 : 1;
  if (h >= 17 && h < 20) return /^(cankaya|kizilay|sihhiye|ostim)$/.test(district) ? 3 : 1;
  return /^(tunali|asti|gar|esenboga|bahcelievler)$/.test(district) ? 2.5 : 1;
}

export function pickPickup<T extends {district: DistrictId}>(pool: T[], minutes: number) {
  // Bounded weighted sampling avoids another full scan of city anchors.
  let candidate: T | undefined;
  for (let i = 0; i < 5; i++) {
    candidate = pool[Math.floor(Math.random() * pool.length)];
    if (!candidate || Math.random() * 3 < demand(candidate.district, minutes)) break;
  }
  return candidate;
}

// Overlapping local/cloud histories cannot be added. Keep the longer sample
// and the furthest progress in each period so a claimed reward stays claimed.
export function mergeRecords(a?: CareerRecord, b?: CareerRecord): CareerRecord | undefined {
  if (!a || !b) return a ?? b;
  const result = {...(a.rides >= b.rides ? a : b), best: Math.max(a.best, b.best), rewards: Math.max(a.rewards, b.rewards)};
  for (const kind of ['daily', 'weekly'] as const) {
    const left = a[kind], right = b[kind];
    result[kind] = !left || !right ? left ?? right :
      left.key === right.key ? (left.count >= right.count ? left : right) :
      left.key > right.key ? left : right;
  }
  return result;
}
