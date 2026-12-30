// The character studio: creator (new game or "Edit look") and the body sheet with muscle call-outs.
import * as THREE from 'three';
import { Human, LOOKS, HAIRS, BEARDS, GROUPS, FACES, FACE_SLIDERS, PATTERNS, GEAR, TATTOOS, restOf } from './body.js';
import { Animator, idle, FLEX } from './anim.js';
import { GN, ITEMS, QUESTS, STYLE } from './data.js';

const $ = s => document.querySelector(s), cap = t => t[0].toUpperCase() + t.slice(1), pick = a => a[Math.floor(Math.random() * a.length)];
export const HAIR_M = ['short', 'spiky', 'quiff', 'buzz', 'mohawk', 'curls', 'long', 'bun', 'ponytail', 'bald'], HAIR_F = ['long', 'bob', 'twintails', 'ponytail', 'spiky', 'bun', 'curls', 'quiff', 'buzz', 'bald'];
const RANKS = [[0, 'Newcomer'], [12, 'Regular'], [25, 'Lifter'], [42, 'Athlete'], [62, 'Powerhouse'], [82, 'Legend']];
// Camera framing per view: centre height, visible height, turn of the body
const VIEW = { full: [.93, 2.3, -.32], face: [1.72, .62, -.38], hair: [1.72, .8, .62], eyes: [1.715, .4, -.22], brow: [1.73, .42, -.22], nose: [1.69, .4, -.75], mouth: [1.66, .4, -.25], top: [1.2, 1.35, -.3], chest: [1.28, 1.1, 0], back: [1.25, 1.25, Math.PI], shoulders: [1.36, 1.05, -.5], arms: [1.2, 1.2, -.75], legs: [.55, 1.45, -.35], feet: [.3, .95, -.6], core: [1.12, .95, .12], stamina: [.93, 2.3, -.32] };
const PIN = { shoulders: ['armR', -.255, 1.43, .02], arms: ['armR', -.33, 1.31, .04], legs: ['thighR', -.13, .7, .09], chest: ['chest', .1, 1.33, .13], back: ['chest', .15, 1.27, -.06], core: ['spine', .05, 1.1, .11] };
// Outfit tab: slot, label, camera, preview
const OUT = { pattern: ['Top', 'pattern', 'top', 'top'], shorts: ['Pants', 'shorts', 'legs', 'hips'], headwear: ['Head', '', 'hair', 'hair'], neckwear: ['Neck', '', 'top', 'top'], waist: ['Waist', '', 'core', 'hips'], wrists: ['Wrists', '', 'full', 'arms'], legwear: ['Knees', '', 'legs', 'legs'], kicks: ['Shoes', '', 'feet', 'feet'], tattoo: ['Tattoos', '', 'arms', 'tat'] };
const LEFT = ['shoulders', 'arms', 'legs'], RIGHT = ['chest', 'back', 'core', 'stamina'];
const POSES = ['Relax', 'Biceps', 'Crab', 'Side chest'];

