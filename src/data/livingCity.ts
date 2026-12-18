import {
  BossCareerState,
  CarWashDef,
  DistrictId,
  FuelStationDef,
  RoadEventState,
  TimeOfDayActivity,
  VehicleDef,
  WeatherMood,
} from '../types/game';
import { worldDistToKm } from './mapScale';
import { VEHICLE_CLASS_META } from './vehicles';

// ==================== 1. ANKARA FUEL STATIONS (ANGARA PETROL · VERIFIED ROADSIDE LOTS) ====================
export const FUEL_STATIONS: FuelStationDef[] = [
  {
    id: 'fuel_sihhiye_merkez',
    name: 'Sıhhiye Angara Petrol',
    district: 'sihhiye',
    x: 3.1,
    z: -244.6,
    rot: 3.014,
    entryX: 3.8,
    entryZ: -250.2,
    pricePerPct: 0.62,
    description: 'Celal Bayar Bulvarı üzerinde 7/24 açık hızlı yakıt istasyonu ve market.',
  },
  {
    id: 'fuel_cankaya_bulvar',
    name: 'Çankaya Angara Petrol',
    district: 'cankaya',
    x: 149.5,
    z: 626.7,
    rot: -1.503,
    entryX: 143.8,
    entryZ: 627.1,
    pricePerPct: 0.66,
    description: 'Atatürk Bulvarı üzerinde Tunalı ve Çankaya güzergâhında tam servis istasyon.',
  },
  {
    id: 'fuel_ostim_sanayi',
    name: 'OSTİM Sanayi Angara Petrol',
    district: 'ostim',
    x: -632.0,
    z: -326.9,
    rot: 1.689,
    entryX: -626.4,
    entryZ: -327.5,
    pricePerPct: 0.54,
    description: 'Mareşal Fevzi Çakmak Caddesi üzerinde sanayinin en ekonomik istasyonu.',
  },
  {
    id: 'fuel_asti_konya_yolu',
    name: 'AŞTİ Angara Petrol',
    district: 'asti',
    x: -424.6,
    z: 173.3,
    rot: -3.095,
    entryX: -424.9,
    entryZ: 167.6,
    pricePerPct: 0.6,
    description: 'İsmet İnönü Bulvarı üzerinde otogar ve Bahçelievler çıkışında geniş pompalı istasyon.',
  },
  {
    id: 'fuel_dikmen_vadi',
    name: 'Dikmen Vadi Angara Petrol',
    district: 'dikmen',
    x: -233.9,
    z: 827.2,
    rot: 2.74,
    entryX: -231.7,
    entryZ: 821.9,
    pricePerPct: 0.61,
    description: 'Mesnevi Caddesi üzerinde Dikmen yokuşu öncesi hızlı dolum ve market.',
  },
  {
    id: 'fuel_esenboga_yolu',
    name: 'Esenboğa Yolu Angara Petrol',
    district: 'esenboga',
    x: 262.1,
    z: -761.1,
    rot: -0.022,
    entryX: 262.0,
    entryZ: -755.4,
    pricePerPct: 0.64,
    description: 'Hacı Bayram Bulvarı üzerinde havalimanı hattı 7/24 açık yakıt istasyonu.',
  },
  {
    id: 'fuel_hipodrom',
    name: 'Hipodrom Angara Petrol',
    district: 'esenboga',
    x: -563.5,
    z: -828.5,
    rot: -0.696,
    entryX: -567.2,
    entryZ: -824.1,
    pricePerPct: 0.58,
    description: 'Hipodrom Caddesi üzerinde kuzeybatı hattının geniş istasyonu.',
  },
  {
    id: 'fuel_malazgirt',
    name: 'Malazgirt Angara Petrol',
    district: 'dikmen',
    x: -791.3,
    z: 1155.4,
    rot: 3.045,
    entryX: -790.7,
    entryZ: 1149.7,
    pricePerPct: 0.57,
    description: '1071 Malazgirt Bulvarı üzerinde güneybatı yolunun istasyonu.',
  },
  {
    id: 'fuel_cemal_gursel',
    name: 'Kurtuluş Angara Petrol',
    district: 'kurtulus',
    x: 492.7,
    z: -290.6,
    rot: -2.421,
    entryX: 489,
    entryZ: -294.8,
    pricePerPct: 0.61,
    description: 'Cemal Gürsel Caddesi üzerinde Kurtuluş ve Cebeci çıkışında.',
  },
  {
    id: 'fuel_ziaur_rahman',
    name: 'Yıldız Angara Petrol',
    district: 'cankaya',
    x: 323.2,
    z: 1166,
    rot: 1.442,
    entryX: 328.8,
    entryZ: 1166.7,
    pricePerPct: 0.65,
    description: 'Ziaur Rahman Caddesi üzerinde Çankaya’nın güney istasyonu.',
  },
  {
    id: 'fuel_turkocagi',
    name: 'Türkocağı Angara Petrol',
    district: 'dikmen',
    x: -795.3,
    z: 580.7,
    rot: -1.97,
    entryX: -800.6,
    entryZ: 578.5,
    pricePerPct: 0.59,
    description: 'Türkocağı Caddesi üzerinde batı mahallelerinin istasyonu.',
  },
];

