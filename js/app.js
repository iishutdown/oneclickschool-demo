import { h, t, icon, today, clock, setLanguage, isArabic, avatar, addDays, say } from './lib.js';
import { classes, inClass, student, childrenOf, personas } from './data.js';
import {
  state, save, reset, preferences, isMock, savePreferences, me, learner, newId, notify, notifyLearners, submissionOf, myAlerts, chatWith, invited, paymentOf,
} from './store.js';
import { startTrip, mark, goNext, endTrip, prepareTrip, tick, busPosition } from './bus.js';
import { mockBar } from './mock-screens.js';
import { mockIcon } from './mock-icons.js';
import { ui, routes, publicRoutes, sheets, tabs, tiles, splash, outageScreen, busHeadline, logoMark, wordmark, roleName, name } from './screens.js';

const app = document.getElementById('app');
const dialog = document.getElementById('sheet');
const toastBox = document.getElementById('toast');
let opening = !state.role && !matchMedia('(prefers-reduced-motion: reduce)').matches && location.hash.length < 3;
let outage = false;
let current = { path: null, live: false };

const go = (path, replace) => { if (replace) { history.replaceState(null, '', `#/${path}`); render(); } else if (location.hash === `#/${path}`) render(); else location.hash = `#/${path}`; };
const parts = () => location.hash.replace(/^#\/?/, '').split('/').map((p) => { try { return decodeURIComponent(p); } catch { return ''; } });

/* ---------- Drawing the page ---------- */
const screenFor = ([route, ...rest]) => {
  if (!state.role || ['login', 'signup', 'profiles'].includes(route)) return Object.hasOwn(publicRoutes, route) ? publicRoutes[route]() : null;
  if (route === 'feedback') return publicRoutes.feedback();
  const entry = Object.hasOwn(routes, route) ? routes[route] : null;
  return entry && entry[0].includes(state.role) ? entry[1](...rest) : null;
};
const schoolBadge = () => h`<span class="school"><svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><g fill="#6A96D8"><rect x="6" y="6" width="20" height="20"/><rect x="6" y="6" width="20" height="20" transform="rotate(45 16 16)"/></g><circle cx="16" cy="16" r="5" fill="#fff"/></svg>${t('demo_school')}</span>`;
const languageButton = () => h`<button type="button" class="text-button" data-act="language" id="language" lang="${isArabic() ? 'fr' : 'ar'}">${t('language_switch')}</button>`;

const authShell = (s) => h`<div class="auth"><div class="auth-top">${languageButton()}</div><main id="main" class="auth-main"><div class="auth-logo">${wordmark()}</div><h1 tabindex="-1">${s.title}</h1>${s.body}<p class="auth-switch"><a href="#/feedback">${t('feedback_title')}</a></p></main></div>`;
const plainShell = (s) => h`<div class="main solo"><header class="toolbar"><a class="round" href="#/login" aria-label="${t('back')}">${icon('arrow_back')}</a><span class="grow"></span>${languageButton()}</header><main id="main" class="content"><h1 class="large" tabindex="-1">${s.title}</h1>${s.body}</main></div>`;
const shell = (s, route) => {
  const link = (i, cls) => h`<a class="${cls}" href="#/${i.route}" ${i.route === route && h`aria-current="page"`}>${icon(i.icon, { filled: i.route === route })}<span>${i.label}</span>${i.dot && h`<i class="dot"></i><span class="sr">${t('new_item')}</span>`}</a>`;
  const action = s.action && (s.action.href
    ? h`<a class="round" href="${s.action.href}" aria-label="${s.action.label}" title="${s.action.label}">${icon(s.action.icon)}</a>`
    : h`<button type="button" class="round" id="toolbar-action" data-act="${s.action.act}" aria-label="${s.action.label}" title="${s.action.label}">${icon(s.action.icon)}</button>`);
  const mock = isMock();
  return h`<a class="skip" href="#main" data-act="skip">${t('skip_link')}</a>
  ${!mock && h`<aside class="sidebar"><a class="brand" href="#/home">${logoMark(40)}<span><b>One Click School</b><small>${t('demo_school')}</small></span></a>
    <nav aria-label="${t('main_nav')}">${tabs().map((i) => link(i, 'side'))}<hr>${tiles().filter((i) => !tabs().some((x) => x.route === i.route)).map((i) => link(i, 'side'))}</nav>
    <a class="side me" href="#/profile" ${route === 'profile' && h`aria-current="page"`}>${avatar(me(), 36)}<span><b>${name(me())}</b><small>${roleName(state.role)}</small></span></a></aside>`}
  <div class="main"><header class="toolbar">${s.home
    ? h`<a class="profile-button" href="#/profile" aria-label="${t('profile_title')}">${mock ? mockIcon('profil', 44) : icon('person', { filled: true })}</a>${logoMark(30)}<span class="grow"></span>${schoolBadge()}`
    : h`${s.back && h`<a class="round" href="#/${s.back}" aria-label="${t('back')}">${icon('arrow_back')}</a>`}<span class="bar-title grow">${s.small ? h`<h1 tabindex="-1">${s.title}</h1><small>${s.subtitle}</small>` : h`<span aria-hidden="true">${s.title}</span>`}</span>${action}`}</header>
    <main id="main" class="content ${s.bleed ? 'bleed' : ''} ${s.wide ? 'wide' : ''} ${s.chat ? 'chat' : ''}">${!s.home && !s.small && h`<h1 class="large" dir="auto" tabindex="-1">${s.title}</h1>`}${s.body}</main>${s.footer}
    ${mock ? mockBar(route) : h`<nav class="tabbar" aria-label="${t('main_nav')}">${tabs().map((i) => link(i, 'tab'))}</nav>`}</div>`;
};

function render() {
  const path = parts();
  const known = screenFor(path);
  if (!known) { go(state.role ? 'home' : 'login', true); return; }
  const moved = current.path !== path.join('/');
  if (path[0] === 'messages' && path[1]) readChat(path[1]);
  const s = outage && !known.auth && !['profile', 'feedback'].includes(path[0]) ? outageScreen(known.title) : known;
  const focused = !moved && document.activeElement?.id;
  const typed = !moved && document.activeElement?.matches?.('input, textarea') ? document.activeElement.value : null;

  document.documentElement.lang = isArabic() ? 'ar' : 'fr';
  document.documentElement.dir = isArabic() ? 'rtl' : 'ltr';
  document.title = t('page_title');
  document.body.dataset.layout = isMock() ? 'mock' : 'current';
  document.body.classList.toggle('is-auth', Boolean(s.auth) && !opening);
  app.innerHTML = (opening ? splash() : s.auth ? authShell(s) : !state.role ? plainShell(s) : shell(s, path[0])).html;
  current = { path: path.join('/'), live: s.live && !outage };

  if (opening) return;
  if (moved) { scrollTo(0, 0); app.querySelector('h1')?.focus({ preventScroll: true }); }
  else if (focused) { const el = document.getElementById(focused); el?.focus({ preventScroll: true }); if (typed !== null && el) el.value = typed; }
  if (s.chat) scrollTo(0, document.body.scrollHeight);
}
const refresh = () => { save(); render(); };

/* ---------- Sheet and short confirmation ---------- */
const openSheet = (type, arg) => {
  const s = sheets[type](arg);
  dialog.innerHTML = h`<div class="sheet-inner"><header><h2 id="sheet-title">${s.title}</h2><button type="button" class="round" data-act="closeSheet" aria-label="${t('close')}">${icon('close')}</button></header>${s.body}</div>`.html;
  if (!dialog.open) dialog.showModal();
};
const closeSheet = () => { if (dialog.open) dialog.close(); };
dialog.addEventListener('click', (e) => { if (e.target === dialog) closeSheet(); });

let toastTimer;
const toast = (text, role, path) => {
  toastBox.innerHTML = h`<span class="grow">${text}</span>${role && role !== state.role && h`<button type="button" data-act="seeAs" data-arg="${role}|${path}">${t('see_as', roleName(role))}</button>`}`.html;
  toastBox.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove('show'), 7000);
};
const hideToast = () => toastBox.classList.remove('show');

