import { randomUUID } from 'node:crypto';
import config from '../config.js';
import { html, raw, t, money, date, json } from '../lib/util.js';
import { categories, layout, picture, grid, icon, priceText, chatUrl } from './layout.js';
import { FIRMNESS, ORDER_STATUS, orderNumber, related } from '../lib/shop.js';
import { visible } from '../lib/db.js';
import { SHOWROOM } from '../lib/showroom.js';
import { dimsSvg } from '../public/js/dims.js';

const { store } = config;
const pct = config.bundlePercent;
const stars = (n) => html`<span class="stars" role="img" aria-label="${t('{n} out of 5', { n })}">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const review = (r) => html`<figure class="review">${stars(r.rating)}<blockquote>${r.text}</blockquote><figcaption>${r.author}${r.product && html`, <a href="/product/${r.slug}">${r.product}</a>`}
  ${r.verified ? html`<span class="tag">${t('Verified purchase')}</span>` : ''}</figcaption></figure>`;
const hours = () => html`<dl class="hours">${store.hours.map(([d, h]) => html`<div><dt>${t(d)}</dt><dd>${h}</dd></div>`)}</dl>`;
const maxWarranty = (items) => Math.max(0, ...items.map((p) => p.warranty_years));

export const home = (ctx, reviews) => {
  const items = visible();
  const best = items.filter((p) => p.best_seller).slice(0, 8);
  const promo = items.filter((p) => SHOWROOM[p.slug]);
  const cats = categories().map((c) => ({ c, p: items.find((p) => p.category === c && p.best_seller) || items.find((p) => p.category === c) })).filter((x) => x.p?.images.length);
  return layout(ctx, {
    description: t('Beds and mattresses with delivery. Order online or visit our showroom in {city}.', { city: store.city }),
    main: html`
<section class="wrap hero"><div class="hero-text"><h1>${t('Your bed and mattress from one place')}</h1>
  <p>${t('Pick a bed, add a mattress in the same size, and try both in our showroom in {city}.', { city: store.city })}</p>
  <div class="row"><a class="btn" href="/shop?category=Beds">${t('Choose a bed')}</a><a class="btn ghost" href="/finder">${t('Find my mattress')}</a></div></div>
  ${picture('/img/products/leather-bed-1.webp', t('Beige leather bed with a tall rounded headboard'), '(min-width:900px) 60vw, 100vw', '', true)}</section>
${cats.length > 0 && html`<section class="wrap"><h2>${t('Shop by category')}</h2><div class="cats">${cats.map(({ c, p }) => html`<a href="/shop?category=${c}">${picture(p.images[0]?.src, '', '(min-width:900px) 33vw, 50vw')}<span>${t(c)}</span></a>`)}</div></section>`}
${best.length > 0 && html`<section class="wrap"><div class="head"><h2>${t('Our picks')}</h2><a href="/shop">${t('See everything')}</a></div>${grid(best, ctx)}</section>`}
${promo.length > 0 && html`<section class="wrap split promo3d"><a href="/showroom" tabindex="-1" aria-hidden="true">${picture(promo[0].images[0]?.src, '', '(min-width:900px) 45vw, 100vw')}</a><div><h2>${t('Look inside our mattresses')}</h2><p>${t('Turn them around, open the layers and press the surface. {names} are ready in 3D.', { names: promo.map((p) => p.name.replace(/ матрас$/, '')).join(', ') })}</p><a class="btn" href="/showroom">${t('Open the 3D showroom')}</a></div></section>`}
<section class="band"><div class="wrap finder-promo"><div><h2>${t('Not sure which mattress?')}</h2><p>${t('Tell us how you sleep, what feels good and what you want to spend. Four questions, three suggestions.')}</p><a class="btn light" href="/finder">${t('Start the mattress finder')}</a></div>
  <ol class="scale" aria-label="${t('Firmness')}">${Object.entries(FIRMNESS).map(([n, l]) => html`<li style="--n:${n}"><span>${t(l)}</span></li>`)}</ol></div></section>
<section class="wrap split why"><div>${picture('/img/products/navy-bed-1.webp', t('Dark blue bed with a curved headboard'), '(min-width:900px) 45vw, 100vw')}</div><div><h2>${t('Why buy from us')}</h2><dl>
  <dt>${t('Try before you buy')}</dt><dd>${t('Lie down on the beds and mattresses in our showroom in {city}.', { city: store.city })}</dd>
  <dt>${t('We carry it in')}</dt><dd>${t('Choose delivery to your room at checkout. You see the fee before you order.')}</dd>
  ${maxWarranty(items) > 0 && html`<dt>${t('Up to {n} years of warranty', { n: maxWarranty(items) })}</dt><dd>${t('Every product page shows how long that item is covered.')}</dd>`}
  <dt>${t('Arrives damaged? We replace it')}</dt><dd><a href="/delivery">${t('Send us a photo within {n} hours', { n: config.damageHours })}</a></dd></dl></div></section>
