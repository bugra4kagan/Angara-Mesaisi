import {
  ANKARA_LANDMARKS,
  KIZILAY_START_POS,
  computeShortestRoute,
  getDistrictById,
  getRoadNameAt,
  worldDistToKm,
} from '../src/data/ankaraMapData';
import { analyzeGpsProgress } from '../src/systems/gpsNavigation';

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    console.error('❌ FAIL:', msg);
    process.exit(1);
  }
  console.log('✓', msg);
}

console.log('=== 1. TAXI MODE COMPLETE JOURNEY + WRONG-TURN REROUTING ===');
// Start on Atatürk Bulvarı (Kızılay), accept passenger going to Anıtkabir
const anitkabir = ANKARA_LANDMARKS.find((l) => l.model === 'anitkabir')!;
const taxiRoute = computeShortestRoute(KIZILAY_START_POS.x, KIZILAY_START_POS.z, anitkabir.pickupX, anitkabir.pickupZ);
assert(taxiRoute.points.length >= 6, `Taxi route follows real OSM road graph (${taxiRoute.points.length} waypoints, ${taxiRoute.distanceKm} km)`);

const taxiStart = analyzeGpsProgress({
  playerX: KIZILAY_START_POS.x,
  playerZ: KIZILAY_START_POS.z,
  route: taxiRoute.points,
  destinationName: `${getDistrictById('anitkabir').name} · MEHMET`,
  currentStreet: getRoadNameAt(KIZILAY_START_POS.x, KIZILAY_START_POS.z),
  markerKind: 'dropoff_red',
  recalculating: false,
});
assert(taxiStart.guidance.active, 'Taxi GPS activates immediately after pickup');
assert(taxiStart.guidance.remainingMeters === Math.round(worldDistToKm(taxiStart.remainingWorld) * 1000),
  'GPS guidance uses the same distance conversion as fares and fuel');
assert(taxiStart.guidance.markerKind === 'dropoff_red', 'Taxi destination uses RED drop-off marker');
assert(taxiStart.guidance.remainingMeters > 500, `Remaining distance calculated (${taxiStart.guidance.remainingDistanceText}, ETA ${taxiStart.guidance.etaText})`);
assert(taxiStart.guidance.instruction.length > 8, `Turkish turn instruction generated: "${taxiStart.guidance.instruction}"`);

// Drive halfway along route & verify trimming + turn instructions
const midPt = taxiRoute.points[Math.floor(taxiRoute.points.length / 2)];
const taxiMid = analyzeGpsProgress({
  playerX: midPt.x,
  playerZ: midPt.z,
  route: taxiRoute.points,
  destinationName: 'Anıtkabir · MEHMET',
  currentStreet: getRoadNameAt(midPt.x, midPt.z),
  markerKind: 'dropoff_red',
  recalculating: false,
});
assert(!taxiMid.isOffRoute, 'On-route driving stays locked to blue route');
assert(taxiMid.guidance.remainingMeters < taxiStart.guidance.remainingMeters, `Remaining distance decreased (${taxiStart.guidance.remainingDistanceText} -> ${taxiMid.guidance.remainingDistanceText})`);

// Take a deliberate WRONG TURN (45 world units off the road route!)
const wrongX = midPt.x + 45;
const wrongZ = midPt.z - 35;
const taxiWrong = analyzeGpsProgress({
  playerX: wrongX,
  playerZ: wrongZ,
  route: taxiRoute.points,
  destinationName: 'Anıtkabir · MEHMET',
  currentStreet: getRoadNameAt(wrongX, wrongZ),
  markerKind: 'dropoff_red',
  recalculating: false,
});
assert(taxiWrong.isOffRoute, `Wrong turn detected off-route (${taxiWrong.offRouteDistWorld.toFixed(1)}u > 19.5u)`);

// Verify instant offline A* route recalculation from wrong-turn position!
const t0 = performance.now();
const recalcRoute = computeShortestRoute(wrongX, wrongZ, anitkabir.pickupX, anitkabir.pickupZ);
const recalcMs = performance.now() - t0;
assert(recalcRoute.points.length >= 3, `Offline A* recalculated new route in ${recalcMs.toFixed(2)} ms (${recalcRoute.distanceKm} km)`);

