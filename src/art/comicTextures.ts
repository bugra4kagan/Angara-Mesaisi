import * as THREE from 'three';

export interface BuildingMaterialSet {
  wall: THREE.MeshLambertMaterial;
  roof: THREE.MeshLambertMaterial;
  pitchedRoof: THREE.MeshLambertMaterial;
}

export interface ComicTextureLibrary {
  buildingSets: BuildingMaterialSet[];
  roadAsphalt: THREE.CanvasTexture;
  roadIntersection: THREE.CanvasTexture;
  roadH: THREE.CanvasTexture;
  roadV: THREE.CanvasTexture;
  intersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  urbanGroundTile: THREE.CanvasTexture;
  parkTile: THREE.CanvasTexture;
  pondParkTile: THREE.CanvasTexture;
  playgroundTile: THREE.CanvasTexture;
  cafeTile: THREE.CanvasTexture;
  gardenTile: THREE.CanvasTexture;
  taxiStandTile: THREE.CanvasTexture;
  anitkabirPlazaTile: THREE.CanvasTexture;
  anitkabirWall: THREE.CanvasTexture;
  atakuleWall: THREE.CanvasTexture;
  kocatepeWall: THREE.CanvasTexture;
  astiSign: THREE.CanvasTexture;
  garSign: THREE.CanvasTexture;
  radarSign: THREE.CanvasTexture;
  turkishFlag: THREE.CanvasTexture;
  awningRed: THREE.CanvasTexture;
  awningBlue: THREE.CanvasTexture;
  taxiBubble: THREE.CanvasTexture;
  touristBadge: THREE.CanvasTexture;
  vipBadge: THREE.CanvasTexture;
  carRoofTaxi: THREE.CanvasTexture;
  carRoofTag: THREE.CanvasTexture;
  taxiSideChecker: THREE.CanvasTexture;
  policeCarTop: THREE.CanvasTexture;
  treeTopLight: THREE.CanvasTexture;
  treeTopDark: THREE.CanvasTexture;
  egoStopSign: THREE.CanvasTexture;
  simitCartTex: THREE.CanvasTexture;
  districtSigns: Map<string, THREE.CanvasTexture>;
  passengerSprites: Map<string, [THREE.CanvasTexture, THREE.CanvasTexture]>;
  carTopTextures: Map<string, THREE.CanvasTexture>;
  getDistrictSign: (label: string) => THREE.CanvasTexture;
  getPassengerSpriteFrames: (
    color: string,
    hasHat: boolean,
    hatColor: string,
    gender?: 'm' | 'f',
    hairColor?: string,
    isThobe?: boolean
  ) => [THREE.CanvasTexture, THREE.CanvasTexture];
  getDriverNameplate: (label: string) => THREE.CanvasTexture;
  getCarTopTexture: (bodyColor: string, accentColor: string, isTaxi: boolean) => THREE.CanvasTexture;
  setNightFactor: (nightFactor: number) => void;
  setSnowFactor: (snowFactor: number) => void;
}

const INK = '#161822';

function makeComicCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