${reviews.length > 0 && html`<section class="wrap"><h2>${t('What customers say')}</h2><div class="reviews">${reviews.map(review)}</div></section>`}
<section class="wrap split showroom"><div><h2>${t('Visit the showroom')}</h2><p>${store.address}<br>${store.city}</p>${hours()}<div class="row"><a class="btn" href="/contact">${t('Get directions')}</a><a class="btn ghost" href="tel:${store.phone.replace(/[^+\d]/g, '')}">${t('Call {phone}', { phone: store.phone })}</a></div></div><div>${picture('/img/products/cube-bed-1.webp', t('Upholstered bed with large square cushions'), '(min-width:900px) 45vw, 100vw')}</div></section>` });
};

export const shop = (ctx, { f, facets, items }) => {
  const check = (name, value, label, extra) => html`<label class="check"><input type="checkbox" name="${name}" value="${value}" ${f[name].includes(String(value)) && 'checked'}>${extra}<span>${label}</span></label>`;
  const group = (title, body) => html`<fieldset><legend>${title}</legend>${body}</fieldset>`;
  const active = f.size.length + f.material.length + f.color.length + f.firmness.length + (f.min ? 1 : 0) + (f.max ? 1 : 0);
  const title = f.q ? t('Results for “{q}”', { q: f.q }) : f.category ? t(f.category) : t('All products');
  const hex = { White: '#f4f2ee', Beige: '#d3c6b0', Grey: '#9c978f', Black: '#2b2826', 'Light wood': '#d0ad7c', 'Dark wood': '#6b4630', Green: '#5d6b57', Blue: '#a8b1b2', Red: '#63303d', Orange: '#9d5a3c', Brown: '#7a6248' };
  const clear = '/shop?' + new URLSearchParams(Object.entries({ q: f.q, category: f.category }).filter(([, v]) => v));
  return layout({ ...ctx, category: f.category, q: f.q }, { title, description: t('Shop {what}. Filter by size, price, material and color.', { what: title }), main: html`
<div class="wrap page"><h1>${title}</h1>
<nav class="chips" aria-label="${t('Categories')}"><a href="/shop" ${!f.category && 'aria-current=page'}>${t('All')}</a>${categories().map((c) => html`<a href="/shop?category=${c}" ${f.category === c && 'aria-current=page'}>${t(c)}</a>`)}</nav>
<form class="shop" action="/shop" id="filters" data-auto>
  ${f.category && html`<input type="hidden" name="category" value="${f.category}">`}${f.q && html`<input type="hidden" name="q" value="${f.q}">`}
  <details class="filters" ${ctx.filtersOpen && 'open'}><summary class="btn ghost">${t('Filter')}${active > 0 && ` (${active})`}</summary><div>
    ${group(t('Price ({currency})', { currency: config.currency }), html`<div class="minmax"><label>${t('From')}<input type="number" name="min" min="0" inputmode="numeric" value="${f.min || ''}"></label><label>${t('To')}<input type="number" name="max" min="0" inputmode="numeric" value="${f.max || ''}"></label></div>`)}
    ${facets.size.length > 1 && group(t('Size'), facets.size.map((s) => check('size', s, s)))}
    ${facets.firmness.length > 1 && group(t('Firmness'), facets.firmness.map((n) => check('firmness', n, t(FIRMNESS[n]))))}
    ${facets.material.length > 1 && group(t('Material'), facets.material.map((m) => check('material', m, t(m))))}
    ${facets.color.length > 1 && group(t('Color'), facets.color.map((c) => check('color', c, t(c), html`<i class="dot" style="--c:${hex[c] || '#999'}"></i>`)))}
    <button class="btn nojs">${t('Apply')}</button>${active > 0 && html`<a href="${clear}">${t('Clear filters')}</a>`}</div></details>
  <div class="results"><div class="head"><p role="status">${items.length === 1 ? t('1 product') : t('{n} products', { n: items.length })}</p>
    <label class="sort">${t('Sort')} <select name="sort">${[['', t('Our picks')], ['low', t('Price, low to high')], ['high', t('Price, high to low')], ['new', t('Newest')]].map(([v, l]) => html`<option value="${v}" ${f.sort === v && 'selected'}>${l}</option>`)}</select></label></div>
  ${items.length ? grid(items, ctx) : html`<div class="empty"><p>${f.q ? t('Nothing matches “{q}” with these filters.', { q: f.q }) : t('Nothing matches these filters.')}</p><a class="btn" href="${active ? clear : '/shop'}">${active ? t('Clear filters') : t('See all products')}</a></div>`}</div>
