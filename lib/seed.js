// First catalogue: the store's own goods. Say only what its posters and messages say.
// A category appears in the menus while it has a product.
export const CATEGORIES = ['Mattresses', 'Beds', 'Pillows', 'Tables'];

const C = {
  black: ['Хар', '#2b2826', 'Black'], sand: ['Элсэн шаргал', '#c9bba5', 'Beige'], charcoal: ['Нүүрсэн саарал', '#4b4b4d', 'Grey'],
  navy: ['Хар хөх', '#1f2740', 'Blue'], whitenavy: ['Цагаан, хар хөх', '#33415f', 'White'], teal: ['Хөх', '#2f6376', 'Blue'], paleblue: ['Цайвар цэнхэр', '#cfd9ea', 'Blue'],
  whitegrey: ['Цагаан, саарал', '#b9b9b6', 'White'], greyblack: ['Саарал, хар', '#77787a', 'Grey'], whiteblack: ['Цагаан, хар', '#3a3938', 'White'], checker: ['Хар, ногоон', '#1f5f68', 'Black'],
  darkbrown: ['Хар хүрэн', '#3a2a20', 'Brown'], brown: ['Бор', '#8f8068', 'Brown'], lightbeige: ['Цайвар бэйж', '#e9e2d6', 'Beige'], lightgrey: ['Цайвар саарал', '#cfcbc2', 'Grey'],
  taupe: ['Саарал бор', '#7a6a68', 'Grey'], woven: ['Саарал', '#a9a9a6', 'Grey'], walnut: ['Хүрэн мод', '#8a5a36', 'Dark wood'], darkwood: ['Бараан хүрэн мод', '#4f3426', 'Dark wood'], caramel: ['Карамель', '#b56a2a', 'Orange'], beige: ['Шаргал', '#d8c9b3', 'Beige'],
};
// Photos are <slug>-1.webp, -2.webp and so on. No sizes means no price yet: the site says "ask".
// Width 0 means the outer size is not known, lead 0 the delivery time, warranty 0 the warranty. None of them is shown.
const STOCK = 5; // of every size, confirmed by the store; change it in the admin panel
const at = (size, p, old = null, width = 0, depth = 0, height = 0) => ({ size, width, depth, height, price: p, old_price: old, stock: STOCK });
// Several colours: a list of colours and, in the same order, how many photos each has.
function product(slug, name, category, colorKeys, photos, sizes, rest) {
  const colors = [colorKeys].flat().map((k) => ({ name: C[k][0], hex: C[k][1], family: C[k][2] }));
  const owners = [photos].flat().flatMap((n, i) => Array(n).fill(colors.length > 1 ? colors[i].name : null));
  return { slug, name, category, colors, images: owners.map((color, i) => ({ src: `/img/products/${slug}-${i + 1}.webp`, color })),
    variants: sizes.flatMap((s) => colors.map((c) => ({ ...s, color: c.name }))), material: '', materials: '', positions: [], warranty_years: 0, lead_min: 0, lead_max: 0, ...rest };
}

