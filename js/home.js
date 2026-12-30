// The player's flat: every piece of furniture is a slot with styles to buy.
import * as THREE from 'three';
import { Batch, solid, boxes, flat, HOME } from './world.js';

const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), sheen = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .1 });
const wood = '#c98f55', dark = '#8a5a34', ink = '#0e4a54', cream = '#fffaf0', coral = '#ff5a4e', sun = '#ffc53d', teal = '#12b5b0', LEAF = ['#4f9238', '#6bb34a', '#3f7f3a'];
const X = 18, Z = 17;
// ---- parts used more than once
const walls = (k, c) => k.b.box(X, .15, HOME.z1 - .33, 16.4, 3.5, .06, c).box(HOME.x0 + .33, .15, Z, .06, 3.5, 12.4, c).box(HOME.x1 - .33, .15, Z, .06, 3.5, 12.4, c);
const boards = (k, a, l) => { k.b.box(X, .166, Z, 16.3, .006, 12.3, a); for (let i = 0; i < 13; i++) k.b.box(X, .172, HOME.z0 + .5 + i, 16.3, .003, .035, l); };
const pot = (k, x, z, c = cream, s = 1, n = 7, h = .8) => { k.b.cyl(x, .15, z, .22 * s, .4 * s, c, { rt: .28 * s }); for (let i = 0; i < n; i++) k.b.box(x + Math.cos(i * 6.28 / n) * .13 * s, .15 + .35 * s, z + Math.sin(i * 6.28 / n) * .13 * s, .11 * s, (h + (i % 3) * .15) * s, .02, LEAF[i % 3], { ry: i * .9, rx: .3 }); k.solid(x, z, .5 * s, .5 * s, 0, 1.2); };
const frame = (k, y, z, w, h, bg, art) => { k.b.box(9.93, y, z, .06, h, w, ink).box(9.965, y + .06, z, .03, h - .12, w - .12, bg); art?.(9.99); };
const lamp = (k, x, z) => { k.b.cyl(x, .15, z, .16, .04, ink).cyl(x, .15, z, .02, 1.5, ink); k.g.cyl(x, 1.55, z, .2, .28, '#fff1cf', { rt: .13 }); };
const bed = (k, base, sheet, cover) => { k.b.box(11.6, .15, 21.2, 2.1, .32, 3.4, base).box(11.6, .47, 21.2, 2, .22, 3.3, sheet).box(11.6, .55, 20.6, 2.06, .2, 2.2, cover); k.solid(11.6, 21.2, 2.2, 3.5, 0, .9); k.b.box(13.2, .15, 22.8, .6, .5, .5, wood).cyl(13.2, .65, 22.8, .05, .3, '#21303d'); k.g.cyl(13.2, .92, 22.8, .17, .22, '#fff1cf', { rt: .11 }); k.solid(13.2, 22.8, .6, .5, 0, .7); };

