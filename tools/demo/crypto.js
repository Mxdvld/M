// Browser stand-in for the two node:crypto functions the store uses.
export const randomUUID = () => 'demo-' + token(24);
export const randomBytes = (n) => ({ toString: () => token(Math.ceil((n * 4) / 3)) });
function token(n) { return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyz012345'[b % 32]).join(''); }
