import storyTeacherNecmiyeImg from '../assets/portraits/story_teacher_necmiye.webp';
import storyStudentMertImg from '../assets/portraits/story_student_mert.webp';
import storyNiyaziVipImg from '../assets/portraits/story_niyazi_vip.webp';
import { DialogueChoice, DistrictId, PassengerArchetype } from '../types/game';
import { PASSENGER_ARCHETYPES } from './passengers';

export interface StoryChapterDef {
  chapter: number; // 1..3
  title: string;
  pickupDistrict: DistrictId;
  dropoffDistrict: DistrictId;
  missionKind: 'standard' | 'airport' | 'hotel';
  openingPrompt: string;
  choices: Array<{
    label: string;
    reply: string;
    satisfactionDelta: number;
    mood: 'happy' | 'neutral' | 'annoyed' | 'smug';
  }>;
  rewardMoney: number;
  rewardXp: number;
  completionToast: string;
}

export interface PassengerStorylineDef {
  id: string;
  title: string;
  viaNiyaziStand?: boolean;
  archetype: PassengerArchetype;
  chapters: StoryChapterDef[];
}

const TARIK_ARCH =
  PASSENGER_ARCHETYPES.find((p) => p.id === 'arab_tourist_tarik') ?? PASSENGER_ARCHETYPES[0];

const TEACHER_ARCH: PassengerArchetype = {
  id: 'story_teacher_necmiye',
  name: 'Necmiye Öğretmen',
  roleTitle: 'Emekli Edebiyat Öğretmeni',
  personality: 'retiree',
  spriteColor: '#8f5d78',
  portrait: {
    imageUrl: storyTeacherNecmiyeImg,
    skin: '#e8c4a6',
    hairColor: '#c9c5be',
    hairStyle: 'bun',
    shirtColor: '#8f5d78',
    accentColor: '#f2dfb8',
    hat: 'none',
    glasses: 'round',
    facialHair: 'none',
    accessory: 'necklace',
    age: 'senior',
    gender: 'f',
    bgColor: '#efe2d0',
    noseStyle: 'normal',
    jawStyle: 'round',
  },
  preferredPickups: ['kizilay', 'kolej', 'bahcelievler'],
  preferredDropoffs: ['kolej', 'ulus', 'tunali'],
  greetings: [
    'Merhaba evladım! Eski öğrencilerimin hatıra defterini yanıma aldım, {DEST} tarafına sakin sakin gidelim.',
  ],
  pickupChoices: {
    accept: 'Hoş geldiniz hocam, başımın üstünde yeriniz var!',
    acceptReply: 'Aferin yavrum, kibar gençler görmek ömrüme ömür katıyor!',
    politeReject: 'Kusura bakmayın hocam, başka çağrım var.',
    politeRejectReply: 'Sağ olasın evladım, yolun açık olsun.',
    sassyReject: 'Hocam ödev vermeyecekseniz binebilirsiniz haha!',
    sassyRejectReply: 'Hahaha yok evladım, sadece güzel sohbet edeceğiz!',
    shortReject: 'Şu an müsait değilim.',
    shortRejectReply: 'Peki yavrum.',
  },
  inRideTopics: [
    {
      prompt: '35 yıl Ankara liselerinde edebiyat anlattım evladım. Bu sokaklarda hep eski öğrencilerime rastlıyorum!',
      choices: [
        { label: 'Ne mutlu size hocam, emeğiniz bu şehrin her köşesinde!', reply: 'Çok duygulandım evladım, eline yüreğine sağlık!', satisfactionDelta: 15, mood: 'happy' },
        { label: 'Sakin sakin gidelim ki eski Ankara’yı doyasıya izleyin.', reply: 'Çok düşüncelisin yavrum, teşekkür ederim.', satisfactionDelta: 11, mood: 'happy' },
      ],
    },
  ],
  dropoffHappy: 'Çok güzel bir yolculuktu evladım, bahşişin helalinden olsun!',
  dropoffNeutral: 'Sağ olasın yavrum, kolay gelsin.',
  dropoffGrumpy: 'Biraz hızlı sürdün evladım, dikkatli ol lütfen.',
  rivalReaction: 'Aman yavrum sakin ol, tartışmaya gerek yok!',
  tipGenerosity: 1.45,
  patience: 1.4,
  rating: 4.95,
};