// ==================== 2. ANKARA CAR WASHES (VERIFIED ROADSIDE LOTS) ====================
export const CAR_WASHES: CarWashDef[] = [
  {
    id: 'wash_kizilay_bahceli',
    name: 'Bahçeli Köpüklü Oto Yıkama',
    district: 'bahcelievler',
    x: -367.7,
    z: 178.8,
    rot: 2.856,
    entryX: -366.5,
    entryZ: 174.8,
    standardPrice: 28,
    fullPrice: 48,
    description: 'Hızlı dış yıkama ve iç süpürme; yağmur çamuruna kesin çözüm.',
  },
  {
    id: 'wash_cankaya_detail',
    name: 'Çankaya Parlak Oto Kuaför',
    district: 'cankaya',
    x: 176.5,
    z: 548.2,
    rot: -1.658,
    entryX: 172.4,
    entryZ: 547.8,
    standardPrice: 32,
    fullPrice: 54,
    description: 'Tunalı Hilmi üzerinde VIP ve kurumsal yolcular için mis kokulu detaylı temizlik.',
  },
  {
    id: 'wash_ostim_tazyik',
    name: 'OSTİM Ekonomik Oto Yıkama',
    district: 'ostim',
    x: -587.1,
    z: -436.5,
    rot: 0.404,
    entryX: -585.5,
    entryZ: -432.6,
    standardPrice: 22,
    fullPrice: 38,
    description: 'Dögol Caddesi üzerinde sanayi tarifesiyle uygun fiyatlı tazyikli yıkama.',
  },
  {
    id: 'wash_ulus_gar',
    name: 'Ulus & Gar Hızlı Yıkama',
    district: 'ulus',
    x: -37.3,
    z: -476.8,
    rot: -0.076,
    entryX: -37.6,
    entryZ: -472.6,
    standardPrice: 26,
    fullPrice: 44,
    description: 'Talatpaşa Bulvarı üzerinde tarihi merkez ve Gar çevresinde 5 dakikada pırıl pırıl araç.',
  },
];

// ==================== 3. PERSISTENT VEHICLE METRIC HELPERS (0..100%) ====================
export function clampPercent(val: number, fallback = 100): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(100, val));
}

export function getVehicleFuel(boss: BossCareerState | undefined | null, vehicleId: string): number {
  const raw = boss?.vehicleFuel?.[vehicleId];
  return typeof raw === 'number' && Number.isFinite(raw) ? clampPercent(raw, 100) : 100;
}

export function getVehicleMaintenance(boss: BossCareerState | undefined | null, vehicleId: string): number {
  const raw = boss?.vehicleMaintenance?.[vehicleId];
  return typeof raw === 'number' && Number.isFinite(raw) ? clampPercent(raw, 100) : 100;
}

export function getVehicleCleanliness(boss: BossCareerState | undefined | null, vehicleId: string): number {
  const raw = boss?.vehicleCleanliness?.[vehicleId];
  return typeof raw === 'number' && Number.isFinite(raw) ? clampPercent(raw, 100) : 100;
}

// ==================== 4. FUEL CONSUMPTION, REFUEL & ROADSIDE RECOVERY ====================
export interface VehicleFuelProfile {
  perKmPct: number;
  idlePerSecPct: number;
  accelMultiplier: number;
  nitroMultiplier: number;
  tankLiters: number;
}

/**
 * Vehicle-specific consumption profile driven strictly by the actual vehicle model/class,
 * NOT career type (identical physics rules for Taxi & TAG).
 */
