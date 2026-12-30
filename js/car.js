// Cars. Each body is a smooth shell drawn from a side profile, then glass, lamps, trim, cabin and wheels are fitted onto it.
import * as THREE from 'three';

const S = Math.sin, C = Math.cos, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
// surface finish: roughness, metal, light of its own
const PAINT = [.24, .1, 0], MATTE = [.8, 0, 0], GLOSS = [.2, 0, 0], CHROME = [.16, 1, 0], RUBBER = [.92, 0, 0], LAMP = [.12, .2, .55], RED = [.2, 0, .35], SEAT = [.75, 0, 0];
const INK = '#14181d', DARK = '#23282f', STEEL = '#cfd5da';
const opaque = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .85 });
opaque.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fin; varying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fin;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vF.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vF.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vF.z;');
};
opaque.customProgramCacheKey = () => 'car';
const shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const glassM = new THREE.MeshStandardMaterial({ color: '#16262e', transparent: true, opacity: .62, roughness: .06, metalness: .35, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
// A small painted sky for the paint and chrome to reflect
export function carEnv(R) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  const g = new THREE.SphereGeometry(20, 32, 24), p = g.attributes.position, col = [], a = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; a.set(y > .02 ? '#dff1fa' : '#8c8478').lerp(new THREE.Color(y > .02 ? '#5aa9dc' : '#4d4a48'), cl(Math.abs(y) * 1.5)); col.push(a.r, a.g, a.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); for (let i = 0; i < 9; i++) { const q = i / 9 * 6.28; box(5, 3 + i % 3 * 2.2, .5, C(q) * 15, 1.6, S(q) * 15, ['#caa28a', '#e6d6bd', '#7fa8a6'][i % 3]); } box(7, .3, 3, 5, 13, 4, new THREE.Color(3, 3, 2.8)); box(9, .3, 2, -6, 14, -3, new THREE.Color(2.4, 2.4, 2.4));
  const m = new THREE.PMREMGenerator(R), t = m.fromScene(s, .02).texture; opaque.envMap = glassM.envMap = t; opaque.needsUpdate = glassM.needsUpdate = true; m.dispose();
}

class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.warp = null; }
  add(g, color, fin = MATTE, m) {
    if (m) g.applyMatrix4(m); if (this.warp) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, this.warp(p.getY(i), p.getZ(i))); }
    if (g.index) g = g.toNonIndexed(); const c = new THREE.Color(color), a = g.attributes; for (let i = 0; i < a.position.count; i++) { this.p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); this.n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); this.c.push(c.r, c.g, c.b); this.f.push(...fin); } return this;
  }
  put(g, x, y, z, c, f, rx = 0, ry = 0, rz = 0) { return this.add(g, c, f, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); }
  box(x, y, z, w, h, d, c, f, rx, ry, rz) { return this.put(new THREE.BoxGeometry(w, h, d), x, y, z, c, f, rx, ry, rz); }
  // rounded block
  pad(x, y, z, w, h, d, c, f = SEAT, rx = 0, ry = 0, rz = 0) { const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position, k = v => Math.sign(v) * Math.abs(v) ** .38; for (let i = 0; i < p.count; i++) p.setXYZ(i, k(p.getX(i)) * w / 2, k(p.getY(i)) * h / 2, k(p.getZ(i)) * d / 2); g.computeVertexNormals(); return this.put(g, x, y, z, c, f, rx, ry, rz); }
  rod(x, y, z, r, len, c, f, ax = 'x') { return this.put(new THREE.CylinderGeometry(r, r, len, 14), x, y, z, c, f, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0); }
  // curved sheet from a function of (u, v), both 0..1
  sheet(fn, nu, nv, c, f) {
    const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); if (this.warp) q[2] = this.warp(q[1], q[2]); p.push(...q); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1; ix.push(a, b, d, b, d + 1, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const w = this.warp; this.warp = null; this.add(g, c, f); this.warp = w; return this;
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c], ['fin', this.f]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; }
}
// smooth curve through [z, y] points without overshoot
const curve = pts => { const n = pts.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); return x => { x = cl(x, pts[0][0], pts[n - 1][0]); let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h * m[i + 1]; }; };

