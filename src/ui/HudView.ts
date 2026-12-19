import {
  ANKARA_DISTRICTS,
  getDistrictById,
} from '../data/ankaraMapData';
import {
  ActiveRide,
  ActiveRoadwork,
  CareerMode,
  CustomNavTarget,
  FloatingTextEvent,
  GameHudSnapshot,
  LandmarkDef,
  NavRoutePoint,
  RivalEncounter,
  WaitingPassenger,
  WeatherMood,
} from '../types/game';
import { renderPixelIconHtml } from '../art/pixelIcons';
import { MapPropertyMarker, renderAnkaraVectorMap } from './mapRenderer';
import { sumLedger } from '../systems/storage';
import { sound } from '../systems/audio';

export interface HudCallbacks {
  onOpenMenu: () => void;
  onOpenFinance: () => void;
  onOpenFullMap: () => void;
  onPrimaryTopAction: () => void;
  onHornOrHail: () => void;
  onOpenInRideChat: () => void;
  onOpenColleagueChat: () => void;
  onNitroTrigger: () => void;
  onAcceptRadioCall: () => void;
  onRejectRadioCall: () => void;
  onOpenRepairShop?: () => void;
  onOpenFuelStation?: () => void;
  onOpenCarWash?: () => void;
  onOpenVehicleCondition?: () => void;
  onOpenRest?: () => void;
  onCancelAssist?: () => void;
}

export class HudView {
  readonly root: HTMLElement;
  readonly floatingLayer: HTMLElement;
  readonly weatherOverlay: HTMLElement;
  readonly touchStick: HTMLElement;
  readonly touchKnob: HTMLElement;

  private kasaLbl: HTMLElement;
  private kasaVal: HTMLElement;
  private clockTimeEl: HTMLElement;
  private clockTrafficEl: HTMLElement;
  private clockDistrictEl: HTMLElement;
  private weatherIconWrap: HTMLElement;
  private menuBtn: HTMLButtonElement;

  private tickerBar: HTMLElement;
  private careerChip: HTMLElement;
  private tickerRouteEl: HTMLElement;
  private tickerMeterEl: HTMLElement;
  private econGrossEl: HTMLElement;
  private econExpEl: HTMLElement;
  private econNetEl: HTMLElement;
  private energyBtn: HTMLButtonElement;
  private fuelStatusBtn: HTMLButtonElement;
  private vehicleStatusBtn: HTMLButtonElement;
  private activeServiceMode: 'repair' | 'fuel' | 'wash' | 'rest' | 'assist' = 'repair';

  // Blue GPS banner removed: navigation lives cleanly in the minimap & vehicle roof arrow!

  private districtBanner: HTMLElement;
  private districtBannerTitle: HTMLElement;
  private districtBannerSub: HTMLElement;
  private districtBannerTimer = 0;
  private lastDistrictShown = '';

  private landmarkBanner: HTMLElement;
  private landmarkBannerBadge: HTMLElement;
  private landmarkBannerTitle: HTMLElement;
  private landmarkBannerDesc: HTMLElement;
  private landmarkBannerTimer = 0;

  private lastWeather: WeatherMood | null = null;
  private toastEl: HTMLElement;
  private toastTimer = 0;

  private minimapWrap: HTMLElement;
  private minimapCareerLabel: HTMLElement;
  private minimapCompassEl: HTMLElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private minimapZoomIndex = 2;
  private readonly minimapZoomLevels = [0.19, 0.28, 0.4, 0.56];
  private minimapZoomInBtn: HTMLButtonElement;
  private minimapZoomOutBtn: HTMLButtonElement;
  private smoothMapHeading: number | null = null;
  private smoothMapX: number | null = null;
  private smoothMapZ: number | null = null;
  private lastMinimapFrameMs = 0;
  private lastMinimapParams: {
    playerX: number;
    playerZ: number;
    playerAngle: number;
    career: CareerMode;
    waitingPassengers: WaitingPassenger[];
    activeRide: ActiveRide | null;
    activeRoute: NavRoutePoint[];
    customNavTarget: CustomNavTarget | null;
    discoveredLandmarks: string[];
    ownedProperties: MapPropertyMarker[];
    roadworks?: ActiveRoadwork[];
    rival: RivalEncounter | null;
    elapsedSec: number;
  } | null = null;

  private primaryActionBtn: HTMLButtonElement;
  private primaryActionIcon: HTMLSpanElement;
  private primaryActionBadge: HTMLElement;
  private lastRenderedCareer: 'taxi' | 'tag' | null = null;
  private hornFlashBtn: HTMLButtonElement;
  private hornFlashCdFill: HTMLElement;
  private konusBtn: HTMLButtonElement;
  private colleagueBtn: HTMLButtonElement;
  private colleagueName: HTMLSpanElement;
  private repairBtn: HTMLButtonElement;
  private nitroBtn: HTMLButtonElement;
  private nitroLabelEl: HTMLElement;
  private nitroBarFill: HTMLElement;
  private lastNitroTapMs = 0;
  private speedHint: HTMLElement;

  private rivalCard: HTMLElement;
  private rivalTitleEl: HTMLElement;
  private rivalTimerEl: HTMLElement;
  private rivalFillEl: HTMLElement;
  private rivalSubEl: HTMLElement;

  // Incoming Taxi Stand Radio Dispatch Card
  private radioCard: HTMLElement;
  private radioTitleEl: HTMLElement;
  private radioRouteEl: HTMLElement;
  private radioMetaEl: HTMLElement;
  private radioFareEl: HTMLElement;
  private lastRadioCallId = '';

  private activeFloats: Array<{ event: FloatingTextEvent; el: HTMLElement }> = [];

