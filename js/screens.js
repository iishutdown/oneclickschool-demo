import {
  h, t, say, plural, icon, avatar, today, addDays, mondayOf, weekday, isHoliday, isDayOff, longDate, shortDate, relativeDate, dayName, monthName, parse, iso,
  decimal, signed, money, outOf20, isArabic, nextSchoolDay,
} from './lib.js';
import { classes, subjects, students, student, inClass, parents, childrenOf, teachers, subjectOf, nameKey, slots, lessons, lessonsOn, personas, busStops } from './data.js';
import {
  state, preferences, me, learner, myAlerts, homeworkStatus, submissionOf, scoresOf, subjectAverage, overallAverage, progressOf, assessmentAverage,
  isMock, recordsOf, absentToday, unseenAbsences, paymentOf, feeStatus, feesOf, feeTotals, myChats, unreadMessages, myMeetings, invited, myQuestions,
} from './store.js';
import { busMap, nextRider, minutesLeft } from './bus.js';
import { logoMark, wordmark } from './logo.js';
import { mockHome, mockClasses, mockClass, mockParent, mockExtras, officeScreen } from './mock-screens.js';

/** Things on screen that are not demo data. */
export const ui = { day: null, month: null, sheet: null };

export const name = (id) => t(nameKey(id));
const firstName = (id) => name(id).split(' ')[0];
const className = (id) => t(`demo_class_${id}`);
const subjectName = (id) => t(`demo_subject_${id}`);
const is = (...roles) => roles.includes(state.role);

/* ---------- Building blocks ---------- */
const section = (title, content, { note, link } = {}) => h`<section>${title && h`<div class="section-head"><h2>${title}</h2>${link && h`<a href="${link[1]}">${link[0]}</a>`}</div>`}${content}${note && h`<p class="note">${note}</p>`}</section>`;
const list = (rows, empty) => (rows.length ? h`<ul class="list">${rows.map((r) => h`<li>${r}</li>`)}</ul>` : h`<div class="card quiet">${empty}</div>`);
const row = ({ href, act, arg, lead, title, sub, value, tone = '', label }) => {
  const inside = h`${lead && h`<span class="lead">${lead}</span>`}<span class="grow"><span class="row-title">${title}</span>${sub && h`<span class="row-sub">${sub}</span>`}</span>${value && h`<span class="value">${value}</span>`}`;
  if (href) return h`<a class="row ${tone}" href="${href}">${inside}${icon('chevron_right', { size: 20, cls: 'chevron' })}</a>`;
  if (act) return h`<button type="button" class="row ${tone}" data-act="${act}" data-arg="${arg}" id="${act}-${arg}" ${label && h`aria-label="${label}"`}>${inside}${icon('chevron_right', { size: 20, cls: 'chevron' })}</button>`;
  return h`<div class="row ${tone}">${inside}</div>`;
};
const facts = (pairs) => h`<dl class="list facts">${pairs.filter(Boolean).map(([k, v]) => h`<div class="row"><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
const status = (kind, text) => {
  const look = { good: 'check_circle', bad: 'warning', wait: 'schedule', off: 'cancel' }[kind];
  return h`<span class="status ${kind}">${icon(look, { size: 18, filled: kind !== 'wait' })}${text}</span>`;
};
const empty = (name_, title, body, action) => h`<div class="empty">${icon(name_, { size: 48 })}<h2>${title}</h2>${body && h`<p>${body}</p>`}${action}</div>`;
const missing = () => ({ title: '', back: 'home', body: empty('info', t('missing_title'), t('missing_body')) });
const button = (text, { act, arg = '', href, kind = 'primary', ic, submit } = {}) => (href
  ? h`<a class="button ${kind}" href="${href}">${ic && icon(ic)}${text}</a>`
  : h`<button class="button ${kind}" type="${submit ? 'submit' : 'button'}" ${act && h`data-act="${act}" data-arg="${arg}" id="b-${act}-${arg}"`}>${ic && icon(ic)}${text}</button>`);
const field = ({ name: n, label, type = 'text', hint, value = '', area, options, optional, extra }) => h`<div class="field">
  <label for="f-${n}">${label}${optional && h` <span class="optional">${t('optional')}</span>`}</label>
  ${area ? h`<textarea id="f-${n}" name="${n}" rows="4" maxlength="600" aria-describedby="e-${n}" placeholder="${hint ?? ''}">${value}</textarea>`
    : options ? h`<select id="f-${n}" name="${n}" aria-describedby="e-${n}">${options.map(([v, l]) => h`<option value="${v}" ${v === value && h`selected`}>${l}</option>`)}</select>`
      : h`<input id="f-${n}" name="${n}" type="${type}" value="${value}" maxlength="80" placeholder="${hint ?? ''}" aria-describedby="e-${n}" ${extra}>`}
  <p class="error" id="e-${n}" hidden></p></div>`;
const childSwitcher = () => is('parent') && h`<div class="children" role="group" aria-label="${t('choose_child')}">${childrenOf(me()).map((c) => h`<button type="button" id="child-${c.id}" data-act="child" data-arg="${c.id}" aria-pressed="${String(c.id === state.childId)}">${avatar(c.id, 56)}<span>${firstName(c.id)}</span><small>${className(c.classId)}</small></button>`)}</div>`;
const segmented = (n, options, value) => h`<div class="segmented" role="radiogroup">${options.map(([v, l, tone]) => h`<label class="${tone ?? ''}"><input type="radio" name="${n}" value="${v}" ${v === value && h`checked`}><span>${l}</span></label>`)}</div>`;

/* ---------- Icon grid ---------- */
const TILES = {
  parent: ['grades', 'attendance', 'homework', 'timetable', 'transport', 'fees', 'calendar', 'meetings', 'announcements'],
  student: ['grades', 'questions', 'attendance', 'homework', 'timetable', 'calendar'],
  teacher: ['classes', 'parents', 'timetable', 'meetings', 'calendar', 'announcements'],
  admin: ['parents', 'classes', 'transport', 'meetings', 'announcements', 'fees'],
  driver: [],
};
const ICONS = {
  grades: 'bar_chart', attendance: 'how_to_reg', homework: 'menu_book', timetable: 'schedule', transport: 'directions_bus', fees: 'payments', calendar: 'calendar_month',
  meetings: 'groups', announcements: 'campaign', questions: 'contact_support', classes: 'co_present', parents: 'family_restroom', pupils: 'person',
  home: 'home', messages: 'chat', alerts: 'notifications',
};
export const tabs = () => [['home', t('nav_home')], is('student') ? ['questions', t('tile_questions')] : ['messages', t('nav_messages')], ['alerts', t('nav_alerts')]]
  .map(([route, label]) => ({ route, label, icon: ICONS[route], dot: route === 'alerts' ? myAlerts().some((a) => !a.read) : route === 'messages' && unreadMessages() > 0 }));
const hasNews = (route) => myAlerts().some((a) => !a.read && a.link.split('/')[0] === route);
export const tiles = () => TILES[state.role].map((route) => ({ route, label: t(`tile_${route}`), icon: ICONS[route], dot: hasNews(route) }));
const grid = (items) => h`<nav class="tiles" aria-label="${t('features')}">${items.map((i) => h`<a class="tile ${i.route.endsWith('transport') ? 'red' : ''}" href="#/${i.route}">${icon(i.icon, { size: 38, filled: true })}<span>${i.label}</span>${i.dot && h`<i class="dot"></i><span class="sr">${t('new_item')}</span>`}</a>`)}</nav>`;

/* ---------- Opening, login, profiles ---------- */
const authPage = (title, body) => ({ auth: true, title, body });
export const splash = () => h`<button type="button" class="splash" data-act="skipSplash" aria-label="${t('splash_skip')}">${wordmark('#1A4ADA')}</button>`;
const demoNotice = () => h`<p class="auth-note">${icon('info', { size: 20 })}<span>${t('login_notice')}</span></p>`;
export const roles = ['parent', 'student', 'teacher', 'admin', 'driver'];
export const roleName = (role) => t(role === 'driver' ? 'role_driver' : `role_${role}`);

