import {
  CareerMode,
  ChatMessage,
  DialogueChoice,
  FareNegotiationAction,
  FareNegotiationState,
  LearnedResponse,
  LostItemInfo,
  MissionKind,
  PassengerArchetype,
  PassengerMemoryEntry,
  PassengerRequestAction,
  PassengerRequestState,
  PassengerRequestType,
  PortraitMood,
  RideCabinState,
  WeatherMood,
} from '../types/game';
import { getDistrictById } from '../data/ankaraMapData';
import { getNativePlatform } from './nativeBridge';

export type DialogueSpeakerRole = 'passenger' | 'colleague' | 'stand_manager' | 'police';

export interface FreeChatContext {
  phase: 'pickup' | 'in_ride' | 'rival';
  speakerRole?: DialogueSpeakerRole;
  career?: CareerMode;
  currentDistrictName?: string;
  destinationId?: string;
  weather?: WeatherMood;
  trafficLabel?: string;
  satisfaction?: number;
  speedKmh?: number;
  learnedResponses: LearnedResponse[];
  turnCount: number;
  memory?: PassengerMemoryEntry;
  sessionTopics?: string[];
  usedReplyKeys?: string[];
  pendingQuestionTopic?: string | null;
  history?: ChatMessage[];
  cabinState?: RideCabinState;
  activeRequest?: PassengerRequestState | null;
  negotiation?: FareNegotiationState | null;
  missionKind?: MissionKind;
  eventTitle?: string;
  lostItem?: LostItemInfo;
  driverRating?: number;
  driverAge?: number;
}

export interface FreeChatResult {
  reply: string;
  mood: PortraitMood;
  satisfactionDelta: number;
  intent: 'chat' | 'accept' | 'reject' | 'defuse_rival';
  topicTag?: string;
  replyKey?: string;
  followUpTopic?: string | null;
  followUpChoices?: DialogueChoice[];
  matchedLearned?: boolean;
  requestAction?: PassengerRequestAction;
  negotiationAction?: FareNegotiationAction;
}

interface CandidateReply {
  key: string;
  text: string;
  mood?: PortraitMood;
  delta?: number;
  followUpTopic?: string | null;
}

function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(norm: string, keywords: string[]): boolean {
  return keywords.some((k) => {
    const nk = normalizeTr(k);
    if (!nk) return false;
    if (nk.length <= 3) {
      const padded = ` ${norm.replace(/\?/g, " ")} `;
      return padded.includes(` ${nk} `);
    }
    if (nk === 'hava') return /\bhava(?!liman)/.test(norm);
    return norm.includes(nk);
  });
}

function pickFresh(
  pool: CandidateReply[],
  seed: number,
  usedKeys?: string[],
  lastPassengerText?: string
): CandidateReply {
  if (pool.length === 0) {
    return { key: 'fallback_empty', text: 'Valla iyi dedin kaptan, yolun açık olsun!' };
  }
  const used = new Set(usedKeys ?? []);
  const fresh = pool.filter((item) => !used.has(item.key) && item.text !== lastPassengerText);
  if (fresh.length > 0) {
    return fresh[Math.abs(seed) % fresh.length];
  }
  const notExactLast = pool.filter((item) => item.text !== lastPassengerText);
  const source = notExactLast.length > 0 ? notExactLast : pool;
  return source[Math.abs(seed) % source.length];
}

function getDestName(destinationId?: string): string {
  if (!destinationId) return 'hedefe';
  try {
    return getDistrictById(destinationId as never).name;
  } catch {
    return 'hedefe';
  }
}

export function buildReturningGreeting(
  passenger: PassengerArchetype,
  memory: PassengerMemoryEntry | undefined,
  baseGreeting: string,
  driverAge = 36
): string {
  if (!memory || memory.ridesCount <= 0) return baseGreeting;
  const count = memory.ridesCount + 1;
  const pAddr = resolvePassengerAddressToDriver(passenger, driverAge, memory);
  if (memory.lastMood === 'annoyed') {
    return passenger.isTourist
      ? `Aa yine sen ${pAddr}! Geçen sefer biraz sarsılmıştık, bugün daha sakin gidelim olur mu? ${baseGreeting}`
      : `Ooo yine mi sen ${pAddr}? Geçen sefer biraz gerilmiştik ama bu ${count}. yolculukta arayı düzeltelim! ${baseGreeting}`;
  }
  if (memory.lastDistrict) {
    const prevDistName = getDestName(memory.lastDistrict);
    if (memory.lastStars === 5 && memory.favoriteStops?.length && count % 2 === 0) {
      return `Geçen sefer ${prevDistName} yolunda beş yıldızı hak etmiştin ${pAddr}! ${baseGreeting}`;
    }
    if (memory.lastWeather === 'snow_heavy' || memory.lastWeather === 'snow_light') {
      return `Ooo ${pAddr}, geçen karda ${prevDistName} yoluna beraber gitmiştik hatırladın mı? Yine sana denk geldim (${count}. kez)! ${baseGreeting}`;
    }
    if (count >= 3 && memory.ridesCount % 2 === 0) {
      return `Vay ${pAddr}, ${prevDistName} seferinden sonra yine buluştuk (${count}. yolculuk)! Artık Ankara’da müdavimin oldum! ${baseGreeting}`;
    }
  }
  const lastTopic = memory.lastTopics[memory.lastTopics.length - 1];
  if (lastTopic === 'food') {
    return `Vay ${pAddr}! Geçen seferki Aspava muhabbetinden sonra gece kalkıp dürüm söyledim valla! ${baseGreeting}`;
  }
  if (lastTopic === 'football') {
    return `Ooo tribün dostu ${pAddr}, yine denk geldik! ${baseGreeting}`;
  }
  if (lastTopic === 'weather') {
    return `Selam ${pAddr}, geçen sefer Ankara havasından dertleşmiştik hatırladın mı? ${baseGreeting}`;
  }
  if (lastTopic === 'music') {
    return `Aaa benim Angara havası seven ${pAddr}! Yine senin arabaya düştük (${count}. kez)! ${baseGreeting}`;
  }
  if (memory.lastTip >= 15) {
    return `${pAddr.charAt(0).toLocaleUpperCase('tr-TR') + pAddr.slice(1)} seni görmek ne güzel! Geçen yolculuk çok keyifliydi, yine müdavimin oldum! ${baseGreeting}`;
  }
  return `Ooo yine sen ${pAddr}! Artık Ankara'da özel şoförüm oldun (${count}. yolculuk)! ${baseGreeting}`;
}

/**
 * Generates contextual, non-repetitive in-ride opening dialogue + meaningful choices
 * aware of passenger personality, past ride memory, current district & weather.
 */
export function buildInRideOpener(
  passenger: PassengerArchetype,
  ctx: {
    destinationId: string;
    currentDistrictName: string;
    weather: WeatherMood;
    career: CareerMode;
    satisfaction: number;
    memory?: PassengerMemoryEntry;
    topicsAsked: number;
    usedReplyKeys?: string[];
  }
): {
  prompt: string;
  followUpTopic: string;
  choices: DialogueChoice[];
  replyKey: string;
} {
  const destName = getDestName(ctx.destinationId);
  const seed = ctx.topicsAsked * 19 + passenger.name.length * 7 + ctx.currentDistrictName.length * 3;

  // Returning passenger with conversation memory gets a personal, warm opener on first chat of the ride
  if (ctx.topicsAsked === 0 && ctx.memory && ctx.memory.ridesCount > 0) {
    const lastTopic = ctx.memory.lastTopics[ctx.memory.lastTopics.length - 1];
    if (lastTopic === 'food') {
      return {
        prompt: `Kaptan geçen seferki yemek sohbetimiz aklıma geldi de, ${destName} tarafında iyi bir Aspava ya da lokanta biliyor musun?`,
        followUpTopic: 'food',
        replyKey: 'opener_mem_food',
        choices: buildContextualChoices('food', passenger, { destinationName: destName, career: ctx.career, seed }),
      };
    }
    if (lastTopic === 'football') {
      return {
        prompt: `Kaptan geçen yolculukta futbol konuşmuştuk, bu hafta Başkent takımları ne yapar sence?`,
        followUpTopic: 'football',
        replyKey: 'opener_mem_football',
        choices: buildContextualChoices('football', passenger, { destinationName: destName, career: ctx.career, seed }),
      };
    }
    if (ctx.memory.lastMood === 'annoyed') {
      return {
        prompt: `Geçen sefer biraz ters düştük ama bak bugün yolumuz açık gibi. ${ctx.currentDistrictName} tarafından ${destName}'e keyifli gideriz değil mi?`,
        followUpTopic: 'traffic',
        replyKey: 'opener_mem_annoyed',
        choices: buildContextualChoices('traffic', passenger, { destinationName: destName, career: ctx.career, seed }),
      };
    }
  }

  // Personality + live Ankara context openers (varied, warm, zero repetition)
  const weatherLine =
    ctx.weather === 'snow_heavy'
      ? `Vay be, Ankara’da lapa lapa kar yağıyor! Çatılar, ağaçlar bembeyaz oldu — iyi ki kış lastiğin sağlam kaptan!`
      : ctx.weather === 'snow_light'
      ? `Hafif kar serpiştiriyor, Ankara’ya kar gerçekten çok yakışıyor! Arabanın içi de sıcacık maşallah.`
      : ctx.weather === 'fog'
      ? `Dışarısı göz gözü görmüyor sis basmış, senin gibi tecrübeli şoföre denk gelmek büyük şans.`
      : ctx.weather === 'rain'
      ? `Yağmur yağınca Ankara yolları bir başka parlıyor ama herkes acele ediyor sanki.`
      : ctx.weather === 'cloudy'
      ? `Hava biraz kapalı ama serin serin güzel, tam Ankara’nın klasik havası.`
      : ctx.weather === 'ayaz'
      ? `Dışarıda tam Ankara ayazı var, arabanın içi ilaç gibi geldi!`
      : `Bugün Ankara güneşi pırıl pırıl, bulvarlar ışıl ışıl — insanın yürüyüp çay içesi geliyor.`;

  const openersByPersonality: Record<string, CandidateReply[]> = {
    student: [
      {
        key: 'op_stu_1',
        text: `Abi vize haftası beynim yandı, ${destName} tarafına gidene kadar biraz kafa dağıtalım. Sen bu saatlerde hep ${ctx.currentDistrictName} civarında mısın?`,
        followUpTopic: 'work',
      },
      {
        key: 'op_stu_2',
        text: `Kaptan öğrenci bütçesiyle bir simit bir çay günü kurtarıyoruz valla. Sence Ankara'da en iyi gece Aspava'sı nerede?`,
        followUpTopic: 'food',
      },
    ],
    civil_servant: [
      {
        key: 'op_civ_1',
        text: `Şoför bey, evrak imzalamaktan gözüm şaşı oldu bugün! ${weatherLine} Sizde mesai nasıl gidiyor?`,
        followUpTopic: 'work',
      },
      {
        key: 'op_civ_2',
        text: `Eski Ankara'yı özlüyorum bazen; ${ctx.currentDistrictName} sokakları eskiden daha sakindi. Sence şehir çok mu değişti?`,
        followUpTopic: 'ankara',
      },
    ],
    retiree: [
      {
        key: 'op_ret_1',
        text: `Evladım, 1980'lerde Kızılay'da tramvay değil ama o eski sarı taksiler ne güzeldi! Sen kaç yıldır direksiyon sallıyorsun Ankara'da?`,
        followUpTopic: 'ankara',
      },
      {
        key: 'op_ret_2',
        text: `${weatherLine} Dizlerim bile Ankara havasını meteorolojiden iyi tahmin ediyor oğlum! Sen üşümüyor musun?`,
        followUpTopic: 'weather',
      },
    ],
    football_fan: [
      {
        key: 'op_fan_1',
        text: `Kaptan radyo açık mı, maç özeti var mı? Ankara takımları deyince kalbim hızlı atıyor! Sen hangi tarafı tutuyorsun la?`,
        followUpTopic: 'football',
      },
      {
        key: 'op_fan_2',
        text: `Gardaş ${destName}'e yetişelim de arkadaşlarla maç kritiği yapacağız! Maç akşamları ${ctx.currentDistrictName} fena oluyor değil mi?`,
        followUpTopic: 'football',
      },
    ],
    tourist: [
      {
        key: 'op_tou_1',
        text: `Merhaba kaptan! Ankara pencereden çok canlı görünüyor, ${ctx.currentDistrictName} harika! ${destName} civarında mutlaka denemem gereken bir Türk yemeği var mı?`,
        followUpTopic: 'food',
      },
      {
        key: 'op_tou_2',
        text: `Bu şehrin tarihi beni çok etkiledi! ${destName} sonrası önce Anıtkabir’e mi yoksa Ankara Kalesi’ne mi gitmeliyim sence?`,
        followUpTopic: 'ankara',
      },
    ],
    auntie: [
      {
        key: 'op_aun_1',
        text: `Ay oğlum, az önce pazardan çıktım fiyatlar uçmuş! ${destName}'e kadar iki laflayalım, senin evde yemek hazır mı akşam?`,
        followUpTopic: 'food',
      },
      {
        key: 'op_aun_2',
        text: `Maşallah ne temiz araban varmış evladım! ${weatherLine} Sen sıkı giyin üşütme sakın, tamam mı?`,
        followUpTopic: 'weather',
      },
    ],
    impatient: [
      {
        key: 'op_imp_1',
        text: `Kaptan saatime bakıp duruyorum, ${destName} toplantısına geç kalmamam lazım! Kestirme biliyorsun değil mi?`,
        followUpTopic: 'traffic',
      },
      {
        key: 'op_imp_2',
        text: `İyi ki yollar çok kilit değil bugün! Sence ${destName}'e kaç dakikada atarız kendimizi?`,
        followUpTopic: 'traffic',
      },
    ],
    night_owl: [
      {
        key: 'op_owl_1',
        text: `Kaptan gece mesaisi en güzel muhabbetlerin çıktığı saatler! ${ctx.currentDistrictName} ışıklarında bir Angara havası gider miydi?`,
        followUpTopic: 'music',
      },
      {
        key: 'op_owl_2',
        text: `Karnım zil çalıyor reis, ${destName}'e bırakınca gece çorbası mı Aspava mı yapsam kararsızım. Sen hangisini önerirsin?`,
        followUpTopic: 'food',
      },
    ],
    business: [
      {
        key: 'op_bus_1',
        text: `Bugün üç toplantı üst üste, sonunda ${destName} tarafına geçiyorum. ${ctx.career === 'tag' ? 'TAG uygulaması' : 'Sarı taksi'} işleri nasıl gidiyor bu hafta?`,
        followUpTopic: 'money',
      },
    ],
    artist: [
      {
        key: 'op_art_1',
        text: `Tunalı ve ${ctx.currentDistrictName} binalarının eski taş dokusuna bayılıyorum! Ankara'nın sende en sevdiğin köşesi neresi kaptan?`,
        followUpTopic: 'ankara',
      },
    ],
    default: [
      {
        key: 'op_def_1',
        text: `${weatherLine} ${destName} tarafına doğru giderken iki çift laf edelim kaptan, sende gün nasıl geçiyor?`,
        followUpTopic: 'work',
      },
      {
        key: 'op_def_2',
        text: `Kaptan ${ctx.currentDistrictName} yolları senden sorulur belli! Akşama bir Aspava mı yoksa sıcak bir çay mı çeker canın?`,
        followUpTopic: 'food',
      },
    ],
  };

  const pool = openersByPersonality[passenger.personality] ?? openersByPersonality.default;
  const picked = pickFresh(pool, seed, ctx.usedReplyKeys);
  const topic = picked.followUpTopic ?? 'ankara';

  return {
    prompt: picked.text,
    followUpTopic: topic,
    replyKey: picked.key,
    choices: buildContextualChoices(topic, passenger, {
      destinationName: destName,
      career: ctx.career,
      seed,
    }),
  };
}

/**
 * Infers the exact active conversation topic directly from the passenger's latest message
 * so offered driver response choices ALWAYS match what the passenger just said or asked!
 */
export function createDefaultCabinState(): RideCabinState {
  return {
    acOn: false,
    windowOpen: false,
    musicOn: false,
    musicVolume: 'off',
    quietRide: false,
    smoothDriveRequested: false,
  };
}

export function formatCabinStateLabel(type: PassengerRequestType, fulfilled: boolean): string {
  if (!fulfilled) {
    switch (type) {
      case 'ac':
        return 'Klima açılmadı';
      case 'window':
        return 'Cam açılmadı';
      case 'music':
        return 'Müzik açılmadı';
      case 'volume_down':
        return 'Ses kısılmadı';
      case 'quiet':
        return 'Sessiz istek reddedildi';
      case 'smooth_drive':
        return 'Sakin sürüş sözü verilmedi';
    }
  }
  switch (type) {
    case 'ac':
      return 'Klima açık';
    case 'window':
      return 'Cam aralandı';
    case 'music':
      return 'Müzik açık';
    case 'volume_down':
      return 'Ses kısıldı';
    case 'quiet':
      return 'Sessiz sürüş aktif';
    case 'smooth_drive':
      return 'Rahat sürüş modu';
  }
}

export function applyCabinRequestAction(
  cabin: RideCabinState,
  activeRequest: PassengerRequestState | null | undefined,
  action: PassengerRequestAction
): { cabin: RideCabinState; request: PassengerRequestState | null; statusLabel: string } {
  const nextCabin: RideCabinState = { ...cabin };
  const fulfilled = action.outcome === 'fulfill';

  if (fulfilled) {
    switch (action.type) {
      case 'ac':
        nextCabin.acOn = true;
        break;
      case 'window':
        nextCabin.windowOpen = true;
        break;
      case 'music':
        nextCabin.musicOn = true;
        nextCabin.musicVolume = 'normal';
        nextCabin.quietRide = false;
        break;
      case 'volume_down':
        nextCabin.musicOn = true;
        nextCabin.musicVolume = 'low';
        break;
      case 'quiet':
        nextCabin.quietRide = true;
        nextCabin.musicOn = false;
        nextCabin.musicVolume = 'off';
        break;
      case 'smooth_drive':
        nextCabin.smoothDriveRequested = true;
        break;
    }
  }

  let nextReq = activeRequest ? { ...activeRequest } : null;
  if (nextReq && nextReq.type === action.type) {
    nextReq.status = fulfilled ? 'fulfilled' : 'declined';
  }

  return {
    cabin: nextCabin,
    request: nextReq,
    statusLabel: formatCabinStateLabel(action.type, fulfilled),
  };
}

export function estimatePassengerAge(passenger: PassengerArchetype): number {
  if (passenger.personality === 'retiree') return 66;
  if (passenger.personality === 'auntie') return 58;
  if (passenger.portrait.age === 'senior') return 62;
  if (passenger.personality === 'student') return 21;
  if (passenger.portrait.age === 'young') return 24;
  if (passenger.personality === 'business' || passenger.personality === 'civil_servant' || passenger.personality === 'vip') {
    return 42;
  }
  return 35;
}

/**
 * Selects a culturally authentic, respectful Turkish form of address used by the DRIVER
 * when speaking to a passenger, accounting for driver age, passenger age, gender, personality & familiarity.
 * Strictly NEVER addresses older passengers as "kardeşim" or overly casual slang.
 */
export function resolveDriverAddressToPassenger(
  passenger: PassengerArchetype,
  driverAge = 36,
  memory?: PassengerMemoryEntry
): string {
  const pAge = estimatePassengerAge(passenger);
  const ageGap = pAge - driverAge; // positive => passenger is older than driver
  const isFemale = passenger.portrait.gender === 'f';
  const isFormal =
    passenger.personality === 'vip' ||
    passenger.personality === 'business' ||
    passenger.personality === 'civil_servant' ||
    passenger.isVip;
  const familiar = (memory?.ridesCount ?? 0) >= 2;

  if (pAge >= 55) {
    if (isFemale) return isFormal ? 'hanımefendi' : 'teyzecim';
    return isFormal ? 'beyefendi' : 'amca';
  }
  if (ageGap >= 7) {
    if (isFemale) return isFormal ? 'hanımefendi' : 'abla';
    return isFormal ? 'beyefendi' : 'abi';
  }
  if (isFormal && !familiar) {
    return isFemale ? 'hanımefendi' : 'beyefendi';
  }
  if (passenger.personality === 'student') {
    return 'hocam';
  }
  if (isFemale) {
    return ageGap >= 1 ? 'abla' : 'hanımefendi';
  }
  if (passenger.isTourist) {
    return 'dostum';
  }
  // Peer or younger informal male passenger in Ankara
  return familiar || Math.abs(ageGap) <= 6 ? 'gardaşım' : 'dostum';
}

/**
 * Selects a natural, respectful Turkish form of address used by the PASSENGER
 * when speaking to the driver, based on both ages, passenger personality & familiarity.
 */
export function resolvePassengerAddressToDriver(
  passenger: PassengerArchetype,
  driverAge = 36,
  memory?: PassengerMemoryEntry
): string {
  const pAge = estimatePassengerAge(passenger);
  const familiar = (memory?.ridesCount ?? 0) >= 2;

  if (passenger.personality === 'retiree') {
    return driverAge >= 52 ? 'kaptan bey' : 'evladım';
  }
  if (passenger.personality === 'auntie') {
    return driverAge >= 50 ? 'kaptan bey' : 'oğlum';
  }
  if (passenger.personality === 'business' || passenger.personality === 'civil_servant' || passenger.personality === 'vip') {
    return 'şoför bey';
  }
  if (passenger.isTourist) {
    return 'kaptan';
  }
  if (driverAge >= 52 && pAge <= 40) {
    return passenger.personality === 'student' ? 'amca' : 'ustam';
  }
  if (driverAge >= pAge + 8) {
    return 'abi';
  }
  if (pAge >= 55 && driverAge <= 42) {
    return 'evladım';
  }
  if (passenger.personality === 'student') {
    return driverAge >= 30 ? 'abi' : 'kaptan';
  }
  return familiar ? 'gardaşım' : 'kaptan';
}

function capitalizeTr(word: string): string {
  if (!word) return word;
  return word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1);
}

function isMessageUnclear(raw: string, norm: string): boolean {
  if (!norm || norm.length <= 1) return true;
  // Repeated same letter ("aaaa", "zzzz") or pure numbers without ride code context
  if (/^(.)\1{2,}$/.test(norm.replace(/\s+/g, ''))) return true;
  if (/^\d+$/.test(norm)) return true;
  const words = norm.split(' ').filter(Boolean);
  if (words.length === 0) return true;
  // Detect keyboard mash / gibberish: words with >= 4 letters containing zero vowels
  const hasVowellessGibberish = words.some((w) => w.length >= 4 && !/[aeiioouu]/.test(w));
  if (hasVowellessGibberish) return true;
  // Detect repeated consonant clusters impossible in Turkish ("asdf", "qwerty", "zxcv", "jkhl")
  const hasKeyMash = /(asdf|qwer|zxcv|hjkl|fghj|dfgh|cvbn|wert|rtyu|uiop|yuiop|bnm)/.test(norm);
  if (hasKeyMash) return true;
  // Pure punctuation/emoji with tiny leftover
  if (raw.trim().length > 0 && norm.length <= 2 && !['ne', 'he', 'ha', 'iy', 'ok', 'ya', 'yo', 'hi'].includes(norm)) {
    return true;
  }
  return false;
}

