// The app: every file the game loads is in the list of sw.js, every file of the list exists, the manifest names real icons, and no class has two methods of the same name.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const R = new URL('../', import.meta.url), text = f => readFileSync(new URL(f, R), 'utf8'), list = [...text('sw.js').split('];')[0].matchAll(/^  '([^']+)',$/gm)].map(m => m[1]); let bad = 0; const fail = t => { bad++; console.log('BAD ', t); };
for (const d of ['js', 'lib', 'icons', 'faces', 'models', 'models/cast']) for (const f of readdirSync(new URL(d, R))) if (/\./.test(f) && !/\.(txt|json)$/.test(f) && !list.includes(`${d}/${f}`)) fail(`${d}/${f} is missing in sw.js`);
for (const f of list) if (f !== './' && !existsSync(new URL(f, R))) fail(`${f} does not exist`);
for (const i of JSON.parse(text('manifest.webmanifest')).icons) if (!existsSync(new URL(i.src, R))) fail(`icon ${i.src} does not exist`);
// The second of two methods with one name silently replaces the first.
for (const f of readdirSync(new URL('js', R))) { let own = null; for (const l of text(`js/${f}`).split('\n')) { const m = l.match(/^  ((?:static |async |get |set )*[\w$]+)\(.*\{/); if (/^(export )?class /.test(l)) own = new Set(); else if (/^\}/.test(l)) own = null; else if (own && m) { if (own.has(m[1])) fail(`js/${f} has two methods ${m[1]}()`); own.add(m[1]); } } }
console.log(bad ? `${bad} problems` : `all fine, ${list.length} files`); process.exitCode = bad ? 1 : 0;