const loginScreen = () => authPage(t('login_title'), h`<form data-form="login" novalidate class="auth-form">
  ${field({ name: 'email', label: t('field_email'), type: 'email', value: 'demo@oneclickschool.example', extra: h`autocomplete="off"` })}
  ${field({ name: 'code', label: t('field_password'), type: 'password', hint: t('password_hint'), extra: h`autocomplete="off"` })}
  ${button(t('login_submit'), { submit: true, kind: 'light' })}
  ${button(t('login_demo'), { href: '#/profiles', kind: 'outline' })}
  </form>${demoNotice()}<p class="auth-switch">${t('login_no_account')} <a href="#/signup">${t('signup_title')}</a></p>`);
const signupScreen = () => authPage(t('signup_title'), h`<form data-form="signup" novalidate class="auth-form">
  ${field({ name: 'fullname', label: t('field_name'), hint: t('field_name_hint'), extra: h`autocomplete="off"` })}
  ${field({ name: 'email', label: t('field_email'), type: 'email', hint: 'nom@exemple.ma', extra: h`autocomplete="off"` })}
  ${field({ name: 'code', label: t('field_password'), type: 'password', hint: t('password_hint'), extra: h`autocomplete="off"` })}
  ${field({ name: 'role', label: t('field_role'), options: roles.map((r) => [r, roleName(r)]) })}
  ${button(t('signup_submit'), { submit: true, kind: 'light' })}
  </form>${demoNotice()}<p class="auth-switch">${t('signup_have_account')} <a href="#/login">${t('login_submit')}</a></p>`);
const roleRows = (current) => list(roles.map((r) => h`<button type="button" class="row" data-act="role" data-arg="${r}" id="role-${r}" ${current === r && h`aria-current="true"`}><span class="lead">${avatar(personas[r], 44)}</span><span class="grow"><span class="row-title">${roleName(r)}</span><span class="row-sub">${name(personas[r])} · ${t(`role_${r}_line`)}</span></span>${current === r ? icon('check', { cls: 'tint' }) : icon('chevron_right', { size: 20, cls: 'chevron' })}</button>`));
const layoutChoice = () => section(t('layout_title'), segmented('layout', [['current', t('layout_current')], ['mock', t('layout_mock')]], preferences.layout), { note: t('layout_hint') });
const profilesScreen = () => authPage(t('picker_title'), h`<p class="auth-lead">${t('picker_subtitle')}</p>${roleRows()}<form data-live="preferences">${layoutChoice()}</form><p class="auth-note">${icon('info', { size: 20 })}<span>${t('profiles_hint')}</span></p>`);

/* ---------- What happens on a day ---------- */
const audienceClass = () => (is('parent', 'student') ? [student(learner()).classId] : is('teacher') ? classes : null);
const myLessons = (day) => (is('teacher') ? lessonsOn(day, (l) => l.teacherId === me()) : is('parent', 'student') ? lessonsOn(day, (l) => l.classId === student(learner()).classId) : []);
const homeworkDue = (day) => {
  const mine = audienceClass();
  return mine ? state.homework.filter((w) => w.due === day && mine.includes(w.classId) && (!is('teacher') || w.teacherId === me())) : [];
};
const eventsOn = (day) => {
  const mine = audienceClass();
  return state.events.filter((e) => e.date === day && (!e.classId || !mine || mine.includes(e.classId)) && !(is('teacher') && e.subjectId && e.subjectId !== 'maths'));
};
const meetingsOn = (day) => myMeetings().filter((m) => m.date === day);
const agendaRows = (day) => [
  isHoliday(day) && row({ lead: icon('flag'), title: t('timetable_day_off') }),
  ...eventsOn(day).map((e) => row({ lead: icon(e.type === 'exam' ? 'edit' : 'star'), title: say(e.title), sub: e.classId ? className(e.classId) : t('whole_school') })),
  ...meetingsOn(day).map((m) => row({ href: '#/meetings', lead: icon('groups'), title: say(m.title), sub: `${m.time} · ${say(m.room)}` })),
  ...homeworkDue(day).map((w) => row({ href: `#/homework/${w.id}`, lead: icon('menu_book'), title: say(w.title), sub: `${subjectName(w.subjectId)} · ${t('homework_due')}` })),
].filter(Boolean);
const lessonRow = (l, day) => row({ act: 'lesson', arg: `${l.id}|${day}`, lead: h`<span class="times" dir="ltr">${l.start}<small>${l.end}</small></span>`, title: is('teacher') ? className(l.classId) : subjectName(l.subjectId), sub: `${is('teacher') ? '' : `${name(l.teacherId)} · `}${t(l.room)}` });

