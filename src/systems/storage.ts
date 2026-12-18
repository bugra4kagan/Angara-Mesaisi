import { mergeRecords } from './careerGoals';
import {
  BossCareerState,
  CareerMode,
  CareerSlotData,
  ExpenseLedger,
  PassengerMemoryEntry,
  PlayerProfile,
  SaveConflictSummary,
  SaveEnvelope,
  VehicleCustomizationState,
} from '../types/game';
import { computeTagLevel } from '../data/vehicles';
import { createDefaultBossState, hydrateBossState } from '../data/bossProgression';
import { createDefaultMonetizationState, hydrateMonetizationState, monetization } from './monetization';
import { getNativePlatform } from './nativeBridge';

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
    carWash: 0,
    homeRent: 0,
    plateRental: 0,
    standFee: 0,
    fines: 0,
  };
}

export function sumLedger(ledger: ExpenseLedger): number {
  return (
    (ledger.fuel ?? 0) +
    (ledger.maintenance ?? 0) +
    (ledger.carWash ?? 0) +
    (ledger.homeRent ?? 0) +
    (ledger.plateRental ?? 0) +
    (ledger.standFee ?? 0) +
    (ledger.fines ?? 0)
  );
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
    boss: createDefaultBossState(career),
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
    careerRecord: raw.careerRecord ? JSON.parse(JSON.stringify(raw.careerRecord)) : undefined,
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
    boss: hydrateBossState(career, raw.boss),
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
  profile.careerRecord = slot.careerRecord ? JSON.parse(JSON.stringify(slot.careerRecord)) : undefined;
  profile.storyProgress = { ...slot.storyProgress };
  profile.customization = {
    ...createDefaultCustomization(),
    ...slot.customization,
    ownedIds: [...slot.customization.ownedIds],
  };
  profile.boss = hydrateBossState(career, slot.boss);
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
    careerRecord: profile.careerRecord ? JSON.parse(JSON.stringify(profile.careerRecord)) : undefined,
    storyProgress: { ...(profile.storyProgress ?? {}) },
    customization: profile.customization
      ? { ...profile.customization, ownedIds: [...profile.customization.ownedIds] }
      : createDefaultCustomization(),
    boss: hydrateBossState(active, profile.boss ?? prevSlot.boss),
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
    boss: createDefaultBossState('taxi'),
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
      engineVolume: 0.5,
      ambienceVolume: 0.45,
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
    monetization: createDefaultMonetizationState(),
  };
  return base;
}

const CORRUPT_SAVE_QUARANTINE_KEY = 'angara_mesaisi_corrupt_save_v1';

/**
 * Loads the local save. If the main save cannot be read, progress is never silently
 * replaced: the unreadable payload is quarantined first, then recovery tries the
 * per-career slot copies, then the local safety backup, and only then a fresh profile.
 */
export function loadProfile(): PlayerProfile {
  let raw: string | null = null;
  try {
    raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_ANKARA_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
  } catch {
    return createDefaultProfile();
  }
  if (!raw) return createDefaultProfile();
  try {
    return hydrateStoredProfile(raw);
  } catch {
    // Fall through to recovery below.
  }
  try {
    window.localStorage.setItem(CORRUPT_SAVE_QUARANTINE_KEY, raw);
  } catch {
    // Quota or private mode: recovery still continues.
  }
  let hasCareerCopies = false;
  try {
    hasCareerCopies = Boolean(
      window.localStorage.getItem(CAREER_KEYS.taxi) || window.localStorage.getItem(CAREER_KEYS.tag)
    );
  } catch {
    hasCareerCopies = false;
  }
  if (hasCareerCopies) {
    try {
      return hydrateStoredProfile('{}');
    } catch {
      // Career copies unreadable too.
    }
  }
  const restored = restoreLocalSafetyBackup();
  if (restored) return restored;
  return createDefaultProfile();
}

function hydrateStoredProfile(raw: string): PlayerProfile {
  {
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
        careerRecord: parsed.careerRecord,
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
        careerRecord: parsed.careerRecord,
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
      monetization: hydrateMonetizationState(parsed.monetization),
    };

    monetization.syncCosmeticEntitlements(merged);
    applySlotToProfileView(merged, preferred);
    // Hydration and migration are reads of the same progress.
    saveProfile(merged, true);
    return merged;
  }
}