export function pickPassengerRequest(
  passenger: PassengerArchetype,
  ctx: {
    weather: WeatherMood;
    cabinState: RideCabinState;
    recentRequestTypes?: PassengerRequestType[];
    seed: number;
    driverAge?: number;
    memory?: PassengerMemoryEntry;
  }
): {
  type: PassengerRequestType;
  topic: string;
  promptText: string;
  choices: DialogueChoice[];
  initMusicForVolumeDown?: boolean;
} {
  const recent = new Set(ctx.recentRequestTypes ?? []);
  const pAddr = resolvePassengerAddressToDriver(passenger, ctx.driverAge ?? 36, ctx.memory);
  const pAddrCap = capitalizeTr(pAddr);
  const byPersonality: Record<string, PassengerRequestType[]> = {
    business: ['quiet', 'ac', 'volume_down', 'smooth_drive'],
    civil_servant: ['quiet', 'smooth_drive', 'ac', 'volume_down'],
    retiree: ['smooth_drive', 'window', 'quiet', 'ac'],
    auntie: ['window', 'smooth_drive', 'ac', 'music'],
    student: ['music', 'window', 'ac', 'volume_down'],
    football_fan: ['music', 'window', 'ac', 'smooth_drive'],
    night_owl: ['music', 'quiet', 'window', 'volume_down'],
    impatient: ['ac', 'quiet', 'volume_down', 'window'],
    tourist: ['ac', 'window', 'music', 'smooth_drive'],
  };
  let pool: PassengerRequestType[] = [
    ...(byPersonality[passenger.personality] ?? ['ac', 'window', 'music', 'volume_down', 'quiet', 'smooth_drive']),
  ];

  // Weather-aware pruning so requests always feel grounded in Ankara's weather
  if (ctx.weather === 'rain' || ctx.weather === 'ayaz') {
    pool = pool.filter((t) => t !== 'window');
    if (!pool.includes('ac')) pool.unshift('ac');
  }

  // Filter out features already fulfilled in cabin
  pool = pool.filter((t) => {
    if (t === 'ac' && ctx.cabinState.acOn) return false;
    if (t === 'window' && ctx.cabinState.windowOpen) return false;
    if (t === 'music' && ctx.cabinState.musicOn) return false;
    if (t === 'quiet' && ctx.cabinState.quietRide) return false;
    if (t === 'smooth_drive' && ctx.cabinState.smoothDriveRequested) return false;
    return true;
  });
  if (pool.length === 0) pool = ['ac', 'music', 'quiet', 'smooth_drive'];

  const nonRecent = pool.filter((t) => !recent.has(t));
  const candidates = nonRecent.length > 0 ? nonRecent : pool;
  const type = candidates[Math.abs(ctx.seed) % candidates.length];

  const isCold = ctx.weather === 'ayaz' || ctx.weather === 'rain';
  const promptPool: Record<PassengerRequestType, string[]> = {
    ac: isCold
      ? [
          `${pAddrCap} dışarıda tam Ankara ayazı var, klimayı hafif sıcağa açabilir misin zahmet olmazsa?`,
          `${pAddrCap} içerisi biraz serin olmuş, klimayı ılık açsan ellerimiz ısınsa olur mu?`,
        ]
      : [
          `${pAddrCap} içerisi biraz sıcakladı sanki, klimayı açabilir misin zahmet olmazsa?`,
          `Pardon ${pAddr}, hava bunaltıcı bugün — klimayı hafif serinliğe alabilir misin?`,
        ],
    window: [
      `${pAddrCap} içerisi biraz havasız kalmış, camı hafifçe aralayabilir misin temiz Ankara havası gelsin?`,
      `Zahmet olmazsa camı biraz açabilir misin ${pAddr}, şöyle esinti gelsin?`,
    ],
    music: [
      `${pAddrCap} yol akarken arkadan hafif bir müzik ya da Angara havası açar mısın?`,
      `Radyodan keyifli bir şarkı açabilir misin ${pAddr}, yol çabuk geçsin?`,
    ],
    volume_down: [
      `${pAddrCap} müziğin sesi biraz yüksek kalmış, azıcık kısabilir misin başım ağrıdı da?`,
      `${pAddrCap} radyonun sesini biraz kısabilir misin, telefondan bir mesaj dinleyeceğim?`,
    ],
    quiet: [
      `${pAddrCap} bugün kafam çok yorgun, mümkünse müziği kapatıp sessiz sakin gidebilir miyiz?`,
      `Kusura bakma ${pAddr}, biraz başım ağrıyor — yol boyunca sessiz bir yolculuk yapabilir miyiz?`,
    ],
    smooth_drive: [
      `${pAddrCap} senden ricam biraz sakin ve rahat sürelim, ani fren ve sert dönüş olmasın olur mu?`,
      `${pAddrCap} hiç acelem yok, çukura tümseğe dikkat ederek pamuk gibi rahat gidelim olur mu?`,
    ],
  };

  const variants = promptPool[type];
  const promptText = variants[Math.abs(ctx.seed + passenger.name.length) % variants.length];
  return {
    type,
    topic: `req_${type}`,
    promptText,
    choices: buildRequestChoices(type, passenger, {
      seed: ctx.seed,
      driverAge: ctx.driverAge,
      memory: ctx.memory,
    }),
    initMusicForVolumeDown: type === 'volume_down' && !ctx.cabinState.musicOn,
  };
}

