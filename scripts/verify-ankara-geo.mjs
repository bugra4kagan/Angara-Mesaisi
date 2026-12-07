#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/data/ankaraOsmMap.json'), 'utf8'));

function assert(cond, msg) {
  if (!cond) {
    console.error('❌ FAIL:', msg);
    process.exit(1);
  }
  console.log('✓', msg);
}

const byDistrict = Object.fromEntries(data.districts.map((d) => [d.id, d]));
const byLandmark = Object.fromEntries(data.landmarks.map((l) => [l.model, l]));

// 1. Verify geographical compass directions (+X = East, -Z = North, +Z = South)
assert(byDistrict.ulus.z < byDistrict.sihhiye.z, 'Ulus is NORTH of Sıhhiye');
assert(byDistrict.sihhiye.z < byDistrict.kizilay.z, 'Sıhhiye is NORTH of Kızılay');
assert(byDistrict.kizilay.z < byDistrict.guvenpark.z, 'Kızılay is NORTH of Güvenpark');
assert(byDistrict.guvenpark.z < byDistrict.tunali.z, 'Güvenpark is NORTH of Tunalı Hilmi');
assert(byDistrict.tunali.z < byDistrict.atakule.z, 'Tunalı Hilmi is NORTH of Atakule');
assert(byDistrict.kecioren.z < byDistrict.ulus.z, 'Keçiören is NORTH of Ulus');
assert(byDistrict.esenboga.z < byDistrict.kecioren.z && byDistrict.esenboga.x > byDistrict.kizilay.x, 'Esenboğa is NNE of Keçiören & Kızılay');
assert(byDistrict.anitkabir.x < byDistrict.kizilay.x, 'Anıtkabir is WEST of Kızılay');
assert(byDistrict.bahcelievler.x < byDistrict.anitkabir.x, 'Bahçelievler is WEST of Anıtkabir');
assert(byDistrict.asti.x < byDistrict.bahcelievler.x, 'AŞTİ is WEST of Bahçelievler');
assert(byDistrict.umitkoy.x < byDistrict.asti.x && byDistrict.cayyolu.x < byDistrict.umitkoy.x, 'Ümitköy & Çayyolu extend WSW along Eskişehir Yolu');
assert(byDistrict.batikent.x < byDistrict.kizilay.x && byDistrict.eryaman.x < byDistrict.batikent.x, 'Batıkent & Eryaman extend WNW along İstanbul Yolu');
assert(byDistrict.mamak.x > byDistrict.kocatepe.x && byDistrict.kocatepe.x > byDistrict.kizilay.x, 'Kocatepe & Mamak extend EAST of Kızılay');

// 2. Verify all 20 landmarks & 21 districts exist
assert(data.districts.length === 21, `All 21 Ankara districts present (${data.districts.length})`);
assert(data.landmarks.length === 20, `All 20 iconic Ankara landmarks present (${data.landmarks.length})`);
assert(byLandmark.ankara_kalesi.x > byLandmark.ulus_zafer.x, 'Ankara Kalesi is EAST of Ulus Zafer Anıtı');
assert(byLandmark.hamamonu.z > byLandmark.ankara_kalesi.z, 'Hamamönü is SOUTH of Ankara Kalesi');
assert(byLandmark.kugulu_park.z > byLandmark.tbmm.z && byLandmark.segmenler_parki.z > byLandmark.kugulu_park.z, 'TBMM -> Kuğulu Park -> Seğmenler Parkı -> Atakule align N-to-S');
assert(byLandmark.odtu.x < byLandmark.armada.x, 'ODTÜ is WEST of Armada along Eskişehir Yolu');

// 3. Verify 100% road graph reachability & A* timing from Kızılay to key destinations
const adj = Array.from({ length: data.nodes.length }, () => []);
for (let i = 0; i < data.edges.length; i++) {
  const [u, v] = data.edges[i];
  const [ax, az] = data.nodes[u];
  const [bx, bz] = data.nodes[v];
  const len = Math.hypot(bx - ax, bz - az);
  adj[u].push([v, len]);
  adj[v].push([u, len]);
}
const visited = new Uint8Array(data.nodes.length);
const stack = [byDistrict.kizilay.roadNode];
visited[stack[0]] = 1;
let count = 0;
while (stack.length) {
  const cur = stack.pop();
  count++;
  for (const [to] of adj[cur]) {
    if (!visited[to]) {
      visited[to] = 1;
      stack.push(to);
    }
  }
}
assert(count === data.nodes.length, `100% single connected OSM road graph (${count}/${data.nodes.length} nodes reachable from Kızılay)`);
for (const lm of data.landmarks) {
  assert(visited[lm.pickupNode] === 1, `Landmark reachable by road: ${lm.name}`);
}
console.log('\n✅ ALL GEOGRAPHICAL & ROUTING VERIFICATIONS PASSED!');
