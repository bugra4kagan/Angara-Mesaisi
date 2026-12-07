import { VehicleDef } from '../types/game';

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

  // App-Based TAG Civilian Vehicles
  {
    id: 'tag_hatchback',
    name: 'Emektar Hatchback',
    plate: '06 ANK 42',
    career: 'tag',
    price: 0,
    minTagLevel: 1,
    color: '#5a8ec9',
    accentColor: '#e9f0f7',
    style: 'hatchback',
    topSpeed: 28.5,
    accel: 25,
    handling: 3.3,
    nitroPower: 1.5,
    tipBonus: 0,
    description: 'Az yakar, ara sokaklara kıvrak girer. TAG mesaisinin başlangıç aracı.',
  },
  {
    id: 'tag_tunali_sedan',
    name: 'Tunalı Konfor Sedan',
    plate: '06 TNL 88',
    career: 'tag',
    price: 580,
    minTagLevel: 2,
    color: '#2c4c7e',
    accentColor: '#d2e2f5',
    style: 'sedan',
    topSpeed: 32,
    accel: 28.5,
    handling: 3.5,
    nitroPower: 1.58,
    tipBonus: 0.12,
    description: 'Sessiz, şık ve dikkat çekmeyen sivil sedan. Sarı taksiler kolay fark edemez.',
  },
  {
    id: 'tag_bahceli_sport',
    name: '7. Cadde Sportback',
    plate: '06 BHC 07',
    career: 'tag',
    price: 1350,
    minTagLevel: 3,
    color: '#c93c34',
    accentColor: '#1f1f24',
    style: 'sport',
    topSpeed: 35.5,
    accel: 34,
    handling: 3.85,
    nitroPower: 1.68,
    tipBonus: 0.18,
    description: 'Kıvrak direksiyon ve hızlı çekiş! Ankara ara sokaklarının yıldızı.',
  },
  {
    id: 'tag_cankaya_suv',
    name: 'Atakule Elektrikli SUV',
    plate: '06 ANK 99',
    career: 'tag',
    price: 2300,
    minTagLevel: 5,
    color: '#edf2f4',
    accentColor: '#2563eb',
    style: 'suv',
    topSpeed: 37,
    accel: 35,
    handling: 3.75,
    nitroPower: 1.72,
    tipBonus: 0.3,
    description: 'TAG Yıldız sınıfı! Maksimum yolcu puanı, +%30 bahşiş ve düşük bakım gideri.',
  },
];

export function getVehicleById(id: string): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}