export function buildRequestChoices(
  type: PassengerRequestType,
  passenger: PassengerArchetype,
  opts: { seed: number; driverAge?: number; memory?: PassengerMemoryEntry }
): DialogueChoice[] {
  const { seed } = opts;
  const dAddr = resolveDriverAddressToPassenger(passenger, opts.driverAge ?? 36, opts.memory);
  const pAddr = resolvePassengerAddressToDriver(passenger, opts.driverAge ?? 36, opts.memory);
  const map: Record<PassengerRequestType, DialogueChoice[]> = {
    ac: [
      {
        id: `req_ac_yes1_${seed}`,
        label: `Tabii ${dAddr}, hemen klimayı açıyorum — içerisi mis gibi olsun!`,
        tone: 'friendly',
        reply: `Oh be, çok sağ ol ${pAddr}! Hemen fark etti valla, eline sağlık!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'ankara',
        requestAction: { type: 'ac', outcome: 'fulfill' },
      },
      {
        id: `req_ac_yes2_${seed}`,
        label: `Baş üstüne ${dAddr}, klimayı tam kıvamına ayarlıyorum.`,
        tone: 'ankara',
        reply: `Eyvallah ${pAddr}, işte Ankara esnafı nezaketi budur!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'weather',
        requestAction: { type: 'ac', outcome: 'fulfill' },
      },
      {
        id: `req_ac_no_${seed}`,
        label: `Kusura bakmayın ${dAddr}, yakıt yakıyor diye klimayı açmıyorum.`,
        tone: 'grumpy',
        reply:
          passenger.personality === 'impatient'
            ? `Yapma be ${pAddr}, bu havada klimasız gidilir mi!`
            : `Peki ${pAddr}, yapacak bir şey yok ama biraz bunaldım doğrusu...`,
        moodAfter: 'annoyed',
        satisfactionDelta: -10,
        followUpTopic: 'comfort',
        requestAction: { type: 'ac', outcome: 'decline' },
      },
    ],
    window: [
      {
        id: `req_win_yes1_${seed}`,
        label: `Hemen camı aralıyorum ${dAddr}, temiz Ankara havası dolsun içeri!`,
        tone: 'friendly',
        reply: `Oh dünya varmış ${pAddr}! Temiz hava iyi geldi valla, çok teşekkürler!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'ankara',
        requestAction: { type: 'window', outcome: 'fulfill' },
      },
      {
        id: `req_win_yes2_${seed}`,
        label: `Tabii ${dAddr}, istediğin kadar açıyorum camı.`,
        tone: 'ankara',
        reply: `Eyvallah ${pAddr}, eline sağlık — böyle ferah ferah gidelim!`,
        moodAfter: 'happy',
        satisfactionDelta: 9,
        followUpTopic: 'weather',
        requestAction: { type: 'window', outcome: 'fulfill' },
      },
      {
        id: `req_win_no_${seed}`,
        label: 'Camı açmayalım şimdi, içeri toz ve gürültü doluyor.',
        tone: 'grumpy',
        reply: `Peki ${pAddr}, biraz havasız kaldım ama nasıl istersen...`,
        moodAfter: 'annoyed',
        satisfactionDelta: -8,
        followUpTopic: 'comfort',
        requestAction: { type: 'window', outcome: 'decline' },
      },
    ],
    music: [
      {
        id: `req_mus_yes1_${seed}`,
        label: `Hemen arkadan hafif bir Angara havası açıyorum ${dAddr}, keyfimiz gelsin!`,
        tone: 'ankara',
        reply: `İşte bu be ${pAddr}! Hafif müzikle Başkent yolları su gibi akıyor valla!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'ankara',
        requestAction: { type: 'music', outcome: 'fulfill' },
      },
      {
        id: `req_mus_yes2_${seed}`,
        label: `Tabii ${dAddr}, radyodan güzel bir nostalji kanalı açıyorum hemen.`,
        tone: 'friendly',
        reply: `Bayılırım ${pAddr}! Eski şarkılar Ankara sokaklarına acayip yakışıyor, sağ olasın!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'food',
        requestAction: { type: 'music', outcome: 'fulfill' },
      },
      {
        id: `req_mus_no_${seed}`,
        label: 'Radyo açmıyorum, benim dikkatim dağılıyor.',
        tone: 'grumpy',
        reply: `Anladım ${pAddr}, sessiz gideriz o zaman ne yapalım...`,
        moodAfter: 'neutral',
        satisfactionDelta: -6,
        followUpTopic: 'comfort',
        requestAction: { type: 'music', outcome: 'decline' },
      },
    ],
    volume_down: [
      {
        id: `req_vol_yes1_${seed}`,
        label: `Kusura bakmayın ${dAddr}, hemen sesi iyice kısıyorum!`,
        tone: 'friendly',
        reply: `Çok sağ olasın ${pAddr}, tam kıvamında oldu şimdi — kafa dinledim valla!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'ankara',
        requestAction: { type: 'volume_down', outcome: 'fulfill' },
      },
      {
        id: `req_vol_yes2_${seed}`,
        label: `Tabii ${dAddr}, arkadan fısıltı gibi çalsın yeter.`,
        tone: 'ankara',
        reply: `Eyvallah ${pAddr}, ince düşüncen için teşekkürler!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'work',
        requestAction: { type: 'volume_down', outcome: 'fulfill' },
      },
      {
        id: `req_vol_no_${seed}`,
        label: 'Şu şarkı çok güzel, bitene kadar böyle kalsın.',
        tone: 'grumpy',
        reply: `Ya ${pAddr} başım ağrıyor dedim ama... Neyse çabuk varalım bari.`,
        moodAfter: 'annoyed',
        satisfactionDelta: -11,
        followUpTopic: 'comfort',
        requestAction: { type: 'volume_down', outcome: 'decline' },
      },
    ],
    quiet: [
      {
        id: `req_qui_yes1_${seed}`,
        label: `Tabii ${dAddr}, hiç merak etmeyin — müziği kapatıp sessiz sakin götürüyorum.`,
        tone: 'friendly',
        reply: `Çok teşekkürler ${pAddr}, gerçekten ilaç gibi geldi bu anlayışın. Ben biraz dinleneyim, hayırlı sürüşler.`,
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'quiet_ack',
        requestAction: { type: 'quiet', outcome: 'fulfill' },
      },
      {
        id: `req_qui_yes2_${seed}`,
        label: `Baş üstüne ${dAddr}, çıt çıkarmadan sakin sakin varalım.`,
        tone: 'ankara',
        reply: `Allah razı olsun ${pAddr}, kafamı dinleyeyim biraz — inince helalleşiriz.`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'quiet_ack',
        requestAction: { type: 'quiet', outcome: 'fulfill' },
      },
      {
        id: `req_qui_no_${seed}`,
        label: 'Sessiz yol hiç geçmiyor ya, biraz muhabbet edelim işte!',
        tone: 'grumpy',
        reply: `Keşke biraz dinlenebilseydim ${pAddr}, gerçekten çok yorgundum...`,
        moodAfter: 'annoyed',
        satisfactionDelta: -11,
        followUpTopic: 'comfort',
        requestAction: { type: 'quiet', outcome: 'decline' },
      },
    ],
    smooth_drive: [
      {
        id: `req_smt_yes1_${seed}`,
        label: `Hiç merak etmeyin ${dAddr}, pamuk gibi yumuşak ve güvenli sürüyorum.`,
        tone: 'friendly',
        reply: `Çok sağ olasın ${pAddr}! Senin gibi dikkatli şoföre gönül rahatlığıyla biniliyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'ankara',
        requestAction: { type: 'smooth_drive', outcome: 'fulfill' },
      },
      {
        id: `req_smt_yes2_${seed}`,
        label: `Baş üstüne ${dAddr}, ani fren yok — sakin sakin ulaştırıyorum.`,
        tone: 'ankara',
        reply: `Eyvallah ${pAddr}! Sağ salim sarsılmadan varalım, bahşişin benden!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'work',
        requestAction: { type: 'smooth_drive', outcome: 'fulfill' },
      },
      {
        id: `req_smt_no_${seed}`,
        label: 'Ankara trafiğinde öyle çok yavaş gidilmez, bildiğim gibi sürerim.',
        tone: 'grumpy',
        reply: `Aman ${pAddr}, yine de dikkat et lütfen — sarsılmaktan hiç hoşlanmıyorum.`,
        moodAfter: 'annoyed',
        satisfactionDelta: -9,
        followUpTopic: 'comfort',
        requestAction: { type: 'smooth_drive', outcome: 'decline' },
      },
    ],
  };
  return map[type];
}

/**
 * Infers the exact active conversation topic directly from the passenger's latest message
 * so offered driver response choices ALWAYS match what the passenger just said or asked!
 */
/**
 * Infers the exact active conversation topic directly from the NPC's latest message
 * so offered player response choices ALWAYS match what the NPC just said or asked!
 * Never falls back to unrelated Ankara neighborhoods unless the caller passes 'ankara'
 * or the NPC explicitly discussed Ankara districts/landmarks.
 */
export function inferTopicFromPassengerText(text: string, fallback = 'work'): string {
  const norm = normalizeTr(text);
  if (hasAny(norm, ['klimayi ac', 'klima acar', 'klimayi bir', 'serinlige alir', 'sicaga acar', 'ilik acar'])) return 'req_ac';
  if (hasAny(norm, ['cami hafif', 'cami biraz', 'cami acar', 'cami arala'])) return 'req_window';
  if (hasAny(norm, ['sesini biraz kis', 'sesi biraz yuksek', 'azicik kis'])) return 'req_volume_down';
  if (hasAny(norm, ['sessiz sakin gidebilir', 'sessiz bir yolculuk', 'dinleneyim'])) return 'req_quiet';
  if (hasAny(norm, ['ani fren', 'pamuk gibi rahat', 'sakin ve rahat surelim'])) return 'req_smooth_drive';
  if (hasAny(norm, ['polis', '155', 'memur', 'devriye', 'emniyet', 'tutanak', 'asayis'])) return 'police';
  if (hasAny(norm, ['dugun', 'konvoy', 'gelin', 'damat', 'misket', 'taki'])) return 'wedding';
  if (hasAny(norm, ['konser', 'cso', 'congresium', 'sahne', 'bilet'])) return 'concert';
  if (hasAny(norm, ['bayram', 'baklava', 'tatil', 'ziyaret', '29 ekim', '23 nisan', 'cumhuriyet'])) return 'holiday';
  if (hasAny(norm, ['pazarlik', 'yuvarlayalim', 'anlasalim', 'olur mu', 'sabit ucret'])) return 'negotiation';

  const mentionsAirportOrHotel = hasAny(norm, ['esenboga', 'ucak', 'ucus', 'valiz', 'havalimani', 'terminal', 'otel']);
  const mentionsEarningsOrTips = hasAny(norm, [
    'bahsis', 'ucret', 'taksimetre', 'plaka', 'kira', 'masraf', 'pahali', 'ekonomi', 'para',
    'fiyat', 'kazanc', 'bereketli', 'karli', 'bonus', 'talep', 'kademe', 'elmas', 'kasa', 'cebin', 'piyango', 'tarife',
  ]);
  if (mentionsAirportOrHotel && mentionsEarningsOrTips) return 'airport_earnings';
  if (mentionsAirportOrHotel) return 'airport';
  if (mentionsEarningsOrTips) return 'money';

  if (hasAny(norm, ['unutulan', 'unutmus', 'emanet', 'cuzdan', 'telefonunu', 'yildiz', 'puan', 'mudavim', 'yorum', 'kod', 'iptal', 'telsiz', 'vip', 'musteri', 'yolcu'])) {
    return 'customers';
  }
  if (hasAny(norm, ['ostim', 'tamir', 'hasar', 'bakim', 'motor', 'lastik', 'jant', 'araba', 'arac', 'sedan', 'model', 'konfor sinifi', 'premium', 'fren', 'kaporta'])) {
    return 'vehicle';
  }
  if (hasAny(norm, ['aile', 'cocuk', 'torun', 'anne', 'baba', 'esim', 'hanim', 'evde', 'akraba', 'komsu'])) {
    return 'family';
  }
  if (hasAny(norm, ['futbol', 'mac', 'stad', 'tribun', 'sampiyon', 'derbi', 'gol', 'takim', 'skor', 'ankaragucu', 'genclerbirligi', 'alkaralar', 'gecekondu'])) return 'football';
  if (hasAny(norm, ['aspava', 'simit', 'cay', 'kahve', 'yemek', 'durum', 'helva', 'corba', 'lokanta', 'acik', 'tok', 'kahvalti', 'borek', 'pide', 'semaver'])) return 'food';
  if (hasAny(norm, ['muzik', 'sarki', 'radyo', 'turku', 'angara havasi', 'baglari', 'dinle', '90 lar', 'ritim'])) return 'music';
  if (hasAny(norm, ['ayaz', 'hava', 'soguk', 'yagmur', 'kar', 'gunes', 'usut', 'sicacik', 'kalorifer', 'klima', 'mevsim'])) return 'weather';
  if (hasAny(norm, ['trafik', 'kestirme', 'yetis', 'toplanti', 'acele', 'kirmizi', 'isik', 'hizli', 'yavas', 'radar', 'direksiyon', 'serit', 'yollar'])) return 'traffic';
  if (hasAny(norm, ['mesai', 'vardiya', 'evrak', 'vize', 'sinav', 'okul', 'is ', 'patron', 'izin', 'yorgun', 'kac yildir', 'saat', 'sefer', 'durak', 'saban', 'cemil', 'fikret', 'murat'])) return 'work';
  if (hasAny(norm, ['rahat', 'konfor', 'temiz', 'sarsil', 'sikint', 'kusura bakma', 'ayip', 'sinir', 'geril'])) return 'comfort';
  if (hasAny(norm, ['merhaba', 'selam', 'hos bulduk', 'kolay gelsin', 'nasilsin', 'naber', 'tanis'])) return 'greeting';
  if (hasAny(norm, ['kizilay', 'tunali', 'anitkabir', 'atakule', 'kale', 'ulus', 'kugulu', 'semt', 'mahalle', 'ankara', 'baskent'])) return 'ankara';
  return fallback;
}

/**
 * Generates a natural passenger-voice greeting continuation strictly from the passenger's perspective
 * (NEVER sounds like the driver speaking!) matched to the passenger's personality.
 */
export function buildPersonalityGreetingTail(
  passenger: PassengerArchetype,
  destName: string,
  career: CareerMode
): string {
  const vehWord = career === 'tag' ? 'araç' : 'taksi';
  switch (passenger.personality) {
    case 'retiree':
      return ` Sağ olasın evladım, ${destName} tarafına sakin sakin gidelim. Sen kaç yıldır direksiyon başındasın?`;
    case 'auntie':
      return ` Ay sağ olasın oğlum, maşallah ne temiz ${vehWord} varmış! ${destName} yolunda sende işler nasıl gidiyor?`;
    case 'civil_servant':
      return ` Teşekkürler şoför bey, ${destName} tarafına doğru geçelim. Bugün Ankara trafiği nasıl sizce?`;
    case 'student':
      return ` Eyvallah abi, ${destName} tarafına yetişelim. Bu saatlerde Ankara sokakları nasıl akıyor?`;
    case 'football_fan':
      return ` Eyvallah kaptanım, ${destName} yolumuz açık olsun! Bu hafta Başkent takımları ne yapar sence?`;
    case 'impatient':
      return ` Tamamdır kaptan, ${destName} tarafına kestirmeden seri ama güvenli geçelim olur mu?`;
    case 'tourist':
      return ` Çok teşekkürler kaptan! ${destName} yolunda Ankara’da mutlaka görmem gereken bir yer var mı?`;
    case 'business':
      return ` Teşekkürler kaptan, ${destName} tarafına geçiyoruz. Bu hafta ${career === 'tag' ? 'TAG' : 'taksi'} mesaisi nasıl gidiyor?`;
    case 'night_owl':
      return ` Eyvallah kaptan, ${destName} tarafına doğru süzülelim. Yolda kısık seste bir müzik açar mısın?`;
    default:
      return ` Eyvallah kaptan, kolay gelsin! ${destName} tarafına doğru geçerken sende gün nasıl gidiyor?`;
  }
}

/**
 * Dedicated driver-to-driver / stand-manager contextual choices (Niyazi Abi, Şaban, Cemil, Fikret Abi,
 * Murat, Kaan, Elif, Kerem Abi). Every single option directly responds to the NPC's latest topic
 * with ZERO passenger-ride lines and ZERO random jumps to Ankara neighborhoods!
 */
function buildColleagueContextualChoices(
  topic: string,
  colleague: PassengerArchetype,
  opts: { destinationName: string; career: CareerMode; seed: number; driverAge?: number; memory?: PassengerMemoryEntry; speakerRole: 'colleague' | 'stand_manager' }
): DialogueChoice[] {
  const { career, seed, speakerRole } = opts;
  const v = Math.abs(seed) % 2;
  const dAddr = resolveDriverAddressToPassenger(colleague, opts.driverAge ?? 36, opts.memory);
  const pAddr = resolvePassengerAddressToDriver(colleague, opts.driverAge ?? 36, opts.memory);
  const isTag = career === 'tag';
  const isNiyazi = speakerRole === 'stand_manager';

  const bank: Record<string, DialogueChoice[]> = {
    airport_earnings: v === 0
      ? [
          {
            id: `col_ae1_${seed}`,
            label: `Aynen ${dAddr}, Esenboğa ve otel transferleri hem temiz kazandırıyor hem bahşişi güzel.`,
            tone: 'friendly',
            reply: `Kesinlikle ${pAddr}! Bagaja yardım edip sakin sürünce gelen misafirler hem güzel bahşiş bırakıyor hem tekrar arıyor.`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: 'airport_earnings',
          },
          {
            id: `col_ae2_${seed}`,
            label: `Sen bugün Esenboğa hattından kaç sefer çıkardın ${dAddr}?`,
            tone: 'ankara',
            reply: isNiyazi
              ? `Duraktan sabahtan beri üç Esenboğa uçuşu verdik ${pAddr}, akşam inişleri daha da hareketli olacak!`
              : `Sabah iki havalimanı bir de Çankaya otel yaptım ${pAddr}, tek seferde neredeyse yarım vardiya çıktı!`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'airport_earnings',
          },
          {
            id: `col_ae3_${seed}`,
            label: isTag
              ? `Uygulamada talep bölgesiyle birleşince havalimanı tarifesi iyice yükseliyor.`
              : `Yakıt masrafını çıkarınca bile Esenboğa seferi kasayı rahatlatıyor.`,
            tone: 'friendly',
            reply: `Doğru hesap ${pAddr}, uzun yolda boş dönmemeye bakarsan günün en kârlı işi o oluyor!`,
            moodAfter: 'smug',
            satisfactionDelta: 10,
            followUpTopic: 'money',
          },
        ]
      : [
          {
            id: `col_ae4_${seed}`,
            label: `Havalimanı yolcuları genelde dakik oluyor, uçağa yetişince çok teşekkür ediyorlar.`,
            tone: 'friendly',
            reply: `Aynen ${pAddr}! Zamanında terminale bırakınca 5 yıldız da geliyor, yüzler de gülüyor.`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'customers',
          },
          {
            id: `col_ae5_${seed}`,
            label: `Otel kapılarında bugün hareket nasıl, sıraya girmeye değer mi ${dAddr}?`,
            tone: 'ankara',
            reply: `Özellikle öğleden sonra iş çıkışı ve akşam uçuşları öncesi otel önleri çok bereketli oluyor ${pAddr}.`,
            moodAfter: 'smug',
            satisfactionDelta: 10,
            followUpTopic: 'airport_earnings',
          },
          {
            id: `col_ae6_${seed}`,
            label: `Benim aracın bagajı ve konforu havalimanı işlerine birebir.`,
            tone: 'friendly',
            reply: `Konforlu araç büyük avantaj ${pAddr}, uzun yolda yolcu rahat edince puan da kazanç da artıyor!`,
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'vehicle',
          },
        ],
    airport: [
      {
        id: `col_air1_${seed}`,
        label: `Esenboğa hattı bugün açık mı ${dAddr}, uçuş yoğunluğu nasıl?`,
        tone: 'friendly',
        reply: `Sabah inişleri bayağı yoğundu ${pAddr}, terminal önü hareketli — iyi kazanç çıkıyor oradan.`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'airport_earnings',
      },
      {
        id: `col_air2_${seed}`,
        label: `Valizli havalimanı misafirleri sakin sürüşe çok dikkat ediyor.`,
        tone: 'ankara',
        reply: `Aynen öyle ${pAddr}, ani fren yapmadan ulaştırınca hem bahşiş hem de yüksek yıldız geliyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'airport_earnings',
      },
      {
        id: `col_air3_${seed}`,
        label: isNiyazi ? `Yeni Esenboğa çağrısı düşerse telsizden bana pasla ${dAddr}!` : `Dönüşte de şehir merkezine yolcu bulursak değme keyfimize.`,
        tone: 'friendly',
        reply: isNiyazi
          ? `Sözüm söz ${pAddr}, ilk uçuş çağrısı senin telsize düşecek!`
          : `Kesinlikle ${pAddr}, iki yönlü dolu gelince mesainin tadı bambaşka oluyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'money',
      },
    ],
    money: v === 0
      ? [
          {
            id: `col_mn1_${seed}`,
            label: isTag
              ? `Çok şükür ${dAddr}, talep bölgelerini ve günlük bonusu yakalayınca kasa güzel doluyor.`
              : `Çok şükür ${dAddr}, yakıt ve bakımı çıkarınca yine güzel ekmek kalıyor.`,
            tone: 'friendly',
            reply: `Allah bereket versin ${pAddr}! Düzenli çalışıp masrafları kontrol eden şoför sonunda kendi işini bile büyütüyor.`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: 'money',
          },
          {
            id: `col_mn2_${seed}`,
            label: `Senin bu hafta kazançlar ve bahşişler nasıl gidiyor ${dAddr}?`,
            tone: 'ankara',
            reply: `Fena değil ${pAddr}, her yolcu bahşiş bırakmasa da efendi davranınca uzun seferler kasayı kurtarıyor!`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'customers',
          },
          {
            id: `col_mn3_${seed}`,
            label: `Biriktirip daha üst sınıf bir araç ya da Ankara’da kendi evimi almayı hedefliyorum.`,
            tone: 'friendly',
            reply: `Helal olsun ${pAddr}, güzel hedef! İyi bir araba hem konforu hem de VIP sefer kazancını ikiye katlar.`,
            moodAfter: 'smug',
            satisfactionDelta: 12,
            followUpTopic: 'vehicle',
          },
        ]
      : [
          {
            id: `col_mn4_${seed}`,
            label: isTag
              ? `Komisyonsuz net sabit ücret ve kademe primi işi bayağı keyifli yapıyor.`
              : `Kendi 06 T plakanı ve durağını kurunca giderler de ciddi azalıyor.`,
            tone: 'ankara',
            reply: `Kesinlikle ${pAddr}! Sabırlı birikimle şoförlükten patronluğa yürümek en akıllıca plan.`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: 'work',
          },
          {
            id: `col_mn5_${seed}`,
            label: `Bugün kazanç açısından en bereketli saatler hangileri sence ${dAddr}?`,
            tone: 'friendly',
            reply: `Sabah işe gidiş ve akşam 17 sonrası müthiş hareketli ${pAddr}, bir de havalimanı düşerse tadından yenmez!`,
            moodAfter: 'smug',
            satisfactionDelta: 10,
            followUpTopic: 'airport_earnings',
          },
          {
            id: `col_mn6_${seed}`,
            label: `Masraflar artsa da aracın bakımını aksatmamak lazım.`,
            tone: 'friendly',
            reply: `Çok doğru ${pAddr}, OSTİM’de zamanında bakım yaptırırsan yolda kalıp büyük masraf çıkarmaz.`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'vehicle',
          },
        ],
    customers: v === 0
      ? [
          {
            id: `col_cu1_${seed}`,
            label: `Doğru söylüyorsun ${dAddr}, güler yüzlü karşılayınca yolcular da 5 yıldız verip teşekkür ediyor.`,
            tone: 'friendly',
            reply: `Aynen ${pAddr}! İyi puan toplayınca hem müdavim müşteriler artıyor hem de VIP çağrılar daha sık geliyor.`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: 'customers',
          },
          {
            id: `col_cu2_${seed}`,
            label: `Unutulan telefon ya da cüzdan çıkarsa hemen geri götürmek en doğrusu.`,
            tone: 'ankara',
            reply: `Helal olsun ${pAddr}, dürüstlük bu mesleğin şerefi! Geçen emanet götürdüm, yolcu teşekkür edip güzel ödül verdi.`,
            moodAfter: 'happy',
            satisfactionDelta: 13,
            followUpTopic: 'customers',
          },
          {
            id: `col_cu3_${seed}`,
            label: `Bazen huysuz ya da pazarlıkçı yolcu çıkıyor ama tatlı dille çözülüyor.`,
            tone: 'friendly',
            reply: `Aynen öyle ${pAddr}, sinirlenmeden konuşunca çoğu sakinleşiyor — baktın uzuyor, 155 polis ekibi zaten huzurla çözüyor.`,
            moodAfter: 'smug',
            satisfactionDelta: 11,
            followUpTopic: 'police',
          },
        ]
      : [
          {
            id: `col_cu4_${seed}`,
            label: isTag
              ? `4 haneli doğrulama kodunu her binişte kontrol ediyorum, kafa rahat oluyor.`
              : `Telsizden gelen müdavim müşterilerle sohbet etmek vardiya yorgunluğunu alıyor.`,
            tone: 'friendly',
            reply: `İşini titiz yapınca müşteri hemen fark ediyor ${pAddr}, o yüzden puanın yüksek kalıyor!`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: 'customers',
          },
          {
            id: `col_cu5_${seed}`,
            label: `Bugün seni güldüren ya da şaşırtan bir yolcu denk geldi mi ${dAddr}?`,
            tone: 'funny',
            reply: `Gelmez mi ${pAddr}! Az önce biri Ankara’ya ilk kez gelmiş, Aspava’yı sokak adı sanıp oraya gidelim dedi, gülüşerek anlattım!`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'food',
          },
          {
            id: `col_cu6_${seed}`,
            label: `Yolcu sessizlik isterse ya da klima aç derse hemen ayarlıyorum.`,
            tone: 'friendly',
            reply: `En ince detay o zaten ${pAddr}, yolcu rahat etti mi bahşişi de yorumu da güzel oluyor.`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'money',
          },
        ],
    vehicle: [
      {
        id: `col_vh1_${seed}`,
        label: `Aracı temiz ve bakımlı tutunca hem sürüş rahat hem yolcu memnun kalıyor ${dAddr}.`,
        tone: 'friendly',
        reply: `Çok doğru ${pAddr}! Hasar birikmeden OSTİM sanayide elden geçirmek hem ucuz hem güvenli oluyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'vehicle',
      },
      {
        id: `col_vh2_${seed}`,
        label: `Galerideki üst sınıf araçlara göz koydum, konfor ve VIP seferler için şart.`,
        tone: 'ankara',
        reply: `Yakışır ${pAddr}! Üst segment araba aldın mı bir de özel 06 plaka taktın mı bütün şehir dönüp bakar!`,
        moodAfter: 'smug',
        satisfactionDelta: 11,
        followUpTopic: 'money',
      },
      {
        id: `col_vh3_${seed}`,
        label: `Senin araç nasıl gidiyor ${dAddr}, yakıt ya da bakım masrafı yoruyor mu?`,
        tone: 'friendly',
        reply: `Çok şükür tıkır tıkır çalışıyor ${pAddr}, sakin sürüp ani fren yapmayınca masrafı da az çıkıyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'work',
      },
    ],
    family: [
      {
        id: `col_fm1_${seed}`,
        label: `Çok şükür evdekiler iyi ${dAddr}, akşam sağ salim eve dönünce bütün yorgunluk bitiyor.`,
        tone: 'friendly',
        reply: `Allah huzurunuzu bozmasın ${pAddr}, bunca koşturmaca zaten ailemizin yüzü gülsün diye!`,
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'family',
      },
      {
        id: `col_fm2_${seed}`,
        label: `Senin evdekiler nasıl ${dAddr}, çoluk çocuk iyiler inşallah?`,
        tone: 'friendly',
        reply: `Sağ olasın ${pAddr}, şükür iyiler — hafta sonu fırsat bulursak beraber parkta çay içmeye çıkacağız.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'food',
      },
      {
        id: `col_fm3_${seed}`,
        label: `Ankara’da kendi evimizi alıp düzeni iyice oturtmak için çalışıyoruz.`,
        tone: 'ankara',
        reply: `Allah gönlüne göre versin ${pAddr}, kendi evinden mesaiye çıkıp dönmenin keyfi bambaşka!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'money',
      },
    ],
    football: [
      {
        id: `col_fb1_${seed}`,
        label: `Bu hafta Başkent takımları taraftarı sevindirir bence ${dAddr}!`,
        tone: 'ankara',
        reply: `İnşallah ${pAddr}! Maç günleri stadyum hattı hem çok keyifli hem de bol kazançlı oluyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'football',
      },
      {
        id: `col_fb2_${seed}`,
        label: `Ankaragücü de Gençlerbirliği de bu şehrin ruhu, derbi günü tribünler şenleniyor.`,
        tone: 'friendly',
        reply: `Aynen öyle ${pAddr}, atkılı taraftarları stada taşırken araba içi tam maç havasına giriyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'customers',
      },
      {
        id: `col_fb3_${seed}`,
        label: `Maç çıkışı trafik biraz sıkışıyor ama kestirmelerden rahat çıkarız.`,
        tone: 'smug' as DialogueChoice['tone'],
        reply: `Bizim işimiz o zaten ${pAddr}, stadyum çıkışında yan yollardan akıp gideriz!`,
        moodAfter: 'smug',
        satisfactionDelta: 10,
        followUpTopic: 'traffic',
      },
    ],
    food: [
      {
        id: `col_fd1_${seed}`,
        label: `Bir bardak taze demli çay ve çıtır Ankara simidi üstüne yok ${dAddr}!`,
        tone: 'friendly',
        reply: `Kesinlikle ${pAddr}! Semaver sıcakken iki yudum çay içtin mi bütün direksiyon yorgunluğu dağılıyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'food',
      },
      {
        id: `col_fd2_${seed}`,
        label: `Mesai bitince güzel bir Aspava’da soslu dürüm ve irmik helvası hak ettik!`,
        tone: 'ankara',
        reply: `Ağzımı sulandırdın ${pAddr}! Akşam vardiya sonrası denk gelirsek çaylar benden olsun!`,
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'work',
      },
      {
        id: `col_fd3_${seed}`,
        label: `Ben çayımı hızlıca içip hemen yeni seferlere çıkayım, iş bekler.`,
        tone: 'friendly',
        reply: `Hayırlı işler ${pAddr}, bereketli ve kazasız seferler dilerim!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'work',
      },
    ],
    traffic: [
      {
        id: `col_tr1_${seed}`,
        label: `Bugün ana bulvarlar gayet akıcı ${dAddr}, senin bildiğin güzel kestirme var mı?`,
        tone: 'friendly',
        reply: `Sıhhiye–Ulus hattında sağ şerit çok rahat akıyor ${pAddr}, bir de radar noktalarına dikkat ettin mi tamamdır!`,
        moodAfter: 'smug',
        satisfactionDelta: 12,
        followUpTopic: 'traffic',
      },
      {
        id: `col_tr2_${seed}`,
        label: `Akşam iş çıkışı biraz yoğunlaşıyor ama sakin sürünce hiç stres olmuyor.`,
        tone: 'ankara',
        reply: `En güzeli o ${pAddr}, acele edip hasar almaktansa sakin gidip tam kazanç almak daha kârlı!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'vehicle',
      },
      {
        id: `col_tr3_${seed}`,
        label: `Trafik polisi ve devriyeler bugün sıkı, kurallara uymak şart.`,
        tone: 'friendly',
        reply: `Aynen öyle ${pAddr}, temiz sürüşle hem ceza yemiyoruz hem yolcular kendini güvende hissediyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'police',
      },
    ],
    music: [
      {
        id: `col_mu1_${seed}`,
        label: `Kısık seste hafif bir Ankara havası ya da 90’lar açtım mı vardiya su gibi akıyor.`,
        tone: 'friendly',
        reply: `Aynen ${pAddr}! Yolcu isterse sesi ayarlıyoruz, istemezse sessiz sakin sürüyoruz — en temiz yöntem.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'customers',
      },
      {
        id: `col_mu2_${seed}`,
        label: `Sen direksiyonda en çok ne dinliyorsun ${dAddr}?`,
        tone: 'ankara',
        reply: `Sabah hafif türkü, akşam Tunalı tarafında nostaljik pop iyi gidiyor ${pAddr}, kafa dağıtıyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'music',
      },
      {
        id: `col_mu3_${seed}`,
        label: `Konser akşamları müzik sohbeti açılınca yolcular çok keyif alıyor.`,
        tone: 'friendly',
        reply: `Haklısın ${pAddr}, CSO Ada ve konser çıkışları hem sohbeti güzel hem bahşişi bereketli oluyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'money',
      },
    ],
    weather: [
      {
        id: `col_wt1_${seed}`,
        label: `Ankara havası belli olmuyor ${dAddr}, sabah ayaz öğlen güneş!`,
        tone: 'ankara',
        reply: `Aynen ${pAddr}, yağmur ya da kar bastırdı mı talep de artıyor ama fren mesafesine ekstra dikkat şart!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'traffic',
      },
      {
        id: `col_wt2_${seed}`,
        label: `Arabanın klimasını/kaloriferini iyi ayarlayınca yolcular soğukta çok memnun oluyor.`,
        tone: 'friendly',
        reply: `Çok doğru ${pAddr}, soğuk havada sıcacık arabaya binen yolcu mutlaka yüksek puan bırakıyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'customers',
      },
      {
        id: `col_wt3_${seed}`,
        label: `Böyle havalarda lastik ve bakım kontrolünü ihmal etmemek lazım.`,
        tone: 'friendly',
        reply: `Kesinlikle ${pAddr}, karlı ayazlı havada sağlam araç insanın en büyük güvencesi.`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'vehicle',
      },
    ],
    police: [
      {
        id: `col_po1_${seed}`,
        label: `Polis ekipleri sağ olsun, tatsız bir yolcu anlaşmazlığı çıkınca huzurla çözüyorlar.`,
        tone: 'friendly',
        reply: `Aynen ${pAddr}, kavgasız gürültüsüz resmi çözüm en doğrusu — kurallara uyan şoförün içi hep rahat olur.`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'customers',
      },
      {
        id: `col_po2_${seed}`,
        label: `Radar ve kırmızı ışıklara dikkat ettikçe ceza yemeden temiz kazanıyoruz.`,
        tone: 'ankara',
        reply: `Doğru söylüyorsun ${pAddr}, bir radar cezası iki seferin kârını götürür — sakin sürmek en kârlısı!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'money',
      },
      {
        id: `col_po3_${seed}`,
        label: `Devriyeler artınca gece mesaisinde kendimizi daha güvende hissediyoruz.`,
        tone: 'friendly',
        reply: `Kesinlikle ${pAddr}, huzurlu sokaklarda direksiyon sallamak bambaşka.`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'work',
      },
    ],
    work: v === 0
      ? [
          {
            id: `col_wk1_${seed}`,
            label: `Çok şükür ${dAddr}, mesai tempolu ama keyifli gidiyor — sende işler nasıl?`,
            tone: 'friendly',
            reply: isNiyazi
              ? `Durakta çay sıcak, telsiz hareketli ${pAddr}! Bugün Esenboğa ve otel çağrıları iyi kazandırıyor.`
              : `Bende de güzel akıyor ${pAddr}, az önce temiz birkaç sefer attım, akşam hareketi daha da iyi olacak!`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: isNiyazi ? 'airport_earnings' : 'money',
          },
          {
            id: `col_wk2_${seed}`,
            label: `Bugün şehirde özel bir etkinlik, maç ya da yoğun bir hat var mı ${dAddr}?`,
            tone: 'ankara',
            reply: `Şehir bugün canlı ${pAddr}, özellikle stadyum, otel ve konser çıkışlarında yolcular hiç eksik olmuyor!`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'customers',
          },
          {
            id: `col_wk3_${seed}`,
            label: `Mesai uzun ama arada böyle kısa mola verip sohbet etmek iyi geliyor.`,
            tone: 'friendly',
            reply: `Kesinlikle ${pAddr}, biraz soluklanıp bir çay içmek direksiyon başında zihni tazeliyor!`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'food',
          },
        ]
      : [
          {
            id: `col_wk4_${seed}`,
            label: isNiyazi
              ? `Şaban, Cemil ve diğerleri bugün nasıl ${dAddr}, durakta yeni havadis var mı?`
              : `Aileye de vakit ayırabiliyor musun ${dAddr}, mesai saatleri nasıl gidiyor?`,
            tone: 'friendly',
            reply: isNiyazi
              ? `Bizim ekip her zamanki gibi neşeli ${pAddr}! Şaban yine hayal kuruyor, Cemil kestirme peşinde — hepsi selam söylüyor.`
              : `Dengeyi tutturmaya çalışıyorum ${pAddr}, akşam belli saatte bırakıp aileyle sofraya oturmak en güzeli.`,
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: isNiyazi ? 'work' : 'family',
          },
          {
            id: `col_wk5_${seed}`,
            label: `İyi bir filo ve kendi işletmemi kurmak için düzenli çalışıyorum.`,
            tone: 'ankara',
            reply: `Helal olsun ${pAddr}, hem kendi aracına iyi bakıp hem kazancı doğru değerlendirirsen kısa sürede büyürsün!`,
            moodAfter: 'smug',
            satisfactionDelta: 12,
            followUpTopic: 'money',
          },
          {
            id: `col_wk6_${seed}`,
            label: `Trafik de rahat bugün, kazasız belasız devam edelim.`,
            tone: 'friendly',
            reply: `Aynen ${pAddr}, kazasız belasız bol bereketli seferler olsun!`,
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'traffic',
          },
        ],
    wedding: [
      {
        id: `col_wd1_${seed}`,
        label: `Ankara düğünleri şenlik gibi oluyor ${dAddr}, misafirler hep keyifli biniyor!`,
        tone: 'ankara',
        reply: `Aynen ${pAddr}, düğün çıkışlarında hem sohbet güzel oluyor hem de güzel bahşiş bırakıyorlar!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'money',
      },
      {
        id: `col_wd2_${seed}`,
        label: `Konvoy trafiğine girmeden yan yollardan ulaştırmak en iyisi.`,
        tone: 'friendly',
        reply: `Kesinlikle ${pAddr}, zamanında salona yetiştirince herkes çok memnun kalıyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'traffic',
      },
      {
        id: `col_wd3_${seed}`,
        label: `Misket havası çalarken bütün mahalle neşeleniyor valla!`,
        tone: 'funny',
        reply: `Haha Ankara’da düğün demek misket demek ${pAddr}, bütün stres uçup gidiyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'music',
      },
    ],
    concert: [
      {
        id: `col_cn1_${seed}`,
        label: `Konser akşamları CSO Ada ve merkez hattı bayağı canlanıyor ${dAddr}!`,
        tone: 'friendly',
        reply: `Aynen ${pAddr}, konser çıkışı hem nezih yolcular biniyor hem de seferler peş peşe geliyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'customers',
      },
      {
        id: `col_cn2_${seed}`,
        label: `Yolda hafif müzik açınca konser yolcuları iyice havaya giriyor.`,
        tone: 'ankara',
        reply: `Çok iyi taktik ${pAddr}, puanlar da bahşişler de hemen yükseliyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'money',
      },
      {
        id: `col_cn3_${seed}`,
        label: `Kapı açılışına yetişmeleri için sakin ama akıcı sürmek lazım.`,
        tone: 'friendly',
        reply: `Kesinlikle ${pAddr}, vaktinde indirince çok teşekkür ediyorlar.`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'traffic',
      },
    ],
    holiday: [
      {
        id: `col_hl1_${seed}`,
        label: `Bayram ve tatil günleri Ankara sokakları hem huzurlu hem bereketli oluyor ${dAddr}!`,
        tone: 'friendly',
        reply: `Öyle ${pAddr}, aile ziyaretine giden yolcular hep güler yüzlü, sohbetler çok sıcak oluyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'family',
      },
      {
        id: `col_hl2_${seed}`,
        label: `Elde baklava tepsisiyle binen yolcular için pamuk gibi sürüyorum.`,
        tone: 'funny',
        reply: `Haha en önemli kural o ${pAddr}, tepsi devrilmezse 5 yıldız garanti!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'customers',
      },
      {
        id: `col_hl3_${seed}`,
        label: `Tatil günleri uzun mesafe ve havalimanı işleri de artıyor.`,
        tone: 'ankara',
        reply: `Aynen ${pAddr}, Esenboğa ve AŞTİ hattı hiç boş kalmıyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'airport_earnings',
      },
    ],
    ankara: [
      {
        id: `col_ak1_${seed}`,
        label: `Ankara sokaklarının havası bambaşka ${dAddr}, her semtin kendi karakteri var.`,
        tone: 'ankara',
        reply: `Gerçekten öyle ${pAddr}, Ulus’un tarihi dokusu ayrı, Çankaya’nın temposu ayrı güzel.`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'ankara',
      },
      {
        id: `col_ak2_${seed}`,
        label: `Bugün hangi semtlerde daha çok yolcu ve iş çıkıyor sence ${dAddr}?`,
        tone: 'friendly',
        reply: `Kızılay, Tunalı ve Çankaya hattı hep canlı ${pAddr}, arada Esenboğa da yakalarsan gün kurtuluyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'airport_earnings',
      },
      {
        id: `col_ak3_${seed}`,
        label: `Bu şehrin kestirmelerini bilmek meslekte büyük rahatlık veriyor.`,
        tone: 'friendly',
        reply: `Kesinlikle ${pAddr}, ara yolları bildin mi trafikte hiç vakit kaybetmiyorsun.`,
        moodAfter: 'smug',
        satisfactionDelta: 10,
        followUpTopic: 'traffic',
      },
    ],
  };

  // Fix any stray 'smug' tone typed onto DialogueChoice (keep strict valid tone)
  const rawList = bank[topic] ?? bank.work;
  return rawList.map((c) => ({
    ...c,
    tone: c.tone === ('smug' as DialogueChoice['tone']) ? 'ankara' : c.tone,
  }));
}

