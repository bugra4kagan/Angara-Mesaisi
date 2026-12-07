import { LearnedResponse, PassengerArchetype, PassengerMemoryEntry, PortraitMood } from '../types/game';
import { getDistrictById } from '../data/ankaraMapData';

export interface FreeChatResult {
  reply: string;
  mood: PortraitMood;
  satisfactionDelta: number;
  intent: 'chat' | 'accept' | 'reject' | 'defuse_rival';
  topicTag?: string;
  matchedLearned?: boolean;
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
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(norm: string, keywords: string[]): boolean {
  return keywords.some((k) => norm.includes(normalizeTr(k)));
}

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

export function buildReturningGreeting(
  passenger: PassengerArchetype,
  memory: PassengerMemoryEntry | undefined,
  baseGreeting: string
): string {
  if (!memory || memory.ridesCount <= 0) return baseGreeting;
  const count = memory.ridesCount + 1;
  if (memory.lastMood === 'annoyed') {
    return `Yine mi sen kaptan?! Umarım bu sefer (${count}. yolculuk) daha sakin sürersin. ${baseGreeting}`;
  }
  const lastTopic = memory.lastTopics[memory.lastTopics.length - 1];
  if (lastTopic === 'food') {
    return `Ooo kaptan, geçen seferki Aspava muhabbeti hâlâ aklımda! ${baseGreeting}`;
  }
  if (lastTopic === 'football') {
    return `Vay benim taraftar kaptanım, yine denk geldik! ${baseGreeting}`;
  }
  if (lastTopic === 'weather') {
    return `Selam kaptan, geçen sefer Ankara ayazından dert yanmıştık hatırladın mı? ${baseGreeting}`;
  }
  return `Ooo yine sen kaptan! Artık müdavimin oldum (${count}. kez)! ${baseGreeting}`;
}

export function evaluateFreeConversation(
  userInput: string,
  passenger: PassengerArchetype,
  context: {
    phase: 'pickup' | 'in_ride' | 'rival';
    destinationId?: string;
    trafficLabel?: string;
    learnedResponses: LearnedResponse[];
    turnCount: number;
    memory?: PassengerMemoryEntry;
    sessionTopics?: string[];
  }
): FreeChatResult {
  const raw = userInput.trim();
  const norm = normalizeTr(raw);
  const seed = norm.length * 7 + context.turnCount * 13 + passenger.name.length * 3;
  const alreadyTalked = (tag: string) => Boolean(context.sessionTopics?.includes(tag));

  // 1. Editable learned responses always come first
  for (const item of context.learnedResponses) {
    const trig = normalizeTr(item.trigger);
    if (trig && (norm === trig || norm.includes(trig))) {
      return {
        reply: item.reply,
        mood: 'happy',
        satisfactionDelta: 10,
        intent: 'chat',
        topicTag: 'learned',
        matchedLearned: true,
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

  // 3. Rival encounter confrontation diplomacy!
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

  // 4. Rudeness / grumpy detection
  if (hasAny(norm, ['sus', 'kes', 'salak', 'aptal', 'defol', 'in arabadan', 'terbiyesiz', 'gicik', 'kapa'])) {
    const rudeReplies: Record<string, string[]> = {
      tourist: ['Oh! That is not very polite! Lütfen sakin olun!', 'Hey, why so angry? Calm down please!'],
      impatient: ['Bak zaten acelem var, bir de seninle tartışmayayım!', 'Sürüşüne bak kardeşim, laf yetiştirme!'],
      retiree: ['Aşk olsun evladım, büyükle böyle mi konuşulur?', 'Ayıp ediyorsun oğlum, yakıştıramadım.'],
      default: ['Aaa ne oluyor kaptan, bir şey mi dedik?!', 'Sakin ol ya, alt tarafı yolculuk yapıyoruz!', 'Bu üslupla bahşiş falan bekleme valla!'],
    };
    const pool = rudeReplies[passenger.personality] ?? rudeReplies.default;
    return {
      reply: pick(pool, seed),
      mood: 'annoyed',
      satisfactionDelta: -18,
      intent: 'chat',
      topicTag: 'rude',
    };
  }

  // 5. Ankara food & culture (Aspava, simit, çay, döner)
  if (hasAny(norm, ['aspava', 'simit', 'cay', 'kahve', 'doner', 'yemek', 'ac', 'corba', 'helva'])) {
    const reply = alreadyTalked('food')
      ? 'Yine acıktırdın beni kaptan, inince ilk iş Aspava dürüm söylüyorum!'
      : pick(
          [
            'Ağzımı sulandırdın kaptan! Angara’da gece sıcak Aspava + irmik helvası üstüne yok!',
            'Hele bi taze Ankara simidiyle demli çay olacaktı şimdi, oh mis!',
            'Valla inince ilk iş güzel bir çay içeceğim, sen de gel ısmarlayayım reis!',
          ],
          seed
        );
    return { reply, mood: 'happy', satisfactionDelta: 13, intent: 'chat', topicTag: 'food' };
  }

  // 5b. Light, natural Angara street flavor
  if (hasAny(norm, ['gardas', 'angara', 'hele', 'reis', 'kizilaya cek', '06'])) {
    const reply = passenger.isTourist
      ? 'Haha! "Angara" — I heard locals say that! Çok sempatik!'
      : pick(
          [
            'Eyvallah gardaşım, Angara’nın yolları senden sorulur valla!',
            'Hele bi Kızılay’a doğru süzülelim reis, seninle muhabbet akıyor!',
            '06 plaka farkı bu işte, Angara havası bambaşka oluyor!',
          ],
          seed
        );
    return { reply, mood: 'happy', satisfactionDelta: 11, intent: 'chat', topicTag: 'angara' };
  }

  // 6. Traffic, speed, radar, road
  if (hasAny(norm, ['trafik', 'yogun', 'kilit', 'hiz', 'yavas', 'radar', 'nitro', 'yol', 'yetis'])) {
    const trafficNote = context.trafficLabel ? `(${context.trafficLabel})` : '';
    const reply =
      passenger.personality === 'impatient'
        ? `Trafik ${trafficNote} bahanemiz olmasın kaptan, ara sokaktan kaçalım geç kalıyorum!`
        : alreadyTalked('traffic')
        ? 'Doğru dedin, Ankara trafiğini konuşmakla bitmez valla!'
        : pick(
            [
              'Kızılay ve Sıhhiye hep böyle valla, sabırlı git yeter ki sağ salim varalım.',
              'Radarlara dikkat et kaptan, ceza yeme bizim yüzümüzden!',
              'Ankara trafiğini senden iyi bilen mi var, keyfine bak!',
            ],
            seed
          );
    return {
      reply,
      mood: passenger.personality === 'impatient' ? 'annoyed' : 'neutral',
      satisfactionDelta: passenger.personality === 'impatient' ? -2 : 7,
      intent: 'chat',
      topicTag: 'traffic',
    };
  }

  // 7. Money, fare, tip, expenses, plate rental
  if (hasAny(norm, ['para', 'ucret', 'bahsis', 'pahali', 'taksimetre', 'benzin', 'fiyat', 'zam', 'plaka', 'kira', 'masraf'])) {
    return {
      reply:
        passenger.tipGenerosity >= 1.4
          ? 'Masraflar ağır haklısın kaptan, güzel sürersen bahşişin bol bol gelecek!'
          : pick(
              [
                'Yakıt, bakım, plaka kirası derken sizin iş de kolay değil abi, emeğin helal olsun.',
                'Taksimetre ne yazarsa öderiz kaptan, yeter ki dolaştırma!',
                'Güzel sohbet ettik, gönlümden kopan bahşişi bırakacağım.',
              ],
              seed
            ),
      mood: 'smug',
      satisfactionDelta: 7,
      intent: 'chat',
      topicTag: 'money',
    };
  }

  // 8. Weather / Ankara Ayazı / Rain
  if (hasAny(norm, ['hava', 'soguk', 'ayaz', 'yagmur', 'kar', 'sicak', 'gunes'])) {
    const reply = alreadyTalked('weather')
      ? 'Ankara havasını tahmin etmek loto tutturmak gibi gerçekten!'
      : pick(
          [
            'Aleykümselam! Ankara ayazı insanı diri tutar derler ama kemiklerim üşüdü valla!',
            'Arabanın içi sıcacık, dışarıdaki Ankara havasına çıkasım gelmiyor hiç!',
            'Ankara havasına güven olmaz kaptan, sabah mont öğlen tişört!',
          ],
          seed
        );
    return { reply, mood: 'happy', satisfactionDelta: 9, intent: 'chat', topicTag: 'weather' };
  }

  // 9. Football
  if (hasAny(norm, ['futbol', 'mac', 'ankaragucu', 'genclerbirligi', 'gol', 'takim', 'sampiyon'])) {
    return {
      reply:
        passenger.personality === 'football_fan'
          ? 'Başkent takımı deyince akan sular durur kaptan! Tribün ruhu ölmez!'
          : 'Ankara’da derbi günü trafiğe çıkmak cesaret işi, haha!',
      mood: 'happy',
      satisfactionDelta: passenger.personality === 'football_fan' ? 16 : 7,
      intent: 'chat',
      topicTag: 'football',
    };
  }

  // 10. TAG vs Taxi rivalry talk
  if (hasAny(norm, ['tag', 'taksici', 'rakip', 'uygulama', 'durak', 'kavga', 'polis'])) {
    return {
      reply: pick(
        [
          'Valla sarı taksi de lazım TAG da, yeter ki Ankara’da kimse ayazda kalmasın!',
          'Geçen gün Kızılay’da taksiyle TAG sürücüsü korna yarışı yapıyordu, çok güldüm!',
          'Kim efendi ve temiz sürerse benim favorim odur kaptan!',
        ],
        seed
      ),
      mood: 'smug',
      satisfactionDelta: 9,
      intent: 'chat',
      topicTag: 'rivalry',
    };
  }

  // 11. Ankara landmarks & districts
  if (
    hasAny(norm, [
      'kizilay',
      'tunali',
      'anitkabir',
      'atakule',
      'ulus',
      'sihhiye',
      'bahceli',
      'cankaya',
      'dikmen',
      'kecioren',
      'asti',
      'gar',
      'kocatepe',
      'guvenpark',
    ])
  ) {
    const destName = context.destinationId ? getDistrictById(context.destinationId as never).name : 'hedefe';
    return {
      reply: pick(
        [
          `Ankara’nın her semtinin ayrı bir ruhu var valla. ${destName} tarafına varmak üzereyiz değil mi?`,
          'Anıtkabir’den Atakule’ye bu şehrin kıymetini bilmek lazım kaptan!',
          'Bak o tarafta eskiden harika bir çay bahçesi vardı, hâlâ duruyor mu acaba?',
        ],
        seed
      ),
      mood: 'happy',
      satisfactionDelta: 10,
      intent: 'chat',
      topicTag: 'ankara',
    };
  }

  // 12. Greetings & Warm Turkish politeness
  if (hasAny(norm, ['selam', 'merhaba', 'gunaydin', 'iyi aksamlar', 'hos geldin', 'nasilsin', 'naber', 'keyifler'])) {
    if (passenger.isTourist) {
      return {
        reply: pick(
          [
            'Merhaba my friend! Ankara is so friendly, thank you!',
            'Hello! Çok iyiyim, teşekkürler! Turkish hospitality is number one!',
          ],
          seed
        ),
        mood: 'happy',
        satisfactionDelta: 10,
        intent: 'chat',
        topicTag: 'greeting',
      };
    }
    const rememberedPrefix =
      context.memory && context.memory.ridesCount > 0 ? 'Seni tekrar görmek güzel! ' : '';
    return {
      reply:
        rememberedPrefix +
        pick(
          [
            'Aleykümselam kaptan, iyiyim şükür! Sende mesai nasıl gidiyor?',
            'Sağ olasın be abi, senin gibi güler yüzlü şoföre denk gelmek şans!',
            'İyidir valla, Ankara koşturmacası işte! Allah kolaylık versin.',
          ],
          seed
        ),
      mood: 'happy',
      satisfactionDelta: 9,
      intent: 'chat',
      topicTag: 'greeting',
    };
  }

  // 13. Compliments & thanks
  if (hasAny(norm, ['tesekkur', 'sag ol', 'eyvallah', 'harika', 'super', 'guzel', 'helal', 'rica'])) {
    return {
      reply: pick(
        [
          'Asıl ben teşekkür ederim kaptan, çok kibar insansın!',
          'Eyvallah abi, neşemiz bol olsun!',
          'Sana kesin 5 yıldız veriyorum, yolun açık olsun!',
        ],
        seed
      ),
      mood: 'happy',
      satisfactionDelta: 12,
      intent: 'chat',
      topicTag: 'thanks',
    };
  }

  // 14. Personality-driven contextual fallback
  const fallbackByType: Record<string, string[]> = {
    tourist: [
      'Haha, my Turkish is still learning! Ama Ankara çok güzel, thank you!',
      'Yes yes! Very interesting! Look at these lively Ankara streets!',
    ],
    student: [
      'Valla aynen öyle abi, üniversite hayatı Ankara’da bir başka yaşanıyor.',
      'Haklısın kaptan, sınavlar bitse de biraz Kuğulu Park’ta otursak!',
    ],
    civil_servant: [
      'Doğru tespit şoför bey, Başkent’te her şey düzen ister.',
      'Hak veriyorum size, mesai bitince insan kafa dinlemek istiyor.',
    ],
    retiree: [
      'Çok doğru söyledin evladım, senin gibi düşünen gençler görmek güzel.',
      'Eskiden de böyle konuşurduk oğlum, insan değişmiyor şehir büyüyor.',
    ],
    impatient: [
      'Aynen aynen haklısın, yeter ki şu kırmızı ışıklara takılmayalım!',
      'Tamam kaptan süpersin, biraz daha seri gidelim yeter!',
    ],
    business: [
      'Güzel bir bakış açısı, toplantıya girmeden iyi kafa dağıttım.',
      'Katılıyorum, Ankara’da işini iyi yapan her zaman kazanır.',
    ],
    auntie: [
      'Ay çok doğru dedin oğlum! Bizim komşulara da bunu anlatacağım!',
      'Valla seninle sohbet çok güzel, yol hemen bitti sanki!',
    ],
    default: [
      'Valla haklısın kaptan, Angara mesaisinde her gün yeni bir hikaye!',
      'İyi dedin gardaş, seninle muhabbet sarmaya başladı!',
      'Bak bunu hiç böyle düşünmemiştim, güzel tespit reis!',
    ],
  };

  const pool = fallbackByType[passenger.personality] ?? fallbackByType.default;
  return {
    reply: pick(pool, seed),
    mood: 'happy',
    satisfactionDelta: 7,
    intent: 'chat',
  };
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
