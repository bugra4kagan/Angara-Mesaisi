export type CustomSlot = 'rim' | 'wrap' | 'plate' | 'roofSign' | 'accessory';

export interface CustomPartDef {
  id: string;
  slot: CustomSlot;
  name: string;
  price: number;
  swatch: string;
  plateText?: string;
  desc: string;
  /** Optional cosmetic pack ID from monetizationCatalog (purely visual, never pay-to-win) */
  premiumPackId?: string;
}

export const CUSTOM_PARTS: CustomPartDef[] = [
  // Rims
  { id: 'rim_stock', slot: 'rim', name: 'Standart Gümüş', price: 0, swatch: '#dce4ef', desc: 'Klasik Ankara jantı' },
  { id: 'rim_gold', slot: 'rim', name: 'Altın Spor', price: 180, swatch: '#f5b820', desc: 'Parlak altın alaşım jant' },
  { id: 'rim_black', slot: 'rim', name: 'Mat Siyah', price: 220, swatch: '#222834', desc: 'Sportif koyu jant seti' },
  { id: 'rim_chrome', slot: 'rim', name: 'Parlak Krom', price: 280, swatch: '#f8fbff', desc: 'Ayna parlaklığında krom' },
  {
    id: 'rim_angara_gold_pro',
    slot: 'rim',
    name: 'Angara Gold Elmas',
    price: 0,
    swatch: '#fbbf24',
    desc: 'ANGARA GOLD özel elmas kesim altın jant (Kozmetik)',
    premiumPackId: 'angara_gold_pack',
  },
  {
    id: 'rim_vip_turbine',
    slot: 'rim',
    name: 'VIP Türbin Alaşım',
    price: 0,
    swatch: '#cbd5e1',
    desc: 'VIP paketine özel türbin jant seti (Kozmetik)',
    premiumPackId: 'vip_custom_pack',
  },
  {
    id: 'rim_ankara_star',
    slot: 'rim',
    name: 'Başkent Yıldız',
    price: 0,
    swatch: '#38bdf8',
    desc: 'Özel yıldız kollu spor jant (Kozmetik)',
    premiumPackId: 'exclusive_wheels_interior',
  },
  {
    id: 'rim_bronze_mesh',
    slot: 'rim',
    name: 'Bronz Mesh',
    price: 0,
    swatch: '#b45309',
    desc: 'Nostaljik bronz örgü jant seti (Kozmetik)',
    premiumPackId: 'exclusive_wheels_interior',
  },

  // Wraps (always preserves yellow Taxi & green TAG identities!)
  { id: 'wrap_stock', slot: 'wrap', name: 'Klasik Boya', price: 0, swatch: '#ffbf00', desc: 'Orijinal gövde görünümü' },
  { id: 'wrap_stripe', slot: 'wrap', name: 'Spor Çift Şerit', price: 240, swatch: '#1c2434', desc: 'Kaputta ince sportif yarış şeridi' },
  { id: 'wrap_ankara06', slot: 'wrap', name: '06 Başkent Şeridi', price: 320, swatch: '#15519c', desc: 'Ankara mavisi & altın şerit detayı' },
  { id: 'wrap_gloss', slot: 'wrap', name: 'Parlak Metalik', price: 400, swatch: '#ffe366', desc: 'Cila parlaklığında özel kaplama' },
  {
    id: 'wrap_angara_gold',
    slot: 'wrap',
    name: 'Angara Gold Şerit',
    price: 0,
    swatch: '#f59e0b',
    desc: 'ANGARA GOLD imza altın gövde şeridi (Kozmetik)',
    premiumPackId: 'angara_gold_pack',
  },
  {
    id: 'wrap_vip_obsidian',
    slot: 'wrap',
    name: 'VIP Sedefli İmza',
    price: 0,
    swatch: '#0f766e',
    desc: 'VIP sedefli şerit & ince krom detay (Kozmetik)',
    premiumPackId: 'vip_custom_pack',
  },

  // License Plates
  { id: 'plate_stock', slot: 'plate', name: '06 T 006', price: 0, swatch: '#fcf8ee', plateText: '06 T 006', desc: 'Standart Ankara plakası' },
  { id: 'plate_ang', slot: 'plate', name: '06 ANG 06', price: 150, swatch: '#15519c', plateText: '06 ANG 06', desc: 'Özel Angara plakası' },
  { id: 'plate_reis', slot: 'plate', name: '06 REİS 06', price: 250, swatch: '#f4b41a', plateText: '06 REİS 06', desc: 'Durak efsanesi plakası' },
  { id: 'plate_kzl', slot: 'plate', name: '06 KZL 06', price: 300, swatch: '#16a34a', plateText: '06 KZL 06', desc: 'Kızılay özel serisi' },
  {
    id: 'plate_baskent_vip',
    slot: 'plate',
    name: '06 VIP 06',
    price: 0,
    swatch: '#7c3aed',
    plateText: '06 VIP 06',
    desc: 'Özel profil paketi kozmetik plakası (Kozmetik)',
    premiumPackId: 'premium_portraits_pack',
  },

  // Roof Signs
  { id: 'roof_stock', slot: 'roofSign', name: 'Standart Tabela', price: 0, swatch: '#ffe04d', desc: 'Klasik tavan lambası' },
  { id: 'roof_retro', slot: 'roofSign', name: 'Retro Geniş', price: 200, swatch: '#f59e0b', desc: 'Nostaljik 80’ler ışıklı tabela' },
  { id: 'roof_neon', slot: 'roofSign', name: 'LED Parlak', price: 320, swatch: '#38bdf8', desc: 'Yüksek görünürlüklü LED ışık' },
  { id: 'roof_vip', slot: 'roofSign', name: 'VIP Altın Taç', price: 420, swatch: '#ffd700', desc: 'Altın çerçeveli VIP tavan ışığı' },
  {
    id: 'roof_angara_gold',
    slot: 'roofSign',
    name: 'Angara Gold Taç',
    price: 0,
    swatch: '#fbbf24',
    desc: 'ANGARA GOLD özel ışıklı altın tabela (Kozmetik)',
    premiumPackId: 'angara_gold_pack',
  },
  {
    id: 'roof_vip_crystal',
    slot: 'roofSign',
    name: 'VIP Kristal LED',
    price: 0,
    swatch: '#14b8a6',
    desc: 'VIP paketine özel kristal tavan ışığı (Kozmetik)',
    premiumPackId: 'vip_custom_pack',
  },

  // Accessories & Interior Decorations (Purely Cosmetic)
  { id: 'acc_none', slot: 'accessory', name: 'Sade Gövde', price: 0, swatch: '#94a3b8', desc: 'Ek aksesuar yok' },
  { id: 'acc_flag', slot: 'accessory', name: 'Anten & Bayrak', price: 180, swatch: '#e11d48', desc: 'Klasik arka anten ve Türk bayrağı' },
  { id: 'acc_spoiler', slot: 'accessory', name: 'Arka Spoyler', price: 220, swatch: '#1e293b', desc: 'Kompakt sportif arka kanat' },
  { id: 'acc_fog', slot: 'accessory', name: 'Sis Farı + Egzoz', price: 300, swatch: '#fff3b0', desc: 'Ön sarı sis farları ve çift egzoz' },
  {
    id: 'acc_gold_mirror',
    slot: 'accessory',
    name: 'Altın Ayna Kapakları',
    price: 0,
    swatch: '#f59e0b',
    desc: 'Yan aynalarda altın kapaklar.',
    premiumPackId: 'angara_gold_pack',
  },
  {
    id: 'acc_vip_interior',
    slot: 'accessory',
    name: 'Mavi Nazar Rozeti',
    price: 0,
    swatch: '#0ea5e9',
    desc: 'Kaputta mavi ve beyaz nazar motifi.',
    premiumPackId: 'vip_custom_pack',
  },
  {
    id: 'acc_tesbih_interior',
    slot: 'accessory',
    name: 'Kehribar Tesbih Süsü',
    price: 0,
    swatch: '#d97706',
    desc: 'Ön camda kehribar renkli boncuk dizisi.',
    premiumPackId: 'exclusive_wheels_interior',
  },
  {
    id: 'acc_velvet_dash',
    slot: 'accessory',
    name: 'Bordo Kadife Detayı',
    price: 0,
    swatch: '#9f1239',
    desc: 'Ön camın alt kenarında bordo kadife detayı.',
    premiumPackId: 'exclusive_wheels_interior',
  },
  {
    id: 'acc_diplomat_badge',
    slot: 'accessory',
    name: 'Başkent Özel Rozet',
    price: 0,
    swatch: '#7c3aed',
    desc: 'Ön panjurda mor Başkent rozeti.',
    premiumPackId: 'premium_portraits_pack',
  },
];

