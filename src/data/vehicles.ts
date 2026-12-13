import { TagDriverTierInfo, TagVehicleCategory, VehicleDef } from '../types/game';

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
  { level: 1, minXp: 0, title: 'Emektar bir hatchback' },
  { level: 2, minXp: 160, title: 'Kızılay çaylağı' },
  { level: 3, minXp: 380, title: 'Tunalı müdavimi' },
  { level: 4, minXp: 680, title: 'Bahçeli hızlısı' },
  { level: 5, minXp: 1050, title: 'Ankara ayazı ustası' },
  { level: 6, minXp: 1550, title: 'Çankaya VİP kaptanı' },
  { level: 7, minXp: 2200, title: 'Atakule gözcüsü' },
  { level: 8, minXp: 3000, title: 'Angara Mesaisi efsanesi' },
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

export const VEHICLES: VehicleDef[] = [
  // Traditional Yellow Ankara Taxis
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
    topSpeed: 28,
    accel: 24,
    handling: 3.1,
    nitroPower: 1.48,
    tipBonus: 0,
    description: "Ankara'nın emektar sarı taksisi. Kızılay ayazında bile tek marşta çalışır.",
  },
  {
    id: 'taxi_cankaya',
    name: 'Çankaya Turbo Taksi',
    plate: '06 T 1923',
    career: 'taxi',
    price: 650,
    minTagLevel: 2,
    color: '#ffcb1f',
    accentColor: '#111111',
    style: 'sport',
    topSpeed: 32.5,
    accel: 29,
    handling: 3.45,
    nitroPower: 1.56,
    tipBonus: 0.1,
    description: 'Dikmen yokuşlarını soluksuz tırmanan seri Ankara taksisi. +%10 bahşiş.',
  },
  {
    id: 'taxi_kizilay_vip',
    name: 'Ankara VİP Taksi',
    plate: '06 T 0006',
    career: 'taxi',
    price: 1600,
    minTagLevel: 4,
    color: '#ffd633',
    accentColor: '#22242a',
    style: 'vip',
    topSpeed: 36,
    accel: 33,
    handling: 3.7,
    nitroPower: 1.65,
    tipBonus: 0.25,
    description: 'Deri koltuk, temiz klima, her yolcudan +%25 bahşiş ve güçlü nitro.',
  },

  // App-Based TAG Civilian Vehicles — Sleek White Modern Sedans (preserving green TAG interface!)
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
    tagCategory: 'economy',
    topSpeed: 28.5,
    accel: 25,
    handling: 3.3,
    nitroPower: 1.5,
    tipBonus: 0,
    description: 'Modern inci beyazı sivil sedan. Sessiz, akıcı ve Ankara sokaklarında çok şık.',
  },
  {
    id: 'tag_tunali_sedan',
    name: 'Tunalı Modern Sedan',
    plate: '06 TNL 88',
    career: 'tag',
    price: 580,
    minTagLevel: 2,
    color: '#ffffff',
    accentColor: '#22c55e',
    style: 'sedan',
    tagCategory: 'comfort',
    topSpeed: 32,
    accel: 28.5,
    handling: 3.5,
    nitroPower: 1.58,
    tipBonus: 0.12,
    description: 'Panoramik cam tavanlı beyaz konfor sedanı. Yüksek yolcu puanı ve +%12 bahşiş.',
  },
  {
    id: 'tag_bahceli_sport',
    name: '7. Cadde Beyaz Coupe Sedan',
    plate: '06 BHC 07',
    career: 'tag',
    price: 1350,
    minTagLevel: 3,
    color: '#f1f5f9',
    accentColor: '#15803d',
    style: 'sport',
    tagCategory: 'comfort',
    topSpeed: 35.5,
    accel: 34,
    handling: 3.85,
    nitroPower: 1.68,
    tipBonus: 0.18,
    description: 'Aerodinamik beyaz spor sedan! Kıvrak direksiyon ve hızlı ivmelenme.',
  },
  {
    id: 'tag_cankaya_suv',
    name: 'Atakule Elektrikli Beyaz Sedan',
    plate: '06 ANK 99',
    career: 'tag',
    price: 2300,
    minTagLevel: 5,
    color: '#ffffff',
    accentColor: '#16a34a',
    style: 'vip',
    tagCategory: 'premium',
    topSpeed: 37,
    accel: 35,
    handling: 3.75,
    nitroPower: 1.72,
    tipBonus: 0.3,
    description: 'TAG Yıldız sınıfı beyaz elektrikli sedan! +%30 bahşiş ve maksimum konfor.',
  },
];

export function getVehicleById(id: string): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}
