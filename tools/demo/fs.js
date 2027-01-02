// Browser stand-in for node:fs. files.json lists what exists; the locale is loaded up front.
import config from '../config.js';
const files = new Set(await (await fetch('files.json')).json());
const locale = `locales/${config.language}.json`;
const text = files.has(locale) ? await (await fetch(locale)).text() : '{}';
export const existsSync = (url) => [...files].some((f) => String(url).endsWith('/' + f));
export const readFileSync = () => text;
