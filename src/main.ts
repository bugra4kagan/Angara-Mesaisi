// Unified 100% offline Turkish bold italic comic typography (Barlow Condensed 600–900 Italic + DynaPuff brand logo, 15/15 Turkish glyphs + ₺!)
import '@fontsource/dynapuff/700.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/barlow-condensed/600-italic.css';
import '@fontsource/barlow-condensed/700-italic.css';
import '@fontsource/barlow-condensed/800-italic.css';
import '@fontsource/barlow-condensed/900-italic.css';
import './styles/main.css';
import { CareerMode, Difficulty, GameHudSnapshot, SessionMode, TagRideOffer } from './types/game';
import { loadProfile, saveProfile, switchCareerProfile } from './systems/storage';
import { cloudAccount } from './systems/cloudAccount';
import { getVehicleById } from './data/vehicles';
import {
  getEffectiveVehiclePlate,
  getPropertyById,
  getVehicleAccidents,
  getVehicleDamage,
  hydrateBossState,
} from './data/bossProgression';
import {
  CAR_WASHES,
  getVehicleCleanliness,
  getVehicleFuel,
  getVehicleMaintenance,
} from './data/livingCity';
import type { MapPropertyMarker } from './ui/mapRenderer';
import { sound } from './systems/audio';
import { exitNativeApp, initNativeBridge, isNativeApp } from './systems/nativeBridge';
import { GameSimulation } from './engine/GameSimulation';
import { MainMenu } from './ui/MainMenu';
import { getDriverHomes, getEnergy } from './systems/dailyLife';
import { getDriverPortrait } from './art/portraits';
import { preloadPortraits } from './art/portraitCache';
import { HudView } from './ui/HudView';
import { DialogueModal } from './ui/DialogueModal';
import { ModalManager } from './ui/Modals';
import { CityMapModal } from './ui/CityMapModal';
import { renderPixelIconHtml } from './art/pixelIcons';
import { createPreferencesAdapter, nativeSaveVault } from './systems/nativeSaveVault';

// Resolves after the browser has painted (with a fallback for hidden tabs where rAF is paused)
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    requestAnimationFrame(() => window.setTimeout(finish, 0));
    window.setTimeout(finish, 120);
  });
}

function settleWithin(task: Promise<unknown> | undefined, ms: number): Promise<void> {
  return Promise.race([Promise.resolve(task).then(() => undefined, () => undefined), new Promise<void>((r) => window.setTimeout(r, ms))]);
}

