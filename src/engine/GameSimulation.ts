import { getApproachPhase, getPhaseColor, getSignalAt } from './trafficSignals';
import { getStopLineDistance } from './roadMarkings';
import { pickPickup, recordTrip } from '../systems/careerGoals';
import { SERVICE_LOTS, hitsServiceStructure, vehicleAtService, serviceVehicleSize, type ServiceLot } from '../data/serviceLots';
import {
  ANKARA_DISTRICTS,
  ANKARA_LANDMARKS,
  KIZILAY_START_POS,
  OSM_ADJ,
  OSM_EDGES,
  OSM_NODES,
  RADAR_ZONES,
  ROAD_PLAY_MAX_X,
  ROAD_PLAY_MAX_Z,
  ROAD_PLAY_MIN_X,
  ROAD_PLAY_MIN_Z,
  SAFE_ZONES,
  SidewalkAnchor,
  TrafficLightNode,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  computeShortestRoute,
  constrainPointToDrivableRoad,
  findSafeRoadworkEdge,
  formatDistrictText,
  generateSidewalkAnchors,
  getBuildingsNear,
  getServiceAccess,
  isServiceDriveable,
  getChunkCoords,
  getChunkData,
  getDistrictAtPosition,
  getDistrictById,
  getDistrictVisualZone,
  getLandmarkCollidersNear,
  getNearestRoadNode,
  getNearestRoadSegment,
  getNodeHubRadius,
  getRoadNameAt,
  isInsideCompactFootprint,
  isPointBlockedBySolid,
  isValidSidewalkSpawn,
  worldDistToKm,
} from '../data/ankaraMapData';
import { PASSENGER_ARCHETYPES } from '../data/passengers';
import { FAMILIAR_DRIVERS, FAMILIAR_TAG_DRIVERS, FamiliarDriverDef, NIYAZI_ABI } from '../data/familiarDrivers';
import {
  getNextPendingStoryChapter,
  getStoryChapterById,
  toStoryDialogueChoices,
} from '../data/storylines';
import { RIVAL_PROFILES, RivalProfile } from '../data/rivals';
import {
  TAG_CATEGORY_META,
  TAG_DAILY_MILESTONES,
  VEHICLE_CLASS_META,
  canVehicleServeTagCategory,
  computeTagDriverTier,
  computeTagLevel,
  getVehicleById,
  getVehicleClassRank,
} from '../data/vehicles';
import {
  EMERGENCY_RECOVERY_DAMAGE_TARGET,
  clampVehicleDamage,
  computeBusinessShiftSettlement,
  computeRepairCost,
  getBusinessTiers,
  getEffectiveVehiclePlate,
  getPropertyById,
  getVehicleAccidents,
  getVehicleDamage,
  hydrateBossState,
} from '../data/bossProgression';
import {
  AMBIENT_CITY_NOTICES,
  LIVING_DISTRICT_EVENTS,
  clampPercent,
  computeCarWashQuote,
  computeCleanlinessLoss,
  computeFuelStepDrain,
  computeMaintenanceServiceQuote,
  computeMaintenanceWear,
  computeRefuelQuote,
  evaluateCleanlinessPassengerEffect,
  getMaintenancePerformanceImpact,
  getTimeOfDayActivity,
  getVehicleCleanliness,
  getVehicleFuel,
  getVehicleMaintenance,
  getWeatherCityEffect,
} from '../data/livingCity';
import {
  ActiveRide,
  ActiveRoadwork,
  BossCareerState,
  CarWashDef,
  CareerMode,
  CustomNavTarget,
  DialogueChoice,
  DialogueSession,
  Difficulty,
  DistrictId,
  ExpenseLedger,
  FareNegotiationAction,
  FloatingTextEvent,
  GameHudSnapshot,
  GpsGuidanceState,
  LandmarkDef,
  LostItemInfo,
  LostItemKind,
  MissionKind,
  NavRoutePoint,
  PassengerArchetype,
  PassengerRequestAction,
  PassengerRequestType,
  PassengerReviewEntry,
  PlayerProfile,
  PortraitSpec,
  PropertyDef,
  PortraitMood,
  RideCabinState,
  RivalEncounter,
  RoadEventState,
  SessionMode,
  ShiftSummarySnapshot,
  TagDailyBonusState,
  TagDemandZone,
  TagDriverTierInfo,
  TagRideOffer,
  TagVehicleCategory,
  TaxiRadioCall,
  VehicleDef,
  WaitingPassenger,
  WeatherMood,
} from '../types/game';
import { CityRenderer, PedestrianRenderState, TrafficCarRenderState } from './CityRenderer';
import {
  applyCabinRequestAction,
  buildContextualChoices,
  buildEventRideOpener,
  buildInRideOpener,
  buildNegotiationChoices,
  buildPersonalityGreetingTail,
  buildReturningGreeting,
  computeRideStarRating,
  createDefaultCabinState,
  createFareNegotiation,
  evaluateFreeConversation,
  generateFictionalTagCode,
  inferTopicFromPassengerText,
  pickPassengerRequest,
  resolveDriverAddressToPassenger,
  resolvePassengerAddressToDriver,
  speakTurkish,
  stopSpeaking,
  verifyTagRideCode,
} from '../systems/dialogueEngine';
import { POLICE_OFFICER_PORTRAIT } from '../art/portraits';
import { sound } from '../systems/audio';
import {
  affordableOperatingFee, capTaxiMeter, computeRealisticRideTip, settleTaxiMeter, taxiMeterIncrement,
  TAXI_PLATE_FEES, TAXI_STAND_FEE,
} from '../systems/economy';
import { createEmptyLedger, saveProfile, sumLedger, switchCareerProfile } from '../systems/storage';
import {
  CAR_REST, ENERGY_PER_HOUR, LOUNGE_REST, TIRED_BELOW, fatigueFactor, findHomeAt, getDriverHomes, getEnergy, getHomeAccess,
  homeRestSpot, restQuote, settleDailyRent, type RestSpot, type RestSpotKind,
} from '../systems/dailyLife';
import { AssistDrive, quoteAssist, type AssistKind, type AssistQuote, type AssistTruck } from '../systems/roadsideAssist';
import { analyzeGpsProgress } from '../systems/gpsNavigation';

interface TrafficCarEntity extends TrafficCarRenderState {
  edgeId: number;
  fromNode: number;
  toNode: number;
  t: number; // 0..1 progress along current OSM road edge
  speed: number;
  maxSpeed: number;
  yieldTimer: number;
  yieldOffset: number;
  targetYieldOffset: number;
  yieldBoost: number;
  stuckTimer: number;
  blockedSeconds?: number;
  /** Standing at a red signal, or queued behind a vehicle that is. */
  heldBySignal?: boolean;
  laneOffset?: number;
  familiarDriverId?: string;
  lastGreetedSec?: number;
}

interface PedestrianEntity extends PedestrianRenderState {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  t: number;
  dir: 1 | -1;
  speed: number;
}

export type DaySummaryReport = ShiftSummarySnapshot;

export interface SimulationCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onToast: (message: string, tone?: 'dark' | 'gold' | 'green' | 'red') => void;
  onOpenDialogue: (session: DialogueSession) => void;
  onCloseDialogue: () => void;
  onTagOffersChanged: (offers: TagRideOffer[]) => void;
  onDayEnd: (summary: DaySummaryReport) => void;
  onRivalOutcome: (outcome: {
    won: boolean;
    peaceful?: boolean;
    title: string;
    message: string;
    bonusOrFine: number;
    rival: RivalProfile;
  }) => void;
  onFloatingText: (item: FloatingTextEvent) => void;
  onProfileChanged: (profile: PlayerProfile) => void;
  onLandmarkDiscovered?: (landmark: LandmarkDef, isNew: boolean) => void;
  onMinimapTick?: (elapsedSec: number) => void;
  onVehicleBreakdown?: (vehicle: VehicleDef, damagePct: number) => void;
  onFuelEmpty?: (vehicle: VehicleDef) => void;
}

const TRAFFIC_COLORS = [
  '#e5352f', '#1f78e0', '#17a673', '#f7f9fc', '#ff8a1c', '#7c4dd6', '#20b6cf', '#2d3a55', '#c9d3df', '#b5223f', '#f0c419', '#3f9b3a',
];

const ROAD_EVENTS: Array<Omit<RoadEventState, 'endsAt'>> = [
  {
    id: 'ev_match_ag',
    kind: 'matchday',
    teamTag: 'ankaragucu',
    title: 'Ankaragücü Maç Günü!',
    shortLabel: '⚽ Ankaragücü Maç Günü',
    description: 'Sarı-lacivert taraftarlar stadyuma akıyor! Stadyum seferleri +%30 kazandırıyor!',
    district: 'eryaman',
    targetDistrict: 'eryaman',
    trafficBoost: 0.24,
    demandBoost: 0.45,
    fareBoost: 1.3,
  },
  {
    id: 'ev_match_gb',
    kind: 'matchday',
    teamTag: 'genclerbirligi',
    title: 'Gençlerbirliği Maç Günü!',
    shortLabel: '⚽ Gençlerbirliği Maç Günü',
    description: 'Kırmızı-kara Alkaralar sahada! Maç yolu ve Ulus–Eryaman seferleri +%28!',
    district: 'eryaman',
    targetDistrict: 'eryaman',
    trafficBoost: 0.22,
    demandBoost: 0.42,
    fareBoost: 1.28,
  },
  {
    id: 'ev_match_derby',
    kind: 'matchday',
    teamTag: 'derby',
    title: 'Başkent Derbisi: Ankaragücü – Gençlerbirliği!',
    shortLabel: '⚽ Başkent Derbisi',
    description: 'Bütün Ankara stat yolunda! Derbi seferleri +%35 ve bahşişler coştu!',
    district: 'eryaman',
    targetDistrict: 'eryaman',
    trafficBoost: 0.28,
    demandBoost: 0.5,
    fareBoost: 1.35,
  },
  {
    id: 'ev_wedding',
    kind: 'wedding',
    title: 'Ankara Düğün & Konvoy Akşamı!',
    shortLabel: '💍 Düğün & Konvoy',
    description: 'Çankaya, Tunalı ve Keçiören düğün salonları doldu — ücretler +%25!',
    district: 'cankaya',
    targetDistrict: 'cankaya',
    trafficBoost: 0.2,
    demandBoost: 0.38,
    fareBoost: 1.25,
  },
  {
    id: 'ev_concert',
    kind: 'concert',
    title: 'CSO Ada & Congresium Konser Gecesi!',
    shortLabel: '🎵 Konser Gecesi',
    description: 'Konser çıkışı Sıhhiye, Ulus ve Kızılay çağrıları +%28 arttı!',
    district: 'sihhiye',
    targetDistrict: 'sihhiye',
    trafficBoost: 0.22,
    demandBoost: 0.4,
    fareBoost: 1.28,
  },
  {
    id: 'ev_holiday',
    kind: 'holiday',
    title: 'Başkent Bayram & Resmi Tatil Hareketi!',
    shortLabel: '🇹🇷 Bayram & Tatil',
    description: 'Akraba ziyareti ve gar-otogar seferleri hızlandı — ücretler +%30!',
    district: 'kizilay',
    targetDistrict: 'asti',
    trafficBoost: 0.18,
    demandBoost: 0.42,
    fareBoost: 1.3,
  },
  {
    id: 'ev_airport',
    kind: 'airport',
    title: 'Esenboğa Havalimanı Uçuş Yoğunluğu!',
    shortLabel: '✈️ Esenboğa Yoğun',
    description: 'Uçuşlar peş peşe indi — Esenboğa transferleri +%35 prim veriyor!',
    district: 'esenboga',
    targetDistrict: 'esenboga',
    trafficBoost: 0.16,
    demandBoost: 0.4,
    fareBoost: 1.35,
  },
  {
    id: 'ev_tunali',
    kind: 'city',
    title: 'Tunalı & Bahçeli Akşam Hareketi!',
    shortLabel: '☕ Tunalı Akşamı',
    description: 'Kafeler doldu, Tunalı ve Bahçelievler çağrıları +%25 kazandı!',
    district: 'tunali',
    targetDistrict: 'tunali',
    trafficBoost: 0.18,
    demandBoost: 0.36,
    fareBoost: 1.25,
  },
  ...LIVING_DISTRICT_EVENTS,
];

const TAG_DEMAND_ZONE_POOL: Array<{ district: DistrictId; reason: string; mult: number; bonus: number }> = [
  { district: 'kizilay', reason: 'Kızılay Meydan yoğunluğu', mult: 1.3, bonus: 35 },
  { district: 'tunali', reason: 'Tunalı akşam talebi', mult: 1.28, bonus: 35 },
  { district: 'cankaya', reason: 'Çankaya VIP çağrıları', mult: 1.34, bonus: 45 },
  { district: 'esenboga', reason: 'Esenboğa iniş yoğunluğu', mult: 1.38, bonus: 65 },
  { district: 'asti', reason: 'AŞTİ otobüs varışları', mult: 1.26, bonus: 30 },
  { district: 'bahcelievler', reason: '7. Cadde hareketi', mult: 1.25, bonus: 30 },
  { district: 'ulus', reason: 'Ulus & Gar çıkışı', mult: 1.24, bonus: 25 },
  { district: 'eryaman', reason: 'Eryaman stadyum & semt talebi', mult: 1.32, bonus: 40 },
  { district: 'sihhiye', reason: 'Sıhhiye & CSO Ada çıkışı', mult: 1.27, bonus: 30 },
  { district: 'gaziosmanpasa', reason: 'GOP rezidans talebi', mult: 1.32, bonus: 45 },
  { district: 'ostim', reason: 'OSTİM sanayi iş çıkışı', mult: 1.28, bonus: 35 },
];

const TAG_CANCEL_EXCUSES = [
  'Kusura bakma kaptan, arkadaşım arabayla geldi iptal etmek zorunda kaldım.',
  'Pardon kaptan, toplantım uzadı — birazdan tekrar çağıracağım.',
  'Özür dilerim, planım son anda değişti — iptal ediyorum.',
];

const TAG_WRONG_CODE_EXCUSES = [
  'Aaa pardon kaptan, ben arkadaşımın çağrısına binmişim! Kusura bakma!',
  'Eyvah yanlış beyaz sedana gelmişim, benim şoför arkadaymış — iyi çalışmalar!',
  'Aa haklısın kaptan, kodum uyuşmadı — yanlış araca yönelmişim, kolay gelsin!',
];

const LOST_ITEM_TEMPLATES: Array<{ kind: LostItemKind; label: string; minReward: number; maxReward: number }> = [
  { kind: 'telefon', label: 'Akıllı Telefon', minReward: 120, maxReward: 175 },
  { kind: 'cuzdan', label: 'Deri Cüzdan', minReward: 135, maxReward: 195 },
  { kind: 'canta', label: 'El Çantası', minReward: 110, maxReward: 165 },
];

export function isWithinPickupRangeAndStopped(
  playerX: number,
  playerZ: number,
  playerSpeed: number,
  targetX: number,
  targetZ: number
): boolean {
  if (Math.abs(playerSpeed) > 0.65) return false;
  // Exact curb door-to-passenger distance (vehicle half-width + sidewalk curb margin = 2.2u)
  const doorGapMeters = Math.max(0, Math.hypot(targetX - playerX, targetZ - playerZ) - 2.2);
  return doorGapMeters <= 2.0;
}

export const NORMAL_SPEED_FACTOR = 0.75; // -25% normal driving speed for smoother, more controllable city handling
export const NITRO_DURATION_SEC = 4.0;
export const NITRO_RECHARGE_SEC = 25.0;
export const NITRO_SPEED_BOOST = 1.35; // +35% speed boost during single-tap Nitro

export function computeVehicleNormalMaxSpeed(veh: VehicleDef): number {
  return veh.topSpeed * 1.16 * NORMAL_SPEED_FACTOR;
}

export function computeFairArrivalSeconds(distanceKm: number): number {
  // Compact-map calibrated calm arrival timer (~42s per km + 24s buffer, min 40s)
  return Math.round(Math.max(40, distanceKm * 42 + 24));
}

export class GameSimulation {
  readonly anchors: SidewalkAnchor[];
  readonly renderer: CityRenderer;

  private profile: PlayerProfile;
  private callbacks: SimulationCallbacks;

  private running = false;
  private driveInService: {
    lot: ServiceLot;
    career: CareerMode;
    vehicleId: string;
    profile: PlayerProfile;
    label: string;
    duration: number;
    elapsed: number;
    cost: number;
    expense: keyof ExpenseLedger;
    apply: () => void;
    wash?: { from: number; to: number };
  } | null = null;
  private paused = false;
  private tabHidden = false;
  private dialogueActive = false;
  private rafId = 0;
  private lastFrameMs = 0;
  private lastPausedRenderMs = 0;
  private elapsedSec = 0;

  // Session settings & Economy
  private career: CareerMode = 'taxi';
  private sessionMode: SessionMode = 'quick';
  private difficulty: Difficulty = 'medium';
  private assist: {
    quote: AssistQuote;
    drive: AssistDrive;
    phase: 'coming' | 'working';
    timer: number;
    x: number;
    z: number;
    career: CareerMode;
    vehicleId: string;
    profile: PlayerProfile;
  } | null = null;
  private timeMinutes = 300; // 05:00 Ankara dawn!
  private weather: WeatherMood = 'ayaz';
  private nextWeatherChangeSec = 55;
  private lastRushAnnounced = '';
  private sessionEarned = 0;
  private sessionTips = 0;
  private sessionExpenses: ExpenseLedger = createEmptyLedger();
  private tripsCompleted = 0;
  private sessionRatingSum = 0;
  private sessionRatingCount = 0;
  private sessionLostItemsReturned = 0;
  private sessionSpecialRides = 0;
  private tagDailyMilestonesClaimed: number[] = [];
  private tagDailyBonusEarned = 0;
  private activeDemandZones: TagDemandZone[] = [];
  private nextDemandZoneRefreshSec = 0;
  private ridesSinceTagCancel = 2;
  private recentReviewNote = '';

  // Operating expense timers (Taxi has Plate Rental + Stand Fee; TAG does NOT!)
  private lastPlateRentalHour = 5;
  private lastStandFeeHour = 5;
  private lastBusinessHour = 9;
  private fleetRideCompleted = false;
  private careerTripCompleted = false;
  private shiftCompleted = false;
  private lastMaintenanceDist = 0;
  private ridesSinceDispute = 3;
  private lastPoliceAssistSec = -300;
  private breakdownPromptOpen = false;
  private fuelEmptyPromptOpen = false;
  private lowFuelWarnLevel: 0 | 10 | 20 = 0;
  private lastMaintWarnVehicle = '';
  private shiftAccidents = 0;
  private lastAccidentCountSec = -10;
  private activeRoadworks: ActiveRoadwork[] = [];
  private nextRoadworkSec = 38;
  private nextAmbientNoticeSec = 64;
  private lastTimePhaseId = '';
  private lastServiceAutoSaveSec = 0;

  // Player vehicle physics (spawns on real Atatürk Bulvarı, Kızılay Meydanı!)
  playerX = KIZILAY_START_POS.x;
  playerZ = KIZILAY_START_POS.z;
  playerAngle = Math.PI;
  playerSpeed = 0;
  playerSteer = 0;
  private smoothThrottle = 0;
  private brakeHoldTimer = 0;
  private hornFlashCooldownEndSec = 0;
  private headlightFlashStartSec = -99;
  private nitroCharge = 100;
  private nitroActive = false;
  private nitroTimeLeft = 0;
  private nitroCooldownLeft = 0;
  private fuelDistanceAccum = 0;
  private bumpCooldown = 0;
  private radarCooldown = 0;

  // Real-time OSM road name, Landmark discovery & Offline A* Turn-by-Turn GPS Navigation
  currentRoadName = 'Atatürk Bulvarı';
  customNavTarget: CustomNavTarget | null = null;
  activeRoute: NavRoutePoint[] = [];
  trimmedRoute: NavRoutePoint[] = [];
  activeRouteDistanceKm = 0;
  gpsState: GpsGuidanceState | null = null;
  private recalcFlashUntilSec = 0;
  private lastRouteCalcSec = -99;
  private lastRouteDestKey = '';
  private lastRoadLookupSec = -99;
  private lastNearbyLandmarkId = '';

  // Controls state (keyboard + touch drag)
  private keys = new Set<string>();
  touchActive = false;
  touchDirX = 0;
  touchDirY = 0;

  // World entities
  trafficCars: TrafficCarEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  waitingPassengers: WaitingPassenger[] = [];
  private pickedUpUids = new Set<string>();
  private pickupLockedUid: string | null = null;
  incomingRadioCall: TaxiRadioCall | null = null;
  private nextRadioCallSec = 30;
  activeRide: ActiveRide | null = null;
  tagOffers: TagRideOffer[] = [];
  rival: RivalEncounter | null = null;
  private rivalProfile: RivalProfile | null = null;
  private tagCarEdgeId = -1;
  private tagCarForward = true;
  private tagCarT = 0.5;
  private activeEvent: RoadEventState | null = null;

  // Timers & counters
  private nextEntityId = 1;
  private nextFloatId = 1;
  private lastHudPush = 0;
  private lastMinimapPush = 0;
  private lastPassengerSpawn = 0;
  private lastTagOfferTime = 0;

  private nextBookingNotice = 0;
  private queueTurn = 0;
  private queueNext = 0;
  private lastStandGreetSec = -99;
  private nextRivalCheckSec = 26;
  private nextEventSec = 42;
  private recentEventIds: string[] = [];
  private usedNiyaziLines: string[] = [];
  private lastColleagueOpenerById: Record<string, string> = {};
  private ridesSinceNegotiation = 1;
  private ridesSinceLostItem = 0;
  private pendingLostItem: {
    triggerAtSec: number;
    arch: PassengerArchetype;
    item: LostItemInfo;
    dropDistrict: DistrictId;
    dropX: number;
    dropZ: number;
  } | null = null;
  private lastArchetypeIds: string[] = [];
  private recentRequestTypes: PassengerRequestType[] = [];
  private autoOpenCooldown = 0;
  private currentDialogueTurn = 0;

  // Pre-allocated zero-GC per-frame render scratch structs (eliminates ~240 allocations/sec on mobile!)
  private readonly tmpDest = { x: 0, z: 0, color: '#22d970' };
  private readonly tmpRivalCar = { x: 0, z: 0, angle: 0, isTagRival: false };
  private readonly tmpSafeZone = { x: 0, z: 0, radius: 14 };

  constructor(canvasHost: HTMLElement, profile: PlayerProfile, callbacks: SimulationCallbacks) {
    this.profile = profile;
    this.callbacks = callbacks;
    this.anchors = generateSidewalkAnchors();
    this.renderer = new CityRenderer(canvasHost, profile.graphicsQuality);

    this.initPedestrians();
    this.syncTrafficPool(14);

    // Battery-friendly pause when browser tab / mobile app goes to background
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleVisibilityChange = (): void => {
    this.tabHidden = document.hidden;
    if (this.tabHidden) {
      this.clearInputs();
      if (this.running) this.persistShiftSnapshot();
    } else {
      this.lastFrameMs = performance.now();
    }
  };

  clearInputs(): void {
    this.keys.clear();
    this.touchActive = false;
    this.touchDirX = 0;
    this.touchDirY = 0;
  }

  getProfile(): PlayerProfile {
    return this.profile;
  }

  getCareer(): CareerMode {
    return this.career;
  }

  getWeather(): WeatherMood {
    return this.weather;
  }

  updateProfile(profile: PlayerProfile): void {
    this.profile = profile;
    sound.configure({
      sfxEnabled: profile.voice.sfxEnabled,
      sfxVolume: profile.voice.sfxVolume,
      musicEnabled: profile.voice.musicEnabled ?? true,
      musicVolume: profile.voice.musicVolume ?? 0.45,
      engineVolume: profile.voice.engineVolume ?? 0.5,
      ambienceVolume: profile.voice.ambienceVolume ?? 0.45,
    });
    if (profile.graphicsQuality) {
      this.renderer.setGraphicsQuality(profile.graphicsQuality, true);
    }
    saveProfile(profile);
    this.callbacks.onProfileChanged(profile);
  }

  private syncCabinAudioState(): void {
    sound.setEnvironment(this.weather, this.running && !this.paused);
    const ride = this.activeRide;
    if (ride && ride.phase === 'carrying' && ride.cabinState) {
      const c = ride.cabinState;
      if (c.quietRide || !c.musicOn || c.musicVolume === 'off') {
        sound.setCabinMusicState('off');
      } else if (c.musicVolume === 'low') {
        sound.setCabinMusicState('low');
      } else {
        sound.setCabinMusicState('normal');
      }
      return;
    }
    // Gentle background Ankara radio while cruising between passengers
    sound.setCabinMusicState('low');
  }

  getActiveVehicle(): VehicleDef {
    const id = this.career === 'taxi' ? this.profile.activeTaxiVehicle : this.profile.activeTagVehicle;
    return getVehicleById(id);
  }

  private nextCheckpoint = 0;
  private persistShiftSnapshot(): void {
    this.nextCheckpoint = this.elapsedSec + 30;
    this.profile.savedShift = {
      career: this.career,
      sessionMode: this.sessionMode,
      difficulty: this.difficulty,
      timeMinutes: this.timeMinutes,
      sessionEarned: this.sessionEarned,
      sessionTips: this.sessionTips,
      sessionExpenses: { ...this.sessionExpenses },
      tripsCompleted: this.tripsCompleted,
      careerTripCompleted: this.careerTripCompleted,
      fleetRideCompleted: this.fleetRideCompleted,
      sessionRatingSum: this.sessionRatingSum,
      sessionRatingCount: this.sessionRatingCount,
      sessionLostItemsReturned: this.sessionLostItemsReturned,
      sessionSpecialRides: this.sessionSpecialRides,
      tagDailyMilestonesClaimed: [...this.tagDailyMilestonesClaimed],
      tagDailyBonusEarned: this.tagDailyBonusEarned,
      recentReviewNote: this.recentReviewNote || undefined,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerAngle: this.playerAngle,
    };
    saveProfile(this.profile);
  }

  getActiveCareerRating(): { rating: number; count: number } {
    if (this.career === 'taxi') {
      return {
        rating: Number((this.profile.taxiReputation ?? 4.5).toFixed(2)),
        count: this.profile.taxiRatingCount ?? this.profile.taxiTrips ?? 0,
      };
    }
    return {
      rating: Number((this.profile.tagReputation ?? 4.7).toFixed(2)),
      count: this.profile.tagRatingCount ?? this.profile.tagTrips ?? 0,
    };
  }

  getActiveTagDriverTier(): TagDriverTierInfo {
    const ratingInfo = this.getActiveCareerRating();
    return computeTagDriverTier(this.profile.tagTrips ?? 0, ratingInfo.rating, this.profile.xp ?? 0);
  }

  getActiveDemandZones(): TagDemandZone[] {
    return this.activeDemandZones.map((z) => ({ ...z }));
  }

  getTagDailyBonusState(): TagDailyBonusState {
    const milestones = TAG_DAILY_MILESTONES.map((m) => ({
      target: m.target,
      reward: m.reward,
      claimed: this.tagDailyMilestonesClaimed.includes(m.target),
    }));
    const next = milestones.find((m) => !m.claimed) ?? null;
    return {
      completedToday: this.tripsCompleted,
      totalBonusEarned: Math.round(this.tagDailyBonusEarned),
      milestones,
      nextTarget: next ? next.target : null,
      nextReward: next ? next.reward : 0,
    };
  }

  getRecentReviews(): PassengerReviewEntry[] {
    return (this.profile.recentReviews ?? []).map((r) => ({ ...r }));
  }

  private refreshTagDemandZones(silent = false): void {
    const picked: TagDemandZone[] = [];
    const used = new Set<DistrictId>();

    if (this.activeEvent?.district) {
      const dist = this.activeEvent.district;
      const dDef = getDistrictById(dist);
      used.add(dist);
      picked.push({
        district: dist,
        label: dDef.shortName,
        multiplier: Math.max(1.25, Number(this.activeEvent.fareBoost.toFixed(2))),
        bonusFare: 45,
        reason: this.activeEvent.shortLabel ?? this.activeEvent.title,
        endsAt: this.elapsedSec + 78,
      });
    }

    const timeAct = getTimeOfDayActivity(this.timeMinutes);
    const preferredOrder = [...TAG_DEMAND_ZONE_POOL].sort((a, b) => {
      const aHot = timeAct.hotDistricts.includes(a.district) ? 1 : 0;
      const bHot = timeAct.hotDistricts.includes(b.district) ? 1 : 0;
      if (aHot !== bHot) return bHot - aHot;
      return Math.random() - 0.5;
    });
    for (const item of preferredOrder) {
      if (picked.length >= 3) break;
      if (used.has(item.district)) continue;
      used.add(item.district);
      const dDef = getDistrictById(item.district);
      picked.push({
        district: item.district,
        label: dDef.shortName,
        multiplier: item.mult,
        bonusFare: item.bonus,
        reason: item.reason,
        endsAt: this.elapsedSec + 78,
      });
    }

    this.activeDemandZones = picked;
    this.nextDemandZoneRefreshSec = this.elapsedSec + 78;
    if (!silent && this.career === 'tag' && picked.length > 0) {
      const names = picked.slice(0, 2).map((z) => `${z.label} (x${z.multiplier.toFixed(2)})`).join(' · ');
      this.callbacks.onToast(`TAG Talep Bölgeleri güncellendi: ${names}`, 'green');
    }
  }

  getShiftSummaryReport(): ShiftSummarySnapshot {
    const totalExp = sumLedger(this.sessionExpenses);
    const netProfit = Math.round(this.sessionEarned - totalExp);
    const overall = this.getActiveCareerRating();
    const tagTier = this.career === 'tag' ? this.getActiveTagDriverTier() : null;
    const shiftAvgRating =
      this.sessionRatingCount > 0
        ? Number((this.sessionRatingSum / this.sessionRatingCount).toFixed(1))
        : null;
    const rank =
      tagTier
        ? `TAG · ${tagTier.label}`
        : netProfit >= 750 || (overall.rating >= 4.8 && this.tripsCompleted >= 6)
        ? 'Angara Mesaisi Efsanesi'
        : netProfit >= 450 || (overall.rating >= 4.5 && this.tripsCompleted >= 4)
        ? 'Kızılay Ustası'
        : netProfit >= 200 || this.tripsCompleted >= 2
        ? 'Sıkı Kaptan'
        : 'Ankara Çaylağı';

    return {
      career: this.career,
      earned: Math.round(this.sessionEarned),
      tips: Math.round(this.sessionTips),
      expenses: { ...this.sessionExpenses },
      netProfit,
      money: Math.round(this.profile.money),
      trips: this.tripsCompleted,
      specialRides: this.sessionSpecialRides,
      lostItemsReturned: this.sessionLostItemsReturned,
      shiftAvgRating,
      shiftRatingCount: this.sessionRatingCount,
      overallRating: overall.rating,
      overallRatingCount: overall.count,
      recentReviewNote: this.recentReviewNote || undefined,
      recentReviews: this.getRecentReviews(),
      tagTierLabel: tagTier?.label,
      tagTierColor: tagTier?.badgeColor,
      tagDailyBonusEarned: this.career === 'tag' ? Math.round(this.tagDailyBonusEarned) : undefined,
      activeEventTitle: this.activeEvent?.title,
      rank,
    };
  }

  endShiftNow(): void {
    this.finishQuickDay();
  }

  saveCurrentProgress(): void {
    if (!this.running) return;
    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);
  }

  resumeSavedShift(overrideDifficulty?: Difficulty): { career: CareerMode; sessionMode: SessionMode; difficulty: Difficulty } {
    const saved = this.profile.savedShift;
    if (!saved) {
      const career = this.profile.preferredCareer ?? 'taxi';
      const fallbackDiff = overrideDifficulty ?? 'medium';
      this.startSession(career, 'career', fallbackDiff);
      return { career, sessionMode: 'career', difficulty: fallbackDiff };
    }
    const effectiveDifficulty = overrideDifficulty ?? saved.difficulty ?? 'medium';
    this.startSession(saved.career, saved.sessionMode, effectiveDifficulty, true);
    this.timeMinutes = Number.isFinite(saved.timeMinutes) ? saved.timeMinutes : 300;
    this.lastBusinessHour = Math.floor(this.timeMinutes / 60);
    this.sessionEarned = saved.sessionEarned;
    this.sessionTips = saved.sessionTips ?? 0;
    this.sessionExpenses = { ...createEmptyLedger(), ...saved.sessionExpenses };
    this.tripsCompleted = saved.tripsCompleted;
    this.careerTripCompleted = saved.careerTripCompleted ?? saved.tripsCompleted > 0;
    this.fleetRideCompleted = saved.fleetRideCompleted ?? false;
    this.sessionRatingSum = saved.sessionRatingSum ?? 0;
    this.sessionRatingCount = saved.sessionRatingCount ?? 0;
    this.sessionLostItemsReturned = saved.sessionLostItemsReturned ?? 0;
    this.sessionSpecialRides = saved.sessionSpecialRides ?? 0;
    this.tagDailyMilestonesClaimed = Array.isArray(saved.tagDailyMilestonesClaimed)
      ? [...saved.tagDailyMilestonesClaimed]
      : [];
    this.tagDailyBonusEarned = saved.tagDailyBonusEarned ?? 0;
    this.recentReviewNote = saved.recentReviewNote ?? '';

    // Upgrade legacy pre-compact saves cleanly without resetting any career progress:
    // if saved coordinates fell outside the compact Ankara footprint, spawn safely on Atatürk Bulvarı (Kızılay).
    const hasFiniteCoords = Number.isFinite(saved.playerX) && Number.isFinite(saved.playerZ);
    const inCompactMap = hasFiniteCoords && isInsideCompactFootprint(saved.playerX, saved.playerZ);
    let relocatedFromLegacyEdge = false;
    if (inCompactMap) {
      const snapped = getNearestRoadSegment(saved.playerX, saved.playerZ);
      if (snapped.dist <= 95) {
        this.playerX = snapped.projX;
        this.playerZ = snapped.projZ;
        this.playerAngle = Number.isFinite(saved.playerAngle) ? saved.playerAngle : Math.PI;
        this.currentRoadName = snapped.edge.name;
      } else {
        relocatedFromLegacyEdge = true;
      }
    } else {
      relocatedFromLegacyEdge = true;
    }

    if (relocatedFromLegacyEdge) {
      this.playerX = KIZILAY_START_POS.x;
      this.playerZ = KIZILAY_START_POS.z;
      this.playerAngle = Math.PI;
      this.currentRoadName = getRoadNameAt(this.playerX, this.playerZ);
    }

    if (isPointBlockedBySolid(this.playerX, this.playerZ, 1.8)) {
      const safeNode = OSM_NODES[getNearestRoadNode(this.playerX, this.playerZ)];
      if (safeNode) {
        this.playerX = safeNode.x;
        this.playerZ = safeNode.z;
      }
    }
    this.resolveBuildingCollisions();
    this.lastPlateRentalHour = Math.floor(this.timeMinutes / 60);
    this.lastStandFeeHour = Math.floor(this.timeMinutes / 60);

    // Re-sync NPC traffic (13/18/22 vehicles), passengers/offers & shared 3D city chunks around the actual restored location!
    const targetTraffic = effectiveDifficulty === 'easy' ? 13 : effectiveDifficulty === 'hard' ? 22 : 18;
    this.trafficCars = [];
    this.syncTrafficPool(targetTraffic);
    this.waitingPassengers = [];
    this.tagOffers = [];
    if (saved.career === 'taxi') {
      for (let i = 0; i < 16; i++) {
        this.spawnWaitingPassenger(i === 0);
      }
    } else {
      this.refreshTagDemandZones(true);
      this.populateTagOffers(this.getDesiredTagOfferCount());
    }
    if (this.profile.graphicsQuality) {
      this.renderer.setGraphicsQuality(this.profile.graphicsQuality, true);
    }
    this.renderer.syncWorldForSession(this.playerX, this.playerZ, this.playerAngle, this.timeMinutes, this.weather);

    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);
    this.callbacks.onToast(
      relocatedFromLegacyEdge
        ? `Kompakt Ankara haritasına göre Kızılay'dan devam edildi (${saved.career === 'taxi' ? 'Sarı Taksi' : 'TAG'} · ${saved.tripsCompleted} sefer).`
        : `Kaldığın mesaiden devam edildi (${saved.career === 'taxi' ? 'Sarı Taksi' : 'TAG'} · ${saved.tripsCompleted} sefer).`,
      'gold'
    );
    this.pushHudSnapshot();
    return { career: saved.career, sessionMode: saved.sessionMode, difficulty: effectiveDifficulty };
  }

  setCustomNavTarget(target: CustomNavTarget | null): void {
    this.customNavTarget = target;
    this.lastRouteDestKey = '';
    this.updateNavigationRoute(true);
    if (target) {
      sound.playPhonePing();
      this.callbacks.onToast(
        `Rota hesaplandı: ${target.label} (${this.activeRouteDistanceKm.toFixed(1).replace('.', ',')} km)`,
        'gold'
      );
    }
    this.pushHudSnapshot();
  }

  getActiveRoute(): NavRoutePoint[] {
    return this.trimmedRoute.length >= 2 ? this.trimmedRoute : this.activeRoute;
  }

  getCurrentRouteColor(): string {
    if (this.rival && this.rival.kind !== 'taxi_catch_tag') return '#22d970';
    // Vivid blue GPS route color for minimap navigation
    return '#2a8cff';
  }

  private updateNavigationRoute(force = false): void {
    let targetX: number | null = null;
    let targetZ: number | null = null;
    let destKey = '';
    let destinationName = '';
    let markerKind: GpsGuidanceState['markerKind'] = 'custom_blue';

    if (this.rival && this.rival.kind !== 'taxi_catch_tag') {
      targetX = this.rival.safeZoneX;
      targetZ = this.rival.safeZoneZ;
      destKey = `rival:${Math.round(targetX)},${Math.round(targetZ)}`;
      destinationName = this.rival.safeZoneName;
      markerKind = 'safe_green';
    } else if (this.activeRide) {
      if (this.activeRide.phase === 'going_to_pickup') {
        targetX = this.activeRide.pickupX;
        targetZ = this.activeRide.pickupZ;
        destKey = `ride:${this.activeRide.uid}:pickup`;
        const pDist = getDistrictById(this.activeRide.pickupDistrict).name;
        destinationName = `Yolcu Alımı: ${this.activeRide.archetype.name} (${pDist})`;
        markerKind = 'pickup_green';
      } else {
        targetX = this.activeRide.dropoffX;
        targetZ = this.activeRide.dropoffZ;
        destKey = `ride:${this.activeRide.uid}:dropoff`;
        const dDist = getDistrictById(this.activeRide.dropoffDistrict).name;
        destinationName = `${dDist} · ${this.activeRide.archetype.name}`;
        markerKind = 'dropoff_red';
      }
    } else if (this.customNavTarget) {
      targetX = this.customNavTarget.x;
      targetZ = this.customNavTarget.z;
      destKey = `custom:${Math.round(targetX)},${Math.round(targetZ)}`;
      destinationName = this.customNavTarget.label;
      markerKind = 'custom_blue';
    }

    if (targetX === null || targetZ === null) {
      this.activeRoute = [];
      this.trimmedRoute = [];
      this.activeRouteDistanceKm = 0;
      this.gpsState = null;
      this.lastRouteDestKey = '';
      return;
    }

    // Clear custom waypoint when reached!
    if (!this.activeRide && !this.rival && this.customNavTarget) {
      const d = Math.hypot(this.customNavTarget.x - this.playerX, this.customNavTarget.z - this.playerZ);
      if (d < (this.customNavTarget.serviceId ? 3.5 : 22)) {
        const lbl = this.customNavTarget.label;
        this.customNavTarget = null;
        this.activeRoute = [];
        this.trimmedRoute = [];
        this.activeRouteDistanceKm = 0;
        this.gpsState = null;
        sound.playCash();
        this.callbacks.onToast(`Hedefinize ulaştınız: ${lbl}!`, 'green');
        return;
      }
    }

    const destChanged = destKey !== this.lastRouteDestKey;
    let shouldCompute = force || destChanged || this.activeRoute.length < 2;
    let triggeredByWrongTurn = false;

    // Check live progress along existing route & detect wrong turns (off-route > 19.5u)!
    if (!shouldCompute) {
      const check = analyzeGpsProgress({
        playerX: this.playerX,
        playerZ: this.playerZ,
        route: this.activeRoute,
        destinationName,
        currentStreet: this.currentRoadName,
        markerKind,
        recalculating: this.elapsedSec < this.recalcFlashUntilSec,
      });

      if (check.isOffRoute && this.elapsedSec - this.lastRouteCalcSec > 1.2) {
        shouldCompute = true;
        triggeredByWrongTurn = true;
      } else {
        this.trimmedRoute = check.trimmedRoute;
        this.activeRouteDistanceKm = Number((check.guidance.remainingMeters / 1000).toFixed(1));
        this.gpsState = check.guidance;
        return;
      }
    }

    // Compute fresh offline A* shortest road path on the real Ankara OSM road graph (routing around active roadworks)!
    const blockedIds = this.getBlockedRoadworkEdgeIds();
    const route = computeShortestRoute(this.playerX, this.playerZ, targetX, targetZ, blockedIds);
    this.activeRoute = route.points;
    const serviceId = markerKind === 'custom_blue' ? this.customNavTarget?.serviceId : undefined;
    const lot = serviceId ? SERVICE_LOTS.find((entry) => entry.station.id === serviceId) : undefined;
    if (lot) {
      const access = getServiceAccess(lot);
      this.activeRoute = [...route.points, { x: access.roadX, z: access.roadZ, nodeId: -1 },
        { x: access.entrance.x, z: access.entrance.z, nodeId: -1 }];
    }
    this.lastRouteCalcSec = this.elapsedSec;
    this.lastRouteDestKey = destKey;

    if (triggeredByWrongTurn) {
      this.recalcFlashUntilSec = this.elapsedSec + 1.2;
      // Silent recalculation: update minimap & roof arrow without intrusive banner/toast notifications
    }

    const analysis = analyzeGpsProgress({
      playerX: this.playerX,
      playerZ: this.playerZ,
      route: this.activeRoute,
      destinationName,
      currentStreet: this.currentRoadName,
      markerKind,
      recalculating: triggeredByWrongTurn,
    });
    this.trimmedRoute = analysis.trimmedRoute;
    this.activeRouteDistanceKm = Number((analysis.guidance.remainingMeters / 1000).toFixed(1));
    this.gpsState = analysis.guidance;
  }

  private recordExpense(kind: keyof ExpenseLedger, amount: number, label: string, color = '#ffcf70'): void {
    if (kind === 'fines') amount = affordableOperatingFee(this.profile.money, amount);
    if (amount <= 0) return;
    this.profile.money -= amount;
    this.sessionExpenses[kind] = (this.sessionExpenses[kind] ?? 0) + amount;
    this.profile.totalExpenses[kind] = (this.profile.totalExpenses[kind] ?? 0) + amount;
    this.emitFloat(`${label} -₺${amount}`, this.playerX, this.playerZ, color);
    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);
  }

  getActiveRoadworks(): ActiveRoadwork[] {
    return this.activeRoadworks;
  }

  private getBlockedRoadworkEdgeIds(): Set<number> {
    const out = new Set<number>();
    for (let i = 0; i < this.activeRoadworks.length; i++) {
      out.add(this.activeRoadworks[i].edgeId);
    }
    return out;
  }

  // ==================== DRIVER ENERGY, REST & DAILY RENT ====================

  private drainEnergy(dt: number): void {
    const boss = this.getBossState();
    const before = getEnergy(boss);
    boss.energy = Math.max(0, before - (dt * 1.35 / 60) * ENERGY_PER_HOUR);
    for (const [level, text] of [[TIRED_BELOW, 'Yoruldun. Dinlenmezsen yavaşlarsın ve bahşişin azalır.'], [8, 'Çok yorgunsun! Uygun bir yerde dinlen.']] as const) {
      if (before > level && boss.energy <= level) this.callbacks.onToast(text, 'gold');
    }
  }

  private chargeDailyRent(): void {
    const result = settleDailyRent(this.getBossState(), this.profile.money);
    if (!result) return;
    if (result.paid > 0) this.recordExpense('homeRent', result.paid, 'Günlük Ev Kirası');
    if (result.leaseEnded) {
      this.callbacks.onToast(`Kira üç gün ödenemedi, ${result.property.name} kontratı bitti. Borç yazılmadı.`, 'red');
    } else if (result.unpaidDays > 0) {
      this.callbacks.onToast(`Kira için bakiye yetmedi (${result.unpaidDays}/3 gün gecikme).`, 'gold');
    } else {
      this.callbacks.onToast(`Günlük kira ödendi (-₺${result.paid}).`, 'dark');
    }
    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);
  }

  /** The home the player is currently stopped in front of. */
  getHomeHere(): PropertyDef | null {
    return Math.abs(this.playerSpeed) <= 0.16 ? findHomeAt(this.getBossState(), this.playerX, this.playerZ) : null;
  }

  getRestSpots(): RestSpot[] {
    const home = this.getHomeHere();
    const spots: RestSpot[] = home ? [homeRestSpot(home)] : [];
    if (this.getParkedService('fuel')) spots.push(LOUNGE_REST);
    spots.push(CAR_REST);
    return spots;
  }

  getRestBlockReason(): string | null {
    if (this.activeRide) return 'Önce yolculuğu tamamla.';
    if (this.driveInService || this.assist) return 'Önce servis bitsin.';
    if (this.dialogueActive || this.rival) return 'Şu an dinlenemezsin.';
    if (Math.abs(this.playerSpeed) > 0.16) return 'Dinlenmek için dur.';
    return null;
  }

  /** Sleeps for whole in-game hours: the clock jumps ahead at once, nobody waits in real time. */
  restAt(kind: RestSpotKind, hours: number): { ok: boolean; message: string } {
    const fail = (message: string) => { this.callbacks.onToast(message, 'gold'); return { ok: false, message }; };
    const blocked = this.getRestBlockReason();
    if (blocked) return fail(blocked);
    const spot = this.getRestSpots().find((s) => s.kind === kind);
    if (!spot) return fail('Burada dinlenemezsin.');
    const boss = this.getBossState();
    const hoursLeft = this.sessionMode === 'quick' ? Math.floor((1379 - this.timeMinutes) / 60) : 24;
    const quote = restQuote(spot, getEnergy(boss), Math.min(hours, hoursLeft));
    if (quote.hours < 1) return fail(hoursLeft < 1 ? 'Mesai bitmek üzere, gece zaten dinleneceksin.' : 'Yeterince dinlenmişsin.');
    if (this.profile.money < quote.cost) return fail('Dinlenme odası için bakiye yetersiz.');

    boss.energy = quote.energyAfter;
    if (quote.cost > 0) this.recordExpense('homeRent', quote.cost, 'Konaklama');
    const before = this.timeMinutes;
    this.timeMinutes += quote.hours * 60;
    if (this.timeMinutes >= 1440) {
      this.timeMinutes -= 1440;
      this.chargeDailyRent();
    }
    // Working-hour fees and the fleet do not run while the driver sleeps.
    const shift = (hour: number): number => (hour + quote.hours) % 24;
    this.lastPlateRentalHour = shift(this.lastPlateRentalHour);
    this.lastStandFeeHour = shift(this.lastStandFeeHour);
    this.lastBusinessHour = shift(this.lastBusinessHour);
    this.checkTimeAndExpenseEvents(before, this.timeMinutes);
    this.incomingRadioCall = null;
    this.nextWeatherChangeSec = Math.min(this.nextWeatherChangeSec, this.elapsedSec + 4);
    if (this.career === 'tag') {
      this.tagOffers = [];
      this.populateTagOffers(this.getDesiredTagOfferCount());
      this.callbacks.onTagOffersChanged(this.tagOffers);
    }
    this.clearInputs();
    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);
    this.pushHudSnapshot();
    const message = `${quote.hours} saat dinlendin · Enerji %${Math.round(quote.energyAfter)}`;
    this.callbacks.onToast(message, 'green');
    return { ok: true, message };
  }

  navigateHome(propertyId?: string): void {
    const homes = getDriverHomes(this.getBossState());
    const home = homes.find((h) => h.id === (propertyId ?? this.getBossState().homePropertyId)) ?? homes[0];
    if (!home) return;
    const { x, z } = getHomeAccess(home);
    this.setCustomNavTarget({ x, z, label: home.name, districtId: home.district });
  }

  // ==================== PAID ROADSIDE ASSISTANCE ====================

  getAssistQuote(kind: AssistKind): AssistQuote {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    return quoteAssist(kind, veh, getVehicleDamage(boss, veh.id), getVehicleFuel(boss, veh.id), this.playerX, this.playerZ);
  }

  getAssistBlockReason(): string | null {
    if (this.assist) return 'Yol yardım aracı zaten yolda.';
    if (this.driveInService) return 'Önce servis bitsin.';
    if (this.activeRide) return 'Önce yolculuğu tamamla.';
    if (this.rival || this.dialogueActive) return 'Şu an yol yardım çağrılamaz.';
    if (Math.abs(this.playerSpeed) > 0.16) return 'Yol yardım için güvenli bir yerde dur.';
    return null;
  }

  requestRoadsideAssist(kind: AssistKind): { ok: boolean; message: string } {
    const quote = this.getAssistQuote(kind);
    const problem = this.getAssistBlockReason() ?? (!quote.useful ? 'Bu hizmete ihtiyacın yok.'
      : this.profile.money < quote.cost ? 'Yol yardım için bakiye yetersiz.' : null);
    if (problem) {
      this.callbacks.onToast(problem, 'gold');
      return { ok: false, message: problem };
    }
    this.clearInputs();
    this.assist = {
      quote, drive: new AssistDrive(this.playerX, this.playerZ), phase: 'coming', timer: 0,
      x: this.playerX, z: this.playerZ, career: this.career, vehicleId: this.getActiveVehicle().id, profile: this.profile,
    };
    const message = 'Yol yardım yola çıktı. Olduğun yerde bekle.';
    this.callbacks.onToast(message, 'green');
    this.pushHudSnapshot();
    return { ok: true, message };
  }

  cancelRoadsideAssist(): void {
    if (!this.assist) return;
    this.assist = null;
    this.callbacks.onToast('Yol yardım iptal edildi. Ücret alınmadı.', 'gold');
    this.pushHudSnapshot();
  }

  private updateRoadsideAssist(dt: number): void {
    const job = this.assist;
    if (!job) return;
    if (job.profile !== this.profile || job.career !== this.career || job.vehicleId !== this.getActiveVehicle().id ||
        this.activeRide || Math.hypot(this.playerX - job.x, this.playerZ - job.z) > 6) {
      this.cancelRoadsideAssist();
      return;
    }
    if (job.phase === 'coming') {
      if (job.drive.approach(dt)) {
        job.phase = 'working';
        job.drive.truck.working = true;
      }
      return;
    }
    job.timer += dt;
    if (job.timer < 3.2) return;

    // Finish exactly once: the job is cleared first, then work and payment are applied together.
    this.assist = null;
    const { quote } = job;
    if (this.profile.money < quote.cost) {
      this.callbacks.onToast('Bakiye yetmediği için işlem yapılmadı. Ücret alınmadı.', 'gold');
      this.pushHudSnapshot();
      return;
    }
    const boss = this.getBossState();
    if (quote.kind === 'repair') {
      boss.vehicleDamage[job.vehicleId] = Math.min(getVehicleDamage(boss, job.vehicleId), quote.damageAfter);
      (boss.vehicleFuel ??= {})[job.vehicleId] = Math.max(getVehicleFuel(boss, job.vehicleId), quote.fuelAfter);
      this.lowFuelWarnLevel = 20;
    } else if (quote.shop) {
      const { entrance } = getServiceAccess(quote.shop);
      this.playerX = entrance.x;
      this.playerZ = entrance.z;
      this.playerAngle = (quote.shop.station.rot ?? 0) + Math.PI;
      this.playerSpeed = 0;
      this.lastRouteDestKey = '';
      this.resolveBuildingCollisions();
      this.renderer.syncWorldForSession(this.playerX, this.playerZ, this.playerAngle, this.timeMinutes, this.weather);
    }
    this.recordExpense('maintenance', quote.cost, quote.kind === 'tow' ? 'Çekici' : 'Yol Yardım');
    sound.playCash();
    this.callbacks.onToast(quote.kind === 'tow' ? `Araç servise çekildi · ₺${quote.cost}` : `Yerinde onarım tamam · ₺${quote.cost}`, 'green');
    this.pushHudSnapshot();
  }

  cancelDriveInService(): void {
    if (!this.driveInService) return;
    this.driveInService = null;
    this.clearInputs();
    this.pushHudSnapshot();
  }

  getParkedService(kind?: ServiceLot['kind']): ServiceLot | null {
    if (this.driveInService || this.dialogueActive || Math.abs(this.playerSpeed) > 0.16) return null;
    const vehicle = this.getActiveVehicle();
    return SERVICE_LOTS.find((lot) =>
      (!kind || lot.kind === kind) &&
      Math.abs(this.playerX - lot.station.x) < 9 && Math.abs(this.playerZ - lot.station.z) < 9 &&
      vehicleAtService(lot, this.playerX, this.playerZ, this.playerAngle, vehicle)
    ) ?? null;
  }

  private startDriveInService(
    lot: ServiceLot, label: string, duration: number, cost: number, expense: keyof ExpenseLedger,
    apply: () => void, wash?: { from: number; to: number },
  ): void {
    this.clearInputs();
    this.playerSpeed = 0;
    this.nitroActive = false;
    sound.silenceEngine();
    this.driveInService = {
      lot, label, duration, cost, expense, apply, wash, elapsed: 0,
      career: this.career, vehicleId: this.getActiveVehicle().id, profile: this.profile,
    };
    this.callbacks.onToast(`${label} başladı.`, 'green');
    this.pushHudSnapshot();
  }

  private advanceDriveInService(dt: number): void {
    const service = this.driveInService;
    if (!service) return;
    const vehicle = this.getActiveVehicle();
    if (service.profile !== this.profile || service.career !== this.career ||
        service.vehicleId !== vehicle.id || this.profile.money < service.cost ||
        !vehicleAtService(service.lot, this.playerX, this.playerZ, this.playerAngle, vehicle)) {
      this.driveInService = null;
      this.clearInputs();
      this.callbacks.onToast('Servis iptal edildi. Ücret alınmadı.', 'gold');
      this.pushHudSnapshot();
      return;
    }

    service.elapsed += dt;
    if (service.elapsed < service.duration) return;
    this.driveInService = null;
    this.clearInputs();
    // Commit the service and its debit together before publishing or saving the profile.
    service.apply();
    if (service.cost > 0) {
      this.recordExpense(service.expense, service.cost, service.label);
    } else {
      this.persistShiftSnapshot();
      this.callbacks.onProfileChanged(this.profile);
    }
    sound.playCash();
    this.callbacks.onToast(`Servis tamamlandı · ₺${service.cost}`, 'green');
    this.pushHudSnapshot();
  }

  private rejectService<T extends object>(value: T, message: string): T & { ok: false; cost: number; message: string } {
    this.callbacks.onToast(message, 'gold');
    return { ...value, ok: false, cost: 0, message };
  }

  refuelActiveVehicle(
    mode: 'partial_25' | 'partial_50' | 'full' | 'roadside_paid' | 'roadside_free',
    _pricePerPct = 0.62
  ): { ok: boolean; cost: number; newFuel: number; message: string } {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    if (!boss.vehicleFuel) boss.vehicleFuel = {};
    const curFuel = getVehicleFuel(boss, veh.id);
    const roadside = mode === 'roadside_paid' || mode === 'roadside_free';
    const lot = this.getParkedService('fuel');
    if (this.driveInService || (roadside ? curFuel > 0.05 : lot?.kind !== 'fuel')) {
      return this.rejectService({ newFuel: curFuel }, 'Yakıt almak için istasyonda pompaların yanında dur.');
    }
    const quote = computeRefuelQuote(veh, curFuel, mode, lot?.kind === 'fuel' ? lot.station.pricePerPct : 0.62);
    if (quote.addedPct <= 0.4) {
      this.fuelEmptyPromptOpen = false;
      this.paused = false;
      return { ok: true, cost: 0, newFuel: curFuel, message: 'Depo zaten dolu!' };
    }
    if (mode !== 'roadside_free' && this.profile.money < quote.cost) {
      return {
        ok: false,
        cost: quote.cost,
        newFuel: curFuel,
        message: `Yetersiz bakiye (₺${quote.cost} gerekir). Ücretsiz Acil Yakıt Desteği ile istasyona ulaşabilirsin.`,
      };
    }
    if (!roadside && lot?.kind === 'fuel') {
      this.startDriveInService(lot, 'Akaryakıt', 2.4, quote.cost, 'fuel', () => {
        boss.vehicleFuel![veh.id] = quote.targetFuel;
        this.lowFuelWarnLevel = 0;
        this.fuelEmptyPromptOpen = false;
        this.paused = false;
      });
      return { ok: true, cost: quote.cost, newFuel: curFuel, message: 'Yakıt dolumu başladı.' };
    }
    boss.vehicleFuel[veh.id] = quote.targetFuel;
    if (quote.cost > 0) {
      sound.playCash();
      this.recordExpense('fuel', quote.cost, mode === 'roadside_paid' ? 'Yol Yardım Yakıt' : 'Akaryakıt', '#f87171');
    } else {
      sound.playClick();
    }
    if (quote.targetFuel > 22) this.lowFuelWarnLevel = 0;
    else if (quote.targetFuel > 11) this.lowFuelWarnLevel = 20;
    this.fuelEmptyPromptOpen = false;
    this.paused = false;
    saveProfile(this.profile);
    this.callbacks.onProfileChanged(this.profile);
    this.pushHudSnapshot();
    const msg =
      mode === 'roadside_free'
        ? `⛽ Ücretsiz Acil Yakıt Desteği geldi (%${Math.round(quote.targetFuel)}). En yakın istasyona uğra!`
        : mode === 'roadside_paid'
        ? `⛽ Mobil yakıt takviyesi tamamlandı (-₺${quote.cost}, Depo: %${Math.round(quote.targetFuel)}).`
        : `⛽ Yakıt alındı (-₺${quote.cost})! Depo: %${Math.round(quote.targetFuel)}.`;
    this.callbacks.onToast(msg, 'green');
    return { ok: true, cost: quote.cost, newFuel: quote.targetFuel, message: msg };
  }

  serviceActiveVehicleMaintenance(mode: 'partial' | 'full', _discountPct = 0) {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    const curMaint = getVehicleMaintenance(boss, veh.id);
    const lot = this.getParkedService('repair');
    if (lot?.kind !== 'repair') return this.rejectService({ newMaintenance: curMaint }, 'Bakım için servis garajına girip dur.');
    const quote = computeMaintenanceServiceQuote(veh, curMaint, mode, lot.station.discountPct);
    if (!quote.cost) return { ok: true, cost: 0, newMaintenance: curMaint, message: 'Araç bakımlı.' };
    if (this.profile.money < quote.cost) return this.rejectService({ newMaintenance: curMaint }, 'Bakım için bakiye yetersiz.');
    this.startDriveInService(lot, 'Periyodik Bakım', 3.5, quote.cost, 'maintenance', () => {
      (boss.vehicleMaintenance ??= {})[veh.id] = quote.targetMaintenance;
      if (quote.targetMaintenance >= 50) this.lastMaintWarnVehicle = '';
    });
    return { ok: true, cost: quote.cost, newMaintenance: curMaint, message: 'Bakım başladı.' };
  }

  washActiveVehicle(mode: 'standard' | 'full', _wash?: CarWashDef | null) {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    const curClean = getVehicleCleanliness(boss, veh.id);
    const lot = this.getParkedService('wash');
    if (lot?.kind !== 'wash') return this.rejectService({ newCleanliness: curClean }, 'Yıkama için tünelin içinde dur.');
    const quote = computeCarWashQuote(veh, curClean, mode, lot.station);
    if (!quote.cost) return { ok: true, cost: 0, newCleanliness: curClean, message: 'Araç zaten temiz.' };
    if (this.profile.money < quote.cost) return this.rejectService({ newCleanliness: curClean }, 'Yıkama için bakiye yetersiz.');
    this.startDriveInService(lot, 'Oto Yıkama', 5, quote.cost, 'carWash', () => {
      (boss.vehicleCleanliness ??= {})[veh.id] = quote.targetCleanliness;
    }, { from: curClean, to: quote.targetCleanliness });
    return { ok: true, cost: quote.cost, newCleanliness: curClean, message: 'Yıkama başladı.' };
  }

  /**
   * Verified Rewarded Ad callback handler: restores +25% fuel to active vehicle for ₺0.
   * Only invoked AFTER MonetizationManager verifies completion and enforces daily/anti-duplicate caps.
   */
  applyRewardedFuelRestore(addPct = 25): { ok: boolean; newFuel: number; message: string } {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    if (!boss.vehicleFuel) boss.vehicleFuel = {};
    const curFuel = getVehicleFuel(boss, veh.id);
    const lot = this.getParkedService('fuel');
    if (this.driveInService || (curFuel > 0.05 && !lot)) {
      return this.rejectService({ newFuel: curFuel }, 'Yakıt desteği için pompada dur.');
    }
    const nextFuel = Math.min(100, curFuel + addPct);
    if (lot) {
      this.startDriveInService(lot, 'Akaryakıt', 2.4, 0, 'fuel', () => {
        (boss.vehicleFuel ??= {})[veh.id] = nextFuel;
        this.lowFuelWarnLevel = 0;
        this.fuelEmptyPromptOpen = false;
        this.paused = false;
      });
      return { ok: true, newFuel: curFuel, message: 'Yakıt dolumu başladı.' };
    }
    boss.vehicleFuel[veh.id] = nextFuel;
    if (nextFuel > 22) this.lowFuelWarnLevel = 0;
    else if (nextFuel > 11) this.lowFuelWarnLevel = 20;
    this.fuelEmptyPromptOpen = false;
    this.paused = false;
    sound.playCash();
    saveProfile(this.profile);
    this.callbacks.onProfileChanged(this.profile);
    this.pushHudSnapshot();
    const msg = `⛽ Ödüllü reklam tamamlandı! ${veh.name} deposuna ücretsiz +%${Math.round(nextFuel - curFuel)} yakıt eklendi (%${nextFuel}).`;
    this.callbacks.onToast(msg, 'green');
    return { ok: true, newFuel: nextFuel, message: msg };
  }

  /**
   * Verified Rewarded Ad callback handler: free full car wash (%100 cleanliness) for ₺0.
   */
  applyRewardedFreeCarWash(): { ok: boolean; newCleanliness: number; message: string } {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    const lot = this.getParkedService('wash');
    const from = getVehicleCleanliness(boss, veh.id);
    if (!lot) return this.rejectService({ newCleanliness: from }, 'Yıkama için tünelin içinde dur.');
    this.startDriveInService(lot, 'Oto Yıkama', 5, 0, 'carWash', () => {
      (boss.vehicleCleanliness ??= {})[veh.id] = 100;
    }, { from, to: 100 });
    return { ok: true, newCleanliness: from, message: 'Yıkama başladı.' };
  }

  /**
   * Verified Rewarded Ad callback handler: credits +20% completed-shift bonus income.
   */
  applyRewardedShiftBonus(bonusAmount: number): { ok: boolean; bonus: number; newMoney: number } {
    const safeBonus = Math.max(0, Math.round(bonusAmount));
    if (safeBonus <= 0) return { ok: false, bonus: 0, newMoney: this.profile.money };
    this.profile.money += safeBonus;
    this.profile.totalEarned += safeBonus;
    if (this.profile.careers?.[this.career]) {
      this.profile.careers[this.career].money = this.profile.money;
      this.profile.careers[this.career].totalEarned = this.profile.totalEarned;
    }
    sound.playCash();
    saveProfile(this.profile);
    this.callbacks.onProfileChanged(this.profile);
    return { ok: true, bonus: safeBonus, newMoney: this.profile.money };
  }

  navigateToNearestService(kind: 'fuel' | 'wash' | 'repair'): void {
    let nearest: ServiceLot | null = null;
    let distance = Infinity;
    for (const lot of SERVICE_LOTS) {
      if (lot.kind !== kind) continue;
      const { entrance } = getServiceAccess(lot);
      const d = Math.hypot(entrance.x - this.playerX, entrance.z - this.playerZ);
      if (d < distance) { nearest = lot; distance = d; }
    }
    if (!nearest) return;
    this.setCustomNavTarget({
      ...getServiceAccess(nearest).entrance,
      label: nearest.station.name,
      districtId: nearest.station.district,
      serviceId: nearest.station.id,
    });
  }

  startSession(career: CareerMode, sessionMode: SessionMode, difficulty: Difficulty, skipInitialSave = false): void {
    this.driveInService = null;
    this.assist = null;
    this.career = career;
    this.profile.preferredCareer = career;

    this.sessionMode = sessionMode;
    this.difficulty = difficulty;
    const urlParams =
      typeof window !== 'undefined' && window.location?.search
        ? new URLSearchParams(window.location.search)
        : null;
    const qTime = urlParams?.get('time');
    const parsedTime = qTime !== null ? Number(qTime) : NaN;
    this.timeMinutes = Number.isFinite(parsedTime) ? Math.max(0, Math.min(1439, parsedTime)) : 540; // Crisp 09:00 Ankara morning!
    const qWeather = urlParams?.get('weather') as WeatherMood | null;
    const validWeathers: WeatherMood[] = ['clear', 'cloudy', 'fog', 'rain', 'snow_light', 'snow_heavy', 'ayaz'];
    this.weather = qWeather && validWeathers.includes(qWeather) ? qWeather : 'clear';
    this.nextWeatherChangeSec = this.elapsedSec + (qWeather ? 600 : 62);
    this.lastRushAnnounced = '';
    this.sessionEarned = 0;
    this.sessionTips = 0;
    this.sessionExpenses = createEmptyLedger();
    this.tripsCompleted = 0;
    this.fleetRideCompleted = false;
    this.careerTripCompleted = false;
    this.shiftCompleted = false;
    this.sessionRatingSum = 0;
    this.sessionRatingCount = 0;
    this.sessionLostItemsReturned = 0;
    this.sessionSpecialRides = 0;
    this.tagDailyMilestonesClaimed = [];
    this.tagDailyBonusEarned = 0;
    this.ridesSinceTagCancel = 2;
    this.recentReviewNote = '';
    this.pendingLostItem = null;
    this.ridesSinceLostItem = 0;
    this.ridesSinceNegotiation = 1;
    this.refreshTagDemandZones(true);
    this.lastPlateRentalHour = Math.floor(this.timeMinutes / 60);
    this.lastStandFeeHour = this.lastPlateRentalHour;
    this.lastBusinessHour = Math.floor(this.timeMinutes / 60);
    this.lastMaintenanceDist = 0;
    this.fuelDistanceAccum = 0;
    this.fuelEmptyPromptOpen = false;
    this.lowFuelWarnLevel = 0;
    this.activeRoadworks = [];
    this.nextRoadworkSec = this.elapsedSec + 32;
    this.nextAmbientNoticeSec = this.elapsedSec + 55;
    this.lastTimePhaseId = getTimeOfDayActivity(this.timeMinutes).id;
    this.ridesSinceDispute = 3;
    this.breakdownPromptOpen = false;
    this.shiftAccidents = 0;
    this.lastAccidentCountSec = -10;
    this.nitroCharge = 100;
    this.nitroActive = false;
    this.nitroTimeLeft = 0;
    this.nitroCooldownLeft = 0;
    this.fuelDistanceAccum = 0;
    this.activeRide = null;
    this.rival = null;
    this.rivalProfile = null;
    this.activeEvent = null;
    this.tagOffers = [];
    this.callbacks.onTagOffersChanged([]);
    this.dialogueActive = false;
    this.paused = false;

    // Start at player's owned/rented Ankara home if set; otherwise central Atatürk Bulvarı in Kızılay!
    const boss = this.getBossState();
    const homeProp = boss.homePropertyId ? getPropertyById(boss.homePropertyId) : undefined;
    if (homeProp && !skipInitialSave && isInsideCompactFootprint(homeProp.x, homeProp.z)) {
      const roadSnap = getNearestRoadSegment(homeProp.x, homeProp.z);
      this.playerX = roadSnap.projX;
      this.playerZ = roadSnap.projZ;
      this.playerAngle = Math.atan2(roadSnap.edge.bx - roadSnap.edge.ax, roadSnap.edge.bz - roadSnap.edge.az);
      this.callbacks.onToast(`🏠 ${homeProp.name} önünden mesaiye çıktın!`, 'gold');
    } else {
      this.playerX = KIZILAY_START_POS.x;
      this.playerZ = KIZILAY_START_POS.z;
      this.playerAngle = Math.PI; // Facing North along Atatürk Bulvarı toward Sıhhiye & Ulus!
    }
    this.resolveBuildingCollisions();
    this.playerSpeed = 0;
    this.playerSteer = 0;
    this.smoothThrottle = 0;
    this.brakeHoldTimer = 0;
    this.hornFlashCooldownEndSec = 0;
    this.headlightFlashStartSec = -99;
    this.currentRoadName = getRoadNameAt(this.playerX, this.playerZ);
    this.customNavTarget = null;
    this.activeRoute = [];
    this.trimmedRoute = [];
    this.activeRouteDistanceKm = 0;
    this.gpsState = null;
    this.lastRouteDestKey = '';
    this.lastNearbyLandmarkId = '';

    this.lastArchetypeIds = [];
    this.recentRequestTypes = [];
    this.waitingPassengers = [];
    this.pickedUpUids.clear();
    this.pickupLockedUid = null;
    this.incomingRadioCall = null;
    this.queueTurn = 0;
    this.nextRadioCallSec = this.elapsedSec + 24;
    // Lively, naturally distributed Ankara NPC traffic density (13/18/22 vehicles) with SUVs, hatchbacks, minibuses, vans & police!
    const targetTraffic = difficulty === 'easy' ? 13 : difficulty === 'hard' ? 22 : 18;
    this.trafficCars = [];
    this.syncTrafficPool(targetTraffic);
    this.recenterPedestriansAroundPlayer();

    if (career === 'taxi') {
      for (let i = 0; i < 16; i++) {
        this.spawnWaitingPassenger(i === 0);
      }
      this.callbacks.onToast(
        'Sarı Taksi Mesaisi başladı! Kaldırımdan yolcu al veya telsiz çağrılarını kabul et!',
        'dark'
      );
    } else {
      // TAG mode only displays the active accepted passenger at pickup — no stray street passengers!
      this.populateTagOffers(4);
      this.callbacks.onToast(
        'TAG Mesaisi başladı! Sağdaki telefondan çağrıları karşılaştırıp seç; plaka kirası yok!',
        'dark'
      );
    }

    this.nextRivalCheckSec = this.elapsedSec + (career === 'tag' ? 95 : 36);
    this.nextEventSec = this.elapsedSec + 42;
    this.lastTagOfferTime = this.elapsedSec;
    this.lastPassengerSpawn = this.elapsedSec;

    // Ensure shared graphics quality & synchronous 3x3 compact city core on Frame 1 for BOTH Taxi and TAG!
    if (this.profile.graphicsQuality) {
      this.renderer.setGraphicsQuality(this.profile.graphicsQuality, true);
    }
    if (!skipInitialSave) {
      this.renderer.syncWorldForSession(this.playerX, this.playerZ, this.playerAngle, this.timeMinutes, this.weather);
      this.persistShiftSnapshot();
      this.callbacks.onProfileChanged(this.profile);
    }

    if (!this.running) {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      this.running = true;
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    this.syncCabinAudioState();
    this.pushHudSnapshot();
  }

  switchCareerMidRun(newCareer: CareerMode): void {
    if (this.career === newCareer) return;
    this.driveInService = null;
    this.persistShiftSnapshot();
    this.profile = switchCareerProfile(this.profile, newCareer);
    this.fleetRideCompleted = false;
    this.careerTripCompleted = false;
    this.career = newCareer;

    this.activeRide = null;
    this.rival = null;
    this.rivalProfile = null;
    this.tagOffers = [];
    this.callbacks.onTagOffersChanged([]);
    this.lastArchetypeIds = [];
    this.recentRequestTypes = [];
    this.waitingPassengers = [];

    const targetTraffic = this.difficulty === 'easy' ? 10 : this.difficulty === 'hard' ? 18 : 14;
    this.trafficCars = [];
    this.syncTrafficPool(targetTraffic);

    if (newCareer === 'taxi') {
      for (let i = 0; i < 16; i++) this.spawnWaitingPassenger(i === 0);
      this.callbacks.onToast('Sarı Ankara Taksisine geçtin! Sürekli yolcu talebi, taksimetre + plaka/durak gideri.', 'gold');
    } else {
      this.refreshTagDemandZones(true);
      this.populateTagOffers(this.getDesiredTagOfferCount());
      this.callbacks.onToast('TAG sivil aracına geçtin! Telefondaki çoklu çağrılardan dilediğini seç.', 'dark');
    }
    if (this.profile.graphicsQuality) {
      this.renderer.setGraphicsQuality(this.profile.graphicsQuality, true);
    }
    this.renderer.syncWorldForSession(this.playerX, this.playerZ, this.playerAngle, this.timeMinutes, this.weather);
    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);
    this.pushHudSnapshot();
  }

  stop(): void {
    this.driveInService = null;
    this.running = false;
    stopSpeaking();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.touchActive = false;
      this.touchDirX = 0;
      this.touchDirY = 0;
      sound.silenceEngine();
    }
    this.syncCabinAudioState();
  }

  setKey(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  setTouchInput(active: boolean, dx: number, dy: number): void {
    this.touchActive = active;
    this.touchDirX = Math.max(-1, Math.min(1, dx));
    this.touchDirY = Math.max(-1, Math.min(1, dy));
  }

  triggerNitro(): boolean {
    if (!this.running || this.paused || this.dialogueActive) return false;
    // Strict single-tap guard: never re-activate while already active or recharging!
    if (this.nitroActive || this.nitroCooldownLeft > 0 || this.nitroCharge < 99.9) {
      return false;
    }
    this.nitroActive = true;
    this.nitroTimeLeft = NITRO_DURATION_SEC;
    this.nitroCooldownLeft = 0;
    this.nitroCharge = 100;
    sound.playNitro();
    this.pushHudSnapshot();
    return true;
  }

  private getHeadlightFlashIntensity(): number {
    const dt = this.elapsedSec - this.headlightFlashStartSec;
    if (dt < 0 || dt > 0.62) return 0;
    // Authentic double-pulse "selektör" headlight flash visible in both day & night!
    if (dt <= 0.18) return Math.sin((dt / 0.18) * Math.PI);
    if (dt <= 0.28) return 0.14;
    if (dt <= 0.54) return Math.sin(((dt - 0.28) / 0.26) * Math.PI);
    return Math.max(0, (0.62 - dt) / 0.08) * 0.25;
  }

  private getHornFlashCooldownRatio(): number {
    const rem = this.hornFlashCooldownEndSec - this.elapsedSec;
    if (rem <= 0) return 0;
    return Math.min(1, rem / 1.25);
  }

  private isTrafficPositionClear(x: number, z: number, ignoreCarId: number, minCarDist = 6.2): boolean {
    // Check building footprints & solid landmark/monument/fountain colliders so NPCs never enter monuments or buildings!
    if (isPointBlockedBySolid(x, z, 1.65)) return false;
    // Check other NPC cars so yielding never causes overlap or artificial collisions
    const minD2 = minCarDist * minCarDist;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const other = this.trafficCars[i];
      if (other.id === ignoreCarId) continue;
      const dx = other.x - x;
      const dz = other.z - z;
      if (dx * dx + dz * dz < minD2) return false;
    }
    return true;
  }

  triggerHornAndFlash(): void {
    // Nearby taxi passenger hailing always works cleanly right away
    const near = this.findNearestWaitingPassenger(14.5);
    if (near && !this.activeRide && this.career === 'taxi') {
      sound.playHorn(false);
      this.headlightFlashStartSec = this.elapsedSec;
      this.hornFlashCooldownEndSec = this.elapsedSec + 1.25;
      this.emitFloat('BİP BİP!', this.playerX, this.playerZ, '#ffe45e');
      this.openPickupDialogue(near);
      return;
    }

    // Short cooldown prevents continuous horn spam
    if (this.elapsedSec < this.hornFlashCooldownEndSec) return;

    this.hornFlashCooldownEndSec = this.elapsedSec + 1.25;
    this.headlightFlashStartSec = this.elapsedSec;
    sound.playHorn(false);

    // Fictional NPC traffic courtesy yield response ahead of the player
    const pFwdX = Math.sin(this.playerAngle);
    const pFwdZ = Math.cos(this.playerAngle);
    let yieldedCount = 0;
    let nearestYielded: TrafficCarEntity | null = null;
    let nearestYieldDist = 999;

    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      const dx = car.x - this.playerX;
      const dz = car.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.0 || dist > 48.0) continue;

      const fwdDot = (dx * pFwdX + dz * pFwdZ) / dist;
      if (fwdDot < 0.52) continue; // Only cars ahead in forward cone

      const carFwdX = Math.sin(car.angle);
      const carFwdZ = Math.cos(car.angle);
      const alignDot = pFwdX * carFwdX + pFwdZ * carFwdZ;
      // Respond if moving in similar direction or slow/blocking ahead
      if (alignDot < 0.25 && car.speed > 7.5) continue;

      const curEdge = OSM_EDGES[car.edgeId];
      if (!curEdge) continue;
      const curA = OSM_NODES[car.fromNode];
      const curB = OSM_NODES[car.toNode];
      if (!curA || !curB) continue;

      const desiredAngle = Math.atan2(curB.x - curA.x, curB.z - curA.z);
      const rightX = -Math.cos(desiredAngle);
      const rightZ = Math.sin(desiredAngle);
      const baseLaneOff = Math.min(3.55, Math.max(1.85, curEdge.width * 0.25));

      // Test safe lateral curb offset (gradually yield right when space is safely available!)
      let safeExtra = 0;
      for (const candidateExtra of [Math.min(2.15, curEdge.width * 0.24), 1.35, 0.85]) {
        const testOff = baseLaneOff + candidateExtra;
        const tx = curA.x + (curB.x - curA.x) * car.t + rightX * testOff;
        const tz = curA.z + (curB.z - curA.z) * car.t + rightZ * testOff;
        if (this.isTrafficPositionClear(tx, tz, car.id, 5.2) && Math.hypot(tx - this.playerX, tz - this.playerZ) > 4.2) {
          safeExtra = candidateExtra;
          break;
        }
      }

      if (safeExtra > 0) {
        car.targetYieldOffset = safeExtra;
        car.yieldBoost = 0.52; // Gently ease speed as it pulls right to let player pass
        car.yieldTimer = 3.8;
        yieldedCount++;
        if (dist < nearestYieldDist) {
          nearestYieldDist = dist;
          nearestYielded = car;
        }
      } else if (alignDot > 0.55) {
        // Narrow street with no safe side room: courteously clear ahead slightly faster if open
        car.targetYieldOffset = 0;
        car.yieldBoost = 1.24;
        car.yieldTimer = 2.6;
        yieldedCount++;
        if (dist < nearestYieldDist) {
          nearestYieldDist = dist;
          nearestYielded = car;
        }
      }
    }

    const flashColor = this.career === 'taxi' ? '#ffe45e' : '#5ef59b';
    this.emitFloat('SELEKTÖR!', this.playerX, this.playerZ, flashColor);
    if (nearestYielded && yieldedCount > 0) {
      this.emitFloat('YOL VERDİ', nearestYielded.x, nearestYielded.z, '#7ef7b2');
    }
    this.pushHudSnapshot();
  }

  honkHorn(): void {
    this.triggerHornAndFlash();
  }

  requestTaxiStandDispatch(): void {
    if (this.career !== 'taxi') return;
    if (this.activeRide) {
      this.callbacks.onToast('Önce araçtaki yolcuyu bırakmalısın!', 'dark');
      return;
    }
    if (this.incomingRadioCall) return;
    const stand = ANKARA_LANDMARKS.find(l => l.model === 'taxi_stand');
    if (this.queueTurn || (stand && Math.hypot(this.playerX - stand.x, this.playerZ - stand.z) <= 24 && Math.abs(this.playerSpeed) < 1)) {
      if (!this.queueTurn) {
        this.queueTurn = 2 + Math.floor(Math.random() * 2);
        this.queueNext = this.elapsedSec + 4;
      }
      this.callbacks.onToast(`Durak sırası · ${this.queueTurn}. araç · Duraktan ayrılırsan sıran düşer.`, 'gold');
      return;
    }
    this.generateIncomingTaxiRadioCall(true);
  }

  private isAnchorClearNow(a: SidewalkAnchor): boolean {
    const { cx, cz } = getChunkCoords(a.x, a.z);
    getChunkData(cx, cz);
    return isValidSidewalkSpawn(a.x, a.z);
  }

  private pickFreshNiyaziLine(pool: string[]): string {
    const fresh = pool.filter((line) => !this.usedNiyaziLines.includes(line));
    const source = fresh.length > 0 ? fresh : pool;
    const chosen = source[Math.floor(Math.random() * source.length)] ?? pool[0];
    this.usedNiyaziLines.push(chosen);
    if (this.usedNiyaziLines.length > 8) this.usedNiyaziLines.shift();
    return chosen;
  }

  private missionKindFromActiveEvent(): MissionKind | null {
    if (!this.activeEvent?.kind) return null;
    if (this.activeEvent.kind === 'matchday') return 'matchday';
    if (this.activeEvent.kind === 'wedding') return 'wedding';
    if (this.activeEvent.kind === 'concert') return 'concert';
    if (this.activeEvent.kind === 'holiday') return 'holiday';
    if (this.activeEvent.kind === 'airport') return 'airport';
    return null;
  }

  private generateIncomingTaxiRadioCall(manual = false): void {
    if (this.career !== 'taxi' || this.activeRide || this.dialogueActive) return;
    if (!manual && this.incomingRadioCall) return;

    // Priority 1: Pending Lost-Property Return call via Niyazi Abi!
    if (this.pendingLostItem && (manual || this.elapsedSec >= this.pendingLostItem.triggerAtSec)) {
      const pending = this.pendingLostItem;
      this.pendingLostItem = null;
      const distKm = Math.max(0.5, worldDistToKm(Math.hypot(pending.dropX - this.playerX, pending.dropZ - this.playerZ)));
      const radioQuip = this.pickFreshNiyaziLine(NIYAZI_ABI.radioLinesLostItem);
      this.incomingRadioCall = {
        id: `radio_lost_${this.nextEntityId++}`,
        archetype: pending.arch,
        standName: NIYAZI_ABI.standName,
        managerName: NIYAZI_ABI.name,
        radioQuip,
        missionKind: 'lost_item',
        missionLabel: `📦 Unutulan ${pending.item.label} İadesi`,
        lostItem: pending.item,
        pickupDistrict: pending.dropDistrict,
        dropoffDistrict: pending.dropDistrict,
        pickupStreet: getDistrictById(pending.dropDistrict).name,
        pickupX: pending.dropX,
        pickupZ: pending.dropZ,
        dropoffX: pending.dropX,
        dropoffZ: pending.dropZ,
        pickupDistanceKm: distKm,
        tripDistanceKm: distKm,
        estimatedFare: pending.item.rewardAmount,
        expiresAt: performance.now() + 30000,
      };
      this.nextRadioCallSec = this.elapsedSec + 42 + Math.random() * 20;
      sound.playRadioDispatch();
      this.callbacks.onToast(`Niyazi Abi (Telsiz): "${radioQuip}"`, 'gold');
      this.pushHudSnapshot();
      return;
    }

    // Priority 2: Niyazi Abi prioritizes his special recurring story customers & active multi-shift storylines!
    const pendingStory = getNextPendingStoryChapter(this.profile.storyProgress, true);
    const useStoryCall = Boolean(pendingStory && (manual ? Math.random() < 0.48 : Math.random() < 0.36));

    let chosenAnchor: SidewalkAnchor | undefined;
    if (useStoryCall && pendingStory) {
      const distPool = this.anchors.filter(
        (a) => a.district === pendingStory.chapter.pickupDistrict && this.isAnchorClearNow(a)
      );
      chosenAnchor = distPool[Math.floor(Math.random() * distPool.length)];
    }

    if (!chosenAnchor) {
      const nearAnchors = this.anchors
        .map((a) => ({ a, d: Math.hypot(a.x - this.playerX, a.z - this.playerZ) }))
        .filter((x) => x.d > 48 && x.d < 360 && this.isAnchorClearNow(x.a))
        .sort((a, b) => a.d - b.d);

      chosenAnchor =
        nearAnchors[Math.floor(Math.random() * Math.min(10, nearAnchors.length))]?.a ??
        this.anchors.find((a) => this.isAnchorClearNow(a)) ??
        this.anchors[0];
    }
    if (!chosenAnchor) return;

    // Align Niyazi Abi's dispatches with active Living Ankara city events (Match-day, Wedding, Concert, Holiday, Airport!)
    const activeEventMission = this.missionKindFromActiveEvent();
    const roll = Math.random();
    const forcedMission: MissionKind =
      useStoryCall && pendingStory
        ? pendingStory.chapter.missionKind
        : activeEventMission && roll < 0.62
        ? activeEventMission
        : roll < 0.24
        ? 'airport'
        : roll < 0.44
        ? 'hotel'
        : roll < 0.56
        ? 'matchday'
        : roll < 0.66
        ? 'wedding'
        : roll < 0.74
        ? 'concert'
        : 'standard';

    const wp = this.createPassengerAtAnchor(
      chosenAnchor,
      true,
      forcedMission,
      useStoryCall && pendingStory ? pendingStory : undefined
    );
    const pickupWorldDist = Math.hypot(chosenAnchor.x - this.playerX, chosenAnchor.z - this.playerZ);
    const pickupDistanceKm = Math.max(0.3, worldDistToKm(pickupWorldDist));

    const quipPool =
      forcedMission === 'airport'
        ? NIYAZI_ABI.radioLinesAirport
        : forcedMission === 'hotel'
        ? NIYAZI_ABI.radioLinesHotel
        : forcedMission === 'matchday'
        ? NIYAZI_ABI.radioLinesMatchday
        : forcedMission === 'wedding'
        ? NIYAZI_ABI.radioLinesWedding
        : forcedMission === 'concert'
        ? NIYAZI_ABI.radioLinesConcert
        : forcedMission === 'holiday'
        ? NIYAZI_ABI.radioLinesHoliday
        : NIYAZI_ABI.radioLinesStandard;
    const radioQuip =
      useStoryCall && pendingStory
        ? `Özel müşterimiz ${pendingStory.story.archetype.name} aradı evlat! ${pendingStory.chapter.title} — sakın kaçırma!`
        : this.pickFreshNiyaziLine(quipPool);
    const missionLabel =
      useStoryCall && pendingStory
        ? `★ ${pendingStory.chapter.title}`
        : forcedMission === 'airport'
        ? '✈️ Esenboğa Havalimanı Transferi'
        : forcedMission === 'hotel'
        ? '🏨 Ankara Otel VIP Transferi'
        : forcedMission === 'matchday'
        ? '⚽ Maç Günü Stadyum Seferi'
        : forcedMission === 'wedding'
        ? '💍 Ankara Düğün Transferi'
        : forcedMission === 'concert'
        ? '🎵 Konser Akşamı Transferi'
        : forcedMission === 'holiday'
        ? '🇹🇷 Bayram & Tatil Seferi'
        : undefined;

    this.incomingRadioCall = {
      id: `radio_${this.nextEntityId++}`,
      archetype: wp.archetype,
      standName: NIYAZI_ABI.standName,
      managerName: NIYAZI_ABI.name,
      radioQuip,
      missionKind: forcedMission,
      missionLabel,
      eventContextId: this.activeEvent?.id,
      storyId: wp.storyId,
      storyChapter: wp.storyChapter,
      pickupDistrict: wp.pickupDistrict,
      dropoffDistrict: wp.dropoffDistrict,
      pickupStreet: chosenAnchor.streetName,
      pickupX: chosenAnchor.x,
      pickupZ: chosenAnchor.z,
      dropoffX: wp.dropoffX,
      dropoffZ: wp.dropoffZ,
      pickupDistanceKm,
      tripDistanceKm: wp.distanceKm,
      estimatedFare: Math.round(wp.estimatedFare * 1.12),
      expiresAt: performance.now() + 26000,
    };
    this.nextRadioCallSec = this.elapsedSec + 42 + Math.random() * 24;
    sound.playRadioDispatch();
    this.callbacks.onToast(`Niyazi Abi (Telsiz): "${radioQuip}"`, 'gold');
    this.pushHudSnapshot();
  }

  acceptRadioCall(): void {
    const call = this.incomingRadioCall;
    if (!call || this.activeRide) return;
    this.incomingRadioCall = null;

    const pickupUid = call.id;

    // Lost-property mission: item is already in the back seat, drive straight to return it to the passenger!
    if (call.missionKind === 'lost_item' && call.lostItem) {
      this.activeRide = {
        uid: pickupUid,
        archetype: call.archetype,
        career: 'taxi',
        pickupDistrict: call.pickupDistrict,
        dropoffDistrict: call.dropoffDistrict,
        pickupX: this.playerX,
        pickupZ: this.playerZ,
        dropoffX: call.dropoffX,
        dropoffZ: call.dropoffZ,
        phase: 'carrying',
        distanceKm: call.tripDistanceKm,
        estimatedFare: call.lostItem.rewardAmount,
        meterFare: call.lostItem.rewardAmount,
        fixedFare: call.lostItem.rewardAmount,
        satisfaction: 95,
        startTime: this.elapsedSec,
        topicsAsked: 0,
        chattedCount: 0,
        sessionTopics: ['lost_item'],
        missionKind: 'lost_item',
        missionLabel: call.missionLabel,
        lostItem: call.lostItem,
        estimatedArrivalSec: computeFairArrivalSeconds(call.tripDistanceKm) + 25,
        elapsedRideSec: 0,
        delayWarningShown: false,
        greetingDialogShown: true,
        crashCount: 0,
        hardBrakeCount: 0,
      };
      sound.playCash();
      this.updateNavigationRoute(true);
      const dName = getDistrictById(call.dropoffDistrict).name;
      this.callbacks.onToast(
        `📦 ${call.lostItem.label} arka koltukta! ${call.archetype.name} (${dName}) konumuna teslim et (Ödül ₺${call.lostItem.rewardAmount}).`,
        'gold'
      );
      this.pushHudSnapshot();
      return;
    }

    // Place a single clean waiting passenger at the pickup curb so the driver sees them waving upon arrival
    this.waitingPassengers = this.waitingPassengers.filter(
      (w) => w.uid !== pickupUid && Math.hypot(w.x - call.pickupX, w.z - call.pickupZ) > 12
    );
    this.waitingPassengers.push({
      uid: pickupUid,
      archetype: call.archetype,
      x: call.pickupX,
      z: call.pickupZ,
      pickupDistrict: call.pickupDistrict,
      dropoffDistrict: call.dropoffDistrict,
      dropoffX: call.dropoffX,
      dropoffZ: call.dropoffZ,
      distanceKm: call.tripDistanceKm,
      estimatedFare: call.estimatedFare,
      spawnTime: this.elapsedSec,
      wavePhase: 0,
      fromStand: true,
      missionKind: call.missionKind,
      missionLabel: call.missionLabel,
      eventContextId: call.eventContextId,
      storyId: call.storyId,
      storyChapter: call.storyChapter,
    });

    this.activeRide = {
      uid: pickupUid,
      archetype: call.archetype,
      career: 'taxi',
      pickupDistrict: call.pickupDistrict,
      dropoffDistrict: call.dropoffDistrict,
      pickupX: call.pickupX,
      pickupZ: call.pickupZ,
      dropoffX: call.dropoffX,
      dropoffZ: call.dropoffZ,
      phase: 'going_to_pickup',
      distanceKm: call.tripDistanceKm,
      estimatedFare: call.estimatedFare,
      meterFare: 48,
      fixedFare: call.estimatedFare,
      satisfaction: 82,
      startTime: this.elapsedSec,
      topicsAsked: 0,
      chattedCount: 0,
      sessionTopics: [],
      missionKind: call.missionKind ?? 'standard',
      missionLabel: call.missionLabel,
      eventContextId: call.eventContextId,
      storyId: call.storyId,
      storyChapter: call.storyChapter,
      crashCount: 0,
      hardBrakeCount: 0,
    };
    sound.playCash();
    this.updateNavigationRoute(true);
    const pName = getDistrictById(call.pickupDistrict).name;
    this.callbacks.onToast(
      `Telsiz çağrısı kabul edildi! ${pName} alım noktasına GPS rotası açıldı.`,
      'gold'
    );
    this.pushHudSnapshot();
  }

  rejectRadioCall(): void {
    if (!this.incomingRadioCall) return;
    this.incomingRadioCall = null;
    sound.playClick();
    this.pushHudSnapshot();
  }

  /** Everyone who could start talking in the next moments, most likely first. */
  getLikelySpeakers(): PortraitSpec[] {
    const out: Array<PortraitSpec | undefined> = [
      this.activeRide?.archetype.portrait, this.rivalProfile?.portrait, this.incomingRadioCall?.archetype.portrait,
    ];
    if (!this.activeRide) {
      const distance = (p: WaitingPassenger) => Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (this.career === 'taxi') {
        out.push(...[...this.waitingPassengers].sort((a, b) => distance(a) - distance(b)).slice(0, 5).map((p) => p.archetype.portrait));
      } else {
        out.push(...this.tagOffers.map((offer) => offer.archetype.portrait));
      }
    }
    const roster = this.career === 'taxi' ? FAMILIAR_DRIVERS : FAMILIAR_TAG_DRIVERS;
    for (const car of this.trafficCars) {
      if (car.familiarDriverId) out.push(roster.find((f) => f.id === car.familiarDriverId)?.portrait);
    }
    out.push(this.career === 'taxi' ? NIYAZI_ABI.portrait : undefined, POLICE_OFFICER_PORTRAIT);
    return out.filter((spec): spec is PortraitSpec => Boolean(spec));
  }

  private findNearbyConversableColleague(): { id: string; name: string; title: string; isStandManager?: boolean } | null {
    if (Math.abs(this.playerSpeed) > 1.2 || this.dialogueActive) return null;

    const roster = this.career === 'taxi' ? FAMILIAR_DRIVERS : FAMILIAR_TAG_DRIVERS;
    let best: { id: string; name: string; title: string; isStandManager?: boolean } | null = null;
    let bestD = 20;
    if (this.career === 'taxi') {
      const stand = ANKARA_LANDMARKS.find((landmark) => landmark.model === 'taxi_stand');
      const distance = stand ? Math.hypot(this.playerX - stand.x, this.playerZ - stand.z) : Infinity;
      if (distance <= 24) {
        bestD = distance;
        best = { id: NIYAZI_ABI.id, name: NIYAZI_ABI.name, title: NIYAZI_ABI.title, isStandManager: true };
      }
    }

    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      if (!car.familiarDriverId) continue;
      const d = Math.hypot(car.x - this.playerX, car.z - this.playerZ);
      if (d < bestD) {
        const def = roster.find((f) => f.id === car.familiarDriverId);
        if (def) {
          best = { id: def.id, name: def.name, title: def.title };
          bestD = d;
        }
      }
    }
    return best;
  }

  openNearbyColleagueDialogue(): void {
    const colleague = this.findNearbyConversableColleague();
    if (colleague) this.openFamiliarDriverDialogue(colleague.id);
  }

  private openFamiliarDriverDialogue(targetId: string): void {
    this.clearInputs();
    this.playerSpeed = 0;
    const isNiyazi = this.career === 'taxi' && targetId === NIYAZI_ABI.id;
    const roster = this.career === 'taxi' ? FAMILIAR_DRIVERS : FAMILIAR_TAG_DRIVERS;
    const fam = isNiyazi ? null : roster.find((f) => f.id === targetId);
    if (!isNiyazi && !fam) return;

    const arch = isNiyazi ? NIYAZI_ABI.archetype : fam!.archetype;
    const mem = this.profile.conversationMemory[arch.id];
    const hasMet = Boolean(mem && mem.ridesCount > 0);
    const openerPool = isNiyazi
      ? NIYAZI_ABI.standOpeners
      : hasMet
      ? [...fam!.returningOpeners, ...fam!.stopOpeners]
      : fam!.stopOpeners;
    const prevOpener = this.lastColleagueOpenerById[arch.id];
    const freshOpeners = openerPool.filter((line) => line !== prevOpener);
    const chosenPool = freshOpeners.length > 0 ? freshOpeners : openerPool;
    const baseOpener = chosenPool[Math.floor(Math.random() * chosenPool.length)];
    this.lastColleagueOpenerById[arch.id] = baseOpener;
    const openerText =
      this.activeEvent && Math.random() < 0.55
        ? `${baseOpener} Bu arada duydun mu: ${this.activeEvent.title}`
        : baseOpener;
    const curDist = getDistrictAtPosition(this.playerX, this.playerZ).name;

    const chatHistory: Array<{ sender: 'driver' | 'passenger'; text: string }> = [
      { sender: 'passenger', text: openerText },
    ];
    const usedKeys: string[] = [];
    const speakerRole = isNiyazi ? 'stand_manager' : 'colleague';
    let pendingTopic: string = inferTopicFromPassengerText(openerText, isNiyazi ? 'customers' : 'work');
    const sessionTopics: string[] = [pendingTopic];
    let turnCount = 0;

    this.dialogueActive = true;
    sound.playDialogPop();
    speakTurkish(openerText, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');

    // Generate Turn 0 choices directly from the colleague's actual openerText & active topic!
    const baseChoices = buildContextualChoices(pendingTopic, arch, {
      destinationName: curDist,
      career: this.career,
      seed: arch.name.length * 13 + (mem?.ridesCount ?? 0) * 7,
      driverAge: this.getEffectiveDriverAge(),
      memory: mem,
      speakerRole,
      latestNpcText: openerText,
    });

    const session: DialogueSession = {
      kind: 'in_ride',
      locationCaption: isNiyazi
        ? `06 BAŞKENT TAKSİ DURAĞI · ${NIYAZI_ABI.name.toLocaleUpperCase('tr-TR')}`
        : this.career === 'tag'
        ? `TAG SÜRÜCÜ SOHBETİ · ${fam!.plateCode}`
        : `MESLEKTAŞ SOHBETİ · ${fam!.plateCode}`,
      speakerName: arch.name,
      speakerPortrait: arch.portrait,
      speakerMood: 'happy',
      driverMood: 'happy',
      text: openerText,
      subInfo: `${isNiyazi ? NIYAZI_ABI.title : fam!.title}${hasMet ? ` · ${mem!.ridesCount + 1}. sohbet` : ''}`,
      choices: baseChoices,
      chatHistory: [...chatHistory],
      allowFreeChat: true,
      allowMultiTurn: true,
      continueLabel: isNiyazi && this.career === 'taxi' && !this.activeRide ? 'İŞ VER ABİ / YOLA ÇIK' : 'YOLA DEVAM',
      awaitingContinue: false,
      passengerArchetype: arch,
      onSelectChoice: (choice) => {
        turnCount++;
        chatHistory.push({ sender: 'driver', text: choice.label });
        chatHistory.push({ sender: 'passenger', text: choice.reply });
        // Topic-lock next choices STRICTLY to what the colleague just replied!
        pendingTopic = inferTopicFromPassengerText(choice.reply, choice.followUpTopic || pendingTopic || 'work');
        if (!sessionTopics.includes(pendingTopic)) sessionTopics.push(pendingTopic);
        session.text = choice.reply;
        session.speakerMood = choice.moodAfter;
        session.chatHistory = [...chatHistory];
        session.choices = buildContextualChoices(pendingTopic, arch, {
          destinationName: curDist,
          career: this.career,
          seed: turnCount * 17 + arch.name.length,
          driverAge: this.getEffectiveDriverAge(),
          memory: mem,
          speakerRole,
          latestNpcText: choice.reply,
        });
        speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onFreeMessage: (msg) => {
        turnCount++;
        chatHistory.push({ sender: 'driver', text: msg });
        const res = evaluateFreeConversation(msg, arch, {
          phase: 'in_ride',
          speakerRole,
          career: this.career,
          currentDistrictName: curDist,
          destinationId: 'kizilay',
          weather: this.weather,
          trafficLabel: this.getTrafficLabel(),
          learnedResponses: this.profile.learnedResponses,
          turnCount,
          memory: mem,
          sessionTopics,
          usedReplyKeys: usedKeys,
          pendingQuestionTopic: pendingTopic,
          history: chatHistory,
          eventTitle: this.activeEvent?.title,
          driverAge: this.getEffectiveDriverAge(),
          driverRating: this.getActiveCareerRating().rating,
        });
        if (res.topicTag && !sessionTopics.includes(res.topicTag)) sessionTopics.push(res.topicTag);
        if (res.replyKey) usedKeys.push(res.replyKey);
        pendingTopic = res.followUpTopic ?? inferTopicFromPassengerText(res.reply, pendingTopic);
        chatHistory.push({ sender: 'passenger', text: res.reply });
        session.text = res.reply;
        session.speakerMood = res.mood;
        session.chatHistory = [...chatHistory];
        if (res.followUpChoices) session.choices = res.followUpChoices;
        speakTurkish(res.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onContinue: () => {
        // Persist conversation memory for Niyazi Abi & familiar drivers!
        const prev = this.profile.conversationMemory[arch.id];
        this.profile.conversationMemory[arch.id] = {
          ridesCount: (prev?.ridesCount ?? 0) + 1,
          lastTopics: Array.from(new Set([...(prev?.lastTopics ?? []), ...sessionTopics])).slice(-5),
          lastMood: session.speakerMood,
          lastTip: prev?.lastTip ?? 0,
        };
        saveProfile(this.profile);
        this.callbacks.onProfileChanged(this.profile);
        this.closeDialogue();
        if (isNiyazi && this.career === 'taxi' && !this.activeRide) {
          this.requestTaxiStandDispatch();
        }
      },
    };

    this.callbacks.onOpenDialogue(session);
  }

  interactNearestPassenger(): void {
    if (this.dialogueActive) return;
    if (this.activeRide && this.activeRide.phase === 'carrying') {
      this.openInRideDialogue();
      return;
    }
    const famNear = this.findNearbyConversableColleague();
    if (famNear) {
      this.openFamiliarDriverDialogue(famNear.id);
      return;
    }
    const near = this.findNearestWaitingPassenger(8.5);
    if (near) {
      if (this.career === 'tag') {
        this.callbacks.onToast('TAG modundasın! Yolcuları sağdaki telefon uygulamasından seç.', 'dark');
        return;
      }
      if (!isWithinPickupRangeAndStopped(this.playerX, this.playerZ, this.playerSpeed, near.x, near.z)) {
        this.callbacks.onToast('Yolcuyu almak için kaldırıma 2 m yanaşıp tamamen dur!', 'gold');
        return;
      }
      this.openPickupDialogue(near);
    } else {
      this.callbacks.onToast(
        this.career === 'taxi'
          ? 'Yakında el sallayan yolcu yok. Kaldırıma 2 m yanaşıp dur!'
          : 'Sağdaki TAG telefonundan dilediğin çağrıyı seç!',
        'dark'
      );
    }
  }

  private getEffectiveDriverAge(): number {
    if (typeof this.profile.driverAge === 'number' && Number.isFinite(this.profile.driverAge)) {
      return Math.max(18, Math.min(75, Math.round(this.profile.driverAge)));
    }
    const pid = this.profile.driverPortraitId;
    if (pid === 'driver_dayi') return 58;
    if (pid === 'driver_genc' || pid === 'driver_gozluk' || pid === 'driver_modern') return 26;
    return 38;
  }

  private ensureCabinState(ride: ActiveRide): RideCabinState {
    if (!ride.cabinState) {
      ride.cabinState = createDefaultCabinState();
    }
    return ride.cabinState;
  }

  private attachOrganicPassengerRequest(
    ride: ActiveRide,
    arch: PassengerArchetype,
    seed: number
  ): { topic: string; promptText: string; choices: DialogueChoice[] } {
    const cabin = this.ensureCabinState(ride);
    const picked = pickPassengerRequest(arch, {
      weather: this.weather,
      cabinState: cabin,
      recentRequestTypes: this.recentRequestTypes,
      seed,
      driverAge: this.getEffectiveDriverAge(),
      memory: this.profile.conversationMemory[arch.id],
    });
    if (picked.initMusicForVolumeDown) {
      cabin.musicOn = true;
      cabin.musicVolume = 'normal';
    }
    ride.passengerRequest = {
      type: picked.type,
      status: 'pending',
      promptText: picked.promptText,
    };
    this.recentRequestTypes.push(picked.type);
    if (this.recentRequestTypes.length > 3) {
      this.recentRequestTypes.shift();
    }
    this.syncCabinAudioState();
    return {
      topic: picked.topic,
      promptText: picked.promptText,
      choices: picked.choices,
    };
  }

  private applyRideRequestAction(ride: ActiveRide, action: PassengerRequestAction): string {
    const cabin = this.ensureCabinState(ride);
    const updated = applyCabinRequestAction(cabin, ride.passengerRequest, action);
    ride.cabinState = updated.cabin;
    ride.passengerRequest = updated.request;
    this.syncCabinAudioState();
    return updated.statusLabel;
  }

  private applyFareNegotiationAction(ride: ActiveRide, action: FareNegotiationAction): string {
    const neg = ride.negotiation;
    if (!neg) return '';
    if (action.outcome === 'accept_offer' || action.outcome === 'counter_fair') {
      const agreed = Math.max(45, Math.round(action.agreedFare ?? neg.counterFare));
      neg.status = 'agreed';
      neg.agreedFare = agreed;
      ride.fixedFare = agreed;
      ride.estimatedFare = agreed;
      if (ride.career === 'taxi') {
        ride.meterFare = agreed;
      }
      this.pushHudSnapshot();
      return `Anlaşılan Ücret: ₺${agreed}`;
    }
    if (action.outcome === 'use_meter') {
      neg.status = 'meter';
      neg.agreedFare = neg.originalFare;
      return ride.career === 'tag' ? `Uygulama Tarifesi: ₺${neg.originalFare}` : 'Taksimetre Açıldı';
    }
    neg.status = 'declined';
    neg.agreedFare = neg.originalFare;
    return `Normal Tarife: ₺${neg.originalFare}`;
  }

  private shouldTriggerFareNegotiation(ride: ActiveRide, seed: number): boolean {
    if (ride.booking || ride.storyId || ride.missionKind === 'lost_item' || ride.negotiation) return false;
    if (this.ridesSinceNegotiation < 2) return false;
    if (ride.estimatedFare < 85) return false;
    return Math.abs(seed) % 10 < 4; // ~40% of eligible rides after cooldown (non-repetitive!)
  }

  openInRideDialogue(options?: { autoGreeting?: boolean; initialGreetingText?: string }): void {
    if (this.dialogueActive) return;
    if (!this.activeRide || this.activeRide.phase !== 'carrying') {
      const famNear = this.findNearbyConversableColleague();
      if (famNear) this.openFamiliarDriverDialogue(famNear.id);
      return;
    }
    this.clearInputs();
    this.playerSpeed = 0;
    const ride = this.activeRide;
    const arch = ride.archetype;
    const destName = getDistrictById(ride.dropoffDistrict).name;
    const curDistrictName = getDistrictAtPosition(this.playerX, this.playerZ).name;

    if (!ride.chatHistory) ride.chatHistory = [];
    if (!ride.usedReplyKeys) ride.usedReplyKeys = [];
    const cabin = this.ensureCabinState(ride);

    let initialText = '';
    let initialChoices: DialogueChoice[] = [];
    const activeStory = getStoryChapterById(ride.storyId, ride.storyChapter);
    const reqSeed = arch.name.length * 13 + Math.round(ride.distanceKm * 10) + this.tripsCompleted * 7;

    if (options?.autoGreeting) {
      // Apply vehicle cleanliness effect on passenger satisfaction & occasional authentic Turkish remark!
      const cleanPct = getVehicleCleanliness(this.getBossState(), this.getActiveVehicle().id);
      const cleanFx = evaluateCleanlinessPassengerEffect(cleanPct);
      if (cleanFx.satisfactionDelta !== 0) {
        ride.satisfaction = Math.max(20, Math.min(100, ride.satisfaction + cleanFx.satisfactionDelta));
      }
      const cleanRemark =
        cleanFx.comment && Math.abs(reqSeed) % 10 < 5 ? ` ${cleanFx.comment}` : '';

      const rawWelcome =
        options.initialGreetingText ||
        formatDistrictText(
          arch.greetings[Math.floor(Math.random() * arch.greetings.length)],
          ride.dropoffDistrict
        );
      const memory = this.profile.conversationMemory[arch.id];
      const baseLine = `${buildReturningGreeting(arch, memory, rawWelcome, this.getEffectiveDriverAge())}${cleanRemark}`;
      const wxComfortBoost = getWeatherCityEffect(this.weather).comfortRequestBoost;
      const comfortThreshold = Math.min(9, Math.round(7 + wxComfortBoost * 8));
      const eventOpener =
        !activeStory && ride.missionKind && ride.missionKind !== 'standard'
          ? buildEventRideOpener(ride.missionKind, arch, {
              destinationName: destName,
              eventTitle: this.activeEvent?.title,
              driverAge: this.getEffectiveDriverAge(),
              memory,
              seed: reqSeed,
            })
          : null;

      if (this.shouldTriggerFareNegotiation(ride, reqSeed)) {
        this.ridesSinceNegotiation = 0;
        const neg = createFareNegotiation(arch, {
          originalFare: ride.estimatedFare,
          career: this.career,
          destinationName: destName,
          driverAge: this.getEffectiveDriverAge(),
          memory,
          seed: reqSeed,
        });
        ride.negotiation = neg;
        initialText = `${baseLine} ${neg.promptText}`;
        initialChoices = buildNegotiationChoices(neg, arch, {
          career: this.career,
          driverAge: this.getEffectiveDriverAge(),
          memory,
        });
        ride.pendingQuestionTopic = 'negotiation';
      } else if (eventOpener) {
        initialText = `${baseLine} ${eventOpener.prompt}`;
        initialChoices = buildContextualChoices(eventOpener.topic, arch, {
          destinationName: destName,
          career: this.career,
          seed: reqSeed,
          driverAge: this.getEffectiveDriverAge(),
          memory,
        });
        ride.pendingQuestionTopic = eventOpener.topic;
      } else if (!activeStory && !ride.passengerRequest && Math.abs(reqSeed) % 10 < comfortThreshold) {
        const req = this.attachOrganicPassengerRequest(ride, arch, reqSeed);
        initialText = `${baseLine} ${req.promptText}`;
        initialChoices = req.choices;
        ride.pendingQuestionTopic = req.topic;
      } else {
        const offerTail = activeStory
          ? ` ${activeStory.chapter.openingPrompt}`
          : buildPersonalityGreetingTail(arch, destName, this.career);
        initialText = `${baseLine}${offerTail}`;
        const greetTopic = inferTopicFromPassengerText(initialText, 'greeting');
        initialChoices = activeStory
          ? toStoryDialogueChoices(activeStory.chapter, activeStory.story.id)
          : buildContextualChoices(greetTopic, arch, {
              destinationName: destName,
              career: this.career,
              seed: reqSeed,
              driverAge: this.getEffectiveDriverAge(),
              memory,
            });
        ride.pendingQuestionTopic = greetTopic;
      }
      ride.chatHistory.push({ sender: 'passenger', text: initialText });
    } else if (ride.missionKind === 'lost_item' && ride.lostItem) {
      initialText = `Arka koltukta ${ride.archetype.name} yolcusunun unuttuğu ${ride.lostItem.label} duruyor! ${destName} buluşma noktasına sağ salim ulaştıralım.`;
      initialChoices = [];
      ride.pendingQuestionTopic = 'lost_item';
    } else if (cabin.quietRide) {
      // Respect active quiet-ride request without inventing new topics or nagging prompts
      initialText = 'Sakin sakin dinleniyorum kaptan, yolun açık olsun.';
      initialChoices = buildContextualChoices('quiet_ack', arch, {
        destinationName: destName,
        career: this.career,
        seed: ride.chattedCount * 11 + 3,
      });
      ride.pendingQuestionTopic = 'quiet_ack';
    } else if (ride.chatHistory.length === 0) {
      if (activeStory) {
        initialText = activeStory.chapter.openingPrompt;
        initialChoices = toStoryDialogueChoices(activeStory.chapter, activeStory.story.id);
        ride.pendingQuestionTopic = inferTopicFromPassengerText(initialText, 'ankara');
        ride.usedReplyKeys.push(`story_${activeStory.story.id}_ch${activeStory.chapter.chapter}`);
        ride.chatHistory.push({ sender: 'passenger', text: initialText });
      } else if (!ride.passengerRequest) {
        const req = this.attachOrganicPassengerRequest(ride, arch, reqSeed + 5);
        initialText = req.promptText;
        initialChoices = req.choices;
        ride.pendingQuestionTopic = req.topic;
        ride.chatHistory.push({ sender: 'passenger', text: initialText });
      } else {
        const opener = buildInRideOpener(arch, {
          destinationId: ride.dropoffDistrict,
          currentDistrictName: curDistrictName,
          weather: this.weather,
          career: this.career,
          satisfaction: ride.satisfaction,
          memory: this.profile.conversationMemory[arch.id],
          topicsAsked: ride.topicsAsked,
          usedReplyKeys: ride.usedReplyKeys,
        });
        initialText = opener.prompt;
        initialChoices = opener.choices;
        ride.pendingQuestionTopic = opener.followUpTopic;
        ride.usedReplyKeys.push(opener.replyKey);
        ride.chatHistory.push({ sender: 'passenger', text: initialText });
      }
    } else if (!activeStory && !ride.passengerRequest && ride.chattedCount >= 1) {
      // Offer one organic mid-ride cabin request when player opens chat and none was asked at boarding
      const req = this.attachOrganicPassengerRequest(ride, arch, reqSeed + ride.chattedCount * 11);
      initialText = req.promptText;
      initialChoices = req.choices;
      ride.pendingQuestionTopic = req.topic;
      ride.chatHistory.push({ sender: 'passenger', text: initialText });
    } else {
      // Strictly resume from the last PASSENGER utterance (never display driver text as passenger speech!)
      const lastPassenger = [...ride.chatHistory].reverse().find((m) => m.sender === 'passenger');
      initialText =
        lastPassenger?.text ??
        formatDistrictText(arch.greetings[0], ride.dropoffDistrict);
      const resumeTopic =
        ride.negotiation?.status === 'pending'
          ? 'negotiation'
          : ride.passengerRequest?.status === 'pending'
          ? `req_${ride.passengerRequest.type}`
          : ride.pendingQuestionTopic || inferTopicFromPassengerText(initialText, 'ankara');
      initialChoices =
        resumeTopic === 'negotiation' && ride.negotiation
          ? buildNegotiationChoices(ride.negotiation, arch, {
              career: this.career,
              driverAge: this.getEffectiveDriverAge(),
              memory: this.profile.conversationMemory[arch.id],
            })
          : buildContextualChoices(resumeTopic, arch, {
              destinationName: destName,
              career: this.career,
              seed: ride.chattedCount * 17 + arch.name.length * 5,
              driverAge: this.getEffectiveDriverAge(),
              memory: this.profile.conversationMemory[arch.id],
            });
    }

    this.dialogueActive = true;
    sound.silenceEngine();
    this.currentDialogueTurn = ride.chattedCount;
    sound.playDialogPop();
    speakTurkish(initialText, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');

    const formatSubInfo = (delta?: number, extra?: string) => {
      const tipHint =
        ride.satisfaction >= 82
          ? 'Memnuniyet çok yüksek!'
          : ride.satisfaction >= 65
          ? 'Sohbet keyifli gidiyor'
          : 'Sakin ve kibar yaklaş';
      const deltaStr = typeof delta === 'number' ? ` (${delta >= 0 ? '+' : ''}${delta})` : '';
      const storyTag = activeStory ? `★ ${activeStory.chapter.title} · ` : '';
      return `${storyTag}${extra ? `${extra} · ` : ''}Memnuniyet: %${Math.round(ride.satisfaction)}${deltaStr} · ${tipHint}`;
    };

    const session: DialogueSession = {
      kind: 'in_ride',
      locationCaption: activeStory
        ? `★ ${activeStory.story.title.toLocaleUpperCase('tr-TR')}`
        : options?.autoGreeting
        ? `HOŞ GELDİN · ${getDistrictById(ride.pickupDistrict).shortName.toLocaleUpperCase('tr-TR')} → ${destName.toLocaleUpperCase('tr-TR')}`
        : `YOLCULUK: ${getDistrictById(ride.pickupDistrict).shortName.toLocaleUpperCase('tr-TR')} → ${destName.toLocaleUpperCase('tr-TR')}`,
      speakerName: arch.name,
      speakerPortrait: arch.portrait,
      speakerMood: ride.satisfaction >= 70 ? 'happy' : ride.satisfaction < 45 ? 'annoyed' : 'neutral',
      driverMood: 'neutral',
      text: initialText,
      subInfo: formatSubInfo(),
      choices: initialChoices,
      chatHistory: [...ride.chatHistory],
      allowFreeChat: true,
      allowMultiTurn: true,
      continueLabel: 'YOLA DEVAM',
      awaitingContinue: false,
      passengerArchetype: arch,
      onSelectChoice: (choice) => {
        ride.topicsAsked++;
        ride.chattedCount++;
        ride.satisfaction = Math.max(15, Math.min(100, ride.satisfaction + choice.satisfactionDelta));
        const cabinTag = choice.negotiationAction
          ? this.applyFareNegotiationAction(ride, choice.negotiationAction)
          : choice.requestAction
          ? this.applyRideRequestAction(ride, choice.requestAction)
          : undefined;
        ride.chatHistory!.push({ sender: 'driver', text: choice.label });
        ride.chatHistory!.push({ sender: 'passenger', text: choice.reply });
        if (ride.chatHistory!.length > 16) ride.chatHistory = ride.chatHistory!.slice(-16);

        // Derive next response choices strictly from the PASSENGER's latest reply text & topic!
        const nextTopic = inferTopicFromPassengerText(
          choice.reply,
          choice.followUpTopic || ride.pendingQuestionTopic || 'work'
        );
        ride.pendingQuestionTopic = nextTopic;
        if (!ride.sessionTopics.includes(nextTopic)) ride.sessionTopics.push(nextTopic);

        session.text = choice.reply;
        session.speakerMood = choice.moodAfter;
        session.driverMood = choice.satisfactionDelta >= 0 ? 'happy' : 'annoyed';
        session.subInfo = formatSubInfo(choice.satisfactionDelta, cabinTag);
        session.chatHistory = [...ride.chatHistory!];
        session.choices = buildContextualChoices(nextTopic, arch, {
          destinationName: destName,
          career: this.career,
          seed: ride.chattedCount * 23 + ride.topicsAsked * 11,
          driverAge: this.getEffectiveDriverAge(),
          memory: this.profile.conversationMemory[arch.id],
          speakerRole: 'passenger',
          latestNpcText: choice.reply,
        });
        session.awaitingContinue = false;
        speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onFreeMessage: (msg) => {
        this.currentDialogueTurn++;
        ride.chatHistory!.push({ sender: 'driver', text: msg });
        const res = evaluateFreeConversation(msg, arch, {
          phase: 'in_ride',
          career: this.career,
          currentDistrictName: getDistrictAtPosition(this.playerX, this.playerZ).name,
          destinationId: ride.dropoffDistrict,
          weather: this.weather,
          trafficLabel: this.getTrafficLabel(),
          satisfaction: ride.satisfaction,
          speedKmh: Math.round(Math.abs(this.playerSpeed) * 2.55),
          learnedResponses: this.profile.learnedResponses,
          turnCount: this.currentDialogueTurn,
          memory: this.profile.conversationMemory[arch.id],
          sessionTopics: ride.sessionTopics,
          usedReplyKeys: ride.usedReplyKeys,
          pendingQuestionTopic: ride.pendingQuestionTopic,
          history: ride.chatHistory,
          cabinState: this.ensureCabinState(ride),
          activeRequest: ride.passengerRequest,
          negotiation: ride.negotiation,
          missionKind: ride.missionKind,
          eventTitle: this.activeEvent?.title,
          lostItem: ride.lostItem,
          driverRating: this.getActiveCareerRating().rating,
          driverAge: this.getEffectiveDriverAge(),
        });
        const cabinTag = res.negotiationAction
          ? this.applyFareNegotiationAction(ride, res.negotiationAction)
          : res.requestAction
          ? this.applyRideRequestAction(ride, res.requestAction)
          : res.matchedLearned
          ? 'Özel cevap'
          : undefined;
        if (res.topicTag && !ride.sessionTopics.includes(res.topicTag)) {
          ride.sessionTopics.push(res.topicTag);
        }
        if (res.replyKey) {
          ride.usedReplyKeys!.push(res.replyKey);
        }
        const nextTopic =
          ride.negotiation?.status === 'pending' && !res.negotiationAction
            ? 'negotiation'
            : ride.passengerRequest?.status === 'pending' && !res.requestAction
            ? `req_${ride.passengerRequest.type}`
            : res.followUpTopic ?? inferTopicFromPassengerText(res.reply, 'ankara');
        ride.pendingQuestionTopic = nextTopic;
        ride.chattedCount++;
        ride.satisfaction = Math.max(15, Math.min(100, ride.satisfaction + res.satisfactionDelta));
        ride.chatHistory!.push({ sender: 'passenger', text: res.reply });
        if (ride.chatHistory!.length > 16) ride.chatHistory = ride.chatHistory!.slice(-16);

        session.text = res.reply;
        session.speakerMood = res.mood;
        session.driverMood = res.satisfactionDelta >= 0 ? 'happy' : 'annoyed';
        session.subInfo = formatSubInfo(res.satisfactionDelta, cabinTag);
        session.chatHistory = [...ride.chatHistory!];
        session.choices =
          res.followUpChoices && res.followUpChoices.length > 0 && !(ride.passengerRequest?.status === 'pending' && !res.requestAction)
            ? res.followUpChoices
            : nextTopic === 'negotiation' && ride.negotiation
            ? buildNegotiationChoices(ride.negotiation, arch, {
                career: this.career,
                driverAge: this.getEffectiveDriverAge(),
                memory: this.profile.conversationMemory[arch.id],
              })
            : buildContextualChoices(nextTopic, arch, {
                destinationName: destName,
                career: this.career,
                seed: ride.chattedCount * 19 + 5,
                driverAge: this.getEffectiveDriverAge(),
                memory: this.profile.conversationMemory[arch.id],
              });
        session.awaitingContinue = false;
        speakTurkish(res.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onContinue: () => {
        this.closeDialogue();
      },
    };

    this.callbacks.onOpenDialogue(session);
  }

  // Player freely picks ANY available request in TAG smartphone app (never auto-selected!)
  acceptTagOffer(offerId: string): void {
    if (this.activeRide) {
      this.callbacks.onToast('Önce mevcut yolculuğu tamamla!', 'dark');
      return;
    }
    const idx = this.tagOffers.findIndex((o) => o.id === offerId);
    if (idx === -1) return;
    const offer = this.tagOffers[idx];

    // Enforce Economy / Comfort / Premium vehicle category progression cleanly!
    const playerVehCat = this.getActiveVehicle().tagCategory ?? 'economy';
    if (offer.vehicleCategory && !canVehicleServeTagCategory(playerVehCat, offer.vehicleCategory)) {
      const needLbl = TAG_CATEGORY_META[offer.vehicleCategory].label;
      sound.playBump();
      this.callbacks.onToast(
        `Bu ${needLbl} çağrısı için Mağaza'dan ${needLbl} sınıfı beyaz TAG aracı kullanmalısın!`,
        'gold'
      );
      return;
    }

    this.tagOffers.splice(idx, 1);
    this.callbacks.onTagOffersChanged([...this.tagOffers]);

    sound.playCash();

    // Lost-item return offer in TAG mode: item is already in the back seat, drive straight to return it!
    if (offer.missionKind === 'lost_item' && offer.lostItem) {
      this.waitingPassengers = [];
      this.activeRide = {
        uid: offer.id,
        archetype: offer.archetype,
        career: 'tag',
        pickupDistrict: offer.pickupDistrict,
        dropoffDistrict: offer.dropoffDistrict,
        pickupX: this.playerX,
        pickupZ: this.playerZ,
        dropoffX: offer.dropoffX,
        dropoffZ: offer.dropoffZ,
        phase: 'carrying',
        distanceKm: offer.tripDistanceKm,
        estimatedFare: offer.lostItem.rewardAmount,
        meterFare: offer.lostItem.rewardAmount,
        fixedFare: offer.lostItem.rewardAmount,
        satisfaction: 95,
        startTime: this.elapsedSec,
        topicsAsked: 0,
        chattedCount: 0,
        sessionTopics: ['lost_item'],
        missionKind: 'lost_item',
        missionLabel: offer.missionLabel,
        lostItem: offer.lostItem,
        verified: true,
        greetingDialogShown: true,
        estimatedArrivalSec: computeFairArrivalSeconds(offer.tripDistanceKm) + 25,
        elapsedRideSec: 0,
        delayWarningShown: false,
        crashCount: 0,
        hardBrakeCount: 0,
      };
      this.updateNavigationRoute(true);
      const dropName = getDistrictById(offer.dropoffDistrict).name;
      this.callbacks.onToast(
        `📦 ${offer.lostItem.label} iadesi kabul edildi! ${offer.archetype.name} (${dropName}) konumuna teslim et (Ödül ₺${offer.lostItem.rewardAmount}).`,
        'gold'
      );
      this.pushHudSnapshot();
      return;
    }

    // Place the single pickup passenger at the TAG pickup curb & clear any stray street sprites
    this.waitingPassengers = [
      {
        uid: offer.id,
        archetype: offer.archetype,
        x: offer.pickupX,
        z: offer.pickupZ,
        pickupDistrict: offer.pickupDistrict,
        dropoffDistrict: offer.dropoffDistrict,
        dropoffX: offer.dropoffX,
        dropoffZ: offer.dropoffZ,
        distanceKm: offer.tripDistanceKm,
        estimatedFare: offer.guaranteedFare,
        spawnTime: this.elapsedSec,
        wavePhase: 0,
        missionKind: offer.missionKind,
        missionLabel: offer.missionLabel,
        eventContextId: offer.eventContextId,
        storyId: offer.storyId,
        storyChapter: offer.storyChapter,
      },
    ];
    this.activeRide = {
      uid: offer.id,
      archetype: offer.archetype,
      career: 'tag',
      pickupDistrict: offer.pickupDistrict,
      dropoffDistrict: offer.dropoffDistrict,
      pickupX: offer.pickupX,
      pickupZ: offer.pickupZ,
      dropoffX: offer.dropoffX,
      dropoffZ: offer.dropoffZ,
      phase: 'going_to_pickup',
      distanceKm: offer.tripDistanceKm,
      estimatedFare: offer.guaranteedFare,
      meterFare: offer.guaranteedFare,
      fixedFare: offer.guaranteedFare,
      satisfaction: 78,
      startTime: this.elapsedSec,
      topicsAsked: 0,
      chattedCount: 0,
      sessionTopics: [],
      missionKind: offer.missionKind,
      missionLabel: offer.missionLabel,
      eventContextId: offer.eventContextId,
      vehicleCategory: offer.vehicleCategory,
      bonusFare: offer.bonusFare,
      isVipTransfer: offer.isVipTransfer,
      isRecurringCustomer: offer.isRecurringCustomer,
      booking: offer.booking, pickupMinute: offer.pickupMinute,
      cancelChecked: false,
      cancelAtSec:
        !offer.booking && !offer.storyId &&
        offer.missionKind !== 'lost_item' &&
        !offer.isVipTransfer &&
        this.ridesSinceTagCancel >= 4 &&
        offer.pickupDistanceKm >= 0.45 &&
        Math.random() < 0.14
          ? this.elapsedSec + 7 + Math.random() * 6
          : undefined,
      storyId: offer.storyId,
      storyChapter: offer.storyChapter,
      verificationCode: generateFictionalTagCode(),
      verified: false,
      crashCount: 0,
      hardBrakeCount: 0,
    };

    this.updateNavigationRoute(true);
    const pickupName = getDistrictById(offer.pickupDistrict).name;
    const dropName = getDistrictById(offer.dropoffDistrict).name;
    this.callbacks.onToast(
      `TAG seçildi! Yeşil alım noktasına (${pickupName}) rota çizildi · Hedef: ${dropName} (₺${offer.guaranteedFare}).`,
      'gold'
    );
    this.pushHudSnapshot();
  }

  rejectTagOffer(offerId: string): void {
    this.tagOffers = this.tagOffers.filter((o) => o.id !== offerId);
    this.callbacks.onTagOffersChanged([...this.tagOffers]);
    sound.playClick();
  }

  refreshTagOffers(): void {
    if (this.career !== 'tag') return;
    this.tagOffers = [];
    this.populateTagOffers(this.getDesiredTagOfferCount());
    sound.playPhonePing();
  }

  private closeDialogue(cooldownSec = 0.6): void {
    stopSpeaking();
    this.clearInputs();
    this.dialogueActive = false;
    this.pickupLockedUid = null;
    this.autoOpenCooldown = cooldownSec;
    this.callbacks.onCloseDialogue();
  }

  private removeStreetPassengerImmediately(uid: string, x: number, z: number): void {
    this.pickedUpUids.add(uid);
    this.waitingPassengers = this.waitingPassengers.filter(
      (p) => p.uid !== uid && Math.hypot(p.x - x, p.z - z) > 8.5
    );
  }

  private openPickupDialogue(wp: WaitingPassenger): void {
    if (
      this.dialogueActive ||
      this.activeRide ||
      this.pickupLockedUid === wp.uid ||
      this.pickedUpUids.has(wp.uid)
    ) {
      return;
    }
    this.dialogueActive = true;
    this.pickupLockedUid = wp.uid;
    this.incomingRadioCall = null;
    this.clearInputs();
    this.playerSpeed = 0;
    this.currentDialogueTurn = 0;

    const arch = wp.archetype;
    const pickupName = getDistrictById(wp.pickupDistrict).name;
    const destName = getDistrictById(wp.dropoffDistrict).name;
    const greetingTemplate = arch.greetings[Math.floor(Math.random() * arch.greetings.length)];
    const rawGreeting = formatDistrictText(greetingTemplate, wp.dropoffDistrict);
    const memory = this.profile.conversationMemory[arch.id];
    const greeting = buildReturningGreeting(arch, memory, rawGreeting, this.getEffectiveDriverAge());

    sound.playDialogPop();
    speakTurkish(greeting, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');

    const choices: DialogueChoice[] = [
      {
        id: 'c1',
        label: arch.pickupChoices.accept,
        tone: 'accept',
        reply: arch.pickupChoices.acceptReply,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        acceptsRide: true,
      },
      {
        id: 'c2',
        label: arch.pickupChoices.politeReject,
        tone: 'polite_reject',
        reply: arch.pickupChoices.politeRejectReply,
        moodAfter: 'neutral',
        satisfactionDelta: 0,
        acceptsRide: false,
      },
      {
        id: 'c3',
        label: arch.pickupChoices.sassyReject,
        tone: 'sassy_reject',
        reply: arch.pickupChoices.sassyRejectReply,
        moodAfter: 'shocked',
        satisfactionDelta: -10,
        acceptsRide: false,
      },
      {
        id: 'c4',
        label: arch.pickupChoices.shortReject,
        tone: 'short_reject',
        reply: arch.pickupChoices.shortRejectReply,
        moodAfter: 'annoyed',
        satisfactionDelta: -5,
        acceptsRide: false,
      },
    ];

    let accepted = false;
    let initialSatisfaction = 75;
    const pickedTopics: string[] = [];
    const pickupHistory: Array<{ sender: 'driver' | 'passenger'; text: string }> = [
      { sender: 'passenger', text: greeting },
    ];

    const finalizeRideAccept = () => {
      this.removeStreetPassengerImmediately(wp.uid, wp.x, wp.z);
      const wpStory = getStoryChapterById(wp.storyId, wp.storyChapter);
      this.activeRide = {
        uid: wp.uid,
        archetype: arch,
        career: 'taxi',
        pickupDistrict: wp.pickupDistrict,
        dropoffDistrict: wp.dropoffDistrict,
        pickupX: wp.x,
        pickupZ: wp.z,
        dropoffX: wp.dropoffX,
        dropoffZ: wp.dropoffZ,
        phase: 'carrying',
        distanceKm: wp.distanceKm,
        estimatedFare: wp.estimatedFare,
        meterFare: 38, // Ankara taxi opening fare
        fixedFare: wp.estimatedFare,
        satisfaction: initialSatisfaction,
        startTime: this.elapsedSec,
        topicsAsked: 0,
        chattedCount: 0,
        sessionTopics: pickedTopics,
        missionKind: wpStory?.chapter.missionKind ?? wp.missionKind,
        missionLabel: wpStory ? `★ ${wpStory.chapter.title}` : wp.missionLabel,
        eventContextId: wp.eventContextId,
        storyId: wp.storyId,
        storyChapter: wp.storyChapter,
        crashCount: 0,
        hardBrakeCount: 0,
        estimatedArrivalSec: computeFairArrivalSeconds(wp.distanceKm),
        elapsedRideSec: 0,
        delayWarningShown: false,
        greetingDialogShown: true,
      };
      this.updateNavigationRoute(true);
      const distInfo = this.gpsState ? ` (${this.gpsState.remainingDistanceText})` : '';
      this.callbacks.onToast(
        `${wpStory ? `★ ${wpStory.chapter.title} · ` : ''}${arch.name} bindi · ${destName}${distInfo}`,
        wpStory ? 'gold' : 'dark'
      );
      this.pushHudSnapshot();
    };

    const transitionToGreetingChat = (acceptReplyText: string) => {
      finalizeRideAccept();
      // Seamlessly hand off into the automatic post-pickup greeting & free-text conversation modal
      this.dialogueActive = false;
      this.pickupLockedUid = null;
      this.openInRideDialogue({
        autoGreeting: true,
        initialGreetingText: acceptReplyText,
      });
    };

    const wpStoryMeta = getStoryChapterById(wp.storyId, wp.storyChapter);
    const memoryHint = memory && memory.ridesCount > 0 ? ` · Tanıdık yolcu (${memory.ridesCount}. sefer)` : '';
    const storyHint = wpStoryMeta ? `★ ${wpStoryMeta.chapter.title} · ` : '';
    const session: DialogueSession = {
      kind: 'pickup',
      locationCaption: wpStoryMeta
        ? `★ HİKAYE GÖREVİ · ${wpStoryMeta.story.title.toLocaleUpperCase('tr-TR')}`
        : `${pickupName.toLocaleUpperCase('tr-TR')}, KALDIRIMDA EL SALLAYAN ${arch.roleTitle.toLocaleUpperCase('tr-TR')}.`,
      speakerName: arch.name,
      speakerPortrait: arch.portrait,
      speakerMood: memory?.lastMood === 'happy' ? 'happy' : 'neutral',
      driverMood: 'neutral',
      text: greeting,
      subInfo: `${storyHint}Mesafe: ${wp.distanceKm.toFixed(1).replace('.', ',')} km · Tahmini ₺${wp.estimatedFare} (${this.getTrafficLabel()})${memoryHint}`,
      choices,
      chatHistory: [...pickupHistory],
      allowFreeChat: true,
      awaitingContinue: false,
      passengerArchetype: arch,
      waitingUid: wp.uid,
      onSelectChoice: (choice) => {
        accepted = Boolean(choice.acceptsRide);
        initialSatisfaction = Math.max(40, Math.min(95, 75 + choice.satisfactionDelta));
        if (accepted) {
          transitionToGreetingChat(choice.reply);
          return;
        }
        session.text = choice.reply;
        session.speakerMood = choice.moodAfter;
        session.driverMood = 'smug';
        session.awaitingContinue = true;
        speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onFreeMessage: (msg) => {
        this.currentDialogueTurn++;
        pickupHistory.push({ sender: 'driver', text: msg });
        const res = evaluateFreeConversation(msg, arch, {
          phase: 'pickup',
          career: this.career,
          currentDistrictName: getDistrictAtPosition(this.playerX, this.playerZ).name,
          destinationId: wp.dropoffDistrict,
          weather: this.weather,
          trafficLabel: this.getTrafficLabel(),
          learnedResponses: this.profile.learnedResponses,
          turnCount: this.currentDialogueTurn,
          memory,
          sessionTopics: pickedTopics,
          history: pickupHistory,
        });
        if (res.topicTag && !pickedTopics.includes(res.topicTag)) pickedTopics.push(res.topicTag);
        if (res.intent === 'accept') {
          accepted = true;
          initialSatisfaction = Math.min(95, 78 + res.satisfactionDelta);
          transitionToGreetingChat(res.reply);
          return;
        } else if (res.intent === 'reject') {
          accepted = false;
          session.awaitingContinue = true;
        }
        pickupHistory.push({ sender: 'passenger', text: res.reply });
        session.text = res.reply;
        session.chatHistory = [...pickupHistory];
        session.speakerMood = res.mood;
        session.driverMood = res.satisfactionDelta >= 0 ? 'happy' : 'annoyed';
        if (res.matchedLearned) {
          session.subInfo = `Öğretilen cevap kullanıldı · Mesafe: ${wp.distanceKm.toFixed(1).replace('.', ',')} km`;
        }
        speakTurkish(res.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onContinue: () => {
        this.closeDialogue(accepted ? 0.6 : 2.4);
        if (accepted) {
          finalizeRideAccept();
        } else {
          this.waitingPassengers = this.waitingPassengers.filter((p) => p.uid !== wp.uid);
          this.spawnWaitingPassenger(false);
        }
      },
    };

    this.callbacks.onOpenDialogue(session);
  }

  private loop = (nowMs: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);

    // Battery saver: skip simulation & GPU draw when tab/app is backgrounded
    if (this.tabHidden) return;

    if (this.renderer.halfRate && nowMs - this.lastFrameMs < 29) return;

    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    const dt = rawDt > 0.12 ? 1 / 60 : Math.min(0.05, Math.max(0.001, rawDt));
    this.lastFrameMs = nowMs;

    const activeService = this.driveInService;
    if (activeService) this.advanceDriveInService(Math.max(0, rawDt));
    const simFrozen = this.paused || this.dialogueActive || Boolean(activeService);
    if (!simFrozen) {
      this.stepSimulation(dt);
    }

    // Throttle background 3D WebGL rendering behind paused/dialogue overlays to ~15 FPS to prevent mobile thermal throttling
    const shouldRender3D = !simFrozen || Boolean(activeService) || nowMs - this.lastPausedRenderMs >= 66;
    if (shouldRender3D) {
      if (simFrozen) this.lastPausedRenderMs = nowMs;
      const dest = this.getCurrentDestinationVisual();
      let rivalCarObj: typeof this.tmpRivalCar | null = null;
      let safeZoneObj: typeof this.tmpSafeZone | null = null;
      if (this.rival) {
        this.tmpRivalCar.x = this.rival.carX;
        this.tmpRivalCar.z = this.rival.carZ;
        this.tmpRivalCar.angle = this.rival.carAngle;
        this.tmpRivalCar.isTagRival = Boolean(this.rival.isTagRival);
        rivalCarObj = this.tmpRivalCar;
        if (this.rival.kind !== 'taxi_catch_tag') {
          this.tmpSafeZone.x = this.rival.safeZoneX;
          this.tmpSafeZone.z = this.rival.safeZoneZ;
          this.tmpSafeZone.radius = 14;
          safeZoneObj = this.tmpSafeZone;
        }
      }
      const activeVehRender = this.getActiveVehicle();
      const bossRender = this.getBossState();
      this.renderer.render({
        dt,
        elapsedSec: this.elapsedSec,
        timeMinutes: this.timeMinutes,
        weather: this.weather,
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerAngle: this.playerAngle,
        playerSteer: this.playerSteer,
        playerSpeed: this.playerSpeed,
        nitroActive: this.nitroActive,
        headlightFlash: this.getHeadlightFlashIntensity(),
        career: this.career,
        vehicle: activeVehRender,
        customization: this.profile.customization,
        customPlate: getEffectiveVehiclePlate(activeVehRender, bossRender, this.profile.customization),
        vehicleDamage: getVehicleDamage(bossRender, activeVehRender.id),
        vehicleCleanliness: this.driveInService?.wash
          ? this.driveInService.wash.from + (this.driveInService.wash.to - this.driveInService.wash.from) *
            (this.driveInService.elapsed / this.driveInService.duration)
          : getVehicleCleanliness(bossRender, activeVehRender.id),
        driveInService: this.driveInService ? {
          id: this.driveInService.lot.station.id, progress: this.driveInService.elapsed / this.driveInService.duration,
        } : null,
        roadworks: this.activeRoadworks,
        cameraSettings: this.profile.camera,
        trafficCars: this.trafficCars,
        pedestrians: this.pedestrians,
        waitingPassengers: this.waitingPassengers,
        destination: dest,
        activeRoute: this.getActiveRoute(),
        routeColor: this.getCurrentRouteColor(),
        rivalCar: rivalCarObj,
        assistTruck: this.assist?.drive.truck ?? null,
        homes: getDriverHomes(this.getBossState()),
        safeZone: safeZoneObj,
        paused: simFrozen,
      });
    }

    // Map overlays update separately from the camera and 3D animation.
    const gfxTier = this.renderer.getGraphicsQuality();
    const minimapInterval = gfxTier === 'low' ? 50 : 32;
    if (!simFrozen && nowMs - this.lastMinimapPush >= minimapInterval) {
      this.lastMinimapPush = nowMs;
      this.callbacks.onMinimapTick?.(this.elapsedSec);
    }

    if (nowMs - this.lastHudPush > 135) {
      this.lastHudPush = nowMs;
      this.pushHudSnapshot();
    }
  };

  private stepSimulation(dt: number): void {
    this.elapsedSec += dt;
    // Process termination can bypass pagehide. Never checkpoint a partially paid service.
    if (this.sessionMode === 'career' && this.elapsedSec >= this.nextCheckpoint && !this.driveInService) {
      this.persistShiftSnapshot();
    }
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (this.radarCooldown > 0) this.radarCooldown -= dt;
    if (this.autoOpenCooldown > 0) this.autoOpenCooldown -= dt;

    // 1. Ankara Clock
    const prevTime = this.timeMinutes;
    this.timeMinutes += dt * 1.35;
    if (this.sessionMode === 'quick' && this.timeMinutes >= 1380) {
      this.finishQuickDay();
      return;
    }
    if (this.timeMinutes >= 1440) {
      this.timeMinutes -= 1440;
      this.chargeDailyRent();
    }
    this.checkTimeAndExpenseEvents(prevTime, this.timeMinutes);
    this.drainEnergy(dt);
    this.updateRoadsideAssist(dt);

    // 2. Dynamic Ankara Weather Progression (Sunny ↔ Cloudy ↔ Fog / Rain / Light Snow ↔ Heavy Snow!)
    if (this.elapsedSec >= this.nextWeatherChangeSec) {
      const transitions: Record<WeatherMood, WeatherMood[]> = {
        clear: ['cloudy', 'cloudy', 'fog'],
        cloudy: ['clear', 'rain', 'snow_light', 'fog'],
        fog: ['cloudy', 'snow_light', 'clear'],
        rain: ['cloudy', 'fog', 'snow_light'],
        snow_light: ['snow_heavy', 'cloudy', 'fog'],
        snow_heavy: ['snow_light', 'cloudy'],
        ayaz: ['snow_light', 'cloudy', 'clear'],
      };
      const nextPool = transitions[this.weather] ?? ['clear', 'cloudy', 'snow_light'];
      this.weather = nextPool[Math.floor(Math.random() * nextPool.length)];
      this.syncCabinAudioState();
      this.nextWeatherChangeSec = this.elapsedSec + 68 + Math.random() * 34;
      const msg =
        this.weather === 'snow_heavy'
          ? '❄️ Ankara’da yoğun kar yağışı başladı! Çatılar ve kaldırımlar beyaza bürünüyor, talep arttı!'
          : this.weather === 'snow_light'
          ? '🌨️ Başkent’te hafif kar serpiştiriyor! Kaloriferi aç, keyifli kış yolculukları.'
          : this.weather === 'rain'
          ? '🌧️ Angara yağmuru başladı! Yolcu talebi ve ücretler arttı!'
          : this.weather === 'fog'
          ? '🌫️ Ankara üzerine yoğun sis çöktü! Görüşe dikkat, sakin sürüş!'
          : this.weather === 'cloudy'
          ? '⛅ Bulutlar Başkent’in üzerine toplandı, serin Ankara havası.'
          : this.weather === 'ayaz'
          ? '🥶 Meşhur Angara ayazı çöktü! Kaloriferi aç gardaş, sıcak yolculuklar.'
          : '☀️ Hava açtı, Ankara güneşi bulvarları aydınlatıyor!';
      this.callbacks.onToast(msg, 'dark');
    }

    // 3. Player arcade driving
    this.updatePlayerMovement(dt);

    // 4. District, Street Name & Iconic Landmark Discovery (tracked silently without popup notifications!)
    const curDistrict = getDistrictAtPosition(this.playerX, this.playerZ);
    if (!this.profile.discoveredDistricts.includes(curDistrict.id)) {
      this.profile.discoveredDistricts.push(curDistrict.id);
      this.profile.xp += 25;
      saveProfile(this.profile);
    }

    if (this.elapsedSec - this.lastRoadLookupSec > 0.45) {
      this.lastRoadLookupSec = this.elapsedSec;
      this.currentRoadName = getRoadNameAt(this.playerX, this.playerZ);
    }

    this.checkLandmarkDiscovery();
    this.updateNavigationRoute(false);

    // 5. Speed radar traps
    this.checkRadarTraps();

    // 6. AI Traffic & Pedestrians
    this.updateTraffic(dt);
    this.updatePedestrians(dt);

    // 7. Active Ride
    this.updateActiveRide(dt);

    // 8. Passenger & Multi-Offer TAG Spawns
    this.updateSpawns();

    // 9. Rival Taxi Encounters
    this.updateRivalEncounter(dt);

    // 10. Road Events & Temporary Roadworks
    this.updateRoadEvents();
    this.updateRoadworks();
  }

  private updatePlayerMovement(dt: number): void {
    const veh = this.getActiveVehicle();
    const driving = this.profile.driving ?? { steeringSensitivity: 0.85, drivingAssist: true };
    let throttle = 0;
    let steerInput = 0;
    let usingTouch = false;

    const kbFwd = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const kbBack = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');

    if (kbFwd) throttle += 1;
    if (kbBack) throttle -= 1;
    if (kbLeft) steerInput += 1;
    if (kbRight) steerInput -= 1;

    if (this.touchActive) {
      const mag = Math.hypot(this.touchDirX, this.touchDirY);
      const deadzone = 0.12;
      if (mag > deadzone) {
        usingTouch = true;
        const effMag = Math.min(1, (mag - deadzone) / (1 - deadzone));
        if (this.profile.camera.followHeading) {
          // Account for user's custom camera rotation angle so screen drag always matches visual direction!
          const rotRad = ((this.profile.camera.rotation ?? 0) * Math.PI) / 180;
          const cosRot = Math.cos(rotRad);
          const sinRot = Math.sin(rotRad);
          const localX = this.touchDirX * cosRot + this.touchDirY * sinRot;
          const localY = -this.touchDirX * sinRot + this.touchDirY * cosRot;
          const upAmt = -localY;

          if (upAmt >= -0.24) {
            // Smooth forward drive with progressive steering & gentle corner speed easing
            const clampedX = Math.max(-1, Math.min(1, localX));
            const adjX = Math.abs(clampedX) < 0.08 ? 0 : (Math.abs(clampedX) - 0.08) / 0.92;
            steerInput = -Math.sign(clampedX) * Math.pow(adjX, 1.32);
            const hardTurnEase = adjX > 0.72 ? 0.72 : adjX > 0.45 ? 0.88 : 1.0;
            throttle = Math.min(1, (0.24 + effMag * 0.76) * hardTurnEase);
          } else {
            // Clean progressive braking & controllable reverse steering
            throttle = -Math.min(1, ((-upAmt - 0.24) / 0.76) * 0.82 + 0.18);
            steerInput = -Math.max(-0.82, Math.min(0.82, localX * 0.82));
          }
        } else {
          // Fixed-camera mode: exact camera-basis screen-to-world direction vector!
          // Camera looks along (-sin(camYaw), -cos(camYaw)); screen right is (cos(camYaw), -sin(camYaw)).
          const camYaw = this.renderer.getCameraYaw();
          const worldDirX = this.touchDirX * Math.cos(camYaw) + this.touchDirY * Math.sin(camYaw);
          const worldDirZ = -this.touchDirX * Math.sin(camYaw) + this.touchDirY * Math.cos(camYaw);
          const desiredWorldAngle = Math.atan2(worldDirX, worldDirZ);

          let diff = desiredWorldAngle - this.playerAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;

          const absDiff = Math.abs(diff);
          if (absDiff < 0.05) {
            steerInput = 0;
          } else {
            steerInput = Math.sign(diff) * Math.min(1, Math.pow(absDiff / 0.92, 0.95));
          }
          // Ease speed neatly on sharp 90°-180° turns so U-turns pivot cleanly inside a single street width
          const cornerSlow = absDiff > 1.45 ? 0.46 : absDiff > 0.8 ? 0.72 : 1.0;
          throttle = Math.min(1, (0.24 + effMag * 0.76) * cornerSlow);
        }
      }
    }

    // Single-tap Nitro state machine: automatic 4.0s boost (+35% speed), 25.0s recharge AFTER finish (zero recharge while active!)
    if (this.nitroActive) {
      this.nitroTimeLeft = Math.max(0, this.nitroTimeLeft - dt);
      this.nitroCharge = (this.nitroTimeLeft / NITRO_DURATION_SEC) * 100;
      // Apply automatic forward acceleration during Nitro unless the player intentionally brakes
      if (throttle >= -0.05 && throttle < 0.92) {
        throttle = 1;
      }
      if (this.nitroTimeLeft <= 1e-4) {
        this.nitroActive = false;
        this.nitroTimeLeft = 0;
        this.nitroCooldownLeft = NITRO_RECHARGE_SEC;
        this.nitroCharge = 0;
      }
    } else if (this.nitroCooldownLeft > 0) {
      this.nitroCooldownLeft = Math.max(0, this.nitroCooldownLeft - dt);
      this.nitroCharge = ((NITRO_RECHARGE_SEC - this.nitroCooldownLeft) / NITRO_RECHARGE_SEC) * 100;
      if (this.nitroCooldownLeft <= 1e-4) {
        this.nitroCooldownLeft = 0;
        this.nitroCharge = 100;
      }
    } else {
      this.nitroCharge = 100;
    }

    // Smooth progressive throttle & braking response for grounded, comfortable Ankara driving
    const throttleRate = throttle < 0 ? 11.5 : 6.4;
    this.smoothThrottle += (throttle - this.smoothThrottle) * (1 - Math.exp(-throttleRate * dt));

    const bossDrive = this.getBossState();
    const curFuelDrive = getVehicleFuel(bossDrive, veh.id);
    const curMaintDrive = getVehicleMaintenance(bossDrive, veh.id);
    const maintImpact = getMaintenancePerformanceImpact(curMaintDrive);

    // If tank is empty (0%), safely cut throttle and decelerate to a clean stop
    if (curFuelDrive <= 0.05) {
      throttle = 0;
      if (this.nitroActive) {
        this.nitroActive = false;
        this.nitroTimeLeft = 0;
      }
    }

    const normalMaxSpd = computeVehicleNormalMaxSpeed(veh) * fatigueFactor(getEnergy(bossDrive));
    const maxSpd = normalMaxSpd * (this.nitroActive ? NITRO_SPEED_BOOST : 1.0);
    const accelRate = veh.accel * 0.82 * maintImpact.accelMult * (this.nitroActive ? NITRO_SPEED_BOOST : 1.0);

    if (throttle > 0.02) {
      this.brakeHoldTimer = 0;
      if (this.playerSpeed < -0.4) {
        // Smooth transition out of reverse into forward
        this.playerSpeed += accelRate * 1.95 * dt;
      } else if (this.playerSpeed < maxSpd) {
        // Gentle progressive launch curve that avoids jerky starts and never overshoots maxSpd
        const speedRatio = Math.max(0, Math.min(1, this.playerSpeed / Math.max(1, maxSpd)));
        const torqueCurve = 1.05 - speedRatio * 0.28;
        this.playerSpeed = Math.min(
          maxSpd,
          this.playerSpeed + Math.max(0.14, this.smoothThrottle) * accelRate * torqueCurve * dt
        );
      }
    } else if (throttle < -0.02) {
      if (this.playerSpeed > 0.45) {
        // Smooth, strong controlled braking without sudden lockups or spinouts
        this.playerSpeed = Math.max(0, this.playerSpeed - accelRate * 2.15 * dt);
        this.brakeHoldTimer = 0.18;
      } else if (this.brakeHoldTimer > 0) {
        // Brief pause at 0 km/h so stopping at passengers doesn't accidentally slingshot into reverse
        this.playerSpeed = 0;
        this.brakeHoldTimer = Math.max(0, this.brakeHoldTimer - dt);
      } else {
        this.playerSpeed += throttle * accelRate * 0.48 * dt;
      }
    } else {
      this.brakeHoldTimer = 0;
      let drag = 9.6 * dt;
      // Gentle precision stop assist near waiting passengers or pickup/dropoff zones!
      if (driving.drivingAssist && Math.abs(this.playerSpeed) > 0.2 && Math.abs(this.playerSpeed) < 13) {
        let nearStopZone = false;
        if (this.activeRide) {
          const tx = this.activeRide.phase === 'going_to_pickup' ? this.activeRide.pickupX : this.activeRide.dropoffX;
          const tz = this.activeRide.phase === 'going_to_pickup' ? this.activeRide.pickupZ : this.activeRide.dropoffZ;
          if (Math.hypot(tx - this.playerX, tz - this.playerZ) < 22) nearStopZone = true;
        } else if (this.career === 'taxi' && this.findNearestWaitingPassenger(13.5)) {
          nearStopZone = true;
        }
        if (nearStopZone) drag += 11.5 * dt;
      }
      if (Math.abs(this.playerSpeed) <= drag) this.playerSpeed = 0;
      else this.playerSpeed -= Math.sign(this.playerSpeed) * drag;
    }

    // Smoothly bleed down excess speed when Nitro finishes instead of an abrupt speed wall
    if (this.playerSpeed > maxSpd) {
      const bleed = Math.max(12 * dt, (this.playerSpeed - maxSpd) * (1 - Math.exp(-3.6 * dt)));
      this.playerSpeed = Math.max(maxSpd, this.playerSpeed - bleed);
    } else if (this.playerSpeed < -6.8) {
      this.playerSpeed = -6.8;
    }

    // Smooth, predictable arcade steering: damped entry, nimble U-turns, steady cruising!
    const steerSmoothRate = Math.abs(steerInput) > 0.05 ? 9.6 : 12.6;
    this.playerSteer += (steerInput - this.playerSteer) * (1 - Math.exp(-steerSmoothRate * dt));

    const absSpeed = Math.abs(this.playerSpeed);
    const lowSpeedRamp = absSpeed < 0.15 ? 0 : Math.min(1, 0.36 + absSpeed / 2.8);
    const lowSpeedTurnBoost = 1 + (1 - Math.min(1, absSpeed / 11.0)) * 0.34;
    const highSpeedStability = 1.0 - Math.min(0.42, Math.max(0, absSpeed - 9.5) * 0.021);
    const reverseFlip = this.playerSpeed < -0.7 ? -1 : 1;

    const sens = Math.max(0.45, Math.min(1.5, driving.steeringSensitivity));
    const baseTurnRate = Math.min(3.05, veh.handling * 0.70 * sens);
    const angularDelta =
      this.playerSteer * baseTurnRate * lowSpeedRamp * lowSpeedTurnBoost * highSpeedStability * reverseFlip * dt;
    this.playerAngle += angularDelta;

    // Optional Gentle Lane-Following Assistance (never resists intentional turns or U-turns!)
    let lanePushX = 0;
    let lanePushZ = 0;
    if (driving.drivingAssist && this.playerSpeed > 2.8 && !isServiceDriveable(this.playerX, this.playerZ) && Math.abs(steerInput) < (usingTouch ? 0.16 : 0.14)) {
      const seg = getNearestRoadSegment(this.playerX, this.playerZ);
      const edge = seg.edge;
      const distFromRoadCenter = Math.hypot(this.playerX - seg.projX, this.playerZ - seg.projZ);
      if (distFromRoadCenter < edge.width * 0.68) {
        // Choose road direction matching the vehicle's current heading
        const dirA = edge.angle;
        const dirB = edge.angle + Math.PI;
        let diffA = dirA - this.playerAngle;
        while (diffA > Math.PI) diffA -= Math.PI * 2;
        while (diffA < -Math.PI) diffA += Math.PI * 2;
        let diffB = dirB - this.playerAngle;
        while (diffB > Math.PI) diffB -= Math.PI * 2;
        while (diffB < -Math.PI) diffB += Math.PI * 2;
        const roadDir = Math.abs(diffA) <= Math.abs(diffB) ? dirA : dirB;
        const angErr = Math.abs(diffA) <= Math.abs(diffB) ? diffA : diffB;

        // Only assist when already roughly aligned with the street (never fights sharp turns!)
        if (Math.abs(angErr) < 0.56) {
          const inputFade = 1 - Math.abs(steerInput) / (usingTouch ? 0.28 : 0.22);
          const speedFade = Math.min(1, (this.playerSpeed - 2.2) / 9);
          const w = inputFade * speedFade;
          this.playerAngle += angErr * 1.9 * w * dt;

          // Subtle centering into the widened right-hand lane
          const laneOff = Math.min(3.4, edge.width * 0.25);
          const rx = -Math.cos(roadDir);
          const rz = Math.sin(roadDir);
          const targetX = seg.projX + rx * laneOff;
          const targetZ = seg.projZ + rz * laneOff;
          const latErr = (targetX - this.playerX) * rx + (targetZ - this.playerZ) * rz;
          const nudge = Math.max(-1.6, Math.min(1.6, latErr)) * 0.95 * w * dt;
          lanePushX = rx * nudge;
          lanePushZ = rz * nudge;
        }
      }
    }

    const dx = Math.sin(this.playerAngle) * this.playerSpeed * dt + lanePushX;
    const dz = Math.cos(this.playerAngle) * this.playerSpeed * dt + lanePushZ;

    const prevX = this.playerX;
    const prevZ = this.playerZ;
    // Sub-stepped Nitro-proof movement solver: prevents Nitro or fast driving from EVER crossing curbs, parks, grass, fountains or walls!
    const totalStepDist = Math.hypot(dx, dz);
    const subSteps = Math.max(1, Math.min(8, Math.ceil(totalStepDist / 0.85)));
    const stepDx = dx / subSteps;
    const stepDz = dz / subSteps;
    const assistOn = this.profile.driving?.drivingAssist ?? true;
    let hitCurbThisFrame = false;

    for (let s = 0; s < subSteps; s++) {
      const nextX = this.playerX + stepDx;
      const nextZ = this.playerZ + stepDz;
      if (SERVICE_LOTS.some((lot) => Math.abs(nextX - lot.station.x) < 14 &&
          Math.abs(nextZ - lot.station.z) < 14 && hitsServiceStructure(lot, nextX, nextZ, this.playerAngle, veh))) {
        this.playerSpeed = 0;
        this.smoothThrottle = 0;
        break;
      }
      this.playerX = nextX;
      this.playerZ = nextZ;
      this.resolveBuildingCollisions();

      const curb = constrainPointToDrivableRoad(this.playerX, this.playerZ, isServiceDriveable(this.playerX, this.playerZ) ? serviceVehicleSize(veh).halfWidth : 0.9, true);
      if (curb.clamped) {
        this.playerX = curb.x;
        this.playerZ = curb.z;
        if (!hitCurbThisFrame) {
          hitCurbThisFrame = true;
          // Smooth curb guidance: deflects vehicle gently back parallel to the road without trapping or spinning!
          const fwdX = Math.sin(this.playerAngle);
          const fwdZ = Math.cos(this.playerAngle);
          const intoCurb = -(fwdX * curb.nx + fwdZ * curb.nz) * Math.sign(this.playerSpeed || 1);
          if (intoCurb > 0.08 && Math.abs(this.playerSpeed) > 1.0) {
            const tangX = -curb.nz;
            const tangZ = curb.nx;
            const alignSign = fwdX * tangX + fwdZ * tangZ >= 0 ? 1 : -1;
            const tangAngle = Math.atan2(tangX * alignSign, tangZ * alignSign);
            let adiff = tangAngle - this.playerAngle;
            while (adiff > Math.PI) adiff -= Math.PI * 2;
            while (adiff < -Math.PI) adiff += Math.PI * 2;
            this.playerAngle += adiff * (assistOn ? 0.3 : 0.18);
          }
          // Smooth curb glide damping (keeps car strictly on asphalt without snagging momentum!)
          this.playerSpeed *= intoCurb > 0.55 ? 0.85 : 0.96;
        }
      }
    }

    const moved = Math.hypot(this.playerX - prevX, this.playerZ - prevZ);

    // Persistent per-vehicle Fuel (0..100%), Mechanical Maintenance (0..100%), and Cleanliness (0..100%)
    if (!bossDrive.vehicleFuel) bossDrive.vehicleFuel = {};
    if (!bossDrive.vehicleMaintenance) bossDrive.vehicleMaintenance = {};
    if (!bossDrive.vehicleCleanliness) bossDrive.vehicleCleanliness = {};

    const fuelDrain = computeFuelStepDrain({
      vehicle: veh,
      movedWorldUnits: moved,
      dt,
      throttle,
      nitroActive: this.nitroActive,
      maintenancePct: curMaintDrive,
    });
    const nextFuel = clampPercent(curFuelDrive - fuelDrain, 100);
    bossDrive.vehicleFuel[veh.id] = nextFuel;

    if (nextFuel > 24) {
      this.lowFuelWarnLevel = 0;
    } else if (nextFuel <= 10 && nextFuel > 0.05 && this.lowFuelWarnLevel !== 10) {
      this.lowFuelWarnLevel = 10;
      this.callbacks.onToast('⛽ Yakıt %10! En yakın akaryakıt istasyonuna uğra.', 'red');
    } else if (nextFuel <= 20 && nextFuel > 10 && this.lowFuelWarnLevel === 0) {
      this.lowFuelWarnLevel = 20;
      this.callbacks.onToast('⛽ Yakıt %20 seviyesine düştü — haritadan en yakın istasyona bakabilirsin.', 'gold');
    }

    if (nextFuel <= 0.05 && !this.fuelEmptyPromptOpen) {
      this.fuelEmptyPromptOpen = true;
      this.playerSpeed = 0;
      this.clearInputs();
      this.paused = true;
      saveProfile(this.profile);
      this.callbacks.onProfileChanged(this.profile);
      this.callbacks.onToast('⛽ Yakıt bitti! Araç güvenle durdu — yol yardım çağrılıyor.', 'red');
      this.callbacks.onFuelEmpty?.(veh);
    }

    // Gradual mechanical maintenance wear (separate from collision damage!)
    const maintWear = computeMaintenanceWear({
      vehicle: veh,
      movedWorldUnits: moved,
      nitroActive: this.nitroActive,
      weather: this.weather,
    });
    const nextMaint = clampPercent(curMaintDrive - maintWear, 100);
    bossDrive.vehicleMaintenance[veh.id] = nextMaint;
    if (nextMaint <= 35 && this.lastMaintWarnVehicle !== veh.id) {
      this.lastMaintWarnVehicle = veh.id;
      this.callbacks.onToast('🛠️ Araç bakımı %35 altına düştü! Servis veya OSTİM’de bakım yaptır.', 'gold');
    }

    // Gradual cleanliness loss (accelerated in rain and snow!)
    const curCleanDrive = getVehicleCleanliness(bossDrive, veh.id);
    const cleanLoss = computeCleanlinessLoss({ movedWorldUnits: moved, dt, weather: this.weather });
    bossDrive.vehicleCleanliness[veh.id] = clampPercent(curCleanDrive - cleanLoss, 100);

    // Throttled silent persistence of vehicle meters every ~12s while driving
    if (moved > 0.01 && this.elapsedSec - this.lastServiceAutoSaveSec > 12) {
      this.lastServiceAutoSaveSec = this.elapsedSec;
      saveProfile(this.profile);
    }

    const isBraking = throttle < -0.05 && this.playerSpeed > 1.2;
    sound.tickEngine(
      Math.abs(this.playerSpeed) / Math.max(1, normalMaxSpd),
      this.nitroActive,
      isBraking,
      this.playerSteer
    );
  }

  private checkLandmarkDiscovery(): void {
    let nearId = '';
    for (let i = 0; i < ANKARA_LANDMARKS.length; i++) {
      const lm = ANKARA_LANDMARKS[i];
      const dist = Math.hypot(this.playerX - lm.x, this.playerZ - lm.z);
      if (dist <= lm.discoveryRadius) {
        nearId = lm.id;
        const already = this.profile.discoveredLandmarks.includes(lm.id);
        if (!already) {
          this.profile.discoveredLandmarks.push(lm.id);
          this.profile.xp += 40;
          saveProfile(this.profile);
          this.callbacks.onProfileChanged(this.profile);
        }
        break;
      }
    }
    this.lastNearbyLandmarkId = nearId;
  }

  private applySlidingCollisionImpulse(nx: number, nz: number, assist: boolean): void {
    const fwdX = Math.sin(this.playerAngle);
    const fwdZ = Math.cos(this.playerAngle);
    const intoWallDot = -(fwdX * nx + fwdZ * nz) * Math.sign(this.playerSpeed || 1);

    if (assist && intoWallDot > 0.15 && Math.abs(this.playerSpeed) > 1.5) {
      // Gently steer nose parallel to the obstacle boundary so player slides smoothly off minor rubs
      const tang1X = -nz;
      const tang1Z = nx;
      const alignSign = fwdX * tang1X + fwdZ * tang1Z >= 0 ? 1 : -1;
      const tangAngle = Math.atan2(tang1X * alignSign, tang1Z * alignSign);
      let adiff = tangAngle - this.playerAngle;
      while (adiff > Math.PI) adiff -= Math.PI * 2;
      while (adiff < -Math.PI) adiff += Math.PI * 2;
      this.playerAngle += adiff * 0.22;
    }

    if (Math.abs(this.playerSpeed) > 16.5 && intoWallDot > 0.45 && this.bumpCooldown <= 0) {
      this.bumpCooldown = 1.35;
      this.playerSpeed *= 0.6;
      sound.playBump();
      this.onMinorCrash();
    } else {
      // Gentle scrape damping — keeps vehicle controllable while solidly blocking entry!
      this.playerSpeed *= intoWallDot > 0.5 ? 0.78 : 0.93;
    }
  }

  private resolveBuildingCollisions(): void {
    // Use full OSM road network bounds (includes Esenboğa corridor & outer streets) — never clamp across open asphalt!
    this.playerX = Math.max(ROAD_PLAY_MIN_X, Math.min(ROAD_PLAY_MAX_X, this.playerX));
    this.playerZ = Math.max(ROAD_PLAY_MIN_Z, Math.min(ROAD_PLAY_MAX_Z, this.playerZ));

    const carRadius = 1.55;
    const assist = this.profile.driving?.drivingAssist ?? true;

    // 2-pass solid collision solver covering BOTH buildings AND all landmark monuments/fountains!
    for (let pass = 0; pass < 2; pass++) {
      let collided = false;

      // 1. Solid Landmark Colliders (Hitit Güneş Kursu fountain, Ulus Zafer plinth, Atakule, Anıtkabir, ponds, etc.)
      const nearLandmarks = getLandmarkCollidersNear(this.playerX, this.playerZ, 44);
      for (let i = 0; i < nearLandmarks.length; i++) {
        const c = nearLandmarks[i];
        const dx = this.playerX - c.x;
        const dz = this.playerZ - c.z;
        if (c.shape === 'circle') {
          const minR = c.radius + carRadius;
          const d2 = dx * dx + dz * dz;
          if (d2 < minR * minR) {
            const dist = Math.sqrt(d2);
            const nx = dist > 1e-4 ? dx / dist : 1;
            const nz = dist > 1e-4 ? dz / dist : 0;
            const pen = minR - dist;
            this.playerX += nx * pen;
            this.playerZ += nz * pen;
            collided = true;
            if (pass === 0) this.applySlidingCollisionImpulse(nx, nz, assist);
          }
        } else {
          const hw = (c.hw ?? c.radius) + carRadius;
          const hd = (c.hd ?? c.radius) + carRadius;
          if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
            const penX = hw - Math.abs(dx);
            const penZ = hd - Math.abs(dz);
            let nx = 0;
            let nz = 0;
            if (penX < penZ) {
              nx = Math.sign(dx || 1);
              this.playerX += nx * penX;
            } else {
              nz = Math.sign(dz || 1);
              this.playerZ += nz * penZ;
            }
            collided = true;
            if (pass === 0) this.applySlidingCollisionImpulse(nx, nz, assist);
          }
        }
      }

      // 2. Building Footprints (real OSM buildings + comic road-aligned infill buildings)
      const nearBldgs = getBuildingsNear(this.playerX, this.playerZ);
      for (let i = 0; i < nearBldgs.length; i++) {
        const b = nearBldgs[i];
        const dx = this.playerX - b.x;
        const dz = this.playerZ - b.z;
        const maxR = Math.hypot(b.w, b.d) * 0.5 + carRadius;
        if (dx * dx + dz * dz > maxR * maxR) continue;

        // Transform player into building's local oriented frame
        const cosR = Math.cos(b.rot);
        const sinR = Math.sin(b.rot);
        const lx = dx * cosR + dz * sinR;
        const lz = -dx * sinR + dz * cosR;
        const hw = b.w * 0.5 + carRadius;
        const hd = b.d * 0.5 + carRadius;

        if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
          const penX = hw - Math.abs(lx);
          const penZ = hd - Math.abs(lz);
          let pushLx = 0;
          let pushLz = 0;
          if (penX < penZ) pushLx = Math.sign(lx || 1) * penX;
          else pushLz = Math.sign(lz || 1) * penZ;

          const worldPushX = pushLx * cosR - pushLz * sinR;
          const worldPushZ = pushLx * sinR + pushLz * cosR;
          this.playerX += worldPushX;
          this.playerZ += worldPushZ;

          const pushLen = Math.hypot(worldPushX, worldPushZ) || 1;
          collided = true;
          if (pass === 0) this.applySlidingCollisionImpulse(worldPushX / pushLen, worldPushZ / pushLen, assist);
        }
      }

      if (!collided) break;
    }
  }

  private applyVehicleDamage(amount: number, notifyWarning = true): void {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    const prev = getVehicleDamage(boss, veh.id);
    const next = clampVehicleDamage(prev + amount);
    boss.vehicleDamage[veh.id] = next;
    if (notifyWarning && prev < 70 && next >= 70 && next < 100) {
      this.callbacks.onToast('⚠️ Araç hasarı %70’i geçti! OSTİM Oto Sanayi veya Servis noktasında tamir ettir.', 'red');
    }
    if (next >= 100 && !this.breakdownPromptOpen) {
      this.breakdownPromptOpen = true;
      this.playerSpeed = 0;
      this.clearInputs();
      this.paused = true;
      saveProfile(this.profile);
      this.callbacks.onProfileChanged(this.profile);
      this.callbacks.onToast('🔧 Araç hasarı %100! Motor güvenliği için durduruldu — yol yardım çağrılıyor.', 'red');
      this.callbacks.onVehicleBreakdown?.(veh, next);
    }
  }

  repairActiveVehicle(mode: 'partial' | 'full' | 'emergency', _discountPct = 0) {
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    const curDmg = getVehicleDamage(boss, veh.id);
    if (mode === 'emergency') {
      if (this.driveInService || curDmg < 100) {
        return this.rejectService({ newDamage: curDmg }, 'Acil yol yardımı yalnızca araç arızalandığında kullanılabilir.');
      }
      const target = Math.min(curDmg, EMERGENCY_RECOVERY_DAMAGE_TARGET);
      boss.vehicleDamage[veh.id] = target;
      this.breakdownPromptOpen = false;
      this.paused = false;
      this.persistShiftSnapshot();
      this.callbacks.onProfileChanged(this.profile);
      this.pushHudSnapshot();
      const message = 'Acil yol yardımı tamamlandı.';
      this.callbacks.onToast(message, 'gold');
      return { ok: true, cost: 0, newDamage: target, message };
    }
    const lot = this.getParkedService('repair');
    if (lot?.kind !== 'repair') return this.rejectService({ newDamage: curDmg }, 'Onarım için servis garajına girip dur.');
    const quote = computeRepairCost(veh, curDmg, mode, lot.station.discountPct);
    if (!quote.cost) return { ok: true, cost: 0, newDamage: curDmg, message: 'Araç hasarsız.' };
    if (this.profile.money < quote.cost) return this.rejectService({ newDamage: curDmg }, 'Onarım için bakiye yetersiz.');
    this.startDriveInService(lot, 'Tamirhane', 4, quote.cost, 'maintenance', () => {
      boss.vehicleDamage[veh.id] = quote.targetDamage;
      this.breakdownPromptOpen = false;
    });
    return { ok: true, cost: quote.cost, newDamage: curDmg, message: 'Onarım başladı.' };
  }

  /**
   * Deduplicated collision event recorder (1.5s cooldown prevents a single wall/traffic contact
   * from incrementing shift, vehicle, or lifetime accident counters multiple times).
   */
  recordCollisionAccident(impactSpeed: number): boolean {
    if (this.elapsedSec - this.lastAccidentCountSec < 1.5) return false;
    this.lastAccidentCountSec = this.elapsedSec;
    const veh = this.getActiveVehicle();
    const boss = this.getBossState();
    this.shiftAccidents += 1;
    boss.lifetimeAccidents = (boss.lifetimeAccidents ?? 0) + 1;
    boss.vehicleAccidents[veh.id] = getVehicleAccidents(boss, veh.id) + 1;
    const impactDmg = Math.max(4, Math.min(11, Math.round(Math.abs(impactSpeed) * 0.45 + 3.5)));
    this.applyVehicleDamage(impactDmg, true);
    saveProfile(this.profile);
    this.callbacks.onProfileChanged(this.profile);
    return true;
  }

  getShiftAccidents(): number {
    return this.shiftAccidents;
  }

  private onMinorCrash(): void {
    // Count each collision event strictly once using a 1.5s deduplication cooldown!
    const counted = this.recordCollisionAccident(this.playerSpeed);
    if (!counted) return;
    const repairCost = this.career === 'taxi' ? 6 : 4;
    this.recordExpense('maintenance', repairCost, 'Hasar', '#ff8b7b');
    if (this.activeRide && this.activeRide.phase === 'carrying') {
      this.activeRide.crashCount = (this.activeRide.crashCount ?? 0) + 1;
      const askedSmooth = Boolean(this.activeRide.cabinState?.smoothDriveRequested);
      this.activeRide.satisfaction = Math.max(15, this.activeRide.satisfaction - (askedSmooth ? 12 : 7));
      if (!this.activeRide.cabinState?.quietRide || askedSmooth) {
        const quips = askedSmooth
          ? [
              'Kaptan rahat sürelim demiştik, bayağı sarsıldık!',
              'Aman abi sakin sürüş istemiştim, dikkat edelim lütfen!',
            ]
          : [
              'Yavaş kaptan, böbrek taşları düştü!',
              'Aman abi, tampon gitti!',
              'Kemer sıkı da yine de dikkat et kaptan!',
            ];
        this.callbacks.onToast(`${this.activeRide.archetype.name}: "${quips[Math.floor(Math.random() * quips.length)]}"`, 'red');
      }
    }
  }

  private checkRadarTraps(): void {
    if (this.radarCooldown > 0) return;
    const speedKmh = Math.abs(this.playerSpeed) * 2.55;
    for (const r of RADAR_ZONES) {
      if (Math.hypot(this.playerX - r.x, this.playerZ - r.z) < 8.5 && speedKmh > r.speedLimitKmh) {
        this.radarCooldown = 6.5;
        const fine = 55;
        sound.playRadarBeep();
        this.recordExpense('fines', fine, 'RADAR', '#ff5959');
        this.callbacks.onToast(`RADAR! ${r.roadName} hız sınırı aşıldı (-₺${fine})`, 'red');
        break;
      }
    }
  }

  private pickNearbyOsmEdge(minDist: number, maxDist: number): number {
    // Sample nearby edges fast by probing random edges or stepping from player's road node
    const startNode = getNearestRoadNode(this.playerX, this.playerZ);
    const nearby: number[] = [];
    for (let attempt = 0; attempt < 36; attempt++) {
      // Short random walk of 3..14 hops from player's road node -> guaranteed connected & nearby!
      let cur = startNode;
      let lastEdge = -1;
      const hops = 3 + Math.floor(Math.random() * 12);
      for (let h = 0; h < hops; h++) {
        const adj = OSM_ADJ[cur];
        if (!adj || adj.length === 0) break;
        const pick = adj[Math.floor(Math.random() * adj.length)];
        lastEdge = pick.edgeId;
        cur = pick.to;
      }
      if (lastEdge >= 0) {
        const e = OSM_EDGES[lastEdge];
        const d = Math.hypot(e.mx - this.playerX, e.mz - this.playerZ);
        if (d >= minDist && d <= maxDist && e.length >= 10) {
          nearby.push(lastEdge);
          if (nearby.length >= 6) break;
        }
      }
    }
    if (nearby.length > 0) return nearby[Math.floor(Math.random() * nearby.length)];
    return Math.floor(Math.random() * OSM_EDGES.length);
  }

  private initPedestrians(): void {
    // Ambient walking pedestrians removed — keep only waiting customers at safe sidewalk pickup spots
    this.pedestrians = [];
  }

  private recenterPedestriansAroundPlayer(): void {
    this.pedestrians = [];
  }

  private updatePedestrians(_dt: number): void {
    if (this.pedestrians.length > 0) this.pedestrians = [];
  }

  private placeTrafficCarOnEdge(car: TrafficCarEntity, edgeId: number, forward: boolean): boolean {
    let chosenEdge = edgeId;
    let chosenForward = forward;
    let chosenT = 0.15 + Math.random() * 0.7;

    // Try candidate spots so newly spawned/recycled NPC cars NEVER overlap each other or the player!
    for (let attempt = 0; attempt < 16; attempt++) {
      const e = OSM_EDGES[chosenEdge];
      if (e) {
        const u = chosenForward ? e.u : e.v;
        const v = chosenForward ? e.v : e.u;
        const na = OSM_NODES[u];
        const nb = OSM_NODES[v];
        if (na && nb) {
          const ang = Math.atan2(nb.x - na.x, nb.z - na.z);
          const laneOff = Math.min(3.55, Math.max(1.85, e.width * 0.25));
          const tx = na.x + (nb.x - na.x) * chosenT - Math.cos(ang) * laneOff;
          const tz = na.z + (nb.z - na.z) * chosenT + Math.sin(ang) * laneOff;
          const farFromPlayer = Math.hypot(tx - this.playerX, tz - this.playerZ) > 38;
          if (farFromPlayer && this.isTrafficPositionClear(tx, tz, car.id, attempt < 8 ? 20 : 8)) {
            break;
          }
        }
      }
      if (attempt === 15) return false;
      chosenEdge = this.pickNearbyOsmEdge(52, 255);
      chosenForward = Math.random() > 0.5;
      chosenT = 0.14 + Math.random() * 0.72;
    }

    const e = OSM_EDGES[chosenEdge];
    car.edgeId = chosenEdge;
    car.fromNode = chosenForward ? e.u : e.v;
    car.toNode = chosenForward ? e.v : e.u;
    car.t = chosenT;
    const na = OSM_NODES[car.fromNode];
    const nb = OSM_NODES[car.toNode];
    const ang = Math.atan2(nb.x - na.x, nb.z - na.z);
    // Drive neatly in widened right-hand Turkish traffic lane (comfortable room for passing!)
    const laneOff = Math.min(3.55, Math.max(1.85, e.width * 0.25));
    const rx = -Math.cos(ang) * laneOff;
    const rz = Math.sin(ang) * laneOff;
    car.x = na.x + (nb.x - na.x) * car.t + rx;
    car.z = na.z + (nb.z - na.z) * car.t + rz;
    car.angle = ang;
    car.maxSpeed = (e.clsCode >= 4 ? 21 : e.clsCode >= 2 ? 15.5 : 11.5) + Math.random() * 3.5;
    car.speed = car.maxSpeed * 0.65;
    car.yieldTimer = 0;
    car.yieldOffset = 0;
    car.targetYieldOffset = 0;
    car.yieldBoost = 1;
    car.stuckTimer = 0;
    car.blockedSeconds = 0;
    car.heldBySignal = false;
    car.laneOffset = undefined;
    return true;
  }

  private syncTrafficPool(desiredCount: number): void {
    let policeCount = this.trafficCars.filter((c) => c.isPolice).length;
    let familiarCount = this.trafficCars.filter((c) => Boolean(c.familiarDriverId)).length;
    const desiredPolice = desiredCount >= 20 ? 3 : 2;
    const roster = this.career === 'tag' ? FAMILIAR_TAG_DRIVERS : FAMILIAR_DRIVERS;
    const npcBodyCycle: Array<'sedan' | 'hatchback' | 'suv' | 'minibus' | 'van'> = [
      'sedan', 'hatchback', 'suv', 'sedan', 'minibus', 'van', 'suv', 'hatchback',
    ];
    while (this.trafficCars.length < desiredCount) {
      const isPolice = policeCount < desiredPolice;
      if (isPolice) policeCount++;
      const makeFamiliar = !isPolice && familiarCount < roster.length;
      let famDef: FamiliarDriverDef | undefined;
      if (makeFamiliar) {
        famDef = roster[familiarCount++];
      }
      const isTaxi = (Boolean(famDef) && this.career === 'taxi') || (!isPolice && !famDef && Math.random() < 0.14);
      const bodyStyle: 'sedan' | 'hatchback' | 'suv' | 'minibus' | 'van' =
        isPolice || famDef || isTaxi
          ? 'sedan'
          : npcBodyCycle[this.nextEntityId % npcBodyCycle.length];
      const carColor = isPolice
        ? '#f5f8fc'
        : famDef
        ? famDef.carColor
        : isTaxi
        ? '#f4c01e'
        : bodyStyle === 'minibus'
        ? '#f8fafc'
        : bodyStyle === 'van'
        ? '#e2e8f0'
        : TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
      const car: TrafficCarEntity = {
        id: this.nextEntityId++,
        edgeId: 0,
        fromNode: 0,
        toNode: 1,
        t: 0.5,
        x: this.playerX,
        z: this.playerZ,
        angle: 0,
        speed: 10,
        maxSpeed: bodyStyle === 'minibus' || bodyStyle === 'van' ? 12.6 : isPolice ? 16.0 : famDef ? 14.5 : 15,
        color: carColor,
        isTaxi,
        isPolice,
        bodyStyle,
        familiarDriverId: famDef?.id,
        familiarLabel: famDef ? famDef.name.toLocaleUpperCase('tr-TR') : undefined,
        lastGreetedSec: -99,
        yieldTimer: 0,
        yieldOffset: 0,
        targetYieldOffset: 0,
        yieldBoost: 1,
        stuckTimer: 0,
      };
      const eid = this.pickNearbyOsmEdge(48, 265);
      if (!this.placeTrafficCarOnEdge(car, eid, Math.random() > 0.5)) break;
      this.trafficCars.push(car);
    }
    if (this.trafficCars.length > desiredCount) {
      this.trafficCars.length = desiredCount;
    }
  }

  private updateTraffic(dt: number): void {
    const weatherSpdMult = getWeatherCityEffect(this.weather).trafficSpeedMult;
    for (const car of this.trafficCars) {
      // Recycle distant cars smoothly outside visible range so Ankara stays lively without popping!
      const pDist = Math.hypot(this.playerX - car.x, this.playerZ - car.z);
      if (
        car.familiarDriverId &&
        pDist < 26 &&
        !this.dialogueActive &&
        this.elapsedSec - (car.lastGreetedSec ?? -99) > 38
      ) {
        const roster = this.career === 'tag' ? FAMILIAR_TAG_DRIVERS : FAMILIAR_DRIVERS;
        const fam = roster.find((f) => f.id === car.familiarDriverId);
        if (fam) {
          car.lastGreetedSec = this.elapsedSec;
          sound.playHorn(false);
          const greet = fam.hornGreetings[Math.floor(Math.random() * fam.hornGreetings.length)];
          this.emitFloat(`${fam.name}: BİP BİP!`, car.x, car.z, this.career === 'tag' ? '#3bf279' : '#ffdf4d');
          this.callbacks.onToast(greet, this.career === 'tag' ? 'green' : 'gold');
        }
      }
      if (pDist > 315) {
        const eid = this.pickNearbyOsmEdge(115, 255);
        this.placeTrafficCarOnEdge(car, eid, Math.random() > 0.5);
        continue;
      }

      // Smooth courtesy yield decay & gradual lateral curb transition
      if (car.yieldTimer > 0) {
        car.yieldTimer = Math.max(0, car.yieldTimer - dt);
        if (car.yieldTimer <= 0) {
          car.targetYieldOffset = 0;
          car.yieldBoost = 1.0;
        }
      }
      const nextYieldOffset =
        car.yieldOffset + (car.targetYieldOffset - car.yieldOffset) * (1 - Math.exp(-3.4 * dt));

      const fwdX = Math.sin(car.angle);
      const fwdZ = Math.cos(car.angle);
      let redLightStop = false;
      let minAheadGap = 999;
      let leaderSpeed = 0;
      let leaderHeld = false;

      // 1. Signals: brake smoothly to the painted stop line; a vehicle already past the line clears the junction.
      const targetNode = OSM_NODES[car.toNode];
      const distToNode = targetNode ? Math.hypot(targetNode.x - car.x, targetNode.z - car.z) : 999;
      const stopMin = getNodeHubRadius(car.toNode) + 1.4;
      const stopMax = stopMin + Math.max(7.4, car.speed * .48);
      const signal = getSignalAt(car.toNode);
      let gapToLine = Infinity;
      if (signal) {
        const edge = OSM_EDGES[car.edgeId];
        const halfLength = car.bodyStyle === 'minibus' || car.bodyStyle === 'van' ? 2.9 : 2.5;
        gapToLine = (1 - car.t) * edge.length - getStopLineDistance(edge, car.toNode) - halfLength;
        const color = gapToLine > -0.9 && gapToLine < 34
          ? getPhaseColor(signal, getApproachPhase(car.toNode, car.edgeId), this.elapsedSec) : 'green';
        // On yellow, stop only when there is comfortable room; otherwise drive through.
        redLightStop = color === 'red' || (color === 'yellow' && gapToLine > car.speed * 0.55);
      }

      // 2. Generous following spacing + anti-congestion intersection merge priority
      {
        for (let i = 0; i < this.trafficCars.length; i++) {
          const other = this.trafficCars[i];
          if (other.id === car.id) continue;
          const odx = other.x - car.x;
          const odz = other.z - car.z;
          const distanceSquared = odx * odx + odz * odz;
          if (distanceSquared > 26 ** 2) continue;

          const forwardDot = odx * fwdX + odz * fwdZ;
          const sideDot = Math.abs(odx * fwdZ - odz * fwdX);

          // Same-lane car ahead: wider, calmer following buffer so vehicles never bunch!
          if (forwardDot > 0.4 && sideDot < 3.2 && Math.cos(other.angle - car.angle) > 0.55) {
            if (forwardDot < minAheadGap) {
              minAheadGap = forwardDot;
              leaderSpeed = other.speed;
              leaderHeld = Boolean(other.heldBySignal);
            }
          } else if (
            // Converging car at an intersection: let the car already inside the junction clear first!
            forwardDot > 1.2 &&
            sideDot < 5.0 &&
            distanceSquared < 12.5 ** 2 &&
            distToNode > stopMin &&
            car.stuckTimer < 2.4 &&
            other.speed > 1.5
          ) {
            if (forwardDot < minAheadGap) { minAheadGap = forwardDot; leaderSpeed = 0; }
          }
        }
      }

      const truck: AssistTruck | undefined = this.assist?.drive.truck;
      if (truck) {
        const ahead = (truck.x - car.x) * fwdX + (truck.z - car.z) * fwdZ;
        const aside = Math.abs((truck.x - car.x) * fwdZ - (truck.z - car.z) * fwdX);
        if (ahead > 0.4 && ahead < 20 && aside < 2.6 && ahead < minAheadGap) { minAheadGap = ahead; leaderSpeed = truck.speed; }
      }

      // 3. Yield cleanly when player is directly ahead in the same lane
      let blockedByPlayer = false;
      if (pDist < 14.0) {
        const pdx = this.playerX - car.x;
        const pdz = this.playerZ - car.z;
        const pFwd = pdx * fwdX + pdz * fwdZ;
        const pSide = Math.abs(pdx * fwdZ - pdz * fwdX);
        if (pFwd > 1.2 && pSide < 3.25) {
          blockedByPlayer = true;
          if (pFwd < minAheadGap) { minAheadGap = pFwd; leaderSpeed = 0; }
        }
      }

      // Soft, forgiving player-vs-NPC bump response (no violent spinouts on mild grazes!)
      if (pDist < 3.25) {
        const pushX = this.playerX - car.x || 0.1;
        const pushZ = this.playerZ - car.z || 0.1;
        const norm = Math.hypot(pushX, pushZ) || 1;
        const overlap = 3.3 - pDist;
        this.playerX += (pushX / norm) * overlap;
        this.playerZ += (pushZ / norm) * overlap;
        car.speed *= 0.6;
        if (this.bumpCooldown <= 0 && Math.abs(this.playerSpeed) > 13.5) {
          this.bumpCooldown = 1.25;
          this.playerSpeed *= 0.65;
          sound.playBump();
          this.onMinorCrash();
        } else {
          this.playerSpeed *= 0.88;
        }
      }

      // 4. Natural progressive target speed with weather caution (snow/fog) & generous spacing
      let targetSpd = car.maxSpeed * car.yieldBoost * weatherSpdMult;
      if (targetNode && OSM_ADJ[car.toNode]?.length >= 3 && distToNode < stopMax) {
        targetSpd = Math.min(targetSpd, 9 + Math.max(0, distToNode - stopMin));
      }
      if (redLightStop) {
        targetSpd = Math.min(targetSpd, gapToLine < 0.25 ? 0 : 0.6 + gapToLine * 1.15);
      }
      if (minAheadGap < 24.5) {
        // Follow moving traffic without treating every leader as a stationary obstacle.
        const gap = minAheadGap - 6.5;
        targetSpd = Math.min(targetSpd, Math.max(0, gap * 2), Math.max(0, leaderSpeed + gap - car.speed * .65));
      }

      // Fast deadlock & intersection-clear guard: never allow cars to stagnate or block intersections!
      const waitingToTalk = Boolean(car.familiarDriverId) && pDist < 20 && Math.abs(this.playerSpeed) <= 1.2;
      if (waitingToTalk) targetSpd = 0;
      car.heldBySignal = redLightStop || (leaderHeld && minAheadGap < 14);
      if (!waitingToTalk && !car.heldBySignal && !blockedByPlayer && car.speed < 1.1 && targetSpd < 1.4) {
        car.stuckTimer += dt;
        if (car.stuckTimer > 4.2) {
          const eid = this.pickNearbyOsmEdge(115, 240);
          this.placeTrafficCarOnEdge(car, eid, Math.random() > 0.5);
          car.stuckTimer = 0;
          continue;
        }
        if (car.stuckTimer > 2.2 && minAheadGap > 7) {
          targetSpd = Math.max(targetSpd, 7.0);
        }
      } else {
        car.stuckTimer = Math.max(0, car.stuckTimer - dt * 2);
      }

      const accelResponse = targetSpd < car.speed ? 6.2 : 2.7;
      car.speed += (targetSpd - car.speed) * (1 - Math.exp(-accelResponse * dt));
      if (dt > 0 && minAheadGap < 9) car.speed = Math.min(car.speed, Math.max(0, minAheadGap - 5.4) / dt);
      // Never roll over the line on red, whatever the frame time.
      if (redLightStop && dt > 0) car.speed = Math.min(car.speed, Math.max(0, gapToLine) / dt);

      const e = OSM_EDGES[car.edgeId];
      const na = OSM_NODES[car.fromNode];
      const nb = OSM_NODES[car.toNode];
      const oldT = car.t, oldFrom = car.fromNode, oldTo = car.toNode, oldAngle = car.angle;
      const oldSpeedLimit = car.maxSpeed, oldEdge = car.edgeId, oldX = car.x, oldZ = car.z;
      const segLen = Math.max(1, e.length);
      car.t += (car.speed * dt) / segLen;

      if (car.t >= 1) {
        // Choose next connected OSM road edge preferring clear, smooth forward continuation!
        const adj = OSM_ADJ[car.toNode];
        if (!adj || adj.length === 0) {
          this.placeTrafficCarOnEdge(car, this.pickNearbyOsmEdge(110, 240), true);
          continue;
        }
        let bestChoice = adj[0];
        let bestScore = -999;
        for (let k = 0; k < adj.length; k++) {
          const cand = adj[k];
          if (cand.to === car.fromNode && adj.length > 1) continue; // avoid U-turns
          const cn = OSM_NODES[cand.to];
          const cAng = Math.atan2(cn.x - nb.x, cn.z - nb.z);
          const align = Math.cos(cAng - car.angle);
          const clsBonus = OSM_EDGES[cand.edgeId].clsCode * 0.14;
          // Strongly prefer open branches with fewer vehicles to prevent intersection congestion!
          let branchCrowding = 0;
          for (let rwIdx = 0; rwIdx < this.activeRoadworks.length; rwIdx++) {
            if (this.activeRoadworks[rwIdx].edgeId === cand.edgeId) {
              branchCrowding += 9.5;
            }
          }
          for (let j = 0; j < this.trafficCars.length; j++) {
            const o = this.trafficCars[j];
            if (o.id !== car.id && (o.edgeId === cand.edgeId || o.toNode === cand.to)) {
              branchCrowding += 1.45;
            }
          }
          const score = align + clsBonus - branchCrowding + (Math.random() - 0.5) * 0.55;
          if (score > bestScore) {
            bestScore = score;
            bestChoice = cand;
          }
        }
        car.fromNode = car.toNode;
        car.toNode = bestChoice.to;
        car.edgeId = bestChoice.edgeId;
        car.t = Math.min(.95, (car.t - 1) * segLen / Math.max(1, OSM_EDGES[car.edgeId].length));
        car.stuckTimer = 0;
        const nextEdge = OSM_EDGES[car.edgeId];
        car.maxSpeed = (nextEdge.clsCode >= 4 ? 21 : nextEdge.clsCode >= 2 ? 15.5 : 11.5) + Math.random() * 3.5;
      }

      const curA = OSM_NODES[car.fromNode];
      const curB = OSM_NODES[car.toNode];
      const curEdge = OSM_EDGES[car.edgeId];
      const desiredAngle = Math.atan2(curB.x - curA.x, curB.z - curA.z);
      let adiff = desiredAngle - car.angle;
      while (adiff > Math.PI) adiff -= Math.PI * 2;
      while (adiff < -Math.PI) adiff += Math.PI * 2;
      car.angle += adiff * (1 - Math.exp(-8.5 * dt));

      // Ease into the next road's lane instead of hopping sideways where the road width changes.
      const laneTarget = Math.min(3.55, Math.max(1.85, curEdge.width * 0.25));
      const baseLaneOff = (car.laneOffset ?? laneTarget) + (laneTarget - (car.laneOffset ?? laneTarget)) * (1 - Math.exp(-2.6 * dt));
      car.laneOffset = baseLaneOff;
      const maxRoadOff = Math.max(2.1, curEdge.width * 0.5 - 1.45);
      const totalLaneOff = Math.min(maxRoadOff, baseLaneOff + nextYieldOffset);
      // Rotate the lane offset with the vehicle through turns instead of jumping across lanes.
      const rx = -Math.cos(car.angle) * totalLaneOff;
      const rz = Math.sin(car.angle) * totalLaneOff;
      const nextX = curA.x + (curB.x - curA.x) * car.t + rx;
      const nextZ = curA.z + (curB.z - curA.z) * car.t + rz;

      // t lies on this segment and maxRoadOff is inside its road capsule even while turning.
      // Only lateral yielding needs an additional occupancy check.
      if (nextYieldOffset > 0.05 && !this.isTrafficPositionClear(nextX, nextZ, car.id, 4.4)) {
        car.targetYieldOffset = 0;
        car.yieldOffset *= 0.85;
        const safeOff = Math.min(maxRoadOff, baseLaneOff + car.yieldOffset);
        const safeRx = -Math.cos(desiredAngle) * safeOff;
        const safeRz = Math.sin(desiredAngle) * safeOff;
        car.x = curA.x + (curB.x - curA.x) * car.t + safeRx;
        car.z = curA.z + (curB.z - curA.z) * car.t + safeRz;
      } else {
        car.yieldOffset = nextYieldOffset;
        car.x = nextX;
        car.z = nextZ;
      }
      // A crossing vehicle can enter our path after the forward cone check.
      // Reject only moves that close the gap so already crowded vehicles can separate.
      let blocked = false;
      for (let j = 0; j < this.trafficCars.length; j++) {
        const other = this.trafficCars[j];
        if (other === car || Math.abs(other.x - car.x) >= 3.4) continue;
        const gap2 = (other.x - car.x) ** 2 + (other.z - car.z) ** 2;
        if (gap2 >= 3.4 ** 2 || gap2 >= (oldX - other.x) ** 2 + (oldZ - other.z) ** 2) continue;
        blocked = true;
        break;
      }
      if (blocked) {
        car.x = oldX; car.z = oldZ; car.angle = oldAngle;
        car.t = oldT; car.edgeId = oldEdge; car.fromNode = oldFrom; car.toNode = oldTo;
        car.maxSpeed = oldSpeedLimit;
        car.speed = 0;
        car.blockedSeconds = (car.blockedSeconds ?? 0) + dt;
        if (car.blockedSeconds > 4 && pDist > 38) {
          this.placeTrafficCarOnEdge(car, this.pickNearbyOsmEdge(110, 240), Math.random() > .5);
        }
      } else car.blockedSeconds = 0;
    }
  }

  private getBusyArchetypeIds(): Set<string> {
    const busy = new Set<string>(this.lastArchetypeIds);
    if (this.activeRide) busy.add(this.activeRide.archetype.id);
    for (let i = 0; i < this.waitingPassengers.length; i++) {
      busy.add(this.waitingPassengers[i].archetype.id);
    }
    for (let i = 0; i < this.tagOffers.length; i++) {
      busy.add(this.tagOffers[i].archetype.id);
    }
    return busy;
  }

  private rememberSpawnedArchetype(id: string): void {
    const idx = this.lastArchetypeIds.indexOf(id);
    if (idx !== -1) this.lastArchetypeIds.splice(idx, 1);
    this.lastArchetypeIds.push(id);
    if (this.lastArchetypeIds.length > 28) this.lastArchetypeIds.shift();
  }

  private pickDistinctArchetype(): PassengerArchetype {
    const busy = this.getBusyArchetypeIds();
    const candidates = PASSENGER_ARCHETYPES.filter((a) => !busy.has(a.id));
    const fallback =
      candidates.length > 0
        ? candidates
        : PASSENGER_ARCHETYPES.filter((a) => !this.lastArchetypeIds.slice(-14).includes(a.id));
    const pool = fallback.length > 0 ? fallback : PASSENGER_ARCHETYPES;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.rememberSpawnedArchetype(chosen.id);
    return chosen;
  }

  private createPassengerAtAnchor(
    anchor: SidewalkAnchor,
    fromStand = false,
    forcedMission?: MissionKind,
    forcedStory?: ReturnType<typeof getNextPendingStoryChapter>
  ): WaitingPassenger {
    let storyPick = forcedStory ?? null;
    if (!storyPick && !forcedMission) {
      const hasWaitingStory = this.waitingPassengers.some((w) => Boolean(w.storyId));
      const hasActiveStory = Boolean(this.activeRide?.storyId);
      if (!hasWaitingStory && !hasActiveStory && Math.random() < 0.22) {
        storyPick = getNextPendingStoryChapter(this.profile.storyProgress, false);
      }
    }

    const activeVeh = this.getActiveVehicle();
    const vehRank = getVehicleClassRank(activeVeh);
    const activeEventMission = this.missionKindFromActiveEvent();
    const airportChance = 0.14 + (vehRank >= 3 ? 0.08 : vehRank >= 2 ? 0.04 : 0);
    const hotelChance = 0.22 + (vehRank >= 3 ? 0.08 : vehRank >= 2 ? 0.04 : 0);
    const missionKind: MissionKind =
      storyPick?.chapter.missionKind ??
      forcedMission ??
      (activeEventMission && Math.random() < 0.45
        ? activeEventMission
        : Math.random() < airportChance
        ? 'airport'
        : Math.random() < hotelChance
        ? 'hotel'
        : 'standard');

    // Match specialized authentic Ankara passengers to live city events & distinct district character!
    const arabTourist = PASSENGER_ARCHETYPES.find((a) => a.id === 'arab_tourist_tarik');
    const agFan = PASSENGER_ARCHETYPES.find((a) => a.id === 'ag_taraftar_serkan');
    const gbFan = PASSENGER_ARCHETYPES.find((a) => a.id === 'gb_taraftar_deniz');
    const eventGuest = PASSENGER_ARCHETYPES.find((a) => a.id === 'etkinlik_selin');
    const ostimUsta = PASSENGER_ARCHETYPES.find((a) => a.id === 'ostim_usta_ismail');
    const pickupZone = getDistrictVisualZone(anchor.x, anchor.z);

    const busyIds = this.getBusyArchetypeIds();
    const pickByPersonalities = (types: PassengerArchetype['personality'][]): PassengerArchetype => {
      const fresh = PASSENGER_ARCHETYPES.filter((a) => types.includes(a.personality) && !busyIds.has(a.id));
      const secondary =
        fresh.length > 0
          ? fresh
          : PASSENGER_ARCHETYPES.filter((a) => types.includes(a.personality) && !this.lastArchetypeIds.slice(-12).includes(a.id));
      const src = secondary.length > 0 ? secondary : PASSENGER_ARCHETYPES.filter((a) => types.includes(a.personality));
      if (src.length === 0) return this.pickDistinctArchetype();
      const chosen = src[Math.floor(Math.random() * src.length)];
      this.rememberSpawnedArchetype(chosen.id);
      return chosen;
    };

    const pickByDistrictOrPersonalities = (
      distId: DistrictId,
      types: PassengerArchetype['personality'][]
    ): PassengerArchetype => {
      const distMatches = PASSENGER_ARCHETYPES.filter(
        (a) => a.preferredPickups.includes(distId) && !busyIds.has(a.id)
      );
      if (distMatches.length > 0 && Math.random() < 0.65) {
        const chosen = distMatches[Math.floor(Math.random() * distMatches.length)];
        this.rememberSpawnedArchetype(chosen.id);
        return chosen;
      }
      return pickByPersonalities(types);
    };

    const regulars = this.career === 'taxi' && missionKind === 'standard' && Math.random() < (fromStand ? .65 : .25)
      ? PASSENGER_ARCHETYPES.filter(a => {
          const m = this.profile.conversationMemory[a.id];
          return m?.lastMood === 'happy' && !busyIds.has(a.id) &&
            (fromStand || m.lastDistrict === anchor.district || a.preferredPickups.includes(anchor.district));
        }) : [];
    let arch: PassengerArchetype;
    if (!storyPick && regulars.length) {
      arch = regulars[Math.floor(Math.random() * regulars.length)];
      this.rememberSpawnedArchetype(arch.id);
    } else if (storyPick) {
      arch = storyPick.story.archetype;
    } else if (missionKind === 'matchday' && (agFan || gbFan) && Math.random() < 0.65) {
      const team = this.activeEvent?.teamTag;
      if (team === 'ankaragucu' && agFan && !busyIds.has(agFan.id)) arch = agFan;
      else if (team === 'genclerbirligi' && gbFan && !busyIds.has(gbFan.id)) arch = gbFan;
      else arch = pickByPersonalities(['football_fan', 'student', 'worker']);
      this.rememberSpawnedArchetype(arch.id);
    } else if ((missionKind === 'wedding' || missionKind === 'concert') && eventGuest && !busyIds.has(eventGuest.id) && Math.random() < 0.35) {
      arch = eventGuest;
      this.rememberSpawnedArchetype(arch.id);
    } else if (arabTourist && (missionKind === 'airport' || missionKind === 'hotel') && !busyIds.has(arabTourist.id) && Math.random() < 0.25) {
      arch = arabTourist;
      this.rememberSpawnedArchetype(arch.id);
    } else if (pickupZone === 'ostim' && ostimUsta && !busyIds.has(ostimUsta.id) && Math.random() < 0.28) {
      arch = ostimUsta;
      this.rememberSpawnedArchetype(arch.id);
    } else if (Math.random() < 0.56) {
      if (pickupZone === 'ostim') arch = pickByDistrictOrPersonalities(anchor.district, ['worker', 'business']);
      else if (pickupZone === 'ulus') arch = pickByDistrictOrPersonalities(anchor.district, ['retiree', 'auntie', 'tourist', 'artist']);
      else if (pickupZone === 'cankaya') arch = pickByDistrictOrPersonalities(anchor.district, ['vip', 'business', 'artist', 'student']);
      else if (pickupZone === 'dikmen') arch = pickByDistrictOrPersonalities(anchor.district, ['auntie', 'worker', 'student', 'retiree']);
      else if (pickupZone === 'esenboga') arch = pickByDistrictOrPersonalities(anchor.district, ['traveler', 'tourist', 'vip']);
      else arch = pickByDistrictOrPersonalities(anchor.district, ['civil_servant', 'business', 'student', 'auntie']);
    } else {
      arch = this.pickDistinctArchetype();
    }

    let dropoffDistrict: DistrictId;
    let dropAnchor: SidewalkAnchor;

    const airportAnchor = this.anchors.find((a) => a.landmarkId === 'lm_esenboga' || a.district === 'esenboga');
    const hotelDistricts: DistrictId[] = ['cankaya', 'tunali', 'kizilay', 'gaziosmanpasa'];
    const stadiumDistricts: DistrictId[] = ['eryaman', 'ulus'];
    const weddingDistricts: DistrictId[] = ['cankaya', 'tunali', 'kecioren', 'gaziosmanpasa'];
    const concertDistricts: DistrictId[] = ['sihhiye', 'ulus', 'kizilay', 'cankaya'];
    const holidayDistricts: DistrictId[] = ['asti', 'gar', 'kizilay', 'anitkabir', 'cankaya'];

    const pickAnchorInDistricts = (districts: DistrictId[]): SidewalkAnchor => {
      const pool = this.anchors.filter(
        (a) => districts.includes(a.district) && a.district !== anchor.district && Math.hypot(a.x - anchor.x, a.z - anchor.z) > 105
      );
      return pool[Math.floor(Math.random() * pool.length)] ?? this.anchors[0];
    };

    if (storyPick) {
      dropoffDistrict = storyPick.chapter.dropoffDistrict;
      if (dropoffDistrict === 'esenboga' && airportAnchor) {
        dropAnchor = airportAnchor;
      } else {
        const dropPool = this.anchors.filter(
          (a) => a.district === dropoffDistrict && Math.hypot(a.x - anchor.x, a.z - anchor.z) > 70
        );
        dropAnchor = dropPool[Math.floor(Math.random() * dropPool.length)] ?? this.anchors[0];
        dropoffDistrict = dropAnchor.district;
      }
    } else if (missionKind === 'airport' && airportAnchor && anchor.district !== 'esenboga') {
      dropAnchor = airportAnchor;
      dropoffDistrict = 'esenboga';
    } else if (missionKind === 'matchday') {
      dropAnchor = pickAnchorInDistricts(stadiumDistricts);
      dropoffDistrict = dropAnchor.district;
    } else if (missionKind === 'wedding') {
      dropAnchor = pickAnchorInDistricts(weddingDistricts);
      dropoffDistrict = dropAnchor.district;
    } else if (missionKind === 'concert') {
      dropAnchor = pickAnchorInDistricts(concertDistricts);
      dropoffDistrict = dropAnchor.district;
    } else if (missionKind === 'holiday') {
      dropAnchor = pickAnchorInDistricts(holidayDistricts);
      dropoffDistrict = dropAnchor.district;
    } else if (missionKind === 'hotel') {
      dropAnchor = pickAnchorInDistricts(hotelDistricts);
      dropoffDistrict = dropAnchor.district;
    } else {
      const useLandmarkDest = Math.random() < 0.34;
      const landmarkAnchors = this.anchors.filter(
        (a) => a.landmarkId && a.district !== anchor.district && Math.hypot(a.x - anchor.x, a.z - anchor.z) > 120
      );

      if (useLandmarkDest && landmarkAnchors.length > 0) {
        const nearLm = landmarkAnchors.filter((a) => Math.hypot(a.x - anchor.x, a.z - anchor.z) < 1650);
        const pool = nearLm.length > 0 && Math.random() < 0.8 ? nearLm : landmarkAnchors;
        dropAnchor = pool[Math.floor(Math.random() * pool.length)];
        dropoffDistrict = dropAnchor.district;
      } else {
        const timeAct = getTimeOfDayActivity(this.timeMinutes);
        const hotDrops = timeAct.hotDistricts.filter((d) => d !== anchor.district);
        const dropChoices = arch.preferredDropoffs.filter((d) => d !== anchor.district);
        const allOther = ANKARA_DISTRICTS.filter((d) => d.id !== anchor.district);
        if (hotDrops.length > 0 && Math.random() < 0.36) {
          dropoffDistrict = hotDrops[Math.floor(Math.random() * hotDrops.length)];
        } else if (dropChoices.length > 0 && Math.random() < 0.72) {
          dropoffDistrict = dropChoices[Math.floor(Math.random() * dropChoices.length)];
        } else {
          dropoffDistrict = allOther[Math.floor(Math.random() * allOther.length)].id;
        }

        const dropAnchors = this.anchors.filter((a) => a.district === dropoffDistrict);
        dropAnchor = dropAnchors[Math.floor(Math.random() * dropAnchors.length)] ?? this.anchors[0];
      }
    }

    const worldDist = Math.hypot(dropAnchor.x - anchor.x, dropAnchor.z - anchor.z);
    const distanceKm = Math.max(0.8, worldDistToKm(worldDist));
    const distDef = getDistrictById(dropoffDistrict);
    const eventMult = this.activeEvent ? this.activeEvent.fareBoost : 1;
    const timeActFare = getTimeOfDayActivity(this.timeMinutes);
    const rushMult = Math.max(this.isRushHour() ? 1.12 : 1, timeActFare.fareMult);
    const weatherMult =
      this.weather === 'snow_heavy'
        ? 1.24
        : this.weather === 'rain' || this.weather === 'snow_light'
        ? 1.16
        : this.weather === 'fog'
        ? 1.1
        : 1;
    const touristMult = arch.isTourist || arch.isVip ? 1.3 : 1;
    const missionMult =
      missionKind === 'airport'
        ? 1.45
        : missionKind === 'matchday'
        ? 1.32
        : missionKind === 'wedding' || missionKind === 'concert' || missionKind === 'holiday' || missionKind === 'hotel'
        ? 1.25
        : 1;
    // Vehicle class & business tier gently boost fares for upgraded Luxury/VIP cars & established companies
    const activeVehForFare = this.getActiveVehicle();
    const vehClsMeta = VEHICLE_CLASS_META[activeVehForFare.vehicleClass ?? 'economy'];
    const bossForFare = this.getBossState();
    const bizTierForFare = getBusinessTiers(this.career)[Math.min(3, bossForFare.businessLevel)] ?? getBusinessTiers(this.career)[0];
    const progressionMult = Math.min(1.42, vehClsMeta.fareMultiplier * (1 + bizTierForFare.fareBonusPct / 100));
    // Rebalanced +25% passenger fares so Taxi & TAG careers are genuinely rewarding and profitable!
    const estimatedFare = Math.round(
      (52 + distanceKm * 43 * distDef.fareMultiplier) *
        eventMult *
        rushMult *
        weatherMult *
        touristMult *
        missionMult *
        progressionMult
    );

    const autoMissionLabel =
      missionKind === 'matchday'
        ? '⚽ Maç Günü Seferi'
        : missionKind === 'wedding'
        ? '💍 Düğün Transferi'
        : missionKind === 'concert'
        ? '🎵 Konser Transferi'
        : missionKind === 'holiday'
        ? '🇹🇷 Bayram & Tatil Seferi'
        : missionKind === 'airport'
        ? '✈️ Esenboğa Transferi'
        : undefined;

    return {
      uid: `wp_${this.nextEntityId++}`,
      archetype: arch,
      x: anchor.x,
      z: anchor.z,
      pickupDistrict: anchor.district,
      dropoffDistrict,
      dropoffX: dropAnchor.roadX,
      dropoffZ: dropAnchor.roadZ,
      distanceKm,
      estimatedFare,
      spawnTime: this.elapsedSec,
      wavePhase: Math.random() * Math.PI * 2,
      fromStand,
      missionKind,
      missionLabel: autoMissionLabel,
      eventContextId: this.activeEvent?.id,
      storyId: storyPick?.story.id,
      storyChapter: storyPick?.chapter.chapter,
    };
  }

  private spawnWaitingPassenger(nearPlayer: boolean): void {
    const closePool = this.anchors.filter((a) => {
      const d = Math.hypot(a.x - this.playerX, a.z - this.playerZ);
      return nearPlayer ? d > 20 && d < 98 : d > 38 && d < 320;
    });
    const pool = closePool.length > 0 ? closePool : this.anchors;
    for (let attempt = 0; attempt < 22; attempt++) {
      const anchor = pickPickup(pool, this.timeMinutes);
      if (!anchor || !this.isAnchorClearNow(anchor)) continue;
      const taken = this.waitingPassengers.some((w) => Math.hypot(w.x - anchor.x, w.z - anchor.z) < 22);
      if (!taken) {
        this.waitingPassengers.push(this.createPassengerAtAnchor(anchor, false));
        return;
      }
    }
  }

  private getDesiredTagOfferCount(): number {
    // Variable TAG demand based on Ankara rush hours, rain, and road events!
    if (
      this.isRushHour() ||
      this.weather === 'rain' ||
      this.weather === 'snow_heavy' ||
      this.weather === 'snow_light' ||
      this.activeEvent
    ) {
      return 5;
    }
    const hr = (this.timeMinutes % 1440) / 60;
    if (hr >= 11 && hr <= 15) return 3; // calmer midday lull
    return 4;
  }

  private getTagDemandLabel(): string {
    const count = this.getDesiredTagOfferCount();
    if (count >= 5) return 'Yoğun Talep';
    if (count <= 3) return 'Sakin Talep';
    return 'Normal Talep';
  }

  private populateTagOffers(targetCount: number): void {
    if (this.activeDemandZones.length === 0) {
      this.refreshTagDemandZones(true);
    }
    const activeVeh = this.getActiveVehicle();
    const playerCat: TagVehicleCategory = activeVeh.tagCategory ?? 'economy';
    const tier = this.getActiveTagDriverTier();
    const tierMult = 1 + tier.fareBonusPct / 100;

    // Collect happy returning TAG customers from TAG career's isolated conversationMemory!
    const recurringPool = PASSENGER_ARCHETYPES.filter((a) => {
      const m = this.profile.conversationMemory[a.id];
      return Boolean(m && m.ridesCount >= 1 && m.lastMood !== 'annoyed');
    });
    const vipPool = PASSENGER_ARCHETYPES.filter((a) => a.isVip || a.personality === 'business' || a.personality === 'vip');

    let added = 0;
    let lockedOfferAdded = this.tagOffers.some((o) => Boolean(o.requiresUpgradeLabel));
    while (this.tagOffers.length < targetCount && added < 5) {
      // Mix demand-zone pickups, nearby pickups, and longer VIP/high-paying Ankara trips!
      const useDemandZone = this.activeDemandZones.length > 0 && Math.random() < 0.46;
      const chosenZone = useDemandZone
        ? this.activeDemandZones[Math.floor(Math.random() * this.activeDemandZones.length)]
        : null;
      const wantNearby = this.tagOffers.length % 2 === 0;

      const candidates = this.anchors.filter((a) => {
        if (!this.isAnchorClearNow(a)) return false;
        if (chosenZone && a.district === chosenZone.district) return true;
        const d = Math.hypot(a.x - this.playerX, a.z - this.playerZ);
        return wantNearby ? d > 38 && d < 240 : d >= 220 && d < 620;
      });
      const zoneExact = chosenZone ? candidates.filter((a) => a.district === chosenZone.district) : [];
      const pickPool = zoneExact.length > 0 ? zoneExact : candidates;
      const anchor =
        pickPickup(pickPool, this.timeMinutes) ??
        this.anchors.find((a) => this.isAnchorClearNow(a)) ??
        this.anchors[0];
      if (!anchor) break;
      const wp = this.createPassengerAtAnchor(anchor, false);

      // Determine Economy / Comfort / Premium vehicle category for this TAG offer
      let offerCategory: TagVehicleCategory = 'economy';
      const catRoll = Math.random();
      if (playerCat === 'premium') {
        offerCategory = catRoll < 0.42 ? 'premium' : catRoll < 0.78 ? 'comfort' : 'economy';
      } else if (playerCat === 'comfort') {
        if (!lockedOfferAdded && catRoll < 0.18) {
          offerCategory = 'premium';
          lockedOfferAdded = true;
        } else {
          offerCategory = catRoll < 0.56 ? 'comfort' : 'economy';
        }
      } else {
        if (!lockedOfferAdded && this.tagOffers.length >= 2 && catRoll < 0.22) {
          offerCategory = 'comfort';
          lockedOfferAdded = true;
        } else {
          offerCategory = 'economy';
        }
      }

      const requiresUpgradeLabel = !canVehicleServeTagCategory(playerCat, offerCategory)
        ? `${TAG_CATEGORY_META[offerCategory].label} araç gerekir`
        : undefined;

      // Occasional VIP Transfer (priority for Silver/Gold/Diamond & Comfort/Premium)
      // Preserve live city-event missions (matchday, wedding, concert, holiday) & district-authentic passengers!
      const isEventMission = Boolean(
        wp.missionKind && (wp.missionKind === 'matchday' || wp.missionKind === 'wedding' || wp.missionKind === 'concert' || wp.missionKind === 'holiday')
      );
      const vipChance =
        offerCategory === 'premium' ? 0.65 : tier.id === 'diamond' || tier.id === 'gold' ? 0.34 : 0.18;
      const isVipTransfer = !wp.storyId && !isEventMission && Math.random() < vipChance;
      if (isVipTransfer && vipPool.length > 0) {
        wp.archetype = vipPool[Math.floor(Math.random() * vipPool.length)];
        if (Math.random() < 0.5) {
          const airportAnchor = this.anchors.find((a) => a.landmarkId === 'lm_esenboga' || a.district === 'esenboga');
          if (airportAnchor && wp.pickupDistrict !== 'esenboga') {
            wp.dropoffDistrict = 'esenboga';
            wp.dropoffX = airportAnchor.roadX;
            wp.dropoffZ = airportAnchor.roadZ;
            wp.distanceKm = Math.max(0.9, worldDistToKm(Math.hypot(airportAnchor.x - anchor.x, airportAnchor.z - anchor.z)));
          }
        }
      }

      // Recurring TAG customer (~34% once player has completed happy TAG trips)
      let isRecurringCustomer = false;
      let previousRidesCount = 0;
      if (!wp.storyId && !isVipTransfer && recurringPool.length > 0 && Math.random() < 0.34) {
        const recArch = recurringPool[Math.floor(Math.random() * recurringPool.length)];
        wp.archetype = recArch;
        isRecurringCustomer = true;
        previousRidesCount = this.profile.conversationMemory[recArch.id]?.ridesCount ?? 1;
      }

      let booking: TagRideOffer['booking'];
      let pickupMinute: number | undefined;
      if (!requiresUpgradeLabel && !wp.storyId && !isVipTransfer && !isRecurringCustomer &&
          wp.missionKind === 'standard' && !this.tagOffers.some(o => o.booking) && Math.random() < .65) {
        if (Math.random() < .5 && this.timeMinutes < 1350) {
          booking = 'scheduled';
          pickupMinute = Math.ceil(this.timeMinutes + 18);
        } else {
          const busy = this.getBusyArchetypeIds();
          const staff = PASSENGER_ARCHETYPES.filter(a => !busy.has(a.id) && (a.personality === "business" || a.personality === "civil_servant"));
          const office = this.anchors.find(a => a.district !== anchor.district &&
            (a.district === 'cankaya' || a.district === 'kizilay') && this.isAnchorClearNow(a));
          if (office && staff.length) {
            booking = 'corporate';
            wp.archetype = staff[Math.floor(Math.random() * staff.length)];
            wp.dropoffDistrict = office.district;
            wp.dropoffX = office.roadX;
            wp.dropoffZ = office.roadZ;
            wp.distanceKm = Math.max(.3, worldDistToKm(Math.hypot(office.x - anchor.x, office.z - anchor.z)));
          }
        }
      }
      const pickupWorldDist = Math.hypot(wp.x - this.playerX, wp.z - this.playerZ);
      const pickupDistanceKm = Math.max(0.3, worldDistToKm(pickupWorldDist));
      const tripDistanceKm = wp.distanceKm;

      // Match against dynamic demand zones (pickup OR destination inside a hot zone!)
      const matchedZone =
        this.activeDemandZones.find(
          (z) => z.district === wp.pickupDistrict || z.district === wp.dropoffDistrict
        ) ?? null;

      const baseSurge = this.isRushHour()
        ? 1.2
        : this.weather === 'snow_heavy'
        ? 1.24
        : this.weather === 'rain' || this.weather === 'snow_light'
        ? 1.18
        : this.weather === 'fog'
        ? 1.12
        : this.activeEvent
        ? 1.2
        : 1.0;
      const surge = matchedZone ? Math.max(baseSurge, matchedZone.multiplier) : baseSurge;
      const bonusFare =
        matchedZone
          ? matchedZone.bonusFare
          : Math.random() < 0.24
          ? 25 + Math.floor(Math.random() * 4) * 10
          : 0;

      const isNegotiated = !booking && !isVipTransfer && Math.random() < 0.32;
      const isAirportOffer = wp.dropoffDistrict === 'esenboga';
      const missionMult = isAirportOffer ? 1.42 : isVipTransfer ? 1.3 : wp.archetype.isVip ? 1.2 : 1;
      const catMult = TAG_CATEGORY_META[offerCategory].fareMultiplier;
      const recurringMult = isRecurringCustomer ? 1.08 : 1.0;
      const rawFare =
        (42 + tripDistanceKm * 35 * getDistrictById(wp.dropoffDistrict).fareMultiplier) *
        surge *
        catMult *
        tierMult *
        recurringMult *
        (wp.archetype.isTourist || wp.archetype.isVip ? 1.22 : 1) *
        missionMult;
      const guaranteedFare = Math.round((isNegotiated ? rawFare * 1.08 : rawFare) + bonusFare);
      const durationMs = 38000;

      const wpStoryMeta = getStoryChapterById(wp.storyId, wp.storyChapter);
      const offerMissionLabel = wpStoryMeta
        ? `★ ${wpStoryMeta.chapter.title}`
        : isVipTransfer
        ? '👑 VIP Transfer'
        : wp.missionLabel;

      this.tagOffers.push({
        id: `tag_${this.nextEntityId++}`,
        archetype: wp.archetype,
        pickupDistrict: wp.pickupDistrict,
        dropoffDistrict: wp.dropoffDistrict,
        pickupX: anchor.x,
        pickupZ: anchor.z,
        dropoffX: wp.dropoffX,
        dropoffZ: wp.dropoffZ,
        pickupDistanceKm,
        tripDistanceKm,
        guaranteedFare,
        surgeMultiplier: surge,
        pricingKind: isNegotiated ? 'pazarlık' : 'sabit',
        rating: wp.archetype.rating,
        expiresAt: performance.now() + durationMs,
        durationMs,
        storyId: wp.storyId,
        storyChapter: wp.storyChapter,
        missionKind: isVipTransfer ? 'hotel' : wp.missionKind,
        booking, pickupMinute,
        missionLabel: pickupMinute ? `Randevu · ${Math.floor(pickupMinute / 60)}:${String(pickupMinute % 60).padStart(2, '0')}`
          : booking ? 'Kurumsal transfer · sabit ücret' : offerMissionLabel,
        eventContextId: wp.eventContextId,
        vehicleCategory: offerCategory,
        bonusFare: bonusFare > 0 ? bonusFare : undefined,
        demandZoneLabel: matchedZone ? `${matchedZone.label} · ${matchedZone.reason}` : undefined,
        isVipTransfer,
        isRecurringCustomer,
        previousRidesCount: isRecurringCustomer ? previousRidesCount : undefined,
        requiresUpgradeLabel,
      });
      added++;
    }
    if (added > 0) {
      sound.playPhonePing();
      this.callbacks.onTagOffersChanged([...this.tagOffers]);
    }
  }

  private findNearestWaitingPassenger(maxDist: number): WaitingPassenger | null {
    let best: WaitingPassenger | null = null;
    let bestD = maxDist;
    for (const wp of this.waitingPassengers) {
      const d = Math.hypot(wp.x - this.playerX, wp.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = wp;
      }
    }
    return best;
  }

  private updateSpawns(): void {
    const nowMs = performance.now();

    // Expire unanswered Taxi Stand radio dispatch call cleanly
    if (this.incomingRadioCall && nowMs >= this.incomingRadioCall.expiresAt) {
      this.incomingRadioCall = null;
      this.pushHudSnapshot();
    }

    // Trigger pending Lost-Property mission cleanly once player is free!
    if (
      this.pendingLostItem &&
      !this.activeRide &&
      !this.dialogueActive &&
      this.elapsedSec >= this.pendingLostItem.triggerAtSec
    ) {
      if (this.career === 'taxi' && !this.incomingRadioCall) {
        this.generateIncomingTaxiRadioCall(false);
      } else if (this.career === 'tag') {
        const pending = this.pendingLostItem;
        this.pendingLostItem = null;
        const distKm = Math.max(0.5, worldDistToKm(Math.hypot(pending.dropX - this.playerX, pending.dropZ - this.playerZ)));
        this.tagOffers.unshift({
          id: `tag_lost_${this.nextEntityId++}`,
          archetype: pending.arch,
          pickupDistrict: pending.dropDistrict,
          dropoffDistrict: pending.dropDistrict,
          pickupX: this.playerX,
          pickupZ: this.playerZ,
          dropoffX: pending.dropX,
          dropoffZ: pending.dropZ,
          pickupDistanceKm: 0,
          tripDistanceKm: distKm,
          guaranteedFare: pending.item.rewardAmount,
          surgeMultiplier: 1.0,
          pricingKind: 'sabit',
          rating: 5.0,
          expiresAt: performance.now() + 55000,
          durationMs: 55000,
          missionKind: 'lost_item',
          missionLabel: `📦 Unutulan ${pending.item.label} İadesi`,
          lostItem: pending.item,
        });
        sound.playPhonePing();
        this.callbacks.onTagOffersChanged([...this.tagOffers]);
        this.callbacks.onToast(
          `📦 ${pending.arch.name} arka koltukta ${pending.item.label.toLocaleLowerCase('tr-TR')} unutmuş! TAG telefonundan iade et (+₺${pending.item.rewardAmount}).`,
          'gold'
        );
      }
    }

    if (this.queueTurn) {
      const stand = ANKARA_LANDMARKS.find(l => l.model === 'taxi_stand');
      if (this.career !== 'taxi' || this.activeRide || !stand || Math.hypot(this.playerX - stand.x, this.playerZ - stand.z) > 24) {
        this.queueTurn = 0;
      } else if (!this.dialogueActive && this.elapsedSec >= this.queueNext) {
        this.queueNext = this.elapsedSec + 4;
        if (--this.queueTurn === 1) {
          this.queueTurn = 0;
          this.generateIncomingTaxiRadioCall(true);
        } else this.callbacks.onToast(`Durak sırası · ${this.queueTurn}. araç`, 'gold');
      }
    }

    // Periodically generate incoming Taxi Stand radio calls when free in Taxi mode!
    if (
      this.career === 'taxi' &&
      !this.activeRide &&
      !this.incomingRadioCall &&
      !this.dialogueActive &&
      !this.queueTurn && this.elapsedSec >= this.nextRadioCallSec
    ) {
      this.generateIncomingTaxiRadioCall(false);
    }

    if (this.career === 'taxi' && !this.activeRide && this.autoOpenCooldown <= 0 && Math.abs(this.playerSpeed) <= 0.65) {
      const veryClose = this.findNearestWaitingPassenger(4.25);
      if (veryClose && isWithinPickupRangeAndStopped(this.playerX, this.playerZ, this.playerSpeed, veryClose.x, veryClose.z)) {
        this.openPickupDialogue(veryClose);
        return;
      }
    }

    // In TAG mode, ONLY keep the active pickup passenger (if going_to_pickup); never leave stray street sprites!
    if (this.career === 'tag') {
      const keepUid = this.activeRide?.phase === 'going_to_pickup' ? this.activeRide.uid : null;
      this.waitingPassengers = keepUid ? this.waitingPassengers.filter((w) => w.uid === keepUid) : [];
    } else {
      // Recycle far-away waiting passengers (while never deleting an active radio-dispatch pickup passenger!)
      const activePickupUid = this.activeRide?.phase === 'going_to_pickup' ? this.activeRide.uid : null;
      this.waitingPassengers = this.waitingPassengers.filter(
        (w) => w.uid === activePickupUid || Math.hypot(w.x - this.playerX, w.z - this.playerZ) < 420
      );

      const targetWaiting = 16;
      if (this.waitingPassengers.length < targetWaiting && this.elapsedSec - this.lastPassengerSpawn > 2.4) {
        this.lastPassengerSpawn = this.elapsedSec;
        this.spawnWaitingPassenger(this.waitingPassengers.length < 3);
      }
    }

    // Refresh TAG dynamic demand zones periodically (lightweight event-driven rotation!)
    if (this.career === 'tag' && this.elapsedSec >= this.nextDemandZoneRefreshSec) {
      this.refreshTagDemandZones(false);
    }

    // Expire stale TAG offers & replenish multiple simultaneous offers
    const beforeLen = this.tagOffers.length;
    this.tagOffers = this.tagOffers.filter((o) => o.expiresAt > nowMs);
    // Keep live pickup distances up to date as player drives!
    for (const o of this.tagOffers) {
      o.pickupDistanceKm = Math.max(0.2, worldDistToKm(Math.hypot(o.pickupX - this.playerX, o.pickupZ - this.playerZ)));
    }
    if (this.tagOffers.length !== beforeLen) {
      this.callbacks.onTagOffersChanged([...this.tagOffers]);
    }

    if (this.career === 'tag' && !this.activeRide && this.elapsedSec - this.lastTagOfferTime > 6.5) {
      this.lastTagOfferTime = this.elapsedSec;
      const desired = this.getDesiredTagOfferCount();
      if (this.tagOffers.length < desired) {
        this.populateTagOffers(desired);
      }
    }
  }

  private updateActiveRide(dt: number): void {
    if (!this.activeRide) return;
    const ride = this.activeRide;

    if (ride.phase === 'going_to_pickup') {
      // Realistic, fair TAG cancelled-booking event while en route (compensates driver with +₺30!)
      if (
        ride.career === 'tag' &&
        ride.cancelAtSec &&
        !ride.cancelChecked &&
        !this.dialogueActive &&
        this.elapsedSec >= ride.cancelAtSec
      ) {
        ride.cancelChecked = true;
        const distLeft = Math.hypot(ride.pickupX - this.playerX, ride.pickupZ - this.playerZ);
        if (distLeft > 42) {
          const comp = 30;
          const excuse = TAG_CANCEL_EXCUSES[Math.floor(Math.random() * TAG_CANCEL_EXCUSES.length)];
          this.removeStreetPassengerImmediately(ride.uid, ride.pickupX, ride.pickupZ);
          this.activeRide = null;
          this.activeRoute = [];
          this.trimmedRoute = [];
          this.activeRouteDistanceKm = 0;
          this.gpsState = null;
          this.lastRouteDestKey = '';
          this.ridesSinceTagCancel = 0;
          this.profile.money += comp;
          this.profile.totalEarned += comp;
          this.sessionEarned += comp;
          this.persistShiftSnapshot();
          this.callbacks.onProfileChanged(this.profile);
          sound.playCash();
          this.emitFloat(`İPTAL TAZMİNATI +₺${comp}`, this.playerX, this.playerZ, '#3bf279');
          this.populateTagOffers(this.getDesiredTagOfferCount());
          this.callbacks.onToast(
            `${ride.archetype.name} çağrıyı iptal etti ("${excuse}") · +₺${comp} İptal Tazminatı yattı!`,
            'gold'
          );
          this.pushHudSnapshot();
          return;
        }
      }

      if (isWithinPickupRangeAndStopped(this.playerX, this.playerZ, this.playerSpeed, ride.pickupX, ride.pickupZ)) {
        if (ride.pickupMinute && this.timeMinutes < ride.pickupMinute && ride.pickupMinute - this.timeMinutes < 30) {
          if (this.elapsedSec >= this.nextBookingNotice) {
            this.nextBookingNotice = this.elapsedSec + 2;
            this.callbacks.onToast(`Randevuya ${Math.ceil((ride.pickupMinute - this.timeMinutes) / 1.35)} sn · Alımda bekle`, 'green');
          }
          return;
        }
        if (ride.career === 'tag' && !ride.verified) {
          if (!this.dialogueActive && !ride.greetingDialogShown) {
            this.openTagVerificationDialogue(ride);
          }
          return;
        }
        if (ride.greetingDialogShown) return;
        ride.greetingDialogShown = true;
        ride.phase = 'carrying';
        ride.estimatedArrivalSec = computeFairArrivalSeconds(ride.distanceKm);
        ride.elapsedRideSec = 0;
        ride.delayWarningShown = false;
        // Immediately remove street passenger model, selection ring & waiting marker upon pickup!
        this.removeStreetPassengerImmediately(ride.uid, ride.pickupX, ride.pickupZ);
        this.updateNavigationRoute(true);
        const destName = getDistrictById(ride.dropoffDistrict).name;
        const baseGreet = formatDistrictText(ride.archetype.greetings[0], ride.dropoffDistrict);
        this.callbacks.onToast(`${ride.archetype.name} bindi · Hedef: ${destName}`, 'gold');
        this.pushHudSnapshot();
        // Automatically open the passenger greeting & conversation dialogue (pauses driving & arrival timer!)
        if (!this.dialogueActive) {
          this.openInRideDialogue({ autoGreeting: true, initialGreetingText: baseGreet });
        }
      }
      return;
    }

    // Fair estimated arrival timer: calm driving arrives comfortably on time; genuine delays gently reduce satisfaction & tip!
    ride.elapsedRideSec = (ride.elapsedRideSec ?? 0) + dt;
    if (!ride.estimatedArrivalSec) {
      ride.estimatedArrivalSec = computeFairArrivalSeconds(ride.distanceKm);
    }
    if (ride.elapsedRideSec > ride.estimatedArrivalSec) {
      ride.satisfaction = Math.max(22, ride.satisfaction - dt * 1.15);
      if (!ride.delayWarningShown) {
        ride.delayWarningShown = true;
        if (!ride.cabinState?.quietRide) {
          const pAddr = resolvePassengerAddressToDriver(
            ride.archetype,
            this.getEffectiveDriverAge(),
            this.profile.conversationMemory[ride.archetype.id]
          );
          this.callbacks.onToast(
            `${ride.archetype.name}: "${pAddr.charAt(0).toLocaleUpperCase('tr-TR') + pAddr.slice(1)} biraz geciktik hele, sakin ama akıcı gidelim!"`,
            'gold'
          );
        }
      }
    }

    if (ride.career === 'taxi') {
      const km = worldDistToKm(Math.abs(this.playerSpeed) * dt);
      // Stationary time can add a small surcharge, bounded at ride settlement.
      ride.meterFare = capTaxiMeter(ride.estimatedFare, ride.meterFare + taxiMeterIncrement(km, dt, this.isRushHour()));
    }

    if (Math.abs(this.playerSpeed) < 1.2 && ride.archetype.patience < 0.9) {
      ride.satisfaction = Math.max(20, ride.satisfaction - dt * 0.8);
    }

    const distToDrop = Math.hypot(ride.dropoffX - this.playerX, ride.dropoffZ - this.playerZ);
    if (distToDrop < 19.0) {
      this.completeActiveRide();
    }
  }

  private openTagVerificationDialogue(ride: ActiveRide): void {
    if (this.dialogueActive || ride.greetingDialogShown) return;
    this.dialogueActive = true;
    this.clearInputs();
    this.playerSpeed = 0;

    const arch = ride.archetype;
    const expectedCode = ride.verificationCode ?? generateFictionalTagCode();
    ride.verificationCode = expectedCode;
    const isCodeValid = Math.random() < 0.76;
    let passengerCode = expectedCode;
    if (!isCodeValid) {
      do {
        passengerCode = generateFictionalTagCode();
      } while (passengerCode === expectedCode);
    }

    const pickupName = getDistrictById(ride.pickupDistrict).name;
    const destName = getDistrictById(ride.dropoffDistrict).name;
    const memory = this.profile.conversationMemory[arch.id];
    const driverAge = this.getEffectiveDriverAge();
    const pAddrTag = resolvePassengerAddressToDriver(arch, driverAge, memory);
    const dAddrTag = resolveDriverAddressToPassenger(arch, driverAge, memory);
    const greetLine = buildReturningGreeting(
      arch,
      memory,
      `Selamün aleyküm ${pAddrTag}, kolay gelsin! TAG çağrısını ben verdim, ${destName} tarafına gideceğiz.`,
      driverAge
    );

    let stage: 'greeting' | 'verify' | 'chat' | 'rejected' = 'greeting';
    let resolution: 'none' | 'start' | 'reject' = 'none';
    if (!ride.chatHistory) ride.chatHistory = [];
    if (!ride.usedReplyKeys) ride.usedReplyKeys = [];
    ride.chatHistory.push({ sender: 'passenger', text: greetLine });

    sound.playDialogPop();
    speakTurkish(greetLine, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');

    const startVerifiedRide = () => {
      if (ride.verified) return;
      ride.verified = true;
      ride.greetingDialogShown = true;
      ride.phase = 'carrying';
      ride.estimatedArrivalSec = computeFairArrivalSeconds(ride.distanceKm);
      ride.elapsedRideSec = 0;
      ride.delayWarningShown = false;
      this.removeStreetPassengerImmediately(ride.uid, ride.pickupX, ride.pickupZ);
      this.updateNavigationRoute(true);
      this.callbacks.onToast(
        `Kod doğrulandı (${expectedCode}) · ${arch.name} ▸ ${destName}`,
        'green'
      );
      this.pushHudSnapshot();
    };

    const rejectInvalidPassenger = (reason: string) => {
      this.removeStreetPassengerImmediately(ride.uid, ride.pickupX, ride.pickupZ);
      this.activeRide = null;
      this.activeRoute = [];
      this.trimmedRoute = [];
      this.activeRouteDistanceKm = 0;
      this.gpsState = null;
      this.lastRouteDestKey = '';
      if (!isCodeValid) {
        const safetyBonus = 20;
        this.profile.xp += 15;
        this.profile.money += safetyBonus;
        this.profile.totalEarned += safetyBonus;
        this.sessionEarned += safetyBonus;
        saveProfile(this.profile);
        this.callbacks.onProfileChanged(this.profile);
        sound.playCash();
        this.emitFloat(`DOĞRULAMA PRİMİ +₺${safetyBonus}`, this.playerX, this.playerZ, '#3bf279');
      }
      this.populateTagOffers(this.getDesiredTagOfferCount());
      this.callbacks.onToast(reason, isCodeValid ? 'dark' : 'gold');
      this.pushHudSnapshot();
    };

    const buildVerifyChoices = (): DialogueChoice[] => {
      if (verifyTagRideCode(expectedCode, passengerCode)) {
        return [
          {
            id: 'tag_v_ok',
            label: `Kod doğru (${expectedCode}) — Hoş geldiniz, buyurun!`,
            tone: 'accept',
            reply: 'Süper kaptan, teşekkür ederim!',
            moodAfter: 'happy',
            satisfactionDelta: 10,
          },
          {
            id: 'tag_v_cancel',
            label: 'Kusura bakmayın, bu yolculuğu iptal etmem gerekiyor.',
            tone: 'polite_reject',
            reply: 'Anladım kaptan, başka bir araç çağırırım o zaman.',
            moodAfter: 'neutral',
            satisfactionDelta: 0,
          },
        ];
      }
      const wrongExcuse = TAG_WRONG_CODE_EXCUSES[Math.floor(Math.random() * TAG_WRONG_CODE_EXCUSES.length)];
      return [
        {
          id: 'tag_v_reject_wrong',
          label: `Kod uyuşmuyor (${passengerCode} ≠ ${expectedCode}) — Üzgünüm ${dAddrTag}, bu yolculuğu başlatamam!`,
          tone: 'polite_reject',
          reply: wrongExcuse,
          moodAfter: 'shocked',
          satisfactionDelta: 0,
        },
        {
          id: 'tag_v_try_wrong',
          label: 'Kodu boş ver, yolculuğu başlatmayı dene',
          tone: 'grumpy',
          reply: `TAG Uygulaması Uyarısı: Kod uyuşmadı (${passengerCode} ≠ ${expectedCode})! Yanlış kodlu yolcuyla yolculuk başlatılamaz — yolcuyu reddetmelisin.`,
          moodAfter: 'annoyed',
          satisfactionDelta: -5,
        },
      ];
    };

    const enterVerifiedChatStage = (welcomeReply: string) => {
      stage = 'chat';
      resolution = 'start';
      ride.satisfaction = Math.min(100, ride.satisfaction + 8);
      startVerifiedRide();
      const tagSeed = arch.name.length * 19 + 7 + this.tripsCompleted * 5;
      let fullWelcome = '';
      let welcomeChoices: DialogueChoice[] = [];
      let welcomeTopic = 'greeting';
      const tagEventOpener =
        !ride.storyId && ride.missionKind && ride.missionKind !== 'standard'
          ? buildEventRideOpener(ride.missionKind, arch, {
              destinationName: destName,
              eventTitle: this.activeEvent?.title,
              driverAge,
              memory,
              seed: tagSeed,
            })
          : null;
      if (this.shouldTriggerFareNegotiation(ride, tagSeed)) {
        this.ridesSinceNegotiation = 0;
        const neg = createFareNegotiation(arch, {
          originalFare: ride.fixedFare,
          career: 'tag',
          destinationName: destName,
          driverAge,
          memory,
          seed: tagSeed,
        });
        ride.negotiation = neg;
        fullWelcome = `${welcomeReply} ${neg.promptText}`;
        welcomeChoices = buildNegotiationChoices(neg, arch, {
          career: 'tag',
          driverAge,
          memory,
        });
        welcomeTopic = 'negotiation';
      } else if (tagEventOpener) {
        fullWelcome = `${welcomeReply} ${tagEventOpener.prompt}`;
        welcomeChoices = buildContextualChoices(tagEventOpener.topic, arch, {
          destinationName: destName,
          career: 'tag',
          seed: tagSeed,
          driverAge,
          memory,
        });
        welcomeTopic = tagEventOpener.topic;
      } else if (!ride.storyId && !ride.passengerRequest && Math.abs(tagSeed) % 10 < 7) {
        const req = this.attachOrganicPassengerRequest(ride, arch, tagSeed);
        fullWelcome = `${welcomeReply} ${req.promptText}`;
        welcomeChoices = req.choices;
        welcomeTopic = req.topic;
      } else {
        fullWelcome = `${welcomeReply}${buildPersonalityGreetingTail(arch, destName, 'tag')}`;
        welcomeTopic = inferTopicFromPassengerText(fullWelcome, 'greeting');
        welcomeChoices = buildContextualChoices(welcomeTopic, arch, {
          destinationName: destName,
          career: 'tag',
          seed: tagSeed,
          driverAge,
          memory,
        });
      }
      ride.pendingQuestionTopic = welcomeTopic;
      ride.chatHistory!.push({ sender: 'passenger', text: fullWelcome });
      session.locationCaption = `TAG YOLCULUĞU · ${pickupName.toLocaleUpperCase('tr-TR')} → ${destName.toLocaleUpperCase('tr-TR')}`;
      session.text = fullWelcome;
      session.speakerMood = 'happy';
      session.driverMood = 'happy';
      session.subInfo = `Kod doğrulandı (${expectedCode}) ✓ · Serbest konuşabilir veya "YOLA DEVAM" diyebilirsin`;
      session.allowMultiTurn = true;
      session.allowFreeChat = true;
      session.awaitingContinue = false;
      session.continueLabel = 'YOLA DEVAM';
      session.chatHistory = [...ride.chatHistory!];
      session.choices = welcomeChoices;
      speakTurkish(fullWelcome, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
      this.callbacks.onOpenDialogue({ ...session });
    };

    const session: DialogueSession = {
      kind: 'pickup',
      locationCaption: `TAG KARŞILAMA · ${pickupName.toLocaleUpperCase('tr-TR')} · KOD: ${expectedCode}`,
      speakerName: arch.name,
      speakerPortrait: arch.portrait,
      speakerMood: 'happy',
      driverMood: 'neutral',
      text: greetLine,
      subInfo: `TAG Uygulama Doğrulama Kodu: ${expectedCode} · Yola çıkmadan yolcudan 4 haneli kodu iste!`,
      choices: [
        {
          id: 'tag_ask_code_1',
          label: 'Hoş geldiniz! Güvenlik için 4 haneli TAG doğrulama kodunuzu alabilir miyim?',
          tone: 'friendly',
          reply: `Tabii kaptan, benim uygulamadaki 4 haneli kodum: ${passengerCode}.`,
          moodAfter: 'happy',
          satisfactionDelta: 6,
        },
        {
          id: 'tag_ask_code_2',
          label: `Merhaba ${dAddrTag}, yola çıkmadan 4 haneli TAG kodunu teyit edelim.`,
          tone: 'ankara',
          reply: `Hemen söylüyorum ${pAddrTag}, kodum ${passengerCode}.`,
          moodAfter: 'neutral',
          satisfactionDelta: 4,
        },
      ],
      chatHistory: [...ride.chatHistory],
      allowFreeChat: true,
      allowMultiTurn: false,
      awaitingContinue: false,
      passengerArchetype: arch,
      onSelectChoice: (choice) => {
        if (stage === 'greeting') {
          stage = 'verify';
          ride.chatHistory!.push({ sender: 'driver', text: choice.label });
          ride.chatHistory!.push({ sender: 'passenger', text: choice.reply });
          session.text = choice.reply;
          session.speakerMood = choice.moodAfter;
          session.subInfo = verifyTagRideCode(expectedCode, passengerCode)
            ? `Beklenen: ${expectedCode} · Yolcu Kodu: ${passengerCode} (EŞLEŞTİ ✓)`
            : `Beklenen: ${expectedCode} · Yolcu Kodu: ${passengerCode} (UYUŞMUYOR ✕)`;
          session.choices = buildVerifyChoices();
          session.chatHistory = [...ride.chatHistory!];
          speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
          this.callbacks.onOpenDialogue({ ...session });
          return;
        }
        if (stage === 'verify') {
          if (choice.id === 'tag_v_try_wrong') {
            sound.playBump();
            session.text = choice.reply;
            session.speakerMood = 'annoyed';
            session.driverMood = 'shocked';
            this.callbacks.onOpenDialogue({ ...session });
            return;
          }
          if (choice.id === 'tag_v_ok' && verifyTagRideCode(expectedCode, passengerCode)) {
            ride.chatHistory!.push({ sender: 'driver', text: choice.label });
            enterVerifiedChatStage(choice.reply);
            return;
          }
          stage = 'rejected';
          resolution = 'reject';
          session.text = choice.reply;
          session.speakerMood = choice.moodAfter;
          session.driverMood = 'neutral';
          session.awaitingContinue = true;
          session.continueLabel = 'YOLCUYU REDDET';
          speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
          this.callbacks.onOpenDialogue({ ...session });
          return;
        }
        if (stage === 'chat') {
          ride.topicsAsked++;
          ride.chattedCount++;
          ride.satisfaction = Math.max(15, Math.min(100, ride.satisfaction + choice.satisfactionDelta));
          const cabinTag = choice.negotiationAction
            ? this.applyFareNegotiationAction(ride, choice.negotiationAction)
            : choice.requestAction
            ? this.applyRideRequestAction(ride, choice.requestAction)
            : undefined;
          ride.chatHistory!.push({ sender: 'driver', text: choice.label });
          ride.chatHistory!.push({ sender: 'passenger', text: choice.reply });
          if (ride.chatHistory!.length > 16) ride.chatHistory = ride.chatHistory!.slice(-16);
          session.text = choice.reply;
          session.speakerMood = choice.moodAfter;
          session.driverMood = choice.satisfactionDelta >= 0 ? 'happy' : 'annoyed';
          session.subInfo = `${cabinTag ? `${cabinTag} · ` : ''}Memnuniyet: %${Math.round(ride.satisfaction)} · Hazır olunca "YOLA DEVAM" diyebilirsin`;
          session.chatHistory = [...ride.chatHistory!];
          const nextTagTopic =
            choice.followUpTopic ?? inferTopicFromPassengerText(choice.reply, ride.pendingQuestionTopic || 'ankara');
          ride.pendingQuestionTopic = nextTagTopic;
          session.choices = buildContextualChoices(nextTagTopic, arch, {
            destinationName: destName,
            career: 'tag',
            seed: ride.chattedCount * 29 + 3,
          });
          speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
          this.callbacks.onOpenDialogue({ ...session });
        }
      },
      onFreeMessage: (msg) => {
        const digits = msg.replace(/\D/g, '');
        if (stage === 'greeting') {
          stage = 'verify';
          ride.chatHistory!.push({ sender: 'driver', text: msg });
          const lower = msg.toLocaleLowerCase('tr-TR');
          const askedCodeDirectly = lower.includes('kod') || lower.includes('şifre') || lower.includes('sifre') || digits.length === 4;
          let reply: string;
          if (askedCodeDirectly) {
            reply = `Tabii kaptan, hemen söylüyorum — uygulamadaki 4 haneli TAG kodum: ${passengerCode}.`;
          } else {
            const directRes = evaluateFreeConversation(msg, arch, {
              phase: 'in_ride',
              career: 'tag',
              currentDistrictName: pickupName,
              destinationId: ride.dropoffDistrict,
              weather: this.weather,
              trafficLabel: this.getTrafficLabel(),
              satisfaction: ride.satisfaction,
              learnedResponses: this.profile.learnedResponses,
              turnCount: 1,
              memory,
              history: ride.chatHistory,
            });
            reply = `${directRes.reply} Bu arada 4 haneli TAG kodum da: ${passengerCode}.`;
            session.speakerMood = directRes.mood;
          }
          ride.chatHistory!.push({ sender: 'passenger', text: reply });
          session.text = reply;
          session.subInfo = verifyTagRideCode(expectedCode, passengerCode)
            ? `Beklenen: ${expectedCode} · Yolcu Kodu: ${passengerCode} (EŞLEŞTİ ✓)`
            : `Beklenen: ${expectedCode} · Yolcu Kodu: ${passengerCode} (UYUŞMUYOR ✕)`;
          session.choices = buildVerifyChoices();
          session.chatHistory = [...ride.chatHistory!];
          speakTurkish(reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
          this.callbacks.onOpenDialogue({ ...session });
          return;
        }
        if (stage === 'verify') {
          const lower = msg.toLocaleLowerCase('tr-TR');
          if (
            verifyTagRideCode(expectedCode, passengerCode) &&
            (digits === expectedCode ||
              lower.includes('doğru') ||
              lower.includes('dogru') ||
              lower.includes('tamam') ||
              lower.includes('başla') ||
              lower.includes('buyur') ||
              lower.includes('hoş') ||
              lower.includes('devam') ||
              lower.includes('evet') ||
              lower.includes('olur'))
          ) {
            ride.chatHistory!.push({ sender: 'driver', text: msg });
            enterVerifiedChatStage('Harika kaptan, kod eşleşti!');
            return;
          }
          if (
            !verifyTagRideCode(expectedCode, passengerCode) &&
            (lower.includes('yanlış') ||
              lower.includes('yanlis') ||
              lower.includes('red') ||
              lower.includes('alamam') ||
              lower.includes('uyuş'))
          ) {
            stage = 'rejected';
            resolution = 'reject';
            session.text = 'Haklısın kaptan, benim kodum tutmuyor — yanlış araca gelmişim, kusura bakma!';
            session.speakerMood = 'shocked';
            session.awaitingContinue = true;
            session.continueLabel = 'YOLCUYU REDDET';
            this.callbacks.onOpenDialogue({ ...session });
            return;
          }
          const verifyHint = verifyTagRideCode(expectedCode, passengerCode)
            ? `Kodum ${passengerCode} kaptan, sistemdeki ${expectedCode} ile eşleşiyor — onaylayıp başlayabiliriz!`
            : `Kodum ${passengerCode} ama uygulamada ${expectedCode} yazıyor — yanlış yolcuyu reddetmelisin!`;
          ride.chatHistory!.push({ sender: 'driver', text: msg });
          ride.chatHistory!.push({ sender: 'passenger', text: verifyHint });
          session.text = verifyHint;
          session.chatHistory = [...ride.chatHistory!];
          this.callbacks.onOpenDialogue({ ...session });
          return;
        }
        if (stage === 'chat') {
          this.currentDialogueTurn++;
          ride.chatHistory!.push({ sender: 'driver', text: msg });
          const res = evaluateFreeConversation(msg, arch, {
            phase: 'in_ride',
            career: 'tag',
            currentDistrictName: pickupName,
            destinationId: ride.dropoffDistrict,
            weather: this.weather,
            trafficLabel: this.getTrafficLabel(),
            satisfaction: ride.satisfaction,
            speedKmh: 0,
            learnedResponses: this.profile.learnedResponses,
            turnCount: this.currentDialogueTurn,
            memory,
            sessionTopics: ride.sessionTopics,
            usedReplyKeys: ride.usedReplyKeys,
            pendingQuestionTopic: ride.pendingQuestionTopic,
            history: ride.chatHistory,
            cabinState: this.ensureCabinState(ride),
            activeRequest: ride.passengerRequest,
            negotiation: ride.negotiation,
            missionKind: ride.missionKind,
            eventTitle: this.activeEvent?.title,
            driverAge,
          });
          const cabinTag = res.negotiationAction
            ? this.applyFareNegotiationAction(ride, res.negotiationAction)
            : res.requestAction
            ? this.applyRideRequestAction(ride, res.requestAction)
            : undefined;
          if (res.topicTag && !ride.sessionTopics.includes(res.topicTag)) ride.sessionTopics.push(res.topicTag);
          if (res.replyKey) ride.usedReplyKeys!.push(res.replyKey);
          const nextTagFreeTopic =
            ride.negotiation?.status === 'pending' && !res.negotiationAction
              ? 'negotiation'
              : ride.passengerRequest?.status === 'pending' && !res.requestAction
              ? `req_${ride.passengerRequest.type}`
              : res.followUpTopic ?? inferTopicFromPassengerText(res.reply, 'ankara');
          ride.pendingQuestionTopic = nextTagFreeTopic;
          ride.chattedCount++;
          ride.satisfaction = Math.max(15, Math.min(100, ride.satisfaction + res.satisfactionDelta));
          ride.chatHistory!.push({ sender: 'passenger', text: res.reply });
          if (ride.chatHistory!.length > 16) ride.chatHistory = ride.chatHistory!.slice(-16);
          session.text = res.reply;
          session.speakerMood = res.mood;
          session.driverMood = res.satisfactionDelta >= 0 ? 'happy' : 'annoyed';
          session.subInfo = `${cabinTag ? `${cabinTag} · ` : ''}Memnuniyet: %${Math.round(ride.satisfaction)} · Hazır olunca "YOLA DEVAM" diyebilirsin`;
          session.chatHistory = [...ride.chatHistory!];
          session.choices =
            res.followUpChoices && res.followUpChoices.length > 0 && !(ride.passengerRequest?.status === 'pending' && !res.requestAction)
              ? res.followUpChoices
              : nextTagFreeTopic === 'negotiation' && ride.negotiation
              ? buildNegotiationChoices(ride.negotiation, arch, {
                  career: 'tag',
                  driverAge,
                  memory,
                })
              : buildContextualChoices(nextTagFreeTopic, arch, {
                  destinationName: destName,
                  career: 'tag',
                  seed: ride.chattedCount * 23 + 11,
                  driverAge,
                  memory,
                });
          speakTurkish(res.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
          this.callbacks.onOpenDialogue({ ...session });
        }
      },
      onContinue: () => {
        this.closeDialogue();
        if (resolution === 'start' && verifyTagRideCode(expectedCode, passengerCode)) {
          startVerifiedRide();
        } else if (resolution === 'reject') {
          rejectInvalidPassenger(
            isCodeValid
              ? 'TAG yolculuğu iptal edildi. Yeni çağrılara bakabilirsin.'
              : `Yanlış kodlu yolcu (${passengerCode} ≠ ${expectedCode}) güvenle reddedildi! (+₺20 Prim · +15 XP)`
          );
        }
      },
    };

    this.callbacks.onOpenDialogue(session);
  }

  private openFarewellDialogue(params: {
    arch: PassengerArchetype;
    destName: string;
    career: CareerMode;
    satisfaction: number;
    wasDelayed: boolean;
    baseFare: number;
    tip: number;
    totalPay: number;
    storyRewardMoney: number;
    storyToast?: string;
    farewellLine: string;
    rideStars: number;
    reviewLine: string;
    lostItem?: LostItemInfo;
  }): void {
    const {
      arch,
      destName,
      career,
      satisfaction,
      wasDelayed,
      baseFare,
      tip,
      totalPay,
      storyRewardMoney,
      storyToast,
      farewellLine,
      rideStars,
      reviewLine,
      lostItem,
    } = params;
    this.dialogueActive = true;
    this.clearInputs();
    this.playerSpeed = 0;

    const mood: PortraitMood = lostItem || satisfaction >= 75 ? 'happy' : satisfaction >= 48 ? 'neutral' : 'annoyed';
    const isGenerousTip = tip > 0 && tip >= baseFare * 0.12;
    const tipText = tip > 0 ? `Bahşiş +₺${tip}` : 'Bahşiş yok';
    const satLabel = lostItem
      ? `📦 ${lostItem.label} İadesi Ödülü (+₺${totalPay})`
      : satisfaction >= 75
      ? isGenerousTip
        ? `Teşekkür & Cömert Bahşiş (+₺${tip})`
        : tip > 0
        ? `Keyifli Varış (${tipText})`
        : `Teşekkürler · Tam Ücret`
      : wasDelayed
      ? `Gecikme Şikayeti (${tipText})`
      : satisfaction >= 48
      ? `Keyifli Varış (${tipText})`
      : `Sürüş Şikayeti (${tipText})`;
    const storyLine = storyRewardMoney > 0 && storyToast ? ` · ${storyToast}` : '';
    const careerTag = career === 'tag' ? 'TAG şoförü' : '06 taksici';
    const driverAge = this.getEffectiveDriverAge();
    const memory = this.profile.conversationMemory[arch.id];
    const pAddr = resolvePassengerAddressToDriver(arch, driverAge, memory);
    const dAddr = resolveDriverAddressToPassenger(arch, driverAge, memory);
    const starBadge = `★ ${rideStars.toFixed(1)}/5`;
    const paySummary = tip > 0 ? `Ücret ₺${Math.round(baseFare)} + Bahşiş ₺${tip}` : `Ücret ₺${Math.round(baseFare)}`;

    const ankaraFarewell = lostItem
      ? `Allah razı olsun ${pAddr}! ${lostItem.label} emanetimi eksiksiz getirdin — gerçek Ankara esnafısın! Şu ₺${totalPay} helali hoş olsun, benden sana tam 5 yıldız!`
      : satisfaction >= 75
      ? `${farewellLine} Helal olsun ${careerTag}, eline koluna sağlık ${pAddr}! (${paySummary} · ${starBadge})`
      : wasDelayed
      ? `Valla ${pAddr} biraz geciktik, işim az aksadı ama sağ salim geldik. ${farewellLine} (${paySummary} · ${starBadge})`
      : satisfaction >= 48
      ? `${farewellLine} Eyvallah ${pAddr}, hayırlı işler bol kazançlar! (${paySummary} · ${starBadge})`
      : `Aman ${pAddr}, Kızılay ayazında bile bu kadar sarsılmadım! ${farewellLine} (${paySummary} · ${starBadge})`;

    const farewellHistory: Array<{ sender: 'driver' | 'passenger'; text: string }> = [
      { sender: 'passenger', text: ankaraFarewell },
    ];
    const farewellUsedKeys: string[] = [];

    sound.playDialogPop();
    speakTurkish(farewellLine, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');

    const choices: DialogueChoice[] =
      satisfaction >= 48 && !wasDelayed
        ? [
            {
              id: 'fw_warm',
              label: `Eyvallah ${dAddr}, yine beklerim! Hayırlı günler!`,
              tone: 'friendly',
              reply: `Sağ olasın ${pAddr}, Başkent yollarında senin gibi şoför zor bulunur! Allah’a emanet!`,
              moodAfter: 'happy',
              satisfactionDelta: 0,
            },
            {
              id: 'fw_ankara',
              label: `Güle güle ${dAddr}, yolunuz açık olsun — Ankara’da görüşürüz!`,
              tone: 'ankara',
              reply: `Eyvallah ${pAddr}, çaylar bir dahaki sefere benden olsun!`,
              moodAfter: 'happy',
              satisfactionDelta: 0,
            },
          ]
        : [
            {
              id: 'fw_sorry',
              label: `Kusura bakmayın ${dAddr}, Başkent trafiği malum — bir dahakine telafi ederiz!`,
              tone: 'friendly',
              reply: `Eyvallah ${pAddr}, canın sağ olsun — yine de hayırlı işler!`,
              moodAfter: 'neutral',
              satisfactionDelta: 0,
            },
            {
              id: 'fw_short',
              label: 'Sağ salim ulaştık işte, iyi günler.',
              tone: 'grumpy',
              reply: `Peki ${pAddr}, kolay gelsin...`,
              moodAfter: 'annoyed',
              satisfactionDelta: 0,
            },
          ];

    const session: DialogueSession = {
      kind: 'in_ride',
      locationCaption: lostItem
        ? `📦 EMANET TESLİM: ${destName.toLocaleUpperCase('tr-TR')} · +₺${totalPay}`
        : `VARIŞ: ${destName.toLocaleUpperCase('tr-TR')} · +₺${totalPay + storyRewardMoney}`,
      speakerName: arch.name,
      speakerPortrait: arch.portrait,
      speakerMood: mood,
      driverMood: satisfaction >= 48 ? 'happy' : 'neutral',
      text: ankaraFarewell,
      subInfo: `${starBadge} · ${satLabel} · "${reviewLine}"${storyLine}`,
      choices,
      chatHistory: [...farewellHistory],
      allowFreeChat: true,
      allowMultiTurn: true,
      continueLabel: 'YOLA DEVAM',
      awaitingContinue: false,
      passengerArchetype: arch,
      onSelectChoice: (choice) => {
        farewellHistory.push({ sender: 'driver', text: choice.label });
        farewellHistory.push({ sender: 'passenger', text: choice.reply });
        session.text = choice.reply;
        session.speakerMood = choice.moodAfter;
        session.chatHistory = [...farewellHistory];
        session.choices = [];
        speakTurkish(choice.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onFreeMessage: (msg) => {
        farewellHistory.push({ sender: 'driver', text: msg });
        const res = evaluateFreeConversation(msg, arch, {
          phase: 'in_ride',
          career,
          currentDistrictName: destName,
          destinationId: 'kizilay',
          weather: this.weather,
          trafficLabel: this.getTrafficLabel(),
          satisfaction,
          learnedResponses: this.profile.learnedResponses,
          turnCount: farewellHistory.length,
          memory: this.profile.conversationMemory[arch.id],
          usedReplyKeys: farewellUsedKeys,
          history: farewellHistory,
          driverAge,
        });
        if (res.replyKey) farewellUsedKeys.push(res.replyKey);
        farewellHistory.push({ sender: 'passenger', text: res.reply });
        session.text = res.reply;
        session.speakerMood = res.mood;
        session.chatHistory = [...farewellHistory];
        speakTurkish(res.reply, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');
        this.callbacks.onOpenDialogue({ ...session });
      },
      onContinue: () => {
        this.closeDialogue();
      },
    };

    this.callbacks.onOpenDialogue(session);
  }

  private summonNearbyPolicePatrol(): void {
    const policeCar = this.trafficCars.find((c) => c.isPolice);
    if (!policeCar) return;
    const nearSeg = getNearestRoadSegment(this.playerX + 12, this.playerZ + 12);
    policeCar.x = nearSeg.projX;
    policeCar.z = nearSeg.projZ;
    policeCar.speed = 0;
    policeCar.yieldTimer = 8;
  }

  /**
   * Rare, non-violent Turkish passenger conflict (fare dispute, payment refusal, or verbal complaint).
   * Always offers calm resolution, fair negotiation, or peaceful police-assisted resolution (with anti-abuse cooldown).
   */
  private openPassengerDisputeDialogue(params: {
    arch: PassengerArchetype;
    destName: string;
    career: CareerMode;
    baseFare: number;
    rideStars: number;
  }): void {
    const { arch, destName, career, baseFare, rideStars } = params;
    this.dialogueActive = true;
    this.clearInputs();
    this.playerSpeed = 0;

    const driverAge = this.getEffectiveDriverAge();
    const memory = this.profile.conversationMemory[arch.id];
    const dAddr = resolveDriverAddressToPassenger(arch, driverAge, memory);
    const pAddr = resolvePassengerAddressToDriver(arch, driverAge, memory);

    const disputeKinds = [
      {
        title: `ÜCRET İTİRAZI · ${destName.toLocaleUpperCase('tr-TR')}`,
        opening: `Bir dakika ${pAddr}! Bu mesafe ₺${Math.round(baseFare)} tutar mı hiç? Ben her gün gidiyorum, fazla yazmışsın — bu parayı vermem!`,
      },
      {
        title: `ÖDEME ANLAŞMAZLIĞI · ${destName.toLocaleUpperCase('tr-TR')}`,
        opening: `Kusura bakma ${pAddr} ama üstümde yarısı kadar nakit var, kartım da geçmiyor. Gerisini vermeyeceğim, uzatmayalım!`,
      },
      {
        title: `SÖZLÜ TARTIŞMA · ${destName.toLocaleUpperCase('tr-TR')}`,
        opening: `Beni resmen dolaştırdın ${pAddr}! Hem geç kaldık hem ₺${Math.round(baseFare)} istiyorsun, sinirimi bozdun!`,
      },
    ];
    const picked = disputeKinds[Math.floor(Math.random() * disputeKinds.length)];
    const canCallPolice = this.elapsedSec - this.lastPoliceAssistSec >= 180;
    const discountAmt = Math.max(15, Math.round(baseFare * 0.15));
    const history: Array<{ sender: 'driver' | 'passenger'; text: string }> = [
      { sender: 'passenger', text: picked.opening },
    ];
    let resolved = false;

    sound.playDialogPop();
    speakTurkish(picked.opening, this.profile.voice.ttsEnabled, arch.portrait.gender, arch.portrait.age === 'senior');

    const finishDispute = (deltaMoney: number, toastMsg: string, toastTone: 'green' | 'gold' | 'dark') => {
      if (resolved) return;
      resolved = true;
      if (deltaMoney !== 0) {
        this.profile.money = Math.max(0, this.profile.money + deltaMoney);
        if (deltaMoney > 0) {
          this.profile.totalEarned += deltaMoney;
          this.sessionEarned += deltaMoney;
        }
        saveProfile(this.profile);
        this.callbacks.onProfileChanged(this.profile);
      }
      this.callbacks.onToast(toastMsg, toastTone);
    };

    const choices: DialogueChoice[] = [
      {
        id: 'disp_calm',
        label: `Sakin ol ${dAddr}, tarife ve güzergâh kayıtlı — tatlıya bağlayalım.`,
        tone: 'friendly',
        reply: `Tamam haklısın ${pAddr}, biraz gergindim, sesimi yükselttiğim için kusura bakma. Ücretin tam, hayırlı işler.`,
        moodAfter: 'neutral',
        satisfactionDelta: 6,
      },
      {
        id: 'disp_negotiate',
        label: `Gönlün kalmasın ${dAddr}, ₺${discountAmt} indirim yapayım anlaşalım.`,
        tone: 'ankara',
        reply: `Eyvallah ${pAddr}, anlayışın için sağ ol. Aradaki ₺${discountAmt} için helalleştik, kolay gelsin!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
      },
      {
        id: 'disp_police',
        label: canCallPolice
          ? '155 Polis Ekibini Çağır (Resmi & Huzurlu Çözüm)'
          : 'Polis Ekibi Meşgul — Sakin Çözüme Geç',
        tone: 'grumpy',
        reply: canCallPolice
          ? `🚓 06 Polis Ekibi (Memur Bey): "İyi günler, kayıtlı tarife doğru. Lütfen kavgasız gürültüsüz ücretinizi ödeyin." — ${arch.name}: "Peki Memur Bey, kusura bakmayın, ücreti tam ödüyorum."`
          : `Şu an yakın devriye meşgul ${pAddr}, zaten uzatmaya gerek yok, ücreti ödeyip iniyorum.`,
        moodAfter: 'neutral',
        satisfactionDelta: 0,
      },
    ];

    const session: DialogueSession = {
      kind: 'in_ride',
      locationCaption: picked.title,
      speakerName: arch.name,
      speakerPortrait: arch.portrait,
      speakerMood: 'annoyed',
      driverMood: 'neutral',
      text: picked.opening,
      subInfo: `⚠️ Nadir Yolcu Anlaşmazlığı · Tarife ₺${Math.round(baseFare)} · ★ ${rideStars.toFixed(1)}/5`,
      choices,
      chatHistory: [...history],
      allowFreeChat: true,
      allowMultiTurn: false,
      continueLabel: 'OLAYI KAPAT',
      awaitingContinue: false,
      passengerArchetype: arch,
      onSelectChoice: (choice) => {
        history.push({ sender: 'driver', text: choice.label });
        history.push({ sender: 'passenger', text: choice.reply });
        if (choice.id === 'disp_calm') {
          finishDispute(0, '🤝 Sakin iletişimle anlaşmazlık barışçıl çözüldü (Tam ücret korundu).', 'green');
          session.choices = [];
          session.awaitingContinue = true;
        } else if (choice.id === 'disp_negotiate') {
          finishDispute(-discountAmt, `🤝 Pazarlıkla anlaşma sağlandı (-₺${discountAmt} jest indirimi).`, 'gold');
          session.choices = [];
          session.awaitingContinue = true;
        } else if (choice.id === 'disp_police' && canCallPolice) {
          this.lastPoliceAssistSec = this.elapsedSec;
          this.summonNearbyPolicePatrol();
          sound.playHorn(false);
          finishDispute(35, '🚓 Polis ekibi olayı huzurla çözdü! Tam ücret + ₺35 haklılık tazminatı.', 'green');
          // Switch active speaker cleanly to Police Officer with dedicated portrait & contextual police follow-up replies!
          session.speakerName = '06 Polis Ekibi (Memur Bey)';
          session.speakerPortrait = POLICE_OFFICER_PORTRAIT;
          session.choices = buildContextualChoices('police', arch, {
            destinationName: destName,
            career,
            seed: 7,
            driverAge,
            speakerRole: 'police',
            latestNpcText: choice.reply,
          });
          session.awaitingContinue = false;
        } else if (choice.id.startsWith('ch_pol')) {
          session.choices = [];
          session.awaitingContinue = true;
        } else {
          finishDispute(0, '🤝 Anlaşmazlık kavgasız şekilde kapandı.', 'dark');
          session.choices = [];
          session.awaitingContinue = true;
        }
        session.text = choice.reply;
        session.speakerMood = choice.moodAfter;
        session.chatHistory = [...history];
        this.callbacks.onOpenDialogue({ ...session });
      },
      onFreeMessage: (msg) => {
        history.push({ sender: 'driver', text: msg });
        const low = msg.toLocaleLowerCase('tr-TR');
        let replyText = '';
        if (low.includes('polis') || low.includes('155') || low.includes('emniyet')) {
          if (canCallPolice) {
            this.lastPoliceAssistSec = this.elapsedSec;
            this.summonNearbyPolicePatrol();
            replyText = `🚓 06 Polis Ekibi (Memur Bey): "Sakin olun lütfen, tarife kayıtlı. Yolcumuz ücreti eksiksiz ödüyor, iyi nöbetler."`;
            finishDispute(35, '🚓 Polis desteğiyle anlaşmazlık huzurla çözüldü (+₺35 tazminat).', 'green');
          } else {
            replyText = `Tamam ${pAddr}, polis çağırmaya gerek yok, haklısın ücreti tam ödüyorum.`;
            finishDispute(0, '🤝 Yolcu sakinleşti ve ücreti tam ödedi.', 'green');
          }
        } else if (low.includes('indirim') || low.includes('olsun') || low.includes('helal')) {
          replyText = `Sağ olasın ${pAddr}, ₺${discountAmt} indirim yaptın gönlümü aldın. Hayırlı işler!`;
          finishDispute(-discountAmt, `🤝 Jest indirimiyle (-₺${discountAmt}) sorun çözüldü.`, 'gold');
        } else {
          replyText = `Anladım ${pAddr}, biraz fevri davrandım kusura bakma. ${career === 'tag' ? 'Uygulama' : 'Taksimetre'} ne yazdıysa ödüyorum.`;
          finishDispute(0, '🤝 Sakin açıklamayla sorun barışçıl çözüldü.', 'green');
        }
        history.push({ sender: 'passenger', text: replyText });
        session.text = replyText;
        session.speakerMood = 'neutral';
        session.chatHistory = [...history];
        session.choices = [];
        session.awaitingContinue = true;
        this.callbacks.onOpenDialogue({ ...session });
      },
      onContinue: () => {
        this.closeDialogue();
      },
    };

    this.callbacks.onOpenDialogue(session);
  }

  private completeActiveRide(): void {
    if (!this.activeRide || this.activeRide.phase !== 'carrying' || this.activeRide.completed) return;
    this.activeRide.completed = true;
    const ride = this.activeRide;
    const veh = this.getActiveVehicle();
    const destName = getDistrictById(ride.dropoffDistrict).name;

    const isLostItemReturn = ride.missionKind === 'lost_item' && Boolean(ride.lostItem);
    const baseFare = isLostItemReturn
      ? ride.lostItem!.rewardAmount
      : ride.negotiation?.status === 'agreed' && ride.negotiation.agreedFare
      ? ride.negotiation.agreedFare
      : ride.career === 'taxi'
      ? settleTaxiMeter(ride.estimatedFare, ride.meterFare)
      : ride.fixedFare;

    // Realistic optional tipping across BOTH Taxi & TAG (~45% no tip, mostly 2–10%, rare generous cap <= 20%)!
    let requestFarewellNote = '';
    const req = ride.passengerRequest;
    if (req?.status === 'fulfilled') {
      if (req.type === 'smooth_drive') {
        if ((ride.crashCount ?? 0) === 0) {
          requestFarewellNote = 'Pamuk gibi yumuşak sürdün, hiç sarsılmadım! ';
        } else {
          requestFarewellNote = 'Rahat sürüş istemiştim ama biraz sarsıldık yine de sağ salim geldik. ';
        }
      } else if (req.type === 'quiet') {
        requestFarewellNote = 'Sessiz sakin yolculuk gerçekten ilaç gibi geldi, anlayışın için teşekkürler! ';
      } else {
        const ackMap: Record<string, string> = {
          ac: 'Klimayı açman çok ferahlattı, ince düşüncen için sağ olasın! ',
          window: 'Camı aralayınca temiz hava çok iyi geldi, teşekkürler! ',
          music: 'Müzik seçimin yolculuğu acayip keyifli yaptı! ',
          volume_down: 'Müziğin sesini kısman çok ince bir davranıştı, sağ ol! ',
        };
        requestFarewellNote = ackMap[req.type] ?? '';
      }
    }

    const tipEval = computeRealisticRideTip({
      baseFare,
      satisfaction: ride.satisfaction,
      crashCount: ride.crashCount ?? 0,
      hardBrakeCount: ride.hardBrakeCount ?? 0,
      chattedCount: ride.chattedCount,
      requestStatus: req?.status,
      tipGenerosity: ride.archetype.tipGenerosity,
      vehicleTipBonus: veh.tipBonus,
      missionKind: ride.missionKind,
      isLostItemReturn,
      isVipOrTourist: Boolean(ride.archetype.isVip || ride.archetype.isTourist),
    });
    const tip = Math.round(tipEval.tip * fatigueFactor(getEnergy(this.getBossState())));
    const totalPay = Math.round(baseFare + tip);

    this.profile.money += totalPay;
    this.profile.totalEarned += totalPay;
    this.sessionEarned += totalPay;
    this.sessionTips += tip;
    this.tripsCompleted++;
    this.fleetRideCompleted = true;
    this.careerTripCompleted = true;
    this.ridesSinceNegotiation++;
    if (isLostItemReturn) {
      this.sessionLostItemsReturned++;
      this.profile.lostItemsReturned = (this.profile.lostItemsReturned ?? 0) + 1;
      this.ridesSinceLostItem = 0;
    } else {
      this.ridesSinceLostItem++;
      if (ride.missionKind && ride.missionKind !== 'standard') {
        this.sessionSpecialRides++;
      }
    }

    const xpGain = isLostItemReturn
      ? 55
      : 35 + Math.round(ride.distanceKm * 12) + (ride.chattedCount > 0 ? 15 : 0);
    const prevLevel = this.profile.tagLevel;
    this.profile.xp += xpGain;

    // Advance recurring passenger storyline progression & grant chapter/finale rewards!
    const completedStory = getStoryChapterById(ride.storyId, ride.storyChapter);
    let storyRewardMoney = 0;
    if (completedStory) {
      if (!this.profile.storyProgress) this.profile.storyProgress = {};
      const prevDone = this.profile.storyProgress[completedStory.story.id] ?? 0;
      if (completedStory.chapter.chapter > prevDone) {
        this.profile.storyProgress[completedStory.story.id] = completedStory.chapter.chapter;
        storyRewardMoney = completedStory.chapter.rewardMoney;
        this.profile.money += storyRewardMoney;
        this.profile.totalEarned += storyRewardMoney;
        this.sessionEarned += storyRewardMoney;
        this.profile.xp += completedStory.chapter.rewardXp;
        this.emitFloat(`★ HİKAYE +₺${storyRewardMoney}`, this.playerX, this.playerZ, '#ffe04d');
        setTimeout(() => {
          this.callbacks.onToast(completedStory.chapter.completionToast, 'gold');
        }, 900);
      }
    }

    const newLevelInfo = computeTagLevel(this.profile.xp);
    this.profile.tagLevel = newLevelInfo.level;

    // Save Rich Persistent Conversation Memory for this recurring customer!
    const prevMem = this.profile.conversationMemory[ride.archetype.id];
    const finalMood: PortraitMood = ride.satisfaction >= 74 ? 'happy' : ride.satisfaction < 48 ? 'annoyed' : 'neutral';
    this.profile.conversationMemory[ride.archetype.id] = {
      ridesCount: (prevMem?.ridesCount ?? 0) + 1,
      lastTopics: Array.from(new Set([...(prevMem?.lastTopics ?? []), ...ride.sessionTopics])).slice(-5),
      lastMood: finalMood,
      lastTip: tip,
      lastDistrict: ride.dropoffDistrict,
      lastWeather: this.weather,
    };

    const wasDelayed = Boolean(
      ride.estimatedArrivalSec && (ride.elapsedRideSec ?? 0) > ride.estimatedArrivalSec + 3
    );
    const starEval = computeRideStarRating({
      satisfaction: ride.satisfaction,
      crashCount: ride.crashCount ?? 0,
      hardBrakeCount: ride.hardBrakeCount ?? 0,
      chattedCount: ride.chattedCount,
      wasDelayed,
      requestStatus: ride.passengerRequest?.status,
      negotiationStatus: ride.negotiation?.status,
      isLostItemReturn,
    });
    ride.rideStarRating = starEval.stars;
    const memory = this.profile.conversationMemory[ride.archetype.id];
    memory.lastStars = starEval.stars;
    memory.favoriteStops = [ride.dropoffDistrict, ...(prevMem?.favoriteStops ?? []).filter(d => d !== ride.dropoffDistrict)].slice(0, 3);
    if (this.sessionMode === 'career' && !isLostItemReturn) {
      const {record, bonus} = recordTrip(this.career, this.profile.careerRecord, {
        km: ride.distanceKm, tip, fare: baseFare, safe: !ride.crashCount,
        returning: !!prevMem?.ridesCount, punctual: !wasDelayed, stars: starEval.stars, district: ride.dropoffDistrict,
      });
      this.profile.careerRecord = record;
      if (bonus) {
        this.profile.money += bonus;
        this.profile.totalEarned += bonus;
        this.sessionEarned += bonus;
        this.emitFloat(`GÖREV +₺${bonus}`, this.playerX, this.playerZ + 4, '#ffe04d');
      }
    }
    this.sessionRatingSum += starEval.stars;
    this.sessionRatingCount += 1;
    this.ridesSinceTagCancel++;
    this.recentReviewNote = `${ride.archetype.name} (★ ${starEval.stars.toFixed(1)}): "${starEval.reviewLine}"`;

    // Persist lightweight passenger reviews per career (most recent 6!)
    if (!Array.isArray(this.profile.recentReviews)) this.profile.recentReviews = [];
    const customReviewComment =
      ride.career === 'tag' && ride.isVipTransfer && starEval.stars >= 4.5
        ? 'VIP transfer konforu kusursuzdu, araç tertemizdi — 5 yıldız!'
        : ride.career === 'tag' && ride.isRecurringCustomer && starEval.stars >= 4.4
        ? 'Müdavimi oldum, her seferinde aynı güler yüz ve güvenli sürüş!'
        : starEval.reviewLine;
    this.profile.recentReviews.unshift({
      passengerName: ride.archetype.name,
      stars: starEval.stars,
      comment: customReviewComment,
      category: ride.vehicleCategory,
      isVip: ride.isVipTransfer,
    });
    if (this.profile.recentReviews.length > 6) {
      this.profile.recentReviews = this.profile.recentReviews.slice(0, 6);
    }

    // Smooth persistent 1–5 star weighted rolling average per career (Taxi & TAG strictly isolated!)
    const prevTagTier = ride.career === 'tag' ? this.getActiveTagDriverTier() : null;
    if (ride.career === 'taxi') {
      this.profile.taxiTrips++;
      const prevCount = this.profile.taxiRatingCount ?? Math.max(0, this.profile.taxiTrips - 1);
      const weight = Math.min(18, Math.max(2, prevCount));
      const nextRating = (this.profile.taxiReputation * weight + starEval.stars) / (weight + 1);
      this.profile.taxiReputation = Number(Math.max(1, Math.min(5, nextRating)).toFixed(2));
      this.profile.taxiRatingCount = prevCount + 1;
    } else {
      this.profile.tagTrips++;
      const prevCount = this.profile.tagRatingCount ?? Math.max(0, this.profile.tagTrips - 1);
      const weight = Math.min(18, Math.max(2, prevCount));
      const nextRating = (this.profile.tagReputation * weight + starEval.stars) / (weight + 1);
      this.profile.tagReputation = Number(Math.max(1, Math.min(5, nextRating)).toFixed(2));
      this.profile.tagRatingCount = prevCount + 1;

      // TAG Daily Completed-Ride Bonus Milestones (3 / 6 / 10 rides!)
      for (const m of TAG_DAILY_MILESTONES) {
        if (this.tripsCompleted >= m.target && !this.tagDailyMilestonesClaimed.includes(m.target)) {
          this.tagDailyMilestonesClaimed.push(m.target);
          this.tagDailyBonusEarned += m.reward;
          this.profile.money += m.reward;
          this.profile.totalEarned += m.reward;
          this.sessionEarned += m.reward;
          this.emitFloat(`🏆 GÜNLÜK BONUS +₺${m.reward}`, this.playerX, this.playerZ, '#3bf279');
          setTimeout(() => {
            this.callbacks.onToast(
              `TAG Günlük Hedef (${m.target} sefer) tamamlandı! +₺${m.reward} bonus hesabına yattı!`,
              'green'
            );
          }, 1100);
        }
      }

      // TAG Driver Tier Promotion (Bronz → Gümüş → Altın → Elmas)
      const nextTagTier = this.getActiveTagDriverTier();
      if (prevTagTier && nextTagTier.id !== prevTagTier.id) {
        setTimeout(() => {
          this.callbacks.onToast(
            `TAG KADEME ATLANDI! Yeni seviyen: ${nextTagTier.label} (+%${nextTagTier.fareBonusPct} tarife primi)!`,
            'gold'
          );
        }, 1800);
      }
    }

    // Occasionally schedule a realistic Lost-Property mission (~10s after dropoff, strict anti-repeat cooldown!)
    if (
      !isLostItemReturn &&
      !this.pendingLostItem &&
      this.tripsCompleted >= 2 &&
      this.ridesSinceLostItem >= 3 &&
      Math.random() < 0.34
    ) {
      const tpl = LOST_ITEM_TEMPLATES[Math.floor(Math.random() * LOST_ITEM_TEMPLATES.length)];
      const rewardAmount =
        tpl.minReward + Math.round((Math.random() * (tpl.maxReward - tpl.minReward)) / 5) * 5;
      this.pendingLostItem = {
        triggerAtSec: this.elapsedSec + 10,
        arch: ride.archetype,
        item: {
          kind: tpl.kind,
          label: tpl.label,
          rewardAmount,
          ownerName: ride.archetype.name,
        },
        dropDistrict: ride.dropoffDistrict,
        dropX: ride.dropoffX,
        dropZ: ride.dropoffZ,
      };
      this.ridesSinceLostItem = 0;
    }

    this.persistShiftSnapshot();
    this.callbacks.onProfileChanged(this.profile);

    sound.playCash();
    this.emitFloat(`+₺${totalPay}`, this.playerX, this.playerZ, '#3bf279');

    const farewellBase =
      ride.satisfaction >= 75
        ? ride.archetype.dropoffHappy
        : ride.satisfaction >= 48
        ? ride.archetype.dropoffNeutral
        : ride.archetype.dropoffGrumpy;
    const farewell = `${requestFarewellNote}${farewellBase}`;

    const tipStr = tip > 0 ? ` (Bahşiş +₺${tip})` : '';
    this.callbacks.onToast(`${destName} teslim +₺${totalPay}${tipStr}`, 'green');

    if (newLevelInfo.level > prevLevel) {
      setTimeout(() => {
        this.callbacks.onToast(`SEVİYE ATLADIN! Seviye ${newLevelInfo.level}: ${newLevelInfo.title}!`, 'gold');
      }, 1500);
    }

    const finishedRide = ride;
    this.activeRide = null;
    this.syncCabinAudioState();
    this.activeRoute = [];
    this.trimmedRoute = [];
    this.activeRouteDistanceKm = 0;
    this.gpsState = null;
    this.lastRouteDestKey = '';
    if (this.career === 'taxi') this.spawnWaitingPassenger(false);
    else this.populateTagOffers(this.getDesiredTagOfferCount());
    this.pushHudSnapshot();

    // Always open a satisfaction-based authentic Ankara Turkish farewell conversation upon arrival
    // (or, very rarely with >= 6 rides cooldown, a peaceful/negotiable passenger dispute event!)
    if (this.dialogueActive) {
      this.closeDialogue();
    }
    this.ridesSinceDispute++;
    const disputeChance = finishedRide.satisfaction < 45 ? 0.14 : 0.055;
    const triggerRareDispute =
      !finishedRide.lostItem &&
      !finishedRide.storyId &&
      this.tripsCompleted >= 3 &&
      this.ridesSinceDispute >= 6 &&
      Math.random() < disputeChance;

    if (triggerRareDispute) {
      this.ridesSinceDispute = 0;
      this.openPassengerDisputeDialogue({
        arch: finishedRide.archetype,
        destName,
        career: finishedRide.career,
        baseFare,
        rideStars: starEval.stars,
      });
    } else {
      this.openFarewellDialogue({
        arch: finishedRide.archetype,
        destName,
        career: finishedRide.career,
        satisfaction: finishedRide.satisfaction,
        wasDelayed,
        baseFare,
        tip,
        totalPay,
        storyRewardMoney,
        storyToast: completedStory?.chapter.completionToast,
        farewellLine: farewell,
        rideStars: starEval.stars,
        reviewLine: starEval.reviewLine,
        lostItem: finishedRide.lostItem,
      });
    }
  }

  private updateRivalEncounter(dt: number): void {
    if (!this.rival) {
      if (this.elapsedSec >= this.nextRivalCheckSec && !this.dialogueActive) {
        // Taxi career: moderately higher TAG arcade pursuit availability; TAG career: calm non-overwhelming pacing (never simultaneous!)
        const chance =
          this.career === 'tag'
            ? this.difficulty === 'hard'
              ? 0.42
              : this.difficulty === 'easy'
              ? 0.24
              : 0.32
            : this.difficulty === 'hard'
            ? 0.62
            : this.difficulty === 'easy'
            ? 0.48
            : 0.56;
        this.nextRivalCheckSec = this.elapsedSec + (this.career === 'tag' ? 140 : 65);
        if (Math.random() < chance) {
          this.triggerRivalEncounter();
        }
      }
      return;
    }

    const riv = this.rival;
    riv.timeRemaining -= dt;

    // Arcade Taxi-mode open-world TAG chase: visually spot the roaming green TAG car, chase & catch it directly for cash!
    if (riv.kind === 'taxi_catch_tag') {
      const distBefore = Math.hypot(this.playerX - riv.carX, this.playerZ - riv.carZ);
      const isBeingChased = distBefore < 52;
      const cruiseSpeed = isBeingChased
        ? this.difficulty === 'hard'
          ? 15.6
          : this.difficulty === 'easy'
          ? 11.2
          : 13.4
        : 9.2;

      const edge = OSM_EDGES[this.tagCarEdgeId];
      if (edge && edge.length > 0.5) {
        this.tagCarT += (cruiseSpeed * dt) / Math.max(4, edge.length);
        if (this.tagCarT >= 1) {
          const arrivedNode = this.tagCarForward ? edge.v : edge.u;
          const prevNode = this.tagCarForward ? edge.u : edge.v;
          const adj = OSM_ADJ[arrivedNode] ?? [];
          let bestNb = adj[0];
          let bestScore = -Infinity;
          for (let i = 0; i < adj.length; i++) {
            const nb = adj[i];
            if (nb.to === prevNode && adj.length > 1) continue;
            const nextPos = OSM_NODES[nb.to];
            if (!nextPos) continue;
            const dFromPlayer = Math.hypot(nextPos.x - this.playerX, nextPos.z - this.playerZ);
            // When chased, prefer roads leading away from the taxi while staying on major streets; otherwise cruise naturally
            const score = (isBeingChased ? dFromPlayer * 0.45 : -Math.abs(dFromPlayer - 65) * 0.25) + Math.random() * 24;
            if (score > bestScore) {
              bestScore = score;
              bestNb = nb;
            }
          }
          if (bestNb) {
            const nextEdge = OSM_EDGES[bestNb.edgeId];
            if (nextEdge) {
              this.tagCarEdgeId = bestNb.edgeId;
              this.tagCarForward = nextEdge.u === arrivedNode;
              this.tagCarT = 0.02;
            }
          } else {
            this.tagCarForward = !this.tagCarForward;
            this.tagCarT = 0.05;
          }
        }

        const curEdge = OSM_EDGES[this.tagCarEdgeId] ?? edge;
        const u = this.tagCarForward ? curEdge.u : curEdge.v;
        const v = this.tagCarForward ? curEdge.v : curEdge.u;
        const na = OSM_NODES[u];
        const nb = OSM_NODES[v];
        if (na && nb) {
          const ang = Math.atan2(nb.x - na.x, nb.z - na.z);
          const laneOff = Math.min(3.1, Math.max(1.6, curEdge.width * 0.22));
          const targetX = na.x + (nb.x - na.x) * this.tagCarT - Math.cos(ang) * laneOff;
          const targetZ = na.z + (nb.z - na.z) * this.tagCarT + Math.sin(ang) * laneOff;
          let adiff = ang - riv.carAngle;
          while (adiff > Math.PI) adiff -= Math.PI * 2;
          while (adiff < -Math.PI) adiff += Math.PI * 2;
          riv.carAngle += adiff * Math.min(1, dt * 8);
          riv.carX += (targetX - riv.carX) * Math.min(1, dt * 10);
          riv.carZ += (targetZ - riv.carZ) * Math.min(1, dt * 10);
        }
      }

      const dist = Math.hypot(this.playerX - riv.carX, this.playerZ - riv.carZ);
      // Fair non-contact separation cushion: never allow vehicle contact or ramming!
      if (dist > 0.01 && dist < 7.5) {
        const nx = (riv.carX - this.playerX) / dist;
        const nz = (riv.carZ - this.playerZ) / dist;
        const push = (7.5 - dist) * 0.65;
        riv.carX += nx * push;
        riv.carZ += nz * push;
      }
      riv.distanceMeters = Math.max(0, Math.round(dist * 1.4));

      // Balanced non-contact pursuit lock: stay within fair tracking range (<= 24u) for ~3.6s — no instant capture!
      const prevProg = riv.captureProgress ?? 0;
      if (dist <= 24.0) {
        riv.captureProgress = Math.min(100, prevProg + dt * 28);
      } else if (dist > 28.0) {
        riv.captureProgress = Math.max(0, prevProg - dt * 14);
      } else {
        riv.captureProgress = prevProg;
      }
      riv.tension = Math.round(riv.captureProgress ?? 0);

      if ((riv.captureProgress ?? 0) >= 100) {
        const bonus = riv.rewardAmount ?? 150;
        this.profile.money += bonus;
        this.profile.totalEarned += bonus;
        this.sessionEarned += bonus;
        this.profile.xp += 45;
        this.profile.rivalsEscaped++;
        saveProfile(this.profile);
        this.callbacks.onProfileChanged(this.profile);
        sound.playCash();
        this.emitFloat(`TAG TAKİP +₺${bonus}`, riv.carX, riv.carZ, '#28f085');
        this.callbacks.onToast(`TAG takibi tamamlandı! +₺${bonus} ödül`, 'gold');
        this.rival = null;
        this.rivalProfile = null;
        this.tagCarEdgeId = -1;
        this.nextRivalCheckSec = this.elapsedSec + 75;
        this.pushHudSnapshot();
        return;
      }

      // Quietly despawn if time runs out or player drives far away (no popup, no penalty, preserves active passenger!)
      if (riv.timeRemaining <= 0 || dist > 230) {
        this.rival = null;
        this.rivalProfile = null;
        this.tagCarEdgeId = -1;
        this.nextRivalCheckSec = this.elapsedSec + 60;
        this.pushHudSnapshot();
      }
      return;
    }

    const dx = this.playerX - riv.carX;
    const dz = this.playerZ - riv.carZ;
    const dist = Math.hypot(dx, dz) || 1;
    const desiredAngle = Math.atan2(dx, dz);
    let diff = desiredAngle - riv.carAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    riv.carAngle += diff * Math.min(1, dt * 5.2);

    const rivalBaseSpeed = this.difficulty === 'hard' ? 18.4 : this.difficulty === 'easy' ? 14.2 : 16.4;
    // Fair non-contact pursuit: keep a safe 8.5u gap so the rival taxi never rams or traps the TAG sedan!
    const approachSpeed = dist < 9.5 ? Math.max(0, Math.abs(this.playerSpeed) * 0.85) : dist > 45 ? rivalBaseSpeed * 1.1 : rivalBaseSpeed;
    if (dist > 8.5) {
      riv.carX += Math.sin(riv.carAngle) * approachSpeed * dt;
      riv.carZ += Math.cos(riv.carAngle) * approachSpeed * dt;
    } else if (dist > 0.01) {
      riv.carX -= (dx / dist) * (8.5 - dist) * 0.6;
      riv.carZ -= (dz / dist) * (8.5 - dist) * 0.6;
    }

    if (this.elapsedSec - riv.lastTauntTime > 12.0 && this.rivalProfile) {
      riv.lastTauntTime = this.elapsedSec;
      sound.playHorn(true);
    }

    if (dist < 16) {
      riv.tension += dt * (this.difficulty === 'hard' ? 20 : this.difficulty === 'easy' ? 12 : 16);
    } else if (dist < 26) {
      riv.tension += dt * 4.5;
    } else {
      riv.tension = Math.max(0, riv.tension - dt * 12);
    }

    // Reached Safe Zone -> Escaped! (TAG passenger & active trip ALWAYS preserved!)
    const safeDist = Math.hypot(this.playerX - riv.safeZoneX, this.playerZ - riv.safeZoneZ);
    if (safeDist < 15 || riv.timeRemaining <= 0) {
      const rp = this.rivalProfile ?? RIVAL_PROFILES[0];
      const bonus = 95;
      this.profile.money += bonus;
      this.profile.totalEarned += bonus;
      this.sessionEarned += bonus;
      this.profile.xp += 45;
      this.profile.rivalsEscaped++;
      saveProfile(this.profile);
      this.callbacks.onProfileChanged(this.profile);
      sound.playCash();
      this.emitFloat(`KAÇIŞ +₺${bonus}`, this.playerX, this.playerZ, '#28f085');
      this.rival = null;
      this.rivalProfile = null;
      this.nextRivalCheckSec = this.elapsedSec + 125;
      this.callbacks.onRivalOutcome({
        won: true,
        title: 'GÜVENLİ BÖLGEYE ULAŞTIN!',
        message: rp.escapedMessage,
        bonusOrFine: bonus,
        rival: rp,
      });
      this.pushHudSnapshot();
      return;
    }

    // Tension reached 100% -> Small humorous fine ONLY; ALWAYS preserve active TAG passenger & trip!
    if (riv.tension >= 100) {
      const rp = this.rivalProfile ?? RIVAL_PROFILES[0];
      const fine = 45;
      sound.playHorn(true);
      this.recordExpense('fines', fine, 'Durak Çayı', '#ff5959');
      this.rival = null;
      this.rivalProfile = null;
      this.nextRivalCheckSec = this.elapsedSec + 125;
      this.callbacks.onRivalOutcome({
        won: false,
        title: this.activeRide ? `${rp.caughtTitle} · Yolculuğun devam ediyor!` : rp.caughtTitle,
        message: rp.caughtMessage,
        bonusOrFine: -fine,
        rival: rp,
      });
      this.pushHudSnapshot();
    }
  }

  private triggerRivalEncounter(): void {
    // Strictly prevent simultaneous rivalry encounters!
    if (this.rival || this.dialogueActive) return;
    const rp = RIVAL_PROFILES[Math.floor(Math.random() * RIVAL_PROFILES.length)];
    this.rivalProfile = rp;

    const sortedZones = [...SAFE_ZONES].sort(
      (a, b) =>
        Math.abs(Math.hypot(a.x - this.playerX, a.z - this.playerZ) - 165) -
        Math.abs(Math.hypot(b.x - this.playerX, b.z - this.playerZ) - 165)
    );
    const sz = sortedZones[0];

    const spawnAngle = this.playerAngle + Math.PI;
    const rawRx = Math.max(WORLD_MIN_X + 20, Math.min(WORLD_MAX_X - 20, this.playerX + Math.sin(spawnAngle) * 24));
    const rawRz = Math.max(WORLD_MIN_Z + 20, Math.min(WORLD_MAX_Z - 20, this.playerZ + Math.cos(spawnAngle) * 24));
    const snappedR = getNearestRoadSegment(rawRx, rawRz);
    const rx = snappedR.projX;
    const rz = snappedR.projZ;

    // In Taxi mode: spawn a visible roaming white TAG sedan at a fair distance (>= 46u) — NO instant capture, NO popup!
    if (this.career === 'taxi') {
      const eid = this.pickNearbyOsmEdge(46, 95);
      const edge = OSM_EDGES[eid];
      const spawnX = edge ? edge.mx : rx;
      const spawnZ = edge ? edge.mz : rz;
      const spawnAng = edge ? edge.angle : this.playerAngle;
      const rewardAmount = this.difficulty === 'hard' ? 185 : this.difficulty === 'easy' ? 120 : 150;
      const tagRivalName = `Beyaz TAG Aracı`;

      this.tagCarEdgeId = eid;
      this.tagCarForward = Math.random() > 0.5;
      this.tagCarT = 0.5;

      this.rival = {
        active: true,
        kind: 'taxi_catch_tag',
        isTagRival: true,
        rivalName: tagRivalName,
        rivalTitle: 'Ankara TAG Aracı',
        rivalPortrait: rp.portrait,
        carX: spawnX,
        carZ: spawnZ,
        carAngle: spawnAng,
        rewardAmount,
        distanceMeters: Math.round(Math.hypot(spawnX - this.playerX, spawnZ - this.playerZ) * 1.4),
        captureProgress: 0,
        tension: 0,
        safeZoneX: spawnX,
        safeZoneZ: spawnZ,
        safeZoneName: '',
        timeRemaining: 58,
        openingLine: '',
        lastTauntTime: this.elapsedSec,
      };
      this.callbacks.onToast(`Yakında TAG aracı göründü · Yakın takipte kal (+₺${rewardAmount})`, 'gold');
      this.pushHudSnapshot();
      return;
    }

    // In TAG mode: fair non-contact arcade pursuit toward Safe Zone with compact HUD indicator (NO blocking popup, NO friendly chat!)
    const farSpawnAngle = this.playerAngle + Math.PI;
    const rawTagRx = Math.max(WORLD_MIN_X + 20, Math.min(WORLD_MAX_X - 20, this.playerX + Math.sin(farSpawnAngle) * 42));
    const rawTagRz = Math.max(WORLD_MIN_Z + 20, Math.min(WORLD_MAX_Z - 20, this.playerZ + Math.cos(farSpawnAngle) * 42));
    const snappedTagR = getNearestRoadSegment(rawTagRx, rawTagRz);

    this.rival = {
      active: true,
      kind: 'tag_vs_taxi',
      isTagRival: false,
      rivalName: rp.name,
      rivalTitle: rp.title,
      rivalPortrait: rp.portrait,
      carX: snappedTagR.projX,
      carZ: snappedTagR.projZ,
      carAngle: this.playerAngle,
      tension: 18,
      safeZoneX: sz.x,
      safeZoneZ: sz.z,
      safeZoneName: sz.name,
      timeRemaining: 28,
      openingLine: '',
      lastTauntTime: this.elapsedSec,
    };

    sound.playRivalAlert();
    this.callbacks.onToast(`Rakip taksi peşinde! Güvenli bölge: ${sz.name}`, 'red');
    this.pushHudSnapshot();
  }

  private isRushHour(): boolean {
    const hr = (this.timeMinutes % 1440) / 60;
    return (hr >= 6.0 && hr <= 9.5) || (hr >= 17.0 && hr <= 20.5);
  }

  private getTrafficLabel(): string {
    const act = getTimeOfDayActivity(this.timeMinutes);
    if (this.weather === 'snow_heavy' || this.weather === 'fog') return 'temkinli';
    if (this.activeEvent && this.activeEvent.trafficBoost >= 0.25) return 'yoğun';
    return act.shortLabel;
  }

  private getBossState(): BossCareerState {
    if (!this.profile.boss) {
      this.profile.boss = hydrateBossState(this.career, this.profile.careers?.[this.career]?.boss);
    }
    return this.profile.boss;
  }

  private checkTimeAndExpenseEvents(prevMin: number, curMin: number): void {
    const prevHr = Math.floor(prevMin / 60);
    const curHr = Math.floor(curMin / 60);
    if (prevHr === curHr) return;

    const boss = this.getBossState();

    // Start charging recurring Taxi fees after the first completed trip of this career.
    if (this.career === 'taxi' && this.careerTripCompleted) {
      const hrDiffPlate = curHr >= this.lastPlateRentalHour ? curHr - this.lastPlateRentalHour : curHr + 24 - this.lastPlateRentalHour;
      if (hrDiffPlate >= 3) {
        this.lastPlateRentalHour = curHr;
        if (!boss.ownsTaxiLicense) {
          const plateFee = affordableOperatingFee(this.profile.money, TAXI_PLATE_FEES[this.difficulty]);
          this.recordExpense('plateRental', plateFee, 'Plaka Kirası', '#ff926b');
          if (plateFee > 0) this.callbacks.onToast(`Taksi Vardiya Plaka Kirası ödendi (-₺${plateFee}).`, 'gold');
        }
      }
      const hrDiffStand = curHr >= this.lastStandFeeHour ? curHr - this.lastStandFeeHour : curHr + 24 - this.lastStandFeeHour;
      if (hrDiffStand >= 4) {
        this.lastStandFeeHour = curHr;
        if (boss.businessLevel < 1) {
          const standFee = affordableOperatingFee(this.profile.money, TAXI_STAND_FEE);
          this.recordExpense('standFee', standFee, 'Durak Aidatı', '#ffad6b');
          if (standFee > 0) this.callbacks.onToast(`Niyazi Abi Durak Aidatı tahsil edildi (-₺${standFee}).`, 'dark');
        }
      }
    }

    // A fleet settlement requires a new completed trip and two in-game hours.
    const hrDiffBiz = curHr >= this.lastBusinessHour ? curHr - this.lastBusinessHour : curHr + 24 - this.lastBusinessHour;
    if (hrDiffBiz >= 2 && this.fleetRideCompleted) {
      this.fleetRideCompleted = false;
      this.lastBusinessHour = curHr;
      const settlement = computeBusinessShiftSettlement(
        this.career,
        boss,
        this.profile.unlockedVehicles,
        this.getActiveVehicle().id
      );
      if (settlement.activeDrivers > 0 && settlement.net > 0) {
        this.profile.money += settlement.net;
        this.profile.totalEarned += settlement.net;
        this.sessionEarned += settlement.net;
        boss.businessTotalNet += settlement.net;
        for (const driver of boss.hiredDrivers) {
          driver.totalEarned += settlement.netByDriver.get(driver) ?? 0;
        }
        this.persistShiftSnapshot();
        this.callbacks.onProfileChanged(this.profile);
        const bizLabel = this.career === 'taxi' ? 'Durak Filosu' : 'Şirket Filosu';
        this.callbacks.onToast(
          `🏢 ${bizLabel}: +₺${settlement.net} net (${settlement.activeDrivers} şoför · brüt ₺${settlement.gross})`,
          'gold'
        );
      }
    }

    // Living Ankara 7-window dynamic day/night traffic & regional demand transitions (Taxi & TAG parity!)
    const baseTraffic = this.difficulty === 'easy' ? 13 : this.difficulty === 'hard' ? 22 : 18;
    const act = getTimeOfDayActivity(this.timeMinutes);
    if (act.id !== this.lastTimePhaseId) {
      this.lastTimePhaseId = act.id;
      const desiredTraffic = Math.max(8, Math.min(25, baseTraffic + act.trafficDelta));
      this.syncTrafficPool(desiredTraffic);
      if (this.career === 'tag') {
        this.refreshTagDemandZones(true);
      }
      const radioPrefix = this.career === 'taxi' ? '📻 Durak Telsizi: ' : '📱 TAG Bölge Raporu: ';
      this.callbacks.onToast(`${radioPrefix}${act.label} başladı!`, act.demandMult >= 1.2 ? 'gold' : 'dark');
    }
  }

  private updateRoadEvents(): void {
    if (this.activeEvent && this.elapsedSec >= this.activeEvent.endsAt) {
      this.activeEvent = null;
    }
    if (!this.activeEvent && this.elapsedSec >= this.nextEventSec) {
      const hr = Math.floor((this.timeMinutes % 1440) / 60);
      const freshPool = ROAD_EVENTS.filter((e) => !this.recentEventIds.includes(e.id));
      const basePool = freshPool.length > 0 ? freshPool : ROAD_EVENTS;
      const hourMatched = basePool.filter((e) => {
        const pref = (e as { preferredHours?: [number, number] }).preferredHours;
        return !pref || (hr >= pref[0] && hr <= pref[1]);
      });
      const pool = hourMatched.length > 0 ? hourMatched : basePool;
      const ev = pool[Math.floor(Math.random() * pool.length)];
      this.recentEventIds.push(ev.id);
      if (this.recentEventIds.length > Math.min(5, ROAD_EVENTS.length - 1)) {
        this.recentEventIds.shift();
      }
      this.activeEvent = { ...ev, endsAt: this.elapsedSec + 62 };
      this.nextEventSec = this.elapsedSec + 96;
      if (this.career === 'tag') {
        this.refreshTagDemandZones(true);
      }
      const prefix = this.career === 'taxi' ? '📻 ' : '📱 ';
      this.callbacks.onToast(`${prefix}${ev.title} ${ev.description}`, 'gold');
    }
  }

  private updateRoadworks(): void {
    let changed = false;
    for (let i = this.activeRoadworks.length - 1; i >= 0; i--) {
      if (this.elapsedSec >= this.activeRoadworks[i].endsAt) {
        const expired = this.activeRoadworks.splice(i, 1)[0];
        changed = true;
        this.callbacks.onToast(`✅ ${expired.roadName} yol çalışması tamamlandı, trafik açıldı.`, 'dark');
      }
    }

    if (this.activeRoadworks.length < 2 && this.elapsedSec >= this.nextRoadworkSec) {
      const dest = this.getCurrentDestinationVisual();
      const cand = findSafeRoadworkEdge({
        playerX: this.playerX,
        playerZ: this.playerZ,
        existingBlocked: this.getBlockedRoadworkEdgeIds(),
        activeDestX: dest?.x,
        activeDestZ: dest?.z,
      });
      if (cand) {
        const dist = getDistrictAtPosition(cand.mx, cand.mz);
        const rw: ActiveRoadwork = {
          id: `rw_${this.nextEntityId++}`,
          edgeId: cand.id,
          x: cand.mx,
          z: cand.mz,
          angle: cand.angle,
          roadName: cand.name || `${dist.shortName} Caddesi`,
          district: dist.id,
          label: 'Geçici Yol Çalışması',
          kind: 'roadwork',
          endsAt: this.elapsedSec + 80 + Math.random() * 25,
        };
        this.activeRoadworks.push(rw);
        changed = true;
        this.callbacks.onToast(`🚧 ${rw.roadName} (${dist.shortName}) geçici yol çalışması — GPS alternatif rota çiziyor.`, 'gold');
      }
      this.nextRoadworkSec = this.elapsedSec + 58 + Math.random() * 26;
    }

    if (changed) {
      // Force GPS to immediately compute a clean detour around any newly blocked/unblocked edge
      this.lastRouteDestKey = '';
    }

    // Occasional peaceful ambient Ankara city notices (bus stops, markets, district pulse)
    if (this.elapsedSec >= this.nextAmbientNoticeSec && !this.dialogueActive) {
      this.nextAmbientNoticeSec = this.elapsedSec + 78 + Math.random() * 34;
      const pick = AMBIENT_CITY_NOTICES[Math.floor(Math.random() * AMBIENT_CITY_NOTICES.length)];
      if (pick) {
        this.callbacks.onToast(pick.text, 'dark');
      }
    }
  }

  private finishQuickDay(): void {
    if (this.shiftCompleted) return;
    this.shiftCompleted = true;
    this.cancelDriveInService();
    this.paused = true;
    const boss = this.getBossState();
    const homeProp = boss.homePropertyId ? getPropertyById(boss.homePropertyId) : undefined;
    if (this.careerTripCompleted && homeProp && Math.hypot(this.playerX - homeProp.x, this.playerZ - homeProp.z) <= 90) {
      this.profile.money += 40;
      this.profile.totalEarned += 40;
      this.sessionEarned += 40;
      this.callbacks.onToast(`🏠 ${homeProp.name} önünde mesaiyi bitirdin (+₺40 dinlenme bonusu)!`, 'gold');
    }
    // The day is over: pay today's rent and sleep until the next morning (a home restores far more).
    this.chargeDailyRent();
    const bed = getDriverHomes(boss).map(homeRestSpot).sort((a, b) => b.perHour - a.perHour)[0] ?? { ...CAR_REST, cap: 80 };
    boss.energy = restQuote(bed, getEnergy(boss), 10).energyAfter;

    const summary = this.getShiftSummaryReport();
    const score = Math.max(0, summary.netProfit);

    const entry = {
      username: this.profile.username,
      score,
      career: this.career,
      trips: this.tripsCompleted,
      date: new Date().toLocaleDateString('tr-TR'),
    };
    this.profile.highScores.push(entry);
    this.profile.highScores.sort((a, b) => b.score - a.score);
    this.profile.highScores = this.profile.highScores.slice(0, 8);
    this.profile.savedShift = null;
    saveProfile(this.profile);
    this.callbacks.onProfileChanged(this.profile);

    this.callbacks.onDayEnd(summary);
  }

  private getCurrentDestinationVisual(): { x: number; z: number; color: string } | null {
    if (this.activeRide) {
      if (this.activeRide.phase === 'going_to_pickup') {
        // TAG Pickup Location: GREEN marker!
        this.tmpDest.x = this.activeRide.pickupX;
        this.tmpDest.z = this.activeRide.pickupZ;
        this.tmpDest.color = '#22d970';
        return this.tmpDest;
      }
      // Final Passenger Destination (both Taxi & TAG): RED marker!
      this.tmpDest.x = this.activeRide.dropoffX;
      this.tmpDest.z = this.activeRide.dropoffZ;
      this.tmpDest.color = '#ff3b30';
      return this.tmpDest;
    }
    if (this.customNavTarget) {
      this.tmpDest.x = this.customNavTarget.x;
      this.tmpDest.z = this.customNavTarget.z;
      this.tmpDest.color = '#2a8cff';
      return this.tmpDest;
    }
    return null;
  }

  private emitFloat(text: string, worldX: number, worldZ: number, color: string): void {
    this.callbacks.onFloatingText({
      id: this.nextFloatId++,
      text,
      worldX,
      worldZ,
      color,
      createdAt: performance.now(),
      duration: 1250,
    });
  }

  pushHudSnapshot(): void {
    const lvl = computeTagLevel(this.profile.xp);
    const ratingInfo = this.getActiveCareerRating();
    const district = getDistrictAtPosition(this.playerX, this.playerZ);
    const activeVehHud = this.getActiveVehicle();
    const bossHud = this.getBossState();
    const curDamage = getVehicleDamage(bossHud, activeVehHud.id);
    const curFuel = getVehicleFuel(bossHud, activeVehHud.id);
    const curMaint = getVehicleMaintenance(bossHud, activeVehHud.id);
    const curClean = getVehicleCleanliness(bossHud, activeVehHud.id);
    const parkedService = this.getParkedService();
    const nearShop = parkedService?.kind === 'repair' ? parkedService.station : null;
    const nearFuel = parkedService?.kind === 'fuel' ? parkedService.station : null;
    const nearWash = parkedService?.kind === 'wash' ? parkedService.station : null;
    const estRepair = computeRepairCost(activeVehHud, curDamage, 'full', nearShop?.discountPct ?? 0).cost;

    const snap: GameHudSnapshot = {
      money: Math.round(this.profile.money),
      sessionEarned: Math.round(this.sessionEarned),
      sessionTips: Math.round(this.sessionTips),
      sessionExpenses: { ...this.sessionExpenses },
      driverRating: ratingInfo.rating,
      ratingCount: ratingInfo.count,
      tagTierLabel: this.career === 'tag' ? this.getActiveTagDriverTier().label : undefined,
      activeDemandZones: this.career === 'tag' ? this.getActiveDemandZones() : undefined,
      tagDailyBonus: this.career === 'tag' ? this.getTagDailyBonusState() : undefined,
      timeMinutes: this.timeMinutes,
      trafficLabel: this.getTrafficLabel(),
      weather: this.weather,
      career: this.career,
      sessionMode: this.sessionMode,
      currentDistrictName: district.name,
      currentRoadName: this.currentRoadName,
      activeRide: this.activeRide ? { ...this.activeRide } : null,
      customNavTarget: this.customNavTarget ? { ...this.customNavTarget } : null,
      activeRouteDistanceKm: this.activeRouteDistanceKm,
      gps: this.gpsState ? { ...this.gpsState } : null,
      discoveredLandmarksCount: this.profile.discoveredLandmarks.length,
      totalLandmarksCount: ANKARA_LANDMARKS.length,
      nitroCharge: this.nitroCharge,
      nitroActive: this.nitroActive,
      hornFlashCooldownRatio: this.getHornFlashCooldownRatio(),
      headlightFlashing: this.getHeadlightFlashIntensity() > 0.05,
      speedKmh: Math.round(Math.abs(this.playerSpeed) * 2.55),
      nearbyPassenger: this.career === 'taxi' && !this.activeRide ? this.findNearestWaitingPassenger(13.5) : null,
      nearbyFamiliarDriver: this.findNearbyConversableColleague(),
      incomingRadioCall: this.incomingRadioCall ? { ...this.incomingRadioCall } : null,
      pendingTagOffersCount: this.tagOffers.length,
      tagDemandLabel: this.getTagDemandLabel(),
      rival: this.rival ? { ...this.rival } : null,
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      tripsCompleted: this.tripsCompleted,
      tagLevel: lvl.level,
      xp: this.profile.xp,
      nextLevelXp: lvl.nextLevelXp,
      vehicleDamage: curDamage,
      vehicleHealth: Math.max(0, Math.round(100 - curDamage)),
      vehicleFuel: curFuel,
      vehicleMaintenance: curMaint,
      vehicleCleanliness: curClean,
      timePhaseLabel: getTimeOfDayActivity(this.timeMinutes).label,
      shiftAccidents: this.shiftAccidents,
      lifetimeAccidents: bossHud.lifetimeAccidents ?? 0,
      vehicleAccidents: getVehicleAccidents(bossHud, activeVehHud.id),
      estimatedRepairCost: estRepair,
      driveInService: this.driveInService ? {
        kind: this.driveInService.lot.kind,
        label: this.driveInService.label,
        progress: this.driveInService.elapsed / this.driveInService.duration,
      } : null,
      nearRepairShop: nearShop
        ? { id: nearShop.id, name: nearShop.name, district: nearShop.district, discountPct: nearShop.discountPct }
        : null,
      nearFuelStation: nearFuel
        ? { id: nearFuel.id, name: nearFuel.name, district: nearFuel.district, pricePerPct: nearFuel.pricePerPct }
        : null,
      nearCarWash: nearWash
        ? {
            id: nearWash.id,
            name: nearWash.name,
            district: nearWash.district,
            standardPrice: nearWash.standardPrice,
            fullPrice: nearWash.fullPrice,
          }
        : null,
      activeRoadworksCount: this.activeRoadworks.length,
      energy: getEnergy(bossHud),
      nearHome: this.getHomeHere(),
      roadsideAssist: this.assist
        ? { phase: this.assist.phase, label: this.assist.quote.kind === 'tow' ? 'Çekici' : 'Yol yardım', etaSec: this.assist.drive.etaSec }
        : null,
    };
    this.callbacks.onHudUpdate(snap);
  }
}
