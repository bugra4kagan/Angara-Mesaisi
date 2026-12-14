import {
  CareerMode,
  CareerSlotData,
  ExpenseLedger,
  PlayerProfile,
  VehicleCustomizationState,
} from '../types/game';
import { computeTagLevel } from '../data/vehicles';

const STORAGE_KEY = 'angara_mesaisi_save_v3';
const LEGACY_ANKARA_KEY = 'ankara_mesaisi_save_v2';
const LEGACY_STORAGE_KEY = 'baskent_taksi_ankara_save_v1';
const CAREER_KEYS: Record<CareerMode, string> = {
  taxi: 'angara_mesaisi_career_taxi_v1',
  tag: 'angara_mesaisi_career_tag_v1',
};

export function createDefaultCustomization(): VehicleCustomizationState {
  return {
    ownedIds: ['rim_stock', 'wrap_stock', 'plate_stock', 'roof_stock', 'acc_none'],
    equippedRim: 'rim_stock',
    equippedWrap: 'wrap_stock',
    equippedPlate: 'plate_stock',
    equippedRoofSign: 'roof_stock',
    equippedAccessory: 'acc_none',
  };
}

export function createEmptyLedger(): ExpenseLedger {
  return {
    fuel: 0,
    maintenance: 0,
    plateRental: 0,
    standFee: 0,
    fines: 0,
  };
}

export function sumLedger(ledger: ExpenseLedger): number {
  return ledger.fuel + ledger.maintenance + ledger.plateRental + ledger.standFee + ledger.fines;
}

export function createDefaultCareerSlot(career: CareerMode): CareerSlotData {
  const starterVeh = career === 'taxi' ? 'taxi_emektar' : 'tag_hatchback';
  return {
    money: 150,
    totalEarned: 0,
    totalExpenses: createEmptyLedger(),
    trips: 0,
    xp: 0,
    level: 1,
    reputation: career === 'taxi' ? 4.5 : 4.7,
    ratingCount: 0,
    lostItemsReturned: 0,
    recentReviews: [],
    unlockedVehicles: [starterVeh],
    activeVehicle: starterVeh,
    discoveredDistricts: ['kizilay', 'guvenpark'],
    discoveredLandmarks: [],
    rivalsEscaped: 0,
    rivalsResolvedPeacefully: 0,
    conversationMemory: {},
    storyProgress: {},
    customization: createDefaultCustomization(),
    savedShift: null,
    highScores:
      career === 'taxi'
        ? [
            { username: 'Kızılaylı Reis', score: 940, career: 'taxi', trips: 11, date: 'Ankara' },
            { username: 'Dikmenli Memo', score: 670, career: 'taxi', trips: 8, date: 'Ankara' },
          ]
        : [
            { username: 'Tunalı Kaptanı', score: 820, career: 'tag', trips: 9, date: 'Ankara' },
            { username: 'Bahçeli Sürücü', score: 610, career: 'tag', trips: 7, date: 'Ankara' },
          ],
  };
}

