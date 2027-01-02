import { randomBytes, createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { writeFileSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { all, get, run, tx, catalog, invalidate, UPLOADS } from './db.js';
import { CATEGORIES } from './seed.js';
import { updateOrder, ORDER_STATUS } from './shop.js';
import { int, slugify } from './util.js';
import * as V from '../views/admin.js';

let password = process.env.ADMIN_PASSWORD;
if (!password) { password = randomBytes(9).toString('base64url'); console.log(`\n  Admin password for this run: ${password}\n  Set ADMIN_PASSWORD to choose your own.\n`); }
else if (password.length < 10) console.warn('  ADMIN_PASSWORD is short. Use at least 10 characters.');

const HOURS = 12;
// The signing key is stored, so a restart keeps you logged in; changing the password logs everyone out.
if (!get("SELECT 1 FROM meta WHERE key = 'secret'")) run("INSERT INTO meta VALUES ('secret', ?)", randomBytes(32).toString('hex'));
const key = get("SELECT value FROM meta WHERE key = 'secret'").value + password;
const sign = (s) => createHmac('sha256', key).update(s).digest('base64url');
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
export const loggedIn = (cookie = '') => { const [exp, mac] = cookie.split('.'); return !!mac && same(mac, sign(exp)) && Number(exp) > Date.now(); };

const IMAGE = [['jpg', [0xff, 0xd8, 0xff]], ['png', [0x89, 0x50, 0x4e, 0x47]], ['webp', [0x52, 0x49, 0x46, 0x46]]];
const sniff = (b) => IMAGE.find(([ext, sig]) => sig.every((x, i) => b[i] === x) && (ext !== 'webp' || b.toString('latin1', 8, 12) === 'WEBP'))?.[0];

const blank = () => ({ name: '', category: CATEGORIES[0], tagline: '', description: '', material: '', materials: '', firmness: null, positions: [], colors: [{ name: 'Natural', hex: '#d0ad7c', family: 'Light wood' }], images: [], variants: [], warranty_years: 2, lead_min: 2, lead_max: 5, assembly_fee: 0, active: 1, best_seller: 0, made_to_order: 0, with_mattress: 0 });

function readProduct(form, old) {
  const s = (k) => (form.get(k) || '').trim(), errors = [];
  const colors = s('colors').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((c) => c[0]).map(([name, hex, family]) => {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) errors.push(`Color “${name}” needs a code like #c69f6c.`);
    return { name, hex: hex || '', family: family || name };
  });
  if (!s('name')) errors.push('Enter a name.');
  if (!colors.length) errors.push('Add at least one color.');
  if (!CATEGORIES.includes(s('category'))) errors.push('Choose a category.');
  const variants = [...old.variants.map((v) => v.id), 'new'].flatMap((k) => {
    const g = (n) => (form.get(`v_${k}_${n}`) || '').trim();
    if (k === 'new' && !g('size')) return [];
    if (g('delete') === '1') return [{ id: k, delete: true }];
    const v = { id: k === 'new' ? null : k, size: g('size'), color: g('color'), width: int(g('width')), depth: int(g('depth')), height: int(g('height')), price: int(g('price')), old_price: g('old_price') ? int(g('old_price')) : null, stock: int(g('stock'), 0, 1e6), was: g('was') ? int(g('was'), 0, 1e6) : null };
    const label = v.size || 'A row without a size';
    if (!v.size || !v.price) errors.push(`${label}: fill in size and price.`);
    if (!colors.some((c) => c.name === v.color)) errors.push(`${label}: color “${v.color}” is no longer in the color list.`);
    return [v];
  });
  return { errors, p: { ...old, name: s('name'), category: s('category'), tagline: s('tagline'), description: s('description'), material: s('material'), materials: s('materials'),
    firmness: s('firmness') ? int(s('firmness'), 1, 5) : null, positions: form.getAll('positions'), colors, variants, warranty_years: int(s('warranty_years'), 0, 100), lead_min: int(s('lead_min'), 0, 365), lead_max: int(s('lead_max'), int(s('lead_min'), 0, 365), 365),
    assembly_fee: int(s('assembly_fee')), active: +(s('active') === '1'), best_seller: +(s('best_seller') === '1'), made_to_order: +(s('made_to_order') === '1'), with_mattress: +(s('with_mattress') === '1') } };
}

function saveProduct(p) {
  return tx(() => {
    const cols = ['name', 'category', 'tagline', 'description', 'material', 'materials', 'firmness', 'positions', 'colors', 'warranty_years', 'lead_min', 'lead_max', 'assembly_fee', 'active', 'best_seller', 'made_to_order', 'with_mattress'];
    const vals = cols.map((c) => (Array.isArray(p[c]) ? JSON.stringify(p[c]) : p[c]));
    let id = p.id;
    if (id) run(`UPDATE products SET ${cols.map((c) => `${c} = ?`)} WHERE id = ?`, ...vals, id);
    else {
      let slug = slugify(p.name), n = 1;
      while (get('SELECT 1 FROM products WHERE slug = ?', slug)) slug = `${slugify(p.name)}-${++n}`;
      id = Number(run(`INSERT INTO products (slug,${cols}) VALUES (?,${cols.map(() => '?')})`, slug, ...vals).lastInsertRowid);
    }
    for (const v of p.variants) {
      const row = [v.size, v.color, v.width, v.depth, v.height, v.price, v.old_price, v.stock];
      if (v.delete) run('DELETE FROM variants WHERE id = ? AND product_id = ?', v.id, id);
      // Apply the change in stock, not the number, so sales made while the form was open still count.
      else if (v.id) run('UPDATE variants SET size=?,color=?,width=?,depth=?,height=?,price=?,old_price=?,stock=max(0, CASE WHEN ? IS NULL THEN ? ELSE stock + ? END) WHERE id=? AND product_id=?', ...row.slice(0, -1), v.was, v.stock, v.stock - (v.was ?? 0), v.id, id);
      else run('INSERT INTO variants (size,color,width,depth,height,price,old_price,stock,product_id) VALUES (?,?,?,?,?,?,?,?,?)', ...row, id);
    }
    invalidate();
    return id;
  });
}

/** req: {method, path, query, form(), body(max), cookies, throttle(name, max)}; res: {send, redirect, cookie}. Returns false for unknown URLs. */
export async function admin(req, res) {
  const { method, path, query } = req, post = method === 'POST';
  if (path === '/admin/login' && post) {
    if (!req.throttle('login', 8)) return res.send(V.login('Too many tries. Wait 15 minutes and try again.'), 429);
    if (!same((await req.form()).get('password') || '', password)) return res.send(V.login('That password is not right.'), 401);
    const exp = String(Date.now() + HOURS * 3600e3);
    res.cookie('admin', `${exp}.${sign(exp)}`, HOURS * 3600);
    return res.redirect('/admin/orders');
  }
  if (!loggedIn(req.cookies.admin)) return post ? res.send(V.login('Please log in again.'), 401) : res.send(V.login());
  if (path === '/admin/logout' && post) { res.cookie('admin', '', 0); return res.redirect('/admin'); }
  if (path === '/admin') return res.redirect('/admin/orders');

  const count = (sql) => get(sql).n;
  const o = { notice: query.has('saved') ? 'Saved.' : '', counts: { orders: count("SELECT count(*) n FROM orders WHERE status = 'new'"), reviews: count('SELECT count(*) n FROM reviews WHERE approved = 0'), messages: count('SELECT count(*) n FROM messages WHERE done = 0') } };

  if (path === '/admin/orders') {
    const status = Object.hasOwn(ORDER_STATUS, query.get('status') || '') ? query.get('status') : '';
    const rows = status ? all('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT 300', status) : all('SELECT * FROM orders ORDER BY id DESC LIMIT 300');
    const counts = Object.fromEntries(all('SELECT status, count(*) n FROM orders GROUP BY status').map((r) => [r.status, r.n]));
    const low = all('SELECT v.*, p.name FROM variants v JOIN products p ON p.id = v.product_id WHERE p.active AND NOT p.made_to_order AND v.stock <= 2 ORDER BY v.stock, p.name LIMIT 30');
    return res.send(V.orders(o, { rows, status, counts, low }));
  }
  let m = /^\/admin\/orders\/(\d+)$/.exec(path);
  if (m) {
    const id = +m[1];
    if (post) { const f = await req.form(); updateOrder(id, f.get('status'), f.get('payment')); return res.redirect(`/admin/orders/${id}?saved`); }
    const r = get('SELECT * FROM orders WHERE id = ?', id);
    return r ? res.send(V.order(o, r, all('SELECT * FROM order_items WHERE order_id = ?', id))) : false;
  }

  if (path === '/admin/products') return res.send(V.products(o, catalog()));
  m = /^\/admin\/products\/(new|\d+)(?:\/(photo|upload|delete))?$/.exec(path);
  if (m) {
    const old = m[1] === 'new' ? blank() : catalog().find((p) => p.id === +m[1]);
    if (!old || (m[2] && !post)) return false;
    const setImages = (images) => { run('UPDATE products SET images = ? WHERE id = ?', JSON.stringify(images), old.id); invalidate(); };
    if (!m[2]) {
      if (!post) return res.send(V.product(o, old));
      const { p, errors } = readProduct(await req.form(), old);
      if (errors.length) return res.send(V.product({ ...o, notice: '' }, { ...p, variants: p.variants.filter((v) => v.id && !v.delete) }, errors), 422);
      return res.redirect(`/admin/products/${saveProduct(p)}?saved`);
    }
    if (!old.id) return false;
    if (m[2] === 'upload') {
      const body = await req.body(8 * 1024 * 1024), ext = sniff(body);
      if (!ext) return res.send('Use a JPG, PNG or WebP photo.', 415);
      const file = `${old.slug.replace(/[^\w-]/g, '') || 'photo'}-${randomBytes(6).toString('hex')}.${ext}`;
      writeFileSync(join(UPLOADS, file), body);
      // Re-read: several uploads can be in flight at once.
      setImages([...catalog().find((p) => p.id === old.id).images, { src: `/uploads/${file}`, color: null }]);
      return res.send('ok');
    }
    const dropFile = (src) => { if (src.startsWith('/uploads/')) rmSync(join(UPLOADS, basename(src)), { force: true }); };
    if (m[2] === 'delete') {
      run('DELETE FROM products WHERE id = ?', old.id); invalidate(); old.images.forEach((i) => dropFile(i.src));
      return res.redirect('/admin/products?saved');
    }
    const f = await req.form(), img = old.images.find((i) => i.src === f.get('src'));
    if (!img) return false;
    const rest = old.images.filter((i) => i !== img), act = f.get('do');
    if (act === 'remove') { setImages(rest); dropFile(img.src); }
    else if (act === 'first') setImages([img, ...rest]);
    else setImages(old.images.map((i) => (i === img ? { ...i, color: f.get('color') || null } : i)));
    return res.redirect(`/admin/products/${old.id}?saved`);
  }

  if (path === '/admin/reviews') {
    if (post) {
      const f = await req.form(), id = int(f.get('id')), act = f.get('do');
      if (act === 'clear-samples') run('DELETE FROM reviews WHERE sample = 1');
      else if (act === 'delete') run('DELETE FROM reviews WHERE id = ?', id);
      else run('UPDATE reviews SET approved = ? WHERE id = ?', act === 'approve' ? 1 : 0, id);
      return res.redirect('/admin/reviews?saved');
    }
    return res.send(V.reviews(o, all('SELECT r.*, p.name product, p.slug FROM reviews r JOIN products p ON p.id = r.product_id ORDER BY r.approved, r.id DESC LIMIT 300')));
  }
  if (path === '/admin/messages') {
    if (post) { run('UPDATE messages SET done = 1 WHERE id = ?', int((await req.form()).get('id'))); return res.redirect('/admin/messages?saved'); }
    return res.send(V.messages(o, all('SELECT * FROM messages ORDER BY done, id DESC LIMIT 300')));
  }
  return false;
}