</form></div>` });
};

// From the store's own leaflets: how every mattress is packed, and how the pocket springs are made.
const arrival = (p) => html`<section class="arrival"><figure><img src="/img/info/rolled.webp" alt="${t('A rolled mattress and its box')}" width="630" height="790" loading="lazy"><figcaption><h2>${t('It comes in a box')}</h2><p>${t('The mattress is pressed, rolled and packed in a compact box, so it is easy to carry up the stairs. Open it and it goes back to its own shape by itself.')}</p></figcaption></figure>
  ${p.material === 'Тусгаарлагдсан пүрш' && html`<figure><img src="/img/info/springs.webp" alt="${t('Three steel springs')}" width="700" height="550" loading="lazy"><figcaption><h2>${t('Springs that keep their height')}</h2><p>${t('Each spring is carbon steel, hardened several times, and sits in its own pocket. It returns to its original height after you get up.')}</p></figcaption></figure>`}</section>`;

export const product = (ctx, p, reviews, sent) => {
  const first = p.variants.find((v) => v.size === ctx.size && (v.stock > 0 || p.made_to_order)) || p.variants.find((v) => v.stock > 0 && v.size === '160×200') || p.variants.find((v) => v.stock > 0) || p.variants[0] || { price: 0, size: '' };
  const sizes = [...new Set(p.variants.map((v) => v.size))];
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const sleeping = p.category === 'Mattresses' || p.category === 'Beds';
  const partnerCat = p.category === 'Beds' ? 'Mattresses' : 'Beds';
  const partners = sleeping && !p.ask && !p.with_mattress ? visible().filter((x) => x.category === partnerCat && !x.with_mattress).flatMap((x) => x.variants.filter((v) => v.stock > 0 || x.made_to_order).map((v) => ({ id: v.id, size: v.size, price: v.price, label: `${x.name}${x.colors.length > 1 ? `, ${v.color}` : ''}`, best: x.best_seller }))).sort((a, b) => b.best - a.best) : [];
  const gallery = [...p.images].sort((a, b) => (b.color === first.color) - (a.color === first.color));
  const data = { id: p.id, made: p.made_to_order, lead: [p.lead_min, p.lead_max], madeLead: config.madeToOrderDays, currency: config.currency, priceFormat: config.priceFormat, lang: config.language, pct,
    // How many are left stays private: the page only learns whether there are any.
    variants: p.variants.map((v) => ({ ...v, stock: v.stock > 0 ? 1 : 0 })), partners, text: { in: t('In stock'), made: t('Made to order'), out: t('Sold out in this size and color'), days: p.lead_max || p.made_to_order ? t('Delivered in {a} to {b} days') : '', dims: t('Width {w} cm, depth {d} cm, height {h} cm'), dims2: t('Width {w} cm, depth {d} cm') } };
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, category: p.category, image: p.images.map((i) => ctx.origin + i.src),
    offers: { '@type': 'AggregateOffer', priceCurrency: config.currency, lowPrice: p.price, highPrice: Math.max(...p.variants.map((v) => v.price)), offerCount: p.variants.length, availability: `https://schema.org/${p.made_to_order || p.stock ? 'InStock' : 'OutOfStock'}` },
    ...(reviews.length && { aggregateRating: { '@type': 'AggregateRating', ratingValue: avg.toFixed(1), reviewCount: reviews.length } }) };
  const call = html`<a class="btn ghost" href="tel:${store.phone.replace(/[^+\d]/g, '')}">${t('Call {phone}', { phone: store.phone })}</a>`;
  const ask = html`<a class="btn grow" href="${chatUrl()}" ${config.chat.id && 'target=_blank rel=noopener'}>${t('Ask for the price')}</a>`;
  const keep = html`<button type="button" class="ico box" data-toggle="wish" data-id="${p.id}" aria-pressed="${String(ctx.wish.includes(p.id))}" aria-label="${t('Save {name} to wishlist', { name: p.name })}">${icon('heart')}</button>
    <button type="button" class="ico box" data-toggle="cmp" data-id="${p.id}" aria-pressed="${String(ctx.cmp.includes(p.id))}" aria-label="${t('Compare {name}', { name: p.name })}">${icon('scale')}</button>`;
  const assembly = p.assembly_fee ? t('Assembly for {price}, optional', { price: money(p.assembly_fee) }) : ['Mattresses', 'Pillows'].includes(p.category) ? t('No assembly needed') : '';
  const radios = (name, values, current, labelOf) => values.map((v) => html`<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === current && 'checked'}>${labelOf(v)}</label>`);
  return layout({ ...ctx, category: p.category, ogImage: p.images[0]?.src }, { title: p.name, description: p.tagline, cls: 'has-buy', head: !p.ask && html`<script type="application/ld+json">${json(ld)}</script>`, main: html`
<div class="wrap page"><nav class="crumbs" aria-label="${t('Breadcrumb')}"><a href="/shop">${t('Shop')}</a> / <a href="/shop?category=${p.category}">${t(p.category)}</a></nav>
<div class="pdp"><div class="gallery"><div class="main-img" id="main-img">${picture(gallery[0]?.src, p.name, '(min-width:900px) 55vw, 100vw', '', true)}</div>
  <div class="thumbs" ${gallery.length < 2 && 'hidden'}>${gallery.map((g, i) => html`<button data-src="${g.src}" data-color="${g.color || ''}" aria-label="${g.color ? t('Photo in {color}', { color: g.color }) : t('Photo {n}', { n: i + 1 })}" ${i === 0 && 'aria-current=true'}>${picture(g.src, '', '90px')}</button>`)}</div>
  ${SHOWROOM[p.slug] && html`<a class="btn ghost to-3d" href="/showroom?m=${p.slug}">${t('Explore it in 3D')}</a>`}</div>
<form class="buy" id="buy" action="/cart"><h1>${p.name}</h1><p class="lead">${p.tagline}</p>
  ${reviews.length > 0 && html`<p><a href="#reviews">${stars(Math.round(avg))} ${avg.toFixed(1)} (${reviews.length})</a></p>`}
  ${p.ask ? html`<p class="price big">${t('Ask for the price')}</p><p>${t('The price and sizes are not on the site yet. Write or call and we will tell you.')}</p><div class="row">${ask}${keep}</div><div class="row">${call}</div>` : html`<p class="price big" aria-live="polite"><span id="price">${money(first.price)}</span> <s id="old">${first.old_price > first.price && money(first.old_price)}</s></p>
  <fieldset><legend>${t('Size')}${sleeping && html` <a href="/size-guide">${t('Size guide')}</a>`}</legend><div class="opts">${radios('size', sizes, first.size, (s) => html`<span>${s}</span>`)}</div></fieldset>
  <fieldset ${p.colors.length < 2 && 'hidden'}><legend>${t('Color')}: <b id="color-name">${first.color}</b></legend><div class="opts colors">${radios('color', p.colors.map((c) => c.name), first.color, (c) => html`<span style="--c:${p.colors.find((x) => x.name === c).hex}"><em>${c}</em></span>`)}</div></fieldset>
  <p class="stock" id="stock" aria-live="polite"></p>
  <div class="row"><button class="btn grow" id="add">${t('Add to cart')}</button>
    ${keep}</div>`}
  ${partners.length > 0 && html`<div class="bundle" id="bundle"><h2>${p.category === 'Beds' ? (pct ? t('Add a mattress, save {n}% on both', { n: pct }) : t('Add a mattress in the same size')) : pct ? t('Add a bed, save {n}% on both', { n: pct }) : t('Add a bed in the same size')}</h2>
    <label>${p.category === 'Beds' ? t('Mattress') : t('Bed')} <select id="partner"></select></label><p class="price"><span id="bundle-price"></span> <s id="bundle-old"></s></p><button type="button" class="btn ghost" id="add-bundle">${t('Add both to cart')}</button></div>`}
  <ul class="ticks">${p.category === 'Beds' && !p.ask && html`<li>${icon('check')}${p.with_mattress ? t('The price includes a mattress') : t('The mattress is sold separately')}</li>`}${p.warranty_years > 0 && html`<li>${icon('check')}${p.warranty_years === 1 ? t('1 year of warranty') : t('{n} years of warranty', { n: p.warranty_years })}</li>`}${assembly && html`<li>${icon('check')}${assembly}</li>`}<li>${icon('check')}<a href="/delivery">${t('Arrives damaged? We replace it')}</a></li></ul>
</form></div>
<section class="facts"><div><h2>${t('About this product')}</h2><p>${p.description}</p>
  <dl class="spec">${p.materials && html`<div><dt>${t('Materials')}</dt><dd>${p.materials}</dd></div>`}${p.category === 'Beds' && !p.ask && !first.width && html`<div><dt>${t('Mattress size')}</dt><dd>${sizes.join(', ')} ${config.unit}</dd></div>`}${p.firmness && html`<div><dt>${t('Firmness')}</dt><dd><span class="meter" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => html`<i class="${n === p.firmness ? 'on' : ''}"></i>`)}</span> ${t(FIRMNESS[p.firmness])}</dd></div>`}
  ${p.warranty_years > 0 && html`<div><dt>${t('Warranty')}</dt><dd>${p.warranty_years === 1 ? t('1 year') : t('{n} years', { n: p.warranty_years })}</dd></div>`}</dl></div>
  <div ${!first.width && 'hidden'}><h2>${t('Dimensions')}</h2><div id="dims">${first.width > 0 && raw(dimsSvg(first.width, first.depth, first.height, t(first.height ? 'Width {w} cm, depth {d} cm, height {h} cm' : 'Width {w} cm, depth {d} cm', { w: first.width, d: first.depth, h: first.height }), config.unit))}</div></div></section>
${p.category === 'Mattresses' && arrival(p)}
<section id="reviews"><h2>${t('Reviews')}</h2>${reviews.length ? html`<div class="reviews">${reviews.map(review)}</div>` : html`<p class="muted">${t('No reviews yet. Be the first to share what you think.')}</p>`}
  ${sent ? html`<p class="ok" role="status">${t('Thank you. Your review will appear once we have read it.')}</p>` : html`<details class="write"><summary class="btn ghost">${t('Write a review')}</summary><form method="post" action="/product/${p.slug}/review" class="form">
    <fieldset class="rate"><legend>${t('Your rating')}</legend>${[1, 2, 3, 4, 5].map((n) => html`<label class="opt"><input type="radio" name="rating" value="${n}" required><span>${n} ★</span></label>`)}</fieldset>
    <label>${t('Your name')}<input name="author" required maxlength="60" autocomplete="name"></label><label>${t('Your review')}<textarea name="text" required minlength="5" maxlength="1500" rows="4"></textarea></label>
    <div class="two"><label>${t('Order number (optional)')}<input name="order" inputmode="numeric" maxlength="12"></label><label>${t('Phone used for the order')}<input name="phone" type="tel" maxlength="30"></label></div><button class="btn">${t('Send review')}</button></form></details>`}</section>
<section><h2>${t('Goes well with')}</h2>${grid(related(p), ctx)}</section></div>
${p.ask ? html`<div class="buybar"><b>${t('Ask for the price')}</b><a class="btn" href="${chatUrl()}" ${config.chat.id && 'target=_blank rel=noopener'}>${t('Chat with us')}</a></div>` : html`<div class="buybar"><span><b id="bar-price">${money(first.price)}</b><small id="bar-size">${first.size}</small></span><button class="btn" form="buy" id="bar-add">${t('Add to cart')}</button></div>
<script type="application/json" id="product">${json(data)}</script>`}` });
};

