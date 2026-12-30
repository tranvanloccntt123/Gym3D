// Procedural human: a signed-distance "sculpt" is turned into one skinned mesh.
// Every muscle group is its own morph target, so each one grows on its own.
import * as THREE from 'three';

export const GROUPS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'];
const MORPHS = [...GROUPS, 'belly', 'soft', 'mass'];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- rest skeleton (metres, facing +z, +x is the character's left) ----------
export const D = V(.82, -.57, 0).normalize();           // arm direction in the rest pose
const U = V(-D.y, D.x, 0);                              // outer side of the arm
const S = V(.185, 1.425, -.01);
const L1 = .285, L2 = .255;
const E = S.clone().addScaledVector(D, L1), W = E.clone().addScaledVector(D, L2);
export const REST = {
  hips: V(0, .98, 0), spine: V(0, 1.08, 0), chest: V(0, 1.25, 0), neck: V(0, 1.5, -.015), head: V(0, 1.6, 0),
  arm: S, fore: E, hand: W, thigh: V(.1, .93, 0), shin: V(.115, .5, .012), foot: V(.12, .09, -.02),
};
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const restOf = n => {
  const side = n.endsWith('R') && REST[n.slice(0, -1)] ? -1 : 1;
  const r = (REST[n] || REST[n.slice(0, -1)]).clone(); r.x *= side; return r;
};

// ---------- distance field ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const X3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const ARM = [D.x, D.y, D.z, U.x, U.y, U.z, 0, 0, 1];
const rotZ = a => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const onArm = (t, u, z) => [S.x + D.x * t + U.x * u, S.y + D.y * t + U.y * u, S.z + z];

function sculpt(g, f) {
  const sc = { chest: .62, back: .7, shoulders: .68, arms: .66, legs: .88, core: .85 };
  const L = (k, a, b) => a + (b - a) * (g[k] || 0) * (f ? sc[k] : 1), F = (m, w) => f ? w : m, so = g.soft || 0;
  const P = [];
  const cone = (a, b, ra, rb, k = .03, cutY = null) => {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
    P.push({ c: 1, a, x, y, z, i: 1 / (x * x + y * y + z * z), ra, rb, k, cutY });
  };
  const ell = (c, r, k = .03, m = X3) => P.push({ c: 0, a: c, r, m, k });

  // torso
  ell([0, F(1.28, 1.305), -.005], [F(.167, .132) + so * .014, F(.2, .172), F(.104, .09) + so * .012], .03);
  ell([0, 1.115, 0], [L('core', F(.107, .078), F(.116, .09)) + so * F(.036, .026), F(.15, .13), F(.084, .068) + so * F(.03, .024)], .07);
  ell([0, F(.955, .935), F(-.002, -.008)], [L('legs', F(.136, .162), F(.15, .17)) + so * .022, F(.115, .132), F(.104, .106) + so * .02], .11);
  cone([.03, 1.445, -.012], [F(.182, .164), F(1.431, 1.426), -.012], F(.042, .036) + so * .006, F(.046, .039) + so * .008, .04);
  cone([0, 1.42, -.02], [0, 1.64, .002], L('back', F(.051, .037), .072), L('back', F(.047, .035), .062), .05);
  // collar bones, neck cords
  cone([.02, 1.456, F(.03, .024)], [.155, 1.468, .004], .008, .009, .02);
  cone([.016, 1.462, F(.034, .027)], [F(.05, .042), 1.59, -.018], F(.012, .009), F(.014, .01), .022);
  // chest
  if (f) ell([.064, 1.302, .067], [.068 + so * .006, .066, .064 + so * .006], .026);
  if (f) ell([.08, .905, -.074], [.068, .074, .05], .03); // fuller hip line
  ell([L('chest', F(.078, .072), .094), L('chest', F(1.335, 1.35), 1.332), L('chest', F(.055, .044), .072)], [L('chest', F(.075, .068), .114), L('chest', F(.056, .046), .076), L('chest', F(.034, .032), .046)], L('chest', .03, .024), rotZ(.3));
  // back
  cone([.028, 1.55, -.035], [.15, 1.462, -.03], L('back', F(.024, .018), .05), L('back', F(.03, .023), .052), .035);
  ell([L('back', F(.11, .092), .15), L('back', F(1.25, 1.3), 1.27), -.04], [L('back', F(.05, .038), .092), L('back', F(.14, .11), .17), L('back', F(.055, .05), .076)], .055, rotZ(-.16));
  ell([.07, 1.35, L('back', F(-.06, -.054), -.082)], [.07, .1, L('back', .04, .06)], .02);
  ell([.1, 1.4, L('back', -.062, -.094)], [.05, .03, L('back', .022, .034)], .014, rotZ(-.3));
  cone([.032, 1.0, -.075], [.033, 1.24, F(-.08, -.07)], L('back', .024, .038), L('back', .024, .04), .016);
  // shoulders: three heads
  const ds = F(1, .8);
  ell(onArm(L('shoulders', .02, .036), L('shoulders', F(.009, .002), .02), 0), [L('shoulders', F(.07, .058), .106), L('shoulders', F(.054, .04), .078), L('shoulders', .05 * ds, .07)], L('shoulders', .03, .014), ARM);
  ell(onArm(L('shoulders', .03, .046), L('shoulders', -.004, .004), L('shoulders', .016, .046)), [L('shoulders', .056, .094), L('shoulders', .036 * ds, .056), L('shoulders', .034 * ds, .05)], L('shoulders', .025, .012), ARM);
  ell(onArm(L('shoulders', .03, .044), L('shoulders', -.004, .004), L('shoulders', -.016, -.046)), [L('shoulders', .054, .09), L('shoulders', .036 * ds, .054), L('shoulders', .034 * ds, .048)], L('shoulders', .025, .012), ARM);
  // arms
  const as = F(1, .77), ab = so * .012;
  cone([S.x, S.y, S.z], [E.x, E.y, E.z], .041 * as + ab, .034 * as + ab * .7, .03);
  cone([E.x, E.y, E.z], [W.x, W.y, W.z], .034 * as + ab * .6, F(.0235, .0205) + ab * .3, .02);
  ell(onArm(.165, 0, L('arms', .012, .04)), [.09, L('arms', .03 * as, .056), L('arms', .03 * as, .056)], L('arms', .025, .012), ARM);
  ell(onArm(.135, L('arms', .012, .026), L('arms', -.014, -.036)), [.1, L('arms', .026 * as, .046), L('arms', .03 * as, .052)], L('arms', .025, .01), ARM);
  ell(onArm(.16, L('arms', -.008, -.014), L('arms', -.014, -.038)), [.1, L('arms', .026 * as, .044), L('arms', .028 * as, .05)], L('arms', .025, .01), ARM);
  ell(onArm(.345, L('arms', .008, .024), .01), [.085, L('arms', .028 * as, .044), L('arms', .032 * as, .046)], .018, ARM);
  ell(onArm(.36, L('arms', -.004, -.012), -.002), [.09, L('arms', .03 * as, .044), L('arms', .033 * as, .05)], .018, ARM);
  ell(onArm(.29, 0, -.024 * as), [.022, .016, .014], .014, ARM);
  // legs
  const ls = F(1, 1.08), lb = so * .017;
  cone([F(.094, .092), F(.9, .885), 0], [.115, .5, .012], F(.08, .089) + lb, F(.048, .042) + lb * .5, .08);
  cone([.115, .5, .008], [.12, .1, -.02], F(.045, .039) + lb * .5, F(.029, .0245) + lb * .2, .03);
  ell([L('legs', .12, .144), .74, L('legs', .024, .042)], [L('legs', .054, .084), .165, L('legs', .05, .074)], .016);
  ell([L('legs', .1, .108), .72, L('legs', .036, .066)], [L('legs', .04, .05), .15, L('legs', .036, .05)], L('legs', .02, .012));
  ell([L('legs', .084, .078), L('legs', .625, .61), L('legs', .03, .052)], [L('legs', .034, .05), .08, L('legs', .034, .048)], .013);
  ell([L('legs', .14, .156), L('legs', .63, .625), L('legs', .03, .046)], [L('legs', .03, .044), .09, L('legs', .034, .048)], .013);
  ell([.115, .512, F(.042, .038)], [.026, .034, .02], .014);
  ell([L('legs', .125, .13), .7, L('legs', -.03, -.056)], [L('legs', .042, .056), .16, L('legs', .042, .062)], .016);
  ell([L('legs', .088, .084), .7, L('legs', -.03, -.056)], [L('legs', .042, .054), .15, L('legs', .042, .06)], .012);
  ell([L('legs', .134, .148), .36, L('legs', -.028, -.046)], [L('legs', F(.034, .03), .05), .1, L('legs', F(.038, .034), .058)], .014);
  ell([L('legs', .1, .094), .345, L('legs', -.026, -.044)], [L('legs', F(.03, .027), .044), .09, L('legs', F(.034, .03), .05)], .012);
  ell([.076, F(.92, .912), L('legs', F(-.06, -.066), -.084)], [L('legs', .08, .096), L('legs', .086, .1), L('legs', F(.06, .064), .084)], .026);
  // core
  for (let i = 0; i < 4; i++)
    ell([L('core', .034, .037), 1.022 + i * .056, L('core', F(.07, .062), .082) - Math.abs(i - 1.5) * .002], [L('core', .032, .035), L('core', .03, .029), L('core', .02, .025)], L('core', .03, .015));
  ell([F(.096, .08), 1.09, .02], [L('core', .024, .04), .09, L('core', .046, .064)], .04);
  for (let i = 0; i < 3; i++) ell([F(.128, .108) - i * .005 + L('core', F(-.008, -.016), -.002), 1.235 - i * .036, .05 - i * .002], [L('core', .008, .022), L('core', .008, .014), L('core', .006, .022)], L('core', .026, .02), rotZ(.5));
  // soft belly that burns off with conditioning
  if (g.belly) ell([0, F(1.06, 1.045), F(.045, .034)], [F(.13, .11) * (.8 + .2 * g.belly), .125, F(.108, .094) * g.belly], .05);
  // loose shorts (men), ankles inside the shoes
  if (!f) {
    const lg = L('legs', 0, 1);
    cone([.09, .905, -.004], [.118, .57, .004], .094 + lg * .038 + so * .016, .094 + lg * .034 + so * .012, .03, .6);
    ell([0, .925, -.004], [.148 + lg * .024 + so * .02, .115, .115 + lg * .014 + so * .02], .05);
  }
  ell([.12, .08, -.02], [.034, .05, .036], .02);
  return P;
}

function field(P, x, y, z) {
  x = Math.abs(x);
  let d = 9;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], a = p.a, px = x - a[0], py = y - a[1], pz = z - a[2];
    let e;
    if (p.c) {
      let h = (px * p.x + py * p.y + pz * p.z) * p.i; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = px - p.x * h, qy = py - p.y * h, qz = pz - p.z * h;
      e = Math.sqrt(qx * qx + qy * qy + qz * qz) - (p.ra + (p.rb - p.ra) * h);
      if (p.cutY !== null) e = Math.max(e, p.cutY - y);
    } else {
      const m = p.m, r = p.r;
      const u = (px * m[0] + py * m[1] + pz * m[2]) / r[0], v = (px * m[3] + py * m[4] + pz * m[5]) / r[1], w = (px * m[6] + py * m[7] + pz * m[8]) / r[2];
      const k0 = Math.sqrt(u * u + v * v + w * w);
      const a1 = u / r[0], b1 = v / r[1], c1 = w / r[2], k1 = Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1);
      e = k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
    }
    d = d - e > p.k ? e : e - d > p.k ? d : smin(d, e, p.k);
  }
  return Math.max(d, -y);
}