const weekStrip = () => {
  const chosen = ui.day ?? today();
  const monday = mondayOf(chosen);
  const counts = [
    [myLessons(chosen).length, 'lesson_count'], [homeworkDue(chosen).length, 'homework_count'], [eventsOn(chosen).length + meetingsOn(chosen).length, 'event_count'],
  ].filter(([n]) => n).map(([n, k]) => plural(k, n));
  const summary = counts.join(' · ') || (isHoliday(chosen) ? t('timetable_day_off') : t('day_free'));
  return h`<section class="strip" aria-label="${t('strip_title')}">
    <div class="strip-head"><h2>${t('strip_title')}</h2><a href="#/calendar">${icon('calendar_month', { size: 20 })}${monthName(chosen)}</a></div>
    <div class="days">${[0, 1, 2, 3, 4, 5, 6].map((n) => { const d = addDays(monday, n); return h`<button type="button" id="day-${n}" data-act="day" data-arg="${d}" aria-pressed="${String(d === chosen)}" aria-label="${longDate(d)}"><span>${dayName(d, isArabic() ? 'narrow' : 'short')}</span><b>${parse(d).getDate()}</b>${d === today() && h`<i></i>`}</button>`; })}</div>
    <button type="button" class="strip-more" data-act="openDay" data-arg="${chosen}" id="open-day"><span class="grow"><b>${relativeDate(chosen)}</b><span>${summary}</span></span>${icon('chevron_right', { size: 20 })}</button>
  </section>`;
};
const daySheet = (day) => ({
  title: relativeDate(day),
  body: h`${myLessons(day).length > 0 && section(t('nav_timetable'), list(myLessons(day).map((l) => lessonRow(l, day))))}${agendaRows(day).length > 0 && section(t('day_agenda'), list(agendaRows(day)))}${!myLessons(day).length && !agendaRows(day).length && empty('event', t('day_free'))}`,
});
const lessonSheet = (arg) => {
  const [id, day] = arg.split('|');
  const l = lessons.find((x) => x.id === id);
  const due = state.homework.filter((w) => w.classId === l.classId && w.subjectId === l.subjectId && w.due === day);
  return {
    title: subjectName(l.subjectId),
    body: h`${facts([[t('homework_class'), className(l.classId)], [t('timetable_time'), t('timetable_time_value', relativeDate(day), l.start, l.end)], [t('timetable_teacher'), name(l.teacherId)], [t('timetable_room'), t(l.room)]])}
    ${section(t('timetable_homework'), list(due.map((w) => row({ href: `#/homework/${w.id}`, lead: icon('menu_book'), title: say(w.title) })), t('timetable_no_homework')))}
    ${is('teacher') && isDayOff(day) === false && button(t('home_take_attendance'), { href: `#/classes/${l.classId}/attendance`, kind: 'tinted', ic: 'how_to_reg' })}`,
  };
};

/* ---------- Homes ---------- */
const latestNews = () => state.news[0] && section(t('home_latest_announcement'), list([row({ href: '#/announcements', lead: icon('campaign'), title: say(state.news[0].title), sub: relativeDate(state.news[0].date) })]));
const absenceAlerts = () => is('parent') && unseenAbsences(me()).map((r) => h`<div class="alert-card" role="status">${icon('warning', { filled: true })}<div class="grow"><b>${t('home_absence_alert')}</b><p>${t('attendance_alert_body', name(r.studentId), relativeDate(r.date))}</p></div>${button(t('attendance_confirm'), { act: 'seenAbsence', arg: r.studentId, kind: 'small-red' })}</div>`);
const librarySoon = () => is('parent', 'student') && section(null, list([row({ href: '#/library', lead: icon('local_library'), title: t('library_title'), sub: t('coming_soon') })]));

const identity = () => {
  const lines = {
    parent: t('role_parent'), student: className(student('yasmine').classId), teacher: `${t('role_teacher')} · ${subjectName('maths')}`, admin: t('role_admin'),
  }[state.role];
  return h`<header class="identity">${avatar(me(), 84)}<h1 tabindex="-1">${t('greeting', firstName(me()))}</h1><p>${lines} · ${t('demo_school')}</p></header>`;
};
const adminFigures = () => section(t('home_key_figures'), h`<div class="figures">${[[students.length, 'figure_students', '#/classes'], [teachers.length, 'figure_teachers', '#/messages/new'], [absentToday().length, 'figure_absent_today', '#/classes']].map(([n, k, link]) => h`<a class="figure" href="${link}"><b>${n}</b><span>${t(k)}</span></a>`)}</div>`);
const homeScreen = () => {
  if (isMock()) return mockHome();
  if (is('driver')) return driverScreen();
  return { home: true, title: t('nav_home'), body: h`${absenceAlerts()}${identity()}${childSwitcher()}${weekStrip()}${grid(tiles())}${is('admin') && adminFigures()}${latestNews()}${librarySoon()}` };
};

/* ---------- Transport ---------- */
const riderState = (id) => {
  const r = state.bus.riders[id];
  if (!r) return status('wait', t('rider_waiting'));
  return r.status === 'aboard' ? status('good', t('rider_aboard_at', r.time)) : status('bad', t('attendance_absent'));
};
const riderOrder = () => [...Object.keys(state.bus.riders), ...state.bus.queue];
const busHeadline = () => {
  const { status: s, endedAt } = state.bus;
  const next = nextRider();
  if (s === 'idle') return t('bus_idle');
  if (s === 'done') return t('bus_done', endedAt);
  if (s === 'returning') return t('bus_to_school', minutesLeft());
  if (s === 'atSchool') return t('bus_at_school');
  if (s === 'atStop') return t('bus_at_stop', firstName(next));
  return t('bus_to_stop', firstName(next), minutesLeft());
};
const driverScreen = () => {
  const { status: s, queue } = state.bus;
  const next = nextRider();
  const control = {
    idle: () => button(t('bus_start'), { act: 'busStart', ic: 'play_arrow' }),
    done: () => button(t('bus_prepare'), { act: 'busPrepare', kind: 'tinted', ic: 'restart_alt' }),
    atStop: () => h`<div class="pair">${button(t('bus_board'), { act: 'busMark', arg: 'aboard', ic: 'check' })}${button(t('attendance_absent'), { act: 'busMark', arg: 'absent', kind: 'tinted' })}</div>`,
    atSchool: () => button(t('bus_end'), { act: 'busEnd', ic: 'stop' }),
  }[s];
  return {
    home: true, title: t('nav_home'), live: true,
    body: h`<header class="identity compact"><h1 tabindex="-1">${t('bus_name')}</h1><p>${name('driver')} · ${t('role_driver')}</p></header>
    ${busMap(next ? [next] : [])}
    <div class="card trip"><p class="trip-line" id="bus-line" aria-live="polite">${busHeadline()}</p>${control?.()}</div>
    ${section(t('bus_riders'), list(riderOrder().map((id) => h`<div class="row"><span class="lead">${avatar(id, 40)}</span><span class="grow"><span class="row-title">${name(id)}</span>${riderState(id)}</span>${queue.includes(id) && id !== next && button(t('bus_go_next'), { act: 'busNext', arg: id, kind: 'small' })}${id === next && s !== 'idle' && h`<span class="value">${t('bus_next_stop')}</span>`}</div>`)))}
    ${button(t('bus_add'), { act: 'sheet', arg: 'addRider', kind: 'tinted', ic: 'add' })}`,
  };
};
const addRiderSheet = () => ({
  title: t('bus_add'),
  body: h`<p class="note top">${t('bus_add_hint')}</p>${list(Object.keys(busStops).filter((id) => !riderOrder().includes(id)).map((id) => row({ act: 'busNext', arg: id, lead: avatar(id, 40), title: name(id), sub: className(student(id).classId) })), t('bus_all_added'))}`,
});
const ridersSheet = () => ({ title: t('bus_riders'), body: list(riderOrder().map((id) => h`<div class="row"><span class="lead">${avatar(id, 40)}</span><span class="grow"><span class="row-title">${name(id)}</span>${riderState(id)}</span>${state.bus.queue.includes(id) && id !== nextRider() && button(t('bus_go_next'), { act: 'busNext', arg: id, kind: 'small' })}</div>`)) });
const endEarlySheet = () => ({ title: t('end_early'), body: h`<p>${t('end_early_body')}</p>${button(t('bus_end'), { act: 'busEnd', kind: 'destructive' })}${button(t('cancel'), { act: 'closeSheet', kind: 'tinted' })}` });
const transportScreen = () => {
  const mine = is('parent') ? childrenOf(me()).map((c) => c.id) : [];
  const { status: s } = state.bus;
  return {
    title: t('tile_transport'), back: 'home', live: true,
    body: h`${busMap(mine)}<div class="card trip"><p class="trip-line" id="bus-line" aria-live="polite">${busHeadline()}</p>
      ${s === 'idle' && h`${button(t('bus_simulate'), { act: 'busStart', ic: 'play_arrow' })}<p class="note">${t('bus_simulate_hint')}</p>`}
      ${s === 'done' && button(t('bus_prepare'), { act: 'busPrepare', kind: 'tinted', ic: 'restart_alt' })}</div>
      ${section(is('parent') ? t('my_children') : t('bus_riders'), list((is('parent') ? mine : riderOrder()).map((id) => h`<div class="row"><span class="lead">${avatar(id, 40)}</span><span class="grow"><span class="row-title">${name(id)}</span>${riderOrder().includes(id) ? riderState(id) : ''}</span></div>`)))}
      ${section(t('bus_name'), list([row({ lead: avatar('driver', 40), title: name('driver'), sub: t('role_driver') })]))}`,
  };
};

/* ---------- Grades ---------- */
const chart = (points, label) => {
  const W = 340; const H = 170; const L = 26; const R = 22; const T = 26; const B = 26;
  const x = (i) => L + 14 + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - L - R - 14);
  const y = (v) => T + (1 - v / 20) * (H - T - B);
  return h`<figure class="card chart" dir="ltr"><figcaption dir="auto">${label}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}: ${points.map((p) => `${shortDate(p.date)} ${decimal(p.value)}`).join(', ')}">
    ${[0, 10, 20].map((v) => h`<line x1="${L}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" class="gridline"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`)}
    <polyline points="${points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}" class="series"/>
    ${points.map((p, i) => h`<g class="mark"><title>${longDate(p.date)}: ${outOf20(p.value)}</title><rect x="${x(i) - 22}" y="${T - 20}" width="44" height="${H - T + 20}" fill="transparent"/><circle cx="${x(i)}" cy="${y(p.value)}" r="5"/>${(points.length < 7 || i === points.length - 1) && h`<text class="strong" x="${x(i)}" y="${y(p.value) - 11}" text-anchor="middle">${decimal(p.value)}</text>`}${(points.length < 7 || i % 2 === 0) && h`<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${shortDate(p.date)}</text>`}</g>`)}
  </svg></figure>`;
};
const trend = (values) => {
  if (values.length < 2) return null;
  const change = Math.round((values.at(-1) - values.at(-2)) * 100) / 100;
  if (Math.abs(change) < 0.01) return h`<span class="trend">${icon('remove', { size: 18 })}${t('grades_trend_same')}</span>`;
  return h`<span class="trend">${icon(change > 0 ? 'arrow_upward' : 'arrow_downward', { size: 18 })}${t(change > 0 ? 'grades_trend_up' : 'grades_trend_down', signed(change))}</span>`;
};
const gradesFor = (id, base) => {
  const progress = progressOf(id);
  if (!progress.length) return empty('bar_chart', t('grades_empty_title'), t('grades_empty_learner'));
  return h`<div class="card hero"><span>${t('home_average')}</span><b>${outOf20(overallAverage(id))}</b>${trend(progress.map((p) => p.value))}</div>
    ${chart(progress, t('grades_progress'))}
    ${section(t('grades_by_subject'), list(subjects.filter((s) => subjectAverage(id, s.id) !== null).map((s) => row({ href: base && `#/${base}/${s.id}`, title: subjectName(s.id), sub: t('grades_coefficient', s.coefficient), value: outOf20(subjectAverage(id, s.id)) }))))}`;
};
const gradesScreen = (subjectId) => {
  if (!subjectId) return { title: t('tile_grades'), back: 'home', body: h`${childSwitcher()}${gradesFor(learner(), 'grades')}` };
  if (!subjects.some((s) => s.id === subjectId)) return missing();
  const scores = scoresOf(learner(), subjectId);
  if (!scores.length) return { title: subjectName(subjectId), back: 'grades', body: empty('bar_chart', t('grades_empty_title'), t('grades_empty_learner')) };
  return {
    title: subjectName(subjectId), back: 'grades',
    body: h`${childSwitcher()}<div class="card hero"><span>${t('grades_subject_average')}</span><b>${outOf20(subjectAverage(learner(), subjectId))}</b>${trend(scores.map((s) => s.value))}</div>${chart(scores, t('grades_subject_progress'))}
    ${section(t('grades_all'), list([...scores].reverse().map((s) => row({ title: say(s.assessment.title), sub: h`${relativeDate(s.date)}<br>${t('grades_class_average', decimal(assessmentAverage(s.assessment.id)))}`, value: outOf20(s.value) }))))}`,
  };
};

/* ---------- Attendance ---------- */
const recordRow = (r) => row({ title: relativeDate(r.date), sub: r.status === 'absent' && t(r.seen ? 'attendance_seen' : 'attendance_not_seen'), value: r.status === 'absent' ? status('bad', t('attendance_absent')) : status('wait', t('attendance_late')) });
const attendanceFor = (id) => {
  const records = recordsOf(id);
  const count = (s) => records.filter((r) => r.status === s).length;
  return h`<div class="figures two"><div class="figure"><b>${count('absent')}</b><span>${t('home_attendance')}</span></div><div class="figure"><b>${count('late')}</b><span>${t('lates')}</span></div></div>${section(t('attendance_history'), list(records.map(recordRow), t('attendance_history_empty')))}`;
};
const attendanceScreen = () => ({ title: t('nav_attendance'), back: 'home', body: h`${absenceAlerts()}${childSwitcher()}${attendanceFor(learner())}` });
const statusToday = (id) => state.attendance.find((r) => r.studentId === id && r.date === today())?.status ?? 'present';
const rollCall = (classId) => ({
  title: t('attendance_today'), back: `classes/${classId}`,
  body: h`<p class="note top">${className(classId)} · ${longDate(today())}. ${t('attendance_hint')}</p>
  <form data-form="rollCall" data-arg="${classId}"><ul class="list">${inClass(classId).map((s) => h`<li><fieldset class="row roll"><legend class="sr">${name(s.id)}</legend><span class="lead">${avatar(s.id, 40)}</span><span class="grow row-title">${name(s.id)}</span>${segmented(s.id, [['present', t('attendance_present')], ['late', t('attendance_late')], ['absent', t('attendance_absent'), 'danger']], statusToday(s.id))}</fieldset></li>`)}</ul>
  <p class="note">${t('attendance_alert_note')}</p>${button(t('attendance_save'), { submit: true })}</form>`,
});
const adminAttendance = (classId) => {
  const done = state.rollCalls[`${classId}|${today()}`];
  return {
    title: t('nav_attendance'), back: `classes/${classId}`,
    body: h`${section(t('attendance_today'), done ? list(inClass(classId).map((s) => { const v = statusToday(s.id); return row({ lead: avatar(s.id, 40), title: name(s.id), value: v === 'present' ? status('good', t('attendance_present')) : v === 'late' ? status('wait', t('attendance_late')) : status('bad', t('attendance_absent')) }); })) : h`<div class="card quiet">${t('attendance_not_taken')}</div>`)}
    ${section(t('attendance_history'), list(inClass(classId).flatMap((s) => recordsOf(s.id)).filter((r) => r.date !== today()).sort((a, b) => b.date.localeCompare(a.date)).map((r) => row({ lead: avatar(r.studentId, 40), title: name(r.studentId), sub: relativeDate(r.date), value: r.status === 'absent' ? status('bad', t('attendance_absent')) : status('wait', t('attendance_late')) })), t('attendance_history_empty')))}`,
  };
};

/* ---------- Homework ---------- */
const homeworkBadge = (w, id) => ({ todo: () => status('wait', t('homework_to_do')), late: () => status('bad', t('homework_late')), submitted: () => status('good', t('homework_submitted')) })[homeworkStatus(w, id)]();
const byDate = (a, b) => a.due.localeCompare(b.due);
const homeworkList = () => {
  const id = learner();
  const mine = state.homework.filter((w) => w.classId === student(id).classId).sort(byDate);
  const rows = (items) => items.map((w) => row({ href: `#/homework/${w.id}`, title: say(w.title), sub: h`${subjectName(w.subjectId)} · ${relativeDate(w.due)}<br>${homeworkBadge(w, id)}` }));
  const [done, todo] = [mine.filter((w) => submissionOf(w.id, id)), mine.filter((w) => !submissionOf(w.id, id))];
  return { title: t('tile_homework'), back: 'home', body: h`${childSwitcher()}${section(t('homework_to_do'), list(rows(todo), t('homework_nothing_to_do')))}${done.length > 0 && section(t('homework_section_done'), list(rows(done)))}` };
};
const homeworkDetail = (id) => {
  const w = state.homework.find((x) => x.id === id);
  if (!w) return missing();
  const base = [[t('homework_class'), className(w.classId)], [t('homework_due'), relativeDate(w.due)], [t('timetable_teacher'), name(w.teacherId)]];
  const text = section(t('homework_instructions'), h`<div class="card">${say(w.body) || t('homework_no_instructions')}</div>`);
  if (is('teacher', 'admin')) {
    return { title: say(w.title), back: `classes/${w.classId}/homework`, body: h`${facts(base)}${text}${section(t('homework_submissions'), list(inClass(w.classId).map((s) => { const sub = submissionOf(w.id, s.id); return row({ lead: avatar(s.id, 40), title: name(s.id), value: sub ? status('good', t('homework_submitted')) : status('wait', t('homework_not_submitted')) }); })))}` };
  }
  const own = submissionOf(w.id, learner());
  return {
    title: say(w.title), back: 'homework',
    body: h`<p class="lead-line">${subjectName(w.subjectId)}</p>${facts([[t('state'), own ? status('good', t('homework_submitted_on', relativeDate(own.on))) : homeworkBadge(w, learner())], ...base])}${text}
    ${is('student') && h`${own ? button(t('homework_undo_submitted'), { act: 'submitHomework', arg: w.id, kind: 'tinted', ic: 'undo' }) : button(t('homework_mark_submitted'), { act: 'submitHomework', arg: w.id, ic: 'check' })}<p class="note">${t('homework_mark_hint')}</p>`}`,
  };
};

