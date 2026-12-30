import { appStrings } from './strings-app.js';
import { strings } from './strings.js';
import { paths } from './icon-paths.js';

/* ---------- Safe HTML: everything put into h`` is escaped, except other h`` results ---------- */
export const raw = (html) => ({ html });
const escapeText = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const toHtml = (value) => {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (Array.isArray(value)) return value.map(toHtml).join('');
  if (typeof value === 'object' && 'html' in value) return value.html;
  return escapeText(value);
};
export const h = (parts, ...values) => raw(parts.reduce((out, part, i) => out + toHtml(values[i - 1]) + part));

/* ---------- Language ---------- */
let language = 0; // 0 French, 1 Arabic
export const setLanguage = (code) => { language = code === 'ar' ? 1 : 0; };
export const isArabic = () => language === 1;
const locale = () => (language ? 'ar-MA-u-nu-latn' : 'fr-FR');

const fill = (text, args) => text.replace(/%(\d)\$[sd]/g, (_, n) => args[n - 1] ?? '');
export const t = (key, ...args) => {
  const entry = strings[key] ?? appStrings[key];
  if (!entry) { console.error('Missing text:', key); return key; }
  return fill(entry[language], args);
};
export const plural = (key, count) => {
  const forms = (strings[key] ?? appStrings[key])[language];
  return fill(forms[new Intl.PluralRules(language ? 'ar' : 'fr').select(count)] ?? forms.other, [count]);
};
/** Demo content is stored as a text key, typed content as plain text. */
export const say = (text) => (typeof text === 'object' ? t(text.key) : text);

/* ---------- Dates are 'YYYY-MM-DD' strings ---------- */
const pad = (n) => String(n).padStart(2, '0');
export const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const parse = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => iso(new Date());
export const clock = (date = new Date()) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
export const addDays = (day, count) => { const d = parse(day); d.setDate(d.getDate() + count); return iso(d); };
export const weekday = (day) => parse(day).getDay() || 7; // Monday is 1
export const mondayOf = (day) => addDays(day, 1 - weekday(day));

const FIXED_HOLIDAYS = ['01-01', '01-11', '01-14', '05-01', '07-30', '08-14', '08-20', '08-21', '11-06', '11-18'];
export const isHoliday = (day) => FIXED_HOLIDAYS.includes(day.slice(5));
export const isDayOff = (day) => weekday(day) > 5 || isHoliday(day);
export const nextSchoolDay = (day) => { while (isDayOff(day)) day = addDays(day, 1); return day; };
export const previousSchoolDay = (day) => { while (isDayOff(day)) day = addDays(day, -1); return day; };

const format = (day, options) => new Intl.DateTimeFormat(locale(), options).format(parse(day));
export const longDate = (day) => format(day, { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = (day) => format(day, { day: 'numeric', month: 'short' });
export const dayName = (day, width = 'short') => format(day, { weekday: width }).replace('.', '');
export const monthName = (day) => { const s = format(day, { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
export const relativeDate = (day) => {
  const now = today();
  if (day === now) return t('today');
  if (day === addDays(now, 1)) return t('tomorrow');
  if (day === addDays(now, -1)) return t('yesterday');
  return longDate(day);
};

/* ---------- Numbers ---------- */
export const decimal = (n) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(n);
export const signed = (n) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2, signDisplay: 'always' }).format(n);
export const money = (n) => t('amount_mad', new Intl.NumberFormat('fr-FR').format(n));
export const outOf20 = (n) => t('grade_out_of_20', decimal(n));

/* ---------- Icons ---------- */
const DIRECTIONAL = new Set(['chevron_right', 'arrow_back', 'send', 'logout', 'undo', 'trending_up', 'menu_book', 'open_in_new']);
export const icon = (name, { filled = false, size = 24, cls = '' } = {}) => raw(
  `<svg class="icon ${DIRECTIONAL.has(name) ? 'flips ' : ''}${cls}" width="${size}" height="${size}" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${paths[name][filled ? 1 : 0]}"/></svg>`);

/* ---------- Avatars: simple drawn portraits, no photos ---------- */
const GIRLS = new Set(['yasmine', 'lina', 'sara', 'hiba', 'rania', 'kenza', 'douaa', 'salma', 'nour', 'imane',
  'parent_samira', 'teacher_french', 'teacher_science', 'admin', 'parent_of_ilyas', 'parent_of_omar', 'parent_of_anas',
  'parent_of_youssef', 'parent_of_amine', 'parent_of_reda', 'parent_of_hamza', 'parent_of_ayoub', 'parent_of_zakaria']);
const GROUNDS = ['#6A96D8', '#2F9E8F', '#E59A3C', '#C8589A', '#7A6BD1', '#4C8FD0'];
const FIXED_GROUND = { yasmine: '#FD4C37', adam: '#E59A3C', teacher_maths: '#E59A3C', parent_samira: '#6A96D8', admin: '#2F9E8F', driver: '#FD4C37' };
export const avatar = (id, size = 44) => {
  const sum = [...id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const ground = FIXED_GROUND[id] ?? GROUNDS[sum % GROUNDS.length];
  const adult = !/^[a-z]+$/.test(id) || id === 'admin' || id === 'driver';
  const hair = ['#2A1B16', '#3B251B', '#1E1A1C'][sum % 3];
  const skin = ['#F2C7A1', '#E3AE84', '#D29A6E'][sum % 3];
  const shirt = adult ? '#22346B' : '#FFFFFF';
  const girl = GIRLS.has(id);
  const back = girl ? `<path d="M18 47V28a14 14 0 0 1 28 0v19z" fill="${hair}"/>` : '';
  const front = girl
    ? `<path d="M21.500 29c0-8 4-12 10.500-12s10.500 4 10.500 12c-6-1-9-3-11-6-2 3-5 5-10 6z" fill="${hair}"/>`
    : `<path d="M21 28c-1-8 4-13 11-13s12 5 11 13c-2-1-3-3-3.500-5-5 1-11 1-15 0-.5 2-1.500 4-3.500 5z" fill="${hair}"/>`;
  return raw(`<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><clipPath id="av${size}${id}"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#av${size}${id})"><rect width="64" height="64" fill="${ground}"/>${back}<path d="M12 66c0-13 8-19 20-19s20 6 20 19z" fill="${shirt}"/><path d="M27 38h10v9a5 5 0 0 1-10 0z" fill="${skin}"/><ellipse cx="32" cy="30" rx="10" ry="12" fill="${skin}"/>${front}</g></svg>`);
};
