/* Fictional starting data, the same as in the Android app. Every date is counted from today. */
import { addDays, isDayOff, nextSchoolDay, previousSchoolDay, today, weekday, clock } from './lib.js';

const key = (name) => ({ key: name });

export const classes = ['1ac', '2ac', '3ac'];
export const subjects = [
  { id: 'maths', coefficient: 5 }, { id: 'french', coefficient: 4 }, { id: 'arabic', coefficient: 4 },
  { id: 'science', coefficient: 3 }, { id: 'english', coefficient: 2 },
];
const roster = {
  '3ac': ['yasmine'], '1ac': ['adam', 'lina', 'ilyas', 'sara', 'omar', 'hiba', 'anas'],
  '2ac': ['rania', 'youssef', 'kenza', 'amine', 'douaa', 'reda'],
  '3ac+': ['hamza', 'salma', 'ayoub', 'nour', 'zakaria', 'imane'],
};
export const students = Object.entries(roster).flatMap(([c, ids]) => ids.map((id) => ({
  id, classId: c.slice(0, 3), parentId: id === 'yasmine' || id === 'adam' ? 'parent_samira' : `parent_of_${id}`,
})));
export const student = (id) => students.find((s) => s.id === id);
export const inClass = (classId) => students.filter((s) => s.classId === classId);
export const parents = [...new Set(students.map((s) => s.parentId))];
export const childrenOf = (parentId) => students.filter((s) => s.parentId === parentId);
export const teachers = subjects.map((s) => `teacher_${s.id}`);
export const subjectOf = (teacherId) => teacherId.replace('teacher_', '');

/** The person behind each demo profile. */
export const personas = { parent: 'parent_samira', student: 'yasmine', teacher: 'teacher_maths', admin: 'admin', driver: 'driver' };
export const nameKey = (id) => (student(id) ? `demo_student_${id}` : `demo_${id}`);

/* ---------- Timetable: in one slot the three classes always have three different subjects ---------- */
export const slots = [['08:30', '09:30'], ['09:30', '10:30'], ['10:45', '11:45'], ['14:30', '15:30'], ['15:30', '16:30']];
export const lessons = [5, 5, 3, 5, 5].flatMap((count, dayIndex) => slots.slice(0, count).flatMap(([start, end], slot) =>
  classes.map((classId, classIndex) => {
    const subjectId = subjects[(slot + dayIndex * 2 + classIndex * 2) % subjects.length].id;
    return {
      id: `${classId}_${dayIndex + 1}_${slot}`, classId, subjectId, teacherId: `teacher_${subjectId}`,
      day: dayIndex + 1, slot, start, end, room: subjectId === 'science' ? 'demo_room_lab' : `demo_room_${classIndex + 1}`,
    };
  })));
export const lessonsOn = (day, filter) => (isDayOff(day) ? [] : lessons.filter((l) => l.day === weekday(day) && filter(l)));

/* ---------- Bus ---------- */
export const busRoute = ['lina', 'adam', 'yasmine', 'omar', 'kenza', 'salma'];
/** Every pupil who may take the bus, with the map crossing nearest home. */
export const busStops = {
  lina: [1, 1], adam: [3, 2], yasmine: [3, 2], omar: [1, 3], kenza: [2, 5], salma: [4, 6], hamza: [5, 3], nour: [0, 5], rania: [4, 1],
};

