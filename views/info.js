import config from '../config.js';
import { html, t, money } from '../lib/util.js';
import { layout, chatUrl } from './layout.js';
import { hours } from './shop.js';

const { store, unit: U = 'cm' } = config;
const tel = `tel:${store.phone.replace(/[^+\d]/g, '')}`;

export const sizeGuide = (ctx) => {
  const big = Math.max(...config.sizes.map((s) => s.width));
  const uses = { 90: t('One person, or a child’s room'), 100: t('One person'), 120: t('One person who likes space'), 140: t('Two people in a small room'), 150: t('Two people who like to sleep close'), 160: t('Two people, the usual choice'), 180: t('Two people who move around'), 200: t('Two people, with a child or a dog') };
  return layout(ctx, { title: t('Mattress size guide'), description: t('Mattress and bed sizes in centimetres, drawn to scale.'), main: html`<div class="wrap page"><h1>${t('Mattress size guide')}</h1><p class="lead">${t('Every size drawn to the same scale, next to a person who is 175 cm tall.')}</p>
<div class="guide"><div class="plan"><svg viewBox="-26 -22 ${big + 95} 236" role="img" aria-label="${t('Mattress sizes drawn to scale')}">
  ${[...config.sizes].reverse().map((s) => html`<rect data-w="${s.width}" x="0" y="0" width="${s.width}" height="${s.length}" rx="5" class="${s.width === 160 ? 'on' : ''}"/>`)}
  <g class="person" transform="translate(${big + 34} 25)"><circle cx="0" cy="11" r="11"/><path d="M-17 34a10 10 0 0 1 10-9H7a10 10 0 0 1 10 9l3 50a4 4 0 0 1-8 1L9 48l-1 52 3 70a5 5 0 0 1-9 1L0 108l-2 63a5 5 0 0 1-9-1l3-70-1-52-3 37a4 4 0 0 1-8-1z"/></g>
  <path class="rule" id="w-rule" d="M0 -8H160M0 -12V-4M160 -12V-4"/><text id="w-text" x="80" y="-12" text-anchor="middle">160 ${U}</text><path class="rule" d="M-8 0V200M-12 0H-4M-12 200H-4"/><text transform="translate(-12 100) rotate(-90)" text-anchor="middle">200 ${U}</text></svg></div>
<div><div class="opts" id="sizes">${config.sizes.map((s) => html`<label class="opt"><input type="radio" name="w" value="${s.width}" ${s.width === 160 && 'checked'}><span>${s.width} ${U}</span></label>`)}</div>
  <label class="height">${t('Your height in cm')}<input type="number" id="height" min="100" max="220" inputmode="numeric" placeholder="175"></label><p id="fit" class="hint" aria-live="polite" data-ok="${t('200 cm is long enough. You have {n} cm to spare.')}" data-no="${t('200 cm will feel short. Ask us about a longer mattress.')}">${t('Your mattress should be at least 15 cm longer than you are.')}</p></div></div>
<div class="scroll" tabindex="0"><table class="table"><thead><tr><th>${t('Mattress size')}</th><th>${t('Good for')}</th><th>${t('Width per person')}</th><th>${t('Smallest comfortable room')}</th></tr></thead><tbody>${config.sizes.map((s) => html`<tr><th scope="row">${s.width} × ${s.length} ${U}</th><td>${uses[s.width] || ''}</td><td>${s.width < 140 ? s.width : s.width / 2} ${U}</td><td>${s.width + (s.width < 140 ? 70 : 140)} × ${s.length + 80} ${U}</td></tr>`)}</tbody></table></div>
<p class="muted">${t('Room sizes leave 60 to 70 cm to walk along the open sides and at the foot. Bed frames add 10 to 20 cm to the mattress size. Ask us for the exact outer size of a bed before you plan the room.')}</p>
<div class="row"><a class="btn" href="/shop?category=Mattresses">${t('See mattresses')}</a><a class="btn ghost" href="/finder">${t('Find my mattress')}</a></div></div>` });
};

export const about = (ctx) => layout(ctx, { title: t('About us'), main: html`<div class="wrap page narrow"><h1>${t('Furniture you can try first')}</h1><p class="lead">${t('{name} sells mattresses, beds and furniture in {city}, online and in our showroom.', { name: store.name, city: store.city })}</p><img src="/img/home/living.webp" alt="" width="2000" height="1200" class="wide-img">
<p>${t('A mattress is hard to choose from a screen. That is why everything is measured in centimetres, every price includes the details, and the showroom is open for a long lie-down.')}</p><p>${t('When you order, we call to confirm. We can carry your furniture to the right room, build it and take the packaging away.')}</p><div class="row"><a class="btn" href="/contact">${t('Visit the showroom')}</a><a class="btn ghost" href="/shop">${t('Browse products')}</a></div></div>` });

