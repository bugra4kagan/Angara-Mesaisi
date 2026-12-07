import { PassengerArchetype, PortraitSpec } from '../types/game';

export interface FamiliarDriverDef {
  id: string;
  name: string;
  title: string;
  plateCode: string;
  carColor: string;
  portrait: PortraitSpec;
  hornGreetings: string[];
  stopOpeners: string[];
  returningOpeners: string[];
  archetype: PassengerArchetype;
}

function makeColleagueArchetype(
  id: string,
  name: string,
  roleTitle: string,
  personality: PassengerArchetype['personality'],
  portrait: PortraitSpec,
  openers: string[],
  choices: Array<{ label: string; reply: string; satisfactionDelta: number; mood: 'happy' | 'neutral' | 'smug' }>
): PassengerArchetype {
  return {
    id,
    name,
    roleTitle,
    personality,
    portrait,
    spriteColor: '#f5be18',
    preferredPickups: ['kizilay', 'guvenpark'],
    preferredDropoffs: ['tunali', 'ulus'],
    greetings: openers,
    pickupChoices: {
      accept: 'Eyvallah!',
      acceptReply: 'Kolay gelsin kaptan!',
      politeReject: 'Sonra görüşürüz!',
      politeRejectReply: 'Hayırlı işler!',
      sassyReject: 'Yolun açık olsun!',
      sassyRejectReply: 'Sana da kaptan!',
      shortReject: 'Görüşürüz!',
      shortRejectReply: 'Sağ olasın!',
    },
    inRideTopics: [{ prompt: openers[0], choices }],
    dropoffHappy: 'Hayırlı işler kaptan!',
    dropoffNeutral: 'Görüşürüz!',
    dropoffGrumpy: 'Kolay gelsin!',
    rivalReaction: 'Aman dikkat!',
    tipGenerosity: 1.0,
    patience: 1.5,
    rating: 5.0,
  };
}

/**
 * Niyazi Abi — Original Turkish taxi-sitcom-inspired manager of the 06 Başkent Taksi Durağı.
 * Assigns radio pickup missions (including Esenboğa Airport & Hotel VIP runs) with warm Ankara humor!
 */
export const NIYAZI_ABI = {
  id: 'stand_manager_niyazi',
  name: 'Niyazi Abi',
  title: '06 Başkent Taksi Durağı Müdürü',
  standName: 'Niyazi Abi · 06 Başkent Durağı',
  portrait: {
    skin: '#e0ad84',
    hairColor: '#5c5852',
    hairStyle: 'receding',
    shirtColor: '#8f4c2c',
    accentColor: '#f4b41a',
    hat: 'flatcap',
    glasses: 'round',
    facialHair: 'handlebar',
    accessory: 'none',
    age: 'senior',
    gender: 'm',
    bgColor: '#f5d996',
    noseStyle: 'big',
    jawStyle: 'square',
  } as PortraitSpec,
  radioLinesStandard: [
    'Telsiz açık mı evlat? Çayını soğutma ama şuradan acil yolcu var, kap gel!',
    'Alo merkez! Niyazi Abin konuşuyor — bizim duraktan müşteriye hızlı uzan bakalım!',
    'Gardaş boş gezme, mis gibi yolcu düştü! Güler yüzlü karşıla, durağın namı yürüsün!',
    'Evladım Kızılay hattı açıldı, şu müşteriyi alıver de akşama semaveri tazeleyelim!',
  ],
  radioLinesAirport: [
    'Kaptan müjde! Esenboğa Havalimanı yolcusu düştü — tarife ballı, temiz sür bahşişi kap!',
    'Alo evlat, uçağa yetişecek misafir var! Esenboğa hattı senin, sakin ve güvenli sür!',
    'Niyazi Abin sana kıyak geçti: Esenboğa Havalimanı transferi! Çaylar akşam senden artık!',
  ],
  radioLinesHotel: [
    'Oğlum otel kapısından VIP misafir çağırdı! Nazik ol, yumuşak sür — bahşiş bol olur!',
    'Telsizden özel çağrı: Ankara Otel misafiri bekliyor! Arabayı parlatıp yanaş bakalım!',
  ],
  standOpeners: [
    'Hoş geldin evlat! Çay yeni demlendi, bir bardak içmeden çıkma! Mesai nasıl gidiyor bakalım?',
    'Aferin kaptan, durağa uğramayı unutmamışsın! Şaban az önce telsizi açık unuttu, bütün Ankara türkü dinledi haha!',
    'Gel otur soluklan gardaşım! Esenboğa ve otel çağrıları bugün bereketli, akıllı sürersen cebin dolar!',
  ],
  archetype: makeColleagueArchetype(
    'stand_manager_niyazi',
    'Niyazi Abi',
    'Durak Müdürü · 06 Başkent Durağı',
    'retiree',
    {
      skin: '#e0ad84',
      hairColor: '#5c5852',
      hairStyle: 'receding',
      shirtColor: '#8f4c2c',
      accentColor: '#f4b41a',
      hat: 'flatcap',
      glasses: 'round',
      facialHair: 'handlebar',
      accessory: 'none',
      age: 'senior',
      gender: 'm',
      bgColor: '#f5d996',
      noseStyle: 'big',
      jawStyle: 'square',
    },
    ['Hoş geldin evlat! Semaver fokurduyor, bir bardak çay içer misin yoksa telsizden iş mi vereyim?'],
    [
      {
        label: 'Sağ ol Niyazi Abi, bir çay içip hemen yeni müşteriye çıkıyorum!',
        reply: 'İşte benim has şoförüm! Telsizi açık tut, Esenboğa ya da otel düşerse ilk sana veriyorum!',
        satisfactionDelta: 12,
        mood: 'happy',
      },
      {
        label: 'Bugün Şaban ile Cemil yine durakta atıştı mı?',
        reply: 'Sorma evlat! Şaban yine piyango çıkarsa durağa helikopter alacağım diyordu, Cemil gülmekten çayını döktü!',
        satisfactionDelta: 10,
        mood: 'smug',
      },
    ]
  ),
};