export function getVehicleFuelProfile(veh: VehicleDef): VehicleFuelProfile {
  const classFallback: Record<string, { perKm: number; liters: number }> = {
    economy: { perKm: 5.3, liters: 45 },
    standard: { perKm: 5.5, liters: 46 },
    comfort: { perKm: 6.4, liters: 52 },
    premium: { perKm: 7.4, liters: 56 },
    luxury: { perKm: 8.8, liters: 66 },
    vip: { perKm: 9.7, liters: 72 },
  };
  const fb = classFallback[veh.vehicleClass ?? 'economy'] ?? classFallback.economy;
  const perKmPct = veh.fuelConsumptionPerKm ?? fb.perKm;
  const tankLiters = veh.tankCapacityL ?? fb.liters;
  return {
    perKmPct,
    idlePerSecPct: 0.0075 * (perKmPct / 5.4),
    accelMultiplier: veh.style === 'sport' || veh.style === 'suv' ? 1.24 : 1.16,
    nitroMultiplier: 2.25,
    tankLiters,
  };
}

/**
 * Moderate mechanical maintenance impact on fuel economy and acceleration.
 * Healthy (>= 60%) = 0 penalty; degrades gently down to +28% fuel use & -18% accel at 0%.
 */
export function getMaintenancePerformanceImpact(maintenancePct: number): {
  fuelEconomyMult: number;
  accelMult: number;
  statusLabel: string;
} {
  const m = clampPercent(maintenancePct, 100);
  if (m >= 60) {
    return { fuelEconomyMult: 1.0, accelMult: 1.0, statusLabel: 'İyi' };
  }
  const deficit = (60 - m) / 60; // 0..1
  return {
    fuelEconomyMult: Number((1 + deficit * 0.28).toFixed(3)),
    accelMult: Number((1 - deficit * 0.18).toFixed(3)),
    statusLabel: m <= 25 ? 'Kritik Bakım' : 'Bakım Gerekli',
  };
}

export function computeFuelStepDrain(params: {
  vehicle: VehicleDef;
  movedWorldUnits: number;
  dt: number;
  throttle: number;
  nitroActive: boolean;
  maintenancePct: number;
}): number {
  const { vehicle, movedWorldUnits, dt, throttle, nitroActive, maintenancePct } = params;
  const prof = getVehicleFuelProfile(vehicle);
  const maint = getMaintenancePerformanceImpact(maintenancePct);
  const kmMoved = worldDistToKm(movedWorldUnits);

  let driveDrain = kmMoved * prof.perKmPct;
  if (throttle > 0.35) {
    driveDrain *= 1 + (prof.accelMultiplier - 1) * Math.min(1, throttle);
  }
  if (nitroActive) {
    driveDrain *= prof.nitroMultiplier;
    driveDrain += dt * 0.22; // crisp extra burst draw during 4s Nitro
  }
  const idleDrain = Math.max(0, dt) * prof.idlePerSecPct;
  return (driveDrain + idleDrain) * maint.fuelEconomyMult;
}

export const ROADSIDE_FUEL_PAID_PCT = 35;
export const ROADSIDE_FUEL_FREE_PCT = 22;

