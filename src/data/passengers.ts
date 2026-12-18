import mehmetUstaImg from '../assets/portraits/mehmet_usta.webp';
import zeynepOdtuImg from '../assets/portraits/zeynep_odtu.webp';
import kamilMemurImg from '../assets/portraits/kamil_memur.webp';
import rizaAmcaImg from '../assets/portraits/riza_amca.webp';
import serkanTaraftarImg from '../assets/portraits/serkan_taraftar.webp';
import hansTuristImg from '../assets/portraits/hans_turist.webp';
import aylaTeyzeImg from '../assets/portraits/ayla_teyze.webp';
import berkcanStartupImg from '../assets/portraits/berkcan_startup.webp';
import selimVipImg from '../assets/portraits/selim_vip.webp';
import esraYolcuImg from '../assets/portraits/esra_yolcu.webp';
import eceTipImg from '../assets/portraits/ece_tip.webp';
import cemilDayiImg from '../assets/portraits/cemil_dayi.webp';
import merveInfluencerImg from '../assets/portraits/merve_influencer.webp';
import oguzGenclerImg from '../assets/portraits/oguz_gencler.webp';
import yukiTuristImg from '../assets/portraits/yuki_turist.webp';
import banuAvukatImg from '../assets/portraits/banu_avukat.webp';
import emreMuzisyenImg from '../assets/portraits/emre_muzisyen.webp';
import tolgaKuryeImg from '../assets/portraits/tolga_kurye.webp';
import kemalDoktorImg from '../assets/portraits/kemal_doktor.webp';
import nerminHanimImg from '../assets/portraits/nermin_hanim.webp';
import ardaKpssImg from '../assets/portraits/arda_kpss.webp';
import haydarAspavaImg from '../assets/portraits/haydar_aspava.webp';
import elenaTuristImg from '../assets/portraits/elena_turist.webp';
import sukruMuhtarImg from '../assets/portraits/sukru_muhtar.webp';
import kaanDjImg from '../assets/portraits/kaan_dj.webp';
import sibelOgretmenImg from '../assets/portraits/sibel_ogretmen.webp';
import fuatAntikaciImg from '../assets/portraits/fuat_antikaci.webp';
import denizStajyerImg from '../assets/portraits/deniz_stajyer.webp';
import yusufEsnafImg from '../assets/portraits/yusuf_esnaf.webp';
import defneMimarImg from '../assets/portraits/defne_mimar.webp';
import leventTiyatroImg from '../assets/portraits/levent_tiyatro.webp';
import burakSefImg from '../assets/portraits/burak_sef.webp';
import pelinSosyologImg from '../assets/portraits/pelin_sosyolog.webp';
import hasanGurbetciImg from '../assets/portraits/hasan_gurbetci.webp';
import arabTouristTarikImg from '../assets/portraits/arab_tourist_tarik.webp';
import agTaraftarSerkanImg from '../assets/portraits/ag_taraftar_serkan.webp';
import gbTaraftarDenizImg from '../assets/portraits/gb_taraftar_deniz.webp';
import etkinlikSelinImg from '../assets/portraits/etkinlik_selin.webp';
import ostimUstaIsmailImg from '../assets/portraits/ostim_usta_ismail.webp';
import eczaciSeldaImg from '../assets/portraits/eczaci_selda.webp';
import kuyumcuMetinImg from '../assets/portraits/kuyumcu_metin.webp';
import veterinerNilayImg from '../assets/portraits/veteriner_nilay.webp';
import otoElektrikAdemImg from '../assets/portraits/oto_elektrik_adem.webp';
import pilotGokhanImg from '../assets/portraits/pilot_gokhan.webp';
import firinciKadirImg from '../assets/portraits/firinci_kadir.webp';
import ylBerilImg from '../assets/portraits/yl_beril.webp';
import emekliTurgutImg from '../assets/portraits/emekli_turgut.webp';
import fotografciOnurImg from '../assets/portraits/fotografci_onur.webp';
import pazarlamaciDeryaImg from '../assets/portraits/pazarlamaci_derya.webp';
import hemsireGulsenImg from '../assets/portraits/hemsire_gulsen.webp';
import hirdavatciNuriImg from '../assets/portraits/hirdavatci_nuri.webp';
import yazilimciKerimImg from '../assets/portraits/yazilimci_kerim.webp';
import kabinMelisImg from '../assets/portraits/kabin_melis.webp';
import cicekciHaticeImg from '../assets/portraits/cicekci_hatice.webp';
import { DistrictId, PassengerArchetype, PortraitSpec } from '../types/game';

function p(
  id: string,
  name: string,
  roleTitle: string,
  personality: PassengerArchetype['personality'],
  spriteColor: string,
  portrait: PortraitSpec,
  preferredPickups: DistrictId[],
  preferredDropoffs: DistrictId[],
  greetings: string[],
  pickupChoices: PassengerArchetype['pickupChoices'],
  inRideTopics: PassengerArchetype['inRideTopics'],
  dropoffHappy: string,
  dropoffNeutral: string,
  dropoffGrumpy: string,
  rivalReaction: string,
  opts?: { isTourist?: boolean; isVip?: boolean; tipGenerosity?: number; patience?: number; rating?: number }
): PassengerArchetype {
  return {
    id,
    name,
    roleTitle,
    personality,
    spriteColor,
    portrait,
    preferredPickups,
    preferredDropoffs,
    greetings,
    pickupChoices,
    inRideTopics,
    dropoffHappy,
    dropoffNeutral,
    dropoffGrumpy,
    rivalReaction,
    isTourist: opts?.isTourist,
    isVip: opts?.isVip,
    tipGenerosity: opts?.tipGenerosity ?? 1.0,
    patience: opts?.patience ?? 1.0,
    rating: opts?.rating ?? 4.7,
  };
}

