/* A drawn, fictional town and a simulated bus. Nothing here uses a real map or a real position. */
import { state, save, notify, notifyLearners } from './store.js';
import { busStops } from './data.js';
import { h, raw, t, clock, icon } from './lib.js';

const COLS = 6;
const ROWS = 7;
export const SCHOOL = [2, 4];
const wobble = (c, r, k) => ((c * 37 + r * 61 + k * 23) % 21) - 10;
const point = ([c, r]) => [28 + c * 69 + wobble(c, r, 1), 104 + r * 68 + c * -6 + wobble(c, r, 2)];
const CLOSED = new Set(['0,2-1,2', '3,4-4,4', '2,1-2,2', '4,2-4,3', '1,5-1,6']);
const open = (a, b) => !CLOSED.has(`${a}-${b}`) && !CLOSED.has(`${b}-${a}`);
const neighbours = ([c, r]) => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter((n) => n[0] >= 0 && n[0] < COLS && n[1] >= 0 && n[1] < ROWS && open([c, r], n));

const route = (from, to) => {
  const seen = new Map([[String(from), null]]);
  const queue = [from];
  while (queue.length) {
    const node = queue.shift();
    if (String(node) === String(to)) break;
    neighbours(node).forEach((n) => { if (!seen.has(String(n))) { seen.set(String(n), node); queue.push(n); } });
  }
  const path = [];
  for (let node = to; node; node = seen.get(String(node))) path.unshift(node);
  return path;
};
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (points) => points.slice(1).reduce((n, p, i) => n + gap(points[i], p), 0);
const SPEED = 48; // map units per second, much faster than a real bus

const along = (points, distance) => {
  for (let i = 1; i < points.length; i += 1) {
    const d = gap(points[i - 1], points[i]);
    if (distance <= d && d > 0) { const f = distance / d; return { at: [0, 1].map((k) => points[i - 1][k] + (points[i][k] - points[i - 1][k]) * f), next: i }; }
    distance -= d;
  }
  return { at: points.at(-1), next: points.length - 1 };
};

const bus = () => state.bus;
export const busPosition = () => {
  const { leg, node } = bus();
  return leg ? along(leg.points, ((Date.now() - leg.start) / 1000) * SPEED).at : point(node);
};
export const nextRider = () => bus().queue[0] ?? null;
export const minutesLeft = () => { const { leg } = bus(); return leg ? Math.max(1, Math.ceil((lengthOf(leg.points) - ((Date.now() - leg.start) / 1000) * SPEED) / 45)) : 0; };

/** Drive to the next pupil, or to the school when nobody is left. */
const depart = () => {
  const b = bus();
  const target = nextRider() ? busStops[nextRider()] : SCHOOL;
  let start = [point(b.node)];
  let from = b.node;
  if (b.leg) { // already on the road: carry on from here
    const now = along(b.leg.points, ((Date.now() - b.leg.start) / 1000) * SPEED);
    from = b.leg.nodes[now.next];
    start = [now.at, point(from)];
  }
  const path = route(from, target);
  b.leg = { start: Date.now(), nodes: [from, ...path], points: [...start, ...path.slice(1).map(point)] };
  if (start.length === 1) b.leg.nodes = path;
  b.status = nextRider() ? 'driving' : 'returning';
};

export const startTrip = () => {
  const b = bus();
  Object.assign(b, { status: 'driving', riders: {}, node: SCHOOL, leg: null, startedAt: clock(), endedAt: null });
  if (!b.queue.length) b.queue = ['lina', 'adam', 'yasmine', 'omar', 'kenza', 'salma'];
  notify('parent_samira', 'busStarted', {}, 'transport');
  notify('admin', 'busStarted', {}, 'transport');
  depart();
  save();
};
export const mark = (status) => {
  const b = bus();
  const id = b.queue.shift();
  b.riders[id] = { status, time: clock() };
  if (status === 'aboard') notifyLearners([id], 'aboard', {}, 'transport'); else { notifyLearners([id], 'busAbsent', {}, 'transport'); notify('admin', 'busAbsent', { student: id }, 'transport'); }
  depart();
  save();
};
export const goNext = (id) => {
  const b = bus();
  b.queue = [id, ...b.queue.filter((x) => x !== id)];
  if (b.status !== 'idle' && b.status !== 'done') depart();
  save();
};
export const endTrip = () => {
  const b = bus();
  Object.assign(b, { status: 'done', leg: null, node: SCHOOL, endedAt: clock() });
  notify('parent_samira', 'busArrived', {}, 'transport');
  notify('admin', 'busArrived', {}, 'transport');
  save();
};
export const prepareTrip = () => { Object.assign(bus(), { status: 'idle', riders: {}, queue: ['lina', 'adam', 'yasmine', 'omar', 'kenza', 'salma'], startedAt: null, endedAt: null }); save(); };

