# Furniture store

Online store for beds, mattresses, pillows and tables, with an admin panel. It needs Node 22.13 or newer and has nothing to install.

```sh
ADMIN_PASSWORD='choose-a-long-one' npm start   # http://localhost:3000, admin at /admin
npm test
```

The first catalogue (`lib/seed.js`) is added the first time the server starts. To load it again, stop the server and delete the `data/` folder (this also deletes orders).

Without `ADMIN_PASSWORD`, a random one is printed each time the server starts.

## Before you open

1. Check `config.js`: store details, language, currency, accent color, chat link and payment details. The server lists what is missing when it starts.
2. Check the catalogue in the admin panel. Stock numbers start at a placeholder of 5 for every size. Shoppers only see "in stock" or "sold out", never a number, so keep them roughly right.
   A product without sizes shows "Ask for the price" with the chat and phone buttons. A width, warranty or delivery time of 0 means "not known" and is not shown.
   A category appears in the menus once it has a product in it, so Tables stays hidden until the first table is added.
3. Check the promises on the site are true for you: return days, warranty, delivery fees and times, room delivery, damage policy (`config.js`, `views/info.js`).

To start with no products, set `FIRST_CATALOGUE=false` before the first start.

## Settings (environment)

| Name | Use |
| --- | --- |
| `ADMIN_PASSWORD` | Admin login |
| `SITE_URL` | Public address, e.g. `https://shop.example`. Needed for correct links and secure cookies |
| `TRUST_PROXY=1` | Set only when the server runs behind a reverse proxy |
| `DATA_DIR` | Folder for the database and uploaded photos (default `data/`). Back this up |
| `PORT`, `HOST` | Default 3000 on all addresses |
| `FIRST_CATALOGUE` | First start only: `false` adds no products, `hidden` adds them switched off |

Use hosting that keeps files between restarts, such as a small server or a container with a volume mounted at `/data`. Serverless hosting will lose your orders.

## Going online

On a fresh Ubuntu 24.04 server, as root, with your own domain:

```sh
curl -fsSLO https://raw.githubusercontent.com/Mxdvld/M/claude/wonderful-cray-r1mkbh/deploy/setup.sh
bash setup.sh your-domain.mn
```

Then point the domain's A records (`@` and `www`) to the server's IP address. HTTPS turns on by itself. Run the same command again to update. Nightly backups are kept in `/var/lib/store/backups`; copy them off the server now and then.

## The 3D showroom

`/showroom` shows Latex, Coolmax and Memory Foam in 3D. Prices, sizes, thickness, stock and photos come from the admin panel; layers and texts are in `lib/showroom.js`.
Only mark a layer `confirmed: true` when the store has confirmed it: everything else is labelled as an illustration. A height or warranty of 0 means "not stated" and is left off the site.
The models are drawn by `public/js/mattress3d.js` with Three.js (MIT, kept in `public/js/vendor`). Without 3D support a photo is shown instead.

## Payments

No money is taken on the site. Orders arrive as "Unpaid", you call to confirm, and mark them paid in the admin. Bank details and a QR image can be shown after ordering. Online card charging needs a payment provider to be connected in `placeOrder` (`lib/shop.js`) and a webhook that marks the order paid.

## Another language

Run `npm run i18n -- xx`, fill in `locales/xx.json`, and set `language: 'xx'`. Strings left empty stay in English. Product texts are edited in the admin. The font covers Latin and Cyrillic.

## Where things are

`config.js` settings · `server.js` routes · `lib/shop.js` prices, orders, filters, finder · `lib/db.js` database · `lib/admin.js` admin · `views/` pages · `public/` styles, scripts, images