function hydrateCareerSlot(career: CareerMode, raw: Partial<CareerSlotData> | undefined): CareerSlotData {
  const def = createDefaultCareerSlot(career);
  if (!raw || typeof raw !== 'object') return def;
  const starterVeh = career === 'taxi' ? 'taxi_emektar' : 'tag_hatchback';
  const merged: CareerSlotData = {
    ...def,
    ...raw,
    money: typeof raw.money === 'number' && Number.isFinite(raw.money) ? raw.money : def.money,
    totalEarned: typeof raw.totalEarned === 'number' && Number.isFinite(raw.totalEarned) ? raw.totalEarned : def.totalEarned,
    totalExpenses: { ...createEmptyLedger(), ...(raw.totalExpenses ?? {}) },
    trips: typeof raw.trips === 'number' && Number.isFinite(raw.trips) ? raw.trips : def.trips,
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? raw.xp : def.xp,
    level: computeTagLevel(typeof raw.xp === 'number' ? raw.xp : 0).level,
    reputation:
      typeof raw.reputation === 'number' && Number.isFinite(raw.reputation)
        ? Math.max(1, Math.min(5, raw.reputation))
        : def.reputation,
    ratingCount:
      typeof raw.ratingCount === 'number' && Number.isFinite(raw.ratingCount) && raw.ratingCount >= 0
        ? Math.floor(raw.ratingCount)
        : typeof raw.trips === 'number' && Number.isFinite(raw.trips) && raw.trips > 0
        ? Math.floor(raw.trips)
        : 0,
    lostItemsReturned:
      typeof raw.lostItemsReturned === 'number' && Number.isFinite(raw.lostItemsReturned) && raw.lostItemsReturned >= 0
        ? Math.floor(raw.lostItemsReturned)
        : 0,
    recentReviews: Array.isArray(raw.recentReviews)
      ? raw.recentReviews
          .filter((r) => r && typeof r.passengerName === 'string' && typeof r.comment === 'string')
          .slice(0, 8)
          .map((r) => ({ ...r }))
      : [],
    unlockedVehicles: Array.isArray(raw.unlockedVehicles)
      ? Array.from(new Set([starterVeh, ...raw.unlockedVehicles.filter((v) => v.startsWith(career === 'taxi' ? 'taxi_' : 'tag_'))]))
      : def.unlockedVehicles,
    activeVehicle:
      typeof raw.activeVehicle === 'string' && raw.activeVehicle.startsWith(career === 'taxi' ? 'taxi_' : 'tag_')
        ? raw.activeVehicle
        : starterVeh,
    discoveredDistricts: Array.isArray(raw.discoveredDistricts) ? [...raw.discoveredDistricts] : [...def.discoveredDistricts],
    discoveredLandmarks: Array.isArray(raw.discoveredLandmarks) ? [...raw.discoveredLandmarks] : [],
    rivalsEscaped: typeof raw.rivalsEscaped === 'number' ? raw.rivalsEscaped : 0,
    rivalsResolvedPeacefully: typeof raw.rivalsResolvedPeacefully === 'number' ? raw.rivalsResolvedPeacefully : 0,
    conversationMemory:
      raw.conversationMemory && typeof raw.conversationMemory === 'object'
        ? JSON.parse(JSON.stringify(raw.conversationMemory))
        : {},
    storyProgress:
      raw.storyProgress && typeof raw.storyProgress === 'object' ? { ...raw.storyProgress } : {},
    customization: {
      ...createDefaultCustomization(),
      ...(raw.customization ?? {}),
      ownedIds: Array.isArray(raw.customization?.ownedIds)
        ? Array.from(
            new Set([
              'rim_stock',
              'wrap_stock',
              'plate_stock',
              'roof_stock',
              'acc_none',
              ...raw.customization.ownedIds,
            ])
          )
        : createDefaultCustomization().ownedIds,
    },
    savedShift:
      raw.savedShift && raw.savedShift.career === career
        ? {
            ...raw.savedShift,
            timeMinutes: Number.isFinite(raw.savedShift.timeMinutes) ? raw.savedShift.timeMinutes : 300,
            playerX: Number.isFinite(raw.savedShift.playerX) ? raw.savedShift.playerX : 0,
            playerZ: Number.isFinite(raw.savedShift.playerZ) ? raw.savedShift.playerZ : 0,
            playerAngle: Number.isFinite(raw.savedShift.playerAngle) ? raw.savedShift.playerAngle : Math.PI,
          }
        : null,
    highScores:
      Array.isArray(raw.highScores) && raw.highScores.length > 0
        ? raw.highScores.map((h) => ({ ...h }))
        : def.highScores,
  };
  return merged;
}

