import { randomBytes } from 'node:crypto';
import config from '../config.js';
import { catalog, visible, get, all, run, tx, invalidate } from './db.js';
import { t, money } from './util.js';

const MAX_QTY = 20;

/** "12x1.15x2" -> [{id: 12, qty: 1}, …] with duplicates merged. */
export function parseCart(s = '') {
  const m = new Map();
  for (const part of String(s).split('.').slice(0, 60)) {
    const [, id, qty] = /^(\d{1,9})x(\d{1,3})$/.exec(part) || [];
    if (+qty > 0) m.set(+id, Math.min(MAX_QTY, (m.get(+id) || 0) + +qty));
  }
  return [...m].map(([id, qty]) => ({ id, qty }));
}

/** A bed sold with its mattress takes no part. One mattress per other bed of the same size earns the bundle discount, dearest pairs first. */
export function bundleDiscount(lines, percent = config.bundlePercent) {
  const units = {};
  for (const l of lines) {
    if ((l.category !== 'Beds' && l.category !== 'Mattresses') || l.with_mattress) continue;
    const g = (units[l.size] ??= { Beds: [], Mattresses: [] });
    for (let i = 0; i < l.qty; i++) g[l.category].push(l.price);
  }
  let base = 0, pairs = 0;
  for (const { Beds, Mattresses } of Object.values(units)) {
    Beds.sort((a, b) => b - a); Mattresses.sort((a, b) => b - a);
    const n = Math.min(Beds.length, Mattresses.length);
    pairs += n;
    for (let i = 0; i < n; i++) base += Beds[i] + Mattresses[i];
  }
  return { pairs, discount: Math.round((base * percent) / 100) };
}

/** The only place prices are added up. The cart, checkout and saved order all use it. */
export function quote(items, { delivery, assembly = false } = {}) {
  const lines = [], problems = [];
  const products = visible();
  for (const { id, qty } of items) {
    const product = products.find((p) => p.variants.some((v) => v.id === id));
    if (!product) { problems.push({ id, text: t('One item in your cart is no longer sold. We removed it.') }); continue; }
    const v = product.variants.find((x) => x.id === id);
    const available = product.made_to_order ? MAX_QTY : v.stock;
    const line = { id, qty, product, with_mattress: product.with_mattress, category: product.category, name: product.name, size: v.size, color: v.color, price: v.price, total: v.price * qty, available,
      assembly_fee: product.assembly_fee, image: (product.images.find((i) => i.color === v.color) || product.images[0])?.src };
    if (qty > available) problems.push({ id, short: true, text: available ? t('Only {n} of {name} left. Lower the quantity to continue.', { n: available, name: product.name }) : t('{name} has just sold out. Remove it to continue.', { name: product.name }) });
    lines.push(line);
  }
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const { pairs, discount } = bundleDiscount(lines);
  const option = config.delivery.find((d) => d.id === delivery);
  const goods = subtotal - discount;
  const deliveryFee = !option || (option.freeFrom && goods >= option.freeFrom) ? 0 : option.fee;
  const assemblyPrice = lines.reduce((s, l) => s + l.assembly_fee * l.qty, 0);
  const assemblyFee = assembly ? assemblyPrice : 0;
  return { lines, problems, blocked: problems.some((p) => p.short), count: lines.reduce((s, l) => s + l.qty, 0), subtotal, pairs, discount, option, deliveryFee, assemblyPrice, assemblyFee, total: goods + deliveryFee + assemblyFee };
}

export class OrderError extends Error { constructor(errors) { super('invalid order'); this.errors = errors; } }