// slot: [name, camera from, camera at, { id: [name, price, note, build] }]; the first style is the one you start with
export const DECOR = {
  wall: ['Walls', [23, 2.5, 11.8], [14.6, 1.6, 21], {
    cream: ['Warm cream', 0, 'Bright and simple', k => walls(k, '#fff3dc')],
    sky: ['Sky blue', 40, 'Calm and cool', k => walls(k, '#bfe3ee')],
    sage: ['Sage green', 40, 'Soft and earthy', k => walls(k, '#cbddb3')],
    blush: ['Peach', 40, 'Like a beach sunset', k => walls(k, '#ffcdb8')],
    retro: ['Retro stripes', 120, 'Three bands around the room', k => { walls(k, '#fff3dc'); [[.15, .8, ink], [.95, .16, sun], [1.11, .16, coral]].forEach(([y, h, c]) => k.b.box(X, y, HOME.z1 - .37, 16.4, h, .04, c).box(HOME.x0 + .37, y, Z, .04, h, 12.4, c).box(HOME.x1 - .37, y, Z, .04, h, 12.4, c)); }],
  }],
  floor: ['Floor', [23.5, 3.1, 11.6], [15.5, .2, 18], {
    oak: ['Oak boards', 0, 'What came with the flat', k => boards(k, '#d9ae7c', '#b98a5a')],
    ash: ['Pale ash', 90, 'Makes the room look bigger', k => boards(k, '#ecdcc0', '#cdb893')],
    walnut: ['Dark walnut', 90, 'Deep and warm', k => boards(k, '#8d5f40', '#6d452b')],
    check: ['Checker tiles', 160, 'Diner style', k => { k.b.box(X, .166, Z, 16.3, .006, 12.3, '#fbf3e0'); for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) k.b.box(10.4 + i * 1.013, .172, 11.4 + j * 1.013, 1.013, .003, 1.013, '#2d7f82'); }],
  }],
  bed: ['Bed', [16.2, 2.3, 17.2], [11.7, .8, 21.5], {
    simple: ['Simple bed', 0, 'Does the job', k => { bed(k, dark, cream, coral); k.b.box(11.6, .15, 22.95, 2.2, 1.15, .14, dark); for (const q of [-.48, .48]) k.b.box(11.6 + q, .69, 22.5, .8, .15, .5, '#e6f1f0'); }],
    cloud: ['Cloud bed', 180, 'Padded headboard and a thick duvet', k => { bed(k, '#d8d2c6', cream, '#eef4f3'); k.b.box(11.6, .7, 20.6, 1.96, .13, 2.1, '#eef4f3').box(11.6, .74, 19.9, 2.14, .14, .7, teal); for (let i = 0; i < 4; i++) k.b.box(10.82 + i * .52, .15, 22.93, .49, 1.5, .2, '#c9d8d6'); for (const q of [-.5, .5]) k.b.ball(11.6 + q, .82, 22.4, .36, cream, { sy: .5, sz: .75 }).ball(11.6 + q * .9, .88, 22.05, .26, sun, { sy: .5, sz: .8 }); }],
    canopy: ['Canopy bed', 380, 'Four posts, curtains and warm lights', k => { bed(k, dark, cream, '#7a58b8'); for (const x of [10.58, 12.62]) for (const z of [19.55, 22.92]) k.b.box(x, .15, z, .1, 2.45, .1, dark); for (const z of [19.55, 22.92]) k.b.box(11.6, 2.55, z, 2.14, .1, .1, dark); for (const x of [10.58, 12.62]) { k.b.box(x, 2.55, 21.23, .1, .1, 3.4, dark); for (let i = 0; i < 4; i++) k.b.box(x, .5, 22.7 - i * .12, .05, 2.05, .1, i % 2 ? '#f6ecff' : '#e6d6f7').box(x, .5, 19.75 + i * .12, .05, 2.05, .1, i % 2 ? '#f6ecff' : '#e6d6f7'); } k.b.box(11.6, 2.66, 21.23, 2.1, .03, 3.4, '#f6ecff').box(11.6, .15, 22.98, 2.1, 1.3, .1, dark); for (let i = 0; i < 9; i++) k.g.ball(10.7 + i * .225, 2.47 - Math.sin(i / 8 * 3.14) * .14, 19.52, .045, '#ffe9b0'); for (const q of [-.48, .48]) k.b.box(11.6 + q, .69, 22.5, .8, .16, .5, sun); }],
  }],
  sofa: ['Sofa', [15.6, 1.9, 12.2], [10.9, .8, 15.7], {
    blue: ['Blue two-seater', 0, 'A gift from the last tenant', k => { k.b.box(10.75, .15, 15.4, 1, .42, 2.7, '#3a86c8').box(10.35, .5, 15.4, .3, .5, 2.7, '#3a86c8'); for (const q of [-1.25, 1.25]) k.b.box(10.8, .5, 15.4 + q, .9, .2, .22, '#2f6fa8'); k.b.box(10.75, .57, 14.8, .55, .35, .16, sun, { rx: .3 }); k.solid(10.7, 15.4, 1.1, 2.8, 0, 1); }],
    corner: ['Corner sofa', 220, 'Room for friends, with a coffee table', k => { const c = '#f0745f', d = '#d95c49'; k.b.box(10.8, .15, 15.6, 1.1, .18, 3.4, ink).box(10.8, .3, 15.6, 1.1, .3, 3.4, c).box(10.3, .55, 15.6, .32, .55, 3.4, d).box(12, .3, 14.35, 1.5, .3, .95, c).box(12, .15, 14.35, 1.4, .18, .9, ink).box(11.5, .55, 13.98, 2.5, .5, .26, d).box(10.8, .55, 17.2, 1.1, .3, .24, d); for (const [z, q] of [[14.8, sun], [15.9, cream], [16.7, teal]]) k.b.box(10.62, .6, z, .18, .42, .46, q, { rz: .25 }); k.b.cyl(12.5, .45, 16.1, .5, .06, wood, { s: 24 }).cyl(12.5, .15, 16.1, .06, .3, ink).box(12.4, .51, 16, .34, .05, .26, teal).cyl(12.68, .51, 16.3, .06, .1, cream); k.solid(10.75, 15.6, 1.2, 3.4, 0, 1); k.solid(12, 14.3, 1.6, 1, 0, .7); k.solid(12.5, 16.1, .9, .9, 0, .5); }],
    leather: ['Leather sofa', 340, 'With a record player on the side', k => { const c = '#9a5630', d = '#7d4224'; k.b.box(10.8, .24, 15.4, 1, .32, 2.6, c); k.s.add(new THREE.CylinderGeometry(.2, .2, 2.9, 14), 10.32, .92, 15.4, d, { rx: Math.PI / 2 }); k.b.box(10.32, .24, 15.4, .3, .68, 2.9, d); for (const q of [-1.38, 1.38]) { k.b.box(10.8, .24, 15.4 + q, 1, .42, .26, d); k.s.add(new THREE.CylinderGeometry(.17, .17, 1.02, 14), 10.82, .7, 15.4 + q, d, { rz: Math.PI / 2 }); } for (const q of [-.63, .63]) k.b.box(10.85, .54, 15.4 + q, .84, .1, 1.18, '#ab6338'); for (let i = 0; i < 6; i++) k.b.ball(10.5, .78, 14.3 + i * .44, .03, sun); for (const x of [10.45, 11.2]) for (const q of [-1.3, 1.3]) k.b.box(x, .15, 15.4 + q, .09, .1, .09, ink); k.b.box(10.5, .15, 17.55, .6, .55, .6, wood).box(10.5, .7, 17.55, .52, .12, .52, ink).cyl(10.5, .82, 17.55, .2, .015, '#15181c', { s: 24 }).cyl(10.5, .83, 17.55, .06, .012, coral); k.solid(10.7, 15.4, 1.1, 3.1, 0, 1); k.solid(10.5, 17.55, .6, .6, 0, .8); }],
  }],
  rug: ['Rug', [23, 2.8, 12], [18.2, .2, 16.4], {
    sun: ['Sunny rug', 0, 'Thin but friendly', k => k.b.box(18.4, .165, 16, 5.6, .018, 3.6, '#f3e5c8').box(18.4, .167, 16, 5.3, .02, 3.3, '#ffe0a3')],
    stripe: ['Beach stripes', 50, 'Bright stripes', k => { for (let i = 0; i < 12; i++) k.b.box(15.83 + i * .467, .167, 16, .467, .02, 3.6, i % 2 ? cream : [coral, sun, teal][(i >> 1) % 3]); }],
    woven: ['Woven rug', 130, 'Big, soft and handmade', k => { [[6.4, 4.2, ink], [6.1, 3.9, coral], [5.7, 3.5, cream], [5.4, 3.2, '#2d7f82']].forEach(([w, d, c], i) => k.b.box(18.4, .165 + i * .001, 16, w, .016, d, c)); for (let i = 0; i < 11; i++) for (const q of [-1.3, 1.3]) k.b.box(15.9 + i * .5, .17, 16 + q, .22, .0155, .22, sun, { ry: Math.PI / 4 }); for (const s of [-1, 1]) for (let i = 0; i < 21; i++) k.b.box(18.4 + s * 3.27, .165, 14.1 + i * .19, .16, .008, .05, cream); }],
  }],
  light: ['Lights', [19.4, 1.5, 13.4], [14, 2.75, 18.4], {
    panel: ['Ceiling panels', 0, 'Bright enough', k => { for (const q of [13.5, 22.5]) k.g.box(q, 3.52, 17, 1.5, .08, 1.5, '#fff'); }],
    lantern: ['Paper lanterns', 90, 'Soft light at different heights', k => { [[13.3, 2.95, 18.6, .34], [14.2, 2.65, 17.7, .24], [22.4, 2.9, 17.2, .36], [23.3, 2.6, 18.1, .25], [17.6, 3, 19.6, .28]].forEach(([x, y, z, r], i) => { k.b.box(x, y, z, .015, 3.6 - y, .015, ink); k.g.ball(x, y, z, r, i % 2 ? '#ffe2b8' : '#fff6e0', { sy: .85 }); }); }],
    ring: ['Halo rings', 210, 'Hotel lobby, but yours', k => { for (const [x, z] of [[14, 18.4], [22.8, 17.4]]) [[.75, 2.95], [.5, 2.7], [.28, 2.5]].forEach(([r, y]) => { k.g.add(new THREE.TorusGeometry(r, .035, 8, 40), x, y, z, '#fff3d6', { rx: Math.PI / 2 }); for (const a of [0, 2.1, 4.2]) k.b.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, .008, 3.6 - y, .008, '#b08a3a'); }); }],
  }],
  art: ['Wall art', [15.4, 1.9, 14], [10, 1.9, 15.5], {
    sunny: ['Sunny print', 0, 'It was here already', k => frame(k, 1.6, 15.4, 1.5, 1, sun, x => k.b.box(x, 1.7, 15.2, .03, .42, .5, coral))],
    peak: ['Pine Ridge poster', 45, 'The view from the summit bell', k => frame(k, 1.45, 15.4, 1.9, 1.3, '#ffd9a8', x => { k.b.cyl(x, 2.2, 15, .2, .02, coral, { rz: Math.PI / 2, s: 24 }); [[15.9, .8, '#2d7f82'], [15, .62, ink], [15.5, .45, '#4f9238']].forEach(([z, h, c], i) => k.b.add(new THREE.CylinderGeometry(0, h, h, 4, 1).rotateY(Math.PI / 4), x + i * .004, 1.52 + h / 2, z, c, { sx: .02, sz: .72 })); })],
    gallery: ['Gallery wall', 110, 'Seven small frames', k => [[1.35, 14.3, .7, .9, coral, sun], [2.35, 14.3, .7, .6, cream, teal], [1.35, 15.15, .8, .6, teal, cream], [2.05, 15.15, .8, .95, sun, ink], [1.35, 16.05, .8, 1, cream, coral], [2.45, 16.05, .8, .5, ink, sun], [1.7, 16.8, .5, .7, '#b9dcec', coral]].forEach(([y, z, w, h, c, d], i) => frame(k, y, z, w, h, c, x => i % 2 ? k.b.box(x, y + h * .25, z, .02, h * .4, w * .45, d) : k.b.ball(x, y + h * .5, z, Math.min(w, h) * .26, d, { sx: .06 })))],
    neon: ['Neon barbell', 240, 'Glows above the sofa', k => { k.b.box(9.93, 1.5, 15.4, .05, 1.1, 2.5, '#132a33'); const n = (y, z, h, w, c) => k.g.box(9.99, y, z, .05, h, w, c); n(2.02, 15.4, .06, 1.9, '#9ffcf4'); for (const s of [-1, 1]) { n(1.75, 15.4 + s * .72, .6, .07, '#ff7aa8'); n(1.84, 15.4 + s * .87, .42, .07, '#ff7aa8'); n(1.94, 15.4 + s * 1.01, .22, .07, '#ffd86b'); } }],
  }],
  plants: ['Plants', [15.6, 1.9, 18.2], [14.3, .9, 22.6], {
    pair: ['Two house plants', 0, 'Still alive', k => { pot(k, 10.5, 12); pot(k, 14.4, 22.9); }],
    desert: ['Cactus set', 60, 'Forgets to be watered', k => { for (const [x, z, s] of [[10.5, 12, 1.1], [14.4, 22.8, 1], [14.95, 22.95, .6]]) { k.b.cyl(x, .15, z, .22 * s, .36 * s, coral, { rt: .27 * s }).cyl(x, .5 * s, z, .13 * s, .85 * s, LEAF[2], { s: 10 }).ball(x, .5 * s + .85 * s, z, .13 * s, LEAF[2]); for (const q of [-1, 1]) k.b.cyl(x + q * .2 * s, .85 * s + q * .06, z, .06 * s, .32 * s, LEAF[1], { s: 8 }).box(x + q * .13 * s, .85 * s + q * .06, z, .16 * s, .09 * s, .09 * s, LEAF[1]); k.b.ball(x, 1.48 * s, z, .06 * s, '#ff7aa8'); k.solid(x, z, .5 * s, .5 * s, 0, 1.2); } }],
    jungle: ['Indoor jungle', 140, 'Green in every corner', k => { pot(k, 10.6, 12.1, coral, 1.5, 12, .95); pot(k, 14.4, 22.8, teal, 1.25, 11, .9); pot(k, 25.3, 20.9, sun, 1.2, 10, .85); for (const [x, z] of [[10.4, 13.2], [15.1, 23], [19.2, 22.9]]) { k.b.cyl(x, 2.55, z, .16, .2, cream, { rt: .2 }).box(x, 2.7, z, .012, .9, .012, ink); for (let i = 0; i < 8; i++) k.b.box(x + Math.cos(i * .8) * .19, 2.05 - (i % 3) * .14, z + Math.sin(i * .8) * .14, .08, .62 + (i % 3) * .14, .02, LEAF[i % 3], { ry: i * .8 }); } }],
  }],
  corner: ['Window corner', [18.3, 2, 16.4], [23.6, .8, 11.9], {
    empty: ['Nothing yet', 0, 'An empty corner by the window', () => { }],
    nook: ['Reading nook', 160, 'Armchair, lamp and a pile of books', k => { k.b.box(23.4, .3, 12, 1, .28, .95, sun).box(23.4, .5, 11.6, 1, .75, .22, '#efb02c').box(22.95, .5, 12, .18, .3, .95, '#efb02c').box(23.85, .5, 12, .18, .3, .95, '#efb02c').box(23.4, .58, 11.86, .5, .42, .14, coral, { rx: -.2 }); for (const x of [23, 23.8]) for (const z of [11.7, 12.35]) k.b.box(x, .15, z, .07, .16, .07, dark); lamp(k, 24.5, 11.5); k.b.cyl(24.6, .15, 12.4, .24, .42, wood); for (let i = 0; i < 4; i++) k.b.box(24.6, .57 + i * .06, 12.4, .3, .055, .22, [coral, teal, cream, ink][i], { ry: i * .35 }); k.solid(23.4, 12, 1.1, 1.1, 0, 1); k.solid(24.6, 12, .6, 1.2, 0, 1); }],
    bag: ['Punching bag', 220, 'For the days that need one', k => { k.b.box(23.6, .15, 11.3, 1.5, .1, .5, ink).box(23.6, .15, 11.9, .3, .1, 1.5, ink).box(23.6, .15, 11.2, .14, 2.6, .14, ink).box(23.6, 2.65, 11.7, .12, .12, 1.15, ink).box(23.6, 2.05, 12.15, .02, .6, .02, '#c4cad0'); k.s.cyl(23.6, .75, 12.15, .23, 1.3, coral, { s: 20 }).cyl(23.6, 1.7, 12.15, .235, .12, cream, { s: 20 }).cyl(23.6, .95, 12.15, .235, .12, cream, { s: 20 }); k.solid(23.6, 11.8, .9, 1.3, 0, 2.6); }],
    tank: ['Aquarium', 320, 'Six fish and a tiny castle', k => { k.b.box(23.6, .15, 11.5, 2.1, .7, .7, ink).box(23.6, .85, 11.5, 2.1, .06, .7, cream).box(23.6, 1.86, 11.5, 2.1, .1, .7, ink).box(23.6, .91, 11.5, 1.96, .1, .56, '#ecd9a4'); k.g.box(23.6, .92, 11.22, 1.98, .94, .03, '#62cfe0'); for (const x of [22.6, 24.6]) k.b.box(x, .9, 11.5, .04, .98, .66, '#a9dfe8'); for (let i = 0; i < 5; i++) k.b.box(22.9 + i * .22, .98, 11.35, .05, .3 + (i % 3) * .14, .03, LEAF[i % 3]); k.b.box(24.2, 1, 11.45, .3, .24, .2, '#b7a6d9').cyl(24.1, 1.2, 11.45, .06, .22, '#a48fcf').cyl(24.32, 1.2, 11.45, .06, .16, '#a48fcf'); k.fish = [coral, sun, cream, coral, '#ff8a3d', sun].map((c, i) => { const f = new Batch(); f.ball(0, 0, 0, .07, c, { sx: 1.5, sz: .5 }).box(-.13, -.05, 0, .06, .1, .02, c); const m = f.mesh(sheen, false); k.root.add(m); return [m, 1.15 + (i * 7 % 6) * .1, 11.4 + (i % 3) * .1, i * 1.7, .3 + (i % 3) * .1]; }); k.solid(23.6, 11.5, 2.2, .8, 0, 2); }],
    rack: ['Home power rack', 450, 'A small gym of your own', k => { k.b.box(23.6, .15, 11.9, 2.2, .04, 1.9, '#2f3944'); for (const x of [23, 24.2]) { for (const z of [11.3, 12.4]) k.b.box(x, .15, z, .09, 2.35, .09, teal); k.b.box(x, 2.45, 11.85, .09, .09, 1.2, teal).box(x, .15, 11.85, .09, .09, 1.2, teal); } k.b.box(23.6, 2.45, 11.3, 1.25, .09, .09, teal).box(23.6, 2.45, 12.4, 1.25, .06, .06, '#c4cad0'); k.s.add(new THREE.CylinderGeometry(.018, .018, 2.1, 10), 23.6, 1.35, 12.5, '#c9ced4', { rz: Math.PI / 2 }); for (const s of [-1, 1]) [[.82, .22, coral], [.88, .19, sun]].forEach(([q, r, c]) => k.s.add(new THREE.CylinderGeometry(r, r, .045, 24), 23.6 + s * q, 1.35, 12.5, c, { rz: Math.PI / 2 })); k.solid(23.6, 11.9, 1.9, 1.5, 0, 2.5); }],
  }],
  shelf: ['Trophy wall', [13.4, 1.9, 18], [10, 1.6, 18.35], {
    none: ['Bare wall', 0, 'Nothing to show off yet', () => { }],
    trophy: ['Trophy shelf', 150, 'Gains a cup for every job you finish', (k, n) => { for (let i = 0; i < 2; i++) { k.b.box(10.05, 1.25 + i * .62, 18.35, .32, .05, 1.35, wood); for (let j = 0; j < 5 - i; j++) { const z = 17.83 + j * .26 + i * .13, y = 1.3 + i * .62; if (i * 5 + j < n) { const c = i * 5 + j === 8 ? coral : '#e0a92e'; k.b.box(10.05, y, z, .13, .06, .13, ink); k.s.cyl(10.05, y + .06, z, .02, .1, c).cyl(10.05, y + .15, z, .045, .14, c, { rt: .08 }); } else k.b.box(10.05, y, z, .13, .03, .13, '#d8c5a0'); } } }],
  }],
  pet: ['Pet', [18.6, 1.6, 11.7], [15.4, .4, 14.6], {
    none: ['No pet', 0, 'Quiet in here', () => { }],
    cat: ['Miso the cat', 250, 'Judges your push-ups', k => animal(k, 'cat')],
    dog: ['Biscuit the dog', 400, 'Follows you around the flat', k => animal(k, 'dog')],
  }],
};
function animal(k, kind) {
  const cat = kind === 'cat', c = cat ? '#f0a052' : '#c98f55', d = cat ? '#d97f2f' : '#fff3df', s = cat ? 1 : 1.35, a = new THREE.Group(), body = new Batch(), hd = new Batch(), tl = new Batch(), leg = new Batch();
  body.ball(0, .25, 0, .125, c, { sz: 1.75 }).ball(0, .24, .1, .115, d, { sy: .9 }).box(0, .33, .1, .2, .035, .05, coral); if (cat) for (const z of [-.12, -.03, .06]) body.box(0, .34 - Math.abs(z) * .1, z, .13, .035, .035, d);
  hd.ball(0, 0, 0, .115, c, { sy: .92 }).ball(0, -.035, .085, cat ? .05 : .062, cat ? cream : d, { sz: cat ? .8 : 1.35 }).ball(0, -.012, cat ? .125 : .165, .017, '#2a1a16'); for (const q of [-1, 1]) { hd.ball(q * .045, .025, .1, .017, '#21140f'); cat ? hd.add(new THREE.ConeGeometry(.042, .09, 4), q * .068, .115, -.01, d) : hd.box(q * .115, -.075, 0, .035, .13, .08, '#8a5a34'); }
  for (let i = 0; i < 4; i++) tl.ball(0, i * .06, -Math.sin(i * .5) * .05, .028, i === 3 ? d : c); leg.cyl(0, -.17, 0, .03, .17, c, { s: 8 }).ball(0, -.165, .015, .036, d, { sy: .7 });
  a.add(body.mesh()); const H = hd.mesh(), t = tl.mesh(); H.position.set(0, .4, .2); t.position.set(0, .29, -.21); a.add(H, t); const L = [[-.06, .13], [.06, .13], [-.06, -.13], [.06, -.13]].map(([x, z]) => { const m = leg.mesh(); m.position.set(x, .18, z); a.add(m); return m; });
  a.scale.setScalar(s); a.position.set(15.3, .172, 14.4); a.rotation.y = 1; k.root.add(a); k.pet = { a, H, t, L, x: 15.3, z: 14.4, ry: 1, ph: 0, v: 0, joy: 0, to: null, wait: 2, name: cat ? 'Miso' : 'Biscuit', kind };
}
export const first = slot => Object.keys(DECOR[slot][3])[0], priceOf = (slot, id) => DECOR[slot][3][id]?.[1] || 0;
export function homeSet(scene) {
  const kits = {}, api = { pet: null,
    set(slot, id, n = 0) {
      const o = DECOR[slot][3][id] ? id : first(slot), key = o + (slot === 'shelf' ? n : ''), old = kits[slot]; if (old?.key === key) return;
      if (old) { old.root.traverse(m => m.geometry?.dispose()); old.root.removeFromParent(); for (const q of old.box) { const i = boxes.indexOf(q); if (i >= 0) boxes.splice(i, 1); } }
      const k = kits[slot] = { key, root: new THREE.Group(), b: new Batch(), g: new Batch(), s: new Batch(), box: [], solid: (...a) => k.box.push(solid(...a)) }; DECOR[slot][3][o][3](k, n);
      for (const [q, m] of [[k.b, flat], [k.g, glow], [k.s, sheen]]) if (q.p.length) k.root.add(q.mesh(m, m !== glow && !['wall', 'floor', 'rug'].includes(slot))); scene.add(k.root); if (slot === 'pet') api.pet = k.pet || null;
    },
    // Fish swim; the pet strolls, follows the player and sits down to watch workouts
    update(dt, t, P, home, busy) {
      for (const [m, y, z, o, v] of kits.corner?.fish || []) { const q = t * v + o; m.position.set(23.6 + Math.sin(q) * .78, y + Math.sin(q * 2.3) * .03, z); m.rotation.y = Math.cos(q) > 0 ? 0 : Math.PI; }
      const p = api.pet; if (!p) return; const d = Math.hypot(P.x - p.x, P.z - p.z), cl = (v, a, b) => Math.min(b, Math.max(a, v)); let g = null; p.joy = Math.max(0, p.joy - dt);
      if (home && busy) g = [15.2, 14.2]; else if (home && d > (p.kind === 'dog' ? 1.7 : 2.8)) g = [cl(P.x, 13.6, 21.5), cl(P.z, 11.9, 18.4)]; else if (!home || d > 1.6) { p.wait -= dt; if (p.wait < 0) { p.wait = 5 + Math.random() * 7; p.to = [13.6 + Math.random() * 7.6, 12 + Math.random() * 6.2]; } g = p.to; }
      const gx = g ? g[0] - p.x : 0, gz = g ? g[1] - p.z : 0, gd = Math.hypot(gx, gz), stop = busy || !home ? .15 : g === p.to ? .2 : 1.25, go = g && gd > stop, fast = home && d > 4 ? 2.6 : 1.1; p.v += ((go ? fast : 0) - p.v) * Math.min(1, dt * 5);
      const want = go ? Math.atan2(gx, gz) : home && d < 6 ? Math.atan2(P.x - p.x, P.z - p.z) : p.ry; let a = want - p.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); p.ry += a * Math.min(1, dt * 6); if (go) { p.x += Math.sin(p.ry) * p.v * dt; p.z += Math.cos(p.ry) * p.v * dt; }
      p.ph += p.v * dt * 9; const sit = p.v < .15 ? 1 : 0; p.sit = (p.sit || 0) + (sit - (p.sit || 0)) * Math.min(1, dt * 5); p.a.position.set(p.x, .172 + Math.abs(Math.sin(p.joy * 9)) * .12 * Math.min(1, p.joy), p.z); p.a.rotation.set(-p.sit * .32, p.ry, 0, 'YXZ'); p.L.forEach((m, i) => { m.rotation.x = Math.sin(p.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .6 * Math.min(1, p.v) + (i > 1 ? -p.sit * .9 : p.sit * .32); }); p.H.rotation.set(p.sit * .3 + Math.sin(t * 1.3) * .05, Math.sin(t * .7) * .25 * p.sit, 0); p.t.rotation.set(-.5, 0, Math.sin(t * (p.kind === 'dog' || p.joy ? 13 : 2.2)) * .5);
    },
  };
  return api;
}
