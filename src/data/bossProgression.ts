import {
  BossCareerState,
  CareerMode,
  HiredNpcDriver,
  PropertyCategory,
  PropertyDef,
  VehicleDef,
} from '../types/game';
import { VEHICLE_CLASS_META, getVehicleById } from './vehicles';

export const BASE_GARAGE_CAPACITY = 2;
export const MAX_EXTRA_GARAGE_SLOTS = 4;
export const GARAGE_SLOT_UPGRADE_PRICES = [650, 1450, 2900, 5200];

export const TAXI_LICENSE_PRICE = 4200; // Fictional 06 T taxi plate ownership -> eliminates recurring plate rental!

export interface BusinessTierDef {
  level: number;
  title: string;
  price: number;
  driverCapacity: number;
  fareBonusPct: number;
  description: string;
}

export const TAXI_STATION_TIERS: BusinessTierDef[] = [
  {
    level: 0,
    title: 'Bağımsız Taksici',
    price: 0,
    driverCapacity: 0,
    fareBonusPct: 0,
    description: 'Niyazi Abi durağına aidat ödeyerek çalışırsın.',
  },
  {
    level: 1,
    title: 'Semt Taksi Durağı',
    price: 3200,
    driverCapacity: 2,
    fareBonusPct: 8,
    description: 'Durak aidatı sıfırlanır! 2 NPC taksi şoförü çalıştırabilirsin (+%8 durak geliri).',
  },
  {
    level: 2,
    title: 'Başkent Merkez Durağı',
    price: 7500,
    driverCapacity: 4,
    fareBonusPct: 14,
    description: '4 NPC şoför kapasitesi, öncelikli otel ve Esenboğa çağrıları (+%14 durak geliri).',
  },
  {
    level: 3,
    title: 'Angara Prestij Taksi Durağı',
    price: 15500,
    driverCapacity: 6,
    fareBonusPct: 20,
    description: '6 şoförlük tam Ankara taksi filosu! Maksimum VIP ve kurumsal çağrı akışı (+%20).',
  },
];

export const TAG_COMPANY_TIERS: BusinessTierDef[] = [
  {
    level: 0,
    title: 'Bireysel TAG Sürücüsü',
    price: 0,
    driverCapacity: 0,
    fareBonusPct: 0,
    description: 'Kendi sivil aracınla uygulama çağrılarını karşılarsın.',
  },
  {
    level: 1,
    title: 'Angara Mobilite Filosu',
    price: 2900,
    driverCapacity: 2,
    fareBonusPct: 6,
    description: 'Özel ulaşım şirketini kur! 2 NPC TAG sürücüsü işe alabilirsin (+%6 filo primi).',
  },
  {
    level: 2,
    title: 'Başkent Özel Transfer A.Ş.',
    price: 6800,
    driverCapacity: 4,
    fareBonusPct: 12,
    description: '4 sürücü kapasitesi, kurumsal & VIP transfer kontratları (+%12 filo primi).',
  },
  {
    level: 3,
    title: 'Ankara VIP Mobility Holding',
    price: 14500,
    driverCapacity: 6,
    fareBonusPct: 18,
    description: '6 sürücülük elit özel transfer şirketi! Maksimum VIP & havalimanı akışı (+%18).',
  },
];

export function getBusinessTiers(career: CareerMode): BusinessTierDef[] {
  return career === 'taxi' ? TAXI_STATION_TIERS : TAG_COMPANY_TIERS;
}

export const PROPERTY_CATEGORY_LABEL: Record<PropertyCategory, string> = {
  apartment: 'Apartman Dairesi',
  luxury_apartment: 'Lüks Daire',
  residence: 'Modern Rezidans',
  villa: 'Müstakil Villa',
};