const summary = (q, { full } = {}) => html`<dl class="sum"><div><dt>${t('Subtotal')}</dt><dd>${money(q.subtotal)}</dd></div>
  ${q.discount > 0 && html`<div class="save"><dt>${t('Bed and mattress offer, {n}% off', { n: pct })}</dt><dd>−${money(q.discount)}</dd></div>`}
  ${full && html`<div><dt>${t('Delivery')}</dt><dd>${!q.option ? t('Choose below') : q.deliveryFee ? money(q.deliveryFee) : t('Free')}</dd></div>`}
  ${q.assemblyFee > 0 && html`<div><dt>${t('Assembly')}</dt><dd>${money(q.assemblyFee)}</dd></div>`}
  <div class="total"><dt>${full ? t('Total') : t('Total before delivery')}</dt><dd>${money(q.total)}</dd></div></dl>`;

export const cart = (ctx, q) => {
  const sizesWith = (c) => q.lines.filter((l) => l.category === c && !l.with_mattress).map((l) => l.size);
  const beds = sizesWith('Beds'), mats = sizesWith('Mattresses');
  const hint = beds.find((s) => !mats.includes(s)) ? ['Mattresses', beds.find((s) => !mats.includes(s))] : mats.find((s) => !beds.includes(s)) ? ['Beds', mats.find((s) => !beds.includes(s))] : null;
  return layout(ctx, { title: t('Cart'), main: html`<div class="wrap page"><h1>${t('Your cart')}</h1>
  ${q.problems.map((p) => html`<p class="warn" role="alert">${p.text}</p>`)}
  ${q.lines.length ? html`<div class="cart"><ul class="lines">${q.lines.map((l) => html`<li>${picture(l.image, '', '110px')}<div><h2><a href="/product/${l.product.slug}">${l.name}</a></h2><p class="muted">${l.size}${l.product.colors.length > 1 && `, ${l.color}`}</p>
      <div class="qty"><button data-qty="${l.id}" data-d="-1" aria-label="${t('One less {name}', { name: l.name })}">−</button><span>${l.qty}</span><button data-qty="${l.id}" data-d="1" ${l.qty >= l.available && 'disabled'} aria-label="${t('One more {name}', { name: l.name })}">+</button><button class="link" data-qty="${l.id}" data-d="-99">${t('Remove')}</button></div></div><p class="price">${money(l.total)}</p></li>`)}</ul>
    <aside>${summary(q)}${pct > 0 && hint && html`<p class="hint">${hint[0] === 'Mattresses' ? t('Add a mattress in {size} and save {n}% on both.', { size: hint[1], n: pct }) : t('Add a bed in {size} and save {n}% on both.', { size: hint[1], n: pct })} <a href="/shop?category=${hint[0]}&size=${hint[1]}">${hint[0] === 'Mattresses' ? t('See mattresses') : t('See beds')}</a></p>`}
    ${q.blocked ? html`<p class="muted">${t('Fix the item above to continue.')}</p>` : html`<a class="btn grow" href="/checkout">${t('Go to checkout')}</a>`}<p class="muted">${t('Choose delivery in the next step.')}</p></aside></div>`
    : html`<div class="empty"><p>${t('Your cart is empty.')}</p><a class="btn" href="/shop">${t('Browse products')}</a></div>`}</div>` });
};