function applySlotToProfileView(profile: PlayerProfile, career: CareerMode): void {
  if (!profile.careers) {
    profile.careers = {
      taxi: createDefaultCareerSlot('taxi'),
      tag: createDefaultCareerSlot('tag'),
    };
  }
  const slot = profile.careers[career];
  const taxiSlot = profile.careers.taxi;
  const tagSlot = profile.careers.tag;

  profile.preferredCareer = career;
  profile.money = slot.money;
  profile.totalEarned = slot.totalEarned;
  profile.totalExpenses = { ...createEmptyLedger(), ...slot.totalExpenses };
  profile.taxiTrips = taxiSlot.trips;
  profile.tagTrips = tagSlot.trips;
  profile.xp = slot.xp;
  profile.tagLevel = computeTagLevel(slot.xp).level;
  profile.taxiReputation = taxiSlot.reputation;
  profile.tagReputation = tagSlot.reputation;
  profile.taxiRatingCount = taxiSlot.ratingCount ?? taxiSlot.trips ?? 0;
  profile.tagRatingCount = tagSlot.ratingCount ?? tagSlot.trips ?? 0;
  profile.lostItemsReturned = slot.lostItemsReturned ?? 0;
  profile.recentReviews = Array.isArray(slot.recentReviews) ? slot.recentReviews.map((r) => ({ ...r })) : [];
  profile.unlockedVehicles = Array.from(new Set([...taxiSlot.unlockedVehicles, ...tagSlot.unlockedVehicles]));
  profile.activeTaxiVehicle = taxiSlot.activeVehicle;
  profile.activeTagVehicle = tagSlot.activeVehicle;
  profile.discoveredDistricts = [...slot.discoveredDistricts];
  profile.discoveredLandmarks = [...slot.discoveredLandmarks];
  profile.rivalsEscaped = slot.rivalsEscaped;
  profile.rivalsResolvedPeacefully = slot.rivalsResolvedPeacefully;
  profile.conversationMemory = JSON.parse(JSON.stringify(slot.conversationMemory));
  profile.storyProgress = { ...slot.storyProgress };
  profile.customization = {
    ...createDefaultCustomization(),
    ...slot.customization,
    ownedIds: [...slot.customization.ownedIds],
  };
  profile.savedShift = slot.savedShift ? { ...slot.savedShift } : null;
  profile.highScores = slot.highScores.map((h) => ({ ...h }));
}

export function syncProfileToActiveCareer(profile: PlayerProfile): void {
  if (!profile.careers) {
    profile.careers = {
      taxi: createDefaultCareerSlot('taxi'),
      tag: createDefaultCareerSlot('tag'),
    };
  }
  const active = profile.preferredCareer ?? 'taxi';
  const starterVeh = active === 'taxi' ? 'taxi_emektar' : 'tag_hatchback';
  const prefix = active === 'taxi' ? 'taxi_' : 'tag_';
  const prevSlot = profile.careers[active];

  const activeUnlocked = Array.from(
    new Set([starterVeh, ...profile.unlockedVehicles.filter((v) => v.startsWith(prefix))])
  );
  const activeVeh = active === 'taxi' ? profile.activeTaxiVehicle : profile.activeTagVehicle;

  profile.careers[active] = {
    ...prevSlot,
    money: profile.money,
    totalEarned: profile.totalEarned,
    totalExpenses: { ...createEmptyLedger(), ...profile.totalExpenses },
    trips: active === 'taxi' ? profile.taxiTrips : profile.tagTrips,
    xp: profile.xp,
    level: computeTagLevel(profile.xp).level,
    reputation: active === 'taxi' ? profile.taxiReputation : profile.tagReputation,
    ratingCount:
      active === 'taxi'
        ? (profile.taxiRatingCount ?? prevSlot.ratingCount ?? profile.taxiTrips)
        : (profile.tagRatingCount ?? prevSlot.ratingCount ?? profile.tagTrips),
    lostItemsReturned: profile.lostItemsReturned ?? prevSlot.lostItemsReturned ?? 0,
    recentReviews: Array.isArray(profile.recentReviews)
      ? profile.recentReviews.slice(0, 8).map((r) => ({ ...r }))
      : prevSlot.recentReviews ?? [],
    unlockedVehicles: activeUnlocked,
    activeVehicle: activeVeh.startsWith(prefix) ? activeVeh : starterVeh,
    discoveredDistricts: [...profile.discoveredDistricts],
    discoveredLandmarks: [...profile.discoveredLandmarks],
    rivalsEscaped: profile.rivalsEscaped,
    rivalsResolvedPeacefully: profile.rivalsResolvedPeacefully,
    conversationMemory: JSON.parse(JSON.stringify(profile.conversationMemory ?? {})),
    storyProgress: { ...(profile.storyProgress ?? {}) },
    customization: profile.customization
      ? { ...profile.customization, ownedIds: [...profile.customization.ownedIds] }
      : createDefaultCustomization(),
    savedShift:
      profile.savedShift && profile.savedShift.career === active
        ? { ...profile.savedShift }
        : profile.savedShift === null
        ? null
        : prevSlot.savedShift,
    highScores: profile.highScores.map((h) => ({ ...h })),
  };
}

