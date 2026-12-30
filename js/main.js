import * as THREE from 'three';
import { Human, prepare, GROUPS, LOOKS, PATTERNS, GEAR, HAIRS, BEARDS, BUILDS, HEIGHTS, FACES, bodyOf, guessKg, D, restOf } from './body.js';
import { Animator, gait, gaitRate, idle, jump, carryArms, push, talk, FLEX, EX, caught, struggle } from './anim.js';
import * as W3 from './world.js';
import { car, carEnv, roll } from './car.js';
import { jobKit } from './jobs.js';
import { GN, TIERS, ITEMS, NPCS, QUESTS, SHIFT, STOPS, STYLE, AGAIN, DAILY, HEISTS } from './data.js';
import { DECOR, homeSet, first as decoFirst, priceOf } from './home.js';
import { characterScreen, HAIR_M, HAIR_F } from './character.js';
import { audio, sfx } from './audio.js';
import { HOME, GYM, PARK, LEVEL, GAIN, FADE, REST, dayKey, daysBetween, shiftDay, streak, voice, awake } from './workout.js';
import { PHASE, DAYS, newProg, info, stepsOf, minutes, sync, ahead } from './program.js';

const $ = s => document.querySelector(s), KEY = 'ironbay-save-1', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const touch = matchMedia('(pointer:coarse)').matches, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ALL = [...GROUPS, 'stamina'], START = 5;
const freshState = () => ({ heist: 0, look: { sex: 'm', kg: 68, cm: 172, eye: LOOKS.eyes[0], beard: 'none', tights: 0, skin: LOOKS.skins[1], hair: 'short', hairColor: LOOKS.hairs[1], shirt: LOOKS.shirts[0] }, money: 40, energy: 63, min: 480, day: 1, mus: Object.fromEntries(ALL.map(g => [g, START])), sore: {}, today: {}, bag: {}, own: {}, top: 0, extra: {}, protein: 0, boost: 0, sprint: 0, done: {}, sets: 0, begun: 0, real: dayKey(), start: dayKey(), place: 'home', days: {}, log: [], tgt: {}, lv: {}, wt: [], unit: 'kg', prog: null, load: {}, home: {}, again: {}, sty: 1, p: [30, -10, Math.PI] });
// an old save must not pick up the default weight, or its body would change
const sizeKeep = (d, l = {}) => { const o = { ...d, ...l }; if (!l.kg) delete o.kg; return o; };
let S = freshState(), saved = false;
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.mus) { S = { ...S, ...j, look: sizeKeep(S.look, j.look) }; saved = !!j.begun; if (!j.sty) for (const k in STYLE) { const v = S.look[k]; if (STYLE[k][v]) S.own[`${k}:${v}`] = 1; } if (!j.start) S.start = shiftDay(dayKey(), 1 - (S.day || 1)); } } catch { }
const trial = {}; // styles being tried on, with what was worn before
const save = () => { S.p = [P.x, P.z, ry]; try { localStorage.setItem(KEY, JSON.stringify(Object.keys(trial).length ? { ...S, look: { ...S.look, ...trial } } : S)); } catch { } };
const maxE = () => 60 + S.mus.stamina * .6, power = () => ALL.reduce((n, g) => n + S.mus[g], 0) / 7;

// ---------- renderer ----------
const canvas = $('#view'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
let dpr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 1, .1, 1200);
let vw = 1, vh = 1; const size = () => { vw = innerWidth; vh = innerHeight; R.setPixelRatio(dpr); R.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

// ---------- game objects ----------
let W, hero, an, npcs = [], cars = [], autos = [], barProp, dbs, statue, beacon, treeObj, treeBox;
const P = V3(30, .15, -10); let ry = Math.PI, vy = 0, speed = 0, onGround = true, ph = 0, stepN = 0;
let yaw = 0, pitch = .2, dist = 4.6, camD = 4.6, shift = 0, lookT = 9;
let mode = 'title', flexT = 0, flexI = 0, time = 0, pump = 0, hold = null, pushing = 0;
const shown = {}; const m01 = v => Math.pow(clamp((v - START) / 95, 0, 1), .82);

// Saves from before weight was asked for: start from the numbers that match the old body choice
const sized = l => { if (!l.kg) { l.cm = { short: 162, tall: 185 }[l.height] || 172; l.kg = guessKg(l.build, l.cm); } return l; };
// One weigh-in a day; the first one is the day 1 body
function weigh() { const L = S.look; if (!L.own) return; const d = dayKey(), e = S.wt[S.wt.length - 1]; if (e && Math.abs(e.kg - L.kg) < .05) return; if (e?.d === d) e.kg = L.kg; else S.wt.push({ d, kg: L.kg }); }
const kgText = (kg, sign) => { const v = S.unit === 'lb' ? Math.round(kg * 2.20462) : Math.round(kg * 10) / 10; return `${sign && v > 0 ? '+' : ''}${v} ${S.unit === 'lb' ? 'lb' : 'kg'}`; };
function lookOf(o = {}) {
  const L = { ...S.look, ...o.look }, ex = o.extra || S.extra, l = { ...L, type: o.top ?? S.top, gloves: !!S.own.gloves, belt: !!S.own.belt, wraps: !!S.own.wraps, band: ex.band ? L.shirt : '', shorts: L.shorts || LOOKS.shorts[0], trim: '#fffaf0' }, kk = LOOKS.kicks[L.kicks || (S.own.runners ? 'cloud' : 'white')] || LOOKS.kicks.white; l.shoes = kk[0]; l.tattoo = L.tattoo || 'none';
  return ex.gold ? Object.assign(l, { shorts: '#d9a01c', shoes: '#ffcf4a', trim: '#fff' }) : l;
}
const dress = () => hero.setLook(lookOf());
// Body shape between day 1 (0) and today (1)
function muscles(k) {
  const L = S.look, a = bodyOf(S.wt[0]?.kg || L.kg, L.cm), b = bodyOf(L.kg, L.cm), bd = { belly: a.belly + (b.belly - a.belly) * k, soft: a.soft + (b.soft - a.soft) * k, mass: a.mass + (b.mass - a.mass) * k }, w = L.own ? .45 : 1, fit = clamp((S.mus.stamina + S.mus.core - 10) / 90, 0, 1) * k;
  return { ...Object.fromEntries(GROUPS.map(g => [g, m01(S.mus[g]) * k])), mass: bd.mass * (bd.mass > 0 ? 1 - fit * .5 * w : 1), belly: bd.belly * Math.max(0, 1 - fit * 2 * w), soft: bd.soft * (bd.soft > 0 ? 1 - fit * .7 * w : 1) };
}
function applyBody(dt) {
  const m = muscles(1), slow = { belly: 1, soft: 1, mass: 1 }; for (const k in m) shown[k] = shown[k] === undefined ? m[k] : shown[k] + clamp(m[k] - shown[k], -dt * .5, dt * (slow[k] ? .5 : .12));
  hero.setMuscles(Object.fromEntries(Object.entries(shown).map(([k, v]) => [k, slow[k] ? v : Math.min(1.05, v + pump * .05)]))); hero.u.uPump.value = pump * .7;
}

// ---------- collisions ----------
const dyn = [];
function collide(p, r, skip) {
  for (const b of W3.boxes) { if (b === skip || b.y1 <= p.y + .5 || b.y0 >= p.y + 1.7) continue; const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = dx * dx + dz * dz; if (d >= r * r) continue;
    if (d > 1e-9) { const l = Math.sqrt(d); p.x = cx + dx / l * r; p.z = cz + dz / l * r; } else { const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = e.indexOf(Math.min(...e)); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r; } }
  for (const L of [W3.circles, dyn]) for (const c of L) { if (c === skip || c.y1 <= p.y + .5) continue; const dx = p.x - c.x, dz = p.z - c.z, q = r + c.r, d = dx * dx + dz * dz; if (d < q * q && d > 1e-9) { const l = Math.sqrt(d); p.x = c.x + dx / l * q; p.z = c.z + dz / l * q; } }
  p.x = clamp(p.x, -196, 196); p.z = clamp(p.z, -328, 113);
}
function clearRay(o, d, max) { let best = max; for (const b of W3.boxes) { if (b.tag === 'gear' || b.tag === 'floor' && b.y1 < .5) continue; let a = 0, z = best; for (const [q, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-6) { if (q < lo || q > hi) { a = 1; z = 0; break; } continue; } const t1 = (lo - q) / v, t2 = (hi - q) / v; a = Math.max(a, Math.min(t1, t2)); z = Math.min(z, Math.max(t1, t2)); } if (a < z && a > 0) best = Math.min(best, a); } return best; }

// ---------- HUD helpers ----------
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('#toasts').append(d); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), 3600); };
const call = t => { const c = $('#call'); c.textContent = t; c.className = ''; void c.offsetWidth; c.className = 'pop'; };
const tags = new Map(); let live;
function tag(id, pos, text, cls = '') { live.add(id); let t = tags.get(id); if (!t) { const e = document.createElement('div'); e.append(document.createElement('span')); $('#tags').append(e); tags.set(id, t = { e }); }
  const v = pos.clone().project(cam), off = v.z > 1; let x = (v.x * .5 + .5) * vw, y = (-v.y * .5 + .5) * vh; if (cls === 'goal') { if (off) { x = v.x > 0 ? 0 : vw; y = vh * .6; } x = clamp(x, 70, vw - 150); y = clamp(y, 150, vh - 150); } else if (off) { t.e.style.display = 'none'; return; }
  if (t.t !== text) t.e.firstChild.textContent = t.t = text; if (t.c !== cls) t.e.className = 'tag ' + (t.c = cls); t.e.style.display = ''; t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
let hudT = 0;
function hud() {
  if (mode === 'play') rollover();
  const h = Math.floor(S.min / 60), mi = Math.floor(S.min % 60 / 10) * 10; $('#clock').textContent = `Day ${S.day}, ${h}:${String(mi).padStart(2, '0')}`; $('#cash').textContent = '$' + S.money;
  const e = clamp(S.energy / maxE(), 0, 1); $('#energy i').style.transform = `scaleX(${e})`; $('#energy').classList.toggle('low', e < .25); $('#energy span').textContent = `Energy ${Math.round(S.energy)} / ${Math.round(maxE())}`;
  const b = [], sk = streak(S.days); if (sk) b.push(`${sk} day streak`); if (S.boost) b.push(`Protein boost, ${S.boost} sets`); if (S.sprint > 0) b.push(`Free sprint, ${Math.ceil(S.sprint)}s`); $('#buffs').textContent = b.join('. ');
  const q = $('#quest'); q.onclick ||= () => q.classList.toggle('open'); if (Q) { q.hidden = false; const s = Q.def.steps[Q.i]; q.children[0].textContent = Q.def.n; const n = s.c || (s.pts?.length) || (s.to?.length > 1 && s.t === 'push' ? s.to.length : 0); q.children[1].textContent = s.txt + (n > 1 ? ` (${Q.n}/${n})` : '') + (s.meter && s.time ? `, ${Math.ceil(Q.time)} s left` : ''); q.children[2].hidden = !s.time && !s.meter; if (s.time && !s.meter) q.children[2].firstChild.style.transform = `scaleX(${clamp(Q.time / s.time, 0, 1)})`; }
  else if (S.prog && !S.prog.done[S.prog.i] && info(S.prog).k !== 'r' && S.prog.d === dayKey()) { q.hidden = false; const d = info(S.prog); q.children[0].textContent = 'Today: ' + d.name; q.children[1].textContent = `${touch ? 'Tap Train' : 'Press T'} to ${S.prog.at ? 'continue' : 'start'}, ${PLACES[d.where].at.toLowerCase()}`; q.children[2].hidden = true; }
  else if (!S.prog) { q.hidden = false; q.children[0].textContent = 'Your 8-week plan'; q.children[1].textContent = `${touch ? 'Tap Train' : 'Press T'} to set it up. It takes one question`; q.children[2].hidden = true; }
  else { const av = jobFor(open); q.hidden = !av; if (av) { q.children[0].textContent = 'Next job: ' + av.n; const miss = lacking(av); q.children[1].textContent = miss.length ? `Train ${miss.map(g => `${GN[g]} to ${av.need[g]}`).join(', ')}` : `Talk to ${NPCS[av.by].n} at ${av.where}`; q.children[2].hidden = true; } }
}

// ---------- modal ----------
let acts = {};
function modal(html, a = {}, cls = 'dim') { document.exitPointerLock?.(); const m = $('#modal'); m.className = cls; m.innerHTML = `<div class="panel">${html}</div>`; m.hidden = false; acts = a; mode = 'modal'; keys.clear(); m.querySelector('.panel').scrollTop = 0; }
function close() { $('#modal').hidden = true; if (mode === 'modal') mode = 'play'; flexT = 0; sideCam = 0; canvas.focus({ preventScroll: true }); save(); }
$('#modal').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { sfx.ui(); acts[b.dataset.a]?.(b.dataset.v, b); } });
const head = t => `<div class="head"><h2>${t}</h2><button class="x" data-a="x">Close</button></div>`;

