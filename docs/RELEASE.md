# Yayım təlimatı

## 1. Telefonda sına (Android)
1. GitHub → **Actions** → son uğurlu **CI** → **Artifacts** → `pitchy-bird-debug-apk`.
2. ZIP-i aç, `app-debug.apk` faylını telefona köçür və quraşdır (naməlum mənbələrə icazə istəyəcək).
3. Həqiqi skripka ilə yoxla: açıq simlər (G3, D4, A4, E5), sakit və səs-küylü otaq, notanı dinləmə, internetsiz işləmə.

Debug APK yalnız sınaq üçündür, Google Play onu qəbul etmir.

## 2. Veb versiya
Sayt statikdir: istənilən HTTPS hostinqinə `npm run www` ilə yaranan `www/` qovluğunu yüklə. Mikrofon yalnız HTTPS-də işləyir.
GitHub Pages üçün: Settings → Pages → branch seç. Bu, oyunu hamıya açıq edir.

## 3. Google Play
1. Play Console hesabı aç (birdəfəlik ödəniş, şəxsiyyət təsdiqi).
2. `capacitor.config.json` içində `appId`-ni qəti seç. İlk yükləmədən sonra **dəyişmək olmur**.
3. İmza açarı yarat və təhlükəsiz yerdə saxla. **Heç vaxt repoya əlavə etmə**:
   `keytool -genkey -v -keystore pitchybird.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
4. `npm ci && npm run android`, sonra Android Studio-da `android/` qovluğunu aç → **Generate Signed App Bundle** → `.aab`.
5. Play Console-da: `.aab`, ikon (`icons/icon-512.png`), ekran şəkilləri, məxfilik siyasətinin linki (`docs/PRIVACY.md` əsasında).
6. **Data safety:** məlumat toplanmır, paylaşılmır.
7. **Target audience:** uşaqlar seçilirsə, Google-un Families qaydaları tətbiq olunur.
8. Yeni şəxsi hesablarda production-dan əvvəl qapalı test tələbi ola bilər. Aktual şərtləri Play Console-da yoxla.

## 4. App Store
Mac, Xcode və Apple Developer hesabı lazımdır: `npm i -D @capacitor/ios`, `npx cap add ios`, `Info.plist`-ə `NSMicrophoneUsageDescription`. Hələ qurulmayıb və sınanmayıb.

## Mağaza mətni
**Qısa (AZ):** Skripka çal, quşu uçur! Uşaqlar üçün əyləncəli nota məşqi.

**Tam (AZ):** Pitchy Bird skripkaya yeni başlayan uşaqlar üçün oyundur. Notanı çal və ya oxu, quş həmin hündürlüyə uçsun. Açıq simlərdən qammalara və mahnılara qədər dərslər, ulduzlar, gündəlik hədəf və nailiyyətlər. Məşq rejimində uduzmaq yoxdur. İnternetsiz işləyir, reklam yoxdur, səs cihazdan çıxmır.

**Short (EN):** Play your violin, fly the bird! Fun pitch practice for kids.

## Hər yeni versiyada
`package.json` içində `version`, `sw.js` içində `VERSION` artır. Əks halda istifadəçilər köhnə versiyanı görəcək.
