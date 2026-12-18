import palaRemziImg from '../assets/portraits/pala_remzi.webp';
import deliMetinImg from '../assets/portraits/deli_metin.webp';
import hakkiAgabeyImg from '../assets/portraits/hakki_agabey.webp';
import kazimReisImg from '../assets/portraits/kazim_reis.webp';
import { PortraitSpec } from '../types/game';

export interface RivalProfile {
  name: string;
  title: string;
  portrait: PortraitSpec;
  openingLinesTag: string[];
  openingLinesTaxi: string[];
  taunts: string[];
  diplomaticWinReply: string;
  bluffWinReply: string;
  bluffFailReply: string;
  caughtTitle: string;
  caughtMessage: string;
  escapedMessage: string;
}

export const RIVAL_PROFILES: RivalProfile[] = [
  {
    name: 'PALA REMZİ',
    title: 'Kızılay Durak Reisi',
    portrait: {
      imageUrl: palaRemziImg,
      skin: '#e0ad84',
      hairColor: '#241c17',
      hairStyle: 'short',
      shirtColor: '#f5be18',
      accentColor: '#191a1d',
      hat: 'cap',
      glasses: 'none',
      facialHair: 'handlebar',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#f7d57c',
      noseStyle: 'big',
      jawStyle: 'square',
    },
    openingLinesTag: [
      'HEY! SİVİL ARABAYLA BİZİM DURAĞIN ÖNÜNDEN YOLCU MU ALIYORSUN LA?! HELE Bİ ÇEK SAĞA KONUŞALIM!',
      'DUR BAKALIM TAG’CI! KIZILAY BİZİM MESAİ ALANIMIZ!',
    ],
    openingLinesTaxi: [
      'HEY! BAŞKA DURAKTAN GELİP BENİM MÜŞTERİMİ Mİ KAPIYORSUN?! BURASI KIZILAY DURAĞI!',
    ],
    taunts: [
      'Sarı şimşek geliyor gardaş, kenara çek!',
      'Durak telsizinden herkese haber verdim!',
      'Çay içip dertleşeceğiz reis, kaçma!',
    ],
    diplomaticWinReply:
      'İyi madem gardaşım, saygılı gençmişsin! Bir gün durağa uğra da tavşankanı çayımı iç, hadi yolun açık olsun!',
    bluffWinReply:
      'Dayının oğlu mu? Haha yüzün de benziyor vallahi! Hadi geç bakalım, selam söyle dayına!',
    bluffFailReply:
      'Bana maval okuma! Az önce telefon ekranındaki çağrıyı gördüm! Güvenli bölgeye kaçabilirsen helal olsun!',
    caughtTitle: 'DURAK REİSİ ÖNÜNÜ KESTİ!',
    caughtMessage:
      'Pala Remzi dörtlüleri yakıp önünü kesti ve seni durak çay ocağına davet edip 15 dakika meslek anısı anlattı! Yolcu beklemekten vazgeçip indi, çay hesabı senden çıktı.',
    escapedMessage: 'Pala Remzi’yi ara sokaklarda ektin! Güvenli bölgeye ulaştın!',
  },
  {
    name: 'DELİ METİN',
    title: 'Tunalı Hızlısı',
    portrait: {
      imageUrl: deliMetinImg,
      skin: '#e8bc96',
      hairColor: '#3a2c24',
      hairStyle: 'spiky',
      shirtColor: '#f2b824',
      accentColor: '#c92a2a',
      hat: 'none',
      glasses: 'sunglasses',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#f7d8b5',
      noseStyle: 'hook',
      jawStyle: 'thin',
    },
    openingLinesTag: [
      'HOP HOP! TELEFONDAN YOLCU KAPIP TUNALI’DAN SIVIRMAK YOK! AÇ CAMI BAKALIM!',
      'TAKSİMETRESİZ MESAİ YAPMAK YASAK KARDEŞ! SAĞA ÇEK!',
    ],
    openingLinesTaxi: [
      'BURASI TUNALI DURAĞI! SIRA BOZMAK YOK, GEL BAKAYIM BURAYA!',
    ],
    taunts: [
      'Angara’nın en seri taksisi arkanda!',
      'Aynaya bak, sarıyı gör gardaş!',
      'Nitro da kurtarmaz seni!',
    ],
    diplomaticWinReply:
      'Bak tatlı dil yılanı deliğinden çıkarır derler... Tamam bu seferlik görmedim sayıyorum, rast gelsin!',
    bluffWinReply:
      'Kuzenin mi? İyi bari, Tunalı’da akraba bırakmak sevaptır! Hadi devam et!',
    bluffFailReply:
      'Her yolcu senin akraban maşallah! Yemezler koçum, aynadan takip et beni!',
    caughtTitle: 'DELİ METİN SENİ YAKALADI!',
    caughtMessage:
      'Deli Metin önüne geçip durak arkadaşlarıyla etrafında neşeli bir korna konseri verdi! Yolcu mahcup olup yolculuğu iptal etti, küçük bir durak cezası ödedin.',
    escapedMessage: 'Deli Metin’e Ankara tozu yutturdun! Güvenli bölgeye ulaştın!',
  },
  {
    name: 'HAKKI AĞABEY',
    title: 'Ulus Kıdemlisi',
    portrait: {
      imageUrl: hakkiAgabeyImg,
      skin: '#dfb18c',
      hairColor: '#8c8a86',
      hairStyle: 'receding',
      shirtColor: '#e5b522',
      accentColor: '#262930',
      hat: 'flatcap',
      glasses: 'none',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'senior',
      gender: 'm',
      bgColor: '#eddcb4',
      noseStyle: 'big',
      jawStyle: 'round',
    },
    openingLinesTag: [
      'GENÇ! 40 YILLIK ESNAFIN EKMEĞİNE TELEFONLA ORTAK OLMAK YOK! DUR DA İKİ ÇİFT LAF EDELİM!',
    ],
    openingLinesTaxi: [
      'ULUS MEYDANI BİZDEN SORULUR! BAŞKA DURAKTAN YOLCU KAPMA!',
    ],
    taunts: [
      'Eski kurtlar kestirmeyi bilir!',
      'Kaçma evlat, iki nasihat vereceğim!',
    ],
    diplomaticWinReply:
      'Aferin evlat, büyüğüne saygısı olan şoförden zarar gelmez. Hayırlı mesailer, dikkatli sür!',
    bluffWinReply:
      'Ha komşunun çocuğuysa başka! Ankara’da komşu hakkı önemlidir, geç bakalım!',
    bluffFailReply:
      'Kırk yıllık kurdu mu kandırıyorsun evlat?! Dur bakalım, iki nasihat dinlemeden gidemezsin!',
    caughtTitle: 'HAKKI AĞABEY NASİHATE BAŞLADI!',
    caughtMessage:
      'Hakkı Ağabey yolunu kesip 1984 Ankara trafiğini ballandıra ballandıra anlatmaya başlayınca yolcu beklemekten vazgeçip yürüyerek gitti!',
    escapedMessage: 'Hakkı Ağabey’in nasihatinden kıl payı kurtuldun! Güvenli bölgedesin!',
  },
  {
    name: 'KAZIM REİS',
    title: 'AŞTİ Gece Nöbetçisi',
    portrait: {
      imageUrl: kazimReisImg,
      skin: '#d9a47b',
      hairColor: '#1f1c1a',
      hairStyle: 'bald',
      shirtColor: '#f5be18',
      accentColor: '#223e68',
      hat: 'none',
      glasses: 'square',
      facialHair: 'beard',
      accessory: 'scarf_yellow',
      age: 'adult',
      gender: 'm',
      bgColor: '#f2dba0',
      noseStyle: 'big',
      jawStyle: 'square',
    },
    openingLinesTag: [
      'BAVULLU YOLCUYU AŞTİ’DEN UYGULAMAYLA KAPMAK HA?! PLAKA KİRASI ÖDÜYORUZ BİZ BURADA!',
    ],
    openingLinesTaxi: [
      'AŞTİ PERON SIRASINI BOZDUN KAPTAN! GEL BAKALIM!',
    ],
    taunts: [
      'Plaka kirası kolay çıkmıyor kardeş!',
      'Bavul bizim işimiz!',
    ],
    diplomaticWinReply:
      'Haklısın be kardeş, hepimiz evimize ekmek götürüyoruz... Hadi kırılmaca yok, yolun açık olsun!',
    bluffWinReply:
      'Memleketten misafir mi karşıladın? Hoş gelmiş o zaman, kusura bakma genç!',
    bluffFailReply:
      'Günde beş kere memleketten misafir mi gelir birader?! Bas gaza bakalım!',
    caughtTitle: 'KAZIM REİS PERONDA YAKALADI!',
    caughtMessage:
      'Kazım Reis önünü kesip plaka kirası, akaryakıt ve lastik masraflarını kalem kalem hesaplamaya başlayınca yolcu başka araca bindi!',
    escapedMessage: 'Kazım Reis’in hesap defterinden kurtulup güvenli bölgeye ulaştın!',
  },
];
