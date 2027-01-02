import { existsSync } from 'node:fs';

// First catalogue. Entries made with real() are the store's own goods and say only what its posters and
// messages say. Dune, Pebble and Meadow are confirmed too. Everything else is a sample to replace in the admin panel.
export const CATEGORIES = ['Mattresses', 'Beds', 'Pillows', 'Sofas', 'Wardrobes', 'Tables', 'Chairs'];

const C = {
  ivory: ['Зааны ясан цагаан', '#efe9dd', 'White'], natural: ['Байгалийн', '#e6dcc4', 'Beige'], white: ['Цагаан', '#f4f2ee', 'White'],
  oak: ['Царс', '#c69f6c', 'Light wood'], ash: ['Яс мод', '#d9c29b', 'Light wood'], walnut: ['Хушга', '#6b4630', 'Dark wood'], black: ['Хар', '#2b2826', 'Black'],
  sand: ['Элсэн шаргал', '#c9bba5', 'Beige'], oatmeal: ['Овъёос', '#cfc3b0', 'Beige'], cream: ['Цөцгий', '#e2d8c6', 'Beige'], greige: ['Саарал шаргал', '#a79c8d', 'Grey'],
  stone: ['Чулуун саарал', '#b3aba0', 'Grey'], slate: ['Хөх саарал', '#59636b', 'Grey'], charcoal: ['Нүүрсэн саарал', '#4b4b4d', 'Grey'], mist: ['Манан цэнхэр', '#a8b1b2', 'Blue'],
  olive: ['Олив', '#6d6c4e', 'Green'], forest: ['Ойн ногоон', '#46574a', 'Green'], sage: ['Бүдэг ногоон', '#8d9581', 'Green'],
  mulberry: ['Бор улаан', '#63303d', 'Red'], rust: ['Зэвэн улаан', '#9d5a3c', 'Orange'], chalk: ['Шохойн цагаан', '#e6e1d8', 'White'],
  navy: ['Хар хөх', '#1f2740', 'Blue'], whitenavy: ['Цагаан, хар хөх', '#33415f', 'White'], teal: ['Хөх', '#2f6376', 'Blue'], paleblue: ['Цайвар цэнхэр', '#cfd9ea', 'Blue'],
  whitegrey: ['Цагаан, саарал', '#b9b9b6', 'White'], greyblack: ['Саарал, хар', '#77787a', 'Grey'], whiteblack: ['Цагаан, хар', '#3a3938', 'White'], checker: ['Хар, ногоон', '#1f5f68', 'Black'],
  darkbrown: ['Хар хүрэн', '#3a2a20', 'Brown'], brown: ['Бор', '#8f8068', 'Brown'], lightbeige: ['Цайвар бэйж', '#e9e2d6', 'Beige'],
  lightgrey: ['Цайвар саарал', '#cfcbc2', 'Grey'], taupe: ['Саарал бор', '#7a6a68', 'Grey'], woven: ['Саарал', '#a9a9a6', 'Grey'], caramel: ['Карамель', '#b56a2a', 'Orange'], beige: ['Шаргал', '#d8c9b3', 'Beige'],
};
// Sample prices below are rough numbers, scaled to tugrug and rounded to 10,000.
const price = (n) => Math.round((n * 3500) / 10000) * 10000;
const SCALE = { 90: 0.62, 120: 0.77, 140: 0.89, 160: 1, 180: 1.13, 200: 1.27 };
const sleepSize = (widths, base, extraW, extraL, height, old) => widths.map((w) => ({
  size: `${w}×200`, width: w + extraW, depth: 200 + extraL, height, price: price(base * SCALE[w]), old_price: old ? price(old * SCALE[w]) : null }));
// Dune, Pebble and Meadow hold only what the store confirmed: 140×200 at this price, in stock.
// Height 0 and warranty 0 mean "not stated" and are left off the site.
const confirmed = (p) => [{ size: '140×200', width: 140, depth: 200, height: 0, price: p, old_price: null, stock: 8 }];
const S = (size, width, depth, height, p, old) => ({ size, width, depth, height, price: price(p), old_price: old ? price(old) : null });