export const checkout = (ctx, q, f = {}, errors = {}) => {
  const err = (k) => errors[k] && html`<span class="err" id="e-${k}">${errors[k]}</span>`;
  const field = (k, label, attrs) => html`<label>${label}<input name="${k}" value="${f[k] || ''}" ${raw(attrs)} ${errors[k] && raw(`aria-invalid="true" aria-describedby="e-${k}"`)}>${err(k)}</label>`;
  const choice = (name, v, label, note, right) => html`<label class="choice"><input type="radio" name="${name}" value="${v}" required ${f[name] === v && 'checked'}><span><b>${label}</b><small>${note}</small></span><em>${right}</em></label>`;
  const goods = q.subtotal - q.discount;
  return layout(ctx, { title: t('Checkout'), main: html`<div class="wrap page"><h1>${t('Checkout')}</h1>
  ${Object.keys(errors).length > 0 && html`<p class="warn" role="alert">${errors.form || t('Please check the fields marked below.')}</p>`}
  <form method="post" action="/checkout" class="cart" id="checkout"><div class="form">
    <input type="hidden" name="nonce" value="${f.nonce || randomUUID()}"><input type="hidden" name="expected" value="${q.total}">
    <fieldset><legend>${t('How do you want to get it?')}</legend>${config.delivery.map((d) => choice('delivery', d.id, t(d.label), t(d.note), d.fee === 0 || (d.freeFrom && goods >= d.freeFrom) ? t('Free') : money(d.fee)))}${err('delivery')}</fieldset>
    ${q.assemblyPrice > 0 && html`<label class="choice"><input type="checkbox" name="assembly" value="1" ${f.assembly === '1' && 'checked'}><span><b>${t('Assemble it for me')}</b><small>${t('We build it in place and take the packaging away.')}</small></span><em>${money(q.assemblyPrice)}</em></label>`}
    <fieldset><legend>${t('Your details')}</legend>${field('name', t('Name'), 'required autocomplete="name" maxlength="120"')}<div class="two">${field('phone', t('Phone'), 'required type="tel" autocomplete="tel" maxlength="30"')}${field('email', t('Email (optional)'), 'type="email" autocomplete="email" maxlength="120"')}</div>
    <div id="address">${field('address', t('Delivery address, with floor and door'), 'autocomplete="street-address" maxlength="400"')}</div><label>${t('Anything we should know? (optional)')}<textarea name="note" rows="2" maxlength="1000">${f.note || ''}</textarea></label></fieldset>
    <fieldset><legend>${t('How do you want to pay?')}</legend>${Object.entries(config.payments).filter(([, p]) => p.enabled).map(([k, p]) => choice('payment', k, t(p.label), t(p.note), ''))}${err('payment')}</fieldset></div>
  <aside><ul class="mini">${q.lines.map((l) => html`<li><span>${l.qty} × ${l.name}<small>${l.size}${l.product.colors.length > 1 && `, ${l.color}`}</small></span><span>${money(l.total)}</span></li>`)}</ul><div id="sum">${summary(q, { full: true })}</div><button class="btn grow">${t('Place order')}</button><p class="muted">${t('Nothing is charged now. We call you to confirm first.')}</p><p class="muted">${t('We do not take returns. If something arrives damaged, send us a photo within {n} hours and we will replace it.', { n: config.damageHours })}</p></aside></form></div>` });
};