/* ---------- Timetable ---------- */
const timetableScreen = () => {
  const monday = mondayOf(weekday(today()) > 5 ? addDays(today(), 3) : today());
  const days = [0, 1, 2, 3, 4].map((n) => addDays(monday, n));
  const mine = (l) => (is('teacher') ? l.teacherId === me() : l.classId === student(learner()).classId);
  return {
    title: t('timetable'), back: 'home', wide: true,
    body: h`${childSwitcher()}<div class="week"><span></span>${days.map((d) => h`<div class="week-day ${d === today() ? 'now' : ''}">${dayName(d, isArabic() ? 'long' : 'short')}<b>${parse(d).getDate()}</b></div>`)}
    ${slots.map(([start, end], slot) => h`<div class="week-time" dir="ltr">${start}<small>${end}</small></div>${days.map((d, n) => {
      const l = lessons.find((x) => x.day === n + 1 && x.slot === slot && mine(x));
      if (isDayOff(d)) return h`<div class="cell off">${slot === 0 && t('timetable_day_off')}</div>`;
      if (!l) return h`<div class="cell"></div>`;
      const due = state.homework.some((w) => w.classId === l.classId && w.subjectId === l.subjectId && w.due === d);
      const main = is('teacher') ? t(`demo_class_${l.classId}_short`) : t(`demo_subject_${l.subjectId}_short`);
      return h`<button type="button" class="cell lesson" id="l-${l.id}" data-act="lesson" data-arg="${l.id}|${d}" aria-label="${main}, ${longDate(d)}, ${start}"><b>${main}</b><small>${t(l.room)}</small>${due && h`<i class="dot"></i><span class="sr">${t('timetable_homework')}</span>`}</button>`;
    })}`)}</div><p class="note">${t('timetable_hint')}</p>`,
  };
};

