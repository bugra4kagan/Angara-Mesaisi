import { PortraitFrameId, RewardedAdPlacement } from '../types/game';

/**
 * Official Google AdMob TEST Rewarded Ad Unit IDs ONLY.
 * Production ad unit IDs are NEVER hardcoded in source control and remain disabled by default.
 * Real banner ads and forced interstitials are strictly disallowed by design.
 * (The main menu test banner is a local mock-up in development builds and is not connected to any ad unit.)
 */
export const OFFICIAL_TEST_REWARDED_AD_UNITS = {
  android: 'ca-app-pub-3940256099942544/5224354917',
  ios: 'ca-app-pub-3940256099942544/1712485313',
  web: 'sandbox-rewarded-test-unit',
} as const;

export interface RewardedPlacementPolicy {
  placement: RewardedAdPlacement;
  titleTr: string;
  shortLabelTr: string;
  disclosureTr: string;
  dailyLimit: number;
  icon: string;
}

export const REWARDED_PLACEMENTS: Record<RewardedAdPlacement, RewardedPlacementPolicy> = {
  fuel_restore_25: {
    placement: 'fuel_restore_25',
    titleTr: 'Ücretsiz +%25 Yakıt Takviyesi',
    shortLabelTr: 'ÖDÜLLÜ REKLAM · +%25 YAKIT',
    disclosureTr:
      'İsteğe bağlı kısa bir reklamı tamamlayarak aktif aracına ücretsiz +%25 yakıt ekleyebilirsin (depo %100’ü geçmez). Günde en fazla 2 kez kullanılabilir. İptal edersen ödül verilmez.',
    dailyLimit: 2,
    icon: '⛽',
  },
  free_car_wash: {
    placement: 'free_car_wash',
    titleTr: 'Ücretsiz Detaylı Oto Yıkama',
    shortLabelTr: 'ÖDÜLLÜ REKLAM · ÜCRETSİZ YIKAMA',
    disclosureTr:
      'İsteğe bağlı kısa bir reklamı tamamlayarak aktif aracını %100 temizliğe ücretsiz yıkayabilirsin. Günde en fazla 1 kez kullanılabilir. İptal edersen ödül verilmez.',
    dailyLimit: 1,
    icon: '🚿',
  },
  shift_bonus_20: {
    placement: 'shift_bonus_20',
    titleTr: 'Vardiya Gelirine +%20 Bonus',
    shortLabelTr: 'ÖDÜLLÜ REKLAM · +%20 VARDİYA BONUSU',
    disclosureTr:
      'İsteğe bağlı kısa bir reklamı tamamlayarak tamamlanan bu vardiyanın brüt gelirine +%20 ek bonus kazanabilirsin. Günde en fazla 1 kez kullanılabilir. İptal edersen ödül verilmez.',
    dailyLimit: 1,
    icon: '💰',
  },
};

export interface CosmeticProductDef {
  productId: string;
  androidSku: string;
  iosProductId: string;
  type: 'non_consumable';
  category: 'vehicle_pack' | 'wheels_interior' | 'profile_cosmetic';
  titleTr: string;
  subtitleTr: string;
  descriptionTr: string;
  accentColor: string;
  badgeTr: string;
  /** Purely cosmetic vehicle parts unlocked in CUSTOM_PARTS */
  unlockPartIds: string[];
  /** Purely cosmetic profile portrait frames unlocked */
  unlockPortraitFrames: PortraitFrameId[];
  unlockPortraitIds?: readonly string[];
  /** Summary bullets shown in Turkish store dialog */
  highlightsTr: string[];
}

/**
 * 100% Cosmetic-Only Non-Consumable Catalog.
 * - No pay-to-win stats, speed, fuel, or income advantages.
 * - No randomized loot boxes or subscriptions.
 * - No hardcoded production prices (localized prices are resolved dynamically from Google Play / StoreKit).
 */
