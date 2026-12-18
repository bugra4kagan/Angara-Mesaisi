import {
  BossCareerState,
  CareerMode,
  CustomPlateRecord,
  CustomPlateTier,
  HiredNpcDriver,
  PropertyCategory,
  PropertyDef,
  RepairShopDef,
  VehicleCustomizationState,
  VehicleDef,
} from '../types/game';
import { VEHICLE_CLASS_META, getVehicleById } from './vehicles';
import { getCustomPart } from './customization';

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
  old_apartment: 'Eski Ankara Apartmanı',
  apartment: 'Modern Apartman',
  luxury_apartment: 'Lüks Daire',
  complex: 'Site İçi Konut',
  residence: 'Modern Rezidans',
  detached_house: 'Müstakil Ev',
  villa: 'Lüks Villa',
};

// 32 Visually Distinct Ankara Properties strictly inside the compact playable map (NO map expansion!)
export const ANKARA_PROPERTIES: PropertyDef[] = [
  // --- 1..7: Preserved original property IDs (upgraded with distinct architectural metadata!) ---
  {
    id: 'prop_dikmen_flat',
    name: 'Dikmen 1+1 Eski Apartman',
    district: 'dikmen',
    category: 'old_apartment',
    rentPerDay: 70,
    buyPrice: 1400,
    garageBonus: 1,
    x: -245,
    z: 840,
    facadeColor: '#e7c6a5',
    roofColor: '#b45334',
    roofStyle: 'tiled',
    floors: 4,
    hasGarden: false,
    hasBalcony: true,
    description: 'Sıcak mahalle fırınına komşu, klasik balkonlu ekonomik ilk evin. +1 araçlık garaj.',
  },
  {
    id: 'prop_bahceli_apt',
    name: 'Bahçelievler 2+1 Daire',
    district: 'bahcelievler',
    category: 'apartment',
    rentPerDay: 160,
    buyPrice: 2800,
    garageBonus: 2,
    x: -560,
    z: 180,
    facadeColor: '#f3e8d2',
    roofColor: '#9f3f2c',
    roofStyle: 'tiled',
    floors: 5,
    hasGarden: true,
    hasBalcony: true,
    description: '7. Cadde yakınında bahçeli ferah 2+1 daire. +2 araçlık kapalı garaj kapasitesi.',
  },
  {
    id: 'prop_kizilay_apt',
    name: 'Kızılay Merkez Daire',
    district: 'kizilay',
    category: 'luxury_apartment',
    rentPerDay: 255,
    buyPrice: 4900,
    garageBonus: 2,
    x: 68,
    z: -42,
    facadeColor: '#e2e8f0',
    roofColor: '#475569',
    roofStyle: 'flat',
    floors: 7,
    hasGarden: false,
    hasBalcony: true,
    description: 'Atatürk Bulvarı’na birkaç adım mesafede merkezi daire. Mesaiye anında başla!',
  },
  {
    id: 'prop_tunali_lux',
    name: 'Tunalı Lüks Apartman',
    district: 'tunali',
    category: 'luxury_apartment',
    rentPerDay: 360,
    buyPrice: 7800,
    garageBonus: 3,
    x: 195,
    z: 540,
    facadeColor: '#f8fafc',
    roofColor: '#334155',
    roofStyle: 'mansard',
    floors: 6,
    hasGarden: true,
    hasBalcony: true,
    description: 'Kuğulu Park ve kafeler bölgesinde yenilenmiş lüks apartman. +3 garaj kapasitesi.',
  },
  {
    id: 'prop_cankaya_res',
    name: 'Çankaya Modern Rezidans',
    district: 'cankaya',
    category: 'residence',
    rentPerDay: 520,
    buyPrice: 12500,
    garageBonus: 4,
    x: 92,
    z: 820,
    facadeColor: '#dbeafe',
    roofColor: '#1e3a8a',
    roofStyle: 'flat',
    floors: 12,
    hasGarden: true,
    hasBalcony: true,
    description: 'Yüksek katlı, güvenli kapalı otoparklı prestijli Çankaya rezidansı. +4 garaj.',
  },
  {
    id: 'prop_atakule_res',
    name: 'Atakule Panoramik Rezidans',
    district: 'atakule',
    category: 'residence',
    rentPerDay: 690,
    buyPrice: 18500,
    garageBonus: 5,
    x: 118,
    z: 1030,
    facadeColor: '#e0f2fe',
    roofColor: '#0f172a',
    roofStyle: 'flat',
    floors: 16,
    hasGarden: true,
    hasBalcony: true,
    description: 'Tüm Ankara manzarasına hakim modern kule rezidansı! +5 araçlık filo garajı.',
  },
  {
    id: 'prop_gop_villa',
    name: 'GOP Müstakil Villa',
    district: 'gaziosmanpasa',
    category: 'villa',
    rentPerDay: null,
    buyPrice: 29000,
    garageBonus: 6,
    x: 310,
    z: 680,
    facadeColor: '#fffbeb',
    roofColor: '#92400e',
    roofStyle: 'gable',
    floors: 3,
    hasGarden: true,
    hasBalcony: true,
    description: 'Başkent’in zirvesinde geniş bahçeli müstakil villa! +6 araçlık özel garaj.',
  },

  // --- 8..13: Nostalgic Old Ankara Apartments (Eski Apartmanlar) ---
  {
    id: 'prop_ulus_tas_apt',
    name: 'Ulus Anafartalar Apartmanı',
    district: 'ulus',
    category: 'old_apartment',
    rentPerDay: 80,
    buyPrice: 1650,
    garageBonus: 1,
    x: 42,
    z: -540,
    facadeColor: '#d9c5a7',
    roofColor: '#9a3412',
    roofStyle: 'tiled',
    floors: 4,
    hasGarden: false,
    hasBalcony: true,
    description: 'Taş cepheli, yüksek tavanlı klasik Ulus apartman dairesi. Tarihi merkeze 1 dakika.',
  },
  {
    id: 'prop_sihhiye_nostalji',
    name: 'Sıhhiye Sağlık Sokak Dairesi',
    district: 'sihhiye',
    category: 'old_apartment',
    rentPerDay: 90,
    buyPrice: 1900,
    garageBonus: 1,
    x: -48,
    z: -310,
    facadeColor: '#e5d4b7',
    roofColor: '#a16207',
    roofStyle: 'tiled',
    floors: 5,
    hasGarden: false,
    hasBalcony: true,
    description: '1970’ler Ankara mozaik cepheli, Kızılay ve Ulus’un tam ortasında pratik daire.',
  },
  {
    id: 'prop_kurtulus_park_apt',
    name: 'Kurtuluş Park Yanı Apartman',
    district: 'kurtulus',
    category: 'old_apartment',
    rentPerDay: 100,
    buyPrice: 2100,
    garageBonus: 1,
    x: 240,
    z: -140,
    facadeColor: '#f1d3b3',
    roofColor: '#b91c1c',
    roofStyle: 'tiled',
    floors: 4,
    hasGarden: true,
    hasBalcony: true,
    description: 'Park manzaralı, çınar gölgeli sakin Kurtuluş apartmanı. +1 kapalı garaj.',
  },
  {
    id: 'prop_kolej_eski_apt',
    name: 'Kolej Köşe Apartmanı',
    district: 'kolej',
    category: 'old_apartment',
    rentPerDay: 110,
    buyPrice: 2350,
    garageBonus: 1,
    x: 215,
    z: 65,
    facadeColor: '#e6ccb2',
    roofColor: '#7c2d12',
    roofStyle: 'mansard',
    floors: 5,
    hasGarden: false,
    hasBalcony: true,
    description: 'Ziya Gökalp Caddesi’ne komşu, geniş balkonlu nostaljik Kolej apartmanı.',
  },
  {
    id: 'prop_emek_8cad_apt',
    name: 'Emek 8. Cadde Apartmanı',
    district: 'emek',
    category: 'old_apartment',
    rentPerDay: 120,
    buyPrice: 2600,
    garageBonus: 2,
    x: -690,
    z: 120,
    facadeColor: '#eddcd2',
    roofColor: '#9f1239',
    roofStyle: 'tiled',
    floors: 4,
    hasGarden: true,
    hasBalcony: true,
    description: 'Emek’in ağaçlı sokaklarında ön bahçeli, sakin eski nesil apartman. +2 garaj.',
  },
  {
    id: 'prop_gar_lojman_apt',
    name: 'Ankara Garı Lojman Dairesi',
    district: 'gar',
    category: 'old_apartment',
    rentPerDay: 100,
    buyPrice: 2250,
    garageBonus: 1,
    x: -360,
    z: -430,
    facadeColor: '#d6ccc2',
    roofColor: '#78350f',
    roofStyle: 'gable',
    floors: 3,
    hasGarden: true,
    hasBalcony: false,
    description: 'Cumhuriyet dönemi taş mimarisinden esinlenen Gar yakını nostaljik lojman.',
  },

  // --- 14..18: Modern Apartments & Luxury Flats ---
  {
    id: 'prop_besevler_mod',
    name: 'Beşevler Modern 3+1',
    district: 'besevler',
    category: 'apartment',
    rentPerDay: 175,
    buyPrice: 3250,
    garageBonus: 2,
    x: -510,
    z: -40,
    facadeColor: '#f1f5f9',
    roofColor: '#334155',
    roofStyle: 'flat',
    floors: 6,
    hasGarden: false,
    hasBalcony: true,
    description: 'Üniversite çevresinde modern cam balkonlu, ferah 3+1 apartman dairesi.',
  },
  {
    id: 'prop_anitkabir_terrace',
    name: 'Anıttepe Teras Daire',
    district: 'anitkabir',
    category: 'apartment',
    rentPerDay: 195,
    buyPrice: 3800,
    garageBonus: 2,
    x: -355,
    z: 105,
    facadeColor: '#fef3c7',
    roofColor: '#b45309',
    roofStyle: 'mansard',
    floors: 5,
    hasGarden: true,
    hasBalcony: true,
    description: 'Anıttepe yamaçlarında gün batımı manzaralı teraslı modern daire. +2 garaj.',
  },
  {
    id: 'prop_kocatepe_panoramik',
    name: 'Kocatepe Balkonlu Daire',
    district: 'kocatepe',
    category: 'luxury_apartment',
    rentPerDay: 275,
    buyPrice: 5400,
    garageBonus: 2,
    x: 245,
    z: 210,
    facadeColor: '#f5f5f4',
    roofColor: '#57534e',
    roofStyle: 'mansard',
    floors: 6,
    hasGarden: false,
    hasBalcony: true,
    description: 'Kocatepe sırtlarında çift balkonlu, yüksek tavanlı şık şehir dairesi.',
  },
  {
    id: 'prop_asti_loft',
    name: 'AŞTİ Bulvar Loft',
    district: 'asti',
    category: 'apartment',
    rentPerDay: 185,
    buyPrice: 3500,
    garageBonus: 2,
    x: -740,
    z: 290,
    facadeColor: '#e2e8f0',
    roofColor: '#1e293b',
    roofStyle: 'flat',
    floors: 7,
    hasGarden: false,
    hasBalcony: true,
    description: 'Konya Yolu aksına doğrudan bağlanan ferah loft daire. Uzun seferler için ideal.',
  },
  {
    id: 'prop_ostim_ofis_ev',
    name: 'OSTİM Sanayi Üstü Daire',
    district: 'ostim',
    category: 'apartment',
    rentPerDay: 130,
    buyPrice: 2550,
    garageBonus: 3,
    x: -660,
    z: -410,
    facadeColor: '#cbd5e1',
    roofColor: '#475569',
    roofStyle: 'flat',
    floors: 4,
    hasGarden: false,
    hasBalcony: false,
    description: 'OSTİM tamirhanelerine komşu, geniş +3 araçlık garajlı pratik sanayi konutu.',
  },

  // --- 19..23: Residential Complexes (Site İçi Konutlar) ---
  {
    id: 'prop_dikmen_vadisi_site',
    name: 'Dikmen Vadisi Park Sitesi',
    district: 'dikmen',
    category: 'complex',
    rentPerDay: 295,
    buyPrice: 6100,
    garageBonus: 3,
    x: -185,
    z: 960,
    facadeColor: '#dcfce7',
    roofColor: '#15803d',
    roofStyle: 'flat',
    floors: 9,
    hasGarden: true,
    hasBalcony: true,
    description: 'Peyzajlı ortak bahçe, yürüyüş yolu ve +3 kapalı otoparklı Dikmen sitesi.',
  },
  {
    id: 'prop_bahceli_yesil_site',
    name: 'Bahçeli Yeşil Avlu Sitesi',
    district: 'bahcelievler',
    category: 'complex',
    rentPerDay: 325,
    buyPrice: 6900,
    garageBonus: 3,
    x: -610,
    z: 420,
    facadeColor: '#fef9c3',
    roofColor: '#b45309',
    roofStyle: 'tiled',
    floors: 8,
    hasGarden: true,
    hasBalcony: true,
    description: 'Güvenlikli avlu içi 3 bloklu modern site; geniş +3 araçlık kapalı otopark.',
  },
  {
    id: 'prop_cankaya_camlik_site',
    name: 'Çankaya Çamlık Sitesi',
    district: 'cankaya',
    category: 'complex',
    rentPerDay: 420,
    buyPrice: 9400,
    garageBonus: 4,
    x: -45,
    z: 740,
    facadeColor: '#ede9fe',
    roofColor: '#4c1d95',
    roofStyle: 'mansard',
    floors: 8,
    hasGarden: true,
    hasBalcony: true,
    description: 'Çam ağaçlarıyla çevrili seçkin Çankaya sitesi. +4 filo garajı.',
  },
  {
    id: 'prop_esenboga_air_site',
    name: 'Esenboğa Havacılar Sitesi',
    district: 'esenboga',
    category: 'complex',
    rentPerDay: 310,
    buyPrice: 6400,
    garageBonus: 3,
    x: 240,
    z: -885,
    facadeColor: '#e0e7ff',
    roofColor: '#1e40af',
    roofStyle: 'flat',
    floors: 6,
    hasGarden: true,
    hasBalcony: true,
    description: 'Havalimanı transferlerine 30 saniye mesafede modern site dairesi. +3 garaj.',
  },
  {
    id: 'prop_gop_diplomat_site',
    name: 'GOP Elçilikler Sitesi',
    district: 'gaziosmanpasa',
    category: 'complex',
    rentPerDay: 465,
    buyPrice: 10800,
    garageBonus: 4,
    x: 340,
    z: 455,
    facadeColor: '#f3e8ff',
    roofColor: '#581c87',
    roofStyle: 'mansard',
    floors: 7,
    hasGarden: true,
    hasBalcony: true,
    description: 'Büyükelçilik caddelerinde yüksek güvenlikli, geniş bahçeli prestij sitesi.',
  },

  // --- 24..26: High-Rise Modern Residences ---
  {
    id: 'prop_kizilay_sky_res',
    name: 'Kızılay Gökdelen Rezidans',
    district: 'kizilay',
    category: 'residence',
    rentPerDay: 570,
    buyPrice: 14200,
    garageBonus: 4,
    x: -78,
    z: 95,
    facadeColor: '#cffafe',
    roofColor: '#0e7490',
    roofStyle: 'flat',
    floors: 15,
    hasGarden: false,
    hasBalcony: true,
    description: 'Cam cepheli modern kule; kalbinden tüm Ankara’ya kesintisiz erişim. +4 garaj.',
  },
  {
    id: 'prop_tunali_glass_res',
    name: 'Tunalı Kuğulu Rezidans',
    district: 'tunali',
    category: 'residence',
    rentPerDay: 630,
    buyPrice: 16400,
    garageBonus: 5,
    x: 265,
    z: 610,
    facadeColor: '#e0f2fe',
    roofColor: '#0369a1',
    roofStyle: 'flat',
    floors: 14,
    hasGarden: true,
    hasBalcony: true,
    description: 'Kuğulu Park manzaralı modern akıllı rezidans kulesi. +5 araçlık yeraltı garajı.',
  },
  {
    id: 'prop_dikmen_kule_res',
    name: 'Dikmen Zirve Rezidans',
    district: 'dikmen',
    category: 'residence',
    rentPerDay: 480,
    buyPrice: 11400,
    garageBonus: 4,
    x: -360,
    z: 1040,
    facadeColor: '#f1f5f9',
    roofColor: '#0f172a',
    roofStyle: 'flat',
    floors: 13,
    hasGarden: true,
    hasBalcony: true,
    description: 'Dikmen sırtlarından Ankara’yı izleyen modern rezidans bloğu. +4 kapalı garaj.',
  },

  // --- 27..29: Detached Houses (Bahçeli Müstakil Evler) ---
  {
    id: 'prop_hamamonu_konak',
    name: 'Hamamönü Tarihi Müstakil Ev',
    district: 'ulus',
    category: 'detached_house',
    rentPerDay: 235,
    buyPrice: 4600,
    garageBonus: 2,
    x: 295,
    z: -480,
    facadeColor: '#fef3c7',
    roofColor: '#9a3412',
    roofStyle: 'gable',
    floors: 2,
    hasGarden: true,
    hasBalcony: true,
    description: 'Cumbalı, avlulu, nostaljik ahşap detaylı Ankara konağı. +2 garaj.',
  },
  {
    id: 'prop_dikmen_bahceli_ev',
    name: 'Dikmen Meyve Bahçeli Müstakil',
    district: 'dikmen',
    category: 'detached_house',
    rentPerDay: 265,
    buyPrice: 5600,
    garageBonus: 3,
    x: -440,
    z: 880,
    facadeColor: '#ffedd5',
    roofColor: '#c2410c',
    roofStyle: 'gable',
    floors: 2,
    hasGarden: true,
    hasBalcony: true,
    description: 'Kayısı ve vişne ağaçlı geniş bahçeli, iki katlı müstakil aile evi. +3 garaj.',
  },
  {
    id: 'prop_esenboga_bag_evi',
    name: 'Esenboğa Huzur Müstakil Ev',
    district: 'esenboga',
    category: 'detached_house',
    rentPerDay: 285,
    buyPrice: 6300,
    garageBonus: 4,
    x: 335,
    z: -950,
    facadeColor: '#ecfccb',
    roofColor: '#3f6212',
    roofStyle: 'gable',
    floors: 2,
    hasGarden: true,
    hasBalcony: true,
    description: 'Geniş avlulu, açık hava otoparklı müstakil ev. Filo araçları için +4 garaj!',
  },

  // --- 30..32: Luxury Villas (Lüks Villalar) ---
  {
    id: 'prop_cankaya_kosk_villa',
    name: 'Çankaya Köşk Yolu Villası',
    district: 'cankaya',
    category: 'villa',
    rentPerDay: null,
    buyPrice: 22500,
    garageBonus: 5,
    x: -20,
    z: 940,
    facadeColor: '#fefce8',
    roofColor: '#713f12',
    roofStyle: 'mansard',
    floors: 3,
    hasGarden: true,
    hasBalcony: true,
    description: 'Özel taş duvarlı, çam bahçeli zarif Çankaya villası. +5 araçlık kapalı garaj.',
  },
  {
    id: 'prop_atakule_terrace_villa',
    name: 'Atakule Seyir Villası',
    district: 'atakule',
    category: 'villa',
    rentPerDay: null,
    buyPrice: 26000,
    garageBonus: 6,
    x: 240,
    z: 1090,
    facadeColor: '#f8fafc',
    roofColor: '#1e293b',
    roofStyle: 'flat',
    floors: 3,
    hasGarden: true,
    hasBalcony: true,
    description: 'Modern mimarili, cam teraslı ve havuzlu ultra lüks Ankara villası. +6 garaj.',
  },
  {
    id: 'prop_baskent_patron_malikane',
    name: 'GOP Başkent Patron Malikanesi',
    district: 'gaziosmanpasa',
    category: 'villa',
    rentPerDay: null,
    buyPrice: 36500,
    garageBonus: 6,
    x: 385,
    z: 830,
    facadeColor: '#fff7ed',
    roofColor: '#7c2d12',
    roofStyle: 'gable',
    floors: 3,
    hasGarden: true,
    hasBalcony: true,
    description: 'Şoförlükten patronluğa yükselenlerin simgesi! Dev bahçeli ve +6 garajlı malikane.',
  },
];