async function bootstrap(): Promise<void> {
  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  // Portrait-first 9:16 mobile stage shell
  const shell = document.createElement('main');
  shell.className = 'game-shell';
  appRoot.appendChild(shell);

  // Branded Angara Mesaisi Comic Loading Screen, driven by real initialization steps
  const loadingScreen = document.createElement('div');
  loadingScreen.className = 'loading-screen';
  loadingScreen.innerHTML = `
    <div>${renderPixelIconHtml('taxi_car', 56)}</div>
    <div class="loading-logo">ANGARA<br/>MESAİSİ</div>
    <div class="loading-bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="loading-bar-fill" id="load-fill" style="width:4%"></div></div>
    <div class="loading-caption" id="load-caption" aria-live="polite">Angara sokakları hazırlanıyor, gardaşım...</div>
  `;
  shell.appendChild(loadingScreen);
  const loadFill = loadingScreen.querySelector('#load-fill') as HTMLElement | null;
  const loadTrack = loadingScreen.querySelector('.loading-bar-track') as HTMLElement | null;
  const loadCaption = loadingScreen.querySelector('#load-caption') as HTMLElement | null;
  const setBootProgress = async (percent: number, caption: string): Promise<void> => {
    if (loadFill) loadFill.style.width = `${percent}%`;
    loadTrack?.setAttribute('aria-valuenow', String(percent));
    if (loadCaption) loadCaption.textContent = caption;
    await nextPaint();
  };

  await setBootProgress(10, 'Yazı tipleri yükleniyor...');
  await settleWithin(document.fonts?.ready, 2500);

  await setBootProgress(22, 'Kayıtların kontrol ediliyor...');
  // Native-only Preferences vault: restores a lost/corrupted local save before it is read
  await nativeSaveVault.init(await createPreferencesAdapter());

  await setBootProgress(34, 'Sürücü profili yükleniyor...');
  let profile = loadProfile();
  // Lazy non-blocking offline-first cloud account initialization (no-op if offline or unconfigured)
  void cloudAccount.init();
  sound.configure({
    sfxEnabled: profile.voice.sfxEnabled,
    sfxVolume: profile.voice.sfxVolume,
    musicEnabled: profile.voice.musicEnabled ?? true,
    musicVolume: profile.voice.musicVolume ?? 0.45,
    engineVolume: profile.voice.engineVolume ?? 0.5,
    ambienceVolume: profile.voice.ambienceVolume ?? 0.45,
  });
  sound.setMusicMode('menu');

  const canvasHost = document.createElement('div');
  canvasHost.className = 'canvas-host';
  shell.appendChild(canvasHost);

  let inGame = false;
  let pendingUpdateReload = false;

  // Unlock & recover iOS WKWebView / Safari / Android Web Audio reliably across gesture & interruption boundaries
  let audioUnlockedOnce = false;
  const ensureAudioReady = () => {
    if (!audioUnlockedOnce) {
      audioUnlockedOnce = true;
      sound.unlock();
    } else {
      sound.resume();
    }
  };
  window.addEventListener('pointerdown', ensureAudioReady, { passive: true });
  window.addEventListener('touchstart', ensureAudioReady, { passive: true });

  // Register offline cache & auto-update Service Worker ONLY on web/PWA builds (disabled in native Android/iOS!)
  if (import.meta.env.PROD && !isNativeApp() && 'serviceWorker' in navigator) {
    const baseUrl = import.meta.env.BASE_URL || './';
    const swUrl = `${baseUrl}sw.js`;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadingForUpdate = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloadingForUpdate) return;
      if (!inGame) {
        reloadingForUpdate = true;
        window.location.reload();
      } else {
        pendingUpdateReload = true;
      }
    });

    const registerOfflineCache = () => {
      navigator.serviceWorker
        .register(swUrl, { scope: baseUrl, updateViaCache: 'none' })
        .then((reg) => {
          void reg.update();
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              void reg.update();
            }
          });
        })
        .catch(() => {
          // Non-fatal in private browsing or restricted WebViews
        });
    };
    // The loading screen is asynchronous, so the page has often finished loading by now
    if (document.readyState === 'complete') registerOfflineCache();
    else window.addEventListener('load', registerOfflineCache);
  }
  let lastSessionConfig: { career: CareerMode; sessionMode: SessionMode; difficulty: Difficulty } = {
    career: profile.preferredCareer ?? 'taxi',
    sessionMode: 'career',
    difficulty: 'medium',
  };
  let latestTagOffers: TagRideOffer[] = [];
  let latestHudSnap: GameHudSnapshot | null = null;

  const dialogueModal = new DialogueModal();

  const cityMapModal = new CityMapModal(shell, {
    onSelectDestination: (target) => {
      sim.setCustomNavTarget(target);
    },
    onClose: () => {
      if (inGame) sim.setPaused(false);
    },
  });

  let ownedMapMarkers: MapPropertyMarker[] = [];
  let mapOwnedIds: string[] = [];
  let mapHomeId: string | null = null;
  let mapRentalId: string | null = null;
  const getOwnedPropertiesForMap = (): MapPropertyMarker[] => {
    const career = lastSessionConfig.career;
    const boss = profile.boss ?? profile.careers?.[career]?.boss;
    if (!boss) return ownedMapMarkers.length ? [] : ownedMapMarkers;
    const { ownedPropertyIds, homePropertyId, rentedPropertyId } = boss;
    if (homePropertyId === mapHomeId && rentedPropertyId === mapRentalId &&
        ownedPropertyIds.length === mapOwnedIds.length && ownedPropertyIds.every((id, i) => id === mapOwnedIds[i])) {
      return ownedMapMarkers;
    }
    mapHomeId = homePropertyId;
    mapRentalId = rentedPropertyId;
    mapOwnedIds = [...ownedPropertyIds];
    const out: MapPropertyMarker[] = [];
    for (const id of boss.ownedPropertyIds) {
      const p = getPropertyById(id);
      if (p) out.push({ id: p.id, name: p.name, x: p.x, z: p.z, isHome: boss.homePropertyId === p.id, isRented: false });
    }
    if (boss.rentedPropertyId && !boss.ownedPropertyIds.includes(boss.rentedPropertyId)) {
      const rp = getPropertyById(boss.rentedPropertyId);
      if (rp) out.push({ id: rp.id, name: rp.name, x: rp.x, z: rp.z, isHome: boss.homePropertyId === rp.id, isRented: true });
    }
    ownedMapMarkers = out;
    return ownedMapMarkers;
  };

  const openFullMap = () => {
    if (!inGame || dialogueModal.isOpen()) return;
    sim.setPaused(true);
    cityMapModal.open({
      career: lastSessionConfig.career,
      playerX: sim.playerX,
      playerZ: sim.playerZ,
      playerAngle: sim.playerAngle,
      waitingPassengers: sim.waitingPassengers,
      activeRide: sim.activeRide,
      activeRoute: sim.getActiveRoute(),
      routeColor: sim.getCurrentRouteColor(),
      customNavTarget: sim.customNavTarget,
      discoveredLandmarks: profile.discoveredLandmarks,
      ownedProperties: getOwnedPropertiesForMap(),
      roadworks: sim.getActiveRoadworks(),
      rival: sim.rival,
    });
  };

  const modals = new ModalManager((openCount) => {
    if (inGame && !cityMapModal.isOpen()) {
      sim.setPaused(openCount > 0);
    }
  });

  const openFinanceModal = () => {
    modals.openFinanceReport(sim.getShiftSummaryReport(), () => {
      sim.endShiftNow();
    });
  };

  const openTagPhoneModal = () => {
    const activeTagVeh = getVehicleById(profile.activeTagVehicle);
    modals.openTagPhone(
      latestTagOffers,
      latestHudSnap?.tagDemandLabel ?? 'Normal Talep',
      (id) => sim.acceptTagOffer(id),
      (id) => sim.rejectTagOffer(id),
      () => {
        sim.refreshTagOffers();
        setTimeout(() => openTagPhoneModal(), 40);
      },
      {
        tier: sim.getActiveTagDriverTier(),
        activeCategory: activeTagVeh.tagCategory ?? 'economy',
        demandZones: sim.getActiveDemandZones(),
        dailyBonus: sim.getTagDailyBonusState(),
        recentReviews: sim.getRecentReviews(),
        driverRating: sim.getActiveCareerRating().rating,
      }
    );
  };

  let lastPortraitScan = 0;
  const openStoreModal = (initialTab?: 'property') => {
    modals.openStore(
      profile,
      (updated) => {
        profile = updated;
        sim.updateProfile(updated);
        mainMenu.updateProfile(updated);
        if (inGame) sim.pushHudSnapshot();
      },
      { initialTab, onNavigateHome: inGame ? (id) => sim.navigateHome(id) : undefined }
    );
  };

  const openFuelStationModal = (isEmpty = false) => {
    if (!inGame) return;
    const career = lastSessionConfig.career;
    const veh = sim.getActiveVehicle();
    const boss = hydrateBossState(career, profile.boss ?? profile.careers?.[career]?.boss);
    const fuelPct = getVehicleFuel(boss, veh.id);
    const fuelLot = sim.getParkedService('fuel');
    const st = fuelLot?.kind === 'fuel' ? fuelLot.station : null;
    if (!isEmpty && !st) {
      sim.navigateToNearestService('fuel');
      return;
    }
    resetAllTouchAndInputs();
    modals.openFuelStationModal({
      vehicle: veh,
      fuelPct,
      money: profile.money,
      isEmpty,
      career,
      profile,
      stationName: st?.name,
      pricePerPct: st?.pricePerPct,
      onRefuel: (mode) => {
        sim.refuelActiveVehicle(mode, st?.pricePerPct ?? 0.62);
      },
      onOpenRest: () => openRestModal(),
      onRewardedFuel: () => {
        return sim.applyRewardedFuelRestore(25).ok;
      },
      onUpdateProfile: (updated) => {
        profile = updated;
        sim.updateProfile(updated);
        mainMenu.updateProfile(updated);
      },
    });
  };

  const openCarWashModal = () => {
    if (!inGame) return;
    const career = lastSessionConfig.career;
    const veh = sim.getActiveVehicle();
    const boss = hydrateBossState(career, profile.boss ?? profile.careers?.[career]?.boss);
    const cleanPct = getVehicleCleanliness(boss, veh.id);
    const washLot = sim.getParkedService('wash');
    if (washLot?.kind !== 'wash') {
      sim.navigateToNearestService('wash');
      return;
    }
    const washDef = washLot.station;
    resetAllTouchAndInputs();
    modals.openCarWashModal({
      vehicle: veh,
      cleanlinessPct: cleanPct,
      money: profile.money,
      career,
      profile,
      wash: washDef,
      onWash: (mode) => {
        sim.washActiveVehicle(mode, washDef);
      },
      onRewardedWash: () => {
        return sim.applyRewardedFreeCarWash().ok;
      },
      onUpdateProfile: (updated) => {
        profile = updated;
        sim.updateProfile(updated);
        mainMenu.updateProfile(updated);
      },
    });
  };

  const getBoss = () => hydrateBossState(lastSessionConfig.career, profile.boss ?? profile.careers?.[lastSessionConfig.career]?.boss);

  const openRepairModal = () => {
    if (!inGame) return;
    const lot = sim.getParkedService('repair');
    if (lot?.kind !== 'repair') {
      sim.navigateToNearestService('repair');
      return;
    }
    const vehicle = sim.getActiveVehicle();
    resetAllTouchAndInputs();
    modals.openRepairShopModal({
      vehicle,
      damagePct: getVehicleDamage(getBoss(), vehicle.id),
      money: profile.money,
      isBreakdown: false,
      shopName: lot.station.name,
      discountPct: lot.station.discountPct,
      onRepair: (mode) => sim.repairActiveVehicle(mode),
      onOpenMaintenance: () => openMaintenanceModal(),
    });
  };

  const openMaintenanceModal = () => {
    if (!inGame) return;
    const lot = sim.getParkedService('repair');
    if (lot?.kind !== 'repair') {
      sim.navigateToNearestService('repair');
      return;
    }
    const vehicle = sim.getActiveVehicle();
    resetAllTouchAndInputs();
    modals.openMaintenanceModal({
      vehicle,
      maintenancePct: getVehicleMaintenance(getBoss(), vehicle.id),
      money: profile.money,
      shopName: lot.station.name,
      discountPct: lot.station.discountPct,
      onMaintain: (mode) => sim.serviceActiveVehicleMaintenance(mode),
      onOpenRepair: () => openRepairModal(),
    });
  };

  /** In a garage, start on whichever of the two screens the car needs. */
  const openGarage = () => {
    const vehicle = sim.getActiveVehicle();
    const boss = getBoss();
    if (getVehicleDamage(boss, vehicle.id) < 1 && getVehicleMaintenance(boss, vehicle.id) < 98) openMaintenanceModal();
    else openRepairModal();
  };

  const openRestModal = () => {
    if (!inGame) return;
    const boss = getBoss();
    const homes = getDriverHomes(boss);
    const rented = getPropertyById(boss.rentedPropertyId);
    resetAllTouchAndInputs();
    modals.openRestModal({
      energy: getEnergy(boss),
      money: profile.money,
      timeMinutes: latestHudSnap?.timeMinutes ?? 540,
      spots: sim.getRestSpots(),
      blocked: sim.getRestBlockReason(),
      homeName: (homes.find((home) => home.id === boss.homePropertyId) ?? homes[0])?.name ?? null,
      rent: rented?.rentPerDay ? { name: rented.name, perDay: rented.rentPerDay, unpaidDays: boss.unpaidRentDays ?? 0 } : null,
      onRest: (kind, hours) => {
        sim.restAt(kind, hours);
      },
      onNavigateHome: () => sim.navigateHome(),
      onNavigateLounge: () => sim.navigateToNearestService('fuel'),
      onOpenHomes: () => openStoreModal('property'),
    });
  };

  const openAssistModal = () => {
    if (!inGame) return;
    const vehicle = sim.getActiveVehicle();
    const boss = getBoss();
    resetAllTouchAndInputs();
    modals.openRoadsideAssistModal({
      vehicle,
      damagePct: getVehicleDamage(boss, vehicle.id),
      fuelPct: getVehicleFuel(boss, vehicle.id),
      money: profile.money,
      blocked: sim.getAssistBlockReason(),
      repair: sim.getAssistQuote('repair'),
      tow: sim.getAssistQuote('tow'),
      onRequest: (kind) => {
        sim.requestRoadsideAssist(kind);
      },
    });
  };

  const openVehicleConditionModal = () => {
    if (!inGame) return;
    const veh = sim.getActiveVehicle();
    const boss = getBoss();
    const damagePct = getVehicleDamage(boss, veh.id);
    const fuelPct = getVehicleFuel(boss, veh.id);
    modals.openVehicleConditionPanel({
      vehicle: veh,
      plateText: getEffectiveVehiclePlate(veh, boss, profile.customization).text,
      damagePct,
      fuelPct,
      maintenancePct: getVehicleMaintenance(boss, veh.id),
      cleanlinessPct: getVehicleCleanliness(boss, veh.id),
      energyPct: getEnergy(boss),
      shiftAccidents: sim.getShiftAccidents(),
      vehicleAccidents: getVehicleAccidents(boss, veh.id),
      lifetimeAccidents: boss.lifetimeAccidents ?? 0,
      money: profile.money,
      here: {
        fuel: Boolean(sim.getParkedService('fuel')),
        wash: Boolean(sim.getParkedService('wash')),
        garage: Boolean(sim.getParkedService('repair')),
      },
      onFuel: () => openFuelStationModal(fuelPct <= 0.05),
      onRepair: () => openRepairModal(),
      onMaintain: () => openMaintenanceModal(),
      onWash: () => openCarWashModal(),
      onRest: () => openRestModal(),
      onAssist: () => openAssistModal(),
      onEmergency: damagePct >= 100 ? () => { sim.repairActiveVehicle('emergency'); } : null,
    });
  };

  const openPause = () => {
    modals.openPauseMenu({
      currentCareer: lastSessionConfig.career,
      onResume: () => {},
      onOpenFinance: () => openFinanceModal(),
      onOpenVehicleCondition: () => openVehicleConditionModal(),
      onOpenRest: () => openRestModal(),
      onOpenProfile: () => {
        modals.openProfile(profile, (updated) => {
          profile = updated;
          sim.updateProfile(updated);
          mainMenu.updateProfile(updated);
        });
      },
      onOpenStore: () => openStoreModal(),
      onOpenHelp: () => modals.openHelp(),
      onQuitToMenu: () => returnToMainMenu(),
    });
  };

  const hud = new HudView({
    onOpenMenu: () => {
      if (!inGame) return;
      openPause();
    },
    onOpenFinance: () => {
      if (!inGame) return;
      openFinanceModal();
    },
    onOpenFullMap: () => {
      openFullMap();
    },
    onPrimaryTopAction: () => {
      if (!inGame) return;
      if (lastSessionConfig.career === 'taxi') {
        sim.requestTaxiStandDispatch();
      } else {
        openTagPhoneModal();
      }
    },
    onAcceptRadioCall: () => {
      if (!inGame) return;
      sim.acceptRadioCall();
    },
    onRejectRadioCall: () => {
      if (!inGame) return;
      sim.rejectRadioCall();
    },
    onHornOrHail: () => {
      if (!inGame) return;
      sim.triggerHornAndFlash();
    },
    onOpenInRideChat: () => {
      if (!inGame) return;
      sim.openInRideDialogue();
    },
    onOpenColleagueChat: () => {
      if (inGame) sim.openNearbyColleagueDialogue();
    },
    onNitroTrigger: () => {
      if (!inGame || dialogueModal.isOpen()) return;
      sim.triggerNitro();
    },
    onOpenRepairShop: () => {
      if (sim.getParkedService('repair')) openGarage();
      else openVehicleConditionModal();
    },
    onOpenFuelStation: () => {
      openFuelStationModal(false);
    },
    onOpenCarWash: () => {
      openCarWashModal();
    },
    onOpenVehicleCondition: () => {
      openVehicleConditionModal();
    },
    onOpenRest: () => openRestModal(),
    onCancelAssist: () => sim.cancelRoadsideAssist(),
  });

  // One-time career-specific guide for brand-new Taxi / TAG players (kept outside the save profile)
  const maybeShowFirstShiftGuide = (career: CareerMode) => {
    const key = `angara_mesaisi_first_shift_guide_${career}_v1`;
    try {
      if (window.localStorage.getItem(key)) return;
      if ((profile.careers?.[career]?.trips ?? 0) > 0) {
        window.localStorage.setItem(key, '1');
        return;
      }
    } catch {
      return;
    }
    modals.openFirstShiftGuide(career, () => {
      try {
        window.localStorage.setItem(key, '1');
      } catch {
        // Private mode: the guide may show again next time.
      }
    });
  };

  preloadPortraits([getDriverPortrait('taxi', profile.driverPortraitId), getDriverPortrait('tag', profile.driverPortraitId)], true);

  const mainMenu = new MainMenu(
    {
      onStartCareer: (career, difficulty) => {
        profile = switchCareerProfile(profile, career);
        sim.updateProfile(profile);
        mainMenu.updateProfile(profile);

        inGame = true;
        mainMenu.setVisible(false);
        hud.setVisible(true);
        if (profile.savedShift && profile.savedShift.career === career) {
          lastSessionConfig = sim.resumeSavedShift(difficulty);
        } else {
          lastSessionConfig = { career, sessionMode: 'career', difficulty };
          sim.startSession(career, 'career', difficulty);
          maybeShowFirstShiftGuide(career);
        }
        sound.setMusicMode(career === 'tag' ? 'radio_tag' : 'radio_taxi');
        sound.setEnvironment(sim.getWeather(), true);
      },
      onContinueGame: () => {
        if (!profile.savedShift) return;
        profile = switchCareerProfile(profile, profile.savedShift.career);
        sim.updateProfile(profile);
        inGame = true;
        mainMenu.setVisible(false);
        hud.setVisible(true);
        lastSessionConfig = sim.resumeSavedShift();
        sound.setMusicMode(lastSessionConfig.career === 'tag' ? 'radio_tag' : 'radio_taxi');
        sound.setEnvironment(sim.getWeather(), true);
      },
      onOpenDriverProfile: () => {
        modals.openDriverProfile(profile, (updated) => {
          profile = updated;
          saveProfile(updated);
          sim.updateProfile(updated);
          mainMenu.updateProfile(updated);
        });
      },
      onOpenSettings: () => {
        modals.openProfile(profile, (updated) => {
          profile = updated;
          sim.updateProfile(updated);
          mainMenu.updateProfile(updated);
        });
      },
      onOpenStore: () => {
        modals.openStore(profile, (updated) => {
          profile = updated;
          sim.updateProfile(updated);
          mainMenu.updateProfile(updated);
        });
      },
      onOpenLeaderboard: () => modals.openLeaderboard(profile),
      onOpenHelp: () => modals.openHelp(),
    },
    lastSessionConfig.difficulty
  );

  mainMenu.updateProfile(profile);

  cloudAccount.onProfileRestored((restored, note) => {
    profile = restored;
    sim.updateProfile(restored);
    mainMenu.updateProfile(restored);
    hud.showToast(note, 'green');
  });

  shell.append(hud.weatherOverlay, hud.touchStick, hud.floatingLayer, hud.root, dialogueModal.root, mainMenu.root);

  const pushMinimapFrame = (elapsedSec = 0) => {
    if (!inGame) return;
    hud.renderMinimap({
      playerX: sim.playerX,
      playerZ: sim.playerZ,
      playerAngle: sim.playerAngle,
      career: lastSessionConfig.career,
      waitingPassengers: sim.waitingPassengers,
      activeRide: sim.activeRide,
      activeRoute: sim.getActiveRoute(),
      customNavTarget: sim.customNavTarget,
      discoveredLandmarks: profile.discoveredLandmarks,
      ownedProperties: getOwnedPropertiesForMap(),
      roadworks: sim.getActiveRoadworks(),
      rival: sim.rival,
      elapsedSec,
    });
  };

  let cachedStageW = canvasHost.clientWidth || 390;
  let cachedStageH = canvasHost.clientHeight || 780;
  let cachedShellRect = shell.getBoundingClientRect();

  await setBootProgress(55, 'Angara sokakları kuruluyor...');
  const sim = new GameSimulation(canvasHost, profile, {
    onHudUpdate: (snap) => {
      latestHudSnap = snap;
      hud.update(snap);
      const now = performance.now();
      if (now - lastPortraitScan > 900) {
        lastPortraitScan = now;
        preloadPortraits(sim.getLikelySpeakers());
      }
      if (hud.hasFloatingTexts()) {
        hud.updateFloatingTexts((wx, wy, wz) => sim.renderer.projectToScreen(wx, wy, wz, cachedStageW, cachedStageH));
      }
    },
    onMinimapTick: (elapsedSec) => {
      pushMinimapFrame(elapsedSec);
      if (hud.hasFloatingTexts()) {
        hud.updateFloatingTexts((wx, wy, wz) => sim.renderer.projectToScreen(wx, wy, wz, cachedStageW, cachedStageH));
      }
    },
    onToast: (msg, tone) => hud.showToast(msg, tone),
    onOpenDialogue: (session) => {
      resetAllTouchAndInputs();
      dialogueModal.open(session, lastSessionConfig.career, profile.driverPortraitId, profile.monetization?.equippedPortraitFrame);
    },
    onCloseDialogue: () => {
      dialogueModal.close();
      resetAllTouchAndInputs();
    },
    onTagOffersChanged: (offers) => {
      latestTagOffers = offers;
    },
    onDayEnd: (summary) => {
      modals.openDayEnd(
        summary,
        () => sim.startSession(lastSessionConfig.career, lastSessionConfig.sessionMode, lastSessionConfig.difficulty),
        () => returnToMainMenu(),
        {
          profile,
          onRewardedShiftBonus: (bonus) => {
            return sim.applyRewardedShiftBonus(bonus).ok;
          },
          onUpdateProfile: (updated) => {
            profile = updated;
            sim.updateProfile(updated);
            mainMenu.updateProfile(updated);
          },
        }
      );
    },
    onRivalOutcome: (outcome) => {
      const sign = outcome.bonusOrFine >= 0 ? '+' : '-';
      hud.showToast(
        `${outcome.title} (${sign}₺${Math.abs(outcome.bonusOrFine)})`,
        outcome.won ? 'green' : 'red'
      );
    },
    onFloatingText: (item) => hud.spawnFloatingText(item),
    onProfileChanged: (updated) => {
      profile = updated;
      saveProfile(updated);
      cloudAccount.scheduleAutoSync();
      mainMenu.updateProfile(updated);
    },
    onLandmarkDiscovered: (landmark, isNew) => {
      hud.showLandmarkDiscovery(landmark, isNew);
    },
    onVehicleBreakdown: (vehicle, damagePct) => {
      resetAllTouchAndInputs();
      const lot = sim.getParkedService('repair');
      const shop = lot?.kind === 'repair' ? lot.station : null;
      const boss = hydrateBossState(lastSessionConfig.career, profile.boss ?? profile.careers?.[lastSessionConfig.career]?.boss);
      modals.openRepairShopModal({
        vehicle,
        damagePct,
        money: profile.money,
        isBreakdown: true,
        shopName: shop?.name,
        discountPct: shop?.discountPct ?? 0,
        onRepair: (mode) => {
          sim.repairActiveVehicle(mode, shop?.discountPct ?? 0);
        },
      });
    },
    onFuelEmpty: (vehicle) => {
      resetAllTouchAndInputs();
      const st = latestHudSnap?.nearFuelStation ?? null;
      modals.openFuelStationModal({
        vehicle,
        fuelPct: 0,
        money: profile.money,
        isEmpty: true,
        career: lastSessionConfig.career,
        profile,
        stationName: st?.name,
        pricePerPct: st?.pricePerPct,
        onRefuel: (mode) => {
          sim.refuelActiveVehicle(mode, st?.pricePerPct ?? 0.62);
        },
        onRewardedFuel: () => {
          return sim.applyRewardedFuelRestore(25).ok;
        },
        onUpdateProfile: (updated) => {
          profile = updated;
          sim.updateProfile(updated);
          mainMenu.updateProfile(updated);
        },
      });
    },
  });

  function returnToMainMenu(): void {
    sim.cancelDriveInService();
    sim.saveCurrentProgress();
    inGame = false;
    dialogueModal.close();
    sim.setPaused(true);
    sound.setEnvironment('clear', false);
    sound.setMusicMode('menu');
    hud.setVisible(false);
    mainMenu.updateProfile(profile);

    mainMenu.setVisible(true);
    if (pendingUpdateReload) {
      pendingUpdateReload = false;
      window.location.reload();
    }
  }

  // Floating labels now project inside sim's tick only when active (zero duplicate 60fps RAF or forced layout reflow!)
  const syncViewportSize = () => {
    cachedStageW = canvasHost.clientWidth || window.innerWidth || 390;
    cachedStageH = canvasHost.clientHeight || window.innerHeight || 780;
    cachedShellRect = shell.getBoundingClientRect();
    sim.renderer.resize(cachedStageW, cachedStageH);
  };
  const resizeObserver = new ResizeObserver(syncViewportSize);
  resizeObserver.observe(canvasHost);
  window.addEventListener('resize', syncViewportSize, { passive: true });
  window.visualViewport?.addEventListener('resize', syncViewportSize, { passive: true });

  // ==================== TOUCH & POINTER SWIPE DRIVING (Android-first zero-reflow!) ====================
  let dragPointerId: number | null = null;
  let dragOriginX = 0;
  let dragOriginY = 0;
  const maxStickRadius = 76;

  // Prevent Android Chrome pull-to-refresh / pinch-zoom gestures from interrupting touch steering
  canvasHost.addEventListener(
    'touchmove',
    (e) => {
      if (inGame && !dialogueModal.isOpen()) e.preventDefault();
    },
    { passive: false }
  );

  canvasHost.addEventListener('pointerdown', (e) => {
    if (!inGame || dialogueModal.isOpen() || cityMapModal.isOpen()) return;
    if (document.querySelectorAll('dialog[open]').length > 0) return;
    if (e.target !== canvasHost && !(e.target instanceof HTMLCanvasElement)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (dragPointerId !== null) return;
    if (e.pointerType === 'touch') e.preventDefault();
    dragPointerId = e.pointerId;
    try {
      canvasHost.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture rejection on interrupted touches
    }
    cachedShellRect = shell.getBoundingClientRect();
    dragOriginX = e.clientX - cachedShellRect.left;
    dragOriginY = e.clientY - cachedShellRect.top;
    // Start neutral at 0,0 so touching the screen never causes an accidental forward jolt
    sim.setTouchInput(true, 0, 0);
    hud.updateTouchStick(true, dragOriginX, dragOriginY, 0, 0);
  });

  canvasHost.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragPointerId) return;
    if (e.pointerType === 'touch') e.preventDefault();
    // Use cachedShellRect instead of calling getBoundingClientRect() at 120Hz (eliminates Android layout reflow stutter!)
    const curX = e.clientX - cachedShellRect.left;
    const curY = e.clientY - cachedShellRect.top;
    let dx = (curX - dragOriginX) / maxStickRadius;
    let dy = (curY - dragOriginY) / maxStickRadius;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    sim.setTouchInput(true, dx, dy);
    hud.updateTouchStick(true, dragOriginX, dragOriginY, dx, dy);
  });

  const resetAllTouchAndInputs = () => {
    dragPointerId = null;
    sim.clearInputs();
    hud.updateTouchStick(false, 0, 0, 0, 0);
  };

  const endTouchDrag = (e: PointerEvent) => {
    if (e.pointerId !== dragPointerId) return;
    dragPointerId = null;
    sim.setTouchInput(false, 0, 0);
    hud.updateTouchStick(false, 0, 0, 0, 0);
  };
  canvasHost.addEventListener('pointerup', endTouchDrag);
  canvasHost.addEventListener('pointercancel', endTouchDrag);
  canvasHost.addEventListener('lostpointercapture', endTouchDrag);
  // Global pointer release guards prevent stuck touch sticks if finger leaves viewport or triggers iOS/Android edge gesture
  window.addEventListener('pointerup', endTouchDrag, { passive: true });
  window.addEventListener('pointercancel', endTouchDrag, { passive: true });
  // Prevent iOS WKWebView elastic overscroll bounce during joystick touch steering
  canvasHost.addEventListener(
    'touchmove',
    (e) => {
      if (dragPointerId !== null) e.preventDefault();
    },
    { passive: false }
  );

  // Screen interruption, app-switch, phone-call & mobile orientation stability
  window.addEventListener('blur', () => {
    resetAllTouchAndInputs();
    sound.suspend();
    if (inGame) sim.saveCurrentProgress();
  });
  window.addEventListener('focus', () => {
    sound.resume();
  });
  window.addEventListener('pagehide', () => {
    resetAllTouchAndInputs();
    sound.suspend();
    if (inGame) sim.saveCurrentProgress();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetAllTouchAndInputs();
      sound.suspend();
      if (inGame) sim.saveCurrentProgress();
      void nativeSaveVault.flush();
    } else {
      sound.resume();
      syncViewportSize();
      // Web/PWA: never drop the player back into a moving car; native resume is handled by the bridge
      if (!isNativeApp() && inGame && !dialogueModal.isOpen() && !cityMapModal.isOpen() && document.querySelectorAll('dialog[open]').length === 0) {
        openPause();
      }
    }
  });
  window.addEventListener('orientationchange', () => {
    resetAllTouchAndInputs();
    window.setTimeout(() => {
      syncViewportSize();
    }, 140);
  });

  // Native Android / iOS Capacitor lifecycle, audio interruption & Back Button handler
  let lastBackPressMs = 0;
  initNativeBridge({
    onBackground: () => {
      resetAllTouchAndInputs();
      sound.suspend();
      if (inGame) {
        sim.saveCurrentProgress();
        sim.setPaused(true);
      }
      void nativeSaveVault.flush();
    },
    onResume: () => {
      sound.resume();
      syncViewportSize();
      if (inGame && !dialogueModal.isOpen() && !cityMapModal.isOpen() && document.querySelectorAll('dialog[open]').length === 0) {
        openPause();
      }
    },
    onBackButton: () => {
      const openDialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      if (openDialogs.length > 0) {
        openDialogs[openDialogs.length - 1].close();
        if (inGame && !dialogueModal.isOpen() && !cityMapModal.isOpen() && document.querySelectorAll('dialog[open]').length === 0) {
          sim.setPaused(false);
        }
        return;
      }
      if (cityMapModal.isOpen()) {
        cityMapModal.close();
        return;
      }
      if (dialogueModal.isOpen()) {
        hud.showToast('Sohbetten çıkmak için "YOLA DEVAM" butonuna dokun.', 'dark');
        return;
      }
      if (inGame) {
        openPause();
        return;
      }
      const now = performance.now();
      if (now - lastBackPressMs < 2000) {
        void exitNativeApp();
      } else {
        lastBackPressMs = now;
        hud.showToast('Çıkmak için Geri tuşuna tekrar dokun.', 'dark');
      }
    },
  });

  // ==================== DESKTOP KEYBOARD CONTROLS ====================
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    if (!inGame) return;

    if (e.code === 'Escape' && !dialogueModal.isOpen() && document.querySelectorAll('dialog[open]').length === 0) {
      e.preventDefault();
      openPause();
      return;
    }

    if (dialogueModal.isOpen()) return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    sim.setKey(e.code, true);

    if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space')) {
      sim.triggerNitro();
    } else if (e.code === 'KeyE' || e.code === 'Enter') {
      sim.interactNearestPassenger();
    } else if (e.code === 'KeyC') {
      sim.openInRideDialogue();
    } else if (e.code === 'KeyH') {
      sim.triggerHornAndFlash();
    } else if (e.code === 'KeyT') {
      if (lastSessionConfig.career === 'taxi') sim.requestTaxiStandDispatch();
      else openTagPhoneModal();
    } else if (e.code === 'KeyM') {
      if (cityMapModal.isOpen()) cityMapModal.close();
      else openFullMap();
    }
  });

  window.addEventListener('keyup', (e) => {
    sim.setKey(e.code, false);
  });

  window.addEventListener('beforeunload', () => {
    if (inGame) sim.saveCurrentProgress();
  });

  // Dev-server only handle for visual checks and benchmarks (stripped from every production build)
  if (import.meta.env.DEV) (window as unknown as { __sim?: typeof sim }).__sim = sim;

  // Lightweight read-only performance diagnostic helper for mobile/desktop profiling
  (window as unknown as { __angaraPerf?: () => ReturnType<typeof sim.renderer.getPerformanceStats> }).__angaraPerf =
    () => sim.renderer.getPerformanceStats();

  await setBootProgress(85, 'Şehrin ışıkları yakılıyor...');
  // Render initial Ankara 2.5D backdrop & smoothly dismiss loading screen
  sim.renderer.render({
    dt: 0.016,
    elapsedSec: 0,
    timeMinutes: 340,
    weather: 'ayaz',
    playerX: sim.playerX,
    playerZ: sim.playerZ,
    playerAngle: sim.playerAngle,
    playerSteer: 0,
    playerSpeed: 0,
    nitroActive: false,
    headlightFlash: 0,
    career: lastSessionConfig.career,
    vehicle: sim.getActiveVehicle(),
    customization: profile.customization,
    cameraSettings: profile.camera,
    trafficCars: sim.trafficCars,
    pedestrians: [],
    waitingPassengers: [],
    destination: null,
    activeRoute: [],
    routeColor: '#f4b41a',
    rivalCar: null,
    assistTruck: null,
        homes: [],
        safeZone: null,
  });

  await setBootProgress(100, 'Hazır! Mesai başlıyor...');
  window.setTimeout(() => {
    loadingScreen.classList.add('is-done');
    window.setTimeout(() => loadingScreen.remove(), 280);
  }, 180);
}

bootstrap().catch(() => {
  const caption = document.getElementById('load-caption');
  if (caption) caption.textContent = 'Oyun başlatılamadı. Uygulamayı kapatıp yeniden aç.';
});
