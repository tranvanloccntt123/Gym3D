// Special missions, each with its own way to play: fire, race, search, tug of war, cake run and dog follow.
// main.js owns the mission flow. It calls start() for a new step, step() each frame and drop() when the step ends.
import * as THREE from 'three';
import { Batch, height, groundAt, flat } from './world.js';
import { NPCS } from './data.js';
import { gaitRate, idle } from './anim.js';
import { animal } from './home.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const LANE = [-55, -7, 7, 55]; // clear pavement lines
const HIDE = [['the park', [[-46, 20], [-14, 36], [-20, 46]]], ['the beach', [[-44, 84], [14, 86], [52, 80]]], ['the east street', [[68, -34], [68, 30], [68, -8]]], ['the gym', [[24, -50], [12, -51], [54, -40]]], ['the west road', [[-67, -30], [-67, 12], [-67, 40]]]];

function bucket(full) { const q = new Batch(); q.cyl(0, 0, 0, .13, .26, '#ff5a4e', { rt: .17, s: 18 }).cyl(0, .245, 0, .175, .025, '#fffaf0', { s: 18 }); if (full) q.cyl(0, .255, 0, .15, .02, '#4fc3e8', { s: 18 }); return q.mesh(); }
function hydrant() { const q = new Batch(); q.cyl(0, 0, 0, .22, .08, '#8f2a22').cyl(0, .08, 0, .15, .55, '#e2483d', { s: 14 }).ball(0, .64, 0, .16, '#e2483d').cyl(0, .76, 0, .05, .08, '#ffc53d', { s: 8 }); for (const s of [-1, 1]) q.box(s * .18, .42, 0, .12, .13, .13, '#ffc53d'); return q.mesh(); }
function cake() { const q = new Batch(); q.cyl(0, 0, 0, .27, .03, '#c9ced4', { s: 28 }); [[.23, .15, '#fffaf0'], [.17, .13, '#ffd3df'], [.11, .11, '#fffaf0']].reduce((y, [r, h, c], i) => { q.cyl(0, y, 0, r, h, c, { s: 28 }); const n = 14 - i * 3; for (let k = 0; k < n; k++) q.ball(Math.cos(k / n * 6.283) * r, y + h, Math.sin(k / n * 6.283) * r, .022, i % 2 ? '#fffaf0' : '#ff7f9d'); return y + h; }, .03); q.ball(0, .455, 0, .035, '#e2483d'); return q.mesh(); }
function arch() { const q = new Batch(); for (const s of [-1, 1]) q.cyl(s * 1.3, 0, 0, .07, 2.5, '#fffaf0', { s: 10 }); for (let i = 0; i <= 22; i++) { const a = i / 22 * Math.PI, x = Math.cos(a) * 1.3, y = 2.45 + Math.sin(a) * .75; q.ball(x, y, 0, .15 + (i % 3) * .03, ['#ff7f9d', '#fffaf0', '#7ac143', '#ffc53d'][i % 4]); } q.box(0, 0, 1, 1.1, .75, .7, '#fffaf0').box(0, .75, 1, 1.25, .05, .85, '#ffd3df'); return q.mesh(); }
function fire(hp) {
  const g = new THREE.Group(), q = new Batch(); for (let i = 0; i < 5; i++) q.box(Math.cos(i * 2.4) * .28, .12 + i * .1, Math.sin(i * 2.4) * .28, .62, .3, .5, ['#8a5a34', '#6b4a33', '#3a2a20'][i % 3], { ry: i * 1.1 }); g.add(q.mesh());
  const M = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }), L = [], S = [];
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.3 - (i % 3) * .06, 1.5 - (i % 3) * .3, 9).translate(0, .6, 0), M(['#ff5a2e', '#ff9d2e', '#ffdc5a'][i % 3], .82)); m.position.set(Math.cos(i * 2.1) * .34 * (1 - (i % 3) * .3), .35, Math.sin(i * 2.1) * .34 * (1 - (i % 3) * .3)); g.add(m); L.push(m); }
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), M('#5a6068', .3)); g.add(m); S.push(m); }
  return { g, L, S, hp };
}

