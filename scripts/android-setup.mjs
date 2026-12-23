// Applies our settings to the freshly generated android/ project.
import { readFile, writeFile, cp } from 'node:fs/promises';

async function edit(path, from, to) {
  const text = await readFile(path, 'utf8');
  const found = typeof from === 'string' ? text.includes(from) : from.test(text);
  if (!found) throw new Error(`${path}: ${from} not found`);
  await writeFile(path, text.replace(from, to));
}

const res = 'android/app/src/main/res';
await edit('android/app/src/main/AndroidManifest.xml', '</manifest>',
  '    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <uses-feature android:name="android.hardware.microphone" android:required="true" />\n</manifest>');
await cp('resources/android', res, { recursive: true });
await edit(`${res}/values/ic_launcher_background.xml`, /#[0-9A-Fa-f]{6}/, '#1d55c9');
await edit('android/app/build.gradle', /versionCode \d+/, `versionCode ${Number(process.env.VERSION_CODE) || 2}`);
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
await edit('android/app/build.gradle', /versionName "[^"]*"/, `versionName "${version}"`);
