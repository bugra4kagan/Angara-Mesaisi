import { missions } from '../systems/careerGoals';
import { ANKARA_DISTRICTS, getDistrictById } from '../data/ankaraMapData';
import { buildCosmeticPreview, CUSTOM_PARTS, CustomSlot, getCustomPart, PREMIUM_RIM_DESIGNS, PREMIUM_WRAP_STRIPES } from '../data/customization';
import { PASSENGER_STORYLINES } from '../data/storylines';
import { RivalProfile } from '../data/rivals';
import {
  TAG_CATEGORY_META,
  VEHICLE_CLASS_META,
  VEHICLES,
  computeTagDriverTier,
  computeTagLevel,
  getVehicleById,
  getVehicleResaleValue,
} from '../data/vehicles';
import {
  ANKARA_PROPERTIES,
  BOSS_MILESTONES,
  EMERGENCY_RECOVERY_DAMAGE_TARGET,
  NPC_DRIVER_ROSTER,
  PLATE_TIER_META,
  PROPERTY_CATEGORY_LABEL,
  REPAIR_SHOPS,
  TAXI_LICENSE_PRICE,
  claimEligibleBossMilestones,
  computeBusinessShiftSettlement,
  computeGarageCapacity,
  computeRepairCost,
  getAvailableFleetVehicles,
  getBusinessTiers,
  getEffectiveVehiclePlate,
  getNextGarageUpgradeCost,
  getPropertyById,
  getVehicleAccidents,
  getVehicleDamage,
  hydrateBossState,
  validateCustomPlate,
} from '../data/bossProgression';
import { DaySummaryReport } from '../engine/GameSimulation';
import {
  CAR_WASHES,
  FUEL_STATIONS,
  ROADSIDE_FUEL_FREE_PCT,
  ROADSIDE_FUEL_PAID_PCT,
  computeCarWashQuote,
  computeMaintenanceServiceQuote,
  computeRefuelQuote,
  getMaintenancePerformanceImpact,
  getVehicleFuelProfile,
} from '../data/livingCity';
import {
  AgeBracket,
  AuthProviderId,
  CarWashDef,
  CareerMode,
  ConsentStatus,
  CustomPlateTier,
  Difficulty,
  PassengerReviewEntry,
  PlayerProfile,
  PortraitFrameId,
  PropertyCategory,
  PropertyDef,
  RewardedAdPlacement,
  SaveConflictSummary,
  SessionMode,
  ShiftSummarySnapshot,
  TagDailyBonusState,
  TagDemandZone,
  TagDriverTierInfo,
  TagRideOffer,
  TagVehicleCategory,
  VehicleCustomizationState,
  VehicleDef,
} from '../types/game';
import { DRIVER_PORTRAIT_PRESETS, renderComicPortraitHtml } from '../art/portraits';
import { getDriverHomes, homeRestSpot, restQuote, type RestSpot, type RestSpotKind } from '../systems/dailyLife';
import type { AssistKind, AssistQuote } from '../systems/roadsideAssist';
import {
  meterTone, sheetButton, sheetDetails, sheetHead, sheetList, sheetMessage, sheetMeter, sheetOption, sheetTiles, type SheetTile,
} from './serviceSheet';
import { renderPixelIconHtml } from '../art/pixelIcons';
import { createDefaultCustomization, saveProfile, sumLedger } from '../systems/storage';
import { cloudAccount } from '../systems/cloudAccount';
import { getNativePlatform } from '../systems/nativeBridge';
import { sound } from '../systems/audio';
import {
  canUseCosmeticPortrait,
  PORTRAIT_FRAME_CATALOG,
  PREMIUM_COSMETIC_PRODUCTS,
  REWARDED_PLACEMENTS,
} from '../data/monetizationCatalog';
import {
  canInitializeAdSdk,
  getDailyRewardRemaining,
  getMonetizationConfig,
  hydrateMonetizationState,
  isMinorAgeBracket,
  monetization,
  SandboxRewardedAdAdapter,
  SandboxStoreBillingAdapter,
} from '../systems/monetization';

function attachLightDismissFallback(dialog: HTMLDialogElement): void {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dialog.close();
  });
}

function createDialogShell(titleText: string, headerExtraClass = ''): {
  dialog: HTMLDialogElement;
  body: HTMLElement;
  footer: HTMLElement;
  titleEl: HTMLElement;
} {
  const dialog = document.createElement('dialog');
  dialog.className = 'comic-dialog';
  dialog.setAttribute('closedby', 'any');
  attachLightDismissFallback(dialog);

  const card = document.createElement('div');
  card.className = 'dialog-card';

  const header = document.createElement('div');
  header.className = `dialog-header ${headerExtraClass}`;

  const titleEl = document.createElement('h1');
  titleEl.className = 'dialog-title';
  titleEl.textContent = titleText;
  const titleId = `dlg-title-${Math.random().toString(36).slice(2, 8)}`;
  titleEl.id = titleId;
  dialog.setAttribute('aria-labelledby', titleId);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'dialog-close-btn';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Pencereyi kapat');
  closeBtn.addEventListener('click', () => {
    sound.playClick();
    dialog.close();
  });

  header.append(titleEl, closeBtn);

  const body = document.createElement('div');
  body.className = 'dialog-body';

  const footer = document.createElement('div');
  footer.className = 'dialog-footer';

  card.append(header, body, footer);
  dialog.appendChild(card);
  document.body.appendChild(dialog);

  return { dialog, body, footer, titleEl };
}

let garagePreviewSequence = 0;

function renderGaragePreviewSvg(
  career: CareerMode,
  vehicleColor: string,
  custom: VehicleCustomizationState,
  plateOverride?: { text: string; accentHex: string }
): string {
  const isTaxi = career === 'taxi';
  const bodyHex = isTaxi ? (vehicleColor || '#ffbf00') : (vehicleColor || '#f8fafc');
  const rim = getCustomPart(custom.equippedRim);
  const plate = getCustomPart(custom.equippedPlate);
  const wrapId = custom.equippedWrap || 'wrap_stock';
  const roofId = custom.equippedRoofSign || 'roof_stock';
  const accId = custom.equippedAccessory || 'acc_none';
  const skyId = `garage-sky-${++garagePreviewSequence}`;
  const premiumStripe = PREMIUM_WRAP_STRIPES[wrapId];
  const roofPart = getCustomPart(roofId);
  const wheelDesign = PREMIUM_RIM_DESIGNS[rim.id];
  const wheelSpokes = (x: number) => wheelDesign ? Array.from({ length: wheelDesign.spokes }, (_, i) => {
    const angle = i * 360 / wheelDesign.spokes;
    return `<path d="M${x},102 L${x + wheelDesign.sweep * 5},95" stroke="#fff4d0" stroke-width="1.45"
      transform="rotate(${angle} ${x} 105)"/>`;
  }).join('') : '';
  const plateText = (plateOverride?.text || plate.plateText || '06 T 006').replace(/[&<>"']/g, '');
  const candidateBorder = plateOverride?.accentHex ?? plate.swatch;
  const plateBorder = /^#[0-9a-f]{6}$/i.test(candidateBorder) ? candidateBorder : '#141720';

  const wrapMarkup =
    premiumStripe
      ? `<rect x="69" y="67" width="174" height="5" rx="1" fill="${premiumStripe.primary}"/><rect x="69" y="74" width="174" height="2" fill="${premiumStripe.pinstripe}"/>`
      : wrapId === 'wrap_stripe'
      ? `<rect x="78" y="64" width="164" height="5" fill="#1b2230"/><rect x="78" y="72" width="164" height="3" fill="${isTaxi ? '#f8fafc' : '#22c55e'}"/>`
      : wrapId === 'wrap_ankara06'
      ? `<rect x="76" y="63" width="168" height="6" fill="#15519c"/><rect x="76" y="71" width="168" height="3" fill="#f4b41a"/>`
      : wrapId === 'wrap_gloss'
      ? `<polygon points="88,48 132,48 112,102 68,102" fill="#ffffff" opacity="0.34"/><polygon points="154,48 182,48 162,102 134,102" fill="#e2e8f0" opacity="0.28"/>`
      : '';

  const roofMarkup = roofPart.premiumPackId
    ? `<rect x="132" y="22" width="56" height="15" rx="4" fill="${roofPart.swatch}" stroke="#141720" stroke-width="2.5"/>
      <text x="160" y="33" text-anchor="middle" font-size="9" font-weight="900" fill="#141720">${isTaxi ? 'TAKSİ' : 'TAG'}</text>`
    : isTaxi
    ? roofId === 'roof_vip'
      ? `<rect x="132" y="21" width="56" height="16" rx="4" fill="#ffd700" stroke="#141720" stroke-width="2.5"/><text x="160" y="33" text-anchor="middle" font-size="9" font-weight="900" fill="#141720">VIP TAKSİ</text>`
      : roofId === 'roof_neon'
      ? `<rect x="134" y="23" width="52" height="14" rx="4" fill="#e0f7ff" stroke="#0ea5e9" stroke-width="2.5"/><text x="160" y="33" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0c4a6e">TAKSİ</text>`
      : roofId === 'roof_retro'
      ? `<rect x="128" y="22" width="64" height="15" rx="3" fill="#fbbf24" stroke="#141720" stroke-width="2.5"/><text x="160" y="33" text-anchor="middle" font-size="9.5" font-weight="900" fill="#141720">06 TAKSİ</text>`
      : `<rect x="137" y="23" width="46" height="14" rx="3" fill="#ffe04d" stroke="#141720" stroke-width="2.5"/><text x="160" y="33" text-anchor="middle" font-size="9.5" font-weight="900" fill="#141720">TAKSİ</text>`
    : roofId !== 'roof_stock'
    ? `<rect x="136" y="27" width="48" height="9" rx="4" fill="${roofId === 'roof_vip' ? '#ffd700' : roofId === 'roof_neon' ? '#38bdf8' : '#22c55e'}" stroke="#141720" stroke-width="2"/>`
    : '';

  const premiumAccessory = getCustomPart(accId);
  const premiumDetail = !premiumAccessory.premiumPackId ? '' : accId === 'acc_gold_mirror'
    ? '<rect x="220" y="56" width="16" height="8" rx="3" fill="#f59e0b" stroke="#141720"/>'
    : accId === 'acc_velvet_dash'
    ? '<path d="M174,59 H223" stroke="#9f1239" stroke-width="5" stroke-linecap="round"/>'
    : accId === 'acc_tesbih_interior'
    ? '<path d="M195,48 Q200,62 205,48" fill="none" stroke="#f8ae45" stroke-width="3" stroke-dasharray="2 2"/>'
    : `<circle cx="256" cy="92" r="5" fill="${premiumAccessory.swatch}" stroke="#fff4d0" stroke-width="2"/>`;
  const accMarkup =
    accId === 'acc_spoiler'
      ? `<path d="M52,66 L66,66 L62,54 L46,54 Z" fill="#141720"/><rect x="44" y="51" width="24" height="5" rx="2" fill="#252e42" stroke="#141720" stroke-width="1.8"/>`
      : accId === 'acc_flag'
      ? `<line x1="66" y1="68" x2="60" y2="26" stroke="#141720" stroke-width="2.5"/><rect x="38" y="27" width="22" height="14" rx="1.5" fill="#e11d48" stroke="#141720" stroke-width="1.6"/><circle cx="47" cy="34" r="3" fill="#ffffff"/>`
      : accId === 'acc_fog'
      ? `<rect x="256" y="88" width="12" height="8" rx="3" fill="#ffe55c" stroke="#141720" stroke-width="1.8"/><rect x="46" y="96" width="12" height="5" rx="2" fill="#e2e8f0" stroke="#141720" stroke-width="1.5"/>`
      : '';

  const checkerBand = isTaxi
    ? `<g fill="#141720">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        .map((i) => `<rect x="${92 + i * 13}" y="${i % 2 === 0 ? 79 : 84}" width="6.5" height="5"/>`)
        .join('')}</g>`
    : `<rect x="86" y="82" width="146" height="3.5" rx="2" fill="#cbd5e1"/><rect x="242" y="75" width="20" height="5" rx="2.5" fill="#38bdf8"/>`;

  return `
    <svg viewBox="0 0 320 144" class="garage-preview-svg" aria-label="Canlı araç önizlemesi">
      <defs>
        <linearGradient id="${skyId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${isTaxi ? '#1e2a42' : '#0f2922'}"/>
          <stop offset="100%" stop-color="${isTaxi ? '#32476b' : '#1b4738'}"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="320" height="144" rx="10" fill="url(#${skyId})"/>
      <rect x="0" y="106" width="320" height="38" fill="#3a4252"/>
      <line x1="0" y1="106" x2="320" y2="106" stroke="#e2d9c5" stroke-width="3"/>
      <ellipse cx="160" cy="116" rx="108" ry="10" fill="#0b0f18" opacity="0.48"/>
      ${accMarkup}
      ${roofMarkup}
      <path d="M90,64 L118,37 L206,37 L232,64 Z" fill="#182f48" stroke="#141720" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M122,41 L158,41 L158,61 L100,61 Z" fill="#8fd0ff" opacity="0.52"/>
      <path d="M166,41 L202,41 L222,61 L166,61 Z" fill="#8fd0ff" opacity="0.42"/>
      <rect x="52" y="62" width="216" height="41" rx="14" fill="${bodyHex}" stroke="#141720" stroke-width="3.5"/>
      ${wrapMarkup}
      ${checkerBand}
      ${premiumDetail}
      <rect x="252" y="71" width="15" height="11" rx="4" fill="#fffef0" stroke="#141720" stroke-width="2"/>
      <rect x="52" y="72" width="13" height="11" rx="3" fill="#ef4444" stroke="#141720" stroke-width="2"/>
      <circle cx="104" cy="105" r="18" fill="#181c24" stroke="#0d1016" stroke-width="3"/>
      <circle cx="104" cy="105" r="10.5" fill="${rim.swatch}" stroke="#141720" stroke-width="2"/>
      <circle cx="104" cy="105" r="3.5" fill="#141720"/>
      <circle cx="218" cy="105" r="18" fill="#181c24" stroke="#0d1016" stroke-width="3"/>
      <circle cx="218" cy="105" r="10.5" fill="${rim.swatch}" stroke="#141720" stroke-width="2"/>
      <circle cx="218" cy="105" r="3.5" fill="#141720"/>
      ${wheelSpokes(104)}${wheelSpokes(218)}
      <g transform="translate(106, 118)">
        <rect x="0" y="0" width="108" height="20" rx="3" fill="#fcf8ee" stroke="${plateBorder}" stroke-width="2.2"/>
        <rect x="0" y="0" width="15" height="20" rx="2" fill="#15519c"/>
        <text x="7.5" y="14" text-anchor="middle" font-size="7.5" font-weight="900" fill="#ffffff">TR</text>
        <text x="61" y="14" text-anchor="middle" font-size="10.5" font-weight="900" fill="#141720">${plateText}</text>
      </g>
    </svg>
  `;
}

function renderPropertyPreviewSvg(prop: PropertyDef): string {
  const facade = prop.facadeColor || '#e2e8f0';
  const roof = prop.roofColor || '#9a3412';
  const floors = Math.max(2, Math.min(16, prop.floors ?? 4));
  const bH = prop.category === 'residence' ? 42 : prop.category === 'complex' ? 35 : prop.category === 'villa' || prop.category === 'detached_house' ? 24 : 30;
  const bW = prop.category === 'complex' ? 54 : prop.category === 'villa' ? 50 : prop.category === 'residence' ? 34 : 42;
  const bx = Math.round((84 - bW) / 2);
  const by = 52 - bH;

  let roofMarkup = '';
  if (prop.roofStyle === 'gable') {
    roofMarkup = `<polygon points="${bx - 4},${by + 1} 42,${by - 12} ${bx + bW + 4},${by + 1}" fill="${roof}" stroke="#141720" stroke-width="2"/>`;
  } else if (prop.roofStyle === 'mansard') {
    roofMarkup = `<polygon points="${bx - 2},${by + 1} ${bx + 5},${by - 8} ${bx + bW - 5},${by - 8} ${bx + bW + 2},${by + 1}" fill="${roof}" stroke="#141720" stroke-width="2"/>`;
  } else if (prop.roofStyle === 'tiled') {
    roofMarkup = `<polygon points="${bx - 3},${by + 1} ${bx + 3},${by - 7} ${bx + bW - 3},${by - 7} ${bx + bW + 3},${by + 1}" fill="${roof}" stroke="#141720" stroke-width="2"/>`;
  } else {
    roofMarkup = `<rect x="${bx - 2}" y="${by - 4}" width="${bW + 4}" height="5" rx="1" fill="${roof}" stroke="#141720" stroke-width="1.8"/>`;
  }

  const rows = Math.min(5, Math.max(2, Math.round(floors / 2.5)));
  const cols = prop.category === 'residence' ? 3 : 4;
  let winMarkup = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = bx + 5 + c * Math.floor((bW - 10) / cols);
      const wy = by + 4 + r * Math.floor((bH - 13) / rows);
      winMarkup += `<rect x="${wx}" y="${wy}" width="5" height="4.5" rx="0.8" fill="#38bdf8" stroke="#141720" stroke-width="1"/>`;
      if (prop.hasBalcony && r > 0 && c % 2 === 0) {
        winMarkup += `<rect x="${wx - 1}" y="${wy + 4.2}" width="7" height="2" fill="#ffffff" stroke="#141720" stroke-width="0.8"/>`;
      }
    }
  }
  const gardenMarkup = prop.hasGarden
    ? `<circle cx="11" cy="46" r="6" fill="#22c55e" stroke="#141720" stroke-width="1.6"/><circle cx="73" cy="46" r="5.5" fill="#16a34a" stroke="#141720" stroke-width="1.6"/>`
    : '';
  const garageMarkup = `<rect x="${bx + bW - 14}" y="43" width="10" height="9" rx="1" fill="#475569" stroke="#141720" stroke-width="1.3"/>`;

  return `<svg viewBox="0 0 84 58" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="84" height="58" rx="6" fill="#dbeafe"/>
    <rect x="0" y="49" width="84" height="9" fill="#94a3b8"/>
    ${gardenMarkup}
    <rect x="${bx}" y="${by}" width="${bW}" height="${bH}" rx="2" fill="${facade}" stroke="#141720" stroke-width="2"/>
    ${roofMarkup}
    ${winMarkup}
    ${garageMarkup}
  </svg>`;
}

const PRIVACY_POLICY_URL = 'https://bugra4kagan.github.io/Angara-Mesaisi/privacy.html';

function rewardedAdsVisible(): boolean {
  const config = getMonetizationConfig();
  return config.productionEnabled || config.sandboxEnabled;
}

/** Without a cloud setup in this build there is nothing to sign in to; only an old safety copy may remain. */
function hasAccountScreen(): boolean {
  const account = cloudAccount.getState();
  return account.configured || account.hasLocalSafetyBackup;
}

export class ModalManager {
  private startGameDlg = createDialogShell('MESLEK VE MESAİ SEÇİMİ');
  private driverProfileDlg = createDialogShell('SÜRÜCÜ PROFİLİ');
  private profileDlg = createDialogShell('ANGARA MESAİSİ · AYARLAR');
  private storeDlg = createDialogShell('MAĞAZA');
  private leaderboardDlg = createDialogShell('SIRALAMA');
  private tagPhoneDlg = createDialogShell('TAG · ÇAĞRILAR', 'tag-phone-header');
  private financeDlg = createDialogShell('VARDİYA ÖZETİ · KASA');
  private pauseDlg = createDialogShell('MENÜ');
  private helpDlg = createDialogShell('NASIL OYNANIR?');
  private outcomeDlg = createDialogShell('SONUÇ');
  private accountDlg = createDialogShell('HESAP & BULUT YEDEK');
  private repairDlg = createDialogShell('OSTİM SERVİS & YOL YARDIM');
  private conditionDlg = createDialogShell('ARAÇ DURUMU & BAKIM');
  private fuelDlg = createDialogShell('AKARYAKIT & YOL YARDIM');
  private washDlg = createDialogShell('ANKARA OTO YIKAMA');

  private onDialogStateChange?: (openCount: number) => void;

  constructor(onDialogStateChange?: (openCount: number) => void) {
    this.onDialogStateChange = onDialogStateChange;
    const all = [
      this.startGameDlg.dialog,
      this.driverProfileDlg.dialog,
      this.profileDlg.dialog,
      this.storeDlg.dialog,
      this.leaderboardDlg.dialog,
      this.tagPhoneDlg.dialog,
      this.financeDlg.dialog,
      this.pauseDlg.dialog,
      this.helpDlg.dialog,
      this.outcomeDlg.dialog,
      this.accountDlg.dialog,
      this.repairDlg.dialog,
      this.conditionDlg.dialog,
      this.fuelDlg.dialog,
      this.washDlg.dialog,
    ];
    for (const d of all) {
      d.addEventListener('close', () => {
        d.returnValue = '';
        this.notifyCount();
      });
    }
  }

  private notifyCount(): void {
    const count = document.querySelectorAll('dialog.comic-dialog[open]').length;
    this.onDialogStateChange?.(count);
  }

  private show(dialog: HTMLDialogElement): void {
    if (!dialog.open) {
      dialog.showModal();
      this.notifyCount();
    }
  }