let sideCam = 0;
let CH;
function bodyPanel(shop) { document.exitPointerLock?.(); mode = 'modal'; keys.clear(); acts = { x: () => CH.kind === 'make' ? CH.open('body') : leaveStudio() }; $('#hud').hidden = $('#tags').hidden = true; $('#touch').hidden = true; shop === 'Outfit' ? CH.open('make', false, 'Outfit') : CH.open('body'); }
function leaveStudio() { CH.close(); scene.add(hero.root); for (const k in shown) delete shown[k]; $('#hud').hidden = $('#tags').hidden = false; $('#touch').hidden = !touch; an.key = ''; close(); }
function bagPanel() {
  const f = Object.entries(S.bag).filter(([, n]) => n > 0), g = Object.keys(S.own).filter(k => ITEMS[k]?.shop === 'gear');
  modal(`${head('Your bag')}${f.map(([k, n]) => `<div class="item"><b>${ITEMS[k].n} x${n}</b><span>${ITEMS[k].d}</span><button data-a="eat" data-v="${k}">Eat</button></div>`).join('') || '<p>No food in the game bag. Fuel Kitchen is on the main street, west of the gym.</p>'}${g.map(k => `<div class="item"><b>${ITEMS[k].n}</b><span>${ITEMS[k].d}</span><button disabled>Worn</button></div>`).join('')}`, { x: close, eat: k => { eat(k); bagPanel(); } });
}
function eat(k) { const i = ITEMS[k]; if (!S.bag[k]) return; S.bag[k]--; S.energy = Math.min(maxE(), S.energy + i.energy); if (i.protein) S.protein = 1; if (i.boost) S.boost = i.boost; if (i.sprint) S.sprint = i.sprint; sfx.eat(); toast(`${i.n}: ${i.d}`); ev('eat'); hud(); }
function shopPanel(id, note) {
  const who = Object.values(NPCS).find(n => n.shop === id), names = { food: 'Fuel Kitchen', gear: 'Iron Supply', style: 'Street Fit' };
  modal(`${head(names[id])}<p><b>${who.n}:</b> ${note || { food: 'You cannot out-train an empty stomach.', gear: 'Good gear makes every set count for more.', style: 'You built it. Show it.' }[id]} You have <b>$${S.money}</b>.</p>${Object.entries(ITEMS).filter(([, i]) => i.shop === id).map(([k, i]) => { const own = id !== 'food' && S.own[k]; return `<div class="item"><b>${i.n}</b><span>${i.d}${id === 'food' && S.bag[k] ? `. In bag: ${S.bag[k]}` : ''}</span><button data-a="buy" data-v="${k}" ${own || S.money < i.price ? 'disabled' : ''}>${own ? 'Owned' : '$' + i.price}</button></div>`; }).join('')}<div class="acts">${id === 'food' ? '<button data-a="bag">Open bag to eat</button>' : id === 'style' ? '<button class="big" data-a="try">Try on shoes, tattoos and more</button>' : ''}</div>`,
    { x: close, bag: bagPanel, try: () => { $('#modal').hidden = true; bodyPanel('Outfit'); }, buy: k => { const i = ITEMS[k]; if (S.money < i.price) return; S.money -= i.price; sfx.cash(); if (id === 'food') S.bag[k] = (S.bag[k] || 0) + 1; else { S.own[k] = 1; if (i.top !== undefined) S.top = i.top; if (i.extra) S.extra[i.extra] = true; dress(); } save(); hud(); const top = $('.panel').scrollTop; shopPanel(id, id === 'food' ? 'In your bag. Eat it when your energy is low.' : 'Looks right on you.'); $('.panel').scrollTop = top; } });
}
// Decorating: the camera moves into the flat and shows each piece before it is paid for
let deco = null, flatKit;
const homeOf = slot => S.home[slot] || decoFirst(slot), ownsDeco = (slot, id) => !priceOf(slot, id) || S.own[`home:${slot}:${id}`], cups = () => QUESTS.filter(q => S.done[q.id]).length;
const furnish = () => { for (const slot in DECOR) flatKit.set(slot, homeOf(slot), cups()); };
function decoPanel(slot = 'sofa', id) {
  const D = DECOR[slot]; id ||= homeOf(slot); furnish(); flatKit.set(slot, id, cups()); const cut = !deco; deco = { from: D[1], at: D[2], cut: cut || deco?.cut }; const price = priceOf(slot, id), own = ownsDeco(slot, id), lack = price - S.money, y = $('.panel .slots')?.scrollLeft || 0;
  modal(`${head('Your home')}<p class="cashline">You have <b>$${S.money}</b></p><div class="slots" role="group" aria-label="Part of the home">${Object.entries(DECOR).map(([k, d]) => `<button class="${k === slot ? 'on' : ''}" aria-pressed="${k === slot}" data-a="slot" data-v="${k}">${d[0]}</button>`).join('')}</div>
    <div class="exs deco">${Object.entries(D[3]).map(([k, o]) => `<button class="${k === id ? 'on' : ''}" aria-pressed="${k === id}" data-a="look" data-v="${k}"><b>${o[0]}</b><em>${ownsDeco(slot, k) ? homeOf(slot) === k ? 'In use' : 'Yours' : '$' + o[1]}</em><span>${o[2]}</span></button>`).join('')}</div>
    <div class="acts stick">${own ? '<button class="big" data-a="x">Done</button>' : `<button class="big" data-a="buy" ${lack > 0 ? 'disabled' : ''}>${lack > 0 ? `You need $${lack} more` : `Buy for $${price}`}</button>`}</div>`,
    { x: () => { deco = null; furnish(); hero.root.visible = true; close(); }, slot: k => decoPanel(k), look: k => { if (ownsDeco(slot, k)) { S.home[slot] = k; save(); } decoPanel(slot, k); }, buy: () => { if (S.money < price) return; S.money -= price; S.own[`home:${slot}:${id}`] = 1; S.home[slot] = id; sfx.cash(); save(); hud(); decoPanel(slot, id); } }, 'side');
  $('.panel .slots').scrollLeft = y; $('.panel .slots .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); hero.root.visible = false;
}
function helpPanel() { modal(`${head('How it works')}<p><b>You train for real, your character grows with you.</b> An 8-week plan picks the exercises for every day. Press start, do each set along with your character, and log what you managed. Strong muscles open jobs around town.</p><p>Warm up first, choose a level you can do well, and stop if something hurts. If you have an injury or a health condition, check with a doctor before you start.</p><div class="keys"><span><kbd>T</kbd></span><span>Today's workout</span><span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></span><span>Move. Hold <kbd>Shift</kbd> to sprint, <kbd>Space</kbd> to jump</span><span>Mouse</span><span>Drag to look, wheel to zoom</span><span><kbd>E</kbd></span><span>Talk, shop, train, pick up. In a workout: start or pause</span><span><kbd>F</kbd></span><span>Flex</span></div><div class="acts"><button class="big" data-a="train">Today's workout</button><button data-a="mute">${muted ? 'Sound off' : 'Sound on'}</button></div>`, { x: close, train: () => trainPanel(), mute: () => { muted = !muted; audio.mute(muted); voice.on = !muted; helpPanel(); } }); }
let muted = false;
function mapPanel() { modal(`${head('Iron Bay')}<canvas id="bigmap" width="1000" height="1080"></canvas>`, { x: close }); const g = $('#bigmap').getContext('2d'), k = 1000 / 440; g.drawImage(mapC, 0, 0, 1000, 475 * k); g.font = '700 27px Rubik,sans-serif'; g.textAlign = 'center';
  const pin = (x, z, t, c = '#fffaf0', f = '#0e4a54') => { const X = (x + 220) * k, Y = (z + 350) * k, w = g.measureText(t).width + 18; g.fillStyle = c; g.beginPath(); g.roundRect(X - w / 2, Y - 19, w, 38, 10); g.fill(); g.fillStyle = f; g.fillText(t, X, Y + 9); };
  pin(30, -30, 'Gym'); pin(-46, -18, 'Fuel'); pin(-30, -31, 'Gear'); pin(-14, -18, 'Style'); pin(15, 16, 'Home'); pin(31, 12, 'Home goods'); pin(44, 26, 'Couriers'); pin(-30, 44, 'Park workout'); pin(32, 99, 'Stage'); pin(-45, -205, 'Summit bell'); pin(66, -165, 'Quarry'); pin(-14, 84, `Scout Kai${dxLeft() ? ` (${dxLeft()} runs)` : ''}`, '#7ac143', '#fff'); for (const q of QUESTS) if (open(q) && jobFor(z => z.by === q.by && open(z)) === q) { const n = npcs.find(n => n.id === q.by); pin(n.x, n.z + 14, q.n, '#ffc53d'); } const t = target(); if (t) pin(t.x, t.z, 'Goal', '#ff5a4e', '#fff'); g.fillStyle = '#ff5a4e'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc((P.x + 220) * k, (P.z + 350) * k, 12, 0, 7); g.fill(); g.stroke(); }

// ---------- training ----------
let T = null;
// Training is real: the character shows the exercise and sets the pace, the player does it in their own room or gym,
// then logs what they managed. Only logged sets make the body grow.
// Three places to train, each with its own exercises. Workouts always happen in the place they belong to.
const PLACES = { home: { n: 'Home', at: 'At home', t: 'Home workout', d: 'Your flat. Just your body, a chair and two bottles.', out: [18.4, 14.2] }, park: { n: 'Park', at: 'In the park', t: 'Park workout', d: 'Outdoors by the pond. Benches, bars and the path.', out: [-29.4, 47.6] }, gym: { n: 'Gym', at: 'At the gym', t: 'Gym workout', d: 'Iron Bay Gym. Weights and machines.', out: [30, -21.5] } };
const here = () => W3.inGym(P) ? 'gym' : W3.inHome(P) ? 'home' : W3.inPark(P) ? 'park' : '';
if (!PLACES[S.place]) S.place = 'home';
const SETS = { home: HOME, park: PARK }, stationOf = g => Object.values(W.stations).find(s => s.group === g);
const exOf = (g, l, place = S.place) => { if (place !== 'gym') return SETS[place][g][l]; const x = GYM[g][l] || GYM[g][0]; return { ...x, st: W.stations[x.st] }; };
const keyOf = (g, l, place = S.place) => `${place === 'gym' ? 'gx' : place}-${g}-${l}`, targetOf = (g, l, place = S.place) => S.tgt[keyOf(g, l, place)] || exOf(g, l, place).amt;
// What one set of the plan asks for: the player's own number, scaled by the week
const doing = (p, place = S.place) => p.amt || (x => Math.max(x.time ? 10 : 3, Math.round(targetOf(p.g, p.l, place) * (p.f || 1))))(exOf(p.g, p.l, place));
// Weight for gym lifts. The first guess is on the light side; after that it follows what the player logs
const loadStep = x => S.unit === 'lb' ? (x.db ? 2 : 5) / 2.20462 : x.db ? 1 : 2.5;
const loadOf = (g, l) => { const x = GYM[g]?.[l]; if (!x?.kg) return 0; const k = keyOf(g, l, 'gym'); if (S.load[k]) return S.load[k]; const st = loadStep(x), v = Math.min(S.look.kg, 100) * x.kg * (S.look.sex === 'f' ? .65 : 1); return Math.max(x.bar ? 10 : st, Math.round(v / st) * st); };
const loadText = (g, l) => { const x = GYM[g][l], v = loadOf(g, l); return v ? kgText(v) + (x.db ? ' each' : '') : ''; };
const amount = (n, x) => x.time ? n < 60 ? `${Math.round(n)} seconds` : `${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60} s` : ''}` : `${n} rep${n === 1 ? '' : 's'}`;
const PROPS = {}; function prop(k) { return PROPS[k] ||= (() => { const g = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c }), box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); };
  if (k === 'wall') { box(1.1, 2.1, .1, 0, 1.05, .69, '#fffaf0'); box(1.2, .12, .22, 0, .06, .69, '#0e4a54'); } else { box(.48, .06, .46, 0, .43, -.5, '#ffc53d'); box(.48, .5, .06, 0, .72, -.72, '#ffc53d'); for (const a of [-.2, .2]) for (const b of [-.3, -.7]) box(.05, .42, .05, a, .21, b, '#21303d'); } return g; })(); }
// What the hands hold at home: water bottles or a loaded bag that always hangs straight down
let held = null; const heldQ = new THREE.Quaternion();
function hands(k) {
  held ||= ['handL', 'handR'].map((h, i) => { const s = i ? -1 : 1, mk = c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), add = (g, m, x, y, z) => { const o = new THREE.Mesh(m, mk(g)); o.position.set(x, y, z); o.castShadow = true; return o; }, at = [(D.x * .088 - D.y * -.019 * -1) * s, D.y * .088 - D.x * .019, 0], bottle = new THREE.Group(), bag = new THREE.Group();
    bottle.add(add('#58c7f0', new THREE.CylinderGeometry(.034, .034, .17, 18), 0, 0, 0), add('#fffaf0', new THREE.CylinderGeometry(.0352, .0352, .06, 18), 0, -.01, 0), add('#58c7f0', new THREE.CylinderGeometry(.015, .034, .04, 18), 0, .105, 0), add('#2f6bff', new THREE.CylinderGeometry(.017, .017, .025, 14), 0, .135, 0)); bottle.rotation.x = Math.PI / 2;
    bag.add(add('#ff8a3d', new THREE.BoxGeometry(.13, .24, .25), 0, -.25, 0), add('#c9402f', new THREE.BoxGeometry(.14, .09, .2), 0, -.29, 0)); const st = add('#21303d', new THREE.TorusGeometry(.075, .011, 8, 20, Math.PI), 0, -.13, 0); st.scale.y = 1.7; st.rotation.y = Math.PI / 2; bag.add(st);
    for (const g of [bottle, bag]) { g.position.set(...at); hero.b(h).add(g); } return { bottle, bag }; });
  for (const h of held) for (const n in h) h[n].visible = n === k;
}
let plan = null, rest = null;
const sore = g => S.today[g] || 0, fade = g => FADE[Math.min(FADE.length - 1, sore(g))];
const soreText = g => sore(g) >= 4 ? 'You have done plenty here today. Another muscle will give you more.' : sore(g) ? `${sore(g)} set${sore(g) > 1 ? 's' : ''} logged today.` : 'Fresh today.';
const placeSeg = () => `<div class="seg" role="group" aria-label="Where you train today">${Object.entries(PLACES).map(([k, p]) => `<button class="${S.place === k ? 'on' : ''}" aria-pressed="${S.place === k}" data-a="place" data-v="${k}">${p.n}</button>`).join('')}</div>`;
// Walking up to a spot in the world: one free set outside the plan
function pickReal(g, place) {
  S.place = place;
  modal(`${head(GN[g])}<p>Now at <b>${S.mus[g].toFixed(0)}</b>. ${soreText(g)}</p><h3>${PLACES[place].at}</h3><div class="exs">${[0, 1, 2].map(l => { const x = exOf(g, l); return `<button data-a="go" data-v="${l}"><b>${x.n}</b><em>${LEVEL[l]}</em><span>${amount(targetOf(g, l), x)}</span><span>Needs: ${x.need.toLowerCase()}</span></button>`; }).join('')}</div><div class="acts"><button data-a="back">Today's plan</button></div>`,
    { x: close, back: () => trainPanel(), go: l => { close(); plan = null; startReal(g, +l); } });
}
function pickStation(st) {
  S.place = 'gym'; const L = []; for (const g of ALL) GYM[g].forEach((x, l) => x.st === st.id && L.push([g, l, x]));
  modal(`${head(st.name)}<div class="exs">${L.map(([g, l, x]) => `<button data-a="go" data-v="${g} ${l}"><b>${x.n}</b><em>${GN[g]}</em><span>${amount(targetOf(g, l), x)}</span><span>${loadText(g, l)}</span></button>`).join('')}</div><p class="sm">One extra set outside your plan. ${soreText(L[0][0])}</p><div class="acts"><button data-a="back">Today's plan</button></div>`,
    { x: close, back: () => trainPanel(), go: v => { const [g, l] = v.split(' '); close(); plan = null; startReal(g, +l); } });
}
const shortDay = d => new Date(d + 'T12:00:00').toLocaleDateString('en', { weekday: 'short' }), lvOf = place => g => Math.min(2, S.lv[place + g] ?? (S.mus[g] >= 65 ? 2 : S.mus[g] >= 35 ? 1 : 0));
const secsOf = place => p => { const x = exOf(p.g, p.l, place), n = doing(p, place); return x.time ? n : n * (x.t[0] + x.t[1]); };
const planOf = (i = S.prog.i, place) => { const d = info(S.prog, i); place ||= d.where; return { d, place, steps: place ? stepsOf(S.prog, i, place, lvOf(place)) : [] }; };
// Sets of the same exercise become one line
const lines = (steps, place, at = 0) => { const out = []; steps.forEach((p, i) => { const e = out[out.length - 1]; if (e && e.g === p.g && p.set > 1) { e.end = i; return; } out.push({ ...p, end: i }); }); return out.map(p => { const x = exOf(p.g, p.l, place), n = doing(p, place), kg = place === 'gym' ? loadText(p.g, p.l) : ''; return `<div class="${p.end < at ? 'did' : ''}"><b>${p.title || (p.warm ? `Warm-up: ${x.n.toLowerCase()}` : x.n)}</b><span>${p.segs ? segText(p.segs) : p.warm ? 'Easy pace, get warm' : GN[p.g]}</span><em>${p.of > 1 ? `${p.of} x ` : ''}${x.time ? amount(n, x) : n}${kg ? `<i>${kg}</i>` : ''}</em></div>`; }).join(''); };
const segText = segs => { const r2 = segs.filter(q => q[0] === 'Run'); if (!r2.length) return 'One steady pace, able to talk'; const t = r2.reduce((a, q) => a + q[1], 0) / 60; return r2.length === 1 ? `${t} minutes of running without a stop` : `${r2.length} runs with walking between, ${t % 1 ? t.toFixed(1) : t} minutes of running`; };
const WHY = { s: 'Works every big muscle. Stop each set when you could still do 2 or 3 more clean reps.', e: 'Builds your heart and lungs. On the walks, get your breath back.', r: 'Muscle is built while you rest. An easy walk is welcome, heavy work is not.' };
const tick = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
function setupPanel() {
  modal(`${head('Your 8-week plan')}<p>One question, then the plan tells you what to do every day: three days for muscle, two for stamina, two to rest. It gets harder only when you say a set felt easy.</p><h3>Where can you train most weeks?</h3><div class="exs acc"><button data-a="acc" data-v="gym"><b>At a gym</b><span>Machines and weights, one easy day in the park</span></button><button data-a="acc" data-v="park"><b>Outdoors</b><span>Bars and benches in a park, one day at home</span></button><button data-a="acc" data-v="home"><b>Only at home</b><span>Body weight, a chair and two bottles</span></button></div><p class="sm">You can change this later. If you have an injury or a health condition, ask a doctor first.</p>`,
    { x: close, acc: v => { const p = S.prog; if (p) { p.acc = v; p.alt = ''; } else S.prog = newProg(v); save(); trainPanel(); } });
}
// Today: the plan has already chosen, the player only starts
function trainPanel() {
  if (!S.prog) return setupPanel(); const p = S.prog, note = sync(p), { d, place, steps } = planOf(), home0 = info({ ...p, alt: '' }).where, done = p.done[p.i], n = streak(S.days), today = dayKey(); if (place) S.place = place;
  const wk = ahead(p, 7), strip = `<div class="week">${wk.map((q, k) => `<span class="${q.k}${k ? '' : ' now'}${!k && done && done !== 'r' ? ' ok' : ''}"><i>${!k && done && done !== 'r' ? tick : q.short}</i>${k ? shortDay(shiftDay(today, k)) : 'Today'}</span>`).join('')}</div>`, kick = `<p class="kick">Week ${d.w + 1} of 8, ${PHASE[d.w][0].toLowerCase()}${p.cy ? `, round ${p.cy + 1}` : ''}${n ? `. ${n} day streak` : ''}</p>`, tail = `<div class="acts"><button data-a="all">Full plan</button><button data-a="log">Workout log</button></div><h3>Body weight</h3><div class="wrow"><span>${S.wt.length ? `<b>${kgText(S.look.kg)}</b> ${S.wt.length > 1 ? `${kgText(S.look.kg - S.wt[0].kg, 1)} since ${dayName(S.wt[0].d)}` : `since ${dayName(S.wt[0].d)}`}` : 'Not entered yet. It shapes your character.'}</span><button data-a="weigh">${S.wt.length ? 'Update' : 'Enter weight'}</button></div>`;
  const on = { x: close, all: () => programPanel(), log: logPanel, weigh: weighPanel, walk: () => { S.place = 'park'; close(); plan = null; startReal('stamina', 0); }, place: v => { p.alt = v; save(); trainPanel(); }, plan: () => { close(); plan = { list: steps, i: p.at < steps.length ? p.at : 0, sets: 0, gain: 0, place }; S.place = place; runStep(); } }, say2 = note ? `<p class="note2">${note}</p>` : '';
  if (d.k === 'r' || done) { const nx = wk.slice(1).findIndex(q => q.k !== 'r') + 1, q = wk[nx]; return modal(`${head(done && d.k !== 'r' ? 'Done for today' : 'Rest day')}${kick}${say2}${strip}<p>${done && d.k !== 'r' ? 'Good work. Eat, sleep, and let it settle in.' : WHY.r}</p><div class="nextup"><span>${nx === 1 ? 'Tomorrow' : shortDay(shiftDay(today, nx))}</span><b>${q.name}</b><span>${PLACES[q.where].at}, about ${minutes(planOf(q.i).steps, secsOf(q.where))} minutes</span></div>${d.k === 'r' ? '<div class="acts"><button data-a="walk">Take an easy walk</button></div>' : ''}${tail}`, on); }
  modal(`${head(d.name)}${kick}${say2}${strip}<h3>Where are you today?</h3>${placeSeg()}${p.alt && p.alt !== home0 ? `<p class="sm">Same muscles, same number of sets, and it counts for your plan. Tomorrow goes back to normal.</p>` : ''}<p>${WHY[d.k]}</p><h3>${PLACES[place].at}, about ${minutes(steps, secsOf(place))} minutes</h3><div class="plan">${lines(steps, place, p.at)}</div><div class="acts stick"><button class="big" data-a="plan">${p.at ? `Continue, ${steps.length - p.at} sets left` : 'Start workout'}</button></div>${tail}`, on);
}
let seen = -1;
function programPanel(i) {
  const p = S.prog; if (i === undefined) i = p.i; i = +i; const { d, place, steps } = planOf(i), top = $('.panel .grid8') ? $('.panel').scrollTop : 0;
  modal(`${head('Full plan')}<p>Each muscle is trained three times a week and goes from 6 sets a week to between 9 and 12. Miss a day and the plan waits for you.</p><div class="grid8" role="group" aria-label="All 56 days">${PHASE.map(([t, sub], w) => `<div class="wk${w === info(p).w ? ' cur' : ''}"><span><b>Week ${w + 1}</b>${t}</span>${[0, 1, 2, 3, 4, 5, 6].map(n => { const k = w * 7 + n, q = info(p, k), ok = p.done[k] && p.done[k] !== 'r'; return `<button class="${q.k}${ok ? ' ok' : ''}${k === p.i ? ' now' : ''}${k === i ? ' sel' : ''}" data-a="day" data-v="${k}" aria-label="Week ${w + 1}, day ${n + 1}, ${q.name}${ok ? ', done' : ''}">${ok ? tick : n + 1}</button>`; }).join('')}</div>`).join('')}</div><div class="key"><span class="s">Muscle</span><span class="e">Stamina</span><span class="r">Rest</span></div>
    <h3>Week ${d.w + 1}, day ${d.n + 1}: ${d.name}</h3><p>${PHASE[d.w][1]}.${place ? ` ${PLACES[place].at}, about ${minutes(steps, secsOf(place))} minutes.` : ''}</p>${place ? `<div class="plan">${lines(steps, place)}</div>` : ''}
    <p class="sm">Based on the ACSM 2026 strength training guidelines (every major muscle at least twice a week, about 10 weekly sets for growth, no need to train to failure) and the run and walk steps of the NHS Couch to 5K.</p><div class="acts"><button data-a="back">Back to today</button><button data-a="setup">Change where I train</button></div>`,
    { x: close, back: () => trainPanel(), setup: setupPanel, day: v => programPanel(v) }); $('.panel').scrollTop = top;
}
// Start the current set of the plan. Later sets of the same exercise skip the explanation
function runStep() { const p = plan.list[plan.i]; S.place = plan.place; startReal(p.g, p.l, p); if (p.set > 1) coachDo('ready'); }
const dayName = d => d === dayKey() ? 'today' : new Date(d + 'T12:00:00').toLocaleDateString('en', { day: 'numeric', month: 'short' });
function weighPanel() {
  const lb = S.unit === 'lb', f = lb ? 2.20462 : 1, read = () => parseFloat($('#wkg').value) / f, L = [...S.wt].reverse();
  modal(`${head('Body weight')}<p>Same time of day works best, for example in the morning before breakfast. Small ups and downs are normal.</p><div class="meas"><button data-a="step" data-v="-1" aria-label="Less">-</button><div><input id="wkg" type="number" inputmode="decimal" step="${lb ? 1 : .1}" value="${lb ? Math.round(S.look.kg * f) : Math.round(S.look.kg * 10) / 10}" aria-label="Weight"><span>${lb ? 'lb' : 'kg'}</span></div><button data-a="step" data-v="1" aria-label="More">+</button></div><p id="werr" class="sm" role="alert"></p><div class="acts"><button class="big" data-a="save">Save weight</button><button data-a="back">Back</button></div>${L.length ? `<h3>History</h3>${L.slice(0, 30).map((e, i) => `<div class="lg"><b>${dayName(e.d) === 'today' ? 'Today' : dayName(e.d)}</b><span>${kgText(e.kg)}</span><em>${L[i + 1] ? kgText(e.kg - L[i + 1].kg, 1) : 'Start'}</em></div>`).join('')}` : ''}`,
    { x: close, back: () => trainPanel(), step: v => { const e = $('#wkg'); e.value = Math.round(((parseFloat(e.value) || 0) + v * (lb ? 1 : .5)) * 10) / 10; }, save: () => { const kg = read(); if (!(kg >= 30 && kg <= 250)) { $('#werr').textContent = `Enter a weight between ${kgText(30)} and ${kgText(250)}.`; return; } S.look.kg = kg; S.look.own = 1; weigh(); save(); toast(`Weight saved: ${kgText(kg)}`); weighPanel(); } });
}
function logPanel() {
  const by = {}; for (const e of S.log) (by[e.d] ||= []).push(e); const reps = S.log.reduce((a, e) => a + (e.t ? 0 : e.n), 0), sec = S.log.reduce((a, e) => a + (e.t ? e.n : 0), 0), ds = Object.keys(by).sort().reverse().slice(0, 14);
  modal(`${head('Workout log')}<div class="tot"><span><b>${S.log.length}</b>sets</span><span><b>${reps}</b>reps</span><span><b>${Math.round(sec / 60)}</b>timed minutes</span><span><b>${Object.keys(S.days).length}</b>${Object.keys(S.days).length === 1 ? 'day' : 'days'} trained</span></div>${ds.map(d => `<h3>${d === dayKey() ? 'Today' : new Date(d + 'T12:00:00').toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>${by[d].map(e => `<div class="lg"><b>${esc(e.x)}</b><span>${amount(e.n, { time: e.t })}${e.w ? `, ${kgText(e.w)}` : ''}</span><em>${GN[e.g]} +${e.v.toFixed(1)}</em></div>`).join('')}`).join('') || '<p>Nothing here yet. Your first real set will show up on this page.</p>'}<div class="acts"><button data-a="back">Back</button></div>`, { x: close, back: () => trainPanel() });
}
const bodyAt = a => { P.set(a[0], a[1], a[2]); ry = a[3]; hero.root.rotation.y = ry; };
function startReal(g, l, p) {
  const x = { ...exOf(g, l) }, st = x.st, gym = S.place === 'gym', spot = x.on && W3.PARKAT[x.on], out = PLACES[S.place].out, away = here() !== S.place, back = T?.back || rest?.back || (away && !Q?.def.steps[Q.i].time ? [out[0], .15, out[1], 0] : [P.x, P.y, P.z, ry]); rest = null; if (away) blink(); if (p?.segs) Object.assign(x, { segs: p.segs, n: p.title, need: x.need }); x.warm = p?.warm; x.gx = p?.gx || 1; if (x.kg) x.w = loadOf(g, l);
  T = { real: 1, g, l, x, st: gym ? st : { id: x.path ? 'path' : S.place === 'park' ? 'park' : 'mat', x: spot?.[0], z: spot?.[1] }, i: l, amt: p ? doing(p) : targetOf(g, l), f: p?.f || 1, p, seg: 0, phase: 'demo', e: x.from || 0, half: 0, u: 0, n: 0, sec: 0, clock: 0, pace: 1, back };
  mode = 'train'; flexT = 0; pump = Math.min(pump, .4); if (gym) { bodyAt([st.x - (st.id === 'bench' ? .37 : 0), st.y ?? .15, st.z, st.ry]); if (st.barbell) { hero.root.add(st.barbell); st.barbell.rotation.set(0, 0, 0); st.barbell.load(x.w > 60 ? 3 : x.w > 25 ? 2 : 1); } } else if (x.path) { const at = lapAt(T.lap = lapNear()); bodyAt([at[0], .15, at[1], at[2]]); }
  else if (spot) bodyAt([spot[0] + (x.dx || 0) + (x.on === 'mat' ? .25 : 0), .15, spot[1], x.ry || 0]);
  else { const m = W.homeMat; if (x.prop === 'wall') bodyAt([W3.HOME.x1 - .36 - .64 * hero.root.scale.x, .15, 14.6, Math.PI / 2]); else bodyAt([m[0] - (x.floor ? .5 : 0), .15, m[1], Math.PI / 2]); }
  hands(!gym && x.dbs ? x.dbs < 1 ? 'bottle' : 'bag' : ''); const db = gym && x.db && clamp(.65 + x.w * .025, .7, 1.4); dbs.forEach(d => { d.visible = !!db; if (db) d.scale.setScalar(db); }); if (x.prop === 'chair') hero.root.add(prop('chair'));
  yaw = ry + Math.PI + (x.side ?? .6); pitch = x.floor ? .2 : .1; sideCam = 1; speed = 0; $('#hud').classList.add('training'); $('#coach').hidden = false; $('#prompt').hidden = true; coach();
}
// A quick cut to black hides the trip to another place
function blink() { const f = $('#fade'); f.style.transition = 'none'; f.classList.add('on'); void f.offsetWidth; f.style.transition = ''; requestAnimationFrame(() => mode !== 'busy' && f.classList.remove('on')); }
// The path round the pond, measured in metres from its first corner
const LAPS = W3.PATH.map((a, i) => { const b = W3.PATH[(i + 1) % 4]; return { a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]) }; }), LAP = LAPS.reduce((n, s) => n + s.l, 0);
const onLap = d => { d = ((d % LAP) + LAP) % LAP; for (const s of LAPS) { if (d <= s.l) return [s.a[0] + (s.b[0] - s.a[0]) * d / s.l, s.a[1] + (s.b[1] - s.a[1]) * d / s.l]; d -= s.l; } return LAPS[0].a; };
const lapAt = d => { const a = onLap(d - .9), b = onLap(d + .9); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
const lapNear = () => { let m = 1e9, k = LAP * .75; if (here() !== 'park' && !(P.x > -52 && P.x < -8 && P.z > 9 && P.z < 52)) return LAPS[0].l + LAPS[1].l + 14; for (let d = 0; d < LAP; d += .5) { const p = onLap(d), q = Math.hypot(p[0] - P.x, p[1] - P.z); if (q < m) { m = q; k = d; } } return k; };
function coach() {
  const { x, g, amt, phase } = T, c = $('#coach'), p = T.p, step = plan ? `<small>${p.segs ? GN[g] : p.warm ? 'Warm-up' : `${GN[g]}, set ${p.set} of ${p.of}`}</small><div class="wbar" role="img" aria-label="Step ${plan.i + 1} of ${plan.list.length}">${plan.list.map((q, i) => `<i class="${i < plan.i ? 'on' : i === plan.i ? 'now' : ''}"></i>`).join('')}</div>` : `<small>${GN[g]}, extra set</small>`, wt = x.w ? `<div class="amt wt"><button data-c="lighter" aria-label="Lighter">-</button><b>${kgText(x.w)}<span>${x.db ? 'each hand' : x.bar ? 'with the bar' : 'on the machine'}</span></b><button data-c="heavier" aria-label="Heavier">+</button></div>` : '';
  if (phase === 'demo') c.innerHTML = `${step}<h2>${x.n}</h2>${x.segs ? `<p>${segText(x.segs)}. A voice tells you when to run and when to walk.</p>` : ''}<ol>${x.cue.map(t => `<li>${t}</li>`).join('')}</ol><p>${x.w ? 'Pick a weight that leaves 2 or 3 clean reps in you.' : `Needs: ${x.need.toLowerCase()}.`}</p>${wt}<div class="amt"${x.segs ? ' hidden' : ''}><button data-c="less" aria-label="Fewer">-</button><b>${amount(amt, x)}</b><button data-c="more" aria-label="More">+</button></div><div class="acts"><button class="big" data-c="ready">I am ready</button><button data-c="quit">Leave</button></div>`;
  else if (phase === 'done') c.innerHTML = `${step}<h2>${x.time ? 'How long did you really keep going?' : 'How many did you really do?'}</h2><p>Only real ones make you stronger.</p>${x.w ? wt : ''}<div class="amt"><button data-c="less" aria-label="Fewer">-</button><b>${amount(T.did, x)}</b><button data-c="more" aria-label="More">+</button></div>${plan && T.p.set < T.p.of || x.warm ? '' : `<h3>How did it feel?</h3><div class="seg">${[['easy', 'Easy'], ['good', 'Just right'], ['hard', 'Too hard']].map(([k, n]) => `<button class="${T.feel === k ? 'on' : ''}" data-c="feel" data-v="${k}">${n}</button>`).join('')}</div>`}<div class="acts"><button class="big" data-c="log">${T.did ? `Log ${amount(T.did, x)}` : 'Log nothing'}</button></div>`;
  else c.innerHTML = `${step}<h2>${x.n}</h2><div id="cnum" aria-live="off"></div><div id="cword"></div><div class="cbar"><i id="cbar"></i></div><div class="acts"><button class="big" data-c="pause">${phase === 'pause' ? 'Go on' : 'Pause'}</button><button data-c="stop">Finish here</button></div><div class="acts">${x.time ? '' : `<button data-c="slow">Slower</button><button data-c="fast">Faster</button>`}<button data-c="voice">${voice.on ? 'Voice on' : 'Voice off'}</button></div>`;
  paint();
}
const clock = n => { n = Math.max(0, Math.ceil(n)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
function paint() {
  if (!T || !$('#cnum')) return; const { x } = T, p = T.phase === 'pause' ? T.was : T.phase; let n, w, k;
  if (p === 'count') { n = Math.ceil(T.cd); w = 'Get into position'; k = 0; } else if (x.time) { if (x.segs) { let a = 0, i = 0; while (i < x.segs.length - 1 && T.sec >= a + x.segs[i][1]) a += x.segs[i++][1]; const left = x.segs[i][1] - (T.sec - a), nx = x.segs[i + 1]; n = clock(left); w = `${x.segs[i][0]}${nx ? `. Then ${nx[0].toLowerCase()} ${clock(nx[1])}` : ''}`; } else { const left = Math.max(0, Math.ceil(T.amt - T.sec)); n = left > 99 ? clock(left) : left; w = 'Keep going'; } k = T.sec / T.amt; } else { n = T.n; const dn = (T.half === 0) === !x.from; w = x.from ? T.half ? 'Lower slowly' : 'Lift' : dn ? 'Down' : 'Up'; k = (T.n + (T.half + T.u) / 2) / T.amt; }
  if (T.phase === 'pause') w = 'Paused'; const cn = $('#cnum'); if (cn.textContent !== String(n)) { cn.textContent = n; cn.classList.toggle('clk', String(n).includes(':')); } const cw = $('#cword'), txt = p === 'go' && !x.time ? `${w}. ${T.n} of ${T.amt}` : w; if (cw.textContent !== txt) cw.textContent = txt; $('#cbar').style.transform = `scaleX(${clamp(k, 0, 1)})`;
}
$('#coach').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !T?.real) return; b.blur(); audio.start(); sfx.ui(); coachDo(b.dataset.c, b.dataset.v); });
function coachDo(c, v) {
  const x = T.x, d = x.segs ? 60 : x.time ? x.amt >= 120 || T.amt >= 120 ? 30 : 5 : 1;
  if (c === 'less' || c === 'more') { const s = c === 'more' ? d : -d; if (T.phase === 'demo') { T.amt = clamp(T.amt + s, x.time ? 5 : 1, x.time ? 1800 : 50); if (!x.warm) S.tgt[keyOf(T.g, T.l)] = Math.round(T.amt / T.f); } else T.did = clamp(T.did + s, 0, T.cap); coach(); }
  else if (c === 'lighter' || c === 'heavier') { const st = loadStep(x); x.w = Math.max(x.bar ? 10 : st, x.w + (c === 'heavier' ? st : -st)); S.load[keyOf(T.g, T.l)] = x.w; T.st.barbell?.load(x.w > 60 ? 3 : x.w > 25 ? 2 : 1); coach(); }
  else if (c === 'ready') { Object.assign(T, { phase: 'count', cd: 5, e: x.from || 0, half: 0, u: 0, n: 0, sec: 0 }); awake.on(); voice.say(T.p?.set > 1 ? `Set ${T.p.set}. Get into position.` : `${x.n}. ${x.segs ? '' : amount(T.amt, x) + '. '}Get into position.`); coach(); }
  else if (c === 'pause') { if (T.phase === 'pause') T.phase = T.was; else { T.was = T.phase; T.phase = 'pause'; } coach(); }
  else if (c === 'stop') finishReal(); else if (c === 'slow' || c === 'fast') { T.pace = clamp(T.pace * (c === 'fast' ? 1.15 : 1 / 1.15), .5, 1.6); toast(`Pace ${Math.round(T.pace * 100)}%`); }
  else if (c === 'voice') { voice.on = !voice.on; coach(); } else if (c === 'feel') { T.feel = v; coach(); } else if (c === 'log') logReal(); else if (c === 'quit') quitReal();
}
function finishReal() { if (T.phase === 'pause') T.phase = T.was; const x = T.x; if (T.phase === 'count') return quitReal(); T.did = x.time ? Math.round(T.sec) : T.n; T.cap = T.did + (x.segs ? 600 : x.time ? 5 : 3); T.phase = 'done'; T.e = x.from || 0; T.feel = 'good'; sfx.win(); voice.say('Nice work.'); awake.off(); coach(); }
// Each half of a rep eases in and out, so the picture is easy to move along with
function realStep(dt) {
  const x = T.x; if (T.phase === 'pause' || T.phase === 'done') { T.clock += T.phase === 'done' ? 0 : 0; return; } T.clock += dt;
  if (x.path && T.phase === 'go') { x.v ||= 1.7; T.lap += x.v * dt; const p = lapAt(T.lap), o = ry; P.x = p[0]; P.z = p[1]; ry = p[2]; yaw += Math.atan2(Math.sin(ry - o), Math.cos(ry - o)); ph += gaitRate(x.v) * dt; const sn = Math.floor(ph / Math.PI); if (sn !== stepN) { stepN = sn; sfx.step(x.v > 2.5); } }
  if (T.phase === 'count') { const a = Math.ceil(T.cd); T.cd -= dt; const b = Math.ceil(T.cd); if (b !== a && b > 0 && b < 4) { sfx.good(); voice.say(b); } if (T.cd <= 0) { T.phase = 'go'; T.clock = 0; sfx.perfect(5); voice.say('Go'); } return paint(); }
  if (x.segs) { let a = 0, i = 0; while (i < x.segs.length - 1 && T.sec >= a + x.segs[i][1]) a += x.segs[i++][1]; const run = x.segs[i][0] === 'Run'; if (T.phase === 'go' && i !== T.seg) { T.seg = i; sfx.check(); const m = x.segs[i][1]; voice.say(`${x.segs[i][0]}. ${m < 60 ? m + ' seconds' : m % 60 ? `${Math.floor(m / 60)} minutes ${m % 60}` : `${m / 60} minute${m > 60 ? 's' : ''}`}.`); } x.v = run ? 4.4 : 1.7; if (S.place === 'home') x.ex = run ? 'highknees' : 'march'; }
  const go = T.phase === 'go'; if (go) pump = Math.min(1, pump + dt * .025);
  if (x.time) { if (go) { const a = Math.floor(T.sec); T.sec += dt; const left = T.amt - Math.floor(T.sec); if (Math.floor(T.sec) !== a) { if (x.segs) { } else if (left <= 3 && left > 0) { sfx.good(); voice.say(left); } else if (left === Math.round(T.amt / 2) && T.amt < 200) voice.say('Halfway'); else if (left === 10 && T.amt > 25) voice.say('Ten seconds'); } if (T.sec >= T.amt) { T.sec = T.amt; return finishReal(); } } return paint(); }
  T.u += dt * T.pace / x.t[T.half]; const k = Math.min(1, T.u), q = .5 - .5 * Math.cos(k * Math.PI), out = T.half ? 1 - q : q; T.e = x.from ? 1 - out : out;
  if (T.u >= 1) { T.u = 0; T.half ^= 1; if (!T.half && go) { T.n++; sfx.perfect(Math.min(12, T.n)); voice.say(T.n); if (T.n >= T.amt) return finishReal(); } }
  paint();
}
function tidyReal() { const st = T.st; if (st.barbell) { scene.add(st.barbell); st.barbell.position.set(...st.rest.slice(0, 3)); st.barbell.rotation.set(0, st.rest[3], 0); } dbs.forEach(d => d.visible = false); hands(''); for (const k in PROPS) PROPS[k].removeFromParent(); $('#coach').hidden = true; $('#hud').classList.remove('training'); awake.off(); voice.say(''); T = null; }
function goBack(b) { P.set(b[0], b[1], b[2]); ry = b[3]; yaw = ry; pitch = .2; sideCam = 0; plan = null; rest = null; }
function quitReal() { const b = T.back; tidyReal(); mode = 'play'; goBack(b); hud(); save(); }
function logReal() {
  const { x, g, l, did, feel, back, p } = T, k = keyOf(g, l), amt = T.amt, home = S.place; if (!did) return quitReal();
  const st = T.st; tidyReal(); const v0 = S.mus[g], gear = Object.keys(S.own).reduce((n, i) => n + (ITEMS[i]?.gear?.[g] || 0), 1), gain = Math.min(100 - v0, (home === 'gym' ? 2.2 : GAIN[l] * .75) * x.gx * Math.min(1.3, did / (x.segs || x.warm ? amt : x.amt)) * (x.segs || x.warm ? 1 : fade(g)) * (1 - v0 / 125) * gear * (S.boost ? 1.25 : 1)), d = dayKey();
  if (S.boost) S.boost--; S.mus[g] = v0 + gain; if (!x.warm) { S.sore[g] = (S.sore[g] || 0) + 1; S.today[g] = sore(g) + 1; } S.sets++; const first = !S.days[d]; S.days[d] = (S.days[d] || 0) + 1; S.log.push({ d, x: x.n, g, n: did, t: x.time || 0, v: gain, ...(x.w ? { w: x.w } : {}) }); if (S.log.length > 1500) S.log.shift(); S.min = Math.min(1435, S.min + 10);
  // The plan moves by itself: more reps when it felt easy, then a harder version or more weight, and back down when it was too much
  let tip = ''; if (!x.segs && !x.warm && (!p || p.set === p.of)) { const nd = x.time ? 5 : 2, base = S.tgt[k] || x.amt, top = Math.round(x.amt * (home === 'gym' ? 1.2 : 1.5)); let t = base;
    if (feel === 'easy') { t = base + nd; if (t > top) { if (x.w) { S.load[k] = x.w + loadStep(x); t = Math.round(x.amt * .8); tip = `Next time: ${kgText(S.load[k])} for ${t} reps.`; } else if (home !== 'gym' && l < 2) { S.lv[home + g] = l + 1; t = top; tip = `You outgrew this one. Next time: ${exOf(g, l + 1).n.toLowerCase()}.`; } } }
    else if (feel === 'hard') { t = Math.max(x.time ? 10 : 3, base - (x.time ? 5 : 1)); if (t < x.amt * .65) { if (x.w && x.w > (x.bar ? 10 : loadStep(x))) { S.load[k] = Math.max(x.bar ? 10 : loadStep(x), x.w - loadStep(x)); t = x.amt; tip = `Next time a little lighter: ${kgText(S.load[k])}.`; } else if (home !== 'gym' && l) { S.lv[home + g] = l - 1; t = x.amt; tip = `Next time the easier one: ${exOf(g, l - 1).n.toLowerCase()}.`; } } }
    S.tgt[k] = t; if (x.w && !S.load[k]) S.load[k] = x.w; tip ||= t === base ? 'Same again next time.' : `Next time: ${amount(t, x)}.`; }
  const A = S.prog, nx = plan && plan.list[plan.i + 1], last = plan && !nx; if (plan) { plan.sets++; plan.gain += gain; A.at = plan.i + 1; A.part = A.at / plan.list.length; if (last) { A.done[A.i] = d; A.at = 0; } }
  if (st.id === 'path') { } else P.set(st.id === 'mat' ? W.homeMat[0] : st.stand?.[0] ?? st.x, .15, st.id === 'mat' ? W.homeMat[1] : st.id === 'park' ? 46.6 : st.stand?.[1] ?? st.z + (st.id === 'run' ? -1.7 : st.id === 'squat' ? 1.9 : .9)); pump = 1; flexT = 999; flexI++; sideCam = 1; ry = 0; yaw = Math.PI + .3; pitch = .06; rest = { t: p?.rest || (p ? 20 : REST), back, auto: !!nx }; sfx.win(); ev('set'); setTimeout(() => ev('group', g), 0);
  const leave = () => { const b = rest?.back || back; close(); goBack(b); }, sn = streak(S.days), nd = nx && exOf(nx.g, nx.l), up = last && ahead(A, 3).slice(1).find(q => q.k !== 'r');
  modal(`<h2>${last ? 'Workout done' : 'Set logged'}</h2><p>${last ? `${plan.list.length > 1 ? `${plan.sets - 1} sets today` : amount(did, x)}. That was you, not just your character.` : `${x.n}: ${amount(did, x)}${x.w ? `, ${kgText(x.w)}` : ''}`}</p><div class="delta">${last ? `+${plan.gain.toFixed(1)} strength` : `${GN[g]} +${gain.toFixed(1)}`}</div>${last ? '' : `<div class="mus"><div><span>${GN[g]}</span><span class="g"><u style="transform:scaleX(${S.mus[g] / 100})"></u><i style="transform:scaleX(${v0 / 100})"></i></span><em>${S.mus[g].toFixed(0)}</em></div></div>`}<p class="sm">${first && sn > 1 ? `${sn} days in a row. ` : ''}${tip}</p>${last ? `<div class="nextup"><span>Next training day</span><b>${up ? up.name : 'After your rest'}</b></div>` : nx ? `<div class="rest"><b id="restn">${rest.t}</b><span>Rest and breathe. Next: ${nx.set > 1 ? `set ${nx.set} of ${nx.of}` : `${nd.n}, ${nx.of > 1 ? `${nx.of} sets` : amount(doing(nx), nd)}`}</span></div>` : ''}<div class="acts">${nx ? '<button class="big" data-a="next">Skip rest</button><button data-a="more">+30 s</button>' : last ? '<button class="big" data-a="x">Continue</button>' : '<button class="big" data-a="again">Another set</button>'}<button data-a="${last ? 'log' : 'x'}">${last ? 'Workout log' : nx ? 'Stop here' : 'Back to town'}</button></div>`,
    { x: leave, log: () => { leave(); logPanel(); }, more: () => { rest.t = Math.max(0, rest.t) + 30; $('#restn').textContent = Math.ceil(rest.t); }, again: () => { const b = rest.back; close(); rest = { back: b }; startReal(g, l); }, next: () => { const q = plan, b = rest.back; close(); plan = q; plan.i++; rest = { back: b }; runStep(); } }, 'side'); hud(); save();
}
// Muscles recover and grow on real days, not on game nights
function rollover() {
  if (S.prog) { const t = sync(S.prog); if (t) toast(t); }
  const d = dayKey(); if (S.real === d) return; const n = Math.max(0, daysBetween(S.real || d, d)); let grew = 0; for (const g of ALL) { if (S.today[g]) { const a = Math.min(3, S.today[g]) * (S.protein ? .8 : .45) * (1 - S.mus[g] / 125); S.mus[g] = Math.min(100, S.mus[g] + a); grew += a; } S.sore[g] = Math.max(0, (S.sore[g] || 0) - n * (S.own.roller ? 8 : 4)); }
  S.today = {}; S.protein = 0; S.energy = maxE(); S.min = 420; S.real = d; S.day = daysBetween(S.start, d) + 1; toast(grew ? `New day. Yesterday's training settled in: +${grew.toFixed(1)}` : 'New day. Ready for a set?'); save();
}

