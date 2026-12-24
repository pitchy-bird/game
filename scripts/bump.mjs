// npm run bump 1.2.3: sets the version everywhere it is written.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const next = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(next ?? '')) throw new Error('Usage: npm run bump 1.2.3');
execFileSync('npm', ['version', next, '--no-git-tag-version'], { stdio: 'inherit' });
for (const [file, pattern] of [['sw.js', /pitchybird-\d+\.\d+\.\d+/], ['js/app.js', /VERSION = '\d+\.\d+\.\d+/]]) {
  const text = readFileSync(file, 'utf8');
  if (!pattern.test(text)) throw new Error(`No version in ${file}`);
  writeFileSync(file, text.replace(pattern, (found) => found.replace(/\d+\.\d+\.\d+/, next)));
}
