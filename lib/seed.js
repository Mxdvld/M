import { existsSync } from 'node:fs';

// Sample catalogue. Everything here is placeholder content to replace in the admin panel.
export const CATEGORIES = ['Mattresses', 'Beds', 'Sofas', 'Wardrobes', 'Tables', 'Chairs'];

const C = {
  ivory: ['Зааны ясан цагаан', '#efe9dd', 'White'], natural: ['Байгалийн', '#e6dcc4', 'Beige'], white: ['Цагаан', '#f4f2ee', 'White'],
  oak: ['Царс', '#c69f6c', 'Light wood'], ash: ['Яс мод', '#d9c29b', 'Light wood'], walnut: ['Хушга', '#6b4630', 'Dark wood'], black: ['Хар', '#2b2826', 'Black'],
  sand: ['Элсэн шаргал', '#c9bba5', 'Beige'], oatmeal: ['Овъёос', '#cfc3b0', 'Beige'], cream: ['Цөцгий', '#e2d8c6', 'Beige'], greige: ['Саарал шаргал', '#a79c8d', 'Grey'],
  stone: ['Чулуун саарал', '#b3aba0', 'Grey'], slate: ['Хөх саарал', '#59636b', 'Grey'], charcoal: ['Нүүрсэн саарал', '#4b4b4d', 'Grey'], mist: ['Манан цэнхэр', '#a8b1b2', 'Blue'],
  olive: ['Олив', '#6d6c4e', 'Green'], forest: ['Ойн ногоон', '#46574a', 'Green'], sage: ['Бүдэг ногоон', '#8d9581', 'Green'],
  mulberry: ['Бор улаан', '#63303d', 'Red'], rust: ['Зэвэн улаан', '#9d5a3c', 'Orange'], chalk: ['Шохойн цагаан', '#e6e1d8', 'White'],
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
const M = [90, 120, 140, 160, 180, 200];

export const products = [
  product('dune-mattress', 'Dune матрас', 'Mattresses', ['ivory'], confirmed(1710000), {
    tagline: 'Дунд зэргийн хатуулагтай, тусгаарлагдсан пүрштэй', material: 'Тусгаарлагдсан пүрш', firmness: 3, positions: ['back'], best_seller: 1, warranty_years: 0,
    description: 'Dune бол тусгаарлагдсан пүрштэй, дунд зэргийн хатуулагтай матрас. Дээшээ харж унтахад нурууны доод хэсгийг тулна.',
    materials: 'Гол материал: тусгаарлагдсан пүрш.' }),
  product('cove-mattress', 'Cove матрас', 'Mattresses', ['ivory'], sleepSize(M, 699, 0, 0, 26), {
    tagline: 'Хажуугаараа унтдаг хүнд зориулсан зөөлөн матрас', material: 'Санах ойтой хөөс', firmness: 2, positions: ['side', 'mixed'], warranty_years: 10,
    description: 'Cove нь биеийн хэлбэрт аажмаар тохирч, мөр, ташааг шингээж, нурууг шулуун байлгана. Хажууд унтаж буй хүн хөрвөөхөд бараг мэдрэгдэхгүй.',
    materials: '6 см санах ойтой хөөс, 20 см суурь хөөс, агаар нэвтрүүлэх сүлжмэл бүрээс. Бүрээсийг 40 °C-д угаана.' }),
  product('ridge-mattress', 'Ridge матрас', 'Mattresses', ['ivory'], sleepSize(M, 399, 0, 0, 20), {
    tagline: 'Дээшээ болон түрүүлгээ харж унтдаг хүнд хатуу, тэгш', material: 'Кокосын ширхэгт', firmness: 5, positions: ['back', 'stomach'], warranty_years: 8,
    description: 'Ridge бол манай хамгийн хатуу матрас. Кокосын ширхэгт нь гадаргууг тэгш байлгаж, ташааг живүүлэхгүй.',
    materials: 'Кокосын ширхэгт, өндөр нягтралтай хөөс, хөвөн бүрээс.' }),
  product('meadow-mattress', 'Meadow матрас', 'Mattresses', ['natural'], confirmed(2490000), {
    tagline: 'Дундаас хатуувтар, латекс матрас', material: 'Латекс', firmness: 4, positions: ['back'], warranty_years: 0,
    description: 'Meadow бол дундаас хатуувтар латекс матрас. Дээшээ харж унтахад нурууны доод хэсгийг тулна.',
    materials: 'Гол материал: латекс.' }),
  product('haze-mattress', 'Haze матрас', 'Mattresses', ['ivory'], sleepSize(M.slice(2), 1190, 0, 0, 32, 1340), {
    tagline: 'Хоёр давхар пүршин дээр зузаан зөөлөн давхарга', material: 'Тусгаарлагдсан пүрш', firmness: 2, positions: ['side', 'back'], warranty_years: 12, made_to_order: 1,
    description: 'Haze бол манай хамгийн зузаан матрас. Дээд зөөлөн давхарга нь тав тух өгч, доорх хоёр давхар пүрш нь жинг даана.',
    materials: 'Хоёр давхар тусгаарлагдсан пүрш, латекс ба ноосон дээд давхарга, нэхмэл бүрээс.' }),
  product('pebble-mattress', 'Pebble матрас', 'Mattresses', ['white'], confirmed(780000), {
    tagline: 'Дунд зэргийн хатуулагтай хөөсөн матрас', material: 'Хөөс', firmness: 3, positions: ['back'], warranty_years: 0,
    description: 'Pebble бол дунд зэргийн хатуулагтай хөөсөн матрас. Дээшээ харж унтахад нурууны доод хэсгийг тулна.',
    materials: 'Гол материал: хөөс.' }),

  product('alder-bed', 'Alder ор', 'Beds', ['oak', 'walnut'], sleepSize([140, 160, 180], 690, 12, 10, 98), {
    tagline: 'Цул модон намхан ор', material: 'Цул мод', best_seller: 1, warranty_years: 5, assembly_fee: 70000,
    description: 'Alder нь намхан, матрасны эргэн тойронд өргөн ирмэгтэй, хоёр банзан толгойтой. Банзан суурь нь дагалддаг тул зөвхөн матрас нэмнэ.',
    materials: 'Тосолсон цул модон рам, хус банзан суурь.' }),
  product('linden-bed', 'Linden ор', 'Beds', ['sand', 'mulberry', 'slate'], sleepSize([140, 160, 180], 790, 18, 14, 116, 890), {
    tagline: 'Өндөр, зөөлөн толгойтой бүрээстэй ор', material: 'Даавуу', best_seller: 1, warranty_years: 5, assembly_fee: 70000,
    description: 'Linden-ий зөөлөн толгой нь ном уншихдаа налахад тухтай. Суурийг бүхэлд нь бүрсэн тул хөлөө цохих хатуу булан байхгүй.',
    materials: 'Полиэстер даавуу, нарс ба фанеран рам, модон хөл, хус банзан суурь.' }),
  product('juno-bed', 'Juno шургуулгатай ор', 'Beds', ['greige', 'olive'], sleepSize([140, 160, 180], 890, 14, 12, 109), {
    tagline: 'Матрасны доор дөрвөн том шургуулга', material: 'Даавуу', warranty_years: 5, assembly_fee: 100000, made_to_order: 1,
    description: 'Juno-ийн сууринд хоёр талдаа хоёр, нийт дөрвөн шургуулга бий. Өвлийн хөнжил, дэрээ хийгээд өрөөгөө цэгцтэй байлгаарай.',
    materials: 'Полиэстер даавуу, төмөр замтай фанеран шургуулга, хус банзан суурь.' }),
  product('wren-bed', 'Wren ор', 'Beds', ['ash', 'black'], sleepSize([90, 140, 160], 590, 10, 8, 110), {
    tagline: 'Жижиг өрөөнд тохирох хөнгөхөн хийцтэй', material: 'Цул мод', warranty_years: 5, assembly_fee: 70000,
    description: 'Wren-ий савхан модон толгой нь битүү толгойноос бага зай эзэлдэг мэт харагдана. Шалнаас 24 см өндөр тул доогуур нь цэвэрлэхэд амар.',
    materials: 'Матт лактай цул яс мод, хус банзан суурь.' }),

  product('harbor-sofa', 'Harbor буйдан', 'Sofas', ['oatmeal', 'forest', 'mulberry'], [S('2 суудал', 168, 94, 86, 890), S('3 суудал', 220, 94, 86, 1090)], {
    tagline: 'Гүн суудал, дугуй түшлэг', material: 'Даавуу', best_seller: 1, warranty_years: 5, assembly_fee: 40000,
    description: 'Harbor бол урт оройд зориулсан буйдан. Суудал нь хөлөө дээш хийгээд суухад хүрэлцэх гүн бөгөөд дэрний бүрээсүүд тайлагдана.',
    materials: 'Полиэстер даавуу, хөөсөн дэр, нарсан рам, модон хөл.' }),
  product('fjord-corner-sofa', 'Fjord булангийн буйдан', 'Sofas', ['stone', 'charcoal'], [S('4 суудал', 270, 166, 88, 1690, 1890)], {
    tagline: 'Бүгдэд зай хүрэлцэх, хэвтэж болох урт суудалтай', material: 'Даавуу', warranty_years: 5, assembly_fee: 80000, made_to_order: 1,
    description: 'Fjord нь буланд тохирч, нэг хүн хөлөө жийж хэвтэх боломжтой. Урт суудлыг аль талд байрлуулахыг захиалга баталгаажуулахдаа сонгоно.',
    materials: 'Бат бөх полиэстер даавуу, пүрш ба хөөсөн суудал, фанеран рам, төмөр хөл.' }),
  product('nook-sofa-bed', 'Nook эвхдэг буйдан', 'Sofas', ['mist', 'rust'], [S('3 суудал', 196, 95, 84, 790)], {
    tagline: 'Өдөр буйдан, шөнө хоёр хүний ор', material: 'Даавуу', warranty_years: 3, assembly_fee: 40000,
    description: 'Түшлэгийн дэрийг аваад суурийг урагш татахад 140 × 190 см ор болно. Ойролцоогоор нэг минут болно.',
    materials: 'Полиэстер даавуу, хөөсөн матрас, цул царс хажуу.' }),

  product('hollis-wardrobe', 'Hollis шүүгээ', 'Wardrobes', ['oak', 'walnut'], [S('3 хаалга', 150, 60, 210, 980)], {
    tagline: 'Гурван хаалга, хоёр өргөн шургуулга', material: 'Модон өнгөлгөөтэй хавтан', best_seller: 1, warranty_years: 5, assembly_fee: 120000,
    description: 'Хоёр хаалганы цаана хувцас өлгөх урт зай, гурав дахийнх нь цаана тавиур бий. Гутал, цамцаа шургуулганд хийнэ.',
    materials: 'Модон өнгөлгөөтэй хавтан, цул модон хөл, гуулин өнгийн бариул.' }),
  product('vale-wardrobe', 'Vale гүйдэг хаалгатай шүүгээ', 'Wardrobes', ['oak', 'white'], [S('180 см', 180, 62, 216, 1150), S('220 см', 220, 62, 216, 1390)], {
    tagline: 'Гүйдэг хаалга, бүтэн биеийн толь', material: 'Модон өнгөлгөөтэй хавтан', warranty_years: 5, assembly_fee: 160000,
    description: 'Гүйдэг хаалга урдаа зай шаарддаггүй тул ортой ойрхон ч тавьж болно. Нэг хаалга нь дээрээс доош бүтэн толь.',
    materials: 'Модон өнгөлгөөтэй хавтан, хамгаалалттай толь, хөнгөн цагаан зам.' }),
  product('marlow-wardrobe', 'Marlow шүүгээ', 'Wardrobes', ['chalk', 'sage'], [S('4 хаалга', 200, 58, 220, 1290)], {
    tagline: 'Судалтай дөрвөн хаалга, матт будаг', material: 'Будсан хавтан', warranty_years: 5, assembly_fee: 160000, made_to_order: 1,
    description: 'Marlow нь хоёр метр өргөн багтаамжтай. Дотроо хоёр өлгүүр, зургаан тавиуртай, дээр нь чемодан тавих зайтай.',
    materials: 'Будсан MDF хаалга, ламинатан хавтан, гуулин өнгийн бариул.' }),

  product('orrin-dining-table', 'Orrin дугуй ширээ', 'Tables', ['oak', 'walnut'], [S('Ø 100 см', 100, 100, 75, 540), S('Ø 120 см', 120, 120, 75, 640)], {
    tagline: 'Голдоо нэг хөлтэй, сандал хаана ч багтана', material: 'Цул мод', best_seller: 1, warranty_years: 5, assembly_fee: 40000,
    description: 'Булан, хөл саад болохгүй тул Orrin-д дөрвүүлээ тухтай, том хэмжээнд нь зургуулаа шахуухан сууна.',
    materials: 'Тосолсон цул модон тавцан, суурь.' }),
  product('tove-dining-table', 'Tove сунадаг ширээ', 'Tables', ['oak', 'black'], [S('180–230 см', 180, 90, 75, 790)], {
    tagline: 'Зургаан хүний, сунгавал найман хүний', material: 'Цул мод', warranty_years: 5, assembly_fee: 50000,
    description: 'Tove-ийн хоёр талыг татаж, нэмэлт хавтанг тавихад 50 см уртасна. Хавтанг ширээний доор хадгална.',
    materials: 'Цул модон хөл, модон өнгөлгөөтэй тавцан, төмөр зам.' }),
  product('isle-coffee-table', 'Isle кофены ширээ', 'Tables', ['walnut', 'oak'], [S('2 ширхэг', 104, 84, 38, 390)], {
    tagline: 'Хоёр өөр өндөртэй хос ширээ', material: 'Цул мод', warranty_years: 3,
    description: 'Хоёр ширээг өрөөний голд нийлүүлж тавих эсвэл жижгийг нь сандлын хажууд байрлуулаарай. Угсарсан ирнэ.',
    materials: 'Матт лактай цул мод.' }),
  product('perch-bedside-table', 'Perch орны хажуугийн ширээ', 'Tables', ['oak', 'walnut'], [S('45 см', 45, 38, 53, 159)], {
    tagline: 'Жижиг зүйлд зориулсан чимээгүй шургуулга', material: 'Цул мод', warranty_years: 3,
    description: 'Perch-ийн өндөр ихэнх матрастай тэнцүү. Шургуулга нь зөөлөн хаагддаг тул хэнийг ч сэрээхгүй. Угсарсан ирнэ.',
    materials: 'Цул мод, гуулин өнгийн бариул.' }),

  product('finch-chair', 'Finch сандал', 'Chairs', ['oak', 'black'], [S('Стандарт', 45, 52, 83, 129)], {
    tagline: 'Хөнгөн модон хоолны сандал', material: 'Цул мод', best_seller: 1, warranty_years: 3,
    description: 'Finch нь 5 кг хүрэхгүй жинтэй, нэг гараар өргөнө. Түшлэг нь бага зэрэг налуу тул удаан суухад эвтэйхэн.',
    materials: 'Матт лактай цул мод.' }),
  product('clement-chair', 'Clement сандал', 'Chairs', ['sand', 'forest', 'mulberry'], [S('Стандарт', 48, 56, 95, 169)], {
    tagline: 'Зөөлөн суудал, тэвэрсэн түшлэг', material: 'Даавуу', warranty_years: 3,
    description: 'Clement-ийн муруй түшлэг нурууг тулах тул гарын түшлэг хэрэггүй, ширээний доор шууд орно.',
    materials: 'Полиэстер даавуу, хэвэнд цутгасан хөөс, модон хөл.' }),
  product('lull-armchair', 'Lull түшлэгтэй сандал', 'Chairs', ['cream', 'rust'], [S('Стандарт', 85, 84, 95, 490, 560)], {
    tagline: 'Зөөлөн букле даавуутай уншлагын сандал', material: 'Даавуу', warranty_years: 5,
    description: 'Lull нь өндөр нуруутай, түшлэг нь ном барихад яг таарсан өндөртэй. Цонхны дэргэд тавиарай.',
    materials: 'Букле даавуу, хөөс, цул царс хөл.' }),
];

// Shown with an "Example review" label and left out of ratings until real ones arrive.
export const reviews = [
  { slug: 'dune-mattress', author: 'Жишээ хэрэглэгч', rating: 5, text: 'Жинхэнэ сэтгэгдэл энд харагдана. Худалдан авагчид барааны хуудас бүрд сэтгэгдэл бичих боломжтой.' },
  { slug: 'linden-bed', author: 'Жишээ хэрэглэгч', rating: 5, text: 'Сэтгэгдлийг админ хэсгээс зөвшөөрсний дараа нийтэлнэ.' },
  { slug: 'harbor-sofa', author: 'Жишээ хэрэглэгч', rating: 4, text: 'Захиалгын дугаараа бичсэн хүн “Худалдан авалт баталгаажсан” тэмдэгтэй болно.' },
];
