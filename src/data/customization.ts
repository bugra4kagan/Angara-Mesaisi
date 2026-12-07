export type CustomSlot = 'rim' | 'wrap' | 'plate' | 'roofSign' | 'accessory';

export interface CustomPartDef {
  id: string;
  slot: CustomSlot;
  name: string;
  price: number;
  swatch: string;
  plateText?: string;
  desc: string;
}

export const CUSTOM_PARTS: CustomPartDef[] = [
  // Rims
  { id: 'rim_stock', slot: 'rim', name: 'Standart Gümüş', price: 0, swatch: '#dce4ef', desc: 'Klasik Ankara jantı' },
  { id: 'rim_gold', slot: 'rim', name: 'Altın Spor', price: 180, swatch: '#f5b820', desc: 'Parlak altın alaşım jant' },
  { id: 'rim_black', slot: 'rim', name: 'Mat Siyah', price: 220, swatch: '#222834', desc: 'Sportif koyu jant seti' },
  { id: 'rim_chrome', slot: 'rim', name: 'Parlak Krom', price: 280, swatch: '#f8fbff', desc: 'Ayna parlaklığında krom' },

  // Wraps (always preserves yellow Taxi & green TAG identities!)
  { id: 'wrap_stock', slot: 'wrap', name: 'Klasik Boya', price: 0, swatch: '#ffbf00', desc: 'Orijinal gövde görünümü' },
  { id: 'wrap_stripe', slot: 'wrap', name: 'Spor Çift Şerit', price: 240, swatch: '#1c2434', desc: 'Kaputta ince sportif yarış şeridi' },
  { id: 'wrap_ankara06', slot: 'wrap', name: '06 Başkent Şeridi', price: 320, swatch: '#15519c', desc: 'Ankara mavisi & altın şerit detayı' },
  { id: 'wrap_gloss', slot: 'wrap', name: 'Parlak Metalik', price: 400, swatch: '#ffe366', desc: 'Cila parlaklığında özel kaplama' },

  // License Plates
  { id: 'plate_stock', slot: 'plate', name: '06 T 006', price: 0, swatch: '#fcf8ee', plateText: '06 T 006', desc: 'Standart Ankara plakası' },
  { id: 'plate_ang', slot: 'plate', name: '06 ANG 06', price: 150, swatch: '#15519c', plateText: '06 ANG 06', desc: 'Özel Angara plakası' },
  { id: 'plate_reis', slot: 'plate', name: '06 REİS 06', price: 250, swatch: '#f4b41a', plateText: '06 REİS 06', desc: 'Durak efsanesi plakası' },
  { id: 'plate_kzl', slot: 'plate', name: '06 KZL 06', price: 300, swatch: '#16a34a', plateText: '06 KZL 06', desc: 'Kızılay özel serisi' },

  // Roof Signs
  { id: 'roof_stock', slot: 'roofSign', name: 'Standart Tabela', price: 0, swatch: '#ffe04d', desc: 'Klasik tavan lambası' },
  { id: 'roof_retro', slot: 'roofSign', name: 'Retro Geniş', price: 200, swatch: '#f59e0b', desc: 'Nostaljik 80’ler ışıklı tabela' },
  { id: 'roof_neon', slot: 'roofSign', name: 'LED Parlak', price: 320, swatch: '#38bdf8', desc: 'Yüksek görünürlüklü LED ışık' },
  { id: 'roof_vip', slot: 'roofSign', name: 'VIP Altın Taç', price: 420, swatch: '#ffd700', desc: 'Altın çerçeveli VIP tavan ışığı' },

  // Accessories
  { id: 'acc_none', slot: 'accessory', name: 'Sade Gövde', price: 0, swatch: '#94a3b8', desc: 'Ek aksesuar yok' },
  { id: 'acc_flag', slot: 'accessory', name: 'Anten & Bayrak', price: 180, swatch: '#e11d48', desc: 'Klasik arka anten ve Türk bayrağı' },
  { id: 'acc_spoiler', slot: 'accessory', name: 'Arka Spoyler', price: 220, swatch: '#1e293b', desc: 'Kompakt sportif arka kanat' },
  { id: 'acc_fog', slot: 'accessory', name: 'Sis Farı + Egzoz', price: 300, swatch: '#fff3b0', desc: 'Ön sarı sis farları ve çift egzoz' },
];

export function getCustomPart(id: string | undefined): CustomPartDef {
  return CUSTOM_PARTS.find((p) => p.id === id) ?? CUSTOM_PARTS[0];
}