  constructor(callbacks: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-layer is-hidden';

    // Original Two-Tier Ankara Dashboard Header
    const headerStack = document.createElement('header');
    headerStack.className = 'hud-header-stack';

    // Tier 1: Deep Anatolian Navy Instrument Bar
    const topBar = document.createElement('div');
    topBar.className = 'hud-top-bar';

    const kasaBtn = document.createElement('button');
    kasaBtn.type = 'button';
    kasaBtn.className = 'hud-kasa-plate';
    kasaBtn.setAttribute('aria-label', 'Gelir ve gider raporunu aç');
    const plate06 = document.createElement('span');
    plate06.className = 'hud-kasa-06';
    plate06.textContent = '06';
    const kasaStat = document.createElement('div');
    kasaStat.className = 'hud-stat';
    this.kasaLbl = document.createElement('span');
    this.kasaLbl.className = 'hud-stat-label';
    this.kasaLbl.textContent = '★ 4.5 · RAPOR';
    this.kasaVal = document.createElement('span');
    this.kasaVal.className = 'hud-stat-val';
    this.kasaVal.textContent = '₺150';
    kasaStat.append(this.kasaLbl, this.kasaVal);
    kasaBtn.append(plate06, kasaStat);
    kasaBtn.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenFinance();
    });

    // Center Digital Ankara Clock + Weather + Semt
    const clockPill = document.createElement('div');
    clockPill.className = 'hud-clock-pill';
    this.weatherIconWrap = document.createElement('span');
    this.weatherIconWrap.style.display = 'inline-flex';
    this.clockTimeEl = document.createElement('span');
    this.clockTimeEl.className = 'hud-clock-time';
    this.clockTimeEl.textContent = '05:00';
    const clockMeta = document.createElement('div');
    clockMeta.className = 'hud-clock-meta';
    this.clockDistrictEl = document.createElement('span');
    this.clockDistrictEl.textContent = 'Kızılay';
    this.clockTrafficEl = document.createElement('span');
    this.clockTrafficEl.textContent = 'gece';
    clockMeta.append(this.clockDistrictEl, this.clockTrafficEl);
    clockPill.append(this.weatherIconWrap, this.clockTimeEl, clockMeta);

    this.menuBtn = document.createElement('button');
    this.menuBtn.type = 'button';
    this.menuBtn.className = 'hud-menu-btn is-taxi';
    this.menuBtn.setAttribute('aria-label', 'Oyun menüsünü aç');
    this.menuBtn.innerHTML = renderPixelIconHtml('menu', 22);
    this.menuBtn.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenMenu();
    });

    topBar.append(kasaBtn, clockPill, this.menuBtn);

    // Tier 2: Active Route / Taksimetre Ticker Bar
    this.tickerBar = document.createElement('div');
    this.tickerBar.className = 'hud-ticker-bar';
    const tickerLeft = document.createElement('div');
    tickerLeft.className = 'hud-ticker-left';
    this.careerChip = document.createElement('span');
    this.careerChip.className = 'hud-career-chip';
    this.careerChip.textContent = '06 TAKSİ';
    this.tickerRouteEl = document.createElement('span');
    this.tickerRouteEl.className = 'hud-ticker-route';
    this.tickerRouteEl.textContent = 'YOLCU ARANIYOR';
    tickerLeft.append(this.careerChip, this.tickerRouteEl);

    this.tickerMeterEl = document.createElement('span');
    this.tickerMeterEl.className = 'hud-ticker-meter';
    this.tickerMeterEl.textContent = 'BOŞ';

    this.tickerBar.append(tickerLeft, this.tickerMeterEl);

    // Tier 3: Live Daily Economy Micro-Strip (Brüt Gelir | İşletme Gideri | Net Kâr)
    const econStrip = document.createElement('div');
    econStrip.className = 'hud-economy-strip';
    this.econGrossEl = document.createElement('span');
    this.econGrossEl.className = 'hud-econ-gross';
    this.econGrossEl.textContent = 'Brüt: +₺0';
    this.econExpEl = document.createElement('span');
    this.econExpEl.className = 'hud-econ-exp';
    this.econExpEl.textContent = 'Gider: -₺0';
    this.econNetEl = document.createElement('span');
    this.econNetEl.className = 'hud-econ-net';
    this.econNetEl.textContent = 'Net: ₺0';

    // Permanently visible compact Fuel % indicator pill (1-tap opens Fuel/Condition!)
    this.fuelStatusBtn = document.createElement('button');
    this.fuelStatusBtn.type = 'button';
    this.fuelStatusBtn.className = 'hud-fuel-pill is-taxi';
    this.fuelStatusBtn.setAttribute('aria-label', 'Yakıt ve araç durumunu aç');
    this.fuelStatusBtn.textContent = '⛽%100';
    this.fuelStatusBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.fuelStatusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      if (this.activeServiceMode === 'fuel' && callbacks.onOpenFuelStation) {
        callbacks.onOpenFuelStation();
      } else {
        callbacks.onOpenVehicleCondition?.();
      }
    });

    // Always-visible compact Vehicle Health & Damage % pill (1-tap opens Araç Durumu panel!)
    this.vehicleStatusBtn = document.createElement('button');
    this.vehicleStatusBtn.type = 'button';
    this.vehicleStatusBtn.className = 'hud-health-pill is-taxi';
    this.vehicleStatusBtn.setAttribute('aria-label', 'Araç sağlığı, bakım ve hasar durumunu aç');
    this.vehicleStatusBtn.textContent = '💚%100';
    this.vehicleStatusBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.vehicleStatusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      callbacks.onOpenVehicleCondition?.();
    });

    const pillsWrap = document.createElement('div');
    pillsWrap.className = 'hud-status-pills';
    this.energyBtn = document.createElement('button');
    this.energyBtn.type = 'button';
    this.energyBtn.className = 'hud-fuel-pill hud-energy-pill';
    this.energyBtn.setAttribute('aria-label', 'Sürücü enerjisi ve dinlenme');
    this.energyBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.energyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      callbacks.onOpenRest?.();
    });
    pillsWrap.append(this.fuelStatusBtn, this.vehicleStatusBtn, this.energyBtn);

    econStrip.append(this.econNetEl, pillsWrap);

    headerStack.append(topBar, this.tickerBar, econStrip);
    this.root.appendChild(headerStack);

    // Main Overlay Body
    const body = document.createElement('div');
    body.className = 'hud-body';

    // Ankara Municipal Blue District Entry Sign Banner
    this.districtBanner = document.createElement('div');
    this.districtBanner.className = 'district-sign-banner';
    this.districtBannerTitle = document.createElement('div');
    this.districtBannerTitle.className = 'district-sign-title';
    this.districtBannerSub = document.createElement('div');
    this.districtBannerSub.className = 'district-sign-sub';
    this.districtBanner.append(this.districtBannerTitle, this.districtBannerSub);

    // Subtle Landmark Discovery Notification Pill
    this.landmarkBanner = document.createElement('div');
    this.landmarkBanner.className = 'landmark-discovery-banner';
    this.landmarkBannerBadge = document.createElement('div');
    this.landmarkBannerBadge.className = 'landmark-discovery-badge';
    this.landmarkBannerTitle = document.createElement('div');
    this.landmarkBannerTitle.className = 'landmark-discovery-title';
    this.landmarkBannerDesc = document.createElement('div');
    this.landmarkBannerDesc.className = 'landmark-discovery-desc';
    this.landmarkBanner.append(this.landmarkBannerBadge, this.landmarkBannerTitle, this.landmarkBannerDesc);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'hud-toast';
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');

    // Rival Encounter Tension Card
    this.rivalCard = document.createElement('div');
    this.rivalCard.className = 'rival-tension-card';
    const rHead = document.createElement('div');
    rHead.className = 'rival-tension-head';
    this.rivalTitleEl = document.createElement('span');
    this.rivalTitleEl.textContent = 'RAKİP TAKSİ GERİLİMİ';
    this.rivalTimerEl = document.createElement('span');
    this.rivalTimerEl.textContent = '28sn';
    rHead.append(this.rivalTitleEl, this.rivalTimerEl);
    const rTrack = document.createElement('div');
    rTrack.className = 'rival-tension-track';
    this.rivalFillEl = document.createElement('div');
    this.rivalFillEl.className = 'rival-tension-fill';
    rTrack.appendChild(this.rivalFillEl);
    this.rivalSubEl = document.createElement('div');
    this.rivalSubEl.className = 'rival-tension-sub';
    this.rivalCard.append(rHead, rTrack, this.rivalSubEl);

    // Right Column: Modern Google Maps-Inspired Offline Ankara GPS Minimap + Action Keys
    const rightCol = document.createElement('div');
    rightCol.className = 'hud-right-col';

    this.minimapWrap = document.createElement('div');
    this.minimapWrap.className = 'minimap-wrap is-taxi';
    this.minimapWrap.setAttribute('role', 'region');
    this.minimapWrap.setAttribute('aria-label', 'Ankara GPS Navigasyon Mini Haritası');

    const mapHead = document.createElement('button');
    mapHead.type = 'button';
    mapHead.className = 'minimap-header';
    mapHead.setAttribute('aria-label', 'Tam ekran Ankara haritasını aç');
    this.minimapCareerLabel = document.createElement('span');
    this.minimapCareerLabel.className = 'minimap-header-title';
    this.minimapCareerLabel.textContent = '06 TAKSİ · GPS';
    const expandIcon = document.createElement('span');
    expandIcon.className = 'minimap-header-expand';
    expandIcon.setAttribute('aria-hidden', 'true');
    expandIcon.textContent = '⤢';
    mapHead.append(this.minimapCareerLabel, expandIcon);
    mapHead.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenFullMap();
    });

    const mapViewport = document.createElement('div');
    mapViewport.className = 'minimap-viewport';

    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.className = 'minimap-canvas';
    // The card is enlarged on tablets, so the map is drawn with more pixels there to stay sharp
    const mapDpr = Math.min(window.innerWidth, window.innerHeight) >= 600 ? 3 : 2;
    this.minimapCanvas.width = 110 * mapDpr;
    this.minimapCanvas.height = 112 * mapDpr;
    this.minimapCanvas.setAttribute('role', 'button');
    this.minimapCanvas.setAttribute('tabindex', '0');
    this.minimapCanvas.setAttribute('aria-label', 'Tam ekran Ankara haritasını aç');
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.minimapCtx.imageSmoothingEnabled = true;

    this.minimapCanvas.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenFullMap();
    });
    this.minimapCanvas.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sound.playClick();
        callbacks.onOpenFullMap();
      }
    });

    this.minimapCompassEl = document.createElement('span');
    this.minimapCompassEl.className = 'minimap-compass-pill';
    this.minimapCompassEl.setAttribute('aria-hidden', 'true');
    this.minimapCompassEl.textContent = 'K';

    const osmAttr = document.createElement('span');
    osmAttr.className = 'minimap-osm-badge';
    osmAttr.setAttribute('aria-hidden', 'true');
    osmAttr.textContent = '© OSM';

    const zoomGroup = document.createElement('div');
    zoomGroup.className = 'minimap-zoom-stack';

    this.minimapZoomInBtn = document.createElement('button');
    this.minimapZoomInBtn.type = 'button';
    this.minimapZoomInBtn.className = 'minimap-zoom-btn';
    this.minimapZoomInBtn.textContent = '+';
    this.minimapZoomInBtn.setAttribute('aria-label', 'Mini haritayı yakınlaştır');
    this.minimapZoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      this.adjustMinimapZoom(1);
    });

    this.minimapZoomOutBtn = document.createElement('button');
    this.minimapZoomOutBtn.type = 'button';
    this.minimapZoomOutBtn.className = 'minimap-zoom-btn';
    this.minimapZoomOutBtn.textContent = '−';
    this.minimapZoomOutBtn.setAttribute('aria-label', 'Mini haritayı uzaklaştır');
    this.minimapZoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      this.adjustMinimapZoom(-1);
    });

    zoomGroup.append(this.minimapZoomInBtn, this.minimapZoomOutBtn);
    mapViewport.append(this.minimapCanvas, this.minimapCompassEl, osmAttr, zoomGroup);
    this.minimapWrap.append(mapHead, mapViewport);
    this.syncMinimapZoomButtons();

    this.primaryActionBtn = document.createElement('button');
    this.primaryActionBtn.type = 'button';
    this.primaryActionBtn.className = 'hud-action-key';
    this.primaryActionBtn.setAttribute('aria-label', 'Durak telsizi veya TAG çağrı telefonu');
    this.primaryActionIcon = document.createElement('span');
    this.primaryActionIcon.style.display = 'inline-flex';
    this.primaryActionIcon.style.pointerEvents = 'none';
    this.primaryActionBadge = document.createElement('span');
    this.primaryActionBadge.className = 'hud-badge-dot is-hidden';
    this.primaryActionBadge.style.pointerEvents = 'none';
    this.primaryActionBtn.append(this.primaryActionIcon, this.primaryActionBadge);
    const isolateHudTouch = (el: HTMLElement) => {
      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      el.addEventListener(
        'touchstart',
        (e) => {
          e.stopPropagation();
        },
        { passive: true }
      );
    };

    isolateHudTouch(this.minimapWrap);
    isolateHudTouch(this.primaryActionBtn);
    this.primaryActionBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onPrimaryTopAction();
    });

    rightCol.append(this.minimapWrap, this.primaryActionBtn);

    // Bottom Left: KONUŞ dock button
    const bottomLeft = document.createElement('div');
    bottomLeft.className = 'hud-bottom-left';
    this.konusBtn = document.createElement('button');
    this.konusBtn.type = 'button';
    this.konusBtn.className = 'konus-btn is-hidden';
    this.konusBtn.setAttribute('aria-label', 'Yolcu ile sohbet et');
    this.konusBtn.innerHTML = `${renderPixelIconHtml('chat', 22)}<span>KONUŞ</span>`;
    isolateHudTouch(this.konusBtn);
    this.konusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      callbacks.onOpenInRideChat();
    });
    this.colleagueBtn = document.createElement('button');
    this.colleagueBtn.type = 'button';
    this.colleagueBtn.className = 'konus-btn is-hidden';
    this.colleagueBtn.innerHTML = renderPixelIconHtml('chat', 22);
    this.colleagueName = document.createElement('span');
    this.colleagueBtn.append(this.colleagueName);
    isolateHudTouch(this.colleagueBtn);
    this.colleagueBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onOpenColleagueChat();
    });
    this.repairBtn = document.createElement('button');
    this.repairBtn.type = 'button';
    this.repairBtn.className = 'konus-btn is-hidden';
    this.repairBtn.style.background = '#ea580c';
    this.repairBtn.style.color = '#ffffff';
    this.repairBtn.textContent = '🔧 SERVİS';
    isolateHudTouch(this.repairBtn);
    this.repairBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      if (this.activeServiceMode === 'fuel' && callbacks.onOpenFuelStation) {
        callbacks.onOpenFuelStation();
      } else if (this.activeServiceMode === 'wash' && callbacks.onOpenCarWash) {
        callbacks.onOpenCarWash();
      } else if (this.activeServiceMode === 'rest') {
        callbacks.onOpenRest?.();
      } else if (this.activeServiceMode === 'assist') {
        callbacks.onCancelAssist?.();
      } else {
        callbacks.onOpenRepairShop?.();
      }
    });
    bottomLeft.append(this.colleagueBtn, this.konusBtn, this.repairBtn);

    // Incoming Taxi Stand Radio Dispatch Card
    this.radioCard = document.createElement('div');
    this.radioCard.className = 'radio-dispatch-card';
    isolateHudTouch(this.radioCard);
    const radHead = document.createElement('div');
    radHead.className = 'radio-dispatch-head';
    this.radioTitleEl = document.createElement('span');
    this.radioTitleEl.textContent = 'DURAK TELSİZİ ÇAĞRISI';
    this.radioFareEl = document.createElement('span');
    this.radioFareEl.className = 'radio-dispatch-fare';
    this.radioFareEl.textContent = '₺120';
    radHead.append(this.radioTitleEl, this.radioFareEl);

    this.radioRouteEl = document.createElement('div');
    this.radioRouteEl.className = 'radio-dispatch-route';
    this.radioMetaEl = document.createElement('div');
    this.radioMetaEl.className = 'radio-dispatch-meta';

    const radActions = document.createElement('div');
    radActions.className = 'radio-dispatch-actions';
    const rejRadBtn = document.createElement('button');
    rejRadBtn.type = 'button';
    rejRadBtn.className = 'radio-btn radio-btn--reject';
    rejRadBtn.textContent = 'REDDET';
    rejRadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRejectRadioCall();
    });
    const accRadBtn = document.createElement('button');
    accRadBtn.type = 'button';
    accRadBtn.className = 'radio-btn radio-btn--accept';
    accRadBtn.textContent = 'KABUL ET';
    accRadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onAcceptRadioCall();
    });
    radActions.append(rejRadBtn, accRadBtn);
    this.radioCard.append(radHead, this.radioRouteEl, this.radioMetaEl, radActions);

    // Bottom Right: Icon-Only Headlight Flash + Horn Button & NİTRO Key
    const bottomRight = document.createElement('div');
    bottomRight.className = 'hud-bottom-right';

    this.hornFlashBtn = document.createElement('button');
    this.hornFlashBtn.type = 'button';
    this.hornFlashBtn.className = 'horn-flash-btn is-taxi';
    this.hornFlashBtn.setAttribute('aria-label', 'Selektör yap ve korna çal');
    this.hornFlashBtn.innerHTML = `
      ${renderPixelIconHtml('headlight_flash', 32)}
      <div class="horn-flash-cd-track"><div class="horn-flash-cd-fill"></div></div>
    `;
    this.hornFlashCdFill = this.hornFlashBtn.querySelector('.horn-flash-cd-fill') as HTMLElement;
    isolateHudTouch(this.hornFlashBtn);
    this.hornFlashBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onHornOrHail();
    });

    this.nitroBtn = document.createElement('button');
    this.nitroBtn.type = 'button';
    this.nitroBtn.className = 'nitro-btn is-taxi';
    this.nitroBtn.setAttribute('aria-label', 'Nitro hızlandırma (tek dokunuş 4 saniye)');
    this.nitroBtn.innerHTML = `
      <svg class="nitro-bolt-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M13.6 2L4.8 13.4h6.1L9.8 22l9.4-12.2h-6.2L13.6 2z" fill="currentColor" stroke="#0b0f19" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>
      <span class="nitro-label">NİTRO</span>
      <div class="nitro-bar-track"><div class="nitro-bar-fill"></div></div>
    `;
    this.nitroLabelEl = this.nitroBtn.querySelector('.nitro-label') as HTMLElement;
    this.nitroBarFill = this.nitroBtn.querySelector('.nitro-bar-fill') as HTMLElement;

    const triggerNitroTap = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - this.lastNitroTapMs < 180) return;
      this.lastNitroTapMs = now;
      callbacks.onNitroTrigger();
    };
    this.nitroBtn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      triggerNitroTap(e);
    });
    this.nitroBtn.addEventListener(
      'touchstart',
      (e) => {
        e.stopPropagation();
      },
      { passive: true }
    );
    this.nitroBtn.addEventListener('click', (e) => {
      // Prevent synthetic click after pointerdown while preserving keyboard accessibility (Enter/Space on focused button)
      e.stopPropagation();
      if (e.detail === 0) triggerNitroTap(e);
    });
    bottomRight.append(this.hornFlashBtn, this.nitroBtn);

    this.speedHint = document.createElement('div');
    this.speedHint.className = 'speed-hint-pill';
    this.speedHint.textContent = '0 km/s · Sürükle ve sür';

    body.append(
      this.districtBanner,
      this.landmarkBanner,
      this.toastEl,
      this.rivalCard,
      this.radioCard,
      rightCol,
      bottomLeft,
      bottomRight,
      this.speedHint
    );
    this.root.appendChild(body);

    this.floatingLayer = document.createElement('div');
    this.floatingLayer.className = 'floating-texts-layer';

    this.weatherOverlay = document.createElement('div');
    this.weatherOverlay.className = 'weather-rain-overlay';

    this.touchStick = document.createElement('div');
    this.touchStick.className = 'touch-stick is-taxi';
    this.touchKnob = document.createElement('div');
    this.touchKnob.className = 'touch-stick-knob';
    this.touchStick.appendChild(this.touchKnob);
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle('is-hidden', !visible);
    if (!visible) {
      this.weatherOverlay.classList.remove('is-raining', 'is-ayaz', 'is-fog', 'is-snow-light', 'is-snow-heavy');
      this.lastDistrictShown = '';
      this.smoothMapHeading = null;
      this.smoothMapX = null;
      this.smoothMapZ = null;
      this.lastMinimapFrameMs = 0;
    }
  }

  showToast(message: string, tone: 'dark' | 'gold' | 'green' | 'red' = 'dark'): void {
    window.clearTimeout(this.toastTimer);
    this.toastEl.textContent = message;
    this.toastEl.className = `hud-toast is-visible tone-${tone}`;
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 4500);
  }

  private showDistrictSign(districtName: string): void {
    const def = ANKARA_DISTRICTS.find((d) => d.name === districtName);
    if (!def) return;
    window.clearTimeout(this.districtBannerTimer);
    this.districtBannerTitle.textContent = `06 · ${def.name.toLocaleUpperCase('tr-TR')}`;
    this.districtBannerSub.textContent = def.landmarkName;
    this.districtBanner.classList.add('is-visible');
    this.districtBannerTimer = window.setTimeout(() => {
      this.districtBanner.classList.remove('is-visible');
    }, 2800);
  }

  spawnFloatingText(item: FloatingTextEvent): void {
    const el = document.createElement('div');
    el.className = 'floating-world-label';
    el.textContent = item.text;
    el.style.color = item.color;
    this.floatingLayer.appendChild(el);
    this.activeFloats.push({ event: item, el });
  }

  hasFloatingTexts(): boolean {
    return this.activeFloats.length > 0;
  }

  updateFloatingTexts(
    projectFn: (wx: number, wy: number, wz: number) => { x: number; y: number; visible: boolean }
  ): void {
    const now = performance.now();
    for (let i = this.activeFloats.length - 1; i >= 0; i--) {
      const f = this.activeFloats[i];
      const progress = (now - f.event.createdAt) / f.event.duration;
      if (progress >= 1) {
        f.el.remove();
        this.activeFloats.splice(i, 1);
        continue;
      }
      const p = projectFn(f.event.worldX, 3.2 + progress * 4.5, f.event.worldZ);
      if (!p.visible) {
        f.el.style.opacity = '0';
      } else {
        f.el.style.left = `${p.x}px`;
        f.el.style.top = `${p.y - progress * 34}px`;
        f.el.style.opacity = `${Math.max(0, 1 - Math.pow(progress, 2))}`;
      }
    }
  }

  updateTouchStick(active: boolean, originX: number, originY: number, dx: number, dy: number): void {
    this.touchStick.classList.toggle('is-active', active);
    if (!active) return;
    this.touchStick.style.left = `${originX}px`;
    this.touchStick.style.top = `${originY}px`;
    this.touchKnob.style.transform = `translate(calc(-50% + ${dx * 36}px), calc(-50% + ${dy * 36}px))`;
  }

  showLandmarkDiscovery(_landmark: LandmarkDef, _isNew: boolean): void {
    // Landmark discovery popups removed to keep driving view unobstructed
    this.landmarkBanner.classList.remove('is-visible');
  }

  update(snap: GameHudSnapshot): void {
    const sign = snap.money < 0 ? '-' : '';
    this.kasaLbl.textContent = `★ ${(snap.driverRating ?? 4.5).toFixed(1)} · RAPOR`;
    this.kasaVal.textContent = `${sign}₺${Math.abs(snap.money)}`;
    this.kasaVal.classList.toggle('is-negative', snap.money < 0);

    const totalExp = sumLedger(snap.sessionExpenses);
    const netProfit = snap.sessionEarned - totalExp;
    this.econGrossEl.textContent = `Brüt: +₺${snap.sessionEarned}`;
    this.econExpEl.textContent = `Gider: -₺${totalExp}`;
    this.econNetEl.textContent = `Net: ${netProfit >= 0 ? '+' : '-'}₺${Math.abs(netProfit)}`;

    const totalMin = Math.floor(snap.timeMinutes) % 1440;
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(Math.floor((totalMin % 60) / 5) * 5).padStart(2, '0');
    this.clockTimeEl.textContent = `${hh}:${mm}`;
    this.clockDistrictEl.textContent = snap.currentDistrictName;
    this.clockTrafficEl.textContent = snap.trafficLabel;

    // Show Ankara Blue Street Sign banner whenever entering a new semt!
    if (snap.currentDistrictName !== this.lastDistrictShown) {
      this.lastDistrictShown = snap.currentDistrictName;
      this.showDistrictSign(snap.currentDistrictName);
    }

    // Top-right menu button & Tier 2 Route Ticker match active career color (Yellow for Taxi, Green for TAG!)
    this.menuBtn.classList.toggle('is-taxi', snap.career === 'taxi');
    this.menuBtn.classList.toggle('is-tag', snap.career === 'tag');
    this.tickerBar.classList.toggle('is-tag', snap.career === 'tag');
    this.careerChip.textContent =
      snap.career === 'taxi'
        ? '06 TAKSİ'
        : snap.tagTierLabel
        ? `TAG · ${snap.tagTierLabel.split(' ')[0].toLocaleUpperCase('tr-TR')}`
        : 'TAG';
    this.careerChip.classList.toggle('is-tag', snap.career === 'tag');

    const distTag =
      snap.activeRouteDistanceKm > 0
        ? ` · ${snap.activeRouteDistanceKm.toFixed(1).replace('.', ',')} km`
        : '';

    if (snap.activeRide) {
      const isLost = snap.activeRide.missionKind === 'lost_item' && Boolean(snap.activeRide.lostItem);
      const storyStar = snap.activeRide.storyId ? '★ ' : '';
      if (snap.activeRide.phase === 'going_to_pickup') {
        const pName = getDistrictById(snap.activeRide.pickupDistrict).shortName;
        this.tickerRouteEl.textContent = `${storyStar}AL (2m DUR): ${snap.activeRide.archetype.name} (${pName})${distTag}`;
        this.tickerMeterEl.textContent = `₺${snap.activeRide.fixedFare}`;
      } else if (isLost) {
        const dName = getDistrictById(snap.activeRide.dropoffDistrict).shortName;
        this.tickerRouteEl.textContent = `📦 EMANET İADE ▸ ${snap.activeRide.archetype.name} (${dName})${distTag}`;
        this.tickerMeterEl.textContent = `ÖDÜL ₺${snap.activeRide.fixedFare}`;
      } else {
        const dName = getDistrictById(snap.activeRide.dropoffDistrict).shortName;
        let etaTag = '';
        if (typeof snap.activeRide.estimatedArrivalSec === 'number') {
          const rem = Math.round(snap.activeRide.estimatedArrivalSec - (snap.activeRide.elapsedRideSec ?? 0));
          const absRem = Math.abs(rem);
          const mm = Math.floor(absRem / 60);
          const ss = String(absRem % 60).padStart(2, '0');
          etaTag = rem >= 0 ? ` · ${mm}:${ss}` : ` · +${mm}:${ss} GEÇ`;
        }
        this.tickerRouteEl.textContent = `${storyStar}${snap.activeRide.archetype.name} ▸ ${dName}${distTag}`;
        const agreedFare =
          snap.activeRide.negotiation?.status === 'agreed' ? snap.activeRide.negotiation.agreedFare : undefined;
        const fareStr = agreedFare
          ? `₺${agreedFare}`
          : snap.career === 'taxi'
          ? `₺${Math.round(snap.activeRide.meterFare)}`
          : `₺${snap.activeRide.fixedFare}`;
        this.tickerMeterEl.textContent = `${fareStr}${etaTag}`;
      }
    } else if (snap.customNavTarget) {
      this.tickerRouteEl.textContent = `GPS ▸ ${snap.customNavTarget.label}${distTag}`;
      this.tickerMeterEl.textContent = `${snap.activeRouteDistanceKm.toFixed(1).replace('.', ',')}km`;
    } else if (snap.activeEvent) {
      const boostPct = Math.round((snap.activeEvent.fareBoost - 1) * 100);
      this.tickerRouteEl.textContent = snap.activeEvent.shortLabel ?? snap.activeEvent.title;
      this.tickerMeterEl.textContent = boostPct > 0 ? `+%${boostPct}` : 'ETKİNLİK';
    } else if (snap.career === 'tag' && snap.activeDemandZones && snap.activeDemandZones.length > 0) {
      const topZone = snap.activeDemandZones[0];
      this.tickerRouteEl.textContent = `🔥 Talep: ${topZone.label} (+₺${topZone.bonusFare})`;
      this.tickerMeterEl.textContent = `x${topZone.multiplier.toFixed(2)}`;
    } else {
      const roadShort = snap.currentRoadName.replace(/\s*\(.*?\)\s*/g, '');
      this.tickerRouteEl.textContent = roadShort;
      this.tickerMeterEl.textContent = `${snap.discoveredLandmarksCount}/${snap.totalLandmarksCount}`;
    }

    // Navigation stays cleanly in minimap + roof arrow (no large blue GPS instruction banner!)

    if (this.lastWeather !== snap.weather) {
      this.lastWeather = snap.weather;
      const iconId =
        snap.weather === 'rain'
          ? 'weather_rain'
          : snap.weather === 'snow_heavy'
          ? 'weather_snow_heavy'
          : snap.weather === 'snow_light'
          ? 'weather_snow_light'
          : snap.weather === 'fog'
          ? 'weather_fog'
          : snap.weather === 'cloudy'
          ? 'weather_cloudy'
          : snap.weather === 'ayaz'
          ? 'weather_ayaz'
          : 'weather_clear';
      this.weatherIconWrap.innerHTML = renderPixelIconHtml(iconId, 18);
      this.weatherOverlay.classList.toggle('is-raining', snap.weather === 'rain');
      this.weatherOverlay.classList.toggle('is-ayaz', snap.weather === 'ayaz');
      this.weatherOverlay.classList.toggle('is-fog', snap.weather === 'fog');
      this.weatherOverlay.classList.toggle('is-snow-light', snap.weather === 'snow_light');
      this.weatherOverlay.classList.toggle('is-snow-heavy', snap.weather === 'snow_heavy');
    }

    if (this.lastRenderedCareer !== snap.career) {
      this.lastRenderedCareer = snap.career;
      this.primaryActionIcon.innerHTML = renderPixelIconHtml(snap.career === 'taxi' ? 'dispatch' : 'phone', 26);
    }
    this.primaryActionBtn.classList.toggle('is-tag-phone', snap.career === 'tag');
    this.primaryActionBtn.classList.toggle('is-highlight', snap.career === 'tag' && snap.pendingTagOffersCount > 0);
    if (snap.career === 'tag' && snap.pendingTagOffersCount > 0) {
      this.primaryActionBadge.textContent = String(snap.pendingTagOffersCount);
      this.primaryActionBadge.classList.remove('is-hidden');
    } else {
      this.primaryActionBadge.classList.add('is-hidden');
    }

    this.hornFlashBtn.classList.toggle('is-taxi', snap.career === 'taxi');
    this.hornFlashBtn.classList.toggle('is-tag', snap.career === 'tag');
    this.hornFlashBtn.classList.toggle('is-highlight', Boolean(snap.nearbyPassenger));
    this.hornFlashBtn.classList.toggle('is-flashing', snap.headlightFlashing);
    this.hornFlashBtn.classList.toggle('is-cooling', snap.hornFlashCooldownRatio > 0.02);
    const readyPct = Math.max(0, Math.min(100, Math.round((1 - snap.hornFlashCooldownRatio) * 100)));
    this.hornFlashCdFill.style.width = `${readyPct}%`;

    const isCarrying = Boolean(snap.activeRide && snap.activeRide.phase === 'carrying');
    const colleague = snap.nearbyFamiliarDriver;
    this.konusBtn.classList.toggle('is-hidden', !isCarrying);
    this.colleagueBtn.classList.toggle('is-hidden', !colleague);
    if (colleague && this.colleagueBtn.dataset.driver !== colleague.id) {
      this.colleagueBtn.dataset.driver = colleague.id;
      this.colleagueName.textContent = `KONUŞ · ${colleague.name}`;
      this.colleagueBtn.setAttribute('aria-label', `${colleague.name} ile konuş`);
    }

    const nitroPct = Math.max(0, Math.min(100, Math.round(snap.nitroCharge)));
    const nitroUnavailable = !snap.nitroActive && snap.nitroCharge < 99.5;
    this.nitroBtn.classList.toggle('is-taxi', snap.career === 'taxi');
    this.nitroBtn.classList.toggle('is-tag', snap.career === 'tag');
    this.nitroBtn.classList.toggle('is-active', snap.nitroActive);
    this.nitroBtn.classList.toggle('is-unavailable', nitroUnavailable);
    this.nitroBtn.setAttribute('aria-disabled', nitroUnavailable ? 'true' : 'false');
    this.nitroBarFill.style.width = `${nitroPct}%`;
    if (snap.nitroActive) {
      const remBoost = Math.max(1, Math.ceil((snap.nitroCharge / 100) * 4));
      this.nitroLabelEl.textContent = `NİTRO ${remBoost}s`;
    } else if (nitroUnavailable) {
      const remCd = Math.max(1, Math.ceil(((100 - snap.nitroCharge) / 100) * 25));
      this.nitroLabelEl.textContent = `${remCd}s`;
    } else {
      this.nitroLabelEl.textContent = 'NİTRO';
    }

    // Match on-screen touch steering joystick color to active career (Yellow = Taxi, Green = TAG!)
    this.touchStick.classList.toggle('is-taxi', snap.career === 'taxi');
    this.touchStick.classList.toggle('is-tag', snap.career === 'tag');

    // Incoming Taxi Stand Radio Dispatch Card
    if (snap.incomingRadioCall && snap.career === 'taxi' && !snap.activeRide) {
      const rc = snap.incomingRadioCall;
      this.radioCard.classList.add('is-visible');
      if (this.lastRadioCallId !== rc.id) {
        this.lastRadioCallId = rc.id;
        const pName = getDistrictById(rc.pickupDistrict).name;
        const dName = getDistrictById(rc.dropoffDistrict).name;
        this.radioTitleEl.textContent = rc.managerName
          ? `TELSİZ · ${rc.managerName.toLocaleUpperCase('tr-TR')}`
          : `TELSİZ · ${rc.standName.toLocaleUpperCase('tr-TR')}`;
        this.radioFareEl.textContent = `~₺${rc.estimatedFare}`;
        this.radioRouteEl.textContent = rc.missionLabel
          ? `${rc.missionLabel}: ${pName} → ${dName}`
          : `${pName} → ${dName}`;
        this.radioMetaEl.textContent = rc.radioQuip
          ? `"${rc.radioQuip}" · ${rc.archetype.name} (${rc.tripDistanceKm.toFixed(1).replace('.', ',')} km)`
          : `Alım: ${rc.pickupDistanceKm.toFixed(1).replace('.', ',')} km · Yol: ${rc.tripDistanceKm.toFixed(1).replace('.', ',')} km · ${rc.archetype.name}`;
      }
    } else {
      this.radioCard.classList.remove('is-visible');
      this.lastRadioCallId = '';
    }

    if (snap.rival && snap.rival.active) {
      this.rivalCard.classList.add('is-visible');
      const isTagChase = snap.rival.kind === 'taxi_catch_tag';
      this.rivalCard.classList.toggle('is-tag-chase', isTagChase);
      const prog = isTagChase
        ? Math.min(100, Math.round(snap.rival.captureProgress ?? 0))
        : Math.min(100, Math.round(snap.rival.tension));
      this.rivalTitleEl.textContent = isTagChase ? `TAG · ${snap.rival.distanceMeters ?? 0}m` : `RAKİP · ${Math.max(0, Math.ceil(snap.rival.timeRemaining))}sn`;
      this.rivalTimerEl.textContent = `%${prog}`;
      this.rivalFillEl.style.width = `${prog}%`;
      this.rivalSubEl.textContent = '';
    } else {
      this.rivalCard.classList.remove('is-visible', 'is-tag-chase');
    }

    const dmg = Math.round(snap.vehicleDamage ?? 0);
    const health = Math.max(0, Math.min(100, Math.round(snap.vehicleHealth ?? 100 - dmg)));
    const fuel = Math.max(0, Math.min(100, Math.round(snap.vehicleFuel ?? 100)));
    const maint = Math.max(0, Math.min(100, Math.round(snap.vehicleMaintenance ?? 100)));
    const clean = Math.max(0, Math.min(100, Math.round(snap.vehicleCleanliness ?? 100)));
    const isTagCareer = snap.career === 'tag';

    this.fuelStatusBtn.classList.toggle('is-tag', isTagCareer);
    this.fuelStatusBtn.classList.toggle('is-taxi', !isTagCareer);
    this.fuelStatusBtn.classList.toggle('is-warn', fuel <= 20 && fuel > 10);
    this.fuelStatusBtn.classList.toggle('is-crit', fuel <= 10);
    this.fuelStatusBtn.textContent = `⛽%${fuel}`;

    this.vehicleStatusBtn.classList.toggle('is-tag', isTagCareer);
    this.vehicleStatusBtn.classList.toggle('is-taxi', !isTagCareer);
    this.vehicleStatusBtn.classList.toggle('is-warn', (dmg >= 35 && dmg < 70) || maint <= 35);
    this.vehicleStatusBtn.classList.toggle('is-crit', dmg >= 70);
    const healthIcon = dmg >= 70 ? '🔧' : dmg >= 35 || maint <= 35 ? '⚠️' : '💚';
    this.vehicleStatusBtn.textContent = `${healthIcon}%${health}`;

    // Contextual 1-tap service action chip (shows prominent action when vehicle stops inside marked station zone!)
    const isStoppedAtService = snap.speedKmh === 0;
    const energy = Math.round(snap.energy ?? 100);
    this.energyBtn.classList.toggle('is-warn', energy < 25 && energy >= 10);
    this.energyBtn.classList.toggle('is-crit', energy < 10);
    this.energyBtn.textContent = `⚡%${energy}`;
    this.repairBtn.style.removeProperty('background-image');
    if (snap.driveInService) {
      const progress = Math.floor(snap.driveInService.progress * 100);
      this.repairBtn.classList.remove('is-hidden');
      this.repairBtn.disabled = true;
      this.repairBtn.textContent = `${snap.driveInService.label} %${progress}`;
      this.repairBtn.style.background = '#17334b';
      this.repairBtn.style.backgroundImage = `linear-gradient(90deg, #147952 ${progress}%, transparent ${progress}%)`;
      this.repairBtn.style.borderColor = '#bfe8dd';
    } else if (snap.roadsideAssist) {
      this.activeServiceMode = 'assist';
      this.repairBtn.classList.remove('is-hidden');
      this.repairBtn.disabled = snap.roadsideAssist.phase === 'working';
      this.repairBtn.style.background = '#b45309';
      this.repairBtn.style.borderColor = '#ffe08a';
      this.repairBtn.textContent = snap.roadsideAssist.phase === 'working'
        ? '🚚 ÇALIŞIYOR…' : `🚚 ${Math.ceil(snap.roadsideAssist.etaSec)} SN · İPTAL`;
    } else if (snap.nearFuelStation) {
      this.activeServiceMode = 'fuel';
      this.repairBtn.classList.remove('is-hidden');
      this.repairBtn.style.background = isStoppedAtService ? '#dc2626' : '#7f1d1d';
      this.repairBtn.style.borderColor = '#facc15';
      this.repairBtn.disabled = !isStoppedAtService;
      this.repairBtn.textContent = isStoppedAtService
        ? '⛽ YAKIT AL'
        : '⛽ YAKIT ALMAK İÇİN DUR';
    } else if (snap.nearCarWash) {
      this.activeServiceMode = 'wash';
      this.repairBtn.classList.remove('is-hidden');
      this.repairBtn.style.background = isStoppedAtService ? '#0284c7' : '#0c4a6e';
      this.repairBtn.style.borderColor = '#bae6fd';
      this.repairBtn.disabled = !isStoppedAtService;
      this.repairBtn.textContent = isStoppedAtService
        ? '🚿 YIKA'
        : '🚿 YIKAMA İÇİN DUR';
    } else if (snap.nearRepairShop || dmg >= 70) {
      this.activeServiceMode = 'repair';
      this.repairBtn.classList.remove('is-hidden');
      this.repairBtn.style.borderColor = '#141218';
      const canOpenRepair = !snap.nearRepairShop || isStoppedAtService || dmg >= 70;
      this.repairBtn.style.background = canOpenRepair ? '#ea580c' : '#7c2d12';
      this.repairBtn.disabled = !canOpenRepair;
      this.repairBtn.textContent = snap.nearRepairShop
        ? isStoppedAtService
          ? '🔧 SERVİS'
          : '🔧 SERVİS İÇİN DUR'
        : `🔧 HASAR %${dmg}`;
    } else if (snap.nearHome && !snap.activeRide) {
      this.activeServiceMode = 'rest';
      this.repairBtn.classList.remove('is-hidden');
      this.repairBtn.disabled = false;
      this.repairBtn.style.background = '#15803d';
      this.repairBtn.style.borderColor = '#bbf7d0';
      this.repairBtn.textContent = '🏠 EVDE DİNLEN';
    } else {
      this.activeServiceMode = 'repair';
      this.repairBtn.disabled = false;
      this.repairBtn.style.borderColor = '#141218';
      this.repairBtn.classList.add('is-hidden');
    }

    const roadShort = snap.currentRoadName.replace(/\s*\(.*?\)\s*/g, '');
    this.speedHint.textContent =
      snap.nearbyPassenger || snap.activeRide?.phase === 'going_to_pickup'
        ? `${snap.speedKmh} km/s · Kaldırıma 2m yanaş ve dur`
        : `${snap.speedKmh} km/s · ${roadShort}`;
  }

  private adjustMinimapZoom(delta: number): void {
    const next = Math.max(0, Math.min(this.minimapZoomLevels.length - 1, this.minimapZoomIndex + delta));
    if (next === this.minimapZoomIndex) return;
    this.minimapZoomIndex = next;
    this.syncMinimapZoomButtons();
    if (this.lastMinimapParams) {
      this.renderMinimap(this.lastMinimapParams);
    }
  }

  private syncMinimapZoomButtons(): void {
    this.minimapZoomInBtn.disabled = this.minimapZoomIndex >= this.minimapZoomLevels.length - 1;
    this.minimapZoomOutBtn.disabled = this.minimapZoomIndex <= 0;
  }

  renderMinimap(params: {
    playerX: number;
    playerZ: number;
    playerAngle: number;
    career: CareerMode;
    waitingPassengers: WaitingPassenger[];
    activeRide: ActiveRide | null;
    activeRoute: NavRoutePoint[];
    customNavTarget?: CustomNavTarget | null;
    discoveredLandmarks: string[];
    ownedProperties?: MapPropertyMarker[];
    roadworks?: ActiveRoadwork[];
    rival: RivalEncounter | null;
    elapsedSec?: number;
  }): void {
    const normalized = {
      ...params,
      customNavTarget: params.customNavTarget ?? null,
      ownedProperties: params.ownedProperties ?? [],
      roadworks: params.roadworks ?? [],
      elapsedSec: params.elapsedSec ?? 0,
    };
    this.lastMinimapParams = normalized;

    const isTag = params.career === 'tag';
    this.minimapWrap.classList.toggle('is-tag', isTag);
    this.minimapWrap.classList.toggle('is-taxi', !isTag);
    this.minimapCareerLabel.textContent = isTag ? 'TAG · GPS' : '06 TAKSİ · GPS';

    // Smooth delta-time position & heading interpolation decoupled from base-map tile rebuilds!
    const nowMs = performance.now();
    const frameDt = this.lastMinimapFrameMs > 0 ? Math.max(0.001, Math.min(0.08, (nowMs - this.lastMinimapFrameMs) / 1000)) : 0.016;
    this.lastMinimapFrameMs = nowMs;

    if (
      this.smoothMapX === null ||
      this.smoothMapZ === null ||
      Math.hypot(params.playerX - this.smoothMapX, params.playerZ - this.smoothMapZ) > 90
    ) {
      this.smoothMapX = params.playerX;
      this.smoothMapZ = params.playerZ;
    } else {
      const posLerp = 1 - Math.exp(-14.0 * frameDt);
      this.smoothMapX += (params.playerX - this.smoothMapX) * posLerp;
      this.smoothMapZ += (params.playerZ - this.smoothMapZ) * posLerp;
    }

    if (this.smoothMapHeading === null) {
      this.smoothMapHeading = params.playerAngle;
    } else {
      let diff = params.playerAngle - this.smoothMapHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.002) {
        this.smoothMapHeading += diff * (1 - Math.exp(-9.5 * frameDt));
      }
    }

    const mapRot = this.smoothMapHeading - Math.PI;
    this.minimapCompassEl.style.transform = `rotate(${mapRot.toFixed(3)}rad)`;

    const ctx = this.minimapCtx;
    const dpr = this.minimapCanvas.width / 110;
    const logicalW = this.minimapCanvas.width / dpr;
    const logicalH = this.minimapCanvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderAnkaraVectorMap({
      ctx,
      width: logicalW,
      height: logicalH,
      viewX: this.smoothMapX,
      viewZ: this.smoothMapZ,
      zoom: this.minimapZoomLevels[this.minimapZoomIndex] ?? 0.4,
      mode: 'minimap',
      headingUp: true,
      mapHeading: this.smoothMapHeading,
      career: params.career,
      playerX: this.smoothMapX,
      playerZ: this.smoothMapZ,
      playerAngle: this.smoothMapHeading,
      waitingPassengers: params.waitingPassengers,
      activeRide: params.activeRide,
      activeRoute: params.activeRoute,
      customNavTarget: normalized.customNavTarget,
      discoveredLandmarks: params.discoveredLandmarks,
      ownedProperties: normalized.ownedProperties,
      roadworks: normalized.roadworks,
      rival: params.rival,
      elapsedSec: normalized.elapsedSec,
    });
  }
}