// Smooth anti-aliased comic-book texture finalizer with crisp mipmaps (ZERO pixelation!)
function finalizeComicTexture(canvas: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

const SHOP_SIGNS = [
  // Kızılay commercial (0..3)
  { text: 'İŞ HANI', bg: '#1b3a66', fg: '#fff3c4', awning: '#224c85' },
  { text: 'ASPAVA', bg: '#b82929', fg: '#fff4cf', awning: '#c7342c' },
  { text: 'KİTABEVİ', bg: '#1e5299', fg: '#ffffff', awning: '#1f5ea8' },
  { text: 'ECZANE', bg: '#c92424', fg: '#ffffff', awning: '#d12c2c' },
  // Ulus / Hamamönü historic (4..7)
  { text: 'SAHAF', bg: '#6e3f22', fg: '#ffdf99', awning: '#87502d' },
  { text: 'KIRAATHANE', bg: '#573926', fg: '#fae1a2', awning: '#754629' },
  { text: 'TERZİ', bg: '#2d5c6b', fg: '#fff3d1', awning: '#356d80' },
  { text: 'BÖREKÇİ', bg: '#8c3b1f', fg: '#fff0c4', awning: '#a64826' },
  // Çankaya modern cafes & boutiques (8..11)
  { text: 'PASTANE', bg: '#8a3e54', fg: '#fff2d6', awning: '#9e4760' },
  { text: 'KAFE', bg: '#1d6e42', fg: '#ffe999', awning: '#217849' },
  { text: 'BISTRO', bg: '#26384d', fg: '#ffe6a3', awning: '#344c69' },
  { text: 'GALERİ', bg: '#3f4f44', fg: '#f7f3e3', awning: '#4e6354' },
  // Dikmen neighborhood shops (12..15)
  { text: 'FIRIN', bg: '#9e4c1d', fg: '#fff1c9', awning: '#b85a24' },
  { text: 'MANAV', bg: '#26733b', fg: '#fff6c2', awning: '#2f8a48' },
  { text: 'BERBER', bg: '#214b7a', fg: '#ffffff', awning: '#26588f' },
  { text: 'SİMİT', bg: '#d67e12', fg: '#161822', awning: '#d67e12' },
  // OSTİM industrial workshops (16..19)
  { text: 'OTO TAMİR', bg: '#c44b19', fg: '#ffffff', awning: '#334155' },
  { text: 'TORNA', bg: '#1f3b5c', fg: '#ffdd57', awning: '#475569' },
  { text: 'SANAYİ', bg: '#374151', fg: '#facc15', awning: '#4b5563' },
  { text: 'DEPO', bg: '#92400e', fg: '#fef3c7', awning: '#57534e' },
  // Esenboğa airport hotels & lounges (20..22)
  { text: 'ANKARA OTEL', bg: '#16385c', fg: '#f7d674', awning: '#1f4e7d' },
  { text: 'RENT A CAR', bg: '#166534', fg: '#ffffff', awning: '#15803d' },
  { text: 'VIP LOUNGE', bg: '#1e293b', fg: '#facc15', awning: '#334155' },
  // High-rise towers, residences & neighborhood shops (23..28)
  { text: 'PLAZA', bg: '#162d4d', fg: '#e2f1ff', awning: '#1d4ed8' },
  { text: 'ÇARŞI HANI', bg: '#693c1e', fg: '#ffdf99', awning: '#874c24' },
  { text: 'REZİDANS', bg: '#1e3a34', fg: '#f8f5eb', awning: '#2a594e' },
  { text: 'BAKKAL', bg: '#1e6b3f', fg: '#fff6c2', awning: '#268550' },
  { text: 'LOJİSTİK', bg: '#1f2937', fg: '#facc15', awning: '#334155' },
  { text: 'SKY PLAZA', bg: '#172554', fg: '#bae6fd', awning: '#1e3a8a' },
];

type ArchStyleKind =
  | 'commercial'
  | 'office_tower'
  | 'historic'
  | 'modern'
  | 'residence_tower'
  | 'residential'
  | 'industrial'
  | 'airport';

interface FacadePalette {
  archStyle: ArchStyleKind;
  wall: string;
  wallShade: string;
  wallLight: string;
  trim: string;
  balcony: string;
  roofFlat: string;
  roofTile: string;
  roofTileDark: string;
  hasBalcony: boolean;
  floors: number;
  shopIdx: number;
}

// 24 Distinct District-Mapped Comic Palettes (4 per district: Kızılay, Ulus, Çankaya, Dikmen, OSTİM, Esenboğa!)
// Includes modern glass office towers, Çankaya high-rise residences, residential complexes, historic Ankara houses & corner shops!
const FACADE_PALETTES: FacadePalette[] = [
  // 0..3 — KIZILAY (Commercial blocks, shops, vibrant urban center + sleek glass Office Tower)
  { archStyle: 'commercial', wall: '#bfdcf7', wallShade: '#8db6de', wallLight: '#dfeffe', trim: '#253b56', balcony: '#6f8aa6', roofFlat: '#b4c2d1', roofTile: '#b84a32', roofTileDark: '#752b1c', hasBalcony: false, floors: 4, shopIdx: 0 },
  { archStyle: 'commercial', wall: '#fbd27c', wallShade: '#dfa94a', wallLight: '#ffe9b3', trim: '#6e3d24', balcony: '#b88f54', roofFlat: '#c9b896', roofTile: '#c74d2c', roofTileDark: '#822c14', hasBalcony: false, floors: 4, shopIdx: 1 },
  { archStyle: 'commercial', wall: '#f5b79c', wallShade: '#d68c6e', wallLight: '#ffd8c5', trim: '#2b445e', balcony: '#8b9cad', roofFlat: '#bdb5a8', roofTile: '#ba4b34', roofTileDark: '#782b1d', hasBalcony: false, floors: 4, shopIdx: 2 },
  { archStyle: 'office_tower', wall: '#82bdf0', wallShade: '#4f8fcb', wallLight: '#c0e1ff', trim: '#172d4a', balcony: '#4f7ba3', roofFlat: '#8da9c4', roofTile: '#4a6b8a', roofTileDark: '#2c445c', hasBalcony: false, floors: 5, shopIdx: 23 },

  // 4..7 — ULUS / HAMAMÖNÜ (Historic Ankara houses, timber frames, stone bases, traditional red tiles & Çarşı Hanı)
  { archStyle: 'historic', wall: '#f7ebd2', wallShade: '#dac8a3', wallLight: '#fff8e8', trim: '#593622', balcony: '#7a4b2a', roofFlat: '#cfb893', roofTile: '#d14324', roofTileDark: '#85220e', hasBalcony: true, floors: 3, shopIdx: 4 },
  { archStyle: 'historic', wall: '#f6cd86', wallShade: '#d69f52', wallLight: '#ffe6b8', trim: '#633920', balcony: '#824d2c', roofFlat: '#c7ab82', roofTile: '#c43d23', roofTileDark: '#7a1f0f', hasBalcony: true, floors: 3, shopIdx: 5 },
  { archStyle: 'historic', wall: '#f0a98a', wallShade: '#cb7d5d', wallLight: '#ffd0ba', trim: '#543528', balcony: '#734733', roofFlat: '#bfa28e', roofTile: '#bf3a26', roofTileDark: '#781d12', hasBalcony: true, floors: 3, shopIdx: 6 },
  { archStyle: 'historic', wall: '#d9d48f', wallShade: '#b3ab5f', wallLight: '#f0ecbd', trim: '#4f2f1e', balcony: '#784c30', roofFlat: '#bda57f', roofTile: '#c94322', roofTileDark: '#7d240f', hasBalcony: true, floors: 3, shopIdx: 24 },

  // 8..11 — ÇANKAYA (Modern sunlit apartments, villas, sleek cafés + High-Rise Modern Residences!)
  { archStyle: 'modern', wall: '#f5f2ea', wallShade: '#d6d0c3', wallLight: '#ffffff', trim: '#364d42', balcony: '#8ea89c', roofFlat: '#d4cfc5', roofTile: '#b85a3a', roofTileDark: '#753520', hasBalcony: true, floors: 4, shopIdx: 8 },
  { archStyle: 'modern', wall: '#aee3c4', wallShade: '#78bf98', wallLight: '#d5f6e2', trim: '#2f5241', balcony: '#759c89', roofFlat: '#b7ccc0', roofTile: '#b5563b', roofTileDark: '#733220', hasBalcony: true, floors: 4, shopIdx: 9 },
  { archStyle: 'modern', wall: '#f7d9c9', wallShade: '#dba993', wallLight: '#ffeee5', trim: '#3c4a5c', balcony: '#8d9fb3', roofFlat: '#c7c0b4', roofTile: '#a8533b', roofTileDark: '#6b3020', hasBalcony: true, floors: 3, shopIdx: 10 },
  { archStyle: 'residence_tower', wall: '#c4d8f4', wallShade: '#8eaedb', wallLight: '#e6f0fd', trim: '#203847', balcony: '#567a91', roofFlat: '#b8cad6', roofTile: '#526e82', roofTileDark: '#304454', hasBalcony: true, floors: 5, shopIdx: 25 },

  // 12..15 — DİKMEN (Colorful neighborhood residential buildings, hillside complexes, bakeries & corner bakkal)
  { archStyle: 'residential', wall: '#fba672', wallShade: '#db7841', wallLight: '#ffd0b0', trim: '#7d3f25', balcony: '#bd754a', roofFlat: '#cfa48c', roofTile: '#d95029', roofTileDark: '#8a2a10', hasBalcony: true, floors: 4, shopIdx: 12 },
  { archStyle: 'residential', wall: '#9ccdf5', wallShade: '#66a2d8', wallLight: '#cfe8ff', trim: '#2d5378', balcony: '#6f96ba', roofFlat: '#a8bfd4', roofTile: '#cc4b2d', roofTileDark: '#822814', hasBalcony: true, floors: 4, shopIdx: 13 },
  { archStyle: 'residential', wall: '#fdd65c', wallShade: '#dfae2e', wallLight: '#ffec9f', trim: '#7a521f', balcony: '#bf9540', roofFlat: '#d1ba82', roofTile: '#d44d2a', roofTileDark: '#872912', hasBalcony: true, floors: 3, shopIdx: 14 },
  { archStyle: 'residential', wall: '#f6b1bd', wallShade: '#d58292', wallLight: '#ffd9df', trim: '#6e3438', balcony: '#a86b70', roofFlat: '#c9a9a5', roofTile: '#cf482b', roofTileDark: '#822714', hasBalcony: true, floors: 4, shopIdx: 26 },

  // 16..19 — OSTİM (Industrial workshops, corrugated steel warehouses, auto repair halls & logistics plazas)
  { archStyle: 'industrial', wall: '#a9c6dd', wallShade: '#7a9dba', wallLight: '#cde1f0', trim: '#334155', balcony: '#64748b', roofFlat: '#8f99a6', roofTile: '#5c6b7a', roofTileDark: '#394452', hasBalcony: false, floors: 2, shopIdx: 16 },
  { archStyle: 'industrial', wall: '#7fb0dd', wallShade: '#5586b5', wallLight: '#b1d2ef', trim: '#1e3a5f', balcony: '#4e6985', roofFlat: '#7c8f9e', roofTile: '#4a5d70', roofTileDark: '#2c3a47', hasBalcony: false, floors: 2, shopIdx: 17 },
  { archStyle: 'industrial', wall: '#eeb777', wallShade: '#c98d4b', wallLight: '#ffd9a8', trim: '#4b3f35', balcony: '#786655', roofFlat: '#9c9286', roofTile: '#6e5c4f', roofTileDark: '#45382f', hasBalcony: false, floors: 2, shopIdx: 18 },
  { archStyle: 'industrial', wall: '#a8d3cd', wallShade: '#76aaa3', wallLight: '#cfece8', trim: '#1f2937', balcony: '#475569', roofFlat: '#8a98a8', roofTile: '#475569', roofTileDark: '#293545', hasBalcony: false, floors: 3, shopIdx: 27 },

  // 20..23 — ESENBOĞA (Airport hotels, modern glass-and-travertine halls, aviation plaza)
  { archStyle: 'airport', wall: '#e8eff5', wallShade: '#bfd0df', wallLight: '#f8fbff', trim: '#1c3e66', balcony: '#6d8fb0', roofFlat: '#c4d2de', roofTile: '#3e6285', roofTileDark: '#243e57', hasBalcony: true, floors: 4, shopIdx: 20 },
  { archStyle: 'airport', wall: '#fbe1ad', wallShade: '#dcb978', wallLight: '#fff3d6', trim: '#294866', balcony: '#8b9fb5', roofFlat: '#cfc7b8', roofTile: '#4e6d8a', roofTileDark: '#2f465c', hasBalcony: true, floors: 3, shopIdx: 21 },
  { archStyle: 'airport', wall: '#d5e2eb', wallShade: '#a8bdcc', wallLight: '#edf5fa', trim: '#223447', balcony: '#6b8299', roofFlat: '#b4c3cf', roofTile: '#415d75', roofTileDark: '#283c4d', hasBalcony: false, floors: 4, shopIdx: 22 },
  { archStyle: 'office_tower', wall: '#b8d3ea', wallShade: '#80a6c7', wallLight: '#e3f1fc', trim: '#172554', balcony: '#567ea3', roofFlat: '#99b5cc', roofTile: '#395a7a', roofTileDark: '#21384f', hasBalcony: false, floors: 5, shopIdx: 28 },
];

function createBuildingFacadePair(p: FacadePalette, seed: number): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeComicCanvas(W, H);
  const [ec, ectx] = makeComicCanvas(W, H);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Smooth cel-shaded illustrated plaster wall gradient + ink frame
  const wallGrad = ctx.createLinearGradient(0, 0, W, 0);
  wallGrad.addColorStop(0, p.wallLight);
  wallGrad.addColorStop(0.72, p.wall);
  wallGrad.addColorStop(1, p.wallShade);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  // District-specific wall architectural texture overlay!
  if (p.archStyle === 'industrial') {
    // Corrugated steel vertical ribs + industrial hazard stripe at base!
    ctx.strokeStyle = 'rgba(22, 28, 38, 0.22)';
    ctx.lineWidth = 2;
    for (let rx = 10; rx < W; rx += 12) {
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, H - 64);
      ctx.stroke();
    }
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, H - 68, W, 8);
    ctx.fillStyle = INK;
    for (let hx = 0; hx < W; hx += 20) {
      ctx.fillRect(hx, H - 68, 10, 8);
    }
  } else if (p.archStyle === 'historic') {
    // Traditional Ulus / Hamamönü stone basement course + dark Ottoman timber framing ("bağdadi")!
    ctx.fillStyle = '#a8967c';
    ctx.fillRect(0, H - 68, W, 68);
    ctx.strokeStyle = '#5c3a21';
    ctx.lineWidth = 5;
    for (let fy = 46; fy < H - 68; fy += 54) {
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.lineTo(W, fy);
      ctx.stroke();
    }
    for (const fx of [14, W / 2, W - 14]) {
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.lineTo(fx, H - 68);
      ctx.stroke();
    }
    // Diagonal timber corner braces
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, 100);
    ctx.lineTo(44, 46);
    ctx.moveTo(W - 14, 100);
    ctx.lineTo(W - 44, 46);
    ctx.stroke();
  } else if (p.archStyle === 'office_tower') {
    // Modern Kızılay / Ankara high-rise glass curtain-wall office tower with crisp diagonal sky glare!
    ctx.fillStyle = 'rgba(26, 60, 102, 0.24)';
    ctx.fillRect(8, 8, W - 16, H - 72);
    ctx.fillStyle = 'rgba(225, 244, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(14, 14);
    ctx.lineTo(126, 14);
    ctx.lineTo(54, H - 70);
    ctx.lineTo(14, H - 70);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.trim;
    ctx.lineWidth = 3;
    for (let y = 12; y < H - 64; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    for (let x = 24; x < W - 12; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H - 64);
      ctx.stroke();
    }
  } else if (p.archStyle === 'residence_tower') {
    // Modern Çankaya high-rise residence with wide horizontal glass-railed terraces & stone piers!
    for (let y = 14; y < H - 68; y += 38) {
      ctx.fillStyle = 'rgba(32, 62, 82, 0.16)';
      ctx.fillRect(14, y, W - 28, 22);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fillRect(12, y + 18, W - 24, 9);
      ctx.strokeStyle = p.trim;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(12, y + 18, W - 24, 9);
    }
    ctx.fillStyle = p.wallLight;
    ctx.fillRect(0, 0, 12, H - 64);
    ctx.fillRect(W - 12, 0, 12, H - 64);
  } else if (p.archStyle === 'commercial' || p.archStyle === 'airport') {
    // Sleek Kızılay commercial / Esenboğa glass curtain-wall mullions!
    ctx.fillStyle = 'rgba(30, 58, 92, 0.14)';
    for (let y = 14; y < H - 70; y += 44) {
      ctx.fillRect(10, y, W - 20, 32);
    }
    ctx.strokeStyle = p.wallShade;
    ctx.lineWidth = 2.5;
    for (let y = 46; y < H - 60; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else {
    // Subtle hand-drawn architectural horizontal floor trim lines & stone corner quoins
    ctx.strokeStyle = p.wallShade;
    ctx.lineWidth = 2.5;
    for (let y = 38; y < H - 60; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,252,240,0.22)';
      ctx.fillRect(0, y + 1.5, W, 2);
    }
    ctx.fillStyle = 'rgba(255, 250, 236, 0.25)';
    for (let qy = 10; qy < H - 66; qy += 22) {
      ctx.fillRect(4, qy, 8, 12);
      ctx.fillRect(W - 12, qy, 8, 12);
    }
  }

  // Ground floor illustrated Ankara shopfront (or wide OSTİM rolling garage shutter!)
  const shopH = 60;
  const shopY = H - shopH;
  ctx.fillStyle = p.trim;
  ctx.fillRect(0, shopY, W, shopH);
  ctx.fillStyle = 'rgba(255,248,232,0.14)';
  ctx.fillRect(6, shopY + 2, 10, shopH - 2);
  ctx.fillRect(W - 16, shopY + 2, 10, shopH - 2);
  ctx.fillRect(W / 2 - 5, shopY + 42, 10, shopH - 42);
  ctx.fillStyle = INK;
  ctx.fillRect(0, shopY - 2, W, 4);

  const sign = SHOP_SIGNS[p.shopIdx % SHOP_SIGNS.length];
  if (p.archStyle === 'industrial') {
    // Wide OSTİM rolling steel garage doors ("sanayi kepengi") + industrial sign
    roundRect(ctx, 18, shopY + 5, W - 36, 18, 3);
    ctx.fillStyle = sign.bg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = sign.fg;
    ctx.font = 'italic 800 12.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign.text, W / 2, shopY + 14.5, W - 44);
    for (const gx of [22, 144]) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(gx, shopY + 26, 90, 32);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(gx, shopY + 26, 90, 32);
      for (let sy = shopY + 32; sy < shopY + 56; sy += 6) {
        ctx.beginPath();
        ctx.moveTo(gx, sy);
        ctx.lineTo(gx + 90, sy);
        ctx.stroke();
      }
    }
  } else {
    // Striped vintage Ankara cloth shop awning with scalloped bottom edge
    const stripeW = 16;
    for (let sx = 8; sx < W - 8; sx += stripeW) {
      ctx.fillStyle = (sx / stripeW) % 2 === 0 ? sign.awning : '#fff7e6';
      ctx.fillRect(sx, shopY + 4, stripeW, 13);
      ctx.fillStyle = 'rgba(22, 24, 34, 0.22)';
      ctx.fillRect(sx, shopY + 14, stripeW, 3);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(8, shopY + 4, W - 16, 13);

    // Crisp shop sign board with subtle warm top gleam
    roundRect(ctx, 18, shopY + 21, W - 36, 20, 4);
    ctx.fillStyle = sign.bg;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(20, shopY + 22, W - 40, 5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = sign.fg;
    ctx.font = 'italic 800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign.text, W / 2, shopY + 31.5, W - 46);

    // Warm illuminated storefront display windows + display silhouettes
    for (const wx of [20, 146]) {
      roundRect(ctx, wx, shopY + 44, 90, 14, 2);
      const sg = ctx.createLinearGradient(wx, shopY + 44, wx, shopY + 58);
      sg.addColorStop(0, '#fff2b8');
      sg.addColorStop(1, '#f2bd5c');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.fillStyle = 'rgba(92, 54, 28, 0.26)';
      ctx.fillRect(wx + 8, shopY + 51, 16, 6);
      ctx.fillRect(wx + 32, shopY + 49, 22, 8);
      ctx.fillRect(wx + 62, shopY + 51, 18, 6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ectx.fillStyle = '#ffd573';
      ectx.fillRect(wx + 2, shopY + 46, 86, 10);
    }
  }

  // Upper apartment floors with illustrated framed windows, reflections, curtains & balconies!
  const cols = 3;
  const rows = Math.min(4, p.floors);
  const availH = shopY - 18;
  const rowStep = availH / rows;
  const colStep = (W - 24) / cols;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = 18 + col * colStep;
      const wy = 14 + r * rowStep;
      const ww = colStep - 14;
      const wh = Math.min(34, rowStep - 14);
      const isLit = ((r * 7 + col * 5 + seed * 3) % 5) !== 0;

      // Cast shadow & travertine window sill
      ctx.fillStyle = 'rgba(22, 24, 34, 0.16)';
      ctx.fillRect(wx + 2, wy + 2, ww + 1, wh + 2);
      ctx.fillStyle = p.wallLight;
      ctx.fillRect(wx - 3, wy + wh, ww + 6, 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx - 3, wy + wh, ww + 6, 4);

      // Window frame & glass
      roundRect(ctx, wx, wy, ww, wh, 3);
      if (isLit) {
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, '#fff5ba');
        g.addColorStop(1, '#edba55');
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        g.addColorStop(0, '#5f89b0');
        g.addColorStop(1, '#24384f');
        ctx.fillStyle = g;
      }
      ctx.fill();

      // Vintage Ankara apartment curtain drapes
      ctx.fillStyle = isLit ? 'rgba(255, 255, 255, 0.34)' : 'rgba(220, 232, 245, 0.18)';
      ctx.beginPath();
      ctx.moveTo(wx + 2, wy + 2);
      ctx.lineTo(wx + ww * 0.32, wy + 2);
      ctx.quadraticCurveTo(wx + ww * 0.18, wy + wh * 0.45, wx + 2, wy + wh * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(wx + ww - 2, wy + 2);
      ctx.lineTo(wx + ww * 0.68, wy + 2);
      ctx.quadraticCurveTo(wx + ww * 0.82, wy + wh * 0.45, wx + ww - 2, wy + wh * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Diagonal glass shine
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + 5, wy + wh - 6);
      ctx.lineTo(wx + 14, wy + 5);
      ctx.stroke();

      // Window cross mullions
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.55);
      ctx.lineTo(wx + ww, wy + wh * 0.55);
      ctx.stroke();

      if (isLit) {
        ectx.fillStyle = '#ffd670';
        ectx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      }

      // Illustrated Turkish apartment balcony rail + potted geraniums ("saksı sardunya")
      if (p.hasBalcony && col === 1) {
        const by = wy + wh - 9;
        ctx.fillStyle = 'rgba(22, 24, 34, 0.22)';
        ctx.fillRect(wx - 4, by + 11, ww + 8, 4);
        roundRect(ctx, wx - 5, by, ww + 10, 12, 2);
        ctx.fillStyle = p.balcony;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        for (let bx = wx; bx < wx + ww + 4; bx += 7) {
          ctx.beginPath();
          ctx.moveTo(bx, by + 2);
          ctx.lineTo(bx, by + 10);
          ctx.stroke();
        }
        if ((r + seed) % 2 === 0) {
          ctx.fillStyle = '#b5452b';
          ctx.fillRect(wx + ww * 0.34, by - 4, 14, 5);
          ctx.fillStyle = '#3b8c42';
          ctx.beginPath();
          ctx.arc(wx + ww * 0.34 + 7, by - 5, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e84848';
          ctx.beginPath();
          ctx.arc(wx + ww * 0.34 + 5, by - 6, 2.2, 0, Math.PI * 2);
          ctx.arc(wx + ww * 0.34 + 9.5, by - 5.5, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Thick comic ink corner framing
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  return { map: finalizeComicTexture(c), emissive: finalizeComicTexture(ec) };
}

function createFlatRoofTexture(p: FacadePalette, seed: number): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);

  // Clean, readable classic 2.5D Ankara apartment parapet rooftop (warm stone slab, bold parapet frame, brick chimney)
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, p.wallLight);
  grad.addColorStop(1, p.roofFlat);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Wide travertine parapet cornice border with crisp comic ink edge
  ctx.fillStyle = p.wall;
  ctx.fillRect(0, 0, S, 18);
  ctx.fillRect(0, S - 18, S, 18);
  ctx.fillRect(0, 0, 18, S);
  ctx.fillRect(S - 18, 0, 18, S);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, S - 7, S - 7);
  ctx.strokeStyle = p.wallShade;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, S - 36, S - 36);

  // Subtle warm inner roof slab shadow along top/left parapet
  ctx.fillStyle = 'rgba(42, 34, 26, 0.14)';
  ctx.fillRect(20, 20, S - 40, 10);
  ctx.fillRect(20, 20, 10, S - 40);

  // Classic Ankara apartment stairwell roof access box ("çatı çıkışı")
  ctx.fillStyle = 'rgba(20, 24, 34, 0.18)';
  roundRect(ctx, 154, 154, 62, 62, 4);
  ctx.fill();
  roundRect(ctx, 148, 146, 62, 62, 4);
  ctx.fillStyle = p.wallLight;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Warm brick chimney
  roundRect(ctx, 42, 42, 34, 34, 3);
  ctx.fillStyle = p.roofTile;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#332924';
  ctx.fillRect(52, 52, 14, 14);

  if (seed % 2 === 0) {
    // Classic Turkish apartment rooftop solar water-heater tank + collector panel
    roundRect(ctx, 36, 162, 62, 42, 4);
    ctx.fillStyle = '#33597a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(215, 238, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(48, 164);
    ctx.lineTo(48, 202);
    ctx.moveTo(67, 164);
    ctx.lineTo(67, 202);
    ctx.moveTo(86, 164);
    ctx.lineTo(86, 202);
    ctx.stroke();
    roundRect(ctx, 40, 152, 54, 12, 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    // Classic Ankara rooftop satellite dish
    ctx.fillStyle = 'rgba(20, 24, 34, 0.2)';
    ctx.beginPath();
    ctx.arc(70, 184, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eceff5';
    ctx.beginPath();
    ctx.arc(66, 180, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#9aa8ba';
    ctx.beginPath();
    ctx.arc(62, 176, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeComicTexture(c);
}

function createPitchedRoofTexture(p: FacadePalette): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);

  // Warm sunlit Anatolian terracotta tile ("kiremit") gradient (bright ridge top -> shaded eaves bottom)
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, p.roofTile);
  grad.addColorStop(0.75, p.roofTile);
  grad.addColorStop(1, p.roofTileDark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Overlapping hand-illustrated Anatolian terracotta barrel-tile ("alaturka kiremit") courses with warm highlights
  const rowH = 32;
  const colW = 32;
  for (let row = 0; row < S / rowH; row++) {
    const y = row * rowH;
    const xOff = row % 2 === 0 ? 0 : colW * 0.5;
    for (let x = -colW; x < S + colW; x += colW) {
      const tx = x + xOff;
      // Subtle warm/terracotta tonal shift per tile for lively illustrated cartoon roof feel
      const shadeMod = Math.abs(row * 5 + Math.round(x / colW) * 3) % 3;
      ctx.fillStyle =
        shadeMod === 0
          ? 'rgba(255, 214, 158, 0.14)'
          : shadeMod === 1
          ? 'rgba(42, 16, 10, 0.10)'
          : 'rgba(255, 240, 210, 0.06)';
      ctx.fillRect(tx + 2, y + 3, colW - 4, rowH - 6);

      // Rounded scalloped tile rib highlight along left ridge of each barrel tile
      ctx.fillStyle = 'rgba(255, 232, 194, 0.24)';
      ctx.fillRect(tx + 4, y + 3, 5, rowH - 7);

      // Tile vertical ink seam
      ctx.strokeStyle = 'rgba(22, 24, 34, 0.52)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y + rowH);
      ctx.stroke();
    }
    // Crisp horizontal overlap shadow + sunlit top edge per course
    ctx.fillStyle = 'rgba(22, 24, 34, 0.24)';
    ctx.fillRect(0, y + rowH - 4, S, 4);
    ctx.strokeStyle = 'rgba(22, 24, 34, 0.62)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }

  // Sunlit ridge-crest trim at top + dark eaves overhang shadow at bottom
  ctx.fillStyle = 'rgba(255, 232, 186, 0.32)';
  ctx.fillRect(0, 0, S, 10);
  ctx.fillStyle = 'rgba(22, 24, 34, 0.28)';
  ctx.fillRect(0, S - 14, S, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, S - 6, S - 6);

  return finalizeComicTexture(c);
}

// Deterministic PRNG for seamless illustrated comic textures
function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Clean, borderless, seamless comic-book asphalt texture (outer curb ink outlines are drawn in a lower pass so intersections & parallel boulevards merge with ZERO black seams!)
function createComicAsphaltTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  const rand = makeSeededRng(202606);

  ctx.fillStyle = '#4d566b';
  ctx.fillRect(0, 0, S, S);

  // Subtle vertical tire-track sheen bands + soft center crown highlight (blends seamlessly into intersections)
  ctx.fillStyle = 'rgba(255, 250, 240, 0.04)';
  ctx.fillRect(S * 0.44, 0, S * 0.12, S);
  ctx.fillStyle = 'rgba(18, 22, 32, 0.11)';
  ctx.fillRect(S * 0.21, 0, S * 0.14, S);
  ctx.fillRect(S * 0.65, 0, S * 0.14, S);

  // Fine illustrated asphalt aggregate speckles
  for (let i = 0; i < 680; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 0.6 + rand() * 1.3;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(255, 252, 242, 0.06)' : 'rgba(14, 17, 26, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeComicTexture(c, true);
}

// Matching borderless, uniform asphalt texture for intersection hubs (zero circles, zero blotches, 100% seamless with road ribbons!)
function createComicIntersectionTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  const rand = makeSeededRng(60606);

  ctx.fillStyle = '#4d566b';
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 680; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 0.6 + rand() * 1.3;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(255, 252, 242, 0.06)' : 'rgba(14, 17, 26, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeComicTexture(c, true);
}

// Seamless warm illustrated Ankara travertine sidewalk flagstones (NO black outer box border!)
function createComicSidewalkTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  const rand = makeSeededRng(90606);

  ctx.fillStyle = '#d8ceba';
  ctx.fillRect(0, 0, S, S);

  const rows = 4;
  const cols = 4;
  const rowH = S / rows;
  const colW = S / cols;

  // Staggered warm stone tiles with subtle comic tonal variation
  const stoneTones = ['#ddd4c2', '#d4c9b4', '#dfd7c6', '#cfc4ae', '#d9cfbc'];
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const tx = col * colW + offset;
      const ty = r * rowH;
      const tone = stoneTones[Math.abs(r * 7 + col * 3 + 11) % stoneTones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(tx + 1.5, ty + 1.5, colW - 3, rowH - 3);
      // Soft top-left sunlit bevel highlight
      ctx.fillStyle = 'rgba(255, 253, 245, 0.28)';
      ctx.fillRect(tx + 2, ty + 2, colW - 4, 3);
    }
  }

  // Soft mortar seams (subtle warm gray-brown, never harsh black grid!)
  ctx.strokeStyle = 'rgba(84, 76, 64, 0.34)';
  ctx.lineWidth = 2;
  for (let r = 0; r <= rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let col = 0; col <= cols; col++) {
      const x = (col * colW + offset) % S;
      ctx.beginPath();
      ctx.moveTo(x, r * rowH);
      ctx.lineTo(x, (r + 1) * rowH);
      ctx.stroke();
    }
  }

  // Subtle stone speckles
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(65,58,48,0.09)';
    ctx.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }

  return finalizeComicTexture(c, true);
}

// Seamless organic illustrated comic meadow/park lawn (ZERO grid, ZERO outer border!)
function createParkTile(withPond: boolean): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  const rand = makeSeededRng(withPond ? 4401 : 4402);

  // Rich sunlit comic park green base
  ctx.fillStyle = '#62bb45';
  ctx.fillRect(0, 0, S, S);

  // Seamless dappled sunlight & soft foliage washes (wrapped across all 9 toroidal neighbors)
  for (let i = 0; i < 18; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = 22 + rand() * 38;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 204, 92, 0.24)' : i % 3 === 1 ? 'rgba(66, 133, 52, 0.22)' : 'rgba(155, 214, 102, 0.16)';
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Illustrated comic grass blade tufts
  ctx.lineCap = 'round';
  for (let i = 0; i < 72; i++) {
    const x = 8 + rand() * (S - 16);
    const y = 8 + rand() * (S - 16);
    ctx.strokeStyle = rand() > 0.45 ? '#3d7d34' : '#85cc62';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x - 3, y - 3);
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x + 2, y - 4);
    ctx.stroke();
  }

  // Delicate meadow clover / wildflower dots
  for (let i = 0; i < 20; i++) {
    const x = 10 + rand() * (S - 20);
    const y = 10 + rand() * (S - 20);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 178, 0.72)' : 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  if (withPond) {
    ctx.fillStyle = '#3aa6db';
    ctx.beginPath();
    ctx.ellipse(S / 2, S / 2, 54, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#a8e4ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(S / 2 - 12, S / 2 - 6, 18, 0.3, 1.8);
    ctx.stroke();
  }

  return finalizeComicTexture(c, true);
}

