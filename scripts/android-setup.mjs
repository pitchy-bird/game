// Applies our settings to the freshly generated android/ project.
import { readFile, writeFile, cp, rm, readdir } from 'node:fs/promises';

async function edit(path, from, to) {
  const text = await readFile(path, 'utf8');
  const found = typeof from === 'string' ? text.includes(from) : from.test(text);
  if (!found) throw new Error(`${path}: ${from} not found`);
  await writeFile(path, text.replace(from, to));
}

const res = 'android/app/src/main/res';
await edit('android/app/src/main/AndroidManifest.xml', '</manifest>',
  '    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <uses-feature android:name="android.hardware.microphone" android:required="true" />\n</manifest>');
// "Nothing leaves the device" must also hold for Android's cloud backup.
await edit('android/app/src/main/AndroidManifest.xml', 'android:allowBackup="true"', 'android:allowBackup="false"');
await cp('resources/android', res, { recursive: true });
await cp('resources/android-java/MainActivity.java', 'android/app/src/main/java/io/github/pitchybird/game/MainActivity.java');
// Our own splash screen: the bird on blue instead of the Capacitor logo.
for (const dir of await readdir(res)) if (dir.startsWith('drawable')) await rm(`${res}/${dir}/splash.png`, { force: true });
await edit(`${res}/values/styles.xml`, '<item name="android:background">@drawable/splash</item>',
  '<item name="windowSplashScreenBackground">#1d55c9</item>\n        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>');
// The area behind the status bar (older WebViews do not draw there): blue, so its white icons stay readable.
await edit(`${res}/values/styles.xml`, /(<style name="AppTheme.NoActionBar"[^>]*>)/, '$1\n        <item name="android:windowBackground">@color/bars</item>');
await writeFile(`${res}/values/bars.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="bars">#1d55c9</color></resources>\n');
await edit(`${res}/values/ic_launcher_background.xml`, /#[0-9A-Fa-f]{6}/, '#1d55c9');
await edit('android/app/build.gradle', /versionCode \d+/, `versionCode ${Number(process.env.VERSION_CODE) || 2}`);
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
await edit('android/app/build.gradle', /versionName "[^"]*"/, `versionName "${version}"`);