function beginSet(st, i, o = {}) {
  const t = TIERS[i]; if (!o.job) S.energy -= t.cost; else S.energy = Math.max(0, S.energy - 6);
  T = { st, t, i, rep: 0, reps: o.reps, phase: 'down', k: 0, e: 0, res: [], job: o.job, wait: .7 }; mode = 'train'; P.set(st.x, st.y ?? .15, st.z); if (st.id === 'bench') P.x -= .37; ry = st.ry; speed = 0; hero.root.rotation.y = ry;
  yaw = ry + Math.PI + (st.id === 'job' && !st.bar ? 2.35 : st.id === 'bench' || st.id === 'situp' ? 1 : .62); pitch = .16;
  if (st.barbell) { hero.root.add(st.barbell); st.barbell.rotation.set(0, 0, 0); st.barbell.load(t.load); } if (st.id === 'curl') dbs.forEach(d => { d.visible = true; d.scale.setScalar(.8 + i * .25); });
  $('#rep').hidden = false; $('#prompt').hidden = true; $('#rep [data-k]').textContent = 'Rack it'; $('#repname').textContent = T.job ? 'Lift!' : `${st.name}, ${(st.id === 'run' ? ['jog', 'run', 'sprint'][i] : t.n.toLowerCase())}`; $('#rephint').innerHTML = touch ? 'Tap anywhere in the green zone' : '<kbd>E</kbd> or <kbd>Space</kbd> in the green zone';
  const z1 = .94, z0 = z1 - t.zone; Object.assign($('#zone').style, { left: z0 * 100 + '%', width: t.zone * 100 + '%' }); Object.assign($('#best').style, { left: (z0 + t.zone * .3) * 100 + '%', width: t.zone * 40 + '%' }); repHud();
}
const repHud = () => { $('#repcount').textContent = `${T.st.id === 'grab' ? 'Pull' : 'Rep'} ${Math.min(T.rep + 1, T.reps)} of ${T.reps}`; };
function lift() {
  if (!T || T.real || T.phase !== 'down' || T.wait > 0) return; const z1 = .94, z0 = z1 - T.t.zone, k = T.k;
  let q; if (k < z0) { if (k < .15) return; q = 0; call('Too early'); } else if (k > z1) { q = 0; call('Too late'); } else if (k > z0 + T.t.zone * .3 && k < z0 + T.t.zone * .7) { q = 1; call('Perfect!'); } else { q = .7; call('Good'); }
  score(q);
}
function score(q) { T.res.push(q); T.phase = 'up'; T.from = T.e; T.u = 0; T.q = q; T.streak = q === 1 ? (T.streak || 0) + 1 : 0; q === 1 ? sfx.perfect(Math.min(12, T.streak * 2)) : q ? sfx.good() : sfx.miss(); }
function trainStep(dt) {
  if (T.real) return realStep(dt);
  if (T.wait > 0) { T.wait -= dt; } else if (T.phase === 'down') { T.k += dt / T.t.time; if (T.k >= 1) { T.k = 1; call('Missed'); score(0); } T.e = T.k; }
  else { T.u += dt / (T.q ? .55 : 1.05); T.e = T.from * (1 - Math.min(1, T.u) ** 1.4 * (T.q ? 1 : 1)) + (T.q ? 0 : Math.sin(time * 40) * .012 * (1 - T.u)); if (T.u >= 1) { T.rep++; if (!T.job || T.st.bar) sfx.clank(); if (T.rep >= T.reps) return endSet(); T.phase = 'down'; T.k = 0; T.e = 0; repHud(); } }
  $('#mark').style.left = (T.phase === 'down' ? T.k : T.e) * 100 + '%'; pump = Math.min(1, pump + dt * .03);
}
function stopSet() { const st = T.st; if (st.barbell) { if (st.rest) { scene.add(st.barbell); st.barbell.position.set(...st.rest.slice(0, 3)); st.barbell.rotation.set(0, st.rest[3], 0); } else st.barbell.removeFromParent(); } dbs.forEach(d => d.visible = false); $('#rep').hidden = true; if (st.stand) P.set(st.stand[0], .15, st.stand[1]); else if (st.id === 'run') P.set(st.x, .15, st.z - 1.7); else if (st.id === 'pull') P.z = st.z + .9; else if (st.id === 'squat') P.z = st.z + 1.9; mode = 'play'; T = null; }
function endSet() {
  const { res, job } = T, q = res.reduce((a, b) => a + b, 0) / res.length; stopSet();
  if (q >= .55) return job(); sfx.fail(); toast(finn?.st === 'held' ? 'Finn wriggled free. Catch up and hold on in the green zone' : 'Not enough clean reps. Try the lift again.');
}
function sleep() {
  modal(`${head('Home')}<p>Rest until 7:00? It refills your energy for sprinting and jobs. Muscles recover on real days, so come back tomorrow for those.</p><div class="acts"><button class="big" data-a="z">Rest</button></div>`, { x: close, z: () => { $('#modal').hidden = true; mode = 'busy'; $('#fade').classList.add('on'); sfx.sleep(); setTimeout(() => {
    S.min = 420; S.energy = maxE(); pump = 0; ry = Math.PI; yaw = Math.PI; mode = 'play'; $('#fade').classList.remove('on'); toast('Good morning. Energy is full'); ev('sleep'); hud(); save(); }, 1300); } });
}