/**
 * Generates 3 meaningful, non-repetitive PLAYER response choices strictly grounded in the
 * NPC's latest message, active topic, and speaker role (passenger vs colleague vs stand manager vs police).
 */
export function buildContextualChoices(
  topic: string,
  passenger: PassengerArchetype,
  opts: {
    destinationName: string;
    career: CareerMode;
    seed: number;
    driverAge?: number;
    memory?: PassengerMemoryEntry;
    speakerRole?: DialogueSpeakerRole;
    latestNpcText?: string;
  }
): DialogueChoice[] {
  const { destinationName, career, seed } = opts;
  const variant = Math.abs(seed) % 2;
  const dAddr = resolveDriverAddressToPassenger(passenger, opts.driverAge ?? 36, opts.memory);
  const pAddr = resolvePassengerAddressToDriver(passenger, opts.driverAge ?? 36, opts.memory);
  const role: DialogueSpeakerRole = opts.speakerRole ?? 'passenger';

  // Derive topic strictly from the NPC's latest message when available (except locked cabin/quiet states)
  const isLockedSpecial = topic.startsWith('req_') || topic === 'quiet_ack' || topic === 'negotiation';
  const effectiveTopic =
    !isLockedSpecial && opts.latestNpcText
      ? inferTopicFromPassengerText(opts.latestNpcText, topic || 'work')
      : topic || 'work';

  // Route colleague & Niyazi Abi chats to dedicated driver-to-driver contextual generator!
  if (role === 'colleague' || role === 'stand_manager') {
    return buildColleagueContextualChoices(effectiveTopic, passenger, {
      ...opts,
      speakerRole: role,
    });
  }

  // Dedicated peaceful Police Officer dialogue choices
  if (role === 'police' || effectiveTopic === 'police') {
    return [
      {
        id: `ch_pol1_${seed}`,
        label: 'Çok teşekkürler Memur Bey, olayı sakince çözdüğünüz için sağ olun.',
        tone: 'friendly',
        reply: `Rica ederiz ${pAddr}, görevimiz vatandaşın ve esnafın huzurunu sağlamak. Kazasız hayırlı mesailer!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'police',
      },
      {
        id: `ch_pol2_${seed}`,
        label: 'Bugün Ankara trafiğinde devriyeler nasıl gidiyor Memur Bey?',
        tone: 'ankara',
        reply: `Şükür sakin gidiyor ${pAddr}, hız limitlerine ve kurallara uyan şoförler sayesinde yollar düzenli akıyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 8,
        followUpTopic: 'traffic',
      },
      {
        id: `ch_pol3_${seed}`,
        label: 'Kolay gelsin Memur Bey, ben hemen mesaiye devam edeyim.',
        tone: 'friendly',
        reply: `İyi çalışmalar ${pAddr}, emniyet kemeriniz takılı olsun, yolunuz açık olsun!`,
        moodAfter: 'happy',
        satisfactionDelta: 8,
        followUpTopic: 'work',
      },
    ];
  }

  // Handle active passenger cabin requests & quiet-ride acknowledgement FIRST (works for tourists & locals alike!)
  if (effectiveTopic.startsWith('req_')) {
    const reqType = effectiveTopic.slice(4) as PassengerRequestType;
    if (['ac', 'window', 'music', 'volume_down', 'quiet', 'smooth_drive'].includes(reqType)) {
      return buildRequestChoices(reqType, passenger, {
        seed,
        driverAge: opts.driverAge,
        memory: opts.memory,
      });
    }
  }
  if (effectiveTopic === 'quiet_ack') {
    return [
      {
        id: `ch_qack_${seed}`,
        label: `Tamamdır ${dAddr}, hiç rahatsız etmiyorum — iyi dinlenmeler.`,
        tone: 'friendly',
        reply: `Sağ olasın ${pAddr}, teşekkürler.`,
        moodAfter: 'happy',
        satisfactionDelta: 2,
        followUpTopic: 'quiet_ack',
      },
    ];
  }
  if (effectiveTopic === 'wedding') {
    return [
      {
        id: `ch_wed1_${seed}`,
        label: `Hayırlı olsun ${dAddr}! Ankara düğününde misket çalmadan olur mu hiç!`,
        tone: 'ankara',
        reply: `Haha aynen öyle ${pAddr}! Çiftlere mutluluklar dileyip pisti açacağız, eline sağlık!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'wedding',
      },
      {
        id: `ch_wed2_${seed}`,
        label: `Şık giyinmişsiniz ${dAddr}, hiç sarsmadan pamuk gibi ulaştırıyorum!`,
        tone: 'friendly',
        reply: `Ne kadar naziksin ${pAddr}, çok teşekkürler — güzel bir bahşiş hak ettin!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'money',
      },
      {
        id: `ch_wed3_${seed}`,
        label: 'Konvoy trafiğine girmeden temiz yoldan geçelim.',
        tone: 'friendly',
        reply: `En iyisi o ${pAddr}, zamanında yetişelim yeter!`,
        moodAfter: 'happy',
        satisfactionDelta: 8,
        followUpTopic: 'traffic',
      },
    ];
  }
  if (effectiveTopic === 'concert') {
    return [
      {
        id: `ch_con1_${seed}`,
        label: `İyi eğlenceler ${dAddr}! CSO Ada ve Ankara konser geceleri bambaşka oluyor!`,
        tone: 'friendly',
        reply: `Gerçekten öyle ${pAddr}! Ankara’nın kültür sanat akşamlarını hiçbir şeye değişmem!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'concert',
      },
      {
        id: `ch_con2_${seed}`,
        label: `İsterseniz yolda hafif bir müzik açayım ${dAddr}, havaya girelim.`,
        tone: 'ankara',
        reply: `Harika fikir ${pAddr}, konser öncesi güzel gider!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'music',
      },
      {
        id: `ch_con3_${seed}`,
        label: `Merak etmeyin ${dAddr}, kapı açılışına rahat rahat yetişiriz.`,
        tone: 'friendly',
        reply: `Süpersin ${pAddr}, vaktinde inmek en güzeli!`,
        moodAfter: 'happy',
        satisfactionDelta: 8,
        followUpTopic: 'traffic',
      },
    ];
  }
  if (effectiveTopic === 'holiday') {
    return [
      {
        id: `ch_hol1_${seed}`,
        label: `İyi bayramlar ${dAddr}! Bayramda Ankara’nın tadı bir başka oluyor!`,
        tone: 'ankara',
        reply: `Sana da iyi bayramlar ${pAddr}, bol kazançlı ve huzurlu mesailer dilerim!`,
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'holiday',
      },
      {
        id: `ch_hol2_${seed}`,
        label: `Baklava kutusu varsa hiç sarsmadan sürüyorum ${dAddr}, merak etmeyin!`,
        tone: 'funny',
        reply: `Haha sağ olasın ${pAddr}, evet elde tepsiyle biniyoruz valla — ailenle iyi bayramlar!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'family',
      },
      {
        id: `ch_hol3_${seed}`,
        label: `Tatil günleri yollar akıcı, keyifle ulaştırayım ${dAddr}.`,
        tone: 'friendly',
        reply: `Çok sağ olasın ${pAddr}, huzurlu bir yolculuk oluyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 9,
        followUpTopic: 'traffic',
      },
    ];
  }
  if (effectiveTopic === 'airport' || effectiveTopic === 'airport_earnings') {
    return [
      {
        id: `ch_air1_${seed}`,
        label: `Hayırlı yolculuklar ${dAddr}! Esenboğa hattında hiç stres yok, rahat rahat yetiştiriyorum.`,
        tone: 'friendly',
        reply: `Çok teşekkürler ${pAddr}! Uçuş öncesi böyle sakin ve güven veren şoför ilaç gibi!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'airport',
      },
      {
        id: `ch_air2_${seed}`,
        label: `Valizler sağlamda ${dAddr}, uçuşunuz yurt içi mi yoksa yurt dışı mı?`,
        tone: 'ankara',
        reply: `Sağ olasın ${pAddr}, iş seyahati için gidiyorum — dönüşte de yine böyle temiz bir araç denk gelir inşallah!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'work',
      },
      {
        id: `ch_air3_${seed}`,
        label: `Ankara’ya yine bekleriz ${dAddr}, iyi uçuşlar şimdiden!`,
        tone: 'friendly',
        reply: `Teşekkürler ${pAddr}, zamanında terminale yetişince güzel bir bahşiş de helali hoş olsun!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'money',
      },
    ];
  }

  if (passenger.isTourist && (effectiveTopic === 'food' || effectiveTopic === 'ankara' || effectiveTopic === 'greeting')) {
    if (effectiveTopic === 'food') {
      return [
        {
          id: `ch_tf1_${seed}`,
          label: 'Mutlaka sıcak irmik helvalı ve çaylı bir Ankara Aspava’sı denemelisin!',
          tone: 'friendly',
          reply: 'Aspava ve sıcak irmik helvası mı?! Hemen not aldım, Ankara’daki en iyi rehber sensin kaptan!',
          moodAfter: 'happy',
          satisfactionDelta: 14,
          followUpTopic: 'ankara',
        },
        {
          id: `ch_tf2_${seed}`,
          label: 'Kızılay’da taze çıtır bir Ankara simidi ve çay harika gider!',
          tone: 'ankara',
          reply: 'Aa evet, sokakta susamlı simit kokusunu duydum! Mutlaka tadacağım kaptan!',
          moodAfter: 'happy',
          satisfactionDelta: 9,
          followUpTopic: 'ankara',
        },
        {
          id: `ch_tf3_${seed}`,
          label: 'Herhangi bir yerden hızlıca ye geç, uğraşma.',
          tone: 'grumpy',
          reply: 'Haha yapma kaptan, Ankara’ya kadar gelip yöresel lezzet denemeden dönülmez!',
          moodAfter: 'annoyed',
          satisfactionDelta: -8,
          followUpTopic: 'comfort',
        },
      ];
    }
    return [
      {
        id: `ch_ta1_${seed}`,
        label: 'Önce Anıtkabir’i gör, gün batımında da Ankara Kalesi’ne çık!',
        tone: 'friendly',
        reply: 'Tarihi kalede gün batımı kulağa büyülü geliyor! Peki yemek olarak ne önerirsin kaptan?',
        moodAfter: 'happy',
        satisfactionDelta: 14,
        followUpTopic: 'food',
      },
      {
        id: `ch_ta2_${seed}`,
        label: 'Atakule’den bütün Ankara’yı 360 derece izlemek şahane olur.',
        tone: 'ankara',
        reply: 'O kuleyi uzaktan gördüm, mutlaka çıkıp fotoğraf çekeceğim! Hava akşam serin olur mu?',
        moodAfter: 'happy',
        satisfactionDelta: 9,
        followUpTopic: 'weather',
      },
      {
        id: `ch_ta3_${seed}`,
        label: 'Ben sadece sürerim, turist rehberi değilim.',
        tone: 'grumpy',
        reply: 'Aa kusura bakma kaptan, rahatsız etmeyeyim o zaman...',
        moodAfter: 'annoyed',
        satisfactionDelta: -11,
        followUpTopic: 'comfort',
      },
    ];
  }

  const bank: Record<string, DialogueChoice[]> = {
    greeting: variant === 0
      ? [
          {
            id: `ch_gr1_${seed}`,
            label: `Hoş geldiniz! ${destinationName} yolu bugün gayet açık, keyifle varırız.`,
            tone: 'friendly',
            reply: `Çok sağ olasın kaptan! Ankara’da böyle güler yüzlü şoföre denk gelmek güzel, hava da fena değil bugün değil mi?`,
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'weather',
          },
          {
            id: `ch_gr2_${seed}`,
            label: `Çok şükür koşturuyoruz ${dAddr}, Başkent mesaisi hiç bitmiyor!`,
            tone: 'ankara',
            reply: 'Allah kolaylık versin kaptan, direksiyon başında saatlerce yol yapmak kolay değil. Akşama güzel bir Aspava hak etmişsin!',
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'food',
          },
          {
            id: `ch_gr3_${seed}`,
            label: 'Pek konuşacak havamda değilim, sessizce gidelim.',
            tone: 'grumpy',
            reply: 'Anladım kaptan, kusura bakma — sessiz sakin gidelim o zaman.',
            moodAfter: 'neutral',
            satisfactionDelta: -6,
            followUpTopic: 'comfort',
          },
        ]
      : [
          {
            id: `ch_gr4_${seed}`,
            label: 'Hoş geldiniz, kalorifer/klima iyi mi, rahat mısınız?',
            tone: 'friendly',
            reply: 'Çok rahatım kaptan, eline sağlık! İstersen kısık seste bir müzik de açabilirsin yolda.',
            moodAfter: 'happy',
            satisfactionDelta: 12,
            followUpTopic: 'music',
          },
          {
            id: `ch_gr5_${seed}`,
            label: `Eyvallah! ${destinationName} tarafına kestirmeden temiz temiz gidiyoruz.`,
            tone: 'ankara',
            reply: 'Süpersin kaptan, Başkent yollarını avucunun içi gibi biliyorsun belli! Trafik bugün rahat mı?',
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'traffic',
          },
          {
            id: `ch_gr6_${seed}`,
            label: 'Kemerini bağla da hemen gidelim, işim çok.',
            tone: 'grumpy',
            reply: 'Bağladım kaptan, biraz sakin olalım yeter.',
            moodAfter: 'annoyed',
            satisfactionDelta: -7,
            followUpTopic: 'traffic',
          },
        ],
    comfort: [
      {
        id: `ch_cm1_${seed}`,
        label: 'Kusura bakma, biraz daha yumuşak ve rahat süreyim — sıcaklık iyi mi?',
        tone: 'friendly',
        reply: 'Sağ olasın kaptan, böyle kibar yaklaşınca bütün gerginlik geçiyor! Ankara havası malum, içerisi sıcacık.',
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'weather',
      },
      {
        id: `ch_cm2_${seed}`,
        label: `Hiç merak etme, ${destinationName} tarafına sağ salim ve konforlu ulaştırıyorum.`,
        tone: 'ankara',
        reply: 'Teşekkürler kaptan, eline sağlık! Senin en sevdiğin Ankara semti hangisi?',
        moodAfter: 'happy',
        satisfactionDelta: 9,
        followUpTopic: 'ankara',
      },
      {
        id: `ch_cm3_${seed}`,
        label: 'Yollar böyle işte, yapacak bir şey yok.',
        tone: 'grumpy',
        reply: 'Peki kaptan, en azından kırmızılara dikkat edelim lütfen...',
        moodAfter: 'annoyed',
        satisfactionDelta: -8,
        followUpTopic: 'traffic',
      },
    ],
    food: variant === 0
      ? [
          {
            id: `ch_fd1_${seed}`,
            label: 'Gece sıcak Aspava + bol cacık + irmik helvası üstüne tanımam!',
            tone: 'ankara',
            reply: 'Ağzımı sulandırdın be kaptan! İner inmez sipariş vermezsem rahat uyuyamam. Senin en sevdiğin semt hangisi Ankara’da?',
            moodAfter: 'happy',
            satisfactionDelta: 14,
            followUpTopic: 'ankara',
          },
          {
            id: `ch_fd2_${seed}`,
            label: 'Çıtır Ankara simidiyle tavşankanı çay her öğünü kurtarır.',
            tone: 'friendly',
            reply: 'Valla en temiz en klasik keyif o! Hele bir de soğuk ayazda buharı tüten çay olunca değme keyfine!',
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'weather',
          },
          {
            id: `ch_fd3_${seed}`,
            label: 'Yemek muhabbeti açma, direksiyonda acıkıyorum zaten.',
            tone: 'grumpy',
            reply: 'Aman iyi tamam kaptan, sustum... İnsan iki keyifli laf edelim demişti halbuki.',
            moodAfter: 'annoyed',
            satisfactionDelta: -9,
            followUpTopic: 'comfort',
          },
        ]
      : [
          {
            id: `ch_fd4_${seed}`,
            label: 'Esat tarafında dumanı tüten soslu dürüm üstüne çay harika gider!',
            tone: 'ankara',
            reply: 'Biliyorsun bu işi kaptan! Mesai bitince senin de kendine güzel bir ziyafet çekmen lazım. Kaçta bırakıyorsun mesaiyi?',
            moodAfter: 'happy',
            satisfactionDelta: 13,
            followUpTopic: 'work',
          },
          {
            id: `ch_fd5_${seed}`,
            label: 'Ev yemeği gibisi yok ama Kızılay’da sıcak çorba da ilaç gibi gelir.',
            tone: 'friendly',
            reply: 'Çok haklısın kaptan, özellikle akşam ayazında sıcacık çorba insanı kendine getiriyor!',
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'weather',
          },
          {
            id: `ch_fd6_${seed}`,
            label: 'Dışarıda her şey ateş pahası olmuş, boş ver.',
            tone: 'grumpy',
            reply: 'Doğru valla kaptan, ekonomi herkesi yordu... Sizin yakıt masrafı da az değil tabii.',
            moodAfter: 'neutral',
            satisfactionDelta: -3,
            followUpTopic: 'money',
          },
        ],
    football: [
      {
        id: `ch_fb1_${seed}`,
        label: 'Başkent tribünü susmaz gardaş, bu hafta 3 puan bizim!',
        tone: 'ankara',
        reply:
          passenger.personality === 'football_fan'
            ? 'İŞTE BUDUR KAPTAN! Helal olsun sana, bu enerjiyle bahşişin şimdiden garanti! Maç günleri trafik çok kilit oluyor mu?'
            : 'Haha maşallah sendeki bu coşku bana da geçti kaptan, Başkent kazansın yeter! Yolda radyo açar mısın genelde?',
        moodAfter: 'happy',
        satisfactionDelta: passenger.personality === 'football_fan' ? 16 : 11,
        followUpTopic: passenger.personality === 'football_fan' ? 'traffic' : 'music',
      },
      {
        id: `ch_fb2_${seed}`,
        label: 'Kim güzel oynarsa o kazansın, yeter ki kavga çıkmasın.',
        tone: 'friendly',
        reply: 'En güzeli o aslında, futbol keyif işi. Derbi akşamı trafikte kalmamak tek dileğim!',
        moodAfter: 'happy',
        satisfactionDelta: 7,
        followUpTopic: 'traffic',
      },
      {
        id: `ch_fb3_${seed}`,
        label: 'Futboldan hiç hazzetmem, boşuna heyecan yapıyorsunuz.',
        tone: 'grumpy',
        reply:
          passenger.personality === 'football_fan'
            ? 'Aşk olsun kaptan, Ankara’da futbol sevilmez mi ya! Keyfimi kaçırdın valla.'
            : 'Peki kaptan, o zaman Ankara’dan konuşalım.',
        moodAfter: 'annoyed',
        satisfactionDelta: passenger.personality === 'football_fan' ? -14 : -6,
        followUpTopic: 'ankara',
      },
    ],
    weather: [
      {
        id: `ch_wt1_${seed}`,
        label: 'Ankara ayazı adamı diri tutar gardaş, kaloriferi biraz açayım mı?',
        tone: 'friendly',
        reply: 'Çok naziksin kaptan, şu an tam ideal! Bu havada insanın canı sıcak bir çay ve simit çekiyor valla!',
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'food',
      },
      {
        id: `ch_wt2_${seed}`,
        label: 'Valla deniz yok ama Ankara’nın akşam güneşi hiçbir yerde yok!',
        tone: 'ankara',
        reply: 'Bak o çok doğru tespit kaptan! Atakule’nin arkasından gün batarken bütün şehir altın gibi oluyor.',
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'ankara',
      },
      {
        id: `ch_wt3_${seed}`,
        label: 'Hava hep aynı işte, konuşacak başka şey mi yok?',
        tone: 'grumpy',
        reply: 'Peki şoför bey, camdan dışarıyı izlerim ben de...',
        moodAfter: 'annoyed',
        satisfactionDelta: -10,
        followUpTopic: 'comfort',
      },
    ],
    traffic: [
      {
        id: `ch_tr1_${seed}`,
        label: `Merak etme, ${destinationName}'e en temiz ara sokaktan güvenle yetiştiriyorum!`,
        tone: 'friendly',
        reply:
          passenger.personality === 'impatient'
            ? 'Oh be, aradığım şoför profili! Kırmızılara takılmadan akalım, bahşiş benden kaptan!'
            : 'Süpersin kaptan, senin gibi yol bilen şoföre denk gelmek büyük şans! Kaç yıldır sürüyorsun Ankara’da?',
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: passenger.personality === 'impatient' ? 'money' : 'work',
      },
      {
        id: `ch_tr2_${seed}`,
        label: 'Yollar bugün gayet rahat, keyfine bak manzaranın tadını çıkar.',
        tone: 'ankara',
        reply: 'Gerçekten öyle kaptan, normalde Kızılay’da adım atılmazdı! Hafif bir müzik açsan tadından yenmez.',
        moodAfter: 'happy',
        satisfactionDelta: 8,
        followUpTopic: 'music',
      },
      {
        id: `ch_tr3_${seed}`,
        label: 'Yetişemezsen de yapacak bir şey yok, uçacak hâlimiz yok.',
        tone: 'grumpy',
        reply:
          passenger.personality === 'impatient'
            ? `Böyle rahat konuşma ${pAddr}, geç kalıyorum diyorum sana!`
            : `Sakin ol ${pAddr}, sadece zamanı sorduk.`,
        moodAfter: 'annoyed',
        satisfactionDelta: passenger.personality === 'impatient' ? -14 : -9,
        followUpTopic: 'comfort',
      },
    ],
    music: [
      {
        id: `ch_mu1_${seed}`,
        label: 'Kısık seste bir Angara havası açayım mı, yol hemen bitsin?',
        tone: 'ankara',
        reply: 'Haha aç kaptan aç! Hafif arkadan "Ankara’nın Bağları" çalarken yolculuk iki kat keyifli oluyor!',
        moodAfter: 'happy',
        satisfactionDelta: 14,
        followUpTopic: 'ankara',
      },
      {
        id: `ch_mu2_${seed}`,
        label: 'Eski 90’lar Türkçe pop açayım, tam nostalji olsun!',
        tone: 'friendly',
        reply: 'Bayılırım kaptan! Eski Ankara sokaklarına 90’lar şarkıları acayip yakışıyor.',
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'ankara',
      },
      {
        id: `ch_mu3_${seed}`,
        label: 'Müzik açmıyorum, kafa dinlemek istiyorum.',
        tone: 'grumpy',
        reply: 'Anladım kaptan, sessiz sakin gidelim o zaman.',
        moodAfter: 'neutral',
        satisfactionDelta: -5,
        followUpTopic: 'comfort',
      },
    ],
    money: [
      {
        id: `ch_mn1_${seed}`,
        label:
          career === 'taxi'
            ? `Plaka kirası, akaryakıt derken koşturuyoruz ${dAddr} ama güler yüzlü yolcu her şeye değer!`
            : `TAG mesaisinde özgürlük güzel ${dAddr}, yeter ki yolcular mutlu insin!`,
        tone: 'friendly',
        reply: `Helal olsun emeğine ${pAddr}! Senin gibi işini severek yapan şoföre bahşiş helali hoş olsun! Günde kaç saat çalışıyorsun?`,
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'work',
      },
      {
        id: `ch_mn2_${seed}`,
        label: `Çok şükür çark dönüyor ${dAddr}, dürüst çalışınca ekmek çıkıyor.`,
        tone: 'ankara',
        reply: `Allah bereket versin ${pAddr}, dürüst esnaf her zaman kazanır — yolcu da hakkını verir!`,
        moodAfter: 'happy',
        satisfactionDelta: 9,
        followUpTopic: 'money',
      },
      {
        id: `ch_mn3_${seed}`,
        label: 'Masraflar arttı ama yine de temiz hizmet vermeye çalışıyoruz.',
        tone: 'friendly',
        reply: `Haklısın ${pAddr}, yakıt ve bakım kolay değil ama senin gibi özenli sürücüler fark yaratıyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 8,
        followUpTopic: 'vehicle',
      },
    ],
    customers: [
      {
        id: `ch_cu1_${seed}`,
        label: `Sizin gibi kibar yolcularla günün bütün yorgunluğu geçiyor ${dAddr}!`,
        tone: 'friendly',
        reply: `Ne güzel dedin ${pAddr}, karşılıklı saygı olunca yolculuk gerçekten çok keyifli oluyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'customers',
      },
      {
        id: `ch_cu2_${seed}`,
        label: `Her yolculukta temiz sürüş ve yüksek puan için özen gösteriyorum ${dAddr}.`,
        tone: 'ankara',
        reply: `Belli oluyor ${pAddr}, benden şimdiden tam 5 yıldız hak ettin!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'customers',
      },
      {
        id: `ch_cu3_${seed}`,
        label: `İnerken eşyanızı kontrol etmeyi unutmayın ${dAddr}, ben de arka koltuğa bakarım.`,
        tone: 'friendly',
        reply: `Çok düşüncelisin ${pAddr}, gerçekten güven veren bir sürücüsün!`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'customers',
      },
    ],
    vehicle: [
      {
        id: `ch_vh1_${seed}`,
        label: `Aracı her sabah temizleyip bakımını aksatmıyorum ${dAddr}, rahatınız önemli.`,
        tone: 'friendly',
        reply: `Gerçekten tertemiz ve çok konforlu ${pAddr}, insan bindiği an farkı hissediyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'vehicle',
      },
      {
        id: `ch_vh2_${seed}`,
        label: `Ankara yollarında düzenli bakım şart, OSTİM ustalarına düzenli uğruyorum.`,
        tone: 'ankara',
        reply: `En doğrusunu yapıyorsun ${pAddr}, bakımlı araba hem sessiz gidiyor hem güven veriyor!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'vehicle',
      },
      {
        id: `ch_vh3_${seed}`,
        label: `İleride daha da lüks bir modele geçip VIP transferleri büyütmek istiyorum.`,
        tone: 'friendly',
        reply: `Allah gönlüne göre versin ${pAddr}, bu titizlikle kesin başarırsın!`,
        moodAfter: 'happy',
        satisfactionDelta: 10,
        followUpTopic: 'money',
      },
    ],
    family: [
      {
        id: `ch_fm1_${seed}`,
        label: `Çok şükür ailemiz iyi ${dAddr}, akşam eve dönünce bütün yorgunluk geçiyor.`,
        tone: 'friendly',
        reply: `Allah huzurunuzu daim etsin ${pAddr}, sevdiklerimiz iyi olsun gerisi hallolur!`,
        moodAfter: 'happy',
        satisfactionDelta: 13,
        followUpTopic: 'family',
      },
      {
        id: `ch_fm2_${seed}`,
        label: `Sizin evdekiler nasıl ${dAddr}, çoluk çocuk iyiler inşallah?`,
        tone: 'friendly',
        reply: `Çok sağ olasın ${pAddr}, şükür iyiler — eve dönünce güzel bir akşam yemeği yiyeceğiz hep beraber.`,
        moodAfter: 'happy',
        satisfactionDelta: 12,
        followUpTopic: 'food',
      },
      {
        id: `ch_fm3_${seed}`,
        label: `Aile için koşturuyoruz işte ${dAddr}, herkesin rızkı bol olsun.`,
        tone: 'ankara',
        reply: `Amin ${pAddr}, helal kazancın bereketi her zaman başka oluyor.`,
        moodAfter: 'happy',
        satisfactionDelta: 11,
        followUpTopic: 'money',
      },
    ],
    work: variant === 0
      ? [
          {
            id: `ch_wk1_${seed}`,
            label: 'Allah kolaylık versin, inince kendine güzel bir çay ısmarla!',
            tone: 'friendly',
            reply: 'Çok sağ ol kaptan, şu bir cümle bile bütün yorgunluğumu aldı valla! Bir de sıcak simit bulsam süper olur.',
            moodAfter: 'happy',
            satisfactionDelta: 13,
            followUpTopic: 'food',
          },
          {
            id: `ch_wk2_${seed}`,
            label: 'Yıllardır 06 plaka peşindeyiz, Ankara sokakları artık evimiz gibi!',
            tone: 'ankara',
            reply: 'Helal olsun kaptan, bu şehrin her köşesini ezberlemişsindir! En çok hangi semte gitmeyi seviyorsun?',
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'ankara',
          },
          {
            id: `ch_wk3_${seed}`,
            label: 'Herkes yorgun, bütün gün dert dinlemekten bıktım.',
            tone: 'grumpy',
            reply: 'Kusura bakma kaptan, başını şişirdiysek susalım...',
            moodAfter: 'annoyed',
            satisfactionDelta: -12,
            followUpTopic: 'comfort',
          },
        ]
      : [
          {
            id: `ch_wk4_${seed}`,
            label: 'Sabah ayazda çıkıp akşama kadar sürüyoruz, güzel sohbet yorgunluğu alıyor.',
            tone: 'friendly',
            reply: 'Aynen öyle kaptan, emeğine sağlık! Akşam trafik açılınca biraz müzikle kafa dağıtırsın artık.',
            moodAfter: 'happy',
            satisfactionDelta: 11,
            followUpTopic: 'music',
          },
          {
            id: `ch_wk5_${seed}`,
            label: 'Başkent’te hepimiz aynı koşturmacadayız, sağ salim eve dönelim yeter.',
            tone: 'ankara',
            reply: 'Haklısın be kaptan, dert etsen ne olacak! Yakıt masrafı da çok zorluyor mu bu ara?',
            moodAfter: 'happy',
            satisfactionDelta: 9,
            followUpTopic: 'money',
          },
          {
            id: `ch_wk6_${seed}`,
            label: 'İş konuşmayalım şimdi, kafam şişti.',
            tone: 'grumpy',
            reply: 'Tamam kaptan, nasıl istersen...',
            moodAfter: 'annoyed',
            satisfactionDelta: -8,
            followUpTopic: 'comfort',
          },
        ],
    ankara: variant === 0
      ? [
          {
            id: `ch_ak1_${seed}`,
            label: 'Eski Ankara’nın sıcak mahalle ruhu başka: Kızılay, Tunalı, Kale hepsi ayrı güzel!',
            tone: 'ankara',
            reply: 'Aynen öyle kaptan! Dışarıdan gri derler ama içinde yaşayan Ankara’nın samimiyetini iyi bilir. Bir de Aspava kültürü bambaşka!',
            moodAfter: 'happy',
            satisfactionDelta: 14,
            followUpTopic: 'food',
          },
          {
            id: `ch_ak2_${seed}`,
            label: `Birazdan ${destinationName} tarafındayız, manzara buradan harika görünüyor.`,
            tone: 'friendly',
            reply: 'Valla yolculuk su gibi aktı kaptan, seninle sohbet edince mesafe kısaldı sanki!',
            moodAfter: 'happy',
            satisfactionDelta: 9,
            followUpTopic: 'traffic',
          },
          {
            id: `ch_ak3_${seed}`,
            label: 'Bana kalsa bütün semtler aynı, sadece asfalt işte.',
            tone: 'grumpy',
            reply: 'Yapma kaptan ya, biraz sevgiyle bak şu Başkent’e!',
            moodAfter: 'annoyed',
            satisfactionDelta: -7,
            followUpTopic: 'comfort',
          },
        ]
      : [
          {
            id: `ch_ak4_${seed}`,
            label: 'Anıtkabir’in önünden geçerken insanın içi hep bir başka oluyor.',
            tone: 'friendly',
            reply: 'Gerçekten öyle kaptan, her geçişte tüylerim diken diken oluyor! Bu şehrin vakarı başka hiçbir yerde yok.',
            moodAfter: 'happy',
            satisfactionDelta: 14,
            followUpTopic: 'work',
          },
          {
            id: `ch_ak5_${seed}`,
            label: 'Akşam Tunalı ve Kuğulu tarafında hava bambaşka oluyor!',
            tone: 'ankara',
            reply: 'Çok haklısın kaptan, hele bir de arkadan hafif bir müzik çalınca tadına doyum olmuyor!',
            moodAfter: 'happy',
            satisfactionDelta: 10,
            followUpTopic: 'music',
          },
          {
            id: `ch_ak6_${seed}`,
            label: 'Buralarda trafik dışında pek bir şey görmüyorum artık.',
            tone: 'grumpy',
            reply: 'Sürekli direksiyon başında olunca haklısın ama yine de güzel şehirdir Ankara kaptan.',
            moodAfter: 'neutral',
            satisfactionDelta: -4,
            followUpTopic: 'traffic',
          },
        ],
  };

  const resolvedTopic =
    effectiveTopic === 'personal'
      ? 'family'
      : effectiveTopic === 'rivalry'
      ? 'money'
      : effectiveTopic === 'humor' || effectiveTopic === 'thanks'
      ? 'customers'
      : effectiveTopic === 'rude'
      ? 'comfort'
      : effectiveTopic;

  return bank[resolvedTopic] ?? bank.work;
}

export function evaluateFreeConversation(
  userInput: string,
  passenger: PassengerArchetype,
  context: FreeChatContext
): FreeChatResult {
  const raw = userInput.trim();
  const norm = normalizeTr(raw);
  const seed =
    norm.length * 11 +
    context.turnCount * 17 +
    passenger.name.length * 5 +
    (context.history?.length ?? 0) * 13;
  const used = context.usedReplyKeys;
  const lastPassengerText = [...(context.history ?? [])]
    .reverse()
    .find((m) => m.sender === 'passenger')?.text;
  const destName = getDestName(context.destinationId);
  const curDist = context.currentDistrictName ?? 'Ankara';
  const career = context.career ?? 'taxi';
  const alreadyTalked = (tag: string) => Boolean(context.sessionTopics?.includes(tag));
  const pick = (pool: CandidateReply[]) => pickFresh(pool, seed, used, lastPassengerText);

  const finish = (
    picked: CandidateReply,
    intent: FreeChatResult['intent'],
    topicTag: string,
    defaultMood: PortraitMood,
    defaultDelta: number
  ): FreeChatResult => {
    const rawFallbackTopic =
      picked.followUpTopic !== undefined && picked.followUpTopic !== null
        ? picked.followUpTopic
        : topicTag && topicTag !== 'chat' && topicTag !== 'clarify'
        ? topicTag
        : context.pendingQuestionTopic || 'work';
    const nextTopic =
      topicTag === 'clarify'
        ? context.pendingQuestionTopic || 'work'
        : inferTopicFromPassengerText(picked.text, rawFallbackTopic);
    return {
      reply: picked.text,
      mood: picked.mood ?? defaultMood,
      satisfactionDelta: picked.delta ?? defaultDelta,
      intent,
      topicTag,
      replyKey: picked.key,
      followUpTopic: nextTopic,
      followUpChoices:
        context.phase === 'in_ride'
          ? buildContextualChoices(nextTopic, passenger, {
              destinationName: destName,
              career,
              seed: seed + 3,
              driverAge: context.driverAge,
              memory: context.memory,
              speakerRole: context.speakerRole,
              latestNpcText: picked.text,
            })
          : undefined,
    };
  };

  // 1. Editable learned responses (if any exist in legacy profile)
  for (const item of context.learnedResponses ?? []) {
    const trig = normalizeTr(item.trigger);
    if (trig && (norm === trig || ` ${norm.replace(/\?/g, " ")} `.includes(` ${trig} `))) {
      return {
        reply: item.reply,
        mood: 'happy',
        satisfactionDelta: 10,
        intent: 'chat',
        topicTag: 'learned',
        matchedLearned: true,
        followUpTopic: 'ankara',
      };
    }
  }

  // 2. Pickup phase accept / reject intent detection
  if (context.phase === 'pickup') {
    if (hasAny(norm, ['atla', 'bin', 'buyur', 'gel', 'gidelim', 'tamam', 'olur', 'hos geldin', 'otur', 'baslayalim', 'gotureyim'])) {
      return {
        reply: passenger.pickupChoices.acceptReply,
        mood: 'happy',
        satisfactionDelta: 10,
        intent: 'accept',
      };
    }
    if (hasAny(norm, ['almam', 'alamam', 'musait degil', 'kisa mesafe', 'yuru', 'baska taksi', 'gitmiyorum', 'hayir', 'olmaz', 'in'])) {
      return {
        reply: passenger.pickupChoices.shortRejectReply,
        mood: 'annoyed',
        satisfactionDelta: -10,
        intent: 'reject',
      };
    }
  }

  // 3. Rival encounter confrontation diplomacy
  if (context.phase === 'rival') {
    if (hasAny(norm, ['pardon', 'kusura bakma', 'abi', 'reis', 'gardas', 'cay', 'baris', 'sakin', 'ekmek parasi', 'akraba', 'kuzen', 'dayi', 'misafir', 'komsu'])) {
      return {
        reply: 'Tatlı diline ve saygına veriyorum gardaşım! Durakta çay borcun olsun, bu seferlik yolun açık olsun!',
        mood: 'smug',
        satisfactionDelta: 10,
        intent: 'defuse_rival',
      };
    }
    return {
      reply: 'Laf kalabalığı yapma reis! Güvenli bölgeye ulaşabilirsen helal olsun!',
      mood: 'annoyed',
      satisfactionDelta: -5,
      intent: 'chat',
    };
  }

  // 3A. Pending Fare Negotiation resolution via natural Turkish free-text!
  if (context.phase === 'in_ride' && context.negotiation?.status === 'pending') {
    const neg = context.negotiation;
    const pAddrNeg = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const numMatch = norm.match(/\b(\d{2,4})\b/);
    const driverNum = numMatch ? Number(numMatch[1]) : null;
    const mentionsMeter = hasAny(norm, ['taksimetre', 'metre', 'tarife', 'uygulama ne yazarsa', 'resmi tarife']);
    const isAccept = hasAny(norm, ['tamam', 'olur', 'anlastik', 'kabul', 'peki', 'eyvallah', 'hay hay', 'uyar', 'soz', 'helal']);
    const isMiddle = hasAny(norm, ['ortada', 'orta yol', 'ikimizin dedigi', 'yarisi', 'biraz daha', 'az daha']);
    const isDecline = hasAny(norm, ['olmaz', 'hayir', 'kurtarmaz', 'imkansiz', 'yapamam', 'zarar', 'dusuk', 'az o']);

    if (driverNum !== null && driverNum >= 35 && driverNum <= 2500) {
      const maxAcceptable = Math.round(neg.originalFare * 1.06);
      if (driverNum <= neg.proposedFare + 3) {
        const agreed = Math.max(40, driverNum);
        const base = finish(
          {
            key: `neg_free_low_${agreed}`,
            text: `Valla helal olsun ${pAddrNeg}, ₺${agreed} dedin gönlümü aldın! Anlaştık, yolumuz açık olsun!`,
            followUpTopic: 'ankara',
          },
          'chat',
          'money',
          'happy',
          12
        );
        return { ...base, negotiationAction: { outcome: 'accept_offer', agreedFare: agreed } };
      }
      if (driverNum <= maxAcceptable) {
        const base = finish(
          {
            key: `neg_free_mid_${driverNum}`,
            text: `Tamamdır ${pAddrNeg}, ₺${driverNum} ikimiz için de makul! Helalleşelim, hayırlı sürüşler!`,
            followUpTopic: 'ankara',
          },
          'chat',
          'money',
          'happy',
          7
        );
        return { ...base, negotiationAction: { outcome: 'counter_fair', agreedFare: driverNum } };
      }
      const base = finish(
        {
          key: `neg_free_high_${driverNum}`,
          text: `Ohoo ${pAddrNeg}, ₺${driverNum} biraz yüksek kaldı sanki! Normal tarifeden ₺${neg.counterFare} civarı anlaşalım, ne dersin?`,
          followUpTopic: 'negotiation',
        },
        'chat',
        'money',
        'neutral',
        -3
      );
      return {
        ...base,
        followUpChoices: buildNegotiationChoices(neg, passenger, {
          career: context.career ?? 'taxi',
          driverAge: context.driverAge,
          memory: context.memory,
        }),
      };
    }

    if (mentionsMeter) {
      const meterReply =
        context.career === 'tag'
          ? `Tamamdır ${pAddrNeg}, uygulama tarifesinden devam edelim — temiz sürüş olsun yeter.`
          : `Haklısın ${pAddrNeg}, en doğrusu taksimetre ne yazarsa o! Yolumuz açık olsun.`;
      const base = finish(
        { key: 'neg_free_meter', text: meterReply, followUpTopic: 'ankara' },
        'chat',
        'money',
        'neutral',
        2
      );
      return { ...base, negotiationAction: { outcome: 'use_meter', agreedFare: neg.originalFare } };
    }

    if (isMiddle) {
      const base = finish(
        {
          key: 'neg_free_middle',
          text: `İşte güzel teklif ${pAddrNeg}! Ortada ₺${neg.counterFare} olsun, ikimizin de gönlü hoş olsun!`,
          followUpTopic: 'ankara',
        },
        'chat',
        'money',
        'happy',
        8
      );
      return { ...base, negotiationAction: { outcome: 'counter_fair', agreedFare: neg.counterFare } };
    }

    if (isAccept && !isDecline) {
      const base = finish(
        {
          key: 'neg_free_accept',
          text: `Çok sağ olasın ${pAddrNeg}! ₺${neg.proposedFare} anlaştık, gönlün bol olsun — yıldızın benden 5!`,
          followUpTopic: 'ankara',
        },
        'chat',
        'money',
        'happy',
        11
      );
      return { ...base, negotiationAction: { outcome: 'accept_offer', agreedFare: neg.proposedFare } };
    }

    if (isDecline) {
      const base = finish(
        {
          key: 'neg_free_decline',
          text: `Peki ${pAddrNeg}, yakıt masrafı malum — normal tarifeden gidelim o zaman, sorun değil.`,
          followUpTopic: 'traffic',
        },
        'chat',
        'money',
        'neutral',
        -3
      );
      return { ...base, negotiationAction: { outcome: 'decline', agreedFare: neg.originalFare } };
    }
  }

  // 3B. Pending Passenger Cabin Request resolution via natural free-text (accept / decline)
  if (context.phase === 'in_ride' && context.activeRequest?.status === 'pending') {
    const reqType = context.activeRequest.type;
    const isAgree = hasAny(norm, [
      'tamam', 'tabi', 'tabii', 'olur', 'hemen', 'evet', 'aynen', 'bas ustune', 'hay hay', 'rica',
      'aciyorum', 'actim', 'acayim', 'kisiyorum', 'kistim', 'kisayim', 'kapatiyorum', 'kapattim',
      'kapatayim', 'sessiz', 'merak etme', 'yavas', 'sakin', 'rahat', 'pamuk', 'ayarliyorum', 'ayarladim',
      'araliyorum', 'araladim', 'peki', 'elbette', 'memnuniyetle',
    ]);
    const isDecline = hasAny(norm, [
      'olmaz', 'hayir', 'acamam', 'kisamam', 'kapatamam', 'bozuk', 'arizali', 'calismiyor',
      'yapamam', 'imkansiz', 'istemiyorum', 'acmiyorum', 'kismiyorum', 'kalsin', 'boyle iyi', 'yok olmaz',
    ]);

    if (isAgree && !isDecline) {
      const agreeReplies: Record<PassengerRequestType, { text: string; next: string }> = {
        ac: {
          text: 'Oh be, çok sağ ol kaptan! Klima açılınca içerisi hemen ferahladı, eline sağlık!',
          next: 'ankara',
        },
        window: {
          text: 'Harika oldu kaptan, temiz Ankara havası iyi geldi valla! Çok teşekkürler.',
          next: 'weather',
        },
        music: {
          text: 'Süpersin kaptan! Hafif müzikle Başkent yolları acayip keyifli oluyor valla!',
          next: 'ankara',
        },
        volume_down: {
          text: 'Çok teşekkürler kaptan, tam kıvamında oldu şimdi — kafa dinledim!',
          next: 'work',
        },
        quiet: {
          text: 'Çok sağ olasın kaptan, anlayışın yeter. Ben biraz dinleneyim, sessiz sakin devam edelim.',
          next: 'quiet_ack',
        },
        smooth_drive: {
          text: 'Eyvallah kaptan, senden bunu duymak rahatlattı! Pamuk gibi gidelim, bahşişin benden.',
          next: 'ankara',
        },
      };
      const picked = agreeReplies[reqType];
      const base = finish(
        { key: `req_free_ok_${reqType}`, text: picked.text, followUpTopic: picked.next },
        'chat',
        `req_${reqType}`,
        'happy',
        12
      );
      return { ...base, requestAction: { type: reqType, outcome: 'fulfill' } };
    }

    if (isDecline) {
      const declineReplies: Record<PassengerRequestType, string> = {
        ac: 'Peki kaptan, yapacak bir şey yok ama içerisi biraz bunaltıcı oldu doğrusu...',
        window: 'Anladım kaptan, biraz havasız kaldım ama sağlık olsun...',
        music: 'Peki kaptan, sessiz gideriz o zaman sorun değil...',
        volume_down: 'Ah be kaptan başım ağrıyor dedim ama... Neyse bir an önce varalım bari.',
        quiet: 'Keşke biraz dinlenebilseydim kaptan, gerçekten çok yorgundum...',
        smooth_drive: 'Aman kaptan, yine de dikkatli ol lütfen — sarsılmaktan hiç hoşlanmıyorum.',
      };
      const base = finish(
        { key: `req_free_no_${reqType}`, text: declineReplies[reqType], followUpTopic: 'comfort' },
        'chat',
        `req_${reqType}`,
        'annoyed',
        -9
      );
      return { ...base, requestAction: { type: reqType, outcome: 'decline' } };
    }
  }

  // 3C. Proactive free-text cabin actions anytime during ride (klima, cam, müzik, ses kıs, sessiz, sakin sürüş)
  if (context.phase === 'in_ride') {
    const mentionsAc = hasAny(norm, ['klima', 'klimayi', 'kalorifer', 'serinlet', 'isit']);
    const mentionsWindow = hasAny(norm, ['cam ', 'cami ', 'camlari', 'camini', 'pencere', 'havalandir']) || norm === 'cam' || norm === 'cami ac';
    const mentionsVolDown = hasAny(norm, ['sesi kis', 'sesini kis', 'muzigi kis', 'radyoyu kis', 'azaltayim', 'kistim', 'kisiyorum']);
    const mentionsQuiet = hasAny(norm, ['sessiz gidelim', 'sessiz sur', 'muzigi kapattim', 'radyoyu kapattim', 'radyoyu kapatiyorum', 'muzigi kapatiyorum', 'rahatsiz etmeyeyim']);
    const mentionsMusicOpen = hasAny(norm, ['muzik ac', 'radyo ac', 'sarki ac', 'angara havasi ac', 'muzigi actim', 'radyoyu actim']);
    const mentionsSmooth = hasAny(norm, ['sakin suruyorum', 'yavas suruyorum', 'rahat suruyorum', 'pamuk gibi', 'sarsmadan']);

    if (mentionsQuiet) {
      const base = finish(
        { key: 'pro_quiet', text: 'Çok düşüncelisin kaptan, teşekkür ederim. Sessiz sakin devam edelim.', followUpTopic: 'quiet_ack' },
        'chat',
        'req_quiet',
        'happy',
        8
      );
      return { ...base, requestAction: { type: 'quiet', outcome: 'fulfill' } };
    }
    if (mentionsVolDown) {
      const base = finish(
        { key: 'pro_vol', text: 'Çok iyi yaptın kaptan, bu ses seviyesi tam kıvamında oldu!', followUpTopic: 'ankara' },
        'chat',
        'req_volume_down',
        'happy',
        8
      );
      return { ...base, requestAction: { type: 'volume_down', outcome: 'fulfill' } };
    }
    if (mentionsAc && !hasAny(norm, ['kapattim', 'kapatayim', 'acmiyorum', 'bozuk'])) {
      const base = finish(
        { key: 'pro_ac', text: 'Oh ellerine sağlık kaptan, klima açılınca içerisi mis gibi oldu!', followUpTopic: 'weather' },
        'chat',
        'req_ac',
        'happy',
        8
      );
      return { ...base, requestAction: { type: 'ac', outcome: 'fulfill' } };
    }
    if (mentionsWindow && !hasAny(norm, ['kapattim', 'kapatayim', 'acmiyorum'])) {
      const base = finish(
        { key: 'pro_win', text: 'İyi düşündün kaptan, biraz temiz Ankara havası iyi geldi!', followUpTopic: 'weather' },
        'chat',
        'req_window',
        'happy',
        7
      );
      return { ...base, requestAction: { type: 'window', outcome: 'fulfill' } };
    }
    if (mentionsMusicOpen && !context.cabinState?.quietRide) {
      const base = finish(
        { key: 'pro_mus', text: 'Süper fikir kaptan, hafif müzikle yol daha keyifli oluyor!', followUpTopic: 'ankara' },
        'chat',
        'req_music',
        'happy',
        8
      );
      return { ...base, requestAction: { type: 'music', outcome: 'fulfill' } };
    }
    if (mentionsSmooth) {
      const base = finish(
        { key: 'pro_smt', text: 'Çok sağ ol kaptan, böyle sakin ve güvenli sürünce içim rahat ediyor!', followUpTopic: 'ankara' },
        'chat',
        'req_smooth_drive',
        'happy',
        8
      );
      return { ...base, requestAction: { type: 'smooth_drive', outcome: 'fulfill' } };
    }

    // 3D. Quiet-ride respect: keep replies brief & polite without starting new topics or questions!
    if (context.cabinState?.quietRide) {
      const quietReplies: CandidateReply[] = [
        { key: 'q_resp_1', text: 'Sağ olasın kaptan, teşekkürler. Sessiz sakin devam edelim.', followUpTopic: 'quiet_ack' },
        { key: 'q_resp_2', text: 'Tamamdır kaptan, eline sağlık. Ben biraz gözlerimi dinlendireyim.', followUpTopic: 'quiet_ack' },
      ];
      return finish(pick(quietReplies), 'chat', 'quiet_ack', 'happy', 3);
    }
  }

  // 4. Rudeness / grumpy detection (exclude cabin words like "radyoyu/camı kapat")
  const isCabinTogglePhrase = hasAny(norm, ['klima', 'radyo', 'muzik', 'cam', 'ses']);
  if (
    hasAny(norm, ['sus', 'kes', 'salak', 'aptal', 'defol', 'in arabadan', 'terbiyesiz', 'gicik', 'bos yapma', 'sacma', 'sinir']) ||
    (!isCabinTogglePhrase && hasAny(norm, ['kapa']))
  ) {
    const rudeReplies: Record<string, CandidateReply[]> = {
      tourist: [
        { key: 'rude_t1', text: 'Aa bu hiç nazik olmadı kaptan! Lütfen sakin olun, güzelce sohbet ediyorduk.' },
        { key: 'rude_t2', text: 'Neden bu kadar sinirlendin dostum? Sakin gidelim lütfen, neredeyse vardık.' },
      ],
      impatient: [
        { key: 'rude_i1', text: 'Bak zaten acelem var, bir de seninle ağız dalaşına girmeyeyim! Önüne bak sür!' },
        { key: 'rude_i2', text: `Üslubuna dikkat et ${resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory)}, bu gidişle ne yıldız görürsün ne bahşiş!` },
      ],
      retiree: [
        { key: 'rude_r1', text: 'Aşk olsun evladım, büyükle böyle mi konuşulur? Eski Ankara terbiyesi nerede kaldı?' },
        { key: 'rude_r2', text: 'Ayıp ediyorsun oğlum, yakıştıramadım sana.' },
      ],
      auntie: [
        { key: 'rude_a1', text: 'Aaa ayol! Teyzene böyle mi çıkışırsın? Bir daha binmem senin arabana bak!' },
      ],
      default: [
        { key: 'rude_d1', text: 'La gardaşım ne oluyor, iki insan gibi muhabbet edelim dedik ayıp ettin valla!' },
        { key: 'rude_d2', text: 'Sakin ol be kaptan, Başkent yolunda bu gerginliğe ne gerek var — böyle bahşiş bekleme!' },
        { key: 'rude_d3', text: 'Hele bi sakinleş gardaşım, bütün keyfim kaçtı valla.' },
      ],
    };
    const pool = rudeReplies[passenger.personality] ?? rudeReplies.default;
    return finish(pick(pool), 'chat', 'rude', 'annoyed', -16);
  }

  // 5. Explicit topic matchers run FIRST so a new player message is ALWAYS answered immediately (never overridden by an older pending topic!)
  // (Short affirm/deny follow-ups on pendingQuestionTopic run in Section 19B ONLY when no explicit topic was raised.)

  // 6. Asking about the passenger personally (name, job, hometown, destination)
  if (hasAny(norm, ['adin ne', 'ismin ne', 'kimsin', 'nerelisin', 'memleket', 'ne is', 'meslegin', 'nereye', 'ne yapiyorsun', 'ogrenci misin'])) {
    const bioReplies: CandidateReply[] = passenger.isTourist
      ? [
          { key: 'bio_t1', text: `Ben ${passenger.name}! Birkaç günlüğüne Ankara’yı gezmeye geldim, şimdi ${destName} tarafına gidiyorum. Sen kaç yıldır burada şoförsün?`, followUpTopic: 'work' },
        ]
      : [
          { key: 'bio_1', text: `Ben ${passenger.name}, ${passenger.roleTitle.toLocaleLowerCase('tr-TR')} olarak koşturuyorum Ankara’da! Şimdilik ${destName} yolcusuyum. Sen kaç yıldır 06 plaka peşindesin kaptan?`, followUpTopic: 'work' },
          { key: 'bio_2', text: `Buralıyım sayılır kaptan, yıllardır ${curDist} ile ${destName} arasında mekik dokuyorum! Sence Ankara’nın en güzel mahallesi hangisi?`, followUpTopic: 'ankara' },
        ];
    return finish(pick(bioReplies), 'chat', 'personal', 'happy', 10);
  }

  // 6B. Arrival / ETA / comfort / climate questions
  if (hasAny(norm, ['geldik mi', 'ne kadar kaldi', 'kac dakika', 'neredeyiz', 'klima', 'kalorifer', 'cam ac', 'cam kapa', 'rahat misin', 'iyi yolculuklar', 'gorusuruz'])) {
    const isComfort = hasAny(norm, ['klima', 'kalorifer', 'cam', 'rahat']);
    const pool: CandidateReply[] = isComfort
      ? [
          { key: 'cmf_1', text: 'Çok rahatım kaptan, sıcaklığı da tam kararında! Düşündüğün için sağ olasın!', followUpTopic: 'ankara' },
          { key: 'cmf_2', text: 'Araban pırıl pırıl ve konforlu valla, hiç sarsılmadan gidiyoruz!', followUpTopic: 'work' },
        ]
      : [
          { key: 'eta_1', text: `Şu an ${curDist} tarafındayız, ${destName} az kaldı gibi! Sohbet güzel gidince yolun nasıl geçtiğini anlamadım.`, followUpTopic: 'ankara' },
          { key: 'eta_2', text: `Hiç acelem yok kaptan, ${destName} yaklaştı bile — rahat rahat gidelim!`, followUpTopic: 'traffic' },
        ];
    return finish(pick(pool), 'chat', 'comfort', 'happy', 11);
  }

  // 7. Music / Radio / Angara Havası
  if (hasAny(norm, ['muzik', 'radyo', 'sarki', 'turku', 'angara havasi', 'oyun havasi', 'erik dali', 'kasik', 'baglari', 'ses ac', 'dinle'])) {
    const pool: CandidateReply[] = passenger.isTourist
      ? [
          { key: 'mus_t1', text: 'Aaa Türk halk müziği harika! Sesini biraz açabilirsin kaptan, ritmine bayıldım!', followUpTopic: 'ankara' },
        ]
      : [
          { key: 'mus_1', text: 'Aç kaptan aç! Hafif bir "Ankara’nın Bağları" çalmadan Angara mesaisi tamamlanmış sayılmaz! Sen en çok ne dinliyorsun yolda?', followUpTopic: 'music' },
          { key: 'mus_2', text: 'Haha bak elimi şıklatmaya başladım bile! Eski 90’lar ya da hareketli bir Angara havası yola neşe katıyor valla!', followUpTopic: 'music' },
          { key: 'mus_3', text: 'Kısık seste güzel bir türkü açarsan tadından yenmez kaptan, ruhum dinlenir!', followUpTopic: 'ankara' },
        ];
    return finish(pick(pool), 'chat', 'music', 'happy', 12);
  }

  // 8. Ankara food, tea, Aspava, simit
  if (hasAny(norm, ['aspava', 'simit', 'cay', 'kahve', 'doner', 'yemek', 'ac', 'corba', 'helva', 'iskender', 'kokorec', 'pide', 'borek', 'kahvalti', 'lokanta'])) {
    const byPers: Record<string, CandidateReply[]> = {
      student: [
        { key: 'fd_stu1', text: 'Abi öğrenciye Aspava deme gözlerim doluyor! İkram patatesle cacık zaten iki öğün doyuruyor! Senin favori mekanın neresi?', followUpTopic: 'food' },
        { key: 'fd_stu2', text: 'Sabah Kızılay’da çıtır simit + karton bardak çay... Başkent’in resmi kahvaltısı bu valla!', followUpTopic: 'food' },
      ],
      auntie: [
        { key: 'fd_aun1', text: 'Ay dışarıdaki yemekler de güzel ama ev yemeği gibi olur mu oğlum? Yine de sıcak bir Ankara simidine hayır demem!', followUpTopic: 'food' },
      ],
      tourist: [
        { key: 'fd_tou1', text: 'Oh, sıcak Türk çayı ve çıtır simit harika! Herkes Ankara’da Aspava’yı övüyor, gerçekten o kadar güzel mi?', followUpTopic: 'food' },
      ],
      night_owl: [
        { key: 'fd_owl1', text: 'Gece 02:00’de sıcacık çorba üstüne Aspava irmik helvası... Ankara gecelerinin gizli yakıtı bu reis!', followUpTopic: 'food' },
      ],
      default: [
        { key: 'fd_d1', text: 'Ağzımı sulandırdın kaptan! Ankara’da bol soslu Aspava + sıcak irmik helvası üstüne tanımam. Sence en iyisi hangi semtte?', followUpTopic: 'food' },
        { key: 'fd_d2', text: 'Hele bi taze Ankara simidiyle tavşankanı çay olacaktı şimdi, oh mis! İner inmez bir çay ocağına uğrayacağım.', followUpTopic: 'food' },
        { key: 'fd_d3', text: alreadyTalked('food') ? 'Yine yemek konuşmaya döndük kaptan, bu gidişle seni de yemeğe çağıracağım!' : 'Valla karnım guruldadı reis, şu yolculuk bitince güzel bir lokantaya oturayım!', followUpTopic: 'food' },
      ],
    };
    const pool = byPers[passenger.personality] ?? byPers.default;
    return finish(pick(pool), 'chat', 'food', 'happy', 13);
  }

  // 9. Angara slang & Ankara pride / Istanbul comparison
  if (hasAny(norm, ['gardas', 'angara', 'hele', 'reis', '06', 'bebe', 'la', 'istanbul', 'deniz'])) {
    const pool: CandidateReply[] = hasAny(norm, ['istanbul', 'deniz'])
      ? [
          { key: 'ang_ist1', text: 'Haha herkes "Ankara’da deniz yok" der ama burada insanın kalbi deniz gibi geniş gardaş! Sen hiç başka şehirde yaşar mıydın?', followUpTopic: 'ankara' },
          { key: 'ang_ist2', text: 'İstanbul’un trafiğinde ömür geçer kaptan, Ankara’nın düzenli bulvarları ve ayazı bin basar bence!', followUpTopic: 'traffic' },
        ]
      : passenger.isTourist
      ? [
          { key: 'ang_t1', text: 'Haha "Angara"! Yerel ağızda öyle söyleniyormuş, kulağa çok sıcak ve samimi geliyor!', followUpTopic: 'ankara' },
        ]
      : [
          { key: 'ang_1', text: 'Eyvallah gardaşım, 06 plaka farkı bu işte! Senin gibi samimi şoförle yolun yarısı nasıl geçti anlamadım!', followUpTopic: 'ankara' },
          { key: 'ang_2', text: 'Hele bi söyle reis, Angara’nın havasını suyunu bırakıp gidilir mi hiç? Bu şehir başka sarıyor!', followUpTopic: 'ankara' },
          { key: 'ang_3', text: 'Valla "la bebe" demeden Ankara muhabbeti yarım kalır derler, keyfim yerine geldi haha!', followUpTopic: 'music' },
        ];
    return finish(pick(pool), 'chat', 'ankara', 'happy', 12);
  }

  // 10. Traffic, driving, speed, radar, shortcuts
  if (hasAny(norm, ['trafik', 'yogun', 'kilit', 'hiz', 'yavas', 'hizli', 'bas', 'gaz', 'radar', 'nitro', 'yol', 'yetis', 'kestirme', 'surus', 'isik'])) {
    const speedNote = (context.speedKmh ?? 0) > 65 ? 'Maşallah bayağı da seri gidiyoruz!' : '';
    const byPers: Record<string, CandidateReply[]> = {
      impatient: [
        { key: 'tr_imp1', text: `Hah şöyle kaptan, ${destName}'e yetişmem lazım! ${speedNote} Kestirme varsa hiç durma, bahşişini ikiye katlarım!`, mood: 'smug', delta: 9, followUpTopic: 'traffic' },
        { key: 'tr_imp2', text: 'Trafik az çok derken zaman geçiyor, seri ama güvenli akarız değil mi?', mood: 'neutral', delta: 4, followUpTopic: 'traffic' },
      ],
      retiree: [
        { key: 'tr_ret1', text: 'Yavaş yavaş git evladım, acelemiz yok! Eski şoförler gibi efendi sürmen çok hoşuma gitti.', mood: 'happy', delta: 11, followUpTopic: 'ankara' },
      ],
      auntie: [
        { key: 'tr_aun1', text: 'Aman oğlum hızlı gitme, radar ceza yazmasın hem de sağ salim varalım! Annenin duası üstünde olsun.', mood: 'happy', delta: 10, followUpTopic: 'weather' },
      ],
      default: [
        { key: 'tr_d1', text: `Bugün ${curDist} tarafı şaşırtıcı derecede rahat valla! Radarlara dikkat et kaptan, ceza yeme bizim yüzümüzden!`, followUpTopic: 'traffic' },
        { key: 'tr_d2', text: 'Direksiyonun çok rahat kaptan, ne sarsıyorsun ne geriyorsun. Ankara yollarını avucunun içi gibi biliyorsun belli!', followUpTopic: 'ankara' },
        { key: 'tr_d3', text: `Böyle sakin sakin akmak varken Kızılay sıkışıklığını hiç özlemedim! ${destName} yakın mı artık?`, followUpTopic: 'ankara' },
      ],
    };
    const pool = byPers[passenger.personality] ?? byPers.default;
    return finish(pick(pool), 'chat', 'traffic', 'happy', 8);
  }

  // 11. Money, fare, tip, expenses, economy
  if (hasAny(norm, ['para', 'ucret', 'bahsis', 'pahali', 'taksimetre', 'benzin', 'mazot', 'fiyat', 'zam', 'plaka', 'kira', 'masraf', 'ekonomi'])) {
    const pool: CandidateReply[] = [
      {
        key: 'mn_1',
        text:
          passenger.tipGenerosity >= 1.35
            ? 'Masraflar ağır haklısın kaptan, ama güzel sohbetin hatırına inerken gönlümden bol bahşiş kopacak!'
            : 'Yakıt, bakım derken sizin iş de kolay değil abi, emeğinin karşılığı helal olsun.',
        mood: 'smug',
        delta: 10,
        followUpTopic: 'money',
      },
      {
        key: 'mn_2',
        text:
          career === 'taxi'
            ? 'Plaka kirası, durak aidatı kolay değil biliyorum kaptan. Güler yüzlü şoföre bahşiş bırakılır!'
            : 'TAG’da en azından plaka derdi yok ama trafikte yine sen koşturuyorsun, helal olsun!',
        mood: 'happy',
        delta: 9,
        followUpTopic: 'work',
      },
      {
        key: 'mn_3',
        text: 'Taksimetre ne yazarsa öderiz kaptan, yeter ki gönüller hoş olsun — biraz da bahşiş benden!',
        mood: 'happy',
        delta: 11,
        followUpTopic: 'ankara',
      },
    ];
    return finish(pick(pool), 'chat', 'money', 'happy', 9);
  }

  // 12. Weather / Ankara Kar, Yağmur, Sis & Ayaz!
  if (hasAny(norm, ['hava', 'soguk', 'ayaz', 'yagmur', 'kar', 'tipi', 'sis', 'bulut', 'sicak', 'gunes', 'ruzgar', 'usu', 'kis'])) {
    const pAddrW = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] =
      context.weather === 'snow_heavy' || context.weather === 'snow_light'
        ? [
            {
              key: 'wt_snow_1',
              text: `Ankara’ya kar yağınca her yer kartpostal gibi oluyor ${pAddrW}! Hele Dikmen ve Çankaya yokuşlarında usta şoför şart, ellerine sağlık!`,
              followUpTopic: 'weather',
            },
            {
              key: 'wt_snow_2',
              text: `Lapa lapa kar altında arabanın içi sıcacık, inmek istemiyorum valla ${pAddrW}! Kış lastikleri hazır mıydı?`,
              followUpTopic: 'weather',
            },
          ]
        : context.weather === 'fog'
        ? [
            {
              key: 'wt_fog_1',
              text: `Sabah sisi bütün Ankara’yı sarmış ${pAddrW}, Atakule’nin tepesi bile bulutlarda kayboluyor! Yavaş ve sağlam gidişin güven veriyor.`,
              followUpTopic: 'weather',
            },
            {
              key: 'wt_fog_2',
              text: `Bu sisli havada otobüs beklemek eziyetti ${pAddrW}, iyi ki seni buldum!`,
              followUpTopic: 'weather',
            },
          ]
        : context.weather === 'rain'
        ? [
            {
              key: 'wt_rain_1',
              text: `Ankara yağmurunda şemsiye dayanmıyor ${pAddrW}, arabaya binince dünya varmış dedim!`,
              followUpTopic: 'weather',
            },
            {
              key: 'wt_3',
              text: `Ama yağmur sonrası Ankara taşlarının kokusu bir başka güzel oluyor ${pAddrW}, kabul et!`,
              followUpTopic: 'ankara',
            },
          ]
        : [
            {
              key: 'wt_1',
              text: `Ankara ayazı insanın uykusunu saniyede açıyor valla ${pAddrW}! Araban sıcacık, inmek istemiyorum. Kışın çalışmak zor oluyor mu?`,
              followUpTopic: 'weather',
            },
            {
              key: 'wt_2',
              text: `Ankara havasına güven olmaz ki ${pAddrW}! Sabah atkı bere, öğlen güneş gözlüğü — meteoroloji bile pes etti bu şehirden haha!`,
              followUpTopic: 'weather',
            },
          ];
    return finish(pick(pool), 'chat', 'weather', 'happy', 10);
  }

  // 13. Football (Ankaragücü, Gençlerbirliği & Başkent Derbisi!)
  if (hasAny(norm, ['futbol', 'mac', 'ankaragucu', 'genclerbirligi', 'alkaralar', 'gecekondu', 'sari lacivert', 'kirmizi kara', 'gol', 'takim', 'sampiyon', 'derbi', 'tribun', 'stad', 'eryaman', '19 mayis'])) {
    const pAddrFb = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const mentionsAg = hasAny(norm, ['ankaragucu', 'gecekondu', 'sari lacivert', 'imalat']);
    const mentionsGb = hasAny(norm, ['genclerbirligi', 'alkaralar', 'kirmizi kara']);
    const pool: CandidateReply[] = mentionsAg
      ? [
          { key: 'fb_ag1', text: `Sarı-lacivert aşkı bambaşka ${pAddrFb}! Ankaragücü sahaya çıkınca bütün Ankara’da nabız yükseliyor, Eryaman tribünleri inliyor valla!`, delta: 15, followUpTopic: 'football' },
          { key: 'fb_ag2', text: `İmalat-ı Harbiye ruhu başka ${pAddrFb}! Maç günü Ulus’tan Kızılay’a herkes sarı-lacivert atkıyla geziyor — sence bugün gol gelir mi?`, delta: 14, followUpTopic: 'football' },
        ]
      : mentionsGb
      ? [
          { key: 'fb_gb1', text: `Alkaralar deyince Ankara’nın köklü beyefendi kültürü akla gelir ${pAddrFb}! Kırmızı-kara atkı bu şehre çok yakışıyor!`, delta: 15, followUpTopic: 'football' },
          { key: 'fb_gb2', text: `Gençlerbirliği’nin 19 Mayıs akşamları unutulmazdı ${pAddrFb}! Şimdi Eryaman’da da aynı kırmızı-kara tutku sürüyor, skor tahminin ne?`, delta: 14, followUpTopic: 'football' },
        ]
      : passenger.personality === 'football_fan'
      ? [
          { key: 'fb_f1', text: `Başkent takımı deyince akan sular durur ${pAddrFb}! Ankaragücü de Gençlerbirliği de bu şehrin kalbi, dostça rekabet en güzeli! Bu hafta skor tahminin ne?`, delta: 16, followUpTopic: 'football' },
          { key: 'fb_f2', text: `Valla 90+3’te atılan gol gibi sevindim bu muhabbete ${pAddrFb}! İnerken bahşişin benden şampiyonluk primi gibi olacak!`, delta: 15, followUpTopic: 'football' },
        ]
      : [
          { key: 'fb_d1', text: `Ankara’da maç günü stat etrafında korna senfonisi oluyor ${pAddrFb}, haha! Sen sıkı takip ediyor musun Başkent takımlarını?`, delta: 9, followUpTopic: 'football' },
          { key: 'fb_d2', text: `Ankaragücü de Gençlerbirliği de kazanınca şehirde herkesin yüzü gülüyor ${pAddrFb}, o hava çok hoşuma gidiyor!`, delta: 10, followUpTopic: 'ankara' },
        ];
    return finish(pick(pool), 'chat', 'football', 'happy', 11);
  }

  // 13B. Living Ankara City Events (Weddings, Concerts, Holidays, Airport, Lost Property)
  if (hasAny(norm, ['dugun', 'konvoy', 'gelin', 'damat', 'misket', 'halay', 'taki'])) {
    const pAddrEv = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] = [
      { key: 'ev_wed1', text: `Ankara düğününde misket çalmadan olur mu hiç ${pAddrEv}! Konvoy kornaları bile şehre ayrı neşe katıyor!`, followUpTopic: 'wedding' },
      { key: 'ev_wed2', text: `Çok şükür sarsmadan götürüyorsun ${pAddrEv}, düğün kıyafeti kırışmadan salona inelim yeter!`, followUpTopic: 'music' },
    ];
    return finish(pick(pool), 'chat', 'wedding', 'happy', 11);
  }
  if (hasAny(norm, ['konser', 'cso', 'congresium', 'tiyatro', 'sahne', 'bilet'])) {
    const pAddrEv = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] = [
      { key: 'ev_con1', text: `CSO Ada ve Congresium akşamları Ankara’yı bambaşka canlandırıyor ${pAddrEv}! Sen de fırsat buldukça konsere gider misin?`, followUpTopic: 'concert' },
      { key: 'ev_con2', text: `Canlı müzik dinlemek bütün haftanın yorgunluğunu alıyor ${pAddrEv}, iyi ki vaktinde yetiştiriyorsun!`, followUpTopic: 'music' },
    ];
    return finish(pick(pool), 'chat', 'concert', 'happy', 11);
  }
  if (hasAny(norm, ['bayram', 'baklava', 'tatil', '29 ekim', '23 nisan', 'cumhuriyet', 'ziyaret'])) {
    const pAddrEv = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] = [
      { key: 'ev_hol1', text: `İyi bayramlar ${pAddrEv}! Başkent’te bayram sabahları çay, baklava ve büyükleri ziyaret bambaşka güzel!`, followUpTopic: 'holiday' },
      { key: 'ev_hol2', text: `Resmi tatillerde Anıtkabir ve Kızılay dolup taşıyor ${pAddrEv}, insanın içi açılıyor gerçekten!`, followUpTopic: 'ankara' },
    ];
    return finish(pick(pool), 'chat', 'holiday', 'happy', 12);
  }
  if (hasAny(norm, ['esenboga', 'ucak', 'ucus', 'havalimani', 'valiz', 'bavul', 'terminal'])) {
    const pAddrEv = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] = [
      { key: 'ev_air1', text: `Esenboğa yolu uzun ama senin gibi sakin şoförle hiç yormuyor ${pAddrEv}, uçuşa rahat yetişeceğiz!`, followUpTopic: 'airport' },
      { key: 'ev_air2', text: `Valizleri yerleştirirken gösterdiğin özen yeter ${pAddrEv}, Ankara’nın misafirperverliği işte bu!`, followUpTopic: 'ankara' },
    ];
    return finish(pick(pool), 'chat', 'airport', 'happy', 11);
  }
  if (hasAny(norm, ['unutulan', 'emanet', 'telefon', 'cuzdan', 'canta', 'buldum', 'getirdim', 'teslim'])) {
    const pAddrEv = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] = [
      { key: 'ev_lost1', text: `Allah razı olsun ${pAddrEv}! Senin gibi dürüst Ankara esnafı oldukça bu şehrin sırtı yere gelmez!`, followUpTopic: 'ankara' },
      { key: 'ev_lost2', text: `Emanete sahip çıkmak büyük erdemdir ${pAddrEv}, emeğinin karşılığını fazlasıyla hak ediyorsun!`, followUpTopic: 'work' },
    ];
    return finish(pick(pool), 'chat', 'lost_item', 'happy', 13);
  }

  // 14. Work, school, exams, daily stress
  if (hasAny(norm, ['is', 'mesai', 'patron', 'sinav', 'vize', 'final', 'okul', 'universite', 'odtu', 'hacettepe', 'gazi', 'toplanti', 'yorgun', 'uyku', 'tatil', 'memur'])) {
    const pool: CandidateReply[] = [
      { key: 'wk_1', text: 'Sorma kaptan, bütün hafta koştur koştur bitmiyor! Arada böyle iki güzel laf etmek terapi gibi geliyor. Sen ne zaman izin yapıyorsun?', followUpTopic: 'work' },
      { key: 'wk_2', text: 'Başkent’in kaderi bu: sabah evrak ya da ders, akşam eve dönüş! Ama inince sıcak bir çay her şeyi çözer değil mi?', followUpTopic: 'food' },
      { key: 'wk_3', text: 'Haklısın valla, arada kafayı dağıtmak şart! Hafta sonu Kuğulu ya da Eymir tarafına kaçmayı düşünüyorum.', followUpTopic: 'ankara' },
    ];
    return finish(pick(pool), 'chat', 'work', 'happy', 10);
  }

  // 15. TAG vs Taxi rivalry talk
  if (hasAny(norm, ['tag', 'taksi', 'taksici', 'rakip', 'uygulama', 'durak', 'kavga', 'polis'])) {
    const pool: CandidateReply[] = [
      { key: 'riv_1', text: 'Valla sarı taksi de lazım TAG da, yeter ki Ankara’da kimse ayazda beklemesin! Efendi ve temiz süren her şoför baş tacı.', mood: 'smug', followUpTopic: 'money' },
      { key: 'riv_2', text: 'Geçen Kızılay’da bir sarı taksiyle yeşil TAG yan yana ışıklarda bakıştı, film sahnesi gibiydi haha! Senin araban tertemiz maşallah.', mood: 'happy', followUpTopic: 'ankara' },
    ];
    return finish(pick(pool), 'chat', 'rivalry', 'happy', 10);
  }

  // 16. Specific Ankara landmarks & distinct district character (Kızılay, Ulus/Hamamönü, Çankaya, Dikmen, OSTİM, Esenboğa)
  if (
    hasAny(norm, [
      'kizilay', 'tunali', 'anitkabir', 'atakule', 'ulus', 'sihhiye', 'bahceli', 'cankaya',
      'dikmen', 'kecioren', 'asti', 'gar', 'kocatepe', 'guvenpark', 'kale', 'kugulu', 'hamamonu', 'hitit', 'esat', 'ostim', 'sanayi', 'tamir',
    ])
  ) {
    const pAddrDist = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
    const pool: CandidateReply[] = hasAny(norm, ['ostim', 'sanayi', 'tamir'])
      ? [
          { key: 'ak_ostim1', text: `OSTİM’de aradığın her parçayı beş dakikada bulursun ${pAddrDist}, Ankara’nın üretim kalbi orası valla!`, followUpTopic: 'work' },
          { key: 'ak_ostim2', text: `Sanayide ustaların çayı bir başka demli oluyor ${pAddrDist}, yolun düşerse uğramadan geçme!`, followUpTopic: 'food' },
        ]
      : hasAny(norm, ['ulus', 'hamamonu', 'kale'])
      ? [
          { key: 'ak_ulus1', text: `Ulus ve Hamamönü’nün eski Ankara evleri, taş sokakları insanı başka zamana götürüyor ${pAddrDist}!`, followUpTopic: 'ankara' },
          { key: 'ak_ulus2', text: `Ankara Kalesi’nden gün batımını izleyip eski kahvede çay içmek gibisi yok ${pAddrDist}!`, followUpTopic: 'food' },
        ]
      : hasAny(norm, ['dikmen'])
      ? [
          { key: 'ak_dik1', text: `Dikmen yokuşları dik ama manzarası ve mahalle fırınının sıcacık ekmeği her şeye değer ${pAddrDist}!`, followUpTopic: 'food' },
        ]
      : hasAny(norm, ['kizilay', 'guvenpark', 'ataturk bulvari'])
      ? [
          { key: 'ak_kiz1', text: `Kızılay Ankara’nın kalbi ${pAddrDist}; iş hanları, kitapçılar, akşam kalabalığı hiç bitmiyor!`, followUpTopic: 'ankara' },
          { key: 'ak_kiz2', text: `Güvenpark’ın önünden geçerken insan Ankara’da olduğunu hemen hissediyor ${pAddrDist}!`, followUpTopic: 'work' },
        ]
      : hasAny(norm, ['esenboga', 'havalimani'])
      ? [
          { key: 'ak_ese1', text: `Esenboğa yolu ferah ama kışın ayazı sert olur ${pAddrDist}, yine de açık yol insanı rahatlatıyor!`, followUpTopic: 'weather' },
        ]
      : hasAny(norm, ['cankaya', 'tunali', 'kugulu', 'atakule'])
      ? [
          { key: 'ak_can1', text: `Çankaya’nın yeni rezidansları, Tunalı’nın kafeleri ve Kuğulu Park Ankara’ya ayrı zarafet katıyor ${pAddrDist}!`, followUpTopic: 'ankara' },
        ]
      : [
          { key: 'ak_1', text: `Ankara’nın her semtinin ayrı karakteri var ${pAddrDist}! Şu an ${curDist} tarafından geçip ${destName}'e süzülmek bile keyifli. En çok hangi semti seviyorsun?`, followUpTopic: 'ankara' },
          { key: 'ak_2', text: `Anıtkabir’in vakarı, Ankara Kalesi’nin taş sokakları, Atakule’nin manzarası... Bu şehrin kıymetini bilen bilir ${pAddrDist}!`, followUpTopic: 'ankara' },
          { key: 'ak_3', text: `Bak ${curDist} tarafında yıllar önce harika bir pastane vardı, hâlâ duruyor mu acaba? Senin bildiğin eski bir mekan var mı ${pAddrDist}?`, followUpTopic: 'food' },
        ];
    return finish(pick(pool), 'chat', 'ankara', 'happy', 11);
  }

  // 16B. Direct Identity / Occupation / Name / Origin questions (always answer directly!)
  const pAddrDirect = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
  if (hasAny(norm, ['adin ne', 'ismin ne', 'isminiz', 'kimsin', 'ne is', 'meslek', 'meslegin', 'nerelisin', 'kac yas', 'ne yapiyorsun'])) {
    const ageHint =
      passenger.portrait.age === 'senior'
        ? 'Yılların Ankara tecrübesi var bende'
        : passenger.portrait.age === 'young'
        ? 'Genç yaşta Başkent temposuna alıştım'
        : 'Uzun zamandır Ankara’da koşturuyorum';
    const pool: CandidateReply[] = [
      {
        key: 'id_self_1',
        text: `Ben ${passenger.name}, ${passenger.roleTitle.toLocaleLowerCase('tr-TR')} olarak çalışıyorum ${pAddrDirect}. ${ageHint} — sen ne zamandır direksiyon başındasın?`,
        followUpTopic: 'work',
      },
      {
        key: 'id_self_2',
        text: `Adım ${passenger.name} ${pAddrDirect}, ${passenger.roleTitle}yim. Bugün ${curDist} tarafından ${destName} yönüne yetişmeye çalışıyorum, senin günün nasıl gidiyor?`,
        followUpTopic: 'work',
      },
    ];
    return finish(pick(pool), 'chat', 'work', 'happy', 10);
  }

  // 16C. Direct Route / Destination / ETA questions (answer with exact current district & destination!)
  if (hasAny(norm, ['nereye', 'neresi', 'ne kadar kaldi', 'yakin mi', 'uzak mi', 'kac dakika', 'hangi semt', 'neredeyiz', 'varir miyiz'])) {
    const pool: CandidateReply[] = [
      {
        key: 'rt_dest_1',
        text: `${destName} tarafına gidiyoruz ${pAddrDirect}, şu an ${curDist} civarındayız — senin sürüşle rahatça varırız!`,
        followUpTopic: 'traffic',
      },
      {
        key: 'rt_dest_2',
        text: `Hedef ${destName} ${pAddrDirect}! Acelem yok, sağ salim ve konforlu gidelim yeter.`,
        followUpTopic: 'ankara',
      },
    ];
    return finish(pick(pool), 'chat', 'traffic', 'happy', 9);
  }

  // 17. Humor / jokes / laughter
  if (hasAny(norm, ['fikra', 'saka', 'espri', 'haha', 'hehe', 'hahaha', 'komik', 'gul', 'ciddi misin', 'valla mi', 'superdi'])) {
    const pool: CandidateReply[] = [
      { key: 'jk_1', text: `Hahaha alemsin ${pAddrDirect}! Ankara’da yolcuyu güldüren şoför nadir bulunur, bugün şanslı günümmüş!`, followUpTopic: 'music' },
      { key: 'jk_2', text: `Bak gülmekten gözümden yaş geldi ${pAddrDirect}! Ankara’nın resmi esprisi: "Burası gri değil, sadece ciddi duruyor!" Sende başka hikaye var mı?`, followUpTopic: 'ankara' },
    ];
    return finish(pick(pool), 'chat', 'humor', 'happy', 13);
  }

  // 18. Greetings & politeness (strictly age-appropriate Turkish addressing!)
  if (hasAny(norm, ['selam', 'merhaba', 'gunaydin', 'iyi aksamlar', 'hos geldin', 'nasilsin', 'naber', 'keyifler', 'kolay gelsin'])) {
    if (passenger.isTourist) {
      const pool: CandidateReply[] = [
        { key: 'gr_t1', text: `Merhaba ${pAddrDirect}! Çok iyiyim, teşekkürler! Ankara insanı gerçekten çok misafirperver — sende mesai nasıl gidiyor?`, followUpTopic: 'work' },
        { key: 'gr_t2', text: `Selam ${pAddrDirect}, keyfim harika! Ankara’yı gezdikçe daha çok seviyorum!`, followUpTopic: 'ankara' },
      ];
      return finish(pick(pool), 'chat', 'greeting', 'happy', 10);
    }
    const remembered = context.memory && context.memory.ridesCount > 0 ? 'Seni tekrar görmek güzel! ' : '';
    const pool: CandidateReply[] = [
      { key: 'gr_1', text: `${remembered}Aleykümselam ${pAddrDirect}, kolay gelsin! Sende mesai nasıl gidiyor, Başkent sokakları açıldı mı?`, followUpTopic: 'work' },
      { key: 'gr_2', text: `${remembered}Sağ olasın ${pAddrDirect}, senin gibi güler yüzlü 06 şoförüne denk gelmek günümü açtı!`, followUpTopic: 'ankara' },
      { key: 'gr_3', text: `${remembered}İyidir çok şükür ${pAddrDirect}, Ankara koşturmacası işte! Akşama sıcak bir çay mı Aspava mı var planda?`, followUpTopic: 'food' },
    ];
    return finish(pick(pool), 'chat', 'greeting', 'happy', 10);
  }

  // 19. Compliments, thanks & apologies (age-appropriate addressing, realistic — no unrealistic tip promises!)
  if (hasAny(norm, ['tesekkur', 'sag ol', 'eyvallah', 'harika', 'super', 'guzel', 'helal', 'rica', 'pardon', 'kusura bakma', 'ozur'])) {
    const isApology = hasAny(norm, ['pardon', 'kusura bakma', 'ozur']);
    const pool: CandidateReply[] = isApology
      ? [
          { key: 'ap_1', text: `Hiç sorun değil ${pAddrDirect}, olur öyle şeyler trafikte! Kibarlığın yeter, keyifle devam edelim.`, followUpTopic: 'ankara' },
        ]
      : [
          { key: 'th_1', text: `Asıl ben teşekkür ederim ${pAddrDirect}, çok kibar insansın! Seninle yolculuk gerçekten çok rahat geçiyor.`, followUpTopic: 'ankara' },
          { key: 'th_2', text: `Eyvallah ${pAddrDirect}, neşemiz bol olsun! Böyle şoförler çoğalsa Ankara trafiği bile keyifli olur!`, followUpTopic: 'music' },
        ];
    return finish(pick(pool), 'chat', 'thanks', 'happy', 12);
  }

  // 19B. Pure short Turkish follow-ups (evet / hayır / aynen / ya sen?) on the passenger's previous question
  // Runs ONLY after all explicit topic matchers (6–19) so a new player topic is NEVER ignored or answered late!
  const isShortAffirm =
    norm.length <= 24 &&
    hasAny(norm, ['evet', 'aynen', 'tabi', 'tabii', 'kesinlikle', 'dogru', 'olur', 'valla', 'he', 'bence de', 'haklisin', 'aynen oyle', 'katiliyorum']);
  const isShortDeny =
    norm.length <= 24 &&
    hasAny(norm, ['hayir', 'yok', 'degil', 'sanmam', 'bilmem', 'pek degil', 'fark etmez', 'hic']);
  const isTurnBackQuestion =
    norm.length <= 28 && hasAny(norm, ['ya sen', 'peki sen', 'sen?', 'senin', 'sende', 'hangisi', 'nerede', 'neden']);

  if (context.pendingQuestionTopic && (isShortAffirm || isShortDeny || isTurnBackQuestion)) {
    const t = context.pendingQuestionTopic;
    const followUps: Record<string, CandidateReply[]> = {
      food: isShortDeny
        ? [
            { key: 'fu_fd_no1', text: 'Haha tok musun kaptan? Benim midem kazındı valla, inince bir simit kapayım bari! Çayı şekerli mi içersin şekersiz mi?', followUpTopic: 'food' },
            { key: 'fu_fd_no2', text: 'İyi irade varmış sende! Ben Aspava kokusu duyunca dayanamıyorum. Peki Kızılay’da favori bir çay ocağın var mı?', followUpTopic: 'ankara' },
          ]
        : [
            { key: 'fu_fd_yes1', text: 'İşte aradığım damak tadı! Esat’ta gece dumanı tüten soslu dürüm üstüne irmik helvası... Şimdi sen de acıktın değil mi?', followUpTopic: 'food' },
            { key: 'fu_fd_yes2', text: 'Ağzının tadını biliyorsun kaptan! Bir gün mesai çıkışında denk gelirsek çaylar benden olsun. Peki yolda müzik açar mısın genelde?', followUpTopic: 'music' },
          ],
      football: isShortDeny
        ? [
            { key: 'fu_fb_no1', text: 'Anladım kaptan, kafa rahat o zaman! Maç akşamı kalabalıktan kaçmak en iyisi. Peki müzik dinler misin yolda?', followUpTopic: 'music' },
          ]
        : [
            { key: 'fu_fb_yes1', text: 'Harikasın be! Başkent tribünü gibisi yok gerçekten. Bu sezon sence şampiyonluk gelir mi yoksa yine kalp krizi mi?', followUpTopic: 'football' },
            { key: 'fu_fb_yes2', text: 'Helal sana kaptan! Maç çıkışı stadyum önü tam bayram yeri oluyor. Sen hiç stada yolcu yetiştirdin mi son dakikada?', followUpTopic: 'traffic' },
          ],
      weather: isShortDeny
        ? [
            { key: 'fu_wt_no1', text: 'Alışmışsın artık Ankara havasına! Zaten 06 plakalı şoförü ayaz yıkmaz. Peki bu mevsimde en keyifli semt hangisi sence?', followUpTopic: 'ankara' },
          ]
        : [
            { key: 'fu_wt_yes1', text: 'Kesinlikle! Ankara’da evden çıkarken hem güneş gözlüğü hem hırka şart. Araban maşallah sıcacık, hiç inesim yok!', followUpTopic: 'ankara' },
          ],
      traffic: isShortDeny
        ? [
            { key: 'fu_tr_no1', text: 'Olsun kaptan, acele işe şeytan karışır zaten. Sağ salim varalım yeter! Sen genelde hangi saatlerde çıkıyorsun mesaiye?', followUpTopic: 'work' },
          ]
        : [
            { key: 'fu_tr_yes1', text: `Süpersin! Zaten bugün yollar bayağı ferah, ${destName} yaklaştı bile. Direksiyonun bayağı yumuşak, helal olsun!`, followUpTopic: 'ankara' },
          ],
      music: isShortDeny
        ? [
            { key: 'fu_mu_no1', text: 'Bazen motor sesiyle sohbet etmek daha güzel haklısın! Peki en çok hangi semte gitmeyi seviyorsun Ankara’da?', followUpTopic: 'ankara' },
          ]
        : [
            { key: 'fu_mu_yes1', text: 'Oh be, aç gitsin kaptan! Hafif bir Angara havası çalınca kırmızı ışık bile dert olmuyor! Ne zamandır şoförlük yapıyorsun?', followUpTopic: 'work' },
          ],
      work: [
        { key: 'fu_wk_1', text: `Valla benim de günüm yoğun geçti ama seninle sohbet edince yorgunluk uçtu! ${destName}'e varınca biraz nefes alacağım. Akşama planın var mı kaptan?`, followUpTopic: 'food' },
        { key: 'fu_wk_2', text: 'Emeğine sağlık reis, direksiyon başında saatlerce insan taşımak sabır işi. Bugün ilginç bir yolcu denk geldi mi?', followUpTopic: 'ankara' },
      ],
      money: [
        { key: 'fu_mn_1', text: 'Haklısın valla, her şey pahalandı ama güzel hizmetin hakkını veririm ben. Bu sohbetin üstüne bahşişi hak ettin!', followUpTopic: 'ankara' },
      ],
      ankara: [
        { key: 'fu_ak_1', text: `Bence de! Benim favorim Kuğulu Park ve eski Tunalı sokakları — bir de ${destName} havası başka. Sen Ankara’nın yerlisi misin kaptan?`, followUpTopic: 'ankara' },
        { key: 'fu_ak_2', text: 'Ankara’nın kıymetini bilmek lazım gerçekten! Dışarıdan gelen ilk gün şaşırır, ikinci hafta aşık olur. Favori yemeğin ne bu şehirde?', followUpTopic: 'food' },
      ],
    };
    const pool = followUps[t] ?? followUps.ankara;
    return finish(pick(pool), 'chat', t, 'happy', isShortDeny ? 5 : 10);
  }

  // 19B. Direct natural Turkish handlers for Family, Vehicle/Maintenance, Airport/Earnings, Customers & Police!
  const pAddrCore = resolvePassengerAddressToDriver(passenger, context.driverAge ?? 36, context.memory);
  const isColleagueRole = context.speakerRole === 'colleague' || context.speakerRole === 'stand_manager';

  if (hasAny(norm, ['aile', 'cocuk', 'torun', 'anne', 'baba', 'esim', 'evli', 'bekar', 'evde', 'akraba'])) {
    const famPool: CandidateReply[] = [
      {
        key: 'int_fam_1',
        text: `Çok şükür evdekiler iyi ${pAddrCore}! Akşam eve dönüp sevdiklerinle sofraya oturmak bütün yorgunluğu alıyor. Senin ailen nasıl?`,
        followUpTopic: 'family',
      },
      {
        key: 'int_fam_2',
        text: `Sağ olasın sorduğun için ${pAddrCore}, aile her şeyin başı! Hafta sonu fırsat buldukça hep beraber vakit geçiriyoruz.`,
        followUpTopic: 'family',
      },
    ];
    return finish(pick(famPool), 'chat', 'family', 'happy', 10);
  }

  if (hasAny(norm, ['ostim', 'tamir', 'hasar', 'bakim', 'motor', 'lastik', 'jant', 'plaka', 'araban', 'aracin', 'model'])) {
    const vehPool: CandidateReply[] = [
      {
        key: 'int_veh_1',
        text: isColleagueRole
          ? `Arabaya gözün gibi bakacaksın ${pAddrCore}! OSTİM sanayide düzenli bakım yaptırırsan hem yolda bırakmaz hem yolcu konfordan memnun kalır.`
          : `Maşallah aracın çok temiz ve rahat ${pAddrCore}, bakımlı araba bindiğin an kendini belli ediyor!`,
        followUpTopic: 'vehicle',
      },
      {
        key: 'int_veh_2',
        text: isColleagueRole
          ? `Güzel bir üst sınıf araç ve özel plaka işleri bayağı büyütüyor ${pAddrCore}, VIP müşteriler hemen fark ediyor!`
          : `Çok konforlu bir araç gerçekten ${pAddrCore}, Ankara yollarında hiç sarsılmadan gidiyoruz!`,
        followUpTopic: 'vehicle',
      },
    ];
    return finish(pick(vehPool), 'chat', 'vehicle', 'happy', 10);
  }

  if (hasAny(norm, ['esenboga', 'havalimani', 'ucak', 'ucus', 'terminal', 'valiz'])) {
    const airPool: CandidateReply[] = [
      {
        key: 'int_air_1',
        text: isColleagueRole
          ? `Esenboğa seferleri gerçekten vardiya kurtarıyor ${pAddrCore}! Sakin sürünce havalimanı yolcuları güzel bahşiş de bırakıyor.`
          : `Esenboğa yolu uzun ama böyle keyifli sohbetle hiç sıkıcı gelmiyor ${pAddrCore}, zamanında yetişelim yeter!`,
        followUpTopic: isColleagueRole ? 'airport_earnings' : 'airport',
      },
      {
        key: 'int_air_2',
        text: isColleagueRole
          ? `Otel ve havalimanı hattı özellikle sabah ve akşam uçuşlarında çok bereketli oluyor ${pAddrCore}.`
          : `Valizler bagajda rahat, ben de hiç stres yapmadan uçağa yetişeceğim sayende ${pAddrCore}!`,
        followUpTopic: isColleagueRole ? 'airport_earnings' : 'airport',
      },
    ];
    return finish(pick(airPool), 'chat', isColleagueRole ? 'airport_earnings' : 'airport', 'happy', 11);
  }

  if (hasAny(norm, ['polis', '155', 'memur', 'devriye', 'emniyet', 'asayis'])) {
    const polPool: CandidateReply[] = [
      {
        key: 'int_pol_1',
        text: `Polis ekipleri sağ olsun ${pAddrCore}, sokaklarda devriye görünce hem şoför hem yolcu kendini güvende hissediyor.`,
        followUpTopic: 'police',
      },
      {
        key: 'int_pol_2',
        text: `Kurallara uyduktan sonra polislerle hiç sıkıntı olmaz ${pAddrCore}, ters bir yolcu çıkarsa da kavgasız gürültüsüz çözüyorlar.`,
        followUpTopic: 'police',
      },
    ];
    return finish(pick(polPool), 'chat', 'police', 'happy', 8);
  }

  // 19C. Ask for topic-aware clarification cleanly whenever player message is gibberish, cryptic or not understood!
  const pAddr = pAddrCore;
  if (isMessageUnclear(raw, norm)) {
    const activeT = context.pendingQuestionTopic || 'work';
    const topicHintMap: Record<string, string> = {
      airport_earnings: 'Esenboğa seferleri ve kazanç konusunu',
      airport: 'Esenboğa uçuşunu',
      money: 'kazanç ve bahşiş konusunu',
      customers: 'yolcular ve puan konusunu',
      vehicle: 'araç ve bakım konusunu',
      family: 'aile konusunu',
      football: 'maç ve futbol konusunu',
      food: 'yemek ve çay konusunu',
      traffic: 'trafik ve yolları',
      weather: 'hava durumunu',
      music: 'müzik konusunu',
      police: 'polis ve devriye konusunu',
    };
    const topicHint = topicHintMap[activeT];
    const clarifyPool: CandidateReply[] = [
      {
        key: 'clarify_1',
        text: topicHint
          ? `Tam anlayamadım ${pAddr}, az önce konuştuğumuz ${topicHint} mu diyorsun yoksa başka bir şey mi sordun?`
          : `Kusura bakma ${pAddr}, motor sesinden tam anlayamadım — ne demek istedin?`,
        followUpTopic: activeT,
      },
      {
        key: 'clarify_2',
        text: `Efendim ${pAddr}? Biraz daha açık söyler misin, tam çıkaramadım söylediklerini.`,
        followUpTopic: activeT,
      },
    ];
    return finish(pick(clarifyPool), 'chat', 'clarify', 'neutral', 0);
  }

  // 20. Context-aware, age-appropriate & question-aware 100% Turkish personality fallback (NEVER repetitive!)
  const askedQuestion = raw.includes('?') || hasAny(norm, ['mi', 'mu', 'mi?', 'ne', 'nasil', 'kim', 'nerede', 'kac', 'sence']);
  const weatherCue =
    context.weather === 'snow_heavy' || context.weather === 'snow_light'
      ? 'karlı'
      : context.weather === 'rain'
      ? 'yağmurlu'
      : context.weather === 'fog'
      ? 'sisli'
      : 'ferah';
  const fallbackByType: Record<string, CandidateReply[]> = {
    tourist: [
      { key: 'fb_tou1', text: askedQuestion ? `Ne güzel sordun ${pAddr}! Türkçem geliştikçe Ankara’yı daha çok seviyorum — burada senin en sevdiğin yer neresi?` : `Çok haklısın ${pAddr}! ${curDist} sokaklarından ${destName} yönüne bu ${weatherCue} havada giderken şehri izlemek çok keyifli!`, followUpTopic: 'ankara' },
      { key: 'fb_tou2', text: `Aynen öyle ${pAddr}! Burada akşam yemekten sonra herkes mutlaka çay içiyor, bu gelenek çok hoşuma gitti!`, followUpTopic: 'food' },
      { key: 'fb_tou3', text: `Çok naziksin ${pAddr}, seninle sohbet edince ${destName} yolu hemen bitiverdi sanki!`, followUpTopic: 'work' },
    ],
    student: [
      { key: 'fb_stu1', text: askedQuestion ? `Valla bana sorarsan ${pAddr}, Ankara’da her şeyin çözümü iki bardak çay ve iyi bir arkadaş grubu! Sen ne dersin?` : `Aynen öyle ${pAddr}, üniversite yıllarında Ankara insana çok şey katıyor. Sınavlar bitse de Kuğulu’da otursak!`, followUpTopic: 'food' },
      { key: 'fb_stu2', text: `Haha bunu arkadaşlara kesin anlatırım ${pAddr}! Senin öğrencilik anıların var mı buralarda?`, followUpTopic: 'ankara' },
    ],
    civil_servant: [
      { key: 'fb_civ1', text: askedQuestion ? `Güzel soru ${pAddr}, Başkent’te her şey biraz düzen ve sabır istiyor doğrusu. Siz nasıl görüyorsunuz?` : `Doğru tespit ${pAddr}, mesai bitince insan böyle sakin bir sohbetle kafa dinlemek istiyor.`, followUpTopic: 'work' },
      { key: 'fb_civ2', text: `Katılıyorum size ${pAddr}! ${curDist} tarafından geçerken eski günler geldi aklıma, zaman çabuk geçiyor.`, followUpTopic: 'ankara' },
    ],
    retiree: [
      { key: 'fb_ret1', text: askedQuestion ? `Vallahi ${pAddr}, 40 yıllık Ankara tecrübemle söyleyeyim: bu şehirde dostluk eskimez! Sen de öyle düşünmez misin?` : `Çok doğru söyledin ${pAddr}, senin gibi aklı başında sohbeti tatlı insanlarla yolculuk etmek beni mutlu ediyor.`, followUpTopic: 'ankara' },
      { key: 'fb_ret2', text: `Eskiden Ulus’tan Kızılay’a yürürken herkes birbirine selam verirdi ${pAddr}. Şimdiki gençler hep telefonda!`, followUpTopic: 'work' },
    ],
    impatient: [
      { key: 'fb_imp1', text: askedQuestion ? `Kısaca söyleyeyim ${pAddr}: şu an tek derdim ${destName}'e vaktinde inmek, sonra konuşuruz haha!` : `Aynen haklısın ${pAddr}, muhabbet güzel ama akıcı gidelim!`, followUpTopic: 'traffic' },
      { key: 'fb_imp2', text: `Tamam ${pAddr} süpersin, vaktinde inelim de bugün yetişecek çok işim var!`, followUpTopic: 'work' },
    ],
    business: [
      { key: 'fb_bus1', text: askedQuestion ? `Net konuşayım ${pAddr}: Ankara’da işini dürüst yapan her zaman uzun vadede kazanır. Sizde işler bu ay nasıl?` : `Güzel bir bakış açısı ${pAddr}, toplantı öncesi iyi kafa dağıttım sayende.`, followUpTopic: 'work' },
      { key: 'fb_bus2', text: `Böyle pratik düşünen insanlarla konuşmak keyifli ${pAddr}, yolculuk çok rahat geçiyor.`, followUpTopic: 'ankara' },
    ],
    auntie: [
      { key: 'fb_aun1', text: askedQuestion ? `Ay ${pAddr} ne güzel sordun! Benim fikrim: insanın ağzının tadı yerinde olsun gerisi hallolur. Sen yemek yedin mi bakayım?` : `Ay çok doğru dedin ${pAddr}! Bunu bizim apartmandaki komşulara da anlatacağım!`, followUpTopic: 'food' },
      { key: 'fb_aun2', text: `Valla seninle sohbet o kadar tatlı ki ${curDist} yolunu hiç anlamadım ${pAddr}, ellerine sağlık!`, followUpTopic: 'weather' },
    ],
    football_fan: [
      { key: 'fb_fan1', text: askedQuestion ? `Valla ${pAddr} her konuyu dönüp dolaşıp Başkent futboluna bağlarım ben, haha! Hafta sonu statta mısın?` : `İyi dedin ${pAddr}, bu sohbet 90 dakika uzatmasız akar valla!`, followUpTopic: 'football' },
    ],
    night_owl: [
      { key: 'fb_owl1', text: askedQuestion ? `Gecenin bu saatinde derin soru sordun ${pAddr}! Bence bir sıcak çorba içince bütün cevaplar bulunur, ne dersin?` : `Valla tam gece muhabbeti oldu bu ${pAddr}, arkadan hafif bir müzik de olsa tadından yenmez!`, followUpTopic: 'music' },
    ],
    default: [
      { key: 'fb_def1', text: askedQuestion ? `Güzel soru ${pAddr}! ${passenger.roleTitle} gözüyle bakınca ${destName} tarafına varana kadar bunu çözeriz — senin fikrin ne?` : `Valla haklısın ${pAddr}, Angara mesaisinde her gün ayrı bir hikaye çıkıyor!`, followUpTopic: 'ankara' },
      { key: 'fb_def2', text: `Bak bunu hiç böyle düşünmemiştim ${pAddr}, güzel tespit! Peki bugün başka ilginç bir olay oldu mu yolda?`, followUpTopic: 'work' },
      { key: 'fb_def3', text: `İyi dedin ${pAddr}, seninle muhabbet acayip sardı! Bu ${weatherCue} havada ${curDist} sokaklarından geçmek çok keyifli.`, followUpTopic: 'food' },
    ],
  };

  const pool = fallbackByType[passenger.personality] ?? fallbackByType.default;
  return finish(pick(pool), 'chat', 'chat', 'happy', 8);
}

