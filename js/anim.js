// Poses are written as body placement plus hand/foot goals; two-bone IK does the rest.
import * as THREE from 'three';
import { restOf } from './body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const eul = new THREE.Euler(), m4 = new THREE.Matrix4(), Z = V(0, 0, 1);
const R = {}; for (const n of ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']) R[n] = restOf(n);
const basis = (d, f) => { const x = d.clone().normalize(), y = f.clone().addScaledVector(x, -f.dot(x)).normalize(); return Q().setFromRotationMatrix(m4.makeBasis(x, y, x.clone().cross(y))); };
const seg = (a, b) => R[b].clone().sub(R[a]);
const RB = {};
for (const s of 'LR') {
  RB['arm' + s] = basis(seg('arm' + s, 'fore' + s), Z).invert(); RB['fore' + s] = basis(seg('fore' + s, 'hand' + s), Z).invert();
  RB['thigh' + s] = basis(seg('thigh' + s, 'shin' + s), Z).invert(); RB['shin' + s] = basis(seg('shin' + s, 'foot' + s), Z).invert();
}
const LA = seg('armL', 'foreL').length(), LF = seg('foreL', 'handL').length(), LT = seg('thighL', 'shinL').length(), LS = seg('shinL', 'footL').length();

function twoBone(A, T, l1, l2, pole) {
  const d = T.clone().sub(A); let L = d.length(); const mx = l1 + l2 - .0015;
  if (L > mx) { d.multiplyScalar(mx / L); L = mx; T = A.clone().add(d); }
  if (L < .08) { L = .08; }
  d.normalize();
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { mid: A.clone().addScaledVector(d, a).addScaledVector(p, h), end: T, p };
}

export class Animator {
  constructor(h) { this.h = h; this.phase = 0; this.t = Math.random() * 9; this.blend = 1; this.prev = h.bones.map(b => b.quaternion.clone()); this.prevP = V(0, .98, 0); this.key = ''; this.w = {}; }
  // Cross-fade whenever the pose family changes
  set(key, dur = .22) { if (key !== this.key) { this.key = key; this.prev.forEach((q, i) => q.copy(this.h.bones[i].quaternion)); this.prevP.copy(this.h.bones[0].position); this.blend = 0; this.dur = dur; } }
  apply(p, dt = 0) {
    const h = this.h, w = {}, pos = {}, E = a => Q().setFromEuler(eul.set(a[0] || 0, a[1] || 0, a[2] || 0, 'YXZ'));
    const put = (n, par, q) => { w[n] = q; pos[n] = R[n].clone().sub(R[par]).applyQuaternion(w[par]).add(pos[par]); };
    pos.hips = V(...(p.hips || [0, .98, 0])); w.hips = E(p.hipsR || [0]);
    put('spine', 'hips', w.hips.clone().multiply(E(p.spine || [0]))); put('chest', 'spine', w.spine.clone().multiply(E(p.chest || [0])));
    put('neck', 'chest', w.chest.clone().multiply(E((p.head || [0]).map(x => x * .4)))); put('head', 'neck', w.neck.clone().multiply(E((p.head || [0]).map(x => x * .6))));
    const from = (sp, v) => sp ? v.clone().sub(R[sp]).applyQuaternion(w[sp]).add(pos[sp]) : v;
    for (const s of 'LR') {
      const sg = s === 'L' ? 1 : -1, a = p['arm' + s] || p.arm || { sw: 0, ab: .16, el: .25 };
      put('arm' + s, 'chest', Q());
      const A = pos['arm' + s]; if (h.sh) A.sub(V(h.sh * sg, 0, 0).applyQuaternion(w.chest)); let mid, end, front;
      if (a.p) {
        const T = from(a.sp, V(a.p[0] * sg, a.p[1], a.p[2]));
        const up = T.clone().sub(A).normalize().dot(V(0, 1, 0).applyQuaternion(w.chest)); A.add(V(0, Math.max(0, up) * .045, 0).applyQuaternion(w.chest));
        const pole = V(a.pole[0] * sg, a.pole[1], a.pole[2]); if (a.sp) pole.applyQuaternion(w[a.sp]);
        const r = twoBone(A, T, LA, LF, pole); mid = r.mid; end = r.end; front = r.p.negate();
      } else {
        const u = V(Math.sin(a.ab) * sg, -Math.cos(a.ab) * Math.cos(a.sw), Math.cos(a.ab) * Math.sin(a.sw)), f = V(-(a.tw || 0) * sg, 0, 1).addScaledVector(u, -V(-(a.tw || 0) * sg, 0, 1).dot(u)).normalize();
        const fo = u.clone().multiplyScalar(Math.cos(a.el)).addScaledVector(f, Math.sin(a.el));
        u.applyQuaternion(w.chest); fo.applyQuaternion(w.chest); front = f.applyQuaternion(w.chest);
        mid = A.clone().addScaledVector(u, LA); end = mid.clone().addScaledVector(fo, LF);
      }
      const u = mid.clone().sub(A).normalize(), fo = end.clone().sub(mid).normalize(), ax = u.clone().cross(front).normalize();
      h.pit?.(s, -u.dot(V(0, 1, 0).applyQuaternion(w.chest)));
      const rest = seg('arm' + s, 'fore' + s).normalize().applyQuaternion(w.chest); // share the twist between shoulder and elbow
      const calm = V(0, 0, 1).applyQuaternion(w.chest).applyQuaternion(Q().setFromUnitVectors(rest, u)).multiplyScalar(1.15).add(front);
      w['arm' + s] = basis(u, calm.lengthSq() > .02 ? calm : front).multiply(RB['arm' + s]); pos['fore' + s] = mid;
      w['fore' + s] = basis(fo, ax.cross(fo)).multiply(RB['fore' + s]); pos['hand' + s] = end; w['hand' + s] = a.grip ? basis(fo, V(-sg * a.grip, 0, 0).applyQuaternion(w.chest)).multiply(RB['fore' + s]) : w['fore' + s].clone();
      const l = p['foot' + s] || p.foot || { p: [.12, .09, -.02] };
      put('thigh' + s, 'hips', Q());
      const H = pos['thigh' + s], F = V(l.p[0] * (l.abs ? 1 : sg), l.p[1], l.p[2]), kp = V((l.pole || [.12, 0, 1])[0] * sg, (l.pole || [0, 0, 1])[1], (l.pole || [0, 0, 1])[2]);
      const k = twoBone(H, F, LT, LS, kp), th = k.mid.clone().sub(H).normalize(), sh = k.end.clone().sub(k.mid).normalize(), kx = th.clone().cross(k.p).normalize();
      w['thigh' + s] = basis(th, k.p).multiply(RB['thigh' + s]); w['shin' + s] = basis(sh, kx.cross(sh)).multiply(RB['shin' + s]);
      pos['shin' + s] = k.mid; pos['foot' + s] = k.end; w['foot' + s] = E([l.r || 0, (l.yaw ?? .16) * sg, 0]);
    }
    this.w = w; this.pos = pos; this.blend = Math.min(1, this.blend + dt / (this.dur || .2));
    const e = this.blend * this.blend * (3 - 2 * this.blend);
    h.bones.forEach((b, i) => {
      const par = b.parent.isBone ? w[b.parent.name].clone().invert() : Q();
      b.quaternion.copy(par.multiply(w[b.name])); if (e < 1) b.quaternion.slerpQuaternions(this.prev[i], b.quaternion.clone(), e);
      if (b.name.startsWith('arm')) b.position.copy(pos[b.name]).sub(pos.chest).applyQuaternion(w.chest.clone().invert());
    });
    h.bones[0].position.lerpVectors(this.prevP, pos.hips, e);
  }
  chest(x, y, z) { return V(x, y, z).sub(R.chest).applyQuaternion(this.w.chest).add(this.pos.chest); }
}

const mix = (a, b, t) => a + (b - a) * t, S = Math.sin, C = Math.cos;
// Walk to sprint, driven by distance travelled
export function gait(ph, v, up = {}) {
  const r = Math.min(1, Math.max(0, (v - 1.6) / 4)), sp = Math.min(1, Math.max(0, (v - 5) / 3)), a = Math.min(1, v / 1.2);
  const st = mix(.3, .5, r) * a + sp * .06, lift = mix(.07, .2, r) * a + sp * .06, off = up.wide || 0;
  const leg = th => {
    const s = S(th), z = -st * C(th), sw = Math.max(0, s), back = Math.max(0, C(th));
    return { p: [.095 + off, .09 + sw * lift + back * sw * r * .28 + (s < 0 ? Math.max(0, -z / st - .55) * .12 * (r + .3) : 0), z * (s < 0 || r < .1 ? 1 : .95) - r * .05], r: (back * (.5 + r * .7) * (s > -.5 ? 1 : .4) - Math.max(0, -C(th)) * .28) * a, yaw: .1 };
  };
  const bob = mix(.012, .035, r) * C(ph * 2) * a, tw = S(ph + Math.PI / 2) * mix(.08, .2, r) * a, lean = mix(.03, .16, r) + sp * .1;
  return {
    hips: [0, .965 - r * .045 + bob, 0], hipsR: [lean * .5, tw * .6, 0], spine: [lean * .5, -tw * .6, 0], chest: [0, -tw * .9, 0], head: [-lean * .7, tw * .9, 0],
    footL: leg(ph), footR: leg(ph + Math.PI),
    armL: { sw: C(ph) * mix(.35, .8, r) * a + r * .05, ab: .2, el: mix(.25, 1.55, r), tw: r * .3 }, armR: { sw: -C(ph) * mix(.35, .8, r) * a + r * .05, ab: .2, el: mix(.25, 1.55, r), tw: r * .3 }, ...up,
  };
}
export const gaitRate = v => { const r = Math.min(1, Math.max(0, (v - 1.6) / 4)), sp = Math.min(1, Math.max(0, (v - 5) / 3)); return v * Math.PI / (2 * (mix(.3, .5, r) + sp * .06) * mix(1, 1.25, r)); };
export const idle = (t, buff = 0) => ({
  hips: [S(t * .7) * .006, .972 + S(t * 1.7) * .003, 0], chest: [-.03 - S(t * 1.7) * .018, S(t * .4) * .04, 0], head: [.02, S(t * .4) * .1, 0],
  arm: { sw: .04 + S(t * 1.7) * .015, ab: .2 + buff * .24, el: .28 + buff * .1, tw: .2 }, foot: { p: [.13 + buff * .03, .09, -.02], yaw: .25 },
});
export const jump = vy => ({ hips: [0, .96, 0], hipsR: [.12, 0, 0], footL: { p: [.1, .32, .16], r: .3 }, footR: { p: [.1, .2 + Math.max(0, vy) * .01, -.2], r: .7 }, arm: { sw: .5 + vy * .08, ab: .5, el: 1 } });
export const carryArms = { arm: { p: [.22, 1.06, .4], pole: [.7, -1, -.4], sp: 'chest' }, chest: [-.12, 0, 0] }; // hands ride with the chest so the box never slips out of them
export const push = (ph, v) => { const g = gait(ph, Math.max(v, .01)); return { ...g, hips: [0, .84, -.18], hipsR: [.5, 0, 0], spine: [.18, 0, 0], chest: [.05, 0, 0], head: [-.6, 0, 0], arm: null, armL: { p: [.23, 1.2, .5], pole: [1, -.7, 0] }, armR: { p: [.23, 1.2, .5], pole: [1, -.7, 0] }, footL: { ...g.footL, p: [.13, g.footL.p[1], g.footL.p[2] - .38] }, footR: { ...g.footR, p: [.13, g.footR.p[1], g.footR.p[2] - .38] } }; };
export const talk = t => ({ ...idle(t, .2), armR: { sw: .35 + S(t * 2.3) * .15, ab: .25, el: 1.5 + S(t * 3.1) * .25, tw: .2 }, head: [S(t * 2) * .05, S(t * .9) * .1, 0] });
export const caught = t => ({ ...idle(t, .1), chest: [.12, 0, 0], head: [.35 + S(t * .8) * .04, S(t * .6) * .15, 0], arm: { p: [.05, .98, -.2], pole: [1, .1, -.5] } });
export const struggle = (t, e) => ({ hips: [S(t * 9) * .03, .9, .04], hipsR: [mix(.1, .38, e), S(t * 7) * .16, 0], chest: [.1, S(t * 8) * .2, 0], head: [-.2, S(t * 6) * .3, 0], footL: { p: [.13, .1 + Math.max(0, S(t * 10)) * .1, .18], r: .1 }, footR: { p: [.13, .1 + Math.max(0, -S(t * 10)) * .1, -.2], r: .3 }, armL: { sw: 1 + S(t * 11) * .5, ab: .5, el: .9 }, armR: { sw: 1 - S(t * 11) * .5, ab: .5, el: .9 } });
export const FLEX = [
  t => ({ ...idle(t, 1), chest: [-.14 + S(t * 3) * .015, 0, 0], arm: { p: [.3 - S(t * 3) * .008, 1.68, .03], pole: [1, .12, .1] }, foot: { p: [.19, .09, -.02], yaw: .5 }, hips: [0, .95, 0] }),
  t => ({ ...idle(t, 1), hipsR: [.14, 0, 0], chest: [.22, 0, 0], head: [-.3, 0, 0], arm: { p: [.1, 1.12 + S(t * 4) * .006, .3], pole: [1, .1, -.2] }, foot: { p: [.2, .09, -.02], yaw: .5 }, hips: [0, .93, -.03] }),
  t => ({ ...idle(t, 1), hipsR: [0, .5, 0], chest: [-.12, -.1, 0], head: [0, .15, 0], armL: { p: [.02, 1.13, .22], pole: [1, -.4, -.4], sp: 'chest' }, armR: { p: [.0, 1.13, .22], pole: [1, -.6, -.4], sp: 'chest' }, footL: { p: [.1, .13, .16], r: .4 }, footR: { p: [.14, .09, -.1] }, hips: [0, .94, 0] }),
];
// Exercises: e = 0 is the finished lift, e = 1 the stretched position. `prop` says where the bar goes.
export const EX = {
  grab: e => ({ hips: [0, mix(.9, .86, e), mix(-.1, .02, e)], hipsR: [mix(-.12, .3, e), 0, 0], chest: [mix(-.05, .16, e), 0, 0], head: [mix(.05, -.3, e), 0, 0], footL: { p: [.18, .09, .22], yaw: .2 }, footR: { p: [.18, .09, -.34], yaw: .4, r: .15 }, arm: { p: [.2, 1.24, mix(.36, .56, e)], pole: [1, -.6, -.2] } }),
  bench: e => { const y = mix(1.1, .8, e); return { hips: [0, .56, 0], hipsR: [-Math.PI / 2, 0, 0], chest: [-.1, 0, 0], head: [.15, 0, 0], foot: { p: [.24, .09, .42], pole: [.3, 1, .4] }, arm: { grip: 1, p: [.36, y - .07, -.37 + e * .05], pole: [1, -.55, .35] }, prop: [0, y, -.37 + e * .05] }; },
  squat: e => ({ hips: [0, mix(.95, .53, e), mix(0, -.2, e)], hipsR: [mix(.08, .7, e), 0, 0], spine: [-.08, 0, 0], chest: [-.12, 0, 0], head: [mix(0, -.35, e), 0, 0], foot: { p: [.2, .09, -.02], yaw: .45, pole: [.45, 0, 1] }, arm: { grip: 1, p: [.36, 1.41, -.1], pole: [.3, -1, -.5], sp: 'chest' }, propChest: [0, 1.475, -.15] }),
  press: e => { const y = mix(2.03, 1.5, e); return { hips: [0, .97, -.01], chest: [-.1 * e - .02, 0, 0], head: [-.12 * e, 0, 0], foot: { p: [.17, .09, -.02], yaw: .3 }, arm: { grip: 1, p: [.31, y - .07, .03 + e * .16], pole: [.6, -1, .2] }, prop: [0, y, .03 + e * .17] }; },
  curl: e => ({ hips: [0, .97, 0], chest: [-.06 * (1 - e), 0, 0], foot: { p: [.15, .09, -.02], yaw: .3 }, arm: { grip: -1, sw: mix(.28, .02, e), ab: .2, el: mix(2.25, .22, e), tw: .1 } }),
  pull: e => { const y = mix(1.32, .9, e); return { hips: [0, y, mix(-.12, -.02, e)], hipsR: [mix(-.22, 0, e), 0, 0], chest: [mix(-.15, 0, e), 0, 0], head: [-.15, 0, 0], foot: { p: [.09, y - .62, -.3], r: 1.1, pole: [.1, 0, 1] }, arm: { grip: 1, p: [.36, 2.28, .02], pole: [.8, -1, -.15] } }; },
  situp: e => { const a = mix(-.35, -1.5, e); return { hips: [0, .15, -.1], hipsR: [a, 0, 0], spine: [mix(.35, .02, e), 0, 0], chest: [mix(.35, .05, e), 0, 0], head: [.25, 0, 0], foot: { p: [.13, .09, .38], pole: [.1, 1, .3] }, arm: { p: [.12, 1.67, -.02], pole: [1, .2, .15], sp: 'chest' } }; },
  deadlift: e => { const y = mix(.86, .36, e); return { hips: [0, mix(.96, .62, e), mix(0, -.28, e)], hipsR: [mix(0, .95, e), 0, 0], chest: [mix(-.14, .02, e), 0, 0], head: [mix(0, -.6, e), 0, 0], foot: { p: [.15, .09, -.02], yaw: .3, pole: [.25, 0, 1] }, arm: { grip: 1, p: [.26, y + .06, mix(.13, .24, e)], pole: [.3, 0, -1] }, prop: [0, y, mix(.14, .25, e)] }; },
  // ---- exercises for home ----
  // e = 0 arms long, e = 1 chest near the floor; the body turns around the toes (or knees)
  ...Object.fromEntries([['pushup', .27, 0], ['closepush', .17, 0], ['kneepush', .27, 1]].map(([k, w, knee]) => [k, e => {
    const sh = mix(.57, k === 'closepush' ? .3 : .28, e), r = knee ? .92 : 1.3, y0 = knee ? .07 : .11, th = Math.asin((sh - y0) / r), z0 = knee ? -.5 : -.88, L = r - .445;
    return { hips: [0, y0 + L * S(th), z0 + L * C(th)], hipsR: [Math.PI / 2 - th, 0, 0], head: [-.35, 0, 0], foot: knee ? { p: [.1, .2, z0 - .34], r: 1.9, yaw: 0, pole: [0, -1, .15] } : { p: [.09, .12, z0], r: 1.25, yaw: 0, pole: [0, -1, .1] }, arm: { grip: 1, p: [w, .075, z0 + r * .96], pole: k === 'closepush' ? [.25, .3, -1] : [1, .4, -.75] } }; }])),
  wallpush: e => { const a = mix(.16, .4, e); return { hips: [0, .09 + .885 * C(a), .885 * S(a) - .1], hipsR: [a, 0, 0], head: [-.1, 0, 0], foot: { p: [.12, .1, -.1], r: .12, yaw: .1 }, arm: { p: [.26, 1.34, .6], pole: [1, -.7, -.3] } }; },
  pike: e => { const th = mix(2.2, 2.42, e); return { hips: [0, mix(.86, .78, e), mix(-.02, .06, e)], hipsR: [th, 0, 0], head: [.25, 0, 0], foot: { p: [.12, .13, -.42], r: .75, yaw: 0, pole: [0, -.4, 1] }, arm: { grip: 1, p: [.27, .075, .52], pole: [1, .35, -.5] } }; },
  superman: e => { const u = 1 - e; return { hips: [0, .13, -.1], hipsR: [Math.PI / 2 - .04 * u, 0, 0], spine: [-.16 * u, 0, 0], chest: [-.24 * u, 0, 0], head: [-.12 - .1 * u, 0, 0], foot: { p: [.12, mix(.1, .27, u), -.92], r: 1.75, yaw: 0, pole: [0, -1, 0] }, arm: { p: [.2, mix(.1, .42, u), .9], pole: [1, .1, 0] } }; },
  row: e => ({ hips: [0, .86, -.16], hipsR: [.86, 0, 0], spine: [.06, 0, 0], chest: [mix(-.1, .02, e), 0, 0], head: [-.45, 0, 0], foot: { p: [.14, .09, -.02], yaw: .2, pole: [.15, 0, 1] }, arm: { p: [mix(.24, .2, e), mix(.93, .62, e), mix(-.02, .22, e)], pole: [.35, .6, -1] } }),
  raise: e => ({ hips: [0, .97, 0], chest: [-.04, 0, 0], foot: { p: [.14, .09, -.02], yaw: .25 }, arm: { sw: .08, ab: mix(1.52, .16, e), el: .12, tw: 0 } }),
  airsquat: e => ({ hips: [0, mix(.96, .52, e), mix(0, -.24, e)], hipsR: [mix(.02, .66, e), 0, 0], chest: [-.1 * e, 0, 0], head: [-.35 * e, 0, 0], foot: { p: [.18, .09, -.02], yaw: .4, pole: [.42, 0, 1] }, arm: { sw: mix(.1, 1.95, e), ab: mix(.18, .12, e), el: .18 } }),
  chairsquat: e => ({ hips: [0, mix(.96, .56, e), mix(0, -.38, e)], hipsR: [mix(.02, .42, e) + S(e * Math.PI) * .22, 0, 0], head: [-.2 * e, 0, 0], foot: { p: [.16, .09, 0], yaw: .25, pole: [.2, 0, 1] }, arm: { sw: mix(.1, 1.6, e), ab: .12, el: .18 } }),
  crunch: e => { const u = 1 - e; return { hips: [0, .13, -.1], hipsR: [-1.5 + u * .06, 0, 0], spine: [.3 * u, 0, 0], chest: [.02 + .42 * u, 0, 0], head: [.15 + .1 * u, 0, 0], foot: { p: [.13, .09, .38], pole: [.1, 1, .3] }, arm: { p: [.12, 1.67, -.02], pole: [1, .2, .15], sp: 'chest' } }; },
  plank: (e, t = 0) => { const b = S(t * 2) * .004, th = .185; return { hips: [0, .11 + .855 * S(th) + b, -.88 + .855 * C(th)], hipsR: [Math.PI / 2 - th, 0, 0], head: [-.2, 0, 0], foot: { p: [.09, .12, -.88], r: 1.25, yaw: 0, pole: [0, -1, .1] }, arm: { p: [.15, .05, .66], pole: [.15, -1, -.5] } }; },
  march: (e, t = 0) => knees(t * 5.2, .28, .03), highknees: (e, t = 0) => knees(t * 11, .4, .06),
  jacks: (e, t = 0) => { const k = .5 - .5 * C(t * 6.2), hop = Math.abs(S(t * 6.2)) * .06; return { hips: [0, .955 + hop - k * .03, 0], chest: [-.05, 0, 0], foot: { p: [mix(.08, .36, k), .09 + hop, -.02], yaw: .2, pole: [.25, 0, 1] }, arm: { sw: .05, ab: mix(.2, 2.75, k), el: .22, tw: 0 } }; },
};
// ---- exercises for the park ----
// Equipment keeps its real height, so goals that touch it are divided by the size of the body (o.k = 1 / scale)
export const PARKH = { rail: .9, bench: .46, low: 1.02, dip: 1.16, box: .4 };
// Push-up with hands or feet raised. A straight body turns round the toes; fz is where the hands are
const raisedPush = (hand, foot, e, w = .27) => {
  // the arm (.47 long, .2 when bent) stays square to the body, which fixes the angle of the body at both ends
  const y0 = .11 + foot, at = a => Math.asin((hand + .065 - y0) / Math.hypot(1.3, a)) + Math.atan(a / 1.3), t0 = at(.47), t1 = at(.2), th = mix(t0, t1, e), z0 = -(1.3 * C(t0) + .47 * S(t0) + 1.3 * C(t1) + .2 * S(t1)) / 2, L = .855;
  return { hips: [0, y0 + L * S(th), z0 + L * C(th)], hipsR: [Math.PI / 2 - th, 0, 0], head: [-.3, 0, 0], foot: { p: [.09, y0 + .01, z0], r: 1.25 - (foot ? .1 : th), yaw: 0, pole: [0, -1, .1] }, arm: { grip: 1, p: [w, hand + .06, 0], pole: [1, .3, -.8] }, z0 };
};
const hang = (e, o = {}) => { const y = 1.34; return { hips: [0, y, -.02], hipsR: [0, 0, 0], head: [-.1, 0, 0], arm: { grip: 1, p: [.3, 2.28, .02], pole: [.8, -1, -.15] }, ...o }; };
Object.assign(EX, {
  railpush: (e, t, o) => raisedPush(PARKH.rail * o.k - .03, 0, e, .3),
  benchpush: (e, t, o) => raisedPush(PARKH.bench * o.k, 0, e),
  feetpush: (e, t, o) => { const f = PARKH.bench * o.k, p = raisedPush(0, f, e), d = -p.z0; return shiftZ(p, d); }, // the anchor is the bench, under the toes
  barrow: (e, t, o) => {
    const H = PARKH.low * o.k, sh = mix(H - .17, H - .47, e), zf = 1.16, th = Math.asin((sh - .1) / 1.33);
    return { hips: [0, .1 + .885 * S(th), zf - .885 * C(th)], hipsR: [-(Math.PI / 2 - th), 0, 0], head: [.25, 0, 0], foot: { p: [.1, .1, zf], r: -(Math.PI / 2 - th) * .75, yaw: .05, pole: [0, 1, .1] }, arm: { grip: 1, p: [.29, H - .03, 0], pole: [.9, -1, -.3] } };
  },
  bear: (e, t = 0) => { const b = S(t * 2.2) * .005; return { hips: [0, .5 + b, -.36], hipsR: [1.45, 0, 0], head: [-.35, 0, 0], foot: { p: [.12, .13, -.74], r: 1.15, yaw: 0, pole: [0, -1, .6] }, arm: { grip: 1, p: [.19, .075, .1], pole: [1, .3, -.6] } }; },
  taps: (e, t = 0) => {
    const th = .36, z0 = -.95, zs = z0 + 1.3 * C(th), s = S(t * 3.4), a = side => { const u = Math.max(0, s * side), k = u * u * (3 - 2 * u); return { grip: 1 - k, p: [mix(.2, -.15, k), mix(.075, .47, k), mix(zs + .03, zs + .06, k)], pole: [1, mix(.4, -.6, k), -.4] }; };
    return { hips: [-s * .018, .11 + .855 * S(th), z0 + .855 * C(th)], hipsR: [Math.PI / 2 - th, 0, 0], head: [-.3, 0, 0], foot: { p: [.22, .12, z0], r: 1.25, yaw: 0, pole: [0, -1, .1] }, armL: a(1), armR: a(-1) };
  },
  feetpike: (e, t, o) => { const H = PARKH.bench * o.k, y = mix(.5, .37, e) + H; return { hips: [0, y, mix(.62, .72, e)], hipsR: [mix(2.6, 2.74, e), 0, 0], head: [.2, 0, 0], foot: { p: [.1, H + .12, 0], r: .95, yaw: 0, pole: [0, -.3, 1] }, arm: { grip: 1, p: [.26, .075, 1.0], pole: [1, .35, -.6] } }; },
  benchdip: (e, t, o) => { const H = PARKH.bench * o.k; return { hips: [0, mix(H + .1, H - .13, e), .17], hipsR: [-.06, 0, 0], chest: [.05, 0, 0], head: [.02, 0, 0], foot: { p: [.12, .09, .82], r: -.1, yaw: .1, pole: [.1, 1, .3] }, arm: { grip: 1, p: [.22, H + .05, -.02], pole: [.15, .3, -1] } }; },
  chinup: e => { const y = mix(1.7, 1.34, e); return { hips: [0, y, mix(-.2, -.02, e)], hipsR: [mix(-.2, 0, e), 0, 0], chest: [mix(-.12, 0, e), 0, 0], head: [-.18, 0, 0], foot: { p: [.09, y - .62, -.3], r: 1.1, pole: [.1, 0, 1] }, arm: { grip: -1, p: [.19, 2.28, .02], pole: [.25, -1, .5] } }; },
  bardip: (e, t, o) => { const H = PARKH.dip * o.k, y = H + mix(.07, -.2, e); return { hips: [0, y, mix(-.06, -.14, e)], hipsR: [mix(.1, .38, e), 0, 0], head: [-.1, 0, 0], foot: { p: [.07, y - .6, -.34], r: 1.1, yaw: 0, pole: [.05, 0, 1] }, arm: { grip: 0, p: [.29, H + .05, 0], pole: [.3, .3, -1] } }; },
  // One leg works per rep; o.n tells whose turn it is
  stepup: (e, t, o) => {
    const H = PARKH.box * o.k, u = 1 - e, g = o.n % 2 ? 'R' : 'L', b = g === 'L' ? 'R' : 'L', arc = S(u * Math.PI) * .12;
    return { hips: [0, mix(.9, .965 + H, u), mix(-.34, -.03, u)], hipsR: [mix(.2, .02, u) + S(u * Math.PI) * .22, 0, 0], ['foot' + g]: { p: [.11, .09 + H, .02], yaw: .1 }, ['foot' + b]: { p: [.11, mix(.09, .09 + H, u) + arc, mix(-.42, .02, u)], r: S(u * Math.PI) * .4, yaw: .1 }, ['arm' + g]: { sw: mix(-.5, .05, u), ab: .18, el: .9 }, ['arm' + b]: { sw: mix(.6, .05, u), ab: .18, el: .9 } };
  },
  lunge: (e, t, o) => {
    const g = o.n % 2 ? 'R' : 'L', b = g === 'L' ? 'R' : 'L', q = Math.min(1, e * 1.6), lift = S(q * Math.PI) * .07 * (e < .625 ? 1 : 0);
    return { hips: [0, mix(.965, .54, e), mix(0, -.3, q)], hipsR: [mix(.02, .12, e), 0, 0], ['foot' + g]: { p: [.1, .09, .06 * q], yaw: .08 }, ['foot' + b]: { p: [.1, mix(.09, .14, q) + lift, mix(-.02, -.82, q)], r: q * .95, yaw: 0, pole: [.05, -.2, 1] }, ['arm' + b]: { sw: mix(.04, .7, e), ab: .2, el: mix(.28, 1.4, e) }, ['arm' + g]: { sw: mix(.04, -.5, e), ab: .2, el: mix(.28, 1.2, e) } };
  },
  splitsquat: (e, t, o) => {
    const H = PARKH.bench * o.k, g = o.n < o.amt / 2 ? 'L' : 'R', b = g === 'L' ? 'R' : 'L';
    return { hips: [0, mix(.93, .6, e), mix(.52, .44, e)], hipsR: [mix(.08, .26, e), 0, 0], head: [-.12, 0, 0], ['foot' + g]: { p: [.09, .09, .74], yaw: .06 }, ['foot' + b]: { p: [.1, H + .07, -.02], r: 2.5, yaw: 0, pole: [.05, -.5, 1] }, arm: { sw: .5, ab: .12, el: 2, tw: .5 } };
  },
  kneetuck: (e, t, o) => { const H = PARKH.bench * o.k; return { hips: [0, H + .1, .06], hipsR: [mix(-.28, -.6, e), 0, 0], chest: [mix(.18, .05, e), 0, 0], head: [.2, 0, 0], foot: { p: [.07, H + mix(.3, .12, e), mix(.46, .88, e)], r: -.4, yaw: .05, pole: [.05, 1, .5] }, arm: { grip: 1, p: [.27, H + .06, -.16], pole: [.4, .2, -1] } }; },
  kneeraise: e => { const u = 1 - e; return hang(e, { hipsR: [-.4 * u, 0, 0], spine: [.15 * u, 0, 0], foot: { p: [.09, 1.34 + mix(-.82, -.1, u), mix(.02, .36, u)], r: mix(.5, .2, u), yaw: .05, pole: [.05, .6, 1] } }); },
  legraise: e => { const a = (1 - e) * 1.5, L = .82; return hang(e, { hipsR: [-.3 * (1 - e), 0, 0], spine: [.1 * (1 - e), 0, 0], foot: { p: [.07, 1.3 - L * C(a), L * S(a)], r: .5 - a * .85, yaw: .03, pole: [.03, .8, 1] } }); },
});
EX.pull = e => { const y = mix(1.68, 1.34, e); return { hips: [0, y, mix(-.2, -.02, e)], hipsR: [mix(-.24, 0, e), 0, 0], chest: [mix(-.16, 0, e), 0, 0], head: [mix(-.05, -.15, e), 0, 0], foot: { p: [.09, y - .62, -.3], r: 1.1, pole: [.1, 0, 1] }, arm: { grip: 1, p: [.34, 2.28, .02], pole: [.8, -1, -.15] } }; };
// ---- machines ---- o.k = 1 / body scale, so seats keep their real height
Object.assign(EX, {
  chestpress: (e, t, o) => { const y = .59 * o.k; return { hips: [0, y, 0], hipsR: [-.12, 0, 0], head: [.08, 0, 0], foot: { p: [.2, .09, .42], yaw: .15, pole: [.2, .4, 1] }, arm: { grip: 1, p: [mix(.24, .31, e), y + .38, mix(.42, .13, e)], pole: [1, -.25, -.4] } }; },
  pecdeck: (e, t, o) => { const y = .59 * o.k; return { hips: [0, y, 0], hipsR: [-.1, 0, 0], head: [.06, 0, 0], foot: { p: [.2, .09, .42], yaw: .15, pole: [.2, .4, 1] }, arm: { grip: 0, p: [mix(.07, .6, e), y + .4, mix(.4, .1, e)], pole: [.7, -.25, -1] } }; },
  shpress: (e, t, o) => { const y = .59 * o.k; return { hips: [0, y, 0], hipsR: [-.07, 0, 0], head: [.05, 0, 0], foot: { p: [.2, .09, .42], yaw: .15, pole: [.2, .4, 1] }, arm: { grip: 1, p: [mix(.22, .3, e), y + mix(.92, .56, e), .06], pole: [1, -1, 0] } }; },
  latpull: (e, t, o) => { const y = .59 * o.k; return { hips: [0, y, 0], hipsR: [mix(-.2, -.02, e), 0, 0], chest: [mix(-.12, 0, e), 0, 0], head: [-.1, 0, 0], foot: { p: [.16, .09, .4], yaw: .1, pole: [.1, .5, 1] }, arm: { grip: 1, p: [.34, y + mix(.44, .93, e), mix(.17, .12, e)], pole: [.9, -1, -.25] } }; },
  cablerow: (e, t, o) => { const y = .5 * o.k; return { hips: [0, y, -.02], hipsR: [mix(-.1, .2, e), 0, 0], chest: [mix(-.12, .04, e), 0, 0], head: [-.05, 0, 0], foot: { p: [.14, .36 * o.k, .74 * o.k], r: -.6, yaw: .05, pole: [.1, 1, .2] }, arm: { grip: 0, p: [.07, y + mix(.2, .3, e), mix(.2, .6, e)], pole: [.5, -.4, -1] } }; },
  legpress: (e, t, o) => { const y = .49 * o.k, L = mix(.8, .46, e), a = .86; return { hips: [0, y, -.02], hipsR: [-.8, 0, 0], head: [.35, 0, 0], foot: { p: [.15, y + L * S(a), L * C(a)], r: -.78, yaw: .12, pole: [.3, 1, -.5] }, arm: { grip: 0, p: [.3, y + .05, .04], pole: [.6, -.2, -1] } }; },
  legext: (e, t, o) => { const y = .69 * o.k; return { hips: [0, y, 0], hipsR: [-.14, 0, 0], head: [.08, 0, 0], foot: { p: [.1, y + mix(-.06, -.44, e), mix(.8, .42, e)], r: mix(-.9, .1, e), yaw: .03, pole: [.05, 1, .3] }, arm: { grip: 0, p: [.27, y - .02, .08], pole: [.4, .1, -1] } }; },
  abcrunch: (e, t, o) => { const y = .59 * o.k, u = 1 - e; return { hips: [0, y, 0], hipsR: [-.08 + .12 * u, 0, 0], spine: [.42 * u, 0, 0], chest: [.4 * u, 0, 0], head: [.12, 0, 0], foot: { p: [.12, .12, .4], yaw: .05, pole: [.1, .5, 1] }, arm: { grip: 1, p: [.17, 1.6, .1], pole: [.6, -1, .5], sp: 'chest' } }; },
  captain: (e, t, o) => { const y = 1.4 * o.k - .37, u = 1 - e; return { hips: [0, y, -.1], hipsR: [-.12 * u, 0, 0], spine: [.1 * u, 0, 0], head: [.05, 0, 0], foot: { p: [.09, y + mix(-.8, -.08, u), mix(-.06, .34, u)], r: mix(.5, .1, u), yaw: .05, pole: [.05, .6, 1] }, arm: { grip: 0, p: [.3, 1.31 * o.k, .24], pole: [.15, -1, -.55] } }; },
  pushdown: e => ({ hips: [0, .95, -.03], hipsR: [.12, 0, 0], head: [.02, 0, 0], foot: { p: [.15, .09, -.02], yaw: .2 }, arm: { grip: 1, p: [.14, mix(.86, 1.24, e), mix(.24, .36, e)], pole: [.12, -.5, -1] } }),
  cablecurl: e => ({ hips: [0, .96, -.02], hipsR: [-.03, 0, 0], foot: { p: [.15, .09, -.02], yaw: .2 }, arm: { grip: -1, p: [.17, mix(1.3, .9, e), mix(.26, .22, e)], pole: [.15, -.7, -1] } }),
  bike: (e, t, o) => { const y = 1.03 * o.k, f = a => ({ p: [.13, (.52 - .16 * C(a)) * o.k, (.1 - .16 * S(a)) * o.k], r: .25 + S(a) * .15, yaw: 0, pole: [.05, .3, 1] }), a = t * 5.6; return { hips: [0, y, -.26], hipsR: [.42, S(a) * .03, 0], spine: [.1, 0, 0], head: [-.35, 0, 0], footL: f(a), footR: f(a + Math.PI), arm: { grip: 0, p: [.2, 1.18 * o.k, .42], pole: [.5, -.8, -.6] } }; },
  // One stroke: legs, then back, then arms, and the same way home
  rower: (e, t, o) => {
    const c = (t / 2.4) % 1, seg = (a, b) => { const q = Math.min(1, Math.max(0, (c - a) / (b - a))); return q * q * (3 - 2 * q); }, leg = seg(0, .3) - seg(.62, .98), back = seg(.12, .38) - seg(.5, .75), arm = seg(.24, .42) - seg(.44, .6), hz = mix(.2, -.2, leg), y = .57 * o.k, lean = mix(.42, -.32, back), sz = hz + .45 * S(lean);
    return { hips: [0, y, hz], hipsR: [lean, 0, 0], head: [-lean * .6, 0, 0], foot: { p: [.13, .34 * o.k, .6], r: -.5, yaw: .02, pole: [.1, 1, .3] }, arm: { grip: 1, p: [.17, y + mix(.27, .24, arm), mix(sz + .47, sz + .15, arm)], pole: [.6, -.5, -1] } };
  },
  elliptical: (e, t, o) => { const a = t * 4.6, f = q => ({ p: [.12, (.42 + .09 * S(q)) * o.k, .06 - .24 * C(q)], r: .12 + .14 * C(q), yaw: 0, pole: [.05, 0, 1] }), h = q => ({ grip: 0, p: [.31, 1.3 * o.k, .38 + .14 * C(q)], pole: [.6, -1, -.4] }); return { hips: [0, 1.27 * o.k + S(a * 2) * .012 - (o.k - 1) * .5, .02], hipsR: [.06, 0, 0], chest: [0, C(a) * .1, 0], head: [-.05, 0, 0], footL: f(a), footR: f(a + Math.PI), armL: h(a), armR: h(a + Math.PI) }; },
});
function shiftZ(p, d) { p.hips[2] += d; p.foot.p[2] += d; p.arm.p[2] += d; return p; }
function knees(ph, h, bob) { const leg = a => { const u = Math.max(0, S(a)); return { p: [.1, .09 + h * u, .02 + u * .12], r: .35 * u, yaw: .1 }; }, s = S(ph); return { hips: [0, .955 + Math.abs(s) * bob, 0], hipsR: [-.02, 0, 0], chest: [.02, s * .1, 0], footL: leg(ph), footR: leg(ph + Math.PI), armL: { sw: -s * .8 + .1, ab: .2, el: 1.45, tw: .2 }, armR: { sw: s * .8 + .1, ab: .2, el: 1.45, tw: .2 } }; }