// ---------- missions ----------
let Q = null, finn = null, copCar = null; const lacking = q => Object.keys(q.need).filter(g => S.mus[g] < q.need[g]), open = q => !S.done[q.id] && (!q.after || S.done[q.after]) && Q?.def !== q;
const jobFor = f => { const L = QUESTS.filter(f); return L.find(q => !lacking(q).length) || L[0]; }; // a job you can do now comes first
// What the special missions in jobs.js may touch
let J = null; const jobCtx = () => ({
  scene, P, sfx, call, toast, tag, hud, npcs, next: () => nextStep(), fail: (t, big) => fail(t, big), get Q() { return Q; }, get S() { return S; }, get hold() { return hold; }, get narrow() { return vw <= 700; },
  give: (m, y, z) => give(m, y, z), release: () => { hold?.removeFromParent(); hold = null; }, energy: v => { S.energy = Math.max(S.energy, v); }, place: (x, z, r) => { P.set(x, W3.groundAt(x, z, 1 + W3.height(x, z)), z); ry = yaw = r; speed = stick.x = stick.y = 0; pitch = .2; }, view: (a, b) => { yaw = a; pitch = b; },
  bar: v => { $('#quest .timer i').style.transform = `scaleX(${v})`; },
  rope: (v, t, k) => { const e = $('#rep'); if (v === undefined) { if (e.classList.contains('tug')) { e.classList.remove('tug'); e.hidden = true; } return; } if (!e.classList.contains('tug')) { e.classList.add('tug'); e.hidden = false; $('#repcount').textContent = 'vs Bolt'; $('#rep [data-k]').textContent = 'Let go'; $('#rephint').innerHTML = touch ? 'Tap anywhere, fast, on green' : 'Tap <kbd>E</kbd> fast on green'; } $('#repname').textContent = t; e.dataset.k = k; $('#mark').style.left = clamp(v, 0, 1) * 100 + '%'; },
});
function startQuest(def) { Q = { def, i: -1, n: 0, objs: [], groups: {} }; nextStep(); }
const dropObjs = () => { J.drop(); for (const o of Q.objs) { o.m.removeFromParent(); if (o.m.userData.wheels) o.m.traverse(q => q.geometry?.dispose()); const i = dyn.indexOf(o.c); if (i >= 0) dyn.splice(i, 1); if (o.b) W3.boxes.splice(W3.boxes.indexOf(o.b), 1); } Q.objs = []; if (hold) { hold.removeFromParent(); hold = null; } };
function nextStep() {
  dropObjs(); Q.i++; Q.n = 0; const s = Q.def.steps[Q.i]; if (!s) return finish(); Q.time = s.time || 0;
  if (s.t === 'checks' && s.parcel) give(W3.parcel(), 1.0, .36);
  if (s.t === 'carry') { Q.pile = []; for (let i = 0; i < s.c; i++) { const m = s.obj === 'crate' ? W3.crate() : W3.boulder(.32, '#6f7a82'); const x = s.from[0] + (s.obj === 'crate' ? (i % 2) * .7 - .3 : i * .8 - .8), y = W3.height(...s.from) + (s.obj === 'crate' ? .02 + (i >> 1) * .48 : .3); m.position.set(x, y, s.from[1]); scene.add(m); Q.objs.push({ m }); Q.pile.push(m); }
    if (s.obj === 'crate' && !s.noTruck) { const t = car('#3a86c8', 'truck'); t.position.set(-23, 0, -57.6); t.rotation.y = -Math.PI / 2; scene.add(t); Q.objs.push({ m: t, b: W3.solid(-23.2, -57.6, 5.8, 2.2, 0, 2.6) }); } }
  if (s.t === 'push') s.at.forEach((a, i) => { const taxi = s.obj === 'taxi', m = taxi ? car('#ffc53d', 'taxi') : W3.boulder(); m.position.set(a[0], taxi ? 0 : 1, a[1]); if (taxi) m.rotation.y = Math.PI; scene.add(m); const o = { m, taxi, to: s.to[i], r: taxi ? 0 : 1.05 }; if (taxi) o.b = W3.solid(a[0], a[1], 1.9, 4.3, 0, 1.6); else { o.c = { x: a[0], z: a[1], r: 1.05, y1: 2 }; dyn.push(o.c); const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .08, 28), new THREE.MeshStandardMaterial({ color: '#ff5a4e' })); pad.position.set(s.to[i][0], .06, s.to[i][1]); scene.add(pad); Q.objs.push({ m: pad, pad: 1 }); } Q.objs.push(o); });
  if (s.t === 'collect') s.pts.forEach(p => { const m = findable(s.obj); m.position.set(p[0], W3.height(p[0], p[1]) + .02, p[1]); m.rotation.y = Math.random() * 6; scene.add(m); Q.objs.push({ m, pick: p }); });
  J.start(s); if (s.t === 'chase') setFinn(s); if (s.bag) give(sack(), 1.02, .36);
  if (s.bar) { const b = W3.barbell(); b.load(3); b.position.set(s.at[0], .95, s.at[1] - .4); scene.add(b); Q.objs.push({ m: b }); Q.bar = b; }
  hud();
}
// Small things to find on the ground in collect jobs
function findable(kind) {
  const g = new THREE.Group(), M = (c, e = .25) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: .6 }), add = (geo, c, x, y, z, e) => { const m = new THREE.Mesh(geo, M(c, e)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (kind === 'mushroom') { add(new THREE.CylinderGeometry(.07, .09, .26, 10), '#f3e6cf', 0, .13, 0, .1); add(new THREE.SphereGeometry(.2, 14, 8, 0, 6.29, 0, 1.6), '#e2483d', 0, .25, 0, .3); for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(.03, 6, 4), '#fffaf0', Math.cos(i * 1.3) * .11, .38 + (i % 2) * .03, Math.sin(i * 1.3) * .11, .2); }
  else if (kind === 'litter') { add(new THREE.CylinderGeometry(.07, .07, .3, 10), '#4fb3e8', 0, .07, 0, .3).rotation.z = Math.PI / 2; add(new THREE.BoxGeometry(.2, .03, .26), '#ffc53d', .2, .015, .12, .2); }
  else { const c = add(new THREE.ConeGeometry(.17, .32, 9), '#ffb59a', 0, .09, 0, .3); c.rotation.x = Math.PI / 2.3; add(new THREE.SphereGeometry(.06, 8, 6), '#fffaf0', 0, .05, .14, .2); }
  return g;
}
const give = (m, y, z) => { hold = m; m.position.set(0, y, z).sub(restOf('chest')); hero.b('chest').add(m); }; // the box sits on the chest, same as the hands
function fail(t, big) { dropObjs(); sfx.fail(); call(big || Q.def.id === 'thief' && !big ? big || 'Got away' : 'Out of time'); if (finn) finn.st = 'gone'; toast(t); const npc = Q.def.by; Q = null; hud(); }
// Points at the next thing the money can buy
function spendTip() { const L = []; for (const k in DECOR) for (const i in DECOR[k][3]) if (!ownsDeco(k, i)) L.push([priceOf(k, i), DECOR[k][3][i][0], 'Home goods, next to your flat']); for (const [k, i] of Object.entries(ITEMS)) if (i.shop && i.shop !== 'food' && !S.own[k]) L.push([i.price, i.n, i.shop === 'gear' ? 'Iron Supply' : 'Street Fit']); L.sort((a, b) => b[0] - a[0]); const q = L.find(x => x[0] <= S.money) || L[L.length - 1]; return q ? `<p class="sm">You have $${S.money}. ${q[0] <= S.money ? 'That is enough for' : `Save $${q[0] - S.money} more for`}: <b>${q[1]}</b>, $${q[0]}, at ${q[2]}.</p>` : ''; }
function finish() {
  const d = Q.def; Q = null; S.money += d.pay; let dxAll = 0; if (d.daily) { const t = todayDx(); if (!t.done.includes(d.id)) t.done.push(d.id); if (t.done.length === t.ids.length && !t.bonus) { t.bonus = 1; S.money += 50; dxAll = 1; } } if (d.again) S.again[d.id] = dayKey(); else if (!d.repeat) S.done[d.id] = dayKey(); flatKit.set('shelf', homeOf('shelf'), cups()); sfx.win(); sfx.cash(); const c = NPCS[d.by];
  if (d.id === 'final') { S.own.gold = 1; S.extra.gold = true; dress(); confetti(); } if (d.id === 'tree') clearTree(); if (d.id === 'final') makeStatue();
  modal(`<h2>${esc(d.n)}: done</h2><div class="delta">+$${d.pay}${dxAll ? ' +$50 bonus' : ''}</div><div class="say"><b>${d.thanks || c.n}</b><p>${d.end}${dxAll ? ' That is all three runs today. Here is a $50 bonus.' : d.daily ? ` ${todayDx().ids.length - todayDx().done.length} more explore runs left today.` : ''}</p></div>${spendTip()}<div class="acts"><button class="big" data-a="x">Continue</button></div>`, { x: close }); flexT = 0; hud(); save();
}
function ev(name, g) { if (!Q) return; const s = Q.def.steps[Q.i]; if (s.t !== 'ev' || s.ev !== name && !(s.ev === 'group' && name === 'group')) return; if (name === 'group') { Q.groups[g] = 1; Q.n = Object.keys(Q.groups).length; } else Q.n++; if (name === 'set' && Q.def.id === 'first') Q.groups = {}; if (Q.n >= s.c) { sfx.check(); setTimeout(() => Q && nextStep(), 0); } hud(); }
function target() { if (!Q) return null; const s = Q.def.steps[Q.i], v = a => V3(a[0], 0, a[1]); if (s.t === 'talk') { const n = npcs.find(n => n.id === s.npc); return V3(n.x, 0, n.z); } if (s.t === 'checks') return v(s.pts[Q.n]); if (s.t === 'carry') return v(hold ? s.to : s.from); if (s.t === 'push') { const o = Q.objs.find(o => o.to && !o.done); return o && v(Math.hypot(P.x - o.m.position.x, P.z - o.m.position.z) < 4 ? o.to : [o.m.position.x, o.m.position.z]); } if (s.t === 'lift') return v(s.at); if (s.t === 'chase') return V3(finn.x, 0, finn.z); if (J.has(s.t)) return J.target(); if (s.t === 'collect') { let b = null, bd = 1e9; for (const o of Q.objs) if (o.pick && !o.done) { const d = Math.hypot(P.x - o.pick[0], P.z - o.pick[1]); if (d < bd) { bd = d; b = o.pick; } } return b && v(b); } if (s.t === 'ev') return s.at ? v(s.at) : here() ? null : V3(30, 0, -20); }
function questStep(dt) {
  if (J.has(Q.def.steps[Q.i].t)) { J.step(dt, time); if (!Q) return; }
  const s = Q.def.steps[Q.i]; if (s.time && !(s.t === 'chase' && finn.st === 'wait')) { Q.time -= dt; if (Q.time <= 0) return fail(`Talk to ${NPCS[Q.def.by].n} to try again.`); }
  if (s.t === 'checks') { const p = s.pts[Q.n]; if (Math.hypot(P.x - p[0], P.z - p[1]) < 2.2) { Q.n++; if (Q.def.id === 'bell' && Q.n === s.pts.length) sfx.bell(); else sfx.check(); if (Q.n >= s.pts.length) return nextStep(); call(s.parcel ? 'Delivered' : s.names?.[Q.n - 1] || 'Checkpoint'); hud(); } }
  if (s.t === 'collect') for (const o of Q.objs) { if (!o.pick || o.done) continue; o.m.rotation.y += dt * 1.5; if (Math.hypot(P.x - o.pick[0], P.z - o.pick[1]) < 1.8) { o.done = 1; o.m.removeFromParent(); Q.n++; sfx.check(); if (Q.n >= s.pts.length) return nextStep(); call(s.names?.[Q.n - 1] || 'Found one'); hud(); } }
  if (s.t === 'push') { pushing = Math.max(0, pushing - dt * 5); for (const o of Q.objs) { if (!o.to || o.done) continue; const m = o.m.position; if (Math.hypot(m.x - o.to[0], m.z - o.to[1]) < s.r * .62) { o.done = 1; Q.n++; sfx.check(); call('In place'); if (!o.taxi) { m.x = o.to[0]; m.z = o.to[1]; o.c.x = m.x; o.c.z = m.z; } hud(); if (Q.n >= s.to.length) return nextStep(); } } }
}
// Walking into a pushable object moves it, at a pace set by the player's legs and chest
function pushStep(dx, dz, dt) {
  const s = Q?.def.steps[Q.i]; if (s?.t !== 'push' || !(dx || dz)) return 1;
  for (const o of Q.objs) { if (!o.to || o.done) continue; const m = o.m.position, vx = m.x - P.x, vz = m.z - P.z; const st = .55 + (S.mus.legs + S.mus.chest) / 95;
    if (o.taxi) { if (Math.abs(vx) < 1.1 && Math.abs(vz) < 2.62 && vz * dz > 0 && Math.abs(dz) > .5) { const d = Math.sign(dz) * st * 1.35 * dt; const z0 = m.z; m.z = clamp(m.z + d, -15, 34); roll(o.m, z0 - m.z); o.b.z0 = m.z - 2.15; o.b.z1 = m.z + 2.15; P.z = m.z - Math.sign(dz) * 2.6; pushing = 1; ry = dz > 0 ? 0 : Math.PI; ph += dt * 3; S.energy = Math.max(0, S.energy - dt * .4); if (Math.random() < dt * 3) sfx.grind(); return 0; } }
    else { const d = Math.hypot(vx, vz), nx = vx / d, nz = vz / d; if (d < 1.62 && nx * dx + nz * dz > .5) { const v = st * 1.1 * dt; const t = V3(m.x + nx * v, 0, m.z + nz * v); collide(t, 1.0, o.c); if (Q.def.id === 'quarry' && Math.hypot(t.x - 62, t.z + 152) > 19) { t.x += (62 - t.x) * .02; t.z += (-152 - t.z) * .02; } const mx = t.x - m.x, mz = t.z - m.z; o.m.rotateOnWorldAxis(V3(mz, 0, -mx).normalize(), Math.hypot(mx, mz)); m.x = o.c.x = t.x; m.z = o.c.z = t.z; m.y = W3.height(m.x, m.z) + .98; P.x += mx + dx * dt * .3; P.z += mz + dz * dt * .3; collide(P, .34); pushing = 1; ry = Math.atan2(nx, nz); S.energy = Math.max(0, S.energy - dt * .3); if (Math.random() < dt * 4) sfx.grind(); return 0; } } }
  return 1;
}
function say(npc, lines, then) { let i = 0; const c = NPCS[npc.id]; npc.ry = Math.atan2(P.x - npc.x, P.z - npc.z); npc.talk = 1; ry = npc.ry + Math.PI; yaw = ry + 1.05; pitch = .08; const d = () => modal(`<div class="say"><b>${c.n}</b><p>${lines[i]}</p></div><div class="acts"><button class="big" data-a="x">${i < lines.length - 1 ? 'Next' : 'Continue'}</button></div>`, { x: () => { if (++i < lines.length) d(); else { npc.talk = 0; close(); then?.(); } } }, 'low'); d(); }
// ---------- the thief ----------
// Finn runs the pavements. At every corner he picks the way that leads away from the player, and he slows down as he tires.
const LANE = [-55, -7, 7, 55];
function sack() { const g = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .85 }), a = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), M('#c9a46a')), b = new THREE.Mesh(new THREE.CylinderGeometry(.1, .05, .12, 14), M('#c9a46a')), c = new THREE.Mesh(new THREE.TorusGeometry(.058, .016, 8, 16), M('#ff5a4e')); a.scale.set(1, 1.05, .85); b.position.y = .25; c.position.y = .2; c.rotation.x = Math.PI / 2; g.add(a, b, c); for (const s of [1, -1]) { const l = W3.label('$', .2, .2, { fg: '#0e4a54', size: .9 }); l.position.z = s * .178; if (s < 0) l.rotation.y = Math.PI; g.add(l); } g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function thiefJob(q) {
  const k = HEISTS[S.heist % HEISTS.length], w = W.shops[k.shop], who = NPCS[Object.keys(NPCS).find(i => NPCS[i].shop === k.shop)].n;
  return { ...q, thanks: who, end: k.end, intro: q.again ? `Finn is out again. This time it was ${k.loot.replace(/^my/, 'the')} from ${k.place}. Up for another run?` : `Slippery Finn just grabbed ${k.loot.replace(/^my/, 'the')} from ${k.place}. My car is no use on the pavement. Can you run the thief down?`,
    steps: [{ t: 'chase', time: 75, from: [w.x, w.z], place: k.place, txt: `Find Finn near ${k.place}` }, { t: 'checks', bag: 1, pts: [[w.x, w.z]], txt: `Bring the bag back to ${who}` }] };
}
function setFinn(s) {
  if (!finn) {
    const h = new Human({ sex: 'm', build: 'athletic', height: 'average', skin: '#f3c9a5', hair: 'short', hairColor: '#4a2c1a', face: 'long', eyes: 'narrow', nose: 'long', mouth: 'smile', brow: 'angled', beard: 'none', headwear: 'cap', pattern: 'hoops', accent: '#22262e', tights: 1, type: 0, shirt: '#fffaf0', shorts: '#22262e', shoes: '#ff5a4e', trim: '#22262e' });
    h.setMuscles({ ...Object.fromEntries(GROUPS.map(g => [g, .15])), belly: 0, soft: h.build.soft }); const bag = sack(); bag.position.set(0, .06, -.3); h.b('chest').add(bag); scene.add(h.root); finn = { h, bag, ph: 0 }; const A = new Animator(h); finn.anim = (p, dt) => { A.set(finn.st); A.apply(p, dt); h.blink(dt); };
  }
  const o = LANE.reduce((a, b) => Math.abs(b - s.from[1]) < Math.abs(a - s.from[1]) ? b : a), x = s.from[0] + 2.4, a = [LANE.filter(v => v < x).pop(), o], b = [LANE.find(v => v > x), o];
  Object.assign(finn, { st: 'wait', x, z: o, v: 0, t: 0, dash: 0, ry: 0, cur: 0, a, b, sayT: 0 }); finn.bag.visible = finn.h.root.visible = true; cop(false);
}
const cop = at => { const n = npcs.find(n => n.id === 'vega'), c = NPCS.vega; n.x = at ? at[0] : c.x; n.z = at ? at[1] : c.z; n.y = W3.groundAt(n.x, n.z, 1); n.ry = at ? at[2] : c.ry; return n; };
const shout = t => { finn.txt = t; finn.sayT = 2.4; }, gap = () => Math.hypot(P.x - finn.x, P.z - finn.z);
function corner(from, back) { // best next corner: far from the player, and never past them
  const i = LANE.indexOf(from[0]), j = LANE.indexOf(from[1]); let best, bs = -1e9;
  for (const [p, q] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (LANE[p] === undefined || LANE[q] === undefined) continue; const n = [LANE[p], LANE[q]], l = Math.hypot(n[0] - from[0], n[1] - from[1]), dx = (n[0] - from[0]) / l, dz = (n[1] - from[1]) / l, px = P.x - from[0], pz = P.z - from[1], pl = Math.hypot(px, pz) || 1; const sc = -(dx * px + dz * pz) / pl * 30 + Math.hypot(n[0] - P.x, n[1] - P.z) * .3 - (back && n[0] === back[0] && n[1] === back[1] ? 14 : 0) + Math.random() * 10; if (sc > bs) { bs = sc; best = n; } }
  return best;
}
function grab() {
  const f = finn, dx = f.x - P.x, dz = f.z - P.z, r = Math.atan2(dx, dz), strong = (S.mus.arms + S.mus.back) / 2 >= 30; f.st = 'held'; f.v = 0; f.hold = [P.x, P.z, r]; sfx.good(); keys.clear();
  beginSet({ id: 'grab', ex: 'grab', x: P.x, z: P.z, y: P.y, ry: r }, strong ? 0 : 1, { reps: 4, job: () => { f.st = 'caught'; f.bag.visible = false; sfx.check(); call('Caught!'); const at = [1, -1].map(k => { const o = V3(f.x + Math.cos(r) * 1.2 * k, P.y, f.z - Math.sin(r) * 1.2 * k), c = o.clone(); collide(c, .34); return [o.distanceTo(c), c]; }).sort((a, b) => a[0] - b[0])[0][1], n = cop([at.x, at.z, r + Math.PI]); say(n, ['Got you, Finn! Nice work, that was some run.', `I will take it from here. ${Q.def.steps[1].txt}, would you?`], () => nextStep()); f.cur = f.ry = r + Math.PI; } });
  $('#repname').textContent = 'Hold on!'; $('#rep [data-k]').textContent = 'Let go';
  const room = a => clearRay(V3(P.x, P.y + 1.4, P.z), V3(-Math.sin(a) * .98, .16, -Math.cos(a) * .98), 5); yaw = [r + 1.1, r - 1.1, r + 2.2, r - 2.2, r].map(a => [room(a), a]).reduce((a, b) => b[0] > a[0] + .3 ? b : a)[1];
}
function finnStep(dt) {
  const f = finn; if (copCar) { const on = f && ['run', 'held', 'caught'].includes(f.st), k = Math.floor(time * 5) % 2; copCar.forEach((m, i) => m.emissiveIntensity = on ? (i === k ? 3 : .1) : .15); }
  if (!f || f.st === 'off') return; const d = gap(), s = Q?.def.steps[Q.i];
  if (f.st === 'wait' && mode === 'play' && d < 15) { f.st = 'run'; if (Math.abs(f.a[0] - P.x) > Math.abs(f.b[0] - P.x)) [f.a, f.b] = [f.b, f.a]; f.t = 0; s.txt = 'Catch Finn! Cut corners and sprint'; S.energy = Math.max(S.energy, 45); sfx.siren(); call('Stop, thief!'); shout('You will never catch me!'); hud(); }
  if (f.st === 'held') { const [hx, hz, r] = f.hold; if (!T) { f.st = 'run'; f.dash = 1.5; f.a = [f.x, f.z]; shout('Ha! Too slippery!'); yaw = Math.atan2(f.b[0] - f.x, f.b[1] - f.z); } else { const e = T.e, q = .62 + e * .24; f.x = hx + Math.sin(r) * q; f.z = hz + Math.cos(r) * q; f.ry = r; } }
  if (f.st === 'run' && mode === 'play') {
    f.t += dt; f.dash = Math.max(0, f.dash - dt); let dx = f.b[0] - f.x, dz = f.b[1] - f.z, l = Math.hypot(dx, dz);
    if (l < .3) { const p = f.b; f.b = corner(p, f.a); f.a = p; dx = f.b[0] - f.x; dz = f.b[1] - f.z; l = Math.hypot(dx, dz); }
    else if (!f.dash && d < 8 && d > 1 && ((P.x - f.x) * dx + (P.z - f.z) * dz) / (d * l) > .75) { const on = LANE.includes(f.a[0]) && LANE.includes(f.a[1]); if (on) { [f.a, f.b] = [f.b, f.a]; f.dash = .7; if (Math.random() < .5) shout('Whoa!'); dx = f.b[0] - f.x; dz = f.b[1] - f.z; l = Math.hypot(dx, dz) || 1; } }
    const want = f.dash ? 8.6 : d > 26 ? 4.4 : 7.3 - Math.min(1.9, f.t * .045); f.v += clamp(want - f.v, -9 * dt, 12 * dt); const m = Math.min(l, f.v * dt); f.x += dx / l * m; f.z += dz / l * m; f.ry = Math.atan2(dx, dz); f.ph += gaitRate(Math.max(.1, f.v)) * dt;
    if (d < 1.1 && !f.dash && P.y < 1.2) grab();
  }
  if ((f.st === 'caught' || f.st === 'gone') && (d > 24 || Q && Q.def.id !== 'thief')) { f.st = 'off'; f.h.root.visible = false; cop(false); return; }
  const y = W3.groundAt(f.x, f.z, .6); f.y = (f.y ?? y) + (y - (f.y ?? y)) * Math.min(1, dt * 14); let a = f.ry - f.cur; a = Math.atan2(Math.sin(a), Math.cos(a)); f.cur += a * Math.min(1, dt * 11); f.h.root.position.set(f.x, f.y, f.z); f.h.root.rotation.y = f.cur;
  const p = f.st === 'run' ? gait(f.ph, f.v) : f.st === 'held' ? struggle(time, T?.e || 0) : f.st === 'caught' ? caught(time) : { ...idle(time, .1), head: [0, Math.sin(time * 1.6) * .8, 0] }; f.h.setFist(f.st === 'run'); f.anim(p, dt);
  if (f.sayT > 0) { f.sayT -= dt; if (mode === 'play') tag('finn', V3(f.x, f.y + 2.12, f.z), f.txt, 'say'); }
}
// A finished job can be done once more each real day, for half the pay
function again(id) { if (Q) return null; const q = QUESTS.find(q => q.by === id && AGAIN[q.id] && S.done[q.id] && S.done[q.id] !== dayKey() && S.again[q.id] !== dayKey()); return q ? { ...q, again: 1, pay: q.pay / 2, intro: AGAIN[q.id] } : null; }
// Scout Kai: three explore runs a day, picked from the pool by the date
function todayDx() { const k = dayKey(); if (S.dx?.d !== k || S.dx.v !== 2 && !S.dx.done.length) { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const ids = [], take = pool => { h = (h * 1103515245 + 12345) >>> 0; ids.push(pool.splice(h % pool.length, 1)[0]); }, ex = DAILY.filter(d => dxKind(d) === 'Explore').map(d => d.id), job = DAILY.filter(d => dxKind(d) !== 'Explore').map(d => d.id); take(ex); take(job); take(h % 2 ? ex : job); S.dx = { d: k, v: 2, ids, done: [], bonus: 0 }; } return S.dx; }
const dxKind = d => { const t = new Set(d.steps.map(s => s.t)); return t.size > 1 ? 'Mixed' : t.has('collect') ? 'Search' : t.has('carry') ? 'Haul' : t.has('push') ? 'Push' : t.has('lift') ? 'Lift' : t.has('talk') ? 'Errand' : d.steps[0].time ? 'Race' : 'Explore'; };
const dxLeft = () => { const t = todayDx(); return t.ids.length - t.done.length; };
function scoutPanel(npc) {
  const c = NPCS[npc.id]; if (Q) return say(npc, Q.def.by === 'kai' ? [Q.def.steps[Q.i].txt + '. Follow the beacon.'] : [`Finish "${Q.def.n}" first, then come explore with me.`]);
  const t = todayDx(), list = t.ids.map(id => DAILY.find(d => d.id === id)); npc.ry = Math.atan2(P.x - npc.x, P.z - npc.z); npc.talk = 1; ry = npc.ry + Math.PI; yaw = ry + 1.05; pitch = .08; const x = () => { npc.talk = 0; close(); }, A = { x };
  const rows = list.map((d, i) => { const done = t.done.includes(d.id), no = lacking(d); A['d' + i] = () => { x(); startQuest({ ...d, by: 'kai', daily: 1, repeat: 1 }); }; return `<div class="dx"><b>${esc(d.n)}${done ? ' ✓' : ''}</b> <em class="kind">${dxKind(d)}</em><p>${esc(d.intro)}</p><div class="need">${Object.entries(d.need).map(([g, v]) => `<span class="${S.mus[g] < v ? 'no' : ''}">${GN[g]} ${Math.floor(S.mus[g])} / ${v}</span>`).join('')}<span>${d.steps.some(s => s.time) ? `${d.steps.find(s => s.time).time} s limit` : 'No time limit'}</span><span>Pays $${d.pay}</span></div><div class="acts"><button class="${done || no.length ? '' : 'big'}" data-a="d${i}" ${done || no.length ? 'disabled' : ''}>${done ? 'Done today' : no.length ? 'Train first' : 'Go explore'}</button></div></div>`; }).join('');
  modal(`<div class="say"><b>${c.n}</b><p>${dxLeft() ? 'Three new explore runs every day. Finish all three for a $50 bonus.' : 'All three done today. New runs tomorrow!'}</p></div>${rows}<div class="acts"><button data-a="x">Not now</button></div>`, A, 'low');
}
function talkTo(npc) {
  const c = NPCS[npc.id], s = Q?.def.steps[Q.i]; if (s?.t === 'talk' && s.npc === npc.id) return say(npc, s.say, () => { sfx.check(); nextStep(); });
  if (c.shop) return shopPanel(c.shop); if (npc.id === 'kai') return scoutPanel(npc); if (npc.id === 'coach' && !Q) return say(npc, [c.lines[npc.li++ % c.lines.length]], () => trainPanel());
  let q = jobFor(q => q.by === npc.id && open(q)) || again(npc.id); if (!q && npc.id === 'dana' && S.done.parcel && !Q) { q = SHIFT; const st = [...STOPS].sort(() => Math.random() - .5).slice(0, 3); let L = 0, a = [36, 8]; for (const p of st) { L += Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]); a = p; } q.steps[0].pts = st; q.steps[0].time = Math.round(L / 4 + 12); }
  if (q?.id === 'thief') q = thiefJob(q);
  if (q && !Q) { const no = lacking(q); npc.ry = Math.atan2(P.x - npc.x, P.z - npc.z); npc.talk = 1; ry = npc.ry + Math.PI; yaw = ry + 1.05; pitch = .08; const x = () => { npc.talk = 0; close(); };
    return modal(`<div class="say"><b>${c.n}</b><p>${q.intro || 'Three more parcels, fresh off the van. Want the shift?'}</p></div><div class="need">${Object.entries(q.need).map(([g, v]) => `<span class="${S.mus[g] < v ? 'no' : ''}">${GN[g]} ${Math.floor(S.mus[g])} / ${v}</span>`).join('')}<span>Pays $${q.pay}</span></div>${no.length ? `<p>Not strong enough yet. Do some real ${no.map(g => GN[g].toLowerCase()).join(', ')} sets and come back.</p>` : ''}<div class="acts"><button class="big" data-a="ok" ${no.length ? 'disabled' : ''}>Take the job</button><button data-a="x">Not now</button></div>`, { x, ok: () => { x(); startQuest(q); if (q.id === 'thief') S.heist++; } }, 'low'); }
  if (Q && Q.def.by === npc.id) return say(npc, [Q.def.steps[Q.i].txt + '. You can do it.']);
  if (Q && q) return say(npc, [`Finish "${Q.def.n}" first, then come see me.`]);
  if (QUESTS.some(q => q.by === npc.id && !S.done[q.id] && q.id !== 'first')) return say(npc, ['I may have a job for you soon. Help the others in town first.']);
  say(npc, [(c.lines || ['Hey.'])[npc.li++ % (c.lines?.length || 1)]]);
}
function clearTree() { if (!treeObj) return; W3.boxes.splice(W3.boxes.indexOf(treeBox), 1); treeObj.rotation.y = 1.45; treeObj.position.set(9, .3, -101); }
function makeStatue() { if (statue) return; const g = new THREE.MeshStandardMaterial({ color: '#d9a01c', metalness: .35, roughness: .32 }); statue = new Human({ ...S.look, type: S.top, shirt: '#d9a01c', shorts: '#b98212', trim: '#f2c65a', accent: '#f2c65a' }, true); statue.setMuscles(Object.fromEntries(GROUPS.map(k => [k, m01(S.mus[k])]))); statue.root.traverse(o => { if (o.isMesh && !statue.cloth.includes(o) && o.material.side !== THREE.BackSide) o.material = g; }); statue.root.scale.setScalar(1.7); statue.root.position.set(...W.statue); statue.root.rotation.y = Math.PI * .75; new Animator(statue).apply(FLEX[0](0)); scene.add(statue.root); }
let conf = null; function confetti() { const n = 260, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), c = new THREE.Color(); conf = { m, t: 0, p: [...Array(n)].map((_, i) => { m.setColorAt(i, c.set(['#ff5a4e', '#ffc53d', '#12b5b0', '#fff'][i % 4])); return [P.x + (Math.random() - .5) * 12, P.y + 4 + Math.random() * 9, P.z + (Math.random() - .5) * 9, Math.random() * 6]; }) }; m.frustumCulled = false; scene.add(m); }