export function createFareNegotiation(
  passenger: PassengerArchetype,
  opts: {
    originalFare: number;
    career: CareerMode;
    destinationName: string;
    driverAge?: number;
    memory?: PassengerMemoryEntry;
    seed: number;
  }
): FareNegotiationState {
  const original = Math.max(60, Math.round(opts.originalFare));
  // Fair, realistic Ankara negotiation: passenger offers ~85-88% of fare; fair middle counter is ~94-95%
  const proposed = Math.max(50, Math.round((original * (0.85 + (Math.abs(opts.seed) % 4) * 0.01)) / 5) * 5);
  const counter = Math.max(proposed + 5, Math.round(((original + proposed) * 0.5) / 5) * 5);
  const pAddr = resolvePassengerAddressToDriver(passenger, opts.driverAge ?? 36, opts.memory);
  const pAddrCap = capitalizeTr(pAddr);

  const taxiPrompts = [
    `${pAddrCap}, ${opts.destinationName} yolu malum — taksimetreyle uğraşmasak düz ₺${proposed} anlaşsak olur mu?`,
    `Şimdi ${pAddr}, bütçeyi biraz sıkı tutuyorum da… ₺${original} yerine ₺${proposed} versem gönlün razı olur mu?`,
    `${pAddrCap}, güzel sohbetle gideriz — şu yolu düz ₺${proposed} yuvarlasak ikimiz de mutlu oluruz, ne dersin?`,
  ];
  const tagPrompts = [
    `${pAddrCap}, uygulama ₺${original} gösterdi ama biraz yoğunluk farkı binmiş — ₺${proposed} yapabilir miyiz?`,
    `Selam ${pAddr}, TAG tarifesi ₺${original} çıktı, düz ₺${proposed} anlaşsak hemen 5 yıldızı basarım!`,
  ];
  const pool = opts.career === 'tag' ? tagPrompts : taxiPrompts;
  const promptText = pool[Math.abs(opts.seed) % pool.length];

  return {
    status: 'pending',
    originalFare: original,
    proposedFare: proposed,
    counterFare: counter,
    promptText,
  };
}