/* ---------- Calendar ---------- */
const calendarScreen = () => {
  const month = ui.month ?? (ui.day ?? today()).slice(0, 7);
  const first = `${month}-01`;
  const start = mondayOf(first);
  const chosen = ui.day ?? today();
  const last = parse(first); last.setMonth(last.getMonth() + 1, 0);
  const cells = Math.ceil((weekday(first) - 1 + last.getDate()) / 7) * 7;
  const rows = agendaRows(chosen);
  return {
    title: t('tile_calendar'), back: 'home',
    body: h`${childSwitcher()}<div class="card month"><div class="month-head"><button type="button" class="round" id="m-prev" data-act="month" data-arg="-1" aria-label="${t('month_previous')}">${icon('arrow_back', { size: 20 })}</button><b aria-live="polite">${monthName(first)}</b><button type="button" class="round" id="m-next" data-act="month" data-arg="1" aria-label="${t('month_next')}"><span class="mirror">${icon('arrow_back', { size: 20 })}</span></button></div>
    <div class="month-grid">${[0, 1, 2, 3, 4, 5, 6].map((n) => h`<span class="wd">${dayName(addDays(start, n), 'narrow')}</span>`)}${Array.from({ length: cells }, (_, n) => {
      const d = addDays(start, n);
      const busy = homeworkDue(d).length + eventsOn(d).length + meetingsOn(d).length;
      return h`<button type="button" id="c-${d}" data-act="day" data-arg="${d}" class="${d.slice(0, 7) !== month ? 'out' : ''} ${isHoliday(d) ? 'holiday' : ''} ${d === today() ? 'today' : ''}" aria-pressed="${String(d === chosen)}" aria-label="${longDate(d)}${busy ? `, ${plural('event_count', busy)}` : ''}">${parse(d).getDate()}${busy > 0 && h`<i></i>`}</button>`;
    })}</div></div>${section(relativeDate(chosen), list(rows, t('calendar_empty')))}`,
  };
};

/* ---------- Fees ---------- */
const feeName = (f) => (f.kind === 'registration' ? t('fees_registration') : t('fees_monthly', monthName(`${f.kind}-01`).toLowerCase()));
const feeLine = (f) => { const p = paymentOf(f.id); return { paid: () => status('good', t('fees_paid_on', shortDate(p.date))), due: () => status('wait', t('fees_due_on', shortDate(f.due))), overdue: () => status('bad', t('fees_overdue_on', shortDate(f.due))) }[feeStatus(f)](); };
const feesFor = (id, payable) => {
  const all = feesOf(id);
  const open = all.filter((f) => feeStatus(f) !== 'paid');
  const late = open.filter((f) => feeStatus(f) === 'overdue');
  const sum = (x) => x.reduce((n, f) => n + f.amount, 0);
  return h`<div class="card hero ${late.length ? 'late' : ''}"><span>${t('home_fees_balance')}</span><b>${money(sum(open))}</b>${late.length > 0 && status('bad', t('home_fees_overdue', money(sum(late))))}</div>
  ${section(t('fees_to_pay'), list(open.map((f) => row({ href: payable && `#/fees/${f.id}`, title: feeName(f), sub: feeLine(f), value: money(f.amount) })), t('home_fees_settled')))}
  ${section(t('fees_paid'), list(all.filter((f) => paymentOf(f.id)).reverse().map((f) => row({ href: payable && `#/fees/${f.id}`, title: feeName(f), sub: feeLine(f), value: money(f.amount) }))))}`;
};
const feesScreen = (feeId) => {
  if (is('admin')) {
    const total = feeTotals();
    const late = state.fees.filter((f) => feeStatus(f) === 'overdue');
    const latest = [...state.payments].map((p, i) => ({ p, i })).sort((a, b) => b.p.date.localeCompare(a.p.date) || b.i - a.i).slice(0, 5);
    return {
      title: t('home_fees_title'), back: 'home',
      body: h`<div class="card hero"><span>${t('home_fees_collected')}</span><b>${money(total.collected)}</b><progress max="${total.due}" value="${total.collected}" aria-label="${t('home_fees_collected')}"></progress><div class="split"><span>${t('home_fees_expected')}<b>${money(total.due)}</b></span><span>${t('home_fees_late')}<b class="red-text">${money(total.overdue)}</b></span></div></div>
      ${section(t('fees_overdue_list'), list(late.map((f) => row({ href: `#/parents/${student(f.studentId).parentId}`, lead: avatar(f.studentId, 40), title: name(f.studentId), sub: h`${feeName(f)}<br>${feeLine(f)}`, value: money(f.amount) })), t('fees_none_overdue')))}
      ${section(t('fees_latest_payments'), list(latest.map(({ p }) => { const f = state.fees.find((x) => x.id === p.feeId); return row({ lead: avatar(f.studentId, 40), title: name(f.studentId), sub: `${feeName(f)} · ${relativeDate(p.date)}`, value: money(p.amount) }); })), { note: t('fees_notice') })}`,
    };
  }
  if (!feeId) return { title: t('nav_fees'), back: 'home', body: h`${childSwitcher()}${feesFor(state.childId, true)}<p class="note">${t('fees_notice')}</p>` };
  const f = state.fees.find((x) => x.id === feeId && childrenOf(me()).some((c) => c.id === x.studentId));
  if (!f) return missing();
  const p = paymentOf(f.id);
  if (p) {
    return { title: t('fees_receipt'), back: 'fees', body: h`<p class="lead-line">${status('good', t('fees_receipt_done'))}</p>${facts([[t('fees_amount'), h`<b class="big">${money(p.amount)}</b>`], [t('fees_item'), feeName(f)], [t('fees_student'), name(f.studentId)], [t('fees_paid_date'), relativeDate(p.date)], [t('fees_reference'), p.reference]])}<p class="note">${t('fees_receipt_note')}</p>` };
  }
  return { title: t('fees_payment'), back: 'fees', body: h`${facts([[t('fees_amount'), h`<b class="big">${money(f.amount)}</b>`], [t('fees_item'), feeName(f)], [t('fees_student'), name(f.studentId)], [t('fees_due'), longDate(f.due)]])}<div class="card info">${icon('info')}<span>${t('fees_notice')}</span></div>${button(t('fees_pay'), { act: 'pay', arg: f.id })}` };
};

/* ---------- Messages ---------- */
const contactLine = (id, about) => (about ? `${id.startsWith('parent') ? t('role_parent') : subjectName(subjectOf(id))} · ${name(about)}` : id === 'admin' ? t('role_admin') : id === 'driver' ? t('role_driver') : id.startsWith('teacher') ? subjectName(subjectOf(id)) : t('role_parent'));
const messagesScreen = (id) => {
  if (id === 'new') return newChat();
  if (id) return chatScreen(id);
  return {
    title: t('nav_messages'), action: { href: '#/messages/new', icon: 'edit', label: t('messages_new_any') },
    body: list(myChats().map(({ chat, last, unread }) => {
      const other = chat.people.find((p) => p !== me());
      return row({ href: `#/messages/${chat.id}`, lead: avatar(other, 48), title: h`${name(other)}${unread > 0 && h`<span class="count"><span class="sr">${t('new_item')}</span>${unread}</span>`}`, sub: h`${contactLine(other, chat.about)}<span class="preview">${last ? say(last.text) : t('messages_first')}</span>` });
    }), t('messages_empty')),
  };
};
const newChat = () => {
  const person = (id, about) => row({ act: 'chat', arg: `${id}|${about ?? ''}`, lead: avatar(id, 40), title: name(id), sub: contactLine(id, about) });
  const groups = {
    parent: () => [...childrenOf(me()).map((c) => [name(c.id), teachers.map((x) => person(x, c.id))]), [t('role_admin'), [person('admin')]]],
    teacher: () => [[t('role_admin'), [person('admin')]], [t('tile_parents'), students.map((s) => person(s.parentId, s.id))]],
    admin: () => [[t('role_driver'), [person('driver')]], [t('figure_teachers'), teachers.map((x) => person(x))], [t('tile_parents'), parents.map((x) => person(x))]],
    driver: () => [[t('role_admin'), [person('admin')]]],
  }[state.role]();
  return { title: t('messages_new_any'), back: 'messages', body: h`${groups.map(([title, rows]) => section(title, list(rows)))}` };
};
const chatScreen = (id) => {
  const chat = state.chats.find((c) => c.id === id && c.people.includes(me()));
  if (!chat) return missing();
  const other = chat.people.find((p) => p !== me());
  const messages = state.messages.filter((m) => m.chatId === id);
  return {
    title: name(other), back: 'messages', chat: true, small: true, subtitle: contactLine(other, chat.about),
    body: h`<ol class="bubbles">${messages.map((m) => h`<li class="${m.from === me() ? 'mine' : ''}"><p dir="auto">${say(m.text)}</p><small>${relativeDate(m.day)}, ${m.time}${m.from === me() && m.read && ` · ${t('read')}`}</small></li>`)}</ol>${!messages.length && h`<p class="note center">${t('messages_first')}</p>`}`,
    footer: h`<form class="composer" data-form="message" data-arg="${id}"><label class="sr" for="f-text">${t('messages_field')}</label><input id="f-text" name="text" autocomplete="off" maxlength="600" dir="auto" placeholder="${t('messages_field')}"><button type="submit" class="round primary" aria-label="${t('messages_send')}">${icon('send', { filled: true })}</button></form>`,
  };
};