export const order = (ctx, o, items) => {
  const pay = config.payments[o.payment] || {}, del = config.delivery.find((d) => d.id === o.delivery);
  const unpaid = o.payment_status === 'unpaid' && o.status !== 'cancelled';
  return layout(ctx, { title: t('Order {n}', { n: orderNumber(o) }), head: html`<meta name="robots" content="noindex">`, main: html`<div class="wrap page narrow"><h1>${ctx.fresh ? t('Thank you, {name}', { name: o.name }) : t('Order {n}', { n: orderNumber(o) })}</h1>
  <p class="lead">${o.status === 'cancelled' ? t('This order is cancelled.') : o.status === 'new' ? t('We have your order {n} and will call {phone} to confirm it.', { n: orderNumber(o), phone: o.phone }) : t('Status: {status}', { status: t(ORDER_STATUS[o.status]) })}</p>
  ${unpaid && html`<div class="panel"><h2>${t('Payment')}: ${t(pay.label || o.payment)}</h2>
    ${o.payment === 'bank' && pay.details?.length ? html`<dl class="spec">${pay.details.map(([k, v]) => html`<div><dt>${t(k)}</dt><dd>${v}</dd></div>`)}<div><dt>${t('Amount')}</dt><dd>${money(o.total)}</dd></div><div><dt>${t('Reference')}</dt><dd>${orderNumber(o)}</dd></div></dl>`
    : o.payment === 'qr' && pay.image ? html`<img src="${pay.image}" alt="${t('Payment QR code')}" width="220" height="220"><p>${t('Pay {total} and write {n} as the reference.', { total: money(o.total), n: orderNumber(o) })}</p>`
    : html`<p>${o.payment === 'bank' || o.payment === 'qr' ? t('We send you the payment details when we call to confirm.') : t(pay.note || '')}</p>`}</div>`}
  <ul class="mini">${items.map((i) => html`<li><span>${i.qty} × ${i.name}<small>${i.size}, ${i.color}</small></span><span>${money(i.price * i.qty)}</span></li>`)}</ul>
  <dl class="sum"><div><dt>${t('Subtotal')}</dt><dd>${money(o.subtotal)}</dd></div>${o.discount > 0 && html`<div class="save"><dt>${t('Bed and mattress offer')}</dt><dd>−${money(o.discount)}</dd></div>`}<div><dt>${t(del?.label || 'Delivery')}</dt><dd>${o.delivery_fee ? money(o.delivery_fee) : t('Free')}</dd></div>${o.assembly > 0 && html`<div><dt>${t('Assembly')}</dt><dd>${money(o.assembly_fee)}</dd></div>`}<div class="total"><dt>${t('Total')}</dt><dd>${money(o.total)}</dd></div></dl>
  <p class="muted">${t('Ordered on {date}. Keep this page’s address to check your order later.', { date: date(o.created) })}</p></div>` });
};

