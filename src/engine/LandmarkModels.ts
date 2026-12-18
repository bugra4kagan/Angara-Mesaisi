import * as THREE from 'three';
import { ComicTextureLibrary } from '../art/comicTextures';
import { LANDMARK_LAYOUT } from '../data/ankaraMapData';
import { LandmarkDef } from '../types/game';

export interface LandmarkRenderHandle {
  landmark: LandmarkDef;
  group: THREE.Group;
  animatedParts?: {
    ferrisWheel?: THREE.Object3D;
    flags?: THREE.Mesh[];
    beaconRing?: THREE.Mesh;
    radarDish?: THREE.Object3D;
  };
}

const INK_MAT = new THREE.MeshBasicMaterial({ color: '#141720' });
const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: '#141720', side: THREE.BackSide });

function makeArchitecturalSignTexture(
  title: string,
  bgColor: string,
  fgColor: string,
  accentColor = '#f4b41a',
  w = 256,
  h = 64
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#141720';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = bgColor;
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = fgColor;
  ctx.font = `italic 800 ${Math.min(30, Math.round(h * 0.44))}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h / 2 + 1, w - 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  return tex;
}

function addOutlinedBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  pad = 0.26
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  const o = new THREE.Mesh(new THREE.BoxGeometry(w + pad, h + pad, d + pad), OUTLINE_MAT);
  o.position.set(x, y, z);
  parent.add(o);
  return m;
}

function addStylizedTreeTo(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1.15, cypress = false): void {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * scale, 0.3 * scale, 2.0 * scale, 7),
    new THREE.MeshStandardMaterial({ color: '#6b492c', roughness: 0.95 })
  );
  trunk.position.set(x, y + 1.0 * scale, z);
  parent.add(trunk);

  if (cypress) {
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(0.88 * scale, 4.8 * scale, 8),
      new THREE.MeshStandardMaterial({ color: '#2b6639', roughness: 0.88 })
    );
    foliage.position.set(x, y + 3.4 * scale, z);
    const out = new THREE.Mesh(new THREE.ConeGeometry(0.98 * scale, 4.95 * scale, 8), OUTLINE_MAT);
    out.position.copy(foliage.position);
    parent.add(foliage, out);
  } else {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(1.65 * scale, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#3f8f45', roughness: 0.86 })
    );
    crown.position.set(x, y + 2.9 * scale, z);
    parent.add(crown);
    const crownInk = new THREE.Mesh(new THREE.SphereGeometry(1.8 * scale, 10, 8), OUTLINE_MAT);
    crownInk.position.copy(crown.position);
    parent.add(crownInk);
  }
}

function addTurkishFlagTo(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  height: number,
  textures: ComicTextureLibrary,
  flagsOut: THREE.Mesh[]
): void {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.22, height, 8),
    new THREE.MeshStandardMaterial({ color: '#dde3eb', metalness: 0.35, roughness: 0.5 })
  );
  pole.position.set(x, y + height / 2, z);
  parent.add(pole);

  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 2.55),
    new THREE.MeshBasicMaterial({ map: textures.turkishFlag, side: THREE.DoubleSide })
  );
  flag.position.set(x + 2.0, y + height - 1.4, z);
  parent.add(flag);
  flagsOut.push(flag);
}

/**
 * Builds proportional, road-safe, 2.5D illustrated comic-book models for all 20 Ankara landmarks.
 * Footprints match LANDMARK_LAYOUT & solid LANDMARK_COLLIDERS 1:1 (NO floating sky billboard banners!).
 */
export function buildLandmarkModel(
  lm: LandmarkDef,
  baseY: number,
  textures: ComicTextureLibrary
): LandmarkRenderHandle {
  const g = new THREE.Group();
  g.position.set(lm.x, baseY, lm.z);

  const flags: THREE.Mesh[] = [];
  const animatedParts: LandmarkRenderHandle['animatedParts'] = { flags };

  const stoneLight = new THREE.MeshStandardMaterial({ color: '#e8d8b8', roughness: 0.86 });
  const stoneMid = new THREE.MeshStandardMaterial({ color: '#ccb995', roughness: 0.88 });
  const stoneWarm = new THREE.MeshStandardMaterial({ color: '#d49a79', roughness: 0.85 }); // Ankara taşı
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#f2eee4', roughness: 0.72 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: '#bd8234', metalness: 0.52, roughness: 0.36 });
  const leadMat = new THREE.MeshStandardMaterial({ color: '#5c6a78', metalness: 0.25, roughness: 0.62 });
  const glassBlue = new THREE.MeshStandardMaterial({
    color: '#2c6896',
    emissive: '#4fa8db',
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.3,
  });
  const glassGold = new THREE.MeshStandardMaterial({
    color: '#2c5a7e',
    emissive: '#ffbe47',
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const grassMat = new THREE.MeshStandardMaterial({ map: textures.parkTile, roughness: 0.92 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2d98cc',
    emissive: '#144c73',
    emissiveIntensity: 0.22,
    roughness: 0.2,
  });

  // Snug hill-grounding skirt matched precisely to this landmark's road-cleared footprint (never spills onto streets!)
  const layout = LANDMARK_LAYOUT[lm.model];
  const footprintR = layout?.footprintRadius ?? 14;
  if (layout?.scale) g.scale.set(layout.scale[0], layout.scale[1], layout.scale[0]);
  const foundation = new THREE.Mesh(
    layout?.base
      ? new THREE.BoxGeometry(layout.base[0] * 2, 3.8, layout.base[1] * 2)
      : new THREE.CylinderGeometry(footprintR, footprintR + 0.4, 3.8, 20),
    new THREE.MeshStandardMaterial({ color: '#c4b89f', roughness: 0.95 })
  );
  foundation.position.y = -1.88;
  g.add(foundation);

  switch (lm.model) {
    case 'anitkabir': {
      // Ceremonial Tören Meydanı + Aslanlı Yol + Grand Stairs + Mausoleum Hall of Honor (Anıtkabir)
      const plaza = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 48).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: textures.anitkabirPlazaTile, roughness: 0.88 })
      );
      plaza.position.y = 0.08;
      g.add(plaza);

      // Stepped monumental base (matches collider box hw:18, hd:12 at z=-8.5)
      addOutlinedBox(g, 35, 2.0, 22, stoneMid, 0, 1.0, -8.5);
      addOutlinedBox(g, 29, 2.0, 17, stoneLight, 0, 2.9, -9.2);

      // Grand stairs facing south (+Z)
      for (let s = 0; s < 5; s++) {
        addOutlinedBox(g, 14, 0.65, 1.6, marbleMat, 0, 0.45 + s * 0.6, 2.4 - s * 1.15, 0.14);
      }

      // Main Hall of Honor (Şeref Holü) with full wrap-around golden travertine colonnade & frieze
      const hallWall = new THREE.MeshLambertMaterial({ map: textures.anitkabirWall });
      addOutlinedBox(g, 22, 10.8, 12, [hallWall, hallWall, stoneLight, stoneLight, hallWall, hallWall], 0, 9.2, -9.5);
      addOutlinedBox(g, 25.5, 1.8, 15.2, stoneLight, 0, 15.3, -9.5);
      addOutlinedBox(g, 25.8, 0.55, 15.5, bronzeMat, 0, 14.35, -9.5, 0.12);
      // Front & rear monumental colonnade (8 columns each)
      for (let px = -10.5; px <= 10.5; px += 3.0) {
        addOutlinedBox(g, 1.1, 10.8, 1.1, marbleMat, px, 9.2, -2.5, 0.14);
        addOutlinedBox(g, 1.1, 10.8, 1.1, marbleMat, px, 9.2, -16.5, 0.14);
      }
      // East & West flank colonnades (iconic Anıtkabir side peristyle!)
      for (let pz = -13.8; pz <= -5.2; pz += 2.85) {
        addOutlinedBox(g, 1.1, 10.8, 1.1, marbleMat, -12.0, 9.2, pz, 0.14);
        addOutlinedBox(g, 1.1, 10.8, 1.1, marbleMat, 12.0, 9.2, pz, 0.14);
      }
      // Flanking ceremonial portico colonnades ("Revaklar") framing Tören Meydanı
      for (const side of [-1, 1]) {
        addOutlinedBox(g, 3.2, 4.4, 18.0, stoneLight, side * 24.5, 2.3, -2.5, 0.14);
        addOutlinedBox(g, 3.6, 0.7, 18.4, stoneMid, side * 24.5, 4.7, -2.5, 0.1);
      }

      // Flanking Independence & Freedom towers (match colliders at ±21, 9)
      addOutlinedBox(g, 6.0, 8.2, 6.0, stoneLight, -21, 4.1, 9);
      addOutlinedBox(g, 6.0, 8.2, 6.0, stoneLight, 21, 4.1, 9);
      // Pyramidal bronze finials on Independence & Freedom towers
      for (const tx of [-21, 21]) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.6, 4), stoneMid);
        cap.rotation.y = Math.PI / 4;
        cap.position.set(tx, 9.0, 9);
        g.add(cap);
      }

      // Aslanlı Yol cypress alley + paired sculpted stone Hittite lions
      for (let z = 7; z <= 21; z += 4.8) {
        addStylizedTreeTo(g, -9.5, 0.1, z, 1.2, true);
        addStylizedTreeTo(g, 9.5, 0.1, z, 1.2, true);
        for (const side of [-1, 1]) {
          addOutlinedBox(g, 1.3, 1.0, 2.0, stoneMid, side * 5.2, 0.65, z, 0.12);
          addOutlinedBox(g, 0.9, 1.1, 1.5, marbleMat, side * 5.2, 1.55, z, 0.1);
        }
      }
      addTurkishFlagTo(g, 16, 0.1, 15, 18, textures, flags);
      break;
    }

    case 'atakule': {
      // Proportional Botanik green plaza (r=14.2) + travertine podium + slender concrete tower + golden revolving crown!
      const plaza = new THREE.Mesh(new THREE.CircleGeometry(14.2, 24).rotateX(-Math.PI / 2), grassMat);
      plaza.position.y = 0.08;
      g.add(plaza);

      // Raised travertine curb ring around tower podium
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.6, 0.75, 22), stoneLight);
      rim.position.y = 0.38;
      const rimOut = new THREE.Mesh(new THREE.CylinderGeometry(11.45, 11.85, 0.82, 22), OUTLINE_MAT);
      rimOut.position.y = 0.38;
      g.add(rim, rimOut);

      addOutlinedBox(g, 14.8, 5.6, 12.6, new THREE.MeshLambertMaterial({ map: textures.atakuleWall }), 0, 3.4, 0);
      addOutlinedBox(g, 11.2, 2.6, 9.8, glassBlue, 0, 7.1, 0);
      const atakuleSign = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 1.85, 0.4),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('ATAKULE', '#1b2842', '#ffd447', '#ffbf00') })
      );
      atakuleSign.position.set(0, 6.2, 6.45);
      g.add(atakuleSign);

      // Iconic tall concrete tower shaft + outline
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.6, 29, 14), marbleMat);
      shaft.position.y = 22.0;
      const shaftOut = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.88, 29.4, 14), OUTLINE_MAT);
      shaftOut.position.y = 22.0;
      g.add(shaft, shaftOut);

      // Panoramic elevator spine
      addOutlinedBox(g, 0.95, 25.5, 1.05, glassBlue, 0, 20.5, 2.35, 0.14);

      // Revolving panoramic glass restaurant deck + structural observation rings + iconic vertical window ribs
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 4.4, 4.5, 18), glassGold);
      deck.position.y = 37.0;
      const deckOut = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 4.7, 4.8, 18), OUTLINE_MAT);
      deckOut.position.y = 37.0;
      const deckRingLow = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 4.6, 0.55, 18), marbleMat);
      deckRingLow.position.y = 34.9;
      const deckRingMid = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.5, 18), marbleMat);
      deckRingMid.position.y = 39.2;
      g.add(deck, deckOut, deckRingLow, deckRingMid);
      for (let m = 0; m < 8; m++) {
        const ang = (m / 8) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.35), marbleMat);
        rib.position.set(Math.sin(ang) * 5.45, 37.0, Math.cos(ang) * 5.45);
        rib.rotation.y = ang;
        g.add(rib);
      }

      // Golden ribbed crown dome + crisp comic outline
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.8, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#f2b824', roughness: 0.32, metalness: 0.48 })
      );
      dome.position.y = 39.3;
      const domeOut = new THREE.Mesh(
        new THREE.SphereGeometry(5.05, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        OUTLINE_MAT
      );
      domeOut.position.y = 39.3;
      g.add(dome, domeOut);

      // Red-white banded communications spire + warm skyline aviation beacon tip
      const redMat = new THREE.MeshLambertMaterial({ color: '#d93025' });
      for (let b = 0; b < 4; b++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22 + (3 - b) * 0.05, 0.26 + (3 - b) * 0.05, 2.2, 8),
          b % 2 === 0 ? redMat : marbleMat
        );
        seg.position.y = 44.3 + b * 2.2;
        g.add(seg);
      }
      const spireBeacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#ff4238' })
      );
      spireBeacon.position.y = 52.3;
      g.add(spireBeacon);

      addStylizedTreeTo(g, -10.5, 0.1, 7.5, 1.05);
      addStylizedTreeTo(g, 10.5, 0.1, -7.5, 1.05);
      break;
    }

    case 'kocatepe': {
      // Compact stone courtyard that fits the real block + cascading Ottoman domes + 4 soaring 3-balcony minarets!
      const yard = new THREE.Mesh(new THREE.PlaneGeometry(27.4, 27.4).rotateX(-Math.PI / 2), stoneLight);
      yard.position.y = 0.08;
      g.add(yard);

      const wallMat = new THREE.MeshLambertMaterial({ map: textures.kocatepeWall });
      addOutlinedBox(g, 20, 11.2, 20, [wallMat, wallMat, marbleMat, marbleMat, wallMat, wallMat], 0, 5.7, 0);

      // 4 classic Ottoman semi-domes + 4 smaller corner domes + central drum & dome with comic outlines
      for (const [hx, hz] of [[-6.0, 0], [6.0, 0], [0, -6.0], [0, 6.0]]) {
        const hd = new THREE.Mesh(new THREE.SphereGeometry(4.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), leadMat);
        hd.position.set(hx, 11.2, hz);
        const hdOut = new THREE.Mesh(new THREE.SphereGeometry(4.82, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), OUTLINE_MAT);
        hdOut.position.copy(hd.position);
        g.add(hd, hdOut);
      }
      for (const [cx, cz] of [[-7.2, -7.2], [7.2, -7.2], [-7.2, 7.2], [7.2, 7.2]]) {
        const cd = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), leadMat);
        cd.position.set(cx, 11.2, cz);
        g.add(cd);
      }
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.9, 2.2, 20), marbleMat);
      drum.position.y = 12.1;
      const mainDome = new THREE.Mesh(new THREE.SphereGeometry(7.8, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), leadMat);
      mainDome.position.y = 13.0;
      const mainDomeOut = new THREE.Mesh(new THREE.SphereGeometry(8.08, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), OUTLINE_MAT);
      mainDomeOut.position.y = 13.0;
      g.add(drum, mainDome, mainDomeOut);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 3.0, 6), bronzeMat);
      finial.position.y = 22.1;
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 6, 12, Math.PI * 1.4), bronzeMat);
      crescent.position.y = 23.7;
      crescent.rotation.z = 0.6;
      g.add(finial, crescent);

      // 4 iconic Kocatepe 3-balcony minarets (inside the courtyard and its collider)
      for (const [mx, mz] of [[-11.8, -11.8], [11.8, -11.8], [-11.8, 11.8], [11.8, 11.8]]) {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, 28, 10), marbleMat);
        min.position.set(mx, 14.0, mz);
        const minOut = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.3, 28.3, 10), OUTLINE_MAT);
        minOut.position.set(mx, 14.0, mz);
        g.add(min, minOut);
        for (const by of [12.5, 19, 24.5]) {
          const bal = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.08, 0.78, 10), stoneMid);
          bal.position.set(mx, by, mz);
          g.add(bal);
        }
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.6, 10), leadMat);
        cap.position.set(mx, 30.2, mz);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.3, 6), bronzeMat);
        tip.position.set(mx, 33.0, mz);
        g.add(cap, tip);
      }
      // Classic Ottoman marble Şadırvan (courtyard ablution pavilion) & front entry portico
      const sadirvanBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 1.3, 8), marbleMat);
      sadirvanBase.position.set(0, 0.75, 12.0);
      const sadirvanRoof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.2, 8), leadMat);
      sadirvanRoof.position.set(0, 2.2, 12.0);
      const sadirvanOut = new THREE.Mesh(new THREE.ConeGeometry(1.62, 1.3, 8), OUTLINE_MAT);
      sadirvanOut.position.set(0, 2.2, 12.0);
      g.add(sadirvanBase, sadirvanRoof, sadirvanOut);
      break;
    }

    case 'ankara_kalesi': {
      // Iconic Hisar crag (r=16.5) + crenellated bastion walls + Hisar Kapısı gate + Kale Saat Kulesi + Kale houses + Turkish flag
      const crag = new THREE.Mesh(
        new THREE.CylinderGeometry(13.8, 16.8, 6.5, 10),
        new THREE.MeshStandardMaterial({ color: '#7a7062', roughness: 0.96 })
      );
      crag.position.y = 3.2;
      const cragOut = new THREE.Mesh(new THREE.CylinderGeometry(14.1, 17.1, 6.6, 10), OUTLINE_MAT);
      cragOut.position.y = 3.2;
      g.add(crag, cragOut);

      const castleStone = new THREE.MeshStandardMaterial({ color: '#9c8b73', roughness: 0.92 });
      const towerPositions: Array<[number, number, number]> = [
        [-9.2, -6.5, 11.5],
        [0, -10.2, 13.0],
        [9.2, -6.5, 11.5],
        [10.2, 4.2, 10.5],
        [-9.8, 4.8, 10.5],
        [0, 9.6, 12.0],
      ];
      for (let i = 0; i < towerPositions.length; i++) {
        const [ax, az, ah] = towerPositions[i];
        const [bx, bz] = towerPositions[(i + 1) % towerPositions.length];
        const len = Math.hypot(bx - ax, bz - az);
        const ang = Math.atan2(bx - ax, bz - az);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.6, len), castleStone);
        wall.position.set((ax + bx) / 2, 9.8, (az + bz) / 2);
        wall.rotation.y = ang;
        g.add(wall);

        addOutlinedBox(g, 4.2, ah, 4.2, castleStone, ax, 6.4 + ah / 2, az);
        for (const cx of [-1.4, 1.4]) {
          for (const cz of [-1.4, 1.4]) {
            addOutlinedBox(g, 0.95, 0.95, 0.95, castleStone, ax + cx, 6.4 + ah + 0.5, az + cz, 0.1);
          }
        }
      }

      // Historic arched wooden Hisar Kapısı gate + Kale plaque + Akkale Citadel Keep + Kale Saat Kulesi
      const gateWood = new THREE.MeshLambertMaterial({ color: '#5c381f' });
      addOutlinedBox(g, 3.0, 4.4, 1.0, gateWood, 0, 8.6, 11.8, 0.12);
      const kaleSign = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 1.3, 0.35),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('ANKARA KALESİ', '#59361f', '#ffdf85', '#c48f36') })
      );
      kaleSign.position.set(0, 12.2, 11.95);
      g.add(kaleSign);
      // Iconic Akkale inner stone keep tower rising above the citadel walls
      addOutlinedBox(g, 5.2, 11.5, 5.2, castleStone, -2.4, 12.0, -4.6, 0.18);
      addOutlinedBox(g, 2.8, 7.2, 2.8, stoneMid, 3.8, 14.2, 9.2, 0.16);
      const clockDial = new THREE.Mesh(new THREE.CircleGeometry(0.95, 14), marbleMat);
      clockDial.position.set(3.8, 16.0, 10.72);
      const clockCap = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.2, 4), leadMat);
      clockCap.rotation.y = Math.PI / 4;
      clockCap.position.set(3.8, 18.8, 9.2);
      g.add(clockDial, clockCap);

      // Traditional whitewashed Ankara Kale houses with terracotta hipped roofs & timber framing
      const roofMat = new THREE.MeshStandardMaterial({ color: '#b84732', roughness: 0.85 });
      for (const [hx, hz] of [[-3.8, -1.5], [3.8, -2.0], [-0.4, 3.0]]) {
        addOutlinedBox(g, 4.4, 3.6, 4.0, marbleMat, hx, 8.2, hz);
        addOutlinedBox(g, 4.6, 0.35, 4.2, gateWood, hx, 8.3, hz, 0.06);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(hx, 11.0, hz);
        g.add(roof);
      }

      addTurkishFlagTo(g, 0, 19.6, -10.2, 12, textures, flags);
      break;
    }

    case 'guvenpark': {
      // Central Kızılay Güvenpark: green lawn + travertine paths + iconic cascading fountain pool + EGO dolmuş shelter + benches!
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(30, 27).rotateX(-Math.PI / 2), grassMat);
      lawn.position.y = 0.08;
      g.add(lawn);

      // Travertine cross-walkways framing the fountain plaza
      const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(28, 3.4).rotateX(-Math.PI / 2), stoneLight);
      pathEW.position.set(0, 0.12, 1.5);
      const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 25).rotateX(-Math.PI / 2), stoneLight);
      pathNS.position.set(0, 0.12, 0.5);
      g.add(pathEW, pathNS);

      // Solid Güvenpark fountain pool (matches collider hw:6.4, hd:4.8 at z:1.5)
      addOutlinedBox(g, 12.2, 1.1, 9.0, stoneLight, 0, 0.6, 1.5);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 7.4).rotateX(-Math.PI / 2), waterMat);
      pool.position.set(0, 1.2, 1.5);
      g.add(pool);
      const foamRing = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.3, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#dbf7ff', transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      foamRing.position.set(0, 1.25, 1.5);
      const jet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 1.35, 3.8, 10),
        new THREE.MeshBasicMaterial({ color: '#c7f0ff', transparent: true, opacity: 0.88 })
      );
      jet.position.set(0, 3.0, 1.5);
      g.add(foamRing, jet);

      // Classic wooden park benches around the fountain
      const benchMat = new THREE.MeshStandardMaterial({ color: '#8f552d', roughness: 0.88 });
      for (const [bx, bz] of [[-7.6, 1.5], [7.6, 1.5], [0, 8.0]]) {
        addOutlinedBox(g, 2.4, 0.75, 0.9, benchMat, bx, 0.5, bz, 0.08);
      }

      // Iconic red-granite Güvenlik Anıtı sculptural relief slab crowning Güvenpark's ceremonial plaza!
      addOutlinedBox(g, 8.6, 1.4, 4.2, stoneWarm, 5.8, 0.8, -8.5, 0.14);
      addOutlinedBox(g, 6.8, 4.6, 2.2, stoneWarm, 5.8, 3.6, -8.8, 0.14);
      for (const sx of [4.5, 7.1]) {
        const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.6, 3.1, 8), bronzeMat);
        fig.position.set(sx, 7.3, -8.4);
        const fHead = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), bronzeMat);
        fHead.position.set(sx, 9.2, -8.4);
        g.add(fig, fHead);
      }

      // Dolmuş / EGO stop shelter with nostalgic Ankara signage (matches collider hw:4.2, hd:1.8 at -8.2, -9.0)
      addOutlinedBox(g, 8.0, 3.3, 3.0, new THREE.MeshStandardMaterial({ color: '#1b58a6', roughness: 0.7 }), -8.2, 1.75, -9.0);
      const stopSign = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 1.15, 0.3),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('GÜVENPARK · EGO', '#154e96', '#ffffff', '#ffcf33') })
      );
      stopSign.position.set(-8.2, 3.7, -7.45);
      g.add(stopSign);

      for (const [tx, tz] of [[-11.5, -4], [-10.5, 9], [11.5, -5], [10.5, 9], [2, -9.5], [11.0, 2.5]]) {
        addStylizedTreeTo(g, tx, 0.1, tz, 1.25);
      }
      break;
    }

    case 'guven_aniti': {
      // Authentic pink-red Ankara stone Güven Anıtı (Emniyet Abidesi) + twin heroic bronze figures!
      const basePlaza = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 14.5).rotateX(-Math.PI / 2), stoneLight);
      basePlaza.position.y = 0.08;
      g.add(basePlaza);

      // Matches solid collider box hw:6.2, hd:3.8
      addOutlinedBox(g, 11.8, 2.0, 7.2, stoneWarm, 0, 1.05, 0);
      addOutlinedBox(g, 9.0, 5.4, 3.6, stoneWarm, 0, 4.7, -0.6);

      for (const sx of [-2.0, 2.0]) {
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 4.8, 8), bronzeMat);
        torso.position.set(sx, 9.8, 0.6);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), bronzeMat);
        head.position.set(sx, 12.8, 0.6);
        g.add(torso, head);
      }

      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 1.8),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('GÜVEN ANITI · 1935', '#7a3328', '#ffe380', '#f4b41a') })
      );
      plaque.position.set(0, 3.6, 1.35);
      g.add(plaque);
      break;
    }

    case 'ulus_zafer': {
      // Ulus Meydanı Zafer Anıtı (Atatürk Equestrian Monument + 3 bronze sentinels on tiered travertine plinth)
      const square = new THREE.Mesh(new THREE.CircleGeometry(9.6, 20).rotateX(-Math.PI / 2), stoneLight);
      square.position.y = 0.08;
      g.add(square);

      // Low solid circular curb rim matching collider radius 7.4
      const curbRim = new THREE.Mesh(new THREE.CylinderGeometry(7.3, 7.55, 0.65, 20), stoneMid);
      curbRim.position.y = 0.34;
      const curbOut = new THREE.Mesh(new THREE.CylinderGeometry(7.55, 7.8, 0.72, 20), OUTLINE_MAT);
      curbOut.position.y = 0.34;
      g.add(curbRim, curbOut);

      addOutlinedBox(g, 7.6, 1.6, 7.6, stoneMid, 0, 1.1, 0);
      addOutlinedBox(g, 5.0, 5.6, 5.0, stoneWarm, 0, 4.6, 0);

      // Equestrian horse + Atatürk rider in bronze
      addOutlinedBox(g, 1.85, 2.2, 4.4, bronzeMat, 0, 8.8, 0, 0.16);
      const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.2), bronzeMat);
      horseNeck.position.set(0, 10.2, 1.75);
      horseNeck.rotation.x = 0.35;
      const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.74, 2.8, 8), bronzeMat);
      rider.position.set(0, 11.2, -0.1);
      const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bronzeMat);
      riderHead.position.set(0, 13.0, -0.1);
      g.add(horseNeck, rider, riderHead);

      for (const [fx, fz] of [[-3.4, 2.9], [3.4, 2.9], [0, -3.5]]) {
        const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 3.1, 8), bronzeMat);
        fig.position.set(fx, 3.1, fz);
        g.add(fig);
      }

      addTurkishFlagTo(g, 6.2, 0.25, -5.2, 12.5, textures, flags);
      break;
    }

    case 'hitit_gunesi': {
      // Sıhhiye Meydanı — Compact, iconic Bronze Hittite Sun Disc (Hitit Güneş Kursu) with solid raised fountain basin!
      // Outer landscaped island (r=10.2) well clear of Atatürk Bulvarı!
      const island = new THREE.Mesh(new THREE.CircleGeometry(10.2, 24).rotateX(-Math.PI / 2), grassMat);
      island.position.y = 0.08;
      g.add(island);

      // Solid raised Ankara travertine fountain basin rim (r=7.6 matches solid collider r=8.0 — impossible to drive into!)
      const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.9, 1.15, 24), stoneLight);
      basinOuter.position.y = 0.62;
      const basinInk = new THREE.Mesh(new THREE.CylinderGeometry(7.72, 8.12, 1.22, 24), OUTLINE_MAT);
      basinInk.position.y = 0.62;
      const water = new THREE.Mesh(new THREE.CircleGeometry(6.75, 24).rotateX(-Math.PI / 2), waterMat);
      water.position.y = 1.24;
      // Inner white water foam ring
      const foam = new THREE.Mesh(
        new THREE.RingGeometry(2.8, 3.4, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#d9f6ff', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      foam.position.y = 1.27;
      g.add(basinOuter, basinInk, water, foam);

      // Sculpted stone pedestal with ink outline
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.1, 4.2, 14), stoneMid);
      ped.position.y = 3.0;
      const pedOut = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.3, 4.35, 14), OUTLINE_MAT);
      pedOut.position.y = 3.0;
      g.add(ped, pedOut);

      // Iconic Bronze Hittite Sun Ring with twin flanking bulls, central stag & sun-ornament spheres!
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.56, 10, 24), bronzeMat);
      ring.position.y = 9.8;
      const ringOut = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.74, 10, 24), OUTLINE_MAT);
      ringOut.position.y = 9.8;
      g.add(ring, ringOut);

      for (let a = 0; a < 10; a++) {
        const theta = (a / 10) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.65, 6), bronzeMat);
        ray.position.set(Math.cos(theta) * 5.4, 9.8 + Math.sin(theta) * 5.4, 0);
        ray.rotation.z = theta - Math.PI / 2;
        g.add(ray);
      }
      // 3 iconic hanging Hittite solar disc ornaments around outer arc
      for (const ang of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.56, 8, 8), bronzeMat);
        orb.position.set(Math.cos(ang) * 5.8, 9.8 + Math.sin(ang) * 5.8, 0);
        g.add(orb);
      }

      const stagBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.4, 1.0), bronzeMat);
      stagBody.position.y = 8.5;
      const antlerL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 3.2, 6), bronzeMat);
      antlerL.position.set(-1.0, 10.6, 0);
      antlerL.rotation.z = 0.45;
      const antlerR = antlerL.clone();
      antlerR.position.x = 1.0;
      antlerR.rotation.z = -0.45;
      // Twin flanking Hittite bulls on either side of the central stag
      const bullL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.8), bronzeMat);
      bullL.position.set(-2.5, 7.8, 0);
      const bullR = bullL.clone();
      bullR.position.x = 2.5;
      g.add(stagBody, antlerL, antlerR, bullL, bullR);
      break;
    }

    case 'ankara_gari': {
      // Historic 1937 Art-Deco TCDD Ankara Garı + classical columns + station clock + tracks + classic Ankara Express train!
      const forecourt = new THREE.Mesh(new THREE.PlaneGeometry(40, 34).rotateX(-Math.PI / 2), stoneLight);
      forecourt.position.y = 0.08;
      g.add(forecourt);

      addOutlinedBox(g, 32, 9.5, 12, stoneWarm, 0, 4.8, -3.2);
      addOutlinedBox(g, 32.8, 0.85, 12.6, stoneLight, 0, 9.8, -3.2, 0.14);
      addOutlinedBox(g, 12.5, 13.0, 13.5, marbleMat, 0, 6.6, -3.0);
      addOutlinedBox(g, 8.8, 8.2, 0.9, glassBlue, 0, 4.8, 3.8, 0.12);
      // Iconic Art-Deco portico columns + circular station clock
      for (const cx of [-4.6, -1.6, 1.6, 4.6]) {
        addOutlinedBox(g, 0.85, 9.2, 0.85, marbleMat, cx, 4.7, 4.35, 0.1);
      }
      const garClockRim = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.35, 16).rotateX(Math.PI / 2), bronzeMat);
      garClockRim.position.set(0, 11.4, 3.9);
      const garClockFace = new THREE.Mesh(new THREE.CircleGeometry(1.12, 16), marbleMat);
      garClockFace.position.set(0, 11.4, 4.12);
      g.add(garClockRim, garClockFace);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(17, 3.2, 0.75),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('TCDD ANKARA GARI', '#8f2424', '#fff5d1', '#f4b41a') })
      );
      sign.position.set(0, 14.6, 3.2);
      g.add(sign);

      // Curved vintage TCDD train platform canopy + classic Ankara Ekspresi blue-and-red locomotive & coach!
      const garCanopy = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.4, 30, 12, 1, true, 0, Math.PI),
        leadMat
      );
      garCanopy.rotation.z = Math.PI / 2;
      garCanopy.position.set(0, 5.2, -13.0);
      g.add(garCanopy);
      const railBed = new THREE.Mesh(
        new THREE.BoxGeometry(36, 0.45, 7.5),
        new THREE.MeshLambertMaterial({ color: '#4c4f57' })
      );
      railBed.position.set(0, 0.3, -13.0);
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(36, 0.12, 0.25), leadMat);
      rail1.position.set(0, 0.58, -11.4);
      const rail2 = rail1.clone();
      rail2.position.z = -14.6;
      g.add(railBed, rail1, rail2);
      addOutlinedBox(g, 25, 3.2, 3.3, marbleMat, 0, 2.25, -13.0);
      addOutlinedBox(g, 25.2, 0.9, 3.45, new THREE.MeshLambertMaterial({ color: '#b82828' }), 0, 2.4, -13.0, 0.1);
      addOutlinedBox(g, 24.6, 0.75, 3.42, glassBlue, 0, 3.2, -13.0, 0.08);
      const locoHead = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 1.4), new THREE.MeshBasicMaterial({ color: '#ffe57f' }));
      locoHead.position.set(12.6, 2.2, -13.0);
      g.add(locoHead);

      addTurkishFlagTo(g, -16, 0.2, 9, 12, textures, flags);
      break;
    }

    case 'asti': {
      // Sweeping blue-steel glass intercity terminal + parked coaches!
      const tarmac = new THREE.Mesh(
        new THREE.PlaneGeometry(43, 37.2).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#3e4656', roughness: 0.94 })
      );
      tarmac.position.y = 0.08;
      g.add(tarmac);

      addOutlinedBox(g, 34, 8.8, 14.5, new THREE.MeshStandardMaterial({ color: '#27598f', roughness: 0.65 }), 0, 4.5, -3.5);
      addOutlinedBox(g, 31, 3.8, 15.2, glassBlue, 0, 5.7, -3.5);
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(8.2, 8.2, 36, 12, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#dce6f2', roughness: 0.55 })
      );
      canopy.rotation.z = Math.PI / 2;
      canopy.position.set(0, 8.8, -3.5);
      g.add(canopy);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(15, 3.6, 0.9),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('AŞTİ TERMİNAL', '#13498a', '#ffffff', '#ffcf33') })
      );
      sign.position.set(0, 13.8, 4.2);
      g.add(sign);

      const busColors = ['#e8edf2', '#f4b41a', '#d6453a', '#26947a'];
      busColors.forEach((col, i) => {
        addOutlinedBox(g, 2.9, 2.8, 8.0, new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }), -11.5 + i * 7.6, 1.7, 10.5);
      });
      break;
    }

    case 'genclik_parki': {
      // Shimmering park lake + arched bridge + animated iconic Ferris Wheel!
      const parkGrass = new THREE.Mesh(new THREE.PlaneGeometry(52, 44).rotateX(-Math.PI / 2), grassMat);
      parkGrass.position.y = 0.08;
      g.add(parkGrass);

      const lake = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 14.2, 0.45, 22), waterMat);
      lake.position.set(-5.5, 0.28, 2.0);
      g.add(lake);

      addOutlinedBox(g, 20, 0.9, 3.0, stoneLight, -5.5, 1.2, 2.0);

      const wheelSupport = new THREE.Group();
      wheelSupport.position.set(14.5, 0.15, -4.5);
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 14.5, 6), marbleMat);
      legL.position.set(-4.0, 6.8, 0);
      legL.rotation.z = -0.28;
      const legR = legL.clone();
      legR.position.x = 4.0;
      legR.rotation.z = 0.28;
      wheelSupport.add(legL, legR);

      const wheel = new THREE.Group();
      wheel.position.set(0, 13.8, 0);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(9.2, 0.42, 8, 24),
        new THREE.MeshStandardMaterial({ color: '#ffd447', emissive: '#ffaa22', emissiveIntensity: 0.45 })
      );
      wheel.add(rim);
      const cabinColors = ['#e63946', '#1da8b8', '#f4b41a', '#43a047', '#9b5de5', '#ff7b00'];
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 18.4, 0.24), marbleMat);
        spoke.rotation.z = ang;
        wheel.add(spoke);
        const cab = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 1.6, 1.6),
          new THREE.MeshStandardMaterial({ color: cabinColors[i % cabinColors.length], emissive: cabinColors[i % cabinColors.length], emissiveIntensity: 0.25 })
        );
        cab.position.set(Math.cos(ang) * 9.2, Math.sin(ang) * 9.2, 0);
        wheel.add(cab);
      }
      wheelSupport.add(wheel);
      g.add(wheelSupport);
      animatedParts.ferrisWheel = wheel;

      for (const [tx, tz] of [[-21, -15], [-20, 15], [3, -17], [21, 12], [11, 16]]) {
        addStylizedTreeTo(g, tx, 0.15, tz, 1.35);
      }
      break;
    }

    case 'kugulu_park': {
      // Compact Tunalı Hilmi emerald pocket pond (r=12.8) + white swans + stone footbridge!
      const grass = new THREE.Mesh(new THREE.CircleGeometry(12.8, 20).rotateX(-Math.PI / 2), grassMat);
      grass.position.y = 0.08;
      g.add(grass);

      const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(8.9, 9.2, 0.55, 20), stoneLight);
      pondRim.position.y = 0.3;
      const pond = new THREE.Mesh(new THREE.CircleGeometry(8.3, 20).rotateX(-Math.PI / 2), waterMat);
      pond.position.y = 0.6;
      g.add(pondRim, pond);

      for (const [sx, sz, rot] of [[-2.6, -1.8, 0.6], [2.9, 1.4, -1.2], [0.4, -4.0, 2.2]]) {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 2.0), marbleMat);
        body.position.set(sx, 1.0, sz);
        body.rotation.y = rot;
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 0.45), marbleMat);
        neck.position.set(sx + Math.sin(rot) * 0.75, 1.75, sz + Math.cos(rot) * 0.75);
        g.add(body, neck);
      }

      addOutlinedBox(g, 11.2, 0.75, 2.4, stoneLight, 0, 1.1, 4.8);
      for (const [tx, tz] of [[-8.5, -7.2], [8.5, -7.2], [-8.5, 7.2], [8.5, 7.2]]) {
        addStylizedTreeTo(g, tx, 0.12, tz, 1.15);
      }
      break;
    }

    case 'segmenler_parki': {
      // Proportional Çankaya stone amphitheater tiers + abstract sculpture + pine grove!
      const hill = new THREE.Mesh(new THREE.CircleGeometry(13.2, 22).rotateX(-Math.PI / 2), grassMat);
      hill.position.y = 0.08;
      g.add(hill);

      for (let tier = 0; tier < 4; tier++) {
        const r = 4.6 + tier * 1.9;
        const arc = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r + 1.1, 0.95, 16, 1, false, Math.PI * 0.1, Math.PI * 0.8),
          stoneLight
        );
        arc.position.set(0, 0.6 + tier * 0.9, -1.2);
        g.add(arc);
      }
      const sculp = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), bronzeMat);
      sculp.position.set(0, 3.6, 5.2);
      const sculpBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 1.4, 10), marbleMat);
      sculpBase.position.set(0, 0.8, 5.2);
      g.add(sculp, sculpBase);

      for (const [tx, tz] of [[-9.2, -6.5], [9.2, -6.5], [-9.8, 5.2], [9.8, 5.2], [0, -10.5]]) {
        addStylizedTreeTo(g, tx, 0.12, tz, 1.2, true);
      }
      break;
    }

    case 'tbmm': {
      // Neoclassical Turkish Grand National Assembly (TBMM) complex!
      const garden = new THREE.Mesh(new THREE.PlaneGeometry(54, 44).rotateX(-Math.PI / 2), grassMat);
      garden.position.y = 0.08;
      g.add(garden);

      const fore = new THREE.Mesh(new THREE.PlaneGeometry(30, 17).rotateX(-Math.PI / 2), stoneLight);
      fore.position.set(0, 0.14, 11);
      g.add(fore);
      const refPool = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.5).rotateX(-Math.PI / 2), waterMat);
      refPool.position.set(0, 0.22, 11.8);
      g.add(refPool);

      addOutlinedBox(g, 33, 11.5, 11.8, stoneLight, 0, 5.8, -6.0);
      addOutlinedBox(g, 9.4, 9.2, 18.0, stoneMid, -15.0, 4.7, 1.5);
      addOutlinedBox(g, 9.4, 9.2, 18.0, stoneMid, 15.0, 4.7, 1.5);
      for (let px = -10.5; px <= 10.5; px += 3.0) {
        addOutlinedBox(g, 1.0, 10.2, 1.0, marbleMat, px, 5.2, 0.2, 0.12);
      }

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(12.5, 2.8, 0.75),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('T.B.M.M.', '#9c1c1c', '#ffffff', '#f4b41a') })
      );
      sign.position.set(0, 13.4, 0.2);
      g.add(sign);

      addTurkishFlagTo(g, 0, 0.2, 18, 17, textures, flags);
      break;
    }

    case 'esenboga': {
      // Esenboğa International Airport: curved wave terminal + glass ATC tower + runway + passenger jet!
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(61.6, 47.6).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#3e4656', roughness: 0.94 })
      );
      apron.position.y = 0.08;
      g.add(apron);

      addOutlinedBox(g, 40, 8.2, 14.2, glassBlue, -5.0, 4.2, 3.5);
      for (let rx = -20; rx <= 10; rx += 10) {
        const arch = new THREE.Mesh(
          new THREE.CylinderGeometry(5.6, 5.6, 15.6, 10, 1, false, 0, Math.PI),
          marbleMat
        );
        arch.rotation.x = Math.PI / 2;
        arch.position.set(rx, 8.0, 3.5);
        g.add(arch);
      }

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(20, 3.4, 0.8),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('ESENBOĞA HAVALİMANI', '#134e99', '#ffffff', '#f4b41a') })
      );
      sign.position.set(-5, 14.8, 10.8);
      g.add(sign);

      const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.8, 22, 10), marbleMat);
      atcShaft.position.set(22, 11, 3.5);
      const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 3.8, 12), glassGold);
      atcCab.position.set(22, 23.2, 3.5);
      const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.9, 12), leadMat);
      atcRoof.position.set(22, 25.5, 3.5);
      const radar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 0.45), new THREE.MeshStandardMaterial({ color: '#ff5247' }));
      radar.position.set(22, 27.4, 3.5);
      g.add(atcShaft, atcCab, atcRoof, radar);
      animatedParts.radarDish = radar;

      // Sweeping jetbridges extending from terminal to apron + marked runway + detailed Turkish passenger airliner!
      for (const jx of [-16, -5, 6]) {
        addOutlinedBox(g, 2.2, 2.0, 6.2, marbleMat, jx, 4.4, -5.8, 0.1);
      }
      const runway = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 10).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: '#2a303d' })
      );
      runway.position.set(0, 0.16, -14.2);
      g.add(runway);
      const rwyMarkMat = new THREE.MeshBasicMaterial({ color: '#f2f5fa' });
      for (let mx = -24; mx <= 24; mx += 7) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.55).rotateX(-Math.PI / 2), rwyMarkMat);
        dash.position.set(mx, 0.2, -14.2);
        g.add(dash);
      }
      // Stylized commercial passenger jet (fuselage, cockpit, swept wings, twin engines, red tailfin)
      addOutlinedBox(g, 18.2, 2.5, 2.6, marbleMat, -6.5, 2.4, -13.8);
      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 2.1), glassBlue);
      cockpit.position.set(1.8, 2.9, -13.8);
      addOutlinedBox(g, 4.2, 0.5, 15.6, marbleMat, -7.8, 2.0, -13.8);
      addOutlinedBox(g, 2.4, 0.4, 6.2, marbleMat, -14.8, 2.3, -13.8, 0.08);
      for (const ez of [-10.2, -17.4]) {
        const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.5, 10).rotateZ(Math.PI / 2), leadMat);
        eng.position.set(-7.0, 1.45, ez);
        g.add(eng);
      }
      addOutlinedBox(g, 2.8, 4.2, 0.55, new THREE.MeshLambertMaterial({ color: '#d92929' }), -14.8, 4.4, -13.8);
      g.add(cockpit);
      break;
    }

    case 'hamamonu': {
      // Restored Ottoman Ankara cumbalı houses + cobblestone courtyard + iconic Saat Kulesi!
      const cobble = new THREE.Mesh(
        new THREE.PlaneGeometry(27, 24).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#c4b69e', roughness: 0.94 })
      );
      cobble.position.y = 0.08;
      g.add(cobble);

      const timber = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 });
      const tileRoof = new THREE.MeshStandardMaterial({ color: '#bd4b31', roughness: 0.85 });

      const houses: Array<[number, number, string]> = [
        [-8.2, -6.8, '#f7f1e3'],
        [8.2, -6.8, '#f3dec0'],
        [-8.2, 6.8, '#f0e5d1'],
        [8.2, 6.8, '#f5ebd6'],
      ];
      for (const [hx, hz, wallCol] of houses) {
        const wMat = new THREE.MeshStandardMaterial({ color: wallCol, roughness: 0.88 });
        addOutlinedBox(g, 6.6, 3.4, 5.6, stoneMid, hx, 1.8, hz);
        addOutlinedBox(g, 7.6, 3.8, 6.6, wMat, hx, 5.3, hz);
        addOutlinedBox(g, 7.9, 0.45, 6.9, timber, hx, 3.5, hz, 0.08);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 2.6, 4), tileRoof);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(hx, 8.5, hz);
        g.add(roof);
      }

      addOutlinedBox(g, 3.2, 12.5, 3.2, stoneWarm, 0, 6.3, 0);
      addOutlinedBox(g, 3.8, 2.8, 3.8, marbleMat, 0, 13.5, 0);
      const clockCap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.8, 4), leadMat);
      clockCap.rotation.y = Math.PI / 4;
      clockCap.position.set(0, 16.3, 0);
      g.add(clockCap);
      break;
    }

    case 'odtu': {
      // ODTÜ (METU) brutalist concrete A1 Gate Arch + Science Tree (Bilim Ağacı) + pine forest!
      const campus = new THREE.Mesh(new THREE.PlaneGeometry(42, 36).rotateX(-Math.PI / 2), grassMat);
      campus.position.y = 0.08;
      g.add(campus);

      const concrete = new THREE.MeshStandardMaterial({ color: '#b5b8bc', roughness: 0.9 });
      addOutlinedBox(g, 2.8, 10.2, 3.6, concrete, -9.5, 5.2, 8.0);
      addOutlinedBox(g, 2.8, 10.2, 3.6, concrete, 9.5, 5.2, 8.0);
      addOutlinedBox(g, 23, 3.0, 4.2, concrete, 0, 10.8, 8.0);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(14, 2.8, 0.75),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('ODTÜ · METU', '#a31c24', '#ffffff', '#ffffff') })
      );
      sign.position.set(0, 10.8, 10.4);
      g.add(sign);

      const treeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.3, 8.2, 8), marbleMat);
      treeStem.position.set(0, 4.2, -4.0);
      const branchL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.4, 0.95), marbleMat);
      branchL.position.set(-2.1, 9.6, -4.0);
      branchL.rotation.z = 0.65;
      const branchR = branchL.clone();
      branchR.position.x = 2.1;
      branchR.rotation.z = -0.65;
      g.add(treeStem, branchL, branchR);

      addOutlinedBox(g, 24, 7.6, 8.8, concrete, 0, 3.9, -12.0);
      addOutlinedBox(g, 22, 2.2, 9.2, glassBlue, 0, 4.6, -12.0, 0.12);

      for (const [tx, tz] of [[-16, -6], [-15, 3], [16, -6], [15, 3], [-12, -14], [12, -14]]) {
        addStylizedTreeTo(g, tx, 0.15, tz, 1.35, true);
      }
      break;
    }

    case 'armada': {
      // Armada Twin Curved Glass Towers + skybridge mall!
      const plaza = new THREE.Mesh(new THREE.PlaneGeometry(38, 32).rotateX(-Math.PI / 2), stoneLight);
      plaza.position.y = 0.08;
      g.add(plaza);

      addOutlinedBox(g, 29, 6.8, 19.5, new THREE.MeshStandardMaterial({ color: '#d9ccb6', roughness: 0.72 }), 0, 3.5, 0);
      addOutlinedBox(g, 26, 2.8, 20.2, glassBlue, 0, 3.8, 0, 0.12);

      const towerMat = new THREE.MeshStandardMaterial({
        color: '#1b3552',
        emissive: '#3885c4',
        emissiveIntensity: 0.3,
        roughness: 0.25,
        metalness: 0.45,
      });
      const tower1 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 23, 12), towerMat);
      tower1.position.set(-7.8, 18.2, -1.6);
      const tower2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 19.5, 12), towerMat);
      tower2.position.set(8.5, 16.5, -1.6);
      g.add(tower1, tower2);

      addOutlinedBox(g, 13, 3.0, 4.6, glassGold, 0.4, 13.8, -1.6);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(14, 3.0, 0.75),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('ARMADA', '#162840', '#ffd447', '#38a6e8') })
      );
      sign.position.set(0, 8.6, 10.2);
      g.add(sign);
      break;
    }

    case 'ankamall': {
      // Curved champagne-gold & blue glass ANKAmall rotunda landmark!
      const fore = new THREE.Mesh(new THREE.PlaneGeometry(44, 34).rotateX(-Math.PI / 2), stoneLight);
      fore.position.y = 0.08;
      g.add(fore);

      const champagne = new THREE.MeshStandardMaterial({ color: '#dec79b', roughness: 0.65 });
      addOutlinedBox(g, 36, 9.6, 19, champagne, 0, 4.9, -1.5);
      const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.2, 11.0, 16), glassBlue);
      rotunda.position.set(0, 5.6, 6.8);
      const rotDome = new THREE.Mesh(new THREE.SphereGeometry(8.0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassGold);
      rotDome.position.set(0, 11.0, 6.8);
      g.add(rotunda, rotDome);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(17.5, 3.4, 0.8),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('ANKAMALL', '#b8242e', '#ffffff', '#ffda47') })
      );
      sign.position.set(0, 13.0, 14.2);
      g.add(sign);
      break;
    }

    case 'ankara_sign': {
      // Iconic hillside "ANKARA" letters + "06 ANKARA · HOŞ GELDİNİZ" welcome plaque!
      const ridge = new THREE.Mesh(
        new THREE.CylinderGeometry(11.8, 13.8, 5.5, 12),
        new THREE.MeshStandardMaterial({ color: '#5b8247', roughness: 0.94 })
      );
      ridge.position.y = 2.75;
      g.add(ridge);

      const giantBanner = new THREE.Mesh(
        new THREE.BoxGeometry(20, 5.8, 1.6),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('A N K A R A', '#124b94', '#ffffff', '#ffcf33', 512, 128) })
      );
      giantBanner.position.set(0, 9.2, -1.5);
      g.add(giantBanner);

      for (const sx of [-7.5, 0, 7.5]) {
        addOutlinedBox(g, 1.0, 5.8, 1.0, INK_MAT, sx, 5.4, -2.5, 0.1);
      }

      const welcome = new THREE.Mesh(
        new THREE.BoxGeometry(14, 2.8, 0.8),
        new THREE.MeshBasicMaterial({ map: makeArchitecturalSignTexture('06 ANKARA · HOŞ GELDİNİZ', '#f4b41a', '#141720', '#124b94') })
      );
      welcome.position.set(0, 6.2, 6.2);
      g.add(welcome);

      addTurkishFlagTo(g, 9.5, 5.2, -1.5, 11, textures, flags);
      break;
    }

    case 'taxi_stand': {
      // Original Turkish taxi-sitcom-inspired 06 Başkent Taksi Durağı (Niyazi Abi's cozy stand!)
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(17.8, 14.8).rotateX(-Math.PI / 2),
        stoneLight
      );
      apron.position.y = 0.08;
      g.add(apron);

      const curbStripe = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.25, 0.8),
        new THREE.MeshStandardMaterial({ color: '#f4b41a', roughness: 0.7 })
      );
      curbStripe.position.set(0, 0.2, 6.8);
      g.add(curbStripe);

      addOutlinedBox(g, 9.4, 4.4, 6.0, marbleMat, 0, 2.3, -1.2);
      addOutlinedBox(g, 9.8, 0.75, 6.4, new THREE.MeshStandardMaterial({ color: '#f4b41a', roughness: 0.5 }), 0, 4.7, -1.2, 0.14);
      for (let i = 0; i < 6; i++) {
        const aw = new THREE.Mesh(
          new THREE.BoxGeometry(1.45, 0.28, 2.1),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#cc2f28' : '#fff8e6', roughness: 0.8 })
        );
        aw.position.set(-3.65 + i * 1.46, 3.65, 2.55);
        aw.rotation.x = 0.24;
        g.add(aw);
      }
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 1.9, 0.2),
        new THREE.MeshStandardMaterial({ color: '#ffe596', emissive: '#ffbf3b', emissiveIntensity: 0.55 })
      );
      win.position.set(0, 2.4, 1.88);
      g.add(win);

      const standSign = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 2.0, 0.65),
        new THREE.MeshBasicMaterial({
          map: makeArchitecturalSignTexture('NİYAZİ ABİ · 06 TAKSİ DURAĞI', '#1a2742', '#ffd43b', '#ffbf00', 320, 72),
        })
      );
      standSign.position.set(0, 6.05, 1.3);
      g.add(standSign);

      // Outdoor tea table + brass semaver + two wooden tabure stools
      const woodMat = new THREE.MeshStandardMaterial({ color: '#8f552d', roughness: 0.88 });
      addOutlinedBox(g, 2.2, 1.15, 2.2, woodMat, 6.4, 0.65, 2.6, 0.08);
      const semaver = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 1.15, 10), bronzeMat);
      semaver.position.set(6.4, 1.8, 2.6);
      g.add(semaver);
      for (const [sx, sz] of [[4.7, 2.6], [8.1, 2.6]]) {
        addOutlinedBox(g, 0.85, 0.7, 0.85, woodMat, sx, 0.4, sz, 0.06);
      }

      addStylizedTreeTo(g, -6.8, 0.1, 2.2, 1.05);
      addTurkishFlagTo(g, -6.4, 0.1, -4.6, 10.5, textures, flags);
      break;
    }
  }

  return { landmark: lm, group: g, animatedParts };
}
