// Iron Bay: city grid, gym interior, shops, forest, hill, quarry, beach, sky.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

let seed = 7; export const rnd = (a = 1, b = 0) => { seed = (seed * 16807) % 2147483647; return b + (a - b) * (seed / 2147483647); };
const pick = a => a[Math.floor(rnd() * a.length) % a.length];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C = c => new THREE.Color(c);

// ---------- colliders ----------
export const boxes = [], circles = [];
export const solid = (x, z, w, d, y0 = 0, y1 = 50, tag) => { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, tag }; boxes.push(b); return b; };
export const post = (x, z, r, y1 = 50) => { const c = { x, z, r, y1 }; circles.push(c); return c; };

// ---------- terrain ----------
export const TRAIL = [[0, -90], [0, -126], [-10, -148], [-20, -168], [-32, -184], [-45, -195]], QTRAIL = [[0, -126], [22, -138], [48, -146]];
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const lineD = (x, z, L) => { let d = 1e9; for (let i = 1; i < L.length; i++) d = Math.min(d, segD(x, z, L[i - 1], L[i])); return d; };
const quarry = (x, z) => 1 - ss(20, 30, Math.hypot(x - 62, (z + 152) * 1.1));
export function height(x, z) {
  if (z > 88) return -Math.min(5, Math.pow(Math.max(0, z - 88) / 24, 1.4) * .8);
  if (z > -93 && Math.abs(x) < 95) return 0;
  const n = ss(-93, -112, z), ax = Math.abs(x);
  let h = n * (Math.sin(x * .07 + 1) * Math.cos(z * .06) * 1.1 + 1.1);
  h *= ss(3, 14, Math.min(lineD(x, z, TRAIL), lineD(x, z, QTRAIL))) * .9 + .1;
  h *= 1 - quarry(x, z);
  const r2 = (x + 45) ** 2 + (z + 195) ** 2; h += 26 * Math.exp(-r2 / (2 * 27 * 27));
  const top = 1 - ss(5, 11, Math.sqrt(r2)); h += (25.4 - h) * top * (r2 < 150 ? 1 : 0);
  h += ss(172, 215, ax) * 26 * ss(100, 60, z) + ss(-312, -352, z) * 28;
  return h;
}
export function groundAt(x, z, y) {
  let g = height(x, z);
  for (const b of boxes) if (b.y1 <= y + .5 && b.y1 > g && x > b.x0 - .1 && x < b.x1 + .1 && z > b.z0 - .1 && z < b.z1 + .1) g = b.y1;
  return g;
}

// ---------- merged geometry with vertex colours ----------
const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), P3 = (x, y, z) => new THREE.Vector3(x, y, z);
export class Batch {
  constructor(uv) { this.p = []; this.n = []; this.c = []; this.uv = uv ? [] : null; }
  add(g, x, y, z, color, o = {}) {
    g = g.index ? g.toNonIndexed() : g.clone(); te.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
    g.applyMatrix4(tmpM.compose(P3(x, y, z), tq.setFromEuler(te), P3(o.sx || 1, o.sy || 1, o.sz || 1)));
    const c = C(color), a = g.attributes; for (const v of a.position.array) this.p.push(v); for (const v of a.normal.array) this.n.push(v);
    for (let i = 0; i < a.position.count; i++) this.c.push(c.r, c.g, c.b);
    if (this.uv) for (const v of a.uv.array) this.uv.push(v); return this;
  }
  box(x, y, z, w, h, d, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, c, o); }
  cyl(x, y, z, r, h, c, o = {}) { return this.add(new THREE.CylinderGeometry(o.rt ?? r, r, h, o.s || 14), x, y + h / 2, z, c, o); }
  ball(x, y, z, r, c, o) { return this.add(new THREE.IcosahedronGeometry(r, 2), x, y, z, c, o); }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); return g;
  }
  mesh(mat = flat, cast = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}
export const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .15 });
export const glow = new THREE.MeshStandardMaterial({ color: '#fff6dd', emissive: '#ffd890', emissiveIntensity: .4 });

export function label(text, w, h, o = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d');
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, c.height); }
  let s = c.height * (o.size || .62); g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `${s}px "Bowlby One", "Arial Black", sans-serif`; s *= .95; } while (g.measureText(text).width > 950);
  g.fillStyle = o.fg || '#fff'; g.fillText(text, 512, c.height * .53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: !o.bg, roughness: .6, emissive: '#fff', emissiveMap: t, emissiveIntensity: .35 })); signs.push(m.material); return m;
}
const signs = [];

export const STATIONS = [
  { id: 'squat', name: 'Squat rack', group: 'legs', ex: 'squat', x: 21, z: -36.5, ry: Math.PI, bar: 1 },
  { id: 'press', name: 'Overhead press', group: 'shoulders', ex: 'press', x: 30, z: -36.5, ry: Math.PI, bar: 1 },
  { id: 'curl', name: 'Dumbbell curls', group: 'arms', ex: 'curl', x: 39, z: -36.5, ry: Math.PI, db: 1 },
  { id: 'bench', name: 'Bench press', group: 'chest', ex: 'bench', x: 20.5, z: -28, ry: Math.PI / 2, bar: 1 },
  { id: 'situp', name: 'Sit-up mat', group: 'core', ex: 'situp', x: 30, z: -29.5, ry: Math.PI / 2 },
  { id: 'pull', name: 'Pull-up bar', group: 'back', ex: 'pull', x: 40, z: -29, ry: Math.PI },
  { id: 'run', name: 'Treadmill', group: 'stamina', ex: 'run', x: 38, z: -21.4, ry: 0 },
];
export const GYM = { x0: 9, x1: 51, z0: -48, z1: -18 };
// The player's flat on the ground floor and the workout area by the pond
export const HOME = { x0: 9.5, x1: 26.5, z0: 10.5, z1: 23.5 }, PARK = { x0: -47, x1: -12.6, z0: 40.5, z1: 50.5 };
export const inHome = p => p.x > HOME.x0 && p.x < HOME.x1 && p.z > HOME.z0 && p.z < HOME.z1;
export const inPark = p => p.x > PARK.x0 && p.x < PARK.x1 && p.z > PARK.z0 && p.z < PARK.z1;
// Park equipment: where each piece stands and which way it runs
export const PARKAT = { rail: [-44.4, 43.9], benchA: [-41.3, 43.9], low: [-37.2, 43.9], barA: [-33.6, 43.9], mat: [-29.9, 43.9], benchB: [-27, 43.9], dip: [-23.7, 43.9], box: [-21, 43.9], lawn: [-18.9, 43.9], benchC: [-16.9, 43.9], barB: [-14.2, 43.9] };
export const PARKSPOT = { chest: -42.8, back: -35.4, shoulders: -29.9, arms: -25.3, legs: -20, core: -15.4 }; // walk-up points at z 46
export const PATH = [[-49, 12], [-11, 12], [-11, 48.5], [-49, 48.5]];
export const inGym = p => p.x > GYM.x0 && p.x < GYM.x1 && p.z > GYM.z0 && p.z < GYM.z1;

