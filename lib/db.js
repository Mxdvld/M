import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { products as seedProducts, reviews as seedReviews } from './seed.js';

export const DATA_DIR = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url));
export const UPLOADS = join(DATA_DIR, 'uploads');
mkdirSync(UPLOADS, { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, 'store.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 4000;
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  material TEXT NOT NULL DEFAULT '', materials TEXT NOT NULL DEFAULT '',
  firmness INTEGER, positions TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]', images TEXT NOT NULL DEFAULT '[]',
  warranty_years INTEGER NOT NULL DEFAULT 2, lead_min INTEGER NOT NULL DEFAULT 2, lead_max INTEGER NOT NULL DEFAULT 5,
  assembly_fee INTEGER NOT NULL DEFAULT 0, made_to_order INTEGER NOT NULL DEFAULT 0,
  with_mattress INTEGER NOT NULL DEFAULT 0, -- a bed whose price already includes a mattress
  best_seller INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS variants (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size TEXT NOT NULL, color TEXT NOT NULL, width INTEGER NOT NULL, depth INTEGER NOT NULL, height INTEGER NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0), old_price INTEGER, stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0)
);
CREATE INDEX IF NOT EXISTS variants_product ON variants(product_id);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, nonce TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, address TEXT NOT NULL, note TEXT NOT NULL,
  delivery TEXT NOT NULL, assembly INTEGER NOT NULL, payment TEXT NOT NULL,
  subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, delivery_fee INTEGER NOT NULL, assembly_fee INTEGER NOT NULL, total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', payment_status TEXT NOT NULL DEFAULT 'unpaid', created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER, variant_id INTEGER, name TEXT NOT NULL, size TEXT NOT NULL, color TEXT NOT NULL,
  price INTEGER NOT NULL, qty INTEGER NOT NULL, reserved INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  author TEXT NOT NULL, rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), text TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0, sample INTEGER NOT NULL DEFAULT 0, approved INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

export const all = (sql, ...a) => db.prepare(sql).all(...a);
export const get = (sql, ...a) => db.prepare(sql).get(...a);
export const run = (sql, ...a) => db.prepare(sql).run(...a);
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// Fill an empty database with the sample catalogue, once. Later deletions stick.
// SAMPLE_DATA=false skips it; SAMPLE_DATA=hidden adds it switched off, to edit before showing.
if (!get("SELECT 1 FROM meta WHERE key = 'seeded'")) tx(() => {
  if (process.env.SAMPLE_DATA !== 'false') {
    const ids = {};
    for (const { variants, ...sample } of seedProducts) {
      const p = { ...sample, active: process.env.SAMPLE_DATA === 'hidden' ? 0 : 1 };
      const cols = Object.keys(p);
      const vals = cols.map((c) => (typeof p[c] === 'object' && p[c] !== null ? JSON.stringify(p[c]) : p[c]));
      const id = run(`INSERT INTO products (${cols}) VALUES (${cols.map(() => '?')})`, ...vals).lastInsertRowid;
      ids[p.slug] = id;
      for (const v of variants) run('INSERT INTO variants (product_id,size,color,width,depth,height,price,old_price,stock) VALUES (?,?,?,?,?,?,?,?,?)',
        id, v.size, v.color, v.width, v.depth, v.height, v.price, v.old_price ?? null, v.stock);
    }
    for (const r of seedReviews) run('INSERT INTO reviews (product_id,author,rating,text,sample,approved,created) VALUES (?,?,?,?,1,1,?)', ids[r.slug], r.author, r.rating, r.text, new Date().toISOString());
  }
  run("INSERT INTO meta VALUES ('seeded', '1')");
});

// ---- catalogue, cached until something in it changes ----
let cache;
export const invalidate = () => { cache = null; };
const hydrate = (p, variants) => {
  const prices = variants.map((v) => v.price);
  return { ...p, positions: JSON.parse(p.positions), colors: JSON.parse(p.colors), images: JSON.parse(p.images), variants,
    ask: !prices.length, price: prices.length ? Math.min(...prices) : 0, varies: new Set(prices).size > 1,
    stock: variants.reduce((n, v) => n + v.stock, 0) };
};
export function catalog() {
  if (!cache) {
    const byProduct = Map.groupBy(all('SELECT * FROM variants ORDER BY id'), (v) => v.product_id);
    cache = all('SELECT * FROM products ORDER BY id').map((p) => hydrate(p, byProduct.get(p.id) || []));
  }
  return cache;
}
/** Products shoppers can see: the ones switched on. One without any size has no price yet (p.ask) and can only be asked about. */
export const visible = () => catalog().filter((p) => p.active);