const STUDENT_ARCH: PassengerArchetype = {
  id: 'story_student_mert',
  name: 'Üniversiteli Mert',
  roleTitle: 'Mühendislik Son Sınıf Öğrencisi',
  personality: 'student',
  spriteColor: '#2c6aa0',
  portrait: {
    imageUrl: storyStudentMertImg,
    skin: '#e8bc96',
    hairColor: '#261e1a',
    hairStyle: 'spiky',
    shirtColor: '#2c6aa0',
    accentColor: '#f4b41a',
    hat: 'none',
    glasses: 'square',
    facialHair: 'stubble',
    accessory: 'headphones',
    age: 'young',
    gender: 'm',
    bgColor: '#d9e8f5',
    noseStyle: 'button',
    jawStyle: 'thin',
  },
  preferredPickups: ['bahcelievler', 'kizilay', 'sihhiye'],
  preferredDropoffs: ['sihhiye', 'tunali', 'cankaya'],
  greetings: [
    'Abi yetiştim mi! Elimde proje dosyasıyla {DEST} tarafına uçmam lazım, kurtar beni!',
  ],
  pickupChoices: {
    accept: 'Atla Mert, Ankara’nın en seri taksisi seninle!',
    acceptReply: 'Adamsın abi! Sen olmasan bu dönem bitmezdi valla!',
    politeReject: 'Kusura bakma genç, şu an çağrım var.',
    politeRejectReply: 'Tamamdır abi sağ ol, hemen diğerine bakayım!',
    sassyReject: 'Sabahladın yine değil mi, gözlerin kızarmış!',
    sassyRejectReply: 'Haha yakalandık abi, kahveyle ayaktayım!',
    shortReject: 'Müsait değilim.',
    shortRejectReply: 'Eyvallah.',
  },
  inRideTopics: [
    {
      prompt: 'Abi bitirme projesini teslim edersem bu akşam bütün yurda simit ısmarlayacağım!',
      choices: [
        { label: 'Bitecek Mert, az kaldı — mezuniyet sonrası Aspava benden!', reply: 'Valla mı abi?! Moralim tavana vurdu şu an!', satisfactionDelta: 15, mood: 'happy' },
        { label: 'Derin nefes al, sakin kafayla jüriden 100 alırsın!', reply: 'Haklısın kaptan, teşekkür ederim!', satisfactionDelta: 11, mood: 'happy' },
      ],
    },
  ],
  dropoffHappy: 'Kaptan sen efsanesin! Öğrenci harçlığımdan helal bahşiş!',
  dropoffNeutral: 'Eyvallah abi, kolay gelsin!',
  dropoffGrumpy: 'Of abi gerildim biraz ama neyse yetiştik!',
  rivalReaction: 'Abi film gibi takip oluyor, dikkatli kaçalım!',
  tipGenerosity: 1.35,
  patience: 1.15,
  rating: 4.9,
};