// 7 Authentic Ankara Properties located on existing buildings inside the compact playable map!
export const ANKARA_PROPERTIES: PropertyDef[] = [
  {
    id: 'prop_dikmen_flat',
    name: 'Dikmen 1+1 Daire',
    district: 'dikmen',
    category: 'apartment',
    rentPerShift: 95,
    buyPrice: 1400,
    garageBonus: 1,
    x: -245,
    z: 840,
    description: 'Sıcak mahalle fırınına komşu, ekonomik ilk evin. +1 araçlık garaj alanı sağlar.',
  },
  {
    id: 'prop_bahceli_apt',
    name: 'Bahçelievler 2+1 Daire',
    district: 'bahcelievler',
    category: 'apartment',
    rentPerShift: 220,
    buyPrice: 2800,
    garageBonus: 2,
    x: -560,
    z: 180,
    description: '7. Cadde yakınında ferah 2+1 daire. +2 araçlık kapalı garaj kapasitesi.',
  },
  {
    id: 'prop_kizilay_apt',
    name: 'Kızılay Merkez Daire',
    district: 'kizilay',
    category: 'luxury_apartment',
    rentPerShift: 340,
    buyPrice: 4900,
    garageBonus: 2,
    x: 68,
    z: -42,
    description: 'Atatürk Bulvarı’na birkaç adım mesafede merkezi daire. Mesaiye anında başla!',
  },
  {
    id: 'prop_tunali_lux',
    name: 'Tunalı Lüks Apartman',
    district: 'tunali',
    category: 'luxury_apartment',
    rentPerShift: 480,
    buyPrice: 7800,
    garageBonus: 3,
    x: 195,
    z: 540,
    description: 'Kuğulu Park ve kafeler bölgesinde yenilenmiş lüks apartman. +3 garaj kapasitesi.',
  },
  {
    id: 'prop_cankaya_res',
    name: 'Çankaya Modern Rezidans',
    district: 'cankaya',
    category: 'residence',
    rentPerShift: 690,
    buyPrice: 12500,
    garageBonus: 4,
    x: 92,
    z: 820,
    description: 'Yüksek katlı, güvenli kapalı otoparklı prestijli Çankaya rezidansı. +4 garaj.',
  },
  {
    id: 'prop_atakule_res',
    name: 'Atakule Panoramik Rezidans',
    district: 'atakule',
    category: 'residence',
    rentPerShift: 920,
    buyPrice: 18500,
    garageBonus: 5,
    x: 118,
    z: 1030,
    description: 'Tüm Ankara manzarasına hakim modern kule rezidansı! +5 araçlık filo garajı.',
  },
  {
    id: 'prop_gop_villa',
    name: 'GOP Müstakil Villa',
    district: 'gaziosmanpasa',
    category: 'villa',
    rentPerShift: null,
    buyPrice: 29000,
    garageBonus: 6,
    x: 310,
    z: 680,
    description: 'Başkent’in zirvesinde bahçeli müstakil villa! +6 araçlık özel garaj ve patron prestiji.',
  },
];

export function getPropertyById(id: string | null | undefined): PropertyDef | null {
  if (!id) return null;
  return ANKARA_PROPERTIES.find((p) => p.id === id) ?? null;
}

export interface NpcDriverCandidate {
  id: string;
  name: string;
  career: CareerMode;
  hireCost: number;
  skill: number;
  shiftSalary: number;
  bio: string;
}

