import {
  TagDriverTierInfo,
  TagVehicleCategory,
  VehicleClassTier,
  VehicleDef,
} from '../types/game';

export const VEHICLE_CLASS_META: Record<
  VehicleClassTier,
  { label: string; badgeColor: string; rank: number; fareMultiplier: number }
> = {
  economy: { label: 'Ekonomi', badgeColor: '#16a34a', rank: 1, fareMultiplier: 1.0 },
  standard: { label: 'Standart', badgeColor: '#0d9488', rank: 2, fareMultiplier: 1.06 },
  comfort: { label: 'Konfor', badgeColor: '#0284c7', rank: 3, fareMultiplier: 1.14 },
  premium: { label: 'Premium', badgeColor: '#7c3aed', rank: 4, fareMultiplier: 1.24 },
  luxury: { label: 'Lüks', badgeColor: '#b45309', rank: 5, fareMultiplier: 1.34 },
  vip: { label: 'VIP', badgeColor: '#be123c', rank: 6, fareMultiplier: 1.44 },
};

export const TAG_CATEGORY_META: Record<
  TagVehicleCategory,
  { label: string; shortLabel: string; color: string; fareMultiplier: number; rank: number }
> = {
  economy: { label: 'Ekonomi', shortLabel: 'EKONOMİ', color: '#16a34a', fareMultiplier: 1.0, rank: 1 },
  comfort: { label: 'Konfor', shortLabel: 'KONFOR', color: '#0284c7', fareMultiplier: 1.18, rank: 2 },
  premium: { label: 'Premium VIP', shortLabel: 'PREMİUM', color: '#7c3aed', fareMultiplier: 1.36, rank: 3 },
};

export function canVehicleServeTagCategory(
  vehicleCategory: TagVehicleCategory | undefined,
  offerCategory: TagVehicleCategory | undefined
): boolean {
  const vRank = TAG_CATEGORY_META[vehicleCategory ?? 'economy'].rank;
  const oRank = TAG_CATEGORY_META[offerCategory ?? 'economy'].rank;
  return vRank >= oRank;
}

export function getVehicleClassRank(v: VehicleDef): number {
  return VEHICLE_CLASS_META[v.vehicleClass ?? 'economy'].rank;
}

export function getVehicleResaleValue(v: VehicleDef): number {
  if (v.price <= 0) return 0;
  return Math.round(v.price * 0.7);
}

export const TAG_DRIVER_TIERS: TagDriverTierInfo[] = [
  {
    id: 'bronze',
    label: 'Bronz Sürücü',
    badgeColor: '#b45309',
    fareBonusPct: 0,
    minTrips: 0,
    minRating: 1.0,
    nextLabel: 'Gümüş Sürücü',
    nextTripsNeeded: 5,
    nextRatingNeeded: 4.2,
    perkSummary: 'Standart TAG çağrıları & günlük bonus erişimi',
  },
  {
    id: 'silver',
    label: 'Gümüş Sürücü',
    badgeColor: '#64748b',
    fareBonusPct: 6,
    minTrips: 5,
    minRating: 4.2,
    nextLabel: 'Altın Sürücü',
    nextTripsNeeded: 12,
    nextRatingNeeded: 4.5,
    perkSummary: '+%6 TAG tarife primi & öncelikli talep bölgesi çağrıları',
  },
  {
    id: 'gold',
    label: 'Altın Sürücü',
    badgeColor: '#d97706',
    fareBonusPct: 12,
    minTrips: 12,
    minRating: 4.5,
    nextLabel: 'Elmas Sürücü',
    nextTripsNeeded: 22,
    nextRatingNeeded: 4.7,
    perkSummary: '+%12 TAG tarife primi & öncelikli VIP transfer çağrıları',
  },
  {
    id: 'diamond',
    label: 'Elmas Sürücü',
    badgeColor: '#0284c7',
    fareBonusPct: 18,
    minTrips: 22,
    minRating: 4.7,
    perkSummary: '+%18 TAG tarife primi, yüksek VIP & müdavim bonusu',
  },
];

export function computeTagDriverTier(trips: number, rating: number, xp = 0): TagDriverTierInfo {
  const safeTrips = Math.max(0, Math.floor(trips));
  const safeRating = Math.max(1, Math.min(5, rating || 4.5));
  let tier = TAG_DRIVER_TIERS[0];
  for (const cand of TAG_DRIVER_TIERS) {
    const xpFallback = cand.id === 'silver' ? 320 : cand.id === 'gold' ? 820 : cand.id === 'diamond' ? 1650 : 0;
    const qualifies =
      (safeTrips >= cand.minTrips && safeRating >= cand.minRating) ||
      (xpFallback > 0 && xp >= xpFallback && safeRating >= cand.minRating - 0.15);
    if (qualifies) tier = cand;
  }
  return tier;
}