const SAVE_META_KEY = 'angara_mesaisi_save_meta_v1';
const SAFETY_BACKUP_KEY = 'angara_mesaisi_safety_backup_v1';
const DEVICE_ID_KEY = 'angara_mesaisi_device_id_v1';
const SAVE_SCHEMA_VERSION = 2;
const APP_VERSION = '2.0.1';

interface LocalSaveMeta {
  revision: number;
  updatedAt: number;
}

function getSafeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined'
      ? window.localStorage
      : typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? (globalThis as unknown as { localStorage: Storage }).localStorage
      : null;
  } catch {
    return null;
  }
}

export function getOrCreateDeviceId(): string {
  const ls = getSafeStorage();
  try {
    const existing = ls?.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    ls?.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return 'dev_offline';
  }
}

function readLocalSaveMeta(): LocalSaveMeta {
  const ls = getSafeStorage();
  try {
    const raw = ls?.getItem(SAVE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalSaveMeta>;
      if (typeof parsed.revision === 'number' && typeof parsed.updatedAt === 'number') {
        return { revision: parsed.revision, updatedAt: parsed.updatedAt };
      }
    }
  } catch {
    // ignore
  }
  return { revision: 1, updatedAt: Date.now() };
}

function writeLocalSaveMeta(meta: LocalSaveMeta): void {
  const ls = getSafeStorage();
  try {
    ls?.setItem(SAVE_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

// ==================== RAW SAVE ACCESS (native Preferences vault layer) ====================
type SaveCommitListener = (rawMainSave: string, revision: number) => void;
let saveCommitListener: SaveCommitListener | null = null;

/** Called after every successful local save with the exact committed main-save JSON. */
export function setSaveCommitListener(listener: SaveCommitListener | null): void {
  saveCommitListener = listener;
}

export function readRawMainSave(): string | null {
  try {
    return getSafeStorage()?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Writes a vault payload back as the main save, quarantining any unreadable local payload first. */
export function restoreRawMainSave(raw: string, revision: number): boolean {
  const ls = getSafeStorage();
  if (!ls) return false;
  try {
    const current = ls.getItem(STORAGE_KEY);
    if (current && scoreRawSave(current) === null) ls.setItem(CORRUPT_SAVE_QUARANTINE_KEY, current);
    ls.setItem(STORAGE_KEY, raw);
    const meta = readLocalSaveMeta();
    writeLocalSaveMeta({ revision: Math.max(meta.revision, revision), updatedAt: Date.now() });
    return true;
  } catch {
    return false;
  }
}

/** Progress score of a raw main save, or null when it is not a readable save object. */
export function scoreRawSave(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const score = computeProfileProgressScore(parsed as PlayerProfile);
    return Number.isFinite(score) ? score : 0;
  } catch {
    return null;
  }
}

let freshScoreCache: number | null = null;
/** Score of a brand-new profile; saves at or below it carry no progress worth protecting. */
export function freshProfileScore(): number {
  if (freshScoreCache === null) {
    const p = createDefaultProfile();
    syncProfileToActiveCareer(p);
    const score = computeProfileProgressScore(p);
    freshScoreCache = Number.isFinite(score) ? score : 0;
  }
  return freshScoreCache;
}

export function saveProfile(profile: PlayerProfile, skipRevisionBump = false): void {
  const ls = getSafeStorage();
  try {
    syncProfileToActiveCareer(profile);
    if (ls) {
      ls.setItem(STORAGE_KEY, JSON.stringify(profile));
      if (profile.careers) {
        ls.setItem(CAREER_KEYS.taxi, JSON.stringify(profile.careers.taxi));
        ls.setItem(CAREER_KEYS.tag, JSON.stringify(profile.careers.tag));
      }
      if (!skipRevisionBump) {
        const cur = readLocalSaveMeta();
        writeLocalSaveMeta({ revision: cur.revision + 1, updatedAt: Date.now() });
      }
      const committed = ls.getItem(STORAGE_KEY);
      if (committed && saveCommitListener) {
        try {
          saveCommitListener(committed, readLocalSaveMeta().revision);
        } catch {
          // Mirror failures never block local saving.
        }
      }
    }
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export function loadSaveEnvelope(): SaveEnvelope {
  const profile = loadProfile();
  syncProfileToActiveCareer(profile);
  const meta = readLocalSaveMeta();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    revision: meta.revision,
    updatedAt: meta.updatedAt,
    deviceId: getOrCreateDeviceId(),
    platform: getNativePlatform(),
    appVersion: APP_VERSION,
    profile: JSON.parse(JSON.stringify(profile)) as PlayerProfile,
  };
}

export function hydrateExternalProfile(rawProfile: Partial<PlayerProfile>): PlayerProfile {
  const defaults = createDefaultProfile();
  const preferred: CareerMode = rawProfile.preferredCareer === 'tag' ? 'tag' : 'taxi';
  const legacyFallback = (career: CareerMode): Partial<CareerSlotData> | undefined => {
    if (rawProfile.careers?.[career]) return rawProfile.careers[career];
    if (career !== preferred) return undefined;
    return {
      money: rawProfile.money,
      totalEarned: rawProfile.totalEarned,
      totalExpenses: rawProfile.totalExpenses,
      trips: career === 'taxi' ? rawProfile.taxiTrips : rawProfile.tagTrips,
      xp: rawProfile.xp,
      reputation: career === 'taxi' ? rawProfile.taxiReputation : rawProfile.tagReputation,
      unlockedVehicles: rawProfile.unlockedVehicles,
      activeVehicle: career === 'taxi' ? rawProfile.activeTaxiVehicle : rawProfile.activeTagVehicle,
      discoveredDistricts: rawProfile.discoveredDistricts,
      discoveredLandmarks: rawProfile.discoveredLandmarks,
      conversationMemory: rawProfile.conversationMemory,
      careerRecord: rawProfile.careerRecord,
      storyProgress: rawProfile.storyProgress,
      customization: rawProfile.customization,
      boss: rawProfile.boss,
      savedShift: rawProfile.savedShift ?? null,
      highScores: rawProfile.highScores,
    };
  };
  const taxiSlot = hydrateCareerSlot('taxi', legacyFallback('taxi'));
  const tagSlot = hydrateCareerSlot('tag', legacyFallback('tag'));
  const merged: PlayerProfile = {
    ...defaults,
    username:
      typeof rawProfile.username === 'string' && rawProfile.username.trim()
        ? rawProfile.username
        : defaults.username,
    driverPortraitId: rawProfile.driverPortraitId,
    driverAge:
      typeof rawProfile.driverAge === 'number' && Number.isFinite(rawProfile.driverAge)
        ? Math.max(18, Math.min(75, Math.round(rawProfile.driverAge)))
        : defaults.driverAge,
    preferredCareer: preferred,
    careers: { taxi: taxiSlot, tag: tagSlot },
    camera: { ...defaults.camera, ...(rawProfile.camera ?? {}), mode: '2.5d' },
    voice: { ...defaults.voice, ...(rawProfile.voice ?? {}) },
    driving: { ...defaults.driving, ...(rawProfile.driving ?? {}) },
    graphicsQuality:
      rawProfile.graphicsQuality === 'low' ||
      rawProfile.graphicsQuality === 'medium' ||
      rawProfile.graphicsQuality === 'high'
        ? rawProfile.graphicsQuality
        : defaults.graphicsQuality,
    learnedResponses: Array.isArray(rawProfile.learnedResponses) ? [...rawProfile.learnedResponses] : [],
    monetization: hydrateMonetizationState(rawProfile.monetization),
  };
  monetization.syncCosmeticEntitlements(merged);
  applySlotToProfileView(merged, preferred);
  return merged;
}

export function saveProfileFromEnvelope(envelope: SaveEnvelope): PlayerProfile {
  const hydrated = hydrateExternalProfile(envelope.profile);
  saveProfile(hydrated, true);
  writeLocalSaveMeta({
    revision: Math.max(1, envelope.revision),
    updatedAt: envelope.updatedAt || Date.now(),
  });
  return hydrated;
}

export function saveLocalSafetyBackup(envelope: SaveEnvelope): void {
  const ls = getSafeStorage();
  try {
    ls?.setItem(SAFETY_BACKUP_KEY, JSON.stringify(envelope));
  } catch {
    // ignore
  }
}

export function hasLocalSafetyBackup(): boolean {
  const ls = getSafeStorage();
  try {
    return Boolean(ls?.getItem(SAFETY_BACKUP_KEY));
  } catch {
    return false;
  }
}

export function restoreLocalSafetyBackup(): PlayerProfile | null {
  const ls = getSafeStorage();
  try {
    const raw = ls?.getItem(SAFETY_BACKUP_KEY);
    if (!raw) return null;
    const env = JSON.parse(raw) as SaveEnvelope;
    if (!env || !env.profile) return null;
    return saveProfileFromEnvelope({
      ...env,
      revision: readLocalSaveMeta().revision + 1,
      updatedAt: Date.now(),
    });
  } catch {
    return null;
  }
}

export function computeCareerProgressScore(slot: CareerSlotData | undefined): number {
  if (!slot) return 0;
  const storyChapters = Object.values(slot.storyProgress ?? {}).reduce((a, b) => a + b, 0);
  const memoryRides = Object.values(slot.conversationMemory ?? {}).reduce((a, m) => a + (m?.ridesCount ?? 0), 0);
  const boss = slot.boss;
  const bossScore = boss
    ? (boss.ownedPropertyIds?.length ?? 0) * 520 +
      (boss.ownsTaxiLicense ? 700 : 0) +
      (boss.businessLevel ?? 0) * 480 +
      (boss.hiredDrivers?.length ?? 0) * 240 +
      (boss.extraGarageSlots ?? 0) * 160 +
      (boss.claimedMilestones?.length ?? 0) * 140
    : 0;
  return (
    slot.trips * 120 +
    slot.xp * 0.8 +
    Math.max(0, slot.totalEarned) * 0.25 +
    (slot.unlockedVehicles?.length ?? 1) * 260 +
    (slot.customization?.ownedIds?.length ?? 5) * 45 +
    storyChapters * 300 +
    memoryRides * 35 +
    (slot.discoveredLandmarks?.length ?? 0) * 40 +
    (slot.discoveredDistricts?.length ?? 0) * 25 +
    bossScore
  );
}

export function computeProfileProgressScore(profile: PlayerProfile): number {
  return (
    computeCareerProgressScore(profile.careers?.taxi) +
    computeCareerProgressScore(profile.careers?.tag)
  );
}

function mergeConversationMemories(
  a: Record<string, PassengerMemoryEntry>,
  b: Record<string, PassengerMemoryEntry>
): Record<string, PassengerMemoryEntry> {
  const out: Record<string, PassengerMemoryEntry> = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const ma = a?.[k];
    const mb = b?.[k];
    if (ma && mb) {
      const winner = ma.ridesCount >= mb.ridesCount ? ma : mb;
      out[k] = {
        ridesCount: Math.max(ma.ridesCount, mb.ridesCount),
        lastTopics: Array.from(new Set([...(ma.lastTopics ?? []), ...(mb.lastTopics ?? [])])).slice(-5),
        lastMood: winner.lastMood,
        lastTip: Math.max(ma.lastTip, mb.lastTip),
        lastStars: winner.lastStars, favoriteStops: winner.favoriteStops,
        lastDistrict: winner.lastDistrict ?? ma.lastDistrict ?? mb.lastDistrict,
        lastWeather: winner.lastWeather ?? ma.lastWeather ?? mb.lastWeather,
      };
    } else if (ma) {
      out[k] = { ...ma };
    } else if (mb) {
      out[k] = { ...mb };
    }
  }
  return out;
}

function mergeBossStates(
  career: CareerMode,
  primary: BossCareerState | undefined,
  secondary: BossCareerState | undefined
): BossCareerState {
  const a = hydrateBossState(career, primary);
  const b = hydrateBossState(career, secondary);
  const ownedPropertyIds = Array.from(new Set([...a.ownedPropertyIds, ...b.ownedPropertyIds]));
  const rentedCandidate = a.rentedPropertyId ?? b.rentedPropertyId;
  const rentedPropertyId = rentedCandidate && !ownedPropertyIds.includes(rentedCandidate) ? rentedCandidate : null;
  const homeCandidate = a.homePropertyId ?? b.homePropertyId;
  const homePropertyId =
    homeCandidate && (ownedPropertyIds.includes(homeCandidate) || rentedPropertyId === homeCandidate)
      ? homeCandidate
      : ownedPropertyIds[ownedPropertyIds.length - 1] ?? rentedPropertyId ?? null;

  const driverMap = new Map(b.hiredDrivers.map((d) => [d.id, { ...d }]));
  for (const d of a.hiredDrivers) {
    const prev = driverMap.get(d.id);
    driverMap.set(d.id, {
      ...d,
      totalEarned: Math.max(d.totalEarned, prev?.totalEarned ?? 0),
    });
  }
  const mergedDrivers = Array.from(driverMap.values()).slice(0, 6);

  const mergedVehAcc: Record<string, number> = { ...b.vehicleAccidents };
  for (const [vid, cnt] of Object.entries(a.vehicleAccidents)) {
    mergedVehAcc[vid] = Math.max(cnt, mergedVehAcc[vid] ?? 0);
  }

  return hydrateBossState(career, {
    ownedPropertyIds,
    rentedPropertyId,
    homePropertyId,
    extraGarageSlots: Math.max(a.extraGarageSlots, b.extraGarageSlots),
    ownsTaxiLicense: career === 'taxi' && (a.ownsTaxiLicense || b.ownsTaxiLicense),
    businessLevel: Math.max(a.businessLevel, b.businessLevel),
    businessName: a.businessName || b.businessName,
    hiredDrivers: mergedDrivers,
    businessTotalNet: Math.max(a.businessTotalNet, b.businessTotalNet),
    claimedMilestones: Array.from(new Set([...a.claimedMilestones, ...b.claimedMilestones])),
    customPlates: { ...b.customPlates, ...a.customPlates },
    vehicleDamage: { ...b.vehicleDamage, ...a.vehicleDamage },
    vehicleFuel: { ...(b.vehicleFuel ?? {}), ...(a.vehicleFuel ?? {}) },
    vehicleMaintenance: { ...(b.vehicleMaintenance ?? {}), ...(a.vehicleMaintenance ?? {}) },
    vehicleCleanliness: { ...(b.vehicleCleanliness ?? {}), ...(a.vehicleCleanliness ?? {}) },
    lifetimeAccidents: Math.max(a.lifetimeAccidents, b.lifetimeAccidents),
    vehicleAccidents: mergedVehAcc,
    energy: a.energy,
    unpaidRentDays: a.rentedPropertyId ? a.unpaidRentDays : b.unpaidRentDays,
  });
}

export function mergeCareerSlot(
  localSlot: CareerSlotData,
  cloudSlot: CareerSlotData,
  career: CareerMode = localSlot.activeVehicle.startsWith('tag_') ? 'tag' : 'taxi'
): CareerSlotData {
  const localScore = computeCareerProgressScore(localSlot);
  const cloudScore = computeCareerProgressScore(cloudSlot);
  const primary = localScore >= cloudScore ? localSlot : cloudSlot;
  const secondary = localScore >= cloudScore ? cloudSlot : localSlot;

  const mergedStory: Record<string, number> = { ...(secondary.storyProgress ?? {}) };
  for (const [k, v] of Object.entries(primary.storyProgress ?? {})) {
    mergedStory[k] = Math.max(v, mergedStory[k] ?? 0);
  }

  const mergedUnlocked = Array.from(
    new Set([...(primary.unlockedVehicles ?? []), ...(secondary.unlockedVehicles ?? [])])
  );
  const mergedOwnedCust = Array.from(
    new Set([...(primary.customization?.ownedIds ?? []), ...(secondary.customization?.ownedIds ?? [])])
  );
  const mergedHighScores = [...(primary.highScores ?? []), ...(secondary.highScores ?? [])]
    .sort((x, y) => y.score - x.score)
    .slice(0, 8);

  return {
    ...primary,
    money: Math.max(primary.money, secondary.money),
    totalEarned: Math.max(primary.totalEarned, secondary.totalEarned),
    trips: Math.max(primary.trips, secondary.trips),
    xp: Math.max(primary.xp, secondary.xp),
    level: Math.max(primary.level, secondary.level),
    ratingCount: Math.max(primary.ratingCount ?? 0, secondary.ratingCount ?? 0),
    lostItemsReturned: Math.max(primary.lostItemsReturned ?? 0, secondary.lostItemsReturned ?? 0),
    unlockedVehicles: mergedUnlocked,
    discoveredDistricts: Array.from(
      new Set([...(primary.discoveredDistricts ?? []), ...(secondary.discoveredDistricts ?? [])])
    ),
    discoveredLandmarks: Array.from(
      new Set([...(primary.discoveredLandmarks ?? []), ...(secondary.discoveredLandmarks ?? [])])
    ),
    rivalsEscaped: Math.max(primary.rivalsEscaped, secondary.rivalsEscaped),
    rivalsResolvedPeacefully: Math.max(primary.rivalsResolvedPeacefully, secondary.rivalsResolvedPeacefully),
    conversationMemory: mergeConversationMemories(primary.conversationMemory, secondary.conversationMemory),
    careerRecord: mergeRecords(primary.careerRecord, secondary.careerRecord),
    storyProgress: mergedStory,
    customization: {
      ...primary.customization,
      ownedIds: mergedOwnedCust,
    },
    boss: mergeBossStates(career, primary.boss, secondary.boss),
    highScores: mergedHighScores,
  };
}

/**
 * Independently merges BOTH Taxi and TAG career slots so cross-platform (Android <-> iOS)
 * or offline-diverged progress NEVER loses vehicles, money, trips, stories, or memories!
 */
export function mergeProfilesSmart(local: PlayerProfile, cloud: PlayerProfile): PlayerProfile {
  const localHyd = hydrateExternalProfile(local);
  const cloudHyd = hydrateExternalProfile(cloud);
  const mergedTaxi = mergeCareerSlot(localHyd.careers!.taxi, cloudHyd.careers!.taxi, 'taxi');
  const mergedTag = mergeCareerSlot(localHyd.careers!.tag, cloudHyd.careers!.tag, 'tag');
  const merged: PlayerProfile = {
    ...localHyd,
    careers: { taxi: mergedTaxi, tag: mergedTag },
    learnedResponses: Array.from(
      new Map(
        [...(cloudHyd.learnedResponses ?? []), ...(localHyd.learnedResponses ?? [])].map((r) => [r.trigger, r])
      ).values()
    ),
  };
  applySlotToProfileView(merged, localHyd.preferredCareer);
  return merged;
}

function summarizeEnvelopeTr(env: SaveEnvelope): string {
  const taxi = env.profile.careers?.taxi;
  const tag = env.profile.careers?.tag;
  const tTrips = taxi?.trips ?? env.profile.taxiTrips ?? 0;
  const gTrips = tag?.trips ?? env.profile.tagTrips ?? 0;
  const tMoney = Math.round(taxi?.money ?? 0);
  const gMoney = Math.round(tag?.money ?? 0);
  return `Taksi: ${tTrips} sefer (₺${tMoney}) · TAG: ${gTrips} sefer (₺${gMoney})`;
}

/** Stable JSON representation for comparing saves across Firestore and local storage. */
export function canonicalSaveJson(value: unknown): string {
  return JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]));
  });
}

