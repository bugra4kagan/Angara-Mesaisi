export type CareerMode = 'taxi' | 'tag';
export type SessionMode = 'quick' | 'career';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type CameraViewMode = '2.5d' | '2d';
export type WeatherMood = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow_light' | 'snow_heavy' | 'ayaz';
export type AuthProviderId = 'google' | 'apple' | 'play_games';
export type CloudSyncStatus = 'offline' | 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'conflict' | 'error';
export type ConflictResolutionStrategy = 'use_local' | 'use_cloud' | 'merge_best';

export interface SaveEnvelope {
  schemaVersion: number;
  revision: number;
  updatedAt: number;
  deviceId: string;
  platform: 'android' | 'ios' | 'web';
  appVersion: string;
  profile: PlayerProfile;
}

export interface SaveConflictSummary {
  localRevision: number;
  cloudRevision: number;
  localUpdatedAt: number;
  cloudUpdatedAt: number;
  localSummary: string;
  cloudSummary: string;
  recommended: ConflictResolutionStrategy;
  localEnvelope: SaveEnvelope;
  cloudEnvelope: SaveEnvelope;
}

export interface CloudAccountState {
  mode: 'guest' | 'authenticated';
  uid: string | null;
  displayName: string | null;
  email: string | null;
  linkedProviders: AuthProviderId[];
  configured: boolean;
  online: boolean;
  status: CloudSyncStatus;
  lastSyncedAt: number | null;
  lastError: string | null;
  pendingSync: boolean;
  hasLocalSafetyBackup: boolean;
}

export type DistrictId =
  | 'kizilay'
  | 'guvenpark'
  | 'ulus'
  | 'sihhiye'
  | 'kolej'
  | 'kurtulus'
  | 'tunali'
  | 'gaziosmanpasa'
  | 'kocatepe'
  | 'bahcelievler'
  | 'besevler'
  | 'emek'
  | 'cankaya'
  | 'kecioren'
  | 'dikmen'
  | 'anitkabir'
  | 'asti'
  | 'gar'
  | 'atakule'
  | 'etlik'
  | 'mamak'
  | 'batikent'
  | 'cayyolu'
  | 'eryaman'
  | 'umitkoy'
  | 'ostim'
  | 'esenboga';

export type LandmarkModelId =
  | 'anitkabir'
  | 'atakule'
  | 'kocatepe'
  | 'ankara_kalesi'
  | 'guvenpark'
  | 'guven_aniti'
  | 'ulus_zafer'
  | 'hitit_gunesi'
  | 'ankara_gari'
  | 'asti'
  | 'genclik_parki'
  | 'kugulu_park'
  | 'segmenler_parki'
  | 'tbmm'
  | 'esenboga'
  | 'hamamonu'
  | 'odtu'
  | 'armada'
  | 'ankamall'
  | 'ankara_sign'
  | 'taxi_stand';

export interface LandmarkDef {
  id: string;
  name: string;
  district: DistrictId;
  model: LandmarkModelId;
  category: 'monument' | 'park' | 'transport' | 'civic' | 'campus' | 'mall' | 'historic' | 'sign';
  description: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
  pickupX: number;
  pickupZ: number;
  pickupNode: number;
  discoveryRadius: number;
  accentColor: string;
  iconGlyph: string;
}

export interface NavRoutePoint {
  x: number;
  z: number;
  nodeId: number;
}

export interface CustomNavTarget {
  label: string;
  x: number;
  z: number;
  districtId: DistrictId;
  landmarkId?: string;
  serviceId?: string;
}

export type GpsTurnType =
  | 'straight'
  | 'slight_right'
  | 'right'
  | 'sharp_right'
  | 'slight_left'
  | 'left'
  | 'sharp_left'
  | 'u_turn'
  | 'arrive';