export function computeRefuelQuote(
  vehicle: VehicleDef,
  currentFuelPct: number,
  mode: 'partial_25' | 'partial_50' | 'full' | 'roadside_paid' | 'roadside_free',
  stationPricePerPct = 0.62
): { addedPct: number; targetFuel: number; cost: number; litersAdded: number; tankLiters: number; pricePerLiter: number } {
  const cur = clampPercent(currentFuelPct, 100);
  const tankLiters = getVehicleFuelProfile(vehicle).tankLiters;
  const tankScale = Math.max(0.9, Math.min(1.45, tankLiters / 48));
  const pricePerLiter = Math.round(((stationPricePerPct * tankScale * 100) / tankLiters) * 100) / 100;

  if (mode === 'roadside_free') {
    const target = Math.max(cur, ROADSIDE_FUEL_FREE_PCT);
    const addedPct = Math.max(0, Math.round((target - cur) * 10) / 10);
    const litersAdded = Math.round(((addedPct / 100) * tankLiters) * 10) / 10;
    return { addedPct, targetFuel: target, cost: 0, litersAdded, tankLiters, pricePerLiter: 0 };
  }
  if (mode === 'roadside_paid') {
    const added = Math.min(100 - cur, ROADSIDE_FUEL_PAID_PCT);
    const target = Math.min(100, cur + added);
    const cost = Math.max(24, Math.round(added * 0.92 * tankScale + 12));
    const litersAdded = Math.round(((added / 100) * tankLiters) * 10) / 10;
    const mobilePerLiter = litersAdded > 0 ? Math.round((cost / litersAdded) * 100) / 100 : pricePerLiter;
    return { addedPct: Math.round(added * 10) / 10, targetFuel: target, cost, litersAdded, tankLiters, pricePerLiter: mobilePerLiter };
  }

  const missing = Math.max(0, 100 - cur);
  if (missing <= 0.5) {
    return { addedPct: 0, targetFuel: 100, cost: 0, litersAdded: 0, tankLiters, pricePerLiter };
  }

  const desiredAdd = mode === 'partial_25' ? 25 : mode === 'partial_50' ? 50 : missing;
  const addedPct = Math.min(missing, desiredAdd);
  const targetFuel = Math.min(100, cur + addedPct);
  const litersAdded = Math.round(((addedPct / 100) * tankLiters) * 10) / 10;
  // Balanced pricing: full starter tank ~₺58–₺65; partial +25% ~₺15–₺18
  const cost = Math.max(8, Math.round(addedPct * stationPricePerPct * tankScale));
  return { addedPct: Math.round(addedPct * 10) / 10, targetFuel, cost, litersAdded, tankLiters, pricePerLiter };
}

// ==================== 5. MECHANICAL MAINTENANCE WEAR & SERVICE QUOTE ====================
export function computeMaintenanceWear(params: {
  vehicle: VehicleDef;
  movedWorldUnits: number;
  nitroActive: boolean;
  weather: WeatherMood;
}): number {
  const kmMoved = worldDistToKm(params.movedWorldUnits);
  if (kmMoved <= 0) return 0;
  const maintFactor = Math.max(0.85, Math.min(1.65, (params.vehicle.maintenancePerKm ?? 5) / 5.5));
  const weatherMult =
    params.weather === 'snow_heavy' ? 1.25 : params.weather === 'rain' || params.weather === 'snow_light' ? 1.12 : 1.0;
  const nitroMult = params.nitroActive ? 1.35 : 1.0;
  // ~1.7%..2.8% per km -> lasts ~35–55 km per full service (smooth & fair!)
  return kmMoved * 1.75 * maintFactor * weatherMult * nitroMult;
}

export function computeMaintenanceServiceQuote(
  vehicle: VehicleDef,
  currentMaintenancePct: number,
  mode: 'partial' | 'full',
  discountPct = 0
): { cost: number; targetMaintenance: number; restoredPoints: number } {
  const cur = clampPercent(currentMaintenancePct, 100);
  const missing = Math.max(0, 100 - cur);
  if (missing <= 0.5) return { cost: 0, targetMaintenance: 100, restoredPoints: 0 };

  const restoredPoints = mode === 'partial' ? Math.min(missing, Math.max(30, Math.round(missing * 0.55))) : missing;
  const targetMaintenance = Math.min(100, cur + restoredPoints);
  const clsMult = VEHICLE_CLASS_META[vehicle.vehicleClass ?? 'economy']?.fareMultiplier ?? 1.0;
  // Balanced: full 0->100% service ~₺75 starter, ~₺135 VIP; OSTİM -20% applies!
  const basePerPoint = 0.78 * Math.pow(clsMult, 1.3);
  const disc = Math.max(0.65, 1 - discountPct / 100);
  const cost = Math.max(15, Math.round(restoredPoints * basePerPoint * disc));
  return { cost, targetMaintenance, restoredPoints: Math.round(restoredPoints * 10) / 10 };
}

