// Applies our settings to the freshly generated android/ project.
import { readFile, writeFile, cp } from 'node:fs/promises';

async function edit(path, from, to) {
  const text = await readFile(path, 'utf8');
  if (typeof from === "string" && !text.includes(from)) throw new Error(`${path}: "${from}" not found`);
  const next = text.replace(from, to);
  if (next === text) throw new Error(`${path}: nothing changed for ${from}`);
  await writeFile(path, next);
}

const res = 'android/app/src/main/res';
await edit('android/app/src/main/AndroidManifest.xml', '</manifest>',
  '    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <uses-feature android:name="android.hardware.microphone" android:required="true" />\n</manifest>');
await cp('resources/android', res, { recursive: true });
await edit(`${res}/values/ic_launcher_background.xml`, /#[0-9A-Fa-f]{6}/, '#6c4cf1');
await edit('android/app/build.gradle', /versionCode \d+/, `versionCode ${Number(process.env.VERSION_CODE) || 2}`);
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
await edit('android/app/build.gradle', /versionName "[^"]*"/, `versionName "${version}"`);
