import config from '../config.js';
import { html, raw, t, money, json } from '../lib/util.js';
import { layout, picture, icon, chatUrl } from './layout.js';
import { FIRMNESS } from '../lib/shop.js';
import { SHOWROOM } from '../lib/showroom.js';
import { visible } from '../lib/db.js';

const short = (p) => p.name.replace(/ матрас$/, '');
const tag = (ok) => (ok ? html`<span class="tag sure">${t('Confirmed')}</span>` : html`<span class="tag">${t('Illustration')}</span>`);
const heart = (ctx, p) => html`<button type="button" class="ico box" data-toggle="wish" data-id="${p.id}" aria-pressed="${String(ctx.wish.includes(p.id))}" aria-label="${t('Save {name} to wishlist', { name: p.name })}">${icon('heart')}</button>`;
const meter = (p) => html`<span class="meter" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => html`<i class="${n === p.firmness ? 'on' : ''}"></i>`)}</span> ${t(FIRMNESS[p.firmness])}`;
const sizesOf = (p) => [...new Set(p.variants.map((v) => v.size))].join(', ');
const stock = (p) => (p.made_to_order ? t('Made to order') : p.stock ? t('In stock') : t('Sold out'));

const old = (v) => (v.old_price > v.price ? money(v.old_price) : '');
const thick = (p) => (p.variants[0]?.height ? `${p.variants[0].height} ${config.unit}` : t('Ask us'));

// Every size the store works with is offered. One without a price yet leads to a question, not a guess.
const buy = (ctx, p, where) => {
  const offers = config.sizes.map((s) => { const size = `${s.width}×${s.length}`; return { size, w: s.width, v: p.variants.find((v) => v.size === size && (v.stock > 0 || p.made_to_order)) || p.variants.find((v) => v.size === size) }; });
  const first = offers.find((o) => o.v?.stock > 0) || offers.find((o) => o.v) || offers[0], ok = (v) => v && (v.stock > 0 || p.made_to_order);
  return html`<form class="pick" data-slug="${p.slug}"><p class="price big" aria-live="polite"><span data-now>${first.v ? money(first.v.price) : t('Ask for the price')}</span> <s data-was>${first.v && old(first.v)}</s></p>
  <fieldset><legend>${t('Size')}, ${config.unit}</legend><div class="opts">${offers.map((o) => html`<label class="opt ${o.v ? '' : 'out'}"><input type="radio" name="size-${where}-${p.id}" value="${o.size}" data-w="${o.w}" data-id="${ok(o.v) ? o.v.id : ''}" data-price="${o.v ? money(o.v.price) : ''}" data-old="${o.v ? old(o.v) : ''}" ${o === first && 'checked'}><span>${o.size}</span></label>`)}</div></fieldset>
  <p class="muted" data-ask hidden>${t('We have not confirmed a price for this size yet. Ask us and we will tell you.')}</p>
  <div class="row"><button type="button" class="btn grow" data-add="${first.v?.id || ''}" ${!ok(first.v) && 'disabled'}>${ok(first.v) ? t('Add to cart') : t('Sold out')}</button><a class="btn grow" href="${chatUrl()}" ${config.chat.id && 'target=_blank rel=noopener'} data-askbtn hidden>${t('Ask for the price')}</a>${heart(ctx, p)}</div></form>`;
};