// ---------- surface nets ----------
function surfaceNets(f, lo, hi, c) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / c) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), B = 5;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const h = B * c / 2, m = f(lo[0] + I * c + h, lo[1] + J * c + h, lo[2] + K * c + h);
    const skip = Math.abs(m) > h * 3;
    for (let k = K; k < Math.min(K + B, nz); k++) for (let j = J; j < Math.min(J + B, ny); j++) for (let i = I; i < Math.min(I + B, nx); i++)
      val[id(i, j, k)] = skip ? m : f(lo[0] + i * c, lo[1] + j * c, lo[2] + k * c);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    const g = (a, b, d) => val[id(i + a, j + b, k + d)];
    const edge = (a, b, d, e, q, h) => {
      const v0 = g(a, b, d), v1 = g(e, q, h);
      if ((v0 < 0) !== (v1 < 0)) { const t = v0 / (v0 - v1); sx += a + (e - a) * t; sy += b + (q - b) * t; sz += d + (h - d) * t; cnt++; }
    };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (cnt) { vid[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx / cnt) * c, lo[1] + (j + sy / cnt) * c, lo[2] + (k + sz / cnt) * c); }
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? idx.push(a, d, b, a, e, d) : idx.push(a, b, d, a, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[id(i, j, k)] < 0;
    if (v !== val[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !v);
    if (v !== val[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !v);
    if (v !== val[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !v);
  }
  return { pos, idx };
}

function normalAt(f, x, y, z, out, e = .004) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  out[0] = a - b - c + d; out[1] = -a - b + c + d; out[2] = -a + b - c + d;
  const l = Math.hypot(...out) || 1; out[0] /= l; out[1] /= l; out[2] /= l; return out;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function weights(x, y, z) {
  const s = x >= 0, ax = Math.abs(x), w = new Float32Array(17);
  const rx = ax - S.x, ry = y - S.y, rz = z - S.z, t = rx * D.x + ry * D.y;
  const perp = Math.sqrt(Math.max(0, rx * rx + ry * ry + rz * rz - t * t));
  const arm = ax > .3 && y > .9 ? 1 : ss(-.014, .056, rx - Math.max(ry, 0) * .24) * (1 - ss(.085, .125, perp));
  const leg = (1 - arm) * (1 - ss(.86, 1, y)), tor = 1 - arm - leg;
  const a0 = s ? 5 : 8, foreW = ss(L1 - .04, L1 + .04, t), hw = 0;
  w[a0] += arm * (1 - foreW); w[a0 + 1] += arm * foreW * (1 - hw); w[a0 + 2] += arm * foreW * hw;
  const lx = ss(-.03, .03, x), knee = 1 - ss(.45, .55, y), ank = 1 - ss(.075, .125, y);
  for (const [b, q] of [[11, lx], [14, 1 - lx]]) { w[b] += leg * q * (1 - knee); w[b + 1] += leg * q * knee * (1 - ank); w[b + 2] += leg * q * knee * ank; }
  const a = ss(1.02, 1.14, y), b = ss(1.17, 1.31, y), c = ss(1.46, 1.54, y), d = ss(1.57, 1.63, y);
  w[0] += tor * (1 - a); w[1] += tor * a * (1 - b); w[2] += tor * b * (1 - c); w[3] += tor * c * (1 - d); w[4] += tor * d;
  const top = [...w.keys()].sort((p, q) => w[q] - w[p]).slice(0, 4), sum = top.reduce((n, i) => n + w[i], 0);
  return [top, top.map(i => w[i] / sum)];
}

const PIT = .76; // how far the arm turns from the rest pose to hanging
export function buildBody(cell, fem = false) {
  const base = sculpt({}, fem), f = (x, y, z) => field(base, x, y, z);
  const { pos, idx } = surfaceNets(f, [-.78, -.03, -.2], [.78, 1.66, .24], cell);
  const n = pos.length / 3, nor = new Float32Array(n * 3), P = new Float32Array(pos), t = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < 2; s++) {
      normalAt(f, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], t);
      const d = Math.max(-cell, Math.min(cell, f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]))) * .8;
      for (let a = 0; a < 3; a++) P[i * 3 + a] -= t[a] * d;
    }
    normalAt(f, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], t); nor.set(t, i * 3);
  }
  // average neighbouring growth around the armpit so the skin there stays smooth
  const pit = [], near = new Map(); for (let i = 0; i < n; i++) if (Math.hypot(Math.abs(P[i * 3]) - .2, P[i * 3 + 1] - 1.32, P[i * 3 + 2] * .8) < .1) { pit.push(i); near.set(i, new Set()); }
  for (let i = 0; i < idx.length; i += 3) for (let a = 0; a < 3; a++) { const s = near.get(idx[i + a]); if (s) { s.add(idx[i + (a + 1) % 3]); s.add(idx[i + (a + 2) % 3]); } }
  const relax = d => { for (let k = 0; k < 6; k++) { const o = d.slice(); for (const i of pit) { const s = near.get(i); if (!s.size) continue; for (let a = 0; a < 3; a++) { let q = 0; for (const j of s) q += o[j * 3 + a]; d[i * 3 + a] = o[i * 3 + a] * .4 + q / s.size * .6; } } } };
  const mp = [], mn = [], total = new Float32Array(P);
  // Body weight: every region fills out by its own amount, then the whole shift is evened out over the skin
  const faceN = Q => { const o = new Float32Array(n * 3); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; for (const k of [a, b, c]) { o[k] += X; o[k + 1] += Y; o[k + 2] += Z; } } for (let j = 0; j < n * 3; j += 3) { const l = Math.hypot(o[j], o[j + 1], o[j + 2]) || 1; o[j] /= l; o[j + 1] /= l; o[j + 2] /= l; } return o; };
  const weightShape = () => {
    let d = new Float32Array(n * 3); const G = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)), F = (m, f) => fem ? f : m, ramp = (v, a, b, p, q) => p + (q - p) * ss(a, b, v);
    for (let i = 0; i < n; i++) {
      const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2], sg = x < 0 ? -1 : 1, ax = x * sg, [bi, bw] = weights(x, y, z);
      bi.forEach((b, k) => { const w = bw[k]; if (!w) return;
        if (b <= 3) { const u = x / .0256, v = (z + .005) / .0121, l = Math.hypot(u, v) || 1, nx = u / l, nz = v / l, fr = Math.max(0, nz), bk = Math.max(0, -nz), sd = Math.abs(nx), wa = G(y, F(1.07, 1.05), .13), ch = G(y, 1.3, .1), hp = G(y, .92, .1), nk = G(y, 1.52, .045);
          const A = wa * (fr * fr * F(.1, .07) + sd * sd * F(.06, .075) + bk * bk * .034) + ch * (fr * fr * F(.04, .042) + sd * sd * .03 + bk * bk * .03) + hp * (fr * fr * .035 + sd * sd * F(.035, .055) + bk * bk * F(.04, .055)) + nk * .014; d[j] += w * nx * A; d[j + 2] += w * nz * A; }
        else if (b >= 5 && b <= 10) { const rx = ax - S.x, ry = y - S.y, t = rx * D.x + ry * D.y, ox = rx - D.x * t, oy = ry - D.y * t, oz = z - S.z, l = Math.hypot(ox, oy, oz) || 1, A = t < .13 ? ramp(t, -.02, .13, .018, .03) : t < .3 ? ramp(t, .13, .3, .03, .015) : ramp(t, .34, .52, .015, .002), sag = 1 - oy / l * .25; if (b !== 7 && b !== 10) { d[j] += w * sg * ox / l * A * sag; d[j + 1] += w * oy / l * A * sag; d[j + 2] += w * oz / l * A; } }
        else if (b >= 11 && b !== 13 && b !== 16) { const c = .1 + (.9 - y) * .035, ox = ax - c, oz = z - .004, l = Math.hypot(ox, oz) || 1, A = y > .52 ? ramp(y, .52, .82, .013, F(.036, .046)) : y > .3 ? ramp(y, .38, .52, .02, .013) : ramp(y, .1, .32, .003, .02), inn = ox < 0 ? 1 + ox / l * .62 : 1; d[j] += w * sg * (ox / l * A * inn + (y > .5 ? A * .18 : A * .1)); d[j + 2] += w * oz / l * A; }
      });
    }
    const nb = Array.from({ length: n }, () => new Set()); for (let i = 0; i < idx.length; i += 3) for (let a = 0; a < 3; a++) { nb[idx[i + a]].add(idx[i + (a + 1) % 3]); nb[idx[i + a]].add(idx[i + (a + 2) % 3]); }
    for (let k = Math.round(14 * (.0105 / cell) ** 2) + 1; k > 0; k--) { const o = new Float32Array(d); for (let i = 0; i < n; i++) { const s = nb[i]; if (!s.size || P[i * 3 + 1] > 1.57) continue; for (let a = 0; a < 3; a++) { let q = 0; for (const e of s) q += d[e * 3 + a]; o[i * 3 + a] = d[i * 3 + a] * .4 + q / s.size * .6; } } d = o; }
    const N0 = faceN(P), N1 = faceN(P.map((v, i) => v + d[i])); return [d, N1.map((v, i) => v - N0[i])];
  };
  for (const m of MORPHS) {
    if (m === 'mass') { const [dp, dn] = weightShape(); mp.push(new THREE.Float32BufferAttribute(dp, 3)); mn.push(new THREE.Float32BufferAttribute(dn, 3)); continue; }
    const pr = sculpt({ [m]: 1 }, fem), dp = new Float32Array(n * 3), dn = new Float32Array(n * 3), q = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2], nx = nor[j], ny = nor[j + 1], nz = nor[j + 2];
      let s = 0;
      for (let r = 0; r < 5; r++) { const d = field(pr, x + nx * s, y + ny * s, z + nz * s); s -= d; if (Math.abs(d) < .0004) break; }
      s = Math.max(-.03, Math.min(.14, s));
      if (m !== 'legs') s *= 1 - .8 * (1 - ss(.02, .085, Math.hypot(Math.abs(x) - .2, y - 1.325, z * .7))); // keep the armpit from webbing when the arm lifts
      if (!fem && m === 'legs' && y > .575 && y < .612) { // the shorts hem widens sideways instead of along its normal
        const hx = x - Math.sign(x) * .117, hz = z, h = Math.hypot(hx, hz) || 1, w = Math.max(0, Math.min(1, (h - .045) / .055)) * .036 + .004;
        dp[j] = hx / h * w; dp[j + 2] = hz / h * w;
        if ((x + dp[j]) * x < 0) dp[j] = -x * .95;
        continue;
      }
      if (Math.abs(s) < .0006) continue;
      dp[j] = nx * s; dp[j + 1] = ny * s; dp[j + 2] = nz * s;
      if (m === 'legs' && y < .9 && (x + dp[j]) * Math.sign(x) < .003) dp[j] = Math.sign(x) * .003 - x;
      normalAt((a, b, c) => field(pr, a, b, c), x + nx * s, y + ny * s, z + nz * s, q);
      dn[j] = q[0] - nx; dn[j + 1] = q[1] - ny; dn[j + 2] = q[2] - nz;
    }
    if (m !== 'legs') relax(dp);
    if (m !== 'belly' && m !== 'soft') for (let a = 0; a < n * 3; a++) total[a] += dp[a];
    mp.push(new THREE.Float32BufferAttribute(dp, 3)); mn.push(new THREE.Float32BufferAttribute(dn, 3));
  }
  // Armpit correctives, left and right: bend the arm down as the skin would, smooth the fold that appears, and carry the result back to the rest pose
  let rest2; const ring = Array.from({ length: n }, () => new Set()), spot = i => 1 - ss(.055, .135, Math.hypot(Math.abs(P[i * 3]) - .195, (P[i * 3 + 1] - 1.33) * .9, P[i * 3 + 2] * .75)), zone = []; for (let i = 0; i < n; i++) if (spot(i) > 0) zone.push(i);
  for (let i = 0; i < idx.length; i += 3) for (let a = 0; a < 3; a++) { ring[idx[i + a]].add(idx[i + (a + 1) % 3]); ring[idx[i + a]].add(idx[i + (a + 2) % 3]); }
  { const co = Math.cos(PIT), si = Math.sin(PIT), shift = fem ? .017 : 0, sk = new Float32Array(P), A = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const j = i * 3, x = Math.abs(P[j]), y = P[j + 1]; if (y < 1 || x < .1) { A[i * 2] = 1; continue; } const [bi, bw] = weights(P[j], y, P[j + 2]); let w = 0; bi.forEach((b, k) => { if (b >= 5 && b <= 10) w += bw[k]; }); const rx = x - S.x, ry = y - S.y; sk[j] = Math.sign(P[j]) * (x * (1 - w) + w * (S.x - shift + rx * co + ry * si)); sk[j + 1] = y * (1 - w) + w * (S.y - rx * si + ry * co); A[i * 2] = 1 - w + w * co; A[i * 2 + 1] = w * si; }
    const even = src => { let cur = new Float32Array(src); const turns = Math.max(5, Math.round(34 * (.0105 / cell) ** 2)); for (let k = 0; k < turns; k++) { const o = new Float32Array(cur); for (const i of zone) { const r = ring[i], m = spot(i) * .7; if (!r.size) continue; for (let a = 0; a < 3; a++) { let q = 0; for (const j of r) q += cur[j * 3 + a]; o[i * 3 + a] += (q / r.size - cur[i * 3 + a]) * m; } } cur = o; } return cur; }, cur = even(sk); rest2 = even(P); // the same evening-out on the rest shape keeps patterns straight
    const fn = new Float32Array(n * 3); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = cur[b] - cur[a], uy = cur[b + 1] - cur[a + 1], uz = cur[b + 2] - cur[a + 2], vx = cur[c] - cur[a], vy = cur[c + 1] - cur[a + 1], vz = cur[c + 2] - cur[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; for (const k of [a, b, c]) { fn[k] += X; fn[k + 1] += Y; fn[k + 2] += Z; } }
    for (const side of [1, -1]) { const dp = new Float32Array(n * 3), dn = new Float32Array(n * 3);
      for (const i of zone) { const j = i * 3; if (P[j] * side <= 0) continue; const c = A[i * 2], s = A[i * 2 + 1] * side, det = c * c + s * s, back = (x, y) => [(c * x - s * y) / det, (s * x + c * y) / det]; // inverse of the blended turn
        const [dx, dy] = back(cur[j] - sk[j], cur[j + 1] - sk[j + 1]); dp[j] = dx; dp[j + 1] = dy; dp[j + 2] = cur[j + 2] - sk[j + 2];
        const l = Math.hypot(fn[j], fn[j + 1], fn[j + 2]) || 1, [nx, ny] = back(fn[j] / l, fn[j + 1] / l), nz = fn[j + 2] / l, h = Math.hypot(nx, ny, nz) || 1, m = Math.min(1, spot(i) * 2); dn[j] = (nx / h - nor[j]) * m; dn[j + 1] = (ny / h - nor[j + 1]) * m; dn[j + 2] = (nz / h - nor[j + 2]) * m; }
      mp.push(new THREE.Float32BufferAttribute(dp, 3)); mn.push(new THREE.Float32BufferAttribute(dn, 3)); } }
  // crease shading for lean and full-muscle shapes
  const full = sculpt(Object.fromEntries(GROUPS.map(g => [g, 1])), fem), ao = new Float32Array(n * 2), q = [0, 0, 0];
  const occ = (pr, x, y, z, a, b, c) => { let o = 0; for (const [h, w] of [[.015, 1], [.035, .6], [.07, .35]]) o += w * Math.max(0, h - field(pr, x + a * h, y + b * h, z + c * h)) / h; return Math.max(.45, 1 - o * .55); };
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    ao[i * 2] = occ(base, P[j], P[j + 1], P[j + 2], nor[j], nor[j + 1], nor[j + 2]);
    normalAt((a, b, c) => field(full, a, b, c), total[j], total[j + 1], total[j + 2], q);
    ao[i * 2 + 1] = occ(full, total[j], total[j + 1], total[j + 2], q[0], q[1], q[2]);
    const open = Math.max(0, spot(i)) * .75; ao[i * 2] += (1 - ao[i * 2]) * open; ao[i * 2 + 1] += (1 - ao[i * 2 + 1]) * open * .5;
    const [bi, bw] = weights(P[j], P[j + 1], P[j + 2]); si.set(bi, i * 4); sw.set(bw, i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('ao2', new THREE.BufferAttribute(ao, 2));
  g.setAttribute('cp', new THREE.Float32BufferAttribute(rest2, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx); g.morphAttributes.position = mp; g.morphAttributes.normal = mn; g.morphTargetsRelative = true;
  return g;
}

// ---------- head, face, hair ----------
const el = (x, y, z, cx, cy, cz, a, b, c) => { const u = (x - cx) / a, v = (y - cy) / b, w = (z - cz) / c, k0 = Math.hypot(u, v, w), k1 = Math.hypot(u / a, v / b, w / c); return k1 < 1e-6 ? -a : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb = ra) => { const X = b[0] - a[0], Y = b[1] - a[1], Zz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.min(1, Math.max(0, (px * X + py * Y + pz * Zz) / (X * X + Y * Y + Zz * Zz))); return Math.hypot(px - X * h, py - Y * h, pz - Zz * h) - ra - (rb - ra) * h; };
const smax = (a, b, k) => -smin(-a, -b, k);
// Eyes and mouth are drawn on in the head shader; the sculpt only carries the clean anime profile
const EYE = { x: .0375, y: 1.688, w: .0225, h: .0235 };
const headF = f => (x, y, z) => {
  x = Math.abs(x);
  let d = el(x, y, z, 0, 1.718, -.01, .0855, .106, .101);
  d = smin(d, el(x, y, z, 0, 1.653, .018, f ? .057 : .061, .062, .07), .05);
  d = smin(d, el(x, y, z, 0, 1.598, f ? .052 : .054, f ? .011 : .017, .012, .016), f ? .045 : .042);
  if (!f) d = smin(d, el(x, y, z, .04, 1.63, .012, .014, .02, .03), .036);
  d = smax(d, -el(x, y, z, EYE.x, EYE.y, .122, .032, .027, .032), .022);
  d = smin(d, cap(x, y, z, [0, 1.676, .087], [0, 1.6555, f ? .0985 : .1], .003, f ? .0042 : .0052), f ? .01 : .012);
  d = smin(d, el(x, y, z, .089, 1.686, -.012, .009, .027, .018), .008);
  return smax(d, -el(x, y, z, .1, 1.688, -.004, .008, .016, .01), .005);
};
const HF = { m: headF(false), f: headF(true) };
const frontZ = (F, x, y) => { let z = .16; for (let i = 0; i < 40; i++) { const d = F(x, y, z); z -= d * .8; if (d < .0004) break; } return z; };
const skull = (x, y, z, o) => el(x, y, z, 0, 1.72, -.012, .087 + o, .107 + o, .104 + o);
const line = (x, z) => 1.655 + ss(-.035, .075, z) * .135 - ss(.055, .1, Math.abs(x)) * .03 * ss(0, .05, z);
const comb = (x, a = .0016) => a * Math.sin(x * 250), fall = (x, y, z, a = .002) => a * ss(.025, .08, Math.hypot(x, z + .02)) * Math.sin(Math.atan2(x, z + .02) * 30 + y * 14);
// ---------- hair: a close scalp layer carrying dozens of separate locks, each its own tapered solid ----------
const pt = (t, y, o) => { const k = Math.sqrt(Math.max(.02, 1 - ((y - 1.72) / (.107 + o)) ** 2)); return [(.087 + o) * k * Math.sin(t), y, -.012 + (.104 + o) * k * Math.cos(t)]; };
// like pt, but below the widest part of the head hair hangs instead of following the skull
const hg = (t, y, o, tuck = 0) => { if (y > 1.72) return pt(t, y, o); const k = 1 - tuck * (1.72 - y); return [(.087 + o) * k * Math.sin(t), y, -.012 + (.104 + o) * k * Math.cos(t)]; };
const outward = p => { const n = [p[0] / .0076, (p[1] - 1.72) / .0115 * (p[1] < 1.7 ? .25 : 1), (p[2] + .012) / .0108], l = Math.hypot(...n) || 1; return n.map(v => v / l); };
// a path across the skull from one direction to another, for hair that is combed or tied back
const comb2 = (a, b, oa, ob, n = 5) => { const q = p => [p[0] / .087, (p[1] - 1.72) / .107, (p[2] + .012) / .104], A = q(a), B = q(b); return Array.from({ length: n }, (_, i) => { const k = i / (n - 1), v = A.map((c, j) => c + (B[j] - c) * k), l = Math.hypot(...v) || 1, o = oa + (ob - oa) * k + Math.sin(k * Math.PI) * .004; return [v[0] / l * (.087 + o), 1.72 + v[1] / l * (.107 + o), -.012 + v[2] / l * (.104 + o)]; }); };
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const V3 = (a, b, k) => a.map((v, i) => v + b[i] * k);
// One lock: path, half width, thickness; c = the axis a loose tail bulges away from, root/tip = width at the ends
const lk = (p, w, th = .42, o = {}) => ({ p, w, th, ...o });
const range = (n, a, b, f) => Array.from({ length: n }, (_, i) => f(n > 1 ? a + (b - a) * i / (n - 1) : a, i)).flat();
const STYLE = (() => {
  const back = Math.PI * 2;
  // short layers round the sides and back
  const nape = (r, low = 1.632, o = .006) => range(13, 1.32, back - 1.32, (t, i) => { const c = Math.abs(Math.cos(t / 2)), side = c > .55, e = side ? 1.688 + r() * .008 : low + r() * .014; return lk([pt(t, 1.795, .003), pt(t + .03, 1.745, o + .009), pt(t + .05, (1.745 + e) / 2, o + .008), pt(t + (i % 2 ? .1 : -.02), e, o + .005)], .021, .4); });
  const crown = (r, o = .013, n = 12, e0 = 1.728) => range(n, 1.02, back - 1.02, (t, i) => { const e = e0 + (i % 2) * .016 + r() * .01, d = r() * .12 - .02; return lk([pt(t - .25, 1.826, .002), pt(t - .08, 1.806, o * .8), pt(t, 1.772, o + .004), pt(t + d * .5, (e + 1.772) / 2, o + .007), pt(t + d + .06, e, o + .011 + r() * .008)], .021 + r() * .006, .5); });
  const fringe = (tips, w = .0205, lift = .012) => tips.map(([t, y, s = .1, k = 1], i) => lk([pt(t * .55, 1.828, .002), pt(t * .72, 1.808, lift * .9), pt(t * .95, 1.778, lift + .003 + (i % 2) * .004), pt(t + s * .55, y + (1.778 - y) * .42, lift + .006 + (i % 2) * .004), pt(t + s, y, lift - .001 + (i % 2) * .003)], w * k, .46));
  const mans = [[-1.1, 1.704, -.02, .9], [-.82, 1.735, .2, 1.1], [-.52, 1.716, .24, 1.2], [-.2, 1.744, .2, .8], [.06, 1.722, .28, 1.25], [.4, 1.75, .14, .8], [.66, 1.724, .2, 1.15], [1.04, 1.704, .05, .9], [-.36, 1.752, .3, .6], [.24, 1.757, .3, .6]], girls = [[-1.1, 1.688, -.03, 1], [-.8, 1.72, -.1, 1.15], [-.46, 1.736, -.14, .85], [-.2, 1.716, -.1, 1.2], [.1, 1.74, .06, .8], [.34, 1.718, .1, 1.2], [.7, 1.738, .12, .9], [1.02, 1.688, .05, 1.05], [-.62, 1.745, -.02, .55], [.56, 1.746, .02, .55]];
  // locks framing the face
  const frame = (y, r, w = .0135) => [-1, 1].flatMap(s => [lk([pt(s * 1.0, 1.828, .003), pt(s * 1.1, 1.805, .013), pt(s * 1.2, 1.745, .015), hg(s * 1.22, (1.745 + y) / 2, .013, .3), hg(s * 1.14, y, .01, .8)], w, .45), lk([pt(s * 1.35, 1.828, .003), pt(s * 1.32, 1.805, .014), pt(s * 1.42, 1.745, .017), hg(s * 1.44, (1.75 + y) / 2, .017, .3), hg(s * 1.36, y + .022, .016, .5)], w * .95, .45)]);
  const curtain = (n, t0, end, o, r, w, tuck, top = 1.815) => range(n, t0, back - t0, (t, i) => { const e = end(t, i) + r() * .012, m = 1.75 + (e - 1.75) * .5, j = (r() - .5) * .05; return lk([pt(t - .1, 1.829, .004), pt(t - .05, top, o * .6 + .002), pt(t, 1.77, o + .004), hg(t + j, m, o + .004, tuck * .3), hg(t + j * .6, e + (m - e) * .25, o + .003, tuck * .8), hg(t + j - .02 * (i % 3 - 1), e, o - .002, tuck * 1.3)], w, .36, { root: .5 }); });
  // everything combed towards a tie
  const pulled = (tie, r, n = 23, half = 0) => range(n, half ? .06 : -3.1, 3.08, (t, i) => { const s = half || 1, q = pt(t * s, 1.73, .002), y = Math.min(1.815, line(q[0], q[2]) + (Math.abs(t) > 1.7 ? -.016 : .014)), a = pt(t * s, y, .002); return lk(comb2(a, tie, .003, .012 + (i % 2) * .004), .0215, .42, { root: .8, tip: .4 }); });
  const tail = (a, b, c, r, n, spread, w) => { const ax = V3(b, a, 0); return Array.from({ length: n }, (_, i) => { const g = i / n * Math.PI * 2, u = [Math.cos(g), 0, Math.sin(g)], k = .82 + r() * .26, e = V3(b, V3(c, b, -1), k); return lk([V3(a, u, spread * .25), V3(V3(a, V3(b, a, -1), .4), u, spread * .95), V3(b, u, spread), V3(V3(b, V3(c, b, -1), .55 * k), u, spread * .75), V3(e, u, spread * .2)], w, .55, { axis: [V3(a, [0, .02, 0], 1), b, c], root: .55 }); }).concat(lk([a, V3(a, V3(b, a, -1), .5), b, V3(b, V3(c, b, -1), .5), c], spread * 1.05, .95, { axis: [a, b, c], dark: 1 })); };
  const spike = (t, y, len, up, w, r) => { const a = pt(t, y, -.004), n = outward(a), d = V3(n, [0, 1, 0], up), l = Math.hypot(...d), e = d.map(v => v / l); return lk([a, V3(a, e, len * .38), V3(V3(a, e, len * .72), [0, .006, 0], 1), V3(V3(a, e, len), [n[0] * .004 + (r() - .5) * .012, .012 * up, n[2] * .01], 1)], w, .62, { root: .85 }); };
  return {
    short: r => [...nape(r), ...crown(r), ...fringe(mans), ...crown(r, .019, 8, 1.762), ...range(6, 0, back * 5 / 6, (t, i) => lk([pt(t, 1.828, .002), pt(t + .3, 1.822, .016), pt(t + .6, 1.802, .025), pt(t + .8, 1.778 + r() * .01, .028)], .019, .55))],
    spiky: r => { const sp = (t, y, len, lift, w) => { const a = pt(t, y, .0), n = outward(a), d = V3(n, [0, 1, 0], lift), l = Math.hypot(...d), e = d.map(v => v / l), g = (r() - .5) * .016; return lk([a, V3(a, e, len * .35), V3(V3(a, e, len * .7), [g, .003, 0], 1), V3(V3(a, e, len), [g * 2, lift > 0 ? .012 : -.008, 0], 1)], w, .6, { root: .95 }); };
      return [...nape(r, 1.636), ...crown(r, .008, 12, 1.735), ...fringe(mans, .0195), ...range(10, 1.2, back - 1.2, (t, i) => sp(t, 1.722 + (i % 2) * .02, .042 + r() * .012, -.75, .021)), ...range(9, .95, back - .95, (t, i) => sp(t + r() * .1, 1.768 + (i % 2) * .012, .054 + r() * .016, .2, .025)), ...range(8, .2, back - .5, (t, i) => sp(t + r() * .15, 1.8 + (i % 2) * .008, .062 + r() * .018, .75, .026)), ...range(4, 0, back * .75, t => sp(t + .5, 1.822, .062 + r() * .016, 1.6, .025))]; },
    buzz: () => [],
    quiff: r => [...nape(r, 1.638, 0).filter((_, i) => i > 1 && i < 11), ...range(10, 1.28, back - 1.28, t => lk([pt(t < 3.14 ? t - .22 : t + .22, 1.79, .001), pt(t, 1.762, .007), pt(t < 3.14 ? t + .24 : t - .24, 1.718, .008), pt(t < 3.14 ? t + .4 : t - .4, 1.675, .004)], .021, .26)),
      ...range(4, 0, 1, (q, j) => range(6 - (j > 2), -1, 1, (k, i) => { const x = k * (.062 - j * .005), z = .07 - j * .036, y0 = 1.8 + j * .008 - Math.abs(k) * .018, h = .07 - j * .012 - Math.abs(k) * .016 + r() * .008; return lk([[x, y0, z], [x * 1.08 + .004, y0 + h * .75, z + .014 - j * .006], [x * 1.1 + .012, y0 + h, z - .022], [x * 1.02 + .022, y0 + h * .82, z - .066 - r() * .012]], .0185, .55, { root: .9, axis: [[0, 1.78, z], [0, 1.78, z - .06]] }); }))],
    mohawk: r => range(10, 0, 1, (q, i) => { const g = -.72 + q * 2.55, a = [0, 1.72 + .1 * Math.cos(g), -.012 - .098 * Math.sin(g)], n = [0, Math.cos(g), -Math.sin(g)]; return [-1, 1, 0].map(s => { const b = [s * .013, a[1] - Math.abs(s) * .003, a[2] + (s ? 0 : -.008)], h = (.092 - Math.abs(q - .35) * .055) * (s ? .82 : 1) + r() * .008; return lk([b, V3(b, n, h * .4), V3(V3(b, n, h * .75), [0, 0, -.008], 1), V3(V3(b, n, h), [-s * .008, -.004, -.026], 1)], .0165, .75, { root: 1, axis: [[-s * .03 || .0001, a[1], a[2]], [-s * .03 || .0001, a[1] + .01, a[2]]] }); }); }),
    curls: r => { const out = [], N = 96; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 1.5, g = i * 2.39996, k = Math.sqrt(1 - y * y), n = [Math.sin(g) * k, y, Math.cos(g) * k], o = .02 + r() * .01, c = [n[0] * (.087 + o), 1.724 + n[1] * (.107 + o), -.012 + n[2] * (.104 + o)]; if (c[1] < 1.668 + ss(-.05, .07, c[2]) * .105) continue;
      const u0 = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], a = [u0[1] * n[2] - u0[2] * n[1], u0[2] * n[0] - u0[0] * n[2], u0[0] * n[1] - u0[1] * n[0]], al = Math.hypot(...a), A = a.map(v => v / al), B = [n[1] * A[2] - n[2] * A[1], n[2] * A[0] - n[0] * A[2], n[0] * A[1] - n[1] * A[0]], ph = r() * 6.28, dir = r() < .5 ? 1 : -1, R = .0165 + r() * .004;
      out.push(lk(range(8, 0, 1, q => { const e = ph + dir * q * 8.2, rr = R * (1 - q * .82), h = -.012 + q * .024; return [[0, 1, 2].map(j => c[j] + (A[j] * Math.cos(e) + B[j] * Math.sin(e)) * rr + n[j] * h)]; }), .0088, .95, { root: .8, tip: .55 })); } return out; },
    bob: r => [...curtain(17, 1.42, (t, i) => 1.594 + (i % 2) * .01, .014, r, .021, 1.2), ...curtain(12, 1.36, (t, i) => 1.622 + (i % 3) * .012, .022, r, .022, .7, 1.826), ...frame(1.6, r), ...fringe(girls)],
    long: r => [...curtain(17, 1.5, t => 1.455 + Math.max(0, Math.abs(Math.cos(t / 2)) - .25) * .17, .012, r, .0215, -.12), ...curtain(12, 1.42, (t, i) => 1.5 + (i % 3) * .026 + Math.max(0, Math.abs(Math.cos(t / 2)) - .3) * .12, .021, r, .0225, .1, 1.826), ...frame(1.565, r, .015), ...fringe(girls)],
    bun: r => [...pulled([0, 1.815, -.085], r), ...fringe(girls), ...frame(1.625, r, .0105).filter((_, i) => i % 2 === 0), ...range(3, 0, 1, (q, j) => range(6, 0, back * 5 / 6, g => { const C = [0, 1.835, -.112], X = [1, 0, 0], N = [0, .62, -.785], Y = [0, .785, .62], R = [.041, .027, .012][j], h = [.0, .017, .028][j]; return lk(range(5, 0, 1, k => { const e = g + j * .5 + k * 1.75, q = R - k * .006; return [[0, 1, 2].map(m => C[m] + X[m] * Math.cos(e) * q + Y[m] * Math.sin(e) * q + N[m] * (h + Math.sin(k * 3.14) * .005))]; }), .0145, .8, { root: .6, tip: .3, axis: [C, V3(C, N, .02)] }); }))],
    ponytail: r => [...pulled([0, 1.8, -.095], r), ...fringe(girls), ...frame(1.625, r, .0115).filter((_, i) => i % 2 === 0), ...tail([0, 1.805, -.112], [0, 1.735, -.19], [.006, 1.5, -.165], r, 11, .03, .0185)],
    twintails: r => [-1, 1].flatMap(s => [...pulled([s * .07, 1.79, -.05], r, 13, s), ...range(8, .35, 2.75, (g, i) => lk(comb2([s * .002, 1.72 + .107 * Math.cos(g), -.012 - .104 * Math.sin(g)], [s * .07, 1.79, -.055], .003, .012 + (i % 2) * .004), .021, .42, { root: .85, tip: .4 })), ...tail([s * .088, 1.795, -.055], [s * .15, 1.735, -.068], [s * .13, 1.475, -.055], r, 9, .0265, .0175)]).concat(fringe(girls), frame(1.62, r, .0115).filter((_, i) => i % 2 === 0)),
  };
})();
// Sweeps every lock into one mesh. lk attribute: across (-1..1), along (0..1), tone, 0 for a lock and 1 for the plain layer below
function locksGeo(list, hi, r) {
  const seg = hi ? 11 : 6, n = hi ? 10 : 6, P = [], I = [], A = [], v = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), q = new THREE.Vector3();
  for (const l of list) {
    const c = new THREE.CatmullRomCurve3(l.p.map(a => new THREE.Vector3(...a)), false, 'centripetal'), tone = l.dark ? -.4 : r(), s0 = P.length / 3, ax = l.axis && l.axis.map(a => new THREE.Vector3(...a)), root = l.root ?? .6, tip = l.tip ?? 0;
    for (let i = 0; i <= seg; i++) {
      const k = i / seg; c.getPoint(k, v); c.getTangent(k, T);
      if (ax) { let best = 9; for (let j = 0; j + 1 < ax.length; j++) { const d = q.subVectors(ax[j + 1], ax[j]), f = Math.max(0, Math.min(1, (v.x - ax[j].x) * d.x / d.lengthSq() + (v.y - ax[j].y) * d.y / d.lengthSq() + (v.z - ax[j].z) * d.z / d.lengthSq())), g = B.copy(ax[j]).addScaledVector(d, f), h = g.distanceTo(v); if (h < best) { best = h; N.subVectors(v, g); } } if (N.lengthSq() < 1e-8) N.set(0, 0, 1); } else N.set(...outward([v.x, v.y, v.z]));
      N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N).normalize();
      const e = Math.max(0, (k - .4) / .6), w = l.w * (k < .4 ? root + (1 - root) * Math.sin(k / .4 * Math.PI / 2) : tip + (1 - tip) * (1 - e ** 2.1)) + .0002;
      for (let j = 0; j < n; j++) { const g = j / n * Math.PI * 2, co = Math.cos(g), si = Math.sin(g), up = si > 0 ? si * l.th : si * l.th * .45; P.push(v.x + B.x * co * w + N.x * up * w, v.y + B.y * co * w + N.y * up * w, v.z + B.z * co * w + N.z * up * w); A.push(si < -.05 ? Math.sign(co || 1) * 1.25 : co, k, tone, 0); }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) { const a = s0 + i * n + j, b = s0 + i * n + (j + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
    for (const [o, f] of [[0, 1], [seg * n, 0]]) for (let j = 1; j + 1 < n; j++) f ? I.push(s0 + o, s0 + o + j, s0 + o + j + 1) : I.push(s0 + o, s0 + o + j + 1, s0 + o + j);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('lk', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); if (P.length) g.computeVertexNormals(); return g;
}
// what lies close to the head under the locks
const under = { buzz: .0045, quiff: .004, mohawk: .002, curls: .017 };
function makeHair(k, hi) {
  const o = under[k] ?? .0035, up = k === 'curls' ? -.004 : k === 'buzz' ? .004 : 0, cell = hi ? .0068 : .0115;
  let f = (x, y, z) => Math.max(skull(x, y, z, o), line(x, z) + up - y);
  if (k === 'bob' || k === 'long') { const cap = f, lo = k === 'long'; f = (x, y, z) => Math.min(cap(x, y, z), Math.max(lo ? el(x, y, z, 0, 1.64, -.045, .092, .2, .058) : el(x, y, z, 0, 1.68, -.03, .09, .1, .078), z + .012 - ss(1.67, 1.74, y) * .03, (lo ? 1.5 : 1.62) - y)); }
  const b = meshOf(f, cell, [-.15, k === 'long' ? 1.44 : 1.56, -.2], [.15, 1.88, .15]), r = rnd(k.length * 977 + k.charCodeAt(0) * 31), L = locksGeo(STYLE[k](r), hi, r), nb = b.attributes.position.count, g = new THREE.BufferGeometry();
  const join = (n, s) => { const a = b.attributes[n]?.array, c = L.attributes[n]?.array || [], o = new Float32Array(nb * s + c.length); if (a) o.set(a); else for (let i = 0; i < nb; i++) o.set([0, 0, k === 'buzz' ? 0 : 1, 1], i * 4); o.set(c, nb * s); g.setAttribute(n, new THREE.BufferAttribute(o, s)); };
  join('position', 3); join('normal', 3); join('lk', 4); g.setIndex([...b.index.array, ...Array.from(L.index.array, i => i + nb)]);
  g.setAttribute('rest', g.attributes.position.clone()); g.translate(0, -1.6, 0); g.scale(HEAD_S, HEAD_S, HEAD_S); return g;
}
const HAIR = STYLE;
export const HAIRS = [...Object.keys(HAIR), 'bald'];
export const BEARDS = ['none', 'stubble', 'short', 'full'];
const beardF = full => (x, y, z) => { const ax = Math.abs(x), F = HF.m, q = y - x * x * 7;
  const top = 1.644 + ss(.026, .056, ax) * .012 + ss(.05, 0, z) * .035; let d = Math.max(F(x, y, z) - (full ? .011 : .006) - (full ? ss(1.63, 1.59, y) * .008 : 0), y - top, .01 - z);
  d = smax(d, -el(ax, q, z, 0, 1.6235, .1, .027, .0125, .03), .004); return d + comb(x, .0012); };
export const HEAD_S = 1.18;
const toBuf = (P, nor, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); return g; };
function meshOf(f, c, lo, hi) {
  const { pos, idx } = surfaceNets(f, lo, hi, c), P = new Float32Array(pos), nor = new Float32Array(pos.length), t = [0, 0, 0];
  for (let i = 0; i < P.length; i += 3) {
    normalAt(f, P[i], P[i + 1], P[i + 2], t, c * .4); const d = Math.max(-c, Math.min(c, f(P[i], P[i + 1], P[i + 2]))) * .7;
    for (let a = 0; a < 3; a++) P[i + a] -= t[a] * d;
    normalAt(f, P[i], P[i + 1], P[i + 2], t, c * .4); nor.set(t, i);
  }
  return toBuf(P, nor, idx);
}
function meshHead(f, c, lo, hi, face) {
  const g = meshOf(f, c, lo, hi);
  // the front of the face is lit like a smooth ball, which keeps the shading in clean shapes
  if (face) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .78 * ss(.0, .05, z) * ss(1.58, 1.61, y), a = x, b = (y - 1.685) * .7, c = z + .03, l = Math.hypot(a, b, c), X = n.getX(i) * (1 - k) + a / l * k, Y = n.getY(i) * (1 - k) + b / l * k, Z = n.getZ(i) * (1 - k) + c / l * k, q = Math.hypot(X, Y, Z) || 1; n.setXYZ(i, X / q, Y / q, Z / q); } } g.setAttribute('rest', g.attributes.position.clone());
  g.translate(0, -1.6, 0); g.scale(HEAD_S, HEAD_S, HEAD_S); return g;
}