export const PASSENGER_ARCHETYPES: PassengerArchetype[] = [
  // 1. İnşaat Ustası Mehmet
  p(
    'mehmet_usta',
    'MEHMET',
    'İnşaat Ustası',
    'worker',
    '#e07a24',
    {
      imageUrl: mehmetUstaImg,
      skin: '#e6b793', hairColor: '#3a2b22', hairStyle: 'short', shirtColor: '#c96c22', accentColor: '#262b33',
      hat: 'hardhat', glasses: 'none', facialHair: 'mustache', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#eedcb7',
    },
    ['kecioren', 'ulus', 'dikmen'],
    ['kizilay', 'sihhiye', 'guvenpark'],
    [
      "Selamünaleyküm gardaş, {DEST}'a çekebilir misin?",
      "Kolay gelsin reis, şantiyeden çıktım, hele bi {DEST} tarafına atabilir misin?",
    ],
    {
      accept: 'Buyur abi, atla.',
      acceptReply: 'Eyvallah gardaşım, Allah işini rast getirsin.',
      politeReject: 'Yolcu almaya gidiyorum zaten.',
      politeRejectReply: 'Hadi ya, tamam canın sağ olsun.',
      sassyReject: 'Oradan oraya yürü, daha hızlı.',
      sassyRejectReply: 'Bütün gün harç kardım birader, şaka mısın?',
      shortReject: 'Kusura bakma abi, müsait değilim.',
      shortRejectReply: 'Peki usta, kolay gelsin.',
    },
    [
      {
        prompt: "Ankara'nın bu ayazında şantiyede çay içmeden ısınamıyoruz valla. Sende işler nasıl?",
        choices: [
          { label: 'Bizde de kalorifer son ayar abi, ekmek parası.', reply: 'Helal olsun, emekçinin halinden emekçi anlar.', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Trafik bitirdi bizi bugün valla.', reply: 'Sorma ya, Kızılay hep kilit bu saatlerde.', satisfactionDelta: 6, mood: 'neutral' },
          { label: 'Çalış çalış nereye kadar be abi.', reply: 'Öyle deme kaptan, hareket bereket.', satisfactionDelta: -6, mood: 'annoyed' },
        ],
      },
      {
        prompt: 'Şu yeni binalara bak, hepsinin harcında bizim alın teri var!',
        choices: [
          { label: 'Elinize sağlık usta, şehir sizinle büyüyor.', reply: 'Sağ olasın be kaptan, yüzüm güldü!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Otopark da yapsaydınız keşke!', reply: 'Haha doğru dedin, biz projeye bakıyoruz valla.', satisfactionDelta: 9, mood: 'smug' },
        ],
      },
    ],
    'Eline ayağına sağlık kaptan, üstü kalsın çay içersin!',
    'Sağ olasın abi, hayırlı işler.',
    'Valla şantiyede bu kadar sarsılmadım kaptan, neyse sağ ol.',
    'Ohooo sarı taksi peşimizde! Bas gaza kaptan, film gibi oldu!',
    { tipGenerosity: 1.15, patience: 1.2, rating: 4.8 }
  ),

  // 2. ODTÜ Öğrencisi Zeynep
  p(
    'zeynep_odtu',
    'ZEYNEP',
    'Üniversite Öğrencisi',
    'student',
    '#b83b5e',
    {
      imageUrl: zeynepOdtuImg,
      skin: '#f2c8ab', hairColor: '#3d251e', hairStyle: 'ponytail', shirtColor: '#a82c48', accentColor: '#f0e7d8',
      hat: 'none', glasses: 'round', facialHair: 'none', accessory: 'headphones', age: 'young', gender: 'f', bgColor: '#f5d9cf',
    },
    ['bahcelievler', 'kizilay', 'guvenpark'],
    ['asti', 'bahcelievler', 'tunali', 'gar'],
    [
      "Merhaba abi, {DEST}'a yetişmem lazım, vizeye geç kalıyorum!",
      "Selam kaptan, 7. Cadde'den {DEST}'a hızlıca gidebilir miyiz?",
    ],
    {
      accept: 'Atla hemen, yetiştirelim seni!',
      acceptReply: 'Çok teşekkürler abi, gerçekten kurtardın!',
      politeReject: 'O taraf çok yoğun, geç kalırsın.',
      politeRejectReply: 'Of ya, zaten 10 dakikam kaldı!',
      sassyReject: 'EGO otobüsü geliyor arkadan, ona bin.',
      sassyRejectReply: 'Abi şu an hiç şaka kaldıracak halim yok ya!',
      shortReject: 'Müsait değilim abla, değişim saatim.',
      shortRejectReply: 'Tamam abi, kolay gelsin.',
    },
    [
      {
        prompt: 'Bütün gece kütüphanede sabahlayıp sadece simitle duruyorum, beyin yandı!',
        choices: [
          { label: 'Sınavdan çıkınca güzel bir Aspava hak ettin!', reply: 'Ya evet! Soslu soğanlı dürüm + irmik helvası motivasyonu!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Hangi bölüm okuyorsun bakalım?', reply: 'Bilgisayar mühendisliği! Kodlar rüyama giriyor artık.', satisfactionDelta: 11, mood: 'happy' },
          { label: 'Son gece çalışmasaydın sen de.', reply: 'Annem gibi konuştun abi ya...', satisfactionDelta: -10, mood: 'annoyed' },
        ],
      },
    ],
    'Tam zamanında yetiştirdin abi, harikasın! 5 yıldız!',
    'Çok sağ ol kaptan, iyi günler.',
    'Biraz geç kaldık ama neyse teşekkürler.',
    'Abi arkadaki taksi bizi mi kovalıyor?! Vizeden önce aksiyon yaşadım!',
    { tipGenerosity: 0.9, patience: 0.85, rating: 4.9 }
  ),

  // 3. Bakanlık Memuru Kamil Bey
  p(
    'kamil_memur',
    'KAMİL BEY',
    'Bakanlık Memuru',
    'civil_servant',
    '#345073',
    {
      imageUrl: kamilMemurImg,
      skin: '#e8bf9c', hairColor: '#4c4c52', hairStyle: 'receding', shirtColor: '#dce3eb', accentColor: '#223e68',
      hat: 'none', glasses: 'square', facialHair: 'mustache', accessory: 'tie', age: 'adult', gender: 'm', bgColor: '#dce5f0',
    },
    ['sihhiye', 'kizilay', 'cankaya'],
    ['cankaya', 'kizilay', 'sihhiye', 'dikmen'],
    [
      "Günaydın şoför bey, {DEST}'a mesaiye yetişmem gerekiyor.",
      "Merhabalar efendim, {DEST} istikametine gidebilir miyiz?",
    ],
    {
      accept: 'Buyurun Kamil Bey, hoş geldiniz.',
      acceptReply: 'Teşekkür ederim, evraklar hazır, yola çıkalım.',
      politeReject: 'Şu an çağrıya gidiyorum beyefendi.',
      politeRejectReply: 'Anladım, resmi prosedür gereği sıradakini bekleyeyim.',
      sassyReject: 'İmza sirküleri eksik, alamam!',
      sassyRejectReply: 'Bakın espri güzel ama müdür bekliyor!',
      shortReject: 'Kusura bakmayın, o yöne geçmiyorum.',
      shortRejectReply: 'Peki efendim, iyi çalışmalar.',
    },
    [
      {
        prompt: 'Sekiz buçukta imza atmazsam müdürün yüzü düşüyor. Atatürk Bulvarı açık mı?',
        choices: [
          { label: 'Merak etmeyin beyefendi, ara sokaktan tam vaktinde indiririm.', reply: 'İşte profesyonel şoförlük budur, takdir ettim.', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Bakanlık önü biraz sıkışık ama hallederiz.', reply: 'Her zamanki Ankara sabahı, alışkınız.', satisfactionDelta: 7, mood: 'neutral' },
          { label: 'Devlet dairesi kaçar mı ya, rahat olun.', reply: 'Disiplin önemlidir şoför bey, lütfen dikkat.', satisfactionDelta: -9, mood: 'annoyed' },
        ],
      },
    ],
    'Tam dakikasında ulaştık, makbuz da gerekmez, üstü kalsın!',
    'Teşekkür ederim, hayırlı mesailer.',
    'Biraz sert sürdünüz ama neyse yetiştik.',
    'Şoför bey bu ne telaş?! Mevzuata aykırı bir durum yok değil mi?!',
    { tipGenerosity: 1.15, patience: 0.9, rating: 4.7 }
  ),

  // 4. Emekli Rıza Amca
  p(
    'riza_amca',
    'RIZA AMCA',
    'Emekli Öğretmen',
    'retiree',
    '#6c7a62',
    {
      imageUrl: rizaAmcaImg,
      skin: '#e7bea0', hairColor: '#d0d2d6', hairStyle: 'short', shirtColor: '#76826b', accentColor: '#4c3e32',
      hat: 'flatcap', glasses: 'round', facialHair: 'mustache', accessory: 'none', age: 'senior', gender: 'm', bgColor: '#ebe4d1',
    },
    ['ulus', 'guvenpark', 'dikmen', 'kecioren'],
    ['ulus', 'anitkabir', 'guvenpark', 'sihhiye'],
    [
      "Evladım gözlerinden öperim, beni {DEST}'a bırakır mısın?",
      "Selam oğlum, dizler ağrıyor biraz, {DEST}'a kadar götürür müsün?",
    ],
    {
      accept: 'Başım üstüne amca, buyur yavaşça bin.',
      acceptReply: 'Allah razı olsun evladım, ne nazik gençsin.',
      politeReject: 'Amcam sıradaki yolcuya söz verdim, affet.',
      politeRejectReply: 'Estağfurullah oğlum, işin rast gitsin.',
      sassyReject: 'Yürümek sağlığa iyi gelir amca!',
      sassyRejectReply: 'Aşk olsun evladım, 74 yaşındayım be!',
      shortReject: 'Müsait değilim amca kusura bakma.',
      shortRejectReply: 'Sağlık olsun oğlum.',
    },
    [
      {
        prompt: "Bizim gençliğimizde Ulus'tan Kızılay'a yürürdük, Gençlik Parkı'nda gazoz içerdik...",
        choices: [
          { label: 'Anlat amca dinliyorum, eski Ankara gibisi yok!', reply: 'Ah evladım, o ağaçlı bulvarlar, o saygı bambaşkaydı!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Şimdi de fena değil ama trafik çok arttı.', reply: 'Haklısın oğlum, her yer araba doldu.', satisfactionDelta: 8, mood: 'neutral' },
          { label: 'Eski devir bitti amca, şimdi hız devri.', reply: 'Öyle deme evladım, hatıralar kıymetlidir.', satisfactionDelta: -8, mood: 'annoyed' },
        ],
      },
    ],
    'Çok güzel sürdün evladım, eline sağlık. Şu bahşişi al sakın itiraz etme!',
    'Sağ olasın oğlum, dikkatli sür.',
    'Biraz hızlı gittin evladım, kalbim hopladı ama sağ ol.',
    'Oğlum ne oluyor, polisiyeye mi karıştık?! Yavaş dön!',
    { tipGenerosity: 1.2, patience: 1.4, rating: 4.9 }
  ),

  // 5. Ankaragücü Taraftarı Serkan
  p(
    'serkan_taraftar',
    'SERKAN',
    'Ankaragücü Taraftarı',
    'football_fan',
    '#1b3c78',
    {
      imageUrl: serkanTaraftarImg,
      skin: '#e8bc96', hairColor: '#221d1a', hairStyle: 'spiky', shirtColor: '#1a3a73', accentColor: '#f7c925',
      hat: 'none', glasses: 'none', facialHair: 'stubble', accessory: 'scarf_yellow', age: 'young', gender: 'm', bgColor: '#f7e5b5',
    },
    ['ulus', 'kizilay', 'kecioren'],
    ['ulus', 'bahcelievler', 'kizilay', 'gar'],
    [
      "Kaptan! Maça geç kalıyoruz la, hele bi {DEST}'a uçur bizi!",
      "Selam reis, Sarı-Lacivert aşkına {DEST}'a basabilir miyiz?",
    ],
    {
      accept: 'Atla gardaşım, başkent taksisi hazır!',
      acceptReply: 'Helal be! İşte Angara çocuğu!',
      politeReject: 'Maç trafiği kilit gardaş, gidemem.',
      politeRejectReply: 'Yapma be kaptan, ilk yarıyı kaçıracağım!',
      sassyReject: 'Ben Gençlerbirliği tutuyorum, almam!',
      sassyRejectReply: 'Hahaha saygı duyarım ama yine de götür be!',
      shortReject: 'Müsait değilim gardaşım.',
      shortRejectReply: 'Eyvallah kaptan, rast gelsin.',
    },
    [
      {
        prompt: 'Bu hafta 3 puan kesin bizde! Sence maç kaç kaç biter kaptan?',
        choices: [
          { label: '2-0 alırız gardaşım, tribün inler!', reply: 'Ağzından bal damlıyor kaptan! Gol diye bağıracağım!', satisfactionDelta: 17, mood: 'happy' },
          { label: 'Ankara takımı kazansın da kim olursa olsun.', reply: 'O da doğru, başkent ruhu her şeyden büyük!', satisfactionDelta: 10, mood: 'happy' },
          { label: 'Ben futbolla ilgilenmiyorum valla.', reply: 'Ankara’da yaşayıp futbol sevmemek zor iş be abi!', satisfactionDelta: -4, mood: 'neutral' },
        ],
      },
    ],
    'Kralsın kaptan! Çay parası benden, yolun açık olsun!',
    'Eyvallah gardaşım, görüşürüz.',
    'Az kalsın ilk düdüğü kaçırıyorduk ama sağ ol.',
    'Oha sarı taksi pres yapıyor! Çalım at kaptan, defansı geç!',
    { tipGenerosity: 1.25, patience: 0.9, rating: 4.8 }
  ),

  // 6. Alman Turist Hans
  p(
    'hans_turist',
    'HANS',
    'Alman Turist',
    'tourist',
    '#2f967c',
    {
      imageUrl: hansTuristImg,
      skin: '#f6d0b4', hairColor: '#d4a948', hairStyle: 'short', shirtColor: '#36997f', accentColor: '#e8d49b',
      hat: 'sunhat', glasses: 'sunglasses', facialHair: 'none', accessory: 'camera', age: 'adult', gender: 'm', bgColor: '#dff2eb',
    },
    ['anitkabir', 'atakule', 'kizilay', 'gar'],
    ['anitkabir', 'atakule', 'kocatepe', 'ulus'],
    [
      "Merhaba kaptan! {DEST} tarafına gidebilir miyiz? Ankara çok güzel şehir!",
      "İyi günler şoför bey! {DEST} lütfen, bol bol fotoğraf çekmek istiyorum!",
    ],
    {
      accept: 'Hoş geldin Hans abi, buyur hemen gidelim!',
      acceptReply: 'Harika! Çok teşekkür ederim dostum!',
      politeReject: 'Kusura bakma dostum, başka yolcum var.',
      politeRejectReply: 'Anladım, hiç sorun değil! İyi günler!',
      sassyReject: 'Ankara simidi ısmarlamadan almam valla!',
      sassyRejectReply: 'Haha Türk mizahı harika! İyi çalışmalar!',
      shortReject: 'Şu an müsait değilim, kusura bakma.',
      shortRejectReply: 'Tamamdır, teşekkür ederim!',
    },
    [
      {
        prompt: 'Ankara simidi çok lezzetliymiş! {DEST} civarı çok tarihi diyorlar, Türk çayına da bayıldım!',
        choices: [
          { label: 'Ankara Türkiye’nin kalbidir! Çay ve simit burada bir başkadır!', reply: 'Muhteşem! Ankara’daki en iyi rehber ve şoför sensin!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Anıtkabir ve Atakule’yi mutlaka görmelisin!', reply: 'Kesinlikle! Kameram hazır, çok heyecanlıyım!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Seni güvenli ve rahat götüreyim, manzaranın tadını çıkar.', reply: 'Çok naziksin dostum, teşekkürler!', satisfactionDelta: 10, mood: 'happy' },
        ],
      },
    ],
    'Çok teşekkür ederim, harika bir yolculuktu! Bu bol bahşiş gönlümden koptu!',
    'Çok teşekkürler dostum, memnun kaldım!',
    'Biraz hızlı sürdün kaptan, kalbim hopladı ama sağ salim geldik!',
    'Aman kaptan ne oluyor, aksiyon filmi gibi! Lütfen dikkatli sür!',
    { isTourist: true, tipGenerosity: 1.85, patience: 1.3, rating: 5.0 }
  ),

  // 7. Geveze Ayla Teyze
  p(
    'ayla_teyze',
    'AYLA TEYZE',
    'Mahalle Teyzesi',
    'auntie',
    '#8f4f9c',
    {
      imageUrl: aylaTeyzeImg,
      skin: '#ecc19f', hairColor: '#5c4b42', hairStyle: 'bun', shirtColor: '#8d5399', accentColor: '#e8c468',
      hat: 'headscarf', glasses: 'round', facialHair: 'none', accessory: 'none', age: 'senior', gender: 'f', bgColor: '#efe0f5',
    },
    ['dikmen', 'kecioren', 'kizilay', 'ulus'],
    ['kizilay', 'dikmen', 'bahcelievler', 'kocatepe'],
    [
      "Oğlum şu poşetlerle kaldım, beni {DEST}'a atıver gözünü seveyim!",
      "Ayy şoför evladım, pazarda domates ateş pahası, {DEST}'a gidelim mi?",
    ],
    {
      accept: 'Buyur teyzem, poşetleri de koyalım arkaya.',
      acceptReply: 'Ay kurban olurum, ne düşünceli evlatmışsın!',
      politeReject: 'Teyzecim şu an durak sıram var.',
      politeRejectReply: 'Aman sen de herkes meşgul zaten!',
      sassyReject: 'Pazar arabasını sığdıramayız teyze!',
      sassyRejectReply: 'Aşk olsun oğlum, üç kilo patlıcan altı üstü!',
      shortReject: 'Kusura bakma teyze, o tarafa gidemiyorum.',
      shortRejectReply: 'Hadi bakalım kolay gelsin.',
    },
    [
      {
        prompt: 'Bizim üst komşunun gelini Tunalı’da kafe açmış, bir kahve olmuş kaç lira! Sen evli misin oğlum?',
        choices: [
          { label: 'Haha teyzem sende bütün mahallenin haberi var!', reply: 'Ay tabi oğlum, bizden hiçbir şey kaçmaz! Annenlere selam söyle!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Ekonomi zor teyze, biz de taksimetreyle dönüyoruz.', reply: 'Vah evladım, Allah bereket versin işine.', satisfactionDelta: 10, mood: 'neutral' },
          { label: 'Teyze özel hayata girmesek mi?', reply: 'Ay ne var bunda, iyiliğin için sordum!', satisfactionDelta: -10, mood: 'annoyed' },
        ],
      },
    ],
    'Eline koluna sağlık oğlum, bereketli olsun, al şu bahşişi tatlı alırsın!',
    'Sağ ol evladım, Allah’a emanet.',
    'Ay poşetteki yumurtalar kırıldıysa yandın oğlum! Neyse sağ ol.',
    'Ayy oğlum arkadaki sarı araba niye korna çalıyor? Kavga mı var?!',
    { tipGenerosity: 1.15, patience: 1.0, rating: 4.7 }
  ),

  // 8. Aceleci Startupçı Berkcan
  p(
    'berkcan_startup',
    'BERKCAN',
    'Aceleci Girişimci',
    'impatient',
    '#2a7b9b',
    {
      imageUrl: berkcanStartupImg,
      skin: '#f0c4a0', hairColor: '#26211e', hairStyle: 'spiky', shirtColor: '#232833', accentColor: '#29b6d6',
      hat: 'none', glasses: 'sunglasses', facialHair: 'stubble', accessory: 'none', age: 'young', gender: 'm', bgColor: '#d7eef5',
    },
    ['tunali', 'cankaya', 'kizilay'],
    ['atakule', 'cankaya', 'tunali', 'bahcelievler'],
    [
      "Kaptan aşırı acil! Yatırımcı sunumu var, {DEST}'a 3 dakikada gider miyiz?",
      "Bro nitro varsa aç, {DEST}'a yetişmem lazım, ekstra tip atarım!",
    ],
    {
      accept: 'Atla dostum, kemeri bağla uçuyoruz!',
      acceptReply: 'İşte vizyoner driver! Bas gaza!',
      politeReject: 'Trafik çok yoğun, söz veremem.',
      politeRejectReply: 'Off deadline kaçıyor ya!',
      sassyReject: 'Zoom’dan bağlansaydın ya kardeş!',
      sassyRejectReply: 'Face-to-face pitch diyorum bro, anlamıyorsun!',
      shortReject: 'Kusura bakma, acelen varsa yetişemem.',
      shortRejectReply: 'Tamam başka araç çağırıyorum.',
    },
    [
      {
        prompt: 'Bizim AI tabanlı simit-drone startup’ı seed yatırım alıyor! Biraz daha hızlı gidebilir miyiz?',
        choices: [
          { label: 'Nitro dolu merak etme, yatırımcıyı bekletmeyiz!', reply: 'Legend! Sana hemen büyük bahşiş yazıyorum!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Simit-drone tutar valla, Ankara’da sabah yok satar!', reply: 'Haha sonunda fikri anlayan biri! Çok iyi!', satisfactionDelta: 14, mood: 'smug' },
          { label: 'Radar var burada, ceza yemeyelim.', reply: 'Of ya, tamam dikkat et ama hızlı ol!', satisfactionDelta: -4, mood: 'annoyed' },
        ],
      },
    ],
    'Tam vaktinde! Next-level sürüş bro, bol bahşiş geldi!',
    'Eyvallah, yetiştim sayılır.',
    'Çok oyalandık ya, sunum başladı bile...',
    'Bro arkadaki sarı taksi tam disruption düşmanı! Nitro bas kaçalım!',
    { tipGenerosity: 1.5, patience: 0.65, rating: 4.5 }
  ),

  // 9. İş İnsanı Müdür Selim Bey
  p(
    'selim_vip',
    'SELİM BEY',
    'İş İnsanı',
    'business',
    '#2a2f3d',
    {
      imageUrl: selimVipImg,
      skin: '#e5ba96', hairColor: '#3f3d3b', hairStyle: 'short', shirtColor: '#242936', accentColor: '#c9a23f',
      hat: 'none', glasses: 'square', facialHair: 'beard', accessory: 'tie', age: 'adult', gender: 'm', bgColor: '#e4dfd4',
    },
    ['cankaya', 'atakule', 'tunali'],
    ['cankaya', 'atakule', 'kizilay', 'gar'],
    [
      "İyi günler, {DEST}'a konforlu ve hızlı bir yolculuk rica edeceğim.",
      "Merhaba kaptan, {DEST}'ta önemli bir toplantım var, gidelim mi?",
    ],
    {
      accept: 'Hoş geldiniz Selim Bey, hemen hareket ediyoruz.',
      acceptReply: 'Harika, sakin ve seri sürerseniz memnun olurum.',
      politeReject: 'Şu an rezervasyonlu yolcum var beyefendi.',
      politeRejectReply: 'Anlaşıldı, teşekkür ederim.',
      sassyReject: 'Takım elbiseyi buruşturmayalım, şoförün gelsin!',
      sassyRejectReply: 'O kadar espriye vaktim yok maalesef.',
      shortReject: 'Müsait değilim beyefendi.',
      shortRejectReply: 'İyi günler.',
    },
    [
      {
        prompt: 'Ankara iş dünyasında dakiklik her şeydir. Aracınız gayet temiz görünüyor.',
        choices: [
          { label: 'Teşekkürler efendim, müşteri konforu birinci önceliğimiz.', reply: 'Aferin, işini ciddiye alan insanı severim.', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Trafik durumuna göre en akıcı rotayı seçiyorum.', reply: 'Güzel strateji, tebrik ederim.', satisfactionDelta: 11, mood: 'happy' },
          { label: 'Bahşiş iyiyse her şey mükemmel olur.', reply: 'Biraz patavatsızsınız ama bakalım sürüşünüze.', satisfactionDelta: -8, mood: 'annoyed' },
        ],
      },
    ],
    'Kusursuz bir yolculuktu, emeğinizin karşılığı fazlasıyla sizindir.',
    'Teşekkürler, iyi çalışmalar.',
    'Sürüş kalitenizi biraz geliştirmeniz gerekiyor.',
    'Bu nasıl bir takip?! Güvenli bir noktaya geçin derhal!',
    { isVip: true, tipGenerosity: 1.75, patience: 0.85, rating: 4.8 }
  ),

  // 10. AŞTİ / YHT Yolcusu Esra
  p(
    'esra_yolcu',
    'ESRA',
    'YHT & AŞTİ Yolcusu',
    'traveler',
    '#d9534f',
    {
      imageUrl: esraYolcuImg,
      skin: '#f0c6a4', hairColor: '#4a2f22', hairStyle: 'bob', shirtColor: '#c94b47', accentColor: '#f5e6cc',
      hat: 'none', glasses: 'none', facialHair: 'none', accessory: 'necklace', age: 'young', gender: 'f', bgColor: '#f5ded8',
    },
    ['asti', 'gar', 'kizilay'],
    ['gar', 'asti', 'bahcelievler', 'cankaya'],
    [
      "Merhaba kaptan! Bavulum biraz ağır, {DEST}'a yetişebilir miyiz?",
      "Selam abi, trenim kalkmadan {DEST}'a gitmem lazım!",
    ],
    {
      accept: 'Bagajı açtım bile, hemen atla abla!',
      acceptReply: 'Süpersin, bavul çok ağırdı gerçekten!',
      politeReject: 'O yönde yol çalışması var, zor yetişiriz.',
      politeRejectReply: 'Eyvah, umarım hemen başka araç bulurum!',
      sassyReject: 'Bavulda taş mı var abla?',
      sassyRejectReply: 'Memleketten annemin tarhanası var ne yapayım!',
      shortReject: 'Kusura bakma abla, müsait değilim.',
      shortRejectReply: 'Peki, iyi günler.',
    },
    [
      {
        prompt: 'Ankara’dan her ayrıldığımda ayazını bile özlüyorum biliyor musun? Çok garip bir şehir!',
        choices: [
          { label: 'Ankara’nın ayazı serttir ama insanı sıcaktır!', reply: 'Kesinlikle! Her dönüşte Güvenpark’ı görünce eve geldim diyorum.', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Hayırlı yolculuklar, sağ salim git gel!', reply: 'Çok teşekkür ederim, ağzına sağlık!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Bavul için de sürüş için de çok sağ ol kaptan! Harikasın!',
    'Teşekkürler abi, kolay gelsin.',
    'Az kalsın kaçırıyordum ama yetiştik, sağ ol.',
    'Ayy yetişmeye çalışırken bir de sarı taksi çıktı başımıza! Bas abi!',
    { tipGenerosity: 1.2, patience: 0.9, rating: 4.9 }
  ),

  // 11. Hacettepe Tıp Öğrencisi Ece
  p(
    'ece_tip',
    'ECE',
    'Tıp Öğrencisi',
    'student',
    '#3285a8',
    {
      imageUrl: eceTipImg,
      skin: '#f1c9aa', hairColor: '#2c221e', hairStyle: 'bun', shirtColor: '#eef4f7', accentColor: '#2b7ba3',
      hat: 'none', glasses: 'square', facialHair: 'none', accessory: 'badge', age: 'young', gender: 'f', bgColor: '#d9edf5',
    },
    ['sihhiye', 'kizilay'],
    ['bahcelievler', 'dikmen', 'tunali', 'kecioren'],
    [
      "Abi 24 saat nöbetten çıktım, gözüm kapanıyor, beni {DEST}'a götürür müsün?",
      "Merhaba kaptan, Sıhhiye'den {DEST}'a sakin sakin gidebilir miyiz?",
    ],
    {
      accept: 'Hoş geldin doktor hanım, rahatına bak.',
      acceptReply: 'Ay çok sağ ol, biraz nefes alayım.',
      politeReject: 'Şu an çağrıdayım doktor hanım, affet.',
      politeRejectReply: 'Tamam abi, kolay gelsin.',
      sassyReject: 'Uyuyakalma da adres sormayayım!',
      sassyRejectReply: 'Haha merak etme, evin kapısını tanırım!',
      shortReject: 'Kusura bakma, müsait değilim.',
      shortRejectReply: 'Peki, iyi çalışmalar.',
    },
    [
      {
        prompt: 'Nöbette üç termos kahve içtim ama hâlâ uykum var. Gece Ankara çok sakin oluyor değil mi?',
        choices: [
          { label: 'Ellerinize sağlık doktor hanım, kolay değil bu emek.', reply: 'Çok naziksin abi, moralim düzeldi gerçekten.', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Bir sıcak çorba içip uyu hemen, iyi gelir.', reply: 'Tam aklımdan geçeni söyledin!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Çok yumuşak sürdün abi, dinlendim resmen. Teşekkürler!',
    'Sağ ol kaptan, iyi nöbetler diyeyim sana da!',
    'Biraz sarsıldık ama sağ salim geldik, teşekkürler.',
    'Bu ne adrenalin abi, nöbetten sonra uykum açıldı resmen!',
    { tipGenerosity: 1.15, patience: 1.3, rating: 5.0 }
  ),

  // 12. Eski Şoför Cemil Dayı
  p(
    'cemil_dayi',
    'CEMİL DAYI',
    'Eski Taksici',
    'talkative',
    '#7d5a3b',
    {
      imageUrl: cemilDayiImg,
      skin: '#e0b088', hairColor: '#9c9c9c', hairStyle: 'short', shirtColor: '#7a593e', accentColor: '#e6c88a',
      hat: 'flatcap', glasses: 'none', facialHair: 'handlebar', accessory: 'none', age: 'senior', gender: 'm', bgColor: '#ede1cb',
    },
    ['ulus', 'kizilay', 'kecioren', 'dikmen'],
    ['guvenpark', 'ulus', 'asti', 'kocatepe'],
    [
      "Selam meslektaş! 35 yıl direksiyon salladım, beni {DEST}'a götür de sürüşünü görelim.",
      "Hey yiğidim, {DEST}'a at beni, bakalım eski kurtlar gibi kestirme biliyor musun?",
    ],
    {
      accept: 'Buyur üstadım, senden öğreneceğimiz çok şey var!',
      acceptReply: 'Hah şöyle! Saygılı şoförü alnından öperim.',
      politeReject: 'Üstat sıradaki yolcuya gidiyorum.',
      politeRejectReply: 'Doğrudur meslektaş, işini aksatma.',
      sassyReject: 'Sınav yapacaksan taksimetre çift yazar dayı!',
      sassyRejectReply: 'Vay uyanık! Sevdim seni ama başkasına bineyim!',
      shortReject: 'O tarafa geçmiyorum dayı.',
      shortRejectReply: 'Haydi rast gele!',
    },
    [
      {
        prompt: 'Bak soldan değil, bir sonraki kavşaktan kırarsan ışığa takılmazsın! Angara’nın yollarını 80’lerden beri ezberledim.',
        choices: [
          { label: 'Eyvallah ustam, senin tecrüben altın değerinde!', reply: 'Helal olsun, kulak veren şoför aç kalmaz!', satisfactionDelta: 17, mood: 'happy' },
          { label: 'Yeni tek yönler çıktı dayı, harita değişti biraz.', reply: 'O da doğru ya, eskiden Kızılay iki yönlüydü!', satisfactionDelta: 10, mood: 'smug' },
          { label: 'Direksiyonda ben varım dayı, rahat ol.', reply: 'Eh bakalım genç, göreceğiz maharetini.', satisfactionDelta: -8, mood: 'annoyed' },
        ],
      },
    ],
    'Aferin yiğidim, sınıfı geçtin! Eski toprak onaylı bahşişin benden!',
    'Fena değil meslektaş, eline sağlık.',
    'Virajları biraz sert alıyorsun evlat, debriyaja yazık!',
    'Hahaha eskiden biz de böyle kovalamaca yaşardık, bas gaza usta!',
    { tipGenerosity: 1.25, patience: 1.0, rating: 4.6 }
  ),

  // 13. Tunalı Influencer Merve
  p(
    'merve_influencer',
    'MERVE',
    'Sosyal Medya İçerikçisi',
    'talkative',
    '#e35d88',
    {
      imageUrl: merveInfluencerImg,
      skin: '#f4ccb0', hairColor: '#b57b45', hairStyle: 'long', shirtColor: '#e06790', accentColor: '#fff3d4',
      hat: 'beret', glasses: 'sunglasses', facialHair: 'none', accessory: 'necklace', age: 'young', gender: 'f', bgColor: '#fae0ea',
    },
    ['tunali', 'bahcelievler', 'atakule'],
    ['atakule', 'tunali', 'cankaya', 'kizilay'],
    [
      "Selammm! Story çekeceğim ışık kaçmadan {DEST}'a gidebilir miyiz?",
      "Merhaba kaptan, Kuğulu Park'tan {DEST}'a geçmem lazım, acil çekim var!",
    ],
    {
      accept: 'Buyurun Merve Hanım, yıldız gibi götürelim!',
      acceptReply: 'Ay harikasın, vlog’a da alayım mı seni?',
      politeReject: 'Şu an başka yolcuya gidiyorum abla.',
      politeRejectReply: 'Of golden hour kaçıyor ama neyse!',
      sassyReject: 'Çekim yaparken taksimetre durmuyor haberin olsun!',
      sassyRejectReply: 'Ay çok komiksin gerçekten, bay!',
      shortReject: 'Kusura bakma, müsait değilim.',
      shortRejectReply: 'Tamamdır, görüşürüz!',
    },
    [
      {
        prompt: 'Ankara’ya gri şehir diyorlar ama bence Tunalı ve Atakule acayip estetik, katılıyor musun?',
        choices: [
          { label: 'Kesinlikle! Gün batımında Ankara’nın üstüne yok!', reply: 'Aynen öyle! Bunu kesin videoda söyleyeceğim!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Gri değil, sarı taksi sarısı şehir burası!', reply: 'Hahaha çok iyi slogan, bayıldım!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Ben sosyal medyaya pek bakmıyorum.', reply: 'Olsun, doğal insanlar daha samimi zaten.', satisfactionDelta: 5, mood: 'neutral' },
        ],
      },
    ],
    'Mükemmel zamanlama! Seni de övdüm story’de, üstü kalsın!',
    'Teşekkürler kaptan, iyi günler!',
    'Ay saçım bozuldu sarsıntıdan ama neyse sağ ol.',
    'OHA arkamızdaki taksiyi çekiyorum! Milyon izlenir bu video, bas gaza!',
    { tipGenerosity: 1.35, patience: 0.85, rating: 4.8 }
  ),

  // 14. Gençlerbirlikli Oğuz
  p(
    'oguz_gencler',
    'OĞUZ',
    'Gençlerbirliği Taraftarı',
    'football_fan',
    '#b82828',
    {
      imageUrl: oguzGenclerImg,
      skin: '#e8bf9c', hairColor: '#2e241f', hairStyle: 'curly', shirtColor: '#b32424', accentColor: '#191a1f',
      hat: 'none', glasses: 'round', facialHair: 'beard', accessory: 'scarf_red', age: 'adult', gender: 'm', bgColor: '#f5d8d8',
    },
    ['bahcelievler', 'tunali', 'cankaya'],
    ['ulus', 'kizilay', 'bahcelievler', 'guvenpark'],
    [
      "Merhaba kaptan, Kırmızı-Kara atkımı taktım, {DEST}'a gidebilir miyiz?",
      "İyi günler dostum, {DEST}'a sakin ve keyifli bir yolculuk yapalım mı?",
    ],
    {
      accept: 'Buyur abi, Alkaralar’a selam olsun!',
      acceptReply: 'Eyvallah kaptan, başkent beyefendisi sensin!',
      politeReject: 'Şu an çağrım var abi kusura bakma.',
      politeRejectReply: 'Hiç sorun değil dostum, kolay gelsin.',
      sassyReject: 'Atkıyı sakla da Kızılay’da mevzu çıkmasın!',
      sassyRejectReply: 'Haha Ankara’da futbol kardeşliktir be kaptan!',
      shortReject: 'Müsait değilim abi.',
      shortRejectReply: 'Peki, iyi günler.',
    },
    [
      {
        prompt: 'Gençlerbirliği taraftarı olmak sabır ve nezaket ister. Ankara’nın en sevdiğin semti neresi?',
        choices: [
          { label: 'Bahçeli ve Tunalı’nın akşam havası bambaşka!', reply: 'Zevkli adamsın kaptan, tam benim kafadansın.', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Kızılay’ın kalabalığı olmadan yapamıyorum.', reply: 'Şehrin kalbi orada atıyor sonuçta.', satisfactionDelta: 10, mood: 'happy' },
        ],
      },
    ],
    'Çok keyifli sohbetti kaptan, bereketli kazançlar!',
    'Teşekkürler dostum, iyi günler.',
    'Biraz hızlı gittik ama sağ salim vardık, sağ ol.',
    'Kaptan bu nasıl bir rekabet? Fair-play diye bir şey var canım!',
    { tipGenerosity: 1.25, patience: 1.25, rating: 4.9 }
  ),

  // 15. Japon Turist Yuki
  p(
    'yuki_turist',
    'YUKİ',
    'Japon Turist',
    'tourist',
    '#4f9da6',
    {
      imageUrl: yukiTuristImg,
      skin: '#f6d7bf', hairColor: '#1a191c', hairStyle: 'bob', shirtColor: '#4898a3', accentColor: '#fff5e0',
      hat: 'none', glasses: 'round', facialHair: 'none', accessory: 'camera', age: 'young', gender: 'f', bgColor: '#dff2f5',
    },
    ['gar', 'anitkabir', 'kizilay'],
    ['anitkabir', 'atakule', 'ulus', 'tunali'],
    [
      "Merhaba kaptan! {DEST} tarafına gidebilir miyiz, burası çok güzel!",
      "Affedersiniz, {DEST} lütfen! Ankara kedileri gerçekten çok tatlı!",
    ],
    {
      accept: 'Hoş geldin Yuki! Buyur, hemen gidelim!',
      acceptReply: 'Çok teşekkür ederim kaptan!',
      politeReject: 'Kusura bakma Yuki, şu an doluyum.',
      politeRejectReply: 'Anladım, sorun değil! İyi günler!',
      sassyReject: 'Ankara kedisi görmek için doğru taksidesin ama doluyum!',
      sassyRejectReply: 'Haha peki o zaman, görüşürüz!',
      shortReject: 'Şu an müsait değilim, kusura bakma.',
      shortRejectReply: 'Tamamdır, teşekkürler!',
    },
    [
      {
        prompt: 'Türk insanı çok misafirperver! Anıtkabir de çok huzurluydu. Ankara’da hangi yemeği denemeliyim?',
        choices: [
          { label: 'Mutlaka Aspava ve taze Ankara simidi dene!', reply: 'Aspava mı? Hemen not aldım, çok teşekkürler!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Kuğulu Park’ta çay iç, çok huzurludur!', reply: 'Kuğular ve Türk çayı harika fikir! Çok sevindim!', satisfactionDelta: 15, mood: 'happy' },
        ],
      },
    ],
    'Çok teşekkür ederim! Türkiye’de bindiğim en iyi araçtı, bahşişin helal olsun!',
    'Teşekkürler, çok güzel bir sürüştü!',
    'Biraz hızlı gittik, hafif korktum ama yine de teşekkürler!',
    'Eyvah, arkadaki sarı taksi niye kızgın?! Dikkatli sür kaptan!',
    { isTourist: true, tipGenerosity: 1.9, patience: 1.4, rating: 5.0 }
  ),

  // 16. Avukat Banu Hanım
  p(
    'banu_avukat',
    'BANU HANIM',
    'Avukat',
    'business',
    '#493b5c',
    {
      imageUrl: banuAvukatImg,
      skin: '#f0c5a5', hairColor: '#2a1f1b', hairStyle: 'bob', shirtColor: '#3f3352', accentColor: '#f5f2eb',
      hat: 'none', glasses: 'square', facialHair: 'none', accessory: 'necklace', age: 'adult', gender: 'f', bgColor: '#e6dff0',
    },
    ['sihhiye', 'cankaya', 'kizilay'],
    ['sihhiye', 'cankaya', 'tunali', 'kizilay'],
    [
      "Duruşmaya 12 dakika var kaptan, {DEST}'a en seri şekilde gidebilir miyiz?",
      "Merhaba, {DEST}'a gitmem lazım, trafik kurallarını bozmadan hızlı olalım.",
    ],
    {
      accept: 'Buyurun Avukat Hanım, hemen yola çıkıyoruz.',
      acceptReply: 'Teşekkürler, zamanımız çok kıymetli.',
      politeReject: 'Şu an çağrıya gidiyorum hanımefendi.',
      politeRejectReply: 'Peki, hızlıca başka araç bulayım.',
      sassyReject: 'İtiraz ediyorum, kısa mesafe!',
      sassyRejectReply: 'İtirazınız reddedildi, iyi günler!',
      shortReject: 'Kusura bakmayın, müsait değilim.',
      shortRejectReply: 'Anlaşıldı.',
    },
    [
      {
        prompt: 'Sıhhiye Adliyesi önünde park yeri bulmak hukuk fakültesini bitirmekten zor!',
        choices: [
          { label: 'Tam kapının önünde bırakırım sizi merak etmeyin.', reply: 'Harika, bu büyük kolaylık oldu!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Adalet yerini bulsun, biz yolu açarız.', reply: 'Güzel söz kaptan, beğendim.', satisfactionDelta: 11, mood: 'smug' },
        ],
      },
    ],
    'Dakikliğiniz için teşekkürler, gönül rahatlığıyla bahşiş bırakıyorum.',
    'Teşekkürler, iyi çalışmalar.',
    'Zamanlamamız biraz sıkıştı ama teşekkür ederim.',
    'Trafikte taciz suçtur, plakasını alıyorum! Siz güvenli bölgeye sürün!',
    { isVip: true, tipGenerosity: 1.45, patience: 0.8, rating: 4.7 }
  ),

  // 17. Konservatuvar Müzisyeni Emre
  p(
    'emre_muzisyen',
    'EMRE',
    'Müzisyen',
    'artist',
    '#4a6b53',
    {
      imageUrl: emreMuzisyenImg,
      skin: '#ecc29f', hairColor: '#2d231d', hairStyle: 'wavy', shirtColor: '#45614d', accentColor: '#d99a3b',
      hat: 'beanie', glasses: 'none', facialHair: 'beard', accessory: 'headphones', age: 'young', gender: 'm', bgColor: '#dfe8e0',
    },
    ['tunali', 'bahcelievler', 'kizilay'],
    ['tunali', 'bahcelievler', 'dikmen', 'ulus'],
    [
      "Selam kaptan, gitarı arkaya koysam {DEST}'a atabilir misin?",
      "Hey dostum, akşam sahne var, {DEST}'a doğru süzülelim mi?",
    ],
    {
      accept: 'Atla dostum, Ankara havası mı çalacaksın?',
      acceptReply: 'Haha biraz rock, biraz Neşet Ertaş! Eyvallah!',
      politeReject: 'Bagaj dolu biraz dostum, affet.',
      politeRejectReply: 'Sorun değil bro, kolay gelsin.',
      sassyReject: 'Gitar çalacaksan indirim yaparım ama şimdi doluyum!',
      sassyRejectReply: 'Başka sefere mini konser sözü o zaman!',
      shortReject: 'Kusura bakma, o yöne gitmiyorum.',
      shortRejectReply: 'Eyvallah, iyi akşamlar.',
    },
    [
      {
        prompt: 'Ankara’dan bu kadar iyi rock grubu çıkmasının sebebi kesinlikle bu kış ayazı!',
        choices: [
          { label: 'Doğru dedin, soğukta evde prova yapa yapa efsane oluyorlar!', reply: 'Haha tam üstüne bastın kaptan! Süper tespit!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Gece Kızılay ışıkları da ilham verir insana.', reply: 'Evet ya, şehrin acayip bir ritmi var.', satisfactionDelta: 11, mood: 'happy' },
        ],
      },
    ],
    'Süper yolculuktu dostum, konsere de beklerim! Üstü kalsın!',
    'Eyvallah kaptan, sağ olasın.',
    'Gitar biraz sallandı ama sağlam, teşekkürler.',
    'Abi arkadaki taksi resmen heavy metal ritmiyle geliyor, kopalım!',
    { tipGenerosity: 1.1, patience: 1.35, rating: 4.9 }
  ),

  // 18. Gece Kuryesi Tolga
  p(
    'tolga_kurye',
    'TOLGA',
    'Vardiya Çalışanı',
    'night_owl',
    '#d96b27',
    {
      imageUrl: tolgaKuryeImg,
      skin: '#e6b892', hairColor: '#241e1b', hairStyle: 'short', shirtColor: '#d46622', accentColor: '#22242a',
      hat: 'cap', glasses: 'none', facialHair: 'stubble', accessory: 'none', age: 'young', gender: 'm', bgColor: '#f5e1d0',
    },
    ['kecioren', 'ulus', 'dikmen'],
    ['kecioren', 'kizilay', 'bahcelievler', 'asti'],
    [
      "Abi motor bakımda, bu akşam taksiyle {DEST}'a geçmem lazım.",
      "Kolay gelsin kral, vardiyadan çıktım {DEST}'a atabilir misin?",
    ],
    {
      accept: 'Atla gardaşım, yorgunsundur, hemen gidelim.',
      acceptReply: 'Eyvallah kral, yolun halinden anlayan adam!',
      politeReject: 'Şu an çağrım var gardaşım.',
      politeRejectReply: 'Tamamdır abi, bol kazançlar.',
      sassyReject: 'Dört teker sana garip gelmesin şimdi!',
      sassyRejectReply: 'Haha vallahi sıcak kalorifer iyi geldi!',
      shortReject: 'Müsait değilim dostum.',
      shortRejectReply: 'Rast gelsin abi.',
    },
    [
      {
        prompt: 'Ben motorla Keçiören’den Çankaya’ya her ara sokağı bilirim. Senin aracın çekişi bayağı iyiymiş!',
        choices: [
          { label: 'Bakımını aksatmam gardaşım, yolda bırakmaz.', reply: 'Helal olsun, arabaya bakan ekmek yer.', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Motorculara her zaman saygımız sonsuz, dikkatli sürüyorum.', reply: 'Adamsın be kaptan, her şoför senin gibi olsa!', satisfactionDelta: 17, mood: 'happy' },
        ],
      },
    ],
    'Eline sağlık kral, tekerine taş değmesin!',
    'Sağ ol abi, hayırlı geceler.',
    'Biraz sert fren yaptın ama canın sağ olsun.',
    'Abi sarı taksi sıkıştırıyor! Soldan ara sokağa dal, kurtuluruz!',
    { tipGenerosity: 1.15, patience: 1.2, rating: 4.8 }
  ),

  // 19. Doktor Kemal Bey
  p(
    'kemal_doktor',
    'DR. KEMAL',
    'Uzman Doktor',
    'civil_servant',
    '#2c7a7b',
    {
      imageUrl: kemalDoktorImg,
      skin: '#e8bf9c', hairColor: '#55555a', hairStyle: 'short', shirtColor: '#eef5f5', accentColor: '#256d6e',
      hat: 'none', glasses: 'round', facialHair: 'mustache', accessory: 'badge', age: 'adult', gender: 'm', bgColor: '#dceeed',
    },
    ['sihhiye', 'cankaya', 'kocatepe'],
    ['sihhiye', 'cankaya', 'dikmen', 'tunali'],
    [
      "Merhaba kaptan, hastaneye yetişmem gerek, {DEST}'a gidebilir miyiz?",
      "İyi günler, {DEST}'a sakin ve güvenli bir sürüş rica edeyim.",
    ],
    {
      accept: 'Buyurun hocam, başım üstüne.',
      acceptReply: 'Çok teşekkür ederim, sağ olasın.',
      politeReject: 'Hocam çağrıdayım şu an kusura bakmayın.',
      politeRejectReply: 'Sorun değil, kolay gelsin.',
      sassyReject: 'Tansiyonu çıkarmayacak kadar yavaş giderim ama şimdi doluyum!',
      sassyRejectReply: 'Haha sağlık olsun kaptan, iyi günler.',
      shortReject: 'Kusura bakmayın hocam, müsait değilim.',
      shortRejectReply: 'Peki, iyi çalışmalar.',
    },
    [
      {
        prompt: 'Uzun saatler direksiyon başındasınız, bol su içip arada mola vermeyi ihmal etmeyin.',
        choices: [
          { label: 'Tavsiyeniz için çok sağ olun hocam, dikkat edeceğim.', reply: 'Aferin, sağlık her şeyden önce gelir.', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Çay su yerine sayılır mı hocam?', reply: 'Haha Ankara’da herkes bunu soruyor ama su ayrı!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Çok düzenli ve emniyetli sürdünüz, teşekkür ederim!',
    'Sağ olun kaptan, iyi günler.',
    'Biraz fazla hızlıydınız, dikkatli olun lütfen.',
    'Bu ne stres böyle, lütfen sakin kalıp güvenli yere geçin!',
    { tipGenerosity: 1.35, patience: 1.1, rating: 4.9 }
  ),

  // 20. Çankaya Hanımefendisi Nermin Hanım
  p(
    'nermin_hanim',
    'NERMİN HANIM',
    'Emekli Diplomat',
    'vip',
    '#7c4d6b',
    {
      imageUrl: nerminHanimImg,
      skin: '#f0c8a8', hairColor: '#cfcfd4', hairStyle: 'bun', shirtColor: '#7a4b68', accentColor: '#e8c45e',
      hat: 'none', glasses: 'round', facialHair: 'none', accessory: 'necklace', age: 'senior', gender: 'f', bgColor: '#f2e4ec',
    },
    ['cankaya', 'tunali', 'atakule'],
    ['tunali', 'cankaya', 'anitkabir', 'atakule'],
    [
      "Günaydın beyefendi, zahmet olmazsa {DEST}'a gidebilir miyiz?",
      "Merhabalar efendim, {DEST}'ta dostlarımla çay buluşmam var.",
    ],
    {
      accept: 'Ne zahmeti Nermin Hanım, buyurunuz.',
      acceptReply: 'Ne kadar kibar bir beyefendisiniz, çok teşekkürler.',
      politeReject: 'Maalesef şu an başka bir misafire gidiyorum efendim.',
      politeRejectReply: 'Estağfurullah, iyi günler dilerim.',
      sassyReject: 'Hanımefendi acelem var, çay soğumasın!',
      sassyRejectReply: 'Aman efendim, ne aceleci gençlik!',
      shortReject: 'Kusura bakmayın efendim, müsait değilim.',
      shortRejectReply: 'Peki, hoşça kalın.',
    },
    [
      {
        prompt: 'Eski Çankaya konaklarını ve Kuğulu Park’ın huzurunu çok seviyorum. Siz de Ankara’yı seviyor musunuz?',
        choices: [
          { label: 'Ankara’nın vakur güzelliği hiçbir yerde yok hanımefendi.', reply: 'Ne güzel ifade ettiniz! İnanın çok mutlu oldum.', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Her caddesi ayrı güzel, hele sizin gibi nazik yolcular olunca.', reply: 'Çok iltifatkârsınız, zarafetiniz için teşekkürler.', satisfactionDelta: 15, mood: 'happy' },
        ],
      },
    ],
    'Harika bir yolculuktu beyefendi, lütfen şu bahşişi kabul ediniz!',
    'Çok teşekkür ederim, iyi günler.',
    'Biraz sarsıntılı oldu ama yine de teşekkür ederim.',
    'Aman Allah’ım, bu beyefendi neden peşimizde?! Lütfen uzaklaşalım!',
    { isVip: true, tipGenerosity: 1.8, patience: 1.15, rating: 5.0 }
  ),

  // 21. KPSS Adayı Arda
  p(
    'arda_kpss',
    'ARDA',
    'KPSS Adayı',
    'student',
    '#52658f',
    {
      imageUrl: ardaKpssImg,
      skin: '#f0c6a4', hairColor: '#2d241e', hairStyle: 'short', shirtColor: '#4c5f87', accentColor: '#dfe5f2',
      hat: 'none', glasses: 'square', facialHair: 'stubble', accessory: 'none', age: 'young', gender: 'm', bgColor: '#e2e8f5',
    },
    ['kizilay', 'guvenpark', 'bahcelievler'],
    ['kizilay', 'kecioren', 'dikmen', 'sihhiye'],
    [
      "Abi dershaneden çıktım, kafam tarih notlarıyla dolu, {DEST}'a atabilir misin?",
      "Selam kaptan, 1923’ten beri en yorgun günüm, {DEST}'a gidelim mi?",
    ],
    {
      accept: 'Atla kardeşim, kafa dağıtalım biraz!',
      acceptReply: 'Allah razı olsun abi, beynim eridi valla.',
      politeReject: 'Şu an çağrıya gidiyorum kardeşim.',
      politeRejectReply: 'Tamam abi, ben de o sırada coğrafya tekrar edeyim.',
      sassyReject: 'Ankara başkent ne zaman oldu bilmeden almam!',
      sassyRejectReply: '13 Ekim 1923! Ama sen şaka yapıyorsun değil mi abi?',
      shortReject: 'Müsait değilim dostum.',
      shortRejectReply: 'Kolay gelsin abi.',
    },
    [
      {
        prompt: 'Abi sana bir soru: Türkiye’nin en çok tarım ürünü yetiştiren ovası... Şaka şaka, atanınca ilk maaşla seni gezdireceğim!',
        choices: [
          { label: 'İnşallah ilk tercihin Ankara gelir, gönülden başarılar!', reply: 'Çok sağ ol abi, bu dua bana 10 net kazandırır!', satisfactionDelta: 17, mood: 'happy' },
          { label: 'Emek veren mutlaka karşılığını alır kardeşim, sıkma canını.', reply: 'Eyvallah kaptan, moral oldu gerçekten.', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Çok sağ ol abi, moral verdin! Küçük de olsa bahşişin helal olsun!',
    'Eyvallah kaptan, görüşürüz.',
    'Valla biraz stresli sürdün, zaten sınav stresi yetiyordu!',
    'Abi bu kovalamaca genel kültür sorusu gibi, nasıl çıkacağız buradan?!',
    { tipGenerosity: 0.95, patience: 1.15, rating: 4.8 }
  ),

  // 22. Aspava Aşığı Kebapçı Haydar
  p(
    'haydar_aspava',
    'HAYDAR',
    'Aspava Gurmesi',
    'talkative',
    '#b83a28',
    {
      imageUrl: haydarAspavaImg,
      skin: '#e0af86', hairColor: '#29201b', hairStyle: 'short', shirtColor: '#b03625', accentColor: '#f7d154',
      hat: 'none', glasses: 'none', facialHair: 'handlebar', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#f7dfd2',
    },
    ['kizilay', 'bahcelievler', 'tunali'],
    ['tunali', 'cankaya', 'kocatepe', 'bahcelievler'],
    [
      "Kaptan karnım zil çalıyor! {DEST}'ta sağlam bir Aspava’ya gidelim mi?",
      "Selam ağabey, soslu soğanlı kaşarlı dürüm çağırıyor, {DEST}'a sür!",
    ],
    {
      accept: 'Atla Haydar abi, kokusu buraya kadar geldi!',
      acceptReply: 'Hahaha işte benim şoförüm! İkramlar bol olsun!',
      politeReject: 'Başka yolcuya gidiyorum abi, afiyet olsun şimdiden.',
      politeRejectReply: 'Eyvallah, bir dahaki sefere beraber yeriz!',
      sassyReject: 'İrmik helvası ısmarlarsan bedava götürürüm ama doluyum!',
      sassyRejectReply: 'Sözün olsun, yakalarsam ısmarlarım!',
      shortReject: 'Kusura bakma abi müsait değilim.',
      shortRejectReply: 'Haydi kolay gelsin.',
    },
    [
      {
        prompt: 'Sana Ankara’nın en kritik sorusu: Aspava’da patates kızartması mı, cacık mı, yoksa irmik helvası mı kral?',
        choices: [
          { label: 'Sıcak irmik helvası + dondurma üstüne tanımam!', reply: 'Ağzının tadını bilen adam! Kralsın kaptan!', satisfactionDelta: 17, mood: 'happy' },
          { label: 'Hepsi bir arada gelince güzel be abi, ikram kültürü!', reply: 'Allah Sağlık Para Aşk Versin Amin! Yaşasın Ankara!', satisfactionDelta: 16, mood: 'happy' },
        ],
      },
    ],
    'Eline sağlık kaptan, karnım doyacak sayende, al şu güzel bahşişi!',
    'Sağ olasın, hayırlı işler.',
    'Aç karnına bu kadar sarsıntı zor oldu ama sağ ol!',
    'Lan dürüm soğuyacak, sarı taksiyi atlat kaptan!',
    { tipGenerosity: 1.35, patience: 1.0, rating: 4.8 }
  ),

  // 23. Rus Turist Elena
  p(
    'elena_turist',
    'ELENA',
    'Turist',
    'tourist',
    '#c25982',
    {
      imageUrl: elenaTuristImg,
      skin: '#f7d5be', hairColor: '#e0ba67', hairStyle: 'long', shirtColor: '#c25780', accentColor: '#ffffff',
      hat: 'sunhat', glasses: 'none', facialHair: 'none', accessory: 'camera', age: 'young', gender: 'f', bgColor: '#fae4ee',
    },
    ['kocatepe', 'atakule', 'tunali'],
    ['anitkabir', 'kocatepe', 'atakule', 'ulus'],
    [
      "Merhaba kaptan! {DEST} tarafına gidebilir miyiz, manzara çok güzel!",
      "İyi günler şoför bey! {DEST} yönüne gidelim, Ankara’yı çok sevdim!",
    ],
    {
      accept: 'Hoş geldin Elena! Buyur, hemen götüreyim!',
      acceptReply: 'Çok teşekkür ederim kaptan!',
      politeReject: 'Kusura bakma Elena, başka bir yolcu bekliyor.',
      politeRejectReply: 'Anladım, yine de teşekkürler!',
      sassyReject: 'Ankara ayazı serttir ama alışkınsındır herhalde!',
      sassyRejectReply: 'Haha evet Ankara ayazı meşhurmuş! İyi günler!',
      shortReject: 'Kusura bakma, şu an müsait değilim.',
      shortRejectReply: 'Tamamdır, iyi günler!',
    },
    [
      {
        prompt: 'Kocatepe Camii ve Atakule harika görünüyor! Türk baklavasına da inanamadım, çok lezzetli!',
        choices: [
          { label: 'Hoş geldiniz, Ankara’yı sevmenize çok sevindim!', reply: 'Çok sıcak ve samimi bir şehir, harikasınız!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Atakule’den tüm Ankara’yı izlemek şahane olur!', reply: 'Harika! Yüzlerce fotoğraf çekeceğim!', satisfactionDelta: 14, mood: 'happy' },
        ],
      },
    ],
    'Harika bir yolculuktu! Çok teşekkürler, bu güzel bahşiş senin!',
    'Teşekkürler, çok iyi bir şoförsün!',
    'Trafik biraz hareketliydi ama sağ salim geldik, teşekkürler!',
    'Eyvah, arkadaki sarı taksi neden bu kadar gergin?! Güvenli yere geçelim!',
    { isTourist: true, tipGenerosity: 1.8, patience: 1.25, rating: 4.9 }
  ),

  // 24. Dikmen Muhtarı Şükrü
  p(
    'sukru_muhtar',
    'MUHTAR ŞÜKRÜ',
    'Mahalle Muhtarı',
    'retiree',
    '#4d6949',
    {
      imageUrl: sukruMuhtarImg,
      skin: '#e3b48f', hairColor: '#8f8c86', hairStyle: 'receding', shirtColor: '#4e664a', accentColor: '#d9c48c',
      hat: 'none', glasses: 'square', facialHair: 'mustache', accessory: 'tie', age: 'senior', gender: 'm', bgColor: '#e5ebd8',
    },
    ['dikmen', 'cankaya', 'guvenpark'],
    ['kizilay', 'dikmen', 'sihhiye', 'ulus'],
    [
      "Selam komşu! Belediyede işim var, {DEST}'a atıver muhtarını!",
      "Günaydın evlat, mahalle işleri bitmiyor, {DEST}'a gidelim mi?",
    ],
    {
      accept: 'Buyur muhtarım, emrin olur!',
      acceptReply: 'Sağ olasın, ikametgah lazım olursa gel hemen halledeyim!',
      politeReject: 'Muhtarım şu an çağrım var, kusura bakma.',
      politeRejectReply: 'Tamamdır evlat, kolay gelsin.',
      sassyReject: 'Müdürden onaylı kağıt yoksa alamam muhtarım!',
      sassyRejectReply: 'Haha mühür bende oğlum, akıllı ol!',
      shortReject: 'O tarafa geçmiyorum muhtarım.',
      shortRejectReply: 'Peki evlat, selamlar.',
    },
    [
      {
        prompt: 'Dikmen’in yokuşu diktir ama havası temizdir. Sen hangi mahalledensin bakalım?',
        choices: [
          { label: 'Ankara’nın her mahallesi bizim evimiz muhtarım!', reply: 'Helal olsun, tüm Ankara sana oy verir valla!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Dikmen Vadisi son zamanlarda çok güzelleşti.', reply: 'Tabi oğlum, gece ışıkları ayrı şahane!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Eline sağlık evlat, mahallede adın güzel anılacak! Al şu bahşişi!',
    'Sağ olasın komşu, hayırlı işler.',
    'Dikmen yokuşundan hızlı indik sanki, neyse sağ ol.',
    'Bu sarı taksici hangi duraktan? Yarın muhtarlığa çağırayım da görsün!',
    { tipGenerosity: 1.25, patience: 1.2, rating: 4.8 }
  ),

  // 25. Gece Kuşu DJ Kaan
  p(
    'kaan_dj',
    'DJ KAAN',
    'Gece Kuşu',
    'night_owl',
    '#6741a8',
    {
      imageUrl: kaanDjImg,
      skin: '#ecc19f', hairColor: '#1d1b24', hairStyle: 'spiky', shirtColor: '#252236', accentColor: '#a060ff',
      hat: 'none', glasses: 'sunglasses', facialHair: 'stubble', accessory: 'headphones', age: 'young', gender: 'm', bgColor: '#e2daf5',
    },
    ['tunali', 'bahcelievler', 'kizilay'],
    ['bahcelievler', 'tunali', 'dikmen', 'cankaya'],
    [
      "Yo kaptan! Set bitti, sabah olmadan {DEST}'a geçelim mi?",
      "Selam dostum, gece kulübünden çıktım, {DEST}'a akalım mı?",
    ],
    {
      accept: 'Atla DJ, başkent geceleri bizim!',
      acceptReply: 'Süpersin bro, ritmi yakaladık!',
      politeReject: 'Şu an çağrım var bro.',
      politeRejectReply: 'No problem, peace!',
      sassyReject: 'Sabahın beşinde güneş gözlüğü mü takılır ya?',
      sassyRejectReply: 'Stil meselesi kaptan, ışıklar göz alıyor!',
      shortReject: 'Müsait değilim dostum.',
      shortRejectReply: 'Eyvallah, iyi geceler.',
    },
    [
      {
        prompt: 'Gece Ankara sokaklarının acayip bir synthwave havası var. Sence de öyle değil mi?',
        choices: [
          { label: 'Aynen öyle, sarı lambalar altında direksiyon sallamak çok keyifli!', reply: 'Vibe 10/10 kaptan! Harikasın!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Sabah trafiği başlamadan en güzel saatler bunlar.', reply: 'Kesinlikle, yollar bomboş akıyor!', satisfactionDelta: 11, mood: 'smug' },
        ],
      },
    ],
    'Efsane sürüş kaptan, tipini ateşledim! Görüşürüz!',
    'Sağ ol dostum, iyi sabahlar.',
    'Beat kaçırdık biraz ama vardık, eyvallah.',
    'Oha polis kovalamacası gibi! Drop geldi, bas nitroya!',
    { tipGenerosity: 1.35, patience: 1.1, rating: 4.8 }
  ),

  // 26. İlkokul Öğretmeni Sibel
  p(
    'sibel_ogretmen',
    'SİBEL ÖĞRETMEN',
    'İlkokul Öğretmeni',
    'civil_servant',
    '#4c9466',
    {
      imageUrl: sibelOgretmenImg,
      skin: '#f2c8aa', hairColor: '#593622', hairStyle: 'wavy', shirtColor: '#4c9164', accentColor: '#fff5d9',
      hat: 'none', glasses: 'round', facialHair: 'none', accessory: 'none', age: 'adult', gender: 'f', bgColor: '#e0f0e5',
    },
    ['kecioren', 'bahcelievler', 'dikmen'],
    ['guvenpark', 'kecioren', 'bahcelievler', 'anitkabir'],
    [
      "Günaydın şoför bey, öğrencilere etkinlik kağıtlarını yetiştireceğim, {DEST}'a gidelim mi?",
      "Merhaba, okula geç kalmayayım, {DEST}'a bırakabilir misiniz?",
    ],
    {
      accept: 'Buyurun hocam, geleceğimiz size emanet!',
      acceptReply: 'Ay ne kadar güzel söylediniz, çok teşekkürler!',
      politeReject: 'Hocam şu an başka yolcuya söz verdim.',
      politeRejectReply: 'Anladım, hayırlı işler dilerim.',
      sassyReject: 'Karneme pekiyi verirseniz götürürüm ama doluyum!',
      sassyRejectReply: 'Haha yıldızlı pekiyi olsun ama acil gitmem gerek!',
      shortReject: 'Kusura bakmayın hocam, müsait değilim.',
      shortRejectReply: 'Peki, iyi günler.',
    },
    [
      {
        prompt: 'Haftaya çocukları Anıtkabir gezisine götüreceğiz, şimdiden hepsi çok heyecanlı!',
        choices: [
          { label: 'Ne güzel bir gün olacak onlar için, şimdiden iyi geziler!', reply: 'Çok teşekkür ederim, gözlerindeki o ışıltı her şeye değer.', satisfactionDelta: 17, mood: 'happy' },
          { label: 'Anıtkabir yolu hep tertemiz ve gurur vericidir.', reply: 'Kesinlikle, Ankara’nın en özel yeri.', satisfactionDelta: 14, mood: 'happy' },
        ],
      },
    ],
    'Size sürüşünüzden yıldızlı pekiyi veriyorum! Çok teşekkürler!',
    'Sağ olun şoför bey, iyi günler.',
    'Biraz hızlıydık ama sağ salim geldik, teşekkürler.',
    'Aman beyefendi, lütfen sakin olun, kurallara uyalım!',
    { tipGenerosity: 1.2, patience: 1.35, rating: 5.0 }
  ),

  // 27. Antikacı Fuat Bey
  p(
    'fuat_antikaci',
    'FUAT',
    'Ulus Antikacısı',
    'artist',
    '#7c6244',
    {
      imageUrl: fuatAntikaciImg,
      skin: '#e5b994', hairColor: '#7a7570', hairStyle: 'wavy', shirtColor: '#73593e', accentColor: '#c9a659',
      hat: 'beret', glasses: 'round', facialHair: 'beard', accessory: 'none', age: 'senior', gender: 'm', bgColor: '#ede4d3',
    },
    ['ulus', 'kocatepe'],
    ['tunali', 'cankaya', 'ulus', 'kizilay'],
    [
      "Merhaba dostum, elimde 1940'tan kalma kurmalı saat var, {DEST}'a sarsmadan gidebilir miyiz?",
      "İyi günler, Ulus'tan {DEST}'a kıymetli bir antika teslimatım var.",
    ],
    {
      accept: 'Buyurun Fuat Bey, pamuk gibi sürerim.',
      acceptReply: 'Ah harika, antika hassas iş, sağ olasın.',
      politeReject: 'Şu an başka yolcuya gidiyorum beyefendi.',
      politeRejectReply: 'Peki dostum, zamanın kıymetini bil.',
      sassyReject: 'Çukura girerse saat bozulmasın sonra!',
      sassyRejectReply: 'Eyvah, o zaman ben bekleyeyim en iyisi!',
      shortReject: 'Kusura bakmayın, müsait değilim.',
      shortRejectReply: 'İyi günler dilerim.',
    },
    [
      {
        prompt: 'Her eski eşyanın bir hikayesi vardır. Ulus’un ara sokaklarında hâlâ Cumhuriyet’in ilk yıllarından izler var.',
        choices: [
          { label: 'Tarihe sahip çıkmanız çok değerli Fuat Bey.', reply: 'Bunu duymak beni çok mutlu etti genç dostum.', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Dükkânınıza uğrayıp eski Ankara haritalarına bakmak isterim.', reply: 'Her zaman beklerim, çayım taze!', satisfactionDelta: 14, mood: 'happy' },
        ],
      },
    ],
    'Saat tek tık bile şaşmadı! Muazzam sürüş, üstü senin olsun!',
    'Teşekkür ederim, eline sağlık.',
    'Aman saatin zembereği oynadı neredeyse, dikkat et biraz!',
    'Aman aman elimde 80 yıllık saat var, yavaş sıyrıl şu taksiden!',
    { tipGenerosity: 1.45, patience: 1.05, rating: 4.8 }
  ),

  // 28. Banka Stajyeri Deniz
  p(
    'deniz_stajyer',
    'DENİZ',
    'Yeni Stajyer',
    'impatient',
    '#3e6da8',
    {
      imageUrl: denizStajyerImg,
      skin: '#f2c8a8', hairColor: '#36261e', hairStyle: 'ponytail', shirtColor: '#edf2f7', accentColor: '#2d5c99',
      hat: 'none', glasses: 'none', facialHair: 'none', accessory: 'badge', age: 'young', gender: 'f', bgColor: '#dce7f5',
    },
    ['bahcelievler', 'kecioren', 'dikmen'],
    ['kizilay', 'cankaya', 'sihhiye'],
    [
      "Abi bugün stajımın ilk günü! Geç kalırsam bittim, {DEST}'a gidelim mi?",
      "Merhaba, {DEST}'taki genel müdürlüğe acil yetişmem lazım!",
    ],
    {
      accept: 'Atla hemen Deniz, ilk günden tam puan alacaksın!',
      acceptReply: 'Ay çok sağ ol abi, ellerim titriyor heyecandan!',
      politeReject: 'Başka yolcuya gidiyorum abla, bol şans!',
      politeRejectReply: 'Teşekkürler, umarım hemen bulurum!',
      sassyReject: 'İlk günden geç kalmak da cesaret ister!',
      sassyRejectReply: 'Ay korkutma beni zaten çok heyecanlıyım!',
      shortReject: 'Kusura bakma, müsait değilim.',
      shortRejectReply: 'Tamam abi, kolay gelsin.',
    },
    [
      {
        prompt: 'Sence ilk gün müdüre kahve teklif edeyim mi yoksa çok mu abartı olur?',
        choices: [
          { label: 'Doğal ve güler yüzlü ol yeter, gerisi çorap söküğü gibi gelir!', reply: 'Çok haklısın abi, rahatladım valla!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Ankara’da bir çay ısmarlamak her kapıyı açar!', reply: 'Haha doğru, çay candır!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Beş dakika erken geldik! Şans getirdin abi, çok teşekkürler!',
    'Sağ ol kaptan, ilk gün başlıyor!',
    'Ucu ucuna yetiştik, biraz gerildim ama sağ ol.',
    'İlk iş günümden aksiyon filmine düştüm, bas gaza kaptan!',
    { tipGenerosity: 1.05, patience: 0.85, rating: 4.9 }
  ),

  // 29. Hacı Bayramlı Yusuf Amca
  p(
    'yusuf_esnaf',
    'YUSUF AMCA',
    'Ulus Esnafı',
    'retiree',
    '#87643e',
    {
      imageUrl: yusufEsnafImg,
      skin: '#e0b088', hairColor: '#bab6ae', hairStyle: 'short', shirtColor: '#7c5d3a', accentColor: '#e8d8b5',
      hat: 'flatcap', glasses: 'none', facialHair: 'beard', accessory: 'none', age: 'senior', gender: 'm', bgColor: '#efe6d5',
    },
    ['ulus', 'kocatepe', 'kecioren'],
    ['ulus', 'kocatepe', 'guvenpark', 'gar'],
    [
      "Selamünaleyküm yiğidim, dükkanı açacağım, {DEST}'a bırakır mısın?",
      "Hayırlı sabahlar evlat, {DEST} tarafına doğru yolun düşer mi?",
    ],
    {
      accept: 'Aleykümselam amca, buyur hoş geldin.',
      acceptReply: 'Bereketli olsun evladım, Bismillah diyelim.',
      politeReject: 'Amcam çağrım var, helal et.',
      politeRejectReply: 'Helal olsun oğlum, hayırlı işler.',
      sassyReject: 'Çay ısmarlarsan götürürüm ama şimdi sıram var!',
      sassyRejectReply: 'Dükkan senin, ne zaman geçsen çay hazır!',
      shortReject: 'Müsait değilim amca kusura bakma.',
      shortRejectReply: 'Allah kolaylık versin.',
    },
    [
      {
        prompt: 'Sabahın bereketi erken kalkanındır evlat. Ankara’nın sabah ayazında sıcak simit gibisi var mı?',
        choices: [
          { label: 'Haklısın amca, erken kalkan yol alır!', reply: 'Aferin oğlum, yüzünde nur var.', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Bize de gün 5’te başlıyor, şehir uyanmadan yoldayız.', reply: 'Allah kazadan beladan korusun sizi.', satisfactionDelta: 14, mood: 'happy' },
        ],
      },
    ],
    'Allah razı olsun evlat, üstü kalsın, helali hoş olsun!',
    'Sağ olasın oğlum, hayırlı günler.',
    'Biraz hızlı gittin evlat, acele işe şeytan karışır derler.',
    'Fesübhanallah, bu şoför niye peşimize takıldı? Haydi hayırlısı!',
    { tipGenerosity: 1.2, patience: 1.45, rating: 4.9 }
  ),

  // 30. Mimar Defne
  p(
    'defne_mimar',
    'DEFNE',
    'Mimar',
    'artist',
    '#2e6b6b',
    {
      imageUrl: defneMimarImg,
      skin: '#f2c8a8', hairColor: '#261f1c', hairStyle: 'bob', shirtColor: '#2a5e5e', accentColor: '#e8c468',
      hat: 'none', glasses: 'square', facialHair: 'none', accessory: 'none', age: 'adult', gender: 'f', bgColor: '#dcecec',
    },
    ['cankaya', 'tunali', 'anitkabir'],
    ['anitkabir', 'atakule', 'kizilay', 'bahcelievler'],
    [
      "Merhaba kaptan, elimde rulo çizimler var, {DEST}'a gidebilir miyiz?",
      "İyi günler, saha incelemesi için {DEST}'a geçmem gerekiyor.",
    ],
    {
      accept: 'Buyurun Defne Hanım, projelere zarar gelmez.',
      acceptReply: 'Teşekkürler, çok naziksiniz.',
      politeReject: 'Şu an çağrım var hanımefendi.',
      politeRejectReply: 'Peki, iyi çalışmalar.',
      sassyReject: 'Trafiği çözecek bir proje de çizdiniz mi?',
      sassyRejectReply: 'Haha keşke tek kalemde çözülse! İyi günler!',
      shortReject: 'Kusura bakmayın, müsait değilim.',
      shortRejectReply: 'Anladım, kolay gelsin.',
    },
    [
      {
        prompt: 'Anıtkabir’in oranları ve Cumhuriyet dönemi Ankara yapıları dünya çapında mimarlık dersi gibi!',
        choices: [
          { label: 'Her önünden geçtiğimde hayran kalıyorum gerçekten.', reply: 'Gözünüzün o güzelliği görmesi harika!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Atakule de şehre çok yakışıyor, her yerden görünüyor.', reply: 'Evet, Ankara’nın gerçek bir kentsel nirengi noktası!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Çok düzgün ve konforlu bir sürüş oldu, teşekkürler!',
    'Elinize sağlık, iyi günler.',
    'Çizim tüpü neredeyse yere düştü ama neyse vardık.',
    'Şehir planlamasında taksi kovalamacası yoktu, dikkatli sürün!',
    { tipGenerosity: 1.35, patience: 1.1, rating: 4.9 }
  ),

  // 31. Devlet Tiyatrosu Oyuncusu Levent
  p(
    'levent_tiyatro',
    'LEVENT',
    'Tiyatro Oyuncusu',
    'artist',
    '#8f2b3a',
    {
      imageUrl: leventTiyatroImg,
      skin: '#ecc09d', hairColor: '#3a2d28', hairStyle: 'wavy', shirtColor: '#802534', accentColor: '#f5e2ba',
      hat: 'beret', glasses: 'none', facialHair: 'handlebar', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#f2dce0',
    },
    ['ulus', 'kizilay', 'tunali'],
    ['ulus', 'kizilay', 'cankaya', 'tunali'],
    [
      "Ey büyük başkentin kaptanı! Perde açılmadan {DEST}'a ulaşabilir miyiz?",
      "Merhaba dostum! Akşam prömiyer var, {DEST}'a doğru bir sahne yazalım!",
    ],
    {
      accept: 'Buyurun üstat, sahne sizin, yollar bizim!',
      acceptReply: 'Bravo! İşte aradığım dramatik enerji!',
      politeReject: 'Üstat başka bir perdeye söz verdim.',
      politeRejectReply: 'Ah kader! O halde bir sonraki arabayı bekleyeyim.',
      sassyReject: 'Olmak ya da olmamak: bugün almıyorum!',
      sassyRejectReply: 'Shakespeare görse alkışlardı! Hoşça kal!',
      shortReject: 'Kusura bakmayın, müsait değilim.',
      shortRejectReply: 'Peki azizim, esen kal.',
    },
    [
      {
        prompt: 'Bütün Ankara bir sahne, biz hepimiz oyuncularız! Sence bu şehir bir tiyatro oyunu olsa adı ne olurdu?',
        choices: [
          { label: '“Ayazda Sıcak Çay” olurdu bence üstat!', reply: 'MUHTEŞEM! Şiir gibi başlık, alkışlıyorum!', satisfactionDelta: 18, mood: 'happy' },
          { label: '“Kızılay’da Yeşil Işık Beklerken” koyardım!', reply: 'Hahaha Godot’yu Beklerken’in Ankara uyarlaması! Bayıldım!', satisfactionDelta: 16, mood: 'happy' },
        ],
      },
    ],
    'Bravo kaptan! Ayakta alkışlıyorum! Şu bahşiş de bis olsun!',
    'Teşekkürler azizim, perde açık kalsın.',
    'Biraz fazla aksiyonlu bir perde oldu ama sağ ol!',
    'Ah! İkinci perdede sarı taksi çatışması! Muhteşem gerilim, bas gaza!',
    { tipGenerosity: 1.4, patience: 1.2, rating: 4.9 }
  ),

  // 32. Şef Burak
  p(
    'burak_sef',
    'ŞEF BURAK',
    'Aşçıbaşı',
    'worker',
    '#d97b29',
    {
      imageUrl: burakSefImg,
      skin: '#e8bc96', hairColor: '#2c221d', hairStyle: 'short', shirtColor: '#f7f7f7', accentColor: '#c9342a',
      hat: 'chef', glasses: 'none', facialHair: 'beard', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#f5ead8',
    },
    ['ulus', 'kizilay', 'tunali'],
    ['cankaya', 'tunali', 'atakule', 'bahcelievler'],
    [
      "Kaptan elimde taze baharatlar var, mutfak beni bekler, {DEST}'a uçar mıyız?",
      "Selam usta, akşam servisi başlamadan {DEST}'a at beni!",
    ],
    {
      accept: 'Atla şefim, araba mis gibi kekik koktu!',
      acceptReply: 'Haha taze taze Ulus Hal’den aldım, sağ olasın!',
      politeReject: 'Şefim çağrım var şu an kusura bakma.',
      politeRejectReply: 'Eyvallah, başka sefere yemek benden!',
      sassyReject: 'Ankara tavası tarifi vermeden gaza basmam!',
      sassyRejectReply: 'Kısık ateşte sabırla pişer kaptan, sırrı o!',
      shortReject: 'Müsait değilim şefim.',
      shortRejectReply: 'Kolay gelsin usta.',
    },
    [
      {
        prompt: 'Ankara tavasını gerçek ustasından yemediysen yarım yaşamışsın demektir!',
        choices: [
          { label: 'Kesinlikle şefim, arpa şehriyesi tane tane olacak!', reply: 'Vay be, mutfaktan anlayan şoför buldum!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Bir gün restoranına uğrarım mutlaka!', reply: 'Başımın üstünde yerin var, ikram benden!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Eline sağlık kaptan, tam kıvamında sürdün! Bahşişin hazır!',
    'Sağ olasın usta, kolay gelsin.',
    'Tencere devrildi sandım bir an, biraz sakin sür!',
    'Şu sarı taksiyi atlat da akşam servisini yakmayalım kaptan!',
    { tipGenerosity: 1.35, patience: 1.0, rating: 4.8 }
  ),

  // 33. Sosyolog Pelin
  p(
    'pelin_sosyolog',
    'PELİN',
    'Araştırmacı',
    'talkative',
    '#4d7ea8',
    {
      imageUrl: pelinSosyologImg,
      skin: '#f2c8a8', hairColor: '#402a20', hairStyle: 'long', shirtColor: '#46739c', accentColor: '#f5d269',
      hat: 'none', glasses: 'round', facialHair: 'none', accessory: 'badge', age: 'young', gender: 'f', bgColor: '#dde8f2',
    },
    ['kizilay', 'guvenpark', 'sihhiye'],
    ['bahcelievler', 'tunali', 'ulus', 'dikmen'],
    [
      "Merhaba kaptan! Ankara şoför kültürü üzerine tez yazıyorum, {DEST}'a giderken sohbet eder miyiz?",
      "Selam abi, {DEST}'a gidelim mi? Sana iki üç soru sorabilirim!",
    ],
    {
      accept: 'Buyur abla, tezine en hakiki Ankara hikayelerini anlatayım!',
      acceptReply: 'Süper! Hemen ses kaydı değil ama notlarımı açıyorum!',
      politeReject: 'Şu an çağrım var abla, tezinde başarılar!',
      politeRejectReply: 'Çok teşekkürler, kolay gelsin!',
      sassyReject: 'Röportaj ücreti taksimetreye dahil mi?',
      sassyRejectReply: 'Hahaha bunu kesin tezime alıntı olarak yazarım!',
      shortReject: 'Kusura bakma, müsait değilim.',
      shortRejectReply: 'Tamamdır, iyi günler.',
    },
    [
      {
        prompt: 'Sence Ankara’da şoförlük yapmanın en zor ve en güzel yanı ne?',
        choices: [
          { label: 'En güzeli her gün bambaşka insanlarla tanışmak, en zoru sabah trafiği!', reply: 'Harika bir cümle, tam tezimin girişine yakışır!', satisfactionDelta: 17, mood: 'happy' },
          { label: 'Yolcular güler yüzle inince bütün yorgunluk gidiyor.', reply: 'Ne kadar samimi bir bakış açısı, çok teşekkürler!', satisfactionDelta: 15, mood: 'happy' },
        ],
      },
    ],
    'Tezime şahane katkın oldu kaptan! Çok teşekkürler, üstü kalsın!',
    'Sağ ol abi, başarılar işinde.',
    'Trafikte stres yönetimi başlığına da veri topladım sayende!',
    'Taksi vs uygulama rekabetini canlı gözlemliyorum! Tezim birincilik alır!',
    { tipGenerosity: 1.2, patience: 1.3, rating: 4.9 }
  ),

  // 34. Gurbetçi Hasan
  p(
    'hasan_gurbetci',
    'HASAN',
    'Gurbetçi Misafir',
    'tourist',
    '#2f6f9e',
    {
      imageUrl: hasanGurbetciImg,
      skin: '#e8bc96', hairColor: '#362d27', hairStyle: 'short', shirtColor: '#2c6794', accentColor: '#f5c724',
      hat: 'none', glasses: 'sunglasses', facialHair: 'mustache', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#dcebf5',
    },
    ['asti', 'gar', 'kizilay'],
    ['kecioren', 'dikmen', 'cankaya', 'atakule'],
    [
      "Selam hemşehrim! Münih’ten yeni indim, {DEST}'a sür bakalım memleket havası alalım!",
      "Merhaba kaptan! İki yıldır hasretim Ankara’ya, {DEST}'a at beni!",
    ],
    {
      accept: 'Hoş geldin memlekete abi, atla gidelim!',
      acceptReply: 'Hoş bulduk gardaşım, simit kokusunu bile özlemişim!',
      politeReject: 'Hoş geldin abi ama şu an çağrım var.',
      politeRejectReply: 'Canın sağ olsun hemşehrim, bol kazançlar!',
      sassyReject: 'Autobahn gibi hız sınırı yok sanma, burada radar var!',
      sassyRejectReply: 'Hahaha valla doğru dedin, neyse başka taksiye bakayım!',
      shortReject: 'Kusura bakma abi, müsait değilim.',
      shortRejectReply: 'Eyvallah gardaşım.',
    },
    [
      {
        prompt: 'Bak Almanya’da düzen var ama Ankara’daki bu muhabbet, bu sıcaklık hiçbir yerde yok vallahi!',
        choices: [
          { label: 'Hoş geldin abi, memleketin tadını çıkar doya doya!', reply: 'Adamsın be gardaşım, gözlerim doldu neredeyse!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Akşama güzel bir döner-ayran yapmadan uyuma!', reply: 'İlk iş o kaptan, kesin!', satisfactionDelta: 14, mood: 'happy' },
        ],
      },
    ],
    'Helal olsun gardaşım, memleketimin güzel insanı! Al bu bahşiş helalinden!',
    'Sağ olasın hemşehrim, Allah’a emanet.',
    'Burası Autobahn’dan bile hızlıymış valla, neyse sağ ol!',
    'Vay be hemşehrim, aksiyonu bile bol memleketin! Bas gaza kurtulalım!',
    { isTourist: true, tipGenerosity: 1.75, patience: 1.25, rating: 4.9 }
  ),
  p(
    'arab_tourist_tarik',
    'Tarık Bey',
    'Misafir Turist · Otel & Havalimanı',
    'tourist',
    '#f8fafc',
    {
      imageUrl: arabTouristTarikImg,
      skin: '#d9a47b',
      hairColor: '#1a1614',
      hairStyle: 'short',
      shirtColor: '#f8fafc',
      accentColor: '#e2e8f0',
      hat: 'ghutra',
      glasses: 'none',
      facialHair: 'beard',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#f2e4c9',
      noseStyle: 'normal',
      jawStyle: 'square',
    },
    ['cankaya', 'kizilay', 'tunali', 'esenboga'],
    ['esenboga', 'cankaya', 'kizilay', 'anitkabir'],
    [
      'Selamün aleyküm kaptan! Ankara çok güzel şehir, {DEST} tarafına sakin ve konforlu gidebilir miyiz?',
      'Merhaba dostum! Otelden çıktım, {DEST} yönüne rahat bir yolculuk yapalım inşallah!',
    ],
    {
      accept: 'Hoş geldiniz Tarık Bey, buyurun en konforlu sürüşle gidelim!',
      acceptReply: 'Çok teşekkür ederim kaptan, Türk misafirperverliği gerçekten harika!',
      politeReject: 'Kusura bakmayın Tarık Bey, şu an başka bir çağrım var.',
      politeRejectReply: 'Hiç sorun değil kardeşim, hayırlı işler dilerim!',
      sassyReject: 'Esenboğa yolu uzun ama güzel, başka zaman götüreyim!',
      sassyRejectReply: 'Haha tamam dostum, Allah kolaylık versin!',
      shortReject: 'Üzgünüm şu an müsait değilim.',
      shortRejectReply: 'Tamamdır teşekkürler.',
    },
    [
      {
        prompt: 'Ankara’nın otelleri, baklavası ve sıcacık çayı beni çok etkiledi kaptan! Bir de yumuşak sürünce keyfime diyecek yok!',
        choices: [
          {
            label: 'Hoş geldiniz Tarık Bey! En sakin ve güvenli sürüşle ulaştıracağım!',
            reply: 'Çok naziksiniz kaptan! Bu güzel hizmet için cömert bir bahşiş hak ettiniz!',
            satisfactionDelta: 18,
            mood: 'happy',
          },
          {
            label: 'Dönmeden Ankara Kalesi’nden gün batımını mutlaka görün!',
            reply: 'Harika tavsiye, fotoğraf çekmeye bayılırım! Teşekkürler dostum!',
            satisfactionDelta: 14,
            mood: 'happy',
          },
        ],
      },
    ],
    'Maşallah çok rahat ve güvenli sürdün kaptan! Bu cömert bahşiş gönlümden koptu, teşekkürler!',
    'Teşekkür ederim dostum, güzel bir yolculuktu!',
    'Biraz sarsıldık ama sağ salim geldik, teşekkürler kaptan.',
    'Aman dikkatli ol kaptan, güvenli bir yere geçelim lütfen!',
    { isTourist: true, isVip: true, tipGenerosity: 1.9, patience: 1.3, rating: 4.95 }
  ),

  // Ankaragücü Taraftarı Serkan (Sarı-Lacivert atkılı maç günü yolcusu)
  p(
    'ag_taraftar_serkan',
    'SERKAN',
    'Ankaragücü Taraftarı',
    'football_fan',
    '#0b3d91',
    {
      imageUrl: agTaraftarSerkanImg,
      skin: '#e5b892',
      hairColor: '#221a15',
      hairStyle: 'short',
      shirtColor: '#0e3c8c',
      accentColor: '#f5be18',
      hat: 'beanie',
      glasses: 'none',
      facialHair: 'stubble',
      accessory: 'scarf_yellow',
      age: 'adult',
      gender: 'm',
      bgColor: '#f7df94',
      noseStyle: 'normal',
      jawStyle: 'square',
    },
    ['kizilay', 'ulus', 'eryaman', 'bahcelievler', 'kecioren'],
    ['eryaman', 'ulus', 'kizilay', 'gar'],
    [
      'Selam kaptan! Sarı-lacivert atkıyı kaptım, {DEST} tarafına maça yetişelim hele!',
      'Kolay gelsin gardaş! Bugün İmalat-ı Harbiye aşkına {DEST} yönüne uçalım, başlama düdüğünü kaçırmayalım!',
    ],
    {
      accept: 'Atla bakalım, sarı-lacivert uğurlu gelsin!',
      acceptReply: 'Eyvallah kaptan! Bugün tribün yıkılacak, hissiyatım sağlam!',
      politeReject: 'Kusura bakma, az sonra durak değişimim var.',
      politeRejectReply: 'Sağlık olsun kaptan, rast gelsin!',
      sassyReject: 'Maça koşarak gitsen ısınmış olursun!',
      sassyRejectReply: 'Haha la maç öncesi nefesimi harcatma bana!',
      shortReject: 'Şu an müsait değilim.',
      shortRejectReply: 'Tamamdır kaptan, kolay gelsin.',
    },
    [
      {
        prompt: 'Kaptan sence bugün Ankaragücü erken gol bulur mu? Gecekondu tribünü şimdiden ses açtı valla!',
        choices: [
          {
            label: 'İlk yarıdan işi bitirir bence, Başkent havası başka!',
            reply: 'Ağzından bal damlıyor kaptan! Gol gelince bütün Kızılay inler!',
            satisfactionDelta: 16,
            mood: 'happy',
          },
          {
            label: 'Dostluk kazansın ama maç bol gollü geçsin!',
            reply: 'Öyle tabii kaptan, güzel futbol izleyelim yeter ki!',
            satisfactionDelta: 10,
            mood: 'happy',
          },
        ],
      },
    ],
    'Eline sağlık kaptan! Üç puanı alırsak dönüşte de seni çağırırım, helal olsun!',
    'Sağ olasın kaptan, hayırlı mesailer!',
    'Azıcık sallandık ama düdüğe yetiştim, eyvallah.',
    'Ohooo bu ne aksiyon kaptan, derbi gibi takip!',
    { tipGenerosity: 1.25, patience: 1.05, rating: 4.85 }
  ),

  // Gençlerbirliği Taraftarı Deniz (Kırmızı-Kara atkılı Alkaralar yolcusu)
  p(
    'gb_taraftar_deniz',
    'DENİZ',
    'Gençlerbirliği Taraftarı',
    'football_fan',
    '#a31621',
    {
      imageUrl: gbTaraftarDenizImg,
      skin: '#ecc2a0',
      hairColor: '#2d201a',
      hairStyle: 'wavy',
      shirtColor: '#9e1b22',
      accentColor: '#1a1c22',
      hat: 'none',
      glasses: 'round',
      facialHair: 'none',
      accessory: 'scarf_red',
      age: 'young',
      gender: 'f',
      bgColor: '#f5cfd2',
      noseStyle: 'button',
      jawStyle: 'thin',
    },
    ['tunali', 'bahcelievler', 'ulus', 'cankaya', 'eryaman'],
    ['eryaman', 'ulus', 'kizilay', 'tunali'],
    [
      'Merhaba kaptan! Kırmızı-kara atkım hazır, {DEST} tarafına Gençlerbirliği maçına yetişebilir miyiz?',
      'Selamlar, Alkaralar bugün sahada! {DEST} yönüne rahat rahat gidelim lütfen.',
    ],
    {
      accept: 'Hoş geldiniz, hemen stadyum hattına çıkalım!',
      acceptReply: 'Harikasınız, çok teşekkürler! Umarım güzel bir maç olur.',
      politeReject: 'Üzgünüm, şu an başka bir çağrıya yetişiyorum.',
      politeRejectReply: 'Anladım, kolay gelsin kaptan!',
      sassyReject: 'Atakule’den dürbünle izlesen daha kolay!',
      sassyRejectReply: 'Haha tribün havası olmadan tadı çıkmaz ki!',
      shortReject: 'Müsait değilim şu an.',
      shortRejectReply: 'Peki, iyi çalışmalar.',
    },
    [
      {
        prompt: 'Gençlerbirliği’nin eski 19 Mayıs akşamlarını özlüyorum ama Eryaman’da da kırmızı-kara ruhu başka güzel!',
        choices: [
          {
            label: 'Başkent futbolunun centilmenliği Gençlerbirliği’yle güzel!',
            reply: 'Ne güzel söylediniz! Gerçekten Ankara’nın en köklü kültürü!',
            satisfactionDelta: 16,
            mood: 'happy',
          },
          {
            label: 'Başkent derbisi olunca bütün Ankara kıpır kıpır oluyor!',
            reply: 'Kesinlikle! Rekabet dostça olunca şehir bambaşka canlanıyor!',
            satisfactionDelta: 12,
            mood: 'happy',
          },
        ],
      },
    ],
    'Çok keyifli ve kibar bir yolculuktu, emeğinize sağlık! Kırmızı-kara uğur getirsin!',
    'Teşekkürler kaptan, iyi mesailer!',
    'Biraz geç kaldık ama neyse ki yetiştik, sağ olun.',
    'Aman dikkat edelim kaptan, sakin bir yere geçelim!',
    { tipGenerosity: 1.25, patience: 1.15, rating: 4.9 }
  ),

  // Düğün & Konser Misafiri Selin Hanım
  p(
    'etkinlik_selin',
    'SELİN HANIM',
    'Düğün & Konser Misafiri',
    'talkative',
    '#8b3a62',
    {
      imageUrl: etkinlikSelinImg,
      skin: '#f1c7a9',
      hairColor: '#3a2219',
      hairStyle: 'bun',
      shirtColor: '#7a2854',
      accentColor: '#f4c542',
      hat: 'none',
      glasses: 'none',
      facialHair: 'none',
      accessory: 'necklace',
      age: 'adult',
      gender: 'f',
      bgColor: '#f7dbe8',
      noseStyle: 'button',
      jawStyle: 'round',
    },
    ['tunali', 'cankaya', 'kizilay', 'gaziosmanpasa', 'kecioren'],
    ['cankaya', 'tunali', 'sihhiye', 'ulus', 'kizilay'],
    [
      'İyi günler şoför bey, şık giyindik malum — {DEST} tarafındaki davete geç kalmadan gidelim lütfen!',
      'Merhabalar kaptan! Bu akşam Ankara’da program yoğun, {DEST} yönüne rahat bir yolculuk yapabilir miyiz?',
    ],
    {
      accept: 'Hoş geldiniz hanımefendi, özenle ve rahatça ulaştırayım!',
      acceptReply: 'Çok teşekkür ederim, ne kadar naziksiniz!',
      politeReject: 'Kusura bakmayın hanımefendi, başka bir yolcuya sözüm var.',
      politeRejectReply: 'Sorun değil, hayırlı işler dilerim.',
      sassyReject: 'Konvoyun peşine takılsak daha hızlı gideriz!',
      sassyRejectReply: 'Ay yok, kornalardan başım şişmesin lütfen!',
      shortReject: 'Şu an müsait değilim.',
      shortRejectReply: 'Peki, iyi günler.',
    },
    [
      {
        prompt: 'Ankara’nın düğünleri de konserleri de ayrı güzel! Misket çalmaya başlayınca kimse yerinde duramıyor valla!',
        choices: [
          {
            label: 'Angara havası çalınca direksiyonda bile ritim tutuyoruz hanımefendi!',
            reply: 'Haha çok tatlısınız! Akşamın enerjisi şimdiden yükseldi!',
            satisfactionDelta: 15,
            mood: 'happy',
          },
          {
            label: 'Sakin ve sarsıntısız sürüyorum, rahatça hazırlanın!',
            reply: 'Çok ince düşüncelisiniz, harika bir şoförsünüz!',
            satisfactionDelta: 14,
            mood: 'happy',
          },
        ],
      },
    ],
    'Ne kadar zarif ve rahat bir yolculuktu! Bu bahşiş gönlümden koptu, çok teşekkürler!',
    'Teşekkür ederim şoför bey, iyi akşamlar!',
    'Biraz sarsıldık ama sağ salim yetiştik, sağ olun.',
    'Aman dikkatli sürün lütfen, sakinleşelim!',
    { tipGenerosity: 1.4, patience: 1.1, rating: 4.9 }
  ),

  // OSTİM Sanayi Ustası İsmail Usta
  p(
    'ostim_usta_ismail',
    'İSMAİL USTA',
    'OSTİM Sanayi Ustası',
    'worker',
    '#3b556e',
    {
      imageUrl: ostimUstaIsmailImg,
      skin: '#e0b088',
      hairColor: '#362c26',
      hairStyle: 'short',
      shirtColor: '#2c4a6b',
      accentColor: '#eab308',
      hat: 'cap',
      glasses: 'none',
      facialHair: 'mustache',
      accessory: 'none',
      age: 'adult',
      gender: 'm',
      bgColor: '#d7e2ed',
      noseStyle: 'big',
      jawStyle: 'square',
    },
    ['ostim', 'besevler', 'ulus', 'asti'],
    ['kizilay', 'ulus', 'ostim', 'dikmen'],
    [
      'Selamün aleyküm kaptan! OSTİM’de tornadan yeni çıktım, {DEST} tarafına çekebilir misin?',
      'Kolay gelsin usta! Sanayide parça işi bitti, hele bi {DEST} yönüne atıver bizi!',
    ],
    {
      accept: 'Buyur İsmail Usta, hemen yola çıkalım!',
      acceptReply: 'Eyvallah kaptan, arabanın motoru da saat gibi çalışıyor maşallah!',
      politeReject: 'Kusura bakma usta, az sonra durak çağrısına gidiyorum.',
      politeRejectReply: 'Canın sağ olsun kaptan, hayırlı işler!',
      sassyReject: 'OSTİM’den yürüyerek gitsen parça soğumaz!',
      sassyRejectReply: 'Haha la elimde anahtar takımı var, etme gözünü seveyim!',
      shortReject: 'Şu an müsait değilim.',
      shortRejectReply: 'Tamamdır usta, kolay gelsin.',
    },
    [
      {
        prompt: 'OSTİM’de sabah çayıyla işe başlarız, akşama kadar tornalar susmaz! Senin arabanın bakımları tam mı kaptan?',
        choices: [
          {
            label: 'Yağı suyu tamam İsmail Usta, Ankara ayazında yolda bırakmaz!',
            reply: 'Helal olsun! Arabasına bakan şoförün direksiyonu hep bereketli olur!',
            satisfactionDelta: 15,
            mood: 'happy',
          },
          {
            label: 'Bir gün sanayiye çayını içmeye gelirim usta!',
            reply: 'Başım gözüm üstüne kaptan, çay da bizden yağ kontrolü de haha!',
            satisfactionDelta: 14,
            mood: 'happy',
          },
        ],
      },
    ],
    'Eline koluna sağlık kaptan! Motorun sesi de sürüşün de on numara, üstü kalsın!',
    'Eyvallah kaptan, kazasız belasız mesailer!',
    'Biraz sert bastın frene usta, balataya yazık ama sağ salim geldik.',
    'Ohooo sanayi test sürüşü gibi oldu kaptan, sakin geçelim!',
    { tipGenerosity: 1.12, patience: 1.25, rating: 4.85 }
  ),

  // 40. Eczacı Selda Hanım
  p(
    'eczaci_selda',
    'SELDA HANIM',
    'Nöbetçi Eczacı',
    'civil_servant',
    '#2a9d8f',
    {
      imageUrl: eczaciSeldaImg,
      skin: '#f3ceb5', hairColor: '#4a2b20', hairStyle: 'bob', shirtColor: '#f1f5f9', accentColor: '#0f766e',
      hat: 'none', glasses: 'square', facialHair: 'none', accessory: 'necklace', age: 'adult', gender: 'f', bgColor: '#d7f3ef',
      noseStyle: 'button', jawStyle: 'normal',
    },
    ['kizilay', 'sihhiye', 'kolej'],
    ['cankaya', 'kizilay', 'bahcelievler'],
    [
      'Merhaba, nöbetten yeni çıktım, {DEST} tarafına sakin sakin gidebilir miyiz?',
      'İyi günler şoför bey, eczaneyi devrettim, {DEST} yönüne rica edebilir miyim?',
    ],
    {
      accept: 'Buyurun Selda Hanım, geçmiş olsun nöbetiniz.',
      acceptReply: 'Çok teşekkür ederim, nezaketiniz çok hoş.',
      politeReject: 'Kusura bakmayın hanımefendi, şu an durağa dönüyorum.',
      politeRejectReply: 'Anladım, kolay gelsin o halde.',
      sassyReject: 'İlaç gibi hızlı giderim ama şu an boş değilim.',
      sassyRejectReply: 'Peki şoför bey, iyi çalışmalar.',
      shortReject: 'Şu an müsait değilim.',
      shortRejectReply: 'Tamamdır, iyi günler.',
    },
    [
      {
        prompt: 'Ankara havası bir soğuyup bir ısınınca nöbetçi eczane hiç boş kalmıyor valla. Siz de dikkat ediyor musunuz kendinize?',
        choices: [
          { label: 'Ihlamur ve sıcak çay eksik olmuyor hanımefendi!', reply: 'En doğrusunu yapıyorsunuz, Ankara ayazına sıcak çay birebir!', satisfactionDelta: 13, mood: 'happy' },
          { label: 'Kalorifer açık sürüyoruz, üşümeye fırsat yok.', reply: 'Harika, sağlık her şeyden önce gelir.', satisfactionDelta: 9, mood: 'happy' },
        ],
      },
    ],
    'Çok rahat ve güvenli bir yolculuktu, emeğinize sağlık!',
    'Teşekkür ederim, iyi çalışmalar.',
    'Biraz sert frenler oldu ama yine de sağ olun.',
    'Lütfen acele etmeyelim, sakin gidelim.',
    { tipGenerosity: 1.05, patience: 1.15, rating: 4.9 }
  ),

  // 41. Kuyumcu Metin Bey
  p(
    'kuyumcu_metin',
    'METİN BEY',
    'Anafartalar Kuyumcusu',
    'retiree',
    '#7c5832',
    {
      imageUrl: kuyumcuMetinImg,
      skin: '#e5bc98', hairColor: '#9ca3af', hairStyle: 'receding', shirtColor: '#3f3d56', accentColor: '#d4af37',
      hat: 'none', glasses: 'round', facialHair: 'handlebar', accessory: 'tie', age: 'senior', gender: 'm', bgColor: '#efe4cc',
      noseStyle: 'hook', jawStyle: 'square',
    },
    ['ulus', 'kizilay', 'sihhiye'],
    ['cankaya', 'ulus', 'gaziosmanpasa'],
    [
      'Selamün aleyküm evladım, Anafartalar Çarşısı’ndan {DEST} tarafına geçeceğim.',
      'Kolay gelsin şoför bey, {DEST} yönüne zahmet olmazsa bırakabilir misiniz?',
    ],
    {
      accept: 'Buyurun Metin Bey, başım üstüne.',
      acceptReply: 'Eyvallah oğlum, terbiyen ve saygın yeter.',
      politeReject: 'Kusura bakmayın Metin Bey, başka bir çağrıya gidiyorum.',
      politeRejectReply: 'Sağlık olsun evladım, hayırlı kazançlar.',
      sassyReject: 'Çarşı kalabalık, yürümek daha keyifli olur.',
      sassyRejectReply: 'Yaşımız kemale erdi delikanlı, başka araç bulayım.',
      shortReject: 'Müsait değilim beyefendi.',
      shortRejectReply: 'Peki, kolay gelsin.',
    },
    [
      {
        prompt: 'Kırk yıldır Ulus’ta esnafım; eski Anafartalar’ın tadı, komşuluğu bambaşkaydı. Şimdilerde hangi semt daha hareketli?',
        choices: [
          { label: 'Ulus’un ağırlığı hâlâ başka Metin Bey, Kızılay da hep canlı.', reply: 'Ağzına sağlık, eski Ankara’nın kıymetini bilen gençler görmek güzel.', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Çankaya ve Tunalı akşamları çok yoğun oluyor beyefendi.', reply: 'Doğrudur, şehir büyüdü ama gönlümüz hâlâ Ulus’ta.', satisfactionDelta: 10, mood: 'happy' },
        ],
      },
    ],
    'Eline sağlık evladım, terbiyeli ve temiz bir şoförsün.',
    'Sağ olasın oğlum, hayırlı işler.',
    'Biraz hızlıydık ama şükür ulaştık, dikkat et evladım.',
    'Aman oğlum sakin ol, telaşa hiç lüzum yok!',
    { tipGenerosity: 1.15, patience: 1.1, rating: 4.85 }
  ),

  // 42. Veteriner Nilay
  p(
    'veteriner_nilay',
    'NİLAY',
    'Veteriner Hekim',
    'artist',
    '#4d9078',
    {
      imageUrl: veterinerNilayImg,
      skin: '#f6d4bc', hairColor: '#6b3e26', hairStyle: 'wavy', shirtColor: '#2d6a4f', accentColor: '#fef3c7',
      hat: 'none', glasses: 'none', facialHair: 'none', accessory: 'none', age: 'young', gender: 'f', bgColor: '#dff5e7',
      noseStyle: 'button', jawStyle: 'round',
    },
    ['cankaya', 'tunali', 'bahcelievler'],
    ['cankaya', 'dikmen', 'kizilay'],
    [
      'Merhaba! Klinik çıkışı {DEST} tarafına geçmem lazım, müsait misiniz?',
      'Selam! Kuğulu’daki kliniği kapattım, {DEST} yönüne gidebilir miyiz?',
    ],
    {
      accept: 'Tabii Nilay Hanım, buyurun hemen gidelim.',
      acceptReply: 'Süper, çok teşekkür ederim!',
      politeReject: 'Şu an karşı yöne çağrı aldım, kusura bakmayın.',
      politeRejectReply: 'Hiç sorun değil, iyi mesailer!',
      sassyReject: 'Arka koltukta kedi tüyü olmasın ama!',
      sassyRejectReply: 'Merak etmeyin, bugün patili misafirim yok haha!',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Tamamdır, kolay gelsin.',
    },
    [
      {
        prompt: 'Ankara’nın kışı soğuk olunca sokak kedileri sıcak motor kaputuna sığınıyor; sabah kaputa tıklamadan marşa basmıyorsunuz değil mi?',
        choices: [
          { label: 'Her sabah mutlaka kontrol ediyorum, can onlar da!', reply: 'İşte duyarlı Ankara şoförü! Gönlüm fethedildi gerçekten!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'İyi hatırlattın, bundan sonra daha da dikkat ederim!', reply: 'Çok sevinirim, minik bir tıklama hayat kurtarıyor!', satisfactionDelta: 11, mood: 'happy' },
        ],
      },
    ],
    'Çok keyifli ve kibar bir yolculuktu, çok teşekkürler!',
    'Teşekkürler, iyi çalışmalar!',
    'Biraz hızlı viraj aldık ama sağ salim vardık.',
    'Aman dikkat, yavaş ve güvenli gidelim!',
    { tipGenerosity: 1.05, patience: 1.2, rating: 4.9 }
  ),

  // 43. Oto Elektrikçi Adem
  p(
    'oto_elektrik_adem',
    'ADEM',
    'OSTİM Oto Elektrikçi',
    'worker',
    '#2563eb',
    {
      imageUrl: otoElektrikAdemImg,
      skin: '#deb089', hairColor: '#231f20', hairStyle: 'short', shirtColor: '#1d4ed8', accentColor: '#facc15',
      hat: 'cap', glasses: 'none', facialHair: 'stubble', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#dbeafe',
      noseStyle: 'normal', jawStyle: 'square',
    },
    ['ostim', 'ulus', 'asti'],
    ['ostim', 'dikmen', 'kizilay'],
    [
      'Kolay gelsin usta! OSTİM’den {DEST} tarafına bi akü teslimatı var, atar mısın?',
      'Selamün aleyküm, sanayiden çıktım {DEST} yönüne gideceğiz.',
    ],
    {
      accept: 'Atla Adem Usta, hemen ulaştıralım.',
      acceptReply: 'Eyvallah, marş dinamosu gibi şak diye kalktın maşallah!',
      politeReject: 'Başka semte gidiyorum usta, kusura bakma.',
      politeRejectReply: 'Canın sağ olsun, bol kazançlar.',
      sassyReject: 'Akü ağır mı, bagajı çökertmesin?',
      sassyRejectReply: 'Yok la ufak kutu, merak etme araban taş gibi!',
      shortReject: 'Dolu gibiyim usta.',
      shortRejectReply: 'Tamamdır, rast gelsin.',
    },
    [
      {
        prompt: 'Kışın Ankara ayazında en çok akü ve far işinden çağırıyorlar bizi. Senin aracın elektrik aksamı saat gibi maşallah!',
        choices: [
          { label: 'Bakımı aksatmıyoruz Adem Usta, yolda kalmak yok!', reply: 'Helal olsun, işini bilen şoför hemen belli oluyor!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'OSTİM’e yolum düşerse bir kontrol ettiririm sana!', reply: 'Ne zaman istersen gel, çayım da ölçüm de ikramım olsun!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Eline sağlık usta, çok temiz sürdün!',
    'Eyvallah, kazasız sürüşler.',
    'Frenler biraz sertti ama ulaştık şükür.',
    'Sakin sür usta, emanet sağlam gitsin!',
    { tipGenerosity: 0.95, patience: 1.25, rating: 4.8 }
  ),

  // 44. Pilot Gökhan Bey
  p(
    'pilot_gokhan',
    'GÖKHAN BEY',
    'Kaptan Pilot',
    'vip',
    '#1e3a5f',
    {
      imageUrl: pilotGokhanImg,
      skin: '#eac09d', hairColor: '#2d2621', hairStyle: 'short', shirtColor: '#f8fafc', accentColor: '#1e3a8a',
      hat: 'none', glasses: 'sunglasses', facialHair: 'stubble', accessory: 'tie', age: 'adult', gender: 'm', bgColor: '#dbe8f5',
      noseStyle: 'normal', jawStyle: 'square',
    },
    ['esenboga', 'cankaya', 'gaziosmanpasa'],
    ['esenboga', 'cankaya', 'tunali'],
    [
      'Merhaba, Esenboğa uçuş ekibindenim; {DEST} tarafına geçebilir miyiz?',
      'İyi günler, {DEST} yönüne konforlu ve dakik bir transfer rica ediyorum.',
    ],
    {
      accept: 'Hoş geldiniz Gökhan Bey, keyifli ve güvenli gidelim.',
      acceptReply: 'Teşekkürler meslektaş sayılırız, siz yerde ben havada!',
      politeReject: 'Şu an başka rezervasyonum var, kusura bakmayın.',
      politeRejectReply: 'Anladım, iyi mesailer dilerim.',
      sassyReject: 'Uçak kadar hızlı gidemeyiz ama konfor garantili.',
      sassyRejectReply: 'Zaten güvenlik hızdan önemlidir, doğru dediniz.',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Teşekkürler, iyi günler.',
    },
    [
      {
        prompt: 'Ankara’nın sisli ve karlı sabahlarında Esenboğa’ya inmek ayrı ustalık ister. Yollarda görüş nasıl bugün?',
        choices: [
          { label: 'Hava ne olursa olsun temkinli ve akıcı gidiyoruz Gökhan Bey.', reply: 'Profesyonel yaklaşım budur, tebrik ederim!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Güneş açınca Ankara bulvarları pist gibi ferah oluyor!', reply: 'Haha harika benzetme, gerçekten çok keyifli!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Kusursuz bir yolculuktu, emeğinize sağlık!',
    'Teşekkür ederim, iyi uçuşlar... pardon iyi sürüşler!',
    'Biraz türbülanslı oldu ama sağ salim indik.',
    'Sakin ve kontrollü gidelim lütfen, emniyet önce gelir.',
    { isVip: true, tipGenerosity: 1.3, patience: 1.05, rating: 4.9 }
  ),

  // 45. Fırıncı Kadir Usta
  p(
    'firinci_kadir',
    'KADİR USTA',
    'Mahalle Fırıncısı',
    'worker',
    '#b45309',
    {
      imageUrl: firinciKadirImg,
      skin: '#e2b38c', hairColor: '#3b2b20', hairStyle: 'short', shirtColor: '#fef3c7', accentColor: '#92400e',
      hat: 'beanie', glasses: 'none', facialHair: 'mustache', accessory: 'none', age: 'adult', gender: 'm', bgColor: '#fdebd0',
      noseStyle: 'big', jawStyle: 'round',
    },
    ['dikmen', 'kolej', 'kurtulus'],
    ['kizilay', 'ulus', 'dikmen'],
    [
      'Hayırlı işler! Sabah hamurunu yoğurdum, {DEST} tarafına un işi için geçeceğim.',
      'Selamlar, Dikmen fırınından çıktım, {DEST} yönüne atabilir misin?',
    ],
    {
      accept: 'Buyur Kadir Usta, taze simit kokusu da geldi valla!',
      acceptReply: 'Haha sabahın bereketi üzerimizde olsun!',
      politeReject: 'Şu an müsait değilim usta, kusura bakma.',
      politeRejectReply: 'Olsun canın sağ olsun, hayırlı mesailer.',
      sassyReject: 'Çıtır Ankara simidi var mı yanında?',
      sassyRejectReply: 'Fırına uğra, sıcak sıcak ikramım olsun!',
      shortReject: 'Dolu gibiyim.',
      shortRejectReply: 'Peki usta, kolay gelsin.',
    },
    [
      {
        prompt: 'Ankara simidinin sırrı pekmezinde ve taş fırınında! Sabah mesaisinde çay-simit yapmadan direksiyon dönmez değil mi?',
        choices: [
          { label: 'Kesinlikle Kadir Usta, sabah çay-simit Başkent’in yakıtı!', reply: 'Ağzına sağlık, işin sırrını çözmüşsün!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Dikmen’den geçerken fırınına mutlaka uğrayacağım!', reply: 'Her zaman beklerim, sıcak simidin benden!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Allah razı olsun, sıcacık muhabbetin yeter!',
    'Eyvallah, hayırlı kazançlar.',
    'Hamur gibi çalkalandık ama geldik şükür.',
    'Aman yavaş git usta, dökülmeyelim!',
    { tipGenerosity: 0.9, patience: 1.25, rating: 4.8 }
  ),

  // 46. Yüksek Lisans Öğrencisi Beril
  p(
    'yl_beril',
    'BERİL',
    'Yüksek Lisans Öğrencisi',
    'student',
    '#7e22ce',
    {
      imageUrl: ylBerilImg,
      skin: '#f5d0b5', hairColor: '#2c1e18', hairStyle: 'curly', shirtColor: '#6b21a8', accentColor: '#e9d5ff',
      hat: 'beret', glasses: 'round', facialHair: 'none', accessory: 'none', age: 'young', gender: 'f', bgColor: '#f3e8ff',
      noseStyle: 'button', jawStyle: 'thin',
    },
    ['bahcelievler', 'tunali', 'kizilay'],
    ['cankaya', 'bahcelievler', 'sihhiye'],
    [
      'Merhaba! Kütüphaneden çıktım, tez çıktılarımı alıp {DEST} tarafına geçebilir miyiz?',
      'Selam! {DEST} yönüne gideceğim, trafik çok yoğun mu sizce?',
    ],
    {
      accept: 'Hoş geldin Beril, tezinde kolaylıklar dilerim!',
      acceptReply: 'Çok teşekkür ederim, moral oldu gerçekten!',
      politeReject: 'Şu an başka yöne çağrı aldım, kusura bakma.',
      politeRejectReply: 'Sorun değil, teşekkürler!',
      sassyReject: 'Tez bitene kadar araba sürmeyi bitiririz herhalde.',
      sassyRejectReply: 'Haha umarım bu dönem biter artık!',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Tamamdır, iyi günler.',
    },
    [
      {
        prompt: 'Milli Kütüphane ve Bahçelievler kafeleri arasında mekik dokuyorum bu hafta. Sence Ankara’nın en huzurlu semti hangisi?',
        choices: [
          { label: 'Kuğulu Park ve Bahçeli sokakları çok huzurlu oluyor.', reply: 'Aynen öyle, kahveni alıp yürümek harika!', satisfactionDelta: 13, mood: 'happy' },
          { label: 'Hamamönü’nün eski sokakları da kafa dinlemek için birebir.', reply: 'Çok doğru, hafta sonu oraya gitmek lazım!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Çok teşekkür ederim, hem hızlı hem rahat geldik!',
    'Teşekkürler, iyi çalışmalar!',
    'Biraz sarsıldık ama sağ salim ulaştım.',
    'Lütfen dikkatli olalım, heyecanlandım!',
    { tipGenerosity: 0.85, patience: 1.1, rating: 4.8 }
  ),

  // 47. Emekli Albay Turgut Bey
  p(
    'emekli_turgut',
    'TURGUT BEY',
    'Emekli Subay',
    'retiree',
    '#475569',
    {
      imageUrl: emekliTurgutImg,
      skin: '#e6be9a', hairColor: '#d1d5db', hairStyle: 'short', shirtColor: '#334155', accentColor: '#94a3b8',
      hat: 'none', glasses: 'none', facialHair: 'mustache', accessory: 'none', age: 'senior', gender: 'm', bgColor: '#e2e8f0',
      noseStyle: 'normal', jawStyle: 'square',
    },
    ['anitkabir', 'cankaya', 'kocatepe'],
    ['anitkabir', 'cankaya', 'guvenpark'],
    [
      'Merhaba evladım, Anıtkabir ziyaretinden döndüm; {DEST} tarafına geçelim.',
      'İyi günler, {DEST} yönüne nizamlı ve sakin bir yolculuk rica ediyorum.',
    ],
    {
      accept: 'Buyurun Turgut Bey, saygılarımı sunarım.',
      acceptReply: 'Sağ olasın delikanlı, disiplinli ve kibar halin takdire şayan.',
      politeReject: 'Kusura bakmayın Turgut Bey, nöbet değişimine gidiyorum.',
      politeRejectReply: 'Görev kutsaldır evladım, kolay gelsin.',
      sassyReject: 'Yürüyüş spora iyi gelir beyefendi.',
      sassyRejectReply: 'Sabah yürüyüşümü yaptım zaten, hayırlı işler.',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Anlaşıldı, iyi günler.',
    },
    [
      {
        prompt: 'Anıtkabir’in vakarı ve Başkent’in düzenli caddeleri insana her zaman gurur veriyor. Trafik kurallarına uyan şoförler görmek beni mutlu eder.',
        choices: [
          { label: 'Kurallara uymak ve saygılı sürmek görevimiz Turgut Bey.', reply: 'Aferin evladım, işte gerçek Başkent terbiyesi budur!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Başkent sokakları düzenli olunca sürüş de keyifli oluyor.', reply: 'Kesinlikle, nizam her yerde huzur getirir.', satisfactionDelta: 11, mood: 'happy' },
        ],
      },
    ],
    'Çok düzenli ve emniyetli sürdün evladım, tebrik ederim.',
    'Teşekkür ederim, görevinde başarılar.',
    'Trafikte biraz daha dikkatli olmanı tavsiye ederim evladım.',
    'Soğukkanlı ol delikanlı, panik yok!',
    { tipGenerosity: 1.0, patience: 1.05, rating: 4.9 }
  ),

  // 48. Düğün Fotoğrafçısı Onur
  p(
    'fotografci_onur',
    'ONUR',
    'Düğün Fotoğrafçısı',
    'artist',
    '#ea580c',
    {
      imageUrl: fotografciOnurImg,
      skin: '#ecc29f', hairColor: '#2a1d17', hairStyle: 'spiky', shirtColor: '#1f2937', accentColor: '#f97316',
      hat: 'none', glasses: 'none', facialHair: 'stubble', accessory: 'camera', age: 'young', gender: 'm', bgColor: '#ffedd5',
      noseStyle: 'normal', jawStyle: 'thin',
    },
    ['ulus', 'tunali', 'cankaya'],
    ['cankaya', 'ulus', 'dikmen'],
    [
      'Selamlar! Hamamönü’nde dış çekim bitti, ekipmanla {DEST} tarafına yetişmem lazım!',
      'Merhaba, Kuğulu’dan {DEST} yönüne geçebilir miyiz, akşam düğün çekimi var!',
    ],
    {
      accept: 'Atla Onur, ekipmanları sarsmadan yetiştirelim!',
      acceptReply: 'Harikasın, objektifler sana emanet!',
      politeReject: 'Şu an dolu gibiyim, kusura bakma.',
      politeRejectReply: 'Tamamdır, kolay gelsin!',
      sassyReject: 'Bizi de şöyle güzel bir kare çekersin artık!',
      sassyRejectReply: 'Haha olur valla, araban zaten çok fotojenik!',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Anladım, iyi işler.',
    },
    [
      {
        prompt: 'Ankara’nın gün batımı ışığı ve kar yağdığında Ankara Kalesi manzarası efsane kareler veriyor! Sence en güzel manzara neresi?',
        choices: [
          { label: 'Atakule ve Dikmen sırtlarından bütün şehir görünüyor!', reply: 'Süper fikir, bir sonraki çekimi orada yapayım!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Hamamönü ve Kale sokakları nostaljik fotoğraf için harika!', reply: 'Aynen öyle, ışık taş duvarlara vurunca harika çıkıyor!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Ekipman tek çizik almadan geldik, helal olsun!',
    'Eyvallah, iyi çalışmalar!',
    'Çantalar biraz sallandı ama şükür sağlamız.',
    'Aman yavaş, lensler koltukta!',
    { tipGenerosity: 1.0, patience: 1.15, rating: 4.8 }
  ),

  // 49. Pazarlamacı Derya
  p(
    'pazarlamaci_derya',
    'DERYA HANIM',
    'Marka Yöneticisi',
    'business',
    '#db2777',
    {
      imageUrl: pazarlamaciDeryaImg,
      skin: '#f4cfb7', hairColor: '#5c3317', hairStyle: 'long', shirtColor: '#be185d', accentColor: '#fdf2f8',
      hat: 'none', glasses: 'sunglasses', facialHair: 'none', accessory: 'necklace', age: 'adult', gender: 'f', bgColor: '#fce7f3',
      noseStyle: 'button', jawStyle: 'normal',
    },
    ['kizilay', 'cankaya', 'gaziosmanpasa'],
    ['cankaya', 'esenboga', 'kizilay'],
    [
      'Merhaba, sunuma yetişeceğim; {DEST} tarafına akıcı şekilde gidebilir miyiz?',
      'İyi günler, {DEST} plazalarına bırakabilir misiniz?',
    ],
    {
      accept: 'Buyurun Derya Hanım, vaktinde ulaştıralım.',
      acceptReply: 'Harika, çok teşekkür ederim!',
      politeReject: 'Kusura bakmayın, şu an başka yöne gidiyorum.',
      politeRejectReply: 'Anladım, teşekkürler.',
      sassyReject: 'Sunum hazırsa gerisi kolay!',
      sassyRejectReply: 'Haha slaytlar tamam, trafik de açılırsa süper olacak.',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Peki, iyi günler.',
    },
    [
      {
        prompt: 'Çankaya’daki yeni rezidans ve ofis kuleleri Ankara’nın çehresini bayağı değiştirdi, değil mi? İş temposu hiç durmuyor.',
        choices: [
          { label: 'Şehir hem modernleşti hem de eski samimiyetini koruyor hanımefendi.', reply: 'Çok güzel özetlediniz, Ankara’yı sevmemin sebebi de bu!', satisfactionDelta: 13, mood: 'happy' },
          { label: 'Akıcı sürüşle toplantıya rahatça yetişeceksiniz.', reply: 'Çok teşekkürler, profesyonelliğiniz güven veriyor!', satisfactionDelta: 11, mood: 'happy' },
        ],
      },
    ],
    'Tam vaktinde ve çok konforlu geldik, teşekkürler!',
    'Teşekkürler, iyi çalışmalar.',
    'Biraz geç kaldık gibi ama yine de sağ olun.',
    'Lütfen güvenli sürün, telaşa gerek yok.',
    { isVip: true, tipGenerosity: 1.15, patience: 0.95, rating: 4.8 }
  ),

  // 50. Hemşire Gülşen Hanım
  p(
    'hemsire_gulsen',
    'GÜLŞEN HANIM',
    'Hastane Hemşiresi',
    'civil_servant',
    '#0284c7',
    {
      imageUrl: hemsireGulsenImg,
      skin: '#f1c7aa', hairColor: '#3a261d', hairStyle: 'bun', shirtColor: '#0369a1', accentColor: '#e0f2fe',
      hat: 'none', glasses: 'none', facialHair: 'none', accessory: 'badge', age: 'adult', gender: 'f', bgColor: '#e0f2fe',
      noseStyle: 'normal', jawStyle: 'round',
    },
    ['sihhiye', 'kurtulus', 'kizilay'],
    ['dikmen', 'kecioren', 'bahcelievler'],
    [
      'Merhaba, Sıhhiye’de hastane nöbetinden çıktım; {DEST} tarafına gidebilir miyiz?',
      'Kolay gelsin, uzun bir nöbetti — {DEST} yönüne sakin sakin gidelim olur mu?',
    ],
    {
      accept: 'Buyurun Gülşen Hanım, emeklerinize sağlık!',
      acceptReply: 'Çok sağ olun, böyle güzel sözler yorgunluğu alıyor.',
      politeReject: 'Şu an başka çağrıya gidiyorum, kusura bakmayın.',
      politeRejectReply: 'Olsun, kolay gelsin size de.',
      sassyReject: 'Nöbet sonrası dinlenmek hakkınız, kemerleri bağlayalım!',
      sassyRejectReply: 'Teşekkür ederim, çok naziksiniz.',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Tamamdır, iyi günler.',
    },
    [
      {
        prompt: 'Gece nöbetinden çıkınca Ankara sabahının sakinliği insanın içini dinlendiriyor. Sizin mesailer de uzun oluyor değil mi?',
        choices: [
          { label: 'Bizim mesai de uzun ama sizin emeğinizin yeri bambaşka hanımefendi.', reply: 'Çok teşekkür ederim, ince düşünceniz yüzümü güldürdü!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Siz rahatınıza bakın, sarsmadan evinize ulaştıralım.', reply: 'Allah razı olsun, çok konforlu gidiyoruz.', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Çok sakin ve nazik bir yolculuktu, emeğinize sağlık!',
    'Teşekkür ederim, hayırlı mesailer.',
    'Biraz sarsıldık ama sağ salim geldik, sağ olun.',
    'Aman dikkatli gidelim, hastanelik olmayalım!',
    { tipGenerosity: 0.95, patience: 1.3, rating: 4.95 }
  ),

  // 51. Hırdavatçı Nuri Amca
  p(
    'hirdavatci_nuri',
    'NURİ AMCA',
    'Rüzgarlı Hırdavatçısı',
    'retiree',
    '#64748b',
    {
      imageUrl: hirdavatciNuriImg,
      skin: '#dfb18c', hairColor: '#b0b7c3', hairStyle: 'short', shirtColor: '#4b5563', accentColor: '#d97706',
      hat: 'flatcap', glasses: 'none', facialHair: 'mustache', accessory: 'none', age: 'senior', gender: 'm', bgColor: '#e5e7eb',
      noseStyle: 'big', jawStyle: 'square',
    },
    ['ulus', 'ostim', 'sihhiye'],
    ['ulus', 'dikmen', 'ostim'],
    [
      'Selamün aleyküm evladım, Rüzgarlı’dan malzeme baktım, {DEST} tarafına atıver beni.',
      'Kolay gelsin oğlum, {DEST} yönüne çekebilir misin?',
    ],
    {
      accept: 'Buyur Nuri Amca, başım gözüm üstüne.',
      acceptReply: 'Sağ olasın evladım, Allah rızkını bol etsin.',
      politeReject: 'Kusura bakma Nuri Amca, başka yöne gidiyorum.',
      politeRejectReply: 'Canın sağ olsun oğlum, işin rast gitsin.',
      sassyReject: 'Çanta vida dolu galiba amca, ağır mı?',
      sassyRejectReply: 'Haha esnafın çantası boş olur mu hiç evladım!',
      shortReject: 'Müsait değilim amca.',
      shortRejectReply: 'Peki oğlum, kolay gelsin.',
    },
    [
      {
        prompt: 'Eskiden Rüzgarlı Sokak’ta aradığın cıvatayı bulamazsan bütün Ankara’da bulamazdın. Şimdi OSTİM de büyüdü maşallah!',
        choices: [
          { label: 'Hem Rüzgarlı’nın hem OSTİM’in ustaları bu şehrin bel kemiği Nuri Amca.', reply: 'Ağzına sağlık evladım, esnafı bilen genç görmek güzel!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Ankara her gün büyüyor ama sizin gibi ustalar hep kıymetli.', reply: 'Var olasın oğlum, gönlüm şenlendi!', satisfactionDelta: 13, mood: 'happy' },
        ],
      },
    ],
    'Eline koluna sağlık evladım, bereketli mesailer!',
    'Sağ olasın oğlum, hayırlı işler.',
    'Biraz sallandık ama şükür indik, yavaş ol evladım.',
    'Aman oğlum sakin ol, acelemiz yok!',
    { tipGenerosity: 0.9, patience: 1.25, rating: 4.85 }
  ),

  // 52. Yazılımcı Kerim
  p(
    'yazilimci_kerim',
    'KERİM',
    'Yazılım Mühendisi',
    'student',
    '#0ea5e9',
    {
      imageUrl: yazilimciKerimImg,
      skin: '#f0c8ab', hairColor: '#1f242d', hairStyle: 'short', shirtColor: '#1e293b', accentColor: '#38bdf8',
      hat: 'none', glasses: 'square', facialHair: 'stubble', accessory: 'headphones', age: 'young', gender: 'm', bgColor: '#e0f2fe',
      noseStyle: 'normal', jawStyle: 'thin',
    },
    ['cankaya', 'bahcelievler', 'kizilay'],
    ['cankaya', 'tunali', 'kizilay'],
    [
      'Selam! Teknokent toplantısından çıktım, {DEST} tarafına geçebilir miyiz?',
      'Merhaba, laptop çantasıyla {DEST} yönüne hızlıca gidebilir miyiz?',
    ],
    {
      accept: 'Atla Kerim, hemen ulaştıralım.',
      acceptReply: 'Süpersin, teşekkürler!',
      politeReject: 'Şu an karşı tarafa çağrım var, kusura bakma.',
      politeRejectReply: 'Sorun değil, kolay gelsin.',
      sassyReject: 'Kodlar derlenene kadar varırız herhalde!',
      sassyRejectReply: 'Haha build bitmeden inersek efsane olur!',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Tamamdır, iyi işler.',
    },
    [
      {
        prompt: 'Ankara’da mühendis çok olunca kafelerde herkesin önünde laptop var! Trafik yoğun değilse 10 dakikaya masamda olurum.',
        choices: [
          { label: 'En akıcı bulvardan gidiyoruz, merak etme yetişirsin!', reply: 'Harika, navigasyon gibi adamsın valla!', satisfactionDelta: 13, mood: 'happy' },
          { label: 'Bazen ekranı kapatıp Ankara havası almak da lazım!', reply: 'Kesinlikle haklısın, Kuğulu’da yürümek iyi geliyor!', satisfactionDelta: 11, mood: 'happy' },
        ],
      },
    ],
    'Süper hızlı ve rahat geldik, 5 yıldız!',
    'Teşekkürler, kolay gelsin!',
    'Biraz sert fren oldu ama sağ salim geldik.',
    'Dikkatli olalım lütfen, laptop elimde!',
    { tipGenerosity: 1.0, patience: 1.05, rating: 4.8 }
  ),

  // 53. Kabin Memuru Melis
  p(
    'kabin_melis',
    'MELİS HANIM',
    'Kabin Memuru',
    'traveler',
    '#e11d48',
    {
      imageUrl: kabinMelisImg,
      skin: '#f5cfb6', hairColor: '#3f2318', hairStyle: 'bun', shirtColor: '#1e3a5f', accentColor: '#e11d48',
      hat: 'none', glasses: 'none', facialHair: 'none', accessory: 'badge', age: 'young', gender: 'f', bgColor: '#ffe4e6',
      noseStyle: 'button', jawStyle: 'normal',
    },
    ['esenboga', 'gaziosmanpasa', 'cankaya'],
    ['esenboga', 'cankaya', 'kizilay'],
    [
      'Merhaba! Uçuş ekibi servisine yetişemedim, {DEST} tarafına geçebilir miyiz?',
      'İyi günler, valizimle {DEST} yönüne rahat bir yolculuk rica edebilir miyim?',
    ],
    {
      accept: 'Buyurun Melis Hanım, valizinizi yerleştirip yola çıkalım!',
      acceptReply: 'Çok naziksiniz, gerçekten kurtardınız beni!',
      politeReject: 'Kusura bakmayın hanımefendi, şu an başka çağrıdayım.',
      politeRejectReply: 'Anladım, iyi çalışmalar dilerim.',
      sassyReject: 'Kemerler bağlı, koltuklar dik konumda — kalkışa hazırız!',
      sassyRejectReply: 'Haha harika anons, güldürdünüz beni!',
      shortReject: 'Müsait değilim.',
      shortRejectReply: 'Teşekkürler, iyi günler.',
    },
    [
      {
        prompt: 'Dünyanın pek çok şehrini görüyorum ama Esenboğa’ya inip Ankara’nın temiz ayazını çekince eve döndüğümü hissediyorum!',
        choices: [
          { label: 'Başkent’in havası da samimiyeti de başka oluyor Melis Hanım.', reply: 'Kesinlikle, Ankara insanı çok sıcak ve güvenilir!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Uçuş öncesi hiç yorulmadan vaktinde ineceksiniz.', reply: 'Çok teşekkür ederim, harika bir sürüş!', satisfactionDelta: 12, mood: 'happy' },
        ],
      },
    ],
    'Çok kibar ve konforlu bir transferdi, çok teşekkürler!',
    'Teşekkürler, iyi mesailer!',
    'Biraz hızlıydık ama vaktinde yetiştik, sağ olun.',
    'Lütfen emniyetli sürün, sakin gidelim.',
    { isVip: true, tipGenerosity: 1.2, patience: 1.1, rating: 4.9 }
  ),

  // 54. Çiçekçi Hatice Teyze
  p(
    'cicekci_hatice',
    'HATİCE TEYZE',
    'Güvenpark Çiçekçisi',
    'auntie',
    '#db5461',
    {
      imageUrl: cicekciHaticeImg,
      skin: '#ecc1a0', hairColor: '#6b5a52', hairStyle: 'bun', shirtColor: '#c2415c', accentColor: '#fde047',
      hat: 'headscarf', glasses: 'none', facialHair: 'none', accessory: 'none', age: 'senior', gender: 'f', bgColor: '#fce7f3',
      noseStyle: 'button', jawStyle: 'round',
    },
    ['guvenpark', 'kizilay', 'tunali'],
    ['dikmen', 'ulus', 'kolej'],
    [
      'Evladım kolay gelsin, çiçekleri topladım da {DEST} tarafına bırakıverir misin?',
      'Selam yavrum, Güvenpark’tan {DEST} yönüne gideceğim, biner miyim?',
    ],
    {
      accept: 'Buyur Hatice Teyze, araba mis gibi çiçek koktu!',
      acceptReply: 'Ay sağ olasın evladım, gönlün de çiçek gibi açılsın!',
      politeReject: 'Kusura bakma Hatice Teyze, başka çağrıya gidiyorum.',
      politeRejectReply: 'Olsun yavrum, Allah işini rast getirsin.',
      sassyReject: 'Güvenpark’ın gülü bizde kalmasın teyze!',
      sassyRejectReply: 'Haha hay çok yaşa emi, bir gül de sana bırakayım!',
      shortReject: 'Müsait değilim teyze.',
      shortRejectReply: 'Peki evladım, kolay gelsin.',
    },
    [
      {
        prompt: 'Kızılay’da elinde bir demet karanfille koşan gençleri görünce benim içim açılıyor! Senin araban da tertemiz maşallah.',
        choices: [
          { label: 'Sağ olasın Hatice Teyze, senin gibi yolcularla günümüz güzelleşiyor!', reply: 'Ay eksik olma evladım, yolun hep açık olsun!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Sarsmadan yavaş yavaş götürüyorum, çiçekler ezilmesin!', reply: 'Ne kadar düşüncelisin yavrum, ellerine sağlık!', satisfactionDelta: 14, mood: 'happy' },
        ],
      },
    ],
    'Allah razı olsun yavrum, sıcacık muhabbetinle gönlümü aldın!',
    'Sağ olasın evladım, hayırlı kazançlar.',
    'Aman oğlum biraz yavaş sürseydin, çiçekler sallandı ama sağ ol.',
    'Ay yavaş git yavrum, yüreğim ağzıma geldi!',
    { tipGenerosity: 0.85, patience: 1.25, rating: 4.9 }
  ),
];
