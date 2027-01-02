import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import config from './config.js';
import { db, all, get, run, visible, UPLOADS } from './lib/db.js';
import { parseCart, quote, placeOrder, OrderError, search, recommend, orderNumber } from './lib/shop.js';
import { admin } from './lib/admin.js';
import { t } from './lib/util.js';
import * as S from './views/shop.js';
import { showroom } from './views/showroom.js';
import * as P from './views/info.js';

const PUBLIC = fileURLToPath(new URL('./public', import.meta.url));
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-src https://www.openstreetmap.org; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const SITE = process.env.SITE_URL?.replace(/\/$/, '');
const PROXY = process.env.TRUST_PROXY === '1';

class HttpError extends Error { constructor(status, text) { super(text); this.status = status; } }

// ---- rate limits: count per visitor and action, forgotten after 15 minutes ----
const hits = new Map();
setInterval(() => hits.clear(), 15 * 60e3).unref();
const throttle = (ip) => (name, max) => { const k = `${name} ${ip}`, n = (hits.get(k) || 0) + 1; hits.set(k, n); return n <= max; };

function sendFile(req, res, root, path) {
  let file;
  try { file = join(root, normalize(decodeURIComponent(path))); } catch { return false; }
  const type = TYPES[extname(file)];
  if (!file.startsWith(root + '/') || !type) return false;
  let st;
  try { st = statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const etag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', /\.(woff2|webp|jpg|png)$/.test(file) ? 'public, max-age=604800' : 'no-cache');
  if (req.headers['if-none-match'] === etag) { res.writeHead(304).end(); return true; }
  res.writeHead(200, { 'Content-Type': type + (/text|javascript/.test(type) ? '; charset=utf-8' : ''), 'Content-Length': st.size });
  if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
  return true;
}

const readBody = (req, max) => new Promise((ok, fail) => {
  const parts = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > max) { fail(new HttpError(413, 'That file is too large.')); req.resume(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts))); req.on('error', fail);
});