const details = (ctx, p, s) => html`<dialog class="sheet" id="d-${p.slug}" aria-labelledby="t-${p.slug}"><button type="button" class="ico close" data-close aria-label="${t('Close')}">${icon('close')}</button>
<div class="sheet-in"><div><div class="slides" tabindex="0" aria-label="${t('Photos of {name}', { name: p.name })}">${p.images.length ? p.images.map((g) => picture(g.src, p.name, '(min-width:900px) 30rem, 100vw')) : picture(null)}</div>
  ${p.images.length > 1 && html`<div class="row"><button type="button" class="ico box" data-slide="-1" aria-label="${t('Previous photo')}">${icon('left')}</button><button type="button" class="ico box" data-slide="1" aria-label="${t('Next photo')}">${icon('right')}</button></div>`}
  <button type="button" class="btn ghost grow" data-show="${p.slug}">${t('Explore it in 3D')}</button></div>
<div class="sheet-text"><h2 id="t-${p.slug}">${p.name}</h2><p>${p.description}</p>${buy(ctx, p, 'd')}
  <h3>${t('Specifications')}</h3><dl class="spec"><div><dt>${t('Size')}</dt><dd>${sizesOf(p)} ${config.unit}</dd></div><div><dt>${t('Thickness')}</dt><dd>${thick(p)}</dd></div><div><dt>${t('Firmness')}</dt><dd>${meter(p)}</dd></div><div><dt>${t('Materials')}</dt><dd>${p.materials}</dd></div><div><dt>${t('Availability')}</dt><dd>${stock(p)}</dd></div></dl>
  <ul class="ticks">${s.benefits.map((b) => html`<li>${icon('check')}${b}</li>`)}</ul>
  <h3>${t('Construction')}</h3><ol class="build">${s.layers.map((l) => html`<li><b>${l.name}</b> ${tag(l.confirmed)}<p>${l.text}</p></li>`)}</ol>
  <div class="extra"><h3>${t('Good to know')}</h3><p class="muted">${t('General information about the material, not a specification of this mattress.')}</p><ul>${s.general.map((g) => html`<li>${g}</li>`)}</ul></div>
  <a href="/product/${p.slug}">${t('Open the full product page')}</a></div></div></dialog>`;