export const contact = (ctx, { sent, f = {}, error } = {}) => {
  const m = store.map, d = 0.006;
  const directions = `https://www.google.com/maps/search/?api=1&query=${m ? `${m.lat},${m.lng}` : encodeURIComponent(`${store.address.split(',')[0]}, ${store.city}`)}`;
  return layout(ctx, { title: t('Contact'), description: t('Showroom address, phone number and opening hours.'), main: html`<div class="wrap page"><h1>${t('Contact us')}</h1><div class="split"><div>
<p class="lead">${store.address}<br>${store.city}</p><p><a href="${tel}">${store.phone}</a>${store.email && html`<br><a href="mailto:${store.email}">${store.email}</a>`}</p>${hours()}<div class="row"><a class="btn" href="${directions}" target="_blank" rel="noopener">${t('Get directions')}</a>${config.chat.id && html`<a class="btn ghost" href="${chatUrl()}" target="_blank" rel="noopener">${t('Chat with us')}</a>`}</div>
${m ? html`<iframe class="map" title="${t('Map of the showroom')}" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${m.lng - d},${m.lat - d / 2},${m.lng + d},${m.lat + d / 2}&marker=${m.lat},${m.lng}"></iframe>` : ''}</div>
<div>${sent ? html`<p class="ok" role="status">${t('Thank you. We have your message and will get back to you.')}</p>` : html`<form method="post" action="/contact" class="form panel"><h2>${t('Send a message')}</h2>${error && html`<p class="warn" role="alert">${error}</p>`}<label>${t('Name')}<input name="name" required maxlength="120" autocomplete="name" value="${f.name || ''}"></label><label>${t('Phone or email')}<input name="contact" required maxlength="120" value="${f.contact || ''}"></label><label>${t('Message')}<textarea name="text" required rows="5" maxlength="2000">${f.text || ''}</textarea></label><button class="btn">${t('Send message')}</button></form>`}</div></div></div>` });
};

const deliveryTable = () => html`<table class="table"><tbody>${config.delivery.map((d) => html`<tr><th scope="row">${t(d.label)}</th><td>${d.fee ? money(d.fee) : t('Free')}${d.freeFrom && html`, ${t('free from {price}', { price: money(d.freeFrom) })}`}</td><td>${t(d.note)}</td></tr>`)}</tbody></table>`;
export const delivery = (ctx) => layout(ctx, { title: t('Delivery and returns'), main: html`<div class="wrap page narrow"><h1>${t('Delivery and returns')}</h1><h2>${t('Delivery')}</h2><div class="scroll" tabindex="0">${deliveryTable()}</div>
<p>${t('Each product page shows its delivery time. Items made to order take {a} to {b} days.', { a: config.madeToOrderDays[0], b: config.madeToOrderDays[1] })}</p><h2>${t('Assembly')}</h2><p>${t('Assembly is optional. Each product page shows the fee, and you can add it at checkout. We build the furniture where you want it and take the packaging away.')}</p>
<h2>${t('Returns')}</h2><p>${t('You can return an item within {n} days of delivery if it is unused and in its original packaging. Call us to arrange a pickup.', { n: config.returnDays })}</p><p>${t('If something arrives damaged, send us a photo within 48 hours and we will repair it, replace it or refund you.')}</p><h2>${t('Warranty')}</h2><p>${t('The warranty covers faults in materials and workmanship. The length is on each product page. Keep your order number as proof of purchase.')}</p><a class="btn" href="/contact">${t('Contact us')}</a></div>` });

export const faq = (ctx) => {
  const pay = Object.values(config.payments).filter((p) => p.enabled).map((p) => t(p.label)).join(', ');
  const qa = [
    [t('How firm should my mattress be?'), t('Side sleepers usually like softer mattresses, back sleepers medium to firm, and front sleepers firm. The mattress finder takes this into account.')],
    [t('Which size do I need?'), t('Choose a mattress at least 15 cm longer than you. For two people, 160 cm is the usual width and 180 cm gives more room. The size guide shows them all to scale.')],
    [t('How does the bed and mattress offer work?'), t('Put a bed and a mattress of the same size in your cart. We take {n}% off both, with no code needed.', { n: config.bundlePercent })],
    [t('How can I pay?'), t('You can pay by: {list}. We confirm your order by phone before you pay.', { list: pay })],
    [t('When will my order arrive?'), t('The product page shows the delivery time for each item. We call you to agree the day.')],
    [t('Will you carry it upstairs and build it?'), t('We carry city deliveries to the room you choose. You can add assembly at checkout.')],
    [t('Can I return a mattress?'), t('Yes, within {n} days if it is unused and still in its packaging. If you are unsure, try it in the showroom first.', { n: config.returnDays })],
  ];
  return layout(ctx, { title: t('Questions and answers'), main: html`<div class="wrap page narrow"><h1>${t('Questions and answers')}</h1><div class="faq">${qa.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div><p>${t('Something else?')} <a href="/contact">${t('Contact us')}</a></p></div>` });
};
export const message = (ctx, title, text) => layout(ctx, { title, head: html`<meta name="robots" content="noindex">`, main: html`<div class="wrap page narrow empty"><h1>${title}</h1><p>${text}</p><a class="btn" href="/shop">${t('Browse products')}</a></div>` });
