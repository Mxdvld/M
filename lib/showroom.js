// Content for the 3D showroom, by product slug. Price, sizes, stock and photos come from the catalogue.
// `confirmed: true` marks what the store has stated. Everything else is general information or an
// illustration and is labelled that way on the page, so never mark a guess as confirmed.
const cover = (name) => ({ key: 'cover', name: 'Дээд бүрээс', text: `Бие хүрдэг гадна давхарга. ${name}-ийн даавууны төрөл баталгаажаагүй тул дэлгүүрээс асуугаарай.` });
const base = { key: 'base', name: 'Доод бүрээс', text: 'Матрасны доод тал, орны суурь дээр тулна. Материал нь баталгаажаагүй.' };
const backSupport = 'Дээшээ харж унтахад нурууны доод хэсгийг тулна';

export const SHOWROOM = {
  'dune-mattress': {
    core: 'springs', quilt: 'diamond', look: { cover: '#fbf9f5', border: '#d8cbb9', piping: '#8f7a62' },
    benefits: [backSupport, 'Дунд зэргийн хатуулаг: хэт зөөлөн ч биш, хэт хатуу ч биш', 'Тусгаарлагдсан пүрштэй'],
    layers: [
      cover('Dune'),
      { key: 'comfort', name: 'Зөөлөвч давхарга', text: 'Пүршийг биеэс тусгаарладаг давхарга. Пүрштэй матрасанд ихэвчлэн байдаг ч Dune-д юу ашигласан нь баталгаажаагүй.' },
      { key: 'core', name: 'Тусгаарлагдсан пүрш', confirmed: true, text: 'Dune-ийн гол материал. Пүрш бүр тусдаа уутанд байдаг тул дарсан хэсэг голчлон шахагдаж, хажуугийнх нь бага хөдөлнө.' },
      base,
    ],
    general: ['Тусгаарлагдсан пүрш нь ерөнхийдөө хөдөлгөөнийг нэг талаас нөгөө рүү бага дамжуулдаг.', 'Пүршний завсраар агаар чөлөөтэй хөдөлдөг.'],
  },
  'pebble-mattress': {
    core: 'foam', quilt: 'stripe', look: { cover: '#f8f6f2', border: '#e9e6e0', piping: '#a99a87' },
    benefits: [backSupport, 'Дунд зэргийн хатуулаг: хэт зөөлөн ч биш, хэт хатуу ч биш', 'Гурвын хамгийн хямд нь'],
    layers: [
      cover('Pebble'),
      { key: 'core', name: 'Хөөс', confirmed: true, text: 'Pebble-ийн гол материал. Хөөс нь дарсан хэлбэрийг дагаж шахагдаад, суллахад аажмаар буцна. Хөөсний нягтрал баталгаажаагүй.' },
      base,
    ],
    general: ['Хөөсөн матрас ерөнхийдөө пүрштэйгээс хөнгөн, дуу чимээгүй байдаг.', 'Хөөс дулааныг арай илүү хадгалах талтай.'],
  },
  'meadow-mattress': {
    core: 'latex', quilt: 'square', look: { cover: '#f8f1e0', border: '#c9cab0', piping: '#8b8a63' },
    benefits: [backSupport, 'Дундаас хатуувтар: биеийг арай дээр нь барина', 'Латекс материалтай'],
    layers: [
      cover('Meadow'),
      { key: 'core', name: 'Латекс', confirmed: true, text: 'Meadow-ийн гол материал. Латекс уян тул дарсны дараа хурдан буцаж тэгширнэ. Байгалийн эсвэл нийлэг эсэх нь баталгаажаагүй.' },
      base,
    ],
    general: ['Латександ ихэвчлэн агаар нэвтрүүлэх жижиг нүх байдаг. Загвар дээрх нүх бол жишээ дүрслэл.', 'Латексын харшилтай хүн худалдан авахаасаа өмнө эмчээс зөвлөгөө аваарай.'],
  },
};