export function buildNegotiationChoices(
  neg: FareNegotiationState,
  passenger: PassengerArchetype,
  opts: { career: CareerMode; driverAge?: number; memory?: PassengerMemoryEntry }
): DialogueChoice[] {
  const dAddr = resolveDriverAddressToPassenger(passenger, opts.driverAge ?? 36, opts.memory);
  const pAddr = resolvePassengerAddressToDriver(passenger, opts.driverAge ?? 36, opts.memory);
  const meterLabel =
    opts.career === 'tag'
      ? `Kusura bakmayın ${dAddr}, uygulama tarifesi ₺${neg.originalFare} üzerinden gidelim.`
      : `Kusura bakmayın ${dAddr}, ben taksimetreyi açayım — ne yazarsa onu ödersiniz.`;
  const meterReply =
    opts.career === 'tag'
      ? `Haklısın ${pAddr}, sistem ne diyorsa o olsun — temiz ve rahat gidelim yeter.`
      : `Doğru söylüyorsun ${pAddr}, taksimetre en adili. Yolumuz açık olsun.`;

  return [
    {
      id: `neg_accept_${neg.proposedFare}`,
      label: `Hay hay ${dAddr}, canınız sağ olsun — ₺${neg.proposedFare} anlaştık!`,
      tone: 'friendly',
      reply: `Valla helal olsun ${pAddr}, gönlün bolmuş! 5 yıldız ve güzel bahşiş benden!`,
      moodAfter: 'happy',
      satisfactionDelta: 12,
      followUpTopic: 'ankara',
      negotiationAction: { outcome: 'accept_offer', agreedFare: neg.proposedFare },
    },
    {
      id: `neg_counter_${neg.counterFare}`,
      label: `Yakıt masrafı malum ${dAddr}, ortada ₺${neg.counterFare} anlaşalım — ikimiz de kazanalım!`,
      tone: 'ankara',
      reply: `İşte güzel pazarlık ${pAddr}! ₺${neg.counterFare} tamamdır, el sıkıştık say!`,
      moodAfter: 'happy',
      satisfactionDelta: 7,
      followUpTopic: 'ankara',
      negotiationAction: { outcome: 'counter_fair', agreedFare: neg.counterFare },
    },
    {
      id: `neg_meter_${neg.originalFare}`,
      label: meterLabel,
      tone: 'grumpy',
      reply: meterReply,
      moodAfter: 'neutral',
      satisfactionDelta: 1,
      followUpTopic: 'traffic',
      negotiationAction: { outcome: 'use_meter', agreedFare: neg.originalFare },
    },
  ];
}