/* ---------- Actions ---------- */
function readChat(id) {
  let changed = false;
  state.messages.forEach((m) => { if (m.chatId === id && m.from !== me() && !m.read) { m.read = true; changed = true; } });
  state.alerts.forEach((a) => { if (a.to === me() && a.link === `messages/${id}` && !a.read) { a.read = true; changed = true; } });
  if (changed) save();
}
const enter = (role, path = 'home') => { state.role = role; ui.day = null; ui.month = null; outage = false; hideToast(); save(); if (current.path === path) current.path = null; go(path); };
const actions = {
  skipSplash: () => { opening = false; render(); },
  skip: () => app.querySelector('h1')?.focus(),
  language: () => { preferences.language = isArabic() ? 'fr' : 'ar'; applyPreferences(); },
  role: (role) => enter(role),
  seeAs: (arg) => { const [role, path] = arg.split('|'); enter(role, path); },
  logout: () => { state.role = null; outage = false; save(); go('login'); },
  child: (id) => { state.childId = id; refresh(); },
  day: (day) => { ui.day = day; ui.month = day.slice(0, 7); render(); },
  month: (step) => { const [y, m] = (ui.month ?? (ui.day ?? today()).slice(0, 7)).split('-').map(Number); const d = new Date(y, m - 1 + Number(step), 1); ui.month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; render(); },
  openDay: (day) => openSheet('day', day),
  lesson: (arg) => openSheet('lesson', arg),
  sheet: (type) => openSheet(type),
  closeSheet,
  seenAbsence: (id) => { state.attendance.forEach((r) => { if (r.studentId === id) r.seen = true; }); state.alerts.forEach((a) => { if (a.to === me() && a.type === 'absence' && a.args.student === id) a.read = true; }); refresh(); },
  submitHomework: (id) => {
    const mine = submissionOf(id, 'yasmine');
    if (mine) state.submissions = state.submissions.filter((s) => s !== mine);
    else {
      state.submissions.push({ homeworkId: id, studentId: 'yasmine', on: today() });
      const w = state.homework.find((x) => x.id === id);
      if (w.teacherId === 'teacher_maths') notify('teacher_maths', 'submitted', { student: 'yasmine', title: w.title }, `homework/${id}`);
      notify('parent_samira', 'submitted', { student: 'yasmine', title: w.title }, `homework/${id}`);
      toast(t('done_submitted'), 'parent', `homework/${id}`);
      state.childId = 'yasmine';
    }
    refresh();
  },
  pay: (id) => {
    if (paymentOf(id)) return;
    const f = state.fees.find((x) => x.id === id);
    state.payments.push({ feeId: id, amount: f.amount, date: today(), reference: `SIM-${String(state.payments.length + 1).padStart(4, '0')}` });
    notify('admin', 'paid', { student: f.studentId, amount: f.amount }, 'fees');
    toast(t('done_paid'), 'admin', 'fees');
    refresh();
    scrollTo(0, 0);
  },
  chat: (arg) => { const [person, about] = arg.split('|'); const chat = chatWith(person, about); save(); go(`messages/${chat.id}`); },
  alert: (id) => { const a = state.alerts.find((x) => x.id === id); a.read = true; if (state.role === 'parent' && a.args.student) state.childId = a.args.student; save(); go(a.link); },
  readAll: () => { myAlerts().forEach((a) => { a.read = true; }); refresh(); },
  reply: (arg) => {
    const [id, answer] = arg.split('|');
    const m = state.meetings.find((x) => x.id === id);
    if (m.replies[me()] === answer) return;
    m.replies[me()] = answer;
    const host = Object.keys(personas).find((r) => personas[r] === m.by);
    notify(m.by, 'reply', { person: me(), title: m.title, yes: answer === 'yes' }, 'meetings');
    toast(t('done_reply'), host, 'meetings');
    refresh();
  },
  busStart: () => { startTrip(); render(); },
  busMark: (status) => { mark(status); render(); },
  busNext: (id) => { goNext(id); closeSheet(); render(); },
  togglePanel: () => { ui.hidePanel = !ui.hidePanel; render(); },
  tripButton: () => {
    const { status } = state.bus;
    ui.hidePanel = false;
    if (status === 'idle' || status === 'done') { if (status === 'done') prepareTrip(); actions.busStart(); } else if (status === 'atSchool') actions.busEnd(); else openSheet('endEarly');
  },
  showFees: () => app.querySelector('.parent-fees')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
  busEnd: () => { closeSheet(); endTrip(); toast(t('al_bus_arrived'), 'parent', 'transport'); render(); },
  busPrepare: () => { prepareTrip(); render(); },
  outage: (value) => { outage = value === 'on'; if (outage) go('home'); else render(); },
  reset: () => { reset(); closeSheet(); ui.day = null; ui.month = null; toast(t('settings_reset_done')); go('home'); },
};
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#/"]');
  if (link) { closeSheet(); if (!link.closest('.toolbar')) hideToast(); }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  if (el.closest('.sheet-inner') && el.dataset.act === 'chat') closeSheet();
  actions[el.dataset.act]?.(el.dataset.arg);
});