export const products = [
  product('latex-mattress', 'Latex матрас', 'Mattresses', 'whitenavy', 3, [at('150×200', 929000, null, 150, 200, 25), at('160×200', 979000, null, 160, 200, 25), at('180×200', 989000, null, 180, 200, 25)], {
    tagline: '25 см зузаан, дунд зэргийн хатуу', material: 'Тусгаарлагдсан пүрш', materials: 'Латекс, тус бүр ууталсан карбон ган пүрш, агаар нэвтрүүлэх даавуу.', firmness: 3, best_seller: 1,
    description: 'SD07. Латекстай, пүрш бүр нь тусдаа ууталсан матрас. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  product('coolgel-mattress', 'Coolgel матрас', 'Mattresses', 'whitegrey', 1, [at('150×200', 1250000, 1520000, 150, 200, 25), at('180×200', 1420000, 1620000, 180, 200, 25)], {
    tagline: '25 см зузаан, сэрүүцүүлэгч гельтэй', material: 'Тусгаарлагдсан пүрш', materials: 'Сэрүүцүүлэгч гель, санах ойтой хөөс, тус бүр ууталсан пүрш.', best_seller: 1,
    description: 'SD01. Сэрүүцүүлэгч гельтэй тул халдаггүй, санах ойтой хөөстэй матрас. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  product('coolmax-mattress', 'Coolmax матрас', 'Mattresses', 'greyblack', 1, [at('150×200', 1290000, 1650000, 150, 200, 30), at('180×200', 1390000, 1750000, 180, 200, 30)], {
    tagline: '30 см зузаан, хатуу', material: 'Тусгаарлагдсан пүрш', materials: 'Латекс, тус бүр ууталсан карбон ган пүрш.', firmness: 5, best_seller: 1,
    description: 'SD05. Хатуу төрлийн матрас. Латекстай, пүрш бүр нь тусдаа ууталсан. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  product('doli-mattress', 'Doli матрас', 'Mattresses', 'whiteblack', 1, [at('150×200', 924000, 1320000, 150, 200, 24), at('160×200', 969000, 1380000, 160, 200, 24)], {
    tagline: '24 см зузаан, дунд зэргийн хатуу', material: 'Пүрш', materials: 'Пүрш.', firmness: 3,
    description: 'SD03. Пүрштэй, дунд зэргийн хатуу матрас. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй.' }),
  product('pocket-mattress', 'Pocket Coil матрас', 'Mattresses', 'whitenavy', 1, [at('180×200', 790000, null, 180, 200, 22)], {
    tagline: '22 см зузаан, зөөлөн', material: 'Тусгаарлагдсан пүрш', materials: 'Латекс, тус бүр ууталсан карбон ган пүрш.', firmness: 2,
    description: 'SD06. Зөөлөн матрас. Латекстай, пүрш бүр нь тусдаа ууталсан. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй.' }),
  product('eco-mattress', 'Eco матрас', 'Mattresses', 'beige', 1, [at('90×190', 490000, null, 90, 190, 22), at('90×200', 520000, null, 90, 200, 22), at('120×200', 590000, null, 120, 200, 22), at('150×200', 690000, null, 150, 200, 22)], {
    tagline: '22 см зузаан, Eco даавуун гадартай', material: 'Тусгаарлагдсан пүрш', materials: 'Eco даавуун гадар, тус бүр ууталсан карбон ган пүрш.',
    description: 'Дээрээ гудастай тул нэмэлт гудас тавих шаардлагагүй. Пүрш бүр нь тусдаа ууталсан. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  product('memory-mattress', 'Memory Foam матрас', 'Mattresses', 'checker', 1, [at('150×200', 1800000, 2390000, 150, 200, 30)], {
    tagline: '30 см зузаан, хоёр өөр зөөлөнтэй', material: 'Санах ойтой хөөс', materials: 'Санах ойтой хөөс, пүршгүй.', firmness: 2, positions: ['side', 'back', 'stomach'],
    description: 'SD08. Нэг тал нь зөөлөн, хажуугаараа унтдаг хүнд. Нөгөө тал нь арай хатуувтар, дээшээ болон доошоо харж унтдаг хүнд. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),
  product('natural-mattress', 'Natural Memory Foam матрас', 'Mattresses', 'darkbrown', 1, [at('150×200', 1690000, 2190000, 150, 200, 35)], {
    tagline: '35 см зузаан, зөөлөн, хоёр талаараа хэрэглэнэ', material: 'Санах ойтой хөөс', materials: 'Санах ойтой хөөс, пүршгүй.', firmness: 2,
    description: 'SD10. Биеийн хэлбэрээр сууж өгдөг зөөлөн матрас. Хоёр талаар нь эргүүлж хэрэглэж болно. Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй. Дээр нь нэмэлт гудас тавих шаардлагагүй. Нян бактери, хачиг, чийгнээс хамгаалалттай.' }),

  product('hybrid-bed', 'Hybrid даавуун ор', 'Beds', 'charcoal', 1, [at('100×200', 1350000, 1600000), at('120×200', 1450000, 1700000), at('150×200', 1550000, 1800000), at('180×200', 1650000, 1900000)], {
    tagline: 'Матрастайгаа хамт, дөрвөн хэмжээтэй', material: 'Даавуу', materials: 'Даавуу.', best_seller: 1, with_mattress: 1,
    description: 'Хар саарал даавуун ор. Толгой, хүрээний даавуу нь хуниастай. Үнэд матрас нь орсон.' }),
  product('leather-bed', 'S282 арьсан ор', 'Beds', 'beige', 4, [at('180×200', 2970000, 3300000)], {
    tagline: 'Босоо оёдолтой дугуй толгой, бараан модон хүрээ', material: 'Арьс', materials: 'Арьс.', best_seller: 1,
    description: 'Шаргал өнгийн арьсан ор. Толгойн хажуу ирмэг, орны хүрээ нь бараан модон өнгөтэй.' }),
  product('cube-bed', 'G62 хамбан ор', 'Beds', 'taupe', 5, [at('180×200', 2690000, 2990000)], {
    tagline: 'Том дөрвөлжин зөөлөвчтэй, намхан ор', material: 'Хамба', materials: 'Хамба.', best_seller: 1,
    description: 'Толгой болон хүрээг нь том дөрвөлжин зөөлөвчөөр бүрсэн. Мишээл Экспо дахь дэлгүүрт дэлгээстэй байна.' }),
  product('navy-bed', 'S318 хамбан ор', 'Beds', 'navy', 4, [at('150×200', 2700000, 3000000), at('180×200', 2880000, 3200000)], {
    tagline: 'Хоёр талаараа нугалсан толгой, цайвар хөвөө', material: 'Хамба', materials: 'Хамба.', best_seller: 1,
    description: 'Хар хөх өнгөтэй. Толгойн хоёр тал нь урагш нугалсан, ирмэгийг нь цайвар хөвөөгөөр тодруулсан.' }),
  product('blue-bed', 'G68 хамбан ор', 'Beds', 'teal', 4, [at('150×200', 2490000, 2850000), at('180×200', 2590000, 2900000)], {
    tagline: 'Матрас бэлгэнд, зузаан зөөлөн толгой', material: 'Хамба', materials: 'Хамба.', best_seller: 1, with_mattress: 1,
    description: 'Хөх өнгөтэй, толгойг нь хөндлөн оёдлоор зузаан зөөлөн хэсгүүдэд хуваасан. Матрасны доор модон банзан суурьтай. Матрас бэлгэнд дагалдана.' }),
  product('s302-bed', 'S302 арьсан ор', 'Beds', ['sand', 'caramel'], [1, 3], [at('150×200', 2511000, 2790000), at('180×200', 2691000, 2990000)], {
    tagline: 'Гурван гүн товчлууртай өндөр толгой', material: 'Арьс', materials: 'Арьс.',
    description: 'Толгой дээрээ гурван гүн товчлууртай арьсан ор.' }),
  product('s105-bed', 'S105 тэди ор', 'Beds', 'brown', 5, [at('180×200', 2450000, 2750000)], {
    tagline: 'Товчлууртай зөөлөн толгой', material: 'Тэди даавуу', materials: 'Тэди даавуу.',
    description: 'Бор өнгийн тэди даавуун ор. Толгойг нь товчлуур хэлбэрийн оёдлоор хуваасан.' }),
  product('b281-bed', '281 тэди тааран ор', 'Beds', 'lightgrey', 1, [at('150×200', 2700000, 3000000)], {
    tagline: 'Хажуу тал нь нугарсан толгой', material: 'Тэди таар', materials: 'Тэди таар.',
    description: 'Цайвар өнгийн тэди тааран даавуугаар бүрсэн. Толгойн хажуу тал нь урагш нугарсан.' }),
  product('s262-bed', 'S262 арьсан ор', 'Beds', 'lightbeige', 4, [at('180×200', 2240000, 2490000)], {
    tagline: 'Дугуй толгой, нимгэн хүрээ', material: 'Арьс', materials: 'Арьс.',
    description: 'Цайвар бэйж өнгийн арьсан ор. Дугуй толгойтой, нимгэн хүрээ нь шалнаас өндөр байрлана.' }),
  product('s139-bed', 'S139 арьсан ор', 'Beds', 'black', 1, [at('180×200', 1800000, 2490000)], {
    tagline: 'Дөрвөлжин оёдолтой толгой, нарийн хөл', material: 'Арьс', materials: 'Арьс.',
    description: 'Хар арьсан ор. Толгойг нь жижиг дөрвөлжин оёдлоор хуваасан, нарийн хар хөлтэй.' }),
  product('woven-bed', 'Тааран даавуун ор', 'Beds', 'woven', 1, [at('180×200', 3200000)], {
    tagline: 'Дээд зэргийн тааран даавуу', material: 'Даавуу', materials: 'Дээд зэргийн тааран даавуу.', best_seller: 1,
    description: 'Саарал нэхээстэй тааран даавуугаар бүрсэн, намхан өргөн хүрээтэй ор.' }),
  product('split-headboard-bed', '310 цагаан тэди ор', 'Beds', 'lightgrey', 4, [at('150×200', 2850000), at('180×200', 2950000)], {
    tagline: 'Бөөрөнхий ирмэгтэй, хоёр хэсэг толгой', material: 'Тэди даавуу', materials: 'Тэди даавуу.', best_seller: 1,
    description: 'Цайвар өнгийн тэди ор. Толгойн хоёр хэсэг нь өөр өөр өндөртэй, ирмэг нь бөөрөнхий.' }),
  product('gold-corner-bed', 'S266 тэди ор', 'Beds', 'beige', 3, [at('150×200', 2590000), at('180×200', 2690000)], {
    tagline: 'Зөөлөн даавуу, алтлаг өнгийн булан', material: 'Тэди даавуу', materials: 'Тэди даавуу, төмөр суурь тавцан.',
    description: 'Шаргал тэди даавуун ор, булан бүрт нь алтлаг өнгийн чимэглэлтэй. Төмөр суурь тавцан нь агаар сайн нэвтрүүлнэ.' }),
  product('arch-bed', '312 тааран даавуун ор', 'Beds', 'charcoal', 4, [at('150×200', 2850000), at('180×200', 2950000)], {
    tagline: 'Хоёр том нуман толгой, алтлаг чимэглэл', material: 'Даавуу', materials: 'Тааран даавуу.',
    description: 'Нүүрсэн саарал өнгөтэй, бөөрөнхий намхан хүрээтэй тааран даавуун ор.' }),
  product('tufted-bed', '316 арьсан ор', 'Beds', 'beige', 4, [at('180×200', 3300000)], {
    tagline: 'Товчлууртай өндөр толгой, бараан модон хүрээ', material: 'Арьс', materials: 'Арьс.',
    description: 'Итали загварын арьсан ор. Өндөр толгой нь хоёр талаараа урагш нугалсан, товчлуур хэлбэрийн гүн оёдолтой. Хүрээ, хөл нь бараан модон өнгөтэй.' }),

  product('air-pillow', 'P1-AIR дэр', 'Pillows', 'paleblue', 1, [at('Стандарт', 159000)], {
    tagline: 'Санах ойтой хөөсөн дэр', material: 'Санах ойтой хөөс', materials: 'Санах ойтой хөөс.', best_seller: 1,
    description: 'Стандарт хэмжээтэй. Хажуугаараа, дээшээ эсвэл түрүүлгээ харж унтдаг хүнд зориулсан. Үнэ нь нэг дэрнийх.' }),
  product('mesh-pillow', 'Сетгэн дэр', 'Pillows', 'whitegrey', 1, [at('1 ширхэг', 119000)], {
    tagline: 'Япон технологи, шууд угааж болно', best_seller: 1,
    description: 'Халахгүй, хөлөргөхгүй, агаар сайн нэвтрүүлдэг дэр. Шууд угаах боломжтой. Үнэ нь нэг дэрнийх.' }),

  // The price is for the pair. The posters give two measures a table and do not say which is the height.
  product('leaf-table', 'Навчин хэлбэртэй хос ширээ', 'Tables', 'walnut', 1, [at('70×50 ба 50×45', 220000)], {
    tagline: 'Хоёр ширээ, хар хөлтэй', best_seller: 1, description: 'Бөөрөнхий ирмэгтэй, навч хэлбэрийн хос ширээ. Нэгийг нь нөгөөгийн доогуур хагас оруулж тавьж болно. Хөл нь хар өнгөтэй.' }),
  product('tray-table', 'Модон хөлтэй хос ширээ', 'Tables', 'darkwood', 1, [at('70×50 ба 50×45', 220000)], {
    tagline: 'Хоёр дугуй ширээ, өргөгдсөн хөвөөтэй', description: 'Тавцангийн ирмэг нь өргөгдсөн, өөр өөр өндөртэй хоёр дугуй ширээ. Хөл, тавцан нь ижил бараан модон өнгөтэй.' }),
  product('cone-table', 'Хар суурьтай хос ширээ', 'Tables', 'walnut', 1, [at('70×40 ба 53×50', 330000)], {
    tagline: 'Хоёр дугуй ширээ, конус суурьтай', description: 'Өөр өөр өндөртэй хоёр дугуй ширээ. Тавцан нь модон өнгөтэй, ирмэг нь өргөгдсөн, суурь нь хар өнгийн конус хэлбэртэй.' }),
  product('hourglass-table', 'Цагаан суурьтай хос ширээ', 'Tables', 'darkwood', 1, [at('70×40 ба 53×50', 330000)], {
    tagline: 'Хоёр дугуй ширээ, цагаан суурьтай', description: 'Өөр өөр өндөртэй хоёр дугуй ширээ. Тавцан нь бараан модон өнгөтэй, суурь нь цагаан.' }),
];