// ==================== CUSTOM FICTIONAL LICENSE PLATES ====================
export const PLATE_TIER_META: Record<
  CustomPlateTier,
  { label: string; price: number; accentHex: string; description: string }
> = {
  standard: {
    label: 'Standart Plaka',
    price: 180,
    accentHex: '#0047a0',
    description: 'Klasik TR 06 mavi şeritli temiz plaka (örn. 06 T 4206 veya 06 ANK 42).',
  },
  custom: {
    label: 'Özel Kişisel Plaka',
    price: 650,
    accentHex: '#15803d',
    description: 'İsmini veya semtini taşıyan kurgusal özel plaka (örn. 06 ANG 06, 06 KZL 01).',
  },
  premium: {
    label: 'Premium Altın Plaka',
    price: 1850,
    accentHex: '#d97706',
    description: 'Altın vurgulu prestij plaka! Ön ve arka tamponda parlar (örn. 06 PATRON).',
  },
};

const BLOCKED_PLATE_WORDS = [
  'AMK', 'AQ', 'SIK', 'S1K', 'OROSP', 'PIC', 'P1C', 'GOT', 'G0T', 'YARR', 'MAL', 'SALAK',
  'APTAL', 'GERIZ', 'FUCK', 'SHIT', 'BITCH', 'CUNT', 'DICK', 'NAZI', 'HITL', 'TEROR', 'PKK', 'ISIS',
];

