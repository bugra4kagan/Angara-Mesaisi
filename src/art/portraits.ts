import kizilayPremiumImg from '../assets/portraits/premium/kizilay-aksami.webp';
import ulusPremiumImg from '../assets/portraits/premium/ulus-klasigi.webp';
import { CareerMode, PortraitMood, PortraitSpec } from '../types/game';
import driverUstaImg from '../assets/portraits/dialogue/taxi-driver.webp';
import driverGencImg from '../assets/portraits/dialogue/tag-driver.webp';
import driverKasketImg from '../assets/portraits/dialogue/veteran-driver.webp';
import driverAblaImg from '../assets/portraits/dialogue/woman-driver.webp';
import driverGozlukImg from '../assets/portraits/dialogue/glasses-driver.webp';
import driverDayiImg from '../assets/portraits/driver_dayi.jpg';
import driverModernImg from '../assets/portraits/driver_modern.jpg';

export const DRIVER_TAXI_PORTRAIT: PortraitSpec = {
  skin: '#e8b58c',
  hairColor: '#251d18',
  hairStyle: 'wavy',
  shirtColor: '#1e3a5f',
  accentColor: '#94a3b8',
  hat: 'none',
  glasses: 'none',
  facialHair: 'mustache',
  accessory: 'none',
  age: 'adult',
  gender: 'm',
  bgColor: '#f3d8a8',
  noseStyle: 'normal',
  jawStyle: 'normal',
  imageUrl: driverUstaImg,
};

export const DRIVER_TAG_PORTRAIT: PortraitSpec = {
  skin: '#f0c4a0',
  hairColor: '#1f1b18',
  hairStyle: 'short',
  shirtColor: '#334155',
  accentColor: '#f8fafc',
  hat: 'none',
  glasses: 'none',
  facialHair: 'none',
  accessory: 'none',
  age: 'young',
  gender: 'm',
  bgColor: '#2c4257',
  noseStyle: 'normal',
  jawStyle: 'thin',
  imageUrl: driverGencImg,
};

export const POLICE_OFFICER_PORTRAIT: PortraitSpec = {
  skin: '#e5b48e',
  hairColor: '#221c18',
  hairStyle: 'short',
  shirtColor: '#152c52',
  accentColor: '#38bdf8',
  hat: 'cap',
  glasses: 'none',
  facialHair: 'stubble',
  accessory: 'badge',
  age: 'adult',
  gender: 'm',
  bgColor: '#dbeafe',
  noseStyle: 'normal',
  jawStyle: 'square',
};

/**
 * Guarantees the NPC portrait facing the player in a conversation never looks like a clone
 * of the player's currently chosen driver portrait!
 */
export function ensureDistinctNpcPortrait(npc: PortraitSpec, driver: PortraitSpec): PortraitSpec {
  // Never reuse the player's illustrated portrait on an NPC
  const baseNpc = npc.imageUrl && npc.imageUrl === driver.imageUrl ? { ...npc, imageUrl: undefined } : npc;
  const sameHair = baseNpc.hairStyle === driver.hairStyle && baseNpc.hat === driver.hat;
  const sameFace = baseNpc.facialHair === driver.facialHair && baseNpc.glasses === driver.glasses;
  if (!sameHair || !sameFace || baseNpc.gender !== driver.gender) {
    return baseNpc;
  }
  const altBg = baseNpc.bgColor === driver.bgColor ? '#fde8c8' : baseNpc.bgColor;
  const altGlasses = baseNpc.glasses === 'none' ? 'round' : 'none';
  const altHat = baseNpc.hat === 'none' ? 'none' : 'none';
  const altHair = baseNpc.hairStyle === 'short' ? 'curly' : baseNpc.hairStyle === 'curly' ? 'receding' : 'short';
  const altShirt = baseNpc.shirtColor === driver.shirtColor ? '#6b4423' : baseNpc.shirtColor;
  return {
    ...baseNpc,
    hairStyle: altHair,
    hat: altHat,
    glasses: altGlasses,
    shirtColor: altShirt,
    bgColor: altBg,
  };
}

export interface DriverPortraitPreset {
  id: string;
  label: string;
  spec: PortraitSpec;
}