// ==================== 6. CLEANLINESS ACCUMULATION, CAR WASH & PASSENGER EFFECTS ====================
export function getWeatherCityEffect(weather: WeatherMood): {
  demandMult: number;
  trafficSpeedMult: number;
  dirtRateMult: number;
  comfortRequestBoost: number;
  label: string;
} {
  switch (weather) {
    case 'rain':
      return {
        demandMult: 1.28,
        trafficSpeedMult: 0.88,
        dirtRateMult: 3.1,
        comfortRequestBoost: 0.12,
        label: 'Yağmurlu (Yüksek Talep)',
      };
    case 'snow_heavy':
      return {
        demandMult: 1.25,
        trafficSpeedMult: 0.7,
        dirtRateMult: 3.8,
        comfortRequestBoost: 0.3,
        label: 'Yoğun Kar (Temkinli Trafik)',
      };
    case 'snow_light':
      return {
        demandMult: 1.18,
        trafficSpeedMult: 0.78,
        dirtRateMult: 3.0,
        comfortRequestBoost: 0.22,
        label: 'Karlı (Temkinli Trafik)',
      };
    case 'fog':
      return {
        demandMult: 1.1,
        trafficSpeedMult: 0.76,
        dirtRateMult: 1.6,
        comfortRequestBoost: 0.14,
        label: 'Sisli (Düşük Görüş)',
      };
    case 'ayaz':
      return {
        demandMult: 1.14,
        trafficSpeedMult: 0.9,
        dirtRateMult: 1.45,
        comfortRequestBoost: 0.18,
        label: 'Ankara Ayazı',
      };
    case 'cloudy':
      return {
        demandMult: 1.03,
        trafficSpeedMult: 0.98,
        dirtRateMult: 1.15,
        comfortRequestBoost: 0.04,
        label: 'Parçalı Bulutlu',
      };
    default:
      return {
        demandMult: 1.0,
        trafficSpeedMult: 1.0,
        dirtRateMult: 1.0,
        comfortRequestBoost: 0,
        label: 'Açık Hava',
      };
  }
}

export function computeCleanlinessLoss(params: {
  movedWorldUnits: number;
  dt: number;
  weather: WeatherMood;
}): number {
  const kmMoved = worldDistToKm(params.movedWorldUnits);
  const wx = getWeatherCityEffect(params.weather);
  const driveDirt = kmMoved * 1.65 * wx.dirtRateMult;
  // Gentle splash/rain settling even at low speed in rain/snow
  const ambientWeatherDirt =
    params.weather === 'rain' || params.weather === 'snow_heavy'
      ? Math.max(0, params.dt) * 0.045
      : params.weather === 'snow_light'
      ? Math.max(0, params.dt) * 0.025
      : 0;
  return driveDirt + ambientWeatherDirt;
}

export function computeCarWashQuote(
  vehicle: VehicleDef,
  currentCleanlinessPct: number,
  mode: 'standard' | 'full',
  wash?: CarWashDef | null
): { cost: number; targetCleanliness: number } {
  const cur = clampPercent(currentCleanlinessPct, 100);
  if (cur >= 98) return { cost: 0, targetCleanliness: 100 };
  const sizeMult = vehicle.style === 'suv' || vehicle.style === 'vip' ? 1.2 : 1.0;
  const baseStd = wash?.standardPrice ?? 28;
  const baseFull = wash?.fullPrice ?? 48;
  if (mode === 'standard') {
    return {
      cost: Math.round(baseStd * sizeMult),
      targetCleanliness: Math.min(100, cur + 55),
    };
  }
  return {
    cost: Math.round(baseFull * sizeMult),
    targetCleanliness: 100,
  };
}

export function evaluateCleanlinessPassengerEffect(cleanlinessPct: number): {
  satisfactionDelta: number;
  tier: 'sparkling' | 'normal' | 'dirty';
  comment: string | null;
} {
  const c = clampPercent(cleanlinessPct, 100);
  if (c >= 82) {
    const lines = [
      'Maşallah araban pırıl pırıl, yeni mi yıkattın kaptan?',
      'İçi de dışı da tertemizmiş, böyle bakımlı araca binmek keyif veriyor.',
      'Ellerine sağlık, araba mis gibi tertemiz kokuyor!',
    ];
    return {
      satisfactionDelta: 4,
      tier: 'sparkling',
      comment: lines[Math.floor(Math.random() * lines.length)],
    };
  }
  if (c <= 35) {
    const lines = [
      'Araba bayağı çamur olmuş kaptan, Ankara havası fena vurmuş.',
      'Camlar biraz tozlanmış sanki, müsait olunca bir oto yıkamaya uğrasan iyi olur.',
      'OSTİM yolundan mı geldin kaptan, araba epey kirlenmiş gibi.',
    ];
    return {
      satisfactionDelta: c <= 15 ? -8 : -5,
      tier: 'dirty',
      comment: lines[Math.floor(Math.random() * lines.length)],
    };
  }
  return { satisfactionDelta: 0, tier: 'normal', comment: null };
}