export const finder = (ctx, a, results) => {
  const q = (name, title, opts) => html`<fieldset class="step"><legend>${title}</legend><div class="answers">${opts.map(([v, l, n]) => html`<label class="answer"><input type="radio" name="${name}" value="${v}" required ${(a[name] ?? null) === v && 'checked'}><span><b>${l}</b>${n && html`<small>${n}</small>`}</span></label>`)}</div></fieldset>`;
  const why = ({ product: p, fits, over, variant }) => [
    fits && { side: t('Lets your shoulder and hip sink in when you sleep on your side'), back: t('Keeps your lower back supported when you sleep on your back'), stomach: t('Stops your hips sinking when you sleep on your front'), mixed: t('Easy to turn over on if you change position') }[a.position],
    p.firmness ? `${t(FIRMNESS[p.firmness])}, ${t(p.material).toLowerCase()}` : t('Firmness not confirmed yet. Try it in the showroom.'), p.made_to_order ? t('Made to order') : t('In stock'), over > 0 && t('{price} over your budget', { price: money(over) })].filter(Boolean);
  return layout(ctx, { title: t('Mattress finder'), description: t('Answer four questions and get three mattress suggestions.'), main: html`<div class="wrap page">
  ${results ? html`<h1>${results.length ? t('We suggest the {name}', { name: results[0].product.name }) : t('Nothing in that size right now')}</h1>
    ${results.length ? html`<div class="picks">${results.map((r, i) => html`<article class="${i === 0 ? 'top-pick' : ''}">${picture(r.product.images[0]?.src, r.product.name, '(min-width:900px) 40vw, 100vw')}<div><h2>${r.product.name}</h2><p class="price">${money(r.variant.price)} <small>${r.variant.size}</small></p><ul class="ticks">${why(r).map((w) => html`<li>${icon('check')}${w}</li>`)}</ul><a class="btn ${i ? 'ghost' : ''}" href="/product/${r.product.slug}?size=${r.variant.size}">${t('See the {name}', { name: r.product.name })}</a></div></article>`)}</div>`
      : html`<p>${t('We have no mattress in {size} at the moment. Try another size, or ask us when it is back.', { size: a.size })}</p>`}
    <p class="row"><a class="btn ghost" href="/finder">${t('Start again')}</a><a class="btn ghost" href="/contact">${t('Ask a person instead')}</a></p>`
  : html`<div class="quiz"><h1>${t('Find your mattress')}</h1><p class="muted">${t('Four quick questions.')}</p><form action="/finder" id="quiz">
    ${q('position', t('How do you usually sleep?'), [['side', t('On my side')], ['back', t('On my back')], ['stomach', t('On my front')], ['mixed', t('I move around')]])}
    ${q('feel', t('What feels good to lie on?'), [['soft', t('Soft'), t('I like to sink in')], ['medium', t('Medium'), t('A bit of both')], ['firm', t('Firm'), t('I like a flat surface')], ['any', t('Not sure'), t('Go by how I sleep')]])}
    ${q('size', t('Which size do you need?'), config.sizes.map((s) => [`${s.width}×${s.length}`, `${s.width} × ${s.length} ${config.unit}`]))}
    ${q('budget', t('What would you like to spend?'), [...config.finderBudgets.map((b) => [String(b), t('Up to {price}', { price: money(b) })]), ['0', t('Show me everything')]])}
    <div class="row"><button type="button" class="btn ghost" id="back" hidden>${t('Back')}</button><button class="btn" id="finish">${t('Show my mattresses')}</button><span id="progress" class="muted"></span></div></form></div>`}</div>` });
};

