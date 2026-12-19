# İmzalı IPA rehberi

Bu rehber Apple geliştirici **hesap sahibi** içindir. Apple, hesap sahibinin yaşadığı yerde reşit olmasını ister. Reşit değilsen hesabı ebeveynin veya yasal temsilcin kendi adına açmalı ve 1–3. adımları kendisi yapmalı.

Parolaları, `.p12` ve `.key` dosyalarını kimseye gönderme; sohbete, e-postaya veya projeye koyma.

## 1. Apple hesabı

1. [developer.apple.com/programs](https://developer.apple.com/programs/) adresinden Apple Developer Program üyeliği al. Ücretlidir ve her yıl yenilenir.
2. **Certificates, Identifiers & Profiles → Identifiers** bölümünde yeni bir App ID aç:
   - Tür: App, "Explicit"
   - Bundle ID: `com.bugrakagan.angaramesaisi`
   - Ek yetenek seçme; oyun şu an hiçbirini kullanmıyor.

## 2. Sertifika ve profil

Windows'ta Git Bash'i **proje klasörünün dışında**, yalnızca sana ait bir klasörde aç.

1. Özel anahtarı ve sertifika isteğini oluştur (sorulara ad ve e-posta yaz, "challenge password" boş kalabilir):

   ```bash
   openssl req -new -newkey rsa:2048 -noenc -keyout dagitim.key -out dagitim.csr
   ```

2. Apple sitesinde **Certificates → + → Apple Distribution** seç, `dagitim.csr` dosyasını yükle, verilen `.cer` dosyasını aynı klasöre `distribution.cer` adıyla indir.
3. İkisini parolalı tek dosyada birleştir (güçlü bir parola belirle):

   ```bash
   openssl x509 -inform DER -in distribution.cer -out distribution.pem
   openssl pkcs12 -export -legacy -inkey dagitim.key -in distribution.pem -out dagitim.p12
   ```

4. Apple sitesinde **Profiles → + → App Store Connect** seç, yukarıdaki App ID'yi ve sertifikayı bağla, `.mobileprovision` dosyasını `profil.mobileprovision` adıyla indir.

`dagitim.p12` ve parolasını güvenli bir yerde yedekle.

## 3. GitHub'a gizli değer olarak ekleme

Depoda **Settings → Environments → New environment** ile `ios-release` adında bir ortam aç.

- **Deployment branches:** yalnızca `main`.
- **Required reviewers:** hesap sahibinin GitHub hesabı. Böylece her imzalama onun onayını bekler.

Aynı sayfadaki **Environment secrets** bölümüne üç değer ekle:

| Ad | Değer |
|---|---|
| `IOS_DIST_P12_BASE64` | `dagitim.p12` dosyasının base64 hâli |
| `IOS_DIST_P12_PASSWORD` | `.p12` parolası |
| `IOS_PROFILE_BASE64` | `profil.mobileprovision` dosyasının base64 hâli |

Base64 hâlini panoya kopyalayan Git Bash komutları:

```bash
base64 -w0 dagitim.p12 | clip
base64 -w0 profil.mobileprovision | clip
```

## 4. IPA'yı üretme

**Actions → Build Signed Angara Mesaisi IPA → Run workflow** (dal: `main`).

İş akışı testleri çalıştırır, uygulamayı imzalar, paketi kontrol eder ve `AngaraMesaisi-signed-ipa` dosyasını bir gün saklar. "Apple'a yükle" kutusu işaretlenmedikçe **Apple'a hiçbir şey göndermez.**

Depo herkese açık olduğu için, bu bir gün boyunca GitHub'a giriş yapmış herkes IPA'yı indirebilir. İçinde özel anahtar veya parola yoktur, ama hesap sahibinin adı ve Team ID'si görünür. İndirdikten sonra sayfadan silebilirsin.

App Store imzalı IPA doğrudan telefona kurulamaz; cihaza TestFlight üzerinden gelir.

## 5. TestFlight

1. Hesap sahibi App Store Connect'te aynı Bundle ID ile uygulama kaydını açar.
2. App Store Connect'te **Users and Access → Integrations → App Store Connect API → Team Keys** bölümünde **Developer** yetkili bir anahtar oluşturur. `.p8` dosyası yalnızca bir kez indirilebilir; yedeklenmelidir.
3. `ios-release` ortamına üç gizli değer daha ekler: `ASC_KEY_ID` (Key ID), `ASC_ISSUER_ID` (Issuer ID), `ASC_KEY_P8` (`.p8` dosyasının bütün metni, BEGIN ve END satırları dahil).
4. İş akışını **Apple'a yükle** kutusunu işaretleyerek çalıştırır. Derleme TestFlight'a gider, incelemeye gönderilmez.
5. Oyun, kayıtlar dahil, gerçek iPhone ve iPad'de denenir.

Her yeni yüklemede derleme numarası (`20001`) artırılmalıdır.

## Sık görülen hatalar

| Mesaj | Çözüm |
|---|---|
| Missing secrets | Değerler `ios-release` ortamında yok veya adları yanlış |
| The .p12 could not be opened | Parola yanlış, base64 eksik ya da `-legacy` unutulmuş |
| No valid Apple Distribution certificate | Yanlış sertifika türü, süresi dolmuş sertifika ya da eksik özel anahtar |
| Not an App Store profile | Profil App Store Connect türünde yeniden oluşturulmalı |
