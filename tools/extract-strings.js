// npm run i18n -- mn   creates or updates locales/mn.json with every English string on the site.
// Strings that still need a translation are left empty and shown in English.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import config from '../config.js';
import { CATEGORIES, products } from '../lib/seed.js';

const lang = process.argv[2];
if (!/^[a-z]{2,3}(-\w+)?$/.test(lang || '')) { console.error('Usage: npm run i18n -- <language code>'); process.exit(1); }
const root = new URL('..', import.meta.url);
const keys = new Set([...CATEGORIES, ...config.store.hours.map((h) => h[0]), ...config.delivery.flatMap((d) => [d.label, d.note]), ...Object.values(config.payments).flatMap((p) => [p.label, p.note]),
  ...products.flatMap((p) => [p.material, ...p.colors.map((c) => c.family)]), 'Very soft', 'Soft', 'Medium', 'Medium firm', 'Firm', 'New', 'Confirmed', 'Preparing', 'Out for delivery', 'Completed', 'Cancelled']);
for (const f of ['server.js', 'lib/shop.js', 'views/layout.js', 'views/shop.js', 'views/showroom.js', 'views/info.js'])
  for (const m of readFileSync(new URL(f, root), 'utf8').matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
const file = new URL(`locales/${lang}.json`, root), old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
writeFileSync(file, JSON.stringify(Object.fromEntries([...keys].filter(Boolean).map((k) => [k, old[k] || ''])), null, 2) + '\n');
console.log(`${file.pathname}: ${keys.size} strings, ${[...keys].filter((k) => !old[k]).length} to translate`);