export const DRIVER_PORTRAIT_PRESETS: DriverPortraitPreset[] = [
  {
    id: 'driver_usta',
    label: 'Ankaralı Usta',
    spec: DRIVER_TAXI_PORTRAIT,
  },
  {
    id: 'driver_genc',
    label: 'Modern TAG Kaptanı',
    spec: DRIVER_TAG_PORTRAIT,
  },
  {
    id: 'driver_kasket',
    label: 'Kızılaylı Reis',
    spec: {
      skin: '#e3aa7e',
      hairColor: '#362a23',
      hairStyle: 'short',
      shirtColor: '#4d5d3b',
      accentColor: '#ede4d2',
      hat: 'cap',
      glasses: 'none',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#4b3b2c',
      noseStyle: 'big',
      jawStyle: 'square',
      imageUrl: driverKasketImg,
    },
  },
  {
    id: 'driver_abla',
    label: 'Ankara Ablası',
    spec: {
      skin: '#efc19c',
      hairColor: '#472a1d',
      hairStyle: 'wavy',
      shirtColor: '#7c322c',
      accentColor: '#f5ead6',
      hat: 'none',
      glasses: 'none',
      facialHair: 'none',
      accessory: 'necklace',
      age: 'adult',
      gender: 'f',
      bgColor: '#f3d0a4',
      noseStyle: 'button',
      jawStyle: 'round',
      imageUrl: driverAblaImg,
    },
  },
  {
    id: 'driver_gozluk',
    label: 'Gözlüklü Şoför',
    spec: {
      skin: '#e8b087',
      hairColor: '#2e221b',
      hairStyle: 'curly',
      shirtColor: '#2c5443',
      accentColor: '#e2d5bf',
      hat: 'none',
      glasses: 'round',
      facialHair: 'beard',
      accessory: 'none',
      age: 'young',
      gender: 'm',
      bgColor: '#364552',
      noseStyle: 'normal',
      jawStyle: 'normal',
      imageUrl: driverGozlukImg,
    },
  },
  {
    id: 'driver_dayi',
    label: 'Emektar Dayı',
    spec: {
      skin: '#e2a77c',
      hairColor: '#989da6',
      hairStyle: 'receding',
      shirtColor: '#7c4c29',
      accentColor: '#ebd08a',
      hat: 'flatcap',
      glasses: 'square',
      facialHair: 'handlebar',
      accessory: 'scarf_yellow',
      age: 'senior',
      gender: 'm',
      bgColor: '#b56f4c',
      noseStyle: 'hook',
      jawStyle: 'square',
      imageUrl: driverDayiImg,
    },
  },
  {
    id: 'driver_modern',
    label: 'Genç Sürücü',
    spec: {
      skin: '#f0c4a0',
      hairColor: '#231b18',
      hairStyle: 'ponytail',
      shirtColor: '#3d7284',
      accentColor: '#f8fafc',
      hat: 'none',
      glasses: 'sunglasses',
      facialHair: 'none',
      accessory: 'none',
      age: 'young',
      gender: 'f',
      bgColor: '#484968',
      noseStyle: 'button',
      jawStyle: 'thin',
      imageUrl: driverModernImg,
    },
  },
  { id: 'driver_premium_kizilay', label: 'Kızılay Akşamı', spec: {
    ...DRIVER_TAG_PORTRAIT, gender: 'f', age: 'adult', hairStyle: 'wavy', imageUrl: kizilayPremiumImg,
  } },
  { id: 'driver_premium_ulus', label: 'Ulus Klasiği', spec: {
    ...DRIVER_TAXI_PORTRAIT, hairStyle: 'curly', facialHair: 'beard', imageUrl: ulusPremiumImg,
  } },
];

export function getDriverPortrait(career: CareerMode, portraitId?: string): PortraitSpec {
  if (portraitId) {
    const found = DRIVER_PORTRAIT_PRESETS.find((p) => p.id === portraitId);
    if (found) {
      return found.spec;
    }
  }
  return career === 'taxi' ? DRIVER_TAXI_PORTRAIT : DRIVER_TAG_PORTRAIT;
}

