import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Joins the static meshes under `root` into one mesh per material, so a model made of dozens of
 * small parts costs only a few draw calls. Parts in `keep` (and everything below them) stay untouched.
 * Returns geometries created here; the caller disposes them with the model.
 */
export function mergeStaticMeshes(root: THREE.Object3D, keep: ReadonlySet<THREE.Object3D> = new Set()): THREE.BufferGeometry[] {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const batches = new Map<string, THREE.Mesh[]>();
  const visit = (object: THREE.Object3D): void => {
    for (const child of object.children) {
      if (keep.has(child) || !child.visible) continue;
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material) &&
          !mesh.geometry.morphAttributes.position && mesh.matrixWorld.determinant() > 0) {
        const key = `${mesh.material.uuid}|${mesh.renderOrder}`;
        const batch = batches.get(key);
        if (batch) batch.push(mesh); else batches.set(key, [mesh]);
      }
      visit(child);
    }
  };
  visit(root);

  const created: THREE.BufferGeometry[] = [];
  const matrix = new THREE.Matrix4();
  for (const meshes of batches.values()) {
    if (meshes.length < 2 || meshes.some((mesh) => mesh.children.length > 0)) continue;
    const coloured = meshes.every((mesh) => mesh.geometry.hasAttribute('color'));
    const parts = meshes.map((mesh) => {
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(geometry.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv' && !(name === 'color' && coloured)) geometry.deleteAttribute(name);
      }
      if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
      if (!geometry.hasAttribute('uv')) {
        geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
      }
      geometry.clearGroups();
      return geometry.applyMatrix4(matrix.multiplyMatrices(toRoot, mesh.matrixWorld));
    });
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (!geometry) continue;
    const merged = new THREE.Mesh(geometry, meshes[0].material);
    merged.renderOrder = meshes[0].renderOrder;
    merged.matrixAutoUpdate = false;
    meshes.forEach((mesh) => mesh.removeFromParent());
    root.add(merged);
    created.push(geometry);
  }
  return created;
}

/** Stops Three.js from walking a subtree that never moves. `moving` parts still refresh every frame. */
export function freezeStatic(root: THREE.Object3D, moving: readonly THREE.Object3D[] = []): void {
  root.updateMatrixWorld(true);
  root.updateMatrixWorld = () => {
    for (const part of moving) part.updateMatrixWorld(true);
  };
}

const PAINT_LIT = new THREE.MeshLambertMaterial({ vertexColors: true });
const PAINT_FLAT = new THREE.MeshBasicMaterial({ vertexColors: true });

/**
 * Bakes plain-coloured parts into vertex colours so a small vehicle draws in a handful of calls.
 * Textured, glowing, transparent and outline parts keep their own material, joined where they share one.
 */
export function bakePaintedParts(root: THREE.Object3D, keep: ReadonlySet<THREE.Object3D>): void {
  root.updateMatrixWorld(true);
  const parts: THREE.Mesh[] = [];
  const visit = (object: THREE.Object3D): void => {
    for (const child of object.children) {
      if (keep.has(child)) continue;
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && mesh.children.length === 0) parts.push(mesh);
      visit(child);
    }
  };
  visit(root);
  const bakeTarget = (material: THREE.Material): THREE.Material | null => {
    const paint = material as THREE.MeshStandardMaterial;
    if (material.transparent || material.side !== THREE.FrontSide || paint.map || material.vertexColors) return null;
    if (paint.emissive && paint.emissive.getHex() !== 0 && paint.emissiveIntensity > 0) return null;
    return (material as THREE.MeshBasicMaterial).isMeshBasicMaterial ? PAINT_FLAT : PAINT_LIT;
  };
  for (const mesh of parts) {
    const multi = Array.isArray(mesh.material);
    const materials = (multi ? mesh.material : [mesh.material]) as THREE.Material[];
    if (!materials.some(bakeTarget)) continue;
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const groups = multi ? source.groups : [{ start: 0, count: source.getAttribute('position').count, materialIndex: 0 }];
    for (const part of groups) {
      const material = materials[part.materialIndex ?? 0];
      const target = bakeTarget(material);
      const geometry = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) {
        const attribute = source.getAttribute(name);
        if (attribute) {
          const { itemSize } = attribute;
          const values = (attribute.array as Float32Array).slice(part.start * itemSize, (part.start + part.count) * itemSize);
          geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
        }
      }
      if (target) {
        const { r, g, b } = (material as THREE.MeshBasicMaterial).color;
        const colors = new Float32Array(part.count * 3);
        for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      const piece = new THREE.Mesh(geometry, target ?? material);
      piece.position.copy(mesh.position);
      piece.quaternion.copy(mesh.quaternion);
      piece.scale.copy(mesh.scale);
      piece.renderOrder = mesh.renderOrder;
      mesh.parent!.add(piece);
    }
    mesh.removeFromParent();
    source.dispose();
  }
  mergeStaticMeshes(root, keep);
}