/* ---------- Alerts ---------- */
const alertView = (a) => {
  const who = a.args.student && name(a.args.student);
  const subject = a.args.subject && subjectName(a.args.subject);
  const title = a.args.title && say(a.args.title);
  return {
    absence: ['warning', t('home_absence_alert'), who], late: ['schedule', t('al_late'), who],
    grade: ['bar_chart', t('al_grade'), `${who} · ${subject}`], homework: ['menu_book', t('al_homework'), `${subject} · ${title}`],
    submitted: ['menu_book', t('al_submitted'), `${who} · ${title}`], message: ['chat', t('al_message'), a.args.from && name(a.args.from)],
    fee: ['payments', t('al_fee'), who], paid: ['payments', t('al_paid'), `${who} · ${a.args.amount ? money(a.args.amount) : ''}`],
    lateFees: ['payments', t('fees_overdue_list'), plural('family_count', a.args.count ?? 0)], news: ['campaign', t('al_news'), title],
    meeting: ['groups', t('al_meeting'), title], reply: ['groups', t(a.args.yes ? 'al_reply_yes' : 'al_reply_no'), `${a.args.person && name(a.args.person)} · ${title}`],
    question: ['contact_support', t('al_question'), who], answer: ['contact_support', t('al_answer'), subject],
    busStarted: ['directions_bus', t('al_bus_started'), t('bus_name')], aboard: ['directions_bus', t('al_aboard'), who], busAbsent: ['directions_bus', t('al_bus_absent'), who],
    busArrived: ['directions_bus', t('al_bus_arrived'), t('bus_name')], busReady: ['directions_bus', t('al_bus_ready'), t('bus_name')],
  }[a.type];
};
const URGENT = new Set(['absence', 'late', 'fee', 'lateFees', 'busAbsent']);
const alertsScreen = () => {
  const mine = [...myAlerts()].sort((a, b) => b.day.localeCompare(a.day));
  const unread = mine.some((a) => !a.read);
  const days = [...new Set(mine.map((a) => a.day))];
  return {
    title: t('nav_alerts'), action: unread && { act: 'readAll', icon: 'check', label: t('alerts_read_all') },
    body: mine.length ? days.map((d) => section(relativeDate(d), list(mine.filter((a) => a.day === d).map((a) => {
      const [ic, title, sub] = alertView(a);
      return row({ act: 'alert', arg: a.id, tone: a.read ? 'read' : 'unread', lead: h`<span class="bubble ${URGENT.has(a.type) ? 'urgent' : ''}">${icon(ic, { filled: true })}</span>`, title: h`${title}${!a.read && h`<i class="dot inline"></i><span class="sr">${t('new_item')}</span>`}`, sub: h`${sub} · <span dir="ltr">${a.time}</span>` });
    })))) : empty('notifications', t('alerts_empty')),
  };
};

/* ---------- Announcements ---------- */
const announcementsScreen = (sub) => {
  if (sub === 'new' && is('admin')) {
    return { title: t('announcements_new'), back: 'announcements', body: h`<form data-form="announcement" novalidate>${field({ name: 'title', label: t('announcements_field_title') })}${field({ name: 'body', label: t('announcements_field_body'), area: true })}<p class="note">${t('announcements_publish_hint')}</p>${button(t('announcements_publish'), { submit: true })}</form>` };
  }
  return {
    title: t('nav_announcements'), back: 'home', action: is('admin') && { href: '#/announcements/new', icon: 'add', label: t('announcements_new') },
    body: state.news.map((n) => h`<article class="card news"><small>${relativeDate(n.date)}</small><h2 dir="auto">${say(n.title)}</h2><p dir="auto">${say(n.body)}</p></article>`),
  };
};

/* ---------- Meetings ---------- */
const audienceName = (a) => t({ all: 'audience_all', parents: 'tile_parents', teachers: 'figure_teachers' }[a]);
const meetingsScreen = (sub) => {
  if (sub === 'new' && is('teacher', 'admin')) {
    return {
      title: t('meetings_new'), back: 'meetings',
      body: h`<form data-form="meeting" novalidate>${field({ name: 'title', label: t('announcements_field_title'), hint: t('meetings_title_hint') })}${field({ name: 'date', label: t('field_date'), type: 'date', value: nextSchoolDay(addDays(today(), 3)), extra: h`min="${today()}"` })}${field({ name: 'time', label: t('field_time'), type: 'time', value: '17:00' })}${field({ name: 'room', label: t('timetable_room'), options: ['room_hall', 'room_staff', 'demo_room_1', 'demo_room_2', 'demo_room_3'].map((r) => [r, t(r)]) })}${field({ name: 'audience', label: t('meetings_audience'), options: (is('admin') ? ['parents', 'teachers', 'all'] : ['parents']).map((a) => [a, audienceName(a)]) })}${button(t('meetings_plan'), { submit: true })}</form>`,
    };
  }
  const mine = myMeetings();
  return {
    title: t('tile_meetings'), back: 'home', action: is('teacher', 'admin') && { href: '#/meetings/new', icon: 'add', label: t('meetings_new') },
    body: mine.length ? mine.map((m) => {
      const yes = Object.values(m.replies).filter((r) => r === 'yes').length + m.others;
      const reply = m.replies[me()];
      return h`<article class="card meeting"><h2 dir="auto">${say(m.title)}</h2>${[['event', `${relativeDate(m.date)}, ${m.time}`], ['meeting_room', say(m.room)], ['person', name(m.by)], ['group', `${audienceName(m.audience)} · ${plural('confirmed_count', yes)}`]].map(([ic, text]) => h`<p>${icon(ic, { size: 20 })}<span>${text}</span></p>`)}
      ${invited(m, me()) && h`<div class="pair" role="group" aria-label="${t('meetings_reply')}">${[['yes', 'meetings_yes'], ['no', 'meetings_no']].map(([v, k]) => h`<button type="button" class="button choice" id="r-${m.id}-${v}" data-act="reply" data-arg="${m.id}|${v}" aria-pressed="${String(reply === v)}">${reply === v && icon('check', { size: 20 })}${t(k)}</button>`)}</div>`}</article>`;
    }) : empty('groups', t('meetings_empty')),
  };
};