// ---------- hands and shoes: finer meshes that ride on their bones ----------
const FINGERS = [[.0285, 0, .0088], [.0098, .004, .0092], [-.009, .001, .0088], [-.0268, -.007, .0078]];
const handF = fist => (t, u, z) => {
  let d = cap(t, u, z, [.505, 0, 0], [.56, 0, 0], .0245, .021);
  const bx = Math.abs(t - .588) - .03, by = Math.abs(u + .001) - .006, bz = Math.abs(z - .001) - .029 - (t - .588) * .08; d = smin(d, Math.hypot(Math.max(bx, 0), Math.max(by, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, by, bz), 0) - .0092, .02);
  d = smin(d, el(t, u, z, .572, -.008, .024, .03, .013, .015), .012);
  for (const [fz, l, r] of FINGERS) {
    const s = fist ? [[.624 + l, .002, fz], [.655 + l * .6, -.009, fz * .97], [.65, -.036, fz * .94], [.618, -.036, fz * .92]] : [[.624 + l, 0, fz], [.662 + l, -.007, fz * 1.03], [.686 + l * 1.3, -.022, fz * 1.02], [.7 + l * 1.4, -.04, fz * .98]];
    let q = cap(t, u, z, s[0], s[1], r * 1.04, r); q = smin(q, cap(t, u, z, s[1], s[2], r, r * .94), .003); q = smin(q, cap(t, u, z, s[2], s[3], r * .94, r * .84), .003); d = smin(d, q, .0045);
  }
  const th = fist ? [[.565, -.008, .03], [.6, -.028, .047], [.634, -.05, .03], [.638, -.053, .006]] : [[.565, -.006, .03], [.592, -.014, .05], [.622, -.022, .057], [.645, -.029, .056]];
  let q = cap(t, u, z, th[0], th[1], .0125, .0108); q = smin(q, cap(t, u, z, th[1], th[2], .0108, .0102), .004); q = smin(q, cap(t, u, z, th[2], th[3], .0102, .0086), .004); return smin(d, q, .007);
};
const mirror = g => { const m = g.clone(); for (const k of ['position', 'normal']) { const a = m.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const x = m.index.array; for (let i = 0; i < x.length; i += 3) { const q = x[i]; x[i] = x[i + 1]; x[i + 1] = q; } return m; };
function handGeo(fist, cell) {
  const F = handF(fist), g = meshOf(F, cell, [.5, -.075, -.055], [.73, .035, .08]), p = g.attributes.position, n = g.attributes.normal, ao = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i), u = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), c = n.getZ(i); let o = 0; for (const [h, w] of [[.006, .8], [.014, .5]]) o += w * Math.max(0, h - F(t + a * h, u + b * h, z + c * h)) / h; ao[i * 2] = ao[i * 2 + 1] = Math.max(.4, 1 - o * .6);
    p.setXYZ(i, S.x + D.x * t + U.x * u, S.y + D.y * t + U.y * u, S.z + z); n.setXYZ(i, D.x * a + U.x * b, D.y * a + U.y * b, c);
  }
  g.setAttribute('ao2', new THREE.BufferAttribute(ao, 2)); return [g, mirror(g)];
}
const shoeF = (x, y, z) => {
  x -= .12 - ss(.02, .15, z) * .004; const w = .036 + ss(-.02, .1, z) * .009, zz = Math.min(.118, Math.max(-.034, z));
  const out = Math.hypot(x, z - zz) - w, sole = Math.hypot(Math.max(out + .006, 0), Math.max(Math.abs(y - .015 - ss(.09, .16, z) * .006) - .009, 0)) - .006;
  let d = smin(el(x, y, z, 0, .034, .078, .041, .036, .078), el(x, y, z, 0, .058, -.012, .036, .052, .046), .05);
  d = smin(d, el(x, y, z, 0, .098, -.018, .0425, .026, .044), .016); d = Math.max(d, .02 - y);
  d = smax(d, -el(x, y, z, 0, .132, -.018, .034, .036, .036), .006);
  d = smin(d, cap(x, y, z, [0, .072, .052], [0, .122, .022], .016, .013), .008);
  for (let i = 0; i < 4; i++) d = smin(d, cap(Math.abs(x), y, z, [0, .108 - i * .0145, .044 + i * .0155], [.021, .098 - i * .0145, .037 + i * .0155], .0035), .002);
  return Math.max(smin(d, sole, .004), -y);
};

