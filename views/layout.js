import config from '../config.js';
import { html, raw, t, money, json } from '../lib/util.js';
import { CATEGORIES } from '../lib/seed.js';
import { visible } from '../lib/db.js';

const { store } = config;
const I = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  heart: '<path d="M12 20S4 15.2 4 9.4A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.4C20 15.2 12 20 12 20Z"/>',
  bag: '<path d="M5 8.5h14l-1 11.5H6zM8.5 8.5V7a3.5 3.5 0 0 1 7 0v1.5"/>',
  left: '<path d="m14.5 5-7 7 7 7"/>', right: '<path d="m9.5 5 7 7-7 7"/>', turnl: '<path d="M4 5v5h5M4.5 10a8 8 0 1 1-.4 4"/>', turnr: '<path d="M20 5v5h-5M19.500 10a8 8 0 1 0 .4 4"/>',
  menu: '<path d="M4 8h16M4 16h16"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  scale: '<rect x="4" y="5" width="6.5" height="14"/><rect x="13.5" y="5" width="6.5" height="14"/>',
  chat: '<path d="M4 5h16v11.5H11L6.5 20v-3.5H4z"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
export const icon = (n) => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`);

/** Categories with something in them. */
export const categories = () => CATEGORIES.filter((c) => visible().some((p) => p.category === c));

/** The price line, or a plain "ask" for goods whose price the store has not given yet. */
export const priceText = (p) => (p.ask ? t('Ask for the price') : p.varies ? t('from {price}', { price: money(p.price) }) : money(p.price));

export const picture = (src, alt, sizes, cls = '', eager = false) => {
  const gen = /^\/img\/products\/[\w-]+\.webp$/.test(src || '');
  const [w, h] = /-\d\.webp$/.test(src || '') ? [1200, 675] : [960, 960];
  return src ? html`<img src="${src}" ${gen && html`srcset="${src.replace('.webp', '-sm.webp')} 480w, ${src} ${w}w" sizes="${sizes}"`} alt="${alt}" width="${w}" height="${h}" class="${cls}" ${eager ? 'fetchpriority=high' : 'loading=lazy'} decoding="async">`
    : html`<div class="noimg ${cls}">${t('Photo coming soon')}</div>`;
};

export const chatUrl = () => {
  const { type, id } = config.chat;
  if (!id) return '/contact';
  if (/^https:\/\//.test(id)) return id;
  return type === 'messenger' ? `https://m.me/${encodeURIComponent(id)}` : `https://wa.me/${String(id).replace(/\D/g, '')}`;
};

export const card = (p, ctx) => {
  const main = p.images.find((i) => p.shown && i.color === p.shown) || p.images[0];
  const v = p.variants.find((x) => x.price === p.price && x.old_price > x.price);
  const wished = ctx.wish.includes(p.id), compared = ctx.cmp.includes(p.id);
  return html`<article class="card">
    <a class="card-link" href="/product/${p.slug}">
      <div class="card-img">${picture(main?.src, p.name, '(min-width:900px) 25vw, 50vw')}</div>
      <h3>${p.name}</h3><p class="muted">${p.tagline}</p>
      <p class="price">${priceText(p)}${v && html` <s>${money(v.old_price)}</s>`}</p>
    </a>
    <div class="swatches" aria-label="${t('Colors')}">${p.colors.length > 1 && p.colors.map((c) => html`<span style="--c:${c.hex}" title="${c.name}"></span>`)}</div>
    <button class="ico on-img" data-toggle="wish" data-id="${p.id}" aria-pressed="${String(wished)}" aria-label="${t('Save {name} to wishlist', { name: p.name })}">${icon('heart')}</button>
    <button class="cmp" data-toggle="cmp" data-id="${p.id}" aria-pressed="${String(compared)}">${icon('scale')}<span>${t('Compare')}</span></button>
  </article>`;
};
export const grid = (items, ctx) => html`<div class="grid">${items.map((p) => card(p, ctx))}</div>`;

export const clientStrings = () => ({
  added: t('Added to cart'), view: t('View cart'), full: t('You can compare up to 4 products. Remove one first.'), soldout: t('Sold out'), add: t('Add to cart'),
  saved: t('Saved to your wishlist'), cmp: t('Added to comparison'), cmpView: t('Compare now'), wishView: t('View wishlist'), fail: t('That did not work. Check your connection and try again.'),
});

