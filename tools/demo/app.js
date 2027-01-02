// Does in the browser what server.js does for the real store: turns an address into a page.
import config from '../config.js';
import { orders, orderItems, reviews, visible } from '../lib/db.js';
import { OrderError, parseCart, placeOrder, quote, recommend, search } from '../lib/shop.js';
import { t } from '../lib/util.js';
import * as S from '../views/shop.js';
import { showroom } from '../views/showroom.js';
import * as P from '../views/info.js';
import { cookies, place } from './state.js';

document.documentElement.style.setProperty('--accent', config.accent);
document.documentElement.dataset.unit = config.unit;

const ids = (s) => (s || '').split('.').map(Number).filter(Boolean);
const pick = (list) => list.map((id) => visible().find((p) => p.id === id)).filter(Boolean);

function render(address) {
  const { pathname: path, searchParams: query } = new URL(address, 'https://demo.invalid');
  const items = parseCart(cookies.cart);
  const ctx = { path, origin: '', wish: ids(cookies.wish), cmp: ids(cookies.cmp), cartCount: items.reduce((n, i) => n + i.qty, 0) };
  const product = path.startsWith('/product/') && visible().find((p) => p.slug === path.slice(9));
  if (product) return S.product({ ...ctx, size: query.get('size') }, product, reviews.filter((r) => r.slug === product.slug), query.has('sent'));
  const order = path.startsWith('/order/') && orders.find((o) => o.token === path.slice(7));
  if (order) return S.order({ ...ctx, fresh: true }, order, orderItems.filter((i) => i.order_id === order.id));
  switch (path) {
    case '/': return S.home(ctx, reviews);
    case '/shop': return S.shop(ctx, search(query));
    case '/showroom': return showroom(ctx, query.get('m'));
    case '/finder': { const a = Object.fromEntries(query); return S.finder(ctx, a, recommend(a)); }
    case '/checkout': { const q = quote(items, { delivery: query.get('delivery'), assembly: query.get('assembly') === '1' }); if (q.lines.length && !q.blocked) return S.checkout(ctx, q, Object.fromEntries(query)); }
    // falls through: nothing to check out yet
    case '/cart': return S.cart({ ...ctx, path: '/cart' }, quote(items));
    case '/wishlist': return S.wishlist(ctx, pick(ctx.wish));
    case '/compare': return S.compare(ctx, pick(ctx.cmp));
    case '/size-guide': return P.sizeGuide(ctx);
    case '/about': return P.about(ctx);
    case '/contact': return P.contact(ctx, { sent: query.has('sent') });
    case '/delivery': return P.delivery(ctx);
    case '/faq': return P.faq(ctx);
  }
  return P.message(ctx, t('Page not found'), t('This page has moved or never existed.'));
}

// Pictures sit beside this page rather than at the root of a domain.
const local = (html) => String(html).replace(/((?:src|srcset|data-src)="|, )\/img\//g, '$1public/img/');
/** Used by site.js in place of fetch(). */
export const fetchPage = async (address) => ({ text: async () => local(render(address)) });

let site;
async function show(html, top = true) {
  const doc = new DOMParser().parseFromString(local(html), 'text/html');
  const note = doc.createElement('p'); note.className = 'demo-note'; note.textContent = 'Демо хувилбар. Захиалга, захиас илгээгдэхгүй, Dune, Pebble, Meadow-оос бусад бараа, үнэ жишээ.';
  doc.body.prepend(note);
  document.body.className = doc.body.className;
  document.body.replaceChildren(...doc.body.childNodes);
  if (top) scrollTo({ top: 0, behavior: 'instant' });
  if (site) site.setup(); else site = await import('../public/js/site.js');
}

// The link's #name can only hold letters, digits and hyphens, so addresses are mapped to names.
const names = new Map();
const nameOf = (address) => {
  const name = address === '/' ? 'home' : address.replace(/^\/|category=/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '').toLowerCase().slice(0, 80);
  names.set(name, address); return name;
};
['/', '/shop', '/showroom', '/finder', '/cart', '/checkout', '/wishlist', '/compare', '/size-guide', '/about', '/contact', '/delivery', '/faq', ...['Mattresses', 'Beds', 'Sofas', 'Wardrobes', 'Tables', 'Chairs'].map((c) => `/shop?category=${c}`), ...visible().flatMap((p) => [`/product/${p.slug}`, `/showroom?m=${p.slug}`])].forEach(nameOf);
function go(address) {
  const name = nameOf(address);
  if (location.hash.slice(1) === name) open(address); else location.hash = name;
}
const open = (address) => { place.href = address; return show(render(address)); };
addEventListener('hashchange', () => { const a = names.get(location.hash.slice(1) || 'home'); if (a) open(a); });

document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]'), href = a?.getAttribute('href');
  if (!href || e.ctrlKey || e.metaKey) return;
  if (href.startsWith('/')) { e.preventDefault(); go(href); }
  else if (href.startsWith('#')) { e.preventDefault(); document.querySelector(href)?.scrollIntoView(); }
});
document.addEventListener('submit', (e) => {
  if (e.defaultPrevented) return; // site.js dealt with it
  e.preventDefault();
  const form = e.target, data = new URLSearchParams(new FormData(form)), action = form.getAttribute('action');
  if (form.method !== 'post') return go(`${action}?${data}`);
  if (action === '/contact') return go('/contact?sent');
  if (action.endsWith('/review')) return go(action.replace('/review', '?sent'));
  const f = Object.fromEntries(data), items = parseCart(cookies.cart);
  try { const token = placeOrder(items, f); cookies.cart = ''; go(`/order/${token}`); } catch (err) {
    if (!(err instanceof OrderError)) throw err;
    show(S.checkout({ path: '/checkout', origin: '', wish: ids(cookies.wish), cmp: ids(cookies.cmp), cartCount: items.length }, quote(items, { delivery: f.delivery, assembly: f.assembly === '1' }), f, err.errors));
  }
});
// Not awaited: site.js imports this file, so waiting here would wait forever.
open(names.get(location.hash.slice(1)) || '/');