/* ---------- Questions ---------- */
const questionCard = (q) => h`<article class="card question"><div class="asker">${avatar(q.from, 36)}<span class="grow"><b>${name(q.from)}</b><small>${is('teacher') ? className(q.classId) : subjectName(q.subjectId)} · ${relativeDate(q.on)}</small></span></div><p dir="auto">${say(q.text)}</p>
  ${q.answer ? h`<div class="answer"><b>${name(`teacher_${q.subjectId}`)}</b><p dir="auto">${say(q.answer)}</p></div>` : is('teacher') ? h`<form data-form="answer" data-arg="${q.id}" novalidate>${field({ name: `answer-${q.id}`, label: t('questions_answer'), area: true })}${button(t('questions_send_answer'), { submit: true, kind: 'tinted' })}</form>` : status('wait', t('questions_waiting'))}</article>`;
const questionsScreen = (sub) => {
  if (sub === 'new' && is('student')) {
    return { title: t('questions_new'), back: 'questions', body: h`<form data-form="question" novalidate>${field({ name: 'subject', label: t('field_subject'), options: subjects.map((s) => [s.id, `${subjectName(s.id)} · ${name(`teacher_${s.id}`)}`]) })}${field({ name: 'text', label: t('questions_yours'), area: true })}<p class="note">${t('questions_hint')}</p>${button(t('questions_send'), { submit: true })}</form>` };
  }
  const mine = [...myQuestions()].sort((a, b) => b.on.localeCompare(a.on));
  return { title: t('tile_questions'), back: is('teacher') && 'home', action: is('student') && { href: '#/questions/new', icon: 'add', label: t('questions_new') }, body: mine.length ? mine.map(questionCard) : empty('contact_support', t('questions_empty')) };
};