// ---------- wheels ----------
const wheelGeo = {};
function wheel(r, w, style) {
  const key = [r, w, style].join(); if (wheelGeo[key]) return wheelGeo[key]; const k = new Kit(), R = r * .69, lathe = (pts, c, f, n = 40) => k.put(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), 0, 0, 0, c, f, 0, 0, -Math.PI / 2), h = w / 2;
  lathe([[R, -h * .92], [r * .8, -h], [r * .93, -h * .94], [r * .985, -h * .72], [r, -h * .5], [r, h * .5], [r * .985, h * .72], [r * .93, h * .94], [r * .8, h], [R, h * .92]], '#1a1b1e', RUBBER); for (const x of [-.32, 0, .32]) k.put(new THREE.TorusGeometry(r * .999, .007, 5, 44), x * w, 0, 0, '#0b0c0e', RUBBER, 0, Math.PI / 2); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; for (const s of [-1, 1]) k.box(s * h * .74, C(a) * r * .977, S(a) * r * .977, w * .2, .012, .012, '#0b0c0e', RUBBER, a); }
  lathe([[R * 1.01, h * .9], [R * .985, h * 1.02], [R * .93, h * .96], [R * .9, h * .45], [R * .88, -h * .9]], STEEL, CHROME); lathe([[0, -h * .1], [R * .62, -h * .1], [R * .62, h * .06], [0, h * .06]], '#7d848a', [.4, .9, 0], 30); // brake disc behind the spokes
  const sp = style === 'steel' ? 0 : style === 'sport' ? 10 : style === 'suv' ? 6 : 5, rc = style === 'suv' ? '#5b636b' : style === 'sport' ? '#30363d' : STEEL;
  for (let i = 0; i < sp; i++) { const a = i / sp * 6.283 + (style === 'sport' ? (i % 2 ? .13 : -.13) : 0), L = R * .8, wd = style === 'sport' ? .034 : r * .2; const g = new THREE.BoxGeometry(.032, L, wd, 1, 5, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) / L + .5; p.setX(j, p.getX(j) + h * mix(.8, .82, t) - S(t * 3.14) * .02); p.setZ(j, p.getZ(j) * mix(1, .62, t)); p.setY(j, t * L + R * .13); } g.computeVertexNormals(); k.add(g, rc, CHROME, new THREE.Matrix4().makeRotationX(a)); }
  if (!sp) { lathe([[0, h * .78], [R * .5, h * .8], [R * .62, h * .55], [R * .9, h * .62]], '#d9dee2', [.35, .7, 0]); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.rod(h * .62, C(a) * R * .72, S(a) * R * .72, .03, .02, '#2a2e33', MATTE); } }
  k.rod(h * .82, 0, 0, r * .15, .05, rc, CHROME).rod(h * .9, 0, 0, r * .1, .03, INK, GLOSS); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .6; k.rod(h * .88, C(a) * r * .115, S(a) * r * .115, .011, .03, STEEL, CHROME); }
  return wheelGeo[key] = k.mesh(opaque).geometry;
}