export const TAG_DAILY_MILESTONES: Array<{ target: number; reward: number }> = [
  { target: 3, reward: 120 },
  { target: 6, reward: 260 },
  { target: 10, reward: 480 },
];

export const TAG_LEVEL_TITLES: Array<{ level: number; minXp: number; title: string }> = [
  { level: 1, minXp: 0, title: 'Kızılay Çaylağı' },
  { level: 2, minXp: 160, title: 'Başkent Şoförü' },
  { level: 3, minXp: 380, title: 'Tunalı Müdavimi' },
  { level: 4, minXp: 680, title: 'Konfor Kaptanı' },
  { level: 5, minXp: 1050, title: 'Filo Kurucusu' },
  { level: 6, minXp: 1550, title: 'Çankaya Patronu' },
  { level: 7, minXp: 2200, title: 'Başkent İş İnsanı' },
  { level: 8, minXp: 3000, title: 'Angara Mesaisi Efsanesi' },
];

export function computeTagLevel(xp: number): { level: number; title: string; nextLevelXp: number; prevLevelXp: number } {
  let current = TAG_LEVEL_TITLES[0];
  let next = TAG_LEVEL_TITLES[1];
  for (let i = 0; i < TAG_LEVEL_TITLES.length; i++) {
    if (xp >= TAG_LEVEL_TITLES[i].minXp) {
      current = TAG_LEVEL_TITLES[i];
      next = TAG_LEVEL_TITLES[i + 1] ?? {
        level: current.level + 1,
        minXp: current.minXp + 1000,
        title: current.title,
      };
    }
  }
  return {
    level: current.level,
    title: current.title,
    nextLevelXp: next.minXp,
    prevLevelXp: current.minXp,
  };
}