/* ---------- Classes (teacher and admin) ---------- */
const classesScreen = (classId, part, item) => {
  if (isMock() && !classId) return mockClasses();
  if (isMock() && classes.includes(classId) && !part) return mockClass(classId);
  if (!classId) {
    return { title: t('figure_classes'), back: 'home', body: list(classes.map((c) => row({ href: `#/classes/${c}`, lead: h`<span class="bubble">${icon('co_present', { filled: true })}</span>`, title: className(c), sub: h`${plural('student_count', inClass(c).length)}<br>${state.rollCalls[`${c}|${today()}`] ? status('good', t('home_attendance_done')) : status('wait', t('home_attendance_todo'))}` }))) };
  }
  if (!classes.includes(classId)) return missing();
  const back = `classes/${classId}`;
  if (part === 'pupils') return { title: t('figure_students'), back, body: list(inClass(classId).map((s) => row({ href: `#/pupils/${s.id}`, lead: avatar(s.id, 40), title: name(s.id), sub: is('admin') && name(s.parentId) }))) };
  if (is('admin')) {
    if (part === 'attendance') return adminAttendance(classId);
    return { title: className(classId), back: 'classes', body: h`<p class="lead-line">${plural('student_count', inClass(classId).length)}</p>${grid([['attendance', 'nav_attendance'], ['pupils', 'figure_students']].map(([r, k]) => ({ route: `${back}/${r}`, icon: ICONS[r], label: t(k) })))}${section(t('timetable_today'), list(lessonsOn(today(), (l) => l.classId === classId).map((l) => row({ lead: h`<span class="times" dir="ltr">${l.start}<small>${l.end}</small></span>`, title: subjectName(l.subjectId), sub: `${name(l.teacherId)} · ${t(l.room)}` })), t('timetable_none')))}` };
  }
  if (part === 'attendance') return rollCall(classId);
  if (part === 'homework' && item === 'new') {
    return { title: t('homework_create'), back: `${back}/homework`, body: h`<p class="lead-line">${className(classId)}</p><form data-form="homework" data-arg="${classId}" novalidate>${field({ name: 'title', label: t('homework_field_title'), hint: t('homework_field_title_hint') })}${field({ name: 'body', label: t('homework_instructions'), area: true, optional: true })}${field({ name: 'due', label: t('homework_due'), type: 'date', value: nextSchoolDay(addDays(today(), 2)), extra: h`min="${today()}"` })}${button(t('homework_confirm'), { submit: true })}</form>` };
  }
  if (part === 'homework') {
    const mine = state.homework.filter((w) => w.classId === classId && w.teacherId === me()).sort(byDate);
    const total = inClass(classId).length;
    return { title: t('tile_homework'), back, action: { href: `#/${back}/homework/new`, icon: 'add', label: t('homework_create') }, body: mine.length ? list(mine.map((w) => row({ href: `#/homework/${w.id}`, title: say(w.title), sub: h`${t('home_due', relativeDate(w.due))}<br>${t('home_submitted_count', state.submissions.filter((s) => s.homeworkId === w.id).length, total)}` }))) : empty('menu_book', t('homework_empty_title'), t('homework_empty_teacher')) };
  }
  if (part === 'grades' && item) return gradeEntry(classId, item);
  if (part === 'grades') {
    const mine = state.assessments.filter((a) => a.classId === classId && a.subjectId === 'maths').sort((a, b) => a.date.localeCompare(b.date));
    const points = mine.map((a) => ({ date: a.date, value: assessmentAverage(a.id) })).filter((p) => p.value !== null);
    return { title: t('tile_grades'), back, action: { href: `#/${back}/grades/new`, icon: 'add', label: t('grades_new') }, body: h`${chart(points, t('class_progress'))}${section(t('grades_assessments'), list([...mine].reverse().map((a) => row({ href: `#/${back}/grades/${a.id}`, title: say(a.title), sub: h`${relativeDate(a.date)}<br>${t('grades_entered_count', Object.keys(state.grades[a.id] ?? {}).length, inClass(classId).length)}`, value: outOf20(assessmentAverage(a.id)) }))))}` };
  }
  if (part === 'questions') { const mine = myQuestions(classId); return { title: t('tile_questions'), back, body: mine.length ? mine.map(questionCard) : empty('contact_support', t('questions_empty')) }; }
  return {
    title: className(classId), back: 'classes',
    body: h`<p class="lead-line">${plural('student_count', inClass(classId).length)}</p>${grid(['attendance', 'homework', 'questions', 'grades'].map((r) => ({ route: `${back}/${r}`, icon: ICONS[r], label: t(r === 'attendance' ? 'nav_attendance' : `tile_${r}`), dot: r === 'questions' && myQuestions(classId).some((q) => !q.answer) })))}
    ${section(t('figure_students'), list(inClass(classId).map((s) => row({ href: `#/pupils/${s.id}`, lead: avatar(s.id, 40), title: name(s.id) }))))}`,
  };
};
const gradeEntry = (classId, id) => {
  const a = state.assessments.find((x) => x.id === id);
  if (!a && id !== 'new') return missing();
  return {
    title: a ? t('grades_edit') : t('grades_new'), back: `classes/${classId}/grades`,
    body: h`<form data-form="grades" data-arg="${classId}|${id}" novalidate>${field({ name: 'title', label: t('grades_field_title'), hint: t('grades_field_title_hint'), value: a ? say(a.title) : '' })}<p class="note">${className(classId)} · ${t('grades_entry_hint')}</p>
    <ul class="list">${inClass(classId).map((s) => { const v = a && state.grades[a.id]?.[s.id]; return h`<li><div class="row grade-row"><span class="lead">${avatar(s.id, 40)}</span><label class="grow row-title" for="f-g-${s.id}">${name(s.id)}<span class="error" id="e-g-${s.id}" hidden></span></label><input id="f-g-${s.id}" name="g-${s.id}" inputmode="decimal" maxlength="5" dir="ltr" autocomplete="off" aria-describedby="e-g-${s.id}" value="${v === undefined ? '' : decimal(v)}"></div></li>`; })}</ul>
    <p class="error" id="e-all" hidden></p>${button(t('grades_save'), { submit: true })}</form>`,
  };
};
const pupilScreen = (id) => {
  const s = student(id);
  if (!s) return missing();
  return {
    title: name(id), back: is('admin') ? `classes/${s.classId}/pupils` : `classes/${s.classId}`,
    body: h`<div class="identity compact">${avatar(id, 72)}<p>${className(s.classId)}</p></div>${section(t('role_parent'), list([row({ act: 'chat', arg: is('admin') ? `${s.parentId}|` : `${s.parentId}|${id}`, lead: avatar(s.parentId, 40), title: name(s.parentId), sub: t('send_message') })]))}
    ${is('teacher') ? section(subjectName('maths'), list(scoresOf(id, 'maths').reverse().map((x) => row({ title: say(x.assessment.title), sub: relativeDate(x.date), value: outOf20(x.value) })), t('grades_empty_title'))) : h`<div class="card hero"><span>${t('home_average')}</span><b>${outOf20(overallAverage(id))}</b></div>`}
    ${section(t('nav_attendance'), list(recordsOf(id).map(recordRow), t('attendance_history_empty')))}`,
  };
};

/* ---------- Parents (teacher and admin) ---------- */
const parentsScreen = (id) => {
  if (!id) return { title: t('tile_parents'), back: 'home', body: list(parents.map((p) => { const late = is('admin') && childrenOf(p).some((c) => feesOf(c.id).some((f) => feeStatus(f) === 'overdue')); return row({ href: `#/parents/${p}`, lead: avatar(p, 44), title: name(p), sub: h`${childrenOf(p).map((c) => name(c.id)).join(', ')}${late && h`<br>${status('bad', t('fee_late_short'))}`}` }); })) };
  if (!parents.includes(id)) return missing();
  return {
    title: name(id), back: 'parents',
    body: h`<div class="identity compact">${avatar(id, 72)}<p>${t('role_parent')}</p></div>
    ${is('admin') && isMock() ? mockParent(id) : is('admin') ? button(t('send_message'), { act: 'chat', arg: `${id}|`, ic: 'chat' }) : childrenOf(id).map((c) => button(t('message_about', firstName(c.id)), { act: 'chat', arg: `${id}|${c.id}`, ic: 'chat', kind: 'tinted' }))}
    ${childrenOf(id).map((c) => h`${section(name(c.id), list([row({ href: `#/pupils/${c.id}`, lead: avatar(c.id, 40), title: className(c.classId), sub: t('see_pupil') })]))}${is('admin') && h`<div class="parent-fees">${feesFor(c.id, false)}</div>`}`)}`,
  };
};

/* ---------- Profile, feedback, library ---------- */
const profileScreen = () => ({
  title: t('profile_title'), back: 'home',
  body: h`<div class="identity compact">${avatar(me(), 84)}<h2>${name(me())}</h2><p>${roleName(state.role)} · ${t('demo_school')}</p></div>
  ${section(t('settings_change_role'), roleRows(state.role), { note: t('settings_change_role_desc') })}
  ${section(null, list([row({ href: '#/feedback', lead: icon('star', { filled: true, cls: 'tint' }), title: t('feedback_title'), sub: t('feedback_row') })]))}
  ${isMock() && section(t('other_pages'), list(mockExtras().map((r) => row({ href: `#/${r}`, lead: icon(r === 'library' ? 'local_library' : ICONS[r]), title: t(r === 'messages' ? 'nav_messages' : r === 'library' ? 'library_title' : `tile_${r}`) }))))}
  <form data-live="preferences">${section(t('settings_language'), segmented('language', [['fr', t('language_french')], ['ar', t('language_arabic')]], isArabic() ? 'ar' : 'fr'))}
  ${section(t('settings_theme'), segmented('theme', [['system', t('theme_system')], ['light', t('theme_light')], ['dark', t('theme_dark')]], preferences.theme))}
  ${layoutChoice()}</form>
  ${section(t('settings_demo'), list([row({ act: 'outage', arg: 'on', lead: icon('wifi_off'), title: t('settings_outage'), sub: t('settings_outage_desc') }), row({ act: 'sheet', arg: 'reset', lead: icon('restart_alt'), title: t('settings_reset'), sub: t('settings_reset_desc') }), row({ act: 'logout', arg: 'now', lead: icon('logout'), title: t('logout') })]), { note: t('web_about') })}`,
});
const resetSheet = () => ({ title: t('settings_reset'), body: h`<p>${t('settings_reset_desc')}</p>${button(t('settings_reset_confirm'), { act: 'reset', kind: 'destructive' })}${button(t('cancel'), { act: 'closeSheet', kind: 'tinted' })}` });
const feedbackScreen = () => ({
  title: t('feedback_title'), back: state.role ? 'profile' : 'login',
  body: h`<p class="lead-line">${t('feedback_intro')}</p><form data-form="feedback" novalidate>
  <fieldset class="stars"><legend>${t('feedback_rating')}</legend><div>${[5, 4, 3, 2, 1].map((n) => h`<input type="radio" name="rating" id="s${n}" value="${n}"><label for="s${n}"><span class="sr">${n} / 5</span>${icon('star', { filled: true, size: 36 })}</label>`)}</div><p class="error" id="e-rating" hidden></p></fieldset>
  ${field({ name: 'like', label: t('feedback_like'), area: true, optional: true })}${field({ name: 'improve', label: t('feedback_improve'), area: true, optional: true })}
  ${button(t('feedback_whatsapp'), { submit: true, ic: 'share' })}<button class="button tinted" type="submit" name="how" value="copy">${icon('content_copy')}${t('feedback_copy')}</button></form><p class="note">${t('feedback_privacy')}</p>`,
});
const libraryScreen = () => ({ title: t('library_title'), back: 'home', body: empty('local_library', t('coming_soon'), t('library_body')) });
export const outageScreen = (title) => ({ title, back: 'home', body: empty('wifi_off', t('error_title'), t('error_body'), button(t('retry'), { act: 'outage', arg: 'off' })) });

/* ---------- Routes: [who may open it, screen] ---------- */
const everyone = roles;
export const routes = {
  home: [everyone, homeScreen], office: [['parent', 'teacher'], () => officeScreen()], alerts: [everyone, alertsScreen], profile: [everyone, profileScreen],
  messages: [['parent', 'teacher', 'admin', 'driver'], messagesScreen], grades: [['parent', 'student'], gradesScreen], attendance: [['parent', 'student'], attendanceScreen],
  homework: [['parent', 'student', 'teacher'], (id) => (id ? homeworkDetail(id) : is('teacher') ? classesScreen() : homeworkList())],
  timetable: [['parent', 'student', 'teacher'], timetableScreen], calendar: [['parent', 'student', 'teacher', 'admin'], calendarScreen],
  transport: [['parent', 'admin'], transportScreen], fees: [['parent', 'admin'], feesScreen], announcements: [['parent', 'student', 'teacher', 'admin'], announcementsScreen],
  meetings: [['parent', 'teacher', 'admin'], meetingsScreen], questions: [['student', 'teacher'], questionsScreen], classes: [['teacher', 'admin'], classesScreen],
  pupils: [['teacher', 'admin'], pupilScreen], parents: [['teacher', 'admin'], parentsScreen], library: [['parent', 'student'], libraryScreen],
};
export const publicRoutes = { login: loginScreen, signup: signupScreen, profiles: profilesScreen, feedback: feedbackScreen };
export const sheets = { day: daySheet, lesson: lessonSheet, addRider: addRiderSheet, reset: resetSheet, riders: ridersSheet, endEarly: endEarlySheet };
export { busHeadline, logoMark, wordmark };
