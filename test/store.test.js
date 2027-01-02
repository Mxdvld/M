import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const dir = mkdtempSync(join(tmpdir(), 'store-'));
Object.assign(process.env, { DATA_DIR: dir, ADMIN_PASSWORD: 'correct horse battery', PORT: '0', TRUST_PROXY: '1' });
const { server } = await import('../server.js');
const { db, catalog, invalidate } = await import('../lib/db.js');
const { bundleDiscount, parseCart, quote, recommend, search } = await import('../lib/shop.js');
const { default: config } = await import('../config.js');
const { t } = await import('../lib/util.js');

let base, admin;
before(async () => { if (!server.listening) await new Promise((r) => server.once('listening', r)); base = `http://localhost:${server.address().port}`; });
after(() => { server.close(); server.closeAllConnections(); db.close(); rmSync(dir, { recursive: true }); });

const find = (slug, size, color) => { const p = catalog().find((x) => x.slug === slug); return p.variants.find((v) => (!size || v.size === size) && (!color || v.color === color)); };
const setStock = (v, n) => { db.prepare('UPDATE variants SET stock = ? WHERE id = ?').run(n, v.id); invalidate(); };
const stock = (v) => db.prepare('SELECT stock FROM variants WHERE id = ?').get(v.id).stock;
const go = (path, o = {}) => fetch(base + path, { redirect: 'manual', ...o });
const post = (path, body, cookie = '', headers = {}) => go(path, { method: 'POST', body: new URLSearchParams(body), headers: { cookie, ...headers } });
const buy = (cart, extra = {}) => post('/checkout', { nonce: randomUUID(), name: 'Test Person', phone: '12345678', delivery: 'pickup', payment: 'bank', expected: quote(parseCart(cart), { delivery: extra.delivery || 'pickup', assembly: extra.assembly === '1' }).total, ...extra }, `cart=${cart}`);
const login = async () => (admin ??= (await post('/admin/login', { password: 'correct horse battery' })).headers.get('set-cookie').split(';')[0]);

test('cart parsing ignores junk, merges duplicates and caps quantity', () => {
  assert.deepEqual(parseCart('1x2.1x3.abc.5x0.-1x2.7x999'), [{ id: 1, qty: 5 }, { id: 7, qty: 20 }]);
});

test('bundle discount needs a bed and mattress of the same size', () => {
  const l = (category, size, price, qty = 1) => ({ category, size, price, qty });
  assert.deepEqual(bundleDiscount([l('Beds', 'a', 500), l('Mattresses', 'a', 300)], 10), { pairs: 1, discount: 80 });
  assert.equal(bundleDiscount([l('Beds', 'a', 500), l('Mattresses', 'b', 300)], 10).discount, 0);
  assert.equal(bundleDiscount([l('Beds', 'a', 500, 2), l('Mattresses', 'a', 300)], 10).discount, 80);
  assert.equal(bundleDiscount([l('Beds', 'a', 500), l('Mattresses', 'a', 300), l('Mattresses', 'a', 900)], 10).discount, 140);
});

test('delivery is free only from a threshold, when one is set', () => {
  const city = config.delivery.find((d) => d.id === 'city'), chair = find('eco-mattress');
  assert.equal(quote([{ id: chair.id, qty: 1 }], { delivery: 'city' }).deliveryFee, city.fee);
  const before = city.freeFrom, fee = (qty) => quote([{ id: chair.id, qty }], { delivery: 'city' }).deliveryFee;
  try {
    delete city.freeFrom; assert.equal(fee(20), city.fee);
    city.freeFrom = chair.price * 3; assert.equal(fee(2), city.fee); assert.equal(fee(3), 0);
  } finally { if (before) city.freeFrom = before; else delete city.freeFrom; }
});

test('an order takes stock, and the customer page shows it', async () => {
  const v = find('s139-bed'); setStock(v, 5);
  const r = await buy(`${v.id}x2`);
  assert.equal(r.status, 303); assert.equal(stock(v), 3);
  const page = await (await go(r.headers.get('location'))).text();
  assert.ok(page.includes(t('Thank you, {name}', { name: 'Test Person' }))); assert.match(page, /S139/);
});

test('the last item can only be sold once', async () => {
  const v = find('woven-bed'); setStock(v, 1);
  const rs = await Promise.all([1, 2, 3, 4, 5].map(() => buy(`${v.id}x1`)));
  assert.equal(rs.filter((r) => r.status === 303).length, 1); assert.equal(stock(v), 0);
});

test('sending the same checkout twice makes one order', async () => {
  const v = find('eco-mattress'); setStock(v, 9);
  const nonce = randomUUID(), [a, b] = [await buy(`${v.id}x1`, { nonce }), await buy(`${v.id}x1`, { nonce })];
  assert.equal(a.headers.get('location'), b.headers.get('location')); assert.equal(stock(v), 8);
});

