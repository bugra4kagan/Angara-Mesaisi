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
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;font-weight:700;">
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
    accountLinkBtn.style.fontSize = '15px';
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

    body.append(nameBox, portBox, statsBox, accountLinkBtn);
    for (const career of ['taxi', 'tag'] as const) {
      const slot = profile.careers?.[career];
      if (!slot) continue;
      const record = career === activeCareer ? profile.careerRecord ?? slot.careerRecord : slot.careerRecord;
      const panel = document.createElement('details');
      panel.open = career === activeCareer;
      panel.style.cssText = 'margin-top:10px;font-size:13px;line-height:1.55';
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
      <div style="font-size:12px;font-weight:800;">
        Angara Mesaisi · %100 Çevrimdışı Tek Oyunculu · Gerçek Ankara Haritası: © OpenStreetMap contributors (ODbL). Tüm ilerleme önce cihazına kaydedilir; dilersen isteğe bağlı Bulut Yedek bağlayabilirsin.
      </div>
    `;
    const openAcctFromSettings = document.createElement('button');
    openAcctFromSettings.type = 'button';
    openAcctFromSettings.className = 'comic-btn comic-btn--green';
    openAcctFromSettings.style.marginTop = '8px';
    openAcctFromSettings.style.padding = '8px 12px';
    openAcctFromSettings.style.fontSize = '14px';
    openAcctFromSettings.style.width = '100%';
    openAcctFromSettings.textContent = '☁️ HESAP & BULUT YEDEKLEME AYARLARI';
    openAcctFromSettings.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      this.openAccountModal(onSave);
    });
    offlineNotice.appendChild(openAcctFromSettings);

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
    gfxHint.style.fontSize = '11px';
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
        item.btn.style.fontSize = '12px';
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
    storeCtx?: { repairDiscountPct?: number; repairShopName?: string }
  ): void {
    const { dialog, body, footer } = this.storeDlg;
    const locRepairDiscount = storeCtx?.repairDiscountPct ?? 0;
    const locRepairShopName = storeCtx?.repairShopName;
    if (!profile.customization) profile.customization = createDefaultCustomization();
    const initialCareer = profile.preferredCareer ?? 'taxi';
    profile.boss = hydrateBossState(initialCareer, profile.boss ?? profile.careers?.[initialCareer]?.boss);

    let activeTab: 'vehicles' | 'garage' | 'property' | 'business' | 'cosmetics' = 'vehicles';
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
    let propFilter: 'all' | PropertyCategory = 'all';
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

    const categoryLabels: Record<PropertyCategory, { label: string; color: string }> = {
      old_apartment: { label: 'ESKİ APT.', color: '#9a3412' },
      apartment: { label: 'APARTMAN', color: '#475569' },
      luxury_apartment: { label: 'LÜKS DAİRE', color: '#2563eb' },
      complex: { label: 'SİTE KONUT', color: '#15803d' },
      residence: { label: 'REZİDANS', color: '#7c3aed' },
      detached_house: { label: 'MÜSTAKİL EV', color: '#c2410c' },
      villa: { label: 'VİLLA', color: '#b45309' },
    };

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
        { id: 'property', label: 'EMLAK' },
        { id: 'business', label: 'İŞLETME' },
        { id: 'cosmetics', label: 'KOZMETİK' },
      ];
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
          stHead.innerHTML = `<div style="font-weight:900;font-size:13.5px;">🪪 KİŞİSEL PLAKA ATÖLYESİ · ${activeVeh.name}</div>
            <div style="font-size:11px;font-weight:700;color:#334155;margin-top:2px;">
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
          tHint.style.fontSize = '11px';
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
          errEl.style.fontSize = '11px';
          errEl.style.fontWeight = '800';
          errEl.style.color = '#b91c1c';

          const buyPlateBtn = document.createElement('button');
          buyPlateBtn.type = 'button';
          buyPlateBtn.className = 'comic-btn comic-btn--success';
          buyPlateBtn.style.padding = '6px 11px';
          buyPlateBtn.style.fontSize = '11.5px';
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
        intro.textContent = 'Görünümleri Taksi ve TAG üzerinde dene. Paketler sadece görsel. Bu deneme mağazasında ücret alınmaz.';
        body.appendChild(intro);

        for (const pack of PREMIUM_COSMETIC_PRODUCTS) {
          const owned = mon.ownedCosmeticPacks.includes(pack.productId);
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
          action.textContent = owned ? `UYGULA · ${activeCareer === 'taxi' ? 'TAKSİ' : 'TAG'}` : pending ? 'ONAY BEKLİYOR' : 'DENEME PAKETİNİ AÇ';
          action.disabled = cosmeticBusy || pending;
          action.addEventListener('click', async () => {
            if (cosmeticBusy || pending) return;
            if (owned) {
              profile.customization = buildCosmeticPreview(profile.customization ?? createDefaultCustomization(), options.options);
              if (portraits.length && canUseCosmeticPortrait(options.portrait, mon.ownedCosmeticPacks)) {
                profile.driverPortraitId = options.portrait;
                mon.equippedPortraitFrame = options.frame;
              }
              monetization.syncCosmeticEntitlements(profile);
              commitCosmetics('Seçtiğin görünüm uygulandı.');
              render();
              return;
            }
            cosmeticBusy = true;
            render();
            try {
              const result = await monetization.purchaseCosmeticPack(profile, pack.productId);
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
        body.appendChild(restore);

        // Privacy, Age-Appropriate Ads & Consent Preferences Card
        body.appendChild(
          this.buildConsentPreferencesCard(profile, () => {
            commitProfile('🛡️ Gizlilik ve reklam tercihlerin kaydedildi.');
            render();
          })
        );
      } else if (activeTab === 'property') {
        // ==================== EMLAK & KONUTLAR ====================
        const homeProp = boss.homePropertyId ? getPropertyById(boss.homePropertyId) : null;
        const propBar = document.createElement('div');
        propBar.className = 'boss-summary-bar';
        const pInfo = document.createElement('span');
        pInfo.textContent = homeProp
          ? `🏠 Aktif Ev: ${homeProp.name} (${getDistrictById(homeProp.district).name}) · Garaj ${careerOwnedVehIds.length}/${garageCap}`
          : `🏠 Aktif Ev: Yok (Kızılay başlangıç) · Garaj ${careerOwnedVehIds.length}/${garageCap}`;
        propBar.appendChild(pInfo);

        if (nextGarageCost !== null) {
          const gBtn = document.createElement('button');
          gBtn.type = 'button';
          const canG = profile.money >= nextGarageCost;
          gBtn.className = `comic-btn ${canG ? 'comic-btn--success' : ''}`;
          gBtn.style.padding = '5px 10px';
          gBtn.style.fontSize = '11px';
          gBtn.textContent = `+1 Garaj Slotu · ₺${nextGarageCost}`;
          gBtn.disabled = !canG;
          gBtn.addEventListener('click', () => {
            if (!canG) return;
            sound.playCash();
            profile.money -= nextGarageCost;
            boss.extraGarageSlots += 1;
            commitProfile(`🚗 Garaj kapasitesi +1 arttırıldı (Yeni kapasite: ${computeGarageCapacity(boss)} araç)!`);
            render();
          });
          propBar.appendChild(gBtn);
        }
        body.appendChild(propBar);

        const propHint = document.createElement('p');
        propHint.style.margin = '0';
        propHint.style.fontSize = '11.5px';
        propHint.style.fontWeight = '700';
        propHint.style.color = '#334155';
        propHint.textContent =
          `Ankara genelinde ${ANKARA_PROPERTIES.length} farklı konut! Kiraladığın veya satın aldığın evler haritada 🏠 simgesiyle görünür.`;
        body.appendChild(propHint);

        // Property category filter chips
        const filterRow = document.createElement('div');
        filterRow.className = 'garage-slot-pills';
        const filterOptions: Array<{ id: 'all' | PropertyCategory; label: string }> = [
          { id: 'all', label: `TÜMÜ (${ANKARA_PROPERTIES.length})` },
          { id: 'old_apartment', label: 'ESKİ APT' },
          { id: 'apartment', label: 'APARTMAN' },
          { id: 'luxury_apartment', label: 'LÜKS DAİRE' },
          { id: 'complex', label: 'SİTE' },
          { id: 'residence', label: 'REZİDANS' },
          { id: 'detached_house', label: 'MÜSTAKİL' },
          { id: 'villa', label: 'VİLLA' },
        ];
        for (const fo of filterOptions) {
          const fb = document.createElement('button');
          fb.type = 'button';
          fb.className = `garage-slot-pill ${propFilter === fo.id ? 'is-active' : ''}`;
          fb.textContent = fo.label;
          fb.addEventListener('click', () => {
            sound.playClick();
            propFilter = fo.id;
            render();
          });
          filterRow.appendChild(fb);
        }
        body.appendChild(filterRow);

        const visibleProps =
          propFilter === 'all' ? ANKARA_PROPERTIES : ANKARA_PROPERTIES.filter((p) => p.category === propFilter);

        for (const prop of visibleProps) {
          const isOwned = boss.ownedPropertyIds.includes(prop.id);
          const isRented = !isOwned && boss.rentedPropertyId === prop.id;
          const isHome = boss.homePropertyId === prop.id;
          const cMeta = categoryLabels[prop.category] ?? categoryLabels.apartment;

          const card = document.createElement('div');
          card.className = `boss-card ${isOwned || isRented ? ownedCardCls : ''}`;

          const head = document.createElement('div');
          head.className = 'boss-card-head';
          const leftWrap = document.createElement('div');
          leftWrap.style.display = 'flex';
          leftWrap.style.gap = '9px';
          leftWrap.style.alignItems = 'center';

          const propThumb = document.createElement('div');
          propThumb.className = 'dealer-preview-mini';
          propThumb.style.width = '76px';
          propThumb.style.height = '54px';
          propThumb.innerHTML = renderPropertyPreviewSvg(prop);

          const left = document.createElement('div');
          const title = document.createElement('div');
          title.style.fontWeight = '900';
          title.style.fontSize = '13.5px';
          title.textContent = prop.name;
          const metaRow = document.createElement('div');
          metaRow.style.marginTop = '3px';
          metaRow.style.display = 'flex';
          metaRow.style.flexWrap = 'wrap';
          metaRow.style.gap = '4px';
          metaRow.style.alignItems = 'center';

          const catPill = document.createElement('span');
          catPill.className = 'boss-pill';
          catPill.style.background = cMeta.color;
          catPill.textContent = PROPERTY_CATEGORY_LABEL[prop.category]?.toLocaleUpperCase('tr-TR') ?? cMeta.label;
          const distSpan = document.createElement('span');
          distSpan.style.fontSize = '11px';
          distSpan.style.fontWeight = '800';
          distSpan.textContent = `${getDistrictById(prop.district).name} · ${prop.floors ?? 4} Kat · Garaj +${prop.garageBonus}`;
          metaRow.append(catPill, distSpan);
          if (isHome) {
            const hPill = document.createElement('span');
            hPill.className = 'boss-pill';
            hPill.style.background = '#16a34a';
            hPill.textContent = 'AKTİF EVİN';
            metaRow.appendChild(hPill);
          } else if (isOwned) {
            const oPill = document.createElement('span');
            oPill.className = 'boss-pill';
            oPill.style.background = '#0f172a';
            oPill.textContent = 'TAPULU';
            metaRow.appendChild(oPill);
          } else if (isRented) {
            const rPill = document.createElement('span');
            rPill.className = 'boss-pill';
            rPill.style.background = '#d97706';
            rPill.textContent = 'KİRALIK';
            metaRow.appendChild(rPill);
          }
          left.append(title, metaRow);
          leftWrap.append(propThumb, left);
          head.appendChild(leftWrap);

          const desc = document.createElement('p');
          desc.style.margin = '0';
          desc.style.fontSize = '12px';
          desc.style.fontWeight = '600';
          desc.textContent = prop.description;

          const btnRow = document.createElement('div');
          btnRow.className = 'boss-btn-row';

          if (!isOwned) {
            const canBuy = profile.money >= prop.buyPrice;
            const buyBtn = document.createElement('button');
            buyBtn.type = 'button';
            buyBtn.className = `comic-btn ${canBuy ? 'comic-btn--success' : ''}`;
            buyBtn.style.padding = '6px 11px';
            buyBtn.style.fontSize = '11.5px';
            buyBtn.textContent = `SATIN AL · ₺${prop.buyPrice.toLocaleString('tr-TR')}`;
            buyBtn.disabled = !canBuy;
            buyBtn.addEventListener('click', () => {
              if (!canBuy) return;
              sound.playCash();
              profile.money -= prop.buyPrice;
              boss.ownedPropertyIds.push(prop.id);
              if (boss.rentedPropertyId === prop.id) boss.rentedPropertyId = null;
              boss.homePropertyId = prop.id;
              commitProfile(`🏠 ${prop.name} satın alındı ve aktif evin yapıldı!`);
              render();
            });
            btnRow.appendChild(buyBtn);

            if (!isRented && prop.rentPerShift !== null) {
              const rentFee = prop.rentPerShift;
              const canRent = profile.money >= rentFee;
              const rentBtn = document.createElement('button');
              rentBtn.type = 'button';
              rentBtn.className = `comic-btn ${canRent ? 'comic-btn--yellow' : ''}`;
              rentBtn.style.padding = '6px 11px';
              rentBtn.style.fontSize = '11.5px';
              rentBtn.textContent = `KİRALA · ₺${rentFee}/vardiya`;
              rentBtn.disabled = !canRent;
              rentBtn.addEventListener('click', () => {
                if (!canRent) return;
                sound.playCash();
                profile.money -= rentFee;
                boss.rentedPropertyId = prop.id;
                boss.homePropertyId = prop.id;
                commitProfile(`🔑 ${prop.name} kiralandı (₺${rentFee}/vardiya)!`);
                render();
              });
              btnRow.appendChild(rentBtn);
            } else if (isRented) {
              const cancelBtn = document.createElement('button');
              cancelBtn.type = 'button';
              cancelBtn.className = 'comic-btn';
              cancelBtn.style.padding = '6px 10px';
              cancelBtn.style.fontSize = '11px';
              cancelBtn.textContent = 'KİRAYI BİTİR';
              cancelBtn.addEventListener('click', () => {
                sound.playClick();
                boss.rentedPropertyId = null;
                if (boss.homePropertyId === prop.id) {
                  boss.homePropertyId = boss.ownedPropertyIds[boss.ownedPropertyIds.length - 1] ?? null;
                }
                commitProfile(`Kiralık sözleşmesi sonlandırıldı.`);
                render();
              });
              btnRow.appendChild(cancelBtn);
            }
          }

          if ((isOwned || isRented) && !isHome) {
            const setHomeBtn = document.createElement('button');
            setHomeBtn.type = 'button';
            setHomeBtn.className = 'comic-btn comic-btn--yellow';
            setHomeBtn.style.padding = '6px 11px';
            setHomeBtn.style.fontSize = '11.5px';
            setHomeBtn.textContent = 'EVİM YAP';
            setHomeBtn.addEventListener('click', () => {
              sound.playClick();
              boss.homePropertyId = prop.id;
              commitProfile(`🏠 Aktif evin ${prop.name} olarak güncellendi.`);
              render();
            });
            btnRow.appendChild(setHomeBtn);
          }

          card.append(head, desc, btnRow);
          body.appendChild(card);
        }
      } else if (activeTab === 'business') {
        // ==================== İŞLETME & FİLO YÖNETİMİ (TAKSİ DURAĞI vs TAG ŞİRKETİ) ====================
        const tiers = getBusinessTiers(activeCareer);
        const curTier = tiers[Math.min(3, boss.businessLevel)] ?? tiers[0];
        const nextTier = boss.businessLevel < 3 ? tiers[boss.businessLevel + 1] : null;
        const activeVehId = isTag ? profile.activeTagVehicle : profile.activeTaxiVehicle;
        const settlementPreview = computeBusinessShiftSettlement(
          activeCareer,
          boss,
          profile.unlockedVehicles,
          activeVehId
        );

        // 1. Taxi-exclusive: 06 T Taksi Plakası satın alma
        if (!isTag) {
          const licCard = document.createElement('div');
          licCard.className = `boss-card ${boss.ownsTaxiLicense ? 'is-owned-taxi' : ''}`;
          const lh = document.createElement('div');
          lh.className = 'boss-card-head';
          const lInfo = document.createElement('div');
          lInfo.innerHTML = `<div style="font-weight:900;font-size:14px;">🪪 06 T Ticari Taksi Plakası</div>
            <div style="font-size:11.5px;font-weight:700;color:#334155;margin-top:2px;">
              ${
                boss.ownsTaxiLicense
                  ? 'Plakan kendi adına kayıtlı! Vardiya Plaka Kirası kalıcı olarak ₺0.'
                  : 'Kendi kurgusal 06 T plakanı al; her 3 saatte kesilen Plaka Kirasından tamamen kurtul!'
              }
            </div>`;
          const lBtn = document.createElement('button');
          lBtn.type = 'button';
          if (boss.ownsTaxiLicense) {
            lBtn.className = 'comic-btn comic-btn--dark';
            lBtn.style.padding = '6px 11px';
            lBtn.textContent = 'SAHİBİSİN';
            lBtn.disabled = true;
          } else {
            const canLic = profile.money >= TAXI_LICENSE_PRICE;
            lBtn.className = `comic-btn ${canLic ? 'comic-btn--success' : ''}`;
            lBtn.style.padding = '6px 11px';
            lBtn.textContent = `₺${TAXI_LICENSE_PRICE.toLocaleString('tr-TR')}`;
            lBtn.disabled = !canLic;
            lBtn.addEventListener('click', () => {
              if (!canLic) return;
              sound.playCash();
              profile.money -= TAXI_LICENSE_PRICE;
              boss.ownsTaxiLicense = true;
              commitProfile('🪪 06 T Ticari Taksi Plakası senin oldu! Artık Plaka Kirası ödemiyorsun.');
              render();
            });
          }
          lh.append(lInfo, lBtn);
          licCard.appendChild(lh);
          body.appendChild(licCard);
        }

        // 2. Private Taxi Station (Taxi) OR Private Mobility Company (TAG)
        const bizCard = document.createElement('div');
        bizCard.className = `boss-card ${boss.businessLevel > 0 ? ownedCardCls : ''}`;
        const bh = document.createElement('div');
        bh.className = 'boss-card-head';
        const bLeft = document.createElement('div');
        bLeft.innerHTML = `<div style="font-weight:900;font-size:14px;">${isTag ? '🏢 TAG Özel Ulaşım Şirketi' : '🚕 Özel Taksi Durağı'} · Sv.${boss.businessLevel}/3</div>
          <div style="font-size:12px;font-weight:800;color:#0f172a;margin-top:2px;">${curTier.title}</div>
          <div style="font-size:11.5px;font-weight:600;color:#334155;margin-top:2px;">${curTier.description}</div>`;
        bh.appendChild(bLeft);

        if (nextTier) {
          const canUp = profile.money >= nextTier.price;
          const upBtn = document.createElement('button');
          upBtn.type = 'button';
          upBtn.className = `comic-btn ${canUp ? 'comic-btn--success' : ''}`;
          upBtn.style.padding = '6px 11px';
          upBtn.style.fontSize = '11.5px';
          upBtn.textContent = `YÜKSELT · ₺${nextTier.price.toLocaleString('tr-TR')}`;
          upBtn.disabled = !canUp;
          upBtn.addEventListener('click', () => {
            if (!canUp) return;
            sound.playCash();
            profile.money -= nextTier.price;
            boss.businessLevel = nextTier.level;
            boss.businessName = nextTier.title;
            commitProfile(`🏢 ${nextTier.title} kuruldu (Şoför kapasitesi: ${nextTier.driverCapacity})!`);
            render();
          });
          bh.appendChild(upBtn);
        } else {
          const maxB = document.createElement('span');
          maxB.className = 'boss-pill';
          maxB.style.background = isTag ? '#16a34a' : '#d97706';
          maxB.textContent = 'ZİRVE SEVİYE';
          bh.appendChild(maxB);
        }
        bizCard.appendChild(bh);

        if (nextTier) {
          const nextHint = document.createElement('div');
          nextHint.style.fontSize = '11px';
          nextHint.style.fontWeight = '700';
          nextHint.style.color = '#475569';
          nextHint.textContent = `Sonraki Seviye (${nextTier.title}): ${nextTier.description}`;
          bizCard.appendChild(nextHint);
        }

        const revBox = document.createElement('div');
        revBox.className = 'boss-summary-bar';
        revBox.innerHTML = `<span>📊 Sefer tamamlandığında 2 saatlik filo neti: <strong style="color:#15803d;">+₺${settlementPreview.net}</strong> (Brüt ₺${settlementPreview.gross} · Maaş -₺${settlementPreview.salaries} · Bakım -₺${settlementPreview.maintenance})</span>
          <span>Toplam Filo Geliri: ₺${Math.round(boss.businessTotalNet).toLocaleString('tr-TR')}</span>`;
        bizCard.appendChild(revBox);

        const note = document.createElement('div');
        note.style.fontSize = '10.5px';
        note.style.fontWeight = '700';
        note.style.color = '#64748b';
        note.textContent =
          'Not: NPC şoförler yalnızca sen aktif mesaideyken, senin kullanmadığın yedek araçlarla çalışır ve 2 oyun saatinde bir net gelir aktarır.';
        bizCard.appendChild(note);
        body.appendChild(bizCard);

        // 3. Hired Drivers + Candidate Roster
        const drvHeading = document.createElement('h2');
        drvHeading.className = 'settings-box-title';
        drvHeading.textContent = `FİLO ŞOFÖRLERİ (${boss.hiredDrivers.length} / ${curTier.driverCapacity})`;
        body.appendChild(drvHeading);

        if (boss.hiredDrivers.length > 0) {
          for (const hd of boss.hiredDrivers) {
            const assignedVeh = getVehicleById(hd.assignedVehicleId);
            const inUseByPlayer = hd.assignedVehicleId === activeVehId;
            const dCard = document.createElement('div');
            dCard.className = `boss-card ${ownedCardCls}`;
            const row = document.createElement('div');
            row.className = 'boss-card-head';
            const info = document.createElement('div');
            info.innerHTML = `<div style="font-weight:900;font-size:13.5px;">👤 ${hd.name}</div>
              <div style="font-size:11.5px;font-weight:700;color:#334155;">Araç: ${assignedVeh.name} ${
              inUseByPlayer ? '⚠️ (Şu an sende! Başka araç seç)' : '✅ Mesaiye hazır'
            }</div>
              <div style="font-size:11px;font-weight:600;color:#475569;">Beceri x${hd.skill.toFixed(
                2
              )} · Vardiya Maaşı ₺${hd.shiftSalary} · Toplam Kazandırdığı: ₺${Math.round(hd.totalEarned)}</div>`;
            const fireBtn = document.createElement('button');
            fireBtn.type = 'button';
            fireBtn.className = 'comic-btn';
            fireBtn.style.padding = '5px 9px';
            fireBtn.style.fontSize = '11px';
            fireBtn.textContent = 'AYIR';
            fireBtn.addEventListener('click', () => {
              sound.playClick();
              boss.hiredDrivers = boss.hiredDrivers.filter((x) => x.id !== hd.id);
              commitProfile(`${hd.name} filodan ayrıldı.`);
              render();
            });
            row.append(info, fireBtn);
            dCard.appendChild(row);
            body.appendChild(dCard);
          }
        }

        const freeVehicles = getAvailableFleetVehicles(
          activeCareer,
          profile.unlockedVehicles,
          activeVehId,
          boss.hiredDrivers
        );
        const candidates = NPC_DRIVER_ROSTER.filter(
          (c) => c.career === activeCareer && !boss.hiredDrivers.some((h) => h.id === c.id)
        );

        if (boss.businessLevel === 0) {
          const lockBox = document.createElement('div');
          lockBox.className = 'boss-summary-bar';
          lockBox.textContent = isTag
            ? '🔒 NPC TAG şoförü işe almak için önce TAG Özel Ulaşım Şirketini Sv.1 kur.'
            : '🔒 NPC Taksi şoförü işe almak için önce Özel Taksi Durağını Sv.1 kur.';
          body.appendChild(lockBox);
        } else if (boss.hiredDrivers.length < curTier.driverCapacity) {
          if (freeVehicles.length === 0) {
            const noCarBox = document.createElement('div');
            noCarBox.className = 'boss-summary-bar';
            noCarBox.textContent =
              '🚗 Yeni şoföre verecek boşta yedek araç yok. GALERİ sekmesinden ikinci bir araç satın al!';
            body.appendChild(noCarBox);
          }
          for (const cand of candidates) {
            const cCard = document.createElement('div');
            cCard.className = 'boss-card';
            const cHead = document.createElement('div');
            cHead.className = 'boss-card-head';
            const cInfo = document.createElement('div');
            cInfo.innerHTML = `<div style="font-weight:900;font-size:13.5px;">🧑‍✈️ ${cand.name}</div>
              <div style="font-size:11.5px;font-weight:600;color:#334155;">${cand.bio}</div>
              <div style="font-size:11px;font-weight:800;color:#475569;margin-top:2px;">Beceri x${cand.skill.toFixed(
                2
              )} · Maaş ₺${cand.shiftSalary}/vardiya · İmza ₺${cand.hireCost}</div>`;
            cHead.appendChild(cInfo);
            cCard.appendChild(cHead);

            const actRow = document.createElement('div');
            actRow.className = 'boss-btn-row';
            if (freeVehicles.length > 0) {
              const sel = document.createElement('select');
              sel.className = 'boss-select';
              for (const fv of freeVehicles) {
                const opt = document.createElement('option');
                opt.value = fv.id;
                opt.textContent = fv.name;
                sel.appendChild(opt);
              }
              if (selectedHireVehicle[cand.id] && freeVehicles.some((fv) => fv.id === selectedHireVehicle[cand.id])) {
                sel.value = selectedHireVehicle[cand.id];
              } else {
                selectedHireVehicle[cand.id] = freeVehicles[0].id;
              }
              sel.addEventListener('change', () => {
                selectedHireVehicle[cand.id] = sel.value;
              });
              actRow.appendChild(sel);
            }

            const canHire = freeVehicles.length > 0 && profile.money >= cand.hireCost;
            const hireBtn = document.createElement('button');
            hireBtn.type = 'button';
            hireBtn.className = `comic-btn ${canHire ? 'comic-btn--success' : ''}`;
            hireBtn.style.padding = '5px 11px';
            hireBtn.style.fontSize = '11.5px';
            hireBtn.textContent = freeVehicles.length === 0 ? 'YEDEK ARAÇ GEREKİR' : `İŞE AL · ₺${cand.hireCost}`;
            hireBtn.disabled = !canHire;
            hireBtn.addEventListener('click', () => {
              if (!canHire) return;
              const chosenId = selectedHireVehicle[cand.id] || freeVehicles[0]?.id;
              if (!chosenId) return;
              sound.playCash();
              profile.money -= cand.hireCost;
              boss.hiredDrivers.push({
                id: cand.id,
                name: cand.name,
                career: activeCareer,
                assignedVehicleId: chosenId,
                skill: cand.skill,
                shiftSalary: cand.shiftSalary,
                totalEarned: 0,
              });
              commitProfile(`🧑‍✈️ ${cand.name} filona katıldı (${getVehicleById(chosenId).name})!`);
              render();
            });
            actRow.appendChild(hireBtn);
            cCard.appendChild(actRow);
            body.appendChild(cCard);
          }
        }

        // 4. Career Boss Milestones
        const msHeading = document.createElement('h2');
        msHeading.className = 'settings-box-title';
        msHeading.textContent = 'PATRONLUK HEDEFLERİ & ÖDÜLLERİ';
        body.appendChild(msHeading);

        for (const ms of BOSS_MILESTONES) {
          const done = boss.claimedMilestones.includes(ms.id);
          const mCard = document.createElement('div');
          mCard.className = `boss-card ${done ? ownedCardCls : ''}`;
          mCard.style.padding = '8px 10px';
          mCard.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="font-size:12.5px;">${done ? '✅' : '🎯'} ${ms.title}</strong>
            <span class="boss-pill" style="background:${done ? '#16a34a' : '#334155'};">${
            done ? 'ALINDI' : `+₺${ms.reward}`
          }</span>
          </div>
          <div style="font-size:11px;font-weight:600;color:#475569;">${ms.description}</div>`;
          body.appendChild(mCard);
        }
      } else {
        // ==================== GALERİ (14 ARAÇ: 7 TAKSİ + 7 TAG · 6 SINIF) ====================
        const capBar = document.createElement('div');
        capBar.className = 'boss-summary-bar';
        const capTxt = document.createElement('span');
        capTxt.textContent = `🚗 Garaj Kapasitesi: ${careerOwnedVehIds.length} / ${garageCap} araç`;
        capBar.appendChild(capTxt);
        if (nextGarageCost !== null) {
          const addSlotBtn = document.createElement('button');
          addSlotBtn.type = 'button';
          const canAdd = profile.money >= nextGarageCost;
          addSlotBtn.className = `comic-btn ${canAdd ? 'comic-btn--yellow' : ''}`;
          addSlotBtn.style.padding = '4px 9px';
          addSlotBtn.style.fontSize = '11px';
          addSlotBtn.textContent = `+1 Garaj Slotu · ₺${nextGarageCost}`;
          addSlotBtn.disabled = !canAdd;
          addSlotBtn.addEventListener('click', () => {
            if (!canAdd) return;
            sound.playCash();
            profile.money -= nextGarageCost;
            boss.extraGarageSlots += 1;
            commitProfile(`🚗 Garaj +1 genişletildi (${computeGarageCapacity(boss)} araçlık yer)!`);
            render();
          });
          capBar.appendChild(addSlotBtn);
        }
        body.appendChild(capBar);

        const sections: Array<{ title: string; career: CareerMode }> =
          activeCareer === 'taxi'
            ? [{ title: '06 ANKARA TAKSİ GALERİSİ (EKONOMİ → VIP)', career: 'taxi' }]
            : [{ title: 'TAG SİVİL FİLO GALERİSİ (EKONOMİ → VIP)', career: 'tag' }];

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
            vName.style.fontSize = '14.5px';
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

            if (v.career === 'tag' && v.tagCategory) {
              const catMeta = TAG_CATEGORY_META[v.tagCategory];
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
              actBtn.style.fontSize = '11.5px';
              actBtn.textContent = 'SEÇİLİ';
              actBtn.disabled = true;
            } else if (owned) {
              actBtn.className = 'comic-btn comic-btn--yellow';
              actBtn.style.padding = '5px 11px';
              actBtn.style.fontSize = '11.5px';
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
              actBtn.style.fontSize = '11.5px';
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
              sellBtn.style.fontSize = '10px';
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
              clsMeta.rank >= 4
                ? 'VIP & Esenboğa elit transferleri açık'
                : clsMeta.rank >= 3
                ? 'Premium & otel transferleri açık'
                : clsMeta.rank >= 2
                ? 'Konfor sınıfı yolcular açık'
                : 'Şehir içi standart seferler';
            const desc = document.createElement('p');
            desc.style.margin = '0';
            desc.style.fontSize = '11.5px';
            desc.style.fontWeight = '600';
            desc.textContent = `${v.description} · İç Mekan: ${v.interiorLabel ?? 'Standart'} · Bakım: ₺${
              v.maintenancePerKm ?? 5
            }/km · ${missionUnlockHint}`;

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

            card.append(head, desc, stats);

            // Owned vehicle condition, accident history & direct partial/full repair controls
            if (owned) {
              const dmg = getVehicleDamage(boss, v.id);
              const healthPct = Math.max(0, Math.round(100 - dmg));
              const vehAcc = getVehicleAccidents(boss, v.id);
              const condRow = document.createElement('div');
              condRow.className = 'boss-summary-bar';
              condRow.style.padding = '5px 8px';
              condRow.style.fontSize = '11px';
              const condTxt = document.createElement('span');
              condTxt.style.color = dmg >= 70 ? '#b91c1c' : dmg >= 35 ? '#b45309' : '#15803d';
              const discHint =
                locRepairDiscount > 0
                  ? `${locRepairShopName ?? 'Servis'} -%${locRepairDiscount}`
                  : 'OSTİM’de -%20';
              condTxt.textContent =
                dmg <= 0
                  ? `✅ Sağlık %100 · Hasar %0 · Kaza: ${vehAcc} (Toplam: ${boss.lifetimeAccidents ?? 0})`
                  : `🔧 Sağlık %${healthPct} · Hasar %${Math.round(dmg)} · Kaza: ${vehAcc} (${discHint})`;
              condRow.appendChild(condTxt);

              if (dmg > 0) {
                const repBtns = document.createElement('div');
                repBtns.className = 'boss-btn-row';
                const qPartial = computeRepairCost(v, dmg, 'partial', locRepairDiscount);
                const qFull = computeRepairCost(v, dmg, 'full', locRepairDiscount);

                if (dmg >= 25) {
                  const pBtn = document.createElement('button');
                  pBtn.type = 'button';
                  const canP = profile.money >= qPartial.cost;
                  pBtn.className = `comic-btn ${canP ? 'comic-btn--yellow' : ''}`;
                  pBtn.style.padding = '3px 7px';
                  pBtn.style.fontSize = '10px';
                  pBtn.textContent = `KISMİ TAMİR · ₺${qPartial.cost}`;
                  pBtn.disabled = !canP;
                  pBtn.addEventListener('click', () => {
                    if (!canP) return;
                    sound.playCash();
                    profile.money -= qPartial.cost;
                    boss.vehicleDamage[v.id] = qPartial.targetDamage;
                    // Never reset lifetimeAccidents or vehicleAccidents on repair!
                    commitProfile(`🔧 ${v.name} kısmen onarıldı (Hasar: %${Math.round(qPartial.targetDamage)}).`);
                    render();
                  });
                  repBtns.appendChild(pBtn);
                }

                const fBtn = document.createElement('button');
                fBtn.type = 'button';
                const canF = profile.money >= qFull.cost;
                fBtn.className = `comic-btn ${canF ? 'comic-btn--success' : ''}`;
                fBtn.style.padding = '3px 7px';
                fBtn.style.fontSize = '10px';
                fBtn.textContent = `TAM TAMİR · ₺${qFull.cost}`;
                fBtn.disabled = !canF;
                fBtn.addEventListener('click', () => {
                  if (!canF) return;
                  sound.playCash();
                  profile.money -= qFull.cost;
                  boss.vehicleDamage[v.id] = 0;
                  // Never reset lifetimeAccidents or vehicleAccidents on repair!
                  commitProfile(`🔧 ${v.name} tamamen onarıldı (%0 hasar)!`);
                  render();
                });
                repBtns.appendChild(fBtn);
                condRow.appendChild(repBtns);
              }
              card.appendChild(condRow);
            }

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

  // ==================== 2b. OSTİM TAMİRHANE, BAKIM & ACİL YOL YARDIM ====================
  openRepairShopModal(opts: {
    vehicle: VehicleDef;
    damagePct: number;
    maintenancePct?: number;
    money: number;
    isBreakdown: boolean;
    shopName?: string;
    discountPct?: number;
    onRepair: (mode: 'partial' | 'full' | 'emergency') => void;
    onMaintain?: (mode: 'partial' | 'full') => void;
  }): void {
    const { dialog, body, footer } = this.repairDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const discount = opts.discountPct ?? (opts.isBreakdown ? 0 : REPAIR_SHOPS[0].discountPct);
    const shopLabel = opts.shopName || (opts.isBreakdown ? 'Ankara Yol Yardım & OSTİM Çekici' : REPAIR_SHOPS[0].name);
    const maintPct = Math.round(opts.maintenancePct ?? 100);
    const qPartial = computeRepairCost(opts.vehicle, opts.damagePct, 'partial', discount);
    const qFull = computeRepairCost(opts.vehicle, opts.damagePct, 'full', discount);
    const mPartial = computeMaintenanceServiceQuote(opts.vehicle, opts.maintenancePct ?? 100, 'partial', discount);
    const mFull = computeMaintenanceServiceQuote(opts.vehicle, opts.maintenancePct ?? 100, 'full', discount);

    const card = document.createElement('div');
    card.className = 'boss-card';
    card.innerHTML = `<div style="font-weight:900;font-size:15px;">🔧 ${shopLabel}</div>
      <div style="font-size:12px;font-weight:700;color:#334155;">
        Araç: <strong>${opts.vehicle.name}</strong> · Hasar: <strong style="color:${
      opts.damagePct >= 70 ? '#b91c1c' : '#b45309'
    };">%${Math.round(opts.damagePct)}</strong> · Bakım: <strong style="color:${
      maintPct <= 35 ? '#b45309' : '#15803d'
    };">%${maintPct}</strong> · Kasa: <strong>₺${Math.round(opts.money)}</strong>
        ${discount > 0 ? ` · <span style="color:#15803d;">OSTİM/Servis -%${discount} İndirim!</span>` : ''}
      </div>
      <p style="margin:4px 0 0;font-size:12px;font-weight:600;color:#475569;">
        ${
          opts.isBreakdown
            ? 'Araç hasarı %100 seviyesine ulaştığı için güvenlik amacıyla durduruldu. Aşağıdaki onarım seçeneklerinden birini seçerek mesaiye güvenle devam edebilirsin.'
            : 'Kaporta hasarı onarımı ile periyodik mekanik bakım ayrı ayrı veya birlikte yapılabilir.'
        }
      </p>`;
    body.appendChild(card);

    const btnCol = document.createElement('div');
    btnCol.style.display = 'flex';
    btnCol.style.flexDirection = 'column';
    btnCol.style.gap = '8px';

    if (opts.damagePct > 0 && opts.shopName) {
      const fullBtn = document.createElement('button');
      fullBtn.type = 'button';
      const canFull = opts.money >= qFull.cost;
      fullBtn.className = `comic-btn ${canFull ? 'comic-btn--success' : ''}`;
      fullBtn.textContent = `TAM HASAR ONARIMI (%0 Hasar) · ₺${qFull.cost}`;
      fullBtn.disabled = !canFull;
      fullBtn.addEventListener('click', () => {
        if (!canFull) return;
        opts.onRepair('full');
        dialog.close();
      });
      btnCol.appendChild(fullBtn);

      if (opts.damagePct >= 25) {
        const partBtn = document.createElement('button');
        partBtn.type = 'button';
        const canPart = opts.money >= qPartial.cost;
        partBtn.className = `comic-btn ${canPart ? 'comic-btn--yellow' : ''}`;
        partBtn.textContent = `KISMİ HASAR ONARIMI (%${Math.round(qPartial.targetDamage)} Hasar) · ₺${qPartial.cost}`;
        partBtn.disabled = !canPart;
        partBtn.addEventListener('click', () => {
          if (!canPart) return;
          opts.onRepair('partial');
          dialog.close();
        });
        btnCol.appendChild(partBtn);
      }

    }
    if (opts.isBreakdown) {
        const emergBtn = document.createElement('button');
        emergBtn.type = 'button';
        emergBtn.className = 'comic-btn comic-btn--dark';
        emergBtn.textContent = `ÜCRETSİZ ACİL YOL YARDIM (%${EMERGENCY_RECOVERY_DAMAGE_TARGET} Geçici Onarım)`;
        emergBtn.addEventListener('click', () => {
          sound.playClick();
          opts.onRepair('emergency');
          dialog.close();
        });
        btnCol.appendChild(emergBtn);
    }

    if (!opts.isBreakdown && opts.onMaintain && maintPct < 98) {
      const mFullBtn = document.createElement('button');
      mFullBtn.type = 'button';
      const canMFull = opts.money >= mFull.cost;
      mFullBtn.className = `comic-btn ${canMFull ? 'comic-btn--success' : ''}`;
      mFullBtn.textContent = `🛠️ TAM PERİYODİK BAKIM (%100) · ₺${mFull.cost}`;
      mFullBtn.disabled = !canMFull;
      mFullBtn.addEventListener('click', () => {
        if (!canMFull) return;
        opts.onMaintain?.('full');
        dialog.close();
      });
      btnCol.appendChild(mFullBtn);

      if (maintPct < 75) {
        const mPartBtn = document.createElement('button');
        mPartBtn.type = 'button';
        const canMPart = opts.money >= mPartial.cost;
        mPartBtn.className = `comic-btn ${canMPart ? 'comic-btn--yellow' : ''}`;
        mPartBtn.textContent = `🛠️ KISMİ BAKIM (%${Math.round(mPartial.targetMaintenance)}) · ₺${mPartial.cost}`;
        mPartBtn.disabled = !canMPart;
        mPartBtn.addEventListener('click', () => {
          if (!canMPart) return;
          opts.onMaintain?.('partial');
          dialog.close();
        });
        btnCol.appendChild(mPartBtn);
      }
    }
    body.appendChild(btnCol);

    if (!opts.isBreakdown) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'comic-btn continue-big-btn';
      closeBtn.textContent = 'ŞİMDİLİK VAZGEÇ';
      closeBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      footer.appendChild(closeBtn);
    }

    this.show(dialog);
  }

  // ==================== 2b-ii. AKARYAKIT İSTASYONU & BOŞ DEPO YOL YARDIM ====================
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
    onRewardedFuel?: () => void;
    onUpdateProfile?: (p: PlayerProfile) => void;
  }): void {
    const { dialog, body, footer } = this.fuelDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const curFuel = Math.round(opts.fuelPct);
    const price = opts.pricePerPct ?? FUEL_STATIONS[0].pricePerPct;
    const prof = getVehicleFuelProfile(opts.vehicle);
    const curLiters = Math.round(((curFuel / 100) * prof.tankLiters) * 10) / 10;
    const sampleQuote = computeRefuelQuote(opts.vehicle, Math.min(curFuel, 50), 'partial_25', price);
    const pricePerLiterStr = sampleQuote.pricePerLiter.toFixed(2);
    const stationLabel = opts.isEmpty
      ? 'Ankara Yol Yardım · Mobil Yakıt'
      : opts.stationName || FUEL_STATIONS[0].name;

    const card = document.createElement('div');
    card.className = 'boss-card';
    card.style.borderLeft = '5px solid #dc2626';
    card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <strong style="font-size:15px;">⛽ ${stationLabel}</strong>
        <span class="monetization-badge" style="background:#dc2626;">ANGARA PETROL</span>
      </div>
      <div style="font-size:12px;font-weight:700;color:#334155;margin-top:2px;">
        Araç: <strong>${opts.vehicle.name}</strong> · Depo Kapasitesi: <strong>${prof.tankLiters} L</strong>
      </div>
      <div style="font-size:12px;font-weight:800;color:#1e293b;margin-top:3px;">
        Mevcut Yakıt: <strong style="color:${curFuel <= 15 ? '#dc2626' : '#15803d'};">%${curFuel} (${curLiters}/${prof.tankLiters} L)</strong>
      </div>
      <div style="font-size:12px;font-weight:800;color:#1e293b;margin-top:2px;">
        Litre Fiyatı: <strong style="color:#b45309;">₺${pricePerLiterStr} / L</strong> · Kasa: <strong>₺${Math.round(opts.money)}</strong>
      </div>`;

    // Animated Fuel Gauge & Progress Indicator
    const gaugeWrap = document.createElement('div');
    gaugeWrap.style.marginTop = '8px';
    const gaugeLabel = document.createElement('div');
    gaugeLabel.style.fontSize = '11.5px';
    gaugeLabel.style.fontWeight = '800';
    gaugeLabel.style.color = '#334155';
    gaugeLabel.style.marginBottom = '4px';
    gaugeLabel.textContent = opts.isEmpty
      ? 'Depo boş — yol yardım veya ücretsiz acil destek ile devam edebilirsin.'
      : curFuel >= 99
      ? '✅ Depo tamamen dolu (%100).'
      : 'Dolum seçeneği seçtiğinde yakıt pompası anında devreye girer.';

    const gaugeTrack = document.createElement('div');
    gaugeTrack.style.height = '14px';
    gaugeTrack.style.borderRadius = '8px';
    gaugeTrack.style.border = '2px solid #141218';
    gaugeTrack.style.background = '#e2e8f0';
    gaugeTrack.style.overflow = 'hidden';

    const gaugeFill = document.createElement('div');
    gaugeFill.style.height = '100%';
    gaugeFill.style.width = `${Math.max(0, Math.min(100, curFuel))}%`;
    gaugeFill.style.background =
      curFuel <= 15
        ? 'linear-gradient(90deg, #ef4444, #f97316)'
        : 'linear-gradient(90deg, #16a34a, #22c55e)';
    gaugeFill.style.transition = 'width 0.12s linear';
    gaugeTrack.appendChild(gaugeFill);
    gaugeWrap.append(gaugeLabel, gaugeTrack);
    card.appendChild(gaugeWrap);
    body.appendChild(card);

    const btnCol = document.createElement('div');
    btnCol.style.display = 'flex';
    btnCol.style.flexDirection = 'column';
    btnCol.style.gap = '8px';

    let isFilling = false;
    const allActionBtns: HTMLButtonElement[] = [];

    const startRefuel = (mode: 'partial_25' | 'partial_50' | 'full' | 'roadside_paid' | 'roadside_free') => {
      if (isFilling) return;
      isFilling = true;
      allActionBtns.forEach((button) => { button.disabled = true; });
      opts.onRefuel(mode);
      dialog.close();
    };

    if (opts.isEmpty) {
      const qPaid = computeRefuelQuote(opts.vehicle, opts.fuelPct, 'roadside_paid', price);
      const canPaid = opts.money >= qPaid.cost;
      const paidBtn = document.createElement('button');
      paidBtn.type = 'button';
      paidBtn.className = `comic-btn ${canPaid ? 'comic-btn--yellow' : ''}`;
      paidBtn.textContent = `⛽ MOBİL YAKIT TAKVİYESİ (+%${ROADSIDE_FUEL_PAID_PCT} · +${qPaid.litersAdded.toFixed(1)} L) · ₺${qPaid.cost}`;
      paidBtn.disabled = !canPaid;
      paidBtn.addEventListener('click', () => {
        if (!canPaid) return;
        startRefuel('roadside_paid');
      });
      allActionBtns.push(paidBtn);
      btnCol.appendChild(paidBtn);

      const freeBtn = document.createElement('button');
      freeBtn.type = 'button';
      freeBtn.className = 'comic-btn comic-btn--dark';
      const qFree = computeRefuelQuote(opts.vehicle, opts.fuelPct, 'roadside_free', price);
      freeBtn.textContent = `🚚 ÜCRETSİZ ACİL YAKIT DESTEĞİ (+%${ROADSIDE_FUEL_FREE_PCT} · +${qFree.litersAdded.toFixed(1)} L · ₺0)`;
      freeBtn.addEventListener('click', () => {
        startRefuel('roadside_free');
      });
      allActionBtns.push(freeBtn);
      btnCol.appendChild(freeBtn);
    } else if (curFuel < 99) {
      const q25 = computeRefuelQuote(opts.vehicle, opts.fuelPct, 'partial_25', price);
      const q50 = computeRefuelQuote(opts.vehicle, opts.fuelPct, 'partial_50', price);
      const qFull = computeRefuelQuote(opts.vehicle, opts.fuelPct, 'full', price);

      const addFuelBtn = (
        label: string,
        quote: ReturnType<typeof computeRefuelQuote>,
        mode: 'partial_25' | 'partial_50' | 'full',
        variant: string
      ) => {
        const b = document.createElement('button');
        b.type = 'button';
        const can = opts.money >= quote.cost;
        b.className = `comic-btn ${can ? variant : ''}`;
        b.textContent = can
          ? `${label} (+${quote.litersAdded.toFixed(1)} L) · Toplam ₺${quote.cost}`
          : `${label} · ₺${quote.cost} (Yetersiz Bakiye)`;
        b.disabled = !can;
        b.addEventListener('click', () => {
          if (!can) return;
          startRefuel(mode);
        });
        allActionBtns.push(b);
        btnCol.appendChild(b);
      };

      addFuelBtn(`DEPOYU DOLDUR (%100)`, qFull, 'full', 'comic-btn--success');
      if (curFuel <= 75) {
        addFuelBtn(`+%50 DOLUM (→ %${Math.round(q50.targetFuel)})`, q50, 'partial_50', 'comic-btn--yellow');
      }
      addFuelBtn(`+%25 DOLUM (→ %${Math.round(q25.targetFuel)})`, q25, 'partial_25', '');
    } else {
      const fullNote = document.createElement('div');
      fullNote.className = 'boss-banner';
      fullNote.textContent = `✅ ${opts.vehicle.name} deposu zaten %100 dolu (${prof.tankLiters}/${prof.tankLiters} L).`;
      btnCol.appendChild(fullNote);
    }
    body.appendChild(btnCol);

    // Optional Rewarded Ad: +25% Fuel (Max 2/day, clearly disclosed, disabled offline/declined)
    if (curFuel < 99 && opts.profile && opts.onRewardedFuel) {
      body.appendChild(
        this.buildRewardedAdBox({
          profile: opts.profile,
          career: opts.career ?? opts.profile.preferredCareer ?? 'taxi',
          placement: 'fuel_restore_25',
          rewardSummaryTr: 'Aktif aracına ücretsiz +%25 yakıt eklenir.',
          onVerifiedReward: () => {
            opts.onRewardedFuel!();
            dialog.close();
          },
          onProfileUpdated: (p) => opts.onUpdateProfile?.(p),
        })
      );
    }

    if (!opts.isEmpty) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'comic-btn continue-big-btn';
      closeBtn.textContent = 'MESAİYE DÖN';
      closeBtn.addEventListener('click', () => {
        sound.playClick();
        dialog.close();
      });
      footer.appendChild(closeBtn);
    }
    this.show(dialog);
  }

  // ==================== 2b-iii. ANKARA OTO YIKAMA ====================
  openCarWashModal(opts: {
    vehicle: VehicleDef;
    cleanlinessPct: number;
    money: number;
    career?: CareerMode;
    profile?: PlayerProfile;
    wash?: CarWashDef | null;
    onWash: (mode: 'standard' | 'full') => void;
    onRewardedWash?: () => void;
    onUpdateProfile?: (p: PlayerProfile) => void;
  }): void {
    const { dialog, body, footer } = this.washDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const cur = Math.round(opts.cleanlinessPct);
    const wash = opts.wash ?? CAR_WASHES[0];
    const qStd = computeCarWashQuote(opts.vehicle, opts.cleanlinessPct, 'standard', wash);
    const qFull = computeCarWashQuote(opts.vehicle, opts.cleanlinessPct, 'full', wash);

    const card = document.createElement('div');
    card.className = 'boss-card';
    card.innerHTML = `<div style="font-weight:900;font-size:15px;">🚿 ${wash.name}</div>
      <div style="font-size:12px;font-weight:700;color:#334155;">
        Araç: <strong>${opts.vehicle.name}</strong> · Temizlik: <strong style="color:${cur <= 35 ? '#b45309' : '#0284c7'};">%${cur}</strong> · Kasa: <strong>₺${Math.round(opts.money)}</strong>
      </div>
      <p style="margin:4px 0 0;font-size:11.5px;font-weight:600;color:#475569;">
        ${wash.description} Temiz araç yolcu memnuniyetini ve bahşiş şansını olumlu etkiler.
      </p>`;
    body.appendChild(card);

    const btnCol = document.createElement('div');
    btnCol.style.display = 'flex';
    btnCol.style.flexDirection = 'column';
    btnCol.style.gap = '8px';

    if (cur < 98) {
      const fullBtn = document.createElement('button');
      fullBtn.type = 'button';
      const canFull = opts.money >= qFull.cost;
      fullBtn.className = `comic-btn ${canFull ? 'comic-btn--success' : ''}`;
      fullBtn.textContent = `✨ DETAYLI YIKAMA (%100 Pırıl Pırıl) · ₺${qFull.cost}`;
      fullBtn.disabled = !canFull;
      fullBtn.addEventListener('click', () => {
        if (!canFull) return;
        opts.onWash('full');
        dialog.close();
      });
      btnCol.appendChild(fullBtn);

      if (cur < 75) {
        const stdBtn = document.createElement('button');
        stdBtn.type = 'button';
        const canStd = opts.money >= qStd.cost;
        stdBtn.className = `comic-btn ${canStd ? 'comic-btn--yellow' : ''}`;
        stdBtn.textContent = `🚿 KÖPÜKLÜ DIŞ YIKAMA (%${qStd.targetCleanliness}) · ₺${qStd.cost}`;
        stdBtn.disabled = !canStd;
        stdBtn.addEventListener('click', () => {
          if (!canStd) return;
          opts.onWash('standard');
          dialog.close();
        });
        btnCol.appendChild(stdBtn);
      }
    } else {
      const cleanNote = document.createElement('div');
      cleanNote.className = 'boss-banner';
      cleanNote.textContent = `✨ ${opts.vehicle.name} zaten pırıl pırıl (%${cur}).`;
      btnCol.appendChild(cleanNote);
    }
    body.appendChild(btnCol);

    // Optional Rewarded Ad: Free Full Car Wash (Max 1/day, clearly disclosed)
    if (cur < 98 && opts.profile && opts.onRewardedWash) {
      body.appendChild(
        this.buildRewardedAdBox({
          profile: opts.profile,
          career: opts.career ?? opts.profile.preferredCareer ?? 'taxi',
          placement: 'free_car_wash',
          rewardSummaryTr: 'Aktif aracın ücretsiz olarak %100 detaylı yıkanır.',
          onVerifiedReward: () => {
            opts.onRewardedWash!();
            dialog.close();
          },
          onProfileUpdated: (p) => opts.onUpdateProfile?.(p),
        })
      );
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'comic-btn continue-big-btn';
    closeBtn.textContent = 'MESAİYE DÖN';
    closeBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
    });
    footer.appendChild(closeBtn);
    this.show(dialog);
  }

  // ==================== 2c. ARAÇ DURUMU, YAKIT, BAKIM, TEMİZLİK & KAZA GEÇMİŞİ PANELİ ====================
  openVehicleConditionPanel(opts: {
    career: CareerMode;
    vehicle: VehicleDef;
    plateText: string;
    damagePct: number;
    fuelPct?: number;
    maintenancePct?: number;
    cleanlinessPct?: number;
    shiftAccidents: number;
    vehicleAccidents: number;
    lifetimeAccidents: number;
    money: number;
    shopName?: string;
    discountPct?: number;
    nearFuelStation?: { id: string; name: string; pricePerPct: number } | null;
    nearCarWash?: CarWashDef | null;
    onRepair: (mode: 'partial' | 'full' | 'emergency') => void;
    onMaintain?: (mode: 'partial' | 'full') => void;
    onOpenFuel?: () => void;
    onOpenWash?: () => void;
    onNavigateService?: (kind: 'fuel' | 'wash' | 'repair') => void;
    onOpenStore: () => void;
  }): void {
    const { dialog, body, footer } = this.conditionDlg;
    body.replaceChildren();
    footer.replaceChildren();

    const isTag = opts.career === 'tag';
    const dmg = Math.max(0, Math.min(100, Math.round(opts.damagePct)));
    const health = 100 - dmg;
    const fuel = Math.max(0, Math.min(100, Math.round(opts.fuelPct ?? 100)));
    const maint = Math.max(0, Math.min(100, Math.round(opts.maintenancePct ?? 100)));
    const clean = Math.max(0, Math.min(100, Math.round(opts.cleanlinessPct ?? 100)));
    const maintFx = getMaintenancePerformanceImpact(maint);
    const fuelProf = getVehicleFuelProfile(opts.vehicle);
    const discount = opts.discountPct ?? 0;
    const qPartial = computeRepairCost(opts.vehicle, dmg, 'partial', discount);
    const qFull = computeRepairCost(opts.vehicle, dmg, 'full', discount);
    const mPartial = computeMaintenanceServiceQuote(opts.vehicle, opts.maintenancePct ?? 100, 'partial', discount);
    const mFull = computeMaintenanceServiceQuote(opts.vehicle, opts.maintenancePct ?? 100, 'full', discount);
    const barColor = dmg >= 70 ? '#dc2626' : dmg >= 35 ? '#d97706' : '#16a34a';
    const fuelColor = fuel <= 15 ? '#dc2626' : fuel <= 30 ? '#d97706' : '#16a34a';
    const maintColor = maint <= 30 ? '#dc2626' : maint <= 60 ? '#d97706' : '#0284c7';
    const cleanColor = clean <= 35 ? '#b45309' : '#0ea5e9';

    const topCard = document.createElement('div');
    topCard.className = `boss-card ${isTag ? 'is-owned-tag' : 'is-owned-taxi'}`;
    topCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div>
          <div style="font-weight:900;font-size:15px;">🚗 ${opts.vehicle.name}</div>
          <div style="font-size:11.5px;font-weight:800;color:#475569;margin-top:2px;">
            ${isTag ? 'TAG SİVİL' : '06 TAKSİ'} · Plaka: ${opts.plateText} · ${fuelProf.perKmPct.toFixed(1)}%/km
          </div>
        </div>
        <span class="boss-pill" style="background:${barColor};font-size:12px;padding:4px 8px;">
          SAĞLIK %${health}
        </span>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:2px;">
            <span style="color:#15803d;">Sağlamlık / Hasar</span>
            <span style="color:${barColor};">%${health} (Hasar %${dmg})</span>
          </div>
          <div class="cond-bar-track"><div class="cond-bar-fill" style="width:${health}%;background:${barColor};"></div></div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:2px;">
            <span>⛽ Yakıt Deposu (${fuelProf.tankLiters}L)</span>
            <span style="color:${fuelColor};">%${fuel}</span>
          </div>
          <div class="cond-bar-track"><div class="cond-bar-fill" style="width:${fuel}%;background:${fuelColor};"></div></div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:2px;">
            <span>🛠️ Mekanik Bakım (${maintFx.statusLabel})</span>
            <span style="color:${maintColor};">%${maint}${maint < 60 ? ` · İvme -%${Math.round((1 - maintFx.accelMult) * 100)}` : ''}</span>
          </div>
          <div class="cond-bar-track"><div class="cond-bar-fill" style="width:${maint}%;background:${maintColor};"></div></div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:2px;">
            <span>🚿 Temizlik (${clean >= 82 ? 'Pırıl Pırıl' : clean <= 35 ? 'Kirli' : 'Normal'})</span>
            <span style="color:${cleanColor};">%${clean}</span>
          </div>
          <div class="cond-bar-track"><div class="cond-bar-fill" style="width:${clean}%;background:${cleanColor};"></div></div>
        </div>
      </div>
    `;
    body.appendChild(topCard);

    const statsGrid = document.createElement('div');
    statsGrid.className = 'cond-stats-grid';
    statsGrid.innerHTML = `
      <div class="cond-stat-box">
        <div class="cond-stat-val">${opts.shiftAccidents}</div>
        <div class="cond-stat-lbl">BU VARDİYA KAZA</div>
      </div>
      <div class="cond-stat-box">
        <div class="cond-stat-val">${opts.vehicleAccidents}</div>
        <div class="cond-stat-lbl">BU ARAÇ KAZASI</div>
      </div>
      <div class="cond-stat-box">
        <div class="cond-stat-val">${opts.lifetimeAccidents}</div>
        <div class="cond-stat-lbl">KARİYER TOPLAM</div>
      </div>
    `;
    body.appendChild(statsGrid);

    const repairCard = document.createElement('div');
    repairCard.className = 'boss-card';
    repairCard.innerHTML = `
      <div style="font-weight:900;font-size:13.5px;">🔧 Servis, Yakıt, Bakım &amp; Yıkama</div>
      <div style="font-size:11.5px;font-weight:700;color:#334155;">
        Kasa: <strong>₺${Math.round(opts.money).toLocaleString('tr-TR')}</strong>${
          discount > 0 ? ` · <span style="color:#15803d;">${opts.shopName ?? 'Servis'} -%${discount} indirim aktif!</span>` : ' · OSTİM Oto Sanayi’de -%20 indirim!'
        }
      </div>
      <div style="font-size:10.5px;font-weight:700;color:#64748b;">
        Not: Hasar onarımı ile mekanik bakım ayrıdır; kaza geçmişi kalıcı olarak korunur.
      </div>
    `;

    const actionCol = document.createElement('div');
    actionCol.style.display = 'flex';
    actionCol.style.flexDirection = 'column';
    actionCol.style.gap = '7px';
    actionCol.style.marginTop = '4px';

    const quickSvcRow = document.createElement('div');
    quickSvcRow.style.display = 'grid';
    quickSvcRow.style.gridTemplateColumns = '1fr 1fr';
    quickSvcRow.style.gap = '6px';

    const fuelBtn = document.createElement('button');
    fuelBtn.type = 'button';
    fuelBtn.className = 'comic-btn comic-btn--yellow';
    fuelBtn.style.fontSize = '12.5px';
    fuelBtn.style.padding = '7px 6px';
    const fuelEmpty = (opts.fuelPct ?? 100) <= 0.05;
    fuelBtn.textContent = fuelEmpty ? '⛽ ACİL YAKIT' : opts.nearFuelStation ? '⛽ YAKIT AL' : '⛽ EN YAKIN PETROL';
    fuelBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      if ((fuelEmpty || opts.nearFuelStation) && opts.onOpenFuel) opts.onOpenFuel();
      else opts.onNavigateService?.('fuel');
    });

    const washBtn = document.createElement('button');
    washBtn.type = 'button';
    washBtn.className = 'comic-btn';
    washBtn.style.fontSize = '12.5px';
    washBtn.style.padding = '7px 6px';
    washBtn.textContent = opts.nearCarWash ? '🚿 OTO YIKAMA' : '🚿 EN YAKIN YIKAMA';
    washBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      if (opts.nearCarWash && opts.onOpenWash) opts.onOpenWash();
      else opts.onNavigateService?.('wash');
    });
    quickSvcRow.append(fuelBtn, washBtn);
    actionCol.appendChild(quickSvcRow);

    if (dmg > 0 && opts.shopName) {
      const fullBtn = document.createElement('button');
      fullBtn.type = 'button';
      const canFull = opts.money >= qFull.cost;
      fullBtn.className = `comic-btn ${canFull ? 'comic-btn--success' : ''}`;
      fullBtn.textContent = `TAM HASAR ONARIMI (%0 Hasar) · ₺${qFull.cost}`;
      fullBtn.disabled = !canFull;
      fullBtn.addEventListener('click', () => {
        if (!canFull) return;
        opts.onRepair('full');
        dialog.close();
      });
      actionCol.appendChild(fullBtn);

      if (dmg >= 25) {
        const partBtn = document.createElement('button');
        partBtn.type = 'button';
        const canPart = opts.money >= qPartial.cost;
        partBtn.className = `comic-btn ${canPart ? 'comic-btn--yellow' : ''}`;
        partBtn.textContent = `KISMİ HASAR ONARIMI (%${Math.round(qPartial.targetDamage)} Hasar) · ₺${qPartial.cost}`;
        partBtn.disabled = !canPart;
        partBtn.addEventListener('click', () => {
          if (!canPart) return;
          opts.onRepair('partial');
          dialog.close();
        });
        actionCol.appendChild(partBtn);
      }

    }
    if ((opts.damagePct ?? 0) >= 100) {
      const recover = document.createElement('button');
      recover.type = 'button';
      recover.className = 'comic-btn comic-btn--dark';
      recover.textContent = '🚚 ÜCRETSİZ ACİL YOL YARDIMI';
      recover.addEventListener('click', () => {
        opts.onRepair('emergency');
        dialog.close();
      });
      actionCol.appendChild(recover);
    }
    if (!opts.shopName && (dmg > 0 || maint < 98)) {
      const navigate = document.createElement('button');
      navigate.type = 'button';
      navigate.className = 'comic-btn comic-btn--orange';
      navigate.textContent = '🔧 EN YAKIN SERVİSE GİT';
      navigate.addEventListener('click', () => {
        dialog.close();
        opts.onNavigateService?.('repair');
      });
      actionCol.appendChild(navigate);
    }

    if (opts.shopName && opts.onMaintain && maint < 98) {
      const mFullBtn = document.createElement('button');
      mFullBtn.type = 'button';
      const canMFull = opts.money >= mFull.cost;
      mFullBtn.className = `comic-btn ${canMFull ? 'comic-btn--success' : ''}`;
      mFullBtn.textContent = `🛠️ TAM MEKANİK BAKIM (%100) · ₺${mFull.cost}`;
      mFullBtn.disabled = !canMFull;
      mFullBtn.addEventListener('click', () => {
        if (!canMFull) return;
        opts.onMaintain?.('full');
        dialog.close();
      });
      actionCol.appendChild(mFullBtn);

      if (maint < 75) {
        const mPartBtn = document.createElement('button');
        mPartBtn.type = 'button';
        const canMPart = opts.money >= mPartial.cost;
        mPartBtn.className = `comic-btn ${canMPart ? 'comic-btn--yellow' : ''}`;
        mPartBtn.textContent = `🛠️ KISMİ MEKANİK BAKIM (%${Math.round(mPartial.targetMaintenance)}) · ₺${mPartial.cost}`;
        mPartBtn.disabled = !canMPart;
        mPartBtn.addEventListener('click', () => {
          if (!canMPart) return;
          opts.onMaintain?.('partial');
          dialog.close();
        });
        actionCol.appendChild(mPartBtn);
      }
    }

    const storeShortcut = document.createElement('button');
    storeShortcut.type = 'button';
    storeShortcut.className = `comic-btn ${isTag ? 'comic-btn--green' : 'comic-btn--yellow'}`;
    storeShortcut.textContent = 'MAĞAZA (GALERİ · PLAKA · EMLAK · İŞLETME)';
    storeShortcut.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
      opts.onOpenStore();
    });
    actionCol.appendChild(storeShortcut);

    repairCard.appendChild(actionCol);
    body.appendChild(repairCard);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'comic-btn continue-big-btn';
    closeBtn.textContent = 'MESAİYE DÖN';
    closeBtn.addEventListener('click', () => {
      sound.playClick();
      dialog.close();
    });
    footer.appendChild(closeBtn);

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
      <div style="font-size:12.5px;font-weight:700;">Deneyim (XP): ${profile.xp} / ${lvl.nextLevelXp}</div>
      <div class="stat-mini-bar" style="height:12px;"><span style="width:${pct}%;background:#f7c925;"></span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px;font-size:12px;font-weight:800;">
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
              `<span style="padding:2px 6px;border-radius:4px;font-size:10.5px;font-weight:900;border:1.5px solid #141218;background:${
                m.claimed ? '#16a34a' : '#ffffff'
              };color:${m.claimed ? '#ffffff' : '#141218'};">${m.claimed ? '✓ ' : ''}${m.target} Sefer: +₺${m.reward}</span>`
          )
          .join(' ');
        tierBox.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <span style="padding:2px 8px;border-radius:5px;background:${tagMeta.tier.badgeColor};color:#fff;font-size:11.5px;font-weight:900;">${tagMeta.tier.label.toLocaleUpperCase('tr-TR')}${tagMeta.tier.fareBonusPct > 0 ? ` · +%${tagMeta.tier.fareBonusPct}` : ''}</span>
            <span style="padding:2px 7px;border-radius:5px;background:${catMeta.color};color:#fff;font-size:11px;font-weight:900;">ARAÇ: ${catMeta.shortLabel}</span>
            <span style="font-size:12px;font-weight:900;color:#b45309;">★ ${tagMeta.driverRating.toFixed(1)}</span>
          </div>
          <div style="font-size:11px;font-weight:700;color:#334155;margin-top:4px;">${tagMeta.tier.perkSummary} · ${nextLine}</div>
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:6px;">
            <span style="font-size:11px;font-weight:900;color:#14532d;">Günlük (${tagMeta.dailyBonus.completedToday}):</span>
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
                `<span style="padding:2px 7px;border-radius:4px;background:#fef3c7;border:1.5px solid #d97706;font-size:11px;font-weight:900;color:#92400e;">🔥 ${z.label} x${z.multiplier.toFixed(2)} (+₺${z.bonusFare})</span>`
            )
            .join(' ');
          zoneStrip.innerHTML = `
            <div style="font-size:10.5px;font-weight:900;color:#92400e;margin-bottom:4px;">DİNAMİK TALEP BÖLGELERİ (BONUS ÜCRET)</div>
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
      info.style.fontSize = '12px';
      info.style.fontWeight = '800';
      info.textContent = `${demandLabel} · ${offers.length} açık talep (dilediğini seç)`;

      const refBtn = document.createElement('button');
      refBtn.type = 'button';
      refBtn.className = 'comic-btn comic-btn--green';
      refBtn.style.padding = '4px 10px';
      refBtn.style.fontSize = '13px';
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
          <p style="margin:0;font-size:13px;font-weight:600;">TAG talebi değişkenlik gösterir. Talep bölgelerine yaklaş veya YENİLE butonuna bas!</p>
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
            b.style.fontSize = '10px';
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
            b.style.fontSize = '10px';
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
            b.style.fontSize = '10px';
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
            b.style.fontSize = '10px';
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
          nm.style.fontSize = '15px';
          nm.textContent = `${offer.archetype.name} · ★ ${offer.rating.toFixed(1)}`;
          const rl = document.createElement('div');
          rl.style.fontSize = '11.5px';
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
          surgeEl.style.fontSize = '10.5px';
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
              `<div style="font-size:11.5px;font-weight:700;padding:4px 0;border-top:1px dashed rgba(20,18,24,0.16);"><span style="color:#b45309;font-weight:900;">★ ${r.stars.toFixed(1)}</span> · <strong>${r.passengerName}</strong>: "${r.comment}"</div>`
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
      params.career === 'tag'
        ? '₺0 (TAG Muaf)'
        : exp.plateRental > 0
        ? `-₺${exp.plateRental}`
        : '₺0';
    const standText =
      params.career === 'tag'
        ? '₺0 (TAG Muaf)'
        : exp.standFee > 0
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
        <span style="font-size:11.5px;font-weight:800;color:#3b4252;">Toplam ${params.overallRatingCount} puan</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;font-weight:800;">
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
          ? `<p style="margin:7px 0 0;padding-top:6px;border-top:1.5px dashed rgba(20,18,24,0.2);font-size:11.5px;font-weight:700;color:#2b303a;">Son Yorum · ${params.recentReviewNote}</p>`
          : ''
      }
      ${
        params.activeEventTitle
          ? `<p style="margin:5px 0 0;font-size:11.5px;font-weight:800;color:#b45309;">Aktif Etkinlik: ${params.activeEventTitle}</p>`
          : ''
      }
    `;

    const card = document.createElement('div');
    card.className = 'settings-box';
    card.innerHTML = `
      <div class="settings-box-title">${params.career === 'taxi' ? 'SARI TAKSİ VARDİYA BÜTÇESİ' : 'TAG VARDİYA BÜTÇESİ'}</div>
      <div class="ledger-row"><span>Vardiya Brüt Gelir (Bahşiş Dahil)</span><span style="color:#168545;">+₺${params.earned}</span></div>
      <div class="ledger-row"><span>Müşteri Bahşişleri</span><span style="color:#168545;">+₺${params.tips}</span></div>
      <div class="ledger-row"><span>Yakıt Gideri</span><span style="color:#c92a2a;">-₺${exp.fuel}</span></div>
      <div class="ledger-row"><span>Araç Bakım &amp; Hasar</span><span style="color:#c92a2a;">-₺${exp.maintenance}</span></div>
      <div class="ledger-row"><span>Oto Yıkama Gideri</span><span style="color:#c92a2a;">-₺${exp.carWash ?? 0}</span></div>
      <div class="ledger-row"><span>Ev Kirası</span><span style="color:#c92a2a;">-₺${exp.homeRent ?? 0}</span></div>
      <div class="ledger-row"><span>Plaka Kirası (Sadece Taksi)</span><span style="color:${params.career === 'tag' ? '#168545' : '#c92a2a'};">${plateText}</span></div>
      <div class="ledger-row"><span>Durak Aidatı (Sadece Taksi)</span><span style="color:${params.career === 'tag' ? '#168545' : '#c92a2a'};">${standText}</span></div>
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
      endBtn.style.fontSize = '15px';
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
      items.push(makeBtn('ARAÇ DURUMU & TAMİR', '', params.onOpenVehicleCondition));
    }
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

    body.innerHTML = `
      <div class="settings-box">
        <div class="settings-box-title">DOKUNMATİK SÜRÜŞ KONTROLLERİ</div>
        <p style="margin:0;font-size:12.5px;font-weight:600;">
          <strong>Dokunmatik Direksiyon:</strong> Ekranda parmağını basılı tutup istediğin yöne sürükleyerek aracını yumuşakça yönlendir! Küçük dokunuşlarla şeridinde kalabilir, bıraktığında rahatça yavaşlayabilirsin.
        </p>
        <p style="margin:4px 0 0;font-size:12.5px;font-weight:600;">
          <strong>Far &amp; Korna / NİTRO:</strong> Sağ alttaki <strong>far düğmesine</strong> dokunarak selektör ve korna ile öndeki araçlardan yol isteyebilir ya da yakındaki müşteriye selam verebilirsin. <strong>NİTRO</strong> düğmesine basılı tutarak hızlanabilirsin.
        </p>
      </div>
      <div class="settings-box">
        <div class="settings-box-title">ANKARA GPS HARİTASI &amp; SİMGE KEŞFİ</div>
        <p style="margin:0;font-size:12.5px;font-weight:600;">
          Sağ üstteki mini haritaya dokunarak tam ekran <strong>06 Angara Haritasını</strong> açabilir, parmaklarınla veya <strong>+ / −</strong> düğmeleriyle yakınlaştırıp istediğin Ankara semtine veya simgesine çevrimdışı GPS rotası çizebilirsin.
        </p>
        <p style="margin:4px 0 0;font-size:11px;font-weight:700;opacity:0.8;">
          Harita verisi: © OpenStreetMap contributors (ODbL). Oyun tamamen çevrimdışı çalışır.
        </p>
      </div>
      <div class="settings-box">
        <div class="settings-box-title">TAKSİCİ OL &amp; TAG'CI OL</div>
        <p style="margin:0;font-size:12.5px;font-weight:600;">
          <strong>Taksici Ol:</strong> Kaldırımdaki müşterilere yaklaş veya gelen <strong>Durak Telsizi</strong> çağrılarını kabul et, taksimetre aç ve sohbet ederek bol bahşiş topla!
        </p>
        <p style="margin:4px 0 0;font-size:12.5px;font-weight:600;">
          <strong>TAG'cı Ol:</strong> Sağdaki telefon simgesine dokunup gelen çağrıları mesafe ve ücrete göre karşılaştır, dilediğini seçip yeşil alım noktasına sür!
        </p>
      </div>
      <div class="settings-box">
        <div class="settings-box-title">SOHBET VE MİZAHİ REKABET</div>
        <p style="margin:0;font-size:12.5px;font-weight:600;">
          Yolculuk sırasında sol alttaki <strong>KONUŞ</strong> düğmesine dokunarak yolcularla sohbet edebilirsin. Şehirde devriye gezen polis araçlarına ve mizahi Taksi–TAG meydan okumalarına hazırlıklı ol!
        </p>
      </div>
    `;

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
        <p style="margin:0;font-size:12.5px;font-weight:600;">${text}</p>
      </div>`
      )
      .join('') +
      `<p style="margin:6px 0 0;font-size:11px;font-weight:700;opacity:0.8;text-align:center;">Ayrıntılı rehber: ana menüdeki <strong>?</strong> düğmesi veya mola menüsündeki <strong>NASIL OYNANIR?</strong></p>`;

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
    msg.style.fontSize = '13.5px';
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
      onRewardedShiftBonus: (bonusAmount: number) => void;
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
          <div style="font-size:13px;font-weight:800;margin-top:4px;">
            Yolculuk: ${summary.trips} · Bahşiş: +₺${summary.tips} · ${summary.career === 'taxi' ? 'Sarı Taksi' : 'TAG'}
          </div>
          <div style="font-size:14px;font-weight:900;color:#d98200;margin-top:4px;">
            ${this.renderStarBar(summary.overallRating)} Genel Puan: ${summary.overallRating.toFixed(1)}/5.0 · Vardiya: ${shiftRatingStr}
          </div>
          ${
            claimedShiftBonus > 0
              ? `<div style="font-size:12.5px;font-weight:900;color:#15803d;margin-top:4px;">✨ +%20 Ödüllü Vardiya Bonusu Eklendi: +₺${claimedShiftBonus}</div>`
              : ''
          }
          ${
            summary.lostItemsReturned > 0 || summary.specialRides > 0
              ? `<div style="font-size:12px;font-weight:800;color:#5b21b6;margin-top:3px;">Özel Sefer: ${summary.specialRides} · Unutulan Eşya İadesi: ${summary.lostItemsReturned}</div>`
              : ''
          }
          ${
            summary.recentReviewNote
              ? `<p style="margin:6px 0 0;font-size:11.5px;font-weight:700;color:#334155;">${summary.recentReviewNote}</p>`
              : ''
          }
        </div>
        <div class="settings-box">
          <div class="ledger-row"><span>Brüt Gelir (Bahşiş Dahil)</span><span style="color:#168545;">+₺${effectiveEarned}</span></div>
          <div class="ledger-row"><span>Müşteri Bahşişleri</span><span style="color:#168545;">+₺${summary.tips}</span></div>
          <div class="ledger-row"><span>Yakıt</span><span style="color:#c92a2a;">-₺${exp.fuel}</span></div>
          <div class="ledger-row"><span>Bakım / Hasar</span><span style="color:#c92a2a;">-₺${exp.maintenance}</span></div>
          <div class="ledger-row"><span>Oto Yıkama</span><span style="color:#c92a2a;">-₺${exp.carWash ?? 0}</span></div>
          <div class="ledger-row"><span>Ev Kirası</span><span style="color:#c92a2a;">-₺${exp.homeRent ?? 0}</span></div>
          <div class="ledger-row"><span>Plaka Kirası</span><span style="color:#c92a2a;">-₺${exp.plateRental}</span></div>
          <div class="ledger-row"><span>Durak Aidatı</span><span style="color:#c92a2a;">-₺${exp.standFee}</span></div>
          <div class="ledger-row"><span>Cezalar</span><span style="color:#c92a2a;">-₺${exp.fines}</span></div>
          <div class="ledger-row"><span><strong>Toplam Gider</strong></span><span style="color:#c92a2a;"><strong>-₺${totalOut}</strong></span></div>
        </div>
      `;

      // Optional Rewarded Ad: +20% Completed-Shift Bonus (Max 1/day & max 1 per shift!)
      if (monetizationOpts && bonusAmount > 0 && claimedShiftBonus === 0) {
        body.appendChild(
          this.buildRewardedAdBox({
            profile: monetizationOpts.profile,
            career: summary.career,
            placement: 'shift_bonus_20',
            rewardSummaryTr: `Tamamlanan vardiya gelirine ücretsiz +₺${bonusAmount} (+%20) eklenir.`,
            onVerifiedReward: () => {
              claimedShiftBonus = bonusAmount;
              monetizationOpts.onRewardedShiftBonus(bonusAmount);
              renderSummary();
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
      title.style.fontSize = '13px';
      title.textContent = '🛡️ Gizlilik, Yaş & İsteğe Bağlı Ödüllü Reklam Tercihi';

      const statusMap: Record<ConsentStatus, string> = {
        unknown: 'Onay Bekleniyor (Reklam SDK başlatılmadı)',
        accepted_non_personalized: 'Kişiselleştirilmemiş Ödüllü Reklam (Aktif)',
        accepted_personalized: 'Kişiselleştirilmiş Ödüllü Reklam (18+ Aktif)',
        declined: 'Reklamlar Kapalı (SDK başlatılmaz · Tamamen Ücretsiz)',
      };
      const curLine = document.createElement('div');
      curLine.style.fontSize = '11.5px';
      curLine.style.fontWeight = '800';
      curLine.style.color = '#1e293b';
      curLine.textContent = `Durum: ${statusMap[mon.consent.status]}`;

      const info = document.createElement('p');
      info.style.margin = '2px 0';
      info.style.fontSize = '11px';
      info.style.fontWeight = '600';
      info.style.color = '#475569';
      info.textContent =
        'Banner veya zorunlu geçiş reklamı yoktur. Reklam SDK yalnızca onay verirsen başlatılır; 18 yaş altı kullanıcılar için kişiselleştirilmiş reklam asla kullanılmaz.';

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
      npaBtn.style.fontSize = '12px';
      npaBtn.textContent = 'KİŞİSELLEŞTİRİLMEMİŞ REKLAMLARI ONAYLA (ÖNERİLEN)';
      npaBtn.addEventListener('click', () => apply('accepted_non_personalized'));
      btnRow.appendChild(npaBtn);

      if (!isMinorAgeBracket(draftAge)) {
        const paBtn = document.createElement('button');
        paBtn.type = 'button';
        paBtn.className = 'comic-btn';
        paBtn.style.padding = '7px 10px';
        paBtn.style.fontSize = '12px';
        paBtn.textContent = 'KİŞİSELLEŞTİRİLMİŞ REKLAMLARI ONAYLA (18+)';
        paBtn.addEventListener('click', () => apply('accepted_personalized'));
        btnRow.appendChild(paBtn);
      }

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.className = 'comic-btn comic-btn--dark';
      decBtn.style.padding = '7px 10px';
      decBtn.style.fontSize = '12px';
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
    onVerifiedReward: () => void;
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
      head.innerHTML = `<strong style="font-size:13px;">🎬 ${policy.titleTr}</strong>
        <span class="monetization-badge" style="background:${opts.career === 'tag' ? '#15803d' : '#b45309'};">
          Kalan: ${quota.remaining}/${quota.limit}
        </span>`;

      const disc = document.createElement('p');
      disc.style.margin = '2px 0';
      disc.style.fontSize = '11px';
      disc.style.fontWeight = '700';
      disc.style.color = '#334155';
      disc.textContent = `${policy.disclosureTr} ${isProd ? '' : '(Test/Sandbox reklam birimi)'}`;

      box.append(head, disc);

      if (statusMsg) {
        const st = document.createElement('div');
        st.className = 'boss-banner';
        st.style.fontSize = '11.5px';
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
        lim.style.fontSize = '11.5px';
        lim.style.fontWeight = '800';
        lim.style.color = '#64748b';
        lim.textContent = `Günlük hakkın doldu (${quota.used}/${quota.limit}). Yarın tekrar kullanılabilir.`;
        box.appendChild(lim);
        return;
      }

      if (!online) {
        const off = document.createElement('div');
        off.style.fontSize = '11.5px';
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
        cBtn.style.fontSize = '12px';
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
        confNote.style.fontSize = '11.5px';
        confNote.style.fontWeight = '800';
        confNote.style.color = '#0f172a';
        confNote.textContent = `Açık Ödül Bildirimi: ${opts.rewardSummaryTr} Devam etmek istiyor musun?`;

        const row = document.createElement('div');
        row.style.display = 'grid';
        row.style.gridTemplateColumns = '1fr 1fr';
        row.style.gap = '6px';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'comic-btn';
        cancelBtn.style.padding = '7px';
        cancelBtn.style.fontSize = '12px';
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
        goBtn.style.fontSize = '12px';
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
                opts.onVerifiedReward();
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
      openBtn.style.fontSize = '12.5px';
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
        ? 'Çevrimdışı · Firebase Ayarı Bekleniyor'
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
        <div style="font-size:12.5px;font-weight:700;line-height:1.5;color:#1e293b;">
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
        msgBox.innerHTML = `<div style="font-size:12px;font-weight:800;color:${isErr ? '#b91c1c' : '#1e3a8a'};">${feedbackText || st.lastError}</div>`;
        body.appendChild(msgBox);
      }

      // 2. Conflict Resolution Panel (when local & cloud diverged offline!)
      if (activeConflict) {
        const cBox = document.createElement('div');
        cBox.className = 'settings-box';
        cBox.style.background = '#fff7ed';
        cBox.innerHTML = `
          <div class="settings-box-title" style="color:#9a3412;">KAYIT ÇAKIŞMASI ÇÖZÜMÜ</div>
          <div style="font-size:12px;font-weight:700;line-height:1.45;margin-bottom:8px;">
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
          b.style.fontSize = '13.5px';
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
        btn.style.fontSize = '14px';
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
      body.appendChild(authBox);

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
      backupBtn.style.fontSize = '13.5px';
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
      restoreBtn.style.fontSize = '13.5px';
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
      syncBox.appendChild(syncGrid);

      if (st.hasLocalSafetyBackup) {
        const rollbackBtn = document.createElement('button');
        rollbackBtn.type = 'button';
        rollbackBtn.className = 'comic-btn';
        rollbackBtn.style.marginTop = '7px';
        rollbackBtn.style.width = '100%';
        rollbackBtn.style.padding = '8px';
        rollbackBtn.style.fontSize = '13px';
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
          warnP.style.fontSize = '12px';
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
          cancelBtn.style.fontSize = '13px';
          cancelBtn.textContent = 'VAZGEÇ';
          cancelBtn.addEventListener('click', () => {
            confirmAction = null;
            renderView();
          });

          const okBtn = document.createElement('button');
          okBtn.type = 'button';
          okBtn.className = 'comic-btn comic-btn--red';
          okBtn.style.padding = '8px';
          okBtn.style.fontSize = '13px';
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
          signOutBtn.style.fontSize = '13px';
          signOutBtn.textContent = 'ÇIKIŞ YAP';
          signOutBtn.addEventListener('click', () => {
            confirmAction = 'signout';
            renderView();
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'comic-btn comic-btn--red';
          delBtn.style.padding = '8px';
          delBtn.style.fontSize = '13px';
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