  // ==================== 0. OYUNA BAŞLA — MESLEK VE MESAİ SEÇİMİ ====================
  openNewGamePicker(
    initialSession: SessionMode,
    initialDifficulty: Difficulty,
    onLaunch: (career: CareerMode, sessionMode: SessionMode, difficulty: Difficulty) => void
  ): void {
    const { dialog, body, footer } = this.startGameDlg;
    body.replaceChildren();
    footer.replaceChildren();

    let sessionMode: SessionMode = initialSession;
    let difficulty: Difficulty = initialDifficulty;

    // Mode & Difficulty selector strip
    const controlsRow = document.createElement('div');
    controlsRow.className = 'dock-controls-row';

    const sessionGroup = document.createElement('div');
    sessionGroup.className = 'segmented-group';
    const quickBtn = document.createElement('button');
    quickBtn.type = 'button';
    quickBtn.className = `seg-btn ${sessionMode === 'quick' ? 'is-active' : ''}`;
    quickBtn.textContent = 'HIZLI GÜN';
    const careerBtn = document.createElement('button');
    careerBtn.type = 'button';
    careerBtn.className = `seg-btn ${sessionMode === 'career' ? 'is-active' : ''}`;
    careerBtn.textContent = 'KARİYER';
    const syncSess = () => {
      quickBtn.classList.toggle('is-active', sessionMode === 'quick');
      careerBtn.classList.toggle('is-active', sessionMode === 'career');
    };
    quickBtn.addEventListener('click', () => {
      sound.playClick();
      sessionMode = 'quick';
      syncSess();
    });
    careerBtn.addEventListener('click', () => {
      sound.playClick();
      sessionMode = 'career';
      syncSess();
    });
    sessionGroup.append(quickBtn, careerBtn);

    const diffGroup = document.createElement('div');
    diffGroup.className = 'segmented-group';
    const diffs: Array<{ id: Difficulty; label: string }> = [
      { id: 'easy', label: 'KOLAY' },
      { id: 'medium', label: 'ORTA' },
      { id: 'hard', label: 'ZOR' },
    ];
    const diffBtns: HTMLButtonElement[] = [];
    for (const d of diffs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `seg-btn ${d.id === difficulty ? 'is-active' : ''}`;
      b.textContent = d.label;
      b.addEventListener('click', () => {
        sound.playClick();
        difficulty = d.id;
        diffBtns.forEach((btn, i) => btn.classList.toggle('is-active', diffs[i].id === difficulty));
      });
      diffBtns.push(b);
      diffGroup.appendChild(b);
    }
    controlsRow.append(sessionGroup, diffGroup);

    // Dual Profession Cards
    const profGrid = document.createElement('div');
    profGrid.className = 'profession-grid';

    const taxiCard = document.createElement('button');
    taxiCard.type = 'button';
    taxiCard.className = 'prof-card prof-card--taxi';
    taxiCard.innerHTML = `
      <div class="prof-card-top">
        <span class="prof-card-icon">${renderPixelIconHtml('taxi_car', 28)}</span>
        <span class="prof-code-tag">06 T</span>
      </div>
      <div class="prof-card-title">TAKSİCİ OL</div>
      <div class="prof-card-desc">Kaldırımdan sürekli yolcu, taksimetre geliri. Plaka kirası, durak aidatı, yakıt &amp; bakım gideri.</div>
    `;
    taxiCard.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      onLaunch('taxi', sessionMode, difficulty);
    });

    const tagCard = document.createElement('button');
    tagCard.type = 'button';
    tagCard.className = 'prof-card prof-card--tag';
    tagCard.innerHTML = `
      <div class="prof-card-top">
        <span class="prof-card-icon">${renderPixelIconHtml('tag_car', 28)}</span>
        <span class="prof-code-tag">TAG</span>
      </div>
      <div class="prof-card-title">TAG'CI OL</div>
      <div class="prof-card-desc">Çoklu çağrıları karşılaştırıp özgürce seç! Plaka/durak gideri yok, düşük gider, rakip taksi riski.</div>
    `;
    tagCard.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      onLaunch('tag', sessionMode, difficulty);
    });

    profGrid.append(taxiCard, tagCard);

    const note = document.createElement('div');
    note.className = 'picker-economy-note';
    note.textContent =
      'Her iki meslek de aynı Ankara haritasını ve 2.5D sürüş mekaniklerini paylaşır; mesleğini ana menüden seçerek yeni mesaiye başlayabilirsin.';

    body.append(controlsRow, profGrid, note);

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'comic-btn continue-big-btn';
    cancelBtn.textContent = 'GERİ DÖN';
    cancelBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
    });
    footer.appendChild(cancelBtn);

    this.show(dialog);
  }

  // ==================== 0B. SÜRÜCÜ PROFİLİ (Ad & Portre Seçimi) ====================
  openDriverProfile(profile: PlayerProfile, onSave: (updated: PlayerProfile) => void): void {
    const { dialog, body, footer } = this.driverProfileDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const activeCareer = profile.savedShift?.career ?? profile.preferredCareer ?? 'taxi';
    let selectedPortraitId = profile.driverPortraitId ?? (activeCareer === 'taxi' ? 'driver_usta' : 'driver_genc');

    const nameBox = document.createElement('div');
    nameBox.className = 'settings-box';
    const nameLbl = document.createElement('label');
    nameLbl.className = 'field-label';
    nameLbl.textContent = 'SÜRÜCÜ ADI';
    const nameInput = document.createElement('input');
    nameInput.className = 'dark-input';
    nameInput.type = 'text';
    nameInput.maxLength = 24;
    nameInput.placeholder = 'ör. Kızılaylı Reis';
    nameInput.value = profile.username === 'MİSAFİR' ? '' : profile.username;

    const ageLbl = document.createElement('label');
    ageLbl.className = 'field-label';
    ageLbl.style.marginTop = '8px';
    ageLbl.textContent = 'YAŞIN (Türkçe hitap şeklini belirler)';
    const ageInput = document.createElement('input');
    ageInput.className = 'dark-input';
    ageInput.type = 'number';
    ageInput.min = '18';
    ageInput.max = '75';
    ageInput.value = String(profile.driverAge ?? 36);
    nameBox.append(nameLbl, nameInput, ageLbl, ageInput);

    const portBox = document.createElement('div');
    portBox.className = 'settings-box';
    const portTitle = document.createElement('div');
    portTitle.className = 'settings-box-title';
    portTitle.textContent = 'SÜRÜCÜ PORTRENİ SEÇ';

    const grid = document.createElement('div');
    grid.className = 'driver-portrait-grid';
    const cards: Array<{ id: string; el: HTMLButtonElement }> = [];

    for (const preset of DRIVER_PORTRAIT_PRESETS) {
      if (!canUseCosmeticPortrait(preset.id, profile.monetization?.ownedCosmeticPacks ?? [])) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `driver-portrait-choice ${preset.id === selectedPortraitId ? 'is-selected' : ''}`;
      const avatar = document.createElement('div');
      avatar.className = 'driver-portrait-thumb';
      avatar.innerHTML = renderComicPortraitHtml(preset.spec, 'happy', preset.label);
      const lbl = document.createElement('span');
      lbl.className = 'driver-portrait-label';
      lbl.textContent = preset.label;
      btn.append(avatar, lbl);
      btn.addEventListener('click', () => {
        sound.playClick();
        selectedPortraitId = preset.id;
        cards.forEach((c) => c.el.classList.toggle('is-selected', c.id === selectedPortraitId));
      });
      cards.push({ id: preset.id, el: btn });
      grid.appendChild(btn);
    }

    portBox.append(portTitle, grid);

    const lvl = computeTagLevel(profile.xp);
    const statsBox = document.createElement('div');
    statsBox.className = 'settings-box';
    statsBox.innerHTML = `
      <div class="settings-box-title">KARİYER ÖZETİ · SEVİYE ${lvl.level}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:14px;font-weight:700;">
        <div>Kasa: ₺${Math.round(profile.money)}</div>
        <div>Toplam Sefer: ${profile.taxiTrips + profile.tagTrips}</div>
        <div>Taksi Puanı: ★ ${profile.taxiReputation.toFixed(1)}</div>
        <div>TAG Puanı: ★ ${profile.tagReputation.toFixed(1)}</div>
      </div>
    `;

    const accountLinkBtn = document.createElement('button');
    accountLinkBtn.type = 'button';
    accountLinkBtn.className = 'comic-btn comic-btn--green';
    accountLinkBtn.style.padding = '10px 12px';
    accountLinkBtn.style.fontSize = '16px';
    accountLinkBtn.style.width = '100%';
    const acctSnap = cloudAccount.getState();
    accountLinkBtn.textContent =
      acctSnap.mode === 'authenticated'
        ? `☁️ HESAP & BULUT YEDEK (${acctSnap.linkedProviders.length} BAĞLI)`
        : '☁️ HESAP BAĞLA & BULUT YEDEK (İSTEĞE BAĞLI)';
    accountLinkBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      this.openAccountModal(onSave);
    });

    body.append(nameBox, portBox, statsBox);
    if (hasAccountScreen()) body.append(accountLinkBtn);
    for (const career of ['taxi', 'tag'] as const) {
      const slot = profile.careers?.[career];
      if (!slot) continue;
      const record = career === activeCareer ? profile.careerRecord ?? slot.careerRecord : slot.careerRecord;
      const panel = document.createElement('details');
      panel.open = career === activeCareer;
      panel.style.cssText = 'margin-top:10px;font-size:15px;line-height:1.55';
      const title = document.createElement('summary');
      title.textContent = (career === 'taxi' ? 'TAKSİ' : 'TAG') + ' · Görevler ve istatistikler';
      panel.append(title);
      const line = (text: string) => {
        const row = document.createElement('div');
        row.textContent = text;
        panel.append(row);
      };
      for (const g of missions(career, record)) {
        line(`${g.kind === 'daily' ? 'Günlük' : 'Haftalık'} · ${g.label} · ${g.state.count}/${g.target} · ₺${g.reward} ${g.state.count >= g.target ? '✓' : ''}`);
      }
      line('Kariyer modunda otomatik ödenir. Yenileme Ankara saatiyle gece yarısı ve pazartesi.');
      line(`Toplam ${slot.trips} sefer · ₺${Math.round(slot.totalEarned)} gelir · ₺${Math.round(sumLedger(slot.totalExpenses))} gider`);
      line(`${slot.discoveredDistricts.length} semt · ${slot.lostItemsReturned ?? 0} eşya iadesi · ${slot.rivalsEscaped} takipten kaçış`);
      if (record?.rides) {
        line(`Güncellemeden beri · ${record.rides} sefer · ${record.km.toFixed(1)} km rota · ★ ${(record.stars / record.rides).toFixed(2)}`);
        line(`${record.safe} kazasız · ${record.punctual} zamanında · ${record.returns} tekrar yolculuk`);
        line(`Bahşiş ₺${record.tips} · En yüksek ücret ₺${Math.round(record.best)} · Görev ₺${record.rewards}`);
      }
      line(career === 'taxi' ? 'Durakta durup telsizle sıraya gir.' : 'Çağrılarda randevu saatini ve kurumsal transferleri takip et.');
      statsBox.append(panel);
    }

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    saveBtn.textContent = 'PROFİLİ KAYDET';
    saveBtn.addEventListener('click', () => {
      sound.playCash();
      const parsedAge = Number.parseInt(ageInput.value, 10);
      const clampedAge = Number.isFinite(parsedAge) ? Math.max(18, Math.min(75, parsedAge)) : (profile.driverAge ?? 36);
      onSave({
        ...profile,
        username: nameInput.value.trim() || 'MİSAFİR',
        driverPortraitId: selectedPortraitId,
        driverAge: clampedAge,
      });
      dialog.close();
    });
    footer.appendChild(saveBtn);

    this.show(dialog);
  }

  // ==================== 1. AYARLAR (2.5D Kamera, Sürüş & Ses — ÖĞRETTİKLERİM ve 2D kaldırıldı) ====================
  openProfile(profile: PlayerProfile, onSave: (updated: PlayerProfile) => void): void {
    const { dialog, body, footer } = this.profileDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const draft: PlayerProfile = {
      ...profile,
      camera: { ...profile.camera, mode: '2.5d' },
      voice: { ...profile.voice },
      driving: { ...(profile.driving ?? { steeringSensitivity: 0.85, drivingAssist: true }) },
      learnedResponses: profile.learnedResponses.map((x) => ({ ...x })),
    };

    const offlineNotice = document.createElement('div');
    offlineNotice.className = 'settings-box';
    offlineNotice.style.background = '#fff9df';
    offlineNotice.innerHTML = `
      <div style="font-size:14px;font-weight:800;">
        Angara Mesaisi · %100 Çevrimdışı Tek Oyunculu · Gerçek Ankara Haritası: © OpenStreetMap contributors (ODbL). ${hasAccountScreen() ? 'Tüm ilerleme önce cihazına kaydedilir; dilersen isteğe bağlı Bulut Yedek bağlayabilirsin.' : 'Tüm ilerleme cihazına kaydedilir.'}
      </div>
    `;
    const openAcctFromSettings = document.createElement('button');
    openAcctFromSettings.type = 'button';
    openAcctFromSettings.className = 'comic-btn comic-btn--green';
    openAcctFromSettings.style.marginTop = '8px';
    openAcctFromSettings.style.padding = '8px 12px';
    openAcctFromSettings.style.fontSize = '15.5px';
    openAcctFromSettings.style.width = '100%';
    openAcctFromSettings.textContent = '☁️ HESAP & BULUT YEDEKLEME AYARLARI';
    openAcctFromSettings.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      this.openAccountModal(onSave);
    });
    if (hasAccountScreen()) offlineNotice.appendChild(openAcctFromSettings);
    const privacyLink = document.createElement('a');
    privacyLink.className = 'comic-btn privacy-link';
    privacyLink.href = PRIVACY_POLICY_URL;
    privacyLink.target = '_blank';
    privacyLink.rel = 'noopener';
    privacyLink.textContent = 'GİZLİLİK POLİTİKASI';
    offlineNotice.appendChild(privacyLink);

    const nameWrap = document.createElement('div');
    const nameLbl = document.createElement('label');
    nameLbl.className = 'field-label';
    nameLbl.textContent = 'Sürücü adın';
    const nameInput = document.createElement('input');
    nameInput.className = 'dark-input';
    nameInput.type = 'text';
    nameInput.maxLength = 24;
    nameInput.placeholder = 'ör. Kızılaylı Reis';
    nameInput.value = draft.username === 'MİSAFİR' ? '' : draft.username;
    nameWrap.append(nameLbl, nameInput);

    // GRAFİK KALİTESİ (Düşük / Orta / Yüksek — Android & iOS akıcı performans, pikselleşme olmadan net görüntü)
    const gfxBox = document.createElement('div');
    gfxBox.className = 'settings-box';
    const gfxTitle = document.createElement('div');
    gfxTitle.className = 'settings-box-title';
    gfxTitle.textContent = 'GRAFİK KALİTESİ';

    const gfxRow = document.createElement('div');
    gfxRow.style.display = 'grid';
    gfxRow.style.gridTemplateColumns = 'repeat(3, 1fr)';
    gfxRow.style.gap = '6px';
    gfxRow.style.marginTop = '6px';

    const gfxHint = document.createElement('div');
    gfxHint.style.fontSize = '13.5px';
    gfxHint.style.marginTop = '6px';
    gfxHint.style.opacity = '0.85';

    const qualityMeta: Array<{ id: 'low' | 'medium' | 'high'; label: string; desc: string }> = [
      { id: 'low', label: 'DÜŞÜK', desc: 'Zayıf telefonlar için sabit 30+ FPS · Net çözünürlük korunur, görüş mesafesi optimize edilir.' },
      { id: 'medium', label: 'ORTA', desc: 'Android & iPhone için dengeli 45–60 FPS · Canlı ve keskin çizgi roman şehir grafikleri.' },
      { id: 'high', label: 'YÜKSEK', desc: 'Güçlü cihazlar için tam 60 FPS · Maksimum çözünürlük ve tam şehir görüş mesafesi.' },
    ];
    if (!draft.graphicsQuality) {
      draft.graphicsQuality =
        typeof window !== 'undefined' && (('ontouchstart' in window) || (navigator.maxTouchPoints ?? 0) > 0)
          ? 'medium'
          : 'high';
    }
    const gfxButtons: Array<{ id: 'low' | 'medium' | 'high'; btn: HTMLButtonElement }> = [];
    const syncGfxButtons = () => {
      for (const item of gfxButtons) {
        const active = draft.graphicsQuality === item.id;
        item.btn.className = active ? 'comic-btn comic-btn--yellow' : 'comic-btn comic-btn--dark';
        item.btn.style.padding = '8px 4px';
        item.btn.style.fontSize = '14px';
      }
      const cur = qualityMeta.find((q) => q.id === draft.graphicsQuality) ?? qualityMeta[1];
      gfxHint.textContent = cur.desc;
    };
    for (const q of qualityMeta) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = q.label;
      b.addEventListener('click', () => {
        sound.playClick();
        draft.graphicsQuality = q.id;
        syncGfxButtons();
      });
      gfxButtons.push({ id: q.id, btn: b });
      gfxRow.appendChild(b);
    }
    syncGfxButtons();
    gfxBox.append(gfxTitle, gfxRow, gfxHint);

    // GÖRÜNÜM — Yalnızca 2.5D eğik kamera (açı, eğim ve yakınlık ayarları korunur!)
    const viewBox = document.createElement('div');
    viewBox.className = 'settings-box';
    const viewTitle = document.createElement('div');
    viewTitle.className = 'settings-box-title';
    viewTitle.textContent = '2.5D KAMERA GÖRÜNÜMÜ';

    const makeSlider = (
      label: string,
      min: number,
      max: number,
      step: number,
      val: number,
      fmt: (n: number) => string,
      onChange: (n: number) => void
    ) => {
      const row = document.createElement('div');
      row.className = 'slider-row';
      const head = document.createElement('div');
      head.className = 'slider-row-head';
      const l = document.createElement('span');
      l.textContent = label;
      const v = document.createElement('span');
      v.textContent = fmt(val);
      head.append(l, v);
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(val);
      inp.addEventListener('input', () => {
        const num = Number(inp.value);
        v.textContent = fmt(num);
        onChange(num);
      });
      row.append(head, inp);
      return row;
    };

    const tiltSlider = makeSlider('Eğim', 0.24, 1.0, 0.02, Math.max(0.24, draft.camera.tilt), (n) => `${Math.round(n * 100)}%`, (n) => (draft.camera.tilt = n));
    const rotSlider = makeSlider('Açı', -180, 180, 5, draft.camera.rotation, (n) => `${Math.round(n)}°`, (n) => (draft.camera.rotation = n));
    const zoomSlider = makeSlider('Yakınlık', 0.6, 1.45, 0.05, draft.camera.zoom, (n) => `${Math.round(n * 100)}%`, (n) => (draft.camera.zoom = n));

    const followLabel = document.createElement('label');
    followLabel.className = 'check-row';
    const followCb = document.createElement('input');
    followCb.type = 'checkbox';
    followCb.checked = draft.camera.followHeading;
    followCb.addEventListener('change', () => (draft.camera.followHeading = followCb.checked));
    const followSpan = document.createElement('span');
    followSpan.textContent = 'Kamera aracın yönünü izlesin (dokunmatik direksiyon araca göre hizalanır)';
    followLabel.append(followCb, followSpan);

    viewBox.append(viewTitle, tiltSlider, rotSlider, zoomSlider, followLabel);

    // SÜRÜŞ AYARLARI
    const drivingBox = document.createElement('div');
    drivingBox.className = 'settings-box';
    const drivingTitle = document.createElement('div');
    drivingTitle.className = 'settings-box-title';
    drivingTitle.textContent = 'SÜRÜŞ AYARLARI';

    const sensLabelFmt = (n: number) => {
      const pct = Math.round(n * 100);
      const tag = n <= 0.7 ? 'Yumuşak' : n >= 1.15 ? 'Seri' : 'Dengeli';
      return `%${pct} (${tag})`;
    };
    const sensSlider = makeSlider(
      'Direksiyon hassasiyeti',
      0.45,
      1.5,
      0.05,
      draft.driving.steeringSensitivity,
      sensLabelFmt,
      (n) => (draft.driving.steeringSensitivity = n)
    );

    const assistLabel = document.createElement('label');
    assistLabel.className = 'check-row';
    const assistCb = document.createElement('input');
    assistCb.type = 'checkbox';
    assistCb.checked = draft.driving.drivingAssist;
    assistCb.addEventListener('change', () => (draft.driving.drivingAssist = assistCb.checked));
    const assistSpan = document.createElement('span');
    assistSpan.textContent = 'Sürüş yardımı (yumuşak şerit takibi, kolay durma ve kaldırım dengesi)';
    assistLabel.append(assistCb, assistSpan);

    drivingBox.append(drivingTitle, sensSlider, assistLabel);

    // KONUŞMA VE SES
    const voiceBox = document.createElement('div');
    voiceBox.className = 'settings-box';
    const voiceTitle = document.createElement('div');
    voiceTitle.className = 'settings-box-title';
    voiceTitle.textContent = 'KONUŞMA VE SES';

    const freeLabel = document.createElement('label');
    freeLabel.className = 'check-row';
    const freeCb = document.createElement('input');
    freeCb.type = 'checkbox';
    freeCb.checked = draft.voice.freeChatEnabled;
    freeCb.addEventListener('change', () => (draft.voice.freeChatEnabled = freeCb.checked));
    const freeSpan = document.createElement('span');
    freeSpan.textContent = 'Yolcu sohbeti: yolcularla çevrimdışı konuşma ve mizahi yanıtlar';
    freeLabel.append(freeCb, freeSpan);

    const ttsLabel = document.createElement('label');
    ttsLabel.className = 'check-row';
    const ttsCb = document.createElement('input');
    ttsCb.type = 'checkbox';
    ttsCb.checked = draft.voice.ttsEnabled;
    ttsCb.addEventListener('change', () => (draft.voice.ttsEnabled = ttsCb.checked));
    const ttsSpan = document.createElement('span');
    ttsSpan.textContent = 'Karakterler Türkçe sesli konuşsun (Cihaz TTS)';
    ttsLabel.append(ttsCb, ttsSpan);

    const sfxLabel = document.createElement('label');
    sfxLabel.className = 'check-row';
    const sfxCb = document.createElement('input');
    sfxCb.type = 'checkbox';
    sfxCb.checked = draft.voice.sfxEnabled;
    sfxCb.addEventListener('change', () => (draft.voice.sfxEnabled = sfxCb.checked));
    const sfxSpan = document.createElement('span');
    sfxSpan.textContent = 'Oyun sesleri (motor, ortam, korna, efektler)';
    sfxLabel.append(sfxCb, sfxSpan);

    const volSlider = makeSlider(
      'Efekt & korna ses seviyesi',
      0,
      1,
      0.05,
      draft.voice.sfxVolume,
      (n) => `${Math.round(n * 100)}%`,
      (n) => (draft.voice.sfxVolume = n)
    );

    const engineSlider = makeSlider(
      'Motor ses seviyesi',
      0,
      1,
      0.05,
      draft.voice.engineVolume ?? 0.5,
      (n) => `${Math.round(n * 100)}%`,
      (n) => (draft.voice.engineVolume = n)
    );

    const ambienceSlider = makeSlider(
      'Şehir & hava ortam sesi',
      0,
      1,
      0.05,
      draft.voice.ambienceVolume ?? 0.45,
      (n) => `${Math.round(n * 100)}%`,
      (n) => (draft.voice.ambienceVolume = n)
    );

    const musicLabel = document.createElement('label');
    musicLabel.className = 'check-row';
    const musicCb = document.createElement('input');
    musicCb.type = 'checkbox';
    musicCb.checked = draft.voice.musicEnabled ?? true;
    musicCb.addEventListener('change', () => (draft.voice.musicEnabled = musicCb.checked));
    const musicSpan = document.createElement('span');
    musicSpan.textContent = 'Ankara bağlama & radyo enstrümantal müziği';
    musicLabel.append(musicCb, musicSpan);

    const musicSlider = makeSlider(
      'Müzik & radyo ses seviyesi',
      0,
      1,
      0.05,
      draft.voice.musicVolume ?? 0.45,
      (n) => `${Math.round(n * 100)}%`,
      (n) => (draft.voice.musicVolume = n)
    );

    voiceBox.append(
      voiceTitle,
      freeLabel,
      ttsLabel,
      musicLabel,
      musicSlider,
      sfxLabel,
      engineSlider,
      ambienceSlider,
      volSlider
    );

    body.append(offlineNotice, nameWrap, gfxBox, viewBox, drivingBox, voiceBox);

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    saveBtn.textContent = 'KAYDET';
    saveBtn.addEventListener('click', () => {
      sound.playCash();
      draft.username = nameInput.value.trim() || 'MİSAFİR';
      draft.camera.mode = '2.5d';
      onSave(draft);
      dialog.close();
    });
    footer.appendChild(saveBtn);

    this.show(dialog);
  }

  // ==================== 2. MAĞAZA: GALERİ · ÖZELLEŞTİR · EMLAK · İŞLETME ====================
  openStore(
    profile: PlayerProfile,
    onUpdateProfile: (p: PlayerProfile) => void,
    storeCtx?: { initialTab?: 'property'; onNavigateHome?: (propertyId: string) => void }
  ): void {
    const { dialog, body, footer } = this.storeDlg;
    dialog.classList.add('store-dialog');
    if (!profile.customization) profile.customization = createDefaultCustomization();
    const initialCareer = profile.preferredCareer ?? 'taxi';
    profile.boss = hydrateBossState(initialCareer, profile.boss ?? profile.careers?.[initialCareer]?.boss);

    let activeTab: 'vehicles' | 'garage' | 'property' | 'business' | 'cosmetics' = storeCtx?.initialTab ?? 'vehicles';
    let cosmeticBusy = false;
    const packOptions = new Map<string, { career: CareerMode; options: string[]; portrait: string; frame: PortraitFrameId }>();
    const commitCosmetics = (message: string) => {
      noticeBanner = message;
      onUpdateProfile({ ...profile });
    };
    let activeSlot: CustomSlot = 'rim';
    let previewCareer: CareerMode = initialCareer;
    let previewOverride: Partial<VehicleCustomizationState> = {};
    let noticeBanner = '';
    let propFilter: 'all' | 'mine' | 'rent' | 'flat' | 'house' = 'all';
    let plateTier: CustomPlateTier = 'custom';
    let plateDraft = '';
    const selectedHireVehicle: Record<string, string> = {};

    const slotMeta: Array<{ slot: CustomSlot; label: string; field: keyof Omit<VehicleCustomizationState, 'ownedIds'> }> = [
      { slot: 'rim', label: 'JANT', field: 'equippedRim' },
      { slot: 'wrap', label: 'KAPLAMA', field: 'equippedWrap' },
      { slot: 'plate', label: 'PLAKA', field: 'equippedPlate' },
      { slot: 'roofSign', label: 'TAVAN', field: 'equippedRoofSign' },
      { slot: 'accessory', label: 'AKSESUAR', field: 'equippedAccessory' },
    ];


    const commitProfile = (bannerMsg?: string) => {
      const career = profile.preferredCareer ?? 'taxi';
      const boss = hydrateBossState(career, profile.boss);
      profile.boss = boss;
      const ms = claimEligibleBossMilestones(career, boss, profile.unlockedVehicles);
      if (ms.totalReward > 0) {
        profile.money += ms.totalReward;
        profile.totalEarned += ms.totalReward;
        const names = ms.newlyClaimed.map((m) => m.title).join(', ');
        noticeBanner = `🏆 Kariyer Hedefi: ${names} (+₺${ms.totalReward})!`;
        sound.playCash();
      } else if (bannerMsg) {
        noticeBanner = bannerMsg;
      }
      onUpdateProfile({
        ...profile,
        boss: {
          ...boss,
          ownedPropertyIds: [...boss.ownedPropertyIds],
          hiredDrivers: boss.hiredDrivers.map((d) => ({ ...d })),
          claimedMilestones: [...boss.claimedMilestones],
        },
      });
    };

    const render = () => {
      body.replaceChildren();
      footer.replaceChildren();

      const activeCareer = profile.preferredCareer ?? 'taxi';
      const boss = hydrateBossState(activeCareer, profile.boss);
      profile.boss = boss;
      const prefix = activeCareer === 'taxi' ? 'taxi_' : 'tag_';
      const careerOwnedVehIds = Array.from(new Set(profile.unlockedVehicles.filter((id) => id.startsWith(prefix))));
      const garageCap = computeGarageCapacity(boss);
      const nextGarageCost = getNextGarageUpgradeCost(boss);
      const isTag = activeCareer === 'tag';
      const ownedCardCls = isTag ? 'is-owned-tag' : 'is-owned-taxi';
      const buildGarageUpgrade = (price: number): HTMLButtonElement => {
        const affordable = profile.money >= price;
        const button = sheetButton(`+1 YER · ₺${price.toLocaleString('tr-TR')}`, `card-btn ${affordable ? 'comic-btn--yellow' : ''}`, () => {
          if (!affordable) return;
          sound.playCash();
          profile.money -= price;
          boss.extraGarageSlots += 1;
          commitProfile(`Garaj büyüdü: ${computeGarageCapacity(boss)} araç.`);
          render();
        });
        button.disabled = !affordable;
        return button;
      };

      const wallet = document.createElement('div');
      wallet.className = 'settings-box';
      wallet.style.flexDirection = 'row';
      wallet.style.justifyContent = 'space-between';
      wallet.style.alignItems = 'center';
      wallet.style.borderLeft = `6px solid ${isTag ? '#16a34a' : '#f59e0b'}`;
      const wLeft = document.createElement('span');
      wLeft.style.fontWeight = '900';
      wLeft.textContent = `${isTag ? 'TAG' : '06 TAKSİ'} Kasa: ₺${Math.round(profile.money).toLocaleString('tr-TR')}`;
      const wRight = document.createElement('span');
      wRight.style.fontWeight = '800';
      if (isTag) {
        const tier = computeTagDriverTier(profile.tagTrips ?? 0, profile.tagReputation ?? 4.7, profile.xp ?? 0);
        wRight.textContent = `${tier.label} · Sv.${computeTagLevel(profile.xp).level}`;
        wRight.style.color = tier.badgeColor;
      } else {
        wRight.textContent = `Sv.${computeTagLevel(profile.xp).level} · Garaj ${careerOwnedVehIds.length}/${garageCap}`;
      }
      wallet.append(wLeft, wRight);
      body.appendChild(wallet);

      if (noticeBanner) {
        const bn = document.createElement('div');
        bn.className = 'boss-banner';
        bn.textContent = noticeBanner;
        body.appendChild(bn);
      }

      // Top Mode Tabs: GALERİ | ÖZELLEŞTİR | EMLAK | İŞLETME | KOZMETİK
      const mainTabs = document.createElement('div');
      mainTabs.className = 'segmented-group garage-top-tabs';
      const tabsDef: Array<{ id: typeof activeTab; label: string }> = [
        { id: 'vehicles', label: 'GALERİ' },
        { id: 'garage', label: 'ÖZELLEŞTİR' },
        { id: 'property', label: 'EVLER' },
        { id: 'business', label: 'İŞLETME' },
      ];
      // Release builds have no trial store, but packs a player already has stay usable.
      const trialStore = getMonetizationConfig().sandboxEnabled;
      const ownedPacks = profile.monetization?.ownedCosmeticPacks ?? [];
      if (trialStore || ownedPacks.length > 0) tabsDef.push({ id: 'cosmetics', label: 'KOZMETİK' });
      mainTabs.style.gridTemplateColumns = `repeat(${tabsDef.length}, minmax(0, 1fr))`;
      for (const td of tabsDef) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `seg-btn ${activeTab === td.id ? 'is-active' : ''}`;
        btn.textContent = td.label;
        btn.addEventListener('click', () => {
          sound.playClick();
          activeTab = td.id;
          previewOverride = {};
          render();
        });
        mainTabs.appendChild(btn);
      }
      body.appendChild(mainTabs);

      if (activeTab === 'garage') {
        const cust = profile.customization!;
        const effectivePreview: VehicleCustomizationState = { ...cust, ...previewOverride };
        const activeVeh = getVehicleById(
          previewCareer === 'taxi' ? profile.activeTaxiVehicle : profile.activeTagVehicle
        );

        // Live Vehicle Preview Card + Career Toggle (preserves Yellow Taxi & Green TAG identities!)
        const previewCard = document.createElement('div');
        previewCard.className = 'garage-preview-card';

        const prevHead = document.createElement('div');
        prevHead.className = 'garage-preview-head';
        const prevTitle = document.createElement('span');
        prevTitle.textContent = `CANLI ÖNİZLEME · ${activeVeh.name.toLocaleUpperCase('tr-TR')}`;
        const careerToggle = document.createElement('div');
        careerToggle.className = 'segmented-group';
        const tBtn = document.createElement('button');
        tBtn.type = 'button';
        tBtn.className = `seg-btn ${previewCareer === 'taxi' ? 'is-active' : ''}`;
        tBtn.textContent = 'SARI TAKSİ';
        tBtn.addEventListener('click', () => {
          sound.playClick();
          previewCareer = 'taxi';
          render();
        });
        const gBtn = document.createElement('button');
        gBtn.type = 'button';
        gBtn.className = `seg-btn ${previewCareer === 'tag' ? 'is-active' : ''}`;
        gBtn.textContent = 'TAG SİVİL';
        gBtn.addEventListener('click', () => {
          sound.playClick();
          previewCareer = 'tag';
          render();
        });
        careerToggle.append(tBtn, gBtn);
        prevHead.append(prevTitle, careerToggle);

        const prevStage = document.createElement('div');
        prevStage.className = 'garage-preview-stage';
        const effectivePlateObj = getEffectiveVehiclePlate(activeVeh, boss, effectivePreview);
        const draftCheck = activeSlot === 'plate' && plateDraft.trim() ? validateCustomPlate(plateDraft, plateTier) : null;
        prevStage.innerHTML = renderGaragePreviewSvg(
          previewCareer,
          activeVeh.color,
          effectivePreview,
          draftCheck?.ok
            ? { text: draftCheck.normalized, accentHex: PLATE_TIER_META[plateTier].accentHex }
            : effectivePlateObj
        );

        previewCard.append(prevHead, prevStage);
        body.appendChild(previewCard);

        // 5 Customization Category Pills
        const slotRow = document.createElement('div');
        slotRow.className = 'garage-slot-pills';
        for (const sm of slotMeta) {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.className = `garage-slot-pill ${activeSlot === sm.slot ? 'is-active' : ''}`;
          sb.textContent = sm.label;
          sb.addEventListener('click', () => {
            sound.playClick();
            activeSlot = sm.slot;
            previewOverride = {};
            render();
          });
          slotRow.appendChild(sb);
        }
        body.appendChild(slotRow);

        // Custom Per-Vehicle Fictional License Plate Studio inside PLAKA category!
        if (activeSlot === 'plate') {
          const curVehPlate = getEffectiveVehiclePlate(activeVeh, boss, cust);
          const studio = document.createElement('div');
          studio.className = `boss-card ${ownedCardCls}`;
          const stHead = document.createElement('div');
          stHead.innerHTML = `<div style="font-weight:900;font-size:15px;">🪪 KİŞİSEL PLAKA ATÖLYESİ · ${activeVeh.name}</div>
            <div style="font-size:13.5px;font-weight:700;color:#334155;margin-top:2px;">
              Mevcut Plaka: <strong>${curVehPlate.text}</strong> · Ön ve arka tamponda görünür, her araca özel kaydedilir!
            </div>`;
          studio.appendChild(stHead);

          const tierRow = document.createElement('div');
          tierRow.className = 'boss-btn-row';
          (['standard', 'custom', 'premium'] as CustomPlateTier[]).forEach((t) => {
            const tm = PLATE_TIER_META[t];
            const tb = document.createElement('button');
            tb.type = 'button';
            tb.className = `garage-slot-pill ${plateTier === t ? 'is-active' : ''}`;
            tb.textContent = `${tm.label} (₺${tm.price})`;
            tb.addEventListener('click', () => {
              sound.playClick();
              plateTier = t;
              render();
            });
            tierRow.appendChild(tb);
          });
          studio.appendChild(tierRow);

          const tMeta = PLATE_TIER_META[plateTier];
          const tHint = document.createElement('div');
          tHint.style.fontSize = '13.5px';
          tHint.style.fontWeight = '700';
          tHint.style.color = '#475569';
          tHint.textContent = tMeta.description;
          studio.appendChild(tHint);

          const inputRow = document.createElement('div');
          inputRow.className = 'boss-btn-row';
          const pInput = document.createElement('input');
          pInput.type = 'text';
          pInput.maxLength = 11;
          pInput.className = 'boss-select';
          pInput.style.flex = '1';
          pInput.style.minWidth = '150px';
          pInput.style.textTransform = 'uppercase';
          pInput.placeholder = activeCareer === 'taxi' ? 'Örn: 06 T 4206' : 'Örn: 06 ANG 06';
          pInput.value = plateDraft || curVehPlate.text;

          const errEl = document.createElement('div');
          errEl.style.fontSize = '13.5px';
          errEl.style.fontWeight = '800';
          errEl.style.color = '#b91c1c';

          const buyPlateBtn = document.createElement('button');
          buyPlateBtn.type = 'button';
          buyPlateBtn.className = 'comic-btn comic-btn--success';
          buyPlateBtn.style.padding = '6px 11px';
          buyPlateBtn.style.fontSize = '13.5px';
          buyPlateBtn.textContent = `PLAKAYI TAK · ₺${tMeta.price}`;

          const syncPlateValidity = () => {
            plateDraft = pInput.value;
            const res = validateCustomPlate(plateDraft, plateTier);
            if (!res.ok) {
              errEl.textContent = res.error ?? 'Geçersiz plaka.';
              buyPlateBtn.disabled = true;
            } else if (profile.money < tMeta.price) {
              errEl.textContent = `Yetersiz bakiye (₺${tMeta.price} gerekir).`;
              buyPlateBtn.disabled = true;
            } else {
              errEl.textContent = '';
              buyPlateBtn.disabled = false;
            }
          };
          pInput.addEventListener('input', syncPlateValidity);
          buyPlateBtn.addEventListener('click', () => {
            const res = validateCustomPlate(pInput.value, plateTier);
            if (!res.ok || profile.money < tMeta.price) return;
            sound.playCash();
            profile.money -= tMeta.price;
            boss.customPlates[activeVeh.id] = {
              text: res.normalized,
              tier: plateTier,
              accentHex: tMeta.accentHex,
            };
            plateDraft = res.normalized;
            commitProfile(`🪪 ${activeVeh.name} plakası "${res.normalized}" olarak güncellendi!`);
            render();
          });
          syncPlateValidity();
          inputRow.append(pInput, buyPlateBtn);
          studio.append(inputRow, errEl);
          body.appendChild(studio);
        }

        // Parts Grid for active category
        const slotInfo = slotMeta.find((s) => s.slot === activeSlot)!;
        const partsGrid = document.createElement('div');
        partsGrid.className = 'garage-parts-grid';

        for (const part of CUSTOM_PARTS.filter((p) => p.slot === activeSlot)) {
          const isPremiumPart = Boolean(part.premiumPackId);
          const owned = isPremiumPart
            ? Boolean(profile.monetization?.ownedCosmeticPacks.includes(part.premiumPackId!))
            : part.price === 0 || cust.ownedIds.includes(part.id);
          if (isPremiumPart && !owned && !trialStore) continue;
          const equipped = cust[slotInfo.field] === part.id;
          const isPreviewing = !equipped && effectivePreview[slotInfo.field] === part.id;

          const card = document.createElement('div');
          card.className = `garage-part-card ${equipped ? 'is-equipped' : isPreviewing ? 'is-previewing' : ''}`;
          card.addEventListener('click', () => {
            if (owned && !equipped) {
              sound.playClick();
              cust[slotInfo.field] = part.id;
              previewOverride = {};
              onUpdateProfile({ ...profile, customization: { ...cust, ownedIds: [...cust.ownedIds] } });
              render();
            } else if (!owned) {
              sound.playClick();
              previewOverride = { [slotInfo.field]: part.id };
              render();
            }
          });

          const top = document.createElement('div');
          top.className = 'garage-part-top';
          const sw = document.createElement('span');
          sw.className = 'garage-part-swatch';
          sw.style.background = part.swatch;
          const nm = document.createElement('div');
          nm.className = 'garage-part-name';
          nm.textContent = part.name;
          top.append(sw, nm);

          const desc = document.createElement('div');
          desc.className = 'garage-part-desc';
          desc.textContent = part.desc;

          const actBtn = document.createElement('button');
          actBtn.type = 'button';
          if (equipped) {
            actBtn.className = 'comic-btn comic-btn--dark garage-part-btn';
            actBtn.textContent = 'TAKILI';
            actBtn.disabled = true;
          } else if (owned) {
            actBtn.className = 'comic-btn comic-btn--yellow garage-part-btn';
            actBtn.textContent = 'TAK';
          } else if (isPremiumPart) {
            actBtn.className = 'comic-btn garage-part-btn';
            actBtn.style.background = '#fef3c7';
            actBtn.textContent = '✨ KOZMETİK PAKET';
            actBtn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              sound.playClick();
              activeTab = 'cosmetics';
              previewOverride = {};
              render();
            });
          } else {
            const canBuy = profile.money >= part.price;
            actBtn.className = `comic-btn ${canBuy ? 'comic-btn--success' : ''} garage-part-btn`;
            actBtn.textContent = `SATIN AL · ₺${part.price}`;
            actBtn.disabled = !canBuy;
            actBtn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              if (!canBuy) return;
              sound.playCash();
              profile.money -= part.price;
              if (!cust.ownedIds.includes(part.id)) cust.ownedIds.push(part.id);
              cust[slotInfo.field] = part.id;
              previewOverride = {};
              onUpdateProfile({ ...profile, customization: { ...cust, ownedIds: [...cust.ownedIds] } });
              render();
            });
          }

          card.append(top, desc, actBtn);
          partsGrid.appendChild(card);
        }
        body.appendChild(partsGrid);
      } else if (activeTab === 'cosmetics') {
        const mon = hydrateMonetizationState(profile.monetization);
        profile.monetization = mon;
        const intro = document.createElement('p');
        intro.className = 'premium-store-intro';
        intro.textContent = trialStore
          ? 'Görünümleri Taksi ve TAG üzerinde dene. Paketler sadece görsel. Bu deneme mağazasında ücret alınmaz.'
          : 'Koleksiyonundaki görünümleri Taksi ve TAG araçlarına uygula.';
        body.appendChild(intro);

        for (const pack of PREMIUM_COSMETIC_PRODUCTS) {
          const owned = mon.ownedCosmeticPacks.includes(pack.productId);
          if (!owned && !trialStore) continue;
          const pending = mon.pendingPurchases.some((entry) => entry.productId === pack.productId);
          const parts = pack.unlockPartIds.map(getCustomPart);
          const bySlot = slotMeta.map(({ slot, label }) => ({ label, parts: parts.filter((part) => part.slot === slot) }))
            .filter((option) => option.parts.length > 0);
          const frames = PORTRAIT_FRAME_CATALOG.filter(({ id }) => id === 'none' || pack.unlockPortraitFrames.includes(id));
          const portraits = DRIVER_PORTRAIT_PRESETS.filter(({ id }) => pack.unlockPortraitIds?.includes(id));
          const options = packOptions.get(pack.productId) ?? {
            career: activeCareer, options: bySlot.map(({ parts }) => parts[0].id),
            portrait: portraits[0]?.id ?? '', frame: pack.unlockPortraitFrames[0] ?? 'none',
          };
          packOptions.set(pack.productId, options);

          const card = document.createElement('article');
          card.className = 'premium-pack';
          card.dataset.pack = pack.productId;
          card.style.setProperty('--pack-accent', pack.accentColor);
          const label = document.createElement('h3');
          label.textContent = pack.titleTr;
          const status = document.createElement('span');
          status.className = 'premium-pack-status';
          status.textContent = owned ? 'Koleksiyonda' : pending ? 'Onay bekliyor' : 'Ücretsiz deneme';
          const header = document.createElement('div');
          header.className = 'premium-pack-header';
          header.append(label, status);

          const stage = document.createElement('div');
          stage.className = 'premium-pack-stage';
          const vehicleStage = document.createElement('div');
          vehicleStage.className = 'premium-vehicle-stage';
          const faceStage = document.createElement('div');
          faceStage.className = 'premium-face-stage';
          stage.append(faceStage, vehicleStage);

          const updatePreview = () => {
            const sample = options.career === 'taxi' ? profile.activeTaxiVehicle : profile.activeTagVehicle;
            const preview = buildCosmeticPreview(createDefaultCustomization(), options.options);
            vehicleStage.innerHTML = renderGaragePreviewSvg(options.career, getVehicleById(sample).color, preview);
            faceStage.replaceChildren();
            if (!portraits.length) return;
            const preset = portraits.find((entry) => entry.id === options.portrait) ?? portraits[0];
            const image = document.createElement('div');
            image.className = `premium-frame portrait-frame-${options.frame}`;
            image.innerHTML = renderComicPortraitHtml(preset.spec, 'neutral', preset.label);
            faceStage.append(image);
          };
          updatePreview();

          const controls = document.createElement('details');
          controls.className = 'premium-preview-controls';
          const summary = document.createElement('summary');
          summary.textContent = 'Önizlemeyi kişiselleştir';
          controls.append(summary);
          const selectors = document.createElement('div');
          selectors.className = 'premium-preview-selectors';
          const picker = (title: string, items: readonly { value: string; text: string }[], active: string,
            onChange: (value: string) => void) => {
            const field = document.createElement('label');
            field.textContent = title;
            const select = document.createElement('select');
            select.setAttribute('aria-label', `${pack.titleTr} · ${title}`);
            for (const item of items) select.add(new Option(item.text, item.value));
            select.value = active;
            select.addEventListener('change', () => {
              onChange(select.value);
              updatePreview();
            });
            field.append(select);
            selectors.append(field);
          };
          picker('Araç', [{ value: 'taxi', text: 'Taksi' }, { value: 'tag', text: 'TAG' }], options.career,
            (value) => { options.career = value === 'tag' ? 'tag' : 'taxi'; });
          bySlot.forEach(({ label: slot, parts }, i) => {
            if (parts.length > 1) picker(slot, parts.map(({ id, name }) => ({ value: id, text: name })), options.options[i],
              (value) => { options.options[i] = value; });
          });
          if (portraits.length) {
            picker('Portre', portraits.map(({ id, label: name }) => ({ value: id, text: name })), options.portrait,
              (value) => { options.portrait = value; });
            picker('Çerçeve', frames.map(({ id, labelTr }) => ({ value: id, text: labelTr })), options.frame,
              (value) => { options.frame = value as PortraitFrameId; });
          }
          controls.append(selectors);

          const description = document.createElement('p');
          description.textContent = pack.descriptionTr;
          const action = document.createElement('button');
          action.type = 'button';
          action.className = 'comic-btn comic-btn--yellow premium-action';
          action.textContent = owned ? `UYGULA · ${activeCareer === 'taxi' ? 'TAKSİ' : 'TAG'}` : pending ? 'ONAY DURUMUNU KONTROL ET' : 'DENEME PAKETİNİ AÇ';
          action.disabled = cosmeticBusy;
          action.addEventListener('click', async () => {
            if (cosmeticBusy) return;
            if (owned) {
              profile.customization = buildCosmeticPreview(profile.customization ?? createDefaultCustomization(), options.options);
              if (portraits.length && canUseCosmeticPortrait(options.portrait, mon.ownedCosmeticPacks)) {
                profile.driverPortraitId = options.portrait;
                // Read the live state: other cards on this tab may have refreshed it since this card was drawn
                profile.monetization!.equippedPortraitFrame = options.frame;
              }
              monetization.syncCosmeticEntitlements(profile);
              commitCosmetics('Seçtiğin görünüm uygulandı.');
              render();
              return;
            }
            cosmeticBusy = true;
            render();
            try {
              const result = pending
                ? await monetization.restoreCosmeticPurchases(profile)
                : await monetization.purchaseCosmeticPack(profile, pack.productId);
              commitCosmetics(result.messageTr);
            } finally {
              cosmeticBusy = false;
              if (dialog.open) render();
            }
          });
          card.append(header, stage, description, controls, action);
          body.appendChild(card);
        }

        const restore = document.createElement('button');
        restore.type = 'button';
        restore.className = 'comic-btn comic-btn--dark premium-restore';
        restore.textContent = 'DENEME PAKETLERİNİ GERİ YÜKLE';
        restore.disabled = cosmeticBusy;
        restore.addEventListener('click', async () => {
          if (cosmeticBusy) return;
          cosmeticBusy = true;
          render();
          try {
            const result = await monetization.restoreCosmeticPurchases(profile);
            commitCosmetics(result.messageTr);
          } finally {
            cosmeticBusy = false;
            if (dialog.open) render();
          }
        });
        if (trialStore) {
          body.appendChild(restore);
          const testPanel = this.buildStoreTestPanel();
          if (testPanel) body.appendChild(testPanel);

          // Privacy, Age-Appropriate Ads & Consent Preferences Card
          body.appendChild(
            this.buildConsentPreferencesCard(profile, () => {
              commitProfile('🛡️ Gizlilik ve reklam tercihlerin kaydedildi.');
              render();
            })
          );
        }
      } else if (activeTab === 'property') {
        // ==================== EVLER ====================
        const homes = getDriverHomes(boss);
        const garageRow = document.createElement('div');
        garageRow.className = 'boss-summary-bar';
        const garageText = document.createElement('span');
        garageText.textContent = `Garaj ${careerOwnedVehIds.length}/${garageCap} araç`;
        garageRow.append(garageText);
        if (nextGarageCost !== null) garageRow.append(buildGarageUpgrade(nextGarageCost));
        body.append(garageRow);

        const groups: Array<{ id: typeof propFilter; label: string; match: (p: PropertyDef) => boolean }> = [
          { id: 'all', label: 'HEPSİ', match: () => true },
          { id: 'mine', label: `EVLERİM (${homes.length})`, match: (p) => homes.includes(p) },
          { id: 'rent', label: 'KİRALIK', match: (p) => p.rentPerDay !== null },
          { id: 'flat', label: 'DAİRE', match: (p) => p.category !== 'villa' && p.category !== 'detached_house' },
          { id: 'house', label: 'MÜSTAKİL', match: (p) => p.category === 'villa' || p.category === 'detached_house' },
        ];
        const filterRow = document.createElement('div');
        filterRow.className = 'garage-slot-pills';
        for (const group of groups) {
          const pill = sheetButton(group.label, '', () => { propFilter = group.id; render(); });
          pill.className = `garage-slot-pill ${propFilter === group.id ? 'is-active' : ''}`;
          filterRow.append(pill);
        }
        body.append(filterRow);

        const rank = (p: PropertyDef) => (boss.homePropertyId === p.id ? 0 : homes.includes(p) ? 1 : 2);
        const shown = ANKARA_PROPERTIES.filter(groups.find((g) => g.id === propFilter)!.match)
          .sort((a, b) => rank(a) - rank(b) || a.buyPrice - b.buyPrice);
        if (!shown.length) body.append(sheetMessage('Henüz evin yok.'));

        for (const prop of shown) {
          const isOwned = boss.ownedPropertyIds.includes(prop.id);
          const isRented = !isOwned && boss.rentedPropertyId === prop.id;
          const isHome = boss.homePropertyId === prop.id;
          const card = document.createElement('div');
          card.className = `boss-card prop-card ${isOwned || isRented ? ownedCardCls : ''}`;

          const head = document.createElement('div');
          head.className = 'prop-head';
          const thumb = document.createElement('div');
          thumb.className = 'dealer-preview-mini prop-thumb';
          thumb.innerHTML = renderPropertyPreviewSvg(prop);
          const info = document.createElement('div');
          info.className = 'prop-info';
          const title = document.createElement('div');
          title.className = 'card-title';
          title.textContent = prop.name;
          const facts = document.createElement('div');
          facts.className = 'card-facts';
          facts.textContent = `😴 +${homeRestSpot(prop).perHour}/saat · 🚗 +${prop.garageBonus} garaj`;
          info.append(title, facts);
          if (isHome || isOwned || isRented) {
            const pill = document.createElement('span');
            pill.className = `boss-pill ${isHome ? 'is-home' : ''}`;
            pill.textContent = isHome ? (isRented ? 'EVİN · KİRA' : 'EVİN') : isOwned ? 'TAPULU' : 'KİRALIK';
            info.append(pill);
          }
          head.append(thumb, info);

          const buttons = document.createElement('div');
          buttons.className = 'boss-btn-row';
          const action = (label: string, enabled: boolean, tone: string, onClick: () => void) => {
            const button = sheetButton(label, `card-btn ${enabled ? tone : ''}`, () => { onClick(); render(); });
            button.disabled = !enabled;
            buttons.append(button);
          };
          if (!isOwned && !isRented && prop.rentPerDay !== null) {
            const rent = prop.rentPerDay;
            action(`KİRALA · ₺${rent}/gün`, profile.money >= rent, 'comic-btn--yellow', () => {
              sound.playCash();
              profile.money -= rent;
              profile.totalExpenses.homeRent = (profile.totalExpenses.homeRent ?? 0) + rent;
              boss.rentedPropertyId = prop.id;
              boss.homePropertyId = prop.id;
              boss.unpaidRentDays = 0;
              commitProfile(`${prop.name} kiralandı. İlk gün ödendi.`);
            });
          }
          if (!isOwned) {
            action(`SATIN AL · ₺${prop.buyPrice.toLocaleString('tr-TR')}`, profile.money >= prop.buyPrice, 'comic-btn--success', () => {
              sound.playCash();
              profile.money -= prop.buyPrice;
              boss.ownedPropertyIds.push(prop.id);
              if (boss.rentedPropertyId === prop.id) { boss.rentedPropertyId = null; boss.unpaidRentDays = 0; }
              boss.homePropertyId = prop.id;
              commitProfile(`${prop.name} artık senin.`);
            });
          }
          if ((isOwned || isRented) && storeCtx?.onNavigateHome) {
            buttons.append(sheetButton('EVE GİT', 'card-btn comic-btn--yellow', () => { dialog.close(); storeCtx.onNavigateHome!(prop.id); }));
          }
          if ((isOwned || isRented) && !isHome) {
            action('EVİM YAP', true, '', () => { boss.homePropertyId = prop.id; commitProfile(`Yeni evin: ${prop.name}.`); });
          }
          if (isRented) {
            action('KİRAYI BİTİR', true, '', () => {
              boss.rentedPropertyId = null;
              boss.unpaidRentDays = 0;
              if (boss.homePropertyId === prop.id) boss.homePropertyId = boss.ownedPropertyIds[boss.ownedPropertyIds.length - 1] ?? null;
              commitProfile('Kira sözleşmesi bitti.');
            });
          }
          const lines: Array<string | [string, string]> = [
            ['Semt', getDistrictById(prop.district).name],
            ['Tür', PROPERTY_CATEGORY_LABEL[prop.category]],
            ['Kat', String(prop.floors ?? 4)],
            ['Günlük kira', prop.rentPerDay === null ? 'Yalnızca satılık' : `₺${prop.rentPerDay}`],
            prop.description,
          ];
          if (isRented && (boss.unpaidRentDays ?? 0) > 0) lines.unshift(['Geciken kira', `${boss.unpaidRentDays}/3 gün`]);
          card.append(head, buttons, sheetDetails('Ayrıntılar', lines));
          body.append(card);
        }
      } else if (activeTab === 'business') {
        // ==================== İŞLETME & FİLO ====================
        const tiers = getBusinessTiers(activeCareer);
        const curTier = tiers[Math.min(3, boss.businessLevel)] ?? tiers[0];
        const nextTier = boss.businessLevel < 3 ? tiers[boss.businessLevel + 1] : null;
        const activeVehId = isTag ? profile.activeTagVehicle : profile.activeTaxiVehicle;
        const settlement = computeBusinessShiftSettlement(activeCareer, boss, profile.unlockedVehicles, activeVehId);
        const bizCard = (title: string, facts: string, mine: boolean) => {
          const card = document.createElement('div');
          card.className = `boss-card ${mine ? ownedCardCls : ''}`;
          const t = document.createElement('div');
          t.className = 'card-title';
          t.textContent = title;
          const f = document.createElement('div');
          f.className = 'card-facts';
          f.textContent = facts;
          card.append(t, f);
          body.append(card);
          return card;
        };
        const payButton = (label: string, price: number, onPay: () => void) => {
          const button = sheetButton(`${label} · ₺${price.toLocaleString('tr-TR')}`, `card-btn ${profile.money >= price ? 'comic-btn--success' : ''}`, () => {
            if (profile.money < price) return;
            sound.playCash();
            profile.money -= price;
            onPay();
            render();
          });
          button.disabled = profile.money < price;
          return button;
        };

        const company = bizCard(curTier.title, boss.businessLevel
          ? `Seviye ${boss.businessLevel}/3 · Şoför ${boss.hiredDrivers.length}/${curTier.driverCapacity}`
          : 'Şoför çalıştırmak için ilk seviyeyi kur.', boss.businessLevel > 0);
        if (nextTier) {
          company.append(payButton(`${nextTier.title.toLocaleUpperCase('tr-TR')}`, nextTier.price, () => {
            boss.businessLevel = nextTier.level;
            boss.businessName = nextTier.title;
            commitProfile(`${nextTier.title} kuruldu.`);
          }));
        }
        company.append(sheetDetails('Gelir ve seviye ayrıntıları', [
          ['2 saatlik net', `₺${settlement.net}`],
          ['Brüt', `₺${settlement.gross}`],
          ['Maaşlar', `-₺${settlement.salaries}`],
          ['Bakım', `-₺${settlement.maintenance}`],
          ['Toplam filo geliri', `₺${Math.round(boss.businessTotalNet).toLocaleString('tr-TR')}`],
          curTier.description,
          ...(nextTier ? [`Sonraki: ${nextTier.description}`] : []),
          'Şoförler sen mesaideyken, kullanmadığın araçlarla çalışır. Gelir, bir sefer tamamladıktan sonra iki oyun saatinde bir gelir.',
        ]));

        if (!isTag) {
          const plate = bizCard('06 T taksi plakası', boss.ownsTaxiLicense ? 'Senin. Plaka kirası ödemiyorsun.' : 'Plaka kirasını kalıcı olarak kaldırır.', boss.ownsTaxiLicense);
          if (!boss.ownsTaxiLicense) {
            plate.append(payButton('SATIN AL', TAXI_LICENSE_PRICE, () => {
              boss.ownsTaxiLicense = true;
              commitProfile('06 T taksi plakası artık senin.');
            }));
          }
        }

        for (const driver of boss.hiredDrivers) {
          const busy = driver.assignedVehicleId === activeVehId;
          const card = bizCard(driver.name, `${getVehicleById(driver.assignedVehicleId).name}${busy ? ' · Bu aracı sen kullanıyorsun' : ' · Çalışıyor'}`, true);
          card.append(
            sheetButton('AYIR', 'card-btn', () => {
              boss.hiredDrivers = boss.hiredDrivers.filter((x) => x.id !== driver.id);
              commitProfile(`${driver.name} filodan ayrıldı.`);
              render();
            }),
            sheetDetails('Ayrıntılar', [
              ['Beceri', `×${driver.skill.toFixed(2)}`], ['Vardiya maaşı', `₺${driver.shiftSalary}`], ['Kazandırdığı', `₺${Math.round(driver.totalEarned)}`],
            ])
          );
        }

        if (boss.businessLevel > 0 && boss.hiredDrivers.length < curTier.driverCapacity) {
          const freeVehicles = getAvailableFleetVehicles(activeCareer, profile.unlockedVehicles, activeVehId, boss.hiredDrivers);
          const heading = document.createElement('h2');
          heading.className = 'settings-box-title';
          heading.textContent = 'ŞOFÖR AL';
          body.append(heading);
          if (!freeVehicles.length) body.append(sheetMessage('Önce galeriden yedek bir araç al.'));
          for (const cand of NPC_DRIVER_ROSTER.filter((c) => c.career === activeCareer && !boss.hiredDrivers.some((h) => h.id === c.id))) {
            const card = bizCard(cand.name, `Beceri ×${cand.skill.toFixed(2)} · Maaş ₺${cand.shiftSalary}`, false);
            if (freeVehicles.length) {
              const select = document.createElement('select');
              select.className = 'boss-select';
              select.setAttribute('aria-label', `${cand.name} için araç`);
              for (const vehicle of freeVehicles) select.add(new Option(vehicle.name, vehicle.id));
              if (!freeVehicles.some((v) => v.id === selectedHireVehicle[cand.id])) selectedHireVehicle[cand.id] = freeVehicles[0].id;
              select.value = selectedHireVehicle[cand.id];
              select.addEventListener('change', () => { selectedHireVehicle[cand.id] = select.value; });
              card.append(select, payButton('İŞE AL', cand.hireCost, () => {
                boss.hiredDrivers.push({
                  id: cand.id, name: cand.name, career: activeCareer, assignedVehicleId: selectedHireVehicle[cand.id],
                  skill: cand.skill, shiftSalary: cand.shiftSalary, totalEarned: 0,
                });
                commitProfile(`${cand.name} filona katıldı.`);
              }));
            }
            card.append(sheetDetails('Hakkında', [cand.bio]));
          }
        }

        const done = BOSS_MILESTONES.filter((ms) => boss.claimedMilestones.includes(ms.id)).length;
        body.append(sheetDetails(`Hedefler (${done}/${BOSS_MILESTONES.length})`, BOSS_MILESTONES.flatMap((ms): Array<string | [string, string]> => [
          [ms.title, boss.claimedMilestones.includes(ms.id) ? 'Alındı ✓' : `+₺${ms.reward}`], ms.description,
        ])));
      } else {
        // ==================== GALERİ ====================
        const capBar = document.createElement('div');
        capBar.className = 'boss-summary-bar';
        const capTxt = document.createElement('span');
        capTxt.textContent = `Garaj ${careerOwnedVehIds.length}/${garageCap} araç`;
        capBar.append(capTxt);
        if (nextGarageCost !== null) capBar.append(buildGarageUpgrade(nextGarageCost));
        body.append(capBar);

        const sections: Array<{ title: string; career: CareerMode }> =
          activeCareer === 'taxi'
            ? [{ title: 'TAKSİLER', career: 'taxi' }]
            : [{ title: 'TAG ARAÇLARI', career: 'tag' }];

        const custForPreview = profile.customization ?? createDefaultCustomization();

        for (const sec of sections) {
          const heading = document.createElement('h2');
          heading.className = 'settings-box-title';
          heading.style.marginTop = '4px';
          heading.textContent = sec.title;
          body.appendChild(heading);

          for (const v of VEHICLES.filter((x) => x.career === sec.career)) {
            const owned = profile.unlockedVehicles.includes(v.id);
            const equipped =
              (sec.career === 'taxi' && profile.activeTaxiVehicle === v.id) ||
              (sec.career === 'tag' && profile.activeTagVehicle === v.id);
            const assignedDriver = boss.hiredDrivers.find((d) => d.assignedVehicleId === v.id);
            const clsMeta = VEHICLE_CLASS_META[v.vehicleClass ?? 'economy'];

            const card = document.createElement('div');
            card.className = `vehicle-card ${equipped ? 'is-equipped' : ''}`;

            const head = document.createElement('div');
            head.className = 'vehicle-head';
            const left = document.createElement('div');
            left.style.display = 'flex';
            left.style.alignItems = 'center';
            left.style.gap = '9px';

            const vPlateObj = getEffectiveVehiclePlate(v, boss, custForPreview);
            const previewMini = document.createElement('div');
            previewMini.className = 'dealer-preview-mini';
            previewMini.innerHTML = renderGaragePreviewSvg(sec.career, v.color, custForPreview, vPlateObj);

            const nameCol = document.createElement('div');
            const vName = document.createElement('div');
            vName.style.fontWeight = '900';
            vName.style.fontSize = '15.5px';
            vName.textContent = v.name;

            const badgeRow = document.createElement('div');
            badgeRow.style.display = 'flex';
            badgeRow.style.flexWrap = 'wrap';
            badgeRow.style.gap = '4px';
            badgeRow.style.marginTop = '3px';
            badgeRow.style.alignItems = 'center';

            const clsBadge = document.createElement('span');
            clsBadge.className = 'boss-pill';
            clsBadge.style.background = clsMeta.badgeColor;
            clsBadge.textContent = clsMeta.label.toLocaleUpperCase('tr-TR');
            badgeRow.appendChild(clsBadge);

            const vPlate = document.createElement('span');
            vPlate.className = 'vehicle-plate';
            vPlate.textContent = vPlateObj.text;
            badgeRow.appendChild(vPlate);

            const catMeta = v.career === 'tag' && v.tagCategory ? TAG_CATEGORY_META[v.tagCategory] : null;
            if (catMeta && catMeta.shortLabel !== clsMeta.label.toLocaleUpperCase('tr-TR')) {
              const catBadge = document.createElement('span');
              catBadge.className = 'boss-pill';
              catBadge.style.background = catMeta.color;
              catBadge.textContent = catMeta.shortLabel;
              badgeRow.appendChild(catBadge);
            }
            if (assignedDriver) {
              const drvPill = document.createElement('span');
              drvPill.className = 'boss-pill';
              drvPill.style.background = '#0f766e';
              drvPill.textContent = `Şoför: ${assignedDriver.name.split(' ')[0]}`;
              badgeRow.appendChild(drvPill);
            }

            nameCol.append(vName, badgeRow);
            left.append(previewMini, nameCol);

            const actionsCol = document.createElement('div');
            actionsCol.className = 'dealer-actions-col';

            const actBtn = document.createElement('button');
            actBtn.type = 'button';
            if (equipped) {
              actBtn.className = 'comic-btn comic-btn--dark';
              actBtn.style.padding = '5px 11px';
              actBtn.style.fontSize = '13.5px';
              actBtn.textContent = 'SEÇİLİ';
              actBtn.disabled = true;
            } else if (owned) {
              actBtn.className = 'comic-btn comic-btn--yellow';
              actBtn.style.padding = '5px 11px';
              actBtn.style.fontSize = '13.5px';
              actBtn.textContent = 'KULLAN';
              actBtn.addEventListener('click', () => {
                sound.playClick();
                if (sec.career === 'taxi') profile.activeTaxiVehicle = v.id;
                else profile.activeTagVehicle = v.id;
                commitProfile(
                  assignedDriver
                    ? `${v.name} aktif aracın yapıldı (Not: ${assignedDriver.name} şoförüne boş araç bırak!).`
                    : `${v.name} aktif aracın seçildi.`
                );
                render();
              });
            } else {
              const lvlOk = computeTagLevel(profile.xp).level >= v.minTagLevel;
              const hasSpace = careerOwnedVehIds.length < garageCap;
              const canBuy = lvlOk && hasSpace && profile.money >= v.price;
              actBtn.className = `comic-btn ${canBuy ? 'comic-btn--success' : ''}`;
              actBtn.style.padding = '5px 11px';
              actBtn.style.fontSize = '13.5px';
              actBtn.textContent = !lvlOk
                ? `Sv.${v.minTagLevel}`
                : !hasSpace
                ? 'GARAJ DOLU'
                : `₺${v.price.toLocaleString('tr-TR')}`;
              actBtn.disabled = !canBuy;
              actBtn.addEventListener('click', () => {
                if (!canBuy) return;
                sound.playCash();
                profile.money -= v.price;
                profile.unlockedVehicles.push(v.id);
                if (sec.career === 'taxi') profile.activeTaxiVehicle = v.id;
                else profile.activeTagVehicle = v.id;
                commitProfile(`🚗 ${v.name} garajına eklendi!`);
                render();
              });
            }
            actionsCol.appendChild(actBtn);

            // Vehicle resale button (70% refund for non-starter owned vehicles!)
            const resaleVal = getVehicleResaleValue(v);
            if (owned && resaleVal > 0 && careerOwnedVehIds.length > 1) {
              const sellBtn = document.createElement('button');
              sellBtn.type = 'button';
              sellBtn.className = 'comic-btn';
              sellBtn.style.padding = '3px 8px';
              sellBtn.style.fontSize = '12.5px';
              sellBtn.textContent = `SAT (+₺${resaleVal.toLocaleString('tr-TR')})`;
              sellBtn.addEventListener('click', () => {
                sound.playCash();
                profile.money += resaleVal;
                profile.unlockedVehicles = profile.unlockedVehicles.filter((id) => id !== v.id);
                boss.hiredDrivers = boss.hiredDrivers.filter((d) => d.assignedVehicleId !== v.id);
                const starter = sec.career === 'taxi' ? 'taxi_emektar' : 'tag_hatchback';
                if (sec.career === 'taxi' && profile.activeTaxiVehicle === v.id) {
                  profile.activeTaxiVehicle =
                    profile.unlockedVehicles.find((id) => id.startsWith('taxi_')) ?? starter;
                }
                if (sec.career === 'tag' && profile.activeTagVehicle === v.id) {
                  profile.activeTagVehicle =
                    profile.unlockedVehicles.find((id) => id.startsWith('tag_')) ?? starter;
                }
                commitProfile(`💸 ${v.name} satıldı (+₺${resaleVal.toLocaleString('tr-TR')}).`);
                render();
              });
              actionsCol.appendChild(sellBtn);
            }

            head.append(left, actionsCol);

            const missionUnlockHint =
              clsMeta.rank >= 4 ? 'VIP ve Esenboğa' : clsMeta.rank >= 3 ? 'Premium ve otel' : clsMeta.rank >= 2 ? 'Konfor' : 'Şehir içi';
            const info: Array<string | [string, string]> = [
              ['Açtığı seferler', missionUnlockHint],
              ['İç mekân', v.interiorLabel ?? 'Standart'],
              ['Bakım', `₺${v.maintenancePerKm ?? 5}/km`],
            ];
            if (owned) {
              info.push(['Sağlık', `%${Math.round(100 - getVehicleDamage(boss, v.id))}`], ['Kaza', String(getVehicleAccidents(boss, v.id))]);
            }
            info.push(v.description);

            const stats = document.createElement('div');
            stats.className = 'stat-bars stat-bars-4';
            const speedPct = Math.min(100, Math.round((v.topSpeed / 42) * 100));
            const comfortPct = Math.min(100, Math.round(v.comfortScore ?? 60));
            const handlePct = Math.min(100, Math.round((v.handling / 3.4) * 100));
            const tipPct = Math.min(100, Math.round(((v.tipBonus + 0.08) / 0.44) * 100));
            stats.innerHTML = `
              <div>Hız<div class="stat-mini-bar"><span style="width:${speedPct}%"></span></div></div>
              <div>Konfor<div class="stat-mini-bar"><span style="width:${comfortPct}%"></span></div></div>
              <div>Tutuş<div class="stat-mini-bar"><span style="width:${handlePct}%"></span></div></div>
              <div>Bahşiş<div class="stat-mini-bar"><span style="width:${tipPct}%"></span></div></div>
            `;

            card.append(head, stats, sheetDetails('Ayrıntılar', info));

            body.appendChild(card);
          }
        }
      }

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
      closeBtn.textContent = 'TAMAM';
      closeBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      footer.appendChild(closeBtn);
    };

    render();
    this.show(dialog);
  }

  // ==================== 2b. SERVİS EKRANLARI: ONARIM · BAKIM · YAKIT · YIKAMA · DİNLENME · YOL YARDIM ====================
  /** Empties a service dialog and gives it one clear way back. */
  private openSheet(shell: { dialog: HTMLDialogElement; body: HTMLElement; footer: HTMLElement; titleEl: HTMLElement }, title: string, closable = true) {
    shell.titleEl.textContent = title;
    shell.body.replaceChildren();
    shell.footer.replaceChildren();
    if (closable) shell.footer.append(sheetButton('MESAİYE DÖN', 'continue-big-btn', () => shell.dialog.close()));
    shell.dialog.querySelector('.dialog-close-btn')?.classList.toggle('is-hidden', !closable);
    return shell;
  }

  openRepairShopModal(opts: {
    vehicle: VehicleDef;
    damagePct: number;
    money: number;
    isBreakdown: boolean;
    shopName?: string;
    discountPct?: number;
    onRepair: (mode: 'partial' | 'full' | 'emergency') => void;
    onOpenMaintenance?: () => void;
  }): void {
    const { dialog, body } = this.openSheet(this.repairDlg, opts.isBreakdown ? 'ARAÇ ARIZALANDI' : 'ONARIM', !opts.isBreakdown);
    const discount = opts.discountPct ?? 0;
    const pick = (mode: 'partial' | 'full' | 'emergency') => { dialog.close(); opts.onRepair(mode); };
    body.append(
      sheetHead(opts.shopName ?? 'Acil yol yardım', opts.money, opts.vehicle.name),
      sheetMeter('Araç sağlığı', 100 - opts.damagePct)
    );
    const options: HTMLElement[] = [];
    if (opts.shopName && opts.damagePct > 0) {
      const full = computeRepairCost(opts.vehicle, opts.damagePct, 'full', discount);
      const partial = computeRepairCost(opts.vehicle, opts.damagePct, 'partial', discount);
      options.push(sheetOption({ label: 'Tam onarım', result: 'Sağlık %100 olur', cost: full.cost, money: opts.money, primary: true, onPick: () => pick('full') }));
      if (opts.damagePct >= 25) {
        options.push(sheetOption({
          label: 'Kısmi onarım', result: `Sağlık %${Math.round(100 - partial.targetDamage)} olur`, cost: partial.cost, money: opts.money, onPick: () => pick('partial'),
        }));
      }
    }
    if (opts.isBreakdown) {
      options.push(sheetOption({
        label: 'Acil destek', result: `Geçici onarım, sağlık %${100 - EMERGENCY_RECOVERY_DAMAGE_TARGET} olur`, cost: 0, money: opts.money,
        primary: options.length === 0, onPick: () => pick('emergency'),
      }));
    }
    body.append(options.length ? sheetList(...options) : sheetMessage('Araç hasarsız.'));
    if (opts.onOpenMaintenance && !opts.isBreakdown) {
      body.append(sheetButton('BAKIM EKRANINA GEÇ', 'comic-btn--yellow', () => { dialog.close(); opts.onOpenMaintenance?.(); }));
    }
    body.append(sheetDetails('Ayrıntılar', [
      ['Servis indirimi', discount > 0 ? `%${discount}` : 'Yok'],
      'Onarım yalnızca hasarı giderir. Motor bakımı ayrı bir işlemdir, kaza geçmişi silinmez.',
    ]));
    this.show(dialog);
  }

  openMaintenanceModal(opts: {
    vehicle: VehicleDef;
    maintenancePct: number;
    money: number;
    shopName: string;
    discountPct: number;
    onMaintain: (mode: 'partial' | 'full') => void;
    onOpenRepair: () => void;
  }): void {
    const { dialog, body } = this.openSheet(this.repairDlg, 'BAKIM');
    const pick = (mode: 'partial' | 'full') => { dialog.close(); opts.onMaintain(mode); };
    const effect = getMaintenancePerformanceImpact(opts.maintenancePct);
    body.append(sheetHead(opts.shopName, opts.money, opts.vehicle.name), sheetMeter('Motor bakımı', opts.maintenancePct));
    if (opts.maintenancePct < 98) {
      const full = computeMaintenanceServiceQuote(opts.vehicle, opts.maintenancePct, 'full', opts.discountPct);
      const partial = computeMaintenanceServiceQuote(opts.vehicle, opts.maintenancePct, 'partial', opts.discountPct);
      const list = sheetList(sheetOption({ label: 'Tam bakım', result: 'Bakım %100 olur', cost: full.cost, money: opts.money, primary: true, onPick: () => pick('full') }));
      if (opts.maintenancePct < 75) {
        list.append(sheetOption({
          label: 'Kısmi bakım', result: `Bakım %${Math.round(partial.targetMaintenance)} olur`, cost: partial.cost, money: opts.money, onPick: () => pick('partial'),
        }));
      }
      body.append(list);
    } else {
      body.append(sheetMessage('Araç bakımlı.'));
    }
    body.append(
      sheetButton('ONARIM EKRANINA GEÇ', 'comic-btn--yellow', () => { dialog.close(); opts.onOpenRepair(); }),
      sheetDetails('Ayrıntılar', [
        ['Durum', effect.statusLabel],
        ['Hızlanma', effect.accelMult < 1 ? `-%${Math.round((1 - effect.accelMult) * 100)}` : 'Tam'],
        ['Servis indirimi', opts.discountPct > 0 ? `%${opts.discountPct}` : 'Yok'],
        'Düşük bakım hızlanmayı azaltır ve yakıt tüketimini artırır.',
      ])
    );
    this.show(dialog);
  }

  openFuelStationModal(opts: {
    vehicle: VehicleDef;
    fuelPct: number;
    money: number;
    isEmpty: boolean;
    career?: CareerMode;
    profile?: PlayerProfile;
    stationName?: string;
    pricePerPct?: number;
    onRefuel: (mode: 'partial_25' | 'partial_50' | 'full' | 'roadside_paid' | 'roadside_free') => void;
    onOpenRest?: () => void;
    onRewardedFuel?: () => boolean;
    onUpdateProfile?: (p: PlayerProfile) => void;
  }): void {
    const { dialog, body } = this.openSheet(this.fuelDlg, opts.isEmpty ? 'YAKIT BİTTİ' : 'YAKIT', !opts.isEmpty);
    const price = opts.pricePerPct ?? FUEL_STATIONS[0].pricePerPct;
    const tank = getVehicleFuelProfile(opts.vehicle);
    const quote = (mode: 'partial_25' | 'partial_50' | 'full' | 'roadside_paid' | 'roadside_free') => computeRefuelQuote(opts.vehicle, opts.fuelPct, mode, price);
    const option = (label: string, mode: 'partial_25' | 'partial_50' | 'full' | 'roadside_paid' | 'roadside_free', primary = false) => {
      const q = quote(mode);
      return sheetOption({
        label, result: `${q.litersAdded.toFixed(1).replace('.', ',')} L · Depo %${Math.round(q.targetFuel)}`, cost: q.cost, money: opts.money, primary,
        onPick: () => { dialog.close(); opts.onRefuel(mode); },
      });
    };
    body.append(
      sheetHead(opts.isEmpty ? 'Mobil yakıt desteği' : opts.stationName ?? FUEL_STATIONS[0].name, opts.money, opts.vehicle.name),
      sheetMeter('Depo', opts.fuelPct)
    );
    if (opts.isEmpty) {
      body.append(sheetList(option('Mobil yakıt', 'roadside_paid', true), option('Acil destek', 'roadside_free')));
    } else if (opts.fuelPct < 99) {
      const list = sheetList(option('Depoyu doldur', 'full', true));
      if (opts.fuelPct <= 75) list.append(option('%50 ekle', 'partial_50'));
      list.append(option('%25 ekle', 'partial_25'));
      body.append(list);
    } else {
      body.append(sheetMessage('Depo dolu.'));
    }
    if (opts.onOpenRest && !opts.isEmpty) {
      body.append(sheetButton('DİNLENME ODASI', 'comic-btn--yellow', () => { dialog.close(); opts.onOpenRest?.(); }));
    }
    body.append(sheetDetails('Ayrıntılar', [
      ['Depo', `${tank.tankLiters} L`],
      ['Litre fiyatı', `₺${quote('full').pricePerLiter.toFixed(2).replace('.', ',')}`],
      ['Tüketim', `%${tank.perKmPct.toFixed(1).replace('.', ',')} / km`],
    ]));
    if (rewardedAdsVisible() && opts.fuelPct < 99 && opts.profile && opts.onRewardedFuel) {
      body.append(this.buildRewardedAdBox({
        profile: opts.profile,
        career: opts.career ?? opts.profile.preferredCareer ?? 'taxi',
        placement: 'fuel_restore_25',
        rewardSummaryTr: `Yakıtın %${Math.round(opts.fuelPct)} → %${Math.min(100, Math.round(opts.fuelPct) + 25)} olur.`,
        onVerifiedReward: () => {
          const ok = opts.onRewardedFuel!();
          if (ok) dialog.close();
          return ok;
        },
        onProfileUpdated: (p) => opts.onUpdateProfile?.(p),
      }));
    }
    this.show(dialog);
  }

  openCarWashModal(opts: {
    vehicle: VehicleDef;
    cleanlinessPct: number;
    money: number;
    career?: CareerMode;
    profile?: PlayerProfile;
    wash?: CarWashDef | null;
    onWash: (mode: 'standard' | 'full') => void;
    onRewardedWash?: () => boolean;
    onUpdateProfile?: (p: PlayerProfile) => void;
  }): void {
    const { dialog, body } = this.openSheet(this.washDlg, 'OTO YIKAMA');
    const wash = opts.wash ?? CAR_WASHES[0];
    const option = (label: string, mode: 'standard' | 'full', primary = false) => {
      const q = computeCarWashQuote(opts.vehicle, opts.cleanlinessPct, mode, wash);
      return sheetOption({
        label, result: `Temizlik %${Math.round(q.targetCleanliness)} olur`, cost: q.cost, money: opts.money, primary,
        onPick: () => { dialog.close(); opts.onWash(mode); },
      });
    };
    body.append(sheetHead(wash.name, opts.money, opts.vehicle.name), sheetMeter('Temizlik', opts.cleanlinessPct));
    if (opts.cleanlinessPct < 98) {
      const list = sheetList(option('Detaylı yıkama', 'full', true));
      if (opts.cleanlinessPct < 75) list.append(option('Köpüklü dış yıkama', 'standard'));
      body.append(list);
    } else {
      body.append(sheetMessage('Araç zaten temiz.'));
    }
    body.append(sheetDetails('Ayrıntılar', ['Temiz araç yolcu memnuniyetini ve bahşiş ihtimalini artırır.']));
    if (rewardedAdsVisible() && opts.cleanlinessPct < 98 && opts.profile && opts.onRewardedWash) {
      body.append(this.buildRewardedAdBox({
        profile: opts.profile,
        career: opts.career ?? opts.profile.preferredCareer ?? 'taxi',
        placement: 'free_car_wash',
        rewardSummaryTr: `Temizlik %${Math.round(opts.cleanlinessPct)} → %100 olur.`,
        onVerifiedReward: () => {
          const ok = opts.onRewardedWash!();
          if (ok) dialog.close();
          return ok;
        },
        onProfileUpdated: (p) => opts.onUpdateProfile?.(p),
      }));
    }
    this.show(dialog);
  }

  openRestModal(opts: {
    energy: number;
    money: number;
    timeMinutes: number;
    spots: RestSpot[];
    blocked: string | null;
    homeName: string | null;
    rent: { name: string; perDay: number; unpaidDays: number } | null;
    onRest: (kind: RestSpotKind, hours: number) => void;
    onNavigateHome: () => void;
    onNavigateLounge: () => void;
    onOpenHomes: () => void;
  }): void {
    const { dialog, body } = this.openSheet(this.conditionDlg, 'DİNLENME');
    const clock = (hours: number) => {
      const t = Math.round(opts.timeMinutes + hours * 60) % 1440;
      return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    };
    const atHome = opts.spots.find((spot) => spot.kind === 'home');
    body.append(
      sheetHead(atHome ? atHome.label : 'Sürücü', opts.money, `Saat ${clock(0)}`),
      sheetMeter('Enerji', opts.energy)
    );
    if (opts.blocked) body.append(sheetMessage(opts.blocked));
    const list = sheetList();
    opts.spots.forEach((spot, index) => {
      const full = restQuote(spot, opts.energy, 99);
      const nap = restQuote(spot, opts.energy, 2);
      const add = (quote: typeof full, label: string, primary: boolean) => list.append(sheetOption({
        label: `${label} · ${quote.hours} saat`,
        result: `Enerji %${Math.round(quote.energyAfter)} · Saat ${clock(quote.hours)}`,
        cost: quote.cost, money: opts.money, primary, blocked: opts.blocked,
        onPick: () => { dialog.close(); opts.onRest(spot.kind, quote.hours); },
      }));
      const name = spot.kind === 'home' ? 'Evde uyu' : spot.label;
      if (full.hours > 0) add(full, name, index === 0);
      if (full.hours > 2 && spot.kind !== 'car') add(nap, spot.kind === 'home' ? 'Evde kısa mola' : 'Odada kısa mola', false);
    });
    body.append(list.childElementCount ? list : sheetMessage(opts.energy >= 99.5 ? 'Tamamen dinçsin.' : 'Burada daha fazla dinlenemezsin.'));
    const tiles = [];
    if (!atHome) {
      tiles.push(opts.homeName
        ? { icon: '🏠', label: 'Eve git', status: opts.homeName, onClick: () => { dialog.close(); opts.onNavigateHome(); } }
        : { icon: '🏠', label: 'Ev bul', status: 'Daha hızlı dinlen', onClick: () => { dialog.close(); opts.onOpenHomes(); } });
    }
    if (!opts.spots.some((spot) => spot.kind === 'lounge')) {
      tiles.push({ icon: '🛋️', label: 'Dinlenme odası', status: 'En yakın istasyon', onClick: () => { dialog.close(); opts.onNavigateLounge(); } });
    }
    if (tiles.length) body.append(sheetTiles(tiles));
    const lines: Array<string | [string, string]> = [
      'Enerji %25’in altına inince araç biraz yavaşlar ve bahşiş azalır. Sürüş hiçbir zaman engellenmez.',
      'Uyuyunca oyun saati ilerler, gerçek zamanda beklemezsin.',
    ];
    if (opts.rent) {
      lines.unshift(['Günlük kira', `₺${opts.rent.perDay}`]);
      if (opts.rent.unpaidDays > 0) lines.unshift(['Geciken kira', `${opts.rent.unpaidDays}/3 gün`]);
    }
    body.append(sheetDetails('Ayrıntılar', lines));
    this.show(dialog);
  }

  openRoadsideAssistModal(opts: {
    vehicle: VehicleDef;
    damagePct: number;
    fuelPct: number;
    money: number;
    blocked: string | null;
    repair: AssistQuote;
    tow: AssistQuote;
    onRequest: (kind: AssistKind) => void;
  }): void {
    const { dialog, body } = this.openSheet(this.conditionDlg, 'YOL YARDIM');
    const option = (quote: AssistQuote, label: string, result: string, primary: boolean) => sheetOption({
      label, result, cost: quote.cost, money: opts.money, primary,
      blocked: opts.blocked ?? (quote.useful ? null : quote.kind === 'tow' ? 'Servis zaten yakında' : 'Araç iyi durumda'),
      onPick: () => { dialog.close(); opts.onRequest(quote.kind); },
    });
    body.append(
      sheetHead(opts.vehicle.name, opts.money),
      sheetMeter('Araç sağlığı', 100 - opts.damagePct),
      sheetMeter('Depo', opts.fuelPct),
      sheetList(
        option(opts.repair, 'Yerinde onarım', `Sağlık %${Math.round(100 - opts.repair.damageAfter)} · Depo %${Math.round(opts.repair.fuelAfter)}`, true),
        option(opts.tow, 'Servise çek', opts.tow.shop?.station.name ?? '', false)
      ),
      sheetDetails('Ayrıntılar', [
        'Yardım aracı gelene kadar olduğun yerde bekle. Ücret iş bitince bir kez alınır; uzaklaşırsan çağrı ücretsiz iptal olur.',
        'Servise kendin gitmek daha ucuzdur.',
      ])
    );
    this.show(dialog);
  }

  // ==================== 2c. ARAÇ DURUMU ====================
  openVehicleConditionPanel(opts: {
    vehicle: VehicleDef;
    plateText: string;
    damagePct: number;
    fuelPct: number;
    maintenancePct: number;
    cleanlinessPct: number;
    energyPct: number;
    shiftAccidents: number;
    vehicleAccidents: number;
    lifetimeAccidents: number;
    money: number;
    here: { fuel: boolean; wash: boolean; garage: boolean };
    onFuel: () => void;
    onRepair: () => void;
    onMaintain: () => void;
    onWash: () => void;
    onRest: () => void;
    onAssist: () => void;
    onEmergency: (() => void) | null;
  }): void {
    const { dialog, body } = this.openSheet(this.conditionDlg, 'ARAÇ DURUMU');
    const go = (next: () => void) => () => { dialog.close(); next(); };
    const tile = (icon: string, label: string, value: number, here: boolean, onClick: () => void): SheetTile => ({
      icon, label, status: here ? `%${Math.round(value)} · Buradasın` : `%${Math.round(value)} · Yol tarifi`, tone: meterTone(value), onClick: go(onClick),
    });
    body.append(sheetHead(opts.vehicle.name, opts.money, opts.plateText));
    if (opts.onEmergency) {
      body.append(sheetList(sheetOption({ label: 'Acil destek', result: 'Araç yeniden yürür', cost: 0, money: opts.money, primary: true, onPick: go(opts.onEmergency) })));
    }
    body.append(
      sheetTiles([
        tile('⛽', 'Yakıt', opts.fuelPct, opts.here.fuel, opts.onFuel),
        tile('🔧', 'Onarım', 100 - opts.damagePct, opts.here.garage, opts.onRepair),
        tile('🛠️', 'Bakım', opts.maintenancePct, opts.here.garage, opts.onMaintain),
        tile('🚿', 'Yıkama', opts.cleanlinessPct, opts.here.wash, opts.onWash),
        { icon: '😴', label: 'Dinlenme', status: `Enerji %${Math.round(opts.energyPct)}`, tone: meterTone(opts.energyPct), onClick: go(opts.onRest) },
        { icon: '🚚', label: 'Yol yardım', status: 'Ücretli çağrı', onClick: go(opts.onAssist) },
      ]),
      sheetDetails('Kaza geçmişi', [
        ['Bu vardiya', String(opts.shiftAccidents)],
        ['Bu araç', String(opts.vehicleAccidents)],
        ['Kariyer', String(opts.lifetimeAccidents)],
      ])
    );
    this.show(dialog);
  }

  // ==================== 3. SIRALAMA & KARİYER ====================
  openLeaderboard(profile: PlayerProfile): void {
    const { dialog, body, footer } = this.leaderboardDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const lvl = computeTagLevel(profile.xp);
    const pct = Math.min(100, Math.round(((profile.xp - lvl.prevLevelXp) / Math.max(1, lvl.nextLevelXp - lvl.prevLevelXp)) * 100));
    const totalExp = sumLedger(profile.totalExpenses);
    const knownCount = Object.keys(profile.conversationMemory).length;
    const totalStoryChapters = PASSENGER_STORYLINES.reduce((s, st) => s + st.chapters.length, 0);
    const doneStoryChapters = PASSENGER_STORYLINES.reduce(
      (s, st) => s + Math.min(st.chapters.length, profile.storyProgress?.[st.id] ?? 0),
      0
    );

    const careerBox = document.createElement('div');
    careerBox.className = 'settings-box';
    careerBox.innerHTML = `
      <div class="settings-box-title">SEVİYE ${lvl.level} · ${lvl.title.toLocaleUpperCase('tr-TR')}</div>
      <div style="font-size:14px;font-weight:700;">Deneyim (XP): ${profile.xp} / ${lvl.nextLevelXp}</div>
      <div class="stat-mini-bar" style="height:12px;"><span style="width:${pct}%;background:#f7c925;"></span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px;font-size:14px;font-weight:800;">
        <div>Sarı Taksi Seferi: ${profile.taxiTrips}</div>
        <div>Taksi Puanı: ★ ${profile.taxiReputation.toFixed(1)}</div>
        <div>TAG Seferi: ${profile.tagTrips}</div>
        <div>TAG Puanı: ★ ${profile.tagReputation.toFixed(1)}</div>
        <div>Brüt Kazanç: ₺${Math.round(profile.totalEarned)}</div>
        <div>Toplam Gider: -₺${Math.round(totalExp)}</div>
        <div>Rakip Atlatma: ${profile.rivalsEscaped}</div>
        <div>Tatlıya Bağlanan: ${profile.rivalsResolvedPeacefully}</div>
        <div style="grid-column:1 / -1;">Tanıdık Yolcu Hafızası: ${knownCount} karakter · Hikaye Bölümleri: ${doneStoryChapters} / ${totalStoryChapters}</div>
      </div>
    `;

    const distBox = document.createElement('div');
    distBox.className = 'settings-box';
    const dTitle = document.createElement('div');
    dTitle.className = 'settings-box-title';
    dTitle.textContent = `ANKARA SEMTLERİ (${profile.discoveredDistricts.length}/${ANKARA_DISTRICTS.length})`;
    const chips = document.createElement('div');
    chips.className = 'district-chips';
    for (const d of ANKARA_DISTRICTS) {
      const chip = document.createElement('span');
      chip.className = `district-chip ${profile.discoveredDistricts.includes(d.id) ? 'is-found' : ''}`;
      chip.textContent = d.name;
      chips.appendChild(chip);
    }
    distBox.append(dTitle, chips);

    const boardBox = document.createElement('div');
    boardBox.className = 'settings-box';
    const bTitle = document.createElement('div');
    bTitle.className = 'settings-box-title';
    bTitle.textContent = 'YEREL EN İYİ MESAİLER';
    boardBox.appendChild(bTitle);

    profile.highScores.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'leaderboard-row';
      const left = document.createElement('span');
      left.textContent = `#${idx + 1} ${entry.username} (${entry.career === 'taxi' ? 'Taksi' : 'TAG'})`;
      const right = document.createElement('span');
      right.style.color = '#178243';
      right.textContent = `₺${entry.score} net · ${entry.trips} sefer`;
      row.append(left, right);
      boardBox.appendChild(row);
    });

    body.append(careerBox, distBox, boardBox);

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    okBtn.textContent = 'KAPAT';
    okBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
    });
    footer.appendChild(okBtn);

    this.show(dialog);
  }

  // ==================== 4. TAG SMARTPHONE APP (Multi-Offer Compare & Free Choice!) ====================
  openTagPhone(
    offers: TagRideOffer[],
    demandLabel: string,
    onAccept: (id: string) => void,
    onReject: (id: string) => void,
    onRefresh: () => void,
    tagMeta?: {
      tier: TagDriverTierInfo;
      activeCategory: TagVehicleCategory;
      demandZones: TagDemandZone[];
      dailyBonus: TagDailyBonusState;
      recentReviews: PassengerReviewEntry[];
      driverRating: number;
    }
  ): void {
    const { dialog, body, footer } = this.tagPhoneDlg;
    let sortMode: 'all' | 'nearest' | 'highest' = 'all';

    const render = () => {
      body.replaceChildren();
      footer.replaceChildren();

      // TAG Driver Progression (Bronze/Silver/Gold/Diamond), Vehicle Category & Daily Bonus Summary
      if (tagMeta) {
        const tierBox = document.createElement('div');
        tierBox.className = 'settings-box';
        tierBox.style.background = '#ecfdf3';
        tierBox.style.padding = '9px 11px';
        const catMeta = TAG_CATEGORY_META[tagMeta.activeCategory];
        const nextLine = tagMeta.tier.nextLabel
          ? `Sonraki: ${tagMeta.tier.nextLabel} (${tagMeta.tier.nextTripsNeeded} sefer · ★${tagMeta.tier.nextRatingNeeded?.toFixed(1)})`
          : 'En üst TAG kademesi aktif!';
        const milestoneHtml = tagMeta.dailyBonus.milestones
          .map(
            (m) =>
              `<span style="padding:2px 6px;border-radius:4px;font-size:12.5px;font-weight:900;border:1.5px solid #141218;background:${
                m.claimed ? '#16a34a' : '#ffffff'
              };color:${m.claimed ? '#ffffff' : '#141218'};">${m.claimed ? '✓ ' : ''}${m.target} Sefer: +₺${m.reward}</span>`
          )
          .join(' ');
        tierBox.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <span style="padding:2px 8px;border-radius:5px;background:${tagMeta.tier.badgeColor};color:#fff;font-size:13.5px;font-weight:900;">${tagMeta.tier.label.toLocaleUpperCase('tr-TR')}${tagMeta.tier.fareBonusPct > 0 ? ` · +%${tagMeta.tier.fareBonusPct}` : ''}</span>
            <span style="padding:2px 7px;border-radius:5px;background:${catMeta.color};color:#fff;font-size:13.5px;font-weight:900;">ARAÇ: ${catMeta.shortLabel}</span>
            <span style="font-size:14px;font-weight:900;color:#b45309;">★ ${tagMeta.driverRating.toFixed(1)}</span>
          </div>
          <div style="font-size:13.5px;font-weight:700;color:#334155;margin-top:4px;">${tagMeta.tier.perkSummary} · ${nextLine}</div>
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:6px;">
            <span style="font-size:13.5px;font-weight:900;color:#14532d;">Günlük (${tagMeta.dailyBonus.completedToday}):</span>
            ${milestoneHtml}
          </div>
        `;
        body.appendChild(tierBox);

        if (tagMeta.demandZones.length > 0) {
          const zoneStrip = document.createElement('div');
          zoneStrip.className = 'settings-box';
          zoneStrip.style.background = '#fff9df';
          zoneStrip.style.padding = '7px 10px';
          const chips = tagMeta.demandZones
            .map(
              (z) =>
                `<span style="padding:2px 7px;border-radius:4px;background:#fef3c7;border:1.5px solid #d97706;font-size:13.5px;font-weight:900;color:#92400e;">🔥 ${z.label} x${z.multiplier.toFixed(2)} (+₺${z.bonusFare})</span>`
            )
            .join(' ');
          zoneStrip.innerHTML = `
            <div style="font-size:12.5px;font-weight:900;color:#92400e;margin-bottom:4px;">DİNAMİK TALEP BÖLGELERİ (BONUS ÜCRET)</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">${chips}</div>
          `;
          body.appendChild(zoneStrip);
        }
      }

      // Demand banner + compare/sort tabs
      const topStrip = document.createElement('div');
      topStrip.style.display = 'flex';
      topStrip.style.justifyContent = 'space-between';
      topStrip.style.alignItems = 'center';
      topStrip.style.gap = '8px';

      const info = document.createElement('div');
      info.style.fontSize = '14px';
      info.style.fontWeight = '800';
      info.textContent = `${demandLabel} · ${offers.length} açık talep (dilediğini seç)`;

      const refBtn = document.createElement('button');
      refBtn.type = 'button';
      refBtn.className = 'comic-btn comic-btn--green';
      refBtn.style.padding = '4px 10px';
      refBtn.style.fontSize = '15px';
      refBtn.textContent = 'YENİLE';
      refBtn.addEventListener('click', () => {
        onRefresh();
        dialog.close();
      });

      topStrip.append(info, refBtn);
      body.appendChild(topStrip);

      const sortBar = document.createElement('div');
      sortBar.className = 'tag-sort-bar';
      const modes: Array<{ id: 'all' | 'nearest' | 'highest'; label: string }> = [
        { id: 'all', label: 'TÜMÜ' },
        { id: 'nearest', label: 'EN YAKIN' },
        { id: 'highest', label: 'EN KÂRLI' },
      ];
      for (const m of modes) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `tag-sort-btn ${sortMode === m.id ? 'is-active' : ''}`;
        b.textContent = m.label;
        b.addEventListener('click', () => {
          sound.playClick();
          sortMode = m.id;
          render();
        });
        sortBar.appendChild(b);
      }
      body.appendChild(sortBar);

      const sorted = [...offers];
      if (sortMode === 'nearest') sorted.sort((a, b) => a.pickupDistanceKm - b.pickupDistanceKm);
      else if (sortMode === 'highest') sorted.sort((a, b) => b.guaranteedFare - a.guaranteedFare);

      if (sorted.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'settings-box';
        empty.style.textAlign = 'center';
        empty.innerHTML = `
          <div class="settings-box-title">ÇAĞRI ARANIYOR...</div>
          <p style="margin:0;font-size:15px;font-weight:600;">TAG talebi değişkenlik gösterir. Talep bölgelerine yaklaş veya YENİLE butonuna bas!</p>
        `;
        body.appendChild(empty);
      } else {
        for (const offer of sorted) {
          const card = document.createElement('div');
          card.className = 'tag-offer-card';
          if (offer.requiresUpgradeLabel) {
            card.style.opacity = '0.84';
          }

          const badgeRow = document.createElement('div');
          badgeRow.style.display = 'flex';
          badgeRow.style.gap = '5px';
          badgeRow.style.flexWrap = 'wrap';
          badgeRow.style.marginBottom = '5px';

          if (offer.vehicleCategory) {
            const cm = TAG_CATEGORY_META[offer.vehicleCategory];
            const b = document.createElement('span');
            b.style.padding = '1px 6px';
            b.style.borderRadius = '4px';
            b.style.fontSize = '12.5px';
            b.style.fontWeight = '900';
            b.style.color = '#fff';
            b.style.background = cm.color;
            b.textContent = cm.shortLabel;
            badgeRow.appendChild(b);
          }
          if (offer.isVipTransfer) {
            const b = document.createElement('span');
            b.style.padding = '1px 6px';
            b.style.borderRadius = '4px';
            b.style.fontSize = '12.5px';
            b.style.fontWeight = '900';
            b.style.background = '#fef08a';
            b.style.color = '#713f12';
            b.style.border = '1px solid #ca8a04';
            b.textContent = '👑 VIP TRANSFER';
            badgeRow.appendChild(b);
          }
          if (offer.isRecurringCustomer) {
            const b = document.createElement('span');
            b.style.padding = '1px 6px';
            b.style.borderRadius = '4px';
            b.style.fontSize = '12.5px';
            b.style.fontWeight = '900';
            b.style.background = '#e0f2fe';
            b.style.color = '#075985';
            b.textContent = `⭐ MÜDAVİM (${(offer.previousRidesCount ?? 1) + 1}. sefer)`;
            badgeRow.appendChild(b);
          }
          if (offer.bonusFare && offer.bonusFare > 0) {
            const b = document.createElement('span');
            b.style.padding = '1px 6px';
            b.style.borderRadius = '4px';
            b.style.fontSize = '12.5px';
            b.style.fontWeight = '900';
            b.style.background = '#dcfce7';
            b.style.color = '#166534';
            b.textContent = `+₺${offer.bonusFare} BONUS`;
            badgeRow.appendChild(b);
          }

          const top = document.createElement('div');
          top.className = 'tag-offer-top';

          const av = document.createElement('div');
          av.className = 'tag-offer-avatar';
          av.innerHTML = renderComicPortraitHtml(offer.archetype.portrait, 'happy', offer.archetype.name);

          const meta = document.createElement('div');
          meta.className = 'tag-offer-meta';
          const nm = document.createElement('div');
          nm.style.fontWeight = '900';
          nm.style.fontSize = '16px';
          nm.textContent = `${offer.archetype.name} · ★ ${offer.rating.toFixed(1)}`;
          const rl = document.createElement('div');
          rl.style.fontSize = '13.5px';
          rl.style.fontWeight = '700';
          rl.style.color = '#4a5568';
          rl.textContent = offer.demandZoneLabel
            ? `${offer.archetype.roleTitle} · 🔥 ${offer.demandZoneLabel}`
            : offer.archetype.roleTitle;
          meta.append(nm, rl);

          const fareCol = document.createElement('div');
          fareCol.style.textAlign = 'right';
          const fareEl = document.createElement('div');
          fareEl.className = 'tag-offer-fare';
          fareEl.textContent = `₺${offer.guaranteedFare}`;
          const surgeEl = document.createElement('div');
          surgeEl.style.fontSize = '12.5px';
          surgeEl.style.fontWeight = '800';
          surgeEl.style.color = offer.surgeMultiplier > 1 ? '#d9531e' : '#166534';
          surgeEl.textContent =
            offer.surgeMultiplier > 1
              ? `x${offer.surgeMultiplier.toFixed(2)} Talep · ${offer.pricingKind === 'pazarlık' ? 'Pazarlık' : 'Sabit Ücret'}`
              : offer.pricingKind === 'pazarlık'
              ? 'Pazarlık Ücreti'
              : 'Sabit Ücret';
          fareCol.append(fareEl, surgeEl);

          top.append(av, meta, fareCol);

          const route = document.createElement('div');
          route.className = 'tag-offer-route';
          route.textContent =
            offer.missionKind === 'lost_item' && offer.lostItem
              ? `📦 ${offer.lostItem.label} İadesi → ${getDistrictById(offer.dropoffDistrict).name}`
              : `${offer.missionLabel ? `${offer.missionLabel} · ` : ''}Alım: ${getDistrictById(offer.pickupDistrict).name}  →  Hedef: ${getDistrictById(offer.dropoffDistrict).name}`;

          const distChips = document.createElement('div');
          distChips.className = 'tag-dist-chips';
          const c1 = document.createElement('span');
          c1.className = 'tag-dist-chip';
          c1.textContent = `Alım: ${offer.pickupDistanceKm.toFixed(1).replace('.', ',')} km`;
          const c2 = document.createElement('span');
          c2.className = 'tag-dist-chip';
          c2.style.background = '#e4f7eb';
          c2.textContent = `Yolculuk: ${offer.tripDistanceKm.toFixed(1).replace('.', ',')} km`;
          const c3 = document.createElement('span');
          c3.className = 'tag-dist-chip';
          c3.style.background = '#fef9c3';
          c3.textContent = `Yolcu ★ ${offer.rating.toFixed(1)}`;
          distChips.append(c1, c2, c3);

          const actions = document.createElement('div');
          actions.className = 'tag-offer-actions';

          const rejBtn = document.createElement('button');
          rejBtn.type = 'button';
          rejBtn.className = 'comic-btn';
          rejBtn.textContent = 'GEÇ';
          rejBtn.addEventListener('click', () => {
            onReject(offer.id);
            const idx = offers.findIndex((o) => o.id === offer.id);
            if (idx !== -1) offers.splice(idx, 1);
            render();
          });

          const accBtn = document.createElement('button');
          accBtn.type = 'button';
          if (offer.requiresUpgradeLabel) {
            accBtn.className = 'comic-btn';
            accBtn.textContent = `🔒 ${offer.requiresUpgradeLabel.toLocaleUpperCase('tr-TR')}`;
            accBtn.addEventListener('click', () => {
              onAccept(offer.id);
            });
          } else {
            accBtn.className = 'comic-btn comic-btn--success';
            accBtn.textContent = 'SEÇ VE KABUL ET';
            accBtn.addEventListener('click', () => {
              onAccept(offer.id);
              dialog.close();
            });
          }

          actions.append(rejBtn, accBtn);
          if (badgeRow.childElementCount > 0) card.appendChild(badgeRow);
          card.append(top, route, distChips, actions);
          body.appendChild(card);
        }
      }

      if (tagMeta && tagMeta.recentReviews.length > 0) {
        const revBox = document.createElement('div');
        revBox.className = 'settings-box';
        revBox.style.padding = '8px 10px';
        const rows = tagMeta.recentReviews
          .slice(0, 3)
          .map(
            (r) =>
              `<div style="font-size:13.5px;font-weight:700;padding:4px 0;border-top:1px dashed rgba(20,18,24,0.16);"><span style="color:#b45309;font-weight:900;">★ ${r.stars.toFixed(1)}</span> · <strong>${r.passengerName}</strong>: "${r.comment}"</div>`
          )
          .join('');
        revBox.innerHTML = `<div class="settings-box-title" style="margin-bottom:3px;">SON YOLCU YORUMLARI</div>${rows}`;
        body.appendChild(revBox);
      }

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'comic-btn comic-btn--blue continue-big-btn';
      closeBtn.textContent = 'EKRANA DÖN';
      closeBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      footer.appendChild(closeBtn);
    };

    render();
    this.show(dialog);
  }

  private renderStarBar(rating: number): string {
    const filled = Math.max(1, Math.min(5, Math.round(rating)));
    return '★'.repeat(filled) + '☆'.repeat(5 - filled);
  }

  // ==================== 5. SHIFT SUMMARY & LIVE ECONOMY REPORT ====================
  openFinanceReport(params: ShiftSummarySnapshot, onEndShift?: () => void): void {
    const { dialog, body, footer } = this.financeDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const exp = params.expenses;
    const totalOut = sumLedger(exp);
    const net = params.netProfit;

    const plateText =
      exp.plateRental > 0
        ? `-₺${exp.plateRental}`
        : '₺0';
    const standText =
      exp.standFee > 0
        ? `-₺${exp.standFee}`
        : '₺0';

    const ratingCard = document.createElement('div');
    ratingCard.className = 'settings-box';
    ratingCard.style.background = '#fff9df';
    const shiftStarText =
      params.shiftAvgRating !== null
        ? `★ ${params.shiftAvgRating.toFixed(1)} (${params.shiftRatingCount} değerlendirme)`
        : 'Henüz değerlendirme yok';
    ratingCard.innerHTML = `
      <div class="settings-box-title">${
        params.career === 'taxi'
          ? '06 TAKSİ · SÜRÜCÜ PUANI & VARDİYA'
          : `TAG · ${params.tagTierLabel ? params.tagTierLabel.toLocaleUpperCase('tr-TR') : 'SÜRÜCÜ PUANI'}`
      }</div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <div style="font-size:20px;font-weight:900;color:#d98200;letter-spacing:1px;">
          ${this.renderStarBar(params.overallRating)} <span style="color:#141218;">${params.overallRating.toFixed(1)}/5.0</span>
        </div>
        <span style="font-size:13.5px;font-weight:800;color:#3b4252;">Toplam ${params.overallRatingCount} puan</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:14px;font-weight:800;">
        <div>Tamamlanan: <span style="color:#15519c;">${params.trips} sefer</span></div>
        <div>Bahşişler: <span style="color:#168545;">+₺${params.tips}</span></div>
        <div>Vardiya Puanı: <span style="color:#b45309;">${shiftStarText}</span></div>
        <div>${
          params.career === 'tag'
            ? `Günlük Bonus: <span style="color:#168545;">+₺${params.tagDailyBonusEarned ?? 0}</span>`
            : `Özel / İade: <span style="color:#7c3aed;">${params.specialRides} özel · ${params.lostItemsReturned} iade</span>`
        }</div>
      </div>
      ${
        params.recentReviewNote
          ? `<p style="margin:7px 0 0;padding-top:6px;border-top:1.5px dashed rgba(20,18,24,0.2);font-size:13.5px;font-weight:700;color:#2b303a;">Son Yorum · ${params.recentReviewNote}</p>`
          : ''
      }
      ${
        params.activeEventTitle
          ? `<p style="margin:5px 0 0;font-size:13.5px;font-weight:800;color:#b45309;">Aktif Etkinlik: ${params.activeEventTitle}</p>`
          : ''
      }
    `;

    const card = document.createElement('div');
    card.className = 'settings-box';
    card.innerHTML = `
      <div class="settings-box-title">${params.career === 'taxi' ? 'SARI TAKSİ VARDİYA BÜTÇESİ' : 'TAG VARDİYA BÜTÇESİ'}</div>
      <div class="ledger-row"><span>Brüt Gelir (bahşiş dahil)</span><span style="color:#168545;">+₺${params.earned}</span></div>
      <div class="ledger-row"><span>Müşteri Bahşişleri</span><span style="color:#168545;">+₺${params.tips}</span></div>
      <div class="ledger-row"><span>Yakıt Gideri</span><span style="color:#c92a2a;">-₺${exp.fuel}</span></div>
      <div class="ledger-row"><span>Bakım, Onarım ve Yol Yardım</span><span style="color:#c92a2a;">-₺${exp.maintenance}</span></div>
      <div class="ledger-row"><span>Oto Yıkama Gideri</span><span style="color:#c92a2a;">-₺${exp.carWash ?? 0}</span></div>
      <div class="ledger-row"><span>Ev Kirası ve Konaklama</span><span style="color:#c92a2a;">-₺${exp.homeRent ?? 0}</span></div>
      ${params.career === 'taxi' ? `<div class="ledger-row"><span>Plaka Kirası</span><span style="color:#c92a2a;">${plateText}</span></div>
      <div class="ledger-row"><span>Durak Aidatı</span><span style="color:#c92a2a;">${standText}</span></div>` : ''}
      <div class="ledger-row"><span>Radar / Durak Cezaları</span><span style="color:#c92a2a;">-₺${exp.fines}</span></div>
      <div class="ledger-row"><span><strong>Toplam Gider</strong></span><span style="color:#c92a2a;"><strong>-₺${totalOut}</strong></span></div>
      <div class="ledger-row is-total"><span>Vardiya Net Kâr</span><span style="color:${net >= 0 ? '#168545' : '#c92a2a'};">${net >= 0 ? '+' : '-'}₺${Math.abs(net)}</span></div>
      <div class="ledger-row"><span>Güncel Kasa</span><span>₺${params.money}</span></div>
    `;

    body.append(ratingCard, card);

    if (onEndShift && params.trips > 0) {
      const row = document.createElement('div');
      row.style.display = 'grid';
      row.style.gridTemplateColumns = '1fr 1fr';
      row.style.gap = '8px';

      const endBtn = document.createElement('button');
      endBtn.type = 'button';
      endBtn.className = 'comic-btn';
      endBtn.style.padding = '10px';
      endBtn.style.fontSize = '16px';
      endBtn.textContent = 'VARDİYAYI BİTİR';
      endBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
        onEndShift();
      });

      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'comic-btn comic-btn--yellow';
      okBtn.style.padding = '10px';
      okBtn.style.fontSize = '17px';
      okBtn.textContent = 'DEVAM ET';
      okBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      row.append(endBtn, okBtn);
      footer.appendChild(row);
    } else {
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
      okBtn.textContent = 'TAMAM';
      okBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      footer.appendChild(okBtn);
    }

    this.show(dialog);
  }

  // ==================== 6. IN-GAME PAUSE MENU (No career switch, no map button, career-colored Resume, chart icon on Finance!) ====================
  openPauseMenu(params: {
    currentCareer: CareerMode;
    onResume: () => void;
    onOpenFinance: () => void;
    onOpenVehicleCondition?: () => void;
    onOpenRest: () => void;
    onOpenProfile: () => void;
    onOpenStore: () => void;
    onOpenHelp: () => void;
    onQuitToMenu: () => void;
  }): void {
    const { dialog, body, footer } = this.pauseDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const makeBtn = (label: string, variant: string, cb: () => void, iconHtml = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `comic-btn ${variant}`;
      b.style.width = '100%';
      b.style.padding = '10px 14px';
      b.style.fontSize = '17px';
      b.style.display = 'flex';
      b.style.alignItems = 'center';
      b.style.justifyContent = 'center';
      b.style.gap = '9px';
      if (iconHtml) {
        b.innerHTML = `${iconHtml}<span>${label}</span>`;
      } else {
        b.textContent = label;
      }
      b.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
        cb();
      });
      return b;
    };

    const careerBtnVariant = params.currentCareer === 'tag' ? 'comic-btn--green' : 'comic-btn--yellow';

    const items: HTMLElement[] = [
      makeBtn('MESAİYE DEVAM ET', careerBtnVariant, params.onResume),
      makeBtn('MAĞAZA', careerBtnVariant, params.onOpenStore, renderPixelIconHtml('store', 22)),
    ];
    if (params.onOpenVehicleCondition) {
      items.push(makeBtn('ARAÇ DURUMU', '', params.onOpenVehicleCondition));
    }
    items.push(makeBtn('DİNLENME', '', params.onOpenRest));
    items.push(
      makeBtn('GELİR / GİDER RAPORU', '', params.onOpenFinance, renderPixelIconHtml('chart_up', 22)),
      makeBtn('SÜRÜŞ AYARLARI & SES', '', params.onOpenProfile),
      makeBtn('NASIL OYNANIR?', '', params.onOpenHelp),
      makeBtn('ANA MENÜYE DÖN', 'comic-btn--danger', params.onQuitToMenu)
    );

    body.append(...items);

    this.show(dialog);
  }

  // ==================== 7. HELP & MOBILE TOUCHSCREEN TUTORIAL ====================
  openHelp(): void {
    const { dialog, body, footer } = this.helpDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const topics: Array<[string, string]> = [
      ['Sürüş', 'Parmağını ekranda basılı tutup gideceğin yöne sürükle; bırakınca araç yavaşlar. Sağ alttaki <strong>far</strong> düğmesi korna ve selektör, <strong>NİTRO</strong> kısa süreli hız verir.'],
      ['Taksi', 'Kaldırımdaki müşteriye yaklaş ya da <strong>Durak Telsizi</strong> çağrısını kabul et.'],
      ['TAG', 'Sağdaki telefonu aç, çağrıları mesafe ve ücrete göre karşılaştır, birini seçip yeşil noktaya sür.'],
      ['Sohbet', 'Yolculukta sol alttaki <strong>KONUŞ</strong> düğmesiyle yolcuyla konuş; iyi sohbet bahşişi artırır.'],
      ['Yakıt ve servis', 'İstasyonda pompaların çevresindeki sarı çerçeveye girip dur, <strong>YAKIT AL</strong>a dokun. Onarım ve bakım turuncu tabelalı servislerde, yıkama mavi tabelalı yıkamacılarda yapılır.'],
      ['Yol yardım', 'Araç yolda kaldıysa kenarda dur, <strong>Araç Durumu → Yol yardım</strong>ı aç. Ücreti önce görürsün; hareket edersen çağrı ücretsiz iptal olur.'],
      ['Enerji ve ev', 'Çalıştıkça enerjin azalır; yorgunken hız ve bahşiş biraz düşer. Evinin önündeki yeşil tabelada, istasyonda ya da arabada dinlen. Oyun saati ilerler, gerçek süre beklemezsin. Ev kirası her oyun günü bir kez alınır.'],
      ['Harita', 'Mini haritaya dokun, bir semt ya da simge seç, <strong>ROTA BAŞLAT</strong>a bas. Harita verisi: © OpenStreetMap contributors (ODbL).'],
    ];
    body.innerHTML = topics
      .map(([title, text], i) => `<details class="sheet-details"${i === 0 ? ' open' : ''}><summary>${title}</summary><div class="sheet-details-body"><p>${text}</p></div></details>`)
      .join('');

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    okBtn.textContent = 'ANLADIM, MESAİYE BAŞLA!';
    okBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
    });
    footer.appendChild(okBtn);

    this.show(dialog);
  }

  /** One-time, career-specific first-shift guide shown before a new player's first ride. */
  openFirstShiftGuide(career: CareerMode, onDone: () => void): void {
    const { dialog, body, footer, titleEl } = this.helpDlg;
    body.replaceChildren();
    footer.replaceChildren();
    titleEl.textContent = career === 'tag' ? "İLK TAG MESAİN" : 'İLK TAKSİ MESAİN';
    const steps =
      career === 'tag'
        ? [
            ['1. Çağrı seç', 'Sağdaki <strong>telefon</strong> simgesine dokun. Gelen çağrıları mesafe ve ücrete göre karşılaştırıp birini seç.'],
            ['2. Alım noktasına sür', 'Ekranda parmağını basılı tutup sürükleyerek sür. Sarı GPS çizgisini izleyip <strong>yeşil alım noktasına</strong> git.'],
            ['3. Yolcuyu bırak', 'Yolcuyu hedefe götür. Yolda sol alttaki <strong>KONUŞ</strong> düğmesiyle sohbet edip puanını yükselt.'],
          ]
        : [
            ['1. Müşteri bul', 'Kaldırımda bekleyen müşterilere yaklaş ya da gelen <strong>DURAK TELSİZİ</strong> çağrısında <strong>KABUL ET</strong>e dokun.'],
            ['2. Sür', 'Ekranda parmağını basılı tutup sürükleyerek sür. Sarı GPS çizgisi seni müşteriye ve hedefe götürür.'],
            ['3. Bahşişi kap', 'Yolda sol alttaki <strong>KONUŞ</strong> düğmesiyle sohbet et. İyi sohbet ve güvenli sürüş daha çok bahşiş getirir.'],
          ];
    body.innerHTML = steps
      .map(
        ([title, text]) => `
      <div class="settings-box">
        <div class="settings-box-title">${title}</div>
        <p style="margin:0;font-size:14px;font-weight:600;">${text}</p>
      </div>`
      )
      .join('') +
      `<p style="margin:6px 0 0;font-size:13.5px;font-weight:700;opacity:0.8;text-align:center;">Ayrıntılı rehber: ana menüdeki <strong>?</strong> düğmesi veya mola menüsündeki <strong>NASIL OYNANIR?</strong></p>`;

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    okBtn.textContent = 'ANLADIM, MESAİYE BAŞLA!';
    okBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
    });
    footer.appendChild(okBtn);
    dialog.addEventListener(
      'close',
      () => {
        titleEl.textContent = 'NASIL OYNANIR?';
        onDone();
      },
      { once: true }
    );

    this.show(dialog);
  }

  // ==================== 8. RIVAL OUTCOME & DAY END ====================
  openRivalOutcome(
    outcome: { won: boolean; peaceful?: boolean; title: string; message: string; bonusOrFine: number; rival: RivalProfile },
    onContinue: () => void
  ): void {
    const { dialog, body, footer, titleEl } = this.outcomeDlg;
    titleEl.textContent = outcome.peaceful ? 'ANLAŞMA SAĞLANDI!' : outcome.won ? 'KAÇIŞ BAŞARILI!' : 'MESAİ MOLASI!';
    body.replaceChildren();
    footer.replaceChildren();

    const portraitBox = document.createElement('div');
    portraitBox.style.width = '120px';
    portraitBox.style.height = '120px';
    portraitBox.style.margin = '0 auto';
    portraitBox.style.border = '3.5px solid #141218';
    portraitBox.style.borderRadius = '10px';
    portraitBox.style.overflow = 'hidden';
    portraitBox.innerHTML = renderComicPortraitHtml(
      outcome.rival.portrait,
      outcome.peaceful ? 'happy' : outcome.won ? 'shocked' : 'smug',
      outcome.rival.name
    );

    const head = document.createElement('h2');
    head.style.fontFamily = 'var(--font-display)';
    head.style.fontSize = '24px';
    head.style.textAlign = 'center';
    head.textContent = outcome.title;

    const msg = document.createElement('p');
    msg.style.margin = '0';
    msg.style.fontSize = '15px';
    msg.style.fontWeight = '700';
    msg.style.textAlign = 'center';
    msg.textContent = outcome.message;

    const badge = document.createElement('div');
    badge.style.textAlign = 'center';
    badge.style.fontFamily = 'var(--font-display)';
    badge.style.fontSize = '26px';
    badge.style.fontWeight = '900';
    badge.style.color = outcome.won ? '#168a46' : '#c92a2a';
    badge.textContent = outcome.won
      ? `+₺${outcome.bonusOrFine} ${outcome.peaceful ? 'Diplomasi Primi · +35 XP' : 'Kaçış Primi · +45 XP'}`
      : `-₺${Math.abs(outcome.bonusOrFine)} Çay & Durak Cezası`;

    body.append(portraitBox, head, msg, badge);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    btn.textContent = 'DEVAM ET';
    btn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      onContinue();
    });
    footer.appendChild(btn);

    this.show(dialog);
  }

  openDayEnd(
    summary: DaySummaryReport,
    onRestart: () => void,
    onMenu: () => void,
    monetizationOpts?: {
      profile: PlayerProfile;
      onRewardedShiftBonus: (bonusAmount: number) => boolean;
      onUpdateProfile: (p: PlayerProfile) => void;
    }
  ): void {
    const { dialog, body, footer, titleEl } = this.outcomeDlg;
    titleEl.textContent = 'VARDİYA SONU ÖZETİ';

    const bonusAmount = Math.max(0, Math.round(summary.earned * 0.2));
    let claimedShiftBonus = 0;

    const renderSummary = () => {
      body.replaceChildren();
      footer.replaceChildren();

      const exp = summary.expenses;
      const totalOut = sumLedger(exp);
      const effectiveEarned = summary.earned + claimedShiftBonus;
      const effectiveNet = summary.netProfit + claimedShiftBonus;
      const shiftRatingStr =
        summary.shiftAvgRating !== null
          ? `★ ${summary.shiftAvgRating.toFixed(1)} (${summary.shiftRatingCount} yolcu)`
          : '—';
      body.innerHTML = `
        <div class="settings-box" style="text-align:center;">
          <div class="settings-box-title">${summary.rank}</div>
          <div style="font-family:var(--font-display);font-size:38px;font-weight:900;color:${effectiveNet >= 0 ? '#178a47' : '#c92a2a'};line-height:1;">
            ${effectiveNet >= 0 ? '+' : '-'}₺${Math.abs(effectiveNet)} NET
          </div>
          <div style="font-size:15px;font-weight:800;margin-top:4px;">
            Yolculuk: ${summary.trips} · Bahşiş: +₺${summary.tips} · ${summary.career === 'taxi' ? 'Sarı Taksi' : 'TAG'}
          </div>
          <div style="font-size:15.5px;font-weight:900;color:#d98200;margin-top:4px;">
            ${this.renderStarBar(summary.overallRating)} Genel Puan: ${summary.overallRating.toFixed(1)}/5.0 · Vardiya: ${shiftRatingStr}
          </div>
          ${
            claimedShiftBonus > 0
              ? `<div style="font-size:14px;font-weight:900;color:#15803d;margin-top:4px;">✨ +%20 Ödüllü Vardiya Bonusu Eklendi: +₺${claimedShiftBonus}</div>`
              : ''
          }
          ${
            summary.lostItemsReturned > 0 || summary.specialRides > 0
              ? `<div style="font-size:14px;font-weight:800;color:#5b21b6;margin-top:3px;">Özel Sefer: ${summary.specialRides} · Unutulan Eşya İadesi: ${summary.lostItemsReturned}</div>`
              : ''
          }
          ${
            summary.recentReviewNote
              ? `<p style="margin:6px 0 0;font-size:13.5px;font-weight:700;color:#334155;">${summary.recentReviewNote}</p>`
              : ''
          }
        </div>
        <div class="settings-box">
          <div class="ledger-row"><span>Brüt Gelir (Bahşiş Dahil)</span><span style="color:#168545;">+₺${effectiveEarned}</span></div>
          <div class="ledger-row"><span>Müşteri Bahşişleri</span><span style="color:#168545;">+₺${summary.tips}</span></div>
          <div class="ledger-row"><span>Yakıt</span><span style="color:#c92a2a;">-₺${exp.fuel}</span></div>
          <div class="ledger-row"><span>Bakım / Hasar</span><span style="color:#c92a2a;">-₺${exp.maintenance}</span></div>
          <div class="ledger-row"><span>Oto Yıkama</span><span style="color:#c92a2a;">-₺${exp.carWash ?? 0}</span></div>
          <div class="ledger-row"><span>Ev Kirası ve Konaklama</span><span style="color:#c92a2a;">-₺${exp.homeRent ?? 0}</span></div>
          <div class="ledger-row"><span>Plaka Kirası</span><span style="color:#c92a2a;">-₺${exp.plateRental}</span></div>
          <div class="ledger-row"><span>Durak Aidatı</span><span style="color:#c92a2a;">-₺${exp.standFee}</span></div>
          <div class="ledger-row"><span>Cezalar</span><span style="color:#c92a2a;">-₺${exp.fines}</span></div>
          <div class="ledger-row"><span><strong>Toplam Gider</strong></span><span style="color:#c92a2a;"><strong>-₺${totalOut}</strong></span></div>
        </div>
      `;

      // Optional Rewarded Ad: +20% Completed-Shift Bonus (Max 1/day & max 1 per shift!)
      if (rewardedAdsVisible() && monetizationOpts && bonusAmount > 0 && claimedShiftBonus === 0) {
        body.appendChild(
          this.buildRewardedAdBox({
            profile: monetizationOpts.profile,
            career: summary.career,
            placement: 'shift_bonus_20',
            rewardSummaryTr: `Kasana +₺${bonusAmount} eklenir (₺${summary.earned} brüt gelirin %20’si).`,
            onVerifiedReward: () => {
              if (!monetizationOpts.onRewardedShiftBonus(bonusAmount)) return false;
              claimedShiftBonus = bonusAmount;
              renderSummary();
              return true;
            },
            onProfileUpdated: (p) => monetizationOpts.onUpdateProfile(p),
          })
        );
      }

      const row = document.createElement('div');
      row.style.display = 'grid';
      row.style.gridTemplateColumns = '1fr 1fr';
      row.style.gap = '8px';

      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.className = 'comic-btn';
      menuBtn.style.padding = '10px';
      menuBtn.style.fontSize = '19px';
      menuBtn.textContent = 'ANA MENÜ';
      menuBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
        onMenu();
      });

      const againBtn = document.createElement('button');
      againBtn.type = 'button';
      againBtn.className = `comic-btn ${summary.career === 'tag' ? 'comic-btn--success' : 'comic-btn--yellow'}`;
      againBtn.style.padding = '10px';
      againBtn.style.fontSize = '19px';
      againBtn.textContent = 'YENİ MESAİ';
      againBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
        onRestart();
      });

      row.append(menuBtn, againBtn);
      footer.appendChild(row);
    };

    renderSummary();
    this.show(dialog);
  }

  // ==================== MONETIZATION CONSENT & REWARDED AD HELPERS ====================

  /** Development builds only: choose how the simulated store and the simulated ad answer. */
  private buildStoreTestPanel(): HTMLElement | null {
    const store = monetization.getBillingAdapter();
    const ads = monetization.getAdAdapter();
    if (!getMonetizationConfig().sandboxEnabled || !(store instanceof SandboxStoreBillingAdapter) ||
        !(ads instanceof SandboxRewardedAdAdapter)) return null;
    const panel = document.createElement('details');
    panel.className = 'premium-preview-controls';
    const summary = document.createElement('summary');
    summary.textContent = 'Test senaryosu (gerçek ödeme ve reklam yok)';
    const fields = document.createElement('div');
    fields.className = 'premium-preview-selectors';
    const picker = <T extends string>(title: string, current: T, items: Record<T, string>, set: (value: T) => void) => {
      const field = document.createElement('label');
      field.textContent = title;
      const select = document.createElement('select');
      for (const value of Object.keys(items) as T[]) select.add(new Option(items[value], value));
      select.value = current;
      select.addEventListener('change', () => set(select.value as T));
      field.append(select);
      fields.append(field);
    };
    picker('Satın alma', store.nextPurchaseOutcome,
      { purchased: 'Tamamlanır', cancelled: 'İptal edilir', pending: 'Onay bekler', failed: 'Hata verir' },
      (value) => { store.nextPurchaseOutcome = value; });
    picker('Bekleyen onay', store.pendingDecision,
      { approved: 'Onaylanır', waiting: 'Beklemeye devam eder', declined: 'Reddedilir' },
      (value) => { store.pendingDecision = value; });
    picker('Ödüllü reklam', ads.nextOutcome,
      { rewarded: 'Tamamlanır', cancelled: 'Yarıda kapatılır', failed: 'Hata verir', unavailable: 'Reklam bulunamaz' },
      (value) => { ads.nextOutcome = value; });
    panel.append(summary, fields);
    return panel;
  }

  private buildConsentPreferencesCard(profile: PlayerProfile, onSaved: () => void): HTMLElement {
    const mon = hydrateMonetizationState(profile.monetization);
    profile.monetization = mon;

    const card = document.createElement('div');
    card.className = 'boss-card';

    let draftAge: AgeBracket =
      mon.consent.ageBracket !== 'unknown'
        ? mon.consent.ageBracket
        : (profile.driverAge ?? 36) >= 18
        ? 'adult_18_plus'
        : 'teen_13_17';

    const renderConsent = () => {
      card.replaceChildren();
      const title = document.createElement('div');
      title.style.fontWeight = '900';
      title.style.fontSize = '15px';
      title.textContent = '🛡️ Gizlilik, Yaş & İsteğe Bağlı Ödüllü Reklam Tercihi';

      const statusMap: Record<ConsentStatus, string> = {
        unknown: 'Onay Bekleniyor (Reklam SDK başlatılmadı)',
        accepted_non_personalized: 'Kişiselleştirilmemiş Ödüllü Reklam (Aktif)',
        accepted_personalized: 'Kişiselleştirilmiş Ödüllü Reklam (18+ Aktif)',
        declined: 'Reklamlar Kapalı (SDK başlatılmaz · Tamamen Ücretsiz)',
      };
      const curLine = document.createElement('div');
      curLine.style.fontSize = '13.5px';
      curLine.style.fontWeight = '800';
      curLine.style.color = '#1e293b';
      curLine.textContent = `Durum: ${statusMap[mon.consent.status]}`;

      const info = document.createElement('p');
      info.style.margin = '2px 0';
      info.style.fontSize = '13.5px';
      info.style.fontWeight = '600';
      info.style.color = '#475569';
      info.textContent =
        'Zorunlu, tam ekran veya süreli reklam yoktur. Reklam SDK yalnızca onay verirsen başlatılır; 18 yaş altı kullanıcılar için kişiselleştirilmiş reklam asla kullanılmaz.';

      const ageRow = document.createElement('div');
      ageRow.className = 'garage-slot-pills';
      const ageOpts: Array<{ id: AgeBracket; label: string }> = [
        { id: 'adult_18_plus', label: '18+ Yetişkin' },
        { id: 'teen_13_17', label: '13-17 Genç' },
        { id: 'under_13', label: '13 Yaş Altı' },
      ];
      for (const ao of ageOpts) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `garage-slot-pill ${draftAge === ao.id ? 'is-active' : ''}`;
        b.textContent = ao.label;
        b.addEventListener('click', () => {
          sound.playClick();
          draftAge = ao.id;
          renderConsent();
        });
        ageRow.appendChild(b);
      }

      const btnRow = document.createElement('div');
      btnRow.style.display = 'flex';
      btnRow.style.flexDirection = 'column';
      btnRow.style.gap = '6px';
      btnRow.style.marginTop = '4px';

      const apply = (st: ConsentStatus) => {
        sound.playClick();
        monetization.setConsent(profile, st, draftAge);
        saveProfile(profile);
        onSaved();
      };

      const npaBtn = document.createElement('button');
      npaBtn.type = 'button';
      npaBtn.className = 'comic-btn comic-btn--success';
      npaBtn.style.padding = '7px 10px';
      npaBtn.style.fontSize = '14px';
      npaBtn.textContent = 'KİŞİSELLEŞTİRİLMEMİŞ REKLAMLARI ONAYLA (ÖNERİLEN)';
      npaBtn.addEventListener('click', () => apply('accepted_non_personalized'));
      btnRow.appendChild(npaBtn);

      if (!isMinorAgeBracket(draftAge)) {
        const paBtn = document.createElement('button');
        paBtn.type = 'button';
        paBtn.className = 'comic-btn';
        paBtn.style.padding = '7px 10px';
        paBtn.style.fontSize = '14px';
        paBtn.textContent = 'KİŞİSELLEŞTİRİLMİŞ REKLAMLARI ONAYLA (18+)';
        paBtn.addEventListener('click', () => apply('accepted_personalized'));
        btnRow.appendChild(paBtn);
      }

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.className = 'comic-btn comic-btn--dark';
      decBtn.style.padding = '7px 10px';
      decBtn.style.fontSize = '14px';
      decBtn.textContent = 'REKLAMLARI REDDET (ÜCRETSİZ ÇEVRİMDIŞI DEVAM)';
      decBtn.addEventListener('click', () => apply('declined'));
      btnRow.appendChild(decBtn);

      card.append(title, curLine, info, ageRow, btnRow);
    };

    renderConsent();
    return card;
  }

  private buildRewardedAdBox(opts: {
    profile: PlayerProfile;
    career: CareerMode;
    placement: RewardedAdPlacement;
    rewardSummaryTr: string;
    onVerifiedReward: () => boolean;
    onProfileUpdated: (p: PlayerProfile) => void;
  }): HTMLElement {
    const policy = REWARDED_PLACEMENTS[opts.placement];
    const box = document.createElement('div');
    box.className = `boss-card rewarded-ad-box ${opts.career === 'tag' ? 'is-tag-accent' : 'is-taxi-accent'}`;

    let confirming = false;
    let loading = false;
    let showConsentInline = false;
    let statusMsg = '';

    const renderBox = () => {
      box.replaceChildren();
      const mon = hydrateMonetizationState(opts.profile.monetization);
      opts.profile.monetization = mon;
      const quota = getDailyRewardRemaining(mon, opts.placement);
      const online = monetization.isOnline();
      const hasConsent = canInitializeAdSdk(mon.consent);
      const isDeclined = mon.consent.status === 'declined';
      const isProd = getMonetizationConfig().productionEnabled;

      const head = document.createElement('div');
      head.style.display = 'flex';
      head.style.justifyContent = 'space-between';
      head.style.alignItems = 'center';
      head.style.gap = '6px';
      head.innerHTML = `<strong style="font-size:15px;">🎬 ${policy.titleTr}</strong>
        <span class="monetization-badge" style="background:${opts.career === 'tag' ? '#15803d' : '#b45309'};">
          Kalan: ${quota.remaining}/${quota.limit}
        </span>`;

      const disc = document.createElement('p');
      disc.style.margin = '2px 0';
      disc.style.fontSize = '13.5px';
      disc.style.fontWeight = '700';
      disc.style.color = '#334155';
      disc.textContent = `${policy.disclosureTr} ${isProd ? '' : 'Bu bir test reklamıdır; gerçek reklam gösterilmez.'}`;

      box.append(head, disc);

      if (statusMsg) {
        const st = document.createElement('div');
        st.className = 'boss-banner';
        st.style.fontSize = '13.5px';
        st.textContent = statusMsg;
        box.appendChild(st);
      }

      if (showConsentInline) {
        box.appendChild(
          this.buildConsentPreferencesCard(opts.profile, () => {
            showConsentInline = false;
            opts.onProfileUpdated(opts.profile);
            renderBox();
          })
        );
        return;
      }

      if (quota.remaining <= 0) {
        const lim = document.createElement('div');
        lim.style.fontSize = '13.5px';
        lim.style.fontWeight = '800';
        lim.style.color = '#64748b';
        lim.textContent = `Günlük hakkın doldu (${quota.used}/${quota.limit}). Yarın tekrar kullanılabilir.`;
        box.appendChild(lim);
        return;
      }

      if (!online) {
        const off = document.createElement('div');
        off.style.fontSize = '13.5px';
        off.style.fontWeight = '800';
        off.style.color = '#64748b';
        off.textContent = '📡 Çevrimdışı mod — ödüllü reklamlar için internet gerekir. Ücretsiz oyun kesintisiz devam eder.';
        box.appendChild(off);
        return;
      }

      if (!hasConsent) {
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'comic-btn';
        cBtn.style.padding = '8px 10px';
        cBtn.style.fontSize = '14px';
        cBtn.textContent = isDeclined
          ? '🛡️ REKLAM TERCİHİNİ GÜNCELLE (ŞU AN KAPALI)'
          : '🛡️ ÖNCE GİZLİLİK & YAŞ ONAYI VER';
        cBtn.addEventListener('click', () => {
          sound.playClick();
          showConsentInline = true;
          renderBox();
        });
        box.appendChild(cBtn);
        return;
      }

      if (confirming) {
        const confNote = document.createElement('div');
        confNote.style.fontSize = '13.5px';
        confNote.style.fontWeight = '800';
        confNote.style.color = '#0f172a';
        confNote.textContent = `Reklamı sonuna kadar izlersen: ${opts.rewardSummaryTr} Yarıda kapatırsan ödül verilmez, hakkın düşmez.`;

        const row = document.createElement('div');
        row.style.display = 'grid';
        row.style.gridTemplateColumns = '1fr 1fr';
        row.style.gap = '6px';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'comic-btn';
        cancelBtn.style.padding = '7px';
        cancelBtn.style.fontSize = '14px';
        cancelBtn.textContent = 'VAZGEÇ';
        cancelBtn.disabled = loading;
        cancelBtn.addEventListener('click', () => {
          sound.playClick();
          confirming = false;
          renderBox();
        });

        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = `comic-btn ${opts.career === 'tag' ? 'comic-btn--success' : 'comic-btn--yellow'}`;
        goBtn.style.padding = '7px';
        goBtn.style.fontSize = '14px';
        goBtn.textContent = loading ? 'YÜKLENİYOR...' : isProd ? 'REKLAMI İZLE' : 'TEST REKLAMI İZLE';
        goBtn.disabled = loading;
        goBtn.addEventListener('click', () => {
          if (loading) return;
          sound.playClick();
          loading = true;
          statusMsg = '';
          renderBox();
          void monetization
            .requestRewardedAd(
              opts.profile,
              opts.placement,
              { isDriving: false, isDialogueOpen: false },
              () => {
                saveProfile(opts.profile);
                opts.onProfileUpdated(opts.profile);
                return opts.onVerifiedReward();
              }
            )
            .then((res) => {
              loading = false;
              confirming = false;
              statusMsg = res.messageTr;
              saveProfile(opts.profile);
              opts.onProfileUpdated(opts.profile);
              renderBox();
            });
        });

        row.append(cancelBtn, goBtn);
        box.append(confNote, row);
        return;
      }

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = `comic-btn ${opts.career === 'tag' ? 'comic-btn--success' : 'comic-btn--yellow'}`;
      openBtn.style.padding = '8px 10px';
      openBtn.style.fontSize = '14px';
      openBtn.textContent = `🎬 ${policy.shortLabelTr}`;
      openBtn.addEventListener('click', () => {
        sound.playClick();
        confirming = true;
        statusMsg = '';
        renderBox();
      });
      box.appendChild(openBtn);
    };

    renderBox();
    return box;
  }

  // ==================== 10. HESAP BAĞLAMA & BULUT YEDEKLEME (OFFLINE-FIRST) ====================
  openAccountModal(onProfileApplied: (updated: PlayerProfile) => void): void {
    const { dialog, body, footer } = this.accountDlg;
    let activeConflict: SaveConflictSummary | null = null;
    let feedbackText = '';
    let feedbackTone: 'ok' | 'warn' | 'err' = 'ok';
    let confirmAction: 'signout' | 'delete' | null = null;
    let busy = false;

    const formatTimeTr = (ms: number | null): string => {
      if (!ms) return 'Henüz buluta yedeklenmedi';
      try {
        return new Date(ms).toLocaleString('tr-TR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch {
        return 'Yedeklendi';
      }
    };

    const providerLabelTr = (id: AuthProviderId): string =>
      id === 'google' ? 'Google' : id === 'apple' ? 'Apple' : 'Google Play Oyunlar';

    const renderView = () => {
      body.replaceChildren();
      footer.replaceChildren();
      const st = cloudAccount.getState();
      const platform = getNativePlatform();

      // 1. Account & Sync Status Card
      const statusBox = document.createElement('div');
      statusBox.className = 'settings-box';
      statusBox.style.background = st.mode === 'authenticated' ? '#ecfdf3' : '#fff9df';
      const statusBadge = !st.configured
        ? 'Yerel Kayıt Aktif'
        : !st.online
        ? 'Çevrimdışı · Yerel Kayıt Aktif'
        : st.status === 'syncing'
        ? 'Eşitleniyor...'
        : st.status === 'synced'
        ? 'Bulut Güncel'
        : st.status === 'conflict'
        ? 'Kayıt Çakışması Var'
        : st.mode === 'authenticated'
        ? 'Bağlı'
        : 'Misafir Modu (Kayıt Zorunlu Değil)';

      const linkedList =
        st.linkedProviders.length > 0
          ? st.linkedProviders.map(providerLabelTr).join(' · ')
          : 'Bağlı sağlayıcı yok (Misafir)';

      statusBox.innerHTML = `
        <div class="settings-box-title">HESAP DURUMU · ${statusBadge.toLocaleUpperCase('tr-TR')}</div>
        <div style="font-size:14px;font-weight:700;line-height:1.5;color:#1e293b;">
          <div><strong>Mod:</strong> ${st.mode === 'authenticated' ? 'Bağlı Oyuncu Hesabı' : 'Misafir (Çevrimdışı Yerel)'}</div>
          ${st.uid ? `<div><strong>Hesap Kimliği:</strong> ${st.uid.slice(0, 14)}…</div>` : ''}
          <div><strong>Bağlı Girişler:</strong> ${linkedList}</div>
          <div><strong>Son Bulut Yedeği:</strong> ${formatTimeTr(st.lastSyncedAt)}</div>
          ${st.pendingSync ? `<div style="color:#b45309;"><strong>Not:</strong> İnternet geldiğinde otomatik yedeklenecek yeni yerel ilerleme var.</div>` : ''}
        </div>
      `;
      body.appendChild(statusBox);

      if (feedbackText || st.lastError) {
        const msgBox = document.createElement('div');
        msgBox.className = 'settings-box';
        const isErr = feedbackTone === 'err' || Boolean(st.lastError && !feedbackText);
        msgBox.style.background = isErr ? '#fef2f2' : feedbackTone === 'warn' ? '#fffbeb' : '#eff6ff';
        msgBox.innerHTML = `<div style="font-size:14px;font-weight:800;color:${isErr ? '#b91c1c' : '#1e3a8a'};">${feedbackText || st.lastError}</div>`;
        body.appendChild(msgBox);
      }

      // 2. Conflict Resolution Panel (when local & cloud diverged offline!)
      if (activeConflict) {
        const cBox = document.createElement('div');
        cBox.className = 'settings-box';
        cBox.style.background = '#fff7ed';
        cBox.innerHTML = `
          <div class="settings-box-title" style="color:#9a3412;">KAYIT ÇAKIŞMASI ÇÖZÜMÜ</div>
          <div style="font-size:14px;font-weight:700;line-height:1.45;margin-bottom:8px;">
            <div><strong>Bu Cihaz:</strong> ${activeConflict.localSummary}</div>
            <div><strong>Bulut Yedeği:</strong> ${activeConflict.cloudSummary}</div>
            <div style="margin-top:4px;color:#0f766e;">Akıllı Birleştirme her iki kariyerin (Taksi &amp; TAG) en ileri aşamalarını kaybetmeden birleştirir.</div>
          </div>
        `;
        const cActions = document.createElement('div');
        cActions.style.display = 'grid';
        cActions.style.gap = '6px';

        const makeConflictBtn = (label: string, cls: string, strat: 'merge_best' | 'use_local' | 'use_cloud') => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `comic-btn ${cls}`;
          b.style.padding = '8px 10px';
          b.style.fontSize = '15px';
          b.disabled = busy;
          b.textContent = label;
          b.addEventListener('click', async () => {
            if (!activeConflict || busy) return;
            busy = true;
            renderView();
            const res = await cloudAccount.resolveConflict(activeConflict, strat);
            busy = false;
            if (res.ok && res.updatedProfile) {
              activeConflict = null;
              onProfileApplied(res.updatedProfile);
            }
            feedbackText = res.message;
            feedbackTone = res.ok ? 'ok' : 'err';
            renderView();
          });
          return b;
        };

        cActions.append(
          makeConflictBtn('AKILLI BİRLEŞTİR (ÖNERİLEN)', 'comic-btn--green', 'merge_best'),
          makeConflictBtn('BU CİHAZIN KAYDINI KULLAN', 'comic-btn--yellow', 'use_local'),
          makeConflictBtn('BULUT YEDEĞİNİ KULLAN', '', 'use_cloud')
        );
        cBox.appendChild(cActions);
        body.appendChild(cBox);
      }

      // 3. Authentication & Multi-Provider Account Linking
      const authBox = document.createElement('div');
      authBox.className = 'settings-box';
      authBox.innerHTML = `<div class="settings-box-title">${st.mode === 'authenticated' ? 'EK GİRİŞ YÖNTEMİ BAĞLA' : 'HESAP BAĞLA (İSTEĞE BAĞLI)'}</div>`;
      const authList = document.createElement('div');
      authList.style.display = 'grid';
      authList.style.gap = '7px';

      const providers: Array<{ id: AuthProviderId; label: string; note: string; show: boolean }> = [
        { id: 'google', label: 'Google ile Bağla / Giriş Yap', note: 'Android, iOS & Web', show: true },
        { id: 'apple', label: 'Apple ile Bağla / Giriş Yap', note: 'iOS & Çapraz Platform', show: true },
        { id: 'play_games', label: 'Google Play Oyunlar ile Bağla', note: 'Android', show: platform !== 'ios' },
      ];

      for (const p of providers) {
        if (!p.show) continue;
        const alreadyLinked = st.linkedProviders.includes(p.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `comic-btn ${alreadyLinked ? 'comic-btn--green' : 'comic-btn--yellow'}`;
        btn.style.padding = '9px 12px';
        btn.style.fontSize = '15.5px';
        btn.disabled = busy || alreadyLinked;
        btn.textContent = alreadyLinked ? `✓ ${providerLabelTr(p.id)} Bağlı` : `${p.label} (${p.note})`;
        btn.addEventListener('click', async () => {
          if (busy) return;
          sound.playClick();
          busy = true;
          confirmAction = null;
          renderView();
          const res = await cloudAccount.signInOrLinkProvider(p.id);
          busy = false;
          if (res.conflict) activeConflict = res.conflict;
          if (res.updatedProfile) onProfileApplied(res.updatedProfile);
          feedbackText = res.message;
          feedbackTone = res.ok ? 'ok' : res.conflict ? 'warn' : 'err';
          renderView();
        });
        authList.appendChild(btn);
      }
      authBox.appendChild(authList);
      if (st.configured) body.appendChild(authBox);

      // 4. Manual Cloud Backup & Restore Controls
      const syncBox = document.createElement('div');
      syncBox.className = 'settings-box';
      syncBox.innerHTML = `<div class="settings-box-title">MANUEL YEDEKLEME &amp; GERİ YÜKLEME</div>`;
      const syncGrid = document.createElement('div');
      syncGrid.style.display = 'grid';
      syncGrid.style.gridTemplateColumns = '1fr 1fr';
      syncGrid.style.gap = '7px';

      const backupBtn = document.createElement('button');
      backupBtn.type = 'button';
      backupBtn.className = 'comic-btn comic-btn--green';
      backupBtn.style.padding = '9px';
      backupBtn.style.fontSize = '15px';
      backupBtn.disabled = busy || st.mode !== 'authenticated';
      backupBtn.textContent = 'BULUTA YEDEKLE';
      backupBtn.addEventListener('click', async () => {
        if (busy) return;
        sound.playClick();
        busy = true;
        renderView();
        const res = await cloudAccount.backupNow(false);
        busy = false;
        if (res.conflict) activeConflict = res.conflict;
        feedbackText = res.message;
        feedbackTone = res.ok ? 'ok' : res.conflict ? 'warn' : 'err';
        renderView();
      });

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'comic-btn';
      restoreBtn.style.padding = '9px';
      restoreBtn.style.fontSize = '15px';
      restoreBtn.disabled = busy || st.mode !== 'authenticated';
      restoreBtn.textContent = 'BULUTTAN YÜKLE';
      restoreBtn.addEventListener('click', async () => {
        if (busy) return;
        sound.playClick();
        busy = true;
        renderView();
        const res = await cloudAccount.restoreFromCloud();
        busy = false;
        if (res.conflict) activeConflict = res.conflict;
        if (res.updatedProfile) onProfileApplied(res.updatedProfile);
        feedbackText = res.message;
        feedbackTone = res.ok ? 'ok' : res.conflict ? 'warn' : 'err';
        renderView();
      });

      syncGrid.append(backupBtn, restoreBtn);
      if (st.configured) syncBox.appendChild(syncGrid);

      if (st.hasLocalSafetyBackup) {
        const rollbackBtn = document.createElement('button');
        rollbackBtn.type = 'button';
        rollbackBtn.className = 'comic-btn';
        rollbackBtn.style.marginTop = '7px';
        rollbackBtn.style.width = '100%';
        rollbackBtn.style.padding = '8px';
        rollbackBtn.style.fontSize = '15px';
        rollbackBtn.disabled = busy;
        rollbackBtn.textContent = 'ÖNCEKİ YEREL GÜVENLİK YEDEĞİNE DÖN';
        rollbackBtn.addEventListener('click', () => {
          sound.playClick();
          const res = cloudAccount.restoreSafetyBackup();
          if (res.updatedProfile) onProfileApplied(res.updatedProfile);
          feedbackText = res.message;
          feedbackTone = res.ok ? 'ok' : 'err';
          renderView();
        });
        syncBox.appendChild(rollbackBtn);
      }
      body.appendChild(syncBox);

      // 5. Destructive Operations with Explicit Two-Step Confirmation (Sign Out & Permanent Account Deletion)
      if (st.mode === 'authenticated') {
        const dangerBox = document.createElement('div');
        dangerBox.className = 'settings-box';
        dangerBox.style.background = '#fef2f2';
        dangerBox.innerHTML = `<div class="settings-box-title" style="color:#991b1b;">OTURUM VE HESAP YÖNETİMİ</div>`;

        if (confirmAction) {
          const isDel = confirmAction === 'delete';
          const warnP = document.createElement('div');
          warnP.style.fontSize = '14px';
          warnP.style.fontWeight = '800';
          warnP.style.marginBottom = '8px';
          warnP.style.color = '#7f1d1d';
          warnP.textContent = isDel
            ? 'EMİN MİSİN? Bulut hesabın, tüm Firestore yedeklerin ve bağlı Apple/Google oturumun kalıcı olarak silinecek (geri alınamaz)!'
            : 'Hesaptan çıkış yapmak istediğine emin misin? Yerel Taksi ve TAG kayıtların bu cihazda korunur.';

          const cRow = document.createElement('div');
          cRow.style.display = 'grid';
          cRow.style.gridTemplateColumns = '1fr 1fr';
          cRow.style.gap = '7px';

          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'comic-btn';
          cancelBtn.style.padding = '8px';
          cancelBtn.style.fontSize = '15px';
          cancelBtn.textContent = 'VAZGEÇ';
          cancelBtn.addEventListener('click', () => {
            confirmAction = null;
            renderView();
          });

          const okBtn = document.createElement('button');
          okBtn.type = 'button';
          okBtn.className = 'comic-btn comic-btn--red';
          okBtn.style.padding = '8px';
          okBtn.style.fontSize = '15px';
          okBtn.disabled = busy;
          okBtn.textContent = isDel ? 'EVET, KALICI SİL' : 'EVET, ÇIKIŞ YAP';
          okBtn.addEventListener('click', async () => {
            if (busy) return;
            busy = true;
            renderView();
            const res = isDel ? await cloudAccount.deleteCloudAccount() : await cloudAccount.signOutAccount();
            busy = false;
            confirmAction = null;
            if (res.updatedProfile) onProfileApplied(res.updatedProfile);
            feedbackText = res.message;
            feedbackTone = res.ok ? 'ok' : 'err';
            renderView();
          });

          cRow.append(cancelBtn, okBtn);
          dangerBox.append(warnP, cRow);
        } else {
          const dRow = document.createElement('div');
          dRow.style.display = 'grid';
          dRow.style.gridTemplateColumns = '1fr 1fr';
          dRow.style.gap = '7px';

          const signOutBtn = document.createElement('button');
          signOutBtn.type = 'button';
          signOutBtn.className = 'comic-btn';
          signOutBtn.style.padding = '8px';
          signOutBtn.style.fontSize = '15px';
          signOutBtn.textContent = 'ÇIKIŞ YAP';
          signOutBtn.addEventListener('click', () => {
            confirmAction = 'signout';
            renderView();
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'comic-btn comic-btn--red';
          delBtn.style.padding = '8px';
          delBtn.style.fontSize = '15px';
          delBtn.textContent = 'HESABI SİL';
          delBtn.addEventListener('click', () => {
            confirmAction = 'delete';
            renderView();
          });

          dRow.append(signOutBtn, delBtn);
          dangerBox.appendChild(dRow);
        }
        body.appendChild(dangerBox);
      }

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
      closeBtn.textContent = 'KAPAT';
      closeBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      footer.appendChild(closeBtn);
    };

    renderView();
    this.show(dialog);
  }
}