export function buildEventRideOpener(
  missionKind: MissionKind,
  passenger: PassengerArchetype,
  opts: {
    destinationName: string;
    eventTitle?: string;
    driverAge?: number;
    memory?: PassengerMemoryEntry;
    seed: number;
  }
): { prompt: string; topic: string } | null {
  const pAddr = resolvePassengerAddressToDriver(passenger, opts.driverAge ?? 36, opts.memory);
  const pAddrCap = capitalizeTr(pAddr);
  const s = Math.abs(opts.seed);
  if (missionKind === 'matchday') {
    const isAg = passenger.id === 'ag_taraftar_serkan' || (opts.eventTitle ?? '').includes('Ankaragücü');
    const isGb = passenger.id === 'gb_taraftar_deniz' || (opts.eventTitle ?? '').includes('Gençlerbirliği');
    const lines = isAg
      ? [
          `${pAddrCap}, sarı-lacivert atkım hazır! Bugün Ankaragücü sahada, ${opts.destinationName} yolunda skor tahminin ne?`,
          `Tribün havası sardı bütün şehri ${pAddr}! Sence bugün Ankaragücü erken gol bulur mu?`,
        ]
      : isGb
      ? [
          `${pAddrCap}, kırmızı-kara ruhuyla maça gidiyoruz! Gençlerbirliği bugün ${opts.destinationName} tarafında yüzümüzü güldürür mü sence?`,
          `Alkaralar sahaya çıkıyor ${pAddr}! Eski 19 Mayıs günleri gibi güzel bir maç olur inşallah, sen futbol izler misin?`,
        ]
      : [
          `${pAddrCap}, bugün Başkent’te maç günü coşkusu var! Ankaragücü mü Gençlerbirliği mi, sen hangi tarafı destekliyorsun?`,
        ];
    return { prompt: lines[s % lines.length], topic: 'football' };
  }
  if (missionKind === 'wedding') {
    const lines = [
      `${pAddrCap}, bu akşam Ankara düğününe gidiyoruz! Konvoya takılmadan ${opts.destinationName} tarafına şık şık inelim olur mu?`,
      `Misket çalmadan düğün salonuna yetişmem lazım ${pAddr}! Sence Ankara düğünlerinin en güzel yanı ne?`,
    ];
    return { prompt: lines[s % lines.length], topic: 'wedding' };
  }
  if (missionKind === 'concert') {
    const lines = [
      `${pAddrCap}, bu akşam ${opts.destinationName} tarafında harika bir konser var! Kapı açılışına rahatça yetişiriz değil mi?`,
      `Ankara’nın konser akşamları bir başka güzel oluyor ${pAddr}! Yolda biraz müzikten konuşalım mı?`,
    ];
    return { prompt: lines[s % lines.length], topic: 'concert' };
  }
  if (missionKind === 'holiday') {
    const lines = [
      `İyi bayramlar ${pAddr}! Elimde baklava tepsisiyle ${opts.destinationName} ziyaretine gidiyorum, sarsmadan sürelim olur mu?`,
      `Bayram bereketi yollarda belli oluyor ${pAddr}! Tatilde mesai yapmak zor mu yoksa keyifli mi?`,
    ];
    return { prompt: lines[s % lines.length], topic: 'holiday' };
  }
  if (missionKind === 'airport') {
    const lines = [
      `${pAddrCap}, Esenboğa uçuşuna yetişiyoruz! Valizler bagajda sağlam, sakin ve konforlu bir transfer yapalım lütfen.`,
      `Ankara’dan ayrılmak hep biraz hüzünlü ${pAddr}… Esenboğa yolunda iki çift laf edelim mi?`,
    ];
    return { prompt: lines[s % lines.length], topic: 'airport' };
  }
  return null;
}

