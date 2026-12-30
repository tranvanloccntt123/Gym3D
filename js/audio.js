// Tiny synth: no audio files needed.
let ac, out, on = true;
export const audio = {
  start() { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination); } catch { } ac?.resume?.(); },
  mute(v) { on = !v; if (out) out.gain.value = on ? .5 : 0; },
};
const tone = (f, d, type = 'sine', v = .2, at = 0, to) => { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); };
let nb; const noise = (d, f, v = .2, q = 1) => { if (!ac) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d); };
export const sfx = {
  water: () => { noise(.35, 1500, .16); noise(.5, 700, .1); }, meow: k => { tone(620, .16, 'sawtooth', .05 * k, 0, 880); tone(880, .3, 'sawtooth', .05 * k, .15, 520); }, bark: () => { tone(330, .09, 'square', .08, 0, 180); tone(300, .1, 'square', .08, .17, 160); },
  siren: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 620 : 820, .3, 'triangle', .1, i * .3); },
  step: r => noise(.07, r ? 420 : 300, .09), perfect: n => { tone(520 * 2 ** (n / 12), .22, 'triangle', .22); tone(780 * 2 ** (n / 12), .3, 'sine', .14, .05); }, good: () => tone(440, .16, 'triangle', .18), miss: () => tone(170, .25, 'sawtooth', .1, 0, 90),
  clank: () => { noise(.12, 2400, .16, 4); tone(310, .16, 'square', .04); }, cash: () => { tone(880, .09, 'square', .07); tone(1320, .2, 'square', .07, .08); }, eat: () => { noise(.08, 900, .2); setTimeout(() => noise(.09, 700, .2), 130); }, ui: () => tone(620, .05, 'triangle', .08),
  win: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, .35, 'triangle', .18, i * .11); tone(f / 2, .35, 'sine', .12, i * .11); }), check: () => { tone(660, .1, 'triangle', .18); tone(990, .2, 'triangle', .18, .09); }, fail: () => { tone(300, .25, 'triangle', .18); tone(220, .4, 'triangle', .18, .2); }, bell: () => { for (const [f, v] of [[440, .3], [886, .18], [1320, .1]]) tone(f, 2.6, 'sine', v); }, jump: () => tone(260, .14, 'sine', .1, 0, 420), sleep: () => [392, 330, 262].forEach((f, i) => tone(f, .7, 'sine', .14, i * .3)), grind: () => noise(.18, 160, .22),
};