// ---------- interactions ----------
let near = null;
function findNear() {
  const L = []; const add = (x, z, r, label, act, pr = 0) => { const d = Math.hypot(P.x - x, P.z - z); if (d < r) L.push({ d: d - pr, label, act }); };
  const s = Q?.def.steps[Q.i];
  if (s?.t === 'carry') { if (!hold && Q.pile.length) add(s.from[0], s.from[1], 1.9, 'Pick up', () => { const m = Q.pile.pop(); m.removeFromParent(); m.rotation.set(0, 0, 0); give(m, s.obj === 'crate' ? .92 : 1.12, .42); sfx.good(); hud(); }, 3); if (hold) add(s.to[0], s.to[1], 2.4, 'Put down', () => { const m = hold; hold = null; scene.add(m); m.position.set(s.to[0] + (Q.n % 2) * .7 - .3, W3.groundAt(s.to[0], s.to[1], 2) + (s.obj === 'crate' ? (Q.n >> 1) * .48 : .3), s.to[1] - .7); Q.n++; sfx.clank(); if (Q.n >= s.c) nextStep(); else hud(); }, 3); }
  J.near(add);
  if (hold) return near = L[0] || null;
  if (s?.t === 'chase' && finn.st === 'run' && !finn.dash) add(finn.x, finn.z, 2.3, 'Grab Finn', grab, 9);
  if (s?.t === 'lift') add(s.at[0], s.at[1], 1.9, s.txt, () => { const st = { id: 'job', ex: s.ex, x: s.at[0], z: s.at[1], y: W3.groundAt(s.at[0], s.at[1], P.y + .4), ry: s.ry, barbell: Q.bar && s.bar ? Q.bar : null, bar: s.bar }; if (st.barbell) st.rest = [s.at[0], .95, s.at[1] - .4, 0]; beginSet(st, s.tier, { reps: s.reps, job: nextStep }); }, 3);
  for (const st of Object.values(W.stations)) add(...(st.stand || [st.x, st.z]), 2.1, st.name, () => pickStation(st));
  if (W3.inPark(P) || P.x < -44 && P.z > 44) { for (const g in W3.PARKSPOT) add(W3.PARKSPOT[g], 46, 1.9, `Train ${GN[g].toLowerCase()}`, () => pickReal(g, 'park')); add(...W.lap, 1.9, 'Walk or run a lap', () => pickReal('stamina', 'park')); add(...W.board, 1.7, "Today's workout", () => trainPanel()); }
  for (const n of npcs) if (n.id) { const sh = NPCS[n.id].shop; sh ? add(W.shops[sh].x, W.shops[sh].z, sh === 'home' ? 2 : 3, `Shop with ${n.n}`, () => sh === 'home' ? decoPanel() : shopPanel(sh)) : add(n.x, n.z, 2.3, `Talk to ${n.n}`, () => talkTo(n)); }
  add(...W.homeMat, 1.7, "Today's workout", () => trainPanel());
  add(W.home.x, W.home.z, 1.8, 'Rest in bed', sleep); add(...W.deco, 1.5, 'Decorate', () => decoPanel()); const pet = flatKit.pet; if (pet && W3.inHome(P)) add(pet.x, pet.z, 1.4, `Pet ${pet.name}`, () => { pet.joy = 1.4; sfx.good(); call('Good ' + (pet.kind === 'dog' ? 'dog!' : 'cat!')); }, -.6);
  L.sort((a, b) => a.d - b.d); near = L[0] || null;
}