export function normalizePlateInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/İ/g, 'I')
    .replace(/Ş/g, 'S')
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C')
    .replace(/[^A-Z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateCustomPlate(
  raw: string,
  tier: CustomPlateTier
): { ok: boolean; normalized: string; error?: string } {
  const normalized = normalizePlateInput(raw);
  const compact = normalized.replace(/\s+/g, '');
  if (compact.length < 5 || compact.length > 10 || normalized.length > 11) {
    return { ok: false, normalized, error: 'Plaka 5 ile 10 karakter arasında olmalıdır (örn. 06 ANG 06).' };
  }
  if (!/^[A-Z0-9 ]+$/.test(normalized)) {
    return { ok: false, normalized, error: 'Sadece harf, rakam ve boşluk kullanabilirsin.' };
  }
  if (!/[A-Z]/.test(compact) || !/[0-9]/.test(compact)) {
    return { ok: false, normalized, error: 'Plakada en az bir harf ve bir rakam bulunmalıdır.' };
  }
  if (tier === 'standard' && !/^06\s?[A-Z]{1,3}\s?[0-9]{2,4}$/.test(normalized)) {
    return {
      ok: false,
      normalized,
      error: 'Standart plaka "06 T 1234" veya "06 ABC 123" biçiminde olmalıdır.',
    };
  }
  for (const bad of BLOCKED_PLATE_WORDS) {
    if (compact.includes(bad)) {
      return { ok: false, normalized, error: 'Bu plaka metni kurallara uygun değil, farklı bir metin seç.' };
    }
  }
  return { ok: true, normalized };
}

export function getEffectiveVehiclePlate(
  vehicle: VehicleDef,
  boss?: BossCareerState | null,
  customization?: VehicleCustomizationState | null
): { text: string; accentHex: string; tier?: CustomPlateTier } {
  const custom = boss?.customPlates?.[vehicle.id];
  if (custom && custom.text) {
    return { text: custom.text, accentHex: custom.accentHex || PLATE_TIER_META[custom.tier].accentHex, tier: custom.tier };
  }
  const part = customization ? getCustomPart(customization.equippedPlate) : null;
  if (part && part.id !== 'plate_stock' && part.plateText) {
    return { text: part.plateText, accentHex: part.swatch };
  }
  return {
    text: vehicle.plate,
    accentHex: vehicle.career === 'taxi' ? '#f59e0b' : '#16a34a',
  };
}

// ==================== VEHICLE CONDITION (0..100 DAMAGE) & OSTİM REPAIR SHOPS ====================
export const VEHICLE_CALLOUT_FEE = 40; // roadside truck call-out, on top of work or towing distance
export const EMERGENCY_RECOVERY_DAMAGE_TARGET = 62; // Free basic tow/patch resets disabled vehicle to 62% so player NEVER locks out!

export const REPAIR_SHOPS: RepairShopDef[] = [
  {
    id: 'shop_ostim_sanayi',
    name: 'OSTİM Oto Sanayi Ana Tamirhane',
    district: 'ostim',
    x: -614.2,
    z: -376.9,
    rot: -1.347,
    entryX: -618.3,
    entryZ: -376.0,
    discountPct: 20,
    description: 'Mareşal Fevzi Çakmak Caddesi üzerinde Ankara’nın efsane sanayi ustaları! %20 indirimli parça ve tam bakım.',
  },
  {
    id: 'shop_sihhiye_servis',
    name: 'Sıhhiye Hızlı Servis',
    district: 'sihhiye',
    x: -66.5,
    z: -319.2,
    rot: -0.67,
    entryX: -69.2,
    entryZ: -315.9,
    discountPct: 0,
    description: 'Altınsoy Caddesi üzerinde hızlı kaporta ve mekanik onarım servisi.',
  },
  {
    id: 'shop_cankaya_oto',
    name: 'Çankaya Özel Oto Bakım',
    district: 'cankaya',
    x: 70.7,
    z: 689.7,
    rot: -3.102,
    entryX: 70.5,
    entryZ: 685.5,
    discountPct: 5,
    description: 'Kuveyt Caddesi üzerinde lüks ve VIP araçlar için özenli periyodik servis (%5 indirim).',
  },
];

export function clampVehicleDamage(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val * 10) / 10));
}