export function getCustomPart(id: string | undefined): CustomPartDef {
  return CUSTOM_PARTS.find((p) => p.id === id) ?? CUSTOM_PARTS[0];
}


export const PREMIUM_RIM_DESIGNS: Readonly<Record<string, { spokes: number; sweep: number; inset: number }>> = {
  rim_angara_gold_pro: { spokes: 5, sweep: 0.34, inset: 0.52 },
  rim_vip_turbine: { spokes: 9, sweep: 0.52, inset: 0.61 },
  rim_ankara_star: { spokes: 5, sweep: 0, inset: 0.36 },
  rim_bronze_mesh: { spokes: 12, sweep: 0.36, inset: 0.65 },
};

export const PREMIUM_WRAP_STRIPES: Readonly<Record<string, { primary: string; pinstripe: string }>> = {
  wrap_angara_gold: { primary: '#c97913', pinstripe: '#fff0a6' },
  wrap_vip_obsidian: { primary: '#0e625a', pinstripe: '#c5f7eb' },
};

export const COSMETIC_SLOT_FIELDS = {
  rim: 'equippedRim',
  wrap: 'equippedWrap',
  plate: 'equippedPlate',
  roofSign: 'equippedRoofSign',
  accessory: 'equippedAccessory',
} as const;

export function buildCosmeticPreview(
  base: import('../types/game').VehicleCustomizationState,
  partIds: readonly string[],
) {
  const preview = { ...base, ownedIds: [...base.ownedIds] };
  for (const id of partIds) {
    const part = CUSTOM_PARTS.find((entry) => entry.id === id);
    if (part) preview[COSMETIC_SLOT_FIELDS[part.slot]] = part.id;
  }
  return preview;
}
