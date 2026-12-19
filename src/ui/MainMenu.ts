import { CareerMode, Difficulty, PlayerProfile } from '../types/game';
import { computeTagDriverTier, computeTagLevel } from '../data/vehicles';
import { getMonetizationConfig, monetization } from '../systems/monetization';
import angaraMenuBg from '../assets/angara-menu-bg.jpg';
import { getDriverPortrait, renderComicPortraitHtml } from '../art/portraits';
import { renderPixelIconHtml } from '../art/pixelIcons';
import {
  renderMenuProfileIconSvg,
  renderMenuStoreIconSvg,
  renderMenuTagCardSvg,
  renderMenuTaxiCardSvg,
} from '../art/menuIcons';
import { sound } from '../systems/audio';

export interface MainMenuCallbacks {
  onStartCareer: (career: CareerMode, difficulty: Difficulty) => void;
  onContinueGame: () => void;
  onOpenDriverProfile: () => void;
  onOpenSettings: () => void;
  onOpenStore: () => void;
  onOpenLeaderboard: () => void;
  onOpenHelp: () => void;
}

/** Bottom edge of the lower licence plate (06 T 0606) in the 768 x 1376 menu artwork. */
const ART_PLATE_BOTTOM = 953;
/** Closed with X: stays closed until the app is started again. Not saved. */
let testBannerDismissed = false;

export class MainMenu {
  readonly root: HTMLElement;

  private nameEl: HTMLElement;
  private subEl: HTMLElement;
  private avatarEl: HTMLElement;
  private continueBtn: HTMLButtonElement;
  private topStoreBtn: HTMLButtonElement;
  private storeBtn: HTMLButtonElement;
  private difficulty: Difficulty = 'medium';
  private diffButtons: Array<{ id: Difficulty; el: HTMLButtonElement }> = [];

  private testBanner: HTMLElement;