export function getVehicleDamage(boss: BossCareerState | undefined | null, vehicleId: string): number {
  const raw = boss?.vehicleDamage?.[vehicleId];
  return typeof raw === 'number' && Number.isFinite(raw) ? clampVehicleDamage(raw) : 0;
}

export function getVehicleAccidents(boss: BossCareerState | undefined | null, vehicleId: string): number {
  const raw = boss?.vehicleAccidents?.[vehicleId];
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

export function computeRepairCost(
  vehicle: VehicleDef,
  damagePct: number,
  mode: 'partial' | 'full',
  discountPct = 0
): { cost: number; targetDamage: number; repairedPoints: number } {
  const dmg = clampVehicleDamage(damagePct);
  if (dmg <= 0) return { cost: 0, targetDamage: 0, repairedPoints: 0 };
  const repairedPoints = mode === 'partial' ? Math.min(dmg, Math.max(25, Math.round(dmg * 0.5))) : dmg;
  const targetDamage = Math.max(0, Math.round((dmg - repairedPoints) * 10) / 10);
  const clsMult = VEHICLE_CLASS_META[vehicle.vehicleClass ?? 'economy']?.fareMultiplier ?? 1.0;
  // Balanced pricing: ~2.1..3.6 TL per damage point (full 100% repair on starter ~₺210, on VIP ~₺390; OSTİM -20%!)
  const basePerPoint = 2.1 * Math.pow(clsMult, 1.35);
  const discountMult = Math.max(0.65, 1 - discountPct / 100);
  const cost = Math.max(20, Math.round(repairedPoints * basePerPoint * discountMult));
  return { cost, targetDamage, repairedPoints };
}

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
    customPlates: {},
    vehicleDamage: {},
    vehicleFuel: {},
    vehicleMaintenance: {},
    vehicleCleanliness: {},
    lifetimeAccidents: 0,
    vehicleAccidents: {},
    energy: 100,
    unpaidRentDays: 0,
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

  const prefix = career === 'taxi' ? 'taxi_' : 'tag_';
  const customPlates: Record<string, CustomPlateRecord> = {};
  if (raw.customPlates && typeof raw.customPlates === 'object') {
    for (const [vid, rec] of Object.entries(raw.customPlates)) {
      if (!vid.startsWith(prefix) || !rec || typeof rec.text !== 'string') continue;
      const tier: CustomPlateTier =
        rec.tier === 'premium' || rec.tier === 'custom' || rec.tier === 'standard' ? rec.tier : 'custom';
      const cleaned = normalizePlateInput(rec.text);
      if (cleaned.length >= 5) {
        customPlates[vid] = {
          text: cleaned,
          tier,
          accentHex: typeof rec.accentHex === 'string' ? rec.accentHex : PLATE_TIER_META[tier].accentHex,
        };
      }
    }
  }

  const vehicleDamage: Record<string, number> = {};
  if (raw.vehicleDamage && typeof raw.vehicleDamage === 'object') {
    for (const [vid, dmg] of Object.entries(raw.vehicleDamage)) {
      if (!vid.startsWith(prefix) || typeof dmg !== 'number' || !Number.isFinite(dmg)) continue;
      vehicleDamage[vid] = clampVehicleDamage(dmg);
    }
  }

  const hydratePctMap = (src: Record<string, number> | undefined): Record<string, number> => {
    const out: Record<string, number> = {};
    if (!src || typeof src !== 'object') return out;
    for (const [vid, val] of Object.entries(src)) {
      if (!vid.startsWith(prefix) || typeof val !== 'number' || !Number.isFinite(val)) continue;
      out[vid] = Math.max(0, Math.min(100, val));
    }
    return out;
  };
  const vehicleFuel = hydratePctMap(raw.vehicleFuel);
  const vehicleMaintenance = hydratePctMap(raw.vehicleMaintenance);
  const vehicleCleanliness = hydratePctMap(raw.vehicleCleanliness);

  const vehicleAccidents: Record<string, number> = {};
  let sumVehAcc = 0;
  if (raw.vehicleAccidents && typeof raw.vehicleAccidents === 'object') {
    for (const [vid, cnt] of Object.entries(raw.vehicleAccidents)) {
      if (!vid.startsWith(prefix) || typeof cnt !== 'number' || !Number.isFinite(cnt) || cnt < 0) continue;
      const clean = Math.floor(cnt);
      vehicleAccidents[vid] = clean;
      sumVehAcc += clean;
    }
  }
  const rawLife =
    typeof raw.lifetimeAccidents === 'number' && Number.isFinite(raw.lifetimeAccidents) && raw.lifetimeAccidents >= 0
      ? Math.floor(raw.lifetimeAccidents)
      : 0;
  const lifetimeAccidents = Math.max(rawLife, sumVehAcc);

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
    customPlates,
    vehicleDamage,
    vehicleFuel,
    vehicleMaintenance,
    vehicleCleanliness,
    lifetimeAccidents,
    vehicleAccidents,
    energy: typeof raw.energy === 'number' && Number.isFinite(raw.energy) ? Math.max(0, Math.min(100, raw.energy)) : 100,
    unpaidRentDays:
      rentedPropertyId && typeof raw.unpaidRentDays === 'number' && Number.isFinite(raw.unpaidRentDays)
        ? Math.max(0, Math.min(2, Math.floor(raw.unpaidRentDays)))
        : 0,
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
  netByDriver: ReadonlyMap<HiredNpcDriver, number>;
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
  const netByDriver = new Map<HiredNpcDriver, number>();
  if (boss.businessLevel <= 0 || boss.hiredDrivers.length === 0) {
    return { gross: 0, salaries: 0, maintenance: 0, net: 0, activeDrivers: 0, netByDriver };
  }
  const tier = getBusinessTiers(career)[Math.min(3, boss.businessLevel)] ?? getBusinessTiers(career)[0];
  const tierMult = 1 + tier.fareBonusPct / 100;
  const availableVehicles = new Set(unlockedVehicles.filter((id) => id.startsWith(`${career}_`)));
  availableVehicles.delete(activeVehicleId);
  const assignedDrivers = new Set<string>();

  let gross = 0;
  let salaries = 0;
  let maintenance = 0;
  let activeDrivers = 0;

  for (const drv of boss.hiredDrivers) {
    if (activeDrivers >= tier.driverCapacity) break;
    // Driver needs a valid owned vehicle that isn't currently being driven by the player!
    if (drv.career !== career || assignedDrivers.has(drv.id) || !availableVehicles.delete(drv.assignedVehicleId)) continue;
    assignedDrivers.add(drv.id);
    const veh = getVehicleById(drv.assignedVehicleId);
    const clsMeta = VEHICLE_CLASS_META[veh.vehicleClass ?? 'economy'];

    // ~170..320 TL gross per 2 in-game shift hours per driver, minus realistic salary & maintenance
    const drvGross = Math.round(165 * clsMeta.fareMultiplier * drv.skill * tierMult);
    const drvSalary = Math.round(drv.shiftSalary * 0.72);
    const drvMaint = Math.round((veh.maintenancePerKm ?? 6) * 4.5);
    // Keep fleet margins bounded and skip dispatches that cannot cover operating costs.
    const rawNet = drvGross - drvSalary - drvMaint;
    if (rawNet <= 0) continue;
    const boundedNet = Math.min(100, rawNet);
    netByDriver.set(drv, boundedNet);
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
    netByDriver,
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