export const showroom = (ctx, wanted) => {
  const items = Object.keys(SHOWROOM).map((slug) => visible().find((p) => p.slug === slug)).filter(Boolean);
  if (!items.length) return layout(ctx, { title: t('3D showroom'), main: html`<div class="wrap page empty"><h1>${t('3D showroom')}</h1><p>${t('The showroom opens soon.')}</p><a class="btn" href="/shop">${t('Browse products')}</a></div>` });
  const at = Math.max(0, items.findIndex((p) => p.slug === wanted)), now = items[at];
  const ctl = (id, label, body, attrs = '') => html`<button type="button" class="btn ghost" id="${id}" ${raw(attrs)}>${body}<span>${label}</span></button>`;
  const turn = (d, i, label) => html`<button type="button" class="ico box" data-turn="${d}" aria-label="${label}">${icon(i)}</button>`;
  const row = (label, f) => html`<tr><th scope="row">${label}</th>${items.map((p) => html`<td>${f(p)}</td>`)}</tr>`;
  const data = { at, models: items.map((p) => ({ slug: p.slug, name: short(p), full: p.name, height: p.variants[0]?.height || 0, firmness: p.firmness, image: p.images[0]?.src || '', ...SHOWROOM[p.slug] })),
    text: { open: t('Explore inside'), close: t('Close the layers'), press: t('Press all three'), release: t('Let go'), add: t('Add to cart'), soldout: t('Sold out'), ask: t('Ask for the price'), sure: t('Confirmed'), drawn: t('Illustration'), pick: t('Tap a layer to see what it is.') } };
  return layout(ctx, { title: t('3D showroom'), description: t('Turn {names} around, open the layers and compare how firm they are.', { names: items.map(short).join(', ') }), cls: 'room-page', main: html`<div id="showroom">
<div class="wrap page"><div class="room-head"><h1>${t('See what you sleep on')}</h1>
  <div class="switch"><button type="button" class="ico" data-step="-1" aria-label="${t('Previous mattress')}">${icon('left')}</button><div role="group" aria-label="${t('Mattress')}">${items.map((p, i) => html`<button type="button" data-model="${i}" aria-pressed="${String(i === at)}">${short(p)}</button>`)}</div><button type="button" class="ico" data-step="1" aria-label="${t('Next mattress')}">${icon('right')}</button></div></div>
<div class="room"><div><div class="stage" id="stage"><canvas id="view" tabindex="0" role="img" aria-label="${t('3D model of the {name}. Use the arrow keys to turn it.', { name: now.name })}"></canvas><div class="tabs3d" id="layers" hidden></div><p class="tip">${t('Drag to turn, tap to press')}</p></div>
  <div class="controls">${turn(-1, 'turnl', t('Turn left'))}${turn(1, 'turnr', t('Turn right'))}${ctl('inside', t('Explore inside'), '', 'aria-expanded="false"')}${ctl('press', t('Hold to press'), '')}${ctl('reset', t('Reset'), '')}</div>
  <div class="layer" id="layer" hidden><div aria-live="polite"><h2 id="layer-name"></h2><p id="layer-text"></p></div><div class="row"><button type="button" class="ico box" data-layer-step="-1" aria-label="${t('Previous layer')}">${icon('left')}</button><button type="button" class="ico box" data-layer-step="1" aria-label="${t('Next layer')}">${icon('right')}</button></div></div>
  <p class="muted note">${t('The 3D model is an illustration. The materials marked as confirmed are in the mattress; the order and thickness of the layers are examples.')}</p></div>
  <div class="panels">${items.map((p, i) => html`<section class="panel3d" data-panel="${i}" ${i !== at && 'hidden'}><h2>${p.name}</h2><p class="muted">${p.tagline}</p>${buy(ctx, p, 's')}
    <dl class="spec"><div><dt>${t('Firmness')}</dt><dd>${meter(p)}</dd></div><div><dt>${t('Material')}</dt><dd>${t(p.material)}</dd></div><div><dt>${t('Thickness')}</dt><dd>${thick(p)}</dd></div><div><dt>${t('Availability')}</dt><dd>${stock(p)}</dd></div></dl>
    <button type="button" class="btn ghost grow" data-open="${p.slug}">${t('View details')}</button></section>`)}</div></div></div>

<section class="wrap"><h2>${t('Three mattresses')}</h2><div class="trio">${items.map((p) => html`<article class="tile"><button type="button" class="tile-img" data-open="${p.slug}" aria-label="${t('View details of {name}', { name: p.name })}">${picture(p.images[0]?.src, '', '(min-width:900px) 30vw, 100vw')}${p.images[2] && picture(p.images[2].src, '', '(min-width:900px) 30vw, 100vw', 'alt')}</button>
  <div class="tile-text"><div><h3>${p.name}</h3><p class="price">${money(p.price)}</p></div><p class="muted">${t(FIRMNESS[p.firmness])}, ${t(p.material).toLowerCase()}</p><div class="row"><button type="button" class="btn" data-open="${p.slug}">${t('View details')}</button><button type="button" class="btn ghost" data-show="${p.slug}">${t('See in 3D')}</button>${heart(ctx, p)}</div></div></article>`)}</div></section>

<section class="wrap firm" id="firm"><div class="head"><div><h2>${t('Same ball, three mattresses')}</h2><p class="muted">${t('Press them together and watch how far the ball sinks. A firmer mattress gives less.')}</p></div><div class="row"><button type="button" class="btn" id="press-all" aria-pressed="false">${t('Press all three')}</button></div></div>
  <div class="trio">${items.map((p, i) => html`<figure><button type="button" data-firm="${i}" aria-label="${t('Press the {name}', { name: p.name })}"><svg viewBox="0 0 300 190" aria-hidden="true"></svg></button><figcaption><b>${short(p)}</b><span>${meter(p)}</span></figcaption></figure>`)}</div></section>

<section class="wrap"><h2>${t('Compare them')}</h2><div class="scroll" tabindex="0"><table class="compare three"><thead><tr><td></td>${items.map((p) => html`<th scope="col">${picture(p.images[1]?.src || p.images[0]?.src, '', '220px')}${short(p)}</th>`)}</tr></thead><tbody>
  ${row(t('Price'), (p) => money(p.price))}${row(t('Size'), (p) => `${sizesOf(p)} ${config.unit}`)}${row(t('Firmness'), (p) => t(FIRMNESS[p.firmness]))}${row(t('Material'), (p) => t(p.material))}${row(t('Thickness'), thick)}${row(t('Availability'), stock)}
  ${row('', (p) => html`<button type="button" class="link" data-open="${p.slug}">${t('View details')}</button>`)}</tbody></table></div></section>
${items.map((p) => details(ctx, p, SHOWROOM[p.slug]))}
<script type="application/json" id="room-data">${json(data)}</script></div>` });
};