// ---------- materials ----------
export const LOOKS = {
  skins: ['#f3c9a5', '#dba077', '#b9774d', '#8a5232', '#5b3522'],
  hairs: ['#1d1512', '#4a2c1a', '#9a5a2a', '#e0b565', '#c9402f', '#e58ab0', '#4a7fd0', '#cfd3e2', '#7a58b8', '#38dcc6', '#ff5a9d', '#b4ec3c'],
  eyes: ['#5a3a22', '#2b1a12', '#8a6a2f', '#4f8a5a', '#3f7fb5', '#7f8a92', '#8a5fc0', '#c9402f'],
  accents: ['#ffc53d', '#fffaf0', '#1d2b3a', '#12b5b0', '#ff5a4e', '#7a58b8'],
  shorts: ['#1d2b3a', '#0e4a54', '#7a2f4b', '#4a5a2f', '#8a8f98', '#e9e4d8'],
  shirts: ['#ff5a4e', '#ffc53d', '#12b5b0', '#2f6bff', '#f7f4ea', '#22262e', '#ff7fb0', '#a6d93a', '#7a58b8'],
  kicks: { white: ['#e9e4d8', '#fffaf0'], coral: ['#ff5a4e', '#fffaf0'], night: ['#22262e', '#ffc53d'], sun: ['#ffc53d', '#22262e'], grape: ['#7a58b8', '#ffd3e4'], cloud: ['#2fd0c8', '#fffaf0'] },
};
const GLSL = `
  uniform vec3 uSkin,uShirt,uShorts,uShoes,uTrim; uniform float uShirtType,uGloves,uBelt,uWraps,uBuff,uPump,uFem,uTights,uTat;
  varying vec3 vRest; varying vec2 vAo2;
  float gW=.001; // edge softness, measured once so masks inside branches stay clean
  float msk(float f){return smoothstep(-gW,gW,f);}
  float gGloss=0.;
  vec3 outfit(){
    vec3 p=vRest; float ax=abs(p.x); gW=clamp(length(fwidth(p))*.6,.0005,.0022);
    vec2 rel=vec2(ax-.185,p.y-1.425); float t=dot(rel,vec2(${D.x.toFixed(4)},${D.y.toFixed(4)}));
    bool arm=ax>.3&&p.y>.9; bool sh=ax>.155&&p.y>1.2;
    vec3 c=uSkin*vec3(1.,.93,.88); float hem=0.;
    float knuck=arm?smoothstep(.6,.66,t):0.; c*=mix(vec3(1.),vec3(1.04,.9,.86),knuck*.6);
    float neck=length(p.xy-vec2(0.,1.575+.015*(1.-smoothstep(-.03,.03,p.z))))-.105, low=p.y-1.02, f;
    float navel=(1.-smoothstep(.003,.0075,length((p.xy-vec2(0.,1.072))*vec2(1.5,1.))))*step(0.,p.z); c*=1.-navel*.45;
    c*=mix(vec3(1.),vec3(1.05,.93,.9),(1.-smoothstep(.02,.05,abs(p.y-.51)))*(arm?0.:1.)*.5);
    if(uTat>.5&&(arm||sh)&&t>-.02&&t<.52){ // arm art, drawn on the skin so clothes cover it
      float a=atan(p.z,dot(rel,vec2(${(-D.y).toFixed(4)},${D.x.toFixed(4)})))/6.28318, k=-1., e=.5;
      if(uTat<1.5) k=max(max(.012-abs(t-.2),.0045-abs(t-.228)),max(.0045-abs(t-.172),.008-abs(t-.45)));
      else if(uTat<2.5){ if(p.x<0.){ float w=sin(a*18.85+t*26.)*.012; k=min(min(t-.17-w,.48+w-t),(.0052-abs(mod(t+w,.026)-.013))); k=max(k,.004-abs(t-.165-w)); } }
      else if(uTat<3.5){ float s=abs(fract(a*4.)-.5)*2.; k=max(min(t-.16,(.2+.11*s*s)-t),min(.49-t,t-(.455-.09*(1.-s)*(1.-s)))); k=max(k,.003-abs(t-.15)); }
      else { vec2 g=vec2(fract(a*6.),fract(t*17.)); float q=abs(g.x-.5)+abs(g.y-.5); k=min(min(t-.02,.5-t),max(.012-abs(q-.42)*.05-.0085,(.17-q)*.05)); k=max(k,max(.006-abs(t-.02),.006-abs(t-.5))); }
      c=mix(c,mix(vec3(.05,.13,.17),c,.12),smoothstep(-gW,gW,k)*.88); }
    if(uFem>.5){ float bn=length((p.xy-vec2(0.,1.545))*vec2(1.2,1.))-mix(.15,.135,smoothstep(-.03,.03,p.z)); float bf=min(min(bn,p.y-1.222),arm?-1.:length((vec2(ax,p.y)-vec2(.245,1.42))*vec2(1.,mix(1.12,.8,smoothstep(.17,.235,ax))))-.12); float bm=msk(bf); float edge=bm*(1.-smoothstep(.007,.012,p.y-1.222)); c=mix(c,mix(uShirtType>2.5&&uShirtType<3.5?uShirt:uShorts,uTrim,edge*.8),bm); }
    if(uShirtType<.5){ f=min(neck,low); if(sh||arm) f=min(f,.165-t); }
    else if(uShirtType<1.5){ f=min(min(length((p.xy-vec2(0.,1.535))*vec2(1.25,1.))-.13,low),arm?-1.:length((vec2(ax,p.y)-vec2(.245,1.41))*vec2(1.,mix(1.15,.8,smoothstep(.17,.235,ax))))-.116); }
    else if(uShirtType<2.5){ float nk=length((p.xy-vec2(0.,1.5))*vec2(2.1,1.))-mix(.12,.2,smoothstep(-.03,.03,p.z)); f=min(min(nk,low),arm?-1.:length((vec2(ax,p.y)-vec2(.245,1.36))*vec2(1.3,.62))-.142); }
    else if(uShirtType<3.5){ f=-1.; }
    else { f=min(neck-.01,low); if(sh||arm) f=min(f,.52-t); }
    float m=msk(f); hem=m*(1.-smoothstep(.004,.009,f)); if(uShirtType>.5&&uShirtType<1.5&&ax>.1&&p.y>1.15) hem*=smoothstep(1.375,1.42,p.y); // no trim down in the armpit, where the cloth bunches
    c=mix(c,mix(uShirt,uTrim,hem*.55),m); gGloss=mix(.0,uShirtType>3.5?.25:-.2,m);
    if(!arm){
      float hy=uFem>.5?(uTights>.5?.165:.7):.592; float sf=min(p.y-hy,1.035-p.y); float s=msk(sf);
      vec3 sc=uShorts; float side=smoothstep(.0,.004,.012-abs(p.z+.0))*step(.1,ax)*step(.55,p.y); sc=mix(sc,uTrim,side);
      sc=mix(sc,sc*.72,step(1.008,p.y)); sc*=1.-.35*(1.-smoothstep(.0,.012,p.y-hy));
      c=mix(c,sc,s); gGloss=mix(gGloss,-.2,s);
      if(uBelt>.5){ float b=msk(.043-abs(p.y-1.045)); vec3 bc=vec3(.18,.09,.05); float bk=step(abs(p.y-1.045),.026)*step(ax,.032)*step(0.,p.z); bc=mix(bc,vec3(.85,.75,.45),bk); bc=mix(bc,vec3(.75,.55,.3),step(.034,abs(p.y-1.045))*.6); c=mix(c,bc,b); gGloss=mix(gGloss,.25,b);}
      float so=msk(.175-p.y); c=mix(c,vec3(.93)*(1.-.18*step(.158,p.y)*step(p.y,.168)),so);
    } else {
      if(uWraps>.5){ float w=msk(.032-abs(t-.505)); c=mix(c,mix(uTrim,vec3(.1),step(.5,fract(t*60.))*.3),w); }
      if(uGloves>.5){ float g=msk(min(t-.545,.625-t)); c=mix(c,vec3(.07,.075,.09),g); c=mix(c,uTrim,g*step(t,.558)); }
    }
    return c;
  }`;