const INK = '#161822';

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shiftColor(hex: string, dr: number, dg: number, db: number): string {
  const [r, g, b] = parseHex(hex);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${((1 << 24) + (c(r + dr) << 16) + (c(g + dg) << 8) + c(b + db)).toString(16).slice(1)}`;
}

function deriveNose(spec: PortraitSpec): NonNullable<PortraitSpec['noseStyle']> {
  if (spec.noseStyle) return spec.noseStyle;
  if (spec.age === 'senior') return 'hook';
  if (spec.gender === 'f') return 'button';
  if (spec.facialHair === 'handlebar' || spec.facialHair === 'beard') return 'big';
  const h = (spec.skin.charCodeAt(1) + spec.shirtColor.charCodeAt(2)) % 3;
  return h === 0 ? 'big' : h === 1 ? 'hook' : 'normal';
}

function deriveJaw(spec: PortraitSpec): NonNullable<PortraitSpec['jawStyle']> {
  if (spec.jawStyle) return spec.jawStyle;
  if (spec.gender === 'f') return 'round';
  if (spec.hat === 'hardhat' || spec.hat === 'cap') return 'square';
  return spec.age === 'young' ? 'thin' : 'normal';
}

const svgCache = new Map<string, string>();

/**
 * Smooth, high-detail hand-illustrated comic-book caricature portraits (180x180 vector SVG).
 * Thick ink outlines, cel-shaded highlights & shadows, expressive humorous 5-mood faces,
 * distinctive noses/brows/hair/hats/accessories, and subtle Ankara skyline sunset backdrop!
 */
export function buildComicPortraitSvg(spec: PortraitSpec, mood: PortraitMood = 'neutral'): string {
  const key = `${JSON.stringify(spec)}|${mood}`;
  const cached = svgCache.get(key);
  if (cached) return cached;

  const noseStyle = deriveNose(spec);
  const jawStyle = deriveJaw(spec);

  const bgTop = shiftColor(spec.bgColor, 18, 14, 10);
  const bgBot = shiftColor(spec.bgColor, -20, -24, -18);
  const skyCity = shiftColor(spec.bgColor, -34, -36, -26);

  const skinShade = shiftColor(spec.skin, -24, -26, -20);
  const skinHighlight = shiftColor(spec.skin, 18, 16, 12);
  const blush = shiftColor(spec.skin, 18, -22, -20);
  const hairShade = shiftColor(spec.hairColor, -22, -20, -18);
  const hairHighlight = shiftColor(spec.hairColor, 34, 30, 26);
  const shirtShade = shiftColor(spec.shirtColor, -28, -26, -22);
  const shirtLight = shiftColor(spec.shirtColor, 20, 18, 14);

  const gradId = `bg_${Math.abs(key.split('').reduce((a, b) => (a * 31 + b.charCodeAt(0)) | 0, 7))}`;

  // Mood-reactive subtle comic backdrop glow
  const moodTint =
    mood === 'annoyed'
      ? `<rect width="180" height="180" fill="#e04838" opacity="0.16"/>`
      : mood === 'happy'
      ? `<circle cx="90" cy="76" r="68" fill="#fff3a8" opacity="0.34"/>`
      : mood === 'shocked'
      ? `<g stroke="#f4b41a" stroke-width="3.5" opacity="0.45">
           <line x1="12" y1="20" x2="36" y2="42"/><line x1="168" y1="20" x2="144" y2="42"/>
           <line x1="10" y1="90" x2="32" y2="90"/><line x1="170" y1="90" x2="148" y2="90"/>
         </g>`
      : '';

  // Subtle illustrated Ankara silhouette (Atakule + city buildings) behind character
  const ankaraSkyline = `
    <g fill="${skyCity}" opacity="0.52">
      <rect x="6" y="106" width="24" height="74" rx="2"/>
      <rect x="34" y="118" width="20" height="62" rx="2"/>
      <rect x="132" y="112" width="26" height="68" rx="2"/>
      <rect x="150" y="54" width="6" height="66"/>
      <ellipse cx="153" cy="52" rx="13" ry="6"/>
      <path d="M144 47 A9 9 0 0 1 162 47 Z"/>
      <line x1="153" y1="30" x2="153" y2="42" stroke="${skyCity}" stroke-width="2.4"/>
    </g>
  `;

  // Back hair layer (behind head & neck)
  let backHair = '';
  if (spec.hairStyle === 'long') {
    backHair = `<path d="M44 74 C38 106 40 144 48 164 H132 C140 144 142 106 136 74 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>`;
  } else if (spec.hairStyle === 'bob') {
    backHair = `<path d="M46 72 C42 98 44 122 54 132 H126 C136 122 138 98 134 72 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>`;
  } else if (spec.hairStyle === 'wavy') {
    backHair = `<path d="M42 74 C34 94 44 114 38 134 C36 146 44 158 54 162 H126 C136 158 144 146 142 134 C136 114 146 94 138 74 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>`;
  } else if (spec.hairStyle === 'ponytail') {
    backHair = `<path d="M126 66 C152 72 162 98 152 134 C144 128 136 114 130 96 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  } else if (spec.hairStyle === 'bun') {
    backHair = `<circle cx="90" cy="34" r="19" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4"/>`;
  } else if (spec.hat === 'headscarf') {
    backHair = `<path d="M42 76 C36 112 40 150 52 174 H128 C140 150 144 112 138 76 C130 40 50 40 42 76 Z" fill="${spec.accentColor}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>`;
  } else if (spec.hat === 'ghutra') {
    backHair = `<path d="M36 68 C30 112 34 156 46 182 H134 C146 156 150 112 144 68 C136 28 44 28 36 68 Z" fill="#f8fafc" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
      <path d="M46 98 L40 178 M134 98 L140 178" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>`;
  }

  // Shoulders, casual Ankara jacket / knit vest / collared polo / modern TAG hoodie!
  const isThobe = spec.hat === 'ghutra';
  const isYoungModern = spec.age === 'young' && spec.hat === 'none' && spec.facialHair !== 'handlebar';
  const shoulders = isThobe
    ? `
    <g>
      <path d="M18 182 C22 142 46 130 90 130 C134 130 158 142 162 182 Z" fill="#f8fafc" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>
      <path d="M116 134 C142 140 156 154 160 182 H126 C126 164 122 148 116 134 Z" fill="#e2e8f0"/>
      <rect x="78" y="130" width="24" height="12" rx="4" fill="#ffffff" stroke="${INK}" stroke-width="3"/>
      <line x1="90" y1="142" x2="90" y2="176" stroke="#cbd5e1" stroke-width="3"/>
      <!-- Neck -->
      <path d="M74 116 H106 V142 C106 150 74 150 74 142 Z" fill="${skinShade}" stroke="${INK}" stroke-width="4"/>
      <path d="M76 118 H104 V131 C96 136 84 136 76 131 Z" fill="${INK}" opacity="0.16"/>
    </g>
  `
    : isYoungModern
    ? `
    <g>
      <!-- Modern casual hoodie / bomber jacket for younger TAG & student characters -->
      <path d="M18 182 C22 142 46 131 90 131 C134 131 158 142 162 182 Z" fill="${spec.shirtColor}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M114 134 C142 140 156 154 160 182 H124 C124 164 120 148 114 134 Z" fill="${shirtShade}"/>
      <path d="M36 146 C44 138 56 134 68 133 L58 154 Z" fill="${shirtLight}" opacity="0.5"/>
      <!-- Clean hoodie collar & drawstrings -->
      <path d="M62 132 Q90 156 118 132" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M78 148 V173 M102 148 V173" stroke="${spec.accentColor}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="78" cy="174" r="2.2" fill="${INK}"/><circle cx="102" cy="174" r="2.2" fill="${INK}"/>
      <!-- Neck -->
      <path d="M75 116 H105 V141 C105 148 75 148 75 141 Z" fill="${skinShade}" stroke="${INK}" stroke-width="4"/>
      <path d="M77 118 H103 V130 C96 135 84 135 77 130 Z" fill="${INK}" opacity="0.16"/>
    </g>
  `
    : `
    <g>
      <!-- Classic Ankara casual jacket / vest over open-collar shirt -->
      <path d="M16 182 C20 141 44 129 90 129 C136 129 160 141 164 182 Z" fill="${spec.shirtColor}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M114 133 C143 139 157 153 161 182 H124 C124 162 120 146 114 133 Z" fill="${shirtShade}"/>
      <path d="M34 146 C43 138 56 133 68 132 L58 154 Z" fill="${shirtLight}" opacity="0.52"/>
      <!-- Inner undershirt V & button placket -->
      <path d="M72 131 L90 166 L108 131 Z" fill="#f7f1e3" stroke="${INK}" stroke-width="3"/>
      <line x1="90" y1="146" x2="90" y2="179" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="90" cy="156" r="2.2" fill="${INK}"/><circle cx="90" cy="168" r="2.2" fill="${INK}"/>
      <!-- Casual jacket/vest lapels -->
      <path d="M68 130 L85 162 L71 167 L54 136 Z" fill="${spec.accentColor}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M112 130 L95 162 L109 167 L126 136 Z" fill="${spec.accentColor}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <!-- Neck -->
      <path d="M73 116 H107 V142 C107 150 73 150 73 142 Z" fill="${skinShade}" stroke="${INK}" stroke-width="4"/>
      <path d="M75 118 H105 V131 C96 136 84 136 75 131 Z" fill="${INK}" opacity="0.18"/>
    </g>
  `;

  // Accessories on torso / neck
  let accessoryMarkup = '';
  if (spec.accessory === 'tie') {
    accessoryMarkup = `<path d="M84 142 H96 L99 178 H81 Z" fill="#c92e2e" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="83,142 97,142 94,151 86,151" fill="#e6453a" stroke="${INK}" stroke-width="2.6"/>`;
  } else if (spec.accessory === 'scarf_yellow' || spec.accessory === 'scarf_red') {
    const sc1 = spec.accessory === 'scarf_yellow' ? '#f4c01e' : '#d63333';
    const sc2 = spec.accessory === 'scarf_yellow' ? '#1b2c4e' : '#ffffff';
    accessoryMarkup = `<rect x="60" y="133" width="60" height="17" rx="8" fill="${sc1}" stroke="${INK}" stroke-width="3.6"/>
      <rect x="74" y="135" width="9" height="13" fill="${sc2}"/>
      <rect x="97" y="135" width="9" height="13" fill="${sc2}"/>
      <path d="M104 148 L116 178 H100 L94 148 Z" fill="${sc1}" stroke="${INK}" stroke-width="3.2"/>`;
  } else if (spec.accessory === 'camera') {
    accessoryMarkup = `<path d="M72 138 L78 162 M108 138 L102 162" stroke="${INK}" stroke-width="3"/>
      <rect x="73" y="156" width="34" height="21" rx="4" fill="#2b3342" stroke="${INK}" stroke-width="3.2"/>
      <circle cx="90" cy="166.5" r="7.5" fill="#4f6d8c" stroke="${INK}" stroke-width="3"/>
      <circle cx="88" cy="164.5" r="2.2" fill="#d9f4ff"/>`;
  } else if (spec.accessory === 'necklace') {
    accessoryMarkup = `<path d="M72 142 Q90 157 108 142" fill="none" stroke="#f7cf47" stroke-width="4" stroke-linecap="round"/>
      <circle cx="90" cy="151" r="4" fill="#ffdf66" stroke="${INK}" stroke-width="2"/>`;
  } else if (spec.accessory === 'badge') {
    accessoryMarkup = `<rect x="114" y="152" width="22" height="14" rx="2.5" fill="#ffffff" stroke="${INK}" stroke-width="2.6"/>
      <rect x="117" y="155" width="7" height="8" fill="#1e5cb3"/>
      <line x1="127" y1="158" x2="133" y2="158" stroke="${INK}" stroke-width="2"/>
      <line x1="127" y1="162" x2="132" y2="162" stroke="${INK}" stroke-width="2"/>`;
  }

  // Head silhouette by caricature jaw style
  let headPath = 'M50 82 C50 48 68 38 90 38 C112 38 130 48 130 82 C130 112 114 128 90 128 C66 128 50 112 50 82 Z';
  if (jawStyle === 'square') {
    headPath = 'M48 80 C48 48 66 38 90 38 C114 38 132 48 132 80 L129 112 C127 123 114 129 90 129 C66 129 53 123 51 112 Z';
  } else if (jawStyle === 'round') {
    headPath = 'M48 84 C48 50 66 39 90 39 C114 39 132 50 132 84 C132 114 114 127 90 127 C66 127 48 114 48 84 Z';
  } else if (jawStyle === 'thin') {
    headPath = 'M53 80 C53 48 70 38 90 38 C110 38 127 48 127 80 C127 109 111 130 90 130 C69 130 53 109 53 80 Z';
  }

  // Ears + comic inner ear curves
  const ears = `
    <g>
      <ellipse cx="48" cy="88" rx="9" ry="13" fill="${spec.skin}" stroke="${INK}" stroke-width="4"/>
      <path d="M46 83 C43 87 44 92 48 93" fill="none" stroke="${skinShade}" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="132" cy="88" rx="9" ry="13" fill="${skinShade}" stroke="${INK}" stroke-width="4"/>
      <path d="M134 83 C137 87 136 92 132 93" fill="none" stroke="${INK}" stroke-width="2" opacity="0.4" stroke-linecap="round"/>
    </g>
  `;

  // Headphones over ears if equipped
  const headphones =
    spec.accessory === 'headphones'
      ? `<path d="M44 82 C44 36 136 36 136 82" fill="none" stroke="#222a3a" stroke-width="7.5" stroke-linecap="round"/>
         <rect x="36" y="74" width="14" height="27" rx="6" fill="#d9382e" stroke="${INK}" stroke-width="3.4"/>
         <rect x="130" y="74" width="14" height="27" rx="6" fill="#d9382e" stroke="${INK}" stroke-width="3.4"/>`
      : '';

  // Face base + cel shading + rosy comic cheeks + senior smile lines
  const face = `
    <g>
      <path d="${headPath}" fill="${spec.skin}" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>
      <!-- Cel-shaded right contour shadow & warm forehead highlight -->
      <path d="M114 48 C126 58 130 74 128 96 C126 113 114 124 96 126 C110 116 118 98 118 76 C118 64 116 55 114 48 Z" fill="${skinShade}" opacity="0.65"/>
      <ellipse cx="72" cy="58" rx="14" ry="7" fill="${skinHighlight}" opacity="0.5"/>
      <!-- Expressive warm cheeks & caricature character lines (laugh lines + chin dimple) -->
      <ellipse cx="64" cy="96" rx="9.5" ry="5.5" fill="${blush}" opacity="${mood === 'happy' ? '0.48' : '0.28'}"/>
      <ellipse cx="116" cy="96" rx="9.5" ry="5.5" fill="${blush}" opacity="${mood === 'happy' ? '0.48' : '0.28'}"/>
      <path d="M84 120 Q90 123 96 120" fill="none" stroke="${skinShade}" stroke-width="2.4" stroke-linecap="round"/>
      ${
        spec.age === 'senior' || (spec.age === 'adult' && spec.gender === 'm' && (spec.facialHair === 'handlebar' || spec.facialHair === 'mustache'))
          ? `<path d="M63 97 Q59 105 64 111 M117 97 Q121 105 116 111 M71 57 Q90 53 109 57" fill="none" stroke="${skinShade}" stroke-width="2.3" stroke-linecap="round" opacity="0.88"/>`
          : ''
      }
    </g>
  `;

  // Exaggerated humorous comic eyes & eyebrows for all 5 moods!
  let eyesAndBrows = '';
  const browColor = spec.hairStyle === 'bald' ? '#3a2d24' : spec.hairColor;
  if (mood === 'happy') {
    eyesAndBrows = `
      <!-- Joyful crescent laughing comic eyes -->
      <path d="M62 82 Q73 72 83 82" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M97 82 Q107 72 118 82" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M60 68 Q73 61 84 67" fill="none" stroke="${browColor}" stroke-width="5" stroke-linecap="round"/>
      <path d="M96 67 Q107 61 120 68" fill="none" stroke="${browColor}" stroke-width="5" stroke-linecap="round"/>
    `;
  } else if (mood === 'annoyed') {
    eyesAndBrows = `
      <ellipse cx="73" cy="82" rx="10" ry="7.5" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
      <ellipse cx="107" cy="82" rx="10" ry="7.5" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
      <circle cx="75" cy="83" r="4.2" fill="${INK}"/>
      <circle cx="105" cy="83" r="4.2" fill="${INK}"/>
      <circle cx="73.5" cy="81" r="1.5" fill="#ffffff"/>
      <circle cx="103.5" cy="81" r="1.5" fill="#ffffff"/>
      <!-- Fierce V-furrowed comic brows -->
      <path d="M59 69 L85 77" stroke="${browColor}" stroke-width="5.6" stroke-linecap="round"/>
      <path d="M121 69 L95 77" stroke="${browColor}" stroke-width="5.6" stroke-linecap="round"/>
    `;
  } else if (mood === 'shocked') {
    eyesAndBrows = `
      <ellipse cx="73" cy="81" rx="11.5" ry="12.5" fill="#ffffff" stroke="${INK}" stroke-width="3.8"/>
      <ellipse cx="107" cy="81" rx="11.5" ry="12.5" fill="#ffffff" stroke="${INK}" stroke-width="3.8"/>
      <circle cx="73" cy="82" r="3.4" fill="${INK}"/>
      <circle cx="107" cy="82" r="3.4" fill="${INK}"/>
      <path d="M60 62 Q73 53 84 62" fill="none" stroke="${browColor}" stroke-width="4.8" stroke-linecap="round"/>
      <path d="M96 62 Q107 53 120 62" fill="none" stroke="${browColor}" stroke-width="4.8" stroke-linecap="round"/>
    `;
  } else if (mood === 'smug') {
    eyesAndBrows = `
      <ellipse cx="73" cy="82" rx="10" ry="8" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
      <ellipse cx="107" cy="82" rx="10" ry="8" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
      <circle cx="75" cy="82" r="4.2" fill="${INK}"/>
      <circle cx="109" cy="82" r="4.2" fill="${INK}"/>
      <circle cx="73.5" cy="80" r="1.6" fill="#ffffff"/>
      <circle cx="107.5" cy="80" r="1.6" fill="#ffffff"/>
      <!-- Half-lidded cool smug eyelids + raised eyebrow -->
      <path d="M62 78 H84" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <path d="M96 78 H118" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 69 Q73 66 84 70" fill="none" stroke="${browColor}" stroke-width="5" stroke-linecap="round"/>
      <path d="M96 65 Q108 56 121 65" fill="none" stroke="${browColor}" stroke-width="5" stroke-linecap="round"/>
    `;
  } else {
    eyesAndBrows = `
      <ellipse cx="73" cy="82" rx="10" ry="9.5" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
      <ellipse cx="107" cy="82" rx="10" ry="9.5" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
      <circle cx="74" cy="83" r="4.4" fill="${INK}"/>
      <circle cx="106" cy="83" r="4.4" fill="${INK}"/>
      <circle cx="72" cy="80.5" r="1.8" fill="#ffffff"/>
      <circle cx="104" cy="80.5" r="1.8" fill="#ffffff"/>
      <path d="M61 68 Q73 63 84 68" fill="none" stroke="${browColor}" stroke-width="4.8" stroke-linecap="round"/>
      <path d="M96 68 Q107 63 119 68" fill="none" stroke="${browColor}" stroke-width="4.8" stroke-linecap="round"/>
    `;
  }

  // Expressive caricature nose!
  let nose = '';
  if (noseStyle === 'big') {
    nose = `<path d="M88 80 C83 91 81 98 90 100 C99 100 98 91 93 84" fill="${skinShade}" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (noseStyle === 'hook') {
    nose = `<path d="M89 79 C96 86 98 96 90 100 C85 101 84 97 86 95" fill="${skinShade}" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (noseStyle === 'button') {
    nose = `<path d="M86 93 Q90 98 94 93" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="90" cy="92" rx="4.5" ry="3" fill="${skinShade}" opacity="0.55"/>`;
  } else {
    nose = `<path d="M89 82 L86 96 Q91 99 95 95" fill="none" stroke="${INK}" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // Beard / Stubble base behind mouth
  let beardBase = '';
  if (spec.facialHair === 'beard') {
    beardBase = `<path d="M55 96 C56 124 72 134 90 134 C108 134 124 124 125 96 C116 105 106 105 90 105 C74 105 64 105 55 96 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>`;
  } else if (spec.facialHair === 'stubble') {
    beardBase = `<path d="M57 100 C59 121 73 128 90 128 C107 128 121 121 123 100 C112 108 68 108 57 100 Z" fill="${hairShade}" opacity="0.24"/>`;
  }

  // Expressive 5-mood comic mouths!
  let mouth = '';
  if (mood === 'happy') {
    mouth = `<path d="M72 106 Q90 124 108 106 Z" fill="#8f242c" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M75 107 Q90 112 105 107 L103 112 Q90 115 77 112 Z" fill="#ffffff"/>`;
  } else if (mood === 'annoyed') {
    mouth = `<path d="M75 115 Q90 106 105 115" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  } else if (mood === 'shocked') {
    mouth = `<ellipse cx="90" cy="113" rx="9.5" ry="11" fill="#7d1f28" stroke="${INK}" stroke-width="3.6"/>
      <ellipse cx="90" cy="119" rx="5.5" ry="3.5" fill="#e06767"/>`;
  } else if (mood === 'smug') {
    mouth = `<path d="M76 112 Q92 116 108 105" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  } else {
    mouth = `<path d="M76 110 Q90 117 104 109" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linecap="round"/>`;
  }

  // Expressive classic Turkish moustaches (thick Ankara bıyık with bold ink contour & highlight!)
  let mustache = '';
  if (spec.facialHair === 'handlebar') {
    mustache = `<g>
      <path d="M90 99 C77 95 60 99 54 112 C62 115 76 112 90 109 C104 112 118 115 126 112 C120 99 103 95 90 99 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>
      <path d="M68 104 Q78 101 87 104 M93 104 Q102 101 112 104" fill="none" stroke="${hairHighlight}" stroke-width="2.2" stroke-linecap="round" opacity="0.55"/>
    </g>`;
  } else if (spec.facialHair === 'mustache') {
    mustache = `<g>
      <path d="M90 100 C78 97 64 101 61 110 C72 112 83 109 90 108 C97 109 108 112 119 110 C116 101 102 97 90 100 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M72 104 Q82 102 89 104 M91 104 Q98 102 108 104" fill="none" stroke="${hairHighlight}" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
    </g>`;
  }

  // Front hair layer
  let frontHair = '';
  if (spec.hat !== 'headscarf' && spec.hairStyle !== 'bald') {
    if (spec.hairStyle === 'spiky') {
      frontHair = `<path d="M48 72 L52 44 L66 52 L78 28 L92 46 L106 27 L116 49 L132 42 L132 72 C116 58 64 58 48 72 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    } else if (spec.hairStyle === 'curly') {
      frontHair = `<g fill="${spec.hairColor}" stroke="${INK}" stroke-width="3.8">
        <circle cx="58" cy="54" r="14"/><circle cx="76" cy="44" r="15"/><circle cx="96" cy="43" r="15"/><circle cx="116" cy="52" r="14"/><circle cx="126" cy="66" r="10"/><circle cx="54" cy="66" r="10"/>
      </g>`;
    } else if (spec.hairStyle === 'receding') {
      frontHair = `<path d="M48 74 C48 56 54 48 64 52 C60 60 58 68 56 76 Z M132 74 C132 56 126 48 116 52 C120 60 122 68 124 76 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>`;
    } else {
      frontHair = `<path d="M47 76 C45 44 68 30 92 31 C116 32 135 45 133 76 C122 60 104 54 88 55 C72 56 58 62 47 76 Z" fill="${spec.hairColor}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M66 44 Q86 38 106 44" fill="none" stroke="${hairHighlight}" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>`;
    }
  } else if (spec.hat === 'headscarf') {
    frontHair = `<path d="M46 78 C48 44 68 32 90 32 C112 32 132 44 134 78 C122 58 108 50 90 50 C72 50 58 58 46 78 Z" fill="${spec.accentColor}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>`;
  }

  // Glasses
  let glasses = '';
  if (spec.glasses === 'round') {
    glasses = `<g stroke="${INK}" stroke-width="3.6" fill="rgba(225,245,255,0.34)">
      <circle cx="72" cy="82" r="14"/><circle cx="108" cy="82" r="14"/>
      <line x1="86" y1="82" x2="94" y2="82"/>
    </g>
    <path d="M64 76 L69 73 M100 76 L105 73" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>`;
  } else if (spec.glasses === 'square') {
    glasses = `<g stroke="${INK}" stroke-width="3.6" fill="rgba(225,245,255,0.34)">
      <rect x="57" y="71" width="28" height="21" rx="4"/><rect x="95" y="71" width="28" height="21" rx="4"/>
      <line x1="85" y1="80" x2="95" y2="80"/>
    </g>
    <line x1="61" y1="75" x2="68" y2="75" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="99" y1="75" x2="106" y2="75" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (spec.glasses === 'sunglasses') {
    glasses = `<g stroke="${INK}" stroke-width="3.6" fill="#171c28">
      <rect x="55" y="71" width="31" height="20" rx="5"/><rect x="94" y="71" width="31" height="20" rx="5"/>
      <line x1="86" y1="78" x2="94" y2="78"/>
    </g>
    <line x1="61" y1="75" x2="72" y2="86" stroke="#76c7f0" stroke-width="3" stroke-linecap="round"/>
    <line x1="100" y1="75" x2="111" y2="86" stroke="#76c7f0" stroke-width="3" stroke-linecap="round"/>`;
  }

  // Illustrated Hats
  let hat = '';
  if (spec.hat === 'hardhat') {
    hat = `<path d="M46 60 C46 32 66 22 90 22 C114 22 134 32 134 60 Z" fill="#f4b41a" stroke="${INK}" stroke-width="4.2"/>
      <rect x="82" y="21" width="16" height="36" rx="4" fill="#ffe678" stroke="${INK}" stroke-width="3"/>
      <rect x="38" y="55" width="104" height="11" rx="5" fill="#d9960c" stroke="${INK}" stroke-width="3.8"/>`;
  } else if (spec.hat === 'cap') {
    hat = `<g>
      <path d="M47 60 C49 30 68 22 90 22 C112 22 131 30 133 60 Z" fill="#1b263d" stroke="${INK}" stroke-width="4.2"/>
      <path d="M62 29 Q90 22 118 29" fill="none" stroke="#314266" stroke-width="3" stroke-linecap="round"/>
      <rect x="74" y="34" width="32" height="15" rx="3.5" fill="#f4b41a" stroke="${INK}" stroke-width="2.8"/>
      <text x="90" y="45" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="11" fill="${INK}">06</text>
      <path d="M44 58 H145 C147 67 139 70 124 68 H48 Z" fill="#f4b41a" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>
    </g>`;
  } else if (spec.hat === 'flatcap') {
    // Authentic classic Ankara tweed flat cap ("kasket") with crown seam & visor!
    hat = `<g>
      <path d="M41 59 C43 34 70 26 102 29 C128 31 141 42 138 58 Z" fill="#7d644d" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
      <path d="M52 46 Q92 34 132 48" fill="none" stroke="#a68a6e" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="90" cy="30" r="3.2" fill="#4f3e2f" stroke="${INK}" stroke-width="2"/>
      <path d="M46 56 H143 C143 64 130 66 113 64 H50 Z" fill="#4d3d30" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>
    </g>`;
  } else if (spec.hat === 'beanie') {
    hat = `<path d="M48 62 C48 30 68 20 90 20 C112 20 132 30 132 62 Z" fill="${spec.accentColor}" stroke="${INK}" stroke-width="4.2"/>
      <rect x="44" y="50" width="92" height="16" rx="6" fill="${shiftColor(spec.accentColor, -22, -20, -16)}" stroke="${INK}" stroke-width="3.8"/>`;
  } else if (spec.hat === 'sunhat') {
    hat = `<ellipse cx="90" cy="58" rx="66" ry="13" fill="#ebd394" stroke="${INK}" stroke-width="4"/>
      <path d="M58 55 C60 32 74 24 90 24 C106 24 120 32 122 55 Z" fill="#f7e3ae" stroke="${INK}" stroke-width="4"/>
      <path d="M58 49 Q90 56 122 49" fill="none" stroke="#d94538" stroke-width="6"/>`;
  } else if (spec.hat === 'beret') {
    hat = `<ellipse cx="96" cy="46" rx="48" ry="18" transform="rotate(-8 96 46)" fill="#9e2f44" stroke="${INK}" stroke-width="4.2"/>
      <path d="M92 27 L96 20" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  } else if (spec.hat === 'chef') {
    hat = `<g fill="#ffffff" stroke="${INK}" stroke-width="3.8">
      <circle cx="66" cy="36" r="16"/><circle cx="90" cy="28" r="19"/><circle cx="114" cy="36" r="16"/>
      <rect x="56" y="42" width="68" height="20" rx="3" fill="#edf2f7"/>
    </g>`;
  } else if (spec.hat === 'ghutra') {
    // White ghutra forehead fold + classic black double-cord agal headband
    hat = `<g>
      <path d="M44 68 C46 34 68 24 90 24 C112 24 134 34 136 68 C122 54 108 48 90 48 C72 48 58 54 44 68 Z" fill="#f8fafc" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
      <rect x="46" y="34" width="88" height="10" rx="5" fill="#181b24" stroke="${INK}" stroke-width="2.6"/>
      <rect x="48" y="43" width="84" height="7" rx="3.5" fill="#252a38" stroke="${INK}" stroke-width="2.2"/>
    </g>`;
  }

  const svg = `<svg class="comic-portrait-svg" viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg" role="img">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBot}"/>
      </linearGradient>
      <radialGradient id="${gradId}_glow" cx="50%" cy="38%" r="58%">
        <stop offset="0%" stop-color="#fff9db" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="#fff9db" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="180" height="180" fill="url(#${gradId})"/>
    <rect width="180" height="180" fill="url(#${gradId}_glow)"/>
    <g fill="${INK}" opacity="0.06">
      <circle cx="16" cy="18" r="2.2"/><circle cx="30" cy="18" r="2.2"/><circle cx="23" cy="30" r="2.2"/>
      <circle cx="150" cy="18" r="2.2"/><circle cx="164" cy="18" r="2.2"/><circle cx="157" cy="30" r="2.2"/>
    </g>
    ${ankaraSkyline}
    ${moodTint}
    ${backHair}
    ${shoulders}
    ${accessoryMarkup}
    ${ears}
    ${headphones}
    ${face}
    ${beardBase}
    ${eyesAndBrows}
    ${nose}
    ${mouth}
    ${mustache}
    ${frontHair}
    ${glasses}
    ${hat}
    <rect x="6" y="6" width="168" height="168" rx="4" fill="none" stroke="rgba(255,250,235,0.34)" stroke-width="1.8"/>
    <rect x="2" y="2" width="176" height="176" fill="none" stroke="${INK}" stroke-width="4.4"/>
  </svg>`;

  svgCache.set(key, svg);
  return svg;
}

export function renderPixelPortraitDataUrl(spec: PortraitSpec, mood: PortraitMood = 'neutral'): string {
  if (spec.imageUrl) return spec.imageUrl;
  const svg = buildComicPortraitSvg(spec, mood);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function renderComicPortraitHtml(spec: PortraitSpec, mood: PortraitMood = 'neutral', alt = ''): string {
  if (spec.imageUrl) {
    const safeAlt = alt.replace(/"/g, '&quot;');
    return `<img class="comic-portrait-img mood-${mood}" src="${spec.imageUrl}" alt="${safeAlt}" decoding="async" draggable="false" />`;
  }
  const svg = buildComicPortraitSvg(spec, mood);
  if (!alt) return svg;
  return svg.replace('role="img">', `role="img" aria-label="${alt.replace(/"/g, '&quot;')}">`);
}
