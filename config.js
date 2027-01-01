// Everything that is specific to your store lives here.
// Values marked TODO are placeholders: the server lists the ones still unset each time it starts.

export default {
  store: {
    name: 'Store Name', // TODO
    city: 'Your City', // TODO
    address: 'Showroom street address', // TODO
    phone: '+00 000 000 000', // TODO
    email: 'hello@example.com', // TODO
    hours: [
      // TODO: check opening hours
      ['Monday to Friday', '10:00–19:00'],
      ['Saturday and Sunday', '11:00–18:00'],
    ],
    // Showroom position for the contact page map, e.g. { lat: 51.5, lng: -0.12 }
    map: null, // TODO
  },

  // Language code. For anything but 'en', add locales/<code>.json (see README).
  language: 'en', // TODO
  // Prices are whole units of this currency (no cents).
  currency: 'USD', // TODO

  // The one accent colour. It needs to be dark enough for white text on top.
  accent: '#63303d', // TODO

  // type: 'whatsapp' (id = phone in international format, digits only) or 'messenger' (id = page name).
  // While id is empty, the button opens the contact page.
  chat: { type: 'whatsapp', id: '' }, // TODO

  // % off when a bed and a mattress of the same size are bought together.
  bundlePercent: 10,

  delivery: [
    { id: 'pickup', label: 'Collect from the showroom', fee: 0, needsAddress: false, note: 'We call you when it is ready' },
    { id: 'city', label: 'Delivery in the city', fee: 25, freeFrom: 800, needsAddress: true, note: 'Carried to the room you choose' },
    { id: 'country', label: 'Delivery outside the city', fee: 90, needsAddress: true, note: 'We call to agree the day' },
  ],
  // Delivery time for items that are made after you order.
  madeToOrderDays: [21, 35],
  returnDays: 14,

  // Set enabled: false to hide a method. Orders arrive as "unpaid"; you mark them paid in the admin.
  payments: {
    card: { enabled: true, label: 'Card', note: 'We send you a secure payment link once we confirm the order.' },
    bank: {
      enabled: true, label: 'Bank transfer', note: 'Account details appear after you place the order.',
      details: [], // TODO e.g. [['Bank', 'My Bank'], ['Account name', 'My Store Ltd'], ['Account number', '123456']]
    },
    qr: {
      enabled: true, label: 'QR payment', note: 'Scan and pay from your banking app after you place the order.',
      image: '', // TODO e.g. '/img/payment-qr.png'
    },
    installments: { enabled: true, label: 'Installments', note: 'We call you to agree the plan before anything is charged.' },
  },

  sizes: [90, 120, 140, 160, 180, 200].map((w) => ({ width: w, length: 200 })),
  finderBudgets: [400, 700, 1000],
};