export function bodyMaterial(u) {
  const m = toon();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ao2; varying vec2 vAo2; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position; vAo2=ao2;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <color_fragment>', 'diffuseColor.rgb=outfit();  { float o=mix(vAo2.x,vAo2.y,uBuff); diffuseColor.rgb*=mix(vec3(o*.75+.25,o,o),vec3(1.),.4); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness-gGloss-uPump*.22,.2,1.);');
  };
  m.customProgramCacheKey = () => 'body'; return m;
}
const RAMP = new THREE.DataTexture(new Uint8Array([82, 82, 82, 82, 150, 235, 235, 235]), 8, 1, THREE.RedFormat); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
const toon = o => new THREE.MeshToonMaterial({ gradientMap: RAMP, ...o });
// Ink line: the same mesh pushed out along its normals and seen from behind, about two pixels wide at any distance
const inkMaterial = skin => { const m = new THREE.MeshBasicMaterial({ color: '#35191f', side: THREE.BackSide }); m.onBeforeCompile = s => {
  // creases (dark in the baked shading) get no line, and the hull sits a little behind so it only shows at real edges
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (skin ? 'attribute vec2 ao2;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed+=normalize(normal)*min(.012,max(.3,-(modelViewMatrix*vec4(position,1.)).z)/projectionMatrix[1][1]*.0034)${skin ? '*smoothstep(.55,.9,min(ao2.x,ao2.y))' : ''};`)
    .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 behind=projectionMatrix*(mvPosition-vec4(0.,0.,' + (skin ? '.045' : '.008') + ',0.)); gl_Position.z=behind.z/behind.w*gl_Position.w;');
}; m.customProgramCacheKey = () => 'ink' + !!skin; return m; };
const INK = inkMaterial(), INK_SKIN = inkMaterial(true);
const CLIP = 'if(uClip>.5&&vR.y>1.762+(vR.z+.012)*.02) discard;'; // hair under a cap is tucked away
function hairInk(u) { const m = inkMaterial(), base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); s.uniforms.uClip = u.uClip; s.uniforms.uBand = u.uBand; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; uniform float uClip,uBand; varying vec3 vR;').replace('#include <begin_vertex>', TUCK + '\nvR=rest;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClip; varying vec3 vR;').replace('#include <color_fragment>', CLIP); }; m.customProgramCacheKey = () => 'inkhair'; return m; }
// Hair makes room for a cap or a headband
const TUCK = `#include <begin_vertex>
  { vec2 q=vec2(rest.x,rest.z+.011); float m=length(q/vec2(.087,.104)), y=rest.y-1.769-rest.z*.16, lim=1.; if(rest.z>-.14&&abs(rest.x)<.13){ if(uClip>.5) lim=mix(1.,1.1/max(m,1.1),smoothstep(1.7,1.745,rest.y)); else if(uBand>.5) lim=mix(1.,1.05/max(m,1.05),1.-smoothstep(.018,.036,abs(y))); } transformed.x*=lim; transformed.z=(transformed.z+.013)*lim-.013; }`;
function hairMaterial(u) {
  const m = toon();
  m.onBeforeCompile = s => {
    s.uniforms.uClip = u.uClip; s.uniforms.uBand = u.uBand;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute vec4 lk; uniform float uClip,uBand; varying vec3 vR; varying vec4 vL;').replace('#include <begin_vertex>', TUCK + '\nvR=rest; vL=lk;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClip; varying vec3 vR; varying vec4 vL;').replace('#include <color_fragment>', `${CLIP}
      if(vL.w<.5){ float u=vL.x,au=abs(u),aa=fwidth(u)+.02,t=vL.z; vec3 c=diffuseColor.rgb*(.76+.44*t)+.006+.014*t;
        c*=mix(.62,1.,smoothstep(0.,.32,vL.y)); // roots sit in shade
        c*=1.-.2*smoothstep(.6,.6+aa*3.,sin(u*7.5+t*30.+vL.y*1.5))*(1.-smoothstep(.75,.9,au)); // strands
        float hy=vR.y-1.786-.03*(t-.5), hl=smoothstep(.0014,-.0014,abs(hy)-(.004+.008*fract(t*7.))*(1.-u*u*1.5)); hl=max(hl,.55*smoothstep(.0014,-.0014,abs(vR.y-1.655-.06*(t-.5))-.008*(1.-u*u*1.5)));
        c=mix(c,c*1.6+.03,hl*.7*step(.12,vL.y)); c*=1.-.58*smoothstep(.84-aa,.86+aa,au); diffuseColor.rgb=c; }
      else diffuseColor.rgb*=1.-.45*vL.z;`);
  };
  m.customProgramCacheKey = () => 'hair'; return m;
}
function headMaterial(u) {
  const m = toon();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uSkin,uHair,uIris; uniform float uPump,uFem,uStubble,uBlink; uniform vec4 uEye,uLid,uMouth; varying vec3 vR;
      float h2(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}`)
      .replace('#include <color_fragment>', `vec3 c=uSkin*vec3(1.,.93,.88); float ax=abs(vR.x),sg=vR.x<0.?-1.:1.,fr=step(.02,vR.z);
        c*=mix(vec3(1.),vec3(1.05,.72,.7),(1.-smoothstep(.006,.022,length(vec2((ax-.052)*.8,vR.y-1.65))))*(.2+uFem*.35)*fr+step(.084,ax)*.35+uPump*.3);
        float bt=1.644+smoothstep(.026,.056,ax)*.012+(1.-smoothstep(.0,.05,vR.z))*.035; float bz=(1.-smoothstep(-.006,.006,vR.y-bt))*smoothstep(-.005,.02,vR.z);
        c=mix(c,uHair,bz*uStubble*.38);
        c=mix(c,c*vec3(.74,.55,.55),fr*(1.-smoothstep(.8,1.,length(vec2(vR.x-.0012,vR.y-1.6495)/vec2(.0062,.0022)))));
        { // mouth
          float mw=uMouth.x, mx=ax/mw, ym=1.6235+uMouth.y*mx*mx, px=fwidth(vR.y)+.0001, dy=vR.y-ym, on=fr*step(mx,1.);
          float lipb=(1.-smoothstep(.85,1.,length(vec2(mx/.86,(dy+.0008)/(.0062+.002*uMouth.w)))))*uMouth.w; c=mix(c,c*vec3(.95,.45,.47),lipb*fr*.75);
          float op=uMouth.z*(1.-mx*mx); float in1=on*smoothstep(-px,px,min(-dy,dy+op))*step(.0001,uMouth.z);
          vec3 mc=mix(vec3(.26,.035,.05),vec3(.8,.25,.27),1.-smoothstep(.85,1.05,length(vec2(mx/.62,(dy+uMouth.z*1.02)/(uMouth.z*.5+.0001))))); mc=mix(mc,vec3(.95),step(-uMouth.z*.27,dy)); c=mix(c,mc,in1);
          float th=.00085*(1.-.55*mx*mx); float ln=on*(1.-smoothstep(th,th+px,abs(dy))); ln=max(ln,on*step(.0001,uMouth.z)*(1.-smoothstep(th*.8,th*.8+px,abs(dy+op)))); c=mix(c,vec3(.13,.025,.03),ln);
          c=mix(c,c*vec3(.72,.55,.55),fr*(1.-smoothstep(.0005,.0005+px,abs(vR.y-1.6235+.0105+uMouth.z)))*step(ax,.0048)*.8);
        }
        { // eyes
          vec2 e=vec2(ax-uEye.x,vR.y-1.688); float ct=cos(uEye.w),st=sin(uEye.w); e=vec2(e.x*ct+e.y*st,e.y*ct-e.x*st); vec2 a=e; e/=uEye.yz; float x=e.x, aa=fwidth(e.y)+.004;
          float yu=uLid.x*max(0.,1.-pow(abs(x),x>0.?3.4:2.3)), yl=-uLid.y*max(0.,1.-pow(abs(x),2.5)); yu=mix(yu,yl*.75,uBlink);
          float in1=smoothstep(-aa,aa,min(yu-e.y,e.y-yl))*step(abs(x),1.)*fr;
          vec2 ir=vec2(.0133,.0188)*uLid.w, i=(a-vec2(-.0012,-.0004))/ir; float rr=length(i), ia=fwidth(rr)+.01;
          vec3 ic=mix(uIris*1.55+.05,uIris*.3,smoothstep(-.75,.55,i.y)); ic=mix(ic,uIris*2.1+.12,(1.-smoothstep(.5,.62,length((i-vec2(0.,-.62))/vec2(1.,.62))))*.55); ic=mix(ic,uIris*.16,smoothstep(.84-ia,.84+ia,rr)); ic=mix(ic,uIris*.08,1.-smoothstep(.95,1.05,length((i-vec2(0.,.06))/vec2(.4,.42))));
          vec3 ec=mix(vec3(.93,.94,.97),ic,1.-smoothstep(1.-ia,1.+ia,rr)); ec*=mix(vec3(1.),vec3(.58,.56,.7),smoothstep(.3,.26,yu-e.y));
          vec2 hi=vec2(i.x*sg,i.y); ec=mix(ec,vec3(1.15),1.-smoothstep(.9,1.05,length((hi-vec2(-.34,.4))/vec2(.3,.27)))); ec=mix(ec,vec3(1.1),1.-smoothstep(.85,1.1,length((hi-vec2(.38,-.42))/vec2(.15,.13))));
          c=mix(c,ec,in1);
          float xe=1.1+.22*uFem, y2=yu+max(0.,x-.82)*(.55+.35*uFem), th=uLid.z*(.12+.17*smoothstep(-.7,.9,x))*(1.-smoothstep(.86,xe,x))*smoothstep(-1.12,-.75,x);
          vec3 lc=mix(uHair*.18,vec3(.03,.014,.018),.65);
          c=mix(c,c*vec3(.68,.5,.5),fr*(1.-smoothstep(.022,.022+aa,abs(e.y-yu-uLid.z*.3-.17)))*smoothstep(-.75,-.4,x)*(1.-smoothstep(.55,.85,x))*(1.-uBlink));
          c=mix(c,lc,fr*step(abs(x),xe)*smoothstep(-aa,aa,min(e.y-y2+.05,y2+th-e.y))*step(.002,th));
          c=mix(c,lc,fr*(1.-smoothstep(.035,.035+aa,abs(e.y-yl)))*smoothstep(-.25,.35,x)*step(x,.97)*.8);
        }
        diffuseColor.rgb=c;`);
  };
  m.customProgramCacheKey = () => 'head'; return m;
}
function shoeMaterial(u) {
  const m = toon();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uShoes,uTrim,uShorts; varying vec3 vR;')
      .replace('#include <color_fragment>', `vec3 c=uShoes; float ax=abs(abs(vR.x)-.12),z=vR.z,y=vR.y;
        float s1=abs(z-.012+(y-.05)*.9)-.007, s2=abs(z-.034+(y-.05)*.9)-.007, w=fwidth(z)+.0005; c=mix(c,uShorts,(1.-smoothstep(0.,w,min(s1,s2)))*step(.024,ax)*step(y,.085));
        c=mix(c,uShorts,smoothstep(.104,.107,y)); float top=y-(.121-(z-.022)); c=mix(c,vec3(.97),step(ax,.0245)*step(.026,z)*step(z,.098)*step(-.022,top)*step(.45,fract((z-.029)/.0155)));
        float so=1.-smoothstep(.0265,.0275,y-smoothstep(.09,.16,z)*.006); c=mix(c,vec3(.96),so); c=mix(c,uShoes*.8,so*step(y,.007)); diffuseColor.rgb=c;`);
  };
  m.customProgramCacheKey = () => 'shoe'; return m;
}