export function characterScreen(ctx) {
  const st = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 60), BG = '#159a98'; st.background = new THREE.Color(BG);
  const light = (s, shadow) => { s.add(new THREE.HemisphereLight('#e6f6ff', '#b98a72', 1.25)); const k = new THREE.DirectionalLight('#fff0dc', 2.6); k.position.set(-2.4, 4.2, 4.2); s.add(k); const r = new THREE.DirectionalLight('#ffd49a', 2.4); r.position.set(3.2, 2.6, -3); s.add(r); const f = new THREE.DirectionalLight('#bfeaff', .55); f.position.set(3.5, 1.2, 3); s.add(f); if (shadow) { k.castShadow = true; k.shadow.mapSize.setScalar(2048); k.shadow.normalBias = .012; k.shadow.radius = 5; Object.assign(k.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.2, near: 1, far: 12 }); } };
  light(st, true);
  const std = (c, r = .55, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), mesh = (g, m, y = 0) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; st.add(o); return o; };
  const lathe = (pts, m, y) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 96), m, y);
  // the stage is a competition plate lying flat, with a second one standing behind
  lathe([[0, 0], [.72, 0], [.75, -.025], [.98, -.025], [1.0, 0], [1.09, 0], [1.12, -.03], [1.12, -.16], [0, -.16]], std('#ff5a4e', .5), 0); mesh(new THREE.RingGeometry(.52, .57, 96).rotateX(-Math.PI / 2), std('#fffaf0'), .003);
  const floor = mesh(new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .22 }), -.16);
  const back = new THREE.Group(); back.position.set(0, 1.12, -1.9); st.add(back); const bp = (g, c, z) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); m.position.z = z; back.add(m); };
  bp(new THREE.CircleGeometry(1.62, 96), '#ffc53d', 0); bp(new THREE.RingGeometry(1.34, 1.4, 96), '#f0a91f', .002); bp(new THREE.RingGeometry(.5, .56, 96), '#f0a91f', .002);

  // small previews are drawn with the game's own renderer in a corner of the canvas, then copied out
  const ts = new THREE.Scene(); light(ts); ts.background = new THREE.Color('#f3e5c8'); const tc = new THREE.PerspectiveCamera(20, 1, .1, 30); const ths = [], CLOSE = { face: [1.71, .37, -.3], eyes: [1.704, .16, -.12], brow: [1.732, .18, -.15], nose: [1.67, .14, -1.05], mouth: [1.63, .11, -.12] };
  function thumb(cv, look, m, view) {
    const fv = CLOSE[view], hi = fv ? 1 : 0; if (!ths[hi]) { const q = new Human({ sex: look.sex }, !!hi); ths[hi] = [q, new Animator(q)]; ts.add(q.root); } ths.forEach((q, i) => q && (q[0].root.visible = i === hi)); const [th, ta] = ths[hi], R = ctx.R, px = 132, d = R.getPixelRatio();
    th.setLook(look); th.setMuscles({ ...Object.fromEntries(GROUPS.map(g => [g, 0])), ...(m || th.build) }); ta.apply(idle(0, view === 'full' ? .1 : 0)); th.root.rotation.y = fv ? fv[2] : view === 'hair' ? .55 : view === 'tat' ? -1.05 : -.3; const [y, h] = { full: [.97, 2.15], body: [1.08, 1.42], hair: [1.7, .68], beard: [1.67, .5], top: [1.24, .82], hips: [.93, .74], legs: [.36, .8], feet: [.12, .42], tat: [1.2, .62], arms: [1.08, .9] }[view] || fv; const s = th.root.scale.x;
    const q = h / (2 * Math.tan(tc.fov * Math.PI / 360)); const lx = fv && view !== 'face' ? Math.sin(fv[2]) * .116 : 0; tc.position.set(lx, y * s + (fv ? .01 : .04), q + (fv ? .09 : 0)); tc.lookAt(lx, y * s, 0); tc.updateMatrixWorld();
    const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setScissorTest(true); R.setViewport(0, 0, px, px); R.setScissor(0, 0, px, px); R.render(ts, tc); R.setScissorTest(false); R.setViewport(0, 0, ctx.vw(), ctx.vh()); R.shadowMap.autoUpdate = sh;
    const c = R.domElement; cv.width = cv.height = px * 1.5; cv.getContext('2d').drawImage(c, 0, c.height - px * d, px * d, px * d, 0, 0, cv.width, cv.height);
  }

  let kind = null, tab = 'Body', part = 'face', sel = null, cmp = 1, pose = 0, rot = -.32, rotT = -.32, cy = .93, ch = 2.3, d0 = 0, cx = 0, oy = 0, t = 0, jobs = [], onDone = null, first = false;
  const el = $('#char'), view = () => kind === 'make' ? { Body: 'full', Face: FACES[part] ? part : 'face', Hair: 'hair', Outfit: OUT[part]?.[2] || 'full' }[tab] : sel || 'full';
  const aim = () => { rotT = VIEW[view()][2]; rot = Math.atan2(Math.sin(rot - rotT), Math.cos(rot - rotT)) + rotT; };

  // ---------- creator ----------
  // Paid styles can be tried on; they stay only if they are bought
  const cost = (k, v) => ctx.S.own[`${k}:${v}`] || k === 'kicks' && v === 'cloud' && ctx.S.own.runners ? 0 : STYLE[k]?.[v] || 0, tag = (k, v) => cost(k, v) ? `<em class="pr">$${cost(k, v)}</em>` : '';
  const tried = () => Object.keys(ctx.trial).map(k => [k, ctx.S.look[k], cost(k, ctx.S.look[k])]).filter(q => q[2]);
  const nameOf = (k, v) => ({ shirt: 'Shirt colour', hairColor: 'Hair dye' })[k] || `${cap(v)} ${({ pattern: 'top', kicks: 'shoes', tattoo: 'tattoo', wrists: '', headwear: '', neckwear: '', waist: '', legwear: '' })[k]}`.trim();
  function buyBar() { const e = $('#buy'); if (!e) return; const q = tried(), sum = q.reduce((a, b) => a + b[2], 0), lack = sum - ctx.S.money; e.hidden = !q.length; e.innerHTML = q.length ? `<div><b>Trying on: ${q.map(x => nameOf(x[0], x[1]).toLowerCase()).join(', ')}</b><span>${lack > 0 ? `You need $${lack} more. Jobs around town pay.` : `You have $${ctx.S.money}. Not bought means not kept.`}</span></div><button data-do="buy" ${lack > 0 ? 'disabled' : ''}>Buy $${sum}</button>` : ''; }
  function undo() { for (const k of Object.keys(ctx.trial)) { ctx.S.look[k] = ctx.trial[k]; delete ctx.trial[k]; } }
  const tile = (k, v, name, look, m, vw, on) => { jobs.push([`${k}-${v}`, look, m, vw]); return `<button class="tile ${on ? 'on' : ''}" data-set="${k}" data-v="${v}"><canvas data-th="${k}-${v}"></canvas><span>${name}</span>${tag(k, v)}</button>`; };
  // Weight and height shape the body; typing must not redraw the panel, so only the numbers and the body change
  const imp = () => ctx.S.unit === 'lb', kgOut = kg => imp() ? Math.round(kg * 2.20462) : Math.round(kg * 10) / 10;
  function measure() {
    const L = ctx.S.look, inch = Math.round(L.cm / 2.54), num = (k, v, u, name, st = 1) => `<input type="number" inputmode="decimal" step="${st}" value="${v}" data-m="${k}" aria-label="${name}"><span>${u}</span>`, row = (k, name, body, a, b, v) => `<div class="meas"><button data-step="${k}" data-d="-1" aria-label="Less">-</button><div><b>${name}</b>${body}</div><button data-step="${k}" data-d="1" aria-label="More">+</button></div><input class="mr" type="range" min="${a}" max="${b}" step="1" value="${v}" data-m="${k}-range" aria-label="${name}">`;
    return `<div class="seg un" role="group" aria-label="Units">${[['kg', 'kg, cm'], ['lb', 'lb, ft']].map(([k, n]) => `<button class="${(ctx.S.unit || 'kg') === k ? 'on' : ''}" data-unit="${k}">${n}</button>`).join('')}</div>`
      + row('kg', 'Weight', num('kg', kgOut(L.kg), imp() ? 'lb' : 'kg', 'Weight', imp() ? 1 : .1), 35, 160, L.kg) + row('cm', 'Height', imp() ? num('ft', Math.floor(inch / 12), 'ft', 'Feet') + num('in', inch % 12, 'in', 'Inches') : num('cm', Math.round(L.cm), 'cm', 'Height'), 130, 210, L.cm) + '<p class="note">Your character takes this shape, then changes as you train and update your weight. Both numbers stay in your save.</p>';
  }
  function setMeasure(k, v, src) {
    const L = ctx.S.look; if (!isFinite(v)) return; if (k === 'kg') { L.kg = Math.round(Math.min(250, Math.max(30, v)) * 100) / 100; L.own = 1; } else L.cm = Math.round(Math.min(220, Math.max(120, v)) * 10) / 10;
    const inch = Math.round(L.cm / 2.54), now = { kg: kgOut(L.kg), cm: Math.round(L.cm), ft: Math.floor(inch / 12), in: inch % 12, 'kg-range': L.kg, 'cm-range': L.cm }; el.querySelectorAll('[data-m]').forEach(e => { if (e !== src) e.value = now[e.dataset.m]; }); ctx.dress();
  }
  const readMeasure = e => { const m = e.dataset.m, v = parseFloat(e.value), q = k => parseFloat(el.querySelector(`[data-m="${k}"]`)?.value) || 0; if (m === 'kg') { const kg = imp() ? v / 2.20462 : v; return ['kg', kg]; } if (m === 'kg-range') return ['kg', v]; if (m === 'ft' || m === 'in') return ['cm', (q('ft') * 12 + q('in')) * 2.54]; return ['cm', v]; };
  function make() {
    const S = ctx.S, L = S.look, f = L.sex === 'f'; jobs = [];
    const sw = (k, list, name) => `<h3>${name}</h3><div class="sws">${list.map(c => `<button class="sw ${L[k] === c ? 'on' : ''}" style="background:${c}" data-set="${k}" data-v="${c}" aria-label="${name} ${c}${cost(k, c) ? `, $${cost(k, c)}` : ''}">${tag(k, c)}</button>`).join('')}</div>`;
    const seg = (k, list, name, names) => `<h3>${name}</h3><div class="seg">${list.map((v, i) => `<button class="${L[k] === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${names?.[i] || cap(String(v))}</button>`).join('')}</div>`;
    const look = o => ctx.lookOf({ look: o });
    const pages = {
      Body: () => seg('sex', ['m', 'f'], 'Sex', ['Male', 'Female']) + measure() + sw('skin', LOOKS.skins, 'Skin'),
      Face: () => {
        const parts = [['face', 'Shape'], ['eyes', 'Eyes'], ['brow', 'Brows'], ['nose', 'Nose'], ['mouth', 'Mouth'], ...(f ? [] : [['beard', 'Beard']])]; if (!parts.some(([k]) => k === part)) part = 'face';
        const vars = part === 'beard' ? BEARDS : Object.keys(FACES[part]), cur = L[part] || vars[0], range = (k, a, b) => `<label class="rng"><span>${a}</span><input type="range" min="-100" max="100" step="5" value="${(L[k] || 0) * 100}" data-range="${k}" aria-label="${a} to ${b}"><span>${b}</span></label>`;
        return `<div class="seg parts">${parts.map(([k, n]) => `<button class="${k === part ? 'on' : ''}" data-part="${k}">${n}</button>`).join('')}</div><div class="tiles">${vars.map(v => tile(part, v, cap(v), look({ [part]: v, cm: 175, ...(part === 'mouth' || part === 'face' ? { beard: 'none' } : {}) }), {}, part, cur === v)).join('')}</div>`
          + ({ eyes: range('eyeSize', 'Small', 'Large') + range('eyeGap', 'Close', 'Apart') + sw('eye', LOOKS.eyes, 'Eye colour'), nose: range('noseSize', 'Small', 'Large'), mouth: range('mouthSize', 'Small', 'Large'), face: sw('skin', LOOKS.skins, 'Skin'), brow: sw('hairColor', LOOKS.hairs, 'Colour'), beard: sw('hairColor', LOOKS.hairs, 'Colour') })[part];
      },
      Hair: () => `<h3>Style</h3><div class="tiles">${(f ? HAIR_F : HAIR_M).map(h => tile('hair', h, cap(h), look({ hair: h, cm: 175 }), {}, 'hair', L.hair === h)).join('')}</div>` + sw('hairColor', LOOKS.hairs, 'Colour'),
      Outfit: () => {
        if (!OUT[part]) part = 'pattern'; L.accent ||= LOOKS.accents[0]; const bar = `<div class="seg parts">${Object.entries(OUT).map(([k, o]) => `<button class="${k === part ? 'on' : ''}" data-part="${k}">${o[0]}</button>`).join('')}</div>`, tiles = (k, list, vw) => `<div class="tiles">${list.map(v => tile(k, v, cap(v), look({ [k]: v, cm: 175 }), {}, vw, (L[k] || list[0]) === v)).join('')}</div>`, acc = sw('accent', LOOKS.accents, 'Second colour');
        if (part === 'pattern') return bar + (S.top === 3 || S.top === 4 ? '<p class="note">Patterns show on the T-shirt, tank and stringer.</p>' : '') + tiles('pattern', PATTERNS, 'top') + sw('shirt', LOOKS.shirts, 'Colour') + acc;
        if (part === 'shorts') return bar + (f ? seg('tights', [0, 1], 'Style', ['Shorts', 'Leggings']) : '') + sw('shorts', LOOKS.shorts, 'Colour') + acc;
        if (part === 'tattoo') return bar + '<p class="note">Tattoos sit on your skin, so sleeves cover part of them.</p>' + tiles('tattoo', TATTOOS, 'tat');
        if (part === 'kicks') return bar + tiles('kicks', Object.keys(LOOKS.kicks), 'feet');
        return bar + tiles(part, GEAR[part], OUT[part][3]) + acc;
      },
    };
    const keep = $('#opts')?.scrollTop || 0;
    el.innerHTML = `<div id="side"><header>${first ? '<h1>Iron Bay</h1><p>Train for real. Your character grows with every set you do.</p>' : '<h2>Edit look</h2>'}</header>
      <nav class="tabs">${Object.keys(pages).map(p => `<button class="${p === tab ? 'on' : ''}" data-tab="${p}">${p}</button>`).join('')}</nav><div id="opts">${pages[tab]()}</div><div id="buy" hidden></div>
      <footer><button class="big" data-do="done" id="play">${first ? (ctx.saved ? 'Continue' : 'Play') : 'Save look'}</button><button data-do="dice">Surprise me</button>${first && ctx.saved ? `<button data-do="fresh">${sure ? 'Erase save?' : 'Start over'}</button>` : ''}</footer></div><p class="hint">Drag to turn</p>`;
    $('#opts').scrollTop = keep; buyBar();
  }
  let sure = false;
  function dice() { undo(); const free = (k, l) => l.filter(v => !cost(k, v)); const L = ctx.S.look, f = Math.random() < .5; Object.assign(L, { sex: f ? 'f' : 'm', skin: pick(LOOKS.skins), eye: pick(LOOKS.eyes), hair: pick(f ? HAIR_F : HAIR_M), hairColor: pick(free('hairColor', LOOKS.hairs)), beard: f ? 'none' : pick(BEARDS), shirt: pick(free('shirt', LOOKS.shirts)), shorts: pick(LOOKS.shorts), tights: pick([0, 1]) }); for (const k in FACES) L[k] = pick(Object.keys(FACES[k])); L.pattern = pick(free('pattern', PATTERNS)); L.accent = pick(LOOKS.accents); for (const k in GEAR) L[k] = Math.random() < .45 ? pick(free(k, GEAR[k])) : 'none'; for (const k of FACE_SLIDERS) L[k] = Math.round((Math.random() * 1.2 - .6) * 20) / 20; }
  function set(k, v) { const L = ctx.S.look; if (cost(k, v)) { if (!(k in ctx.trial)) ctx.trial[k] = L[k]; } else delete ctx.trial[k]; L[k] = k === 'tights' ? +v : v; if (k === 'sex') { L.beard = 'none'; const h = v === 'f' ? HAIR_F : HAIR_M; if (!h.includes(L.hair)) L.hair = h[0]; } }

  // ---------- body sheet ----------
  function info(g) {
    const v = ctx.S.mus[g], q = QUESTS.filter(q => !ctx.S.done[q.id] && q.need[g] > v)[0], so = ctx.S.sore[g] || 0;
    return [so >= 4 ? 'Sore from your last sets. Give it a day.' : so ? 'Trained recently. Still grows, a little slower.' : 'Fresh. Press T in town to train it for real.', q ? `"${q.n}" needs ${q.need[g]}.` : ''].filter(Boolean).map(t => `<span>${t}</span>`).join('');
  }
  const callout = g => { const v = ctx.S.mus[g], so = ctx.S.sore[g] || 0, gain = v - 5; return `<button class="co ${sel === g ? 'on' : ''}" data-g="${g}"><b>${GN[g]}</b><em>${v.toFixed(0)}</em><i class="g"><u style="transform:scaleX(${v / 100})"></u></i><small>${gain >= .5 ? `+${gain.toFixed(0)} since day 1` : 'Not trained yet'}${so >= 4 ? ', sore' : ''}</small>${sel === g ? `<div class="more">${info(g)}</div>` : ''}</button>`; };
  function sheet() {
    const S = ctx.S, p = ctx.power(), rank = RANKS.filter(r => p >= r[0]).pop(), next = RANKS.find(r => p < r[0]); jobs = [];
    const tops = [['tee', { n: 'T-shirt', top: 0 }], ...Object.entries(ITEMS).filter(([, i]) => i.top !== undefined)], extra = Object.entries(ITEMS).filter(([, i]) => i.extra), m = ctx.muscles(1);
    const keep = $('#ward')?.scrollLeft || 0;
    el.innerHTML = `<header id="rank"><h2>${rank[1]}</h2><p>Power ${p.toFixed(0)}${next ? `, ${next[1]} at ${next[0]}` : ''}</p>${sel ? `<div class="tip">${info(sel)}</div>` : ''}</header><svg id="lines"></svg><div class="col l">${LEFT.map(callout).join('')}</div><div class="col r">${RIGHT.map(callout).join('')}</div>
      <div id="deck"><div class="cmp"><label for="cmp"><span>Day 1</span><span>Today</span></label><input type="range" id="cmp" min="0" max="100" value="${cmp * 100}" aria-label="Compare day 1 with today"><div class="seg">${POSES.map((n, i) => `<button class="${pose === i ? 'on' : ''}" data-pose="${i}">${n}</button>`).join('')}</div></div>
      <div id="ward" class="tiles">${tops.map(([k, i]) => { const own = k === 'tee' || S.own[k]; jobs.push([`top-${i.top}`, ctx.lookOf({ top: i.top, look: { cm: 175 } }), m, 'top']); return `<button class="tile ${S.top === i.top ? 'on' : ''}" data-top="${i.top}" ${own ? '' : 'disabled'}><canvas data-th="top-${i.top}"></canvas><span>${i.n.replace(' top', '')}${own ? '' : `<br>$${i.price}`}</span></button>`; }).join('')}${extra.map(([k, i]) => { const own = S.own[k]; jobs.push([`ex-${k}`, ctx.lookOf({ extra: { [i.extra]: true }, look: { cm: 175 } }), m, i.extra === 'band' ? 'hair' : 'full']); return `<button class="tile ${S.extra[i.extra] ? 'on' : ''}" data-extra="${i.extra}" ${own ? '' : 'disabled'}><canvas data-th="ex-${k}"></canvas><span>${i.n.replace(' top', '')}${own ? '' : i.price ? `<br>$${i.price}` : '<br>Win the final'}</span></button>`; }).join('')}</div>
      <div class="go"><button class="big" data-do="back">Back to town</button><button data-do="edit">Edit look</button></div></div>`;
    $('#ward').scrollLeft = keep; $('#cmp').addEventListener('input', e => cmp = e.target.value / 100);
  }
  const draw = () => kind === 'make' ? make() : sheet();

  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled || !ctx.hero) return; const D = b.dataset; ctx.click();
    if (D.unit) { ctx.S.unit = D.unit; make(); } else if (D.step) { const L = ctx.S.look, i = imp(); setMeasure(D.step, D.step === 'kg' ? i ? (Math.round(L.kg * 2.20462) + +D.d) / 2.20462 : L.kg + D.d * .5 : i ? (Math.round(L.cm / 2.54) + +D.d) * 2.54 : Math.round(L.cm) + +D.d); }
    else if (D.set) { set(D.set, D.v); ctx.dress(); if (b.matches('.tile')) el.querySelectorAll(`.tile[data-set=${D.set}]`).forEach(q => q.classList.toggle('on', q === b)); else make(); buyBar(); } else if (D.part) { part = D.part; aim(); make(); } else if (D.tab) { tab = D.tab; aim(); make(); $('#opts').scrollTop = 0; }
    else if (D.g) { sel = sel === D.g ? null : D.g; aim(); sheet(); } else if (D.pose) { pose = +D.pose; sheet(); } else if (D.top) { ctx.S.top = +D.top; ctx.dress(); sheet(); } else if (D.extra) { ctx.S.extra[D.extra] = !ctx.S.extra[D.extra]; ctx.dress(); sheet(); }
    else if (D.do === 'buy') { for (const [k, v, c] of tried()) if (ctx.S.money >= c) { ctx.S.money -= c; ctx.S.own[`${k}:${v}`] = 1; delete ctx.trial[k]; } ctx.paid(); make(); } else if (D.do === 'dice') { dice(); ctx.dress(); make(); } else if (D.do === 'fresh') { if (!sure) { sure = true; make(); } else { undo(); ctx.fresh(); } } else if (D.do === 'done') { undo(); ctx.dress(); if (first) ctx.play(); else { ctx.weigh(); ctx.save(); api.open('body'); } } else if (D.do === 'back') ctx.back(); else if (D.do === 'edit') api.open('make');
  });

  // half-typed numbers such as the 7 of 72 wait until they make sense
  el.addEventListener('input', e => { if (e.target.dataset.m) { const [k, v] = readMeasure(e.target); if (k === 'kg' ? v >= 30 && v <= 250 : v >= 120 && v <= 220) setMeasure(k, v, e.target); } });
  el.addEventListener('change', e => { if (e.target.dataset.m) setMeasure(...readMeasure(e.target)); });
  el.addEventListener('input', e => { const k = e.target.dataset.range; if (k) { ctx.S.look[k] = e.target.value / 100; ctx.dress(); } });

  // where the character may stand on screen, in pixels
  function stage() {
    const w = ctx.vw(), h = ctx.vh(), nar = w <= 760; if (kind === 'make') { const r = $('#side')?.getBoundingClientRect(); return nar ? [0, 8, w, (r?.top || h * .45) - 4] : [r?.right || 430, 20, w, h - 20]; }
    const dk = $('#deck')?.getBoundingClientRect(), gr = $('.col.l')?.getBoundingClientRect(); if (!nar && h <= 560) { const d = $('#deck').getBoundingClientRect(); return [gr.width * 2 + 24, 8, d.left, h - 8]; } return nar ? [0, $('#rank').getBoundingClientRect().bottom + 8, w, (gr?.top || h * .5) - 6] : [220, 24, w - 220, (dk?.top || h - 150) - 14];
  }
  const v = new THREE.Vector3(), NS = 'http://www.w3.org/2000/svg';
  function lines() {
    const s = $('#lines'); if (!s) return; if (ctx.vw() <= 760 || ctx.vh() <= 560) { s.innerHTML = ''; return; } let out = '';
    for (const g of [...LEFT, ...RIGHT]) { const p = PIN[g]; if (!p || sel && sel !== g) continue; const r = document.querySelector(`[data-g="${g}"]`).getBoundingClientRect(), side = LEFT.includes(g); v.set(p[1], p[2], p[3]).sub(restOf(p[0])); ctx.hero.b(p[0]).localToWorld(v).project(cam); const x = (v.x * .5 + .5) * ctx.vw(), y = (-v.y * .5 + .5) * ctx.vh(), x0 = side ? r.right : r.left, y0 = r.top + 24, xm = x0 + (side ? 26 : -26); out += `<path d="M${x0} ${y0}H${xm}L${x.toFixed(1)} ${y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`; } s.innerHTML = out;
  }
  const api = {
    get active() { return !!kind; }, get kind() { return kind; },
    loading(p) { const b = $('#play'); if (b) b.textContent = `Loading ${Math.round(p * 100)}%`; },
    open(k, isFirst, at) { if (at) { tab = at; if (at === 'Outfit' && !OUT[part]) part = 'pattern'; } first = !!isFirst; if (!kind) { st.add(ctx.hero.root); d0 = 0; } kind = k; sel = null; cmp = 1; pose = 0; el.className = k; el.hidden = false; aim(); rot = rotT; ctx.dress(); draw(); },
    close() { undo(); kind = null; el.hidden = true; el.innerHTML = ''; },
    drag(dx) { rot += dx * .009; rotT = rot; },
    step(dt, render) {
      t += dt; const h = ctx.hero, V = VIEW[view()], s = h.root.scale.x, a = Math.min(1, dt * 6); if (dt) rot += (rotT - rot) * a; h.root.position.set(0, 0, 0); h.root.rotation.y = rot;
      h.setMuscles(ctx.muscles(kind === 'body' ? cmp : 1)); h.u.uPump.value = 0; const fx = kind === 'body' ? pose : 0; ctx.an.set('studio' + fx + (sel || ''), .45); h.setFist(fx > 0); h.blink(dt); const p = fx ? FLEX[fx - 1](t) : idle(t, h.bulk); if (kind === 'make' && (tab === 'Face' || tab === 'Hair')) { p.head = [0, 0, 0]; p.chest = [0, 0, 0]; } ctx.an.apply(p, dt);
      const [x0, y0, x1, y1] = stage(), W = ctx.vw(), H = ctx.vh(), rh = y1 - y0, rw = x1 - x0, tan = Math.tan(cam.fov * Math.PI / 360), hgt = V[1] * (s > 1 ? s : 1), D = (V[1] < .4 ? .1 : 0) + Math.max(hgt * H / (rh * 2 * tan), hgt * .62 * H / (rw * 2 * tan)), CX = W / 2 - (x0 + x1) / 2, OY = H / 2 - (y0 + y1) / 2, k = d0 ? a : 1;
      d0 += (D - d0) * k || 0; if (k === 1) d0 = D; cy += (V[0] * s - cy) * k; cx += (CX - cx) * k; oy += (OY - oy) * k; cam.aspect = W / H; cam.position.set(0, cy + (V[1] > 1 ? .12 : V[1] < .4 ? .005 : .02), d0); cam.lookAt(0, cy, 0); cam.setViewOffset(W, H, cx, oy, W, H); cam.updateMatrixWorld();
      if (!render) return; if (kind === 'body') lines();
      if (jobs.length) { const j = jobs; jobs = []; for (const [id, look, m, vw] of j) { const c = el.querySelector(`[data-th="${id}"]`); if (c) thumb(c, look, m, vw); } } ctx.R.render(st, cam);
    },
  };
  return api;
}