const NIYAZI_VIP_ARCH: PassengerArchetype = {
  id: 'story_niyazi_vip',
  name: 'Avukat Kemal Bey',
  roleTitle: 'Niyazi Abi’nin Özel Müdavimi',
  personality: 'business',
  isVip: true,
  spriteColor: '#36455c',
  portrait: {
    imageUrl: storyNiyaziVipImg,
    skin: '#dfb18c',
    hairColor: '#3d3935',
    hairStyle: 'short',
    shirtColor: '#36455c',
    accentColor: '#c92e2e',
    hat: 'none',
    glasses: 'square',
    facialHair: 'mustache',
    accessory: 'tie',
    age: 'adult',
    gender: 'm',
    bgColor: '#dde3eb',
    noseStyle: 'hook',
    jawStyle: 'square',
  },
  preferredPickups: ['kizilay', 'tunali', 'esenboga'],
  preferredDropoffs: ['sihhiye', 'cankaya', 'kizilay'],
  greetings: [
    'Niyazi Abi senin için "durağın en güvenilir şoförü" dedi kaptan! {DEST} yönüne buyuralım.',
  ],
  pickupChoices: {
    accept: 'Niyazi Abi’nin emaneti başımız üstüne Kemal Bey, buyurun!',
    acceptReply: 'Harika! 06 Başkent Durağı gerçekten Ankara’nın yüz akı.',
    politeReject: 'Şu an başka yolcum var Kemal Bey.',
    politeRejectReply: 'Anladım, Niyazi Abi’ye selam söyle.',
    sassyReject: 'Duruşmaya geç kalmayalım da çay borcu Niyazi Abi’den olsun!',
    sassyRejectReply: 'Haha anlaştık kaptan, gidelim!',
    shortReject: 'Müsait değilim.',
    shortRejectReply: 'Peki iyi günler.',
  },
  inRideTopics: [
    {
      prompt: 'Yıllardır Niyazi Abi’nin durağından şaşmam. Eski Ankara esnaflığı bir başka!',
      choices: [
        { label: 'Durağımızın şerefidir Kemal Bey, en konforlu sürüşle götürüyorum.', reply: 'İşte profesyonel hizmet! Bahşişin fazlasıyla hak edildi!', satisfactionDelta: 15, mood: 'happy' },
        { label: 'Niyazi Abi’nin semaver çayı zaten bütün Ankara’yı topluyor!', reply: 'Haha kesinlikle, akşam uğrayıp bir bardak içerim!', satisfactionDelta: 12, mood: 'smug' },
      ],
    },
  ],
  dropoffHappy: 'Niyazi Abi’ye teşekkürlerimi ilet, mükemmel sürüş! İşte cömert bahşişin!',
  dropoffNeutral: 'Teşekkürler kaptan, iyi çalışmalar.',
  dropoffGrumpy: 'Biraz sert fren yaptın kaptan, yine de sağ ol.',
  rivalReaction: 'Sakin kalalım kaptan, trafik kurallarından şaşma.',
  tipGenerosity: 1.75,
  patience: 1.2,
  rating: 4.95,
};