/**
 * Recurring familiar taxi colleagues roaming Ankara streets: Şaban, Cemil, Fikret & Murat!
 * Players get friendly horn greetings when passing them and can chat while safely stopped.
 */
export const FAMILIAR_DRIVERS: FamiliarDriverDef[] = [
  {
    id: 'fam_saban',
    name: 'Şaban',
    title: 'Durağın Neşesi · 06 T 104',
    plateCode: '06 T 104',
    carColor: '#ffbf00',
    portrait: {
      skin: '#e8bc96',
      hairColor: '#2b211a',
      hairStyle: 'curly',
      shirtColor: '#f4b41a',
      accentColor: '#1f5ea8',
      hat: 'cap',
      glasses: 'none',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#fae09e',
      noseStyle: 'big',
      jawStyle: 'round',
    },
    hornGreetings: [
      'Şaban korna çaldı: "Bip bip! Kolay gelsin gardaş, Niyazi Abi çayı demledi haberin olsun!"',
      'Şaban el salladı: "Kaptan! Az önce Aspava önünden geçtim, kokusu arabaya doldu valla!"',
      'Şaban selektör yaptı: "Hayırlı işler reis! Bugün kısmetimiz açık hissediyorum!"',
    ],
    stopOpeners: [
      'Vay gardaşım durmuşsun! İki dakika soluklanalım — sence bugün piyango çıksa durağa kaç tane lüks taksi alırız?',
      'Kaptan hele bi bak, az önce Kızılay’da turist bir abiye simit tarif ettim, adam bana iki kat bahşiş verdi! Sende işler nasıl?',
    ],
    returningOpeners: [
      'Ooo yine denk geldik gardaş! Geçen sohbetten sonra Niyazi Abi bana yine çay ısmarladı haha! Nasıl gidiyor mesai?',
    ],
    archetype: makeColleagueArchetype(
      'fam_saban',
      'Şaban',
      'Tanıdık Taksici · Durağın Neşesi',
      'talkative',
      {
        skin: '#e8bc96',
        hairColor: '#2b211a',
        hairStyle: 'curly',
        shirtColor: '#f4b41a',
        accentColor: '#1f5ea8',
        hat: 'cap',
        glasses: 'none',
        facialHair: 'mustache',
        accessory: 'none',
        age: 'adult',
        gender: 'm',
        bgColor: '#fae09e',
        noseStyle: 'big',
        jawStyle: 'round',
      },
      ['Vay gardaşım durmuşsun! İki laflayalım, mesai nasıl akıyor?'],
      [
        {
          label: 'Keyifler yerinde Şaban, senin neşen yeter bu Ankara’ya!',
          reply: 'Eyvallah kaptan! Akşam durakta çay-simit benden olsun, rast gelsin!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
        {
          label: 'Esenboğa tarafında bugün iyi yolcu var mı?',
          reply: 'Olmaz mı! Niyazi Abi az önce iki otel müşterisi kaptı, telsizden gözünü ayırma!',
          satisfactionDelta: 10,
          mood: 'smug',
        },
      ]
    ),
  },
  {
    id: 'fam_cemil',
    name: 'Cemil',
    title: 'Kestirme Ustası · 06 T 218',
    plateCode: '06 T 218',
    carColor: '#f7b500',
    portrait: {
      skin: '#dfb18c',
      hairColor: '#241c17',
      hairStyle: 'spiky',
      shirtColor: '#2b476e',
      accentColor: '#f4b41a',
      hat: 'none',
      glasses: 'sunglasses',
      facialHair: 'stubble',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#d9e6f5',
      noseStyle: 'hook',
      jawStyle: 'square',
    },
    hornGreetings: [
      'Cemil korna çaldı: "Kaptan! Tunalı üst yol açık, oradan ak!"',
      'Cemil el salladı: "Hayırlı mesailer ortak, radarlara göz kulak ol!"',
      'Cemil korna çaldı: "Nasılsın reis, Kızılay bugün pamuk gibi!"',
    ],
    stopOpeners: [
      'Selam ortak! Güzel yerde durmuşsun. Ben az önce Çankaya otel önünden Esenboğa’ya bir yolcu attım, tertemiz iş! Sende durumlar ne?',
      'Kaptan, Ankara’nın bütün kestirmelerini ikimizden iyi bilen yok! Bugün hangi semt daha bereketli sence?',
    ],
    returningOpeners: [
      'Vay benim kadim mesai ortağım! Yine yolda buluştuk — bugün kaç sefer devirdin bakalım?',
    ],
    archetype: makeColleagueArchetype(
      'fam_cemil',
      'Cemil',
      'Tanıdık Taksici · Kestirme Ustası',
      'business',
      {
        skin: '#dfb18c',
        hairColor: '#241c17',
        hairStyle: 'spiky',
        shirtColor: '#2b476e',
        accentColor: '#f4b41a',
        hat: 'none',
        glasses: 'sunglasses',
        facialHair: 'stubble',
        accessory: 'none',
        age: 'adult',
        gender: 'm',
        bgColor: '#d9e6f5',
        noseStyle: 'hook',
        jawStyle: 'square',
      },
      ['Selam ortak! Yollar bugün akıcı, sende mesai nasıl?'],
      [
        {
          label: 'Süper gidiyor Cemil, senin kestirme tüyon var mı bugün?',
          reply: 'Sıhhiye’den Ulus’a giderken sağ şeridi tut, akıp gidiyorsun! Bol kazançlar ortak!',
          satisfactionDelta: 12,
          mood: 'smug',
        },
        {
          label: 'Otellerle Esenboğa hattı bugün çok kârlı!',
          reply: 'Aynen öyle! Yumuşak sürünce turist misafirler acayip bahşiş bırakıyor.',
          satisfactionDelta: 10,
          mood: 'happy',
        },
      ]
    ),
  },
  {
    id: 'fam_fikret',
    name: 'Fikret',
    title: 'Eski Toprak · 06 T 058',
    plateCode: '06 T 058',
    carColor: '#ebb115',
    portrait: {
      skin: '#dcb08b',
      hairColor: '#8c8a86',
      hairStyle: 'receding',
      shirtColor: '#5c6a57',
      accentColor: '#d9a441',
      hat: 'flatcap',
      glasses: 'square',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'senior',
      gender: 'm',
      bgColor: '#e8dfc8',
      noseStyle: 'normal',
      jawStyle: 'normal',
    },
    hornGreetings: [
      'Fikret Abi korna çaldı: "Kolay gelsin evlat, sakin sür sağ salim kazan!"',
      'Fikret Abi el salladı: "Hayırlı işler kaptan, akşama durakta tavla atarız!"',
    ],
    stopOpeners: [
      'Merhaba evlat, acele etmeden durman hoşuma gitti. 1986’da bu sokaklarda az direksiyon sallamadık — şimdi bile aynı sıcaklık var!',
      'Selam kaptan! Bir bardak demli çay gibi muhabbeti özledim. Yolcular bugün güler yüzlü mü?',
    ],
    returningOpeners: [
      'Yine denk geldik evlat! Eski Ankara sokakları senin gibi efendi şoförlerle güzel oluyor. Nasılsın bakalım?',
    ],
    archetype: makeColleagueArchetype(
      'fam_fikret',
      'Fikret Abi',
      'Kıdemli Taksici · Eski Toprak',
      'retiree',
      {
        skin: '#dcb08b',
        hairColor: '#8c8a86',
        hairStyle: 'receding',
        shirtColor: '#5c6a57',
        accentColor: '#d9a441',
        hat: 'flatcap',
        glasses: 'square',
        facialHair: 'mustache',
        accessory: 'none',
        age: 'senior',
        gender: 'm',
        bgColor: '#e8dfc8',
        noseStyle: 'normal',
        jawStyle: 'normal',
      },
      ['Merhaba evlat, sakin sakin akıyor musun Ankara’da?'],
      [
        {
          label: 'Sağ ol Fikret Abi, senden öğrendiğimiz gibi efendi sürüyoruz!',
          reply: 'Aferin oğlum! Temiz sürüş hem yakıttan kazandırır hem yolcudan dua ve bahşiş getirir!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
        {
          label: 'Akşam durakta Niyazi Abi’nin çayına yetişirim!',
          reply: 'Bekleriz evlat, taze simit de alırız yanına!',
          satisfactionDelta: 10,
          mood: 'happy',
        },
      ]
    ),
  },
  {
    id: 'fam_murat',
    name: 'Murat',
    title: '06 Ritim · 06 T 342',
    plateCode: '06 T 342',
    carColor: '#ffd026',
    portrait: {
      skin: '#e5b892',
      hairColor: '#1f1916',
      hairStyle: 'short',
      shirtColor: '#256347',
      accentColor: '#ffd43b',
      hat: 'beanie',
      glasses: 'none',
      facialHair: 'none',
      accessory: 'headphones',
      age: 'young',
      gender: 'm',
      bgColor: '#d5f0e0',
      noseStyle: 'button',
      jawStyle: 'thin',
    },
    hornGreetings: [
      'Murat korna çaldı: "Bip biiip! Selam abi, jantlar parlıyor maşallah!"',
      'Murat el salladı: "Kolay gelsin kaptan! Angara havası son ses mi?"',
    ],
    stopOpeners: [
      'Selam abi! Az durmuşsun diye yanaştım — bu hafta Ankara maçı ne olur sence? Bir de yeni araba almayı düşünüyorum mağazadan!',
      'Kaptan naber ya! Gece Tunalı ve Bahçeli yolcuları acayip keyifli oluyor, müzik açınca bahşişler uçuyor!',
    ],
    returningOpeners: [
      'Ooo abi yine karşılaştık! Geçen konuşmamızdan beri radyo hiç susmadı bende haha! Nasıl gidiyor?',
    ],
    archetype: makeColleagueArchetype(
      'fam_murat',
      'Murat',
      'Genç Taksici · 06 Ritim',
      'football_fan',
      {
        skin: '#e5b892',
        hairColor: '#1f1916',
        hairStyle: 'short',
        shirtColor: '#256347',
        accentColor: '#ffd43b',
        hat: 'beanie',
        glasses: 'none',
        facialHair: 'none',
        accessory: 'headphones',
        age: 'young',
        gender: 'm',
        bgColor: '#d5f0e0',
        noseStyle: 'button',
        jawStyle: 'thin',
      },
      ['Selam abi! Mesai nasıl, müzikler açık mı?'],
      [
        {
          label: 'Açık Murat, hafif Angara havasıyla yollar su gibi akıyor!',
          reply: 'İşte benim abim! Kazasız belasız bol kazançlar!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
        {
          label: 'Bu hafta Başkent takımı kazanır diyorum!',
          reply: 'Ağzından bal damlıyor abi, stada yolcu taşırken marş söyleriz!',
          satisfactionDelta: 14,
          mood: 'happy',
        },
      ]
    ),
  },
];