// ---------- input ----------
const keys = new Set(), stick = { x: 0, y: 0 }; let runLock = false;
const hot = { KeyB: bodyPanel, KeyI: bagPanel, KeyM: mapPanel, KeyH: helpPanel, KeyT: () => trainPanel() };
function press(c) {
  if (mode === 'title' || mode === 'busy') return; if (T?.real) { if (c === 'Escape') { if (T.phase === 'demo') quitReal(); else if (T.phase !== 'done') finishReal(); } else if (c === 'Space' || c === 'KeyE' || c === 'Enter') { const b = $('#coach .big'); if (b) coachDo(b.dataset.c); } return; }
  if (mode === 'train') { if (c === 'KeyE' || c === 'Space') lift(); else if (c === 'Escape') { if (!T.job) S.energy = Math.min(maxE(), S.energy + T.t.cost * .5); stopSet(); } return; }
  if (mode === 'modal') { if (c === 'Escape' || hot[c]) acts.x?.(); else if (c === 'KeyE' || c === 'Enter') { const b = $('#modal .big:not(:disabled)'); if (b && document.activeElement?.tagName !== 'BUTTON') b.click(); } return; }
  if (J?.key(c)) return; if (hot[c]) return hot[c](); if (c === 'KeyE' && near) { sfx.ui(); near.act(); } if (c === 'KeyF') { flexT = flexT > 0 ? 0 : 4; flexI++; } if (c === 'Space' && onGround && !hold) { vy = 5.2; onGround = false; sfx.jump(); }
}
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const inBtn = e.target.tagName === 'BUTTON'; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !inBtn) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (!(inBtn && (e.code === 'Space' || e.code === 'Enter') && mode !== 'train')) press(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
document.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { b.blur(); press(b.dataset.k); }));
let drag = null; const look = (dx, dy) => { if (CH?.active) return CH.drag(dx); yaw -= dx * .0045; pitch = clamp(pitch + dy * .0035, -.35, 1.15); lookT = 0; };
canvas.addEventListener('pointerdown', e => { canvas.focus({ preventScroll: true }); if (J?.tug && mode === 'play' && e.pointerType !== 'mouse') return press('KeyE'); if (mode === 'train' && !T.real && e.pointerType !== 'mouse') return lift(); if (!drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { } } });
canvas.addEventListener('pointermove', e => { if (document.pointerLockElement === canvas) return look(e.movementX, e.movementY); if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); look(dx * 1.25, dy * 1.25); });
const up = e => { if (drag?.id !== e.pointerId) return; if (drag.m < 5 && e.pointerType === 'mouse' && mode === 'play' && !document.pointerLockElement) try { canvas.requestPointerLock()?.catch?.(() => { }); } catch { } drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
$('#modal').addEventListener('pointermove', e => { if (sideCam && e.buttons && e.target === $('#modal')) look(e.movementX * 1.3, e.movementY); });
addEventListener('wheel', e => { if (mode !== 'modal') dist = clamp(dist + Math.sign(e.deltaY) * .4, 2.4, 9); }, { passive: true });
{ const s = $('#stick'); let id = null; const mv = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - 60) / 45, y = (e.clientY - r.top - 60) / 45; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; s.firstChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; }; s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); mv(e); }); s.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const z = () => { id = null; stick.x = stick.y = 0; s.firstChild.style.transform = ''; }; s.addEventListener('pointerup', z); s.addEventListener('pointercancel', z);
  $('#tuse').addEventListener('pointerdown', () => press('KeyE')); $('#tjump').addEventListener('pointerdown', () => press('Space')); $('#trun').addEventListener('pointerdown', () => { runLock = !runLock; $('#trun').classList.toggle('on', runLock); }); }