export function computeRideStarRating(params: {
  satisfaction: number;
  crashCount: number;
  hardBrakeCount: number;
  chattedCount: number;
  wasDelayed: boolean;
  requestStatus?: 'pending' | 'fulfilled' | 'declined';
  negotiationStatus?: 'pending' | 'agreed' | 'meter' | 'declined';
  isLostItemReturn?: boolean;
}): {
  stars: number;
  reviewLine: string;
  comfortScore: number;
  dialogueScore: number;
} {
  if (params.isLostItemReturn) {
    return {
      stars: 5.0,
      reviewLine: 'Unutulan eşyamı eksiksiz yetiştirdi, gerçek Ankara esnafı! ★★★★★',
      comfortScore: 100,
      dialogueScore: 100,
    };
  }
  const satNorm = Math.max(0, Math.min(1, params.satisfaction / 100));
  const comfortPenalty = params.crashCount * 0.28 + Math.min(4, params.hardBrakeCount) * 0.05 + (params.wasDelayed ? 0.14 : 0);
  const comfortNorm = Math.max(0, Math.min(1, 1 - comfortPenalty));

  let dialogueNorm = 0.72;
  if (params.chattedCount >= 2) dialogueNorm += 0.2;
  else if (params.chattedCount === 1) dialogueNorm += 0.12;
  if (params.requestStatus === 'fulfilled') dialogueNorm += 0.12;
  else if (params.requestStatus === 'declined') dialogueNorm -= 0.18;
  if (params.negotiationStatus === 'agreed') dialogueNorm += 0.08;
  dialogueNorm = Math.max(0, Math.min(1, dialogueNorm));

  const weighted = satNorm * 0.5 + comfortNorm * 0.3 + dialogueNorm * 0.2;
  const rawStars = 1 + weighted * 4;
  // Round to nearest 0.1 star cleanly between 1.0 and 5.0
  const stars = Number(Math.max(1.0, Math.min(5.0, rawStars)).toFixed(1));

  let reviewLine: string;
  if (stars >= 4.7) {
    reviewLine =
      params.chattedCount > 0
        ? 'Hem sürüşü pamuk gibi hem sohbeti çok beyefendi! Kesinlikle 5 yıldız.'
        : 'Sakin, güvenli ve tertemiz yolculuk — Ankara’nın en iyi kaptanlarından!';
  } else if (stars >= 4.1) {
    reviewLine = 'Gayet keyifli ve düzenli bir yolculuktu, emeğine sağlık kaptan.';
  } else if (stars >= 3.2) {
    reviewLine = params.wasDelayed
      ? 'Biraz geciktik ama yine de sağ salim ulaştık.'
      : 'İdare eder, sürüş biraz daha yumuşak olabilirdi.';
  } else {
    reviewLine =
      params.crashCount > 0
        ? 'Çok sarsıldık, biraz daha dikkatli ve sakin sürüş bekliyorum.'
        : 'İletişim ve konfor zayıftı, bir dahakine daha özenli olmalı.';
  }

  return {
    stars,
    reviewLine,
    comfortScore: Math.round(comfortNorm * 100),
    dialogueScore: Math.round(dialogueNorm * 100),
  };
}

export function generateFictionalTagCode(): string {
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function verifyTagRideCode(expectedCode: string, providedCode: string): boolean {
  const exp = expectedCode.replace(/\D/g, '');
  const got = providedCode.replace(/\D/g, '');
  return exp.length === 4 && exp === got;
}

// Offline Turkish Web Speech TTS helper
export function speakTurkish(text: string, enabled: boolean, gender: 'm' | 'f' = 'm', senior = false): void {
  if (!enabled) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'tr-TR';
    const voices = window.speechSynthesis.getVoices();
    const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (trVoice) utter.voice = trVoice;
    utter.rate = senior ? 0.94 : 1.05;
    utter.pitch = gender === 'f' ? 1.15 : senior ? 0.85 : 0.96;
    window.speechSynthesis.speak(utter);
  } catch {
    // Graceful no-op when TTS is unavailable
  }
}

export function stopSpeaking(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export interface MicSession {
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  // The iPhone app asks for no microphone or speech permission, so voice typing is not offered there.
  if (getNativePlatform() === 'ios') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startTurkishMicInput(callbacks: {
  onResult: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): MicSession | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
  };

  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    callbacks.onError('Tarayıcı sesli konuşma tanımayı desteklemiyor.');
    callbacks.onEnd();
    return null;
  }

  try {
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim();
      if (text) callbacks.onResult(text);
    };
    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        callbacks.onError('Mikrofon izni verilmedi. Yazarak konuşmaya devam edebilirsin.');
      } else {
        callbacks.onError('Ses algılanamadı, tekrar dene veya yaz.');
      }
    };
    rec.onend = () => callbacks.onEnd();
    rec.start();
    return {
      stop: () => {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    callbacks.onError('Mikrofon başlatılamadı.');
    callbacks.onEnd();
    return null;
  }
}