// Soft seamless stone/plaza tile (NO harsh grid or black box frame)
function createSimpleTile(bg: string, accent: string): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  for (let i = 64; i < S; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeComicTexture(c, true);
}

function createAnitkabirWall(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#f2e0ba');
  grad.addColorStop(1, '#d6bc8d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Monumental golden-travertine vertical colonnade bays
  for (let x = 18; x < S - 18; x += 28) {
    ctx.fillStyle = '#9c835d';
    ctx.fillRect(x, 28, 12, S - 44);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, 28, 12, S - 44);
  }
  ctx.fillStyle = '#e8d4ad';
  ctx.fillRect(0, 0, S, 30);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, S - 4, S - 4);
  return finalizeComicTexture(c);
}

function createAtakuleWall(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(0, 0, S, S);
  for (let y = 24; y < S - 20; y += 44) {
    ctx.fillStyle = '#3875a8';
    ctx.fillRect(14, y, S - 28, 24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(14, y, S - 28, 24);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, S - 4, S - 4);
  return finalizeComicTexture(c);
}

function createKocatepeWall(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  ctx.fillStyle = '#f2ece0';
  ctx.fillRect(0, 0, S, S);
  // Classical arched mosque windows
  for (let r = 0; r < 2; r++) {
    for (let x = 36; x < S - 20; x += 48) {
      const y = 44 + r * 102;
      ctx.fillStyle = '#3a5875';
      ctx.beginPath();
      ctx.arc(x, y, 13, Math.PI, 0);
      ctx.lineTo(x + 13, y + 44);
      ctx.lineTo(x - 13, y + 44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, S - 4, S - 4);
  return finalizeComicTexture(c);
}

function createBadgeTexture(label: string, bg: string, fg: string, w = 256, h = 96): THREE.CanvasTexture {
  const [c, ctx] = makeComicCanvas(w, h);
  roundRect(ctx, 6, 6, w - 12, h - 12, 16);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = `${Math.round(h * 0.44)}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2 + 2, w - 34);
  return finalizeComicTexture(c);
}

function createDistrictSignTexture(label: string): THREE.CanvasTexture {
  const W = 280;
  const H = 104;
  const [c, ctx] = makeComicCanvas(W, H);

  roundRect(ctx, 5, 5, W - 10, H - 10, 12);
  ctx.fillStyle = '#1554a6';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();

  roundRect(ctx, 13, 13, W - 26, H - 26, 8);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Golden "06" Ankara plate pill on left
  roundRect(ctx, 22, 24, 52, 56, 6);
  ctx.fillStyle = '#f4b41a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '28px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('06', 48, 53);

  ctx.fillStyle = '#ffffff';
  ctx.font = '24px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label.toLocaleUpperCase('tr-TR'), 86, 53, W - 108);

  return finalizeComicTexture(c);
}

function createRadarSignTexture(): THREE.CanvasTexture {
  const S = 160;
  const [c, ctx] = makeComicCanvas(S, S);
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 68, 0, Math.PI * 2);
  ctx.fillStyle = '#d92929';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 50, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.fillStyle = INK;
  ctx.font = '32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EDS', S / 2, S / 2 - 12);
  ctx.font = '22px "Barlow Condensed", sans-serif';
  ctx.fillText('RADAR', S / 2, S / 2 + 20);
  return finalizeComicTexture(c);
}

function createTurkishFlagTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 168;
  const [c, ctx] = makeComicCanvas(W, H);
  ctx.fillStyle = '#e30a17';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(92, H / 2, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(104, H / 2, 33, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 5-point star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 19 : 7.5;
    const a = (i * Math.PI) / 5 - Math.PI / 2 + 0.3;
    const x = 148 + Math.cos(a) * r;
    const y = H / 2 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return finalizeComicTexture(c);
}

function createTaxiSideCheckerTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 32;
  const [c, ctx] = makeComicCanvas(W, H);
  ctx.fillStyle = '#fff9e6';
  ctx.fillRect(0, 0, W, H);
  const sq = 16;
  ctx.fillStyle = INK;
  for (let x = 0; x < W; x += sq) {
    const col = Math.floor(x / sq);
    ctx.fillRect(x, col % 2 === 0 ? 0 : sq, sq, sq);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  return finalizeComicTexture(c);
}

function createCarTopTexture(bodyColor: string, accentColor: string, isTaxi: boolean): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeComicCanvas(W, H);

  if (isTaxi) {
    // Vibrant stylized yellow taxi paint with warm sunlit center & rich amber edges
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#e39a00');
    g.addColorStop(0.18, bodyColor);
    g.addColorStop(0.5, '#ffdf4d');
    g.addColorStop(0.82, bodyColor);
    g.addColorStop(1, '#e39a00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Subtle sculpted hood & trunk contour creases
    ctx.strokeStyle = 'rgba(138, 82, 0, 0.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(58, 22);
    ctx.lineTo(70, 234);
    ctx.moveTo(W - 58, 22);
    ctx.lineTo(W - 70, 234);
    ctx.stroke();

    // Glossy comic specular reflection streak along left hood/trunk
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    roundRect(ctx, 34, 18, 42, 220, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRect(ctx, 88, 24, 16, 208, 8);
    ctx.fill();

    // Crisp side checkered shoulder trim
    const sq = 12;
    for (let y = 26; y < H - 26; y += sq * 2) {
      ctx.fillStyle = INK;
      ctx.fillRect(10, y, sq, sq);
      ctx.fillRect(W - 10 - sq, y, sq, sq);
      ctx.fillStyle = '#fff9e6';
      ctx.fillRect(10, y + sq, sq, sq);
      ctx.fillRect(W - 10 - sq, y + sq, sq, sq);
    }

    // Crisp outer ink outline frame
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.strokeRect(3.5, 3.5, W - 7, H - 7);
    return finalizeComicTexture(c);
  }

  // Smooth cel-shaded car body paint for non-taxi vehicles
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, bodyColor);
  g.addColorStop(0.35, bodyColor);
  g.addColorStop(1, bodyColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Illustrated metallic hood reflection streak
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, 28, 18, 56, 220, 16);
  ctx.fill();

  // Hood crease lines & windshield outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  if (accentColor) {
    ctx.fillStyle = accentColor;
    ctx.fillRect(W / 2 - 14, 16, 28, 224);
  }

  return finalizeComicTexture(c);
}

// Seamless warm illustrated Ankara urban courtyard / architectural block ground (NOT flat gray, NOT empty grass!)
function createUrbanGroundTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);
  const rand = makeSeededRng(1062026);

  ctx.fillStyle = '#cfc4ae';
  ctx.fillRect(0, 0, S, S);

  // Subtle architectural stone courtyard pavers & warm Anatolian ochre variation
  const tile = 64;
  const tones = ['#d4cab5', '#cabfa8', '#d8ceba', '#c4b8a0'];
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = tones[(r * 3 + col * 5) % tones.length];
      ctx.fillRect(col * tile + 2, r * tile + 2, tile - 4, tile - 4);
      ctx.fillStyle = 'rgba(255, 250, 238, 0.22)';
      ctx.fillRect(col * tile + 3, r * tile + 3, tile - 6, 4);
    }
  }

  ctx.strokeStyle = 'rgba(92, 82, 68, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= S; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }

  // Fine stone aggregate grain
  for (let i = 0; i < 280; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(65,56,44,0.09)';
    ctx.fillRect(rand() * S, rand() * S, 1.8, 1.8);
  }

  return finalizeComicTexture(c, true);
}

// Turkish Police Patrol Vehicle Roof & Hood Texture ("POLİS")
function createPoliceCarTopTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeComicCanvas(W, H);

  // Clean crisp white body with royal Turkish police blue racing stripes & hood emblem
  ctx.fillStyle = '#f5f8fc';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#1652b5';
  ctx.fillRect(14, 14, 42, H - 28);
  ctx.fillRect(W - 56, 14, 42, H - 28);

  // Checkered blue/white Turkish police trim
  for (let y = 26; y < H - 26; y += 24) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(20, y, 12, 12);
    ctx.fillRect(34, y + 12, 12, 12);
    ctx.fillRect(W - 50, y, 12, 12);
    ctx.fillRect(W - 36, y + 12, 12, 12);
  }

  // Bold "POLİS" roof/hood text
  ctx.fillStyle = '#1652b5';
  ctx.font = '700 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POLİS', W / 2, H * 0.52);

  // Subtle hood stripe highlight & comic outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  return finalizeComicTexture(c);
}

function createPassengerFrame(
  color: string,
  hasHat: boolean,
  hatColor: string,
  raised: boolean,
  gender: 'm' | 'f' = 'm',
  hairColor = '#2b1e16',
  isThobe = false
): THREE.CanvasTexture {
  const W = 220;
  const H = 260;
  const [c, ctx] = makeComicCanvas(W, H);

  // Rich soft ground shadow
  ctx.fillStyle = 'rgba(15, 18, 28, 0.4)';
  ctx.beginPath();
  ctx.ellipse(110, 240, 48, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Shoes / sandals
  ctx.fillStyle = isThobe ? '#6b4426' : '#1e2433';
  roundRect(ctx, 73, 224, 30, 14, 6);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 117, 224, 30, 14, 6);
  ctx.fill();
  ctx.stroke();

  if (isThobe) {
    // Traditional full-length crisp white thobe robe + travel suitcase
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 64, 98, 92, 132, 20);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    roundRect(ctx, 122, 104, 30, 122, 10);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    roundRect(ctx, 64, 98, 92, 132, 20);
    ctx.stroke();
    // Subtle thobe front placket line
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(110, 102);
    ctx.lineTo(110, 154);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    // Left arm + travel suitcase
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 44, 108, 24, 58, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9a47b';
    ctx.beginPath();
    ctx.arc(56, 170, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b4f6e';
    roundRect(ctx, 32, 174, 36, 44, 6);
    ctx.fill();
    ctx.stroke();
  } else {
    // Legs / trousers with cel shading
    ctx.fillStyle = gender === 'f' ? '#2c3d59' : '#243045';
    roundRect(ctx, 78, 168, 26, 60, 8);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, 116, 168, 26, 60, 8);
    ctx.fill();
    ctx.stroke();

    // Back hair layer for female caricatures
    if (gender === 'f' && !hasHat) {
      ctx.fillStyle = hairColor;
      roundRect(ctx, 64, 52, 92, 68, 28);
      ctx.fill();
      ctx.stroke();
    }

    // Left arm holding shopping bag / purse for comic street detail
    ctx.fillStyle = color;
    roundRect(ctx, 44, 108, 24, 58, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2be94';
    ctx.beginPath();
    ctx.arc(56, 170, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Small Ankara shopping tote / briefcase
    ctx.fillStyle = '#e89d2c';
    roundRect(ctx, 36, 174, 34, 34, 6);
    ctx.fill();
    ctx.stroke();

    // Expressive cel-shaded torso coat/jacket with lapel & collar
    roundRect(ctx, 64, 98, 92, 82, 22);
    ctx.fillStyle = color;
    ctx.fill();
    // Sunlit left shoulder highlight
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, 72, 106, 28, 62, 12);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    roundRect(ctx, 64, 98, 92, 82, 22);
    ctx.stroke();

    // Crisp inner white shirt V-neck & lapel lines
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.moveTo(92, 98);
    ctx.lineTo(110, 134);
    ctx.lineTo(128, 98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Animated waving right arm!
  ctx.save();
  ctx.translate(150, 114);
  ctx.rotate(raised ? -1.25 : -0.42);
  roundRect(ctx, 0, -12, 58, 24, 12);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(60, 0, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#f2be94';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Expressive caricature head (slightly oversized comic proportions!)
  ctx.beginPath();
  ctx.ellipse(110, 64, 34, 36, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f2be94';
  ctx.fill();
  ctx.stroke();

  // Warm comic rosy cheeks
  ctx.fillStyle = 'rgba(232, 112, 92, 0.34)';
  ctx.beginPath();
  ctx.ellipse(90, 72, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(130, 72, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes (white sclera + dark comic pupils + arched eyebrows!)
  for (const ex of [97, 123]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 60, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + 1, 60, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 2.5, 58, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(88, 48);
  ctx.quadraticCurveTo(97, 43, 105, 48);
  ctx.moveTo(115, 48);
  ctx.quadraticCurveTo(123, 43, 132, 48);
  ctx.stroke();

  // Caricature nose & big friendly hailing smile!
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(110, 68, 4.5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(110, 77, 12, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hat, traditional white ghutra + black agal, or stylized comic hair crown
  ctx.lineWidth = 5.5;
  if (isThobe) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(110, 56, 39, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(150, 96);
    ctx.lineTo(138, 96);
    ctx.lineTo(138, 56);
    ctx.lineTo(82, 56);
    ctx.lineTo(82, 96);
    ctx.lineTo(70, 96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#181b24';
    roundRect(ctx, 73, 30, 74, 13, 6);
    ctx.fill();
    ctx.stroke();
  } else if (hasHat) {
    ctx.beginPath();
    ctx.ellipse(110, 34, 40, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = hatColor;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(110, 34, 28, Math.PI, 0);
    ctx.fillStyle = hatColor;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(110, 50, 34, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(126, 36, 110, 40);
    ctx.quadraticCurveTo(94, 34, 76, 48);
    ctx.fillStyle = hairColor;
    ctx.fill();
    ctx.stroke();
  }

  return finalizeComicTexture(c);
}

let cachedLibrary: ComicTextureLibrary | null = null;

export function getComicTextureLibrary(): ComicTextureLibrary {
  if (cachedLibrary) return cachedLibrary;

  const buildingSets: BuildingMaterialSet[] = FACADE_PALETTES.map((p, idx) => {
    const pair = createBuildingFacadePair(p, idx);
    // Lightweight MeshLambertMaterial cuts Android mobile GPU fragment cost ~65% while keeping vibrant cartoon colors!
    const wall = new THREE.MeshLambertMaterial({
      map: pair.map,
      emissive: new THREE.Color('#ffcf6e'),
      emissiveMap: pair.emissive,
      emissiveIntensity: 0.25,
    });
    const roof = new THREE.MeshLambertMaterial({
      map: createFlatRoofTexture(p, idx),
    });
    const pitchedRoof = new THREE.MeshLambertMaterial({
      map: createPitchedRoofTexture(p),
    });
    return { wall, roof, pitchedRoof };
  });

  const districtSigns = new Map<string, THREE.CanvasTexture>();
  const driverNameplates = new Map<string, THREE.CanvasTexture>();
  const passengerSprites = new Map<string, [THREE.CanvasTexture, THREE.CanvasTexture]>();
  const carTopTextures = new Map<string, THREE.CanvasTexture>();

  const parkTile = createParkTile(false);
  const pondParkTile = createParkTile(true);
  const roadAsphalt = createComicAsphaltTexture();
  const roadIntersection = createComicIntersectionTexture();
  const sidewalk = createComicSidewalkTexture();
  const urbanGroundTile = createUrbanGroundTexture();
  const policeCarTop = createPoliceCarTopTexture();

  let lastWallGlow = -1;
  let lastRoofSnow = -1;
  cachedLibrary = {
    buildingSets,
    roadAsphalt,
    roadIntersection,
    roadH: roadAsphalt,
    roadV: roadAsphalt,
    intersection: roadIntersection,
    sidewalk,
    urbanGroundTile,
    parkTile,
    pondParkTile,
    playgroundTile: createSimpleTile('#e0cc9b', '#cfb882'),
    cafeTile: createSimpleTile('#d9ccb8', '#c4b49c'),
    gardenTile: parkTile,
    taxiStandTile: createSimpleTile('#3e4554', '#f4b41a'),
    anitkabirPlazaTile: createSimpleTile('#e8d8b5', '#cfb98e'),
    anitkabirWall: createAnitkabirWall(),
    atakuleWall: createAtakuleWall(),
    kocatepeWall: createKocatepeWall(),
    astiSign: createBadgeTexture('AŞTİ', '#13498a', '#ffffff'),
    garSign: createBadgeTexture('ANKARA GARI', '#8f2424', '#fff5d1'),
    radarSign: createRadarSignTexture(),
    turkishFlag: createTurkishFlagTexture(),
    awningRed: createSimpleTile('#d4372c', '#fff4df'),
    awningBlue: createSimpleTile('#1f5da8', '#fff4df'),
    taxiBubble: createBadgeTexture('TAKSİ!', '#ffffff', INK, 220, 86),
    touristBadge: createBadgeTexture('TURİST ★', '#f4b41a', INK, 240, 86),
    vipBadge: createBadgeTexture('VIP ★', '#ffd447', INK, 210, 86),
    carRoofTaxi: createBadgeTexture('TAKSİ', '#ffe24d', INK, 220, 86),
    carRoofTag: createBadgeTexture('TAG', '#16a34a', '#ffffff', 190, 82),
    taxiSideChecker: createTaxiSideCheckerTexture(),
    policeCarTop,
    treeTopLight: parkTile,
    treeTopDark: parkTile,
    egoStopSign: createBadgeTexture('EGO DURAK', '#1554a6', '#ffffff'),
    simitCartTex: createBadgeTexture('SİMİT', '#c92a2a', '#ffd447'),
    districtSigns,
    passengerSprites,
    carTopTextures,
    getDistrictSign(label: string): THREE.CanvasTexture {
      const k = label.toLocaleUpperCase('tr-TR');
      let t = districtSigns.get(k);
      if (!t) {
        t = createDistrictSignTexture(k);
        districtSigns.set(k, t);
      }
      return t;
    },
    getPassengerSpriteFrames(
      color: string,
      hasHat: boolean,
      hatColor: string,
      gender: 'm' | 'f' = 'm',
      hairColor = '#2b1e16',
      isThobe = false
    ): [THREE.CanvasTexture, THREE.CanvasTexture] {
      const k = `${color}|${hasHat}|${hatColor}|${gender}|${hairColor}|${isThobe}`;
      let frames = passengerSprites.get(k);
      if (!frames) {
        frames = [
          createPassengerFrame(color, hasHat, hatColor, false, gender, hairColor, isThobe),
          createPassengerFrame(color, hasHat, hatColor, true, gender, hairColor, isThobe),
        ];
        passengerSprites.set(k, frames);
      }
      return frames;
    },
    getDriverNameplate(label: string): THREE.CanvasTexture {
      let t = driverNameplates.get(label);
      if (!t) {
        t = createBadgeTexture(label, '#ffe052', INK, 180, 68);
        driverNameplates.set(label, t);
      }
      return t;
    },
    getCarTopTexture(bodyColor: string, accentColor: string, isTaxi: boolean): THREE.CanvasTexture {
      const k = `${bodyColor}|${accentColor}|${isTaxi}`;
      let t = carTopTextures.get(k);
      if (!t) {
        t = createCarTopTexture(bodyColor, accentColor, isTaxi);
        carTopTextures.set(k, t);
      }
      return t;
    },
    setNightFactor(nightFactor: number): void {
      const intensity = Math.max(0.08, Math.min(1.15, nightFactor * 1.15));
      if (lastWallGlow === intensity) return;
      lastWallGlow = intensity;
      for (const s of buildingSets) {
        s.wall.emissiveIntensity = intensity;
      }
    },
    setSnowFactor(snowFactor: number): void {
      const clamped = Math.max(0, Math.min(1, snowFactor));
      if (lastRoofSnow === clamped) return;
      lastRoofSnow = clamped;
      const flatR = 1.0;
      const flatG = 1.0;
      const flatB = 1.0;
      // Blend shared rooftop materials smoothly toward crisp winter snow (ZERO extra draw calls!)
      for (const s of buildingSets) {
        s.roof.color.setRGB(flatR, flatG, flatB);
        s.roof.emissive.setRGB(0.84 * clamped, 0.92 * clamped, 1.0 * clamped);
        s.roof.emissiveIntensity = clamped * 0.72;
        s.pitchedRoof.color.setRGB(
          1.0 - clamped * 0.04,
          1.0 + clamped * 0.02,
          1.0 + clamped * 0.06
        );
        s.pitchedRoof.emissive.setRGB(0.86 * clamped, 0.93 * clamped, 1.0 * clamped);
        s.pitchedRoof.emissiveIntensity = clamped * 0.68;
      }
    },
  };

  return cachedLibrary;
}
