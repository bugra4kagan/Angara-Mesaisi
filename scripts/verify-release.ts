import assert from 'node:assert/strict';
import { ANKARA_DISTRICTS, OSM_EDGES, OSM_NODES, OSM_ADJ, constrainPointToDrivableRoad, isPointBlockedBySolid, computeShortestRoute } from '../src/data/ankaraMapData';
import { PASSENGER_ARCHETYPES } from '../src/data/passengers';
import { FAMILIAR_DRIVERS, FAMILIAR_TAG_DRIVERS, NIYAZI_ABI } from '../src/data/familiarDrivers';
import { evaluateFreeConversation } from '../src/systems/dialogueEngine';
let samples = 0, blocked = 0, routes = 0;
for (const e of OSM_EDGES) {
  assert(e.length > 0 && e.width > 0 && OSM_NODES[e.u] && OSM_NODES[e.v]);
  const n = Math.ceil(e.length / 3);
  for (let i = 0; i <= n; i++) {
    const x = e.ax + (e.bx-e.ax)*i/n, z = e.az + (e.bz-e.az)*i/n;
    assert(!constrainPointToDrivableRoad(x,z,1.24).clamped);
    if (isPointBlockedBySolid(x,z,1.24)) {
      if (++blocked <= 5) console.log('blocked', x,z);
    }
    samples++;
  }
}
assert.equal(blocked,0);
console.log({edges:OSM_EDGES.length,junctions:OSM_ADJ.filter(a=>a.length>=3).length,samples,blocked});
for (const a of ANKARA_DISTRICTS) for (const b of ANKARA_DISTRICTS) {
  if(a===b) continue;
  const route=computeShortestRoute(a.centerX,a.centerZ,b.centerX,b.centerZ);
  assert(route.points.length>=2 && route.distanceKm>0);
  routes++;
}
console.log({routes});
const people=[...PASSENGER_ARCHETYPES,...[NIYAZI_ABI,...FAMILIAR_DRIVERS,...FAMILIAR_TAG_DRIVERS].map(d=>d.archetype)];
for(const [index,p] of people.entries()) {
  for(const driverAge of [21,65]) for(const text of ['Hava nasıl?', 'Trafik nasıl?', 'Esenboğa Havalimanı?', 'Futbol sever misin?', 'Nasılsınız?']) {
    const ctx = {driverAge,phase:"in_ride" as const,turnCount:1,learnedResponses:[]};
    const result=evaluateFreeConversation(text,p,{driverAge,career:p.id.startsWith('tag_')?'tag':'taxi',phase:'in_ride',turnCount:1,learnedResponses:[],speakerRole:index<54?'passenger':index===54?'stand_manager':'colleague'});
    assert(result.reply.trim() && !result.reply.includes('undefined'));
    if(text.startsWith('Esenboğa')) assert.equal(result.topicTag,'airport',p.id);
    if (text.startsWith("Hava")) {
      const again = evaluateFreeConversation(text, p, {...ctx,history:[{sender:"passenger", text:result.reply}]});
      assert.notEqual(again.reply, result.reply);
    }
  }
}
console.log('Speakers',people.length);