/* ---------- Forms: each returns the errors to show, by field ---------- */
const cut = (value, max = 600) => String(value ?? '').trim().slice(0, max);
const forms = {
  login: () => { go('profiles'); },
  signup: (d) => { if (!cut(d.fullname)) return { fullname: t('field_name_error') }; enter(Object.hasOwn(personas, d.role) ? d.role : 'parent'); toast(t('signup_done')); },
  message: (d, id) => {
    const text = cut(d.text);
    if (!text) return;
    const chat = state.chats.find((c) => c.id === id);
    state.messages.push({ id: newId('m'), chatId: id, from: me(), text, day: today(), time: clock(), read: false });
    const other = chat.people.find((p) => p !== me());
    const role = Object.keys(personas).find((r) => personas[r] === other);
    if (role) { notify(other, 'message', { from: me() }, `messages/${id}`); toast(t('done_message'), role, `messages/${id}`); }
    document.getElementById('f-text').value = '';
    refresh();
  },
  rollCall: (d, classId) => {
    inClass(classId).forEach(({ id }) => {
      const now = d[id];
      const old = state.attendance.find((r) => r.studentId === id && r.date === today());
      if ((old?.status ?? 'present') === now) return;
      state.attendance = state.attendance.filter((r) => r !== old);
      state.alerts = state.alerts.filter((a) => !(['absence', 'late'].includes(a.type) && a.args.student === id && a.day === today()));
      if (now === 'present') return;
      state.attendance.push({ studentId: id, date: today(), status: now, seen: false });
      const { parentId } = student(id);
      if (parentId === 'parent_samira') notify(parentId, now === 'absent' ? 'absence' : 'late', { student: id }, 'attendance');
    });
    state.rollCalls[`${classId}|${today()}`] = true;
    toast(t('done_attendance'), 'parent', 'home');
    refresh();
  },
  homework: (d, classId) => {
    const errors = {};
    if (!cut(d.title)) errors.title = t('homework_field_title_error');
    if (!d.due || d.due < today()) errors.due = t('field_date_error');
    if (Object.keys(errors).length) return errors;
    const w = { id: newId('hw'), classId, subjectId: 'maths', teacherId: me(), title: cut(d.title, 80), body: cut(d.body), due: d.due };
    state.homework.push(w);
    notifyLearners(inClass(classId).map((s) => s.id), 'homework', { subject: 'maths', title: w.title }, `homework/${w.id}`);
    toast(t('done_homework'), classId === '3ac' ? 'student' : classId === '1ac' ? 'parent' : null, 'alerts');
    save();
    go(`classes/${classId}/homework`);
  },
  grades: (d, arg) => {
    const [classId, id] = arg.split('|');
    const errors = {};
    const scores = {};
    if (!cut(d.title)) errors.title = t('grades_field_title_error');
    inClass(classId).forEach((s) => {
      const typed = cut(d[`g-${s.id}`]).replace(',', '.');
      if (!typed) return;
      const score = Number(typed);
      if (!/^\d{1,2}(\.\d{1,2})?$/.test(typed) || score > 20) errors[`g-${s.id}`] = t('grades_score_error'); else scores[s.id] = score;
    });
    if (!Object.keys(errors).length && !Object.keys(scores).length) errors.all = t('grades_none_error');
    if (Object.keys(errors).length) return errors;
    let a = state.assessments.find((x) => x.id === id);
    if (!a) { a = { id: newId('as'), classId, subjectId: 'maths', title: '', date: today() }; state.assessments.push(a); }
    const old = state.grades[a.id] ?? {};
    if (cut(d.title, 80) !== say(a.title)) a.title = cut(d.title, 80);
    state.grades[a.id] = scores;
    notifyLearners(Object.keys(scores).filter((s) => scores[s] !== old[s]), 'grade', { subject: 'maths' }, 'grades/maths');
    toast(t('done_grades'), classId === '2ac' ? null : 'parent', 'alerts');
    save();
    go(`classes/${classId}/grades`);
  },
  announcement: (d) => {
    const errors = {};
    if (!cut(d.title)) errors.title = t('announcements_field_title_error');
    if (!cut(d.body)) errors.body = t('announcements_field_body_error');
    if (Object.keys(errors).length) return errors;
    const title = cut(d.title, 80);
    state.news.unshift({ id: newId('news'), title, body: cut(d.body), date: today() });
    notify('parent_samira', 'news', { title }, 'announcements');
    notify('yasmine', 'news', { title }, 'announcements');
    notify('teacher_maths', 'news', { title }, 'announcements');
    toast(t('done_news'), 'parent', 'announcements');
    save();
    go('announcements');
  },
  meeting: (d) => {
    const errors = {};
    if (!cut(d.title)) errors.title = t('announcements_field_title_error');
    if (!d.date || d.date < today()) errors.date = t('field_date_error');
    if (!d.time) errors.time = t('field_time_error');
    if (Object.keys(errors).length) return errors;
    const m = { id: newId('mt'), title: cut(d.title, 80), date: d.date, time: d.time, room: { key: d.room }, by: me(), audience: d.audience, replies: {}, others: 0 };
    state.meetings.push(m);
    ['parent_samira', 'teacher_maths'].filter((p) => invited(m, p)).forEach((p) => notify(p, 'meeting', { title: m.title }, 'meetings'));
    toast(t('done_meeting'), m.audience === 'teachers' ? 'teacher' : 'parent', 'meetings');
    save();
    go('meetings');
  },
  question: (d) => {
    if (!cut(d.text)) return { text: t('text_error') };
    state.questions.push({ id: newId('q'), classId: '3ac', subjectId: d.subject, from: 'yasmine', text: cut(d.text), on: today(), answer: null });
    if (d.subject === 'maths') notify('teacher_maths', 'question', { student: 'yasmine' }, 'questions');
    toast(t('done_question'), d.subject === 'maths' ? 'teacher' : null, 'questions');
    save();
    go('questions');
  },
  answer: (d, id) => {
    const text = cut(d[`answer-${id}`]);
    if (!text) return { [`answer-${id}`]: t('text_error') };
    const q = state.questions.find((x) => x.id === id);
    q.answer = text;
    if (q.classId === '3ac') notify('yasmine', 'answer', { subject: q.subjectId }, 'questions');
    toast(t('done_reply'), q.classId === '3ac' ? 'student' : null, 'questions');
    refresh();
  },
  feedback: (d, _, submitter) => {
    if (!d.rating) return { rating: t('feedback_rating_error') };
    const text = [`${t('feedback_message')} : ${d.rating}/5`, `${t('layout_title')} : ${t(isMock() ? 'layout_mock' : 'layout_current')}`, cut(d.like) && `${t('feedback_like')} : ${cut(d.like)}`, cut(d.improve) && `${t('feedback_improve')} : ${cut(d.improve)}`].filter(Boolean).join('\n');
    if (submitter?.value === 'copy') navigator.clipboard.writeText(text).then(() => toast(t('done_copy')), () => toast(t('copy_failed')));
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  },
};
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!forms[form.dataset.form]) return;
  e.preventDefault();
  const errors = forms[form.dataset.form](Object.fromEntries(new FormData(form)), form.dataset.arg, e.submitter) ?? {};
  form.querySelectorAll('.error').forEach((el) => {
    const field = el.id.slice(2);
    el.textContent = errors[field] ?? '';
    el.hidden = !errors[field];
    document.getElementById(`f-${field}`)?.setAttribute('aria-invalid', Boolean(errors[field]));
  });
  const first = Object.keys(errors)[0];
  if (first) (document.getElementById(`f-${first}`) ?? form.querySelector('input'))?.focus();
});
document.addEventListener('change', (e) => {
  if (!e.target.closest('[data-live="preferences"]')) return;
  preferences[e.target.name] = e.target.value;
  applyPreferences(`input[name="${e.target.name}"][value="${e.target.value}"]`);
});

/* ---------- Language, appearance, start ---------- */
function applyPreferences(focus) {
  setLanguage(preferences.language ?? 'fr');
  if (preferences.theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = preferences.theme;
  savePreferences();
  hideToast();
  render();
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true });
}
// A link ending in ?ui=maquette opens the demo in the second layout.
const asked = new URLSearchParams(location.search).get('ui');
if (asked) preferences.layout = asked === 'maquette' ? 'mock' : 'current';
addEventListener('hashchange', () => { closeSheet(); render(); });
setInterval(() => {
  if (opening) return;
  const editing = document.activeElement?.closest?.('form');
  if (tick() && !editing) { render(); return; }
  if (!current.live) return;
  const [x, y] = busPosition();
  document.getElementById('bus')?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  const line = document.getElementById('bus-line');
  if (line && line.textContent !== busHeadline()) line.textContent = busHeadline();
}, 60);
if (opening) setTimeout(() => { if (opening) actions.skipSplash(); }, 2100);
applyPreferences();
