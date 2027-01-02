// Everything that is specific to your store lives here.
// Values marked TODO are placeholders: the server lists the ones still unset each time it starts.

export default {
  store: {
    name: 'SweetDream Furniture Mongolia',
    logo: 'SweetDream', // short name for the header
    city: 'Улаанбаатар',
    address: 'Мишээл Экспо, тавилгын их дэлгүүр, F13',
    phone: '+976 9496 7070',
    email: '', // optional
    hours: [['Every day', '10:30–19:00']],
    // Exact showroom position for the contact page map, e.g. { lat: 47.9, lng: 106.9 }.
    // Without it the page links to a Google Maps search for the address.
    map: null,
  },

  // Language code. For anything but 'en', add locales/<code>.json (see README).
  language: 'mn',
  // Prices are whole units of this currency (no cents).
  currency: 'MNT',
  // How centimetres are written.
  unit: 'см',
  // How a price is written. Leave empty to use the language's own style.
  priceFormat: '{n}₮',

  // The one accent color. It needs to be dark enough for white text on top.
  accent: '#5c3d2b',

  // id: a full link, a Messenger page name (type 'messenger'), or a WhatsApp number (type 'whatsapp').
  // While id is empty, the button opens the contact page.
  chat: { type: 'messenger', id: 'https://www.facebook.com/share/1KB31ephx2/' },

  // % off when a bed and a mattress of the same size are bought together, on top of sale prices. 0 = no discount.
  bundlePercent: 0,

  // Add freeFrom: 2000000 to an option to make it free from that order amount.
  delivery: [
    { id: 'pickup', label: 'Collect from the showroom', fee: 0, needsAddress: false, note: 'We call you when it is ready' },
    { id: 'city', label: 'Delivery in the city', fee: 50000, needsAddress: true, note: 'Carried to the room you choose' },
    { id: 'country', label: 'Delivery outside the city', fee: 150000, needsAddress: true, note: 'We call to agree the day' },
  ],
  // Delivery time for items that are made after you order.
  madeToOrderDays: [21, 35],
  // No returns. Something that arrives damaged is replaced if a photo is sent within this many hours.
  damageHours: 24,

  // Set enabled: false to hide a method. Orders arrive as "unpaid"; you mark them paid in the admin.
  payments: {
    card: { enabled: false, label: 'Card', note: 'We send you a secure payment link once we confirm the order.' },
    bank: {
      enabled: true, label: 'Bank transfer', note: 'Account details appear after you place the order.',
      details: [['Банк', 'Хаан банк'], ['Дансны дугаар', '5085866699'], ['Хүлээн авагч', 'С.Энхтуул']],
    },
    qr: {
      enabled: false, label: 'QR payment', note: 'Scan and pay from your banking app after you place the order.',
      image: '', // TODO e.g. '/img/payment-qr.png'
    },
    installments: { enabled: false, label: 'Installments', note: 'We call you to agree the plan before anything is charged.' },
  },

  sizes: [90, 100, 120, 140, 150, 160, 180, 200].map((w) => ({ width: w, length: 200 })),
  finderBudgets: [1500000, 2500000, 3500000],
};