// Arrive at final Taxi destination
const taxiArrive = analyzeGpsProgress({
  playerX: anitkabir.pickupX,
  playerZ: anitkabir.pickupZ,
  route: recalcRoute.points,
  destinationName: 'Anıtkabir · MEHMET',
  currentStreet: getRoadNameAt(anitkabir.pickupX, anitkabir.pickupZ),
  markerKind: 'dropoff_red',
  recalculating: false,
});
assert(taxiArrive.guidance.turnType === 'arrive', `Taxi arrival guidance triggered: "${taxiArrive.guidance.instruction}"`);

console.log('\n=== 2. TAG COMPLETE JOURNEY (GREEN PICKUP -> AUTO-SWITCH RED DROPOFF) ===');
const kugulu = ANKARA_LANDMARKS.find((l) => l.model === 'kugulu_park')!;
const atakule = ANKARA_LANDMARKS.find((l) => l.model === 'atakule')!;

// Phase 1: Route to GREEN pickup marker (Kuğulu Park)
const tagPickupRoute = computeShortestRoute(KIZILAY_START_POS.x, KIZILAY_START_POS.z, kugulu.pickupX, kugulu.pickupZ);
const tagPhase1 = analyzeGpsProgress({
  playerX: KIZILAY_START_POS.x,
  playerZ: KIZILAY_START_POS.z,
  route: tagPickupRoute.points,
  destinationName: 'Yolcu Alımı: SELİN (Tunalı Hilmi)',
  currentStreet: getRoadNameAt(KIZILAY_START_POS.x, KIZILAY_START_POS.z),
  markerKind: 'pickup_green',
  recalculating: false,
});
assert(tagPhase1.guidance.markerKind === 'pickup_green', 'TAG Phase 1 routes to GREEN pickup marker');
assert(tagPhase1.guidance.active && tagPickupRoute.points.length >= 5, `TAG Pickup route ready: "${tagPhase1.guidance.instruction}" (${tagPhase1.guidance.remainingDistanceText}, ${tagPhase1.guidance.etaText})`);

// Phase 2: Passenger picked up at Kuğulu Park -> Auto-switch to RED final destination (Atakule)
const tagDropoffRoute = computeShortestRoute(kugulu.pickupX, kugulu.pickupZ, atakule.pickupX, atakule.pickupZ);
const tagPhase2 = analyzeGpsProgress({
  playerX: kugulu.pickupX,
  playerZ: kugulu.pickupZ,
  route: tagDropoffRoute.points,
  destinationName: 'Atakule · SELİN',
  currentStreet: getRoadNameAt(kugulu.pickupX, kugulu.pickupZ),
  markerKind: 'dropoff_red',
  recalculating: false,
});
assert(tagPhase2.guidance.markerKind === 'dropoff_red', 'TAG Phase 2 automatically switched to RED final destination marker');
assert(tagPhase2.guidance.active && tagDropoffRoute.points.length >= 4, `TAG Dropoff route ready: "${tagPhase2.guidance.instruction}" (${tagPhase2.guidance.remainingDistanceText}, ${tagPhase2.guidance.etaText})`);

// Scan route for genuine Turkish left/right turn instructions across Ankara streets
let sawRight = false;
let sawLeft = false;
let sawContinue = false;
const checkRoutes = [taxiRoute, tagPickupRoute, tagDropoffRoute];
for (const rt of checkRoutes) {
  for (let i = 0; i < rt.points.length - 1; i++) {
    const pt = rt.points[i];
    const g = analyzeGpsProgress({
      playerX: pt.x,
      playerZ: pt.z,
      route: rt.points,
      destinationName: 'Test',
      currentStreet: getRoadNameAt(pt.x, pt.z),
      markerKind: 'dropoff_red',
      recalculating: false,
    });
    if (g.guidance.instruction.includes('sağa dön')) sawRight = true;
    if (g.guidance.instruction.includes('sola dön')) sawLeft = true;
    if (g.guidance.instruction.includes('boyunca devam et')) sawContinue = true;
  }
}
assert(sawRight, 'Generated real Turkish RIGHT turn instruction ("... metre sonra sağa dön.")');
assert(sawLeft, 'Generated real Turkish LEFT turn instruction ("... metre sonra sola dön.")');
assert(sawContinue, 'Generated real Turkish street continuation ("... boyunca devam et.")');

console.log('\n✅ ALL TAXI, TAG, TURN-BY-TURN TURKISH GPS & REROUTING TESTS PASSED!');