let n = 0;
function product(slug, name, category, colorKeys, sizes, rest) {
  const colors = colorKeys.map((k) => ({ name: C[k][0], hex: C[k][1], family: C[k][2] }));
  const img = (k) => `/img/products/${slug}-${k}.webp`;
  const images = [
    { src: img(colorKeys[0]), color: colors[0].name }, { src: img('front'), color: null }, { src: img('detail'), color: null },
    ...colorKeys.slice(1).map((k) => ({ src: img(k), color: C[k][0] })),
  ].filter((i) => existsSync(new URL(`../public${i.src}`, import.meta.url)));
  const variants = sizes.flatMap((s) => colors.map((c) => ({ ...s, color: c.name, stock: s.stock ?? ([6, 3, 9, 0, 12, 2, 7][n++ % 7] || (rest.best_seller ? 5 : 0)) })));
  return { slug, name, category, colors, images, variants, ...rest };
}
// A real product. Photos are <slug>-1.webp, -2.webp and so on. No sizes means no price yet: the site says "ask".
// Width 0 means the outer size is not known, lead 0 the delivery time, warranty 0 the warranty. None of them is shown.
const STOCK = 5; // not counted yet, correct it in the admin panel
const at = (size, p, old = null, width = 0, depth = 0, height = 0) => ({ size, width, depth, height, price: p, old_price: old, stock: STOCK });
function real(slug, name, category, colorKey, photos, sizes, rest) {
  const [color, hex, family] = C[colorKey];
  return { slug, name, category, colors: [{ name: color, hex, family }], images: Array.from({ length: photos }, (_, i) => ({ src: `/img/products/${slug}-${i + 1}.webp`, color: null })),
    variants: sizes.map((s) => ({ ...s, color })), material: '', materials: '', positions: [], warranty_years: 0, lead_min: 0, lead_max: 0, ...rest };
}
const M = [90, 120, 140, 160, 180, 200];

