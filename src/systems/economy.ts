import { MissionKind } from '../types/game';

export interface TipCalculationInput {
  baseFare: number;
  satisfaction: number; // 0..100
  crashCount: number;
  hardBrakeCount: number;
  chattedCount: number;
  requestStatus?: 'pending' | 'fulfilled' | 'declined';
  tipGenerosity: number; // ~0.8..1.4
  vehicleTipBonus: number; // ~0..0.25
  missionKind?: MissionKind;
  isLostItemReturn?: boolean;
  isVipOrTourist?: boolean;
  rng?: () => number;
}

export interface TipCalculationResult {
  tip: number;
  tipPct: number;
  tier: 'none' | 'normal' | 'generous';
}

/**
 * Realistic, optional Ankara Taxi & TAG tipping formula (shared across BOTH careers):
 * - Lost-item returns pay their dedicated reward with 0 extra tip.
 * - ~45% of ordinary passengers leave NO tip (0 TL), even on pleasant rides.
 * - Most tips range between 2% and 10% of the fare.
 * - Rare generous tips reach 11%–20% on exceptional rides, NEVER exceeding 20% of the fare.
 */
export function computeRealisticRideTip(input: TipCalculationInput): TipCalculationResult {
  const {
    baseFare,
    satisfaction,
    crashCount,
    hardBrakeCount,
    chattedCount,
    requestStatus,
    tipGenerosity,
    vehicleTipBonus,
    missionKind,
    isLostItemReturn,
    isVipOrTourist,
  } = input;
  const rng = input.rng ?? Math.random;

  if (isLostItemReturn || !Number.isFinite(baseFare) || baseFare <= 0) {
    return { tip: 0, tipPct: 0, tier: 'none' };
  }

  const maxTip = Math.floor(baseFare * 0.2);
  if (maxTip < 1) {
    return { tip: 0, tipPct: 0, tier: 'none' };
  }

  // 1. Optional tipping decision (~45% of ordinary passengers leave ₺0 tip)
  const isSmoothDrive = crashCount === 0 && hardBrakeCount <= 1;
  let tipChance: number;
  if (satisfaction < 48 || crashCount >= 2) {
    tipChance = 0.04;
  } else {
    const satAdjust = Math.max(-0.2, Math.min(0.12, ((satisfaction - 74) / 26) * 0.12));
    const smoothAdjust = isSmoothDrive ? 0.04 : crashCount === 1 ? -0.18 : -0.04;
    const chatAdjust = chattedCount > 0 && satisfaction >= 68 ? 0.03 : 0;
    const reqAdjust = requestStatus === 'fulfilled' ? 0.05 : requestStatus === 'declined' ? -0.14 : 0;
    const personalityAdjust = (Math.max(0.7, Math.min(1.4, tipGenerosity)) - 1.0) * 0.12;
    const vehAdjust = Math.max(0, Math.min(0.05, vehicleTipBonus * 0.2));
    const baseOrdinaryChance = 0.46;
    tipChance = Math.max(
      0.04,
      Math.min(0.7, baseOrdinaryChance + satAdjust + smoothAdjust + chatAdjust + reqAdjust + personalityAdjust + vehAdjust)
    );
  }

  if (rng() >= tipChance) {
    return { tip: 0, tipPct: 0, tier: 'none' };
  }

  // 2. Tip size: mostly 2%–10% of fare; rare generous tips up to 20% hard cap!
  const satNorm = Math.max(0, Math.min(1, (satisfaction - 48) / 52));
  const smoothBonus = isSmoothDrive ? 0.16 : 0;
  const chatBonus = chattedCount > 0 && satisfaction >= 70 ? Math.min(0.14, chattedCount * 0.06) : 0;
  const reqBonus = requestStatus === 'fulfilled' ? 0.12 : requestStatus === 'declined' ? -0.15 : 0;
  const genNorm = Math.max(0, Math.min(1, (tipGenerosity - 0.75) / 0.65));
  const vehFactor = Math.max(0, Math.min(0.15, vehicleTipBonus * 0.5));
  const qualityScore = Math.max(
    0,
    Math.min(1, satNorm * 0.45 + smoothBonus + chatBonus + reqBonus + genNorm * 0.16 + vehFactor)
  );

  const isSpecialHospitality =
    Boolean(isVipOrTourist) ||
    missionKind === 'airport' ||
    missionKind === 'hotel' ||
    missionKind === 'wedding';
  const rareGenerousProb =
    satisfaction >= 82 && crashCount === 0
      ? isSpecialHospitality
        ? 0.18
        : 0.11
      : 0;

  let pct: number;
  let tier: 'normal' | 'generous';
  if (rareGenerousProb > 0 && rng() < rareGenerousProb) {
    // Rare generous tip: 11%–20% (strictly <= 20%)
    const spread = 0.11 + qualityScore * 0.07 + rng() * 0.02;
    pct = Math.min(0.2, Math.max(0.11, spread));
    tier = 'generous';
  } else {
    // Realistic everyday tip: 2%–10% of fare
    const spread = 0.02 + qualityScore * 0.065 + rng() * 0.015;
    pct = Math.min(0.1, Math.max(0.02, spread));
    tier = 'normal';
  }

  const rawTip = Math.round(baseFare * pct);
  const minTip = Math.min(maxTip, Math.max(1, Math.round(baseFare * 0.02)));
  const finalTip = Math.min(maxTip, Math.max(minTip, rawTip));

  return {
    tip: finalTip,
    tipPct: Number((finalTip / baseFare).toFixed(4)),
    tier,
  };
}

/** Taxi still uses a meter, with a bounded delay surcharge and a quoted fare range. */
export function taxiMeterIncrement(kilometers: number, elapsedSeconds: number, rushHour: boolean): number {
  return kilometers * 57 + elapsedSeconds * (rushHour ? 0.22 : 0.13);
}

export function capTaxiMeter(quotedFare: number, meterFare: number): number {
  return Math.min(quotedFare * 1.25, meterFare);
}

export function settleTaxiMeter(quotedFare: number, meterFare: number): number {
  return Math.round(Math.max(quotedFare * 0.8, capTaxiMeter(quotedFare, meterFare)));
}

export const TAXI_PLATE_FEES = { easy: 25, medium: 32, hard: 40 } as const;
export const TAXI_STAND_FEE = 15;

/** Recurring operating fees cannot put cash below zero. */
export function affordableOperatingFee(balance: number, fee: number): number {
  return Math.min(fee, Math.max(0, balance));
}