export function jobKit(c) {
  let s = null, D = null, objs = [], away = [], drops = [];
  const { scene, P, sfx, call, toast } = c, put = (m, x, z, ry = 0, y = height(x, z)) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); objs.push(m); return m; };
  const npc = id => c.npcs.find(n => n.id === id), far = (x, z) => Math.hypot(P.x - x, P.z - z);
  const home = n => { const o = NPCS[n.id]; n.x = o.x; n.z = o.z; n.y = groundAt(o.x, o.z, 1); n.ry = o.ry; n.walk = 0; n.pose = null; n.v = 0; }, borrow = id => { const n = npc(id); if (!away.includes(n)) away.push(n); return n; };
  const pet = kind => { const k = { root: new THREE.Group() }; animal(k, kind); const p = k.pet; p.a.position.set(0, 0, 0); p.a.rotation.set(0, 0, 0); p.a.removeFromParent(); return p; };
  const legs = (p, v, dt, t) => { p.ph += v * dt * 5; p.L.forEach((m, i) => m.rotation.x = Math.sin(p.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .75 * Math.min(1, v / 3)); p.t.rotation.set(-.5, 0, Math.sin(t * 13) * .5); };
  const splash = (x, y, z, dx, dz) => { for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(c.drop ||= new THREE.SphereGeometry(.07, 7, 5), c.wet ||= new THREE.MeshBasicMaterial({ color: '#7fd8f2' })); m.position.set(x, y, z); scene.add(m); drops.push({ m, t: .8, v: V3(dx * (2.4 + Math.random() * 2) + Math.random() - .5, 2 + Math.random() * 1.6, dz * (2.4 + Math.random() * 2) + Math.random() - .5) }); } };
  const lose = (big, text) => c.fail(text, big);

  const START = {
    douse() { D = { fires: s.at.map((a, i) => { const f = fire([.65, .95, .8][i % 3]); put(f.g, a[0], a[1], i, .15); f.x = a[0]; f.z = a[1]; return f; }) }; put(hydrant(), s.water[0], s.water[1], 0, .15); },
    race() { const n = borrow(s.npc); D = { n, k: 0, me: 0, go: 3.4, x0: P.x, z0: P.z }; n.x = s.from[0] + .9; n.z = s.from[1]; n.y = height(n.x, n.z); n.ry = Math.atan2(s.pts[0][0] - n.x, s.pts[0][1] - n.z); c.place(s.from[0] - .9, s.from[1], n.ry); c.energy(45); },
    seek() { const h = pick(HIDE), q = pick(h[1]), p = pet('cat'); put(p.a, q[0], q[1], Math.random() * 6, groundAt(q[0], q[1], 1)); D = { p, x: q[0], z: q[1], d: far(...q), t: 2, mew: 4 }; s.txt = `Find Pickles somewhere near ${h[0]}. The bar fills as you get warmer`; },
    tug() { const n = borrow('bolt'); D = { n, on: 0, r: .5, t: 0, heave: 0, str: 0, rate: 0 }; n.x = s.at[0] + 4; n.z = s.at[1]; n.y = height(n.x, n.z); n.ry = -Math.PI / 2; const q = new Batch(); q.box(0, .012, 0, .16, .02, 2.4, '#ff5a4e'); put(q.mesh(), s.at[0], s.at[1]); D.rope = put(new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, 8.2, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8b77a', roughness: .9 })), s.at[0], s.at[1]); D.flag = put(new THREE.Mesh(new THREE.BoxGeometry(.05, .34, .22), new THREE.MeshStandardMaterial({ color: '#ff5a4e' })), s.at[0], s.at[1]); },
    steady() { const m = cake(); c.give(m, 1.02, .4); put(arch(), s.to[0], s.to[1] + 1.4); D = { m, w: 0, vx: 0, vz: 0, x: P.x, z: P.z, bump: 0, lx: 0, lz: 0 }; },
    follow() {
      const p = pet('dog'), route = [[7, -7]]; let L = 0; while (L < 235) { const a = route[route.length - 1], b = route[route.length - 2], i = LANE.indexOf(a[0]), j = LANE.indexOf(a[1]); const o = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([x, z]) => LANE[x] !== undefined && LANE[z] !== undefined).map(([x, z]) => [LANE[x], LANE[z]]).filter(q => !b || q[0] !== b[0] || q[1] !== b[1]); const n = pick(o); L += Math.hypot(n[0] - a[0], n[1] - a[1]); route.push(n); }
      p.a.scale.setScalar(1.75); put(p.a, 7, -7, 0, .15); D = { p, route, k: 1, x: 7, z: -7, v: 0, t: 0, gait: 0, on: 0, ry: 0, total: L, run: 0 }; c.energy(45);
    },
  };

  const walkTo = (o, q, v, dt) => { const dx = q[0] - o.x, dz = q[1] - o.z, l = Math.hypot(dx, dz), m = Math.min(l, v * dt); if (l > .001) { o.x += dx / l * m; o.z += dz / l * m; o.ry = Math.atan2(dx, dz); } return l - m; };
  const STEP = {
    douse(dt, t) {
      let left = 0; for (const f of D.fires) {
        if (f.hp > 0) { left++; f.hp = Math.min(1.3, f.hp + dt * .006); } else f.hp = 0; f.see = (f.see ?? f.hp) + (f.hp - (f.see ?? f.hp)) * Math.min(1, dt * 5);
        f.L.forEach((m, i) => { m.visible = f.see > .03; const k = .35 + f.see * (.75 + Math.sin(t * (7 + i) + i * 2) * .2); m.scale.set(.5 + f.see * .7, k, .5 + f.see * .7); m.rotation.set(Math.sin(t * 5 + i) * .1, 0, Math.cos(t * 4 + i * 2) * .1); });
        f.S.forEach((m, i) => { const u = (t * .3 + i / 6) % 1; m.position.set(Math.sin(i * 2 + t * .6) * .3, 1 + u * 3.6, Math.cos(i * 3) * .3); m.scale.setScalar(.5 + u * 1.3); m.material.opacity = (1 - u) * (f.hp > 0 ? .34 : .16); });
      }
      c.Q.n = D.fires.length - left; if (!left) { D.end = (D.end || 0) + dt; if (D.end > .8) c.next(); }
    },
    race(dt) {
      const n = D.n; if (D.go > 0) { const a = Math.ceil(D.go - .4); D.go -= dt; const b = Math.ceil(D.go - .4); P.x = s.from[0] - .9; P.z = s.from[1]; if (a !== b) { call(b > 0 ? String(b) : 'Go!'); b > 0 ? sfx.good() : sfx.perfect(6); } if (D.go > .4) return; D.go = 0; }
      const lead = n.z - P.z, last = D.k === s.pts.length - 1, v = clamp(s.v + (lead > 9 ? -.75 : lead < -7 ? .55 : 0), 5, 8.4); n.walk = 1; n.v += clamp(v - n.v, -dt * 6, dt * 9); if (!n.v) n.v = .1; n.ph += gaitRate(Math.max(.1, n.v)) * dt; const l = walkTo(n, s.pts[D.k], n.v, dt); n.y = groundAt(n.x, n.z, n.y + .4);
      if (far(...s.pts[D.me]) < 3.4 || D.me < s.pts.length - 1 && P.z > s.pts[D.me][1]) { D.me++; if (D.me >= s.pts.length) { n.walk = 0; call('You win!'); return c.next(); } sfx.check(); call(lead > 0 ? `${Math.round(lead)} m behind` : `${Math.round(-lead)} m ahead`); }
      if (l < .4) { if (last) { n.walk = 0; return lose('Second place', `${NPCS[s.npc].n} got there first. Find ${NPCS[s.npc].n} to race again`); } D.k++; }
      c.Q.n = D.me; c.tag('rival', V3(n.x, n.y + 2.15, n.z), NPCS[s.npc].n);
    },
    seek(dt, t) {
      const d = far(D.x, D.z), p = D.p; c.bar(clamp(1 - d / 110, .03, 1)); p.t.rotation.set(-.5, 0, Math.sin(t * 2.4) * .5); p.H.rotation.y = Math.sin(t * .9) * .5; p.L.forEach((m, i) => m.rotation.x = i > 1 ? -.9 : .32); p.a.rotation.x = -.32;
      D.mew -= dt; if (D.mew < 0) { D.mew = clamp(d / 9, 1.6, 7); if (d < 45) { sfx.meow(clamp(1 - d / 45, .15, 1)); if (d < 16) c.tag('mew', V3(D.x, p.a.position.y + .9, D.z), 'Meow!', 'say'); D.show = 1.3; } } if (D.show > 0 && d < 16) { D.show -= dt; c.tag('mew', V3(D.x, p.a.position.y + .9, D.z), 'Meow!', 'say'); }
      D.t -= dt; if (D.t < 0) { D.t = 2.6; const k = D.d - d; if (Math.abs(k) > 3) call(d < 10 ? 'Very hot!' : k > 0 ? (d < 30 ? 'Hot!' : 'Warmer') : 'Colder'); D.d = d; }
    },
    tug(dt, t) {
      const n = D.n; if (!D.on) { n.pose = null; if (far(s.at[0] - 4, s.at[1]) < 2.2) { D.on = 1; D.cd = 2.2; c.place(s.at[0] - 4, s.at[1], Math.PI / 2); c.narrow ? c.view(Math.PI / 2 + .35, .24) : c.view(Math.PI + .3, .14); s.txt = 'Pull on green, brace on red'; c.hud(); call('Take the rope'); c.rope(D.r, 'Get ready', 0); } else return D.rope.position.y = .06; }
      if (D.cd > 0) { D.cd -= dt; if (D.cd <= 0) { call('Pull!'); sfx.perfect(4); D.t = 2.2; } } else {
        D.t -= dt; if (D.t < 0) { D.heave = !D.heave; D.t = D.heave ? 1.15 + Math.random() * .5 : 1.5 + Math.random() * .9; call(D.heave ? 'Brace!' : 'Pull!'); D.heave ? sfx.miss() : sfx.good(); }
        D.r -= dt * (D.heave ? .1 : .045); if (D.r >= 1) { c.rope(); n.pose = null; call('Over the line!'); return c.next(); } if (D.r <= 0) { c.rope(); n.pose = null; return lose('Pulled over', 'Foreman Bolt won this one. Ask Vic the Voice for a rematch'); }
      }
      D.str = Math.max(0, D.str - dt * 3); D.rate = Math.max(0, D.rate - dt); const o = (.5 - D.r) * 3.4; D.o = (D.o || 0) + (o - (D.o || 0)) * Math.min(1, dt * 8); P.x = s.at[0] - 4 + D.o; P.z = s.at[1]; n.x = s.at[0] + 4 + D.o; D.rope.position.set(s.at[0] + D.o, height(...s.at) + 1.0, s.at[1]); D.flag.position.set(s.at[0] + D.o, D.rope.position.y - .14, s.at[1]);
      n.pose = () => pull(t, D.heave ? 1 : .25, 1); c.rope(D.r, D.cd > 0 ? 'Get ready' : D.heave ? 'Brace!' : 'Pull!', D.cd > 0 ? 0 : D.heave ? 2 : 1);
    },
    steady(dt) {
      const vx = (P.x - D.x) / Math.max(dt, .001), vz = (P.z - D.z) / Math.max(dt, .001); D.x = P.x; D.z = P.z; if (Math.hypot(vx, vz) > 14) return; const k = Math.min(1, dt * 9), ax = vx - D.vx, az = vz - D.vz; D.vx += ax * k; D.vz += az * k; const v = Math.hypot(D.vx, D.vz);
      D.w += Math.hypot(ax, az) * k * .036 + Math.max(0, v - 5) * dt * .3 - dt * .34; D.bump -= dt; if (D.bump < 0) for (const n of c.npcs) if (n.loop && far(n.x, n.z) < .95) { D.w += .4; D.bump = 2; call('Watch out!'); break; }
      D.w = clamp(D.w, 0, 1); const q = Math.sin(performance.now() / 90) * D.w * .16; D.m.rotation.set(D.w * .1 + q, 0, q * 1.3); c.bar(1 - D.w); if (D.w > .7 && !D.warn) { D.warn = 1; call('Careful!'); } if (D.w < .4) D.warn = 0;
      if (D.w >= 1) { sfx.fail(); return lose('Splat!', 'The cake fell. Dana has a spare, ask for it and walk smoothly'); } if (far(...s.to) < 2.3) return c.next();
    },
    follow(dt, t) {
      const p = D.p, d = far(D.x, D.z); if (!D.on) { if (d < 6) { D.on = 1; D.t = 2; call('Go, Rex!'); sfx.bark(); } else { place(); return; } }
      D.t -= dt; if (D.t < 0) { const g = D.gait; D.gait = g === 2 ? 1 : g === 1 ? 0 : Math.random() < .45 ? 2 : 1; D.t = [2.5, 4.5, 1.6][D.gait] + Math.random() * 1.6; if (D.gait === 1) sfx.bark(); } const want = [4.5, 6.9, 0][D.gait]; D.v += clamp(want - D.v, -dt * 9, dt * 9); D.run += D.v * dt;
      if (walkTo(D, D.route[D.k], D.v, dt) < .1) { D.k++; if (D.k >= D.route.length) { sfx.bark(); call('Good dog!'); return c.next(); } }
      const L = D.leash ?? 1; D.leash = clamp(L + (d > 10 ? -.2 : .25) * dt, 0, 1); if (d > 10 && L >= 1) call('Keep up!'); c.bar(D.leash); if (D.leash <= 0) return lose('Lost him', 'Rex ran off and went back to Officer Vega. Ask for another try'); place();
      function place() { const y = groundAt(D.x, D.z, .6); p.a.position.set(D.x, y, D.z); let a = D.ry - p.a.rotation.y; p.a.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 9); legs(p, D.v, dt, t); p.H.rotation.x = D.gait === 2 && D.on ? .9 : 0; p.H.position.y = D.gait === 2 && D.on ? .27 : .4; }
    },
  };
  // both sides lean away from the rope; k is how hard they strain
  const pull = (t, k, big) => ({ ...idle(t, .5), hips: [0, .86 - k * .06, -.16 - k * .14], hipsR: [-.22 - k * .22 + Math.sin(t * 17) * .012 * k, 0, 0], chest: [.06, 0, 0], head: [.16 + k * .1, 0, 0], footL: { p: [.17, .09, .34], r: -.12, yaw: .2 }, footR: { p: [.17, .09, -.08], yaw: .5 }, armL: { p: [.07, 1.03, .34 - k * .06], pole: [1, -.7, -.2] }, armR: { p: [.07, 1.0, .14 - k * .06], pole: [1, -.7, -.5] } });

  const api = {
    get lock() { return s?.t === 'tug' && !!D?.on || s?.t === 'race' && D?.go > .4; }, get D() { return D; }, get tug() { return s?.t === 'tug' && !!D?.on; },
    get focus() { return s?.t === 'tug' && D?.on ? V3(s.at[0] + (D.o || 0) * .6 - (c.narrow ? 1.5 : 0), height(...s.at) + (c.narrow ? .5 : .9), s.at[1]) : null; },
    pose: t => s?.t === 'tug' && D?.on ? pull(t, D.heave ? .9 : D.str, 0) : null,
    has: t => t in START,
    start(st) { away.forEach(home); away = []; s = st; D = null; START[s.t]?.(); if (s.pet) c.give(pet(s.pet).a, .92, .34); },
    step(dt, t) { if (s && STEP[s.t] && c.Q) STEP[s.t](dt, t); },
    // runs every frame, also with no job on: water drops, and people who walk back home once you are gone
    always(dt) { drops = drops.filter(o => { o.t -= dt; o.v.y -= 9 * dt; o.m.position.addScaledVector(o.v, dt); if (o.t < 0) o.m.removeFromParent(); return o.t > 0; }); if (away.length && (!s || !STEP[s.t])) away = away.filter(n => { n.walk = 0; n.pose = null; if (far(n.x, n.z) < 26) return true; home(n); return false; }); },
    drop() { objs.forEach(m => { m.removeFromParent(); m.traverse(o => { o.geometry?.dispose(); }); }); objs = []; c.rope(); s = D = null; },
    target() { if (!s || !D) return undefined; const v = a => V3(a[0], 0, a[1]); if (s.t === 'douse') { if (!c.hold) return v(s.water); const f = D.fires.filter(f => f.hp > 0).sort((a, b) => far(a.x, a.z) - far(b.x, b.z))[0]; return f ? v([f.x, f.z]) : null; } if (s.t === 'race') return D.me < s.pts.length ? v(s.pts[D.me]) : null; if (s.t === 'seek') return null; if (s.t === 'tug') return D.on ? null : v([s.at[0] - 4, s.at[1]]); if (s.t === 'steady') return v(s.to); if (s.t === 'follow') return v([D.x, D.z]); },
    near(add) {
      if (s?.t === 'douse') { if (!c.hold) add(...s.water, 2, 'Fill the bucket', () => { c.give(bucket(1), .98, .36); sfx.water(); }, 4); else for (const f of D.fires) if (f.hp > 0) add(f.x, f.z, 3.2, 'Throw the water', () => { const dx = f.x - P.x, dz = f.z - P.z, l = Math.hypot(dx, dz) || 1; splash(P.x + dx / l * .5, P.y + 1.2, P.z + dz / l * .5, dx / l, dz / l); c.release(); f.hp -= .5 + (c.S.mus.arms + c.S.mus.shoulders) / 260; sfx.water(); call(f.hp <= 0 ? 'Fire out!' : 'Again!'); if (f.hp <= 0) sfx.check(); c.hud(); }, 4); }
      if (s?.t === 'seek') add(D.x, D.z, 2.2, 'Pick up Pickles', () => { sfx.meow(1); call('Found!'); c.next(); }, 4);
    },
    key(k) {
      if (s?.t !== 'tug' || !D.on) return false; if (k === 'Escape') { lose('Let go', 'You let go of the rope. Ask Vic the Voice for a rematch'); return true; } if (k !== 'KeyE' && k !== 'Space') return false; if (D.cd > 0 || D.rate > .05) return true; D.rate = .11;
      if (D.heave) { D.r -= .035; D.str = .2; sfx.miss(); } else { const m = c.S.mus; D.r += .022 + (m.back + m.legs + m.arms) / 300 * .014; D.str = 1; sfx.step(1); } return true;
    },
  };
  return api;
}