// ---------- face styles: smooth warps of the base head, so every style combines with every other ----------
export const FACES = {
  face: { oval: {}, round: { bone: .08, jaw: .1, hollow: -.005, chinY: .006, len: -.06 }, square: { jaw: .19, chinW: .4, chinY: .002 }, heart: { temple: .045, bone: .04, jaw: -.09, chinW: -.1, chinY: -.003 }, long: { len: .13, bone: -.04, jaw: -.03 }, diamond: { bone: .11, jaw: -.07, temple: -.03, hollow: .004, chinY: -.003 }, broad: { jaw: .22, bone: .09, temple: .015, hollow: -.003, chinW: .2 }, chiseled: { jaw: .1, bone: .065, hollow: .005, chinZ: .008, chinY: -.006, chinW: .2 } },
  eyes: { round: {}, almond: { w: 1.12, top: .8, bot: .8, tilt: .1 }, narrow: { w: 1.14, top: .55, bot: .62, tilt: .07, lash: 1.15 }, big: { k: 1.17, top: 1.06 }, sleepy: { top: .42, bot: .92, lash: 1.25 }, upturned: { w: 1.06, top: .86, bot: .8, tilt: .27, lash: 1.1 }, soft: { top: .9, tilt: -.2 }, deep: { w: 1.05, top: .68, bot: .78, lash: 1.75 } },
  brow: { natural: {}, straight: { y: [.003, 0, -.001, .001], w: 1.05 }, arched: { y: [.001, .003, .006, .001], w: .85 }, thick: { w: 1.7 }, thin: { y: [0, .001, .002, 0], w: .55 }, angled: { y: [-.006, -.002, .003, .005], w: 1.15 }, gentle: { y: [.005, .003, -.001, -.005] }, short: { x: .8, w: 1.35 } },
  nose: { straight: {}, button: { size: .6, tipY: .002 }, narrow: { wide: -.3, tipZ: .004 }, wide: { wide: 1.1, bridgeW: .6 }, roman: { bridge: .008, tipY: -.003, tipZ: .003 }, long: { tipY: -.006, tipZ: .011, bridge: .002 }, round: { wide: .9, ball: .8, tipZ: .003 }, upturned: { tipY: .007, tipZ: .006, bridge: -.002 } },
  // width, corner lift, how far open, lip colour
  mouth: { natural: { w: .0165, curl: .0022, tint: 0 }, full: { w: .0165, curl: .0016, tint: 1 }, thin: { w: .0185, curl: .0004 }, wide: { w: .0245, curl: .004 }, small: { w: .0095, curl: .0012, tint: .35 }, smile: { w: .0205, curl: .0035, open: .0125 }, serious: { w: .0165, curl: -.0028 }, pout: { w: .0105, curl: -.0022, tint: 1 } },
};
export const FACE_SLIDERS = ['eyeSize', 'eyeGap', 'noseSize', 'mouthSize'];
const FACE_KEYS = [...Object.keys(FACES), ...FACE_SLIDERS];
const bell = (v, c, r) => { const q = (v - c) / r; return Math.exp(-q * q); };
const part = (L, k) => FACES[k][L[k]] || {}, sl = (L, k) => Math.max(-1, Math.min(1, +L[k] || 0));
// Moves a rest-space point; `shapeOnly` is what hair follows
function faceWarp(L) {
  const s = part(L, 'face'), n = part(L, 'nose'), ns = (n.size || 1) * (1 + sl(L, 'noseSize') * .28), fat = fatOf(L);
  return (x, y, z, o, shapeOnly) => {
    const g = x < 0 ? -1 : 1, a = x * g; let dx = 0, dy = 0, dz = 0;
    dx += a * ((s.jaw || 0) * (shapeOnly ? .25 : 1) * bell(y, 1.622, .03) + (s.bone || 0) * bell(y, 1.674, .024) + (s.temple || 0) * bell(y, 1.755, .045)); dy += (s.len || 0) * (Math.max(1.585, Math.min(1.83, y)) - 1.7);
    if (!shapeOnly && fat) { const c = ss(-.09, .02, z); dx += a * fat * (fat < 0 ? .1 : .15) * bell(y, 1.638, .034) * (.45 + .55 * c); if (fat > 0) dy -= fat * bell(y, 1.594, .02) * bell(a, 0, .05) * .009; }
    if (!shapeOnly && z > 0) {
      const fr = ss(0, .05, z), c = bell(y, 1.597, .02) * bell(a, 0, .036) * fr; dy += (s.chinY || 0) * c; dz += (s.chinZ || 0) * c; dx += a * (s.chinW || 0) * bell(y, 1.597, .02) * fr;
      if (s.hollow) { const h = bell(y, 1.646, .017) * bell(a, .05, .018) * fr * s.hollow; dx -= h * .8; dz -= h; }
      const nf = ss(.066, .1, z); if (nf) {
        const N = bell(a, 0, .026) * bell(y, 1.664, .024) * nf, t = bell(y, 1.656, .011) * nf, tc = t * bell(a, 0, .02), b = bell(y, 1.676, .012) * nf;
        dx += N * (ns - 1) * a + a * ((n.wide || 0) * t * bell(a, 0, .03) + (n.bridgeW || 0) * b * bell(a, 0, .02)); dy += N * (ns - 1) * (y - 1.664) + tc * (n.tipY || 0); dz += N * (ns - 1) * (z - .088) + tc * (n.tipZ || 0) + b * bell(a, 0, .014) * (n.bridge || 0);
        if (n.ball) { const q = n.ball * tc; dy += q * (y - 1.656); dz += q * .006; }
      }
    }
    o[0] = x + dx * g; o[1] = y + dy; o[2] = z + dz; return o;
  };
}
const fatOf = L => L.kg ? Math.round(massOf(L.kg, L.cm) * 5) / 5 : 0;
const faceKey = L => (fatOf(L) || '') + FACE_KEYS.map(k => k in FACES ? (Object.keys(FACES[k])[0] === (L[k] || Object.keys(FACES[k])[0]) ? '' : L[k]) : sl(L, k) || '').join();
function warped(geo, W, shapeOnly) {
  const R = geo.attributes.rest.array, N = geo.attributes.normal.array, P = new Float32Array(R.length), M = new Float32Array(R.length), o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], e = .0012;
  for (let i = 0; i < R.length; i += 3) {
    const x = R[i], y = R[i + 1], z = R[i + 2]; W(x, y, z, o, shapeOnly); P[i] = o[0] * HEAD_S; P[i + 1] = (o[1] - 1.6) * HEAD_S; P[i + 2] = o[2] * HEAD_S;
    W(x + e, y, z, a, shapeOnly); W(x, y + e, z, b, shapeOnly); W(x, y, z + e, c, shapeOnly); for (let k = 0; k < 3; k++) { a[k] -= o[k]; b[k] -= o[k]; c[k] -= o[k]; }
    // normals turn with the inverse transpose of the warp
    const u = N[i], v = N[i + 1], w = N[i + 2]; let X = u * (b[1] * c[2] - b[2] * c[1]) + v * (c[1] * a[2] - c[2] * a[1]) + w * (a[1] * b[2] - a[2] * b[1]), Y = u * (b[2] * c[0] - b[0] * c[2]) + v * (c[2] * a[0] - c[0] * a[2]) + w * (a[2] * b[0] - a[0] * b[2]), Z = u * (b[0] * c[1] - b[1] * c[0]) + v * (c[0] * a[1] - c[1] * a[0]) + w * (a[0] * b[1] - a[1] * b[0]); const l = Math.hypot(X, Y, Z) || 1; M[i] = X / l; M[i + 1] = Y / l; M[i + 2] = Z / l;
  }
  const g = toBuf(P, M, geo.index); g.setAttribute('rest', geo.attributes.rest); if (geo.attributes.lk) g.setAttribute('lk', geo.attributes.lk); g.own = true; return g;
}

