import { getRoadNameAt, pointToSegmentDistSq } from '../data/ankaraMapData';
import { GpsGuidanceState, GpsTurnType, NavRoutePoint } from '../types/game';

const METERS_PER_WORLD_UNIT = 1000 / 300; // Calibrated to Central Ankara (300 world units = 1 km)

export function formatTurkishDistance(meters: number): string {
  if (meters < 1000) {
    const rounded = Math.max(10, Math.round(meters / 10) * 10);
    return `${rounded} m`;
  }
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatTurkishEta(meters: number): string {
  // Average Ankara arcade cruising speed ~48 km/h (~13.3 m/s)
  const seconds = Math.max(8, Math.round(meters / 13.3));
  if (seconds < 55) {
    const roundedSec = Math.max(10, Math.round(seconds / 5) * 5);
    return `~${roundedSec} sn`;
  }
  const mins = Math.max(1, Math.round(seconds / 60));
  return `~${mins} dk`;
}

export interface GpsProgressAnalysis {
  isOffRoute: boolean;
  offRouteDistWorld: number;
  trimmedRoute: NavRoutePoint[];
  remainingWorld: number;
  guidance: GpsGuidanceState;
}

/**
 * Projects player onto the active real-OSM A* road route, trims traveled segments,
 * detects wrong turns (off-route > 19 world units), and generates live Turkish
 * turn-by-turn navigation instructions + remaining distance + ETA!
 */
export function analyzeGpsProgress(params: {
  playerX: number;
  playerZ: number;
  route: NavRoutePoint[];
  destinationName: string;
  currentStreet: string;
  markerKind: GpsGuidanceState['markerKind'];
  recalculating: boolean;
}): GpsProgressAnalysis {
  const { playerX, playerZ, route, destinationName, currentStreet, markerKind, recalculating } = params;
  const cleanStreet = currentStreet.replace(/\s*\(.*?\)\s*/g, '').trim() || 'Ankara Bulvarı';

  if (route.length < 2) {
    return {
      isOffRoute: false,
      offRouteDistWorld: 0,
      trimmedRoute: route,
      remainingWorld: 0,
      guidance: {
        active: false,
        turnType: 'arrive',
        instruction: 'Hedefinize ulaştınız.',
        destinationName,
        currentStreet: cleanStreet,
        remainingMeters: 0,
        remainingDistanceText: '0 m',
        etaText: '~0 sn',
        markerKind,
        recalculating,
      },
    };
  }

  // 1. Find closest segment along the active OSM route
  let bestSeg = 0;
  let bestD2 = Infinity;
  let bestProjX = route[0].x;
  let bestProjZ = route[0].z;

  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i];
    const b = route[i + 1];
    const proj = pointToSegmentDistSq(playerX, playerZ, a.x, a.z, b.x, b.z);
    if (proj.d2 < bestD2) {
      bestD2 = proj.d2;
      bestSeg = i;
      bestProjX = proj.cx;
      bestProjZ = proj.cz;
    }
  }

  const offRouteDistWorld = Math.sqrt(bestD2);
  const isOffRoute = offRouteDistWorld > 19.5;

  // 2. Build trimmed remaining polyline starting right from player's road projection
  const trimmedRoute: NavRoutePoint[] = [
    { x: bestProjX, z: bestProjZ, nodeId: route[bestSeg].nodeId },
    ...route.slice(bestSeg + 1),
  ];

  // Calculate exact remaining driving distance along real roads
  let remainingWorld = 0;
  for (let i = 0; i < trimmedRoute.length - 1; i++) {
    remainingWorld += Math.hypot(
      trimmedRoute[i + 1].x - trimmedRoute[i].x,
      trimmedRoute[i + 1].z - trimmedRoute[i].z
    );
  }
  const remainingMeters = Math.max(0, Math.round(remainingWorld * METERS_PER_WORLD_UNIT));

  // 3. Detect upcoming geometric road turn along the trimmed polyline!
  let turnType: GpsTurnType = 'straight';
  let distToTurnWorld = remainingWorld;
  let nextStreetAfterTurn = '';

  let accumWorld = 0;
  for (let i = 0; i < trimmedRoute.length - 2; i++) {
    const a = trimmedRoute[i];
    const b = trimmedRoute[i + 1];
    const c = trimmedRoute[i + 2];

    const dx1 = b.x - a.x;
    const dz1 = b.z - a.z;
    const len1 = Math.hypot(dx1, dz1);
    accumWorld += len1;

    if (len1 < 1.5) continue;

    // Look slightly ahead across micro-segments to get stable road heading after vertex b
    let cIdx = i + 2;
    let dx2 = c.x - b.x;
    let dz2 = c.z - b.z;
    let len2 = Math.hypot(dx2, dz2);
    while (len2 < 8 && cIdx + 1 < trimmedRoute.length) {
      cIdx++;
      dx2 = trimmedRoute[cIdx].x - b.x;
      dz2 = trimmedRoute[cIdx].z - b.z;
      len2 = Math.hypot(dx2, dz2);
    }
    if (len2 < 1.5) continue;

    const u1x = dx1 / len1;
    const u1z = dz1 / len1;
    const u2x = dx2 / len2;
    const u2z = dz2 / len2;

    // In Three.js XZ plane (+X East, -Z North): cross > 0 is RIGHT turn, cross < 0 is LEFT turn!
    const cross = u1x * u2z - u1z * u2x;
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
    const deg = (Math.atan2(cross, dot) * 180) / Math.PI;

    if (Math.abs(deg) >= 28) {
      distToTurnWorld = accumWorld;
      if (deg >= 125) turnType = 'sharp_right';
      else if (deg >= 52) turnType = 'right';
      else if (deg >= 28) turnType = 'slight_right';
      else if (deg <= -125) turnType = 'sharp_left';
      else if (deg <= -52) turnType = 'left';
      else turnType = 'slight_left';

      const midNextX = (b.x + trimmedRoute[cIdx].x) / 2;
      const midNextZ = (b.z + trimmedRoute[cIdx].z) / 2;
      nextStreetAfterTurn = getRoadNameAt(midNextX, midNextZ).replace(/\s*\(.*?\)\s*/g, '').trim();
      break;
    }
  }

  // 4. Compose natural Turkish turn-by-turn instruction!
  let instruction = `${cleanStreet} boyunca devam et.`;
  const distToTurnMeters = Math.max(10, Math.round((distToTurnWorld * METERS_PER_WORLD_UNIT) / 10) * 10);

  if (recalculating) {
    instruction = 'Rota yeniden hesaplanıyor...';
  } else if (remainingMeters <= 45) {
    turnType = 'arrive';
    instruction =
      markerKind === 'pickup_green'
        ? `Yolcu alım noktasına yaklaştın (${Math.max(10, remainingMeters)} m).`
        : `Hedefe yaklaştın (${Math.max(10, remainingMeters)} m).`;
  } else if (turnType !== 'straight' && distToTurnMeters <= 450) {
    const distPhrase =
      distToTurnMeters >= 1000
        ? `${(distToTurnMeters / 1000).toFixed(1).replace('.', ',')} km`
        : `${distToTurnMeters} metre`;
    const verb =
      turnType === 'right'
        ? 'sağa dön.'
        : turnType === 'slight_right'
        ? 'hafif sağa dön.'
        : turnType === 'sharp_right'
        ? 'keskin sağa dön.'
        : turnType === 'left'
        ? 'sola dön.'
        : turnType === 'slight_left'
        ? 'hafif sola dön.'
        : 'keskin sola dön.';
    const streetHint =
      nextStreetAfterTurn &&
      nextStreetAfterTurn !== cleanStreet &&
      nextStreetAfterTurn !== 'Ankara Sokağı' &&
      nextStreetAfterTurn !== 'Ana Cadde' &&
      nextStreetAfterTurn.length <= 24
        ? ` (${nextStreetAfterTurn})`
        : '';
    instruction = `${distPhrase} sonra ${verb}${streetHint}`;
  } else {
    turnType = 'straight';
    instruction = `${cleanStreet} boyunca devam et.`;
  }

  return {
    isOffRoute,
    offRouteDistWorld,
    trimmedRoute,
    remainingWorld,
    guidance: {
      active: true,
      turnType,
      instruction,
      destinationName,
      currentStreet: cleanStreet,
      remainingMeters,
      remainingDistanceText: formatTurkishDistance(remainingMeters),
      etaText: formatTurkishEta(remainingMeters),
      markerKind,
      recalculating,
    },
  };
}