// 14 Original Dealership Vehicles (7 Yellow Ankara Taxis + 7 Sleek TAG Civilian Vehicles)
// Spans all 6 categories: Economy, Standard, Comfort, Premium, Luxury & VIP!
export const VEHICLES: VehicleDef[] = [
  // ==================== SARI ANKARA TAKSİLERİ (7 MODEL) ====================
  {
    id: 'taxi_emektar',
    name: 'Emektar Sarı 06',
    plate: '06 T 0601',
    career: 'taxi',
    price: 0,
    minTagLevel: 1,
    color: '#f5be18',
    accentColor: '#1b1b1e',
    style: 'sedan',
    vehicleClass: 'economy',
    interiorLabel: 'Klasik Kumaş Kabin',
    comfortScore: 55,
    maintenancePerKm: 4,
    topSpeed: 28,
    accel: 24,
    handling: 3.1,
    nitroPower: 1.48,
    tipBonus: 0,
    description: "Ankara'nın emektar sarı taksisi. Düşük bakım maliyetiyle ayazda bile tek marşta çalışır.",
  },
  {
    id: 'taxi_ulus_klasik',
    name: 'Ulus Şehir Taksi',
    plate: '06 T 0624',
    career: 'taxi',
    price: 450,
    minTagLevel: 1,
    color: '#facc15',
    accentColor: '#1f2937',
    style: 'hatchback',
    vehicleClass: 'standard',
    interiorLabel: 'Dijital Klima · Konfor Kumaş',
    comfortScore: 66,
    maintenancePerKm: 5,
    topSpeed: 30,
    accel: 26.5,
    handling: 3.32,
    nitroPower: 1.52,
    tipBonus: 0.05,
    description: 'Dar Ulus ve Hamamönü sokaklarında kıvrak, ekonomik ilk yükseltme taksisi.',
  },
  {
    id: 'taxi_cankaya',
    name: 'Çankaya Turbo Taksi',
    plate: '06 T 1923',
    career: 'taxi',
    price: 980,
    minTagLevel: 2,
    color: '#ffcb1f',
    accentColor: '#111111',
    style: 'sport',
    vehicleClass: 'comfort',
    interiorLabel: 'Ergonomik Spor Kabin',
    comfortScore: 76,
    maintenancePerKm: 6,
    topSpeed: 32.5,
    accel: 29,
    handling: 3.48,
    nitroPower: 1.56,
    tipBonus: 0.1,
    description: 'Dikmen yokuşlarını soluksuz tırmanan seri konfor taksisi. Otel transferlerini açar.',
  },
  {
    id: 'taxi_kizilay_vip',
    name: 'Kızılay Premium Taksi',
    plate: '06 T 0006',
    career: 'taxi',
    price: 2150,
    minTagLevel: 3,
    color: '#ffd633',
    accentColor: '#22242a',
    style: 'sedan',
    vehicleClass: 'premium',
    interiorLabel: 'Siyah Deri · Akustik Yalıtım',
    comfortScore: 84,
    maintenancePerKm: 8,
    topSpeed: 34.5,
    accel: 31.5,
    handling: 3.62,
    nitroPower: 1.62,
    tipBonus: 0.16,
    description: 'Sessiz deri kabin ve temiz klima. Premium iş insanları ve Esenboğa yolcuları için ideal.',
  },
  {
    id: 'taxi_dikmen_suv',
    name: 'Dikmen Panoramik SUV Taksi',
    plate: '06 T 0645',
    career: 'taxi',
    price: 4400,
    minTagLevel: 4,
    color: '#f5b814',
    accentColor: '#18181b',
    style: 'suv',
    vehicleClass: 'luxury',
    interiorLabel: 'Panoramik Cam · Geniş Bagaj',
    comfortScore: 91,
    maintenancePerKm: 11,
    topSpeed: 35.5,
    accel: 32.5,
    handling: 3.68,
    nitroPower: 1.66,
    tipBonus: 0.2,
    description: 'Karda ve yokuşta kaya gibi sağlam lüks SUV taksi. Geniş valizli Esenboğa transferlerinin yıldızı.',
  },
  {
    id: 'taxi_baskent_makam',
    name: 'Başkent Lüks Sedan Taksi',
    plate: '06 T 0699',
    career: 'taxi',
    price: 7800,
    minTagLevel: 6,
    color: '#ffd426',
    accentColor: '#0f172a',
    style: 'vip',
    vehicleClass: 'luxury',
    interiorLabel: 'Ceviz Kaplama · Masajlı Arka Koltuk',
    comfortScore: 95,
    maintenancePerKm: 13,
    topSpeed: 37,
    accel: 34.5,
    handling: 3.78,
    nitroPower: 1.7,
    tipBonus: 0.24,
    description: 'Çankaya ve GOP protokol yolcularının gözdesi, üst segment sarı makam taksisi.',
  },
  {
    id: 'taxi_protokol_vip',
    name: 'Angara Protokol VİP Taksi',
    plate: '06 T 0001',
    career: 'taxi',
    price: 13500,
    minTagLevel: 7,
    color: '#ffe042',
    accentColor: '#111827',
    style: 'vip',
    vehicleClass: 'vip',
    interiorLabel: 'Executive VİP Lounge · Ambiyans Işık',
    comfortScore: 100,
    maintenancePerKm: 16,
    topSpeed: 38.5,
    accel: 36,
    handling: 3.88,
    nitroPower: 1.76,
    tipBonus: 0.28,
    description: 'Başkent’in zirve sarı taksisi! Maksimum konfor, prestij ve tüm VIP transfer görevleri açık.',
  },

  // ==================== TAG ÖZEL SİVİL ARAÇLARI (7 MODEL — BEYAZ / MODERN KİMLİK) ====================
  {
    id: 'tag_hatchback',
    name: 'İnci Beyaz TAG Sedan',
    plate: '06 ANK 42',
    career: 'tag',
    price: 0,
    minTagLevel: 1,
    color: '#f8fafc',
    accentColor: '#16a34a',
    style: 'sedan',
    vehicleClass: 'economy',
    tagCategory: 'economy',
    interiorLabel: 'Modern Minimal Kabin',
    comfortScore: 58,
    maintenancePerKm: 4,
    topSpeed: 28.5,
    accel: 25,
    handling: 3.3,
    nitroPower: 1.5,
    tipBonus: 0,
    description: 'Ekonomik inci beyazı sivil sedan. Sessiz, akıcı ve düşük bakım maliyetli başlangıç aracı.',
  },
  {
    id: 'tag_kizilay_city',
    name: 'Kızılay Şehir Kompakt',
    plate: '06 KZL 18',
    career: 'tag',
    price: 420,
    minTagLevel: 1,
    color: '#f1f5f9',
    accentColor: '#15803d',
    style: 'hatchback',
    vehicleClass: 'standard',
    tagCategory: 'economy',
    interiorLabel: 'Akıllı Ekran · Ferah Kabin',
    comfortScore: 68,
    maintenancePerKm: 5,
    topSpeed: 30.2,
    accel: 27,
    handling: 3.45,
    nitroPower: 1.54,
    tipBonus: 0.06,
    description: 'Şehir içi seri çağrılar için ideal standart kompakt TAG aracı.',
  },
  {
    id: 'tag_tunali_sedan',
    name: 'Tunalı Modern Sedan',
    plate: '06 TNL 88',
    career: 'tag',
    price: 920,
    minTagLevel: 2,
    color: '#ffffff',
    accentColor: '#22c55e',
    style: 'sedan',
    vehicleClass: 'comfort',
    tagCategory: 'comfort',
    interiorLabel: 'Panoramik Cam Tavan · Deri Trim',
    comfortScore: 78,
    maintenancePerKm: 6,
    topSpeed: 32,
    accel: 28.5,
    handling: 3.54,
    nitroPower: 1.58,
    tipBonus: 0.12,
    description: 'Konfor sınıfı TAG çağrılarını açan şık beyaz sedan. Yüksek yolcu puanı getirir.',
  },
  {
    id: 'tag_bahceli_sport',
    name: '7. Cadde Beyaz Coupe',
    plate: '06 BHC 07',
    career: 'tag',
    price: 1950,
    minTagLevel: 3,
    color: '#f1f5f9',
    accentColor: '#15803d',
    style: 'sport',
    vehicleClass: 'premium',
    tagCategory: 'premium',
    interiorLabel: 'Alcantara Spor Kabin · Hi-Fi Ses',
    comfortScore: 85,
    maintenancePerKm: 8,
    topSpeed: 35.5,
    accel: 34,
    handling: 3.85,
    nitroPower: 1.68,
    tipBonus: 0.16,
    description: 'Premium TAG çağrılarını açan kıvrak beyaz spor coupe! Güçlü ivmelenme ve şık duruş.',
  },
  {
    id: 'tag_cankaya_suv',
    name: 'Atakule Elektrikli Sedan',
    plate: '06 ANK 99',
    career: 'tag',
    price: 3800,
    minTagLevel: 4,
    color: '#ffffff',
    accentColor: '#16a34a',
    style: 'vip',
    vehicleClass: 'premium',
    tagCategory: 'premium',
    interiorLabel: 'Tam Sessiz Elektrikli Kabin',
    comfortScore: 90,
    maintenancePerKm: 7,
    topSpeed: 36.8,
    accel: 35,
    handling: 3.76,
    nitroPower: 1.72,
    tipBonus: 0.2,
    description: 'Düşük bakımlı sıfır emisyon elektrikli Premium sedan! Uzun Esenboğa transferlerinde çok kârlı.',
  },
  {
    id: 'tag_gop_luxury',
    name: 'GOP Executive Beyaz SUV',
    plate: '06 GOP 55',
    career: 'tag',
    price: 7400,
    minTagLevel: 6,
    color: '#f8fafc',
    accentColor: '#166534',
    style: 'suv',
    vehicleClass: 'luxury',
    tagCategory: 'premium',
    interiorLabel: 'Nappa Deri · 3 Bölgeli Klima',
    comfortScore: 95,
    maintenancePerKm: 12,
    topSpeed: 37.2,
    accel: 34.5,
    handling: 3.75,
    nitroPower: 1.72,
    tipBonus: 0.24,
    description: 'Lüks sınıf kurumsal ve diplomatik transferler için geniş beyaz Executive SUV.',
  },
  {
    id: 'tag_ankara_vip',
    name: 'Başkent VİP Limuzin Sedan',
    plate: '06 VIP 06',
    career: 'tag',
    price: 12800,
    minTagLevel: 7,
    color: '#ffffff',
    accentColor: '#15803d',
    style: 'vip',
    vehicleClass: 'vip',
    tagCategory: 'premium',
    interiorLabel: 'VİP Arka Konsol · Maksimum Yalıtım',
    comfortScore: 100,
    maintenancePerKm: 15,
    topSpeed: 38.8,
    accel: 36.5,
    handling: 3.9,
    nitroPower: 1.78,
    tipBonus: 0.28,
    description: 'Özel ulaşım şirketinin amiral gemisi! VIP transferler, kurumsal müşteriler ve üst düzey prestij.',
  },
];

export function getVehicleById(id: string): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}
