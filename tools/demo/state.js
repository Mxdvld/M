// What cookies and the address bar hold in the real store. Kept in memory here.
export const cookies = { cart: '', wish: '', cmp: '' };
export const place = { href: '/', protocol: 'https:', get pathname() { return new URL(this.href, 'https://demo.invalid').pathname; } };
