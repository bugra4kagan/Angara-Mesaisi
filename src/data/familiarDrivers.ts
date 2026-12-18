import standManagerNiyaziImg from '../assets/portraits/stand_manager_niyazi.webp';
import famSabanImg from '../assets/portraits/fam_saban.webp';
import famCemilImg from '../assets/portraits/fam_cemil.webp';
import famFikretImg from '../assets/portraits/fam_fikret.webp';
import famMuratImg from '../assets/portraits/fam_murat.webp';
import tagFamKaanImg from '../assets/portraits/tag_fam_kaan.webp';
import tagFamElifImg from '../assets/portraits/tag_fam_elif.webp';
import tagFamKeremImg from '../assets/portraits/tag_fam_kerem.webp';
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
    imageUrl: standManagerNiyaziImg,
    skin: '#d9a47c',
    hairColor: '#9ca3af',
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
    'Boş gezme kaptan, mis gibi yolcu düştü! Güler yüzlü karşıla, durağın namı yürüsün!',
    'Evladım Kızılay hattı açıldı, şu müşteriyi alıver de akşama semaveri tazeleyelim!',
    'Merkezden anons: Efendi bir müşterimiz araç bekliyor, yıldız puanını parlatma zamanı!',
    'Alo kaptan! Bizim durağın eski müşterisi aradı, temiz sürüşle gönlünü fethet bakalım!',
  ],
  radioLinesAirport: [
    'Kaptan müjde! Esenboğa Havalimanı yolcusu düştü — tarife ballı, temiz sür bahşişi kap!',
    'Alo evlat, uçağa yetişecek misafir var! Esenboğa hattı senin, sakin ve güvenli sür!',
    'Niyazi Abin sana kıyak geçti: Esenboğa Havalimanı transferi! Çaylar akşam senden artık!',
    'Esenboğa uçuşu iniş yaptı evlat! Valizli misafir hazır bekliyor, kaçırma şu seferi!',
  ],
  radioLinesHotel: [
    'Oğlum otel kapısından VIP misafir çağırdı! Nazik ol, yumuşak sür — bahşiş bol olur!',
    'Telsizden özel çağrı: Ankara Otel misafiri bekliyor! Arabayı parlatıp yanaş bakalım!',
    'Çankaya resepsiyonundan aradılar evlat, seçkin bir konuk var — 5 yıldızlık hizmet isterim!',
  ],
  radioLinesMatchday: [
    'Alo kaptan! Maç günü tribünler coştu, atkılı taraftar stadyuma yetişecek — kap gel!',
    'Evladım bugün Ankara’da maç havası var! Stadyum hattında tarife bereketli, kaçırma!',
    'Merkezden maç anonsu: Taraftar yolda bekliyor, dostça muhabbetle bol bahşişi kaparsın!',
  ],
  radioLinesWedding: [
    'Evlat düğün mevsimi açıldı! Şık giyinmiş misafirler düğün salonuna yetişecek, tertemiz götür!',
    'Alo kaptan! Ankara düğününe çağrı düştü — misket çalmadan misafiri kapıya bırakıver!',
  ],
  radioLinesConcert: [
    'Kaptan CSO Ada ve Congresium hattı canlandı! Konser yolcusu bekliyor, kaçırma!',
    'Alo merkez! Akşam konser çıkışı hareketli, kültürlü misafirimiz seni bekliyor evlat!',
  ],
  radioLinesHoliday: [
    'Bayram ve tatil bereketi başladı evlat! Akraba ziyaretine giden yolcu bekliyor, güler yüzle al!',
    'Alo kaptan! Resmi tatilde herkes yollarda — baklava kutusunu devirmeden yumuşak sür!',
  ],
  radioLinesLostItem: [
    'Alo evlat, acil durum! Az önceki yolcu arka koltukta eşyasını unutmuş — dürüstlük durağımızın şerefidir, hemen ulaştıralım!',
    'Kaptan telsize kulak ver! Müşteri eşyasını arabada unuttuğunu fark etti, götürüp teslim et de hem helallik hem güzel ödül al!',
  ],
  standOpeners: [
    'Hoş geldin evlat! Çay yeni demlendi, bir bardak içmeden çıkma! Mesai nasıl gidiyor bakalım?',
    'Aferin kaptan, durağa uğramayı unutmamışsın! Şaban az önce telsizi açık unuttu, bütün Ankara türkü dinledi haha!',
    'Gel otur soluklan evlat! Esenboğa ve otel çağrıları bugün bereketli, akıllı sürersen cebin dolar!',
    'Hoş geldin aslanım! Müşteri yıldız puanların kulağıma geliyor — efendi şoför her zaman kazanır!',
    'Gel hele bir soluklan evlat! Bugün şehirde maç, düğün, konser derken Ankara hiç durmuyor maşallah!',
  ],
  archetype: makeColleagueArchetype(
    'stand_manager_niyazi',
    'Niyazi Abi',
    'Durak Müdürü · 06 Başkent Durağı',
    'retiree',
    {
      imageUrl: standManagerNiyaziImg,
      skin: '#d9a47c',
      hairColor: '#9ca3af',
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
      {
        label: 'Bugün şehirde maç, düğün ya da özel bir hareket var mı abi?',
        reply: 'Olmaz mı evlat! Maç günleri Eryaman-Ulus hattı, akşamları düğün ve konser çıkışları acayip bereketli. Telsizden hiç ayrılma!',
        satisfactionDelta: 12,
        mood: 'happy',
      },
      {
        label: 'Unutulan eşya falan olursa hemen haber et abi!',
        reply: 'Helal olsun benim dürüst şoförüme! Geçen ay Fikret Abi unutulan cüzdanı götürdü, adam durağa bir tepsi baklava yolladı!',
        satisfactionDelta: 14,
        mood: 'happy',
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
      imageUrl: famSabanImg,
      skin: '#f0c6a2',
      hairColor: '#2b1e17',
      hairStyle: 'curly',
      shirtColor: '#e69d14',
      accentColor: '#1f5ea8',
      hat: 'none',
      glasses: 'none',
      facialHair: 'none',
      accessory: 'scarf_yellow',
      age: 'adult',
      gender: 'm',
      bgColor: '#fde6ad',
      noseStyle: 'button',
      jawStyle: 'round',
    },
    hornGreetings: [
      'Şaban korna çaldı: "Bip bip! Kolay gelsin dostum, Niyazi Abi çayı demledi haberin olsun!"',
      'Şaban el salladı: "Kaptan! Az önce Aspava önünden geçtim, kokusu arabaya doldu valla!"',
      'Şaban selektör yaptı: "Hayırlı işler kaptan! Bugün kısmetimiz açık hissediyorum!"',
    ],
    stopOpeners: [
      'Vay kaptan durmuşsun! İki dakika soluklanalım — sence bugün piyango çıksa durağa kaç tane lüks taksi alırız?',
      'Kaptan hele bi bak, az önce Kızılay’da turist bir abiye simit tarif ettim, adam bana güzel bahşiş bıraktı! Sende kazançlar nasıl?',
      'Dostum geçen bir yolcu arka koltukta telefonunu unutmuş, koştura koştura götürdüm — adam bana 5 yıldız üstüne çay ısmarladı! Sende işler nasıl?',
    ],
    returningOpeners: [
      'Ooo yine denk geldik kaptan! Geçen sohbetten sonra Niyazi Abi bana çay ısmarladı haha! Nasıl gidiyor mesai?',
      'Vay benim kadim dostum! Bugün Ankara’da maç mı var düğün mü bilmem ama herkesin keyfi yerinde, sende durumlar ne?',
    ],
    archetype: makeColleagueArchetype(
      'fam_saban',
      'Şaban',
      'Tanıdık Taksici · Durağın Neşesi',
      'talkative',
      {
        imageUrl: famSabanImg,
        skin: '#f0c6a2',
        hairColor: '#2b1e17',
        hairStyle: 'curly',
        shirtColor: '#e69d14',
        accentColor: '#1f5ea8',
        hat: 'none',
        glasses: 'none',
        facialHair: 'none',
        accessory: 'scarf_yellow',
        age: 'adult',
        gender: 'm',
        bgColor: '#fde6ad',
        noseStyle: 'button',
        jawStyle: 'round',
      },
      ['Vay kaptan durmuşsun! İki laflayalım, mesai nasıl akıyor?'],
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
        {
          label: 'Bugün Ankaragücü mü Gençlerbirliği mi daha formda sence?',
          reply: 'İkisi de Başkentimizin göz bebeği kaptan! Maç günleri stadyum hattı bize de yarıyor, taraftarlar bol bahşiş bırakıyor!',
          satisfactionDelta: 12,
          mood: 'happy',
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
      imageUrl: famCemilImg,
      skin: '#d9a982',
      hairColor: '#3a2a20',
      hairStyle: 'short',
      shirtColor: '#5b4b3a',
      accentColor: '#e2e8f0',
      hat: 'none',
      glasses: 'sunglasses',
      facialHair: 'beard',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#efe0c4',
      noseStyle: 'hook',
      jawStyle: 'square',
    },
    hornGreetings: [
      'Cemil korna çaldı: "Kaptan! Tunalı üst yol açık, oradan ak!"',
      'Cemil el salladı: "Hayırlı mesailer usta, radarlara göz kulak ol!"',
      'Cemil korna çaldı: "Nasılsın kaptan, Kızılay bugün pamuk gibi!"',
    ],
    stopOpeners: [
      'Selam usta! Güzel yerde durmuşsun. Ben az önce Çankaya otel önünden Esenboğa’ya bir yolcu attım, tertemiz kazanç oldu! Sende durumlar ne?',
      'Kaptan, Ankara’nın bütün kestirmelerini ikimizden iyi bilen yok! Bugün hangi saatlerde trafik daha rahat sence?',
      'Usta, az önce bir yolcuyla ufak bir ücret pazarlığı yaptık, tatlı dille ortada anlaştık — hem 5 yıldız verdi hem gülerek indi!',
    ],
    returningOpeners: [
      'Vay benim eski mesai arkadaşım! Yine yolda buluştuk — bugün kaç sefer devirdin bakalım?',
      'Selam kaptan! Düğün ve konser akşamları Çankaya-Tunalı hattı hiç boş kalmıyor, sende kasa nasıl?',
    ],
    archetype: makeColleagueArchetype(
      'fam_cemil',
      'Cemil',
      'Tanıdık Taksici · Kestirme Ustası',
      'business',
      {
        imageUrl: famCemilImg,
        skin: '#d9a982',
        hairColor: '#3a2a20',
        hairStyle: 'short',
        shirtColor: '#5b4b3a',
        accentColor: '#e2e8f0',
        hat: 'none',
        glasses: 'sunglasses',
        facialHair: 'beard',
        accessory: 'none',
        age: 'adult',
        gender: 'm',
        bgColor: '#efe0c4',
        noseStyle: 'hook',
        jawStyle: 'square',
      },
      ['Selam usta! Yollar bugün akıcı, sende mesai nasıl?'],
      [
        {
          label: 'Süper gidiyor Cemil, senin kestirme tüyon var mı bugün?',
          reply: 'Sıhhiye’den Ulus’a giderken sağ şeridi tut, akıp gidiyorsun! Bol kazançlar kaptan!',
          satisfactionDelta: 12,
          mood: 'smug',
        },
        {
          label: 'Otellerle Esenboğa hattı bugün çok kârlı!',
          reply: 'Aynen öyle! Yumuşak sürünce havalimanı ve otel misafirleri güzel bahşiş bırakıyor.',
          satisfactionDelta: 10,
          mood: 'happy',
        },
        {
          label: 'Yolcular pazarlık açınca ne yapıyorsun Cemil?',
          reply: 'Makul bir orta yolda buluşursan hem yolcu mutlu oluyor hem yıldız puanın tavan yapıyor kaptan!',
          satisfactionDelta: 12,
          mood: 'smug',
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
      imageUrl: famFikretImg,
      skin: '#dcb08b',
      hairColor: '#9ca3af',
      hairStyle: 'bald',
      shirtColor: '#3f5e4d',
      accentColor: '#d9a441',
      hat: 'none',
      glasses: 'square',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'senior',
      gender: 'm',
      bgColor: '#e3e8dc',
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
      'Hoş bulduk evlat! Eski 19 Mayıs Stadyumu günlerini hatırlarım, Gençlerbirliği ile Ankaragücü derbilerinde bütün Ulus sarı-lacivert kırmızı-kara olurdu!',
    ],
    returningOpeners: [
      'Yine denk geldik evlat! Eski Ankara sokakları senin gibi efendi şoförlerle güzel oluyor. Nasılsın bakalım?',
      'Merhaba evlat! Arka koltuğu her seferden sonra kontrol etmeyi unutma, yolcu bir şey unutursa hemen yetiştirmek şoförlüğün namusudur!',
    ],
    archetype: makeColleagueArchetype(
      'fam_fikret',
      'Fikret Abi',
      'Kıdemli Taksici · Eski Toprak',
      'retiree',
      {
        imageUrl: famFikretImg,
        skin: '#dcb08b',
        hairColor: '#9ca3af',
        hairStyle: 'bald',
        shirtColor: '#3f5e4d',
        accentColor: '#d9a441',
        hat: 'none',
        glasses: 'square',
        facialHair: 'mustache',
        accessory: 'none',
        age: 'senior',
        gender: 'm',
        bgColor: '#e3e8dc',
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
        {
          label: '5 yıldız almanın sırrı ne Fikret Abi?',
          reply: 'Ani fren yapma, yolcunun yaşına göre hürmetle hitap et, bir de güler yüzlü ol — 5 yıldız kendiliğinden gelir evlat!',
          satisfactionDelta: 14,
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
      imageUrl: famMuratImg,
      skin: '#e5b892',
      hairColor: '#241c17',
      hairStyle: 'spiky',
      shirtColor: '#254e3c',
      accentColor: '#f4b41a',
      hat: 'beanie',
      glasses: 'none',
      facialHair: 'none',
      accessory: 'headphones',
      age: 'young',
      gender: 'm',
      bgColor: '#f2e8cc',
      noseStyle: 'normal',
      jawStyle: 'thin',
    },
    hornGreetings: [
      'Murat korna çaldı: "Bip biiip! Selam abi, jantlar parlıyor maşallah!"',
      'Murat el salladı: "Kolay gelsin kaptan! Angara havası son ses mi?"',
    ],
    stopOpeners: [
      'Selam abi! Az durmuşsun diye yanaştım — bu hafta Ankaragücü ile Gençlerbirliği maçları ne olur sence? Stadyum hattı şimdiden kıpır kıpır!',
      'Kaptan naber ya! Gece Tunalı ve Bahçeli yolcuları acayip keyifli oluyor, konser çıkışı müzik açınca bahşişler uçuyor!',
      'Selam kaptan! Az önce düğün konvoyunun yanından geçtim, herkes misket havasında! Sende vardiya nasıl akıyor?',
    ],
    returningOpeners: [
      'Ooo abi yine karşılaştık! Geçen konuşmamızdan beri radyo hiç susmadı bende haha! Nasıl gidiyor?',
      'Vay kaptan! Yıldız puanın yükselmiş diyorlar durakta, sırrını bana da ver hele!',
    ],
    archetype: makeColleagueArchetype(
      'fam_murat',
      'Murat',
      'Genç Taksici · 06 Ritim',
      'football_fan',
      {
        imageUrl: famMuratImg,
        skin: '#e5b892',
        hairColor: '#241c17',
        hairStyle: 'spiky',
        shirtColor: '#254e3c',
        accentColor: '#f4b41a',
        hat: 'beanie',
        glasses: 'none',
        facialHair: 'none',
        accessory: 'headphones',
        age: 'young',
        gender: 'm',
        bgColor: '#f2e8cc',
        noseStyle: 'normal',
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
        {
          label: 'Ankaragücü mü Gençlerbirliği mi Murat, sen hangicisin?',
          reply: 'Valla abi ben Başkent derbisinde ikisine de alkış tutuyorum, yeter ki Ankara futbolu kazansın!',
          satisfactionDelta: 13,
          mood: 'smug',
        },
      ]
    ),
  },
];

/**
 * Friendly TAG driver colleagues roaming Ankara in sleek white modern sedans!
 * Strictly TAG-career exclusive (never converse with Taxi drivers to keep careers distinct).
 */
export const FAMILIAR_TAG_DRIVERS: FamiliarDriverDef[] = [
  {
    id: 'tag_fam_kaan',
    name: 'Kaan',
    title: 'TAG Altın Sürücü · 06 TAG 408',
    plateCode: '06 TAG 408',
    carColor: '#f8fafc',
    portrait: {
      imageUrl: tagFamKaanImg,
      skin: '#e6b790',
      hairColor: '#5a3825',
      hairStyle: 'curly',
      shirtColor: '#0d9488',
      accentColor: '#f8fafc',
      hat: 'none',
      glasses: 'none',
      facialHair: 'beard',
      accessory: 'none',
      age: 'young',
      gender: 'm',
      bgColor: '#d9f2ee',
      noseStyle: 'normal',
      jawStyle: 'square',
    },
    hornGreetings: [
      'Kaan selektör yaptı: "Selam dostum! Kızılay ve Tunalı tarafında talep bölgesi yanıyor!"',
      'Kaan el salladı: "Kolay gelsin kaptan! Günlük sefer bonusunu kaçırma bugün!"',
      'Kaan kornayla selamladı: "Beyaz sedan tertemiz parlıyor, 5 yıldızlı mesailer!"',
    ],
    stopOpeners: [
      'Selam kaptan, kısa bir mola mı verdin? Uygulamada talep bölgeleri fena hareketlendi — doğru semte geçince bonus ücretler uçuyor!',
      'Merhaba dostum! Az önce 3. seferimi bitirip günlük bonusu kaptım, sende TAG çağrıları nasıl akıyor?',
    ],
    returningOpeners: [
      'Ooo yine denk geldik kaptan! Geçen sohbetten sonra bir VIP transfer düştü ki sorma! Sende kademe nasıl gidiyor?',
      'Selamlar tekrar! Yıldız puanın yüksek olunca müdavim yolcular hep seni seçiyor, bugün kaç sefer devirdin?',
    ],
    archetype: makeColleagueArchetype(
      'tag_fam_kaan',
      'Kaan',
      'TAG Sürücüsü · Altın Kademe',
      'talkative',
      {
        imageUrl: tagFamKaanImg,
        skin: '#e6b790',
        hairColor: '#5a3825',
        hairStyle: 'curly',
        shirtColor: '#0d9488',
        accentColor: '#f8fafc',
        hat: 'none',
        glasses: 'none',
        facialHair: 'beard',
        accessory: 'none',
        age: 'young',
        gender: 'm',
        bgColor: '#d9f2ee',
        noseStyle: 'normal',
        jawStyle: 'square',
      },
      ['Selam kaptan! TAG talep bölgeleri bugün bayağı bereketli, sende işler nasıl?'],
      [
        {
          label: 'Süper gidiyor Kaan, talep bölgelerini takip edip günlük bonusu kovalıyorum!',
          reply: 'İşte akıllı TAG sürüşü! Konfor ya da Premium araca geçince ücretler bambaşka oluyor, bol kazançlar!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
        {
          label: 'Bazen yolda çağrı iptal oluyor ama tazminatı kurtarıyor.',
          reply: 'Aynen öyle, hiç moral bozmaya gerek yok — hemen arkadan daha iyi bir sabit ücretli çağrı düşüyor!',
          satisfactionDelta: 10,
          mood: 'smug',
        },
      ]
    ),
  },
  {
    id: 'tag_fam_elif',
    name: 'Elif',
    title: 'TAG Konfor Kaptanı · 06 TAG 219',
    plateCode: '06 TAG 219',
    carColor: '#ffffff',
    portrait: {
      imageUrl: tagFamElifImg,
      skin: '#f2c8ab',
      hairColor: '#3a241b',
      hairStyle: 'bob',
      shirtColor: '#15803d',
      accentColor: '#fef08a',
      hat: 'none',
      glasses: 'round',
      facialHair: 'none',
      accessory: 'badge',
      age: 'adult',
      gender: 'f',
      bgColor: '#e2f7eb',
      noseStyle: 'button',
      jawStyle: 'round',
    },
    hornGreetings: [
      'Elif el salladı: "İyi mesailer kaptan! Çankaya ve Esenboğa VIP çağrıları harika bugün!"',
      'Elif selektör yaptı: "Selamlar, sakin sürüşle 5 yıldızları topluyoruz!"',
    ],
    stopOpeners: [
      'Merhabalar kaptan! Az önce Çankaya’dan bir VIP transfer bıraktım, yolcu hem çok kibar yorum yazdı hem güzel bahşiş bıraktı. Sizin mesai nasıl gidiyor?',
      'Selamlar! TAG’da 4 haneli kod doğrulamasını titizlikle yapınca yolcular çok güven duyuyor, geçen yanlış kodlu birini kibarça uyardım.',
    ],
    returningOpeners: [
      'Tekrar merhaba kaptan! Ankara sokaklarında temiz ve sakin süren bir meslektaş görmek hep mutlu ediyor. Bugün VIP transfer denk geldi mi?',
    ],
    archetype: makeColleagueArchetype(
      'tag_fam_elif',
      'Elif',
      'TAG Sürücüsü · Konfor Sınıfı',
      'business',
      {
        imageUrl: tagFamElifImg,
        skin: '#f2c8ab',
        hairColor: '#3a241b',
        hairStyle: 'bob',
        shirtColor: '#15803d',
        accentColor: '#fef08a',
        hat: 'none',
        glasses: 'round',
        facialHair: 'none',
        accessory: 'badge',
        age: 'adult',
        gender: 'f',
        bgColor: '#e2f7eb',
        noseStyle: 'button',
        jawStyle: 'round',
      },
      ['Merhabalar kaptan! Konfor ve VIP transferlerde bugün talep çok güzel, sizin gün nasıl?'],
      [
        {
          label: 'Çok iyi gidiyor Elif Hanım, müdavim müşterilerle keyifli yolculuklar oluyor!',
          reply: 'Ne güzel! Müdavim yolcular hem puanı yükseltiyor hem de sohbeti çok keyifli oluyor. İyi çalışmalar!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
        {
          label: 'Elmas kademeye çıkmak için yıldız puanını yüksek tutmaya çalışıyorum.',
          reply: 'Harika hedef! Yumuşak fren, temiz iletişim ve zamanında varışla Elmas kademe çok yakın!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
      ]
    ),
  },
  {
    id: 'tag_fam_kerem',
    name: 'Kerem Abi',
    title: 'TAG Elmas Rehber · 06 TAG 806',
    plateCode: '06 TAG 806',
    carColor: '#f1f5f9',
    portrait: {
      imageUrl: tagFamKeremImg,
      skin: '#e0b38d',
      hairColor: '#66635e',
      hairStyle: 'receding',
      shirtColor: '#0f766e',
      accentColor: '#e2e8f0',
      hat: 'none',
      glasses: 'square',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'senior',
      gender: 'm',
      bgColor: '#d9f0ee',
      noseStyle: 'normal',
      jawStyle: 'square',
    },
    hornGreetings: [
      'Kerem Abi el salladı: "Kolay gelsin kaptan, sakin ve temiz sürüş her zaman kazandırır!"',
      'Kerem Abi korna çaldı: "Hayırlı mesailer evlat, Elmas kademe yolun açık olsun!"',
    ],
    stopOpeners: [
      'Merhaba evlat, nefeslenmek iyidir! TAG işinde acele değil kalite kazandırır — müşteri yorumlarını okudukça insanın yüzü gülüyor.',
      'Selam kaptan! Bazen yolda sarı taksilerle ufak rekabet çıksa da soğukkanlı kalıp güvenli bölgeye geçmek en akıllısı, yolcunun huzuru her şeyden önemli.',
    ],
    returningOpeners: [
      'Hoş bulduk kaptan, yine yolumuz kesişti! Elmas sürücü olmanın sırrı basit: dürüst kod kontrolü, kibar hitap ve pamuk gibi direksiyon!',
    ],
    archetype: makeColleagueArchetype(
      'tag_fam_kerem',
      'Kerem Abi',
      'TAG Sürücüsü · Elmas Kademe',
      'retiree',
      {
        imageUrl: tagFamKeremImg,
        skin: '#e0b38d',
        hairColor: '#66635e',
        hairStyle: 'receding',
        shirtColor: '#0f766e',
        accentColor: '#e2e8f0',
        hat: 'none',
        glasses: 'square',
        facialHair: 'mustache',
        accessory: 'none',
        age: 'senior',
        gender: 'm',
        bgColor: '#d9f0ee',
        noseStyle: 'normal',
        jawStyle: 'square',
      },
      ['Merhaba kaptan, sakin ve kaliteli sürüşle mesai nasıl akıyor?'],
      [
        {
          label: 'Sağ olasın Kerem Abi, senin tavsiyelerinle puanımız yükseliyor!',
          reply: 'Aferin evlat! Hem müdavim yolcular hem de yüksek puanlı VIP çağrılar hep temiz şoförü bulur!',
          satisfactionDelta: 14,
          mood: 'happy',
        },
        {
          label: 'Sarı taksilerle gerginlik olunca sakin kalıp yolcuyu koruyorum.',
          reply: 'En doğrusunu yapıyorsun kaptan, hem yolcu memnun kalıyor hem de temiz primini alıyorsun!',
          satisfactionDelta: 12,
          mood: 'happy',
        },
      ]
    ),
  },
];
