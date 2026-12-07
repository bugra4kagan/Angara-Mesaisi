# Angara Mesaisi

**Angara Mesaisi**, tamamen **çevrimdışı (offline) tek oyunculu** çalışan, 9:16 dikey mobil odaklı, **2.5D çizgi roman / karikatür** tarzında geliştirilmiş bir Ankara Taksi ve TAG sürüş oyunudur.

## Temel Özellikler

- **%100 Çevrimdışı & Tek Oyunculu Mimari:** Sunucu, hesap girişi, Firebase, çok oyunculu veya harici API gerektirmez. Tüm dokular, karikatür portreler, ses efektleri, trafik/yaya/yolcu yapay zekâsı, A* GPS navigasyonu ve Türkçe diyalog motoru yerel olarak paketlenmiştir.
- **Yüksek Detaylı 2.5D Çizgi Roman Görsel Stil:**
  - Kalın siyah mürekkep konturlu, pürüzsüz gölgelendirmeli Ankara apartmanları, çatılar, dükkan tabelaları (`ASPAVA`, `BÜFE`, `FIRIN`, `ECZANE`, `SİMİT`, `ÇAY EVİ`), parklar, kafeler, trafik ışıkları ve animasyonlu yolcular.
  - 34 özgün Ankara karakteri, sürücü ve 4 rakip taksici için 5 farklı duygu ifadesine (`neutral`, `happy`, `annoyed`, `shocked`, `smug`) sahip **yüksek çözünürlüklü çizgi roman karikatür portreler**.
  - Gece–şafak–gündüz–akşam döngüsü ve dinamik **Ankara hava durumları** (Açık, Ankara Ayazı, Yağmurlu).
- **Dinamik Çevrimdışı Türkçe GPS Navigasyon:**
  - Gerçek OpenStreetMap Ankara yol ağı üzerinde A* algoritmasıyla çalışan çevrimdışı yönlendirme.
  - **Taksi Modu:** Yolcu alındığında hedefe mavi 3D yol şeridi, beyaz yön okları, kırmızı hedef işareti, kalan mesafe ve tahmini varış süresi (`~dk`) hesaplanır.
  - **TAG Modu:** Çağrı kabul edildiğinde önce **yeşil alım noktasına** mavi rota çizilir; yolcu alındığında navigasyon otomatik olarak **kırmızı nihai hedefe** geçer.
  - Yanlış dönüşte otomatik rota yeniden hesaplama (`Rota yeniden hesaplandı!`) ve Türkçe adım adım talimatlar (`"120 metre sonra sağa dön."`, `"Atatürk Bulvarı boyunca devam et."`, `"Hedefinize ulaştınız."`).