export const NPC_DRIVER_ROSTER: NpcDriverCandidate[] = [
  // Taxi NPC drivers
  { id: 'drv_taxi_kemal', name: 'Kemal Usta', career: 'taxi', hireCost: 420, skill: 0.95, shiftSalary: 68, bio: 'Ulus–Kızılay hattında 15 yıllık sakin taksici.' },
  { id: 'drv_taxi_hasan', name: 'Hasan Abi', career: 'taxi', hireCost: 620, skill: 1.08, shiftSalary: 82, bio: 'AŞTİ ve Gar yolcularını iyi bilen çalışkan şoför.' },
  { id: 'drv_taxi_yusuf', name: 'Yusuf', career: 'taxi', hireCost: 850, skill: 1.16, shiftSalary: 95, bio: 'Çankaya ve Tunalı akşam mesaisinde yüksek puanlı.' },
  { id: 'drv_taxi_omer', name: 'Ömer Kaptan', career: 'taxi', hireCost: 1150, skill: 1.24, shiftSalary: 112, bio: 'Esenboğa havalimanı transferlerinde dakik usta.' },
  { id: 'drv_taxi_erkan', name: 'Erkan', career: 'taxi', hireCost: 1450, skill: 1.3, shiftSalary: 126, bio: 'Sarsıntısız sürüşüyle VIP otel müşterilerinin favorisi.' },
  { id: 'drv_taxi_serhat', name: 'Serhat Bey', career: 'taxi', hireCost: 1800, skill: 1.36, shiftSalary: 142, bio: 'Protokol ve uzun mesafe seferlerinde lider şoför.' },

  // TAG NPC drivers
  { id: 'drv_tag_mert', name: 'Mert', career: 'tag', hireCost: 400, skill: 0.96, shiftSalary: 65, bio: 'Bahçeli–Kızılay genç ve kibar TAG sürücüsü.' },
  { id: 'drv_tag_selin', name: 'Selin', career: 'tag', hireCost: 600, skill: 1.09, shiftSalary: 80, bio: '4.9 yıldızlı düzenli ve güler yüzlü sürücü.' },
  { id: 'drv_tag_burak', name: 'Burak', career: 'tag', hireCost: 840, skill: 1.17, shiftSalary: 94, bio: 'Çankaya talep bölgelerini iyi okuyan deneyimli kaptan.' },
  { id: 'drv_tag_cansu', name: 'Cansu', career: 'tag', hireCost: 1120, skill: 1.24, shiftSalary: 110, bio: 'Premium ve kurumsal transferlerde yüksek puanlı.' },
  { id: 'drv_tag_emre', name: 'Emre', career: 'tag', hireCost: 1420, skill: 1.31, shiftSalary: 125, bio: 'Esenboğa VIP transferlerinde dakik sürücü.' },
  { id: 'drv_tag_deniz', name: 'Deniz Hanım', career: 'tag', hireCost: 1750, skill: 1.37, shiftSalary: 140, bio: 'VIP Executive filonun en yüksek puanlı kaptanı.' },
];

export interface BossMilestoneDef {
  id: string;
  title: string;
  reward: number;
  description: string;
  check: (boss: BossCareerState, unlockedVehiclesCount: number, career: CareerMode) => boolean;
}

export const BOSS_MILESTONES: BossMilestoneDef[] = [
  {
    id: 'ms_first_upgrade_car',
    title: 'İlk Galeri Aracı',
    reward: 250,
    description: 'Kendi paranla ilk yeni aracını satın al.',
    check: (_boss, count) => count >= 2,
  },
  {
    id: 'ms_first_home',
    title: 'Ankara’da İlk Ev',
    reward: 350,
    description: 'Bir daire kirala veya satın al.',
    check: (boss) => boss.ownedPropertyIds.length > 0 || Boolean(boss.rentedPropertyId),
  },
  {
    id: 'ms_business_founder',
    title: 'Patronluğa İlk Adım',
    reward: 650,
    description: 'Özel Taksi Durağı veya TAG Şirketi kur (veya 06 T Plaka al).',
    check: (boss, _c, career) => boss.businessLevel >= 1 || (career === 'taxi' && boss.ownsTaxiLicense),
  },
  {
    id: 'ms_fleet_three',
    title: '3 Araçlık Filo',
    reward: 900,
    description: 'Kariyerinde en az 3 araca sahip ol ve 2 şoför çalıştır.',
    check: (boss, count) => count >= 3 && boss.hiredDrivers.length >= 2,
  },
  {
    id: 'ms_luxury_home',
    title: 'Çankaya Rezidansı / Villa',
    reward: 1600,
    description: 'Bir modern rezidans veya GOP müstakil villa satın al.',
    check: (boss) =>
      boss.ownedPropertyIds.some((id) => {
        const p = getPropertyById(id);
        return p?.category === 'residence' || p?.category === 'villa';
      }),
  },
  {
    id: 'ms_ankara_boss',
    title: 'Başkent Patronu',
    reward: 2800,
    description: 'İşletmeni 3. seviyeye çıkar ve en az 4 şoförlü filo kur.',
    check: (boss) => boss.businessLevel >= 3 && boss.hiredDrivers.length >= 4,
  },
];