test('checkout rejects bad details and a stale total', async () => {
  const v = find('eco-mattress'), c = `${v.id}x1`;
  assert.equal((await buy(c, { phone: 'x' })).status, 422);
  assert.equal((await buy(c, { delivery: 'city', address: '' })).status, 422);
  assert.equal((await buy(c, { payment: 'free' })).status, 422);
  const r = await buy(c, { expected: '1' });
  assert.equal(r.status, 422); assert.ok((await r.text()).includes(t('The total is now {total}. Please check it and place the order again.', { total: '§' }).split('§')[0]));
});

test('made-to-order items sell without stock and cancelling restores only what was reserved', async () => {
  const v = find('s262-bed'); db.prepare('UPDATE products SET made_to_order = 1 WHERE id = ?').run(v.product_id); setStock(v, 1);
  const r = await buy(`${v.id}x3`); assert.equal(r.status, 303); assert.equal(stock(v), 0);
  const cookie = await login(), o = db.prepare('SELECT * FROM orders ORDER BY id DESC').get();
  await post(`/admin/orders/${o.id}`, { status: 'cancelled', payment: 'unpaid' }, cookie);
  await post(`/admin/orders/${o.id}`, { status: 'cancelled', payment: 'unpaid' }, cookie);
  assert.equal(stock(v), 1);
  await post(`/admin/orders/${o.id}`, { status: 'new', payment: 'unpaid' }, cookie);
  assert.equal(db.prepare('SELECT status FROM orders WHERE id = ?').get(o.id).status, 'cancelled');
});

test('filters hold for one and the same variant', () => {
  const v = find('eco-mattress', '90×200');
  const r = (q) => search(new URLSearchParams(q)).items.map((p) => p.slug);
  assert.ok(r({ category: 'Mattresses', size: '90×200', max: v.price }).includes('eco-mattress'));
  assert.ok(!r({ category: 'Mattresses', size: '150×200', max: v.price }).includes('eco-mattress'));
  assert.deepEqual(r({ q: 'coolmax' }), ['coolmax-mattress']); assert.deepEqual(r({ firmness: '5' }), ['coolmax-mattress']);
});

test('finder suits position and budget', () => {
  const ask = (o) => recommend({ position: 'side', feel: 'soft', size: '150×200', budget: '0', ...o });
  assert.equal(ask({ position: 'stomach', feel: 'firm' })[0].product.slug, 'coolmax-mattress');
  assert.equal(ask()[0].product.slug, 'memory-mattress');
  assert.equal(ask({ budget: '1000000' })[0].over, 0);
  // Firmness not stated: only after the ones we can match, but still offered when nothing else fits.
  assert.deepEqual(ask({ size: '90×200' }).map((r) => r.product.slug), ['eco-mattress']);
  assert.equal(recommend({}), null); assert.equal(recommend({ position: 'constructor' }), null);
});

test('admin pages and actions need a login', async () => {
  for (const p of ['/admin/orders', '/admin/products/1']) assert.match(await (await go(p)).text(), /Store admin/);
  assert.equal((await post('/admin/products/1/delete', {})).status, 401);
  assert.equal((await post('/admin/login', { password: 'nope' }, '', { 'x-forwarded-for': '9.9.9.1' })).status, 401);
  assert.match(await (await go('/admin/orders', { headers: { cookie: 'admin=9999999999999.forged' } })).text(), /Store admin/);
  let last; for (let i = 0; i < 9; i++) last = await post('/admin/login', { password: 'x' }, '', { 'x-forwarded-for': '9.9.9.2' });
  assert.equal(last.status, 429);
});

