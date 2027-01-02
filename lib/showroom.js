// Content for the 3D showroom, by product slug. Price, sizes, stock, height and photos come from the catalogue.
// `confirmed: true` marks a material the store has stated. Everything else is general information or an
// illustration and is labelled that way on the page, so never mark a guess as confirmed.
const cover = { key: 'cover', name: 'Дээд бүрээс', text: 'Бие хүрдэг гадна давхарга. Даавууны төрлийг дэлгүүрээс асуугаарай.' };
const base = { key: 'base', name: 'Доод бүрээс', text: 'Матрасны доод тал, орны суурь дээр тулна. Материалыг нь дэлгүүрээс асуугаарай.' };
const latex = { key: 'comfort', name: 'Латекс', confirmed: true, text: 'Уян материал. Дарсны дараа хурдан буцаж тэгширнэ.' };
const coils = { key: 'core', name: 'Ууталсан пүрш', confirmed: true, text: 'Карбон ган пүрш бүр тусдаа уутанд байдаг. Хэд хэдэн удаа хатааж бэхжүүлсэн тул дарсны дараа анхны өндөртөө буцаж орно.' };
const still = 'Хажуу талын хүний хөдөлгөөн мэдрэгдэхгүй', noTopper = 'Дээр нь нэмэлт гудас тавих шаардлагагүй', clean = 'Нян бактери, хачиг, чийгнээс хамгаалалттай';
const aboutLatex = ['Латександ ихэвчлэн агаар нэвтрүүлэх жижиг нүх байдаг. Загвар дээрх нүх бол жишээ дүрслэл.', 'Латексын харшилтай хүн худалдан авахаасаа өмнө эмчээс зөвлөгөө аваарай.'];

export const SHOWROOM = {
  'latex-mattress': {
    core: 'springs', quilt: 'diamond', look: { cover: '#f6f6f4', border: '#3d4f74', piping: '#1f2b45' }, benefits: [still, noTopper, clean],
    layers: [{ ...cover, confirmed: true, text: 'Бие хүрдэг гадна давхарга. Агаар нэвтрүүлэх даавуу.' }, latex, coils, base], general: aboutLatex,
  },
  'coolmax-mattress': {
    core: 'springs', quilt: 'square', look: { cover: '#b9bcc0', border: '#37383c', piping: '#e0ac12' }, benefits: [still, noTopper, clean],
    layers: [cover, latex, coils, base], general: aboutLatex,
  },
  'memory-mattress': {
    core: 'foam', look: { cover: '#3f8288', border: '#3a3c3e', piping: '#1c1e20' }, benefits: ['Хоёр талаараа хэрэглэнэ: нэг тал нь зөөлөн, нөгөө тал нь арай хатуувтар', still, noTopper, clean],
    layers: [
      cover,
      { key: 'comfort', name: 'Зөөлөн тал', confirmed: true, text: 'Санах ойтой хөөс. Хажуугаараа унтдаг хүнд тохирно.' },
      { key: 'core', name: 'Хатуувтар тал', confirmed: true, text: 'Санах ойтой хөөс, пүршгүй. Матрасыг эргүүлбэл энэ тал дээр гарна. Дээшээ болон доошоо харж унтдаг хүнд тохирно.' },
      base,
    ],
    general: ['Санах ойтой хөөс дарсан хэлбэрийг дагаж шахагдаад, суллахад аажмаар буцна.', 'Хөөс дулааныг арай илүү хадгалах талтай.'],
  },
};
