# Yayım təlimatı

## 1. Telefonda sına (Android)
1. GitHub → **Actions** → son uğurlu **CI** → **Artifacts** → `pitchy-bird-debug-apk`.
2. ZIP-i aç, `app-debug.apk` faylını telefona köçür və quraşdır (naməlum mənbələrə icazə istəyəcək).
3. Həqiqi skripka ilə yoxla:
   - Kökləmə: dörd açıq sim (Sol, Re, Lya, Mi). Nəticəni başqa tünerlə müqayisə et.
   - Oyun: sakit və səs-küylü otaq, notanı əvvəlcə dinləmə açıq və bağlı.
   - Məşq rejimi, Uzun nota, internetsiz işləmə, geri düyməsi.

Debug APK yalnız sınaq üçündür, Google Play onu qəbul etmir.

## 2. Google Play
1. Play Console hesabı aç (birdəfəlik ödəniş, şəxsiyyət təsdiqi).
2. `capacitor.config.json` içində `appId`-ni qəti seç. İlk yükləmədən sonra **dəyişmək olmur**. Dəyişsən, `resources/android-java/MainActivity.java`, `scripts/android-setup.mjs` və `tests/android.mjs` içində də dəyiş.
3. İmza açarı yarat və təhlükəsiz yerdə saxla. **Heç vaxt repoya əlavə etmə**, itirmə:
   `keytool -genkey -v -keystore pitchybird.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
4. CI artefaktlarından `pitchy-bird-release-unsigned` yüklə və imzala (Java kifayətdir, Android Studio lazım deyil):
   `jarsigner -keystore pitchybird.jks app-release.aab upload`
5. Play Console-a yüklə: imzalı `.aab`, ikon `icons/icon-512.png`, banner `store/feature.png`, ekran şəkilləri `store/az` və `store/en`.
6. **Məxfilik siyasəti linki** lazımdır: `privacy.html` səhifəsini hər hansı HTTPS ünvanında yerləşdir və əlaqə ünvanını əlavə et.
7. **Data safety:** məlumat toplanmır, paylaşılmır. Mikrofon yalnız cihazda işlənir.
8. **Target audience:** uşaqlar seçilirsə, Google-un Families qaydaları tətbiq olunur.
9. Yeni şəxsi hesablarda production-dan əvvəl qapalı test tələbi ola bilər. Aktual şərtləri Play Console-da yoxla.

## 3. Veb versiya
Sayt statikdir: `npm run www` ilə yaranan `www/` qovluğunu istənilən HTTPS hostinqinə yüklə (mikrofon yalnız HTTPS-də işləyir). GitHub Pages: Settings → Pages. Bu, oyunu hamıya açıq edir.

## 4. App Store
Mac, Xcode və Apple Developer hesabı lazımdır: `npm i -D @capacitor/ios`, `npx cap add ios`, `Info.plist`-ə `NSMicrophoneUsageDescription`. Hələ qurulmayıb və sınanmayıb.

## Mağaza mətni
**Qısa (AZ, 80 işarəyə qədər):** Skripka çal, quşu uçur! Uşaqlar üçün əyləncəli nota məşqi.

**Tam (AZ):**
Pitchy Bird skripkaya yeni başlayan uşaqlar üçün oyundur. Notanı çal və ya oxu, quş həmin hündürlüyə uçsun!

• 16 dərs: açıq simlər, ilk barmaqlar, qammalar, tanış mahnılar və sonsuz uçuş
• Hər notanın qrifdəki yeri, not yazısı, simi və barmağı göstərilir
• Öz mahnını yaz və onunla uç
• Məşq rejimi: boru uşağı gözləyir, uduzmaq yoxdur
• Skripka kökləyicisi, metronom, uzun nota məşqi, qulaq və not oxuma oyunları
• Ulduzlar, medallar, gündəlik hədəf, nailiyyətlər və quş üçün geyimlər
• Bir cihazda bir neçə uşaq: hərənin öz nəticələri olur
• Valideyn üçün həftəlik hesabat
• Azərbaycan və ingilis dillərində, Do Re Mi və ya C D E

İnternetsiz işləyir. Reklam, ödəniş və hesab yoxdur. Səs cihazdan çıxmır.

**Short (EN):** Play your violin, fly the bird! Fun pitch practice for kids.

**Full (EN):**
Pitchy Bird is a game for young violin beginners. Play or sing the note and the bird flies to it!

• 16 lessons: open strings, first fingers, scales, familiar songs and endless flight
• See every note on the fingerboard and the staff, with its string and finger
• Write your own song and fly through it
• Practice mode: the gate waits for the child, nobody loses
• Violin tuner, metronome, long-note exercise, ear and note-reading quizzes
• Stars, medals, daily goal, awards and outfits for the bird
• Several children on one device, each with their own progress
• Weekly report for parents
• English and Azerbaijani, Do Re Mi or C D E

Works offline. No ads, purchases or accounts. Audio never leaves the device.

## Hər yeni versiyada
- `package.json` içində `version`, `sw.js` içində `VERSION` artır (test ikisinin eyni olduğunu yoxlayır). Əks halda istifadəçilər köhnə versiyanı görəcək.
- Görünüş dəyişibsə: `node scripts/store-assets.mjs`.