export const PREMIUM_COSMETIC_PRODUCTS: CosmeticProductDef[] = [
  {
    productId: 'angara_gold_pack',
    androidSku: 'com.bugrakagan.angaramesaisi.cosmetic.angara_gold_pack',
    iosProductId: 'com.bugrakagan.angaramesaisi.cosmetic.angara_gold_pack',
    type: 'non_consumable',
    category: 'vehicle_pack',
    titleTr: 'ANGARA GOLD',
    subtitleTr: 'Sadece Kozmetik · Kalıcı Kilit Açma',
    descriptionTr:
      'Altın çift şerit, elmas kollu jantlar, ışıklı tavan tacı ve altın ayna kapakları.',
    accentColor: '#d97706',
    badgeTr: 'ANGARA GOLD',
    unlockPartIds: ['wrap_angara_gold', 'rim_angara_gold_pro', 'roof_angara_gold', 'acc_gold_mirror'],
    unlockPortraitFrames: [],
    highlightsTr: [
      'Angara Gold Altın Şerit Kaplama',
      'Elmas Kesim Altın Alaşım Jant',
      'Işıklı Altın Taç Tavan Tabelası',
      'Altın Ayna Kapakları',
    ],
  },
  {
    productId: 'vip_custom_pack',
    androidSku: 'com.bugrakagan.angaramesaisi.cosmetic.vip_custom_pack',
    iosProductId: 'com.bugrakagan.angaramesaisi.cosmetic.vip_custom_pack',
    type: 'non_consumable',
    category: 'vehicle_pack',
    titleTr: 'VIP Sürücü',
    subtitleTr: 'Sadece Kozmetik · Kalıcı Kilit Açma',
    descriptionTr:
      'Zümrüt ve sedef şeritler, türbin kollu jantlar, kristal tavan ışığı ve nazar rozeti.',
    accentColor: '#0f766e',
    badgeTr: 'VIP KOZMETİK',
    unlockPartIds: ['wrap_vip_obsidian', 'rim_vip_turbine', 'roof_vip_crystal', 'acc_vip_interior'],
    unlockPortraitFrames: [],
    highlightsTr: [
      'VIP Sedefli İmza Şerit Kaplama',
      'VIP Türbin Alaşım Jant Seti',
      'Kristal LED Tavan Işığı',
      'Mavi Nazar Rozeti',
    ],
  },
  {
    productId: 'exclusive_wheels_interior',
    androidSku: 'com.bugrakagan.angaramesaisi.cosmetic.wheels_interior_set',
    iosProductId: 'com.bugrakagan.angaramesaisi.cosmetic.wheels_interior_set',
    type: 'non_consumable',
    category: 'wheels_interior',
    titleTr: 'Angara Garage',
    subtitleTr: 'Sadece Kozmetik · Kalıcı Kilit Açma',
    descriptionTr:
      'Başkent Yıldız ve Bronz Mesh jantlar, kehribar tesbih süsü ve bordo kadife detayı.',
    accentColor: '#2563eb',
    badgeTr: 'JANT & KABİN',
    unlockPartIds: ['rim_ankara_star', 'rim_bronze_mesh', 'acc_tesbih_interior', 'acc_velvet_dash'],
    unlockPortraitFrames: [],
    highlightsTr: [
      'Başkent Yıldız Özel Jant',
      'Bronz Mesh Spor Jant',
      'Kehribar Tesbih Süsü',
      'Bordo Kadife Detayı',
    ],
  },
  {
    productId: 'premium_portraits_pack',
    androidSku: 'com.bugrakagan.angaramesaisi.cosmetic.portraits_accessories',
    iosProductId: 'com.bugrakagan.angaramesaisi.cosmetic.portraits_accessories',
    type: 'non_consumable',
    category: 'profile_cosmetic',
    titleTr: 'Angara’nın Yüzleri',
    subtitleTr: 'Sadece Kozmetik · Tüm Sürücü Portreleriyle Uyumlu',
    descriptionTr:
      'Kızılay Akşamı ve Ulus Klasiği portreleri, üç profil çerçevesi, özel plaka ve Başkent rozeti.',
    accentColor: '#7c3aed',
    badgeTr: 'PROFİL STİLİ',
    unlockPartIds: ['plate_baskent_vip', 'acc_diplomat_badge'],
    unlockPortraitFrames: ['frame_gold_crest', 'frame_vip_emerald', 'frame_ankara_sunset'],
    unlockPortraitIds: ['driver_premium_kizilay', 'driver_premium_ulus'],
    highlightsTr: [
      'Kızılay Akşamı ve Ulus Klasiği portreleri',
      'Altın Başkent Portre Çerçevesi',
      'VIP Zümrüt Portre Çerçevesi',
      'Ankara Gün Batımı Portre Çerçevesi',
      '06 VIP 06 Özel Kozmetik Plaka & Rozet',
    ],
  },
];

export const PORTRAIT_FRAME_CATALOG: Array<{
  id: PortraitFrameId;
  labelTr: string;
  premiumPackId?: string;
  previewBorder: string;
}> = [
  { id: 'none', labelTr: 'Klasik Çerçeve', previewBorder: '#161822' },
  {
    id: 'frame_gold_crest',
    labelTr: 'Altın Başkent',
    premiumPackId: 'premium_portraits_pack',
    previewBorder: '#f59e0b',
  },
  {
    id: 'frame_vip_emerald',
    labelTr: 'VIP Zümrüt',
    premiumPackId: 'premium_portraits_pack',
    previewBorder: '#10b981',
  },
  {
    id: 'frame_ankara_sunset',
    labelTr: 'Ankara Akşamı',
    premiumPackId: 'premium_portraits_pack',
    previewBorder: '#f97316',
  },
];

export function getCosmeticProduct(productId: string): CosmeticProductDef | undefined {
  return PREMIUM_COSMETIC_PRODUCTS.find((p) => p.productId === productId);
}


export function canUseCosmeticPortrait(portraitId: string, ownedPacks: readonly string[]): boolean {
  const pack = PREMIUM_COSMETIC_PRODUCTS.find((product) => product.unlockPortraitIds?.includes(portraitId));
  return !pack || ownedPacks.includes(pack.productId);
}
