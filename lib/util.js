import { existsSync, readFileSync } from 'node:fs';
import config from '../config.js';

// ---- language ----
const file = new URL(`../locales/${config.language}.json`, import.meta.url);
const dict = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
/** Translates an English string; {name} placeholders are filled from vars. */
export const t = (s, vars = {}) => (dict[s] || s).replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);

// ---- formatting ----
const nf = new Intl.NumberFormat(config.language, { style: 'currency', currency: config.currency, maximumFractionDigits: 0, minimumFractionDigits: 0 });
export const money = (n) => (config.priceFormat ? config.priceFormat.replace('{n}', n.toLocaleString('en-US')) : nf.format(n));
export const date = (iso) => new Intl.DateTimeFormat(config.language, { dateStyle: 'medium' }).format(new Date(iso));

// ---- safe HTML ----
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s));
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const part = (v) => (v === null || v === undefined || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v));
/** Tagged template that escapes every value unless it is html`` or raw(). */
export const html = (strings, ...values) => new Raw(strings.reduce((out, s, i) => out + part(values[i - 1]) + s));
export const json = (v) => raw(JSON.stringify(v).replace(/</g, '\\u003c'));

export const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'item';
export const int = (v, min = 0, max = 1e9) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};
