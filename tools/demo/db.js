// Replaces lib/db.js in the demo: the sample catalogue in memory, forgotten on reload.
import { products, reviews as seedReviews } from './seed.js';

let id = 0;
const items = products.map((p, i) => {
  const prices = p.variants.map((v) => v.price);
  return { made_to_order: 0, with_mattress: 0, best_seller: 0, assembly_fee: 0, firmness: null, positions: [], lead_min: 2, lead_max: 5, warranty_years: 2, active: 1, ...p, id: i + 1,
    variants: p.variants.map((v) => ({ ...v, id: ++id, product_id: i + 1 })), ask: !prices.length, price: prices.length ? Math.min(...prices) : 0, varies: new Set(prices).size > 1,
    get stock() { return this.variants.reduce((n, v) => n + v.stock, 0); } };
});
export const reviews = seedReviews.map((r, i) => ({ ...r, id: i + 1, sample: 1, product: items.find((p) => p.slug === r.slug).name }));
export const orders = [], orderItems = [];

export const catalog = () => items;
export const visible = () => items;
export const invalidate = () => {};
export const tx = (fn) => fn();
export const all = () => [];
export const get = (sql, nonce) => orders.find((o) => o.nonce === nonce);
// The only writes checkout makes: a new order, its lines, and the stock they take.
export function run(sql, ...v) {
  const m = /^INSERT INTO (orders|order_items) \(([^)]+)\)/.exec(sql);
  if (m) {
    const list = m[1] === 'orders' ? orders : orderItems, row = { id: list.length + 1, status: 'new', payment_status: 'unpaid' };
    m[2].split(',').forEach((c, i) => { row[c.trim()] = v[i]; });
    list.push(row); return { lastInsertRowid: row.id };
  }
  const variant = items.flatMap((p) => p.variants).find((x) => x.id === v[1]);
  if (variant) variant.stock -= v[0];
  return {};
}