- **Gerçek OpenStreetMap Tabanlı Çevrimdışı Ankara Haritası (21 Semt & 20 Simge Yapı):**
  - Gerçek OpenStreetMap verilerinden geliştirme aşamasında işlenip yerel olarak paketlenmiş **7.332 düğümlü, 10.244 bağlantılı gerçek Ankara yol ağı** (Atatürk Bulvarı, Eskişehir Yolu, Konya Yolu, İstanbul Yolu, Tunalı Hilmi Cd., Tunus Cd., Bahçelievler 7. Cd. dâhil 1.660 cadde adı), gerçek parklar/göletler, bina taban alanları ve Ankara yokuş topografisi.
  - **21 Semt:** Kızılay, Güvenpark, Sıhhiye, Ulus, Ankara Garı, Anıtkabir, Kocatepe, Bahçelievler, Tunalı Hilmi, Çankaya, Atakule, Dikmen, AŞTİ, Keçiören, Etlik, Mamak, Batıkent, Ümitköy, Çayyolu, Eryaman ve Esenboğa.
  - **20 Özgün 2.5D Simge Yapı & Keşif Sistemi:** Anıtkabir, Atakule, Kocatepe Camii, Ankara Kalesi, Güvenpark, Güven Anıtı, Ulus Zafer Anıtı, Hitit Güneş Kursu Anıtı, Ankara Garı & YHT, AŞTİ, Gençlik Parkı (dönme dolaplı), Kuğulu Park, Seğmenler Parkı, TBMM, Esenboğa Havalimanı, Hamamönü, ODTÜ, Armada, Ankamall ve ANKARA Yazısı.
  - **Etkileşimli Tam Şehir Haritası & Çevrimdışı A* Navigasyon:** Mini haritaya dokunarak veya `M` tuşuyla açılan yakınlaştırılabilir/kaydırılabilir Ankara haritası, çevrimdışı A* en kısa rota hesaplama, 3D yol rehberi ve parça (chunk) + LOD akışı.
  - **Harita Verisi Atfı:** Harita verileri `© OpenStreetMap contributors` ([ODbL](https://www.openstreetmap.org/copyright)) lisansıyla önceden işlenerek yerel paketlenmiştir; oyun esnasında internet bağlantısı gerektirmez.
- **Çift Meslek & Dengeli Ekonomi:**
  - **Taksici Ol:** Sarı Ankara taksisi, kaldırımdan sürekli yolcu talebi, durak telsizi ve taksimetre; ancak plaka kirası, durak aidatı, yakıt ve araç bakımı giderleri bulunur.
  - **TAG'cı Ol:** Sivil araç, aynı anda 3–5 NPC yolcu talebini **alım mesafesi, yolculuk mesafesi, yolcu puanı ve tahmini ücrete** göre karşılaştırıp özgürce seçme imkânı; plaka kirası ve durak aidatı yoktur ancak talep değişkendir ve rakip taksilerle mizahi karşılaşmalar yaşanır.
- **Hafızalı Çevrimdışı Türkçe Diyalog Motoru:** Karakterler önceki yolculuklarını ve sohbet konularını hatırlar. Seçenekli konuşma, serbest yazı/mikrofon girişi, cihaz TTS seslendirmesi ve düzenlenebilir **Öğrettiklerim** cevapları desteklenir.
- **Mizahi Rakip Taksi Karşılaşmaları:** Gerilim göstergesi, tatlı dille ikna etme / bahane üretme / yeşil Güvenli Bölgeye uzaklaşma seçenekleri ve şiddet içermeyen çizgi roman sonuç ekranları.
- **Otomatik Yerel Kayıt:** Kasa, gelir-gider defteri, meslek tercihi, araçlar, itibar, keşfedilen semtler, sohbet hafızası ve kamera/ses ayarları `localStorage` üzerinde otomatik saklanır (eski kayıtlardan otomatik göç desteklenir).

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173/
npm run build    # TypeScript kontrolü ve dist/ üretim derlemesi
```

## Kontroller

- **Mobil / Dokunmatik:** Ekranda sürükleyerek sürüş; sağ altta **NİTRO**, sol altta **KONUŞ**, sağ üstte **Durak Telsizi / TAG Telefonu** ve **Korna / Yolcu**.
- **Masaüstü Klavye:** `WASD` veya Ok tuşları (sürüş), `Space / Shift` (Nitro), `E` (Yolcu al), `C` (Yolcuyla sohbet), `H` (Korna), `T` (Durak / TAG Telefonu), `M` (Tam Ankara Haritası), `Esc` (Menü).

## Harita Verisini Yeniden İşleme (Geliştirme)

```bash
node scripts/fetch-ankara-osm.mjs   # OpenStreetMap Overpass verisini çekip src/data/ankaraOsmMap.json üretir
```

## Android (Capacitor) Hazırlığı

Proje `capacitor.config.ts` (`appName: 'Angara Mesaisi'`, `webDir: 'dist'`) ile yerel çevrimdışı Android paketlemesi için hazırdır:

```bash
npm run build
npx cap add android
npx cap sync android
```