  constructor(callbacks: MainMenuCallbacks, initialDifficulty: Difficulty = 'medium') {
    this.difficulty = initialDifficulty;

    this.root = document.createElement('section');
    this.root.className = 'main-menu';
    this.root.setAttribute('aria-label', 'Angara Mesaisi Ana Menü');

    // Full-bleed Original Stylized Angara Action Background (Anıtkabir, Atakule, Taxi chasing TAG, distant Police)
    const splash = document.createElement('div');
    splash.className = 'menu-splash';
    const splashImg = document.createElement('img');
    splashImg.className = 'menu-splash-img';
    splashImg.src = angaraMenuBg;
    splashImg.alt = 'Anıtkabir ve Atakule manzaralı, sarı taksinin yeşil TAG aracını kovaladığı Angara gün batımı sahnesi';
    splash.appendChild(splashImg);
    this.root.appendChild(splash);

    // Subtle bottom readability scrim so the action chase shines unobstructed in the middle
    const scrim = document.createElement('div');
    scrim.className = 'menu-bottom-scrim';
    this.root.appendChild(scrim);

    // Top Profile & Utility Bar
    const topBar = document.createElement('div');
    topBar.className = 'menu-top-bar';

    const profilePill = document.createElement('button');
    profilePill.type = 'button';
    profilePill.className = 'plate-badge';
    profilePill.setAttribute('aria-label', 'Sürücü profilini düzenle');
    profilePill.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenDriverProfile();
    });

    const trStrip = document.createElement('span');
    trStrip.className = 'plate-tr-strip';
    trStrip.innerHTML = '<span>TR</span><strong>06</strong>';

    this.avatarEl = document.createElement('div');
    this.avatarEl.className = 'profile-pill-avatar';

    const pillText = document.createElement('div');
    pillText.className = 'profile-pill-text';
    this.nameEl = document.createElement('span');
    this.nameEl.className = 'profile-pill-name';
    this.subEl = document.createElement('span');
    this.subEl.className = 'profile-pill-sub';
    pillText.append(this.nameEl, this.subEl);
    profilePill.append(trStrip, this.avatarEl, pillText);

    const utilIcons = document.createElement('div');
    utilIcons.className = 'menu-util-icons';

    this.topStoreBtn = document.createElement('button');
    this.topStoreBtn.type = 'button';
    this.topStoreBtn.className = 'menu-mini-key menu-mini-key--store is-taxi-store';
    this.topStoreBtn.setAttribute('aria-label', 'Mağazayı aç');
    this.topStoreBtn.title = 'Mağaza';
    this.topStoreBtn.innerHTML = renderMenuStoreIconSvg(24);
    this.topStoreBtn.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenStore();
    });

    const settingsIconBtn = document.createElement('button');
    settingsIconBtn.type = 'button';
    settingsIconBtn.className = 'menu-mini-key menu-mini-key--cream';
    settingsIconBtn.setAttribute('aria-label', 'Ayarları aç');
    settingsIconBtn.innerHTML = renderPixelIconHtml('settings', 20);
    settingsIconBtn.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenSettings();
    });

    const helpBtn = document.createElement('button');
    helpBtn.type = 'button';
    helpBtn.className = 'menu-mini-key menu-mini-key--cream';
    helpBtn.textContent = '?';
    helpBtn.setAttribute('aria-label', 'Nasıl oynanır');
    helpBtn.addEventListener('click', () => {
      sound.playClick();
      callbacks.onOpenHelp();
    });

    utilIcons.append(this.topStoreBtn, settingsIconBtn, helpBtn);
    topBar.append(profilePill, utilIcons);
    this.root.appendChild(topBar);

    // Large Centered Bold Condensed Italic Comic Logo (zero clutter badges or subtitles)
    const titleBlock = document.createElement('div');
    titleBlock.className = 'menu-title-block';
    const logo = document.createElement('h1');
    logo.className = 'menu-logo';
    logo.innerHTML = '<span>ANGARA</span><span>MESAİSİ</span>';
    titleBlock.appendChild(logo);
    this.root.appendChild(titleBlock);

    // Minimalist Bottom Action Dock (Career progression by default — NO HIZLI GÜN / KARİYER tabs!)
    const bottomDock = document.createElement('div');
    bottomDock.className = 'menu-action-dock';

    // Optional compact resume button — shown ONLY when a saved shift exists
    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.className = 'menu-continue-pill is-hidden';
    this.continueBtn.textContent = 'MESAİYE DEVAM ET ▸';
    this.continueBtn.addEventListener('click', () => {
      sound.playClick();
      callbacks.onContinueGame();
    });

    // Two Large Career Selection Cards: TAKSİCİ OL (#FFBF00) & TAG'CI OL (#16A34A)
    const careerRow = document.createElement('div');
    careerRow.className = 'career-cards-row';

    const taxiCard = document.createElement('button');
    taxiCard.type = 'button';
    taxiCard.className = 'career-card career-card--taxi';
    taxiCard.innerHTML = `
      <span class="career-card-icon">${renderMenuTaxiCardSvg()}</span>
      <span class="career-card-title">TAKSİCİ OL</span>
    `;
    taxiCard.addEventListener('click', () => {
      sound.playClick();
      callbacks.onStartCareer('taxi', this.difficulty);
    });

    const tagCard = document.createElement('button');
    tagCard.type = 'button';
    tagCard.className = 'career-card career-card--tag';
    tagCard.innerHTML = `
      <span class="career-card-icon">${renderMenuTagCardSvg()}</span>
      <span class="career-card-title">TAG'CI OL</span>
    `;
    tagCard.addEventListener('click', () => {
      sound.playClick();
      callbacks.onStartCareer('tag', this.difficulty);
    });

    careerRow.append(taxiCard, tagCard);

    // Three Cream Difficulty Buttons: KOLAY | ORTA | ZOR
    const diffRow = document.createElement('div');
    diffRow.className = 'difficulty-row';
    const diffs: Array<{ id: Difficulty; label: string }> = [
      { id: 'easy', label: 'KOLAY' },
      { id: 'medium', label: 'ORTA' },
      { id: 'hard', label: 'ZOR' },
    ];
    for (const d of diffs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cream-btn diff-btn ${d.id === this.difficulty ? 'is-active' : ''}`;
      btn.textContent = d.label;
      btn.addEventListener('click', () => {
        sound.playClick();
        this.difficulty = d.id;
        this.diffButtons.forEach((item) => item.el.classList.toggle('is-active', item.id === this.difficulty));
      });
      this.diffButtons.push({ id: d.id, el: btn });
      diffRow.appendChild(btn);
    }

    // Three Cream Bottom Utility Buttons: MAĞAZA | SIRALAMA | PROFİL
    const utilRow = document.createElement('div');
    utilRow.className = 'menu-utility-row';

    const makeUtilityBtn = (icon: 'store' | 'trophy' | 'profile', label: string, onClick: () => void) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cream-btn menu-util-btn';
      const iconHtml = icon === 'profile' ? renderMenuProfileIconSvg(26) : renderPixelIconHtml(icon, 24);
      btn.innerHTML = `${iconHtml}<span>${label}</span>`;
      btn.addEventListener('click', () => {
        sound.playClick();
        onClick();
      });
      return btn;
    };

    this.storeBtn = makeUtilityBtn('store', 'MAĞAZA', callbacks.onOpenStore);
    this.storeBtn.classList.add('is-taxi-store');
    utilRow.append(
      this.storeBtn,
      makeUtilityBtn('trophy', 'SIRALAMA', callbacks.onOpenLeaderboard),
      makeUtilityBtn('profile', 'PROFİL', callbacks.onOpenDriverProfile)
    );

    this.testBanner = this.buildTestBanner();
    bottomDock.append(this.continueBtn, careerRow, diffRow, utilRow, this.testBanner);
    this.root.appendChild(bottomDock);

    this.syncTestBanner();
    window.addEventListener('online', this.syncTestBanner);
    window.addEventListener('offline', this.syncTestBanner);

    const keepPlatesClear = () => this.keepPlatesClear(splashImg, bottomDock);
    splashImg.addEventListener('load', keepPlatesClear);
    const layoutObserver = new ResizeObserver(keepPlatesClear);
    layoutObserver.observe(this.root);
    layoutObserver.observe(bottomDock);
  }

  /** Local mock-up only: no ad service, no network request, no timer, and nothing to tap except X. */
  private buildTestBanner(): HTMLElement {
    const banner = document.createElement('aside');
    banner.className = 'menu-test-banner is-hidden';
    banner.setAttribute('aria-label', 'Test bandı, gerçek reklam değildir');
    const tag = document.createElement('strong');
    tag.textContent = 'TEST BANDI';
    const text = document.createElement('span');
    text.textContent = 'Örnek tanıtım alanı. Gerçek reklam değildir.';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '✕';
    close.setAttribute('aria-label', 'Test bandını kapat');
    close.addEventListener('click', () => {
      sound.playClick();
      testBannerDismissed = true;
      this.syncTestBanner();
    });
    banner.append(tag, text, close);
    return banner;
  }

  /** Development builds only, like the trial store. Takes no space when closed, offline or unavailable. */
  private syncTestBanner = (): void => {
    const available = getMonetizationConfig().sandboxEnabled && monetization.isOnline();
    this.testBanner.classList.toggle('is-hidden', testBannerDismissed || !available);
  };

  /** Slides the artwork up, only as far as needed, when the buttons would cover a licence plate. */
  private keepPlatesClear(img: HTMLImageElement, dock: HTMLElement): void {
    img.style.translate = '';
    img.style.objectPosition = '';
    const box = img.getBoundingClientRect();
    if (!box.height || !img.naturalWidth) return;
    const scale = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const spare = img.naturalHeight * scale - box.height;
    const top = -spare * (parseFloat(getComputedStyle(img).objectPosition.split(' ')[1]) / 100);
    const shift = box.top + top + ART_PLATE_BOTTOM * scale + 8 - dock.getBoundingClientRect().top;
    // Wide, short windows can never show the whole chase: keep the normal framing there
    if (shift <= 0 || shift > box.height * 0.25) return;
    const inside = Math.min(shift, spare + top);
    img.style.objectPosition = `50% ${top - inside}px`;
    img.style.translate = `0 ${inside - shift}px`;
  }

  updateProfile(profile: PlayerProfile): void {
    const lvl = computeTagLevel(profile.xp);
    const activeCareer = profile.savedShift?.career ?? profile.preferredCareer ?? 'taxi';
    const rep = activeCareer === 'tag' ? profile.tagReputation : profile.taxiReputation;
    const tagTierShort =
      activeCareer === 'tag'
        ? `${computeTagDriverTier(profile.tagTrips ?? 0, rep ?? 4.7, profile.xp ?? 0).label.split(' ')[0]} · `
        : '';
    this.nameEl.textContent = profile.username || 'MİSAFİR';
    this.subEl.textContent = `${tagTierShort}Sv.${lvl.level} · ★ ${(rep ?? 4.5).toFixed(1)} · ₺${Math.round(profile.money)}`;
    this.avatarEl.innerHTML = renderComicPortraitHtml(
      getDriverPortrait(activeCareer, profile.driverPortraitId),
      'happy',
      'Sürücü portresi'
    );
    const frameId = profile.monetization?.equippedPortraitFrame ?? 'none';
    this.avatarEl.classList.remove('portrait-frame-frame_gold_crest', 'portrait-frame-frame_vip_emerald', 'portrait-frame-frame_ankara_sunset');
    if (frameId !== 'none') {
      this.avatarEl.classList.add(`portrait-frame-${frameId}`);
    }

    const sh = profile.savedShift;
    this.root.classList.toggle('has-saved-shift', Boolean(sh));
    this.topStoreBtn.classList.toggle('is-taxi-store', activeCareer !== 'tag');
    this.topStoreBtn.classList.toggle('is-tag-store', activeCareer === 'tag');
    this.storeBtn.classList.toggle('is-taxi-store', activeCareer !== 'tag');
    this.storeBtn.classList.toggle('is-tag-store', activeCareer === 'tag');
    if (sh) {
      const isTaxi = sh.career === 'taxi';
      this.continueBtn.classList.remove('is-hidden', 'is-taxi', 'is-tag');
      this.continueBtn.classList.add(isTaxi ? 'is-taxi' : 'is-tag');
      this.continueBtn.textContent = isTaxi ? 'TAKSİ MESAİSİNE DEVAM ET ▸' : 'TAG MESAİSİNE DEVAM ET ▸';
    } else {
      this.continueBtn.classList.add('is-hidden');
      this.continueBtn.classList.remove('is-taxi', 'is-tag');
    }
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle('is-hidden', !visible);
  }
}