export const products = [
  real('latex-mattress', 'Latex матрас', 'Mattresses', 'whitenavy', 3, [at('150×200', 729000, 929000, 150, 200, 25), at('160×200', 779000, 979000, 160, 200, 25), at('180×200', 789000, 989000, 180, 200, 25)], {
    tagline: '25 см зузаан, дунд зэргийн хатуу', material: 'Тусгаарлагдсан пүрш', materials: 'Латекс, тус бүр ууталсан карбон ган пүрш, агаар нэвтрүүлэх даавуу.', firmness: 3, best_seller: 1,
    description: 'SD07. Латекстай, пүрш бүр нь тусдаа ууталсан матрас. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  real('coolgel-mattress', 'Coolgel матрас', 'Mattresses', 'whitegrey', 1, [at('150×200', 1250000, 1520000, 150, 200, 25), at('180×200', 1420000, 1620000, 180, 200, 25)], {
    tagline: '25 см зузаан, сэрүүцүүлэгч гельтэй', material: 'Тусгаарлагдсан пүрш', materials: 'Сэрүүцүүлэгч гель, санах ойтой хөөс, тус бүр ууталсан пүрш.', best_seller: 1,
    description: 'SD01. Сэрүүцүүлэгч гельтэй тул халдаггүй, санах ойтой хөөстэй матрас. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  real('coolmax-mattress', 'Coolmax матрас', 'Mattresses', 'greyblack', 1, [at('150×200', 1290000, 1650000, 150, 200, 30), at('180×200', 1390000, 1750000, 180, 200, 30)], {
    tagline: '30 см зузаан, хатуу', material: 'Тусгаарлагдсан пүрш', materials: 'Латекс, тус бүр ууталсан карбон ган пүрш.', firmness: 5, best_seller: 1,
    description: 'SD05. Хатуу төрлийн матрас. Латекстай, пүрш бүр нь тусдаа ууталсан. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  real('doli-mattress', 'Doli матрас', 'Mattresses', 'whiteblack', 1, [at('150×200', 924000, 1320000, 150, 200, 24), at('160×200', 969000, 1380000, 160, 200, 24)], {
    tagline: '24 см зузаан, дунд зэргийн хатуу', material: 'Пүрш', materials: 'Пүрш.', firmness: 3,
    description: 'SD03. Пүрштэй, дунд зэргийн хатуу матрас. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй.' }),
  real('pocket-mattress', 'Pocket Coil матрас', 'Mattresses', 'whitenavy', 1, [at('180×200', 790000, null, 180, 200, 22)], {
    tagline: '22 см зузаан, зөөлөн', material: 'Тусгаарлагдсан пүрш', materials: 'Латекс, тус бүр ууталсан карбон ган пүрш.', firmness: 2,
    description: 'SD06. Зөөлөн матрас. Латекстай, пүрш бүр нь тусдаа ууталсан. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй.' }),
  real('eco-mattress', 'Eco матрас', 'Mattresses', 'beige', 1, [at('90×190', 490000, null, 90, 190, 22), at('90×200', 520000, null, 90, 200, 22), at('120×200', 590000, null, 120, 200, 22), at('150×200', 690000, null, 150, 200, 22)], {
    tagline: '22 см зузаан, Eco даавуун гадартай', material: 'Тусгаарлагдсан пүрш', materials: 'Eco даавуун гадар, тус бүр ууталсан карбон ган пүрш.',
    description: 'Дээрээ гудастай тул нэмэлт гудас тавих шаардлагагүй. Пүрш бүр нь тусдаа ууталсан. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  real('memory-mattress', 'Memory Foam матрас', 'Mattresses', 'checker', 1, [at('150×200', 1800000, 2390000, 150, 200, 30)], {
    tagline: '30 см зузаан, хоёр өөр зөөлөнтэй', material: 'Санах ойтой хөөс', materials: 'Санах ойтой хөөс, пүршгүй.', firmness: 2, positions: ['side', 'back', 'stomach'],
    description: 'SD08. Нэг тал нь зөөлөн, хажуугаараа унтдаг хүнд. Нөгөө тал нь арай хатуувтар, дээшээ болон доошоо харж унтдаг хүнд. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  real('natural-mattress', 'Natural Memory Foam матрас', 'Mattresses', 'darkbrown', 1, [at('150×200', 1690000, 2190000, 150, 200, 35)], {
    tagline: '35 см зузаан, зөөлөн, хоёр талаараа хэрэглэнэ', material: 'Санах ойтой хөөс', materials: 'Санах ойтой хөөс, пүршгүй.', firmness: 2,
    description: 'SD10. Биеийн хэлбэрээр сууж өгдөг зөөлөн матрас. Хоёр талаар нь эргүүлж хэрэглэж болно. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  product('dune-mattress', 'Dune матрас', 'Mattresses', ['ivory'], confirmed(1710000), {
    tagline: 'Дунд зэргийн хатуулагтай, тусгаарлагдсан пүрштэй', material: 'Тусгаарлагдсан пүрш', firmness: 3, positions: ['back'], best_seller: 1, warranty_years: 0, lead_min: 0, lead_max: 0,
    description: 'Dune бол тусгаарлагдсан пүрштэй, дунд зэргийн хатуулагтай матрас. Дээшээ харж унтахад нурууны доод хэсгийг тулна.',
    materials: 'Гол материал: тусгаарлагдсан пүрш.' }),
  product('meadow-mattress', 'Meadow матрас', 'Mattresses', ['natural'], confirmed(2490000), {
    tagline: 'Дундаас хатуувтар, латекс матрас', material: 'Латекс', firmness: 4, positions: ['back'], warranty_years: 0, lead_min: 0, lead_max: 0,
    description: 'Meadow бол дундаас хатуувтар латекс матрас. Дээшээ харж унтахад нурууны доод хэсгийг тулна.',
    materials: 'Гол материал: латекс.' }),
  product('pebble-mattress', 'Pebble матрас', 'Mattresses', ['white'], confirmed(780000), {
    tagline: 'Дунд зэргийн хатуулагтай хөөсөн матрас', material: 'Хөөс', firmness: 3, positions: ['back'], warranty_years: 0, lead_min: 0, lead_max: 0,
    description: 'Pebble бол дунд зэргийн хатуулагтай хөөсөн матрас. Дээшээ харж унтахад нурууны доод хэсгийг тулна.',
    materials: 'Гол материал: хөөс.' }),

  real('hybrid-bed', 'Hybrid даавуун ор', 'Beds', 'charcoal', 1, [at('100×200', 1350000, 1600000), at('120×200', 1450000, 1700000), at('150×200', 1550000, 1800000), at('180×200', 1650000, 1900000)], {
    tagline: 'Матрастайгаа хамт, дөрвөн хэмжээтэй', material: 'Даавуу', materials: 'Даавуу.', best_seller: 1, with_mattress: 1,
    description: 'Хар саарал даавуун ор. Толгой, хүрээний даавуу нь хуниастай. Үнэд матрас нь орсон.' }),
  real('leather-bed', 'S282 арьсан ор', 'Beds', 'beige', 4, [at('180×200', 2970000, 3300000)], {
    tagline: 'Босоо оёдолтой дугуй толгой, бараан модон хүрээ', material: 'Арьс', materials: 'Арьс.', best_seller: 1,
    description: 'Шаргал өнгийн арьсан ор. Толгойн хажуу ирмэг, орны хүрээ нь бараан модон өнгөтэй.' }),
  real('cube-bed', 'G62 хамбан ор', 'Beds', 'taupe', 5, [at('180×200', 2690000, 2990000)], {
    tagline: 'Том дөрвөлжин зөөлөвчтэй, намхан ор', material: 'Хамба', materials: 'Хамба.', best_seller: 1,
    description: 'Толгой болон хүрээг нь том дөрвөлжин зөөлөвчөөр бүрсэн. Мишээл Экспо дахь дэлгүүрт дэлгээстэй байна.' }),
  real('navy-bed', 'S318 хамбан ор', 'Beds', 'navy', 4, [at('150×200', 2700000, 3000000), at('180×200', 2880000, 3200000)], {
    tagline: 'Хоёр талаараа нугалсан толгой, цайвар хөвөө', material: 'Хамба', materials: 'Хамба.', best_seller: 1,
    description: 'Хар хөх өнгөтэй. Толгойн хоёр тал нь урагш нугалсан, ирмэгийг нь цайвар хөвөөгөөр тодруулсан.' }),
  real('blue-bed', 'G68 хамбан ор', 'Beds', 'teal', 4, [at('150×200', 2490000, 2850000), at('180×200', 2590000, 2900000)], {
    tagline: 'Матрас бэлгэнд, зузаан зөөлөн толгой', material: 'Хамба', materials: 'Хамба.', best_seller: 1, with_mattress: 1,
    description: 'Хөх өнгөтэй, толгойг нь хөндлөн оёдлоор зузаан зөөлөн хэсгүүдэд хуваасан. Матрасны доор модон банзан суурьтай. Матрас бэлгэнд дагалдана.' }),
  real('s302-bed', 'S302 арьсан ор', 'Beds', 'sand', 1, [at('150×200', 2490000, 2790000), at('180×200', 2590000, 2990000)], {
    tagline: 'Матрас бэлгэнд, товчлууртай толгой', material: 'Арьс', materials: 'Арьс.', with_mattress: 1,
    description: 'Шаргал бор өнгийн арьсан ор, толгой дээрээ гурван гүн товчлууртай. Матрас бэлгэнд дагалдана.' }),
  real('s105-bed', 'S105 тэди ор', 'Beds', 'brown', 5, [at('180×200', 2450000, 2750000)], {
    tagline: 'Товчлууртай зөөлөн толгой', material: 'Тэди даавуу', materials: 'Тэди даавуу.',
    description: 'Бор өнгийн тэди даавуун ор. Толгойг нь товчлуур хэлбэрийн оёдлоор хуваасан.' }),
  real('b281-bed', '281 тэди тааран ор', 'Beds', 'lightgrey', 1, [at('150×200', 2700000, 3000000)], {
    tagline: 'Хажуу тал нь нугарсан толгой', material: 'Тэди таар', materials: 'Тэди таар.',
    description: 'Цайвар өнгийн тэди тааран даавуугаар бүрсэн. Толгойн хажуу тал нь урагш нугарсан.' }),
  real('s262-bed', 'S262 арьсан ор', 'Beds', 'lightbeige', 1, [at('180×200', 2240000, 2490000)], {
    tagline: 'Дугуй толгой, нимгэн хүрээ', material: 'Арьс', materials: 'Арьс.',
    description: 'Цайвар бэйж өнгийн арьсан ор. Дугуй толгойтой, нимгэн хүрээ нь шалнаас өндөр байрлана.' }),
  real('s139-bed', 'S139 арьсан ор', 'Beds', 'black', 1, [at('180×200', 1800000, 2490000)], {
    tagline: 'Дөрвөлжин оёдолтой толгой, нарийн хөл', material: 'Арьс', materials: 'Арьс.',
    description: 'Хар арьсан ор. Толгойг нь жижиг дөрвөлжин оёдлоор хуваасан, нарийн хар хөлтэй.' }),
  real('woven-bed', 'Тааран даавуун ор', 'Beds', 'woven', 1, [at('180×200', 3200000)], {
    tagline: 'Дээд зэргийн тааран даавуу', material: 'Даавуу', materials: 'Дээд зэргийн тааран даавуу.', best_seller: 1,
    description: 'Саарал нэхээстэй тааран даавуугаар бүрсэн, намхан өргөн хүрээтэй ор.' }),
  real('split-headboard-bed', 'Хоёр хэсэг толгойтой ор', 'Beds', 'lightgrey', 4, [], {
    tagline: 'Бөөрөнхий ирмэгтэй, хоёр хэсэг толгой', best_seller: 1,
    description: 'Цайвар саарал өнгөтэй. Толгойн хоёр хэсэг нь өөр өөр өндөртэй, ирмэг нь бөөрөнхий.' }),
  real('gold-corner-bed', 'Алтлаг булантай ор', 'Beds', 'beige', 3, [], {
    tagline: 'Зөөлөн даавуу, алтлаг өнгийн булан', material: 'Даавуу', materials: 'Зөөлөн даавуу, төмөр суурь тавцан.',
    description: 'Шаргал даавуун ор, булан бүрт нь алтлаг өнгийн чимэглэлтэй. Төмөр суурь тавцан нь агаар сайн нэвтрүүлнэ.' }),
  real('arch-bed', 'Хос нуман толгойтой ор', 'Beds', 'charcoal', 4, [], {
    tagline: 'Хоёр том нуман толгой, алтлаг чимэглэл',
    description: 'Нүүрсэн саарал өнгөтэй, бөөрөнхий намхан хүрээтэй. Матрасыг сонголтоор нэмж болно.' }),
  real('cream-bed', 'Цөцгий өнгийн ор', 'Beds', 'cream', 3, [], {
    tagline: 'Дугуй толгой, нимгэн хүрээ', description: 'Цөцгий өнгөтэй, босоо оёдолтой дугуй толгойтой. Нимгэн хүрээ нь шалнаас өндөр байрлана.' }),
  real('caramel-bed', 'Карамель өнгийн ор', 'Beds', 'caramel', 3, [], {
    tagline: 'Товчлууртай өндөр толгой', description: 'Дулаан карамель өнгөтэй, толгой дээрээ гурван товчлууртай ор.' }),
  real('tufted-bed', 'Итали загварын ор', 'Beds', 'beige', 4, [], {
    tagline: 'Товчлууртай өндөр толгой, бараан модон хүрээ', description: 'Өндөр толгой нь хоёр талаараа урагш нугалсан, товчлуур хэлбэрийн гүн оёдолтой. Хүрээ, хөл нь бараан модон өнгөтэй.' }),

  real('air-pillow', 'P1-AIR дэр', 'Pillows', 'paleblue', 1, [], {
    tagline: 'Санах ойтой хөөсөн дэр', material: 'Санах ойтой хөөс', materials: 'Санах ойтой хөөс.', best_seller: 1,
    description: 'Стандарт хэмжээтэй. Хажуугаараа, дээшээ эсвэл түрүүлгээ харж унтдаг хүнд зориулсан.' }),

  product('harbor-sofa', 'Harbor буйдан', 'Sofas', ['oatmeal', 'forest', 'mulberry'], [S('2 суудал', 168, 94, 86, 890), S('3 суудал', 220, 94, 86, 1090)], {
    tagline: 'Гүн суудал, дугуй түшлэг', material: 'Даавуу', best_seller: 1, warranty_years: 0, assembly_fee: 40000,
    description: 'Harbor бол урт оройд зориулсан буйдан. Суудал нь хөлөө дээш хийгээд суухад хүрэлцэх гүн бөгөөд дэрний бүрээсүүд тайлагдана.',
    materials: 'Полиэстер даавуу, хөөсөн дэр, нарсан рам, модон хөл.' }),
  product('fjord-corner-sofa', 'Fjord булангийн буйдан', 'Sofas', ['stone', 'charcoal'], [S('4 суудал', 270, 166, 88, 1690, 1890)], {
    tagline: 'Бүгдэд зай хүрэлцэх, хэвтэж болох урт суудалтай', material: 'Даавуу', warranty_years: 0, assembly_fee: 80000, made_to_order: 1,
    description: 'Fjord нь буланд тохирч, нэг хүн хөлөө жийж хэвтэх боломжтой. Урт суудлыг аль талд байрлуулахыг захиалга баталгаажуулахдаа сонгоно.',
    materials: 'Бат бөх полиэстер даавуу, пүрш ба хөөсөн суудал, фанеран рам, төмөр хөл.' }),
  product('nook-sofa-bed', 'Nook эвхдэг буйдан', 'Sofas', ['mist', 'rust'], [S('3 суудал', 196, 95, 84, 790)], {
    tagline: 'Өдөр буйдан, шөнө хоёр хүний ор', material: 'Даавуу', warranty_years: 0, assembly_fee: 40000,
    description: 'Түшлэгийн дэрийг аваад суурийг урагш татахад 140 × 190 см ор болно. Ойролцоогоор нэг минут болно.',
    materials: 'Полиэстер даавуу, хөөсөн матрас, цул царс хажуу.' }),

  product('hollis-wardrobe', 'Hollis шүүгээ', 'Wardrobes', ['oak', 'walnut'], [S('3 хаалга', 150, 60, 210, 980)], {
    tagline: 'Гурван хаалга, хоёр өргөн шургуулга', material: 'Модон өнгөлгөөтэй хавтан', best_seller: 1, warranty_years: 0, assembly_fee: 120000,
    description: 'Хоёр хаалганы цаана хувцас өлгөх урт зай, гурав дахийнх нь цаана тавиур бий. Гутал, цамцаа шургуулганд хийнэ.',
    materials: 'Модон өнгөлгөөтэй хавтан, цул модон хөл, гуулин өнгийн бариул.' }),
  product('vale-wardrobe', 'Vale гүйдэг хаалгатай шүүгээ', 'Wardrobes', ['oak', 'white'], [S('180 см', 180, 62, 216, 1150), S('220 см', 220, 62, 216, 1390)], {
    tagline: 'Гүйдэг хаалга, бүтэн биеийн толь', material: 'Модон өнгөлгөөтэй хавтан', warranty_years: 0, assembly_fee: 160000,
    description: 'Гүйдэг хаалга урдаа зай шаарддаггүй тул ортой ойрхон ч тавьж болно. Нэг хаалга нь дээрээс доош бүтэн толь.',
    materials: 'Модон өнгөлгөөтэй хавтан, хамгаалалттай толь, хөнгөн цагаан зам.' }),
  product('marlow-wardrobe', 'Marlow шүүгээ', 'Wardrobes', ['chalk', 'sage'], [S('4 хаалга', 200, 58, 220, 1290)], {
    tagline: 'Судалтай дөрвөн хаалга, матт будаг', material: 'Будсан хавтан', warranty_years: 0, assembly_fee: 160000, made_to_order: 1,
    description: 'Marlow нь хоёр метр өргөн багтаамжтай. Дотроо хоёр өлгүүр, зургаан тавиуртай, дээр нь чемодан тавих зайтай.',
    materials: 'Будсан MDF хаалга, ламинатан хавтан, гуулин өнгийн бариул.' }),

  product('orrin-dining-table', 'Orrin дугуй ширээ', 'Tables', ['oak', 'walnut'], [S('Ø 100 см', 100, 100, 75, 540), S('Ø 120 см', 120, 120, 75, 640)], {
    tagline: 'Голдоо нэг хөлтэй, сандал хаана ч багтана', material: 'Цул мод', best_seller: 1, warranty_years: 0, assembly_fee: 40000,
    description: 'Булан, хөл саад болохгүй тул Orrin-д дөрвүүлээ тухтай, том хэмжээнд нь зургуулаа шахуухан сууна.',
    materials: 'Тосолсон цул модон тавцан, суурь.' }),
  product('tove-dining-table', 'Tove сунадаг ширээ', 'Tables', ['oak', 'black'], [S('180–230 см', 180, 90, 75, 790)], {
    tagline: 'Зургаан хүний, сунгавал найман хүний', material: 'Цул мод', warranty_years: 0, assembly_fee: 50000,
    description: 'Tove-ийн хоёр талыг татаж, нэмэлт хавтанг тавихад 50 см уртасна. Хавтанг ширээний доор хадгална.',
    materials: 'Цул модон хөл, модон өнгөлгөөтэй тавцан, төмөр зам.' }),
  product('isle-coffee-table', 'Isle кофены ширээ', 'Tables', ['walnut', 'oak'], [S('2 ширхэг', 104, 84, 38, 390)], {
    tagline: 'Хоёр өөр өндөртэй хос ширээ', material: 'Цул мод', warranty_years: 0,
    description: 'Хоёр ширээг өрөөний голд нийлүүлж тавих эсвэл жижгийг нь сандлын хажууд байрлуулаарай. Угсарсан ирнэ.',
    materials: 'Матт лактай цул мод.' }),
  product('perch-bedside-table', 'Perch орны хажуугийн ширээ', 'Tables', ['oak', 'walnut'], [S('45 см', 45, 38, 53, 159)], {
    tagline: 'Жижиг зүйлд зориулсан чимээгүй шургуулга', material: 'Цул мод', warranty_years: 0,
    description: 'Perch-ийн өндөр ихэнх матрастай тэнцүү. Шургуулга нь зөөлөн хаагддаг тул хэнийг ч сэрээхгүй. Угсарсан ирнэ.',
    materials: 'Цул мод, гуулин өнгийн бариул.' }),

  product('finch-chair', 'Finch сандал', 'Chairs', ['oak', 'black'], [S('Стандарт', 45, 52, 83, 129)], {
    tagline: 'Хөнгөн модон хоолны сандал', material: 'Цул мод', best_seller: 1, warranty_years: 0,
    description: 'Finch нь 5 кг хүрэхгүй жинтэй, нэг гараар өргөнө. Түшлэг нь бага зэрэг налуу тул удаан суухад эвтэйхэн.',
    materials: 'Матт лактай цул мод.' }),
  product('clement-chair', 'Clement сандал', 'Chairs', ['sand', 'forest', 'mulberry'], [S('Стандарт', 48, 56, 95, 169)], {
    tagline: 'Зөөлөн суудал, тэвэрсэн түшлэг', material: 'Даавуу', warranty_years: 0,
    description: 'Clement-ийн муруй түшлэг нурууг тулах тул гарын түшлэг хэрэггүй, ширээний доор шууд орно.',
    materials: 'Полиэстер даавуу, хэвэнд цутгасан хөөс, модон хөл.' }),
  product('lull-armchair', 'Lull түшлэгтэй сандал', 'Chairs', ['cream', 'rust'], [S('Стандарт', 85, 84, 95, 490, 560)], {
    tagline: 'Зөөлөн букле даавуутай уншлагын сандал', material: 'Даавуу', warranty_years: 0,
    description: 'Lull нь өндөр нуруутай, түшлэг нь ном барихад яг таарсан өндөртэй. Цонхны дэргэд тавиарай.',
    materials: 'Букле даавуу, хөөс, цул царс хөл.' }),
];

// Shown with an "Example review" label and left out of ratings until real ones arrive.
export const reviews = [
  { slug: 'dune-mattress', author: 'Жишээ хэрэглэгч', rating: 5, text: 'Жинхэнэ сэтгэгдэл энд харагдана. Худалдан авагчид барааны хуудас бүрд сэтгэгдэл бичих боломжтой.' },
  { slug: 'leather-bed', author: 'Жишээ хэрэглэгч', rating: 5, text: 'Сэтгэгдлийг админ хэсгээс зөвшөөрсний дараа нийтэлнэ.' },
  { slug: 'harbor-sofa', author: 'Жишээ хэрэглэгч', rating: 4, text: 'Захиалгын дугаараа бичсэн хүн “Худалдан авалт баталгаажсан” тэмдэгтэй болно.' },
];