const FEES = { '1ac': 1800, '2ac': 1900, '3ac': 2100 };
const monthPlus = (month, n) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export function seed() {
  const now = today();
  const ago = (n) => previousSchoolDay(addDays(now, -n));

  const hw = (id, classId, subjectId, due) => ({
    id, classId, subjectId, teacherId: `teacher_${subjectId}`, title: key(`demo_${id}_title`), body: key(`demo_${id}_body`), due: nextSchoolDay(addDays(now, due)),
  });
  const homework = [
    hw('hw_maths3', '3ac', 'maths', 2), hw('hw_french3', '3ac', 'french', 5), hw('hw_english3', '3ac', 'english', 1),
    hw('hw_maths1', '1ac', 'maths', 3), hw('hw_arabic1', '1ac', 'arabic', 1), hw('hw_science1', '1ac', 'science', 6), hw('hw_maths2', '2ac', 'maths', 4),
  ];
  const done = {
    hw_maths3: ['hamza', 'salma'], hw_french3: ['nour'], hw_english3: ['yasmine', 'hamza', 'salma', 'ayoub', 'imane'],
    hw_maths1: ['lina', 'sara', 'hiba'], hw_arabic1: ['adam', 'lina', 'omar', 'anas'], hw_maths2: ['rania'],
  };
  const submissions = Object.entries(done).flatMap(([homeworkId, ids]) => ids.map((studentId) => ({ homeworkId, studentId, on: addDays(now, -1) })));

  const rounds = [70, 40, 12];
  const assessments = classes.flatMap((classId) => subjects.flatMap((s) => rounds.map((days, round) => ({
    id: `${classId}_${s.id}_${round}`, classId, subjectId: s.id, title: key(`demo_assessment_${round + 1}`), date: ago(days),
  }))));
  const grades = {};
  students.forEach((s, i) => {
    const level = { yasmine: 14.5, adam: 12 }[s.id] ?? 10 + ((i * 5) % 8);
    subjects.forEach((subject, j) => rounds.forEach((_, round) => {
      const score = level + (((i * 7 + j * 5 + round * 3) % 9) - 4) * 0.5 + round * 0.5;
      (grades[`${s.classId}_${subject.id}_${round}`] ??= {})[s.id] = Math.min(20, Math.max(0, score));
    }));
  });

  const past = (studentId, days, status) => ({ studentId, date: ago(days), status, seen: true });
  const attendance = [past('adam', 16, 'absent'), past('adam', 9, 'late'), past('omar', 7, 'absent'), past('reda', 5, 'absent'), past('ayoub', 5, 'late')];

  const chats = [
    { id: 'c1', people: ['parent_samira', 'teacher_maths'], about: 'yasmine' },
    { id: 'c2', people: ['parent_samira', 'teacher_french'], about: 'adam' },
    { id: 'c3', people: ['parent_of_hamza', 'teacher_maths'], about: 'hamza' },
    { id: 'c4', people: ['admin', 'teacher_maths'] },
    { id: 'c5', people: ['admin', 'driver'] },
  ];
  const msg = (id, chatId, from, text, days, time, read = true) => ({ id, chatId, from, text: key(text), day: addDays(now, -days), time, read });
  const messages = [
    msg('m1', 'c1', 'teacher_maths', 'demo_msg_yasmine_1', 2, '16:10'), msg('m2', 'c1', 'parent_samira', 'demo_msg_yasmine_2', 2, '18:42'),
    msg('m3', 'c1', 'teacher_maths', 'demo_msg_yasmine_3', 1, '17:05', false),
    msg('m4', 'c2', 'teacher_french', 'demo_msg_adam_1', 4, '12:30'), msg('m5', 'c2', 'parent_samira', 'demo_msg_adam_2', 4, '13:15'),
    msg('m6', 'c3', 'parent_of_hamza', 'demo_msg_hamza_1', 1, '19:20', false),
    msg('m7', 'c4', 'admin', 'msg_admin_teacher', 3, '10:15'), msg('m8', 'c5', 'admin', 'msg_admin_driver', 1, '15:40', false),
  ];

  const news = [['meeting', 1], ['reading', 6], ['sport', 14]].map(([n, days]) => ({
    id: `news_${n}`, title: key(`demo_news_${n}_title`), body: key(`demo_news_${n}_body`), date: addDays(now, -days),
  }));

  const month = now.slice(0, 7);
  const lastDue = Number(now.slice(8)) > 5 ? month : monthPlus(month, -1);
  const lateFamilies = ['adam', 'omar', 'reda', 'zakaria'];
  const fees = [];
  const payments = [];
  students.forEach((s) => {
    const mine = [{ id: `${s.id}_registration`, studentId: s.id, kind: 'registration', amount: 2500, due: addDays(now, -120) }];
    for (let n = -2; n <= 2; n += 1) {
      const m = monthPlus(lastDue, n);
      mine.push({ id: `${s.id}_${m}`, studentId: s.id, kind: m, amount: FEES[s.classId], due: `${m}-05` });
    }
    fees.push(...mine);
    mine.filter((f) => f.due < now && !(lateFamilies.includes(s.id) && f.kind === lastDue)).forEach((f) => payments.push({
      feeId: f.id, amount: f.amount, date: addDays(f.due, -2), reference: `SIM-${String(payments.length + 1).padStart(4, '0')}`,
    }));
  });

  const saturday = addDays(now, ((6 - weekday(now) + 7) % 7) || 7);
  const meetings = [
    { id: 'mt1', title: key('demo_news_meeting_title'), date: saturday, time: '09:00', room: key('room_hall'), by: 'admin', audience: 'all', replies: {}, others: 11 },
    { id: 'mt2', title: key('meeting_council'), date: nextSchoolDay(addDays(now, 6)), time: '17:00', room: key('room_staff'), by: 'admin', audience: 'teachers', replies: { teacher_french: 'yes', teacher_arabic: 'yes' }, others: 0 },
  ];

  const events = [
    { id: 'e1', type: 'exam', classId: '3ac', subjectId: 'maths', title: key('event_exam_maths'), date: nextSchoolDay(addDays(now, 7)) },
    { id: 'e2', type: 'exam', classId: '1ac', subjectId: 'french', title: key('event_exam_french'), date: nextSchoolDay(addDays(now, 8)) },
    { id: 'e3', type: 'event', title: key('event_trip'), date: nextSchoolDay(addDays(now, 14)) },
    { id: 'e4', type: 'event', title: key('event_open_day'), date: nextSchoolDay(addDays(now, 21)) },
  ];

  const questions = [
    { id: 'q1', classId: '3ac', subjectId: 'maths', from: 'yasmine', text: key('q_pythagoras'), on: addDays(now, -1), answer: null },
    { id: 'q2', classId: '3ac', subjectId: 'maths', from: 'hamza', text: key('q_calculator'), on: addDays(now, -3), answer: key('q_calculator_answer') },
    { id: 'q3', classId: '3ac', subjectId: 'english', from: 'yasmine', text: key('q_words'), on: addDays(now, -4), answer: key('q_words_answer') },
    { id: 'q4', classId: '1ac', subjectId: 'maths', from: 'sara', text: key('q_fractions'), on: addDays(now, -2), answer: null },
  ];

  const alert = (id, to, type, args, link, days, read = false) => ({ id, to, type, args, link, day: addDays(now, -days), time: '17:05', read });
  const alerts = [
    alert('a1', 'parent_samira', 'fee', { student: 'adam' }, 'fees', 0),
    alert('a2', 'parent_samira', 'grade', { student: 'yasmine', subject: 'maths' }, 'grades/maths', 1, true),
    alert('a3', 'parent_samira', 'meeting', { title: key('demo_news_meeting_title') }, 'meetings', 1, true),
    alert('a4', 'yasmine', 'homework', { subject: 'maths', title: key('demo_hw_maths3_title') }, 'homework/hw_maths3', 0),
    alert('a5', 'yasmine', 'grade', { student: 'yasmine', subject: 'maths' }, 'grades/maths', 1, true),
    alert('a6', 'teacher_maths', 'question', { student: 'yasmine' }, 'questions', 1),
    alert('a7', 'teacher_maths', 'meeting', { title: key('meeting_council') }, 'meetings', 2, true),
    alert('a8', 'admin', 'lateFees', { count: 4 }, 'fees', 0),
    alert('a9', 'driver', 'busReady', {}, 'home', 0),
  ];

  return {
    day: now, startedAt: clock(), role: null, childId: 'yasmine', homework, submissions, assessments, grades, attendance, chats, messages,
    news, fees, payments, meetings, events, questions, alerts, rollCalls: {},
    bus: { status: 'idle', queue: [...busRoute], riders: {}, node: [2, 4], from: null, to: null, startedAt: null, endedAt: null }, nextId: 1,
  };
}
