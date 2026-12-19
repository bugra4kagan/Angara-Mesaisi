# Angara Mesaisi — Gizlilik Politikası / Privacy Policy

**Son Güncelleme / Last Updated:** 2026-12-19  
**Uygulama Kimliği / Bundle & Package ID:** `com.bugrakagan.angaramesaisi`


**Oyuncular için geçerli metin / Player-facing policy:** https://bugra4kagan.github.io/Angara-Mesaisi/privacy.html (`public/privacy.html`). Bu dosya ileride açılabilecek bulut, reklam ve ödeme altyapısını da anlatır. / This file also covers cloud, ad and payment features that are not active in release builds.

---

## 1. Genel Bakış (Türkçe)

**Angara Mesaisi**, tamamen çevrimdışı oynanabilen tek oyunculu bir Ankara Taksi ve TAG sürüş oyunudur.

- **Misafir Modu (Varsayılan):** Hesap oluşturmak veya giriş yapmak zorunlu değildir. Misafir modunda hiçbir kişisel veriniz sunuculara gönderilmez; tüm kariyer ilerlemeniz yalnızca cihazınızda yerel olarak saklanır.
- **Sesle Yazma (İsteğe Bağlı):** Mikrofon düğmesi yalnızca dokunulduğunda çalışır. Ses, cihazın veya tarayıcının konuşma tanıma hizmeti (ör. Apple, Google) tarafından işlenebilir; oyun ses kaydı saklamaz.
- **İsteğe Bağlı Hesap Bağlama ve Bulut Yedekleme:** Dilerseniz Google, Apple ile Giriş (Sign in with Apple) veya Google Play Oyunlar (Android) üzerinden hesabınızı bağlayarak Taksi ve TAG ilerlemenizi cihazlar arasında (Android ↔ iOS) yedekleyebilirsiniz.
- **Toplanan Minimum Veriler (Yalnızca Bulut Yedekleme Aktifse):**
  - Firebase Authentication benzersiz kullanıcı kimliği (`uid`) ve seçtiğiniz sağlayıcı bilgisi (Google / Apple / Play Oyunlar).
  - İsteğe bağlı oyun içi profil adı ve Taksi/TAG kariyer kayıt verileri (kasa, XP, puanlar, araçlar, özelleştirmeler, hikâye ilerlemesi, müşteri hafızası ve ayarlar).
- **İsteğe Bağlı Ödüllü Reklamlar & Kozmetik Mağaza (Varsayılan Olarak Kapalı):**
  - Üretim reklamları ve gerçek ödemeler varsayılan olarak kapalıdır (yalnızca test/sandbox altyapısı).
  - Banner veya zorunlu geçiş reklamı asla gösterilmez; sürüş veya yolcu sohbeti sırasında reklam gösterilmez.
  - Reklam SDK'sı yalnızca kullanıcının açık gizlilik ve yaş grubu onayından sonra başlatılır. 18 yaş altı kullanıcılar için kişiselleştirilmiş reklam asla etkinleştirilmez (`npa = true`, yaşa uygun içerik derecelendirmesi).
  - Uygulama içi kozmetik paketleri yalnızca görsel özelleştirme içerir; abonelik, şans kutusu veya kazanma avantajı (pay-to-win) içermez. Satın alımları geri yükleme desteklenir.
- **Hesap ve Veri Silme:** Oyun içindeki **Profil / Ayarlar → Hesap & Bulut Yedek → Hesabı Sil** adımından Firebase hesabınızı, tüm Cloud Firestore kayıtlarınızı ve bağlı yedeklerinizi doğrudan ve kalıcı olarak silebilirsiniz. Apple ile Giriş bağlıysa Apple belirteç iptali (token revocation) akışı desteklenir.

---

## 2. Store Data Disclosures (English — Apple App Store & Google Play)

### Apple App Store Privacy Nutrition Label
- **Data Used to Track You:** None while production monetization is disabled (`NSPrivacyTracking = false`). If production ads are enabled in a future release, ATT permission (`NSUserTrackingUsageDescription`) and UMP consent must be obtained first; minors never receive personalized ads.
- **Data Linked to You (Optional — only if player links Cloud Save or purchases cosmetic packs):**
  - **Identifiers → User ID** (`Firebase UID`) — Purpose: *App Functionality* (cross-device cloud save synchronization & account recovery).
  - **Purchases** (Cosmetic-only non-consumable purchase history via StoreKit 2, when production billing is activated) — Purpose: *App Functionality* (entitlement restoration).
  - **Gameplay Save Content** (in-game Taxi/TAG career state) — Purpose: *App Functionality*.
- **Guest Mode:** Zero data collected off-device.
- **Account Deletion & Apple Token Revocation:** Supported directly in-app (`Hesap & Bulut Yedek → Hesabı Sil`), complying with App Store Guideline 5.1.1(v).

### Google Play Data Safety
- **Data Collected (Optional — Cloud Save / Future Opt-In Monetization):** User IDs (Firebase Auth UID), App Interactions / Game Save State, and non-consumable purchase verification tokens (when production billing is enabled).
- **Advertising Policy:** Rewarded opt-in ads only (zero banners, zero forced interstitials); SDK never initialized prior to consent; strictly non-personalized for minors (`tagForChildDirectedTreatment` / `tagForUnderAgeOfConsent`).
- **Encrypted in Transit:** Yes (HTTPS / TLS via Firebase Auth, Cloud Firestore, and store receipt validation endpoints).
- **Data Deletion:** In-app permanent deletion removes Firestore user documents (`users/{uid}/saves/profile`, `backups/*`) and deletes the Firebase Authentication account.
- **Data Shared with Third Parties:** None while production ads are disabled.