export function createDefaultBossState(career: CareerMode): BossCareerState {
  return {
    ownedPropertyIds: [],
    rentedPropertyId: null,
    homePropertyId: null,
    extraGarageSlots: 0,
    ownsTaxiLicense: false,
    businessLevel: 0,
    businessName: career === 'taxi' ? '06 Özel Taksi Durağı' : 'Angara Mobilite Filosu',
    hiredDrivers: [],
    businessTotalNet: 0,
    claimedMilestones: [],
  };
}

export function hydrateBossState(career: CareerMode, raw?: Partial<BossCareerState> | null): BossCareerState {
  const def = createDefaultBossState(career);
  if (!raw || typeof raw !== 'object') return def;
  const ownedPropertyIds = Array.isArray(raw.ownedPropertyIds)
    ? Array.from(new Set(raw.ownedPropertyIds.filter((id) => Boolean(getPropertyById(id)))))
    : [];
  const rentedPropertyId =
    typeof raw.rentedPropertyId === 'string' && getPropertyById(raw.rentedPropertyId) && !ownedPropertyIds.includes(raw.rentedPropertyId)
      ? raw.rentedPropertyId
      : null;
  const homeCandidate = typeof raw.homePropertyId === 'string' ? raw.homePropertyId : null;
  const homePropertyId =
    homeCandidate && (ownedPropertyIds.includes(homeCandidate) || rentedPropertyId === homeCandidate)
      ? homeCandidate
      : ownedPropertyIds[ownedPropertyIds.length - 1] ?? rentedPropertyId ?? null;
  const hiredDrivers: HiredNpcDriver[] = Array.isArray(raw.hiredDrivers)
    ? raw.hiredDrivers
        .filter((d) => d && typeof d.id === 'string' && typeof d.assignedVehicleId === 'string' && d.career === career)
        .slice(0, 6)
        .map((d) => ({
          id: d.id,
          name: typeof d.name === 'string' ? d.name : 'Şoför',
          career,
          assignedVehicleId: d.assignedVehicleId,
          skill: typeof d.skill === 'number' && Number.isFinite(d.skill) ? Math.max(0.8, Math.min(1.4, d.skill)) : 1.0,
          shiftSalary: typeof d.shiftSalary === 'number' && Number.isFinite(d.shiftSalary) ? Math.max(40, d.shiftSalary) : 70,
          totalEarned: typeof d.totalEarned === 'number' && Number.isFinite(d.totalEarned) ? d.totalEarned : 0,
        }))
    : [];

  return {
    ownedPropertyIds,
    rentedPropertyId,
    homePropertyId,
    extraGarageSlots:
      typeof raw.extraGarageSlots === 'number' && Number.isFinite(raw.extraGarageSlots)
        ? Math.max(0, Math.min(MAX_EXTRA_GARAGE_SLOTS, Math.floor(raw.extraGarageSlots)))
        : 0,
    ownsTaxiLicense: career === 'taxi' && Boolean(raw.ownsTaxiLicense),
    businessLevel:
      typeof raw.businessLevel === 'number' && Number.isFinite(raw.businessLevel)
        ? Math.max(0, Math.min(3, Math.floor(raw.businessLevel)))
        : 0,
    businessName: typeof raw.businessName === 'string' && raw.businessName.trim() ? raw.businessName.trim() : def.businessName,
    hiredDrivers,
    businessTotalNet:
      typeof raw.businessTotalNet === 'number' && Number.isFinite(raw.businessTotalNet) ? raw.businessTotalNet : 0,
    claimedMilestones: Array.isArray(raw.claimedMilestones)
      ? Array.from(new Set(raw.claimedMilestones.filter((m) => typeof m === 'string')))
      : [],
  };
}

export function computeGarageCapacity(boss: BossCareerState): number {
  let maxPropBonus = 0;
  for (const id of boss.ownedPropertyIds) {
    const p = getPropertyById(id);
    if (p && p.garageBonus > maxPropBonus) maxPropBonus = p.garageBonus;
  }
  if (boss.rentedPropertyId) {
    const rp = getPropertyById(boss.rentedPropertyId);
    if (rp && rp.garageBonus > maxPropBonus) maxPropBonus = rp.garageBonus;
  }
  return BASE_GARAGE_CAPACITY + maxPropBonus + boss.extraGarageSlots;
}

