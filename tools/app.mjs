// The app: every file the game loads is in the list of sw.js, every file of the list exists, and the manifest names real icons.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const R = new URL('../', import.meta.url), text = f => readFileSync(new URL(f, R), 'utf8'), list = [...text('sw.js').split('];')[0].matchAll(/^  '([^']+)',$/gm)].map(m => m[1]); let bad = 0; const fail = t => { bad++; console.log('BAD ', t); };
for (const d of ['js', 'lib', 'icons']) for (const f of readdirSync(new URL(d, R))) if (!/\.(txt|json)$/.test(f) && !list.includes(`${d}/${f}`)) fail(`${d}/${f} is missing in sw.js`);
for (const f of list) if (f !== './' && !existsSync(new URL(f, R))) fail(`${f} does not exist`);
for (const i of JSON.parse(text('manifest.webmanifest')).icons) if (!existsSync(new URL(i.src, R))) fail(`icon ${i.src} does not exist`);
console.log(bad ? `${bad} problems` : `all fine, ${list.length} files`); process.exitCode = bad ? 1 : 0;
