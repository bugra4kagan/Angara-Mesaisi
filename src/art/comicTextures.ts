import * as THREE from 'three';

export interface BuildingMaterialSet {
  wall: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  pitchedRoof: THREE.MeshStandardMaterial;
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
    hairColor?: string
  ) => [THREE.CanvasTexture, THREE.CanvasTexture];
  getCarTopTexture: (bodyColor: string, accentColor: string, isTaxi: boolean) => THREE.CanvasTexture;
  setNightFactor: (nightFactor: number) => void;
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
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const SHOP_SIGNS = [
  { text: 'ASPAVA', bg: '#c92e2e', fg: '#fff6d4' },
  { text: 'BÜFE', bg: '#1e5cb3', fg: '#ffffff' },
  { text: 'FIRIN', bg: '#a85622', fg: '#fff2cc' },
  { text: 'ECZANE', bg: '#d62929', fg: '#ffffff' },
  { text: 'ÇAY EVİ', bg: '#1f7a4a', fg: '#ffe999' },
  { text: 'SİMİT', bg: '#e08914', fg: '#161822' },
  { text: 'KAHVE', bg: '#453024', fg: '#fae0a0' },
  { text: 'DÖNER', bg: '#ba2930', fg: '#ffdb45' },
  { text: 'BERBER', bg: '#235082', fg: '#ffffff' },
  { text: 'MANAV', bg: '#308a44', fg: '#fff9de' },
];