// ---------- assembled character ----------
const GEO = { body: {}, head: {}, hair: {}, beard: {} };
const bodyGeo = (sex, hi) => GEO.body[sex + hi] ||= buildBody(hi ? .0105 : .021, sex === 'f');
const headGeo = (sex, hi) => GEO.head[sex + hi] ||= meshHead(HF[sex], hi ? .0046 : .0078, [-.125, 1.555, -.135], [.125, 1.845, .15], true);
const hairGeo = (k, hi) => GEO.hair[k + hi] ||= makeHair(k, hi);
const beardGeo = k => GEO.beard[k] ||= meshHead(beardF(k === 'full'), .0052, [-.11, 1.55, -.04], [.11, 1.71, .15]);
// What the townsfolk need is made up front; the player's detailed body is made for the chosen sex.
export function prepare(step, sex = 'm') {
  const jobs = [() => bodyGeo(sex, true), () => bodyGeo('m', false), () => bodyGeo('f', false), () => { headGeo('m', false); headGeo('f', false); headGeo(sex, true); },
    () => { for (const hi of [true, false]) { const g = meshOf(shoeF, hi ? .0062 : .0105, [.055, -.02, -.09], [.185, .16, .18]); GEO['x' + hi] = { fist: handGeo(true, hi ? .0046 : .0072), open: handGeo(false, hi ? .0046 : .0072), shoe: [g, mirror(g)] }; } },
    () => Object.keys(HAIR).forEach(k => hairGeo(k, false))];
  return jobs.reduce((p, j, i) => p.then(() => new Promise(r => setTimeout(() => { j(); step((i + 1) / jobs.length); r(); }, 16))), Promise.resolve());
}
const col = c => new THREE.Color(c);
const merge = list => { const p = [], n = [], c = []; for (const [g0, cl] of list) { const g = g0.index ? g0.toNonIndexed() : g0, k = col(cl); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) c.push(k.r, k.g, k.b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
// ---------- clothes as their own layer: the body mesh drawn again, pushed outwards into loose cloth and cut to the garment's outline ----------
export const TATTOOS = ['none', 'bands', 'waves', 'flames', 'sleeves'];
export const PATTERNS = ['plain', 'band', 'hoops', 'raglan', 'split', 'star', 'bolt', 'camo'];
const CLOTH = `
  float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t);} // smoothstep that may run backwards
  uniform float uShirtType,uFem,uPat; varying vec3 vC;
  float armT(vec3 p){return dot(vec2(abs(p.x)-.185,p.y-1.425),vec2(${D.x.toFixed(4)},${D.y.toFixed(4)}));}
  float topMask(vec3 p){
    float ax=abs(p.x),low=p.y-.962; bool arm=ax>.3&&p.y>.9;
    if(uShirtType<.5){ float f=min(length(p.xy-vec2(0.,1.575+.015*(1.-ss(-.03,.03,p.z))))-.105,low); if(arm||(ax>.155&&p.y>1.2)) f=min(f,.172-armT(p)); return f; }
    if(arm) return -1.;
    if(uShirtType<1.5) return min(min(length((p.xy-vec2(0.,1.535))*vec2(1.25,1.))-.13,low),length((vec2(ax,p.y)-vec2(.245,1.41))*vec2(1.,mix(1.15,.8,ss(.17,.235,ax))))-.116);
    return min(min(length((p.xy-vec2(0.,1.5))*vec2(2.1,1.))-mix(.12,.2,ss(-.03,.03,p.z)),low),length((vec2(ax,p.y)-vec2(.245,1.36))*vec2(1.3,.62))-.142);
  }
  float botHem(){return uFem>.5?.71:.592;}
  float botMask(vec3 p){ if(abs(p.x)>.3&&p.y>.9) return -1.; return min(p.y-botHem(),1.03-p.y); }
  // folds run up from the hem; the same waves lift the cloth and place its shading
  float topFold(vec3 p){float a=atan(p.x,p.z); return sin(a*7.+sin(p.y*17.)*.9+.6)*.6+sin(a*11.-p.y*9.)*.4;}
  float botFold(vec3 p){vec2 q=vec2(abs(p.x)-.1,p.z); return sin(atan(q.x,q.y)*6.+p.y*10.);}
  float topOff(vec3 p){
    float loose=uShirtType<.5?1.:uShirtType<1.5?.7:.5, fl=ss(1.2,.97,p.y), o=.0045+loose*fl*(.013+.007*topFold(p)*fl);
    float sl=ss(.2,.25,abs(p.x))*step(1.1,p.y), t=armT(p), s=ss(.05,.17,t); return mix(o,.0045+.013*s+.003*s*sin(atan(p.z,dot(vec2(abs(p.x)-.185,p.y-1.425),vec2(.5708,.8211)))*5.),sl);
  }
  float botOff(vec3 p){float h=botHem(), s=ss(h+.2,h,p.y); return .0035+s*((uFem>.5?.017:.007)+.005*botFold(p))+.0035*step(1.002,p.y);}
`;
// The garment uses the body's own points, only the triangles it can cover, and normals evened out so that cloth hangs smoothly
function clothGeo(g, top) {
  const key = top ? 'top' : 'bottom'; if (g[key]) return g[key]; const P = g.attributes.position, ix = g.index.array, n = P.count;
  if (!g.smooth) {
    let a = Float32Array.from(g.attributes.normal.array), s = n > 9000 ? 14 : 5;
    while (s--) { const b = a.slice(); for (let i = 0; i < ix.length; i += 3) for (let e = 0; e < 3; e++) { const p = ix[i + e] * 3, q = ix[i + (e + 1) % 3] * 3; for (let k = 0; k < 3; k++) { b[p + k] += a[q + k]; b[q + k] += a[p + k]; } } for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(b[i], b[i + 1], b[i + 2]) || 1; b[i] /= l; b[i + 1] /= l; b[i + 2] /= l; } a = b; }
    g.smooth = new THREE.BufferAttribute(a, 3);
  }
  const ok = i => { const x = Math.abs(P.getX(i)), y = P.getY(i), arm = (x - .185) * D.x + (y - 1.425) * D.y; return top ? y > .93 && !(x > .2 && arm > .2) : y > .56 && y < 1.06 && !(x > .3 && y > .9); };
  const out = []; for (let i = 0; i < ix.length; i += 3) if (ok(ix[i]) && ok(ix[i + 1]) && ok(ix[i + 2])) out.push(ix[i], ix[i + 1], ix[i + 2]);
  const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setAttribute('cn', g.smooth); c.morphAttributes = g.morphAttributes; c.morphTargetsRelative = g.morphTargetsRelative; c.setIndex(out); return g[key] = c;
}
const clothVertex = (s, top, ink) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cn,cp; uniform vec2 uPit;' + CLOTH).replace('#include <begin_vertex>', `#include <begin_vertex>
  vC=mix(position,cp,position.x>0.?uPit.x:uPit.y); transformed+=normalize(cn)*(${top ? 'topOff' : 'botOff'}(position)${ink ? '+min(.012,max(.3,-(modelViewMatrix*vec4(position,1.)).z)/projectionMatrix[1][1]*.0034)' : ''});`); };
function clothMaterial(u, top) {
  const m = toon({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); clothVertex(s, top);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CLOTH + `uniform vec3 uShirt,uShorts,uTrim,uAcc;
      float ln(float d,float w){float a=fwidth(d)+.0002; return 1.-ss(w,w+a,abs(d));}
      float star(vec2 p){float a=atan(p.x,p.y),k=6.28318/5.; a=abs(mod(a+k*.5,k)-k*.5); vec2 q=length(p)*vec2(sin(a),cos(a)); return dot(q-vec2(0.,1.),normalize(vec2(.62,.363*1.35)))-.0;}`)
      .replace('#include <color_fragment>', top ? `vec3 p=vC; float f=topMask(p); if(f<0.) discard; float ax=abs(p.x),t=armT(p); bool slv=ax>.2&&p.y>1.18&&t>.03; vec3 c=uShirt;
        float w=fwidth(p.y)+.0004;
        if(uPat>6.5){ float n=sin(p.x*31.+sin(p.y*24.)*1.7)+sin(p.y*36.+sin(p.x*27.+p.z*19.)*1.9)+sin((p.z-p.x)*29.); c=mix(c,uAcc,ss(.5,.6,n)); c=mix(c,uShirt*.5,ss(.75,.85,-n)); }
        else if(uPat>5.5){ vec2 q=p.xy-vec2(0.,1.265); float k=q.y>0.?q.x-q.y*.5+.016:q.x-q.y*.5-.02, b=q.y>0.?.03:.03*max(0.,1.+q.y/.12); float d=max(abs(k)-b,abs(q.y)-.115); if(p.z>0.){ c=mix(c,uTrim,ss(w,-w,d-.007)); c=mix(c,uAcc,ss(w,-w,d)); } }
        else if(uPat>4.5){ vec2 q=(p.xy-vec2(0.,1.292))/.062; float r=length(q),a=atan(q.x,q.y),k=6.28318/5.; a=abs(mod(a+k*.5,k)-k*.5); float e=.42/(cos(a)*.42+sin(a)*1.0)*1.; float d=r-e; float dw=fwidth(r)+.01; if(p.z>0.){ c=mix(c,uTrim,ss(dw,-dw,d-.13)); c=mix(c,uAcc,ss(dw,-dw,d)); } }
        else if(uPat>3.5){ c=mix(c,uAcc,ss(-w,w,p.x+(p.y-1.2)*.35)); }
        else if(uPat>2.5){ float d=ax-(.075+(1.47-p.y)*.42); if(p.y>1.19){ c=mix(c,uAcc,ss(-w,w,d)); c=mix(c,uTrim,ln(d,.0022)); } }
        else if(uPat>1.5){ float y=slv?t*1.02+.012:p.y; c=mix(c,uAcc,ss(.5-w*22.,.5+w*22.,abs(fract(y*21.)*2.-1.))); }
        else if(uPat>.5){ if(!slv){ c=mix(c,uAcc,ss(w,-w,abs(p.y-1.275)-.03)); c=mix(c,uTrim,ss(w,-w,abs(abs(p.y-1.275)-.036)-.0055)); } else c=mix(c,uAcc,ss(w,-w,abs(t-.105)-.016)); }
        float hem=p.y-.962, cuff=.172-t; bool sleeved=uShirtType<.5&&(slv||ax>.3);
        // collar, cuffs and hem are separate bands with a stitched edge
        float rim=sleeved?cuff:f; float bw=sleeved?.017:(hem<f+.001?.016:.0125); vec3 bandc=uPat<.5?mix(uShirt,uTrim,.55):uAcc; if(uPat>1.5&&uPat<2.5) bandc=uTrim;
        c=mix(c,bandc,ss(w,-w,rim-bw)); c*=1.-.45*ln(rim-bw,.0007);
        // cloth folds, drawn as hard-edged shapes
        float lo=ss(1.17,1.0,p.y); float fd=topFold(p); float sh=sleeved?0.:ss(.62,.66,fd*lo); 
        vec2 q=vec2(ax-.15,p.y-1.27); float dg=sin((q.y-q.x*.9)*105.+sin(p.z*30.)); sh=max(sh,ss(.72,.78,dg*ss(.075,.02,length(vec2(q.x,q.y*.8))))*step(0.,p.z+.02));
        if(sleeved) sh=max(sh,ss(.55,.62,sin(atan(p.z,dot(vec2(ax-.185,p.y-1.425),vec2(.5708,.8211)))*5.+2.4)*ss(.07,.15,t)));
        c*=1.-.2*sh; if(!sleeved&&p.y<1.3) c*=1.-.35*ln(p.z+.004,.0007)*step(.05,ax);
        if(!gl_FrontFacing) c*=.5; else c=mix(c,vec3(.035,.01,.014),ss(.0017+w,.0017,f));
        diffuseColor.rgb=c;` : `vec3 p=vC; float f=botMask(p); if(f<0.) discard; float ax=abs(p.x),h=botHem(),w=fwidth(p.y)+.0004; vec3 c=uShorts;
        float sd=p.z-.004; if(ax>.09){ float cut=.026+.02*ss(h+.13,h,p.y); c=mix(c,uAcc,ss(w,-w,abs(sd)-cut)); c=mix(c,uTrim,ss(w,-w,abs(abs(sd)-cut)-.003)); }
        c=mix(c,uTrim,ss(w,-w,abs(p.y-h-.016)-.0035)); c*=1.-.4*ln(p.y-h-.027,.0007);
        c*=1.-.24*ss(.6,.66,botFold(p)*ss(h+.2,h+.04,p.y));
        c*=1.-.22*ss(.55,.62,sin((p.y*1.1+ax*1.7)*85.)*ss(.055,.01,length(vec2(ax-.03,p.y-.895))))*step(0.,p.z);
        float pk=abs((ax-.105)*.88-(1.-p.y)*.42); if(p.z>0.&&p.y<.992&&p.y>.915) c*=1.-.6*ss(.0016+w*.5,.0016,pk);
        if(p.y>1.002){ c=mix(uShorts*1.25+.012,uTrim,.12); c*=1.-.22*step(.5,fract(atan(p.x,p.z)*22.)); } c*=1.-.5*ln(p.y-1.002,.0009);
        if(p.z>0.){ float s1=p.x+.009+(1.01-p.y)*.13,s2=p.x-.009-(1.01-p.y)*.2; float s=min(p.y<.93?1.:abs(s1),p.y<.945?1.:abs(s2)); c=mix(c,vec3(.03,.012,.016),ss(.0048+w,.0048,s)*step(p.y,1.02)); c=mix(c,vec3(.93,.92,.88),ss(.0031+w,.0031,s)*step(p.y,1.018)); }
        if(!gl_FrontFacing) c*=.45; else c=mix(c,vec3(.02,.006,.01),ss(.0017+w,.0017,p.y-h));
        diffuseColor.rgb=c;`);
  };
  m.customProgramCacheKey = () => 'cloth' + top; return m;
}
function clothInk(u, top) {
  const m = new THREE.MeshBasicMaterial({ color: '#35191f', side: THREE.BackSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); clothVertex(s, top, true); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 behind=projectionMatrix*(mvPosition-vec4(0.,0.,.03,0.)); gl_Position.z=behind.z/behind.w*gl_Position.w;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CLOTH).replace('#include <color_fragment>', `if(${top ? 'topMask' : 'botMask'}(vC)<0.) discard;`); };
  m.customProgramCacheKey = () => 'clothink' + top; return m;
}

// ---------- accessories: small solid pieces that ride on a bone ----------
export const GEAR = {
  headwear: ['none', 'cap', 'headset', 'glasses', 'ribbon', 'ears'], neckwear: ['none', 'towel', 'scarf', 'chain'], waist: ['none', 'jacket', 'pouch'], wrists: ['none', 'bands', 'watch'], legwear: ['none', 'pads', 'warmers'],
};
const PIECE = (() => {
  const put = (g, x = 0, y = 0, z = 0, s) => { if (s) g.scale(...s); return g.translate(x, y, z); };
  const ball = (r, x, y, z, s) => put(new THREE.SphereGeometry(r, 20, 14), x, y, z, s), ring = (R, r, n = 32, arc) => new THREE.TorusGeometry(R, r, 10, n, arc);
  const tube = (pts, r, flat = 1, seg = 40) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, r, 10), p = g.attributes.position; if (flat !== 1) { // flatten towards the body
      for (let i = 0; i < p.count; i++) { const q = c.getPointAt(Math.floor(i / 11) / seg), t = c.getTangentAt(Math.floor(i / 11) / seg), n = new THREE.Vector3(q.x, 0, q.z + .02).addScaledVector(t, -t.dot(new THREE.Vector3(q.x, 0, q.z + .02))).normalize(), v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(q), d = v.dot(n); v.addScaledVector(n, d * (flat - 1)).add(q); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); } const caps = [0, 1].map(k => { const q = c.getPointAt(k); return new THREE.SphereGeometry(r * .98, 10, 8).scale(1, .5, flat).translate(q.x, q.y, q.z); }); return [g, ...caps]; };
  const arm = (g, t) => g.applyMatrix4(new THREE.Matrix4().makeBasis(U.clone().negate(), D, new THREE.Vector3(0, 0, 1)).setPosition(S.clone().addScaledVector(D, t)));
  const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
  const band = (r, h, w = .005) => lathe([[r, -h], [r + w, -h * .8], [r + w * 1.25, 0], [r + w, h * .8], [r, h]]);
  const both = f => [f(1), f(-1)].flat();
  return {
    cap: (a, b) => ['head', [[put(new THREE.SphereGeometry(.1, 30, 14, 0, Math.PI * 2, 0, Math.PI * .5), 0, 1.752, -.012, [1.09, 1.0, 1.3]), a], [put(band(.1075, .009, .004), 0, 1.756, -.012, [1, 1, 1.2]), b], [put(new THREE.SphereGeometry(.088, 28, 12).scale(1.02, .1, 1.08).rotateX(.26), 0, 1.75, .125), b], [ball(.0105, 0, 1.853, -.012, [1, .6, 1]), b], ...[0, 1, 2].map(i => [ring(.1, .0011, 40, Math.PI).rotateY(i * Math.PI / 3).scale(1.095, 1.005, 1.305).translate(0, 1.752, -.012), '#2a1418']), [ball(.026, 0, 1.79, .106, [1, .9, .3]), '#fffaf0']]],
    headset: (a, b) => ['head', [[ring(.119, .0075, 40, Math.PI).scale(1, .99, 1.5).translate(0, 1.728, -.012), a], [ring(.113, .006, 40, Math.PI * .6).rotateZ(Math.PI * .2).scale(1, 1, 2.4).translate(0, 1.728, -.012), '#22262e'], ...both(s => [[put(new THREE.CylinderGeometry(.036, .039, .024, 28).rotateZ(Math.PI / 2), s * .119, 1.694, -.01), '#22262e'], [put(new THREE.CylinderGeometry(.029, .035, .013, 28).rotateZ(s * -Math.PI / 2), s * .136, 1.694, -.01), a], [ball(.013, s * .1425, 1.694, -.01, [.35, 1, 1]), b]])]],
    glasses: (a, b) => ['head', [...both(s => [[put(ring(.0275, .0026, 30), s * .0375, 1.687, .1075, [1.08, 1, 1]).rotateY(0), a], ...tube([[s * .066, 1.69, .106], [s * .088, 1.692, .07], [s * .097, 1.694, .0], [s * .098, 1.682, -.03]], .0021).map(g => [g, a])]), ...tube([[-.0095, 1.69, .1085], [0, 1.694, .111], [.0095, 1.69, .1085]], .0022).map(g => [g, a])]],
    ribbon: (a, b) => ['head', [...both(s => [[new THREE.SphereGeometry(.036, 18, 12).scale(1.05, .72, .42).rotateZ(s * .42).translate(.062 + s * .038, 1.845 + (s > 0 ? -.012 : .012), .012), a], [new THREE.ConeGeometry(.016, .06, 14).scale(1, 1, .4).rotateZ(s * .5).translate(.062 + s * .02, 1.808, .022), a], [new THREE.SphereGeometry(.018, 12, 8).scale(1.1, .3, .3).rotateZ(s * .42).translate(.062 + s * .036, 1.845 + (s > 0 ? -.012 : .012), .029), b]]), [ball(.0145, .062, 1.843, .017, [1, 1, .8]), b]]],
    ears: (a, b, h) => ['head', both(s => [[new THREE.ConeGeometry(.036, .078, 20).scale(1, 1, .5).rotateZ(-s * .36).translate(s * .064, 1.848, -.012), h], [new THREE.ConeGeometry(.0225, .052, 16).scale(1, 1, .4).rotateZ(-s * .36).translate(s * .0635, 1.843, .001), '#ff9fae']])],
    towel: (a, b) => ['chest', [...tube([[.078, 1.2, .142], [.088, 1.32, .142], [.092, 1.425, .085], [.082, 1.49, .008], [.05, 1.527, -.07], [0, 1.535, -.096], [-.05, 1.527, -.07], [-.082, 1.49, .008], [-.092, 1.425, .085], [-.084, 1.33, .142], [-.074, 1.24, .142]], .03, .42, 60).map(g => [g, '#fbf6ea']), ...both(s => [[new THREE.SphereGeometry(.0312, 16, 8).scale(1, .2, .5).translate(s * (s > 0 ? .08 : .0755), s > 0 ? 1.225 : 1.262, .1425), a], [new THREE.SphereGeometry(.0312, 16, 8).scale(1, .12, .5).translate(s * (s > 0 ? .081 : .077), s > 0 ? 1.24 : 1.277, .1425), a]])]],
    scarf: (a, b) => ['chest', [[ring(.071, .031, 34).rotateX(Math.PI / 2 + .2).scale(1, .95, 1.04).translate(0, 1.527, -.006), a], [ring(.084, .027, 34).rotateX(Math.PI / 2 + .3).scale(1, .9, 1.06).translate(0, 1.492, .006), b], [ball(.033, .046, 1.462, .1, [1, .9, .8]), a], ...tube([[.05, 1.46, .104], [.066, 1.36, .134], [.07, 1.25, .147]], .03, .4, 20).map(g => [g, a]), ...[1.315, 1.285].map(y => [new THREE.SphereGeometry(.031, 16, 8).scale(1.02, .17, .5).translate(.0685, y, .1405), b])]],
    chain: (a, b) => ['chest', [...tube([[0, 1.36, .118], [.042, 1.42, .088], [.062, 1.478, .02], [.035, 1.51, -.05], [0, 1.515, -.062], [-.035, 1.51, -.05], [-.062, 1.478, .02], [-.042, 1.42, .088], [0, 1.36, .118]], .0034, 1, 60).map(g => [g, '#e9b430']), [new THREE.CylinderGeometry(.017, .017, .006, 24).rotateX(Math.PI / 2 - .2).translate(0, 1.342, .123), '#ffcf4a'], [new THREE.CylinderGeometry(.01, .01, .008, 20).rotateX(Math.PI / 2 - .2).translate(0, 1.342, .1235), '#d9901c']]],
    jacket: (a, b, h, f) => { const k = f ? .94 : 1, g = new THREE.CylinderGeometry(.178 * k, .222 * k, .34, 40, 6, true, Math.PI * .56, Math.PI * .88), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = (.17 - p.getY(i)) / .34, an = Math.atan2(p.getX(i), p.getZ(i)), w = 1 + v * .075 * Math.sin(an * 11); p.setXYZ(i, p.getX(i) * w, p.getY(i) + v * .018 * Math.cos(an * 4), p.getZ(i) * w * (.86 + .13 * Math.min(1, v * 3)) - .016); } g.computeVertexNormals();
      return ['hips', [[g.translate(0, .835, 0), a, 1], [ring(.17 * k, .022, 44).rotateX(Math.PI / 2).scale(1.02, 1.2, .84).translate(0, .998, -.004), a], [ball(.03, .012, .985, .158, [1.1, .85, .75]), a], ...tube([[.02, .985, .165], [.052, .9, .172], [.05, .8, .172]], .025, .5, 18).map(q => [q, a]), ...tube([[-.004, .98, .165], [-.044, .905, .171], [-.056, .83, .168]], .025, .5, 18).map(q => [q, a]), [new THREE.SphereGeometry(.026, 14, 8).scale(1, .5, .55).translate(.05, .8, .172), b], [new THREE.SphereGeometry(.026, 14, 8).scale(1, .5, .55).translate(-.056, .83, .168), b]]]; },
    pouch: (a, b, h, f) => { const k = f ? .95 : 1; return ['hips', [[ring(.171 * k, .0095, 44).rotateX(Math.PI / 2).scale(1.02, 1.5, .84).rotateZ(-.08).translate(0, 1.0, -.004), '#22262e'], [ball(.06, .075, .985, .146, [1.05, .68, .5]), a], [ball(.045, .078, .974, .168, [1.05, .55, .38]), b], ...tube([[.026, 1.004, .171], [.076, 1.01, .178], [.124, 1.004, .156]], .0032, 1, 16).map(q => [q, '#e9e4d8'])]]; },
    bands: (a, b) => ['fore', [[arm(band(.0285, .021, .007), .482), a], [arm(band(.0355, .0035, .0012), .482), b]], 1],
    watch: (a, b) => ['fore', [[arm(band(.0275, .0085, .003), .5), '#22262e'], [arm(new THREE.CylinderGeometry(.0165, .018, .009, 24).rotateZ(Math.PI / 2).translate(-.0335, 0, 0), .5), b], [arm(new THREE.CylinderGeometry(.0125, .0125, .0098, 24).rotateZ(Math.PI / 2).translate(-.0345, 0, 0), .5), '#bff3ee']], 1],
    pads: (a, b) => ['shin', [[ball(.052, .115, .505, .034, [.92, 1.18, .72]), a], [ball(.036, .115, .507, .056, [.95, 1.1, .6]), b], ...[.462, .548].map(y => [ring(.051, .0055, 28).rotateX(Math.PI / 2).scale(1.02, 1.5, 1.06).translate(.115, y, .008), '#22262e'])], 1],
    warmers: (a, b) => ['shin', [[lathe([[.043, .1], [.052, .098], [.056, .115], [.051, .13], [.057, .145], [.053, .16], [.06, .178], [.056, .195], [.063, .215], [.06, .24], [.064, .262], [.06, .275], [.05, .276]]).translate(.1185, 0, -.018), a], ...[.262, .1].map((y, i) => [ring(i ? .052 : .0625, .0055, 28).rotateX(Math.PI / 2).translate(.1185, y + .002, -.018), b])], 1],
  };
})();
const PIECES = {};
const flip = g => { const m = g.clone(); for (const k of ['position', 'normal', 'color']) { const a = m.attributes[k].array; for (let i = 0; i < a.length; i += 9) { if (k !== 'color') { a[i] *= -1; a[i + 3] *= -1; a[i + 6] *= -1; } for (let j = 0; j < 3; j++) { const q = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = q; } } } return m; };
function piece(kind, a, b, h, f) { const key = [kind, a, b, kind === 'ears' ? h : '', kind === 'jacket' || kind === 'pouch' ? f : ''].join(); if (!PIECES[key]) {
  const old = Object.keys(PIECES); if (old.length > 70) { PIECES[old[0]].geo.forEach(g => g.dispose()); delete PIECES[old[0]]; } // trying on colours must not pile up memory
  const [bone, list, two] = PIECE[kind](a, b, h, f), g = merge(list); PIECES[key] = { bone, geo: two ? [g, flip(g)] : [g] };
  } return PIECES[key]; }

const BUILD = { slim: { soft: -.45, belly: .15 }, athletic: { soft: 0, belly: .3 }, stocky: { soft: .45, belly: .75 }, heavy: { soft: 1, belly: 1.2 } };
export const BUILDS = Object.keys(BUILD), HEIGHTS = { short: .94, medium: 1, tall: 1.055 };
// Body shape from weight and height: weight for height sets how soft and how full the figure is
const massOf = (kg, cm) => { const m = (kg / (cm / 100) ** 2 - 22) / 13; return m < 0 ? Math.max(-.5, m) : Math.min(1.75, m); };
export function bodyOf(kg, cm) { const m = massOf(kg, cm); return { mass: m, soft: Math.max(-.45, Math.min(.7, m * 1.1)), belly: Math.max(.05, Math.min(.8, .3 + m * .55)) }; }
export const guessKg = (build, cm) => Math.round(({ slim: 18.5, stocky: 27, heavy: 33 }[build] || 22) * (cm / 100) ** 2);
export class Human {
  constructor(look = {}, hi = false) {
    const u = this.u = { uIris: { value: col('#5a3a22') }, uEye: { value: new THREE.Vector4() }, uLid: { value: new THREE.Vector4() }, uMouth: { value: new THREE.Vector4() }, uBlink: { value: 0 }, uSkin: { value: col('#dba077') }, uShirt: { value: col('#ff5a4e') }, uShorts: { value: col('#1d2b3a') }, uShoes: { value: col('#e9e4d8') }, uTrim: { value: col('#ffffff') }, uAcc: { value: col('#ffc53d') }, uHair: { value: col('#4a2c1a') } };
    for (const k of ['uShirtType', 'uGloves', 'uBelt', 'uWraps', 'uBuff', 'uPump', 'uFem', 'uTights', 'uTat', 'uStubble', 'uPat', 'uClip', 'uBand']) u[k] = { value: 0 };
    u.uPit = { value: new THREE.Vector2() }; this.hi = hi; this.look = {}; this.sex = 'm'; this.sh = 0; this.root = new THREE.Group();
    this.bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
    BONES.forEach((n, i) => {
      const r = restOf(n); if (PARENT[i] >= 0) { r.sub(restOf(BONES[PARENT[i]])); this.bones[PARENT[i]].add(this.bones[i]); }
      this.bones[i].position.copy(r);
    });
    this.root.add(this.bones[0]); this.root.updateMatrixWorld(true);
    const bm = bodyMaterial(u), sm = shoeMaterial(u), head = this.b('head');
    this.mesh = new THREE.SkinnedMesh(bodyGeo(look.sex || 'm', hi), bm);
    this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh);
    const line = m => { const o = m.ink = new THREE.Mesh(m.geometry, INK); m.add(o); return m; };
    const mi = this.mesh.ink = new THREE.SkinnedMesh(this.mesh.geometry, INK_SKIN); mi.bind(this.mesh.skeleton, new THREE.Matrix4()); mi.frustumCulled = false; mi.morphTargetInfluences = this.mesh.morphTargetInfluences; this.root.add(mi);
    this.cloth = [true, false].map(top => { const part = mat => { const m = new THREE.SkinnedMesh(clothGeo(this.mesh.geometry, top), mat); m.bind(this.mesh.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.morphTargetInfluences = this.mesh.morphTargetInfluences; this.root.add(m); return m; }; const m = part(clothMaterial(u, top)); m.ink = part(clothInk(u, top)); return m; });
    this.gear = {}; this.pieceMat = toon({ vertexColors: true, side: THREE.DoubleSide });
    const ride = (bone, g, mat) => { const m = new THREE.Mesh(g, mat); m.position.copy(restOf(bone)).negate(); m.castShadow = hi; const h = new THREE.Group(); h.add(m); this.b(bone).add(h); m.holder = h; return hi ? line(m) : m; };
    const hm = bodyMaterial(u), X = GEO['x' + hi];
    this.hands = ['L', 'R'].map((s, i) => [ride('hand' + s, X.open[i], hm), ride('hand' + s, X.fist[i], hm)]);
    this.shoes = ['L', 'R'].map((s, i) => ride('foot' + s, X.shoe[i], sm)); this.setFist(false);
    const add = (g, mat) => { const m = new THREE.Mesh(g, mat); head.add(m); return m; }, BG = () => new THREE.BufferGeometry();
    this.hairMat = hairMaterial(u); this.browMat = toon(); this.browMat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nearer=projectionMatrix*(mvPosition+vec4(0.,0.,.05,0.)); gl_Position.z=nearer.z/nearer.w*gl_Position.w;'); }; this.browMat.customProgramCacheKey = () => 'brow'; // brows show through the fringe
    this.head = add(headGeo(look.sex === 'f' ? 'f' : 'm', hi), headMaterial(u)); line(this.head); this.head.castShadow = true;
    this.hair = add(hairGeo(look.hair in HAIR ? look.hair : 'short', hi), this.hairMat); line(this.hair); this.hair.ink.material = hairInk(u); this.hair.castShadow = true;
    this.beard = add(this.hair.geometry, this.hairMat); line(this.beard); this.beard.visible = false;
    this.brows = add(BG(), this.browMat);
    this.band = add(new THREE.CylinderGeometry(.1166, .1166, .024, 40, 1, true), toon({ color: '#ff5a4e', side: THREE.DoubleSide }));
    this.band.scale.set(1, 1, 1.17); this.band.position.set(0, .2, -.013); this.band.rotation.x = -.16; this.band.visible = false;
    this.m = Object.fromEntries(MORPHS.map(k => [k, 0])); this.blinkT = 1 + Math.random() * 3;
    this.setLook({ sex: 'm', eye: '#5a3a22', hair: 'short', hairColor: '#4a2c1a', beard: 'none', skin: '#dba077', ...look });
  }
  b(n) { return this.bones[BI[n]]; }
  get bulk() { return Math.min(1.1, this.u.uBuff.value + Math.max(0, this.m.mass || 0) * .62); } // how far the arms and feet must stand out
  get build() { if (this.look.kg) return bodyOf(this.look.kg, this.look.cm); return BUILD[this.look.build] || BUILD.athletic; }
  setFist(v) { if (v === this.fist) return; this.fist = v; for (const h of this.hands) { h[0].visible = !v; h[1].visible = v; } }
  blink(dt) { this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 4; const k = this.blinkT < .16 ? Math.sin(this.blinkT / .16 * Math.PI) : 0; this.u.uBlink.value = k; }
  // Accessories: one piece per slot, rebuilt only when it changes
  wear() {
    const L = this.look, a = L.accent || '#ffc53d', f = this.sex === 'f';
    for (const slot in GEAR) {
      const k = GEAR[slot].includes(L[slot]) ? L[slot] : 'none', key = k === 'none' ? '' : [k, a, L.shirt, L.hairColor, f].join(), old = this.gear[slot]; if ((old?.key || '') === key) continue;
      old?.list.forEach(h => h.removeFromParent()); delete this.gear[slot]; if (!key) continue;
      const P = piece(k, a, k === 'watch' ? a : L.shirt === a ? '#fffaf0' : L.shirt, L.hairColor, f), list = P.geo.map((g, i) => { const bone = P.geo.length > 1 ? P.bone + 'LR'[i] : P.bone, m = new THREE.Mesh(g, this.pieceMat), h = new THREE.Group(); if (bone === 'head') { m.scale.setScalar(HEAD_S); m.position.y = -1.6 * HEAD_S; } else m.position.copy(restOf(bone)).negate(); m.castShadow = this.hi; m.add(new THREE.Mesh(g, INK)); h.add(m); this.b(bone).add(h); return h; });
      this.gear[slot] = { key, list };
    }
    this.u.uClip.value = L.headwear === 'cap' ? 1 : 0; this.fit();
  }
  // Pieces on the neck, hips and calves make room as the body under them grows
  fit() {
    const m = this.m, f = this.sex === 'f' ? .65 : 1, S = (slot, x, y, z) => this.gear[slot]?.list.forEach(h => h.scale.set(x, y, z)), fa = m.mass || 0, so = Math.max(0, m.soft) * .1;
    S('neckwear', 1 + m.back * .22 * f, 1 + m.back * .06 * f, (this.sex === 'f' ? 1.06 : 1) + m.chest * .24 * f + so + fa * .16); S('waist', 1 + so * 1.6 + m.legs * .07 + fa * .24, 1, 1 + so * 2.4 + m.legs * .1 + Math.max(0, m.belly) * .06 + fa * .32); this.gear.waist?.list.forEach(h => { h.userData.z ??= h.position.z; h.position.z = h.userData.z + Math.max(0, fa) * .024; }); S('legwear', 1 + m.legs * .1 + fa * .2, 1, 1 + m.legs * .22 + fa * .34);
  }
  // Swaps a mesh's geometry, freeing the old one if it was made for this person only
  put(m, g) { if (m.geometry !== g && m.geometry.own) m.geometry.dispose(); m.geometry = g; if (m.ink) m.ink.geometry = g; }
  // Eye and mouth styles are numbers for the head shader; brows are thin strips fitted to the forehead
  face() {
    const L = this.look, f = this.sex === 'f', e = part(L, 'eyes'), m = part(L, 'mouth'), n = FACES.mouth.natural, bw = part(L, 'brow'), W = this.warp, F = HF[this.sex], o = [0, 0, 0], u = this.u, k = (e.k || 1) * (1 + sl(L, 'eyeSize') * .16) * (f ? 1.05 : .97), ms = 1 + sl(L, 'mouthSize') * .3;
    u.uIris.value.set(L.eye); u.uEye.value.set(EYE.x + sl(L, 'eyeGap') * .0042 + (k - 1) * .008, EYE.w * k * (e.w || 1), EYE.h * k, e.tilt || 0); u.uLid.value.set((e.top || 1) * (f ? 1 : .88), (e.bot || 1) * (f ? .95 : .85), (e.lash || 1) * (f ? 1.1 : .85), k);
    const mm = { ...n, ...m }; u.uMouth.value.set(mm.w * ms, mm.curl * ms, (mm.open || 0) * ms, (mm.tint || 0) * (f ? 1 : .4) + (f ? .25 : 0));
    const brow = [-1, 1].map(s => {
      const pts = [[.014, f ? 1.736 : 1.7305], [.028, 1.7405], [.043, 1.742], [.057, 1.7345]].map(([x, y], i) => { x = .014 + (x - .014) * (bw.x || 1) + sl(L, 'eyeGap') * .003; y += (bw.y?.[i] || 0) + Math.max(0, k - 1) * .022; W(x, y, frontZ(F, x, y) + .0006, o); return new THREE.Vector3(s * o[0] * HEAD_S, (o[1] - 1.6) * HEAD_S, o[2] * HEAD_S); });
      const c = new THREE.CatmullRomCurve3(pts), t = new THREE.TubeGeometry(c, 16, (f ? .0024 : .0039) * (bw.w || 1), 6), p = t.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 7) / 16, q = c.getPointAt(k), w = 1.1 * Math.min(1, .55 + k * 3) * (1 - k) ** .55 + .06; p.setXYZ(i, q.x + (p.getX(i) - q.x) * w, q.y + (p.getY(i) - q.y) * w, q.z + (p.getZ(i) - q.z) * w * .5); }
      return [t, '#fff'];
    });
    this.brows.geometry.dispose(); this.brows.geometry = merge(brow);
  }
  setLook(l) {
    const u = this.u, c = (k, v) => v && u[k].value.set(v), old = this.look; this.look = { ...old, ...l }; const L = this.look;
    c('uSkin', l.skin); c('uShirt', l.shirt); c('uShorts', l.shorts); c('uShoes', l.shoes); c('uTrim', l.trim); c('uAcc', l.accent); u.uTat.value = Math.max(0, TATTOOS.indexOf(L.tattoo)); u.uPat.value = Math.max(0, PATTERNS.indexOf(L.pattern));
    for (const [k, n] of [['uShirtType', 'type'], ['uGloves', 'gloves'], ['uBelt', 'belt'], ['uWraps', 'wraps'], ['uTights', 'tights']]) if (l[n] !== undefined) u[k].value = +l[n];
    if (l.hairColor) { this.hairMat.color.set(l.hairColor); this.browMat.color.set(l.hairColor).multiplyScalar(.55); u.uHair.value.set(l.hairColor); }
    if (l.hair) { this.hair.visible = l.hair !== 'bald'; }
    if (L.sex !== old.sex) { this.sex = L.sex === 'f' ? 'f' : 'm'; const f = this.sex === 'f'; this.sh = f ? .017 : 0; u.uFem.value = +f; this.put(this.mesh, bodyGeo(this.sex, this.hi)); this.cloth.forEach((m, i) => this.put(m, clothGeo(this.mesh.geometry, !i))); for (const h of this.hands) for (const m of h) m.holder.scale.setScalar(f ? .89 : 1); this.shoes.forEach(m => m.holder.scale.setScalar(f ? .92 : 1)); }
    const bd = this.sex === 'm' ? L.beard : 'none'; u.uStubble.value = bd && bd !== 'none' ? 1 : 0; this.beard.visible = bd === 'short' || bd === 'full'; const fk = faceKey(L), plain = !fk.replace(/,/g, ''), key = [fk, this.sex, L.eye, L.skin].join('|'), hk = [L.hair, plain ? '' : L.face].join('|'), bk = [bd, fk].join('|');
    if (key !== this.fk) this.warp = faceWarp(L);
    if (fk + this.sex !== this.gk) { this.gk = fk + this.sex; const g = headGeo(this.sex, this.hi); this.put(this.head, plain ? g : warped(g, this.warp)); const k = 1 + (part(L, 'face').temple || 0) + (part(L, 'face').bone || 0) * .1; this.band.scale.x = Math.max(1, k); }
    if (key !== this.fk) { this.fk = key; this.face(); }
    if (hk !== this.hk && HAIR[L.hair]) { this.hk = hk; const g = hairGeo(L.hair, this.hi), n = part(L, 'face'); this.put(this.hair, Object.keys(n).length ? warped(g, this.warp, true) : g); }
    if (this.beard.visible && bk !== this.bk) { this.bk = bk; const g = beardGeo(bd); this.put(this.beard, plain ? g : warped(g, this.warp)); }
    if (l.band !== undefined) { this.band.visible = !!l.band; u.uBand.value = +!!l.band; if (l.band) this.band.material.color.set(l.band); }
    this.cloth[0].visible = this.cloth[0].ink.visible = u.uShirtType.value < 2.5; this.cloth[1].visible = this.cloth[1].ink.visible = !(L.sex === 'f' && +L.tights);
    this.wear(); this.root.scale.setScalar(L.cm ? 1 + (L.cm / 175 - 1) * .8 : HEIGHTS[L.height] || 1);
  }
  // How far each arm hangs (0 rest pose, 1 straight down) drives the armpit shape
  pit(side, down) { const k = Math.max(0, Math.min(1, (Math.asin(Math.max(-1, Math.min(1, down))) - .607) / PIT)); this.mesh.morphTargetInfluences[MORPHS.length + (side === 'L' ? 0 : 1)] = k; this.u.uPit.value[side === 'L' ? 'x' : 'y'] = k; }
  // 0..1 per muscle group, belly 1 = soft, 0 = lean
  setMuscles(m) {
    Object.assign(this.m, m); let s = 0;
    MORPHS.forEach((k, i) => { this.mesh.morphTargetInfluences[i] = this.m[k]; if (k !== 'belly' && k !== 'soft' && k !== 'mass') s += this.m[k]; });
    this.u.uBuff.value = Math.min(1, s / 6); this.fit();
  }
}