test('forms from other sites are refused', async () => {
  const cookie = await login();
  assert.equal((await post('/admin/products/1/delete', {}, cookie, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await post('/admin/products/1/delete', {}, cookie, { origin: 'null' })).status, 403);
});

test('admin can create a product, change price and stock, add a photo and delete it', async () => {
  const cookie = await login();
  const row = (k, o) => Object.fromEntries(Object.entries({ size: 'One', color: 'Oak', width: 50, depth: 50, height: 50, price: 100, stock: 4, ...o }).map(([n, v]) => [`v_${k}_${n}`, v]));
  const f = { name: 'Test <b>Stool</b>', category: 'Tables', colors: 'Oak | #c69f6c | Light wood', active: '1', ...row('new') };
  let r = await post('/admin/products/new', f, cookie); assert.equal(r.status, 303);
  const id = +/\d+/.exec(r.headers.get('location'))[0], p = () => catalog().find((x) => x.id === id);
  assert.match(await (await go(`/product/${p().slug}`)).text(), /Test &#60;b&#62;Stool/);
  const v = p().variants[0];
  r = await post(`/admin/products/${id}`, { ...f, v_new_size: '', ...row(v.id, { price: 120, stock: 7 }) }, cookie);
  assert.equal(p().price, 120); assert.equal(p().stock, 7);
  setStock(v, 5); // two sold since the form (showing 7) was opened
  await post(`/admin/products/${id}`, { ...f, v_new_size: '', ...row(v.id, { stock: 10, was: 7 }) }, cookie);
  assert.equal(p().stock, 8);
  assert.equal((await post(`/admin/products/${id}`, { ...f, v_new_size: '', ...row(v.id, { height: 0, stock: 10, was: 10 }) }, cookie)).status, 303, 'height may be left unstated');
  assert.equal((await post(`/admin/products/${id}`, { ...f, colors: 'Oak | red' }, cookie)).status, 422);
  const up = (body) => go(`/admin/products/${id}/upload`, { method: 'POST', body, headers: { cookie } });
  assert.equal((await up('<svg onload=alert(1)>')).status, 415);
  assert.equal((await up(Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]))).status, 200);
  const src = p().images[0].src; assert.equal((await go(src)).headers.get('content-type'), 'image/png');
  await post(`/admin/products/${id}/delete`, {}, cookie); assert.equal(p(), undefined); assert.ok(!existsSync(join(dir, src.slice(1))));
});

test('reviews wait for approval and are verified by order number and phone', async () => {
  const v = find('eco-mattress'); setStock(v, 5); await buy(`${v.id}x1`);
  const id = db.prepare('SELECT max(id) n FROM orders').get().n;
  const send = (phone) => post('/product/eco-mattress/review', { rating: 5, author: 'Ann', text: '<script>x</script> lovely', order: `#${1000 + id}`, phone });
  await send('12345678'); await send('000000');
  assert.deepEqual(db.prepare('SELECT verified FROM reviews ORDER BY id').all().map((r) => r.verified), [1, 0]);
  assert.doesNotMatch(await (await go('/product/eco-mattress')).text(), /lovely/);
  db.exec('UPDATE reviews SET approved = 1');
  const html = await (await go('/product/eco-mattress')).text();
  assert.ok(html.includes(t('Verified purchase'))); assert.doesNotMatch(html, /<script>x/);
});

test('files outside public are never served, and bad requests do not crash', async () => {
  for (const p of ['/img/..%2f..%2fconfig.js', '/uploads/..%2fstore.db', '/css/%2e%2e%2f%2e%2e%2fserver.js', '/img/%']) assert.equal((await go(p)).status, 404, p);
  assert.equal((await go('/product/%E0%A4%A')).status, 404); assert.equal((await go('/order/aaaaaaaaaaaaaaaaaaaaaa')).status, 404); assert.equal((await go('/', { method: 'DELETE' })).status, 405);
  assert.equal((await go('/')).status, 200);
});

test('showroom shows the real price, sizes and thickness of its mattresses', async () => {
  const page = await (await go('/showroom?m=coolmax-mattress')).text();
  for (const text of ['929,000₮', '1,650,000₮', '1,290,000₮', '1,800,000₮', '25 см', '30 см']) assert.ok(page.includes(text), text);
  assert.match(page, /data-model="1" aria-pressed="true"/);
  for (const slug of ['latex-mattress', 'coolmax-mattress', 'memory-mattress']) for (const v of catalog().find((p) => p.slug === slug).variants) assert.ok(page.includes(`data-id="${v.id}"`), `${slug} ${v.size}`);
  assert.equal((await go('/js/vendor/three.module.min.js')).status, 200);
});

test('shoppers never learn how many are left', async () => {
  const v = find('navy-bed', '180×200'); setStock(v, 2);
  const html = await (await go('/product/navy-bed')).text();
  assert.doesNotMatch(html, /"stock":(?![01]\b)/); assert.doesNotMatch(html, /data-stock/);
  const cart = await (await go('/cart', { headers: { cookie: `cart=${v.id}x3` } })).text();
  assert.ok(cart.includes(t('We do not have that many of {name}. Lower the quantity to continue.', { name: 'S318 ор' }).split('S318')[0]));
  setStock(v, 5);
});

test('a category shows in the menus once it has a product', async () => {
  const has = async () => (await (await go('/')).text()).includes('category=Tables');
  const show = (n) => { db.prepare("UPDATE products SET active = ? WHERE category = 'Tables'").run(n); invalidate(); };
  show(0); assert.equal(await has(), false);
  show(1); assert.equal(await has(), true);
});