async function handle(req, res) {
  const url = new URL(req.url, 'http://x'), path = url.pathname, query = url.searchParams;
  const post = req.method === 'POST';
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
  res.setHeader('Content-Security-Policy', CSP); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const proto = PROXY && req.headers['x-forwarded-proto']?.split(',')[0] === 'https' ? 'https' : 'http';
  const origin = SITE || `${proto}://${req.headers.host}`;
  // Forms may only be sent from this site.
  if (post && req.headers.origin && new URL(req.headers.origin === 'null' ? 'null://' : req.headers.origin).host !== req.headers.host) throw new HttpError(403, 'Forbidden');

  if (!post) {
    if (/^\/(css|js|img|fonts)\//.test(path)) { if (sendFile(req, res, PUBLIC, path)) return; throw new HttpError(404, 'Not found'); }
    if (path.startsWith('/uploads/')) { if (sendFile(req, res, UPLOADS, path.slice(8))) return; throw new HttpError(404, 'Not found'); }
  }

  const cookies = Object.fromEntries((req.headers.cookie || '').split('; ').map((c) => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
  const secure = origin.startsWith('https:');
  const ids = (s, max) => [...new Set((s || '').split('.').map(Number).filter((n) => n > 0))].slice(0, max);
  const items = parseCart(cookies.cart);
  const ctx = { path, origin, wish: ids(cookies.wish, 100), cmp: ids(cookies.cmp, 4), cartCount: items.reduce((n, i) => n + i.qty, 0) };
  const limit = throttle((PROXY && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress);

  const send = (body, status = 200, type = 'text/html') => {
    let out = Buffer.from(String(body));
    const accept = req.headers['accept-encoding'] || '';
    res.setHeader('Vary', 'Accept-Encoding');
    if (!res.hasHeader('Cache-Control')) res.setHeader('Cache-Control', 'private, no-cache');
    if (out.length > 1000 && /\bbr\b/.test(accept)) { out = brotliCompressSync(out, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }); res.setHeader('Content-Encoding', 'br'); }
    else if (out.length > 1000 && /gzip/.test(accept)) { out = gzipSync(out); res.setHeader('Content-Encoding', 'gzip'); }
    res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Content-Length': out.length });
    res.end(req.method === 'HEAD' ? undefined : out);
  };
  const redirect = (to) => { res.writeHead(303, { Location: to }); res.end(); };
  const cookie = (name, value, age, http = true) => res.appendHeader('Set-Cookie', `${name}=${value}; Path=/; Max-Age=${age}; SameSite=${http ? 'Strict; HttpOnly' : 'Lax'}${secure ? '; Secure' : ''}`);
  const form = async () => new URLSearchParams((await readBody(req, 200_000)).toString('utf8'));
  const missing = () => send(P.message(ctx, t('Page not found'), t('This page has moved or never existed.')), 404);

  if (path === '/admin' || path.startsWith('/admin/')) {
    res.setHeader('Cache-Control', 'no-store');
    return (await admin({ method: req.method, path, query, cookies, form, body: (max) => readBody(req, max), throttle: limit }, { send, redirect, cookie })) === false ? missing() : undefined;
  }

  const REVIEW = 'SELECT r.*, p.name product, p.slug FROM reviews r JOIN products p ON p.id = r.product_id WHERE r.approved = 1 AND p.active';
  const m = /^\/product\/([^/]+)(\/review)?$/.exec(path);
  if (m) {
    let slug; try { slug = decodeURIComponent(m[1]); } catch { return missing(); }
    const p = visible().find((x) => x.slug === slug);
    if (!p) return missing();
    if (m[2]) {
      if (!post) return redirect(`/product/${m[1]}`);
      if (!limit('review', 10)) throw new HttpError(429, t('Too many tries. Please wait a few minutes.'));
      const f = await form(), rating = Number(f.get('rating')), author = (f.get('author') || '').trim().slice(0, 60), text = (f.get('text') || '').trim().slice(0, 1500);
      if (![1, 2, 3, 4, 5].includes(rating) || !author || text.length < 5) throw new HttpError(422, t('Please add a rating, your name and a few words.'));
      const digits = (s) => String(s || '').replace(/\D/g, '');
      const o = get("SELECT * FROM orders WHERE id = ? AND status != 'cancelled'", Number(digits(f.get('order')).slice(0, 9)) - 1000);
      const verified = o && digits(o.phone) === digits(f.get('phone')) && get('SELECT 1 FROM order_items WHERE order_id = ? AND product_id = ?', o.id, p.id) ? 1 : 0;
      run('INSERT INTO reviews (product_id,author,rating,text,verified,created) VALUES (?,?,?,?,?,?)', p.id, author, rating, text, verified, new Date().toISOString());
      return redirect(`/product/${m[1]}?sent#reviews`);
    }
    return send(S.product({ ...ctx, size: query.get('size') }, p, all(`${REVIEW} AND r.product_id = ? ORDER BY r.sample, r.id DESC LIMIT 50`, p.id), query.has('sent')));
  }

  const o = /^\/order\/([\w-]{20,30})$/.exec(path) && get('SELECT * FROM orders WHERE token = ?', path.slice(7));
  if (o) { res.setHeader('Referrer-Policy', 'no-referrer'); return send(S.order({ ...ctx, fresh: query.has('new') }, o, all('SELECT * FROM order_items WHERE order_id = ?', o.id))); }

  if (post) {
    if (path === '/checkout') {
      if (!limit('order', 20)) throw new HttpError(429, t('Too many tries. Please wait a few minutes.'));
      const f = Object.fromEntries(await form());
      try {
        const token = placeOrder(items, f);
        cookie('cart', '', 0, false);
        return redirect(`/order/${token}?new`);
      } catch (e) {
        if (!(e instanceof OrderError)) throw e;
        const q = quote(items, { delivery: f.delivery, assembly: f.assembly === '1' });
        return q.lines.length ? send(S.checkout(ctx, q, f, e.errors), 422) : redirect('/cart');
      }
    }
    if (path === '/contact') {
      if (!limit('message', 10)) throw new HttpError(429, t('Too many tries. Please wait a few minutes.'));
      const f = Object.fromEntries(await form()), v = (k, n) => (f[k] || '').trim().slice(0, n);
      if (!v('name', 120) || !v('contact', 120) || !v('text', 2000)) return send(P.contact(ctx, { f, error: t('Please fill in every field.') }), 422);
      run('INSERT INTO messages (name,contact,text,created) VALUES (?,?,?,?)', v('name', 120), v('contact', 120), v('text', 2000), new Date().toISOString());
      return redirect('/contact?sent');
    }
    return missing();
  }

  const pick = (list) => list.map((id) => visible().find((p) => p.id === id)).filter(Boolean);
  switch (path) {
    case '/': return send(S.home(ctx, all(`${REVIEW} AND (r.sample = 0 OR NOT EXISTS (SELECT 1 FROM reviews WHERE sample = 0 AND approved = 1)) ORDER BY r.rating DESC, r.id DESC LIMIT 3`)));
    case '/shop': return send(S.shop(ctx, search(query)));
    case '/finder': { const a = Object.fromEntries(query); return send(S.finder(ctx, a, recommend(a))); }
    case '/showroom': return send(showroom(ctx, query.get('m')));
    case '/cart': return send(S.cart(ctx, quote(items)));
    case '/checkout': {
      const q = quote(items, { delivery: query.get('delivery'), assembly: query.get('assembly') === '1' });
      return !q.lines.length || q.blocked ? redirect('/cart') : send(S.checkout(ctx, q, Object.fromEntries(query)));
    }
    case '/wishlist': return send(S.wishlist(ctx, pick(ctx.wish)));
    case '/compare': return send(S.compare(ctx, pick(ctx.cmp)));
    case '/size-guide': return send(P.sizeGuide(ctx));
    case '/about': return send(P.about(ctx));
    case '/contact': return send(P.contact(ctx, { sent: query.has('sent') }));
    case '/delivery': return send(P.delivery(ctx));
    case '/faq': return send(P.faq(ctx));
    case '/healthz': return send('ok', 200, 'text/plain');
    case '/robots.txt': return send(`User-agent: *\nDisallow: /admin\nDisallow: /order/\nDisallow: /checkout\nSitemap: ${origin}/sitemap.xml\n`, 200, 'text/plain');
    case '/sitemap.xml': return send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/shop', '/showroom', '/finder', '/size-guide', '/about', '/contact', '/delivery', '/faq', ...visible().map((p) => `/product/${encodeURIComponent(p.slug)}`)].map((u) => `<url><loc>${origin}${u}</loc></url>`).join('')}</urlset>`, 200, 'application/xml');
  }
  return missing();
}

export const server = createServer((req, res) => handle(req, res).catch((e) => {
  if (!e.status) console.error(e);
  if (res.headersSent) return res.destroy();
  res.writeHead(e.status || 500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.status ? e.message : t('Something went wrong. Please try again.'));
}));

const unset = [
  config.store.name === 'Store Name' && 'store name', config.store.city === 'Your City' && 'city', /^Showroom/.test(config.store.address) && 'address', /^\+00/.test(config.store.phone) && 'phone',
  /example\.com$/.test(config.store.email) && 'email', !config.store.map && 'map position (optional)', !config.chat.id && 'chat account', config.payments.bank.enabled && !config.payments.bank.details.some(([k]) => /^(банк|bank)$/i.test(k)) && 'bank name', config.payments.qr.enabled && !config.payments.qr.image && 'payment QR image',
].filter(Boolean);
const port = Number(process.env.PORT ?? 3000);
server.listen(port, process.env.HOST, () => {
  console.log(`Store running on http://localhost:${server.address().port}`);
  if (unset.length) console.log(`Still to fill in in config.js: ${unset.join(', ')}`);
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