export interface GpsGuidanceState {
  active: boolean;
  turnType: GpsTurnType;
  instruction: string;
  destinationName: string;
  currentStreet: string;
  remainingMeters: number;
  remainingDistanceText: string;
  etaText: string;
  markerKind: 'pickup_green' | 'dropoff_red' | 'custom_blue' | 'safe_green';
  recalculating: boolean;
}

export type PersonalityType =
  | 'student'
  | 'civil_servant'
  | 'retiree'
  | 'worker'
  | 'football_fan'
  | 'tourist'
  | 'talkative'
  | 'impatient'
  | 'business'
  | 'traveler'
  | 'artist'
  | 'auntie'
  | 'night_owl'
  | 'vip';

export type PortraitMood = 'neutral' | 'happy' | 'annoyed' | 'shocked' | 'smug';

export interface CameraSettings {
  mode: CameraViewMode;
  tilt: number; // 0.18 (steep) to 1.0 (oblique)
  rotation: number; // -180 to 180 degrees
  zoom: number; // 0.55 (far) to 1.5 (close)
  followHeading: boolean;
}

export interface VoiceSettings {
  freeChatEnabled: boolean;
  ttsEnabled: boolean;
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicEnabled?: boolean;
  musicVolume?: number; // 0..1
  engineVolume?: number; // 0..1
  ambienceVolume?: number; // 0..1
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface DrivingSettings {
  steeringSensitivity: number; // 0.45 (very gentle) .. 1.50 (responsive), default 0.85
  drivingAssist: boolean; // gentle lane-following + stop/collision assist, default true
}

export interface LearnedResponse {
  trigger: string;
  reply: string;
}

export interface ExpenseLedger {
  fuel: number;
  maintenance: number;
  carWash?: number;
  homeRent?: number;
  plateRental: number; // Taxi only
  standFee: number; // Taxi only
  fines: number;
}

export interface PassengerMemoryEntry {
  ridesCount: number;
  lastTopics: string[];
  lastMood: PortraitMood;
  lastTip: number;
  lastStars?: number;
  favoriteStops?: DistrictId[];
  lastDistrict?: DistrictId;
  lastWeather?: WeatherMood;
}

export interface HighScoreEntry {
  username: string;
  score: number;
  career: CareerMode;
  trips: number;
  date: string;
}

export type TagDriverTierId = 'bronze' | 'silver' | 'gold' | 'diamond';
export type TagVehicleCategory = 'economy' | 'comfort' | 'premium';
export type VehicleClassTier = 'economy' | 'standard' | 'comfort' | 'premium' | 'luxury' | 'vip';
export type PropertyCategory =
  | 'old_apartment'
  | 'apartment'
  | 'luxury_apartment'
  | 'complex'
  | 'residence'
  | 'detached_house'
  | 'villa';

export type PropertyRoofStyle = 'tiled' | 'flat' | 'mansard' | 'gable';

export interface PropertyDef {
  id: string;
  name: string;
  district: DistrictId;
  category: PropertyCategory;
  rentPerDay: number | null; // null if purchase-only (e.g., villa)
  buyPrice: number;
  garageBonus: number;
  x: number;
  z: number;
  description: string;
  facadeColor?: string;
  roofColor?: string;
  roofStyle?: PropertyRoofStyle;
  floors?: number;
  hasGarden?: boolean;
  hasBalcony?: boolean;
}

export type CustomPlateTier = 'standard' | 'custom' | 'premium';

export interface CustomPlateRecord {
  text: string;
  tier: CustomPlateTier;
  accentHex: string;
}

export interface RepairShopDef {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  /** Orientation angle (radians) so local +Z faces the access road */
  rot?: number;
  /** Road-connected drive-in service apron center for GPS & interaction */
  entryX?: number;
  entryZ?: number;
  discountPct: number;
  description: string;
}

export interface FuelStationDef {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  /** Orientation angle (radians) so local +Z faces the access road */
  rot?: number;
  /** Road-connected forecourt pump bay center for GPS & refueling zone */
  entryX?: number;
  entryZ?: number;
  pricePerPct: number; // TL per 1% tank filled (~0.54..0.66 TL)
  description: string;
}

export interface CarWashDef {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  /** Orientation angle (radians) so local +Z faces the access road */
  rot?: number;
  /** Road-connected wash bay entrance center for GPS & interaction */
  entryX?: number;
  entryZ?: number;
  standardPrice: number;
  fullPrice: number;
  description: string;
}

export interface ActiveRoadwork {
  id: string;
  edgeId: number;
  x: number;
  z: number;
  angle: number;
  roadName: string;
  district: DistrictId;
  label: string;
  kind: 'roadwork' | 'bus_stop' | 'market';
  endsAt: number;
}

export interface TimeOfDayActivity {
  id: 'morning_commute' | 'business_shop' | 'lunch' | 'university_shop' | 'evening_rush' | 'nightlife' | 'late_night';
  label: string;
  shortLabel: string;
  trafficDelta: number;
  demandMult: number;
  fareMult: number;
  hotDistricts: DistrictId[];
  preferredPersonalities: PersonalityType[];
}

export interface HiredNpcDriver {
  id: string;
  name: string;
  career: CareerMode;
  assignedVehicleId: string;
  skill: number; // 0.85..1.35
  shiftSalary: number;
  totalEarned: number;
}

export interface BossCareerState {
  ownedPropertyIds: string[];
  rentedPropertyId: string | null;
  homePropertyId: string | null;
  extraGarageSlots: number; // standalone garage capacity upgrades (0..4)
  ownsTaxiLicense: boolean; // Taxi only: fictional 06 T license (eliminates plate rental!)
  businessLevel: number; // 0..3 (Taxi: Private Taxi Station; TAG: Private Mobility Company)
  businessName: string;
  hiredDrivers: HiredNpcDriver[];
  businessTotalNet: number;
  claimedMilestones: string[];
  customPlates: Record<string, CustomPlateRecord>; // per-vehicle custom fictional plate!
  vehicleDamage: Record<string, number>; // per-vehicle persistent 0..100 damage!
  vehicleFuel?: Record<string, number>; // per-vehicle persistent 0..100 fuel level!
  vehicleMaintenance?: Record<string, number>; // per-vehicle persistent 0..100 mechanical maintenance!
  vehicleCleanliness?: Record<string, number>; // per-vehicle persistent 0..100 exterior/interior cleanliness!
  lifetimeAccidents: number; // persistent career lifetime collision count (never reset by repairs!)
  vehicleAccidents: Record<string, number>; // per-vehicle persistent collision history!
  energy?: number; // driver energy 0..100 (older saves start rested)
  unpaidRentDays?: number; // consecutive in-game days of missed rent
}

export interface TagDriverTierInfo {
  id: TagDriverTierId;
  label: string;
  badgeColor: string;
  fareBonusPct: number;
  minTrips: number;
  minRating: number;
  nextLabel?: string;
  nextTripsNeeded?: number;
  nextRatingNeeded?: number;
  perkSummary: string;
}

export interface TagDemandZone {
  district: DistrictId;
  label: string;
  multiplier: number;
  bonusFare: number;
  reason: string;
  endsAt: number;
}

export interface PassengerReviewEntry {
  passengerName: string;
  stars: number;
  comment: string;
  category?: TagVehicleCategory;
  isVip?: boolean;
}

export interface TagDailyBonusState {
  completedToday: number;
  totalBonusEarned: number;
  milestones: Array<{ target: number; reward: number; claimed: boolean }>;
  nextTarget: number | null;
  nextReward: number;
}

export interface SavedShiftSnapshot {
  career: CareerMode;
  sessionMode: SessionMode;
  difficulty: Difficulty;
  timeMinutes: number;
  sessionEarned: number;
  sessionTips?: number;
  sessionExpenses: ExpenseLedger;
  tripsCompleted: number;
  careerTripCompleted?: boolean;
  fleetRideCompleted?: boolean;
  sessionRatingSum?: number;
  sessionRatingCount?: number;
  sessionLostItemsReturned?: number;
  sessionSpecialRides?: number;
  tagDailyMilestonesClaimed?: number[];
  tagDailyBonusEarned?: number;
  recentReviewNote?: string;
  playerX: number;
  playerZ: number;
  playerAngle: number;
}

export interface VehicleCustomizationState {
  ownedIds: string[];
  equippedRim: string;
  equippedWrap: string;
  equippedPlate: string;
  equippedRoofSign: string;
  equippedAccessory: string;
}

export interface CareerSlotData {
  money: number;
  totalEarned: number;
  totalExpenses: ExpenseLedger;
  trips: number;
  xp: number;
  level: number;
  reputation: number; // 1.0 - 5.0
  ratingCount?: number;
  lostItemsReturned?: number;
  recentReviews?: PassengerReviewEntry[];
  unlockedVehicles: string[];
  activeVehicle: string;
  discoveredDistricts: DistrictId[];
  discoveredLandmarks: string[];
  rivalsEscaped: number;
  rivalsResolvedPeacefully: number;
  conversationMemory: Record<string, PassengerMemoryEntry>;
  careerRecord?: import('../systems/careerGoals').CareerRecord;
  storyProgress: Record<string, number>;
  customization: VehicleCustomizationState;
  boss?: BossCareerState;
  savedShift: SavedShiftSnapshot | null;
  highScores: HighScoreEntry[];
}

export type RewardedAdPlacement = 'fuel_restore_25' | 'free_car_wash' | 'shift_bonus_20';

export type ConsentStatus = 'unknown' | 'accepted_non_personalized' | 'accepted_personalized' | 'declined';
export type AgeBracket = 'unknown' | 'under_13' | 'teen_13_17' | 'adult_18_plus';

export type PortraitFrameId = 'none' | 'frame_gold_crest' | 'frame_vip_emerald' | 'frame_ankara_sunset';

export interface MonetizationConsentState {
  status: ConsentStatus;
  ageBracket: AgeBracket;
  updatedAt: number;
  policyVersion: string;
}

export interface DailyRewardUsage {
  dateKey: string; // YYYY-MM-DD local date
  fuelCount: number;
  washCount: number;
  shiftBonusCount: number;
}

export interface PendingPurchaseRecord {
  productId: string;
  transactionId: string;
  platform: 'android' | 'ios' | 'sandbox';
  createdAt: number;
  status: 'pending_store_approval' | 'pending_verification';
}

export interface VerifiedReceiptAudit {
  transactionId: string;
  productId: string;
  platform: 'android' | 'ios' | 'sandbox';
  verifiedAt: number;
}

export interface MonetizationState {
  consent: MonetizationConsentState;
  dailyRewards: DailyRewardUsage;
  consumedRewardSessions: string[];
  ownedCosmeticPacks: string[];
  pendingPurchases: PendingPurchaseRecord[];
  equippedPortraitFrame: PortraitFrameId;
  verifiedReceipts: VerifiedReceiptAudit[];
}

export interface PlayerProfile {
  username: string;
  driverPortraitId?: string;
  driverAge?: number; // 18..75 used for respectful Turkish forms of address
  preferredCareer: CareerMode;
  money: number;
  totalEarned: number;
  totalExpenses: ExpenseLedger;
  taxiTrips: number;
  tagTrips: number;
  xp: number;
  tagLevel: number;
  taxiReputation: number; // 1.0 - 5.0
  tagReputation: number; // 1.0 - 5.0
  taxiRatingCount?: number;
  tagRatingCount?: number;
  lostItemsReturned?: number;
  recentReviews?: PassengerReviewEntry[];
  unlockedVehicles: string[];
  activeTaxiVehicle: string;
  activeTagVehicle: string;
  discoveredDistricts: DistrictId[];
  discoveredLandmarks: string[];
  rivalsEscaped: number;
  rivalsResolvedPeacefully: number;
  conversationMemory: Record<string, PassengerMemoryEntry>;
  careerRecord?: import('../systems/careerGoals').CareerRecord;
  storyProgress?: Record<string, number>;
  customization?: VehicleCustomizationState;
  boss?: BossCareerState;
  savedShift?: SavedShiftSnapshot | null;
  careers?: Record<CareerMode, CareerSlotData>;
  highScores: HighScoreEntry[];
  camera: CameraSettings;
  voice: VoiceSettings;
  driving: DrivingSettings;
  graphicsQuality?: GraphicsQuality;
  learnedResponses: LearnedResponse[];
  monetization?: MonetizationState;
}

export interface VehicleDef {
  id: string;
  name: string;
  plate: string;
  career: CareerMode;
  price: number;
  minTagLevel: number;
  color: string;
  accentColor: string;
  style: 'sedan' | 'hatchback' | 'sport' | 'suv' | 'vip';
  vehicleClass?: VehicleClassTier;
  tagCategory?: TagVehicleCategory;
  interiorLabel?: string;
  comfortScore?: number; // 45..100
  maintenancePerKm?: number; // TL per km maintenance profile
  fuelConsumptionPerKm?: number; // % of tank consumed per km (vehicle-specific, independent of career)
  tankCapacityL?: number; // nominal tank size in liters (42..72L) for balanced refueling cost
  topSpeed: number;
  accel: number;
  handling: number;
  nitroPower: number;
  tipBonus: number;
  description: string;
}

export interface DistrictDef {
  id: DistrictId;
  name: string;
  shortName: string;
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
  centerX: number;
  centerZ: number;
  landmarkName: string;
  description: string;
  fareMultiplier: number;
  accentColor: string;
  hasStand?: boolean;
  standName?: string;
}

export interface PortraitSpec {
  skin: string;
  hairColor: string;
  hairStyle:
    | 'short'
    | 'spiky'
    | 'bald'
    | 'curly'
    | 'long'
    | 'bob'
    | 'bun'
    | 'ponytail'
    | 'wavy'
    | 'receding';
  shirtColor: string;
  accentColor: string;
  hat?:
    | 'none'
    | 'hardhat'
    | 'flatcap'
    | 'beanie'
    | 'sunhat'
    | 'headscarf'
    | 'cap'
    | 'beret'
    | 'chef'
    | 'ghutra';
  glasses?: 'none' | 'round' | 'square' | 'sunglasses';
  facialHair?: 'none' | 'mustache' | 'handlebar' | 'beard' | 'stubble';
  accessory?: 'none' | 'tie' | 'scarf_yellow' | 'scarf_red' | 'camera' | 'headphones' | 'necklace' | 'badge';
  age?: 'young' | 'adult' | 'senior';
  gender: 'm' | 'f';
  bgColor: string;
  // Caricature feature exaggeration (optional, deterministically derived if omitted)
  noseStyle?: 'normal' | 'big' | 'button' | 'hook';
  jawStyle?: 'normal' | 'square' | 'round' | 'thin';
  // Local WebP required for every selectable driver and dialogue speaker.
  imageUrl: string;
}

export type PassengerRequestType = 'ac' | 'window' | 'music' | 'volume_down' | 'quiet' | 'smooth_drive';

export interface RideCabinState {
  acOn: boolean;
  windowOpen: boolean;
  musicOn: boolean;
  musicVolume: 'off' | 'low' | 'normal';
  quietRide: boolean;
  smoothDriveRequested: boolean;
}

export interface PassengerRequestState {
  type: PassengerRequestType;
  status: 'pending' | 'fulfilled' | 'declined';
  promptText: string;
}

export interface PassengerRequestAction {
  type: PassengerRequestType;
  outcome: 'fulfill' | 'decline';
}

export type MissionKind =
  | 'standard'
  | 'airport'
  | 'hotel'
  | 'matchday'
  | 'wedding'
  | 'concert'
  | 'holiday'
  | 'lost_item';

export type LostItemKind = 'telefon' | 'cuzdan' | 'canta';

export interface LostItemInfo {
  kind: LostItemKind;
  label: string;
  rewardAmount: number;
  ownerName: string;
}

export interface FareNegotiationState {
  status: 'pending' | 'agreed' | 'meter' | 'declined';
  originalFare: number;
  proposedFare: number;
  counterFare: number;
  agreedFare?: number;
  promptText: string;
}

export interface FareNegotiationAction {
  outcome: 'accept_offer' | 'counter_fair' | 'use_meter' | 'decline';
  agreedFare?: number;
}

export interface DialogueChoice {
  id: string;
  label: string;
  tone: 'accept' | 'polite_reject' | 'sassy_reject' | 'short_reject' | 'friendly' | 'funny' | 'grumpy' | 'ankara';
  reply: string;
  moodAfter: PortraitMood;
  satisfactionDelta: number;
  acceptsRide?: boolean;
  tensionDelta?: number;
  resolvesRival?: 'peaceful' | 'escape' | 'cancel_passenger';
  followUpTopic?: string;
  requestAction?: PassengerRequestAction;
  negotiationAction?: FareNegotiationAction;
}

export interface PassengerArchetype {
  id: string;
  name: string;
  roleTitle: string;
  personality: PersonalityType;
  isTourist?: boolean;
  isVip?: boolean;
  portrait: PortraitSpec;
  spriteColor: string;
  preferredPickups: DistrictId[];
  preferredDropoffs: DistrictId[];
  greetings: string[];
  pickupChoices: {
    accept: string;
    acceptReply: string;
    politeReject: string;
    politeRejectReply: string;
    sassyReject: string;
    sassyRejectReply: string;
    shortReject: string;
    shortRejectReply: string;
  };
  inRideTopics: Array<{
    prompt: string;
    choices: Array<{
      label: string;
      reply: string;
      satisfactionDelta: number;
      mood: PortraitMood;
    }>;
  }>;
  dropoffHappy: string;
  dropoffNeutral: string;
  dropoffGrumpy: string;
  rivalReaction: string;
  tipGenerosity: number;
  patience: number;
  rating: number;
}

export interface WaitingPassenger {
  uid: string;
  archetype: PassengerArchetype;
  x: number;
  z: number;
  pickupDistrict: DistrictId;
  dropoffDistrict: DistrictId;
  dropoffX: number;
  dropoffZ: number;
  distanceKm: number;
  estimatedFare: number;
  spawnTime: number;
  wavePhase: number;
  fromStand?: boolean;
  missionKind?: MissionKind;
  missionLabel?: string;
  eventContextId?: string;
  storyId?: string;
  storyChapter?: number;
}

export interface ChatMessage {
  sender: 'driver' | 'passenger';
  text: string;
}

export interface ActiveRide {
  uid: string;
  archetype: PassengerArchetype;
  career: CareerMode;
  pickupDistrict: DistrictId;
  dropoffDistrict: DistrictId;
  pickupX: number;
  pickupZ: number;
  dropoffX: number;
  dropoffZ: number;
  phase: 'going_to_pickup' | 'carrying';
  distanceKm: number;
  estimatedFare: number;
  meterFare: number;
  fixedFare: number;
  satisfaction: number; // 0..100
  startTime: number;
  topicsAsked: number;
  chattedCount: number;
  sessionTopics: string[];
  missionKind?: MissionKind;
  missionLabel?: string;
  eventContextId?: string;
  lostItem?: LostItemInfo;
  negotiation?: FareNegotiationState | null;
  vehicleCategory?: TagVehicleCategory;
  bonusFare?: number;
  isVipTransfer?: boolean;
  isRecurringCustomer?: boolean;
  booking?: "scheduled" | "corporate";
  pickupMinute?: number;
  cancelChecked?: boolean;
  cancelAtSec?: number;
  storyId?: string;
  storyChapter?: number;
  crashCount?: number;
  hardBrakeCount?: number;
  rideStarRating?: number;
  chatHistory?: ChatMessage[];
  usedReplyKeys?: string[];
  pendingQuestionTopic?: string | null;
  verificationCode?: string;
  verified?: boolean;
  estimatedArrivalSec?: number;
  elapsedRideSec?: number;
  delayWarningShown?: boolean;
  greetingDialogShown?: boolean;
  completed?: boolean;
  cabinState?: RideCabinState;
  passengerRequest?: PassengerRequestState | null;
}

export interface TagRideOffer {
  id: string;
  archetype: PassengerArchetype;
  pickupDistrict: DistrictId;
  dropoffDistrict: DistrictId;
  pickupX: number;
  pickupZ: number;
  dropoffX: number;
  dropoffZ: number;
  pickupDistanceKm: number;
  tripDistanceKm: number;
  guaranteedFare: number;
  surgeMultiplier: number;
  pricingKind: 'sabit' | 'pazarlık';
  rating: number;
  expiresAt: number;
  durationMs: number;
  storyId?: string;
  storyChapter?: number;
  missionKind?: MissionKind;
  missionLabel?: string;
  eventContextId?: string;
  lostItem?: LostItemInfo;
  vehicleCategory?: TagVehicleCategory;
  bonusFare?: number;
  demandZoneLabel?: string;
  isVipTransfer?: boolean;
  isRecurringCustomer?: boolean;
  booking?: "scheduled" | "corporate";
  pickupMinute?: number;
  previousRidesCount?: number;
  requiresUpgradeLabel?: string;
}

export interface TaxiRadioCall {
  id: string;
  archetype: PassengerArchetype;
  standName: string;
  managerName?: string;
  radioQuip?: string;
  missionKind?: MissionKind;
  missionLabel?: string;
  eventContextId?: string;
  lostItem?: LostItemInfo;
  storyId?: string;
  storyChapter?: number;
  pickupDistrict: DistrictId;
  dropoffDistrict: DistrictId;
  pickupStreet: string;
  pickupX: number;
  pickupZ: number;
  dropoffX: number;
  dropoffZ: number;
  pickupDistanceKm: number;
  tripDistanceKm: number;
  estimatedFare: number;
  expiresAt: number;
}

export interface RivalEncounter {
  active: boolean;
  kind?: 'tag_vs_taxi' | 'taxi_catch_tag';
  rivalName: string;
  rivalTitle: string;
  rivalPortrait: PortraitSpec;
  carX: number;
  carZ: number;
  carAngle: number;
  isTagRival?: boolean;
  rewardAmount?: number;
  distanceMeters?: number;
  captureProgress?: number; // 0..100 fair non-contact pursuit lock
  tension: number; // 0..100
  safeZoneX: number;
  safeZoneZ: number;
  safeZoneName: string;
  timeRemaining: number;
  openingLine: string;
  lastTauntTime: number;
}

export interface DialogueSession {
  kind: 'pickup' | 'in_ride' | 'rival_intro' | 'rival_result' | 'stand_dispatch';
  locationCaption: string;
  speakerName: string;
  speakerPortrait: PortraitSpec;
  speakerMood: PortraitMood;
  driverMood: PortraitMood;
  text: string;
  subInfo?: string;
  tensionMeter?: number; // 0..100 shown inside rival comic panel!
  choices: DialogueChoice[];
  chatHistory?: ChatMessage[];
  allowFreeChat: boolean;
  allowMultiTurn?: boolean;
  continueLabel?: string;
  awaitingContinue: boolean;
  passengerArchetype?: PassengerArchetype;
  waitingUid?: string;
  onSelectChoice?: (choice: DialogueChoice) => void;
  onFreeMessage?: (message: string) => void;
  onContinue?: () => void;
}

export interface FloatingTextEvent {
  id: number;
  text: string;
  worldX: number;
  worldZ: number;
  color: string;
  createdAt: number;
  duration: number;
}

export type CityEventKind = 'matchday' | 'wedding' | 'concert' | 'holiday' | 'airport' | 'city' | 'district' | 'university';

export interface RoadEventState {
  id: string;
  kind?: CityEventKind;
  teamTag?: 'ankaragucu' | 'genclerbirligi' | 'derby';
  title: string;
  shortLabel?: string;
  description: string;
  district?: DistrictId;
  targetDistrict?: DistrictId;
  trafficBoost: number;
  demandBoost: number;
  fareBoost: number;
  endsAt: number;
}

export interface ShiftSummarySnapshot {
  career: CareerMode;
  earned: number;
  tips: number;
  expenses: ExpenseLedger;
  netProfit: number;
  money: number;
  trips: number;
  specialRides: number;
  lostItemsReturned: number;
  shiftAvgRating: number | null;
  shiftRatingCount: number;
  overallRating: number;
  overallRatingCount: number;
  recentReviewNote?: string;
  recentReviews?: PassengerReviewEntry[];
  tagTierLabel?: string;
  tagTierColor?: string;
  tagDailyBonusEarned?: number;
  activeEventTitle?: string;
  rank: string;
}

export interface GameHudSnapshot {
  money: number;
  sessionEarned: number;
  sessionTips: number;
  sessionExpenses: ExpenseLedger;
  driverRating: number;
  ratingCount: number;
  tagTierLabel?: string;
  activeDemandZones?: TagDemandZone[];
  tagDailyBonus?: TagDailyBonusState;
  timeMinutes: number; // 0..1440 (300 = 05:00)
  trafficLabel: string;
  weather: WeatherMood;
  career: CareerMode;
  sessionMode: SessionMode;
  currentDistrictName: string;
  currentRoadName: string;
  activeRide: ActiveRide | null;
  customNavTarget: CustomNavTarget | null;
  activeRouteDistanceKm: number;
  gps: GpsGuidanceState | null;
  discoveredLandmarksCount: number;
  totalLandmarksCount: number;
  nitroCharge: number; // 0..100
  nitroActive: boolean;
  hornFlashCooldownRatio: number; // 0 (ready) .. 1 (cooling down)
  headlightFlashing: boolean;
  speedKmh: number;
  nearbyPassenger: WaitingPassenger | null;
  nearbyFamiliarDriver?: { id: string; name: string; title: string; isStandManager?: boolean } | null;
  incomingRadioCall: TaxiRadioCall | null;
  pendingTagOffersCount: number;
  tagDemandLabel: string;
  rival: RivalEncounter | null;
  activeEvent: RoadEventState | null;
  tripsCompleted: number;
  tagLevel: number;
  xp: number;
  nextLevelXp: number;
  vehicleDamage?: number; // 0..100 active vehicle condition damage
  vehicleHealth?: number; // 0..100 active vehicle health (100 - damage)
  vehicleFuel?: number; // 0..100 active vehicle fuel level
  vehicleMaintenance?: number; // 0..100 active vehicle mechanical maintenance
  vehicleCleanliness?: number; // 0..100 active vehicle cleanliness
  timePhaseLabel?: string;
  shiftAccidents?: number;
  lifetimeAccidents?: number;
  vehicleAccidents?: number;
  estimatedRepairCost?: number;
  nearRepairShop?: { id: string; name: string; district: DistrictId; discountPct: number } | null;
  nearFuelStation?: { id: string; name: string; district: DistrictId; pricePerPct: number } | null;
  driveInService?: { kind: 'fuel' | 'wash' | 'repair'; label: string; progress: number } | null;
  nearCarWash?: { id: string; name: string; district: DistrictId; standardPrice: number; fullPrice: number } | null;
  activeRoadworksCount?: number;
  energy?: number; // 0..100 driver energy
  nearHome?: { id: string; name: string } | null;
  roadsideAssist?: { phase: 'coming' | 'working'; label: string; etaSec: number } | null;
}