/**
 * Switches the active career view without EVER resetting or overwriting the other career's history,
 * balance, statistics, unlocked vehicles, garage customization, story progress, or saved shift!
 */
export function switchCareerProfile(profile: PlayerProfile, nextCareer: CareerMode): PlayerProfile {
  syncProfileToActiveCareer(profile);
  applySlotToProfileView(profile, nextCareer);
  saveProfile(profile);
  return profile;
}

export function createDefaultProfile(): PlayerProfile {
  const taxiSlot = createDefaultCareerSlot('taxi');
  const tagSlot = createDefaultCareerSlot('tag');
  const base: PlayerProfile = {
    username: 'MİSAFİR',
    driverAge: 36,
    preferredCareer: 'taxi',
    money: taxiSlot.money,
    totalEarned: 0,
    totalExpenses: createEmptyLedger(),
    taxiTrips: 0,
    tagTrips: 0,
    xp: 0,
    tagLevel: 1,
    taxiReputation: taxiSlot.reputation,
    tagReputation: tagSlot.reputation,
    taxiRatingCount: 0,
    tagRatingCount: 0,
    lostItemsReturned: 0,
    recentReviews: [],
    unlockedVehicles: ['taxi_emektar', 'tag_hatchback'],
    activeTaxiVehicle: 'taxi_emektar',
    activeTagVehicle: 'tag_hatchback',
    discoveredDistricts: ['kizilay', 'guvenpark'],
    discoveredLandmarks: [],
    rivalsEscaped: 0,
    rivalsResolvedPeacefully: 0,
    conversationMemory: {},
    storyProgress: {},
    customization: createDefaultCustomization(),
    savedShift: null,
    careers: { taxi: taxiSlot, tag: tagSlot },
    highScores: taxiSlot.highScores.map((h) => ({ ...h })),
    camera: {
      mode: '2.5d',
      tilt: 0.62,
      rotation: 0,
      zoom: 1.0,
      followHeading: true,
    },
    voice: {
      freeChatEnabled: true,
      ttsEnabled: false,
      sfxEnabled: true,
      sfxVolume: 0.7,
      musicEnabled: true,
      musicVolume: 0.45,
    },
    driving: {
      steeringSensitivity: 0.85,
      drivingAssist: true,
    },
    graphicsQuality:
      typeof window !== 'undefined' && (('ontouchstart' in window) || (navigator.maxTouchPoints ?? 0) > 0)
        ? 'medium'
        : 'high',
    learnedResponses: [],
  };
  return base;
}

