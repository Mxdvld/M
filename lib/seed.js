import { existsSync } from 'node:fs';

// Sample catalogue. Everything here is placeholder content to replace in the admin panel.
export const CATEGORIES = ['Mattresses', 'Beds', 'Sofas', 'Wardrobes', 'Tables', 'Chairs'];

const C = {
  ivory: ['Ivory', '#efe9dd', 'White'], natural: ['Natural', '#e6dcc4', 'Beige'], white: ['White', '#f4f2ee', 'White'],
  oak: ['Oak', '#c69f6c', 'Light wood'], ash: ['Ash', '#d9c29b', 'Light wood'], walnut: ['Walnut', '#6b4630', 'Dark wood'], black: ['Black', '#2b2826', 'Black'],
  sand: ['Sand', '#c9bba5', 'Beige'], oatmeal: ['Oatmeal', '#cfc3b0', 'Beige'], cream: ['Cream', '#e2d8c6', 'Beige'], greige: ['Greige', '#a79c8d', 'Grey'],
  stone: ['Stone', '#b3aba0', 'Grey'], slate: ['Slate', '#59636b', 'Grey'], charcoal: ['Charcoal', '#4b4b4d', 'Grey'], mist: ['Mist', '#a8b1b2', 'Blue'],
  olive: ['Olive', '#6d6c4e', 'Green'], forest: ['Forest', '#46574a', 'Green'], sage: ['Sage', '#8d9581', 'Green'],
  mulberry: ['Mulberry', '#63303d', 'Red'], rust: ['Rust', '#9d5a3c', 'Orange'], chalk: ['Chalk', '#e6e1d8', 'White'],
};
const nine = (n) => Math.max(9, Math.round(n / 10) * 10 - 1);
const SCALE = { 90: 0.62, 120: 0.77, 140: 0.89, 160: 1, 180: 1.13, 200: 1.27 };
const sleepSize = (widths, base, extraW, extraL, height, old) => widths.map((w) => ({
  size: `${w}×200`, width: w + extraW, depth: 200 + extraL, height, price: nine(base * SCALE[w]), old_price: old ? nine(old * SCALE[w]) : null }));
const S = (size, width, depth, height, price, old_price) => ({ size, width, depth, height, price, old_price });

let n = 0;
function product(slug, name, category, colorKeys, sizes, rest) {
  const colors = colorKeys.map((k) => ({ name: C[k][0], hex: C[k][1], family: C[k][2] }));
  const img = (k) => `/img/products/${slug}-${k}.webp`;
  const images = [
    { src: img(colorKeys[0]), color: colors[0].name }, { src: img('front'), color: null }, { src: img('detail'), color: null },
    ...colorKeys.slice(1).map((k) => ({ src: img(k), color: C[k][0] })),
  ].filter((i) => existsSync(new URL(`../public${i.src}`, import.meta.url)));
  const variants = sizes.flatMap((s) => colors.map((c) => ({ ...s, color: c.name, stock: [6, 3, 9, 0, 12, 2, 7][n++ % 7] || (rest.best_seller ? 5 : 0) })));
  return { slug, name, category, colors, images, variants, ...rest };
}
const M = [90, 120, 140, 160, 180, 200];

