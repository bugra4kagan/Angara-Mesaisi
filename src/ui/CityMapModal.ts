import {
  ANKARA_DISTRICTS,
  ANKARA_LANDMARKS,
  ANKARA_OSM_ATTRIBUTION,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  computeShortestRoute,
  getDistrictAtPosition,
  getNearestRoadSegment,
} from '../data/ankaraMapData';
import {
  ActiveRide,
  ActiveRoadwork,
  CareerMode,
  CustomNavTarget,
  LandmarkDef,
  NavRoutePoint,
  RivalEncounter,
  WaitingPassenger,
} from '../types/game';
import { REPAIR_SHOPS } from '../data/bossProgression';
import { CAR_WASHES, FUEL_STATIONS } from '../data/livingCity';
import { MapPropertyMarker, renderAnkaraVectorMap } from './mapRenderer';
import { sound } from '../systems/audio';
import { formatTurkishEta } from '../systems/gpsNavigation';

export interface CityMapState {
  career: CareerMode;
  playerX: number;
  playerZ: number;
  playerAngle: number;
  waitingPassengers: WaitingPassenger[];
  activeRide: ActiveRide | null;
  activeRoute: NavRoutePoint[];
  routeColor: string;
  customNavTarget: CustomNavTarget | null;
  discoveredLandmarks: string[];
  ownedProperties?: MapPropertyMarker[];
  roadworks?: ActiveRoadwork[];
  rival?: RivalEncounter | null;
}

export interface CityMapCallbacks {
  onSelectDestination: (target: CustomNavTarget | null) => void;
  onClose: () => void;
}

export class CityMapModal {
  private dlg: HTMLDialogElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private statsBadge: HTMLElement;
  private infoTitle: HTMLElement;
  private infoMeta: HTMLElement;
  private routeActionBtn: HTMLButtonElement;
  private clearRouteBtn: HTMLButtonElement;
  private quickChipsWrap: HTMLElement;
  private filterTabLandmarks: HTMLButtonElement;
  private filterTabDistricts: HTMLButtonElement;
  private filterTabServices: HTMLButtonElement;

  private callbacks: CityMapCallbacks;
  private state: CityMapState | null = null;
  private chipMode: 'landmarks' | 'districts' | 'services' = 'landmarks';

  // Camera pan & zoom in world coordinates
  private viewX = 0;
  private viewZ = 0;
  private zoom = 0.28; // pixels per world unit (0.08 full Ankara .. 1.6 street zoom)

  private previewTarget: CustomNavTarget | null = null;
  private previewRoute: NavRoutePoint[] = [];
  private previewDistKm = 0;
  private previewRoadSummary = '';

  // Pointer drag & two-finger pinch-to-zoom state
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartZoom = 0.28;
  private dragging = false;
  private movedDuringDrag = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragViewX = 0;
  private dragViewZ = 0;

