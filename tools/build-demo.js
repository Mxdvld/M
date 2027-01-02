// node tools/build-demo.js OUT_DIR   builds a clickable demo of the store that needs no server.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), out = process.argv[2] && resolve(process.argv[2]);
if (!out) { console.error('Usage: node tools/build-demo.js OUT_DIR'); process.exit(1); }
const copy = (from, to = from) => cpSync(join(root, from), join(out, to), { recursive: true });
/** Every replacement has to match, so a change in the store cannot silently break the demo. */
const edit = (file, pairs) => {
  let s = readFileSync(join(out, file), 'utf8');
  for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(`${file}: cannot find ${a}`); s = s.replaceAll(a, b); }
  writeFileSync(join(out, file), s);
};

mkdirSync(out, { recursive: true });
for (const f of ['config.js', 'lib/seed.js', 'lib/shop.js', 'lib/showroom.js', 'lib/util.js', 'views/layout.js', 'views/shop.js', 'views/showroom.js', 'views/info.js', 'locales', 'public/css/site.css', 'public/fonts', 'public/img', ...['site', 'dims', 'showroom', 'mattress3d', 'firmness', 'feel'].map((f) => `public/js/${f}.js`), 'public/js/vendor']) copy(f);
rmSync(join(out, 'public/fonts/OFL.txt')); // the licence stays in the repository
copy('tools/demo', 'demo'); copy('tools/demo/index.html', 'index.html'); copy('tools/demo/db.js', 'lib/db.js');
for (const f of ['index.html', 'db.js']) rmSync(join(out, 'demo', f));

edit('public/css/site.css', [['url(/fonts/', 'url(../fonts/']]);
edit('public/js/site.js', [
  ["import { dimsSvg } from './dims.js';", "import { dimsSvg } from './dims.js';\nimport { fetchPage } from '../../demo/app.js';\nimport { cookies, place } from '../../demo/state.js';"],
  ["document.cookie.split('; ').find((c) => c.startsWith(k + '='))?.slice(k.length + 1) || ''", 'cookies[k]'],
  ["document.cookie = `${k}=${v}; path=/; max-age=7776000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;", 'cookies[k] = v;'],
  ['fetch(', 'fetchPage('], ['history.replaceState(null, \'\', url)', 'place.href = url'], ['location.href', 'place.href'], ['location.pathname', 'place.pathname'],
  ["addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });", 'export { setup };'],
]);
// No real account number in something that gets passed around.
const config = readFileSync(join(out, 'config.js'), 'utf8');
const safe = config.replace(/details: \[.*\],/, "details: [['Банк', 'Демо'], ['Дансны дугаар', 'Бодит дэлгүүрт энд харагдана']],");
if (safe === config || /\d{10}/.test(safe)) throw new Error('config.js: bank details were not removed');
writeFileSync(join(out, 'config.js'), safe);

const list = (d) => readdirSync(join(out, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(`${d}/${e.name}`) : [`${d}/${e.name}`]));
writeFileSync(join(out, 'files.json'), JSON.stringify([...list('locales'), ...list('public/img')]));
console.log(`Demo written to ${out}`);