export const wishlist = (ctx, items) => layout(ctx, { title: t('Wishlist'), main: html`<div class="wrap page"><h1>${t('Wishlist')}</h1>${items.length ? grid(items, ctx) : html`<div class="empty"><p>${t('Nothing saved yet. Tap the heart on a product to keep it here.')}</p><a class="btn" href="/shop">${t('Browse products')}</a></div>`}</div>` });

export const compare = (ctx, items) => {
  const row = (label, f) => html`<tr><th scope="row">${label}</th>${items.map((p) => html`<td>${f(p)}</td>`)}</tr>`;
  const dims = (p) => { const v = p.variants[0]; return !v?.width ? t('Ask us') : `${v.width} × ${v.depth}${v.height ? ` × ${v.height}` : ''} ${config.unit}`; };
  return layout(ctx, { title: t('Compare products'), main: html`<div class="wrap page"><h1>${t('Compare products')}</h1>${items.length ? html`<div class="scroll" tabindex="0"><table class="compare"><thead><tr><td></td>${items.map((p) => html`<th scope="col">${picture(p.images[0]?.src, '', '220px')}<a href="/product/${p.slug}">${p.name}</a><button class="link" data-toggle="cmp" data-id="${p.id}" aria-pressed="true" aria-label="${t('Remove {name}', { name: p.name })}">${t('Remove')}</button></th>`)}</tr></thead><tbody>
    ${row(t('Price'), priceText)}${row(t('Sizes'), (p) => [...new Set(p.variants.map((v) => v.size))].join(', ') || t('Ask us'))}${row(t('Smallest size, W × D × H'), dims)}
    ${items.some((p) => p.firmness) && row(t('Firmness'), (p) => (p.firmness ? t(FIRMNESS[p.firmness]) : '–'))}${row(t('Material'), (p) => (p.material ? t(p.material) : t('Ask us')))}${row(t('Colors'), (p) => p.colors.map((c) => c.name).join(', '))}${items.some((p) => p.category === 'Beds') && row(t('Mattress'), (p) => (p.category !== 'Beds' || p.ask ? '–' : p.with_mattress ? t('Included') : t('Sold separately')))}${row(t('Warranty'), (p) => (!p.warranty_years ? t('Ask us') : p.warranty_years === 1 ? t('1 year') : t('{n} years', { n: p.warranty_years })))}${row(t('Assembly'), (p) => (p.assembly_fee ? money(p.assembly_fee) : ['Mattresses', 'Pillows'].includes(p.category) ? t('Not needed') : t('Ask us')))}${row(t('Availability'), (p) => (p.ask ? t('Ask us') : p.made_to_order ? t('Made to order') : p.stock ? t('In stock') : t('Sold out')))}</tbody></table></div>`
    : html`<div class="empty"><p>${t('Tap Compare on up to 4 products to see them side by side.')}</p><a class="btn" href="/shop">${t('Browse products')}</a></div>`}</div>` });
};
export { hours, summary };