export function loadProfile(): PlayerProfile {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_ANKARA_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const defaults = createDefaultProfile();

    const preferred: CareerMode = parsed.preferredCareer === 'tag' ? 'tag' : 'taxi';

    // Load dedicated per-career backups if available, else migrate cleanly from legacy single-slot save
    const rawTaxiKey = window.localStorage.getItem(CAREER_KEYS.taxi);
    const rawTagKey = window.localStorage.getItem(CAREER_KEYS.tag);

    let taxiSlot: CareerSlotData;
    let tagSlot: CareerSlotData;

    if (parsed.careers?.taxi || rawTaxiKey) {
      taxiSlot = hydrateCareerSlot(
        'taxi',
        parsed.careers?.taxi ?? (rawTaxiKey ? (JSON.parse(rawTaxiKey) as Partial<CareerSlotData>) : undefined)
      );
    } else if (preferred === 'taxi') {
      taxiSlot = hydrateCareerSlot('taxi', {
        money: parsed.money,
        totalEarned: parsed.totalEarned,
        totalExpenses: parsed.totalExpenses,
        trips: parsed.taxiTrips ?? 0,
        xp: parsed.xp,
        reputation: parsed.taxiReputation,
        unlockedVehicles: parsed.unlockedVehicles,
        activeVehicle: parsed.activeTaxiVehicle,
        discoveredDistricts: parsed.discoveredDistricts,
        discoveredLandmarks: parsed.discoveredLandmarks,
        rivalsEscaped: parsed.rivalsEscaped,
        rivalsResolvedPeacefully: parsed.rivalsResolvedPeacefully,
        conversationMemory: parsed.conversationMemory,
        storyProgress: parsed.storyProgress,
        customization: parsed.customization,
        savedShift: parsed.savedShift?.career === 'taxi' ? parsed.savedShift : null,
        highScores: parsed.highScores?.filter((h) => h.career === 'taxi'),
      });
    } else {
      taxiSlot = hydrateCareerSlot('taxi', {
        trips: parsed.taxiTrips ?? 0,
        reputation: parsed.taxiReputation,
        unlockedVehicles: parsed.unlockedVehicles,
        activeVehicle: parsed.activeTaxiVehicle,
      });
    }

    if (parsed.careers?.tag || rawTagKey) {
      tagSlot = hydrateCareerSlot(
        'tag',
        parsed.careers?.tag ?? (rawTagKey ? (JSON.parse(rawTagKey) as Partial<CareerSlotData>) : undefined)
      );
    } else if (preferred === 'tag') {
      tagSlot = hydrateCareerSlot('tag', {
        money: parsed.money,
        totalEarned: parsed.totalEarned,
        totalExpenses: parsed.totalExpenses,
        trips: parsed.tagTrips ?? 0,
        xp: parsed.xp,
        reputation: parsed.tagReputation,
        unlockedVehicles: parsed.unlockedVehicles,
        activeVehicle: parsed.activeTagVehicle,
        discoveredDistricts: parsed.discoveredDistricts,
        discoveredLandmarks: parsed.discoveredLandmarks,
        rivalsEscaped: parsed.rivalsEscaped,
        rivalsResolvedPeacefully: parsed.rivalsResolvedPeacefully,
        conversationMemory: parsed.conversationMemory,
        storyProgress: parsed.storyProgress,
        customization: parsed.customization,
        savedShift: parsed.savedShift?.career === 'tag' ? parsed.savedShift : null,
        highScores: parsed.highScores?.filter((h) => h.career === 'tag'),
      });
    } else {
      tagSlot = hydrateCareerSlot('tag', {
        trips: parsed.tagTrips ?? 0,
        reputation: parsed.tagReputation,
        unlockedVehicles: parsed.unlockedVehicles,
        activeVehicle: parsed.activeTagVehicle,
      });
    }

    const merged: PlayerProfile = {
      ...defaults,
      username: typeof parsed.username === 'string' && parsed.username.trim() ? parsed.username : defaults.username,
      driverPortraitId: parsed.driverPortraitId,
      driverAge:
        typeof parsed.driverAge === 'number' && Number.isFinite(parsed.driverAge)
          ? Math.max(18, Math.min(75, Math.round(parsed.driverAge)))
          : defaults.driverAge,
      preferredCareer: preferred,
      careers: { taxi: taxiSlot, tag: tagSlot },
      camera: { ...defaults.camera, ...(parsed.camera ?? {}), mode: '2.5d' },
      voice: { ...defaults.voice, ...(parsed.voice ?? {}) },
      driving: { ...defaults.driving, ...(parsed.driving ?? {}) },
      graphicsQuality:
        parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'medium' || parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : defaults.graphicsQuality,
      learnedResponses: Array.isArray(parsed.learnedResponses)
        ? parsed.learnedResponses.filter(
            (item) =>
              item &&
              typeof item.trigger === 'string' &&
              typeof item.reply === 'string' &&
              item.trigger.trim().length > 0 &&
              item.reply.trim().length > 0
          )
        : [],
    };

    applySlotToProfileView(merged, preferred);
    saveProfile(merged);
    return merged;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    syncProfileToActiveCareer(profile);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    if (profile.careers) {
      window.localStorage.setItem(CAREER_KEYS.taxi, JSON.stringify(profile.careers.taxi));
      window.localStorage.setItem(CAREER_KEYS.tag, JSON.stringify(profile.careers.tag));
    }
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}