// ---------- simulation ----------
function movePlayer(dt) {
  if (J.lock) { speed = 0; lookT = 0; return; }
  let ix = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + stick.x, iz = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - stick.y;
  yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * dt * 2.2; const l = Math.min(1, Math.hypot(ix, iz)); let dx = 0, dz = 0, want = 0; lookT += dt;
  if (l > .1) { flexT = 0; const a = yaw + Math.atan2(-ix, iz); dx = Math.sin(a); dz = Math.cos(a); const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') || runLock) && S.energy > 1 && !(hold && Q?.def.steps[Q.i].t === 'carry'); want = (sp ? 7.6 + S.mus.stamina * .012 : 4.7) * l * (S.own.runners ? 1.12 : 1);
    if (hold && Q?.def.steps[Q.i].t === 'carry') want = Math.min(want, 2.1 + S.mus.arms * .03); if (sp && S.sprint <= 0) S.energy = Math.max(0, S.energy - dt * .55);
    const g = (W3.height(P.x + dx, P.z + dz) - W3.height(P.x, P.z)); if (P.z < -93 || Math.abs(P.x) > 95) want *= clamp(1 - g * .55, .5, 1.1); if (W3.height(P.x, P.z) < -.7) want *= .55;
    let d = a - ry; d = Math.atan2(Math.sin(d), Math.cos(d)); ry += d * Math.min(1, dt * 12); if (lookT > 1.6 && !touch && iz > 0) { let c = a - yaw; c = Math.atan2(Math.sin(c), Math.cos(c)); yaw += c * dt * .9; } }
  speed += clamp(want - speed, -dt * 30, dt * 22); const free = pushStep(dx, dz, dt); if (free && speed > .05) { const mvx = l > .1 ? dx : Math.sin(ry), mvz = l > .1 ? dz : Math.cos(ry), n = Math.ceil(speed * dt / .2); for (let i = 0; i < n; i++) { P.x += mvx * speed * dt / n; P.z += mvz * speed * dt / n; collide(P, .34); } }
  const g = W3.groundAt(P.x, P.z, P.y); if (onGround && P.y - g < .55) P.y += (g - P.y) * Math.min(1, dt * 18); else { onGround = false; vy -= 14 * dt; P.y += vy * dt; if (P.y <= g) { P.y = g; vy = 0; onGround = true; sfx.step(1); } }
  ph += gaitRate(Math.max(speed, .001)) * dt; const sn = Math.floor(ph / Math.PI); if (sn !== stepN && speed > .8 && onGround) { stepN = sn; sfx.step(speed > 3); }
}
function poseHero(dt) {
  let p; const B = hero.bulk;
  const jp = J.pose(time); if (jp) { p = jp; an.set('tug'); } else if (T?.st.id === 'path') { const m = T.phase === 'go'; p = m ? gait(ph, T.x.v, { wide: B * .025 }) : idle(time, B); if (m) for (const k of ['armL', 'armR']) p[k].ab += B * .22; an.set(m ? 'lap' : 'lapidle', .3); }
  else if (T?.real && T.st.id !== 'run') { p = EX[T.x.ex](T.e, T.clock, { k: 1 / hero.root.scale.x, n: T.n, amt: T.amt }); an.set('real' + T.x.ex, .35); }
  else if (T) { const e = T.e; if (T.st.id === 'run') { const v = T.x?.v || [3.6, 5.2, 7.4][T.i]; ph += gaitRate(v) * dt; p = gait(ph, v); an.set('run'); } else { p = EX[T.st.ex](e); an.set(T.st.ex, .35); } }
  else if (flexT > 0 && speed < .3) { flexT -= dt; an.set('flex' + flexI % 3, .4); p = FLEX[flexI % 3](time); } else if (pushing > .3) { an.set('push'); p = push(ph, 1.2); } else if (!onGround && P.y - W3.height(P.x, P.z) > .3) { an.set('jump', .12); p = jump(vy); } else if (speed > .15) { an.set('walk', .18); p = gait(ph, speed, hold ? carryArms : { wide: B * .025 }); if (!hold) for (const k of ['armL', 'armR']) p[k].ab += B * .22; } else { an.set('idle', .25); p = idle(time, B); if (hold) Object.assign(p, carryArms); }
  hero.setFist(!!jp || !!T && !(T.real && (['mat', 'park', 'path'].includes(T.st.id) || T.x.ex === 'captain') && !T.x.dbs && !T.x.fist) || flexT > 0 && speed < .3 || speed > 5.6); hero.blink(dt);
  an.apply(p, dt); if (T?.st.barbell && (p.prop || p.propChest)) T.st.barbell.position.copy(p.prop ? V3(...p.prop) : an.chest(...p.propChest)); if (T?.st.id === 'job' && treeObj && !T.st.bar) treeObj.position.y = .35 + (1 - T.e) * .5;
  hero.root.position.copy(P); if (held?.[0].bag.visible) { hero.root.rotation.y = ry; hero.root.updateMatrixWorld(true); for (const h of held) h.bag.quaternion.copy(h.bag.parent.getWorldQuaternion(heldQ).invert()); } hero.root.rotation.y = ry;
  if (T?.st.id === 'pull' || T?.x?.hang) { // keep both fists on the bar whatever the body size
    hero.root.updateMatrixWorld(true); const [a, c] = dbs.map(d => d.getWorldPosition(V3())); hero.root.position.y += clamp(2.45 - (a.y + c.y) / 2, -.75, .75); hero.root.position.z += clamp(T.st.z - (a.z + c.z) / 2, -.3, .3);
  }
  if (T?.st.machine) { hero.root.updateMatrixWorld(true); const wp = o => o.getWorldPosition(V3()); T.st.pose({ e: T.e, t: T.clock, ex: T.x.ex, hand: dbs.map(wp), foot: ['footL', 'footR'].map(n => wp(hero.b(n))), hip: wp(hero.bones[0]) }); }
  applyBody(dt);
}
function camera(dt) {
  if (deco) { const k = deco.cut ? 1 : Math.min(1, dt * 5), nar = vw <= 700; if (deco.cut) { deco.pos = V3(...deco.from); deco.tgt = V3(...deco.at); deco.cut = 0; } else { deco.pos ||= cam.position.clone(); deco.tgt ||= decoT.clone(); } deco.pos.lerp(V3(...deco.from), k); deco.tgt.lerp(V3(...deco.at), k); decoT.copy(deco.tgt); cam.position.copy(deco.pos); cam.lookAt(deco.tgt); cam.setViewOffset(vw, vh, nar ? 0 : Math.min(205, vw * .2), nar ? vh * .22 : 0, vw, vh); shift = .02; return; }
  const tr = mode === 'train', lying = tr && ['bench', 'situp', 'legpress', 'rower', 'cablerow'].includes(T.st.id); if (tr && !drag) yaw += Math.sin(time * .25) * dt * .06; const tgt = V3(P.x, P.y + (T?.real && T.x.floor ? .52 : lying ? .75 : tr && (T.st.id === 'pull' || T.x?.hang) ? 1.6 : sideCam ? 1.08 : 1.42), P.z), D0 = sideCam ? vw <= 700 ? 4.9 : T?.real ? T.x.floor ? 3.5 : 4.2 : 3.7 : tr ? 4.1 : dist;
  const cp = Math.cos(pitch), d = V3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp), hit = Math.max(.9, clearRay(tgt, d, D0 + .3) - .3), w = Math.min(D0, hit); camD += (w - camD) * Math.min(1, dt * (w < camD ? 18 : 5));
  { const f = J?.focus; if (f) { tgt.copy(f); camD = vw <= 700 ? 8 : 9.4; } } cam.position.copy(tgt).addScaledVector(d, camD); cam.position.y = Math.max(cam.position.y, W3.groundAt(cam.position.x, cam.position.z, P.y) + .25); cam.lookAt(tgt); const s = sideCam ? 1 : 0; shift += (s - shift) * Math.min(1, dt * 5);
  if (tr && !sideCam) cam.setViewOffset(vw, vh, 0, Math.min(110, vh * .13), vw, vh); else if (shift > .01) { const nar = vw <= 700; cam.setViewOffset(vw, vh, nar ? 0 : shift * Math.min(205, vw * .27), nar ? shift * vh * .19 : 0, vw, vh); } else if (cam.view?.enabled) cam.clearViewOffset();
}
const decoT = V3();
const RING = 62.4, ring = s => { const L = RING * 2, t = ((s % (L * 4)) + L * 4) % (L * 4), k = Math.floor(t / L), u = t - k * L - RING; return [[u, -RING], [RING, u], [-u, RING], [-RING, -u]][k]; };
function smoothRing(s) { const a = ring(s - 3), b = ring(s + 3); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1])]; }
const LOOPS = [[-30, -30], [30, -30], [-30, 30], [30, 30]], loop = (c, s, h = 22.7) => { const L = h * 2, t = ((s % (L * 4)) + L * 4) % (L * 4), k = Math.floor(t / L), u = t - k * L - h, q = [[u, -h], [h, u], [-u, h], [-h, -u]][k]; return [c[0] + q[0], c[1] + q[1]]; };
const BARKS = [['Gym is on the corner.', 'Nice shirt.', 'Morning!', 'Everyone starts somewhere.'], ['You have been training, right?', 'Looking stronger!', 'Which gym do you go to?'], ['Those shoulders!', 'Can you open this jar?', 'Do you lift cars too?'], ['That is a whole statue walking.', 'My hero!', 'The bay has never been safer.']];
function crowd(dt) {
  for (const n of npcs) {
    if (n.loop) { const d = Math.hypot(P.x - n.x, P.z - n.z), stop = d < 2.2; if (!stop) { n.s += n.v * dt * n.dir; const a = loop(n.loop, n.s), b = loop(n.loop, n.s + n.dir * 1.2); n.x = a[0]; n.z = a[1]; n.want = Math.atan2(b[0] - a[0], b[1] - a[1]); n.ph += gaitRate(n.v) * dt; } else n.want = Math.atan2(P.x - n.x, P.z - n.z); n.walk = !stop; if (d < 3.4 && time > n.next) { n.next = time + 14; n.sayT = 3.2; const b = BARKS[Math.min(3, Math.floor(power() / 22))]; n.txt = b[Math.floor(Math.random() * b.length)]; } }
    const d = Math.hypot(cam.position.x - n.x, cam.position.z - n.z); n.h.root.visible = d < 75; if (d > 45) { n.h.root.position.set(n.x, n.y, n.z); continue; }
    let a = (n.want ?? n.ry) - n.cur; if (!n.loop) a = n.ry - n.cur; a = Math.atan2(Math.sin(a), Math.cos(a)); n.cur += a * Math.min(1, dt * 7); n.h.root.position.set(n.x, n.y, n.z); n.h.root.rotation.y = n.cur; const p = n.pose ? n.pose() : n.gear ? EX[n.ex](0, time, { k: 1 / n.h.root.scale.x }) : n.walk ? gait(n.ph, n.v) : n.talk ? talk(time) : idle(time + n.o, n.m); n.h.setFist?.(!!n.pose); n.a.set(n.pose ? 'p' : n.walk ? 'w' : n.talk ? 't' : 'i'); n.a.apply(p, dt); if (d < 14) n.h.blink(dt);
    if (n.gear) { n.h.root.updateMatrixWorld(true); const wp = o => o.getWorldPosition(V3()); n.gear.pose({ e: 0, t: time, hand: ['handL', 'handR'].map(k => wp(n.h.b(k))), foot: ['footL', 'footR'].map(k => wp(n.h.b(k))), hip: wp(n.h.bones[0]) }); }
    if (n.sayT > 0) { n.sayT -= dt; if (mode === 'play') tag('s' + n.o, V3(n.x, n.y + 2.12, n.z), n.txt, 'say'); }
  }
  { const far = W3.inGym(P) || W3.inHome(P) ? 42 : 115; for (const m of autos) m.visible = Math.hypot(m.position.x - P.x, m.position.z - P.z) < far; }
  for (const c of cars) { const f = smoothRing(c.s + 5), near = Math.hypot(P.x - f[0], P.z - f[1]) < 4.2 || cars.some(o => o !== c && ((o.s - c.s + RING * 80) % (RING * 8)) < 9); c.v += ((near ? 0 : c.top) - c.v) * Math.min(1, dt * (near ? 6 : 1)); c.s += c.v * dt; const p = smoothRing(c.s); c.m.position.set(p[0], 0, p[1]); c.m.rotation.y = p[2]; { const q = smoothRing(c.s + 3)[2] - p[2]; roll(c.m, c.v * dt, clamp(Math.atan2(Math.sin(q), Math.cos(q)) * .8, -.5, .5)); } for (const [i, k] of [[0, 1.1], [1, -1.1]]) { c.d[i].x = p[0] + Math.sin(p[2]) * k; c.d[i].z = p[1] + Math.cos(p[2]) * k; } }
}
const mapC = document.createElement('canvas'), mini = $('#mini').getContext('2d');
function drawMini() {
  const g = mini, k = 2.05, c = 132; g.save(); g.clearRect(0, 0, 264, 264); g.beginPath(); g.arc(c, c, 132, 0, 7); g.clip(); g.fillStyle = '#6fa046'; g.fillRect(0, 0, 264, 264); g.drawImage(mapC, c - (P.x + 220) * k, c - (P.z + 350) * k, 440 * k, 475 * k);
  const dot = (x, z, col, r, t) => { let X = (x - P.x) * k, Y = (z - P.z) * k; const l = Math.hypot(X, Y); if (l > 116) { if (!t) return; X *= 116 / l; Y *= 116 / l; } g.fillStyle = col; g.strokeStyle = '#fffaf0'; g.lineWidth = 4; g.beginPath(); g.arc(c + X, c + Y, r, 0, 7); g.fill(); g.stroke(); }; for (const id in W.shops) dot(W.shops[id].x, W.shops[id].z, '#12b5b0', 7); dot(30, -30, '#0e4a54', 9); dot(18, 10, '#2f6bff', 7); dot(-30, 44, '#7ac143', 8);
  if (!Q) { for (const q of QUESTS) if (open(q)) { const n = npcs.find(n => n.id === q.by); dot(n.x, n.z, '#ffc53d', 10, 1); } if (S.done.first && dxLeft()) dot(-14, 90, '#7ac143', 9, 1); } const t = target(); if (t) dot(t.x, t.z, '#ff5a4e', 11, 1);
  g.translate(c, c); g.rotate(Math.PI - ry); g.fillStyle = '#fff'; g.strokeStyle = '#0e4a54'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.stroke(); g.fill(); g.restore();
}
let slow = 0, fcount = 0, miniT = 0;
function step(dt, render = true) {
  time += dt; if (CH.active) return CH.step(dt, render); live = new Set(); const run = mode === 'play' || mode === 'train';
  if (mode === 'play') { movePlayer(dt); S.min += dt; S.sprint = Math.max(0, S.sprint - dt); if (S.min >= 1440) S.min -= 1440; } else speed = 0;
  if (T) trainStep(dt); if (rest?.t > 0 && mode === 'modal') { const a = Math.ceil(rest.t); rest.t -= dt; const b = Math.max(0, Math.ceil(rest.t)), e = $('#restn'); if (a !== b && e) { e.textContent = b || 'Go'; if (!b) { sfx.check(); if (rest.auto) return acts.next?.(); voice.say('Rest is over. Ready when you are.'); } } } if (mode === 'play' && Q) questStep(dt); if (mode === 'play') pump = Math.max(0, pump - dt / 80);
  poseHero(dt); camera(dt); flatKit.update(dt, time, P, W3.inHome(P), mode === 'train' || !!rest); J.always(dt); crowd(dt); finnStep(dt); findNear(); W.update(dt, S.min / 60 % 24, P, W3.inGym(P) || W3.inHome(P) || !!deco);
  if (touch) $('#touch').hidden = mode !== 'play' || J.tug;
  if (J.lock) near = null; $('#prompt').hidden = !(mode === 'play' && near); if (near && mode === 'play') $('#prompt span').textContent = near.label;
  const t = run && !T && target(); beacon.visible = !!t && !(['follow', 'steady', 'douse'].includes(Q?.def.steps[Q.i].t) && Math.hypot(t.x - P.x, t.z - P.z) < 25) && !(finn?.st === 'run' && Math.hypot(finn.x - P.x, finn.z - P.z) < 22); if (t) { t.y = W3.groundAt(t.x, t.z, 40 * (t.z < -93)); beacon.position.copy(t); beacon.material.uniforms.t.value = time; const d = Math.hypot(t.x - P.x, t.z - P.z); if (d > 3.5) tag('goal', t.clone().setY(t.y + 2.7), Math.round(d) + ' m', 'goal'); }
  if (run) for (const n of npcs) if (n.id) { const d = Math.hypot(P.x - n.x, P.z - n.z), q = !Q && (QUESTS.some(q => q.by === n.id && open(q)) || n.id === 'kai' && S.done.first && dxLeft() > 0); if (q && d < (n.id === 'kai' ? 140 : 90)) tag('q' + n.id, V3(n.x, n.y + 2.5, n.z), '!', 'q'); else if (d < 60 && d >= 9 && again(n.id)) tag('q' + n.id, V3(n.x, n.y + 2.5, n.z), '$', 'q pay'); else if (d < 9 && !n.talk && mode === 'play') tag('n' + n.id, V3(n.x, n.y + 2.1, n.z), n.n); }
  for (const [id, x] of tags) if (!live.has(id)) { x.e.remove(); tags.delete(id); }
  if (conf) { conf.t += dt; const o = new THREE.Object3D(); conf.p.forEach((p, i) => { p[1] = Math.max(P.y + .02, p[1] - dt * 1.6); o.position.set(p[0] + Math.sin(time * 2 + p[3]) * .3, p[1], p[2]); o.rotation.set(time * 3 + p[3], p[3], time * 2); o.updateMatrix(); conf.m.setMatrixAt(i, o.matrix); }); conf.m.instanceMatrix.needsUpdate = true; if (conf.t > 12) { conf.m.removeFromParent(); conf = null; } }
  hudT += dt; if (hudT > .2) { hudT = 0; hud(); } miniT += dt; if (miniT > .07 && run) { miniT = 0; drawMini(); } if (render) R.render(scene, cam);
}
let last = 0; function frame(t) { requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; step(clamp(raw, .001, .05)); if (raw < .3) { slow += raw; if (++fcount === 90) { const f = fcount / slow; if (f < 38 && dpr > .8) { dpr = Math.max(.75, dpr * .78); size(); } else if (f < 25 && R.shadowMap.enabled) { R.shadowMap.enabled = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } fcount = slow = 0; } } }
let asv = 0; setInterval(() => { if (S.begun && mode !== 'title') save(); }, 8000); addEventListener('visibilitychange', () => document.hidden && S.begun && save());
let hid = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); return; } const s = (Date.now() - hid) / 1000; if (hid && T?.real && T.x.time && T.phase === 'go') T.sec = Math.min(T.amt, T.sec + s); if (hid && rest?.t > 0) rest.t = Math.max(.1, rest.t - s); hid = 0; });

