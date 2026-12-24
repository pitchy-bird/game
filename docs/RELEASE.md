# Yayım təlimatı

## 1. Telefonda sına (Android)
1. GitHub → **Actions** → son uğurlu **CI** → **Artifacts** → `pitchy-bird-debug-apk`.
2. ZIP-i aç, `app-debug.apk` faylını telefona köçür və quraşdır (naməlum mənbələrə icazə istəyəcək).
3. Həqiqi skripka ilə yoxla:
   - Kökləmə: dörd açıq sim (Sol, Re, Lya, Mi). Nəticəni başqa tünerlə müqayisə et.
   - Oyun: sakit və səs-küylü otaq, notanı əvvəlcə dinləmə açıq və bağlı.
   - Məşq rejimi (Qısa, Uzun, Davamlı), Uzun nota, internetsiz işləmə, geri düyməsi.
   - Problem olsa: Parametrlər → **Sınaq hesabatı** → Kopyala, mətni proqramı düzəldənə göndər.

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
AZ və EN mətnlər, formaların hazır cavabları: [STORE.md](STORE.md).

## Hər yeni versiyada
- `npm run bump 1.2.3` versiyanı hər yerdə artırır (`package.json`, `sw.js`, `js/app.js`; test eyni olduqlarını yoxlayır). Əks halda istifadəçilər köhnə versiyanı görəcək.
- Görünüş dəyişibsə: `node scripts/store-assets.mjs`.
