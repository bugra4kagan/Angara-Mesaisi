import { ExpenseLedger, PlayerProfile, VehicleCustomizationState } from '../types/game';
import { computeTagLevel } from '../data/vehicles';

const STORAGE_KEY = 'angara_mesaisi_save_v3';
const LEGACY_ANKARA_KEY = 'ankara_mesaisi_save_v2';
const LEGACY_STORAGE_KEY = 'baskent_taksi_ankara_save_v1';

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

export function createDefaultProfile(): PlayerProfile {
  return {
    username: 'MİSAFİR',
    preferredCareer: 'taxi',
    money: 150,
    totalEarned: 0,
    totalExpenses: createEmptyLedger(),
    taxiTrips: 0,
    tagTrips: 0,
    xp: 0,
    tagLevel: 1,
    taxiReputation: 4.5,
    tagReputation: 4.7,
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
    highScores: [
      { username: 'Kızılaylı Reis', score: 940, career: 'taxi', trips: 11, date: 'Ankara' },
      { username: 'Tunalı Kaptanı', score: 820, career: 'tag', trips: 9, date: 'Ankara' },
      { username: 'Dikmenli Memo', score: 670, career: 'taxi', trips: 8, date: 'Ankara' },
    ],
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
    },
    driving: {
      steeringSensitivity: 0.85,
      drivingAssist: true,
    },
    learnedResponses: [],
  };
}

export function loadProfile(): PlayerProfile {
  try {
    // Seamlessly preserve existing save data from earlier Ankara Mesaisi & Başkent Taksi saves!
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_ANKARA_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const defaults = createDefaultProfile();
    const merged: PlayerProfile = {
      ...defaults,
      ...parsed,
      totalExpenses: { ...createEmptyLedger(), ...(parsed.totalExpenses ?? {}) },
      conversationMemory:
        parsed.conversationMemory && typeof parsed.conversationMemory === 'object'
          ? parsed.conversationMemory
          : {},
      storyProgress:
        parsed.storyProgress && typeof parsed.storyProgress === 'object'
          ? parsed.storyProgress
          : {},
      customization: {
        ...createDefaultCustomization(),
        ...(parsed.customization ?? {}),
        ownedIds: Array.isArray(parsed.customization?.ownedIds)
          ? Array.from(
              new Set([
                'rim_stock',
                'wrap_stock',
                'plate_stock',
                'roof_stock',
                'acc_none',
                ...parsed.customization.ownedIds,
              ])
            )
          : createDefaultCustomization().ownedIds,
      },
      camera: { ...defaults.camera, ...(parsed.camera ?? {}), mode: '2.5d' },
      voice: { ...defaults.voice, ...(parsed.voice ?? {}) },
      driving: { ...defaults.driving, ...(parsed.driving ?? {}) },
      unlockedVehicles: Array.isArray(parsed.unlockedVehicles)
        ? Array.from(new Set(['taxi_emektar', 'tag_hatchback', ...parsed.unlockedVehicles]))
        : defaults.unlockedVehicles,
      discoveredDistricts: Array.isArray(parsed.discoveredDistricts)
        ? parsed.discoveredDistricts
        : defaults.discoveredDistricts,
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
        ? parsed.discoveredLandmarks
        : defaults.discoveredLandmarks,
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
      highScores:
        Array.isArray(parsed.highScores) && parsed.highScores.length > 0
          ? parsed.highScores
          : defaults.highScores,
    };
    merged.tagLevel = computeTagLevel(merged.xp).level;
    // Persist under the new Angara Mesaisi key immediately if migrated
    if (!window.localStorage.getItem(STORAGE_KEY)) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    profile.tagLevel = computeTagLevel(profile.xp).level;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota / private-browsing errors gracefully
  }
}

export function resetProfile(): PlayerProfile {
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}