// ---------- boot ----------
async function boot(prev) {
  if (prev?.mus) { { const f = freshState(); S = { ...f, ...prev, look: sizeKeep(f.look, prev.look) }; } if (!prev.start) S.start = shiftDay(dayKey(), 1 - (S.day || 1)); saved = !!S.begun; } const pr = p => $('#play').textContent = `Loading ${Math.round(p * 100)}%`;
  await Promise.race([Promise.all([document.fonts?.load('40px "Bowlby One"'), document.fonts?.load('16px Rubik')]).catch(() => { }), new Promise(r => setTimeout(r, 2500))]);
  sized(S.look); await prepare(p => pr(p * .7), S.look.sex); W = W3.buildWorld(scene, touch); pr(.85); await new Promise(r => setTimeout(r, 16));
  hero = new Human(S.look, true); an = new Animator(hero); scene.add(hero.root); dress();
  dbs = [1, -1].map(s => { const d = W3.dumbbell(); d.position.set((D.x * .088 - D.y * -.019 * -1) * s, D.y * .088 - D.x * .019, 0); d.rotation.x = Math.PI / 2; d.visible = false; hero.b(s > 0 ? 'handL' : 'handR').add(d); return d; });
  let o = 0; const addN = (id, c, x, z, y, r, extra = {}) => { const h = new Human(c.look), n = { id, n: c.n, h, a: new Animator(h), x, z, y, ry: r, cur: r, o: ++o * 3.7, m: c.m, li: 0, ph: 0, next: 0, ...extra }; h.setMuscles({ ...Object.fromEntries(GROUPS.map(g => [g, c.m * (.8 + Math.random() * .3)])), belly: Math.max(c.belly || 0, h.build.belly * .8), soft: h.build.soft }); scene.add(h.root); npcs.push(n); return n; };
  for (const [id, c] of Object.entries(NPCS)) { const s = c.shop && W.shops[c.shop], x = s ? s.kx : c.x, z = s ? s.kz : c.z; addN(id, c, x, z, W3.groundAt(x, z, 1), s ? s.ry : c.ry); if (!s) W3.post(x, z, .3); }
  const pk = a => a[Math.floor(Math.random() * a.length)]; for (let i = 0; i < 9; i++) addN(null, { m: Math.random() * .35, belly: 0, look: { ...Object.fromEntries(Object.entries(FACES).map(([k, v]) => [k, pk(Object.keys(v))])), ...Object.fromEntries(Object.entries(GEAR).map(([k, v]) => [k, Math.random() < .5 ? pk(v) : 'none'])), pattern: pk(PATTERNS), accent: pk(LOOKS.accents), sex: i % 2 ? 'f' : 'm', build: pk(BUILDS), height: pk(Object.keys(HEIGHTS)), eye: pk(LOOKS.eyes), beard: pk(BEARDS), tights: pk([0, 1]), skin: pk(LOOKS.skins), hair: pk(i % 2 ? HAIR_F : HAIR_M), hairColor: pk(LOOKS.hairs), shirt: pk(LOOKS.shirts), shorts: pk(['#1d2b3a', '#6b7f4a', '#c98f55', '#2f6bff', '#fffaf0']), shoes: pk(LOOKS.shirts), type: pk([0, 0, 1, 4]) } }, 0, 0, .15, 0, { loop: LOOPS[i % 4], s: Math.random() * 180, v: 1.2 + Math.random() * .6, dir: i % 2 ? 1 : -1 });
  for (const [ex, sex, shirt, hair] of [['bike', 'f', '#12b5b0', 'bun'], ['elliptical', 'm', '#ffc53d', 'short']]) { const st = W.spare[ex]; addN(null, { m: .4, belly: 0, look: { sex, hair, hairColor: '#2b1a12', skin: LOOKS.skins[sex === 'f' ? 2 : 0], shirt, shorts: '#1d2b3a', shoes: '#fffaf0', type: 1, build: 'athletic', height: 'average' } }, st.x, st.z, .15, 0, { gear: st, ex }); }
  J = jobKit(jobCtx()); carEnv(R); [['#d8342b', 'coupe', ['#22262e', '#dba077', '#1d1512']], ['#1f9d99', 'hatch', ['#ffc53d', '#8a5232', '#1d1512']], ['#f4f1e8', 'suv', ['#2f6bff', '#f3c9a5', '#9a5a2a']], ['#2f6fb8', 'sedan', ['#fffaf0', '#b9774d', '#4a2c1a']], ['#ffc02e', 'taxi', ['#12b5b0', '#dba077', '#8a8f98']]].forEach(([c, kind, who], i) => { const m = car(c, kind, who); scene.add(m); autos.push(m); const d = [{ x: 0, z: 0, r: 1.05, y1: 1.5 }, { x: 0, z: 0, r: 1.05, y1: 1.5 }]; dyn.push(...d); cars.push({ m, s: i * 95, v: 0, top: 6.5 + i * .5, d }); });
  for (const [x, z, r, c, kind] of [[27, -3.7, Math.PI / 2, '#e9b92c', 'hatch'], [-20, 3.7, -Math.PI / 2, '#ff7a5c', 'van'], [-3.7, 24, 0, '#2e4a55', 'suv'], [3.7, -30, Math.PI, '#8f2436', 'sedan']]) { const m = car(c, kind); autos.push(m); m.position.set(x, 0, z); m.rotation.y = r; scene.add(m); const h = Math.abs(Math.sin(r)) > .5; W3.solid(x, z, h ? 4.3 : 1.9, h ? 1.9 : 4.3, 0, 1.6); }
  { const m = car('#f7f5ee', 'police'); autos.push(m); m.position.set(3.7, 0, -14); m.rotation.y = Math.PI; scene.add(m); copCar = m.userData.lights; for (const s of [1, -1]) { const l = W3.label('POLICE', 1.15, .19, { bg: '#1f3f6e', size: .9 }); l.position.set(s * .925, .69, -.1); l.rotation.y = s * Math.PI / 2; m.add(l); } W3.solid(3.7, -14, 1.9, 4.3, 0, 1.6); }
  { const q = new W3.Batch(); q.cyl(0, -6, 0, .42, 12, '#7a4f30', { rt: .28, s: 10 }); for (let i = 0; i < 9; i++) q.add(new THREE.ConeGeometry(1.1 - i * .07, 1.5, 8), 0, .6 + i * .65, 0, i % 2 ? '#2f6b43' : '#418a54'); treeObj = new THREE.Group(); const m = q.mesh(); m.rotation.z = Math.PI / 2; treeObj.add(m); treeObj.position.set(0, .35, -96.3); scene.add(treeObj); treeBox = W3.solid(0, -96.3, 11.6, 1.2, 0, 3); }
  beacon = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 14, 24, 1, true).translate(0, 7, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying float y;void main(){y=position.y/14.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;varying float y;void main(){float a=pow(1.-y,2.5)*.6+smoothstep(.02,.0,abs(fract(y*3.-t*.4)-.5)-.02)*.12*(1.-y);gl_FragColor=vec4(1.,.36,.28,a);}' })); scene.add(beacon);
  if (S.done.tree) clearTree(); if (S.done.final) makeStatue();
  mapC.width = 1320; mapC.height = 1425; const g = mapC.getContext('2d'); for (const [x, z, w, d, c] of W.map) { g.fillStyle = c; g.fillRect((x - w / 2 + 220) * 3, (z - d / 2 + 350) * 3, w * 3, d * 3); } for (const L of [W3.TRAIL, W3.QTRAIL]) { g.strokeStyle = '#d9b27c'; g.lineWidth = 12; g.beginPath(); L.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x + 220) * 3, (z + 350) * 3)); g.stroke(); }
  P.set(30, .15, -9.5); ry = .25; yaw = ry + Math.PI - .15; pitch = .04; dist = 4.2; sideCam = 0; camera(1); R.compile(scene, cam);
  flatKit = homeSet(scene); furnish();
  CH = characterScreen({ trial, paid: () => { sfx.cash(); hud(); save(); }, R, hero, an, dress, lookOf, muscles, power, play: () => { weigh(); go(); }, weigh, save: () => save(), back: leaveStudio, click: () => { audio.start(); sfx.ui(); }, vw: () => vw, vh: () => vh, get S() { return S; }, get saved() { return saved; }, fresh: () => { const l = S.look, u = S.unit; S = freshState(); for (const k in STYLE) if (STYLE[k][l[k]]) delete l[k]; l.shirt ||= LOOKS.shirts[0]; l.hairColor ||= LOOKS.hairs[1]; S.look = l; S.unit = u; furnish(); saved = false; weigh(); go(); } }); CH.open('make', true);
  requestAnimationFrame(t => { last = t; frame(t); }); window.claude?.hot?.snapshot?.(() => S);
}
function go() {
  audio.start(); CH.close(); scene.add(hero.root); an.key = ''; $('#hud').hidden = false; $('#touch').hidden = !touch; mode = 'play'; dist = 4.6; canvas.focus(); const was = saved; dress();
  if (was) { P.set(S.p[0], W3.groundAt(S.p[0], S.p[1], 30 * (S.p[1] < -93) + .5), S.p[1]); collide(P, .34); ry = S.p[2]; } else { P.set(30, .15, -8); ry = Math.PI; S.begun = 1; } yaw = ry; pitch = .2; if (!S.done.first) startQuest(QUESTS[0]); if (!was) helpPanel(); hud(); save();
}
window.game = { get CH() { return CH; }, get R() { return R; }, get npcs() { return npcs; }, get S() { return S; }, get Q() { return Q; }, get T() { return T; }, get finn() { return finn; }, get J() { return J; }, get mode() { return mode; }, get near() { return near; }, free: (g, l, pl) => { S.place = pl; plan = null; startReal(g, l); }, get rest() { return rest; }, get plan() { return plan; }, get kit() { return flatKit; }, get deco() { return deco; }, get W() { return W; }, get cam() { return cam; }, here: () => here(), P, step, press, startQuest, QUESTS, setRy: v => ry = v, setYaw: (v, p = pitch) => { yaw = v; pitch = p; lookT = 0; }, keys, target, modalAct: (a, v) => acts[a]?.(v) };
const h = window.claude?.hot; h?.ready ? h.ready(boot) : boot(h?.data ?? {});