interface FacadePalette {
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

const FACADE_PALETTES: FacadePalette[] = [
  { wall: '#edd9b8', wallShade: '#d1b082', wallLight: '#f8ecd4', trim: '#7f6246', balcony: '#bda380', roofFlat: '#c4b8a3', roofTile: '#cc5637', roofTileDark: '#8c3119', hasBalcony: true, floors: 4, shopIdx: 0 },
  { wall: '#e2d9ca', wallShade: '#c2b6a3', wallLight: '#f2ece1', trim: '#566270', balcony: '#99a4b0', roofFlat: '#b3b9c2', roofTile: '#bf4f37', roofTileDark: '#7d2b1a', hasBalcony: true, floors: 5, shopIdx: 1 },
  { wall: '#e6b891', wallShade: '#c79267', wallLight: '#f5cfa9', trim: '#6b4732', balcony: '#b5835e', roofFlat: '#c9b097', roofTile: '#c2462b', roofTileDark: '#802514', hasBalcony: true, floors: 3, shopIdx: 2 },
  { wall: '#c5d9cf', wallShade: '#9fb8ac', wallLight: '#dbeae2', trim: '#486157', balcony: '#87a195', roofFlat: '#a6b8af', roofTile: '#ad4b37', roofTileDark: '#702b1c', hasBalcony: false, floors: 4, shopIdx: 3 },
  { wall: '#f2ddae', wallShade: '#d4ba83', wallLight: '#fcf0cb', trim: '#7a6039', balcony: '#bfa371', roofFlat: '#c9ba96', roofTile: '#cf5d34', roofTileDark: '#8c3517', hasBalcony: true, floors: 4, shopIdx: 4 },
  { wall: '#dac3b4', wallShade: '#ba9f8e', wallLight: '#edd9cd', trim: '#694b41', balcony: '#a38879', roofFlat: '#bab0a6', roofTile: '#b34634', roofTileDark: '#75281a', hasBalcony: true, floors: 3, shopIdx: 5 },
  { wall: '#c4d1e0', wallShade: '#9fb0c4', wallLight: '#dde7f2', trim: '#3c4f69', balcony: '#8194ab', roofFlat: '#9eaab8', roofTile: '#5a6d82', roofTileDark: '#374657', hasBalcony: false, floors: 5, shopIdx: 6 },
  { wall: '#ebc8b7', wallShade: '#cc9f8d', wallLight: '#f7ddd0', trim: '#754c3d', balcony: '#b58e7e', roofFlat: '#c2aea4', roofTile: '#d1593c', roofTileDark: '#8f351f', hasBalcony: true, floors: 4, shopIdx: 7 },
  { wall: '#dfd6a4', wallShade: '#bfb47c', wallLight: '#f0e9bf', trim: '#69613b', balcony: '#b0a574', roofFlat: '#bdb796', roofTile: '#b84f30', roofTileDark: '#7a2d17', hasBalcony: true, floors: 3, shopIdx: 8 },
  { wall: '#e6e4dd', wallShade: '#c4c2b9', wallLight: '#f5f4ef', trim: '#4c5057', balcony: '#a6a69f', roofFlat: '#b5b5af', roofTile: '#bd4f37', roofTileDark: '#7d2c1a', hasBalcony: false, floors: 4, shopIdx: 9 },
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

  // Subtle hand-drawn architectural horizontal floor trim lines
  ctx.strokeStyle = p.wallShade;
  ctx.lineWidth = 2.5;
  for (let y = 38; y < H - 60; y += 44) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Ground floor illustrated Ankara shopfront!
  const shopH = 58;
  const shopY = H - shopH;
  ctx.fillStyle = p.trim;
  ctx.fillRect(0, shopY, W, shopH);
  ctx.fillStyle = INK;
  ctx.fillRect(0, shopY - 2, W, 4);

  // Striped comic shop awning
  const stripeW = 16;
  for (let sx = 8; sx < W - 8; sx += stripeW) {
    ctx.fillStyle = (sx / stripeW) % 2 === 0 ? '#d63a2f' : '#fff7e6';
    ctx.fillRect(sx, shopY + 4, stripeW, 13);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(8, shopY + 4, W - 16, 13);

  // Crisp shop sign board
  const sign = SHOP_SIGNS[p.shopIdx % SHOP_SIGNS.length];
  roundRect(ctx, 18, shopY + 21, W - 36, 20, 4);
  ctx.fillStyle = sign.bg;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = sign.fg;
  ctx.font = '13px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sign.text, W / 2, shopY + 31.5);

  // Warm illuminated storefront display windows
  for (const wx of [22, 146]) {
    roundRect(ctx, wx, shopY + 44, 88, 12, 2);
    ctx.fillStyle = '#ffe596';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ectx.fillStyle = '#ffcf66';
    ectx.fillRect(wx + 2, shopY + 46, 84, 8);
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

      // Window frame & glass
      roundRect(ctx, wx, wy, ww, wh, 3);
      if (isLit) {
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, '#fff2ad');
        g.addColorStop(1, '#f0be5b');
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        g.addColorStop(0, '#5a80a6');
        g.addColorStop(1, '#26394f');
        ctx.fillStyle = g;
      }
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

      // Illustrated Turkish apartment balcony rail
      if (p.hasBalcony && col === 1) {
        const by = wy + wh - 9;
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

  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, p.wallLight);
  grad.addColorStop(1, p.roofFlat);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Parapet wall border
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  ctx.strokeStyle = p.wallShade;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, S - 24, S - 24);

  // Rooftop details: skylight, AC unit, solar water heater, terrace garden!
  roundRect(ctx, 28, 28, 72, 54, 5);
  ctx.fillStyle = '#5386b3';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 28);
  ctx.lineTo(64, 82);
  ctx.moveTo(28, 55);
  ctx.lineTo(100, 55);
  ctx.stroke();

  // Stairwell penthouse box
  roundRect(ctx, 154, 148, 68, 74, 4);
  ctx.fillStyle = p.wall;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();

