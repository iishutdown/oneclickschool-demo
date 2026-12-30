/* The "Maquette" layout: the owner's mockups, with their icons and icon positions. Other pages stay shared with the current layout. */
import { h, t, avatar, icon, today } from './lib.js';
import { classes, childrenOf, student, inClass } from './data.js';
import { state, me, myAlerts, unreadMessages, unseenAbsences, myQuestions } from './store.js';
import { busMap, nextRider } from './bus.js';
import { mockIcon } from './mock-icons.js';
import { ui, name, busHeadline } from './screens.js';

const is = (...roles) => roles.includes(state.role);
const news = (...routes) => myAlerts().some((a) => !a.read && routes.includes(a.link.split('/')[0]));
const tile = ({ icon: ic, label, route, act, arg = '', dot, red, cls = '', size = 84 }) => {
  const inside = h`<i class="pic">${mockIcon(ic, size)}${dot && h`<i class="dot"></i>`}</i><span>${label}</span>${dot && h`<span class="sr">${t('new_item')}</span>`}`;
  const look = `mock-tile ${cls} ${red || dot ? 'red' : ''}`;
  return route ? h`<a class="${look}" href="#/${route}">${inside}</a>` : h`<button type="button" class="${look}" id="mt-${ic}" data-act="${act}" data-arg="${arg}">${inside}</button>`;
};
const center = (o) => tile({ ...o, cls: `center ${o.cls ?? ''}` });
const page = (tiles, cls = '') => h`<nav class="mock-grid ${cls}" aria-label="${t('features')}">${tiles}</nav>`;
const schoolYear = () => { const [y, m] = today().split('-').map(Number); const from = m >= 9 ? y : y - 1; return `${from}-${from + 1}`; };

const identity = () => {
  const lines = {
    student: () => [t(`demo_class_${student('yasmine').classId}`), t('m_branch'), t('m_age', 14), schoolYear()],
    teacher: () => [t('demo_subject_maths'), t('m_three_classes'), schoolYear()],
  }[state.role]?.() ?? [];
  if (is('admin')) return h`<header class="mock-id">${mockIcon('administration', 92)}<h1 tabindex="-1">${t('role_admin')}</h1><p>${t('demo_school')}</p></header>`;
  if (is('parent')) return h`<header class="mock-id">${mockIcon('parents', 78)}<h1 tabindex="-1">${name(me())}</h1></header>`;
  return h`<header class="mock-id">${avatar(me(), 96)}<h1 tabindex="-1">${name(me())}</h1><p class="school-line">${t('demo_school')}</p>${lines.map((l) => h`<p>${l}</p>`)}</header>`;
};
const children = () => h`<div class="mock-children" role="group" aria-label="${t('choose_child')}">${childrenOf(me()).map((c) => { const on = c.id === state.childId; return h`<button type="button" id="child-${c.id}" data-act="child" data-arg="${c.id}" aria-pressed="${String(on)}">${avatar(c.id, on ? 84 : 62)}<span>${name(c.id).split(' ')[0]}</span></button>`; })}</div>`;

const evolution = (route) => ({ icon: 'evolution', label: t('m_evolution'), route, dot: news('grades') });
const presence = (route) => ({ icon: 'presence', label: t('m_presence'), route, dot: news('attendance') || (is('parent') && unseenAbsences(me()).length > 0) });
const exercice = (route) => ({ icon: 'exercice', label: t('m_exercice'), route, dot: news('homework') });
const emploi = () => ({ icon: 'emploi', label: t('timetable'), route: 'timetable' });
const transport = () => ({ icon: 'transport', label: t('tile_transport'), route: 'transport', red: true, dot: news('transport') });

const homes = {
  student: () => page([center({ ...evolution('grades'), cls: 'raised' }), tile({ icon: 'question', label: t('m_question'), route: 'questions', dot: news('questions') }), tile(presence('attendance')), tile(exercice('homework')), tile(emploi())]),
  parent: () => page([tile(evolution('grades')), tile(presence('attendance')), center({ icon: 'administration', label: t('role_admin'), route: 'office', size: 64, cls: 'tight', dot: news('fees') }), tile(exercice('homework')), tile(emploi()), center({ ...transport(), size: 72, cls: 'tight' })]),
  teacher: () => page([center({ icon: 'salle', label: t('m_salle'), route: 'classes', size: 112, dot: news('questions', 'homework', 'classes') }), center({ icon: 'famille', label: t('role_parent'), route: 'parents', size: 112, dot: unreadMessages() > 0 }), center({ ...emploi(), size: 104 })]),
  admin: () => page([center({ icon: 'parents', label: t('tile_parents'), route: 'parents', size: 104, dot: news('fees') || unreadMessages() > 0 }), center({ icon: 'salle', label: t('homework_class'), route: 'classes', size: 112 }), center({ ...transport(), size: 92 })]),
};
const driverHome = () => {
  const { status } = state.bus;
  const next = nextRider();
  const round = (ic, act, arg, label, pressed) => h`<button type="button" class="mock-round" id="round-${ic}" data-act="${act}" data-arg="${arg}" aria-label="${label}" title="${label}" ${pressed !== undefined && h`aria-pressed="${String(pressed)}"`}>${mockIcon(ic, 40)}</button>`;
  return {
    home: true, live: true, title: t('nav_home'), bleed: true,
    body: h`<div class="mock-driver"><header class="mock-id">${mockIcon('transport', 84)}<h1 tabindex="-1">${t('role_driver')}</h1></header>
    <div class="mock-side">${round('arret', 'togglePanel', '', t('bus_next_stop'), !ui.hidePanel)}${round('ajouter', 'sheet', 'addRider', t('bus_add'))}${round('eleve', 'sheet', 'riders', t('bus_riders'))}</div>
    ${busMap(next ? [next] : [])}
    ${!ui.hidePanel && h`<div class="card trip"><p class="trip-line" id="bus-line" aria-live="polite">${busHeadline()}</p>${status === 'atStop' && h`<div class="pair"><button type="button" class="button primary" id="b-busMark-aboard" data-act="busMark" data-arg="aboard">${icon('check')}${t('bus_board')}</button><button type="button" class="button tinted" id="b-busMark-absent" data-act="busMark" data-arg="absent">${t('attendance_absent')}</button></div>`}${(status === 'idle' || status === 'done' || status === 'atSchool') && h`<p class="note">${t('m_trip_hint')}</p>`}</div>`}</div>`,
  };
};