/** Called several times a second. Returns true when the screen needs drawing again. */
export const tick = () => {
  const b = bus();
  if (b.leg && (Date.now() - b.leg.start) / 1000 >= lengthOf(b.leg.points) / SPEED) {
    b.node = b.leg.nodes.at(-1);
    b.leg = null;
    b.status = b.status === 'returning' ? 'atSchool' : 'atStop';
    b.waitingSince = Date.now();
    save();
    return true;
  }
  // When nobody plays the driver, the trip carries on by itself.
  if (state.role !== 'driver' && (b.status === 'atStop' || b.status === 'atSchool') && Date.now() - b.waitingSince > 2200) {
    if (b.status === 'atStop') mark('aboard'); else endTrip();
    return true;
  }
  return false;
};

/* ---------- Drawing ---------- */
const line = (points) => points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L');
const streets = () => {
  let main = ''; let small = '';
  for (let c = 0; c < COLS; c += 1) {
    for (let r = 0; r < ROWS; r += 1) {
      [[c + 1, r], [c, r + 1]].forEach((n) => {
        if (n[0] >= COLS || n[1] >= ROWS || !open([c, r], n)) return;
        const a = point([c, r]); const b = point(n);
        main += `M${line([a, b])}`;
      });
    }
  }
  // One lane down and one across the middle of each block.
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let c = 0; c < COLS - 1; c += 1) {
    for (let r = 0; r < ROWS - 1; r += 1) {
      const [a, b, d, e] = [point([c, r]), point([c + 1, r]), point([c, r + 1]), point([c + 1, r + 1])];
      if ((c + r) % 3 !== 0) small += `M${line([mid(a, b), mid(d, e)])}`;
      if ((c + r) % 3 !== 1) small += `M${line([mid(a, d), mid(b, e)])}`;
    }
  }
  for (let c = 0; c < COLS; c += 1) { const [x, y] = point([c, ROWS - 1]); main += `M${x} ${y}L${x + 8} 600`; const [a, b] = point([c, 0]); if (c > 2) main += `M${a} ${b}L${a - 12} -10`; }
  for (let r = 0; r < ROWS; r += 1) { const [x, y] = point([0, r]); main += `M${x} ${y}L-10 ${y + 6}`; const [a, b] = point([COLS - 1, r]); main += `M${a} ${b}L420 ${b - 4}`; }
  return { main, small };
};
const drawn = streets();

export const busMap = (highlight = []) => {
  const b = bus();
  const [bx, by] = busPosition();
  const [sx, sy] = point(SCHOOL);
  const groups = {};
  [...new Set([...Object.keys(b.riders), ...b.queue])].forEach((id) => (groups[String(busStops[id])] ??= []).push(id));
  const stops = Object.values(groups).map((ids) => {
    const [x, y] = point(busStops[ids[0]]);
    const waiting = ids.some((id) => b.queue.includes(id));
    const mine = ids.some((id) => highlight.includes(id));
    return `<g transform="translate(${x} ${y})"><circle r="${mine ? 11 : 9}" fill="${waiting ? '#fff' : '#9DB6F5'}" stroke="${mine ? '#FD4C37' : '#12338F'}" stroke-width="${mine ? 4 : 2}"/><circle r="3" fill="#12338F"/></g>`;
  }).join('');
  return h`<figure class="map" dir="ltr">
    <svg viewBox="0 0 400 560" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${t('map_label')}">
      <rect width="400" height="560" fill="#1A4ADA"/>
      <path d="M0 0H230C190 40 150 34 118 62S50 78 0 118Z" fill="#0F2E96"/>
      <path d="M250 262l78-10 10 62-76 12z" fill="#2B5DE8"/><path d="M36 470l58-6 4 60-60 8z" fill="#2B5DE8"/>
      <path d="${raw(drawn.small)}" fill="none" stroke="#5E86F0" stroke-width="1.5"/>
      <path d="${raw(drawn.main)}" fill="none" stroke="#C9D7FF" stroke-width="4" stroke-linecap="round"/>
      <path d="M-10 230C90 190 210 300 410 180" fill="none" stroke="#fff" stroke-width="6"/>
      ${b.leg ? raw(`<path d="M${line(b.leg.points)}" fill="none" stroke="#FD4C37" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="1 9"/>`) : ''}
      ${raw(stops)}
      <g transform="translate(${sx} ${sy})"><rect x="-15" y="-15" width="30" height="30" rx="9" fill="#fff" stroke="#12338F" stroke-width="2"/><g transform="translate(-10 -10) scale(.0208)" color="#1A4ADA">${raw(icon('school', { filled: true }).html.replace('<svg', '<svg x="0" y="0" overflow="visible"').replace(/width="24" height="24"/, 'width="960" height="960"'))}</g></g>
      <g id="bus" transform="translate(${bx} ${by})"><circle r="19" fill="#FD4C37" stroke="#fff" stroke-width="3"/><g transform="translate(-12 -12) scale(.025)" color="#fff">${raw(icon('directions_bus', { filled: true }).html.replace(/width="24" height="24"/, 'width="960" height="960"'))}</g></g>
    </svg>
    <figcaption>${t('map_caption')}</figcaption>
  </figure>`;
};
