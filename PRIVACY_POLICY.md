# Angara Mesaisi — Gizlilik Politikası / Privacy Policy

**Son Güncelleme / Last Updated:** 2026-12-15  
**Uygulama Kimliği / Bundle & Package ID:** `com.bugrakagan.angaramesaisi`

---

## 1. Genel Bakış (Türkçe)

**Angara Mesaisi**, tamamen çevrimdışı oynanabilen tek oyunculu bir Ankara Taksi ve TAG sürüş oyunudur.

- **Misafir Modu (Varsayılan):** Hesap oluşturmak veya giriş yapmak zorunlu değildir. Misafir modunda hiçbir kişisel veriniz sunuculara gönderilmez; tüm kariyer ilerlemeniz yalnızca cihazınızda yerel olarak saklanır.
- **İsteğe Bağlı Hesap Bağlama ve Bulut Yedekleme:** Dilerseniz Google, Apple ile Giriş (Sign in with Apple) veya Google Play Oyunlar (Android) üzerinden hesabınızı bağlayarak Taksi ve TAG ilerlemenizi cihazlar arasında (Android ↔ iOS) yedekleyebilirsiniz.
- **Toplanan Minimum Veriler (Yalnızca Bulut Yedekleme Aktifse):**
  - Firebase Authentication benzersiz kullanıcı kimliği (`uid`) ve seçtiğiniz sağlayıcı bilgisi (Google / Apple / Play Oyunlar).
  - İsteğe bağlı oyun içi profil adı ve Taksi/TAG kariyer kayıt verileri (kasa, XP, puanlar, araçlar, özelleştirmeler, hikâye ilerlemesi, müşteri hafızası ve ayarlar).
- **Reklam, Satış ve Takip Yoktur:** Üçüncü taraf reklam takipçisi, veri satışı veya çapraz uygulama izleme (`NSPrivacyTracking = false`) yapılmaz.
- **Hesap ve Veri Silme:** Oyun içindeki **Profil / Ayarlar → Hesap & Bulut Yedek → Hesabı Sil** adımından Firebase hesabınızı, tüm Cloud Firestore kayıtlarınızı ve bağlı yedeklerinizi doğrudan ve kalıcı olarak silebilirsiniz. Apple ile Giriş bağlıysa Apple belirteç iptali (token revocation) akışı desteklenir.

---

## 2. Store Data Disclosures (English — Apple App Store & Google Play)

### Apple App Store Privacy Nutrition Label
- **Data Used to Track You:** None (`NSPrivacyTracking = false`).
- **Data Linked to You (Optional — only if player links Cloud Save):**
  - **Identifiers → User ID** (`Firebase UID`) — Purpose: *App Functionality* (cross-device cloud save synchronization & account recovery).
  - **Gameplay Save Content** (in-game Taxi/TAG career state) — Purpose: *App Functionality*.
- **Guest Mode:** Zero data collected off-device.
- **Account Deletion & Apple Token Revocation:** Supported directly in-app (`Hesap & Bulut Yedek → Hesabı Sil`), complying with App Store Guideline 5.1.1(v).

### Google Play Data Safety
- **Data Collected (Optional — Cloud Save only):** User IDs (Firebase Auth UID) and App Interactions / Game Save State.
- **Encrypted in Transit:** Yes (HTTPS / TLS via Firebase Auth & Cloud Firestore).
- **Data Deletion:** In-app permanent deletion removes Firestore user documents (`users/{uid}/saves/profile`, `backups/*`) and deletes the Firebase Authentication account.
- **Data Shared with Third Parties:** None (no ads, no third-party data brokers).