export const PASSENGER_STORYLINES: PassengerStorylineDef[] = [
  {
    id: 'story_tarik',
    title: 'Tarık Bey: Başkent Misafiri',
    archetype: TARIK_ARCH,
    chapters: [
      {
        chapter: 1,
        title: 'Bölüm 1/3 · İlk Ankara Turu',
        pickupDistrict: 'cankaya',
        dropoffDistrict: 'anitkabir',
        missionKind: 'hotel',
        openingPrompt: 'Merhaba dostum! Ankara’daki ilk günüm, otelden çıktım — önce Anıtkabir’i görmek istiyorum. Bana şehri biraz anlatır mısın?',
        choices: [
          { label: 'Hoş geldiniz Tarık Bey! Anıtkabir Ankara’nın kalbidir, sakin ve konforlu götürüyorum.', reply: 'Ne kadar naziksin kaptan! İlk günden Ankara’ya hayran kaldım!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Çıkışta sıcak simit ve Türk çayı içmeden dönmeyin!', reply: 'Haha hemen not aldım dostum, çay kokusu harika!', satisfactionDelta: 12, mood: 'happy' },
          { label: 'Çok anlatacak bir şey yok, inince görürsünüz.', reply: 'Peki dostum, camdan izlerim o zaman...', satisfactionDelta: -8, mood: 'annoyed' },
        ],
        rewardMoney: 120,
        rewardXp: 45,
        completionToast: 'HİKAYE BÖLÜM 1/3 TAMAMLANDI · Tarık Bey (+₺120 ödül)',
      },
      {
        chapter: 2,
        title: 'Bölüm 2/3 · Kale & Hediyelik',
        pickupDistrict: 'kizilay',
        dropoffDistrict: 'ulus',
        missionKind: 'hotel',
        openingPrompt: 'Selam yine sen dostum! Geçen seferki Anıtkabir tavsiyen harikaydı! Şimdi aileme hediyelik almak için Ankara Kalesi’ne gidelim mi?',
        choices: [
          { label: 'Tekrar hoş geldiniz Tarık Bey! Kale’de bakır cezve ve lokum çok meşhurdur.', reply: 'Süper tavsiye kaptan! Seni Ankara’da kendi rehberim ilan ettim!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Yokuşları yumuşak çıkıyorum, hiç sarsılmayacaksınız!', reply: 'Maşallah sürüşün pamuk gibi, çok rahatım!', satisfactionDelta: 13, mood: 'happy' },
          { label: 'Kale yokuşu yorucu, başka yer seçseydiniz.', reply: 'Olsun dostum, tarihi sokakları çok merak ediyorum.', satisfactionDelta: -7, mood: 'annoyed' },
        ],
        rewardMoney: 160,
        rewardXp: 65,
        completionToast: 'HİKAYE BÖLÜM 2/3 TAMAMLANDI · Tarık Bey (+₺160 ödül)',
      },
      {
        chapter: 3,
        title: 'Bölüm 3/3 · Esenboğa Uğurlama',
        pickupDistrict: 'cankaya',
        dropoffDistrict: 'esenboga',
        missionKind: 'airport',
        openingPrompt: 'Dostum dönüş vakti geldi! Ankara’dan çok güzel hatıralarla ayrılıyorum — beni son kez Esenboğa Havalimanı’na sen götür istedim!',
        choices: [
          { label: 'Yolunuz açık olsun Tarık Bey! Ankara’da her zaman bir dostunuz var!', reply: 'Gözlerim doldu kaptan! Senin gibi şoför zor bulunur, büyük final bahşişi helal olsun!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Bir dahaki gelişinizde Aspava ısmarlamak benden!', reply: 'Sözünü tutacağım dostum, en yakın zamanda tekrar geleceğim!', satisfactionDelta: 15, mood: 'smug' },
          { label: 'Uçağa yetişelim yeter, gerisi önemli değil.', reply: 'Haklısın, güvenli şekilde yetişelim dostum.', satisfactionDelta: 2, mood: 'neutral' },
        ],
        rewardMoney: 320,
        rewardXp: 120,
        completionToast: 'HİKAYE FİNALİ TAMAMLANDI · Tarık Bey (+₺320 & +120 XP!)',
      },
    ],
  },
  {
    id: 'story_teacher',
    title: 'Necmiye Öğretmen: Eski Ankara Defteri',
    archetype: TEACHER_ARCH,
    chapters: [
      {
        chapter: 1,
        title: 'Bölüm 1/3 · Eski Okul Ziyareti',
        pickupDistrict: 'kizilay',
        dropoffDistrict: 'kolej',
        missionKind: 'standard',
        openingPrompt: 'Evladım, 30 yıl ders verdiğim Kolej’deki eski okulumun bahçesini son kez görmeye gidiyorum. Eski Ankara binaları hâlâ ayakta mı?',
        choices: [
          { label: 'Merak etmeyin hocam, sıcak taş sokaklar ve eski apartmanlar hâlâ burada!', reply: 'İçimi açtın yavrum, kibar gençler hâlâ varmış!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Sakin sakin gidiyoruz, okul anılarınızı dinlemek isterim.', reply: 'Ah ne güzel! 1988 sınıfım bugün bile bayramlarda arar beni!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Eski günler geçti hocam, şimdi her yer hızlı.', reply: 'Olsun evladım, hatıralar eskimez.', satisfactionDelta: -6, mood: 'annoyed' },
        ],
        rewardMoney: 110,
        rewardXp: 40,
        completionToast: 'HİKAYE BÖLÜM 1/3 TAMAMLANDI · Necmiye Öğretmen (+₺110)',
      },
      {
        chapter: 2,
        title: 'Bölüm 2/3 · Eski Öğrencinin Sergisi',
        pickupDistrict: 'bahcelievler',
        dropoffDistrict: 'ulus',
        missionKind: 'standard',
        openingPrompt: 'Aaa geçen sefer beni Kolej’e bırakan kibar şoför! Bugün eski öğrencimin Ulus’ta resim sergisi var, geç kalmadan yetişelim!',
        choices: [
          { label: 'Sizi tekrar görmek ne güzel hocam! Sergiye tam vaktinde ulaştırıyorum.', reply: 'Çok teşekkür ederim evladım, senin gibi şoför bulmak nimet!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Eminim sergi tablolarda eski Ankara’yı anlatıyordur!', reply: 'Nasıl bildin yavrum, tam da Ankara Kalesi’ni çizmiş!', satisfactionDelta: 13, mood: 'happy' },
          { label: 'Ulus tarafı kalabalık ama idare ederiz.', reply: 'Sen dikkatli sür yeter evladım.', satisfactionDelta: 2, mood: 'neutral' },
        ],
        rewardMoney: 150,
        rewardXp: 60,
        completionToast: 'HİKAYE BÖLÜM 2/3 TAMAMLANDI · Necmiye Öğretmen (+₺150)',
      },
      {
        chapter: 3,
        title: 'Bölüm 3/3 · Mezunlar Buluşması',
        pickupDistrict: 'kizilay',
        dropoffDistrict: 'tunali',
        missionKind: 'standard',
        openingPrompt: 'Evladım bugün bütün eski öğrencilerim Kuğulu Park yanında bana sürpriz buluşma düzenlemiş! Son durağımız Tunalı, heyecanlıyım!',
        choices: [
          { label: 'Ellerinizden öperim hocam, bütün şehrin duası sizinle!', reply: 'Çok duygulandım yavrum! Şu zarfı kabul et, eski bir öğretmenin teşekkürü olsun!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Kuğulu’da çaylar sıcak, güzel bir gün olsun hocam!', reply: 'Sağ olasın güzel evladım, seni hiç unutmayacağım!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'İndirip hemen yeni müşteriye geçeyim hocam.', reply: 'Tabii evladım, hayırlı işler.', satisfactionDelta: -4, mood: 'neutral' },
        ],
        rewardMoney: 280,
        rewardXp: 100,
        completionToast: 'HİKAYE FİNALİ TAMAMLANDI · Necmiye Öğretmen (+₺280 & +100 XP!)',
      },
    ],
  },
  {
    id: 'story_student',
    title: 'Mert: Final Haftası Koşturmacası',
    archetype: STUDENT_ARCH,
    chapters: [
      {
        chapter: 1,
        title: 'Bölüm 1/3 · Son Dakika Vize',
        pickupDistrict: 'bahcelievler',
        dropoffDistrict: 'sihhiye',
        missionKind: 'standard',
        openingPrompt: 'Abi uyuyakaldım! Sıhhiye kampüsünde 10 dakikaya final sınavı başlıyor — sakin ama seri gidelim, kurtar beni!',
        choices: [
          { label: 'Panik yok Mert, en temiz hattan yetiştiriyorum — sınavda başarılar!', reply: 'Adamsın abi! Sen olmasan bütünlemeye kalırdım!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Sabahladın değil mi, su iç de kafan açılsın!', reply: 'Haha aynen abi, üç kupa kahveyle geldim!', satisfactionDelta: 12, mood: 'happy' },
          { label: 'Zamanında kalksaydın kardeşim.', reply: 'Haklısın abi ama şimdi biraz gaza basalım lütfen!', satisfactionDelta: -8, mood: 'annoyed' },
        ],
        rewardMoney: 100,
        rewardXp: 40,
        completionToast: 'HİKAYE BÖLÜM 1/3 TAMAMLANDI · Mert (+₺100)',
      },
      {
        chapter: 2,
        title: 'Bölüm 2/3 · Proje Sunumu',
        pickupDistrict: 'kizilay',
        dropoffDistrict: 'tunali',
        missionKind: 'standard',
        openingPrompt: 'Abi geçen sınavdan 85 aldım sayende! Şimdi Kızılay’dan çıktı aldım, Tunalı’da ekip arkadaşlarıyla bitirme sunumuna gidiyoruz!',
        choices: [
          { label: 'Helal olsun Mert! Bu sunumu da havada kaparsın sen!', reply: 'Abi motivasyon koçum oldun resmen, çok sağ ol!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Dosyaları arkada unutma sakın inerken!', reply: 'Haha iyi hatırlattın, koltuğa yapıştım dosyayla!', satisfactionDelta: 12, mood: 'smug' },
          { label: 'Öğrenci işleri bitmez, hadi hızlı in.', reply: 'Tamam abi hemen toparlanıyorum.', satisfactionDelta: -6, mood: 'annoyed' },
        ],
        rewardMoney: 140,
        rewardXp: 60,
        completionToast: 'HİKAYE BÖLÜM 2/3 TAMAMLANDI · Mert (+₺140)',
      },
      {
        chapter: 3,
        title: 'Bölüm 3/3 · Mezuniyet & Aspava',
        pickupDistrict: 'tunali',
        dropoffDistrict: 'cankaya',
        missionKind: 'standard',
        openingPrompt: 'KAPTAN MEZUN OLDUM!! Jüri projeyi alkışladı! Şimdi Çankaya’da ailemle kutlama ve dev Aspava ziyafetine gidiyoruz!',
        choices: [
          { label: 'TEBRİKLER MÜHENDİS BEY! Başkent’e hayırlı olsun, yolun hep açık olsun!', reply: 'Çok sağ ol abi! İlk maaşı almadan bile sana helalinden dev bahşiş!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'İrmik helvasından benim yerime de bir kaşık ye!', reply: 'Kesin abi, senin şerefine söylüyorum!', satisfactionDelta: 15, mood: 'happy' },
          { label: 'Hayırlı olsun genç, artık iş arama zamanı haha.', reply: 'Haha eyvallah abi, o da hallolur!', satisfactionDelta: 6, mood: 'neutral' },
        ],
        rewardMoney: 260,
        rewardXp: 100,
        completionToast: 'HİKAYE FİNALİ TAMAMLANDI · Mert Mezun Oldu (+₺260 & +100 XP!)',
      },
    ],
  },
  {
    id: 'story_niyazi',
    title: 'Niyazi Abi’nin Özel Müşterileri',
    viaNiyaziStand: true,
    archetype: NIYAZI_VIP_ARCH,
    chapters: [
      {
        chapter: 1,
        title: 'Bölüm 1/3 · Adliye Duruşması',
        pickupDistrict: 'kizilay',
        dropoffDistrict: 'sihhiye',
        missionKind: 'standard',
        openingPrompt: 'Niyazi Abi telsizden seni övdü kaptan! Sıhhiye Adliye’ye yetişmem lazım — dosyalarımı düşürmeden sakin sür lütfen.',
        choices: [
          { label: 'Niyazi Abi’nin misafiri başımız üstüne Kemal Bey, tertemiz gidiyoruz!', reply: 'İşte 06 Başkent Durağı kalitesi! Çok memnun kaldım.', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Kestirmeden trafik ışığına takılmadan geçeriz!', reply: 'Harika, tam aradığım pratiklik!', satisfactionDelta: 12, mood: 'smug' },
          { label: 'Her yolcu aynı benim için, bakalım yetişecek miyiz.', reply: 'Eh, dikkatli ol da geç kalmayalım.', satisfactionDelta: -6, mood: 'annoyed' },
        ],
        rewardMoney: 130,
        rewardXp: 45,
        completionToast: 'NİYAZİ ABİ HİKAYESİ 1/3 · Avukat Kemal Bey (+₺130)',
      },
      {
        chapter: 2,
        title: 'Bölüm 2/3 · Özel Otel Toplantısı',
        pickupDistrict: 'tunali',
        dropoffDistrict: 'cankaya',
        missionKind: 'hotel',
        openingPrompt: 'Kaptan geçen duruşmayı kazandım! Niyazi Abi’ye özellikle seni sordum — Çankaya’daki otele önemli bir anlaşma yemeğine gidiyorum.',
        choices: [
          { label: 'Tebrikler Kemal Bey! Otel kapısına kadar en yumuşak sürüşle bırakıyorum.', reply: 'Harikasın kaptan! Niyazi Abi seninle gurur duymakta haklı!', satisfactionDelta: 16, mood: 'happy' },
          { label: 'Akşam durakta Niyazi Abi’yle çay içip kutlarız artık!', reply: 'Çaylar ve baklava benden olsun o zaman!', satisfactionDelta: 14, mood: 'happy' },
          { label: 'Trafik olursa garanti veremem.', reply: 'Sen elinden geleni yap kaptan.', satisfactionDelta: -4, mood: 'neutral' },
        ],
        rewardMoney: 170,
        rewardXp: 65,
        completionToast: 'NİYAZİ ABİ HİKAYESİ 2/3 · Çankaya Otel (+₺170)',
      },
      {
        chapter: 3,
        title: 'Bölüm 3/3 · Esenboğa Şeref Konuğu',
        pickupDistrict: 'esenboga',
        dropoffDistrict: 'kizilay',
        missionKind: 'airport',
        openingPrompt: 'Esenboğa’dan yeni indim kaptan! Niyazi Abi "kendi arabam gibi güvenirim" deyip seni yolladı. Kızılay 06 Durağına dönelim, büyük ödül seni bekliyor!',
        choices: [
          { label: 'Hoş geldiniz Kemal Bey! 06 Başkent Durağı’nın en güvenli yolculuğu başlıyor!', reply: 'Muhteşem hizmet! Niyazi Abi’nin durağı Ankara’nın zirvesi — işte büyük final ikramiyen!', satisfactionDelta: 18, mood: 'happy' },
          { label: 'Semaver demlendi bile, durağa varınca sıcacık çay hazır!', reply: 'Haha tam özlediğim Ankara sıcaklığı!', satisfactionDelta: 15, mood: 'smug' },
          { label: 'Yol uzun, sessiz gidelim.', reply: 'Olur kaptan, dinleneyim biraz.', satisfactionDelta: 2, mood: 'neutral' },
        ],
        rewardMoney: 340,
        rewardXp: 140,
        completionToast: 'NİYAZİ ABİ HİKAYE FİNALİ TAMAMLANDI! (+₺340 & +140 XP!)',
      },
    ],
  },
];

export function getNextPendingStoryChapter(
  storyProgress: Record<string, number> | undefined,
  preferNiyazi = false
): { story: PassengerStorylineDef; chapter: StoryChapterDef } | null {
  const prog = storyProgress ?? {};
  const ordered = preferNiyazi
    ? [...PASSENGER_STORYLINES].sort((a, b) => (b.viaNiyaziStand ? 1 : 0) - (a.viaNiyaziStand ? 1 : 0))
    : PASSENGER_STORYLINES;
  const available: Array<{ story: PassengerStorylineDef; chapter: StoryChapterDef }> = [];
  for (const story of ordered) {
    const done = prog[story.id] ?? 0;
    if (done < story.chapters.length) {
      available.push({ story, chapter: story.chapters[done] });
    }
  }
  if (available.length === 0) return null;
  if (preferNiyazi && available[0].story.viaNiyaziStand) return available[0];
  return available[Math.floor(Math.random() * available.length)];
}

export function getStoryChapterById(
  storyId: string | undefined,
  chapterNum: number | undefined
): { story: PassengerStorylineDef; chapter: StoryChapterDef } | null {
  if (!storyId || !chapterNum) return null;
  const story = PASSENGER_STORYLINES.find((s) => s.id === storyId);
  if (!story) return null;
  const chapter = story.chapters.find((c) => c.chapter === chapterNum);
  if (!chapter) return null;
  return { story, chapter };
}

export function toStoryDialogueChoices(chapter: StoryChapterDef, storyId: string): DialogueChoice[] {
  return chapter.choices.map((c, idx) => ({
    id: `${storyId}_c${chapter.chapter}_${idx}`,
    label: c.label,
    tone: c.satisfactionDelta >= 14 ? 'friendly' : c.satisfactionDelta < 0 ? 'grumpy' : 'ankara',
    reply: c.reply,
    moodAfter: c.mood,
    satisfactionDelta: c.satisfactionDelta,
  }));
}