export function getNextGarageUpgradeCost(boss: BossCareerState): number | null {
  if (boss.extraGarageSlots >= MAX_EXTRA_GARAGE_SLOTS) return null;
  return GARAGE_SLOT_UPGRADE_PRICES[boss.extraGarageSlots] ?? null;
}

export function getAvailableFleetVehicles(
  career: CareerMode,
  unlockedVehicles: string[],
  activeVehicleId: string,
  hiredDrivers: HiredNpcDriver[]
): VehicleDef[] {
  const prefix = career === 'taxi' ? 'taxi_' : 'tag_';
  const assigned = new Set(hiredDrivers.map((d) => d.assignedVehicleId));
  return unlockedVehicles
    .filter((id) => id.startsWith(prefix) && id !== activeVehicleId && !assigned.has(id))
    .map((id) => getVehicleById(id));
}

export interface BusinessShiftSettlement {
  gross: number;
  salaries: number;
  maintenance: number;
  net: number;
  activeDrivers: number;
}

/**
 * Balanced, anti-inflation shift-only NPC fleet settlement (called every 2 active in-game shift hours!).
 * NEVER produces unlimited passive income: requires active shifts, caps per-driver net payout,
 * and scales cleanly with vehicle class, driver skill, and station/company tier.
 */
export function computeBusinessShiftSettlement(
  career: CareerMode,
  boss: BossCareerState,
  unlockedVehicles: string[],
  activeVehicleId: string
): BusinessShiftSettlement {
  if (boss.businessLevel <= 0 || boss.hiredDrivers.length === 0) {
    return { gross: 0, salaries: 0, maintenance: 0, net: 0, activeDrivers: 0 };
  }
  const tier = getBusinessTiers(career)[Math.min(3, boss.businessLevel)] ?? getBusinessTiers(career)[0];
  const tierMult = 1 + tier.fareBonusPct / 100;
  const ownedSet = new Set(unlockedVehicles);

  let gross = 0;
  let salaries = 0;
  let maintenance = 0;
  let activeDrivers = 0;

  for (const drv of boss.hiredDrivers) {
    if (activeDrivers >= tier.driverCapacity) break;
    // Driver needs a valid owned vehicle that isn't currently being driven by the player!
    if (!ownedSet.has(drv.assignedVehicleId) || drv.assignedVehicleId === activeVehicleId) continue;
    const veh = getVehicleById(drv.assignedVehicleId);
    const clsMeta = VEHICLE_CLASS_META[veh.vehicleClass ?? 'economy'];

    // ~170..320 TL gross per 2 in-game shift hours per driver, minus realistic salary & maintenance
    const drvGross = Math.round(165 * clsMeta.fareMultiplier * drv.skill * tierMult);
    const drvSalary = Math.round(drv.shiftSalary * 0.72);
    const drvMaint = Math.round((veh.maintenancePerKm ?? 6) * 4.5);
    // Guarantee sane bounded net payout per driver per 2h tick (35..175 TL) — never exploitable!
    const rawNet = drvGross - drvSalary - drvMaint;
    const boundedNet = Math.max(25, Math.min(175, rawNet));
    const adjustedGross = boundedNet + drvSalary + drvMaint;

    gross += adjustedGross;
    salaries += drvSalary;
    maintenance += drvMaint;
    activeDrivers++;
  }

  return {
    gross,
    salaries,
    maintenance,
    net: gross - salaries - maintenance,
    activeDrivers,
  };
}

export function claimEligibleBossMilestones(
  career: CareerMode,
  boss: BossCareerState,
  unlockedVehicles: string[]
): { totalReward: number; newlyClaimed: BossMilestoneDef[] } {
  const prefix = career === 'taxi' ? 'taxi_' : 'tag_';
  const careerVehCount = unlockedVehicles.filter((id) => id.startsWith(prefix)).length;
  let totalReward = 0;
  const newlyClaimed: BossMilestoneDef[] = [];
  for (const ms of BOSS_MILESTONES) {
    if (boss.claimedMilestones.includes(ms.id)) continue;
    if (ms.check(boss, careerVehCount, career)) {
      boss.claimedMilestones.push(ms.id);
      totalReward += ms.reward;
      newlyClaimed.push(ms);
    }
  }
  return { totalReward, newlyClaimed };
}