test('a product without a price can be seen and asked about, never bought or priced', async () => {
  db.prepare("DELETE FROM variants WHERE product_id = (SELECT id FROM products WHERE slug = 'woven-bed')").run(); invalidate();
  const r = (q) => search(new URLSearchParams(q)).items.map((p) => p.slug);
  const html = await (await go('/product/woven-bed')).text();
  assert.ok(html.includes(t('Ask for the price')));
  for (const bad of ['id="add"', 'id="bar-add"', 'application/ld+json', '>0₮']) assert.ok(!html.includes(bad), bad);
  assert.ok(!(await (await go('/shop?category=Beds')).text()).includes('>0₮'));
  assert.ok(r({ category: 'Beds' }).includes('woven-bed'));
  for (const q of [{ max: 9000000 }, { min: 1 }, { size: '180×200' }]) assert.ok(!r({ category: 'Beds', ...q }).includes('woven-bed'));
  for (const sort of ['low', 'high']) assert.ok(r({ category: 'Beds', sort }).indexOf('woven-bed') > r({ category: 'Beds', sort }).indexOf('navy-bed'));
  const both = catalog().filter((p) => ['woven-bed', 'navy-bed'].includes(p.slug)).map((p) => p.id);
  for (const [path, cookie] of [['/compare', `cmp=${both.join('.')}`], ['/wishlist', `wish=${both.join('.')}`], ['/', ''], ['/shop?category=Pillows', '']]) {
    const page = await go(path, { headers: { cookie } }); assert.equal(page.status, 200, path); assert.ok(!(await page.text()).includes('>0₮'), path);
  }
});

test('beds from the store keep their prices and leave unknown facts out', async () => {
  const prices = (slug) => Object.fromEntries(catalog().find((p) => p.slug === slug).variants.map((v) => [v.size, v.price]));
  assert.deepEqual(prices('navy-bed'), { '150×200': 2700000, '180×200': 2880000 });
  assert.deepEqual(prices('hybrid-bed'), { '100×200': 1350000, '120×200': 1450000, '150×200': 1550000, '180×200': 1650000 });
  assert.deepEqual(prices('split-headboard-bed'), { '150×200': 2850000, '180×200': 2950000 }); assert.deepEqual(prices('arch-bed'), { '150×200': 2850000, '180×200': 2950000 });
  assert.deepEqual(prices('gold-corner-bed'), { '150×200': 2590000, '180×200': 2690000 }); assert.deepEqual(prices('tufted-bed'), { '180×200': 3300000 });
  assert.deepEqual(prices('s302-bed'), { '150×200': 2511000, '180×200': 2691000 }); assert.deepEqual(prices('s262-bed'), { '180×200': 2240000 });
  assert.deepEqual(['leaf', 'tray', 'cone', 'hourglass'].map((n) => find(`${n}-table`).price), [220000, 220000, 330000, 330000]); assert.equal(find('air-pillow').price, 159000); assert.equal(find('mesh-pillow').price, 119000);
  assert.ok(catalog().find((p) => p.slug === 'latex-mattress').variants.every((v) => !v.old_price), 'Latex is at its normal price');
  assert.deepEqual(prices('latex-mattress'), { '150×200': 929000, '160×200': 979000, '180×200': 989000 });
  assert.deepEqual(prices('coolgel-mattress'), { '150×200': 1250000, '180×200': 1420000 });
  for (const p of catalog()) for (const v of p.variants) assert.ok(!v.old_price || v.old_price > v.price, `${p.slug} ${v.size}`);
  const html = await (await go('/product/navy-bed')).text();
  assert.ok(!html.includes('class="dims"') && !html.includes(t('No assembly needed')) && !html.includes(t('Warranty')));
  const mat = find('latex-mattress', '180×200'), withMat = (slug) => quote([find(slug, '180×200'), mat].map((v) => ({ id: v.id, qty: 1 }))).discount;
  assert.equal(withMat('navy-bed'), 0, 'sale prices are final: no extra discount');
  assert.equal(bundleDiscount([{ category: 'Beds', size: 'a', price: 500, qty: 1, with_mattress: 1 }, { category: 'Mattresses', size: 'a', price: 300, qty: 1 }], 10).discount, 0);
  const gift = await (await go('/product/blue-bed')).text();
  assert.ok(gift.includes(t('The price includes a mattress')) && !gift.includes('id="bundle"') && html.includes(t('The mattress is sold separately')));
});

test('pages state the replacement rule and no longer promise returns', async () => {
  const v = find('navy-bed');
  for (const [path, cookie] of [['/', ''], ['/product/navy-bed', ''], ['/delivery', ''], ['/faq', ''], ['/checkout', `cart=${v.id}x1`]]) {
    const html = await (await go(path, { headers: { cookie } })).text();
    assert.ok(path.startsWith('/product') ? html.includes(t('Arrives damaged? We replace it')) : html.includes('24 цагийн дотор'), path);
    assert.doesNotMatch(html, /14 хоног|48 цаг|буцаах боломжтой/, path);
  }
});