export const products = [
  product('dune-mattress', 'Dune Mattress', 'Mattresses', ['ivory'], sleepSize(M, 549, 0, 0, 24, 629), {
    tagline: 'Medium support with a soft first touch', material: 'Pocket springs', firmness: 3, positions: ['side', 'back', 'mixed'], best_seller: 1, warranty_years: 10,
    description: 'Dune pairs individually wrapped springs with a layer of memory foam. Springs hold your back level, foam takes the pressure off shoulders and hips. A safe choice if two of you like different things.',
    materials: 'Pocket springs, 4 cm memory foam, quilted knit cover. Cover unzips and washes at 40 °C.' }),
  product('cove-mattress', 'Cove Mattress', 'Mattresses', ['ivory'], sleepSize(M, 699, 0, 0, 26), {
    tagline: 'Slow, soft memory foam for side sleepers', material: 'Memory foam', firmness: 2, positions: ['side', 'mixed'], warranty_years: 10,
    description: 'Cove moulds to your shape and springs back slowly, so shoulders and hips sink in and your spine stays straight. You will barely feel a partner turning over.',
    materials: '6 cm open-cell memory foam, 20 cm support foam, breathable knit cover. Cover unzips and washes at 40 °C.' }),
  product('ridge-mattress', 'Ridge Mattress', 'Mattresses', ['ivory'], sleepSize(M, 399, 0, 0, 20), {
    tagline: 'Firm and level, for back and front sleepers', material: 'Coconut fibre', firmness: 5, positions: ['back', 'stomach'], warranty_years: 8,
    description: 'Ridge is the firmest mattress we sell. Coconut fibre keeps the surface flat, so your hips do not sink when you sleep on your back or front.',
    materials: 'Coconut fibre sheets, high-density foam core, tufted cotton cover.' }),
  product('meadow-mattress', 'Meadow Mattress', 'Mattresses', ['natural'], sleepSize(M, 799, 0, 0, 22), {
    tagline: 'Springy natural latex that sleeps cool', material: 'Latex', firmness: 4, positions: ['back', 'stomach', 'mixed'], warranty_years: 12,
    description: 'Latex pushes back gently, so you lie on Meadow instead of in it. Air channels run through the core and help heat escape on warm nights.',
    materials: 'Natural latex core, wool and cotton cover.' }),
  product('haze-mattress', 'Haze Mattress', 'Mattresses', ['ivory'], sleepSize(M.slice(2), 1190, 0, 0, 32, 1340), {
    tagline: 'Deep pillow top over two layers of springs', material: 'Pocket springs', firmness: 2, positions: ['side', 'back'], warranty_years: 12, made_to_order: 1,
    description: 'Haze is our deepest mattress. A thick pillow top softens the surface while two layers of springs carry the weight underneath.',
    materials: 'Double pocket springs, latex and wool pillow top, woven cover.' }),
  product('pebble-mattress', 'Pebble Mattress', 'Mattresses', ['white'], sleepSize(M.slice(0, 4), 249, 0, 0, 16), {
    tagline: 'Simple foam for guest rooms and first flats', material: 'Foam', firmness: 3, positions: ['back', 'side'], warranty_years: 5,
    description: 'Pebble comes rolled in a box you can carry up the stairs. Unroll it, give it a day to rise, and it is ready.',
    materials: 'Support foam, washable knit cover.' }),

  product('alder-bed', 'Alder Bed', 'Beds', ['oak', 'walnut'], sleepSize([140, 160, 180], 690, 12, 10, 98), {
    tagline: 'Low platform in solid wood', material: 'Solid wood', best_seller: 1, warranty_years: 5, assembly_fee: 35,
    description: 'Alder sits low, with a wide ledge around the mattress and a two-board headboard. The slats are included, so you only add a mattress.',
    materials: 'Solid wood frame with oiled finish, birch slats.' }),
  product('linden-bed', 'Linden Bed', 'Beds', ['sand', 'mulberry', 'slate'], sleepSize([140, 160, 180], 790, 18, 14, 116, 890), {
    tagline: 'Upholstered, with a tall channelled headboard', material: 'Fabric', best_seller: 1, warranty_years: 5, assembly_fee: 35,
    description: 'The padded channels of Linden are deep enough to lean on with a book. The base is upholstered all the way round, so there are no hard corners to catch a shin.',
    materials: 'Woven polyester fabric, pine and plywood frame, walnut-stained legs, birch slats.' }),
  product('juno-bed', 'Juno Storage Bed', 'Beds', ['greige', 'olive'], sleepSize([140, 160, 180], 890, 14, 12, 109), {
    tagline: 'Four full-depth drawers under the mattress', material: 'Fabric', warranty_years: 5, assembly_fee: 50, made_to_order: 1,
    description: 'Juno hides four drawers in its base, two on each side. Winter bedding goes in, and the floor stays clear.',
    materials: 'Woven polyester fabric, plywood drawers on metal runners, birch slats.' }),
  product('wren-bed', 'Wren Bed', 'Beds', ['ash', 'black'], sleepSize([90, 140, 160], 590, 10, 8, 110), {
    tagline: 'Light spindle headboard for smaller rooms', material: 'Solid wood', warranty_years: 5, assembly_fee: 35,
    description: 'You can see through the spindles of Wren, so it takes up less of a small bedroom than a solid headboard. It stands 24 cm off the floor, high enough to clean under.',
    materials: 'Solid ash with matt lacquer, birch slats.' }),

  product('harbor-sofa', 'Harbor Sofa', 'Sofas', ['oatmeal', 'forest', 'mulberry'], [S('2 seats', 168, 94, 86, 890), S('3 seats', 220, 94, 86, 1090)], {
    tagline: 'Deep seats and round arms', material: 'Fabric', best_seller: 1, warranty_years: 5, assembly_fee: 20,
    description: 'Harbor is the sofa for long evenings. The seat is deep enough to pull your feet up, and all the cushion covers come off for cleaning.',
    materials: 'Textured polyester weave, foam and fibre cushions, solid pine frame, walnut-stained legs.' }),
  product('fjord-corner-sofa', 'Fjord Corner Sofa', 'Sofas', ['stone', 'charcoal'], [S('4 seats', 270, 166, 88, 1690, 1890)], {
    tagline: 'Room for everyone, with a long chaise', material: 'Fabric', warranty_years: 5, assembly_fee: 40, made_to_order: 1,
    description: 'Fjord turns a corner and gives one of you somewhere to stretch out. Choose the side for the chaise when we call to confirm your order.',
    materials: 'Hard-wearing polyester weave, foam cushions on springs, plywood frame, steel legs.' }),
  product('nook-sofa-bed', 'Nook Sofa Bed', 'Sofas', ['mist', 'rust'], [S('3 seats', 196, 95, 84, 790)], {
    tagline: 'A sofa by day, a double bed by night', material: 'Fabric', warranty_years: 3, assembly_fee: 20,
    description: 'Lift the back cushions off, pull the base forward, and Nook becomes a 140 × 190 cm bed. It takes about a minute.',
    materials: 'Polyester weave, tufted foam mattress, solid oak sides.' }),

  product('hollis-wardrobe', 'Hollis Wardrobe', 'Wardrobes', ['oak', 'walnut'], [S('3 doors', 150, 60, 210, 980)], {
    tagline: 'Three doors above two wide drawers', material: 'Wood veneer', best_seller: 1, warranty_years: 5, assembly_fee: 60,
    description: 'Behind two of the doors is a full-length rail, behind the third a stack of shelves. Shoes and jumpers go in the drawers.',
    materials: 'Wood veneer on board, solid wood legs, brass-coloured knobs.' }),
  product('vale-wardrobe', 'Vale Sliding Wardrobe', 'Wardrobes', ['oak', 'white'], [S('180 cm', 180, 62, 216, 1150), S('220 cm', 220, 62, 216, 1390)], {
    tagline: 'Sliding doors and a full-length mirror', material: 'Wood veneer', warranty_years: 5, assembly_fee: 80,
    description: 'Sliding doors need no space in front, so Vale fits where hinged doors would hit the bed. One door is a mirror from top to bottom.',
    materials: 'Wood veneer on board, safety-backed mirror, aluminium tracks.' }),
  product('marlow-wardrobe', 'Marlow Wardrobe', 'Wardrobes', ['chalk', 'sage'], [S('4 doors', 200, 58, 220, 1290)], {
    tagline: 'Four fluted doors in matt paint', material: 'Painted board', warranty_years: 5, assembly_fee: 80, made_to_order: 1,
    description: 'Marlow is two metres of calm storage. Inside are two rails, six shelves and room on top for suitcases.',
    materials: 'Painted MDF doors, laminated board inside, brass-coloured handles.' }),

  product('orrin-dining-table', 'Orrin Round Table', 'Tables', ['oak', 'walnut'], [S('Ø 100 cm', 100, 100, 75, 540), S('Ø 120 cm', 120, 120, 75, 640)], {
    tagline: 'One central leg, so chairs fit anywhere', material: 'Solid wood', best_seller: 1, warranty_years: 5, assembly_fee: 20,
    description: 'With no corners and no legs in the way, Orrin seats four in comfort and six at a squeeze in the larger size.',
    materials: 'Solid wood top and base with oiled finish.' }),
  product('tove-dining-table', 'Tove Extending Table', 'Tables', ['oak', 'black'], [S('180–230 cm', 180, 90, 75, 790)], {
    tagline: 'Seats six, then eight', material: 'Solid wood', warranty_years: 5, assembly_fee: 25,
    description: 'Pull the two halves of Tove apart and drop in the spare leaf to gain 50 cm. The leaf stores under the top.',
    materials: 'Solid wood legs, veneered top, steel runners.' }),
  product('isle-coffee-table', 'Isle Coffee Tables', 'Tables', ['walnut', 'oak'], [S('Set of 2', 104, 84, 38, 390)], {
    tagline: 'A nesting pair at two heights', material: 'Solid wood', warranty_years: 3,
    description: 'Push the two tables together in the middle of the room, or move the small one beside an armchair. They arrive assembled.',
    materials: 'Solid wood with matt lacquer.' }),
  product('perch-bedside-table', 'Perch Bedside Table', 'Tables', ['oak', 'walnut'], [S('45 cm', 45, 38, 53, 159)], {
    tagline: 'One quiet drawer for the small things', material: 'Solid wood', warranty_years: 3,
    description: 'Perch lines up with the top of most mattresses. The drawer closes softly, so you will not wake anyone. It arrives assembled.',
    materials: 'Solid wood, brass-coloured knob.' }),

  product('finch-chair', 'Finch Chair', 'Chairs', ['oak', 'black'], [S('Standard', 45, 52, 83, 129)], {
    tagline: 'A light spindle-back dining chair', material: 'Solid wood', best_seller: 1, warranty_years: 3,
    description: 'Finch weighs under 5 kg and is easy to lift with one hand. The back leans slightly, which makes long dinners more comfortable.',
    materials: 'Solid wood with matt lacquer.' }),
  product('clement-chair', 'Clement Chair', 'Chairs', ['sand', 'forest', 'mulberry'], [S('Standard', 48, 56, 95, 169)], {
    tagline: 'Padded seat and a back that hugs', material: 'Fabric', warranty_years: 3,
    description: 'The curved back of Clement supports you without arms, so it slides right under the table.',
    materials: 'Polyester weave, moulded foam, walnut-stained ash legs.' }),
  product('lull-armchair', 'Lull Armchair', 'Chairs', ['cream', 'rust'], [S('Standard', 85, 84, 95, 490, 560)], {
    tagline: 'A reading chair in soft bouclé', material: 'Fabric', warranty_years: 5,
    description: 'Lull has a high back and arms at the right height for a book. Put it by a window.',
    materials: 'Bouclé fabric, foam over webbing, solid oak legs.' }),
];

// Shown with an "Example review" label and left out of ratings until real ones arrive.
export const reviews = [
  { slug: 'dune-mattress', author: 'Example customer', rating: 5, text: 'This is where a real review will appear. Shoppers can leave one on any product page.' },
  { slug: 'linden-bed', author: 'Example customer', rating: 5, text: 'Reviews wait in the admin panel until you approve them.' },
  { slug: 'harbor-sofa', author: 'Example customer', rating: 4, text: 'Reviewers who enter their order number get a “Verified purchase” label.' },
];