export function placeOrder(items, f) {
  const s = (k, max = 200) => String(f[k] || '').trim().slice(0, max);
  const errors = {};
  const option = config.delivery.find((d) => d.id === f.delivery);
  if (s('name').length < 2) errors.name = t('Enter your name.');
  if (s('phone').replace(/\D/g, '').length < 6) errors.phone = t('Enter a phone number we can reach you on.');
  if (s('email') && !/^\S+@\S+\.\S+$/.test(s('email'))) errors.email = t('Check the email address, or leave it empty.');
  if (!option) errors.delivery = t('Choose how you want to get your order.');
  else if (option.needsAddress && s('address', 500).length < 5) errors.address = t('Enter the delivery address.');
  if (!config.payments[f.payment]?.enabled) errors.payment = t('Choose how you want to pay.');
  const nonce = s('nonce', 64);
  if (!/^[\w-]{16,64}$/.test(nonce)) errors.form = t('Something went wrong. Please send the form again.');
  if (Object.keys(errors).length) throw new OrderError(errors);

  return tx(() => {
    // Pressing the button twice must not create two orders.
    const existing = get('SELECT token FROM orders WHERE nonce = ?', nonce);
    if (existing) return existing.token;
    invalidate();
    const q = quote(items, { delivery: f.delivery, assembly: f.assembly === '1' });
    if (!q.lines.length) throw new OrderError({ form: t('Your cart is empty.') });
    if (q.problems.length) throw new OrderError({ form: q.problems.map((p) => p.text).join(' ') });
    if (String(q.total) !== String(f.expected)) throw new OrderError({ form: t('The total is now {total}. Please check it and place the order again.', { total: money(q.total) }) });
    const token = randomBytes(16).toString('base64url');
    const id = run(`INSERT INTO orders (token,nonce,name,phone,email,address,note,delivery,assembly,payment,subtotal,discount,delivery_fee,assembly_fee,total,created)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, token, nonce, s('name'), s('phone'), s('email'), option.needsAddress ? s('address', 500) : '', s('note', 1000),
      option.id, q.assemblyFee > 0 ? 1 : 0, f.payment, q.subtotal, q.discount, q.deliveryFee, q.assemblyFee, q.total, new Date().toISOString()).lastInsertRowid;
    for (const l of q.lines) {
      const inStock = l.product.variants.find((v) => v.id === l.id).stock;
      const reserved = Math.min(l.qty, inStock);
      run('UPDATE variants SET stock = stock - ? WHERE id = ?', reserved, l.id);
      run('INSERT INTO order_items (order_id,product_id,variant_id,name,size,color,price,qty,reserved) VALUES (?,?,?,?,?,?,?,?,?)', id, l.product.id, l.id, l.name, l.size, l.color, l.price, l.qty, reserved);
    }
    invalidate();
    return token;
  });
}

export const ORDER_STATUS = { new: 'New', confirmed: 'Confirmed', preparing: 'Preparing', shipping: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled' };
export const PAYMENT_STATUS = { unpaid: 'Unpaid', paid: 'Paid', refunded: 'Refunded' };
export const orderNumber = (o) => `#${1000 + Number(o.id)}`;

/** Cancelling puts reserved stock back and is final. */
export function updateOrder(id, status, payment) {
  if (!Object.hasOwn(ORDER_STATUS, status) || !Object.hasOwn(PAYMENT_STATUS, payment)) return false;
  return tx(() => {
    const o = get('SELECT * FROM orders WHERE id = ?', id);
    if (!o || (o.status === 'cancelled' && status !== 'cancelled')) return false;
    if (status === 'cancelled' && o.status !== 'cancelled') {
      for (const i of all('SELECT * FROM order_items WHERE order_id = ?', id)) run('UPDATE variants SET stock = stock + ? WHERE id = ?', i.reserved, i.variant_id);
      invalidate();
    }
    run('UPDATE orders SET status = ?, payment_status = ? WHERE id = ?', status, payment, id);
    return true;
  });
}

// ---- shop filters ----
const list = (params, k) => params.getAll(k).filter(Boolean);
const sizeOrder = (a, b) => a.localeCompare(b, undefined, { numeric: true });
export function search(params) {
  const q = (params.get('q') || '').trim().slice(0, 80);
  const category = params.get('category') || '';
  const f = { q, category, size: list(params, 'size'), material: list(params, 'material'), color: list(params, 'color'), firmness: list(params, 'firmness'),
    min: Number(params.get('min')) || 0, max: Number(params.get('max')) || 0, sort: params.get('sort') || '' };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const base = visible().filter((p) => (!category || p.category === category) && words.every((w) => haystack(p).includes(w)));
  const facetPool = base.filter((p) => category || ['Mattresses', 'Beds'].includes(p.category));
  const uniq = (a) => [...new Set(a)].filter(Boolean);
  const facets = {
    size: uniq(facetPool.flatMap((p) => p.variants.map((v) => v.size))).sort(sizeOrder),
    material: uniq(base.map((p) => p.material)).sort(), color: uniq(base.flatMap((p) => p.colors.map((c) => c.family))).sort(),
    firmness: uniq(base.map((p) => p.firmness)).sort(),
  };
  const items = [];
  for (const p of base) {
    if (f.material.length && !f.material.includes(p.material)) continue;
    if (f.firmness.length && !f.firmness.includes(String(p.firmness))) continue;
    if (p.ask) {
      if (!f.size.length && !f.min && !f.max && (!f.color.length || p.colors.some((c) => f.color.includes(c.family)))) items.push({ ...p, shown: null });
      continue;
    }
    const family = (name) => p.colors.find((c) => c.name === name)?.family;
    // Size, colour and price have to hold for the same variant.
    const match = p.variants.filter((v) => (!f.size.length || f.size.includes(v.size)) && (!f.color.length || f.color.includes(family(v.color))) && v.price >= f.min && (!f.max || v.price <= f.max));
    if (!match.length) continue;
    const price = Math.min(...match.map((v) => v.price));
    items.push({ ...p, price, varies: new Set(match.map((v) => v.price)).size > 1, shown: f.color.length ? match[0].color : null });
  }
  const sorts = { low: (a, b) => a.ask - b.ask || a.price - b.price, high: (a, b) => b.price - a.price, new: (a, b) => b.id - a.id };
  items.sort(sorts[f.sort] || ((a, b) => b.best_seller - a.best_seller || a.id - b.id));
  return { f, facets, items };
}
const haystack = (p) => [p.name, p.category, t(p.category), p.tagline, p.material, p.materials, ...p.colors.map((c) => c.name)].join(' ').toLowerCase();

// ---- mattress finder ----
const POSITION = { side: 2, back: 3.4, stomach: 4.6, mixed: 3 };
const FEEL = { soft: 2, medium: 3, firm: 4.6 };
export const FIRMNESS = { 1: 'Very soft', 2: 'Soft', 3: 'Medium', 4: 'Medium firm', 5: 'Firm' };
export function recommend({ position, feel, size, budget }) {
  if (!Object.hasOwn(POSITION, position)) return null;
  const byPosition = POSITION[position];
  const target = Object.hasOwn(FEEL, feel) ? FEEL[feel] * 0.6 + byPosition * 0.4 : byPosition;
  const limit = Number(budget) || Infinity;
  return visible().filter((p) => p.category === 'Mattresses').flatMap((p) => {
    const options = p.variants.filter((v) => (!size || v.size === size) && (v.stock > 0 || p.made_to_order));
    if (!options.length) return [];
    const variant = options.reduce((a, b) => (b.price < a.price ? b : a));
    const over = Math.max(0, variant.price - limit);
    const fits = p.positions.includes(position);
    // A mattress whose firmness is not stated comes after every one we can match.
    const score = (p.firmness ? -Math.abs(p.firmness - target) * 2 : -9) + (fits ? 1 : 0) - (over ? 6 + (over / limit) * 3 : 0);
    return [{ product: p, variant, over, fits, score }];
  }).sort((a, b) => b.score - a.score).slice(0, 3);
}

export const related = (p) => {
  const pair = { Mattresses: 'Beds', Beds: 'Mattresses', Sofas: 'Tables', Tables: 'Chairs', Chairs: 'Tables', Wardrobes: 'Beds', Pillows: 'Mattresses' }[p.category];
  const others = visible().filter((x) => x.id !== p.id);
  return [...others.filter((x) => x.category === p.category).slice(0, 2), ...others.filter((x) => x.category === pair).slice(0, 2)];
};