export function layout(ctx, { title, description = '', main, head = '', cls = '' }) {
  const full = title ? `${title} | ${store.name}` : `${store.name}: ${t('beds and mattresses in {city}', { city: store.city })}`;
  const url = ctx.origin + ctx.path;
  return html`<!doctype html>
<html lang="${config.language}" data-unit="${config.unit}" style="--accent:${config.accent}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${full}</title><meta name="description" content="${description}"><meta name="theme-color" content="#f5f2ed">
<link rel="canonical" href="${url}"><meta property="og:title" content="${full}"><meta property="og:description" content="${description}">
<meta property="og:image" content="${ctx.origin}${ctx.ogImage || '/img/products/leather-bed-1.webp'}">
<link rel="icon" href="/img/icon.svg" type="image/svg+xml"><link rel="preload" href="/fonts/geologica-${['mn', 'ru', 'kk', 'uk', 'bg'].includes(config.language) ? 'cyrillic' : 'latin'}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css"><script type="module" src="/js/site.js"></script>${head}
</head>
<body class="${cls}">
<a class="skip" href="#main">${t('Skip to content')}</a>
<header class="top"><div class="wrap bar">
  <details class="menu"><summary aria-label="${t('Menu')}">${icon('menu')}</summary>
    <nav aria-label="${t('Menu')}">${categories().map((c) => html`<a href="/shop?category=${c}">${t(c)}</a>`)}
      <a class="sub" href="/showroom">${t('3D showroom')}</a><a class="sub" href="/finder">${t('Mattress finder')}</a><a class="sub" href="/size-guide">${t('Size guide')}</a><a class="sub" href="/about">${t('About us')}</a><a class="sub" href="/contact">${t('Contact')}</a><a class="sub" href="/faq">${t('Questions')}</a></nav></details>
  <a class="logo" href="/">${store.logo || store.name}</a>
  <nav class="wide" aria-label="${t('Categories')}">${categories().map((c) => html`<a href="/shop?category=${c}" ${ctx.category === c && 'aria-current=page'}>${t(c)}</a>`)}<a href="/showroom" ${ctx.path === '/showroom' && 'aria-current=page'}>${t('3D showroom')}</a><a href="/finder" ${ctx.path === '/finder' && 'aria-current=page'}>${t('Mattress finder')}</a></nav>
  <div class="tools" id="tools">
    <details class="find"><summary class="ico" aria-label="${t('Search')}">${icon('search')}</summary>
      <form action="/shop" role="search"><input type="search" name="q" aria-label="${t('Search')}" placeholder="${t('Search beds and mattresses…')}" value="${ctx.q || ''}"><button class="btn">${t('Search')}</button></form></details>
    <a class="ico" href="/wishlist" aria-label="${t('Wishlist, {n} items', { n: ctx.wish.length })}">${icon('heart')}${ctx.wish.length > 0 && html`<b>${ctx.wish.length}</b>`}</a>
    <a class="ico" href="/cart" aria-label="${t('Cart, {n} items', { n: ctx.cartCount })}">${icon('bag')}${ctx.cartCount > 0 && html`<b>${ctx.cartCount}</b>`}</a>
  </div>
</div></header>
<main id="main">${main}</main>
<footer><div class="wrap foot">
  <div><p class="logo">${store.name}</p><p>${store.address}<br>${store.city}</p><p><a href="tel:${store.phone.replace(/[^+\d]/g, '')}">${store.phone}</a>${store.email && html`<br><a href="mailto:${store.email}">${store.email}</a>`}</p></div>
  <nav aria-label="${t('Shop')}"><h2>${t('Shop')}</h2>${categories().map((c) => html`<a href="/shop?category=${c}">${t(c)}</a>`)}</nav>
  <nav aria-label="${t('Help')}"><h2>${t('Help')}</h2><a href="/showroom">${t('3D showroom')}</a><a href="/finder">${t('Mattress finder')}</a><a href="/size-guide">${t('Size guide')}</a><a href="/compare">${t('Compare products')}</a><a href="/delivery">${t('Delivery and replacement')}</a><a href="/faq">${t('Questions')}</a></nav>
  <nav aria-label="${t('Store')}"><h2>${t('Store')}</h2><a href="/about">${t('About us')}</a><a href="/contact">${t('Contact')}</a>${store.hours.map(([d, h]) => html`<p>${t(d)}<br>${h}</p>`)}</nav>
</div></footer>
${!['/checkout', '/cart'].includes(ctx.path) && html`<a class="chat" href="${chatUrl()}" ${config.chat.id && 'target=_blank rel=noopener'}>${icon('chat')}<span>${t('Chat with us')}</span></a>`}
<div id="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="strings">${json(clientStrings())}</script>
</body></html>`;
}
