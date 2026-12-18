// Bundle with esbuild for Node.
// Audits the real 3D geometry (not just the collider boxes) of every landmark against the road network.
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx: unknown = new Proxy({}, { get: (_t, key) => (key === 'measureText' ? () => ({ width: 10 }) : key === 'canvas' ? { width: 1, height: 1 } : () => ({ addColorStop() {} })), set: () => true });
(globalThis as Record<string, unknown>).document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }) };

const { buildLandmarkModel } = await import('../src/engine/LandmarkModels');
const map = await import('../src/data/ankaraMapData');
const textures = new Proxy({}, { get: () => new THREE.Texture() }) as never;

const verbose = process.argv.includes('--verbose');
let samples = 0;
const failures: string[] = [];
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();

for (const lm of map.ANKARA_LANDMARKS) {
  const { group } = buildLandmarkModel(lm, 0, textures);
  group.position.set(lm.x, 0, lm.z);
  group.updateMatrixWorld(true);
  const baseElevation = map.getAnkaraElevation(lm.x, lm.z);
  let worst = 0;
  let hits = 0;
  const where = new Map<string, number>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    const count = index ? index.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const at = (k: number, v: THREE.Vector3) => v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
      at(0, a); at(1, b); at(2, c);
      // Anything buried below the road bed or high above traffic cannot intrude on the carriageway.
      const steps = Math.max(1, Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 1.2)));
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          p.copy(a).addScaledVector(b, 0).multiplyScalar(1 - (u + v) / steps).addScaledVector(b, u / steps).addScaledVector(c, v / steps);
          const above = p.y - (map.getAnkaraElevation(p.x, p.z) - baseElevation);
          if (above < -0.3 || above > 5.5) continue;
          samples++;
          const depth = map.roadIntrusionDepth(p.x, p.z);
          if (depth > 0.02) {
            hits++;
            worst = Math.max(worst, depth);
            const key = mesh.geometry.type;
            where.set(key, Math.max(where.get(key) ?? 0, depth));
          }
        }
      }
    }
  });
  if (hits) failures.push(`${lm.model}: ${worst.toFixed(2)} m into the road/sidewalk (${[...where].map(([k, d]) => `${k} ${d.toFixed(1)}`).join(', ')})`);
  else if (verbose) console.log(`ok ${lm.model}`);
  for (const col of map.LANDMARK_COLLIDERS.filter((entry) => entry.landmarkId === lm.id)) {
    const hw = col.shape === 'box' ? col.hw ?? col.radius : col.radius;
    const hd = col.shape === 'box' ? col.hd ?? col.radius : col.radius;
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
      const ox = (i / 8 - 1) * hw, oz = (j / 8 - 1) * hd;
      if (col.shape === 'circle' && Math.hypot(ox, oz) > hw) continue;
      const depth = map.roadIntrusionDepth(col.x + ox, col.z + oz);
      if (depth > 0.02) { failures.push(`${col.id}: collider ${depth.toFixed(2)} m into the road/sidewalk`); i = 99; break; }
    }
  }
}
// Every ordinary building (real OSM footprints and infill) must stand behind the pavement too.
let buildings = 0;
let worstBuilding = 0;
const intruding: string[] = [];
for (let x = map.WORLD_MIN_X; x <= map.WORLD_MAX_X + map.CHUNK_SIZE; x += map.CHUNK_SIZE) {
  for (let z = map.WORLD_MIN_Z; z <= map.WORLD_MAX_Z + map.CHUNK_SIZE; z += map.CHUNK_SIZE) {
    const { cx, cz } = map.getChunkCoords(x, z);
    const chunk = map.getChunkData(cx, cz);
    if (!chunk) continue;
    for (const bld of [...chunk.osmBuildings, ...(chunk.infillBuildings ?? [])]) {
      buildings++;
      let depth = 0;
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        if (Math.abs(i) !== 4 && Math.abs(j) !== 4) continue;
        const lx = (i / 4) * (bld.w / 2 + 0.16), lz = (j / 4) * (bld.d / 2 + 0.16);
        depth = Math.max(depth, map.roadIntrusionDepth(
          bld.x + lx * Math.cos(bld.rot) - lz * Math.sin(bld.rot), bld.z + lx * Math.sin(bld.rot) + lz * Math.cos(bld.rot)));
      }
      worstBuilding = Math.max(worstBuilding, depth);
      if (depth > 0.15) intruding.push(`${bld.x.toFixed(0)},${bld.z.toFixed(0)} ${depth.toFixed(2)} m`);
    }
  }
}
if (verbose) console.log(buildings, 'buildings, intruding', intruding.length, 'worst', worstBuilding, intruding.slice(0, 8));
if (intruding.length) failures.push(`${intruding.length} buildings stand on a sidewalk (${intruding.slice(0, 5).join('; ')})`);
if (verbose) console.log(failures.join('\n'));
assert.deepEqual(failures, []);
console.log(`${map.ANKARA_LANDMARKS.length} landmarks: foundations, towers and colliders, plus ${buildings} buildings, stay off every road and sidewalk (${samples} geometry samples)`);
