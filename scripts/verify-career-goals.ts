import assert from 'node:assert/strict';
import { demand, mergeRecords, missions, recordTrip, type CareerRecord } from '../src/systems/careerGoals';

const monday = Date.parse('2026-01-05T00:00:00+03:00');
const day = 86400000;
for (const career of ['taxi', 'tag'] as const) {
  let record: CareerRecord | undefined;
  const seen = new Set<number>();
  for (let i = 0; i < 35; i++) {
    const now = monday + i * day;
    const [daily, weekly] = missions(career, record, now);
    assert.notEqual(daily.id, weekly.id);
    seen.add(daily.id);
    for (let j = 0; j < 20; j++) {
      const trip = { km: 2, tip: 3, fare: 85, safe: true, punctual: true, returning: j > 0, stars: 5,
        district: (['ulus','kizilay','sihhiye','gar','asti','tunali'] as const)[j % 6] };
      record = recordTrip(career, record, trip, now).record;
    }
    record = JSON.parse(JSON.stringify(record));
    assert.equal(record?.rewards, (i+1)*30 + Math.ceil((i+1)/7)*100);
  }
  assert.equal(seen.size, 5);
  assert.equal(record?.rides, 700);
  assert.equal(mergeRecords({...record!, rides: 701, daily: undefined}, record)?.daily?.count, record?.daily?.count);
  assert.equal(record?.returns, 665);
  assert.equal(record?.km, 1400);
  assert.equal(missions(career, record, monday)[0].state.key, missions(career, record, monday + 34*day)[0].key);
}
assert(demand('dikmen', 480) > demand('dikmen', 1200));
assert(demand('tunali', 1260) > demand('tunali', 480));
console.log('Both careers passed 35 days of mission rotation, payout caps, totals and demand checks');