// ==================== 7. TIME-OF-DAY LIVING ANKARA SCHEDULE (7 WINDOWS) ====================
export function getTimeOfDayActivity(timeMinutes: number): TimeOfDayActivity {
  const hr = ((timeMinutes % 1440) + 1440) % 1440 / 60;
  if (hr >= 6 && hr < 9) {
    return {
      id: 'morning_commute',
      label: 'Sabah İşe Gidiş (06:00–09:00)',
      shortLabel: 'sabah yoğun',
      trafficDelta: 2,
      demandMult: 1.25,
      fareMult: 1.08,
      hotDistricts: ['kizilay', 'cankaya', 'ostim', 'dikmen', 'sihhiye'],
      preferredPersonalities: ['civil_servant', 'worker', 'business', 'student'],
    };
  }
  if (hr >= 9 && hr < 12) {
    return {
      id: 'business_shop',
      label: 'İş & Alışveriş (09:00–12:00)',
      shortLabel: 'iş saati',
      trafficDelta: 0,
      demandMult: 1.08,
      fareMult: 1.0,
      hotDistricts: ['kizilay', 'cankaya', 'tunali', 'ulus', 'sihhiye'],
      preferredPersonalities: ['business', 'civil_servant', 'auntie', 'retiree', 'tourist'],
    };
  }
  if (hr >= 12 && hr < 14) {
    return {
      id: 'lunch',
      label: 'Öğle Hareketi (12:00–14:00)',
      shortLabel: 'öğle canlı',
      trafficDelta: 1,
      demandMult: 1.15,
      fareMult: 1.04,
      hotDistricts: ['kizilay', 'tunali', 'bahcelievler', 'sihhiye', 'ulus'],
      preferredPersonalities: ['business', 'civil_servant', 'student', 'talkative'],
    };
  }
  if (hr >= 14 && hr < 17) {
    return {
      id: 'university_shop',
      label: 'Üniversite & Alışveriş (14:00–17:00)',
      shortLabel: 'kampüs & çarşı',
      trafficDelta: 1,
      demandMult: 1.18,
      fareMult: 1.05,
      hotDistricts: ['bahcelievler', 'besevler', 'kizilay', 'tunali', 'ulus'],
      preferredPersonalities: ['student', 'artist', 'auntie', 'tourist'],
    };
  }
  if (hr >= 17 && hr < 20) {
    return {
      id: 'evening_rush',
      label: 'Akşam İş Çıkışı (17:00–20:00)',
      shortLabel: 'akşam yoğun',
      trafficDelta: 3,
      demandMult: 1.32,
      fareMult: 1.12,
      hotDistricts: ['kizilay', 'ostim', 'dikmen', 'cankaya', 'asti'],
      preferredPersonalities: ['worker', 'civil_servant', 'business', 'impatient'],
    };
  }
  if (hr >= 20 && hr < 24) {
    return {
      id: 'nightlife',
      label: 'Restoran, Konser & Sosyal (20:00–00:00)',
      shortLabel: 'akşam sosyal',
      trafficDelta: 0,
      demandMult: 1.2,
      fareMult: 1.1,
      hotDistricts: ['tunali', 'bahcelievler', 'cankaya', 'sihhiye', 'gaziosmanpasa'],
      preferredPersonalities: ['night_owl', 'artist', 'vip', 'football_fan', 'talkative'],
    };
  }
  return {
    id: 'late_night',
    label: 'Gece, Havalimanı & Otel (00:00–06:00)',
    shortLabel: 'gece sakin',
    trafficDelta: -4,
    demandMult: 0.94,
    fareMult: 1.18,
    hotDistricts: ['esenboga', 'asti', 'cankaya', 'gaziosmanpasa', 'gar'],
    preferredPersonalities: ['traveler', 'tourist', 'vip', 'night_owl'],
  };
}