export const mockHome = () => (is('driver') ? driverHome() : { home: true, title: t('nav_home'), body: h`${identity()}${is('parent') && children()}${homes[state.role]()}` });

/** The gear of the parent and teacher mockups. */
export const officeScreen = () => ({
  title: t('role_admin'), back: 'home', mockPage: true,
  body: is('parent')
    ? h`${children()}${page([center({ icon: 'contact', label: t('m_message'), act: 'chat', arg: 'admin|', size: 104, dot: unreadMessages('admin') > 0 }), center({ icon: 'frais', label: t('tile_fees'), route: 'fees', size: 96, red: true, dot: news('fees') })])}`
    : page([center({ icon: 'administration', label: t('role_admin'), act: 'chat', arg: 'admin|', size: 104, dot: unreadMessages('admin') > 0 }), center({ icon: 'reunion', label: t('m_reunion'), route: 'meetings', size: 112, dot: news('meetings') })]),
});
export const mockClasses = () => ({
  title: is('admin') ? t('figure_classes') : t('m_salle'), back: 'home',
  body: page(classes.map((c, i) => tile({ icon: 'classe', label: t(`demo_class_${c}`), route: `classes/${c}`, size: 96, cls: i === classes.length - 1 && classes.length % 2 ? 'center' : '', dot: is('teacher') && myQuestions(c).some((q) => !q.answer) }))),
});
export const mockClass = (c) => ({
  title: t(`demo_class_${c}`), back: 'classes',
  body: h`<div class="mock-id red">${mockIcon('classe', 96)}</div>${page(is('admin')
    ? [center({ ...presence(`classes/${c}/attendance`), dot: false }), center({ icon: 'eleve', label: t('figure_students'), route: `classes/${c}/pupils` })]
    : [tile({ ...presence(`classes/${c}/attendance`), dot: false }), tile({ ...exercice(`classes/${c}/homework`), dot: false }), tile({ icon: 'question', label: t('m_question'), route: `classes/${c}/questions`, dot: myQuestions(c).some((q) => !q.answer) }), tile({ ...evolution(`classes/${c}/grades`), dot: false }), center({ icon: 'eleve', label: t('figure_students'), route: `classes/${c}/pupils` })])}
    <p class="note center">${t('m_pupils_line', inClass(c).length)}</p>`,
});
/** Shown to the office above the parent's fees. */
export const mockParent = (id) => page([center({ icon: 'message', label: t('m_message'), act: 'chat', arg: `${id}|`, size: 88 }), center({ icon: 'frais', label: t('tile_fees'), act: 'showFees', size: 84, red: true })]);

const HOME_ICON = { icon: 'accueil', route: 'home', label: () => t('nav_home'), red: true };
const MIDDLE = {
  student: { icon: 'discussion', route: 'questions', label: () => t('tile_questions'), dot: () => news('questions') },
  parent: { icon: 'conversation', route: 'messages', label: () => t('nav_messages'), dot: () => unreadMessages() > 0 },
  teacher: { icon: 'administration', route: 'office', label: () => t('role_admin'), dot: () => news('meetings') || unreadMessages('admin') > 0 },
  admin: { icon: 'reunion', route: 'meetings', label: () => t('tile_meetings'), dot: () => news('meetings') },
};
export const mockBar = (route) => {
  const link = (i) => h`<a class="mock-tab ${i.red ? 'red' : ''}" href="#/${i.route}" aria-label="${i.label()}" title="${i.label()}" ${i.route === route && h`aria-current="page"`}>${mockIcon(i.icon, i.red ? 44 : 60)}${i.dot?.() && h`<i class="dot"></i><span class="sr">${t('new_item')}</span>`}</a>`;
  const running = !['idle', 'done'].includes(state.bus.status);
  const trip = () => h`<button type="button" class="mock-tab red" id="mock-trip" data-act="tripButton" aria-label="${t(running ? 'bus_end' : 'bus_start')}" title="${t(running ? 'bus_end' : 'bus_start')}">${mockIcon('trajet', 62)}</button>`;
  return h`<nav class="mock-bar" aria-label="${t('main_nav')}">${link(HOME_ICON)}${is('driver') ? trip() : link(MIDDLE[state.role])}${link({ icon: 'alerte', route: 'alerts', label: () => t('nav_alerts'), red: true, dot: () => myAlerts().some((a) => !a.read) })}</nav>`;
};
/** Pages the mockups do not show: listed on the profile page so nothing is lost. */
export const mockExtras = () => ({
  parent: ['calendar', 'meetings', 'announcements', 'library'], student: ['calendar', 'announcements', 'library'],
  teacher: ['messages', 'calendar', 'announcements'], admin: ['messages', 'fees', 'calendar', 'announcements'], driver: ['messages'],
}[state.role]);