export function evaluateSaveConflict(
  localEnv: SaveEnvelope,
  cloudEnv: SaveEnvelope
): {
  action: 'in_sync' | 'conflict';
  conflict?: SaveConflictSummary;
} {
  const localScore = computeProfileProgressScore(localEnv.profile);
  const cloudScore = computeProfileProgressScore(cloudEnv.profile);
  const localTaxi = computeCareerProgressScore(localEnv.profile.careers?.taxi);
  const cloudTaxi = computeCareerProgressScore(cloudEnv.profile.careers?.taxi);
  const localTag = computeCareerProgressScore(localEnv.profile.careers?.tag);
  const cloudTag = computeCareerProgressScore(cloudEnv.profile.careers?.tag);

  if (canonicalSaveJson(localEnv.profile) === canonicalSaveJson(cloudEnv.profile)) {
    return { action: 'in_sync' };
  }

  // Progress scores help recommend a resolution. They cannot establish common history.
  const recommended =
    (localTaxi > cloudTaxi && cloudTag > localTag) || (cloudTaxi > localTaxi && localTag > cloudTag)
      ? 'merge_best'
      : cloudScore > localScore
      ? 'use_cloud'
      : 'use_local';

  return {
    action: 'conflict',
    conflict: {
      localRevision: localEnv.revision,
      cloudRevision: cloudEnv.revision,
      localUpdatedAt: localEnv.updatedAt,
      cloudUpdatedAt: cloudEnv.updatedAt,
      localSummary: summarizeEnvelopeTr(localEnv),
      cloudSummary: summarizeEnvelopeTr(cloudEnv),
      recommended,
      localEnvelope: localEnv,
      cloudEnvelope: cloudEnv,
    },
  };
}