  if (seed % 2 === 0) {
    // Stylized rooftop solar heater & satellite dish
    roundRect(ctx, 32, 158, 64, 38, 4);
    ctx.fillStyle = '#253954';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    roundRect(ctx, 36, 142, 56, 13, 6);
    ctx.fillStyle = '#dce4ed';
    ctx.fill();
    ctx.stroke();
  } else {
    // Cozy rooftop planter terrace
    roundRect(ctx, 30, 152, 74, 64, 8);
    ctx.fillStyle = '#5ca346';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  return finalizeComicTexture(c);
}

function createPitchedRoofTexture(p: FacadePalette): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeComicCanvas(S, S);

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, p.roofTile);
  grad.addColorStop(1, p.roofTileDark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Smooth scalloped comic terracotta shingle courses
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  for (let y = 18; y < S; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
    for (let x = (y % 48 === 0 ? 0 : 12); x < S; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 24);
      ctx.stroke();
    }
  }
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

  ctx.fillStyle = '#3f4859';
  ctx.fillRect(0, 0, S, S);

  // Subtle vertical tire-track sheen bands (soft enough to blend seamlessly into intersections)
  ctx.fillStyle = 'rgba(20, 24, 34, 0.08)';
  ctx.fillRect(S * 0.22, 0, S * 0.13, S);
  ctx.fillRect(S * 0.65, 0, S * 0.13, S);

  // Fine illustrated asphalt aggregate speckles
  for (let i = 0; i < 620; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 0.65 + rand() * 1.25;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 242, 0.055)' : 'rgba(14, 17, 26, 0.11)';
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

  ctx.fillStyle = '#3f4859';
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 620; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 0.65 + rand() * 1.25;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 242, 0.055)' : 'rgba(14, 17, 26, 0.11)';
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
  ctx.fillStyle = '#5da649';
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

function createCarTopTexture(bodyColor: string, accentColor: string, isTaxi: boolean): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeComicCanvas(W, H);

  // Smooth cel-shaded car body paint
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

  if (isTaxi) {
    // Classic Turkish checkered taxi motif on hood edge
    for (let x = 22; x < W - 22; x += 26) {
      ctx.fillStyle = INK;
      ctx.fillRect(x, 210, 13, 13);
      ctx.fillRect(x + 13, 223, 13, 13);
    }
  } else if (accentColor) {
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
  hairColor = '#2b1e16'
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

  // Comic sneakers/shoes
  ctx.fillStyle = '#1e2433';
  roundRect(ctx, 73, 224, 30, 14, 6);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 117, 224, 30, 14, 6);
  ctx.fill();
  ctx.stroke();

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

  // Hat or stylized comic hair crown
  ctx.lineWidth = 5.5;
  if (hasHat) {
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
    const wall = new THREE.MeshStandardMaterial({
      map: pair.map,
      emissive: new THREE.Color('#ffcf6e'),
      emissiveMap: pair.emissive,
      emissiveIntensity: 0.25,
      roughness: 0.78,
    });
    const roof = new THREE.MeshStandardMaterial({
      map: createFlatRoofTexture(p, idx),
      roughness: 0.84,
    });
    const pitchedRoof = new THREE.MeshStandardMaterial({
      map: createPitchedRoofTexture(p),
      roughness: 0.82,
    });
    return { wall, roof, pitchedRoof };
  });

  const districtSigns = new Map<string, THREE.CanvasTexture>();
  const passengerSprites = new Map<string, [THREE.CanvasTexture, THREE.CanvasTexture]>();
  const carTopTextures = new Map<string, THREE.CanvasTexture>();

  const parkTile = createParkTile(false);
  const pondParkTile = createParkTile(true);
  const roadAsphalt = createComicAsphaltTexture();
  const roadIntersection = createComicIntersectionTexture();
  const sidewalk = createComicSidewalkTexture();
  const urbanGroundTile = createUrbanGroundTexture();
  const policeCarTop = createPoliceCarTopTexture();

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
    carRoofTaxi: createBadgeTexture('TAKSİ', '#ffe052', INK, 200, 80),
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
      hairColor = '#2b1e16'
    ): [THREE.CanvasTexture, THREE.CanvasTexture] {
      const k = `${color}|${hasHat}|${hatColor}|${gender}|${hairColor}`;
      let frames = passengerSprites.get(k);
      if (!frames) {
        frames = [
          createPassengerFrame(color, hasHat, hatColor, false, gender, hairColor),
          createPassengerFrame(color, hasHat, hatColor, true, gender, hairColor),
        ];
        passengerSprites.set(k, frames);
      }
      return frames;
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
      for (const s of buildingSets) {
        s.wall.emissiveIntensity = intensity;
      }
    },
  };

  return cachedLibrary;
}