  constructor(host: HTMLElement, callbacks: CityMapCallbacks) {
    this.callbacks = callbacks;

    this.dlg = document.createElement('dialog');
    this.dlg.className = 'comic-dialog city-map-dialog';
    this.dlg.setAttribute('aria-label', 'Ankara Tam Şehir Haritası');
    this.dlg.setAttribute('closedby', 'any');

    this.dlg.addEventListener('click', (e) => {
      if (e.target === this.dlg) this.close();
    });
    this.dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.close();
    });

    const header = document.createElement('div');
    header.className = 'dialog-header';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'map-header-title-wrap';
    const titleEl = document.createElement('span');
    titleEl.className = 'dialog-title';
    titleEl.textContent = '06 ANGARA HARİTASI';
    this.statsBadge = document.createElement('span');
    this.statsBadge.className = 'map-discovery-pill';
    this.statsBadge.textContent = `0 / ${ANKARA_LANDMARKS.length} Simge`;
    titleWrap.append(titleEl, this.statsBadge);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dialog-close-btn';
    closeBtn.setAttribute('aria-label', 'Haritayı kapat');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => {
      sound.playClick();
      this.close();
    });
    header.append(titleWrap, closeBtn);

    // Interactive Map Viewport
    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'city-map-canvas-wrap';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'city-map-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    canvasWrap.appendChild(this.canvas);

    // Floating Map Controls (+ / - / Konumum / Tüm Ankara)
    const controls = document.createElement('div');
    controls.className = 'city-map-controls';

    const makeCtrlBtn = (label: string, aria: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'map-ctrl-btn';
      b.textContent = label;
      b.setAttribute('aria-label', aria);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.playClick();
        onClick();
      });
      return b;
    };

    controls.append(
      makeCtrlBtn('+', 'Yakınlaştır', () => {
        this.zoom = Math.min(1.55, this.zoom * 1.42);
        this.draw();
      }),
      makeCtrlBtn('−', 'Uzaklaştır', () => {
        this.zoom = Math.max(0.1, this.zoom / 1.42);
        this.draw();
      }),
      makeCtrlBtn('◎', 'Aracıma odaklan', () => {
        if (!this.state) return;
        this.viewX = this.state.playerX;
        this.viewZ = this.state.playerZ;
        this.zoom = 0.42;
        this.draw();
      }),
      makeCtrlBtn('06', 'Tüm Ankara görünümü', () => {
        this.viewX = (WORLD_MIN_X + WORLD_MAX_X) * 0.5;
        this.viewZ = (WORLD_MIN_Z + WORLD_MAX_Z) * 0.5;
        this.zoom = 0.145;
        this.draw();
      })
    );
    canvasWrap.appendChild(controls);

    // Legend pill (Google Maps Blue Route · Green Pickup · Red Destination · Gold Landmarks)
    const legend = document.createElement('div');
    legend.className = 'city-map-legend';
    legend.innerHTML =
      '<span><i style="background:#1a73e8"></i>Rota</span>' +
      '<span><i style="background:#16a34a"></i>Alım</span>' +
      '<span><i style="background:#ea4335"></i>Hedef</span>' +
      '<span><i style="background:#d97706"></i>Simge</span>' +
      '<span><i style="background:#0f766e"></i>Evim</span>';
    canvasWrap.appendChild(legend);

    // Quick-jump tabs (Core Landmarks | Core Districts)
    const filterRow = document.createElement('div');
    filterRow.className = 'map-filter-row';
    this.filterTabLandmarks = document.createElement('button');
    this.filterTabLandmarks.type = 'button';
    this.filterTabLandmarks.className = 'map-filter-tab is-active';
    this.filterTabLandmarks.textContent = `SİMGELER (${ANKARA_LANDMARKS.length})`;
    this.filterTabLandmarks.addEventListener('click', () => {
      sound.playClick();
      this.chipMode = 'landmarks';
      this.filterTabLandmarks.classList.add('is-active');
      this.filterTabDistricts.classList.remove('is-active');
      this.filterTabServices.classList.remove('is-active');
      this.renderQuickChips();
    });

    this.filterTabDistricts = document.createElement('button');
    this.filterTabDistricts.type = 'button';
    this.filterTabDistricts.className = 'map-filter-tab';
    this.filterTabDistricts.textContent = `SEMTLER (${ANKARA_DISTRICTS.length})`;
    this.filterTabDistricts.addEventListener('click', () => {
      sound.playClick();
      this.chipMode = 'districts';
      this.filterTabDistricts.classList.add('is-active');
      this.filterTabLandmarks.classList.remove('is-active');
      this.filterTabServices.classList.remove('is-active');
      this.renderQuickChips();
    });

    this.filterTabServices = document.createElement('button');
    this.filterTabServices.type = 'button';
    this.filterTabServices.className = 'map-filter-tab';
    this.filterTabServices.textContent = `SERVİSLER (${FUEL_STATIONS.length + CAR_WASHES.length + REPAIR_SHOPS.length})`;
    this.filterTabServices.addEventListener('click', () => {
      sound.playClick();
      this.chipMode = 'services';
      this.filterTabServices.classList.add('is-active');
      this.filterTabLandmarks.classList.remove('is-active');
      this.filterTabDistricts.classList.remove('is-active');
      this.renderQuickChips();
    });
    filterRow.append(this.filterTabLandmarks, this.filterTabDistricts, this.filterTabServices);

    this.quickChipsWrap = document.createElement('div');
    this.quickChipsWrap.className = 'map-quick-chips';

    // Selected Destination & Route Action Bar
    const infoBar = document.createElement('div');
    infoBar.className = 'map-info-bar';

    const infoText = document.createElement('div');
    infoText.className = 'map-info-text';
    this.infoTitle = document.createElement('div');
    this.infoTitle.className = 'map-info-title';
    this.infoTitle.textContent = 'Haritada bir nokta, semt veya simge seç';
    this.infoMeta = document.createElement('div');
    this.infoMeta.className = 'map-info-meta';
    this.infoMeta.textContent = 'Sürükle: gez · +/-: yakınlaştır · Tıkla: çevrimdışı rota çiz';
    infoText.append(this.infoTitle, this.infoMeta);

    const actions = document.createElement('div');
    actions.className = 'map-info-actions';
    this.clearRouteBtn = document.createElement('button');
    this.clearRouteBtn.type = 'button';
    this.clearRouteBtn.className = 'comic-btn map-action-btn';
    this.clearRouteBtn.textContent = 'TEMİZLE';
    this.clearRouteBtn.addEventListener('click', () => {
      sound.playClick();
      this.previewTarget = null;
      this.previewRoute = [];
      this.previewDistKm = 0;
      this.callbacks.onSelectDestination(null);
      this.syncInfoBar();
      this.draw();
    });

    this.routeActionBtn = document.createElement('button');
    this.routeActionBtn.type = 'button';
    this.routeActionBtn.className = 'comic-btn comic-btn--green map-action-btn';
    this.routeActionBtn.textContent = 'ROTA BAŞLAT';
    this.routeActionBtn.disabled = true;
    this.routeActionBtn.addEventListener('click', () => {
      if (!this.previewTarget) return;
      sound.playCash();
      this.callbacks.onSelectDestination(this.previewTarget);
      this.close();
    });
    actions.append(this.clearRouteBtn, this.routeActionBtn);
    infoBar.append(infoText, actions);

    // OpenStreetMap ODbL Attribution Bar
    const osmFooter = document.createElement('div');
    osmFooter.className = 'map-osm-attribution';
    osmFooter.textContent = `Harita Verisi: ${ANKARA_OSM_ATTRIBUTION} · %100 Çevrimdışı A* Rota`;

    this.dlg.append(header, canvasWrap, filterRow, this.quickChipsWrap, infoBar, osmFooter);
    host.appendChild(this.dlg);

    this.bindPointerInteractions();
  }

  private bindPointerInteractions(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.canvas.setPointerCapture(e.pointerId);

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        this.pinchStartZoom = this.zoom;
        this.dragging = false;
        this.movedDuringDrag = true;
        return;
      }

      this.dragging = true;
      this.movedDuringDrag = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragViewX = this.viewX;
      this.dragViewZ = this.viewZ;
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.pinchStartDist > 0 && dist > 10) {
          this.zoom = Math.max(0.062, Math.min(1.55, this.pinchStartZoom * (dist / this.pinchStartDist)));
          this.draw();
        }
        return;
      }

      if (!this.dragging) return;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (Math.hypot(dx, dy) > 5) this.movedDuringDrag = true;
      this.viewX = Math.max(WORLD_MIN_X, Math.min(WORLD_MAX_X, this.dragViewX - dx / this.zoom));
      this.viewZ = Math.max(WORLD_MIN_Z, Math.min(WORLD_MAX_Z, this.dragViewZ - dy / this.zoom));
      this.draw();
    });

    const endPointer = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.pinchStartDist = 0;
      }
      if (!this.dragging) return;
      this.dragging = false;
      if (!this.movedDuringDrag && this.activePointers.size === 0) {
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        this.handleMapTap(sx, sy);
      }
    };
    this.canvas.addEventListener('pointerup', endPointer);
    this.canvas.addEventListener('pointercancel', (e) => {
      this.activePointers.delete(e.pointerId);
      this.dragging = false;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        this.zoom = Math.max(0.062, Math.min(1.55, this.zoom * factor));
        this.draw();
      },
      { passive: false }
    );
  }

  private screenToWorld(sx: number, sy: number): { wx: number; wz: number } {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      wx: this.viewX + (sx - cx) / this.zoom,
      wz: this.viewZ + (sy - cy) / this.zoom,
    };
  }

  private handleMapTap(sx: number, sy: number): void {
    if (!this.state) return;
    const { wx, wz } = this.screenToWorld(sx, sy);
    const tapWorldTolerance = 20 / this.zoom;

    // 1. Check landmarks first
    let bestLm: LandmarkDef | null = null;
    let bestLmDist = tapWorldTolerance;
    for (const lm of ANKARA_LANDMARKS) {
      const d = Math.hypot(lm.x - wx, lm.z - wz);
      if (d < bestLmDist) {
        bestLmDist = d;
        bestLm = lm;
      }
    }
    if (bestLm) {
      sound.playClick();
      this.previewDestination({
        label: bestLm.name,
        x: bestLm.pickupX,
        z: bestLm.pickupZ,
        districtId: bestLm.district,
        landmarkId: bestLm.id,
      });
      return;
    }

    // 1b. Check Fuel Stations, Car Washes & Repair Shops
    const servicePois: Array<{ label: string; x: number; z: number; district: CustomNavTarget['districtId'] }> = [
      ...FUEL_STATIONS.map((f) => ({ label: `⛽ ${f.name}`, x: f.x, z: f.z, district: f.district })),
      ...CAR_WASHES.map((w) => ({ label: `🚿 ${w.name}`, x: w.x, z: w.z, district: w.district })),
      ...REPAIR_SHOPS.map((s) => ({ label: `🔧 ${s.name}`, x: s.x, z: s.z, district: s.district })),
    ];
    for (const sp of servicePois) {
      if (Math.hypot(sp.x - wx, sp.z - wz) < tapWorldTolerance) {
        sound.playClick();
        const seg = getNearestRoadSegment(sp.x, sp.z);
        this.previewDestination({
          label: sp.label,
          x: seg.projX,
          z: seg.projZ,
          districtId: sp.district,
        });
        return;
      }
    }

    // 2. Otherwise snap to nearest real Ankara OSM road!
    sound.playClick();
    const seg = getNearestRoadSegment(wx, wz);
    const dist = getDistrictAtPosition(seg.projX, seg.projZ);
    this.previewDestination({
      label: `${seg.edge.name} (${dist.shortName})`,
      x: seg.projX,
      z: seg.projZ,
      districtId: dist.id,
    });
  }

  private previewDestination(target: CustomNavTarget): void {
    if (!this.state) return;
    this.previewTarget = target;
    const blocked = new Set((this.state.roadworks ?? []).map((r) => r.edgeId));
    const route = computeShortestRoute(this.state.playerX, this.state.playerZ, target.x, target.z, blocked);
    this.previewRoute = route.points;
    this.previewDistKm = route.distanceKm;
    this.previewRoadSummary = route.roadNames.slice(0, 3).join(' → ');
    this.syncInfoBar();
    this.draw();
  }

  private syncInfoBar(): void {
    if (this.previewTarget) {
      const eta = formatTurkishEta(this.previewDistKm * 1000);
      this.infoTitle.textContent = `${this.previewTarget.label} · ${this.previewDistKm.toFixed(1).replace('.', ',')} km (${eta})`;
      this.infoMeta.textContent = this.previewRoadSummary
        ? `Rota: ${this.previewRoadSummary}`
        : 'Çevrimdışı A* yol ağı rotası hazır';
      this.routeActionBtn.disabled = false;
      return;
    }

    if (this.state?.activeRide) {
      const r = this.state.activeRide;
      const lbl =
        r.phase === 'going_to_pickup'
          ? `Yeşil Alım Noktası: ${r.archetype.name}`
          : `Kırmızı Hedef: ${r.archetype.name}`;
      const eta = formatTurkishEta(r.distanceKm * 1000);
      this.infoTitle.textContent = lbl;
      this.infoMeta.textContent = `Aktif mavi rota · ${r.distanceKm.toFixed(1).replace('.', ',')} km (${eta})`;
      this.routeActionBtn.disabled = true;
      return;
    }

    if (this.state?.customNavTarget) {
      this.infoTitle.textContent = `Aktif Hedef: ${this.state.customNavTarget.label}`;
      this.infoMeta.textContent = 'Yeni nokta seçebilir veya mevcut rotayı temizleyebilirsin.';
      this.routeActionBtn.disabled = true;
      return;
    }

    this.infoTitle.textContent = 'Haritada bir semt, simge veya cadde seç';
    this.infoMeta.textContent = 'Gerçek OpenStreetMap Ankara yol ağı · Çevrimdışı A* navigasyon';
    this.routeActionBtn.disabled = true;
  }

  private renderQuickChips(): void {
    this.quickChipsWrap.innerHTML = '';
    const discovered = new Set(this.state?.discoveredLandmarks ?? []);

    if (this.chipMode === 'landmarks') {
      for (const lm of ANKARA_LANDMARKS) {
        const isFound = discovered.has(lm.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `map-quick-chip ${isFound ? 'is-discovered' : ''}`;
        btn.textContent = `${isFound ? '★ ' : '○ '}${lm.name}`;
        btn.addEventListener('click', () => {
          sound.playClick();
          this.viewX = lm.x;
          this.viewZ = lm.z;
          this.zoom = Math.max(this.zoom, 0.36);
          this.previewDestination({
            label: lm.name,
            x: lm.pickupX,
            z: lm.pickupZ,
            districtId: lm.district,
            landmarkId: lm.id,
          });
        });
        this.quickChipsWrap.appendChild(btn);
      }
    } else if (this.chipMode === 'services') {
      const items: Array<{ label: string; x: number; z: number; district: CustomNavTarget['districtId'] }> = [
        ...FUEL_STATIONS.map((f) => ({ label: `⛽ ${f.name}`, x: f.x, z: f.z, district: f.district })),
        ...CAR_WASHES.map((w) => ({ label: `🚿 ${w.name}`, x: w.x, z: w.z, district: w.district })),
        ...REPAIR_SHOPS.map((s) => ({ label: `🔧 ${s.name}`, x: s.x, z: s.z, district: s.district })),
      ];
      for (const item of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'map-quick-chip';
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          sound.playClick();
          this.viewX = item.x;
          this.viewZ = item.z;
          this.zoom = Math.max(this.zoom, 0.34);
          const seg = getNearestRoadSegment(item.x, item.z);
          this.previewDestination({
            label: item.label,
            x: seg.projX,
            z: seg.projZ,
            districtId: item.district,
          });
        });
        this.quickChipsWrap.appendChild(btn);
      }
    } else {
      for (const d of ANKARA_DISTRICTS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'map-quick-chip';
        btn.textContent = d.name;
        btn.addEventListener('click', () => {
          sound.playClick();
          this.viewX = d.centerX;
          this.viewZ = d.centerZ;
          this.zoom = Math.max(this.zoom, 0.25);
          const seg = getNearestRoadSegment(d.centerX, d.centerZ);
          this.previewDestination({
            label: d.name,
            x: seg.projX,
            z: seg.projZ,
            districtId: d.id,
          });
        });
        this.quickChipsWrap.appendChild(btn);
      }
    }
  }

  open(state: CityMapState): void {
    this.state = state;
    this.viewX = state.playerX;
    this.viewZ = state.playerZ;
    this.zoom = 0.34;
    this.previewTarget = null;
    this.previewRoute = [];
    this.dlg.classList.toggle('is-tag', state.career === 'tag');
    this.dlg.classList.toggle('is-taxi', state.career !== 'tag');
    this.statsBadge.textContent = `${state.discoveredLandmarks.length} / ${ANKARA_LANDMARKS.length} Simge`;
    this.renderQuickChips();
    this.syncInfoBar();

    if (!this.dlg.open) this.dlg.showModal();
    requestAnimationFrame(() => {
      this.resizeCanvas();
      this.draw();
    });
  }

  close(): void {
    if (this.dlg.open) this.dlg.close();
    this.callbacks.onClose();
  }

  isOpen(): boolean {
    return this.dlg.open;
  }

  private resizeCanvas(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private draw(): void {
    if (!this.state) return;
    const rect = this.canvas.getBoundingClientRect();
    const W = rect.width || 360;
    const H = rect.height || 420;

    renderAnkaraVectorMap({
      ctx: this.ctx,
      width: W,
      height: H,
      viewX: this.viewX,
      viewZ: this.viewZ,
      zoom: this.zoom,
      mode: 'fullmap',
      career: this.state.career,
      playerX: this.state.playerX,
      playerZ: this.state.playerZ,
      playerAngle: this.state.playerAngle,
      waitingPassengers: this.state.waitingPassengers,
      activeRide: this.state.activeRide,
      activeRoute: this.state.activeRoute,
      previewRoute: this.previewRoute,
      customNavTarget: this.state.customNavTarget,
      previewTarget: this.previewTarget,
      discoveredLandmarks: this.state.discoveredLandmarks,
      ownedProperties: this.state.ownedProperties ?? [],
      roadworks: this.state.roadworks ?? [],
      rival: this.state.rival ?? null,
      elapsedSec: performance.now() * 0.001,
    });
  }
}