// ==================== 8. EXTENDED DISTRICT & LIVING ANKARA EVENTS ====================
export const LIVING_DISTRICT_EVENTS: Array<Omit<RoadEventState, 'endsAt'> & { preferredHours?: [number, number] }> = [
  {
    id: 'ev_kizilay_shop',
    kind: 'district',
    title: 'Kızılay Çarşı & Ofis Yoğunluğu!',
    shortLabel: '🛍️ Kızılay Hareketli',
    description: 'Atatürk Bulvarı ve AVM çıkışlarında ofis ve alışveriş talebi +%24 arttı!',
    district: 'kizilay',
    targetDistrict: 'kizilay',
    trafficBoost: 0.2,
    demandBoost: 0.36,
    fareBoost: 1.22,
    preferredHours: [9, 19],
  },
  {
    id: 'ev_ostim_shift',
    kind: 'district',
    title: 'OSTİM Vardiya Değişimi!',
    shortLabel: '🏭 OSTİM Vardiya',
    description: 'Sanayi atölyelerinden çıkan ustalar ve işçiler için OSTİM çağrıları +%26 arttı!',
    district: 'ostim',
    targetDistrict: 'ostim',
    trafficBoost: 0.22,
    demandBoost: 0.4,
    fareBoost: 1.24,
    preferredHours: [6, 19],
  },
  {
    id: 'ev_asti_arrivals',
    kind: 'district',
    title: 'AŞTİ Şehirlerarası Otobüs Varışları!',
    shortLabel: '🚌 AŞTİ Varışları',
    description: 'Terminal peronları doldu, valizli AŞTİ yolcuları tüm semtlere dağılıyor (+%25)!',
    district: 'asti',
    targetDistrict: 'asti',
    trafficBoost: 0.16,
    demandBoost: 0.38,
    fareBoost: 1.25,
    preferredHours: [0, 23],
  },
  {
    id: 'ev_ulus_market',
    kind: 'district',
    title: 'Ulus & Hamamönü Çarşı ve Turizm Hareketi!',
    shortLabel: '🏛️ Ulus & Hamamönü',
    description: 'Tarihi sokaklar, pazar esnafı ve turistler Ulus–Hamamönü hattını canlandırdı (+%22)!',
    district: 'ulus',
    targetDistrict: 'ulus',
    trafficBoost: 0.14,
    demandBoost: 0.34,
    fareBoost: 1.22,
    preferredHours: [9, 18],
  },
  {
    id: 'ev_cankaya_vip',
    kind: 'district',
    title: 'Çankaya Otel & İş Dünyası Zirvesi!',
    shortLabel: '💼 Çankaya İş & Otel',
    description: 'Otellerden ve iş merkezlerinden premium Çankaya ve Esenboğa talebi +%30 arttı!',
    district: 'cankaya',
    targetDistrict: 'cankaya',
    trafficBoost: 0.16,
    demandBoost: 0.36,
    fareBoost: 1.28,
    preferredHours: [8, 22],
  },
  {
    id: 'ev_dikmen_commute',
    kind: 'district',
    title: 'Dikmen Mahalle & İşe Gidiş Hareketi!',
    shortLabel: '🏘️ Dikmen Yoğun',
    description: 'Dikmen sırtlarından Kızılay ve merkeze yoğun mahalle çağrıları geldi (+%22)!',
    district: 'dikmen',
    targetDistrict: 'dikmen',
    trafficBoost: 0.15,
    demandBoost: 0.34,
    fareBoost: 1.2,
    preferredHours: [6, 20],
  },
  {
    id: 'ev_university',
    kind: 'university',
    title: 'Üniversite Kampüs & Öğrenci Çıkışı!',
    shortLabel: '🎓 Kampüs Çıkışı',
    description: 'Beşevler ve Bahçelievler’de ders çıkışı öğrenci seferleri +%24 hızlandı!',
    district: 'besevler',
    targetDistrict: 'bahcelievler',
    trafficBoost: 0.18,
    demandBoost: 0.38,
    fareBoost: 1.22,
    preferredHours: [12, 18],
  },
];

export const AMBIENT_CITY_NOTICES: Array<{ district: DistrictId; text: string; kind: 'bus_stop' | 'market' | 'city' }> = [
  { district: 'kizilay', text: '🚌 Kızılay EGO durağında yolcu hareketliliği arttı.', kind: 'bus_stop' },
  { district: 'ulus', text: '🧺 Ulus & Hamamönü pazar çevresinde yaya ve esnaf hareketi canlı.', kind: 'market' },
  { district: 'ostim', text: '🔧 OSTİM sanayi girişinde servis araçları yoğunlaştı.', kind: 'city' },
  { district: 'asti', text: '🚌 AŞTİ geliş peronlarına yeni otobüsler yanaştı.', kind: 'bus_stop' },
  { district: 'besevler', text: '🎓 Beşevler kampüs durağında öğrenciler bekliyor.', kind: 'bus_stop' },
  { district: 'dikmen', text: '🥐 Dikmen Caddesi mahalle fırınları ve duraklar hareketlendi.', kind: 'market' },
];