// ---------- shapes ----------
// top: height of bonnet, waist and boot along the car; cab: windscreen foot, windscreen top, roof end, rear glass foot; win: side windows along the cabin
const KIND = {
  sedan: { zf: 2.04, zr: -2.08, w: .9, sill: .25, wh: [1.3, -1.28], r: .335, rim: 'city', top: [[-2.1, .93], [-1.6, 1], [-1.1, 1.0], [0, .98], [.85, .96], [1.5, .91], [2.06, .8]], cab: [.98, .22, -.78, -1.52], roof: 1.43, win: [[.05, .47], [.51, .86]], rake: [.16, .14], grille: 'bars' },
  hatch: { zf: 1.9, zr: -1.88, w: .88, sill: .26, wh: [1.2, -1.2], r: .33, rim: 'city', top: [[-1.92, 1.0], [-1, 1.02], [0, .98], [.8, .97], [1.35, .93], [1.92, .82]], cab: [.96, .3, -1.42, -1.82], roof: 1.49, win: [[.05, .45], [.49, .82]], rake: [.16, .1], grille: 'smile' },
  suv: { zf: 2.05, zr: -2.06, w: .93, sill: .37, wh: [1.3, -1.28], r: .385, rim: 'suv', top: [[-2.08, 1.1], [-1, 1.12], [0, 1.09], [.85, 1.09], [1.5, 1.06], [2.08, .97]], cab: [.96, .38, -1.62, -1.96], roof: 1.74, win: [[.05, .39], [.42, .7], [.73, .92]], rake: [.1, .08], grille: 'slots', clad: 1 },
  coupe: { zf: 2.08, zr: -2.06, w: .925, sill: .19, wh: [1.33, -1.26], r: .35, rim: 'sport', top: [[-2.1, .93], [-1.75, .97], [-1.2, .95], [-.3, .89], [.7, .88], [1.35, .87], [2.1, .67]], cab: [.72, -.08, -.66, -1.66], roof: 1.24, win: [[.06, .62]], rake: [.2, .16], grille: 'low', flare: .05 },
  van: { zf: 2.0, zr: -2.08, w: .93, sill: .3, wh: [1.3, -1.32], r: .34, rim: 'steel', top: [[-2.1, 1.04], [-1, 1.04], [.8, 1.03], [1.4, 1.0], [2.02, .88]], cab: [1.35, .62, -1.82, -2.02], roof: 1.86, win: [[.05, .3], [.33, .6], [.63, .92]], rake: [.12, .05], grille: 'smile', two: 1 },
  truck: { zf: 2.8, zr: .95, w: .94, sill: .42, wh: [1.98], r: .42, rim: 'steel', top: [[.9, 1.24], [1.6, 1.24], [2.2, 1.23], [2.82, 1.1]], cab: [2.52, 2.08, 1.16, 1.0], roof: 2.12, win: [[.1, .74]], rake: [.06, 0], grille: 'bars' },
};
KIND.taxi = KIND.police = KIND.sedan;
export function car(color, kind = 'sedan', driver) {
  const D = KIND[kind] || KIND.sedan, k = new Kit(), gl = new Kit(), { zf, zr, w: W, sill, r, cab: [ab, at, ct, cb], roof } = D, top = curve(D.top), ra = r + .055, L = zf - zr, rx = .15, ry = .085, crown = .035, paint2 = D.two ? '#fffaf0' : color;
  const plan = z => { const f = cl((z - (zf - .75)) / .75), b = cl(((zr + .6) - z) / .6); return W * (1 - .17 * f ** 2.4 - .1 * b ** 2.4) + D.wh.reduce((a, q) => a + (D.flare || .022) * Math.exp(-(((z - q) / .34) ** 2)), 0); };
  const prof = y => 1 - .1 * ((y - .6) / .6) ** 2 - .016 * ss(.7, .74, y) + .008 * ss(.66, .71, y); // widest at the hips, with a crease under the windows
  const low = z => { let y = sill + .1 * ss(zf - .45, zf, z) + .12 * ss(zr + .5, zr, z); for (const q of D.wh) { const d = Math.abs(z - q); if (d < ra) y = Math.max(y, r + Math.sqrt(ra * ra - d * d)); } return y; };
  const lid = (z, x) => { const w = plan(z), h = top(z) - crown, i = w - rx; x = Math.abs(x); return x < i ? h + crown * (1 - (x / i) ** 2) : h - ry + ry * Math.sqrt(Math.max(0, 1 - ((x - i) / rx) ** 2)); };
  // one half section: 0 at the sill, 1 on the centre line
  const skin = (z, t) => { const w = plan(z), h = top(z) - crown; if (t < .55) { const y = mix(Math.min(low(z), h - ry - .02), h - ry, t / .55); return [w * prof(y), y, z]; } if (t < .78) { const a = (t - .55) / .23 * Math.PI / 2, e = prof(h - ry); return [(w - rx + rx * C(a)) * e, h - ry + ry * S(a), z]; } const x = (w - rx) * (1 - (t - .78) / .22); return [x * prof(h - ry), lid(z, x), z]; };
  k.warp = gl.warp = (y, z) => z - ss(zf - .6, zf, z) * D.rake[0] * Math.max(0, y - .45) ** 1.4 * 1.6 + ss(zr + .5, zr, z) * D.rake[1] * Math.max(0, y - .5) ** 1.4 * 1.6;
  // stations bunch up around the wheel arches so they come out round
  const st = [zr, zf]; for (let i = 1; i < 34; i++) st.push(mix(zr, zf, i / 34)); for (const q of D.wh) for (let i = 0; i <= 18; i++) st.push(q - C(i / 18 * Math.PI) * ra * .9999); for (const q of D.wh) st.push(q - ra - .004, q + ra + .004); st.sort((a, b) => a - b); const zs = st.filter((z, i) => z >= zr && z <= zf && (!i || z - st[i - 1] > .0015));
  k.sheet((u, v) => { const z = zs[Math.round(v * (zs.length - 1))], t = u * 2 - 1, q = skin(z, 1 - Math.abs(t)); return t < 0 ? [-q[0], q[1], q[2]] : q; }, 44, zs.length - 1, color, PAINT);
  // nose and tail: shallow domes that close the shell
  const face = (e, bulge) => (u, v, off = 0) => { const z = e > 0 ? zf : zr, x0 = u * plan(z), y0 = low(z), y = mix(y0, lid(z, x0), v), q = Math.min(1, (Math.abs(u) ** 3.2 + Math.abs(2 * v - 1) ** 3.2) ** (1 / 3.2)); return [x0 * prof(Math.min(y, top(z) - crown - ry)), y, z + e * (bulge * (1 - q ** 2.6) + off)]; }, nose = face(1, .1), tail = face(-1, .07);
  k.sheet((u, v) => nose(u * 2 - 1, v), 28, 14, color, PAINT).sheet((u, v) => tail(u * 2 - 1, v), 28, 14, color, PAINT);
  const on = (f, u0, u1, a, b, c, fin, off = .012, n = 10) => k.sheet((u, v) => { const q = mix(u0, u1, u); return f(q, mix(typeof a === 'function' ? a(Math.abs(q)) : a, typeof b === 'function' ? b(Math.abs(q)) : b, v), off); }, n, 5, c, fin), pair = (f, u0, u1, ...a) => { on(f, u0, u1, ...a); on(f, -u0, -u1, ...a); };
  // side strip that follows the body
  const strip = (z0, z1, y0, y1, c, fin, off = .006, n = 14, m = 4) => { for (const s of [-1, 1]) k.sheet((u, v) => { const z = mix(z0, z1, u), f = q => typeof q === 'function' ? q(z) : q, y = mix(f(y0), f(y1), v); return [s * (plan(z) * prof(y) + off), y, z]; }, n, m, c, fin); };
  // front: lamps with a lens and two bulbs, grille, lower intake, fog lamps, plate
  const truck = kind === 'truck', lamp = kind === 'coupe' ? [u => .56 + (u - .5) * .3, u => .74 + (u - .5) * .36] : kind === 'suv' ? [.58, .8] : kind === 'van' || truck ? [.52, .76] : [u => .53 + (u - .5) * .1, u => .8 + (u - .5) * .1];
  pair(nose, .5, .985, lamp[0], lamp[1], INK, GLOSS, .008); pair(nose, .53, .965, u => (typeof lamp[0] === 'function' ? lamp[0](u) : lamp[0]) + .025, u => (typeof lamp[1] === 'function' ? lamp[1](u) : lamp[1]) - .025, '#eaf4f8', LAMP, .014);
  for (const u of [.64, .82]) for (const s of [-1, 1]) { const f = q => typeof q === 'function' ? q(u) : q, p = nose(s * u, (f(lamp[0]) + f(lamp[1])) / 2, .012), R = Math.min(.058, (f(lamp[1]) - f(lamp[0])) * .2); k.put(new THREE.SphereGeometry(R, 14, 8), ...p, '#ffffff', [.08, .1, .9], 0, 0, 0).put(new THREE.TorusGeometry(R * 1.12, .007, 6, 20), p[0], p[1], p[2] + .012, STEEL, CHROME); }
  pair(nose, .9, .985, .42, .5, '#ff9d2e', [.25, 0, .35], .01, 4);
  const [g0, g1, gu] = { bars: [.4, .76, .44], smile: [.52, .68, .46], slots: [.44, .82, .5], low: [.14, .42, .62] }[D.grille]; on(nose, -gu, gu, g0, g1, INK, MATTE, .008, 14); const bars = D.grille === 'slots' ? 0 : D.grille === 'low' ? 3 : 4; for (let i = 0; i < bars; i++) { const y = mix(g0, g1, (i + .5) / bars); on(nose, -gu * .96, gu * .96, y - .008, y + .012, D.grille === 'low' ? DARK : STEEL, D.grille === 'low' ? GLOSS : CHROME, .02, 14); }
  if (!bars) for (let i = -3; i <= 3; i++) on(nose, i * .135 - .04, i * .135 + .04, g0 + .05, g1 - .05, '#080a0c', MATTE, .012, 2).box(...nose(i * .135 + .067, (g0 + g1) / 2, .012), .018, .2, .02, STEEL, CHROME);
  on(nose, -gu, gu, g1, g1 + .02, STEEL, CHROME, .018, 14); if (D.grille !== 'low') on(nose, -.62, .62, .08, .3, INK, MATTE, .008, 14); on(nose, -.95, .95, .0, .07, D.clad ? DARK : '#1b1f24', MATTE, .02, 18); pair(nose, .72, .86, .16, .27, '#fff3cf', LAMP, .014, 4);
  const badge = nose(0, g1 + .06, .02); k.put(new THREE.TorusGeometry(.036, .009, 8, 22), ...badge, STEEL, CHROME).rod(badge[0], badge[1], badge[2], .028, .012, color, PAINT, 'z');
  const plate = (f, v, e) => { const p = f(0, v, .03); k.box(p[0], p[1], p[2], .5, .125, .015, '#f7f5ea', GLOSS).box(p[0] - .2, p[1], p[2] + e * .009, .05, .11, .004, '#2f6bff', GLOSS); for (let i = 0; i < 6; i++) k.box(p[0] - .12 + i * .06, p[1], p[2] + e * .009, i === 2 ? .02 : .036, i === 2 ? .012 : .07, .004, '#1d2b3a', MATTE); }; plate(nose, .19, 1);
  // shut lines, sills, handles, side lamps
  const seam = z => strip(z - .006, z + .006, q => low(q) + .03, q => top(q) - crown - ry, '#101316', MATTE, D.two ? .015 : .006, 1, 12), dz = D.win.map(q => q[0] < .1 ? null : mix(mix(ab, cb, q[0]), mix(at, ct, q[0]), .2) + .03).filter(q => q !== null), d0 = truck ? 2.36 : Math.min(ab - .16, D.wh[0] - ra - .05), dEnd = truck ? 1.12 : Math.max(D.wh[1] + ra * .72, cb + .35);
  const doors = [d0, ...(D.win.length > 1 ? dz.slice(0, 1) : []), D.win.length > 1 ? dEnd : -.72]; doors.forEach(seam); strip(doors[doors.length - 1], doors[0], q => low(q) + .028, q => low(q) + .036, '#101316', MATTE, .0035, 26, 1);
  for (let i = 1; i < doors.length; i++) for (const s of [-1, 1]) { const z = doors[i] + .16, y = top(z) - crown - ry - .07, x = s * plan(z) * prof(y); k.pad(x + s * .022, y, z, .03, .032, .17, D.clad ? DARK : color, PAINT).pad(x + s * .002, y - .004, z, .012, .055, .13, '#15191d', MATTE); }
  if (!truck) { const a = D.wh[0] - ra - .01, b = D.wh[1] + ra + .01; strip(b, a, sill - .005, sill + (D.clad ? .15 : .06), D.clad ? DARK : '#1b1f24', MATTE, .014); if (!D.clad && kind !== 'coupe') strip(b + .1, a - .1, .5, .535, kind === 'taxi' ? INK : color, PAINT, .014); if (kind === 'taxi') for (const s of [-1, 1]) for (let i = 0; i < 22; i++) for (const j of [0, 1]) if ((i + j) % 2) { const z = mix(-1, .9, i / 21), y = .655 - j * .05; k.box(s * (plan(z) * prof(y) + .006), y, z, .008, .05, .087, INK, GLOSS); } if (kind === 'van') strip(zr + .12, zf - .5, q => Math.max(.62, low(q) + .035), q => top(q) - crown - ry + .01, '#fffaf0', PAINT, .011, 60, 9); }
  // arch liners and lips
  for (const q of D.wh) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(ra + .004, ra + .004, .42, 26, 1, true, 0, Math.PI); k.put(g, s * (W - .25), r, q, '#0c0e10', MATTE, 0, 0, Math.PI / 2); const x = s * (plan(q) * prof(r + ra) + (D.clad ? .004 : -.004)); k.put(new THREE.TorusGeometry(ra + (D.clad ? .03 : .004), D.clad ? .034 : .011, 8, 30, Math.PI), x, r, q, D.clad ? DARK : color, D.clad ? MATTE : PAINT, 0, Math.PI / 2); }
  k.box(0, sill + .06, (zf + zr) / 2, W * 1.5, .1, L * .93, '#0f1215', MATTE); for (const q of D.wh) k.rod(0, r, q, .045, W * 1.6, '#2a2e33', MATTE);
  // back: lamps, boot line, plate, bumper, exhaust
  if (!truck) {
    const rl = kind === 'suv' || kind === 'van' || kind === 'hatch' ? [.66, .985, .5, .93] : kind === 'coupe' ? [.2, .97, .66, .76] : [.5, .985, .6, .84]; pair(tail, rl[0], rl[1], rl[2], rl[3], '#a5121a', RED, .01); pair(tail, rl[0] + .05, rl[1] - .04, mix(rl[2], rl[3], .42), mix(rl[2], rl[3], .56), '#ffe9e2', LAMP, .015); pair(tail, rl[0] + .05, rl[1] - .04, mix(rl[2], rl[3], .72), mix(rl[2], rl[3], .86), '#ff4a3a', [.15, 0, .8], .015); if (kind === 'coupe') on(tail, -.2, .2, .69, .73, '#ff4a3a', [.15, 0, .7], .012);
    on(tail, -.94, .94, .0, .2, D.clad ? DARK : '#1b1f24', MATTE, .016, 18); on(tail, -.86, .86, .42, .432, '#101316', MATTE, .004, 18); if (kind !== 'coupe') on(tail, -.3, .3, .69, .72, STEEL, CHROME, .02); plate(tail, .55, -1); for (const s of kind === 'coupe' ? [-1, -.76, .76, 1] : [.8]) { const p = tail(s * .62, .06); k.rod(p[0], p[1], p[2] - .02, .042, .16, STEEL, CHROME, 'z').rod(p[0], p[1], p[2] - .055, .032, .1, '#08090a', MATTE, 'z'); }
    if (kind === 'sedan' || kind === 'taxi') for (const s of [-1, 1]) k.sheet((u, v) => { const z = mix(zr + .06, cb - .06, u), x = s * (plan(z) - .17) + (v - .5) * .012; return [x, lid(z, x) + .003, z]; }, 10, 1, '#101316', MATTE);
    if (kind === 'coupe') { for (const s of [-1, 1]) k.box(s * .55, 1.0, -1.86, .03, .14, .1, INK, GLOSS, -.2); k.sheet((u, v) => { const a = v * 6.283; return [(u * 2 - 1) * .8, 1.08 + S(a) * .014 - (u * 2 - 1) ** 2 * .02, -1.9 + C(a) * .13]; }, 18, 12, color, PAINT); for (const s of [-1, 1]) k.pad(s * .81, 1.06, -1.9, .025, .14, .3, INK, GLOSS); }
  }
  for (const s of [-1, 1]) k.sheet((u, v) => { const z = mix(Math.max(ab + .1, zf - 1.1), zf - .1, u), x = s * mix(plan(z) - .19, plan(z) - .27, u) + (v - .5) * .012; return [x, lid(z, x) + .003, z]; }, 10, 1, '#101316', MATTE); // bonnet lines

  // ---- cabin
  const yB = Math.min(top(ab), top(cb), top((ab + cb) / 2)) - crown - ry * .3, wB = W * .885, wR = W * (kind === 'van' || truck ? .83 : kind === 'suv' ? .77 : .68), arch = truck ? .02 : .045;
  const sideP = s => (u, v, off = 0) => [s * (mix(wB, wR, v ** 1.25) + off), mix(yB, roof, v) + arch * S(Math.PI * u) * v, mix(mix(ab, cb, u), mix(at, ct, u), v)], front = (u, v, off = 0) => [u * mix(wB, wR, v ** 1.25), mix(yB, roof, v) + .03 * (1 - u * u) * v, mix(ab, at, v) + (.15 - .06 * v) * (1 - u * u) + off], rear = (u, v, off = 0) => [u * mix(wB, wR, v ** 1.25), mix(yB, roof, v) + .03 * (1 - u * u) * v, mix(cb, ct, v) - (.09 - .03 * v) * (1 - u * u) - off];
  const sub = (K, f, u0, u1, v0, v1, c, fin, off = 0, nu = 10, nv = 6) => K.sheet((u, v) => f(mix(u0, u1, u), mix(v0, v1, v), off), nu, nv, c, fin), V0 = .1, V1 = .9;
  for (const s of [-1, 1]) { const f = sideP(s); sub(k, f, 0, 1, 0, V0, color, PAINT, 0, 18, 2); sub(k, f, 0, 1, V1, 1, paint2, PAINT, 0, 18, 2); let a = 0; for (const [i, [u0, u1]] of D.win.entries()) { sub(k, f, a, u0, V0, V1, a ? INK : paint2, a ? GLOSS : PAINT, 0, 3, 8); sub(gl, f, u0, u1, V0, V1, '#fff', GLOSS, -.012, 8, 8); sub(k, f, u0, u1, V0 - .015, V0 + .012, STEEL, CHROME, .005, 10, 1); a = u1; } sub(k, f, a, 1, V0, V1, D.two ? paint2 : color, PAINT, 0, 5, 8); }
  sub(gl, front, -.93, .93, .06, .93, '#fff', GLOSS, -.01, 18, 8); for (const s of [-1, 1]) sub(k, front, s * .93, s, 0, 1, paint2, PAINT, 0, 2, 8); sub(k, front, -.93, .93, 0, .06, INK, MATTE, 0, 18, 1); sub(k, front, -.93, .93, .93, 1, paint2, PAINT, 0, 18, 1);
  if (truck) sub(k, rear, -1, 1, 0, 1, color, PAINT); else { sub(gl, rear, -.86, .86, .12, .88, '#fff', GLOSS, -.01, 18, 8); for (const s of [-1, 1]) sub(k, rear, s * .86, s, 0, 1, paint2, PAINT, 0, 3, 8); sub(k, rear, -.86, .86, 0, .12, color, PAINT, 0, 18, 1); sub(k, rear, -.86, .86, .88, 1, paint2, PAINT, 0, 18, 1); for (let i = 0; i < 4; i++) sub(k, rear, -.8, .8, .28 + i * .14, .286 + i * .14, '#b0603a', MATTE, -.016, 12, 1); }
  const up = (x, w) => mix(at + .09 * (1 - x * x), ct - .06 * (1 - x * x), w), ry2 = (x, w) => roof + .03 * (1 - x * x) + arch * S(Math.PI * w); k.sheet((u, v) => { const x = u * 2 - 1; return [x * wR, ry2(x, v), up(x, v)]; }, 20, 20, paint2, PAINT);
  if (kind === 'suv' || kind === 'van') for (const s of [-1, 1]) { k.sheet((u, v) => { const a = v * 6.283, w = mix(.08, .94, u); return [s * (wR - .09) + C(a) * .018, ry2(.88, w) + .06 * Math.min(1, S(Math.PI * u) * 5) + S(a) * .016, up(.88, w)]; }, 24, 8, D.clad ? DARK : STEEL, D.clad ? MATTE : CHROME); }
  if (!truck && kind !== 'van') { const g = new THREE.SphereGeometry(.05, 12, 8); g.scale(.4, .8, 1.5); k.put(g, 0, ry2(0, .9) + .015, up(0, .9), color, PAINT, .35); }
  if (kind === 'suv' || kind === 'hatch' || kind === 'van') k.sheet((u, v) => { const x = u * 2 - 1; return [x * wR * .96, roof + .025 - v * .015 - x * x * .02, ct + .03 - v * .17 * (1 - .3 * x * x)]; }, 14, 3, color, PAINT);
  if (kind === 'police') { k.pad(0, roof + .06, (at + ct) / 2, 1.0, .05, .2, INK, GLOSS); strip(zr + .5, zf - 1.05, q => Math.max(.56, low(q) + .035), .8, '#1f3f6e', PAINT, .012, 60, 6); }
  if (kind === 'taxi') { const y = roof + .075; k.pad(0, y + .07, (at + ct) / 2, .62, .17, .2, '#fff3c4', [.4, 0, .5]).pad(0, y, (at + ct) / 2, .68, .05, .26, INK, GLOSS); const T = ['111010010010010', '010101111101101', '101101010101101', '111010010010111']; for (const e of [-1, 1]) T.forEach((q, i) => [...q].forEach((b, j) => b === '1' && k.box(e * ((i - 1.5) * .115 + (j % 3 - 1) * .026), y + .12 - (j / 3 | 0) * .024, (at + ct) / 2 + e * .101, .025, .023, .006, INK, MATTE))); }
  // wipers, mirrors
  for (const [u0, u1] of [[-.62, -.05], [.02, .6]]) k.sheet((u, v) => { const q = front(mix(u0, u1, u), mix(.05, .12, u) + v * .014, .012); return q; }, 8, 1, '#0b0d0f', MATTE);
  for (const s of [-1, 1]) { const y = yB + (truck ? .28 : .1), z = mix(ab, at, .12) - .1, x = s * (wB + .1); k.pad(x + s * .03, y + .02, z, .2, truck ? .3 : .13, .1, truck ? DARK : color, PAINT, 0, s * -.12).box(x + s * .03, y + .02, z - .052, .155, truck ? .25 : .092, .008, '#cfe3ea', [.05, 1, 0], 0, s * -.12).box(x - s * .06, y - .04, z + .01, .12, .025, .04, INK, MATTE); }
  // ---- inside
  const F = sill + .14, sy = yB - .3, sc = kind === 'coupe' ? '#8a2f2a' : kind === 'suv' ? '#a5774e' : '#4a525b', fz = truck ? 1.62 : mix(at, ct, .28) - .02;
  k.box(0, F, (ab + cb) / 2, W * 1.62, .02, Math.abs(ab - cb) * .96, '#1d2126', MATTE).pad(0, yB - .07, ab - .13, W * 1.6, .24, .42, '#262b31', MATTE).pad(.36, yB + .03, ab - .22, .34, .07, .16, '#15181c', MATTE).box(0, yB - .05, ab - .345, .24, .13, .01, '#8fd8e8', [.2, 0, .3]);
  const seat = (x, z) => k.pad(x, sy, z, .48, .15, .48, sc).pad(x, sy + .33, z - .25, .47, .62, .15, sc, SEAT, -.2).pad(x, Math.min(sy + .71, roof - .13), z - .33, .24, .16, .1, sc, SEAT, -.15); for (const x of [-.37, .37]) seat(x, fz);
  const rows = kind === 'van' ? [fz - .85, fz - 1.65] : truck || kind === 'coupe' ? [] : [Math.max(cb + .32, fz - .92)]; for (const z of rows) k.pad(0, sy, z, W * 1.42, .15, .46, sc).pad(0, sy + .3, z - .24, W * 1.4, .52, .14, sc, SEAT, -.25);
  k.put(new THREE.TorusGeometry(.17, .017, 8, 24), .37, yB - .01, fz + .5, INK, MATTE, -.45).rod(.37, yB - .02, fz + .5, .045, .03, DARK, MATTE, 'z').box(.37, yB - .01, fz + .5, .3, .022, .012, DARK, MATTE, -.45).box(0, F + .16, fz, .2, .26, .75, '#2b3037', MATTE);
  if (driver) { const [shirt, skinC, hair] = driver, hy = Math.min(sy + .72, roof - .16); k.pad(.37, sy + .32, fz - .1, .4, .5, .25, shirt, SEAT, -.12).put(new THREE.SphereGeometry(.115, 16, 12).scale(.88, 1.08, .98), .37, hy, fz - .1, skinC, SEAT).put(new THREE.SphereGeometry(.125, 16, 10, 0, 6.283, 0, 1.7).scale(.92, 1.06, 1), .37, hy + .015, fz - .12, hair, SEAT, -.35).rod(.37, sy + .56, fz - .1, .05, .12, skinC, SEAT, 'y'); for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.034, .045, .5, 10); k.put(g, .37 + s * .17, sy + .37, fz + .17, shirt, SEAT, 1.35, s * -.08).put(new THREE.SphereGeometry(.045, 10, 8), .37 + s * .15, yB + .03, fz + .45, skinC, SEAT); } }
  // ---- box of the removal truck
  k.warp = null;
  if (truck) {
    const z = -.82, l = 3.42, h = 2.1, y = .72, w = 2.08; k.box(0, y + h / 2, z, w, h, l, '#fbf6ea', PAINT).box(0, y + .22, z, w + .012, .32, l + .012, color, PAINT).box(0, y + .43, z, w + .014, .05, l + .014, '#ffc53d', PAINT);
    for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) k.box(s * (w / 2 + .008), y + 1.27, z - l / 2 + .16 + i * .282, .016, 1.5, .03, '#e6dfcf', PAINT); k.box(s * w / 2, y + h, z, .06, .06, l + .05, STEEL, CHROME).box(s * w / 2, y, z, .06, .08, l + .05, '#8f979d', CHROME).box(s * .42, .56, -.1, .09, .16, 5, DARK, MATTE).pad(s * .8, .5, .32, .3, .34, .74, '#5b636b', [.4, .6, 0]).box(s * .9, .42, -.55, .04, .04, 1, STEEL, CHROME); for (const e of [-1, 1]) k.box(s * w / 2, y + h / 2, z + e * l / 2, .07, h, .07, STEEL, CHROME); for (let i = 0; i < 4; i++) k.box(s * (w / 2 + .012), y + .1, z - l / 2 + .4 + i * .9, .012, .05, .09, '#ff9d2e', [.2, 0, .5]); }
    const bz = z - l / 2; k.box(0, y + h / 2 + .05, bz - .012, .02, h - .16, .02, '#30363d', MATTE); for (const s of [-1, 1]) { k.box(s * .5, y + h / 2 + .05, bz - .012, .96, h - .2, .02, '#f2ecdd', PAINT).rod(s * .16, y + h / 2, bz - .05, .016, h - .2, STEEL, CHROME, 'y').box(s * .22, y + .85, bz - .07, .16, .035, .03, STEEL, CHROME); for (const q of [.35, 1.05, 1.75]) k.box(s * .97, y + q, bz - .02, .1, .07, .04, STEEL, CHROME); k.box(s * .85, .62, bz - .03, .3, .11, .05, '#a5121a', RED).box(s * .62, .62, bz - .03, .12, .11, .05, '#ffe9e2', LAMP).box(s * .8, .26, bz + .42, .34, .3, .02, '#1b1f24', MATTE); } k.box(0, .5, bz - .06, 2, .1, .1, DARK, MATTE).box(0, .62, bz - .06, .5, .125, .02, '#f7f5ea', GLOSS);
    k.pad(0, 2.24, 1.52, 1.5, .56, 1.05, color, PAINT, .3).rod(.42, .5, -1.4, .05, 1, '#6f777e', CHROME, 'z'); for (let i = 0; i < 4; i++) k.box(0, y + 1.62 - i * .24, z, w + .018, .1, 1.5 - i * .3, ['#ff5a4e', '#ffc53d', '#12b5b0', color][i], PAINT);
  }
  const g = new THREE.Group(), body = k.mesh(opaque); g.add(body);
  const sk = new Kit(); sk.sheet((u, v) => { const t = u * 2 - 1, q = skin(mix(zr + .05, zf - .05, v), 1 - Math.abs(t)); return [q[0] * .92 * (t < 0 ? -1 : 1), q[1] - .04, q[2]]; }, 16, 28, INK, MATTE).box(0, sill + .1, (zf + zr) / 2, W * 1.6, .02, L * .94, INK, MATTE); sk.sheet((u, v) => { const a = sideP(1)(v, u < .5 ? u * 2 : 1); return [u < .5 ? a[0] * .93 : a[0] * .93 * (1 - (u - .5) * 4), a[1] - .04, a[2]]; }, 12, 12, INK, MATTE); if (truck) sk.box(0, 1.77, -.82, 2, 2, 3.34, INK, MATTE);
  const sh = sk.mesh(shade); sh.castShadow = true; sh.receiveShadow = false; g.add(sh); const G = gl.mesh(glassM); G.receiveShadow = false; G.renderOrder = 2; g.add(G);
  const W2 = { spin: [], steer: [] }, axles = truck ? [[1.98, 1], [-1.45, 0]] : [[D.wh[0], 1], [D.wh[1], 0]]; for (const [z, f] of axles) for (const s of [-1, 1]) { const q = new THREE.Group(), m = new THREE.Mesh(wheel(r, truck ? .28 : kind === 'coupe' ? .27 : .23, D.rim), opaque); m.scale.x = 1; q.position.set(s * (truck && !f ? .88 : plan(z) - (kind === 'coupe' ? .135 : .13)), r, z); q.rotation.y = s < 0 ? Math.PI : 0; m.castShadow = true; m.receiveShadow = true; q.add(m); g.add(q); W2.spin.push([m, s]); if (f) W2.steer.push([q, s]); }
  g.userData = { r, wheels: W2, a: 0 };
  if (kind === 'police') g.userData.lights = ['#ff3b30', '#2f6bff'].map((c, i) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.062, .32, 4, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .15, roughness: .3 })); m.position.set(i ? -.25 : .25, roof + .135, (at + ct) / 2); g.add(m); return m.material; });
  return g;
}
// Turns the wheels by the distance driven, and points the front pair into the bend
export function roll(m, dist, steer = 0) { const u = m.userData; u.a = (u.a + dist / u.r) % 6.28319; for (const [w, s] of u.wheels.spin) w.rotation.x = u.a * s; for (const [q, s] of u.wheels.steer) q.rotation.y = (s < 0 ? Math.PI : 0) + steer; }