export function barbell() {
  const g = new THREE.Group(), b = new Batch(); b.cyl(0, -1.05, 0, .016, 2.1, '#c9ced4', { s: 10 }); for (const s of [-1, 1]) b.cyl(0, s * .74 - .012, 0, .035, .024, '#a9afb6'); const bar = b.mesh(shiny); bar.rotation.z = Math.PI / 2; g.add(bar);
  g.plates = ['#ff5a4e', '#ffc53d', '#12b5b0'].map((c, i) => { const q = new Batch(); for (const s of [-1, 1]) { q.cyl(0, s * (.785 + i * .055) - .022, 0, .215 - i * .022, .044, c, { s: 26 }); q.cyl(0, s * (.785 + i * .055) - .025, 0, .07, .05, '#e8e8e8'); } const m = q.mesh(shiny); m.rotation.z = Math.PI / 2; g.add(m); return m; });
  g.load = n => g.plates.forEach((p, i) => p.visible = i < n); g.load(1); return g;
}
export function dumbbell() { const q = new Batch(); q.cyl(0, -.15, 0, .016, .3, '#c9ced4'); for (const s of [-1, 1]) q.cyl(0, s * .115 - .035, 0, .075, .07, '#2a2f38', { s: 8 }).cyl(0, s * .115 - .037, 0, .04, .074, '#ff5a4e', { s: 8 }); const m = q.mesh(shiny); return m; }
export function crate() { const q = new Batch(); q.box(0, 0, 0, .56, .46, .42, '#c98f55'); for (const y of [.0, .39]) q.box(0, y, 0, .59, .07, .45, '#a06c3a'); q.box(0, .12, .215, .26, .18, .01, '#fbf3e0'); return q.mesh(); }
export function parcel() { const q = new Batch(); q.box(0, 0, 0, .36, .26, .3, '#d6a566').box(0, 0, 0, .06, .263, .303, '#fbf3e0'); return q.mesh(); }
export function boulder(r = 1.05, c = '#9a958c') {
  const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + .09 * Math.sin(x * 4 + y * 3) + .06 * Math.sin(z * 6 - y * 4); p.setXYZ(i, x * r * k, y * r * k, z * r * k); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .95, flatShading: true })); m.castShadow = m.receiveShadow = true; return m;
}
// ---------- gym machines ----------
// Each machine is a still frame plus parts that follow the hands, feet and seat, so grips fit every body size.
export const MACHINES = [
  { id: 'latpull', name: 'Lat pulldown', group: 'back', x: 12.5, z: -45 }, { id: 'cablerow', name: 'Seated row', group: 'back', x: 16.8, z: -45.4 }, { id: 'chestpress', name: 'Chest press', group: 'chest', x: 21.1, z: -45 }, { id: 'pecdeck', name: 'Chest fly', group: 'chest', x: 25.3, z: -45 },
  { id: 'shpress', name: 'Shoulder press', group: 'shoulders', x: 29.5, z: -45 }, { id: 'legpress', name: 'Leg press', group: 'legs', x: 33.7, z: -45.2 }, { id: 'legext', name: 'Leg extension', group: 'legs', x: 38, z: -45 }, { id: 'abcrunch', name: 'Ab crunch', group: 'core', x: 42.2, z: -45 }, { id: 'captain', name: 'Knee raise chair', group: 'core', x: 46.6, z: -45 },
  { id: 'cable', name: 'Cable tower', group: 'arms', x: 12, z: -36.4, ry: Math.PI }, { id: 'bike', name: 'Exercise bike', group: 'stamina', x: 43.9, z: -23.6 }, { id: 'elliptical', name: 'Elliptical', group: 'stamina', x: 48.6, z: -23.6 }, { id: 'rower', name: 'Rowing machine', group: 'stamina', x: 47.6, z: -31 },
];
const MF = '#eef1f3', MD = '#1d232b', MG = '#59636e', MA = '#ff5a4e', MT = '#12b5b0';
function buildMachine(scene, m, W, screens) {
  const q = new Batch(), ry = m.ry || 0, sg = ry ? -1 : 1, w = (x, y, z) => P3(m.x + x * sg, .15 + y, m.z + z * sg), k = m.id, movers = [], mk = (geo, c) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: .4, metalness: .1 })); o.castShadow = true; scene.add(o); return o; };
  const UP = P3(0, 1, 0), dv = P3(0, 0, 0), link = (r, c, from) => { const o = mk(new THREE.CylinderGeometry(r, r, 1, 10), c); return to => { dv.copy(to).sub(from); const l = Math.max(.01, dv.length()); o.position.copy(from).addScaledVector(dv, .5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(UP, dv.divideScalar(l)); }; };
  const bar = (len, r, c) => mk(new THREE.CylinderGeometry(r, r, len, 12).rotateZ(Math.PI / 2), c), grip = c => mk(new THREE.CylinderGeometry(.021, .021, .15, 12), c), mid = (a, b) => a.clone().add(b).multiplyScalar(.5);
  // weight stack in a slim white tower; the top plates ride up as the rep is finished
  const tower = (x, z, h = 1.95) => { q.box(x, 0, z, .5, .1, .36, MD).box(x - .2, .1, z, .07, h, .28, MF).box(x + .2, .1, z, .07, h, .28, MF).box(x, h, z, .5, .12, .32, MF).box(x, h - .16, z + .145, .34, .14, .02, k.length % 2 ? MA : MT); for (let i = 0; i < 6; i++) q.box(x, .12 + i * .062, z, .32, .055, .2, MG); const g = new Batch(); for (let i = 0; i < 5; i++) g.box(0, i * .062, 0, .32, .055, .2, i ? MG : MA); g.cyl(0, .3, 0, .012, .5, '#c9ced4'); const s = g.mesh(shiny); scene.add(s); movers.push(h2 => s.position.copy(w(x, .5 + (1 - h2.e) * .38, z))); };
  const pad = (x, y, z, W2, H, D2, o) => q.box(x, y, z, W2, H, D2, MD, o).box(x, y + H * .5 - .006, z, W2 + .012, .012, D2 + .012, MA, o);
  const seat = (y = .5, back = 1, lean = -.1) => { pad(0, y - .09, .03, .44, .09, .44); q.box(0, .05, 0, .1, y - .13, .12, MF).box(0, 0, 0, .7, .06, .12, MF).box(0, 0, -.1, .12, .06, 1, MF); if (back) { q.box(0, y + .06, -.24, .38, .72, .09, MD, { rx: lean }).box(0, .06, -.4, .1, y + .5, .1, MF); } };
  const arms = (p, c = MF) => { for (const s of [0, 1]) { const l = link(.026, c, w((s ? -1 : 1) * p[0], p[1], p[2])), g = grip(MD); movers.push(h => { l(h.hand[s]); g.position.copy(h.hand[s]); g.rotation.set(p[3] || 0, 0, p[4] || 0); }); } };
  let rest = null, lx = 1.5, lz = 1.6;
  if (k === 'latpull') { seat(.5, 0); tower(0, -.62, 2.25); q.box(0, 2.2, -.2, .1, .1, 1, MF).box(0, .62, .3, .1, .1, .1, MF).box(0, .05, .34, .08, .6, .08, MF); q.add(new THREE.CylinderGeometry(.07, .07, .44, 14), 0, .74, .3, MD, { rz: Math.PI / 2 }); const c = link(.007, '#222', w(0, 2.2, .14)), b = bar(1.05, .017, '#d5dade'); movers.push(h => { const m2 = mid(...h.hand); c(m2); b.position.copy(m2); }); rest = [[.36, 1.62, .12]]; }
  if (k === 'cablerow') { pad(0, .34, -.1, .4, .09, .9); q.box(0, 0, .2, .12, .34, .1, MF).box(0, 0, -.4, .12, .34, .1, MF).box(0, 0, .35, .12, .07, 1.7, MF); for (const s of [-1, 1]) q.box(s * .15, .22, .84, .18, .3, .04, MD, { rx: -.35 }); tower(0, 1.32, 1.6); const c = link(.007, '#222', w(0, .72, 1.15)), b = bar(.24, .018, MD); movers.push(h => { const m2 = mid(...h.hand); c(m2); b.position.copy(m2); }); rest = [[.1, .72, .55]]; }
  if (k === 'chestpress') { seat(); tower(0, -.72); arms([.42, 1.62, -.34, Math.PI / 2]); q.box(0, 1.56, -.4, .95, .1, .1, MF); rest = [[.3, .95, .16]]; }
  if (k === 'pecdeck') { seat(); tower(0, -.72); arms([.3, 1.66, -.22]); q.box(0, 1.62, -.34, .7, .1, .3, MF); rest = [[.6, 1, .1]]; }
  if (k === 'shpress') { seat(.5, 1, -.06); tower(0, -.72); arms([.5, 1.1, -.5, Math.PI / 2]); q.box(0, 1.04, -.52, 1.08, .1, .1, MF); rest = [[.3, 1.15, .1]]; }
  if (k === 'legext') { seat(.6); tower(0, -.72); for (const s of [-1, 1]) q.box(s * .27, .54, 0, .05, .05, .3, MF).cyl(s * .27, .56, .08, .018, .12, MD); const l = link(.03, MF, w(.27, .54, .3)), b = mk(new THREE.CylinderGeometry(.055, .055, .46, 14).rotateZ(Math.PI / 2), MD); movers.push(h => { const m2 = mid(...h.foot); m2.y += .06; m2.z += .075; b.position.copy(m2); l(m2.clone().setX(m.x + .27)); }); rest = [[.27, .62, 0], [.1, .12, .4]]; }
  if (k === 'abcrunch') { seat(); tower(0, -.72); arms([.34, 1.3, -.34]); q.box(0, 1.26, -.4, .8, .1, .1, MF).add(new THREE.CylinderGeometry(.06, .06, .44, 14), 0, .2, .4, MD, { rz: Math.PI / 2 }).box(0, .03, .4, .08, .2, .08, MF); rest = [[.17, 1.45, .05]]; }
  if (k === 'captain') { for (const s of [-1, 1]) { q.box(s * .36, 0, -.3, .09, 1.35, .09, MF).box(s * .36, 0, 0, .1, .07, 1, MF).box(s * .3, 1.14, .02, .14, .07, .46, MD).cyl(s * .3, 1.2, .24, .02, .14, MD).box(s * .3, .3, .1, .2, .04, .3, MD); } q.box(0, 1.1, -.24, .36, .75, .08, MD).box(0, 1.2, -.32, .8, .1, .08, MF).box(0, 1.35, -.3, .1, .6, .08, MF); rest = [[.3, 1.28, .24]]; lz = 1.1; }
  if (k === 'legpress') {
    q.box(0, 0, .5, .12, .08, 2.2, MF).box(-.42, 0, 1.25, .1, .08, .9, MF).box(.42, 0, 1.25, .1, .08, .9, MF); pad(0, .36, -.02, .44, .09, .42, { rx: .12 }); q.box(0, .4, -.42, .42, .8, .1, MD, { rx: -.75 }).box(0, .06, -.05, .12, .32, .12, MF).box(0, .06, -.62, .1, .62, .1, MF);
    for (const s of [-1, 1]) q.add(new THREE.CylinderGeometry(.03, .03, 1.75, 12), s * .42, .92, 1.02, '#c9ced4', { rx: Math.PI / 4 }).box(s * .42, .05, 1.62, .08, 1.5, .08, MF).box(s * .3, .5, .02, .04, .04, .24, MF);
    const g = new Batch(); g.box(0, -.03, 0, .74, .06, .56, MD).box(0, .03, 0, .7, .015, .5, MG); for (const s of [-1, 1]) { g.box(s * .42, .03, 0, .1, .1, .3, MF); for (let i = 0; i < 2; i++) g.add(new THREE.CylinderGeometry(.21, .21, .045, 24), s * (.53 + i * .055), .06, 0, i ? '#ffc53d' : MA, { rz: Math.PI / 2 }); } const s = g.mesh(shiny); scene.add(s); s.rotation.x = Math.PI / 4;
    movers.push(h => { const m2 = mid(...h.foot); s.position.set(m.x, m2.y + .075, m2.z + .085); }); rest = [[.3, .62, .1], [.14, 1.05, .62]]; lz = 2.6; }
  if (k === 'cable') { for (const s of [-1, 1]) q.box(s * .5, 0, .72, .12, 2.3, .16, MF).box(s * .5, 0, .55, .14, .06, .9, MD); q.box(0, 2.2, .72, 1.12, .14, .16, MF).box(0, 0, .72, 1, .07, .12, MF); tower(0, .9, 2.05); const hi = link(.007, '#222', w(0, 2.16, .46)), lo = link(.007, '#222', w(0, .2, .46)), b = bar(.46, .017, '#d5dade'); movers.push(h => { const m2 = mid(...h.hand), up = h.ex !== 'cablecurl'; hi(up ? m2 : w(0, 2.12, .46)); lo(up ? w(0, .24, .46) : m2); b.position.copy(m2); }); rest = [[.13, 1.28, .32]]; }
  const screen = (x, y, z, o) => screens.box(x, y, z, .46, .28, .03, '#9fe8e4', o);
  const crank = (y, z, r, flip) => { const g = new Batch(); g.add(new THREE.CylinderGeometry(.03, .03, .26, 12), 0, 0, 0, MG, { rz: Math.PI / 2 }); for (const s of [-1, 1]) g.box(s * .11, s > 0 ? -r : 0, 0, .03, r, .04, MG).box(s * .17, (s > 0 ? -r : r) - .015, 0, .11, .03, .1, MD); const c = g.mesh(shiny); scene.add(c); c.position.copy(w(0, y, z)); return c; };
  if (k === 'bike') { q.box(0, 0, 0, .12, .07, 1.25, MF).box(0, 0, -.55, .5, .06, .1, MD).box(0, 0, .6, .5, .06, .1, MD).box(0, .05, -.24, .08, .86, .1, MF, { rx: -.14 }).box(0, .05, .5, .09, 1.05, .12, MF, { rx: -.08 }).add(new THREE.CylinderGeometry(.24, .24, .07, 28), 0, .36, .42, MD, { rz: Math.PI / 2 }).add(new THREE.CylinderGeometry(.17, .17, .075, 28), 0, .36, .42, MA, { rz: Math.PI / 2 }); pad(0, .88, -.27, .25, .08, .28); for (const s of [-1, 1]) q.box(s * .2, 1.12, .46, .035, .035, .3, MD); q.box(0, 1.1, .5, .44, .05, .05, MD).box(0, 1.25, .56, .5, .32, .03, MD, { rx: -.3 }); { const p = w(0, 1.1, .535); screen(p.x, p.y, p.z, { rx: -.3 }); } const c = crank(.4, .1, .16); movers.push(h => { if (h.t !== undefined) c.rotation.x = h.t * 5.6; }); lz = 1.1; }
  if (k === 'elliptical') { q.box(0, 0, .1, .5, .1, 1.7, MD).box(0, .1, .72, .14, 1.35, .14, MF).add(new THREE.CylinderGeometry(.3, .3, .3, 28), 0, .36, -.62, MD, { rz: Math.PI / 2 }).add(new THREE.CylinderGeometry(.2, .2, .31, 28), 0, .36, -.62, MT, { rz: Math.PI / 2 }).box(0, 1.4, .72, .5, .34, .04, MD, { rx: -.3 }); { const p = w(0, 1.27, .695); screen(p.x, p.y, p.z, { rx: -.3 }); } for (const s of [0, 1]) { const x = s ? -.13 : .13, X = s ? -.32 : .32, l = link(.024, MF, w(x, .42, -.62)), l2 = link(.024, MF, w(X, .75, .6)), l3 = link(.02, MF, w(X, .75, .6)), f = mk(new THREE.BoxGeometry(.13, .035, .34), MD), g = grip(MD); movers.push(h => { const p = h.foot[s].clone(); p.y -= .1; p.z += .06; f.position.copy(p); l(p); l3(p.clone().add(P3(0, 0, .2)).setX(m.x + X)); l2(h.hand[s].clone().add(P3(0, .1, 0))); g.position.copy(h.hand[s]); }); } rest = [[.3, 1.25, .4], [.11, .35, .1]]; lz = 1.3; }
  if (k === 'rower') { q.box(0, .3, -.1, .12, .07, 2.1, MF).box(0, 0, -1.1, .45, .06, .1, MD).box(0, .03, -1.1, .08, .3, .08, MF).box(0, 0, .95, .5, .32, .12, MF).add(new THREE.CylinderGeometry(.27, .27, .16, 28), 0, .5, 1.15, MD, { rz: Math.PI / 2 }).add(new THREE.CylinderGeometry(.18, .18, .17, 28), 0, .5, 1.15, MT, { rz: Math.PI / 2 }).box(0, .6, .98, .05, .55, .05, MF).box(0, 1.1, .96, .4, .28, .03, MD, { rx: -.2 }); { const p = w(0, 1, .94); screen(p.x, p.y, p.z, { rx: -.2 }); } for (const s of [-1, 1]) q.box(s * .13, .2, .66, .13, .32, .04, MD, { rx: -.6 }); const st = mk(new THREE.BoxGeometry(.34, .06, .26), MD), c = link(.007, '#222', w(0, .72, 1)), b = bar(.44, .017, MD); movers.push(h => { st.position.set(m.x, .15 + .42, h.hip.z); const m2 = mid(...h.hand); c(m2); b.position.copy(m2); }); rest = [[.16, .78, .5], [.1, .3, .6]]; lz = 1.9; }
  q.box(0, 0, k === 'legpress' ? .35 : .1, 1.5, .012, k === 'legpress' || k === 'rower' ? 3 : 2.3, C('#3d4854'));
  // bake the frame into the shared mesh
  const g = q.geo(); g.applyMatrix4(tmpM.compose(P3(m.x, .15, m.z), tq.setFromEuler(te.set(0, ry, 0)), P3(1, 1, 1))); const a = g.attributes, S0 = W.kit; for (const v of a.position.array) S0.p.push(v); for (const v of a.normal.array) S0.n.push(v); for (const v of a.color.array) S0.c.push(v);
  const s = W.stations[k] = { ...m, ry, y: .15, machine: 1, stand: [m.x, m.z + sg * lz], pose(h) { for (const f of movers) f(h); } };
  const hd = rest?.[0] || [.2, 1, .3], ft = rest?.[1] || [.12, .1, .4]; s.pose({ e: 1, t: .8, hand: [w(...hd), w(-hd[0], hd[1], hd[2])], foot: [w(...ft), w(-ft[0], ft[1], ft[2])], hip: w(0, .5, 0) });
  const long = k === 'legpress' ? 2.6 : k === 'rower' || k === 'cablerow' ? 2.2 : 1.5; solid(m.x, m.z + (k === 'legpress' ? .45 : k === 'cablerow' ? .4 : k === 'cable' ? -.7 : k === 'captain' || k === 'rower' || k === 'bike' || k === 'elliptical' ? 0 : -.3), k === 'cable' ? 1.2 : 1, k === 'cable' ? .7 : long, 0, 2, 'gear');
  const n = label(m.name.toUpperCase(), 2.2, .33, { fg: '#ffd34d' }); n.rotation.x = -Math.PI / 2; n.position.set(m.x, .2, m.z + (k === 'cable' ? .75 : lz - .12)); scene.add(n);
}
export function buildWorld(scene, touch) {
  const W = { map: [], spots: {}, stations: {} }, b = new Batch(), sh = new Batch(), fac = new Batch(true), em = new Batch(), glass = new Batch();
  const mapR = (x, z, w, d, c) => W.map.push([x, z, w, d, c]);
  // terrain
  const tg = new THREE.PlaneGeometry(440, 520, 220, 260); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -100);
  const tp = tg.attributes.position, tc = new Float32Array(tp.count * 3), GR = C('#7dae4b'), GR2 = C('#5f9440'), SA = C('#efd9a7'), SW = C('#d3b57d'), DI = C('#c89f6b'), RO = C('#a9a197');
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), h = height(x, z); tp.setY(i, h - (z > -93 && z < 88 && Math.abs(x) < 95 ? .06 : 0));
    const c = GR.clone().lerp(GR2, .5 + .5 * Math.sin(x * .11) * Math.cos(z * .13 + x * .05));
    if (z > 86) c.copy(SA).lerp(SW, ss(107, 113, z)); else if (z < -90 || Math.abs(x) > 95) { c.lerp(DI, 1 - ss(1.8, 3.6, Math.min(lineD(x, z, TRAIL), lineD(x, z, QTRAIL)))); c.lerp(RO, quarry(x, z) * .95); const s = Math.hypot(height(x + 1, z) - h, height(x, z + 1) - h); c.lerp(RO, ss(.62, .85, s)); }
    tc.set([c.r, c.g, c.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.computeVertexNormals();
  const ter = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); ter.receiveShadow = true; scene.add(ter);
  mapR(0, -220, 440, 260, '#6fa046'); mapR(0, 0, 440, 186, '#8db35c'); mapR(0, 100, 440, 24, '#efd9a7'); mapR(0, 150, 440, 80, '#2aa7b8'); for (const s of [-1, 1]) mapR(s * 196, -130, 48, 450, '#5f8f3c'); mapR(0, -333, 440, 36, '#5f8f3c'); mapR(62, -152, 46, 42, '#a9a197');

  // roads
  const road = new Batch(); const strip = (x, z, w, d) => { road.add(new THREE.PlaneGeometry(w, d), x, 0, z, '#5a6068', { rx: -Math.PI / 2 }); mapR(x, z, w, d, '#5f666e'); };
  strip(0, 0, 130, 130); strip(0, -79.5, 10, 29); strip(0, 76, 10, 23);
  const line = (x, z, w, d, c = '#f4efe0') => road.add(new THREE.PlaneGeometry(w, d), x, .012, z, c, { rx: -Math.PI / 2 });
  for (const a of [-60, 0, 60]) for (let t = -62; t < 63; t += 4) { if ([-60, 0, 60].some(q => Math.abs(q - t) < 8)) continue; line(a, t, .16, 1.9); line(t, a, 1.9, .16); }
  for (const x of [-60, 0, 60]) for (const z of [-60, 0, 60]) for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { if (Math.abs(x + s * 6.6) < 60) line(x + s * 6.6, z + i * 1.05, 1.9, .55); if (Math.abs(z + s * 6.6) < 60) line(x + i * 1.05, z + s * 6.6, .55, 1.9); }
  scene.add(road.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), false));
  // sidewalk slabs
  const slab = (x0, x1, z0, z1, c = '#e6dcc8', inner) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; b.box(x, -.1, z, w, .25, d, '#cfc4ae').box(x, .1, z, w - .5, .055, d - .5, c); if (inner) b.box(x, .12, z, w - 7, .045, d - 7, inner); solid(x, z, w, d, -1, .15, 'floor'); mapR(x, z, w, d, inner || c); };
  slab(-55, -5, -55, -5); slab(5, 55, -55, -5); slab(-55, -5, 5, 55, '#e6dcc8', '#86b84f'); slab(5, 55, 5, 55);
  slab(-92, -5, -92, -65); slab(5, 92, -92, -65); slab(-92, -65, -65, 65); slab(65, 92, -65, 65); slab(-92, -5, 65, 87, '#eedfc0'); slab(5, 92, 65, 87, '#eedfc0');
  mapR(0, 76, 10, 23, '#e2c390'); b.box(0, -.06, 88.5, 12, .12, 5, '#b98a55');

  // buildings
  const WALLS = ['#ffe7c2', '#ffb59a', '#8fd3cf', '#ffd36b', '#fff6e6', '#f58f7c', '#b9dcec', '#f3c6b2'], TRIM = '#fffaf0';
  const facade = (x, y, z, w, h, d, c) => {
    const fl = Math.max(1, Math.round(h / 3.3)), o = [Math.floor(rnd(4)) / 4, Math.floor(rnd(4)) / 4];
    for (const [ry, len, dx, dz] of [[0, w, 0, d / 2], [Math.PI, w, 0, -d / 2], [Math.PI / 2, d, w / 2, 0], [-Math.PI / 2, d, -w / 2, 0]]) {
      const g = new THREE.PlaneGeometry(len, h), u = g.attributes.uv, n = Math.max(1, Math.round(len / 3)); for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * n / 4 + o[0], u.getY(i) * fl / 4 + o[1]);
      fac.add(g, x + dx, y + h / 2, z + dz, c, { ry });
    }
  };
  const building = (x, z, w, d, floors, c = pick(WALLS), face = [0, 1]) => {
    const g = 3.6, h = floors * 3.3; b.box(x, .1, z, w + .3, g, d + .3, C(c).lerp(C('#7a5a48'), .35)); b.box(x, g, z, w + .7, .28, d + .7, TRIM); facade(x, g + .2, z, w, h, d, c);
    const top = g + .2 + h; b.box(x, top, z, w + .6, .35, d + .6, TRIM).box(x, top + .3, z, w - .4, .12, d - .4, '#b9a68c');
    if (floors < 4 && rnd() < .55) { const r = new THREE.ConeGeometry(.7071, 1, 4, 1); r.rotateY(Math.PI / 4); b.add(r, x, top + 1.25, z, '#c8553d', { sx: w + 1.2, sy: 2, sz: d + 1.2 }); }
    else { b.box(x + w * .2, top + .3, z - d * .15, 2.2, 1.1, 1.8, '#dfe4e4'); if (rnd() < .6) b.cyl(x - w * .22, top + .3, z + d * .1, 1, 2.2, '#c98f55').add(new THREE.ConeGeometry(1.15, .7, 14), x - w * .22, top + 2.85, z + d * .1, '#8a5a34'); }
    const n = Math.max(1, Math.floor(w / 4)), al = Math.abs(face[0]) ? d : w, m = Math.max(1, Math.floor(al / 4)); // shopfront windows on the street side
    for (let i = 0; i < m; i++) { const t = -al / 2 + (i + .5) * al / m, px = x + (face[0] ? face[0] * (w / 2 + .16) : t), pz = z + (face[1] ? face[1] * (d / 2 + .16) : t), sx = face[0] ? .08 : al / m - 1, sz = face[0] ? al / m - 1 : .08, door = i === (m >> 1); b.box(px, .15, pz, sx + (face[0] ? 0 : .3), 2.75, sz + (face[0] ? .3 : 0), TRIM); b.box(px + face[0] * .04, door ? .15 : .75, pz + face[1] * .04, sx, door ? 2.5 : 1.95, sz, door ? pick(['#12818a', '#b3402f', '#2d4a5e']) : '#2f4a58'); }
    solid(x, z, w + .3, d + .3, 0, top + 2); mapR(x, z, w, d, '#' + C(c).multiplyScalar(.9).getHexString());
  };
  const row = (axis, from, to, at, depth, lo, hi, face) => { let t = from; while (t < to - 7) { const w = Math.min(to - t, rnd(15, 9.5)), h = Math.round(rnd(hi, lo)); axis ? building(at, t + w / 2, depth, w - 1.2, h, undefined, face) : building(t + w / 2, at, w - 1.2, depth, h, undefined, face); t += w; } };
  row(0, -90, -46, -80, 15, 2, 5, [0, 1]); row(0, -46, -8, -81, 14, 1, 2, [0, 1]); row(0, 10, 90, -80, 15, 2, 6, [0, 1]);
  row(1, -62, 62, -81, 16, 2, 6, [1, 0]); row(1, -62, 62, 81, 16, 2, 7, [-1, 0]);
  row(0, -54, -8, -46, 11, 2, 4, [0, -1]); row(0, -52, -10, -31, 9, 3, 5, [0, 1]);

  // three walk-up shops
  const awn = (x, z, w, c) => { const n = Math.round(w / .8); for (let i = 0; i < n; i++) b.box(x - w / 2 + (i + .5) * w / n, 2.95, z + .8, w / n, .07, 1.9, i % 2 ? '#fffaf0' : c, { rx: .32 }); };
  W.shops = {};
  const shop = (id, x, name, c, items) => {
    const z = -14, w = 13, d = 12, zf = -8; b.box(x, .15, z, w, .04, d, '#d9b48a').box(x, .15, z - d / 2 + .15, w, 3.7, .3, '#fff3dc').box(x - w / 2 + .15, .15, z, .3, 3.7, d, c).box(x + w / 2 - .15, .15, z, .3, 3.7, d, c).box(x, 3.7, z, w, .35, d + .3, TRIM);
    facade(x, 4.05, z, w - .2, 6.6, d - .2, c); b.box(x, 10.65, z, w + .5, .4, d + .5, TRIM); b.box(x, 3.62, z, w - .5, .06, d - .5, '#fffaf0');
    b.box(x, .15, zf - 2.6, w - 4, 1.02, .9, '#a56a3b').box(x, 1.17, zf - 2.6, w - 3.8, .08, 1.05, '#fffaf0'); b.box(x, .3, zf - 2.12, w - 4.2, .7, .05, c);
    for (let r = 0; r < 3; r++) { b.box(x, 1 + r * .85, z - d / 2 + .6, w - 1.5, .07, .6, '#a56a3b'); for (let i = 0; i < 14; i++) items(b, x - w / 2 + 1.3 + i * .8, 1.07 + r * .85, z - d / 2 + .6, r, i); }
    em.box(x - 3, 3.5, zf - 3, 2.4, .08, .3, '#fff').box(x + 3, 3.5, zf - 3, 2.4, .08, .3, '#fff');
    awn(x, zf, w, c); const s = label(name, w - 1.5, 1.5, { fg: '#fffaf0' }); b.box(x, 3.75, zf + .1, w - .6, 1.7, .3, '#0e4a54'); s.position.set(x, 4.6, zf + .27); scene.add(s);
    solid(x, z - d / 2, w, .4); solid(x - w / 2, z, .4, d); solid(x + w / 2, z, .4, d); solid(x, zf - 2.6, w - 3.8, 1.05, 0, 1.25); solid(x, z, w, d, 3.6, 12, 'roof'); solid(x, z - d / 2 + .7, w, .9, 0, 3); mapR(x, z, w, d, c);
    W.shops[id] = { ry: 0, x, z: zf - 1.2, kx: x, kz: zf - 4 };
  };
  const cols = ['#ff5a4e', '#ffc53d', '#12b5b0', '#7ac143', '#ff8a3d', '#fffaf0'];
  shop('food', -46, 'FUEL KITCHEN', '#ff8a5c', (q, x, y, z, r, i) => r === 1 ? q.ball(x, y + .14, z, .15, cols[(i + r) % 5]) : q.cyl(x, y, z, .11, .4, cols[(i * 2 + r) % 5]).cyl(x, y + .4, z, .06, .08, '#fffaf0'));
  shop('gear', -30, 'IRON SUPPLY', '#2a9d97', (q, x, y, z, r, i) => r < 1 ? q.add(new THREE.CylinderGeometry(.24, .24, .08, 18), x, y + .25, z, cols[i % 3], { rx: Math.PI / 2 }) : r < 2 ? q.box(x, y, z, .5, .2, .3, cols[i % 5]) : q.ball(x, y + .2, z, .2, cols[i % 5], { sy: .9 }));
  shop('style', -14, 'STREET FIT', '#f4b93f', (q, x, y, z, r, i) => r < 1 ? q.box(x, y, z, .24, .16, .45, cols[i % 6]).box(x, y + .1, z - .1, .22, .16, .2, cols[i % 6]) : q.box(x, y, z, .46, .1 + (i % 3) * .08, .4, cols[(i + r) % 6]));

  // the gym
  const { x0, x1, z0, z1 } = GYM, gx = 30, gz = -33, gw = 42, gd = 30;
  mapR(gx, gz, gw, gd, '#e2483d'); b.box(gx, .1, gz, gw, .07, gd, '#59636e'); for (let i = 0; i < 380; i++) b.box(rnd(x1 - 1, x0 + 1), .165, rnd(z1 - 1, z0 + 1), .07, .008, .07, pick(['#7f8a95', '#6b7682', '#12b5b0']));
  b.box(gx, .15, z0 + .2, gw, 6.3, .4, '#e2483d').box(x0 + .2, .15, gz, .4, 6.3, gd, '#e2483d').box(x1 - .2, .15, gz, .4, 6.3, gd, '#e2483d').box(gx, 6.2, gz, gw + .8, .5, gd + .8, TRIM);
  b.box(gx, .15, z0 + .43, gw - .8, 6, .06, '#2c5661').box(x0 + .43, .15, gz, .06, 6, gd - .8, '#fbeed6').box(x1 - .43, .15, gz, .06, 6, gd - .8, '#fbeed6').box(x0 + .47, 1.7, gz, .05, .5, gd - .8, '#ff5a4e').box(x1 - .47, 1.7, gz, .05, .5, gd - .8, '#ff5a4e'); b.box(gx, 6.1, gz, gw - .8, .06, gd - .8, '#8796a3');
  for (let x = x0; x <= x1 + .1; x += 4) if (Math.abs(x - gx) > 1) b.box(x, .15, z1, .22, 4.3, .3, '#21303d');
  for (const s of [-1, 1]) { b.box(gx + s * 2.1, .15, z1, .25, 4.3, .35, '#21303d'); glass.box(gx + s * 11.6, .15, z1, 18.8, 4.2, .06, '#bfe6ea'); solid(gx + s * 11.6, z1, 18.9, .35); }
  b.box(gx, 4.35, z1, gw, 1.9, .5, '#e2483d'); b.box(gx, 6.7, z1 - 1, 17, 3, .4, '#0e4a54'); for (const s of [-7, 7]) b.box(gx + s, 6.5, z1 - 1.6, .25, 2.6, .8, '#21303d');
  const sg = label('IRON BAY GYM', 16, 2.4, { fg: '#ffd34d' }); sg.position.set(gx, 8.2, z1 - .78); scene.add(sg);
  const roofBar = barbell(); roofBar.load(3); roofBar.scale.setScalar(4); roofBar.position.set(gx, 10.9, z1 - 1); scene.add(roofBar);
  const wl = label('ONE MORE REP', 13, 1.5, { fg: '#ffd34d' }); wl.position.set(gx, 5.05, z0 + .5); scene.add(wl); const wl2 = label('REST DAYS COUNT', 12, 1.3, { fg: '#0e4a54' }); wl2.position.set(x0 + .52, 4.2, gz); wl2.rotation.y = Math.PI / 2; scene.add(wl2);
  const wl3 = label('EAT  TRAIN  SLEEP', 12, 1.3, { fg: '#0e4a54' }); wl3.position.set(x1 - .52, 4.2, gz); wl3.rotation.y = -Math.PI / 2; scene.add(wl3);
  solid(gx, z0, gw, .9); solid(x0, gz, .9, gd); solid(x1, gz, .9, gd); solid(gx, gz, gw, gd, 6, 9, 'roof');
  for (let x = 14; x < 50; x += 8) for (const z of [-44, -36.5, -29, -22]) em.box(x, 5.98, z, 5, .1, .16, '#fff');
  // light lines, zone floors and signs
  for (const z of [z0 + .52]) em.box(gx, 4.15, z, gw - 1.4, .06, .05, '#9fe8e4'); for (const x of [x0 + .52, x1 - .52]) em.box(x, 3.35, gz, .05, .06, gd - 2, '#9fe8e4');
  b.box(gx, .155, -44.8, 40.6, .02, 5.6, '#2f3944').box(30, .155, -36.4, 24, .02, 5, '#3a4550').box(44.6, .155, -22.8, 12, .02, 6.4, '#2f3944'); em.box(gx, .172, -41.95, 40.6, .012, .07, '#9fe8e4');
  for (const [t, x, z] of [['MACHINES', 30, -41.4], ['FREE WEIGHTS', 30, -33.4], ['CARDIO', 44.6, -26.5]]) { const n = label(t, 3.4, .5, { fg: '#eef1f3' }); n.rotation.x = -Math.PI / 2; n.position.set(x, .185, z); scene.add(n); }
  // equipment
  for (const st of STATIONS) {
    const { x, z } = st, s = W.stations[st.id] = { ...st, y: .15 }; b.box(x, .15, z, st.id === 'run' ? 1.6 : 3.4, .035, st.id === 'run' ? 2.6 : 3, C('#3d4854'));
    if (st.id === 'squat') { for (const q of [-.62, .62]) { b.box(x + q, .15, z - .42, .1, 2.5, .1, '#ff5a4e').box(x + q, .15, z + .9, .1, 2.5, .1, '#ff5a4e').box(x + q, 2.55, z + .24, .1, .1, 1.42, '#ff5a4e'); solid(x + q, z - .42, .14, .14, 0, 2.6); solid(x + q, z + .9, .14, .14, 0, 2.6); } b.box(x, 2.55, z - .42, 1.3, .1, .1, '#ff5a4e').box(x, 2.55, z + .9, 1.3, .1, .1, '#ff5a4e'); s.rest = [x, 1.62, z - .3, 0]; }
    if (st.id === 'press') { for (const q of [-.95, .95]) { b.box(x + q, .15, z - .55, .1, 1.3, .1, '#12b5b0').box(x + q, .15, z - .55, .1, .08, .7, '#12b5b0'); solid(x + q, z - .55, .14, .3, 0, 1.4); } s.rest = [x, 1.5, z - .55, 0]; }
    if (st.id === 'bench') { b.box(x + .05 - .4, .5, z, 1.5, .12, .34, '#ff5a4e').box(x + .1, .15, z, .1, .4, .3, '#21303d').box(x - .95, .15, z, .1, .4, .3, '#21303d'); for (const q of [-.62, .62]) b.box(x - .82, .15, z + q, .09, 1.05, .09, '#21303d'); solid(x - .35, z, 1.6, 1.3, 0, 1); s.rest = [x - .74, 1.2, z, Math.PI / 2]; s.stand = [x + .9, z]; }
    if (st.id === 'pull') { for (const q of [-.85, .85]) { b.box(x + q, .15, z, .12, 2.35, .12, '#ffc53d').box(x + q, .15, z, .12, .1, 1.3, '#ffc53d'); solid(x + q, z, .16, .4, 0, 2.6); } sh.add(new THREE.CylinderGeometry(.02, .02, 1.75, 10), x, 2.45, z, '#dfe4e8', { rz: Math.PI / 2 }); }
    if (st.id === 'situp') b.box(x, .16, z, 2.1, .06, .9, '#12b5b0');
    if (st.id === 'run') for (const q of [0, 2.6, -2.6]) { const X = x + q; b.box(X, .15, z, .95, .16, 2.1, '#21303d').box(X, .31, z - .05, .62, .015, 1.8, '#0f1216').box(X - .45, .15, z + .85, .07, 1.2, .07, '#c4cad0').box(X + .45, .15, z + .85, .07, 1.2, .07, '#c4cad0').box(X, 1.3, z + .88, .95, .4, .08, '#21303d', { rx: .35 }); em.box(X, 1.38, z + .82, .5, .22, .04, '#9fe8e4', { rx: .35 }); solid(X, z, 1, 2.1, 0, q ? 1.2 : .31); if (!q) s.y = .32; }
    if (st.bar) { const br = s.barbell = barbell(); br.position.set(...s.rest.slice(0, 3)); br.rotation.y = s.rest[3]; scene.add(br); }
    const n = label(st.name.toUpperCase(), 2.4, .36, { fg: '#ffd34d' }); n.rotation.x = -Math.PI / 2; n.position.set(x, .2, z + (st.id === 'run' ? 1.45 : 1.7)); scene.add(n);
  }
  b.box(39, .15, -38.6, 4.2, .12, .5, '#21303d').box(39, .7, -38.6, 4.2, .1, .5, '#21303d'); for (const s of [-2, 2]) b.box(39 + s, .15, -38.6, .1, .75, .5, '#21303d'); for (let i = 0; i < 9; i++) for (const y of [.36, .88]) sh.add(new THREE.CylinderGeometry(.08, .08, .32, 8), 37.3 + i * .43, y, -38.6, cols[i % 3], { rx: Math.PI / 2 }); solid(39, -38.6, 4.2, .6, 0, 1);
  b.box(20, .15, -21.5, 4, 1.05, .8, '#0e4a54').box(20, 1.2, -21.5, 4.2, .08, 1, TRIM); solid(20, -21.5, 4.2, 1, 0, 1.3); for (let i = 0; i < 5; i++) b.ball(16 + i * .02, .55, -34 + i * 1.1, .4, cols[i]); solid(16, -32, 1, 5.6, 0, 1);
  if (!touch) { const mir = new Reflector(new THREE.PlaneGeometry(38, 3.2), { textureWidth: 1600, textureHeight: 300, clipBias: .003, color: '#c9d6da' }); mir.position.set(gx, 2.25, z0 + .53); scene.add(mir); W.mirror = mir; b.box(gx, .5, z0 + .46, 38.3, 3.5, .05, '#1d232b'); }
  for (let i = 0; i < 9; i++) { const z = -33.4 + i * .82; b.box(x0 + .78, .15, z, .6, 2, .78, i % 3 === 1 ? '#12b5b0' : '#eef1f3').box(x0 + 1.09, .95, z + .24, .02, .22, .04, '#1d232b'); } solid(x0 + .8, -30.1, .8, 7.4, 0, 2.2);
  b.box(x0 + .8, .15, -24.6, .5, 1.25, .5, '#eef1f3').box(x0 + 1.06, .95, -24.6, .03, .3, .34, '#1d232b'); em.box(x0 + 1.08, 1.12, -24.6, .02, .06, .2, '#9fe8e4'); solid(x0 + .8, -24.6, .6, .6, 0, 1.4);
  for (const z of [-40.6, -27.6]) { b.box(x1 - .55, 2.3, z, .1, 1.5, 2.7, '#1d232b'); em.box(x1 - .61, 2.38, z, .02, 1.34, 2.54, '#9fe8e4'); for (let i = 0; i < 5; i++) b.box(x1 - .63, 2.5, z - .9 + i * .45, .02, .25 + (i * 7 % 4) * .2, .28, ['#ff5a4e', '#ffc53d', '#12b5b0'][i % 3]); }
  for (let i = 0; i < 6; i++) b.box(33.6 + i * .32, .15, -20, .26, .24 + i * .03, .26, ['#ff5a4e', '#ffc53d', '#12b5b0'][i % 3]);
  W.kit = new Batch(); for (const m of MACHINES) buildMachine(scene, m, W, em); buildMachine(scene, { id: 'bike', name: 'Exercise bike', group: 'stamina', x: 41.9, z: -23.6, spare: 1 }, { kit: W.kit, stations: W.spare = {} }, em); buildMachine(scene, { id: 'elliptical', name: 'Elliptical', group: 'stamina', x: 46.3, z: -23.6 }, { kit: W.kit, stations: W.spare }, em); scene.add(W.kit.mesh(shiny));
  // gym plaza
  for (const x of [17, 43]) { b.cyl(x, .15, -11, 1.5, .55, '#fffaf0', { s: 20 }).cyl(x, .6, -11, 1.35, .15, '#6b4a33', { s: 20 }); post(x, -11, 1.6, .8); }

  // the player's flat: a room you can walk into, two more floors above it
  function flat3() {
    const { x0, x1, z0, z1 } = HOME, x = 18, z = 17, w = 17, d = 13, c = '#8fd3cf', wall = '#fff3dc', wood = '#c98f55', dark = '#8a5a34';
    b.box(x, .1, z, w, .065, d, '#d9ae7c');
    b.box(x, .15, z1 - .15, w, 3.7, .3, c).box(x0 + .15, .15, z, .3, 3.7, d, c).box(x1 - .15, .15, z, .3, 3.7, d, c).box(x, 3.7, z, w + .5, .32, d + .5, TRIM).box(x, 3.62, z, w - .5, .06, d - .5, '#fffaf0');
    for (const s of [-1, 1]) { b.box(x + s * 5, .15, z0 + .15, 7, .75, .3, c).box(x + s * 5, 3, z0 + .15, 7, .75, .3, c).box(x + s * 1.35, .15, z0 + .15, .3, 3.6, .34, TRIM).box(x + s * 8.35, .15, z0 + .15, .3, 3.6, .3, c).box(x + s * 5, .9, z0 + .13, .1, 2.1, .12, TRIM).box(x + s * 5, .88, z0 + .1, 6.8, .08, .42, TRIM); glass.box(x + s * 4.9, .9, z0 + .15, 6.7, 2.1, .05, '#bfe6ea'); solid(x + s * 4.95, z0 + .15, 7.1, .34); }
    b.box(x, 2.95, z0 + .15, 2.5, .8, .3, c).box(x, .15, z0 - .3, 2.2, .04, 1, '#ff5a4e');
    solid(x, z1, w, .8); solid(x0, z, .8, d); solid(x1, z, .8, d); solid(x, z, w, d, 3.6, 12, 'roof');
    facade(x, 4, z, w, 6.6, d, c); b.box(x, 10.6, z, w + .6, .35, d + .6, TRIM); { const q = new THREE.ConeGeometry(.7071, 1, 4, 1); q.rotateY(Math.PI / 4); b.add(q, x, 11.9, z, '#c8553d', { sx: w + 1.2, sy: 2, sz: d + 1.2 }); }
    // shelves
    for (let i = 0; i < 4; i++) b.box(16.4, .2 + i * .62, 22.95, 2.6, .05, .4, wood); for (const q of [-1.3, 1.3]) b.box(16.4 + q, .15, 22.95, .06, 1.95, .4, wood); for (let i = 0; i < 24; i++) b.box(15.35 + (i % 8) * .29, .25 + (i >> 3) * .62, 22.95, .09 + (i * 7 % 5) * .02, .3 + (i * 3 % 4) * .05, .26, ['#ff5a4e', '#ffc53d', '#12b5b0', '#0e4a54', '#fffaf0'][i % 5]); solid(16.4, 22.95, 2.7, .5, 0, 2.1);
    // kitchen
    b.box(22.6, .15, 22.75, 6, .85, .7, '#12818a').box(22.6, 1, 22.72, 6.1, .06, .78, '#fffaf0').box(22.6, 2.1, 22.95, 4, .75, .4, '#12818a').box(25.3, .15, 22.6, .95, 2, .85, '#e8efef').box(24.82, 1.1, 22.6, .04, .5, .05, '#8f9aa0'); for (let i = 0; i < 7; i++) b.box(20 + i * .72, .25, 22.38, .62, .66, .03, '#1b98a0'); b.cyl(21, 1.06, 22.7, .15, .2, '#ff5a4e').box(23.2, 1.06, 22.75, .55, .28, .35, '#21303d'); solid(22.8, 22.7, 6.5, .9, 0, 1.2);
    b.box(23.2, .85, 19.7, 1.6, .06, 1, wood); for (const q of [-.7, .7]) for (const k of [-.4, .4]) b.box(23.2 + q, .15, 19.7 + k, .07, .7, .07, dark); b.ball(23.3, .98, 19.7, .1, '#ff8a3d').ball(23.1, .98, 19.65, .1, '#7ac143'); solid(23.2, 19.7, 1.7, 1.1, 0, 1);
    for (const q of [-1, 1]) { b.box(23.2 + q * 1.15, .6, 19.7, .42, .05, .42, '#ffc53d').box(23.2 + q * 1.34, .65, 19.7, .05, .45, .42, '#ffc53d').box(23.2 + q * 1.15, .15, 19.7, .3, .45, .3, '#21303d'); solid(23.2 + q * 1.15, 19.7, .45, .45, 0, .7); }
    b.box(26.02, 1.75, 19.7, .05, .8, 1.1, '#0e4a54').box(26, 1.83, 19.7, .05, .64, .94, '#12b5b0').box(14.6, .15, 11.5, .5, .06, .4, dark).box(14.6, .2, 11.55, .06, 1.1, .06, dark).box(14.6, .95, 11.6, .62, .8, .05, '#0e4a54', { rx: .15 }).box(14.6, 1.02, 11.64, .52, .64, .04, '#fffaf0', { rx: .15 }); for (const [i, c] of ['#ff5a4e', '#ffc53d', '#12b5b0'].entries()) b.box(14.44 + i * .16, 1.3, 11.69, .12, .2, .02, c, { rx: .15 }); solid(14.6, 11.5, .5, .4, 0, 1.2); W.deco = [14.6, 12.6];
    const hw = label('SMALL STEPS COUNT', 5.4, .6, { fg: '#0e4a54' }); hw.rotation.y = Math.PI; hw.position.set(16.4, 3, z1 - .38); scene.add(hw);
    // exercise corner: rug, mat, chair, bottles and the clear wall on the right
    b.box(18.4, .18, 16, 2.4, .03, 1, '#12b5b0').box(18.4, .183, 16, 2.25, .032, .86, '#2fc9c4');
    for (const q of [0, .2]) b.cyl(21.6 + q, .15, 13.2, .05, .24, '#58c7f0').cyl(21.6 + q, .39, 13.2, .025, .04, '#2f6bff'); b.box(25.98, .15, 14.6, .04, 2.4, 1.7, '#ffd9c2');
    mapR(x, z, w, d, '#80beba');
  }
  // homes, depot, garage, court
  flat3(); const hm = label('HOME', 3, .8, { fg: '#0e4a54' }); hm.position.set(18, 3.36, 10.2); hm.rotation.y = Math.PI; scene.add(hm); W.home = { x: 13.4, z: 19.6 };
  { // furniture stand between the flat and the couriers
    const x = 29.25, z = 13.2, c = '#7a58b8'; b.box(x, .12, z, 4.6, .05, 4, '#d9b48a').box(x, .15, z + 1.9, 4.6, 3, .2, '#fff3dc').box(x - 2.2, .15, z, .2, 3, 4, c).box(x + 2.2, .15, z, .2, 3, 4, c).box(x, 3.1, z, 4.9, .25, 4.4, TRIM).box(x, .15, z - 1.5, 3.4, 1, .7, '#a56a3b').box(x, 1.15, z - 1.5, 3.6, .08, .85, '#fffaf0').box(x, 3.3, z - 1.95, 4.6, 1, .2, '#0e4a54');
    for (let i = 0; i < 6; i++) b.box(x - 2 + i * .8, 2.85, z - 2.4, .8, .07, 1.3, i % 2 ? '#fffaf0' : c, { rx: -.3 }); const n = label('HOME GOODS', 4.2, .75, { fg: '#ffd34d' }); n.rotation.y = Math.PI; n.position.set(x, 3.8, z - 2.07); scene.add(n);
    for (const y of [1.3, 2.1]) b.box(x, y, z + 1.6, 4, .06, .45, '#a56a3b'); for (let i = 0; i < 5; i++) { b.cyl(x - 1.6 + i * .8, 1.36, z + 1.6, .13, .3, ['#ff5a4e', '#ffc53d', '#12b5b0', '#fffaf0', '#7a58b8'][i], { rt: .08 }); b.box(x - 1.6 + i * .8, 2.16, z + 1.6, .4, .3, .3, ['#12b5b0', '#fffaf0', '#ff5a4e', '#ffc53d', '#b9dcec'][i]); } em.cyl(x + 1.2, 1.5, z - 1.5, .15, .22, '#fff', { rt: .1 }); b.cyl(x + 1.2, 1.23, z - 1.5, .05, .28, '#21303d');
    b.box(x - 1.5, .15, z - 3.1, .7, .45, .7, '#ffc53d').box(x - 1.5, .6, z - 2.82, .7, .5, .14, '#efb02c'); solid(x - 1.5, z - 3.1, .7, .7, 0, 1); solid(x, z + 1.9, 4.6, .3); for (const q of [-2.2, 2.2]) solid(x + q, z, .3, 4); solid(x, z - 1.5, 3.9, .9, 0, 1.3); solid(x, z, 4.6, 4, 3, 4.4, 'roof'); mapR(x, z, 4.6, 4, c); W.shops.home = { x, z: z - 2.9, kx: x, kz: z - .5, ry: Math.PI };
  } W.homeMat = [18.4, 16];
  const bay = (x, z, w, d, c, name, back) => { b.box(x, .1, z, w, 6, d, c).box(x, 6, z, w + .5, .4, d + .5, TRIM); const f = back ? -1 : 1, zz = z + f * d / 2; for (const s of [-1, 0, 1]) { b.box(x + s * w * .31, .15, zz, w * .25, 3.6, .14, '#fffaf0'); for (let i = 0; i < 6; i++) b.box(x + s * w * .31, .3 + i * .56, zz + f * .05, w * .24, .44, .1, '#cdd6d8'); } const l = label(name, w - 3, 1.4, { fg: '#fffaf0' }); l.position.set(x, 5, zz + f * .08); l.rotation.y = back ? Math.PI : 0; scene.add(l); solid(x, z, w, d); mapR(x, z, w, d, c); };
  bay(42, 17, 20, 13, '#ff8a3d', 'BAY COURIERS', 1); bay(42, 44, 20, 12, '#3a86c8', 'MOTOR GARAGE');
  b.box(17, .15, 42, 18, .03, 20, '#d9694f').box(17, .16, 42, 16.5, .03, 18.5, '#e9825f'); for (const r of [[17, 42, 16, .1], [17, 33, 16, .1], [17, 51, 16, .1], [9, 42, .1, 18], [25, 42, .1, 18]]) b.box(r[0], .18, r[1], r[2], .02, r[3], '#fffaf0'); mapR(17, 42, 18, 20, '#e9825f');
  for (const s of [-1, 1]) { const z = 42 + s * 9.6; b.cyl(17, .15, z, .1, 3.6, '#21303d').box(17, 2.9, z - s * .5, 1.8, 1.2, .08, '#fffaf0'); sh.add(new THREE.TorusGeometry(.24, .02, 8, 20), 17, 3.15, z - s * .85, '#ff5a4e', { rx: Math.PI / 2 }); post(17, z, .2); }

  // park
  const pondG = new THREE.CircleGeometry(1, 48); b.add(pondG, -32, .19, 32, '#efd9a7', { rx: -Math.PI / 2, sx: 11.4, sy: 8.4 }); const water = new THREE.MeshStandardMaterial({ color: '#2fb3bd', roughness: .12, metalness: .1 }); const pd = new THREE.Mesh(pondG, water); pd.rotation.x = -Math.PI / 2; pd.scale.set(10.4, 7.4, 1); pd.position.set(-32, .2, 32); pd.receiveShadow = true; scene.add(pd); mapR(-32, 32, 19, 13, '#2fb3bd');
  for (let a = 0; a < 6.28; a += .5) solid(-32 + Math.cos(a) * 7, 32 + Math.sin(a) * 4.6, 5, 4, 0, .6); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28; b.ball(-32 + Math.cos(a) * 11, .2, 32 + Math.sin(a) * 8, rnd(.55, .28), pick(['#cfc8ba', '#b8b1a4', '#ddd5c4']), { sy: .65 }); }
  for (const [x, z, w, d] of [[-30, 12, 44, 2.4], [-30, 48.5, 44, 2.4], [-49, 30, 2.4, 34], [-11, 30, 2.4, 34]]) b.box(x, .13, z, w, .05, d, '#e9cf9c');
  const bench = (x, z, ry = 0) => { b.box(x, .5, z, 2, .08, .55, '#a56a3b', { ry }).box(x + Math.sin(ry) * -.26, .62, z - Math.cos(ry) * .26, 2, .45, .07, '#a56a3b', { ry }).box(x, .15, z, 1.6, .35, .3, '#21303d', { ry }); post(x, z, .75, .6); };
  bench(-38, 14, 0); bench(-24, 14, 0); bench(12, -9, Math.PI); bench(48, -9, Math.PI);
  // statue: earned by the player at the end
  b.cyl(-14, .15, 20, 1.3, .5, '#fffaf0', { s: 24 }).cyl(-14, .65, 20, .95, .9, '#e6dcc8', { s: 24 }); post(-14, 20, 1.3, 1.6); W.statue = [-14, 1.55, 20];

  // park workout area
  {
    const A = PARKAT, z = 43.9, Y = .15, steel = '#dfe4e8', post2 = '#0e4a54', slat = '#d08a4a';
    b.box(-29.4, .14, 43.95, 34.4, .04, 6.1, '#0e4a54').box(-29.4, .145, 43.95, 34, .045, 5.7, '#e9825f'); mapR(-29.4, 43.95, 34, 6, '#e9825f');
    for (const x of [-39.2, -31.6, -28.3, -25.2, -22.5]) b.box(x, .15, z, .06, .045, 5.7, '#f4a98d');
    const rod = (x, y, z, len, o) => sh.add(new THREE.CylinderGeometry(.021, .021, len, 12), x, y, z, steel, o), up = (x, z, h, c = '#ffc53d') => { b.box(x, Y, z, .11, h, .11, c).box(x, Y, z, .24, .05, .24, post2); solid(x, z, .16, .16, 0, 2.7, 'gear'); };
    for (const [k, H] of [['rail', .9], ['low', 1.02]]) { const x = A[k][0]; for (const q of [-.95, .95]) up(x, z + q, H + .04, k === 'rail' ? '#12b5b0' : '#ffc53d'); rod(x, Y + H, z, 1.9, { rx: Math.PI / 2 }); solid(x, z, .1, 1.9, 0, 1.1, 'gear'); }
    for (const k of ['barA', 'barB']) { const x = A[k][0]; for (const q of [-.85, .85]) up(x + q, z, 2.42); rod(x, 2.45, z, 1.75, { rz: Math.PI / 2 }); }
    for (const q of [-.29, .29]) { const x = A.dip[0] + q; for (const k of [-.55, .55]) { b.box(x, Y, z + k, .09, 1.16, .09, '#ff5a4e').box(x, Y, z + k, .2, .05, .2, post2); } rod(x, Y + 1.16, z, 1.5, { rx: Math.PI / 2 }); solid(x, z, .12, 1.4, 0, 1.3, 'gear'); }
    for (const k of ['benchA', 'benchB', 'benchC']) { const x = A[k][0]; for (const q of [-.17, 0, .17]) b.box(x + q, Y + .4, z, .15, .06, 1.8, slat); for (const q of [-.65, .65]) b.box(x, Y, z + q, .4, .4, .09, post2); solid(x, z, .5, 1.8, 0, .6, 'gear'); }
    { const x = A.box[0]; b.box(x, Y, z, .62, .4, 1, '#a56a3b').box(x, Y + .345, z, .66, .055, 1.04, '#ffc53d'); solid(x, z, .62, 1, 0, .55, 'gear'); }
    b.box(A.mat[0], .16, z, 2.5, .045, 1.1, '#12b5b0').box(A.mat[0], .165, z, 2.35, .045, .95, '#2fc9c4').box(A.lawn[0], .16, z, 2.3, .04, 1.1, '#5da23f');
    for (const [t, x] of [['CHEST', PARKSPOT.chest], ['BACK', PARKSPOT.back], ['SHOULDERS', PARKSPOT.shoulders], ['ARMS', PARKSPOT.arms], ['LEGS', PARKSPOT.legs], ['CORE', PARKSPOT.core]]) { const n = label(t, 2.2, .42, { fg: '#fffaf0' }); n.rotation.x = -Math.PI / 2; n.position.set(x, .205, 46.2); scene.add(n); }
    for (const q of [-4.1, 4.1]) b.box(-31.6 + q, Y, 40.95, .14, 1.7, .14, post2); b.box(-31.6, 1.05, 40.95, 8.4, .85, .12, '#0e4a54'); const sg2 = label('PARK WORKOUT', 7.6, .7, { fg: '#ffd34d' }); sg2.position.set(-31.6, 1.48, 41.03); scene.add(sg2); solid(-31.6, 40.95, 8.4, .2, 0, 1.95, 'gear');
    // notice board by the path
    for (const q of [-.75, .75]) b.box(-22.3 + q, Y, 50.6, .1, 2, .1, post2); b.box(-22.3, 1, 50.6, 1.7, 1.15, .1, '#fffaf0').box(-22.3, 2.12, 50.55, 2, .1, .5, '#ff5a4e'); const nb = label('TODAY', 1.3, .3, { fg: '#0e4a54' }); nb.rotation.y = Math.PI; nb.position.set(-22.3, 1.92, 50.54); scene.add(nb); for (let i = 0; i < 3; i++) b.box(-22.3, 1.18 + i * .19, 50.54, 1.2 - i * .12, .08, .02, ['#12b5b0', '#ffc53d', '#ff5a4e'][i]); solid(-22.3, 50.6, 1.8, .3, 0, 2.2, 'gear');
    const lp = label('START  1 LAP = 150 M', 4.2, .5, { fg: '#8a5a34' }); lp.rotation.x = -Math.PI / 2; lp.position.set(-45.6, .19, 48.5); scene.add(lp); W.board = [-22.3, 48.9]; W.lap = [-48.9, 47.4];
  }

  // beach and stage
  b.box(32, -.6, 99, 14, 1.3, 7, '#b98a55').box(32, .7, 102.3, 14, 4.2, .3, '#0e4a54'); solid(32, 99, 14, 7, -2, .7, 'floor'); solid(32, 102.3, 14, .5, 0, 5); const bs = label('STRONGEST IN THE BAY', 13, 1.5, { fg: '#ffd34d' }); bs.position.set(32, 3.7, 102.1); bs.rotation.y = Math.PI; scene.add(bs); b.box(32, -.4, 95, 5, .75, 1.2, '#a56a3b'); solid(32, 95, 5, 1.2, -2, .35, 'floor'); mapR(32, 99, 14, 7, '#0e4a54');
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = 32 + s * (6.2 - i * .1); b.cyl(x, .7, 96, .07, 5, '#fffaf0'); b.box(x + .5, 4.6 - i, 96, 1, .7, .04, i ? '#ffc53d' : '#ff5a4e'); }
  for (let i = 0; i < 11; i++) { const x = -78 + i * 9.4 + rnd(3), z = rnd(105, 96); if (Math.abs(x) < 7 || Math.abs(x - 32) < 11) continue; b.cyl(x, height(x, z) - .2, z, .04, 2.6, '#fffaf0'); b.add(new THREE.ConeGeometry(1.5, .7, 10), x, height(x, z) + 2.5, z, cols[i % 5]); b.box(x + 1.5, height(x, z) + .05, z + .3, .8, .08, 1.9, cols[(i + 2) % 5], { ry: rnd(.6, -.6) }); post(x, z, .15); }

  // city limit fence, gate, forest signs
  for (let x = -94; x < 95; x += 3) { if (Math.abs(x) < 5.5) continue; b.box(x, 0, -94, .22, 1.5, .22, '#a56a3b').box(x + 1.5, .5, -94, 3, .16, .08, '#c98f55').box(x + 1.5, 1.05, -94, 3, .16, .08, '#c98f55'); }
  solid(-50, -94, 89.5, .5); solid(50, -94, 89.5, .5); for (const s of [-1, 1]) { b.box(s * 5.6, 0, -94, .5, 4.6, .5, '#8a5a34'); post(s * 5.6, -94, .4); } b.box(0, 4.4, -94, 12.4, 1.1, .3, '#8a5a34'); const fs = label('PINE RIDGE TRAIL', 9, .9, { fg: '#fffaf0' }); fs.position.set(0, 4.95, -93.8); scene.add(fs);
  // hill top bell
  const hy = 25.4; b.cyl(-45, hy - .5, -195, 3.4, .75, '#cfc8ba', { s: 24 }); for (const s of [-1, 1]) b.box(-45 + s * 1.3, hy, -196, .25, 3.4, .25, '#8a5a34'); b.box(-45, hy + 3.3, -196, 3.4, .25, .5, '#c8553d'); sh.add(new THREE.CylinderGeometry(.25, .55, .8, 18), -45, hy + 2.6, -196, '#ffc53d'); solid(-45, -196, 3, .4, hy, hy + 4); W.summit = [-45, -195];
  // quarry
  for (let i = 0; i < 26; i++) { const a = rnd(6.28), r = rnd(31, 25), x = 62 + Math.cos(a) * r, z = -152 + Math.sin(a) * r / 1.1; if (x < 46 && z > -162) continue; const s = rnd(3.6, 1.6); b.add(new THREE.IcosahedronGeometry(s, 0), x, height(x, z) + s * .3, z, pick(['#a9a197', '#968e84', '#bdb5a8']), { ry: rnd(6), sy: 1.2 }); post(x, z, s * .95); }
  b.box(74, 0, -166, 3, 2.6, 5, '#ffc53d').box(74, 2.6, -165, 2.4, 1.6, 2, '#21303d').box(74, 1.6, -161, .5, .5, 5, '#ffc53d', { rx: -.45 }); for (const s of [-1, 1]) b.box(74 + s * 1.6, 0, -166, .8, 1, 5.6, '#21303d'); solid(74, -166, 4.2, 6);

  // vegetation (instanced)
  const tree = f => { const q = new Batch(); f(q); return q.geo(); };
  const round = tree(q => { q.cyl(0, 0, 0, .16, 2.1, '#8a5a34', { rt: .11, s: 7 }); q.ball(0, 2.9, 0, 1.25, '#5da23f', { sy: .92 }).ball(.75, 2.5, .3, .8, '#4f9238').ball(-.65, 2.6, -.35, .85, '#6bb34a').ball(.1, 3.7, -.1, .75, '#7cc257'); });
  const pine = tree(q => { q.cyl(0, 0, 0, .2, 1.4, '#7a4f30', { rt: .15, s: 7 }); [[1.65, 2, 1.1], [1.35, 1.8, 2.2], [1, 1.6, 3.2], [.6, 1.3, 4.2]].forEach(([r, h, y], i) => q.add(new THREE.ConeGeometry(r, h, 9), 0, y + h / 2 - .2, 0, ['#2f6b43', '#377a4b', '#418a54', '#4c9a5f'][i], { ry: i })); });
  const palm = tree(q => { for (let i = 0; i < 6; i++) q.cyl(.05 * i * i * .5, i * .85, 0, .17 - i * .012, .9, i % 2 ? '#b98a55' : '#a87a48', { s: 8, rz: -.05 * i }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, g = new THREE.PlaneGeometry(.62, 2.7, 2, 6), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = (p.getY(k) + 1.35) / 2.7, x = p.getX(k) * (1 - t * .8) * (t < .1 ? .3 : 1); p.setXYZ(k, x, .55 * Math.sin(t * 2.4) - t * t * 1.2 - Math.abs(x) * .4, t * 2.6); } g.computeVertexNormals(); q.add(g, .72, 5.05, 0, i % 2 ? '#4f9e3e' : '#69b74a', { ry: a }); } q.ball(.72, 4.95, .2, .16, '#8a5a34').ball(.85, 4.95, -.12, .16, '#8a5a34'); });
  const bush = tree(q => q.ball(0, .3, 0, .55, '#5da23f', { sy: .8 }).ball(.45, .25, .1, .4, '#6bb34a').ball(-.4, .22, -.1, .42, '#4f9238'));
  const inst = (g, list, mat = flat) => { const m = new THREE.InstancedMesh(g, mat, list.length), c = new THREE.Color(); list.forEach(([x, y, z, s], i) => { te.set(0, rnd(6.28), 0); m.setMatrixAt(i, tmpM.compose(P3(x, y, z), tq.setFromEuler(te), P3(s, s * rnd(1.15, .9), s))); m.setColorAt(i, c.setHSL(.1, .15, rnd(1, .82))); }); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const rt = [], pt = [], pm = [], bu = [];
  for (let i = 0; i < 70 && rt.length < 34; i++) { const x = rnd(-8, -52), z = rnd(52, 8); if (((x + 32) / 13) ** 2 + ((z - 32) / 10) ** 2 < 1 || Math.abs(z - 12) < 2.2 || Math.abs(z - 48.5) < 2.2 || Math.abs(x + 49) < 2.2 || Math.abs(x + 11) < 2.2 || Math.hypot(x + 14, z - 20) < 4 || z > 39.6 && z < 52 && x < -11.8 || rt.some(t => Math.hypot(t[0] - x, t[2] - z) < 3)) continue; rt.push([x, .15, z, rnd(1.5, .95)]); post(x, z, .3); }
  for (const x of [-48, -38, -22, -8.5, 8.5, 26, 34, 52]) for (const z of [-6.3, 6.3]) { if (z < 0 && x > 20 && x < 40 || z > 0 && (x < 0 || Math.abs(x - 34) < 9)) continue; pm.push([x, .15, z, 1]); post(x, z, .25); }
  for (let x = -88; x < 90; x += 8.5) { if (Math.abs(x) < 7) continue; pm.push([x, .15, 84 + rnd(1), rnd(1.25, .95)]); post(x, 84.5, .25); }
  for (const [x, z] of [[17, -11], [43, -11]]) pm.push([x, .6, z, 1.1]);
  for (let i = 0; i < 2600 && pt.length < 820; i++) { const x = rnd(200, -200), z = rnd(-98, -335); if (Math.min(lineD(x, z, TRAIL), lineD(x, z, QTRAIL)) < 5 || quarry(x, z) > 0 || Math.hypot(x + 45, z + 195) < 13 || Math.hypot(x - 9, z + 100) < 6) continue; pt.push([x, height(x, z) - .1, z, rnd(1.7, .85)]); post(x, z, .4); }
  for (let i = 0; i < 220; i++) { const s = i % 2 ? 1 : -1, x = s * rnd(212, 166), z = rnd(75, -92); pt.push([x, height(x, z) - .2, z, rnd(1.8, 1)]); }
  for (let i = 0; i < 400 && rt.length < 110; i++) { const s = i % 2 ? 1 : -1, x = s * rnd(162, 102), z = rnd(70, -88); if (rt.some(t => Math.hypot(t[0] - x, t[2] - z) < 7)) continue; rt.push([x, .15, z, rnd(1.6, .9)]); post(x, z, .3); }
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, x = s * rnd(165, 100), z = rnd(72, -90); bu.push([x, .15, z, rnd(1.2, .6)]); }
  for (let i = 0; i < 160; i++) { const n = i % 3, x = n ? rnd(190, -190) : rnd(-10, -50), z = n ? rnd(-98, -320) : rnd(52, 10); if (n ? Math.min(lineD(x, z, TRAIL), lineD(x, z, QTRAIL)) < 3 || quarry(x, z) > 0 : ((x + 32) / 12.5) ** 2 + ((z - 32) / 9.5) ** 2 < 1 || z > 39.6 && z < 51.5) continue; bu.push([x, n ? height(x, z) : .15, z, rnd(1.2, .6)]); }
  inst(round, rt); inst(pine, pt); inst(palm, pm, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide })); inst(bush, bu);

  // street lamps with light pools
  const lamps = []; for (const a of [-54, -38, -22, -6.5, 6.5, 22, 38, 54]) for (const s of [-1, 1]) { lamps.push([a, s * 5.7], [a, s * 54.3], [s * 54.3, a]); }
  const pool = new THREE.InstancedMesh(new THREE.CircleGeometry(5, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz/5.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 v;void main(){float a=1.-length(v);gl_FragColor=vec4(vec3(1.,.72,.38)*a*a*k,1.);}' }), lamps.length);
  lamps.forEach(([x, z], i) => { b.cyl(x, .15, z, .07, 4.2, '#0e4a54', { rt: .045, s: 8 }).cyl(x, .15, z, .14, .4, '#0e4a54', { s: 8 }); em.ball(x, 4.5, z, .24, '#fff'); b.cyl(x, 4.68, z, .3, .12, '#0e4a54', { rt: .1 }); post(x, z, .18); pool.setMatrixAt(i, tmpM.makeTranslation(x, .2, z)); }); pool.frustumCulled = false; scene.add(pool);

  // sea
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 500, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, day: { value: 1 }, fog: { value: C('#bfe3ea') } }, transparent: true, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform float t,day;uniform vec3 fog;varying vec3 w;
    float n(vec2 p){return sin(p.x*1.1+sin(p.y*.9+t*.7))*sin(p.y*1.3+sin(p.x*.7-t*.5));}
    void main(){float d=w.z-110.5+sin(w.x*.12)*1.2+sin(w.x*.31+1.)*.5;float s=d+sin(t*.8)*.8;vec3 c=mix(vec3(.24,.79,.76),vec3(.03,.36,.52),smoothstep(0.,60.,d));float a=n(w.xz*.55+t*.3)*.5+n(w.xz*1.3-t*.4)*.5;c+=smoothstep(.45,.9,a)*.22;
    float f=smoothstep(1.4,0.,abs(s-.5+a*.6))+smoothstep(.5,0.,abs(s-5.+a+sin(w.x*.2)*1.))*.5;c=mix(c,vec3(1.),clamp(f,0.,.9));c*=mix(vec3(.12,.17,.32),vec3(1.),day);
    float q=1.-exp(-pow(distance(w,cameraPosition)*.0042,2.));gl_FragColor=vec4(mix(c,fog,q),smoothstep(-.6,1.5,s)*.94);
    #include <colorspace_fragment>
    }` })); sea.position.set(0, -.72, 350); scene.add(sea);

  // facade texture: tile of 4 x 4 windows
  const tile = night => { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = night ? '#000' : '#fff'; g.fillRect(0, 0, 1024, 1024); let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 256, y = j * 256, lit = r() < .42; if (night) { if (lit) { g.fillStyle = r() < .3 ? '#ffe9b8' : '#ffc46b'; g.fillRect(x + 72, y + 52, 112, 142); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 124, y + 52, 8, 142); g.fillRect(x + 72, y + 52, 112, 30 + r() * 40); } continue; }
      g.fillStyle = 'rgba(90,60,40,.16)'; g.fillRect(x, y + 244, 256, 5); g.fillStyle = 'rgba(70,45,30,.3)'; g.fillRect(x + 60, y + 46, 140, 164); g.fillStyle = '#fff'; g.fillRect(x + 58, y + 38, 140, 164); const q = g.createLinearGradient(x, y + 50, x + 80, y + 194); q.addColorStop(0, '#6d9aa8'); q.addColorStop(.5, '#3c6272'); q.addColorStop(1, '#2b4855'); g.fillStyle = q; g.fillRect(x + 72, y + 52, 112, 142); g.fillStyle = '#fff'; g.fillRect(x + 124, y + 52, 8, 142); g.fillRect(x + 72, y + 108, 112, 6); g.fillStyle = '#e8dcc8'; g.fillRect(x + 50, y + 200, 156, 13);
      if ((i + j) % 2) { g.fillStyle = 'rgba(40,110,115,.85)'; g.fillRect(x + 28, y + 44, 30, 152); g.fillRect(x + 198, y + 44, 30, 152); g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 14; k++) { g.fillRect(x + 31, y + 50 + k * 10.4, 24, 3); g.fillRect(x + 201, y + 50 + k * 10.4, 24, 3); } } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, map: tile(false), emissiveMap: tile(true), emissive: '#ffffff', emissiveIntensity: 0, roughness: .8 }); scene.add(fac.mesh(fm));

  scene.add(b.mesh(flat), sh.mesh(shiny)); const emM = em.mesh(glow, false); scene.add(emM); const gl = glass.mesh(new THREE.MeshStandardMaterial({ color: '#cfeef0', transparent: true, opacity: .2, roughness: .05, depthWrite: false }), false); gl.receiveShadow = false; scene.add(gl);

  // sky, clouds, light
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C('#2f9bd6') }, hor: { value: C('#cdeaf0') }, sun: { value: P3(0, 1, 0) }, sc: { value: C('#fff') }, night: { value: 0 } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 top,hor,sun,sc;uniform float night;varying vec3 v;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    void main(){vec3 d=normalize(v);vec3 c=mix(hor,top,pow(clamp(d.y*1.5,0.,1.),.6));float s=max(dot(d,sun),0.);c+=sc*(pow(s,900.)*3.+pow(s,24.)*.22);vec3 q=floor(d*190.);c+=step(.9975,h(q))*night*smoothstep(.05,.3,d.y)*.8;gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  const cg = tree(q => [[0, 0, 0, 9], [10, -1, 2, 7], [-10, -1.5, -1, 7.5], [3, 3, -3, 7], [18, -2.5, 0, 4.5], [-18, -3, 1, 4.5]].forEach(p => q.ball(p[0], p[1], p[2], p[3], '#ffffff', { sy: .55 })));
  const cloudM = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#dfeaf0', emissiveIntensity: .45, roughness: 1, fog: false }), clouds = new THREE.InstancedMesh(cg, cloudM, 14), cl = [...Array(14)].map((_, i) => [rnd(420, -420), rnd(130, 80), (i % 2 ? -1 : 1) * rnd(420, 170), rnd(2, .9)]); clouds.frustumCulled = false; scene.add(clouds);
  const hemi = new THREE.HemisphereLight('#cfeaff', '#c9a77c', 1.4), sun = new THREE.DirectionalLight('#fff1d6', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); sun.shadow.normalBias = .035; sun.shadow.bias = -.0004; const R = 30; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 190 }); scene.add(hemi, sun, sun.target); scene.fog = new THREE.FogExp2('#cdeaf0', .0042);

  const KEY = [[0, '#0b1a3a', '#1f3560', '#a9c2ff', .9, 1.25, 1], [5, '#16305e', '#48608c', '#a9c2ff', .9, 1.2, .9], [6.4, '#4f8fc4', '#ffc9a0', '#ffc083', 1.6, 1.1, .3], [8, '#2f9bd6', '#cdeaf0', '#fff1d6', 2.9, 1.4, 0], [16.5, '#2f9bd6', '#cdeaf0', '#fff1d6', 2.9, 1.4, 0], [18.3, '#4a78b8', '#ffb184', '#ff9d5c', 2.4, 1.15, .25], [19.6, '#24386e', '#c9728a', '#ff9d8a', 1.1, 1.15, .75], [21, '#0b1a3a', '#1f3560', '#a9c2ff', .9, 1.25, 1], [24, '#0b1a3a', '#1f3560', '#a9c2ff', .9, 1.25, 1]];
  let time = 0, inside = 0; const c1 = C(), c2 = C();
  W.update = (dt, hour, p, indoor) => {
    time += dt; sea.material.uniforms.t.value = time; let i = 1; while (KEY[i][0] < hour) i++; const a = KEY[i - 1], z = KEY[i], k = (hour - a[0]) / (z[0] - a[0]), m = n => a[n] + (z[n] - a[n]) * k, mc = (o, n) => o.copy(c1.set(a[n]).lerp(c2.set(z[n]), k)), nt = m(6);
    const u = sky.material.uniforms; mc(u.top.value, 1); mc(u.hor.value, 2); mc(u.sc.value, 3); u.night.value = nt; scene.fog.color.copy(u.hor.value); sea.material.uniforms.fog.value.copy(u.hor.value); sea.material.uniforms.day.value = 1 - nt * .85;
    const day = hour > 5.6 && hour < 20, an = day ? (hour - 5.6) / 14.4 * Math.PI : 1.1, dir = P3(Math.cos(an) * .85, Math.max(.16, Math.sin(an)), .55).normalize(); u.sun.value.copy(dir);
    mc(sun.color, 3); sun.intensity = m(4); inside += ((indoor ? 1 : 0) - inside) * Math.min(1, dt * 4); hemi.intensity = m(5) * (1 - inside) + inside * 2.3; hemi.color.set(c1.set('#cfeaff').lerp(c2.set(nt > .5 ? '#a3b8ee' : '#cfeaff'), nt * (1 - inside))); hemi.groundColor.set(inside > .5 ? '#d8c4ae' : '#c9a77c');
    const sx = Math.round(p.x / 2) * 2, sz = Math.round(p.z / 2) * 2; sun.target.position.set(sx, p.y, sz); sun.position.copy(sun.target.position).addScaledVector(dir, 95); sky.position.copy(p);
    fm.emissiveIntensity = nt * 1.1; glow.emissiveIntensity = .35 + nt * 1.6 + inside * .5; pool.material.uniforms.k.value = nt * .42; pool.visible = nt > .05; signs.forEach(s => s.emissiveIntensity = .3 + nt * .6); cloudM.emissiveIntensity = .45 * (1 - nt * .9);
    cl.forEach((c, j) => { c[0] += dt * 1.1; if (c[0] > 440) c[0] = -440; clouds.setMatrixAt(j, tmpM.compose(P3(c[0], c[1], c[2]), tq.identity(), P3(c[3], c[3], c[3]))); }); clouds.instanceMatrix.needsUpdate = true;
    if (W.mirror) W.mirror.visible = inGym(p);
  };
  return W;
}

