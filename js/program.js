// The 8-week programme. It decides what to do each real day, so the player only has to press start.
// Every week: three full-body strength days, two endurance days, two rest days. Each muscle is trained three times
// and climbs from about 6 to about 10 sets a week (ACSM 2026: at least twice a week, around 10 sets for growth).
// The run and walk intervals follow the NHS Couch to 5K weeks.
import { dayKey, daysBetween } from './workout.js';
export const KIND = ['s', 'e', 's', 'r', 's', 'e', 'r'], DAYS = 56;
export const PHASE = [['Learn', 'Easy sets, clean technique'], ['Learn', 'Easy sets, full reps'], ['Build', 'A third set for every muscle'], ['Build', 'More reps where it felt easy'], ['Easy week', 'Fewer sets so you recover'], ['Strong', 'Back to three sets, harder versions'], ['Strong', 'A fourth set for legs, chest and back'], ['Strong', 'Your best week so far']];
const SETS = [2, 2, 3, 3, 2, 3, 3, 3], REPS = [.8, 1, 1, 1, .8, 1, 1, 1], BIG = ['legs', 'chest', 'back'];
const ORDER = [['legs', 'chest', 'back', 'shoulders', 'arms', 'core'], ['back', 'legs', 'shoulders', 'chest', 'core', 'arms'], ['chest', 'back', 'legs', 'arms', 'shoulders', 'core']];
const R = m => ['Run', m * 60], W = m => ['Walk', m * 60], rep = (n, a, b) => [...Array(n)].flatMap(() => [a, b]);
const RUNS = [
  [...rep(7, R(1), W(1.5)), R(1)], [...rep(5, R(1.5), W(2)), R(1.5)], [R(1.5), W(1.5), R(3), W(3), R(1.5), W(1.5), R(3)], [R(3), W(1.5), R(5), W(2.5), R(3), W(1.5), R(5)],
  [...rep(4, R(1.5), W(2)), R(1.5)], [R(5), W(3), R(8), W(3), R(5)], [R(10), W(3), R(10)], [R(20)] ];
const EASY = [20, 20, 25, 30, 20, 30, 30, 35];
// Where each training day happens, from what the player has access to
const WHERE = { gym: ['gym', 'gym', 'gym', '', 'gym', 'park', ''], park: ['park', 'park', 'home', '', 'park', 'park', ''], home: ['home', 'home', 'home', '', 'home', 'home', ''] };
export const newProg = acc => ({ v: 1, acc, i: 0, cy: 0, d: dayKey(), at: 0, done: {}, alt: '' });
export const info = (p, i = p.i) => {
  const w = Math.floor(i / 7), n = i % 7, k = KIND[n], s = [0, 0, 1, 0, 2][n] ?? 0;
  return { i, w, n, k, s, name: k === 'r' ? 'Rest day' : k === 's' ? ['Full body, legs first', 'Full body, back first', 'Full body, chest first'][s] : n === 1 ? 'Run and walk' : 'Easy endurance', short: k === 'r' ? 'Rest' : k === 's' ? 'Build' : n === 1 ? 'Run' : 'Easy', where: (i === p.i && p.alt) || WHERE[p.acc][n] };
};
// One entry per set. lv(g) is the version of an exercise the player has reached at home or in the park
export function stepsOf(p, i, place, lv) {
  const d = info(p, i), out = []; if (d.k === 'r') return out;
  const segs = d.n === 1 ? [['Warm-up walk', 300], ...RUNS[d.w], ['Cool-down walk', 300]] : [['Walk', EASY[d.w] * 60]];
  if (d.k === 'e') return [{ g: 'stamina', l: place === 'gym' && d.n !== 1 ? 1 : 0, set: 1, of: 1, segs, amt: segs.reduce((a, s) => a + s[1], 0), title: d.name, gx: 3.2 }];
  out.push({ g: 'stamina', l: place === 'gym' ? [1, 2, 3][d.s] : 0, set: 1, of: 1, warm: 1, amt: 180, gx: .5 });
  for (const g of ORDER[d.s]) { const of = Math.min(4, SETS[d.w] + (d.w > 5 && BIG.includes(g) ? 1 : 0) + (p.cy && d.w < 2 ? 1 : 0)), l = place === 'gym' ? d.s : lv(g); for (let k = 1; k <= of; k++) out.push({ g, l, set: k, of, f: REPS[d.w], rest: BIG.includes(g) ? 75 : 60 }); }
  return out;
}
export const minutes = (steps, secs) => Math.max(1, Math.round(steps.reduce((a, s, k) => a + secs(s) + (k < steps.length - 1 ? (s.rest || 20) + 6 : 0), 0) / 60));
// Move on with the calendar: rest days pass by themselves, a missed workout waits. A long break steps back a week.
export function sync(p, today = dayKey()) {
  if (p.d === today) return ''; let n = daysBetween(p.d, today), note = ''; if (n <= 0) { p.d = today; return ''; }
  const gap = n; p.alt = ''; if (p.at && !p.done[p.i]) { if (p.part >= .6) p.done[p.i] = p.d; }
  p.at = 0; p.part = 0;
  while (n > 0 && (p.done[p.i] || KIND[p.i % 7] === 'r')) { if (KIND[p.i % 7] === 'r') p.done[p.i] = 'r'; p.i++; n--; if (p.i >= DAYS) { p.i = 0; p.cy++; p.done = {}; note = `Eight weeks done. Round ${p.cy + 1} starts with more sets.`; } }
  if (gap >= 10 && p.i > 6) { p.i -= 7; for (const k in p.done) if (+k >= p.i) delete p.done[k]; note = 'Welcome back. After a long break the plan goes back one week, so you can ease in.'; }
  p.d = today; return note;
}
// The next days as they will happen if nothing is missed
export const ahead = (p, n) => [...Array(n)].map((_, k) => { let i = p.i + k, cy = p.cy; if (i >= DAYS) i -= DAYS; return info(p, i); });
