/* The whole demo lives in this object. It is kept in the browser tab only: closing the tab erases it. */
import { seed, personas, student, students, subjects, childrenOf } from './data.js';
import { today, clock } from './lib.js';

const KEY = 'ocs-demo-1';
const read = (area, key) => { try { return JSON.parse(area.getItem(key)); } catch { return null; } };
const write = (area, key, value) => { try { area.setItem(key, JSON.stringify(value)); } catch { /* storage is off: the demo still works until reload */ } };

const saved = read(sessionStorage, KEY);
export const state = saved && saved.day === today() ? saved : seed();
export const save = () => write(sessionStorage, KEY, state);
export const reset = () => {
  const { role } = state;
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, seed(), { role });
  save();
};

export const preferences = { language: null, theme: 'system', layout: 'current', ...read(localStorage, 'ocs-preferences') };
export const isMock = () => preferences.layout === 'mock';
export const savePreferences = () => write(localStorage, 'ocs-preferences', preferences);

export const me = () => personas[state.role];
export const learner = () => (state.role === 'parent' ? state.childId : 'yasmine');
export const newId = (prefix) => { const id = `${prefix}n${state.nextId}`; state.nextId += 1; return id; };

/* ---------- Alerts ---------- */
export const notify = (to, type, args, link) => state.alerts.unshift({ id: newId('al'), to, type, args, link, day: today(), time: clock(), read: false });
export const myAlerts = () => state.alerts.filter((a) => a.to === me());
/** Only two families have a demo profile: the Berrahma parent and Yasmine. */
export const notifyLearners = (ids, type, args, link) => {
  if (ids.includes('yasmine')) notify('yasmine', type, { ...args, student: 'yasmine' }, link);
  childrenOf('parent_samira').filter((c) => ids.includes(c.id)).forEach((c) => notify('parent_samira', type, { ...args, student: c.id }, link));
};

/* ---------- Homework ---------- */
export const submissionOf = (homeworkId, studentId) => state.submissions.find((s) => s.homeworkId === homeworkId && s.studentId === studentId);
export const homeworkStatus = (hw, studentId) => (submissionOf(hw.id, studentId) ? 'submitted' : hw.due < today() ? 'late' : 'todo');

/* ---------- Grades: averages are always calculated, never stored ---------- */
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
export const scoresOf = (studentId, subjectId, until = '9999') => state.assessments
  .filter((a) => a.subjectId === subjectId && a.date <= until && state.grades[a.id]?.[studentId] !== undefined)
  .sort((a, b) => a.date.localeCompare(b.date))
  .map((a) => ({ assessment: a, date: a.date, value: state.grades[a.id][studentId] }));
export const subjectAverage = (studentId, subjectId, until) => mean(scoresOf(studentId, subjectId, until).map((s) => s.value));
export const overallAverage = (studentId, until) => {
  const known = subjects.map((s) => ({ weight: s.coefficient, value: subjectAverage(studentId, s.id, until) })).filter((s) => s.value !== null);
  const total = known.reduce((n, s) => n + s.weight, 0);
  return total ? known.reduce((n, s) => n + s.value * s.weight, 0) / total : null;
};
export const progressOf = (studentId) => {
  const dates = new Set(state.assessments.filter((a) => state.grades[a.id]?.[studentId] !== undefined).map((a) => a.date));
  return [...dates].sort().map((date) => ({ date, value: overallAverage(studentId, date) }));
};
export const assessmentAverage = (id) => mean(Object.values(state.grades[id] ?? {}));

/* ---------- Attendance ---------- */
export const recordsOf = (studentId) => state.attendance.filter((r) => r.studentId === studentId).sort((a, b) => b.date.localeCompare(a.date));
export const absentToday = () => state.attendance.filter((r) => r.date === today() && r.status === 'absent');
export const unseenAbsences = (parentId) => state.attendance.filter((r) => !r.seen && r.status === 'absent' && student(r.studentId).parentId === parentId);

/* ---------- Fees ---------- */
export const paymentOf = (feeId) => state.payments.find((p) => p.feeId === feeId);
export const feeStatus = (fee) => (paymentOf(fee.id) ? 'paid' : fee.due < today() ? 'overdue' : 'due');
export const feesOf = (studentId) => state.fees.filter((f) => f.studentId === studentId);
export const feeTotals = () => {
  const due = state.fees.filter((f) => f.due <= today());
  const sum = (list) => list.reduce((n, f) => n + f.amount, 0);
  return { due: sum(due), collected: sum(due.filter((f) => paymentOf(f.id))), overdue: sum(due.filter((f) => feeStatus(f) === 'overdue')) };
};

/* ---------- Messages ---------- */
export const myChats = () => state.chats.filter((c) => c.people.includes(me()))
  .map((chat) => { const list = state.messages.filter((m) => m.chatId === chat.id); return { chat, last: list.at(-1), unread: list.filter((m) => m.from !== me() && !m.read).length }; })
  .sort((a, b) => `${b.last?.day}${b.last?.time}`.localeCompare(`${a.last?.day}${a.last?.time}`));
export const unreadMessages = (from) => myChats().filter(({ chat }) => !from || chat.people.includes(from)).reduce((n, c) => n + c.unread, 0);
export const chatWith = (person, about) => {
  let chat = state.chats.find((c) => c.people.includes(me()) && c.people.includes(person) && (c.about ?? '') === (about ?? ''));
  if (!chat) { chat = { id: newId('c'), people: [me(), person], about: about || undefined }; state.chats.push(chat); }
  return chat;
};

/* ---------- Meetings ---------- */
const groupOf = (id) => (id.startsWith('parent') ? 'parents' : id.startsWith('teacher') ? 'teachers' : null);
export const invited = (meeting, id) => meeting.by !== id && (meeting.audience === 'all' ? groupOf(id) !== null : meeting.audience === groupOf(id));
export const myMeetings = () => state.meetings.filter((m) => m.by === me() || state.role === 'admin' || invited(m, me())).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

export const myQuestions = (classId) => state.questions.filter((q) => {
  if (state.role === 'teacher') return q.subjectId === 'maths' && (!classId || q.classId === classId);
  return q.classId === '3ac' && (q.from === 'yasmine' || q.answer);
});
export { students };
