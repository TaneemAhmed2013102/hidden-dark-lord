/* All sounds are made here in code; there are no audio files.
   Sound.scene(name) belongs to the animation on screen and stops with it. Sound.ui(name) always finishes.
   Nothing here may give away a secret: role cards, votes, duel picks and Lupin's choice all sound the same or stay silent. */

const Sound = (() => {
  let ac, master, echo, sceneOut = null, out = null, noiseBuf, btn;
  let muted = localStorage.getItem('hdl-muted') === '1';
  const BOARD = location.pathname.startsWith('/board');
  const LEVEL = BOARD ? .9 : .6;  // ten phones play together, so each one is quieter than the board

  /* ------------------------------------------------------------ the desk */
  function build(ctx) {
    ac = ctx;
    const squash = ac.createDynamicsCompressor();
    squash.connect(ac.destination);
    master = ac.createGain(); master.gain.value = muted ? 0 : LEVEL; master.connect(squash);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a stone hall: fading noise as the echo
    const n = ac.sampleRate * 2.2 | 0, hall = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const h = hall.getChannelData(c); for (let i = 0; i < n; i++) h[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    const conv = ac.createConvolver(); conv.buffer = hall;
    echo = ac.createGain(); echo.gain.value = .32; echo.connect(conv); conv.connect(master);
  }

  function bus(vol = 1) {
    const g = ac.createGain(); g.gain.value = vol; g.connect(master); g.connect(echo);
    return g;
  }

  /* ---------------------------------------------------------- instruments */
  function env(v, at, a, d) {
    const g = ac.createGain(), t = ac.currentTime + at;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(d, a + .02));
    g.connect(out);
    return [g, t];
  }
  /** One note: f = pitch, to = pitch it slides to, d = length, v = volume, a = fade in, wob = wobble. */
  function tone({ f, to, d = .5, v = .15, at = 0, a = .008, type = 'sine', wob = 0, rate = 6 }) {
    const [g, t] = env(v, at, a, d), o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    if (wob) { const l = ac.createOscillator(), k = ac.createGain(); l.frequency.value = rate; k.gain.value = wob; l.connect(k); k.connect(o.frequency); l.start(t); l.stop(t + d); }
    o.connect(g); o.start(t); o.stop(t + d + .05);
  }
  /** Filtered hiss: wind, paper, fire, breath. */
  function hiss({ f = 1000, to, d = .4, v = .2, at = 0, a = .02, q = 1, type = 'bandpass' }) {
    const [g, t] = env(v, at, a, d), s = ac.createBufferSource(), k = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; k.type = type; k.Q.value = q;
    k.frequency.setValueAtTime(f, t); if (to) k.frequency.exponentialRampToValueAtTime(to, t + d);
    s.connect(k); k.connect(g); s.start(t, Math.random() * 2); s.stop(t + d + .05);
  }
  const bell = (f, v = .12, at = 0, d = 2.2) => [[1, 1], [2, .5], [2.76, .35], [5.4, .16]].forEach(([m, k]) => tone({ f: f * m, v: v * k, at, d: d / Math.sqrt(m) }));
  const chord = (fs, o = {}) => fs.forEach((f, i) => { tone({ type: 'triangle', f, d: 2, v: .07, a: .3, ...o }); tone({ type: 'triangle', f: f * 1.004, d: 2, v: .05, a: .3, ...o }); });
  const horn = (f, at = 0, d = .5, v = .09) => { tone({ type: 'sawtooth', f, at, d, v: v * .45, a: .05 }); tone({ type: 'triangle', f, at, d, v, a: .04 }); tone({ f: f / 2, at, d, v: v * .7, a: .04 }); };
  const boom = (at = 0, v = .5, f = 110) => { tone({ f, to: 32, d: 1.1, v, at }); hiss({ f: 220, to: 60, d: .9, v: v * .6, at, type: 'lowpass' }); };
  const zap = (at = 0, v = .16, f = 2200) => { tone({ type: 'sawtooth', f, to: 90, d: .38, v: v * .6, at, wob: 260, rate: 38 }); hiss({ f: 3400, to: 500, d: .42, v, at, q: 2, a: .004 }); };
  const sparkle = (at = 0, n = 8, v = .05, up = true) => { for (let i = 0; i < n; i++) tone({ f: [1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520][up ? i % 8 : 7 - i % 8] * (i > 7 ? 1.5 : 1), d: .55, v, at: at + i * .06 }); };
  const paper = (at = 0, v = .13) => { for (let i = 0; i < 5; i++) hiss({ f: 2200 + Math.random() * 3000, d: .09 + Math.random() * .1, v: v * (.5 + Math.random() * .5), at: at + i * .07, q: .8 }); };
  const breath = (at = 0, d = 2.4, v = .2) => { hiss({ f: 260, to: 900, d: d * .6, v, at, a: d * .3, q: 3 }); hiss({ f: 900, to: 180, d: d * .7, v: v * .9, at: at + d * .5, a: d * .2, q: 3 }); tone({ f: 70, to: 52, d, v: v * .5, at, a: d * .3 }); };
  const thunder = (at = 0, v = .5) => { hiss({ f: 2600, to: 200, d: .3, v: v * .6, at, a: .003 }); for (let i = 0; i < 4; i++) hiss({ f: 170 - i * 22, to: 45, d: 1.6, v: v * (1 - i * .2), at: at + .06 + i * .27, a: .06, type: 'lowpass' }); };
  const steps = (at, n, gap) => { for (let i = 0; i < n; i++) { tone({ f: i % 2 ? 92 : 108, to: 50, d: .13, v: .28, at: at + i * gap }); hiss({ f: 900, d: .06, v: .08, at: at + i * gap }); } };
  const hoot = (at = 0, v = .12) => [[0, .22], [.34, .14], [.5, .5]].forEach(([t, d]) => tone({ f: 390, to: 345, d, v, at: at + t, a: .05, wob: 7, rate: 11 }));
  const seal = at => { boom(at, .34, 160); hiss({ f: 500, d: .12, v: .25, at, a: .003 }); };
  const crack = at => { for (let i = 0; i < 7; i++) hiss({ f: 5200 - i * 560, d: .05 + i * .02, v: .34, at: at + i * .028, a: .001, q: .6 }); };
  const bubbles = (at, n) => { for (let i = 0; i < n; i++) { const f = 260 + Math.random() * 500; tone({ f, to: f * 1.9, d: .11, v: .1, at: at + i * .13 + Math.random() * .06 }); } };

  /* ---------------------------------------------------------- animations */
  const SCENES = {
    start() { paper(.1); seal(1.1); paper(1.5); [392, 494, 587, 784].forEach((f, i) => bell(f, .07, 2 + i * .22, 1.6)); },
    act1() { [0, .9, 1.8].forEach(t => bell(196, .2, t, 3)); sparkle(.6, 8); for (let i = 0; i < 4; i++) { hiss({ f: 600, to: 2600, d: .5, v: .06, at: .3 + i * .6 }); hiss({ f: 1500, to: 300, d: .5, v: .13, at: .8 + i * .6, a: .003 }); } },
    act2() { breath(0, 2.6, .26); chord([110, 131, 165], { d: 3.6, v: .08, a: 1 }); sparkle(1, 6, .025, false); },
    act3() { [0.5, 1.3, 2.2].forEach(t => thunder(t - .02, .45)); chord([73, 110, 117], { d: 3.6, v: .11, a: .4, type: 'sawtooth' }); },
    votes({ n = 5, passed }) { for (let i = 0; i < n; i++) { tone({ f: 520 + i * 35, d: .1, v: .12, at: .5 + i * .14 }); hiss({ f: 2400, d: .05, v: .1, at: .5 + i * .14 }); }
      const t = .7 + n * .14; if (passed) { [523, 659, 784].forEach(f => bell(f, .1, t, 2)); hiss({ f: 900, to: 5000, d: .8, v: .08, at: t }); } else { boom(t, .35); chord([98, 117, 139], { at: t, d: 1.7, v: .08, a: .03 }); } },
    ward() { paper(.2); seal(1.75); chord([294, 370, 440, 587], { at: 2.2, d: 2.4, v: .07, a: .5 }); sparkle(2.35, 14, .045); hiss({ f: 500, to: 4500, d: 1.6, v: .07, at: 2.2, a: .6 }); bell(1175, .07, 2.8); },
    curse() {
      // dread: a low cluster swells, a heart beats faster, something whispers
      [36.7, 38.9, 55, 58.3].forEach(f => tone({ type: 'sawtooth', f, to: f * 1.12, d: 2.5, v: .075, a: 1.6 }));
      [.2, .85, 1.35, 1.72, 2].forEach((t, i) => { tone({ f: 66, to: 34, d: .2, v: .34 + i * .05, at: t, a: .004 }); tone({ f: 58, to: 32, d: .18, v: .24 + i * .04, at: t + .15, a: .004 }); });
      [[.55, 760, 1250], [.78, 720, 1150], [.98, 800, 1300], [1.28, 480, 1900], [1.5, 740, 1200], [1.72, 620, 1050]].forEach(([t, a, b]) => {  // "a-va-da ke-da-vra"
        [a, b, 2700].forEach((f, k) => hiss({ f, d: .2, v: [.34, .24, .12][k], at: t, a: .05, q: 9 })); });
      seal(1.75); hiss({ f: 200, to: 5200, d: .55, v: .2, at: 1.72, a: .5 });
      // the strike
      [0, .1, .22].forEach((t, i) => zap(2.33 + t, .36 - i * .08, 3400 - i * 700));
      boom(2.35, .8, 95); boom(2.62, .5, 60); crack(2.34);
      // a scream that falls away into the dark
      [[880, 1], [932, .8], [1245, .5], [1319, .4]].forEach(([f, k]) => tone({ type: 'sawtooth', f: f * 1.25, to: f * .13, d: 4.2, v: .13 * k, at: 2.4, a: .05, wob: 80, rate: 13 }));
      [900, 1500, 2900].forEach((f, k) => hiss({ f: f * 1.2, to: f * .22, d: 4, v: .4 - k * .09, at: 2.4, q: 7, a: .05 }));
      [49, 51.9, 69.3, 73.4, 103.8].forEach(f => tone({ type: 'sawtooth', f, to: f * .7, d: 5, v: .12, at: 2.5, a: .12, wob: 2, rate: 5 }));
      tone({ f: 60, to: 30, d: .3, v: .5, at: 4, a: .004 });  // one last heartbeat
    },
    search({ found, location }) { paper(.1, .09); (TRAVEL[location] || (() => steps(.6, 9, .14)))();
      if (!found) { hiss({ f: 900, to: 200, d: 1, v: .1, at: 2.1, a: .2 }); return; }
      breath(2.1, 1.2, .2); hiss({ f: 800, to: 4000, d: .9, v: .08, at: 2.4, a: .8 });
      const t = 3.3; boom(t, .5); (HORCRUX_END[location] || (() => {}))(t);
      tone({ type: 'sawtooth', f: 900, to: 130, d: 1.2, v: .07, at: t + .05, wob: 90, rate: 17 }); bell(784, .1, t + 1.1, 2.4); bell(1175, .07, t + 1.3, 2.4); },
    unrest({ level = 1 }) { breath(0, 1.6, .1 + level * .04); for (let i = 0; i < level + 1; i++) boom(.6 + i * .16, .25 + level * .1, 110 - i * 14); crack(.62); if (level > 1) crack(.95);
      chord(level > 2 ? [73, 78, 110] : [98, 117], { at: .8, d: 2.2, v: .05 + level * .02, a: .2, type: 'sawtooth' }); if (level > 2) { [0, .15, .3].forEach(x => zap(.7 + x, .26)); for (let i = 0; i < 9; i++) hiss({ f: 1500 + Math.random() * 2500, d: .12, v: .14, at: 1.2 + i * .12, a: .002 }); } },
    mortal() { boom(0, .4); [294, 370, 440, 587].forEach((f, i) => horn(f, .2 + i * .22, i === 3 ? 1.6 : .3)); sparkle(1, 10); },
    truthTarget() { hiss({ f: 900, to: 3000, d: .5, v: .1, at: .2 }); zap(.62, .16, 2600); bubbles(1, 8); },
    banishTarget() { breath(0, 2, .2); zap(.62, .26); boom(.66, .4); },
    truth() { bubbles(.3, 18); bell(880, .05, 1.5); bell(1109, .05, 1.9); },
    shield() { tone({ f: 220, to: 660, d: .5, v: .14 }); bell(440, .16, .5, 2.6); bell(660, .1, .5, 2.6); hiss({ f: 1800, to: 400, d: .8, v: .12, at: .5 }); },
    duel() { [.6, 1.1, 1.5].forEach(t => { zap(t, .2); zap(t + .04, .16, 1500); }); horn(294, 1.7, .25); horn(440, 1.95, .9); },
    duelResult({ winner }) { for (let i = 0; i < 16; i++) hiss({ f: 1400 + Math.random() * 2600, d: .16, v: .13, at: .3 + i * .135, q: 3 }); tone({ type: 'sawtooth', f: 110, to: 240, d: 2.2, v: .07, at: .3, wob: 18, rate: 23 }); if (winner) { zap(2.48, .3); boom(2.5, .55); horn(392, 2.8, .25); horn(587, 3.05, 1); } else { hiss({ f: 1200, to: 200, d: 1, v: .18, at: 2.5 }); } },
    cast({ spell }) { hiss({ f: 500, to: 4200, d: .7, v: .12 }); bell(880, .07, .35); sparkle(.5, 9, .045);
      if (spell === 'silver') [0, .42, .84].forEach((t, i) => { horn(330 + i * 110, .8 + t, .35, .08); hiss({ f: 700, to: 2200, d: .35, v: .1, at: .8 + t }); });
      else if (spell === 'echo') { breath(.6, 2, .12); tone({ f: 520, to: 780, d: 2, v: .06, at: .7, a: .6, wob: 14, rate: 5 }); }
      else { paper(.4, .1); bell(1319, .06, 1.6); bell(1760, .05, 1.9); } },
    duelSpell({ el }) { boom(.3, .5);
      if (el === 'flame') { hiss({ f: 250, to: 1500, d: 3.2, v: .38, a: .4 }); for (let i = 0; i < 30; i++) hiss({ f: 1500 + Math.random() * 3000, d: .04, v: .22, at: .3 + Math.random() * 2.8, a: .002 }); }
      else if (el === 'tide') { hiss({ f: 300, to: 1700, d: 1.7, v: .42, a: 1.1, q: .6 }); hiss({ f: 1700, to: 260, d: 2.2, v: .36, at: 1.5, a: .1, q: .6 }); bubbles(1.8, 14); }
      else { for (let i = 0; i < 14; i++) tone({ type: 'sawtooth', f: 90 + Math.random() * 90, to: 150 + Math.random() * 120, d: .22, v: .05, at: .1 + i * .17, wob: 20, rate: 31 }); hiss({ f: 900, to: 300, d: 2.6, v: .18, a: .5, q: 2 }); for (let i = 0; i < 10; i++) hiss({ f: 2600, d: .06, v: .14, at: .7 + i * .13 }); }
      horn(392, 1, .25); horn(523, 1.25, .25); horn(659, 1.5, 1.3); },
    banish() { breath(0, 2.2, .26); for (let i = 0; i < 7; i++) tone({ type: 'square', f: 210 + i * 9, d: .12, v: .035, at: 1.3 + i * .05 }); [197, 331, 487, 743].forEach(f => tone({ type: 'triangle', f, d: 1.6, v: .1, at: 1.95, a: .002 })); boom(1.95, .5); },
    voldemort() { chord([65, 98, 139], { d: 1.3, v: .1, a: .4, type: 'sawtooth' }); zap(1.28, .34); boom(1.3, .8); hiss({ f: 2500, to: 150, d: 1.8, v: .25, at: 1.3 }); [392, 494, 587, 784].forEach((f, i) => horn(f, 2 + i * .18, i === 3 ? 1.6 : .25)); },
    deflect() { [.25, .9, 1.6].forEach((t, i) => { zap(t, .28, 2600 - i * 500); boom(t + .05, .4); }); chord([73, 104, 110], { at: 1.6, d: 3.2, v: .12, a: .1, type: 'sawtooth' }); tone({ type: 'sawtooth', f: 1500, to: 300, d: 1.8, v: .04, at: 1.7, wob: 70, rate: 9 }); },
    heal() { chord([262, 330, 392, 523], { d: 3, v: .06, a: .7 }); sparkle(.3, 12, .04); bell(1047, .07, 1.2); },
    appoint() { for (let i = 0; i < 6; i++) tone({ type: 'sawtooth', f: 120 + Math.random() * 60, to: 105, d: .16, v: .06, at: .1 + i * .18 }); horn(392, 1.2, .25); horn(523, 1.45, 1); sparkle(1.4, 8); },
    win() { [[392, .7], [392, 1], [523, 1.2], [659, 1.6], [784, 2]].forEach(([f, t], i) => { horn(f, t, i === 4 ? 2.2 : .35, .11); horn(f * .75, t, i === 4 ? 2.2 : .35, .06); }); sparkle(2, 16, .04); for (let i = 0; i < 5; i++) hiss({ f: 1600, to: 250, d: .6, v: .12, at: .9 + i * .7, a: .003 }); },
    lose() { [.9, 1.9, 2.8].forEach(t => thunder(t, .4)); chord([65, 78, 98], { d: 4.6, v: .13, a: .6, type: 'sawtooth' }); bell(98, .2, .4, 3.5); bell(93, .2, 2.4, 3.5); },
    // events: the card lands and turns over, then each one has its own sound
    event({ ev }) { hiss({ f: 400, to: 1800, d: .5, v: .12 }); hiss({ f: 1800, to: 700, d: .3, v: .14, at: .95 }); bell(659, .07, 1.15); (EVENTS[ev] || EVENTS.calm)(1.4); },
  };
  /* the way there: feet on stone, a turning page, a bell in the tower, a rattling cart, dry leaves, a hiss */
  const TRAVEL = {
    library() { steps(.6, 9, .14); paper(.8, .1); paper(1.4, .1); },
    spire() { steps(.6, 9, .14); [0, .4, .8, 1.2].forEach((t, i) => bell(1047 + i * 130, .05, .6 + t, 1.6)); },
    vault() { for (let i = 0; i < 16; i++) { hiss({ f: 2600, d: .04, v: .16, at: .6 + i * .085, a: .002, q: 4 }); tone({ f: 140, to: 80, d: .06, v: .12, at: .6 + i * .085 }); } hiss({ f: 500, to: 1900, d: 1.4, v: .12, at: .6, a: .3 }); },
    grove() { steps(.6, 9, .14); for (let i = 0; i < 12; i++) hiss({ f: 3800 + Math.random() * 1500, d: .07, v: .12, at: .6 + i * .12, a: .004 }); hoot(1.1, .05); },
    conservatory() { hiss({ f: 5600, d: 1.5, v: .16, at: .5, a: .3, q: 1 }); bubbles(.7, 8); },
  };
  /* how each Horcrux ends (scenes.js) */
  const HORCRUX_END = {
    hall(t) { hiss({ f: 250, to: 1500, d: 2.6, v: .36, at: t - .2, a: .4 }); for (let i = 0; i < 22; i++) hiss({ f: 1500 + Math.random() * 3000, d: .04, v: .2, at: t + Math.random() * 2.2, a: .002 }); },
    library(t) { seal(t); bubbles(t + .1, 16); hiss({ f: 1400, to: 260, d: 1.8, v: .16, at: t + .1 }); },
    spire(t) { [0, .12, .26].forEach((x, i) => zap(t - .05 + x, .34 - i * .07, 3400 - i * 600)); crack(t + .05); },
    vault(t) { seal(t); for (let i = 0; i < 26; i++) bell(1700 + Math.random() * 1900, .035, t - .7 + i * .1, .5); hiss({ f: 500, to: 2600, d: 1.8, v: .12, at: t + .3 }); },
    grove(t) { hiss({ f: 5200, to: 1800, d: .35, v: .26, at: t - .25, a: .05, q: 3 }); [1975, 2637, 3520].forEach(f => bell(f, .08, t, 1.4)); crack(t + .02); },
    conservatory(t) { hiss({ f: 5200, d: .9, v: .2, at: t - .9, a: .2, q: .7 }); hiss({ f: 5200, to: 1800, d: .3, v: .24, at: t - .22, a: .05, q: 3 }); hiss({ f: 4200, to: 180, d: 2, v: .22, at: t + .1 }); },
  };
  SCENES.spellcard = () => { hiss({ f: 400, to: 1800, d: .5, v: .12 }); hiss({ f: 1800, to: 700, d: .3, v: .14, at: .95 }); sparkle(1.1, 10, .045); bell(880, .06, 1.2); };
  const EVENTS = {
    calm(t) { hoot(t); hoot(t + 1.7, .06); for (let i = 0; i < 10; i++) tone({ f: 4300, d: .05, v: .018, at: t + i * .22 }); },
    surge(t) { tone({ type: 'triangle', f: 110, to: 440, d: 1.2, v: .12, at: t, a: .3 }); sparkle(t + .3, 16, .05); chord([262, 330, 392], { at: t + .9, d: 1.8 }); },
    fire(t) { hiss({ f: 300, to: 1300, d: 2.4, v: .3, at: t, a: .5 }); for (let i = 0; i < 22; i++) hiss({ f: 1500 + Math.random() * 3000, d: .04, v: .22, at: t + Math.random() * 2.4, a: .002 }); },
    spirits(t) { breath(t, 2.8, .32); },
    moon(t) { paper(t); steps(t + .5, 8, .24); },
    silence(t) { hiss({ f: 5200, d: 1.3, v: .16, at: t, a: .12, q: .7 }); tone({ f: 660, to: 110, d: 1.2, v: .1, at: t + .2 }); },
  };

  /* ------------------------------------------------ buttons and the castle */
  const UI = {
    tap() { tone({ f: 340, to: 190, d: .08, v: .14 }); hiss({ f: 1800, d: .04, v: .1, a: .002 }); },
    pick() { hiss({ f: 3000, d: .08, v: .14 }); tone({ f: 620, d: .09, v: .06 }); },
    flip() { hiss({ f: 500, to: 2600, d: .4, v: .14 }); bell(587, .08, .4, 1.6); },   // the same for every role
    quill() { hiss({ f: 3600 + Math.random() * 1800, d: .07, v: .16, q: 3 }); },
    error() { tone({ type: 'triangle', f: 196, to: 147, d: .35, v: .16 }); },
    ready() { [659, 784, 988].forEach((f, i) => tone({ f, d: .5, v: .08, at: i * .08 })); },
    title() { for (let i = 0; i < 19; i++) tone({ f: 880 * Math.pow(2, [0, 2, 4, 7, 9][i % 5] / 12 + (i / 5 | 0) * .34), d: .5, v: .03, at: .45 + i * .075 }); chord([196, 294, 392], { at: 1.6, d: 2.6, v: .04, a: .5 }); },
    floo() { hiss({ f: 200, to: 2200, d: .7, v: .4, a: .25 }); hiss({ f: 2000, to: 250, d: .9, v: .25, at: .55 }); boom(.1, .35); },
    unfold() { paper(0); paper(.4, .1); sparkle(1.2, 10, .025); for (let i = 0; i < 12; i++) hiss({ f: 4200, d: .05, v: .05, at: 1.2 + i * .12, q: 4 }); },
    join() { bell(784, .09); bell(1047, .08, .14); },
    nominate() { horn(392, 0, .18, .07); horn(523, .2, .5, .07); },
    turn() { bell(988, .1, 0, 1.2); bell(1319, .08, .16, 1.4); },
    cast() { hiss({ f: 800, to: 4000, d: .4, v: .09 }); sparkle(.05, 7, .04); },
    tick() { tone({ f: 740, d: .1, v: .07 }); },
    close() { hiss({ f: 1500, to: 400, d: .22, v: .1 }); },
    owl() { hoot(0, .07); }, broom() { hiss({ f: 350, to: 1500, d: 2, v: .06, a: 1 }); },
    snitch() { tone({ type: 'triangle', f: 1480, d: 1.1, v: .016, a: .2, wob: 260, rate: 44 }); },
    thunder() { thunder(.25, .22); },
    caught() { sparkle(0, 8, .07); bell(1047, .12, .2); horn(523, .3, .2); horn(784, .5, .9); },
    patronum() { chord([294, 370, 440, 587], { d: 2.4, a: .5 }); sparkle(.1, 14, .045); },
    leviosa() { tone({ type: 'triangle', f: 262, to: 880, d: 1.5, v: .11, wob: 14, rate: 5 }); sparkle(.6, 8, .03); },
    lumos() { hiss({ f: 600, to: 6000, d: .7, v: .13 }); [784, 988, 1175].forEach(f => bell(f, .07, .1)); },
    incendio() { EVENTS.fire(0); }, avis() { hoot(0); hoot(.9, .08); for (let i = 0; i < 12; i++) hiss({ f: 700, d: .09, v: .12, at: i * .13 }); },
    stupefy() { zap(0, .28); boom(.05, .35); },
  };

  /* ------------------------------------------------------------- playing */
  function run(fn, arg, into) { out = into; try { fn(arg); } finally { out = null; } }
  function ready(then) {
    if (!ac || muted) return false;
    if (ac.state === 'running') return true;
    // Browsers keep sound off until the first tap. Never queue old sounds up behind it.
    if (then && navigator.userActivation?.isActive) ac.resume().then(() => ac.state === 'running' && then());
    return false;
  }
  function ui(name) {
    if (!ready(() => run(UI[name], null, bus()))) return;
    const b = bus(); run(UI[name], null, b); setTimeout(() => b.disconnect(), 6000);
  }
  function scene(name, arg = {}) {
    if (!ready()) return;
    sceneOut = sceneOut || bus();
    run(SCENES[name], arg, sceneOut);
  }
  function endScene() {
    if (!sceneOut) return;
    const b = sceneOut; sceneOut = null;
    b.gain.setTargetAtTime(0, ac.currentTime, .12); setTimeout(() => b.disconnect(), 900);
  }

  /* ---------------------------------------------------------------- music
     An original little waltz: celesta, soft strings, D minor.
     Each bar is [chord, [beat, note, length]...]; notes are semitones above D4. */
  const WALTZ = [
    ['Dm', [0, 19, 2], [2, 15, 1]], ['A', [0, 17, 1], [1, 14, 1], [2, 11, 1]], ['Dm', [0, 12, 2], [2, 15, 1]], ['F', [0, 19, 3]],
    ['Gm', [0, 20, 2], [2, 19, 1]], ['Dm', [0, 17, 1], [1, 15, 1], [2, 12, 1]], ['C', [0, 14, 2], [2, 17, 1]], ['A', [0, 11, 3]],
    ['Dm', [0, 12, 1], [1, 14, 1], [2, 15, 1]], ['F', [0, 19, 2], [2, 24, 1]], ['Gm', [0, 22, 1], [1, 20, 1], [2, 17, 1]], ['F', [0, 19, 3]],
    ['Bb', [0, 15, 1.5], [1.5, 17, .5], [2, 14, 1]], ['Gm', [0, 12, 1], [1, 8, 1], [2, 5, 1]], ['A', [0, 7, 1], [1, 11, 1], [2, 14, 1]], ['Dm', [0, 12, 3]],
  ];
  const CHORDS = { Dm: [-12, 0, 3, 7], A: [-17, -1, 2, 7], F: [-9, -2, 3, 7], Gm: [-7, -2, 5, 8], C: [-14, -2, 2, 5], Bb: [-16, -4, 3, 8] };
  const BEAT = .56, hz = n => 293.66 * Math.pow(2, n / 12);
  let song = null;

  const celesta = (n, at, v = .1) => { const f = hz(n); tone({ f, at, d: 1.7, v: v * 1.7 }); tone({ f: f * 4, at, d: .5, v: v * .42 }); tone({ f: f * 2, at, d: 1, v: v * .22 }); };
  function playBar(i, at) {
    const pass = i >= WALTZ.length / 2, [name, ...notes] = WALTZ[i], [bass, ...up] = CHORDS[name];
    tone({ type: 'triangle', f: hz(bass), at, d: BEAT * 2.6, v: .09, a: .02 });
    [1, 2].forEach(b => up.forEach(n => tone({ type: 'triangle', f: hz(n), at: at + b * BEAT, d: .42, v: .022 })));
    up.forEach(n => tone({ type: 'sawtooth', f: hz(n - 12), at, d: BEAT * 3.3, v: pass ? .016 : .008, a: BEAT }));
    for (const [beat, n, len] of notes) {
      celesta(n, at + beat * BEAT);
      if (pass) { celesta(n + 12, at + beat * BEAT, .035); if (len > 1) up.forEach((u, k) => celesta(u + 24, at + (beat + .5 + k * .5) * BEAT, .026)); }  // second time round it sparkles
    }
  }
  /* Act II, "Dark Times": a clock, a heartbeat and low strings that slowly close in. Original, like the waltz.
     Act III, "The Battle": war drums, racing strings and brass, one step higher for the last charge.
     Both are written as [bass, chord notes, melody] for each bar of four beats. */
  const string = (n, at, d, v) => { const f = hz(n); tone({ type: 'sawtooth', f, at, d, v: v * .5, a: .012 }); tone({ type: 'triangle', f: f * 1.003, at, d, v, a: .012 }); };
  const drum = (at, v, f = 92) => { tone({ f, to: 36, d: .5, v, at, a: .004 }); hiss({ f: 260, to: 70, d: .3, v: v * .55, at, a: .003, type: 'lowpass' }); };
  const DARK = [
    [-24, [0, 3], []], [-24, [0, 3], [[0, 12], [2, 13], [3, 12]]], [-23, [1, 5], [[0, 8], [2, 7]]], [-24, [0, 3], [[0, 3]]],
    [-19, [5, 8], [[0, 17], [1.5, 15], [3, 12]]], [-16, [-4, 3], [[0, 15], [2, 14]]], [-17, [-1, 2], [[0, 13], [1, 14], [2, 11], [3, 8]]], [-17, [-1, 7], [[0, 7]]],
  ];
  const WAR = [
    [-24, [0, 3, 7], []], [-24, [0, 3, 7], []], [-24, [0, 3, 7], [[0, 0, 1.5], [1.5, 3, .5], [2, 7, 2]]], [-16, [-4, 0, 3], [[0, 8, 1.5], [1.5, 7, .5], [2, 3, 2]]],
    [-19, [-7, 0, 5], [[0, 5, 1], [1, 8, 1], [2, 12, 2]]], [-17, [-5, -1, 2], [[0, 11, 1.5], [1.5, 7, .5], [2, 2, 2]]],
    [-24, [0, 3, 7], [[0, 12, 1.5], [1.5, 15, .5], [2, 14, 1], [3, 12, 1]]], [-16, [-4, 0, 3], [[0, 15, 2], [2, 12, 2]]], [-21, [-9, -2, 3], [[0, 10, 1], [1, 12, 1], [2, 15, 2]]], [-17, [-5, -1, 2], [[0, 14, 2], [2, 11, 2]]],
    [-22, [2, 5, 9], [[0, 14, 1.5], [1.5, 17, .5], [2, 21, 2]]], [-14, [-2, 2, 5], [[0, 22, 1.5], [1.5, 21, .5], [2, 17, 2]]], [-15, [-3, 1, 4], [[0, 16, 1], [1, 17, 1], [2, 19, 1], [3, 21, 1]]],
  ];
  function actTwo(t0) {
    const B = .62;
    DARK.forEach(([bass, notes, tune], i) => {
      const t = t0 + i * 4 * B, k = .5 + i * .085;  // it keeps growing
      tone({ type: 'sawtooth', f: hz(bass), at: t, d: 4.4 * B, v: .075 * k, a: .5 }); tone({ type: 'triangle', f: hz(bass + 12), at: t, d: 4.4 * B, v: .13 * k, a: .3 });
      notes.forEach(n => { string(n, t, 4.3 * B, .028 * k); tone({ type: 'sawtooth', f: hz(n) * 1.006, at: t, d: 4.3 * B, v: .016 * k, a: 1, wob: 3, rate: 6 }); });
      for (let e = 0; e < 8; e++) { string([0, 1, 0, -5][e % 4] + (bass === -19 ? 5 : bass === -17 ? -5 : 0) - 12, t + e * B / 2, .2, (e % 4 ? .05 : .075) * k); if (e % 2 === 0) hiss({ f: e % 4 ? 3100 : 4200, d: .04, v: .13 * k, at: t + e * B / 2, a: .001, q: 5 }); }
      [0, .32, 2, 2.32].forEach((b, j) => drum(t + b * B, (j % 2 ? .24 : .38) * k, 70));
      tune.forEach(([b, n]) => { celesta(n + 12, t + b * B, .085 * k); if (i > 3) celesta(n, t + b * B, .06 * k); });
    });
    const end = t0 + 32 * B;
    hiss({ f: 300, to: 3200, d: 2.4, v: .12, at: end - 2.4, a: 2.2 }); drum(end, .6, 80); [-24, -12, 0, 3].forEach(n => tone({ type: 'sawtooth', f: hz(n), at: end, d: 3, v: .05, a: .01 })); bell(hz(0), .07, end, 3);
    return 32 * B + 3;
  }
  function actThree(t0) {
    const B = .43;
    WAR.forEach(([bass, notes, tune], i) => {
      const t = t0 + i * 4 * B, k = i < 2 ? .75 : i < 6 ? .88 : 1;
      tone({ type: 'sawtooth', f: hz(bass), at: t, d: 4.1 * B, v: .08 * k, a: .02 });
      for (let e = 0; e < 16; e++) string(notes[[0, 1, 2, 1][e % 4]] + (e % 8 > 5 ? 12 : 0), t + e * B / 4, .13, (e % 4 ? .034 : .06) * k);
      [[0, .55], [.75, .3], [1.5, .42], [2, .5], [2.75, .3], [3.25, .34], [3.5, .4]].forEach(([b, v]) => drum(t + b * B, v * k, b % 2 ? 84 : 98));
      if (i > 1) [1, 3].forEach(b => hiss({ f: 1900, d: .14, v: .15 * k, at: t + b * B, a: .002, q: .7 }));
      tune.forEach(([b, n, len]) => { horn(hz(n), t + b * B, len * B * 1.05, .08); horn(hz(n - 12), t + b * B, len * B * 1.05, .05); });
      if (i > 5) notes.forEach(n => [1, 1.007].forEach(m => tone({ type: 'triangle', f: hz(n + 12) * m, at: t, d: 4.2 * B, v: .026, a: .12, wob: 4, rate: 5.5 })));  // voices join in
      if (i % 4 === 2) hiss({ f: 6500, to: 3000, d: 1.5, v: .12, at: t, a: .003, q: .5 });
    });
    const end = t0 + WAR.length * 4 * B;
    for (let r = 0; r < 12; r++) drum(end - 4 * B + r * B / 3, .12 + r * .025, 88);
    [0, .13].forEach(d => drum(end + d, .7, 90)); hiss({ f: 6000, to: 1200, d: 2.6, v: .2, at: end, a: .003, q: .5 });
    [-22, -10, 2, 5, 9, 14].forEach(n => horn(hz(n), end, 2.2, .055));
    return WAR.length * 4 * B + 3;
  }

  /* One piece of music at a time; a new one gently takes over from the last. */
  function perform(vol, write) {
    if (!ready()) return;
    hush();
    const g = song = bus(vol);
    let secs = 0;
    run(() => { secs = write(); }, null, g);
    setTimeout(() => { g.disconnect(); if (song === g) song = null; }, (secs + 4) * 1000);
  }
  function hush() {
    if (!song) return;
    const g = song; song = null;
    g.gain.setTargetAtTime(0, ac.currentTime, .4); setTimeout(() => g.disconnect(), 2500);
  }
  /** The theme, once, as everyone enters the game. It waits for the Hogwarts letter to open. */
  const theme = () => perform(1.5, () => { WALTZ.forEach((_, i) => playBar(i, 3.6 + i * BEAT * 3)); return 5 + WALTZ.length * BEAT * 3; });
  /** Starts the moment the news arrives, not when a person reaches the animation, so every device plays together. */
  const act = n => { if (n === 2) perform(ACT_VOL[2], () => actTwo(.6)); if (n === 3) perform(ACT_VOL[3], () => actThree(.6)); };
  const ACT_VOL = { 2: 1, 3: .8 };

  /* After the game the board keeps playing until the next one: a lullaby for the Order, a nightmare for the Death Eaters.
     Each writes one verse and says how long it lasts; verses overlap, so the music never stops. */
  const PEACE = [[-24, [-12, -5, 4]], [-15, [-10, -3, 2]], [-19, [-12, -7, 4]], [-17, [-10, -5, 1]], [-24, [-12, -5, 4]], [-20, [-11, -8, 1]], [-19, [-10, -7, 2]], [-17, [-12, -5, 1]]];
  const SONGS = [
    [[0, 4, 2], [2, 7, 2], [4, 9, 3], [7, 7, 1], [8, 4, 2], [10, 2, 2], [12, 1, 4], [16, 4, 2], [18, 7, 2], [20, 13, 3], [23, 11, 1], [24, 9, 2], [26, 7, 2], [28, 4, 4]],
    [[0, 12, 3], [3, 11, 1], [4, 9, 4], [8, 7, 2], [10, 11, 2], [12, 9, 4], [16, 7, 2], [18, 12, 2], [20, 13, 4], [24, 11, 2], [26, 7, 2], [28, 2, 2], [30, 1, 2]],
  ];
  function peace(t0, verse) {
    const B = .86;
    PEACE.forEach(([bass, notes], i) => {
      const t = t0 + i * 4 * B;
      tone({ f: hz(bass + 12), at: t, d: 5.5 * B, v: .1, a: .7 });
      notes.forEach(n => [1, 1.004].forEach(m => tone({ type: 'triangle', f: hz(n) * m, at: t, d: 7 * B, v: .032, a: 1.7 })));  // a slow warm breath
      const harp = [notes[0], notes[1], notes[2], notes[1] + 12, notes[2] + 12, notes[1] + 12, notes[2], notes[1]];
      harp.forEach((n, e) => tone({ type: 'triangle', f: hz(n + 12), at: t + e * B / 2, d: 1.6, v: .034, a: .01 }));
    });
    SONGS[verse % 2].forEach(([b, n, len]) => { const f = hz(n + 12); tone({ f, at: t0 + b * B, d: len * B + 1.2, v: .075, a: .09, wob: 2.2, rate: 4.5 }); celesta(n + 12, t0 + b * B, .028); });
    return 32 * B;
  }
  function nightmare(t0, verse) {
    const D = 24, any = (a, b) => a + Math.random() * (b - a);
    // a drone that never settles, and a heart that will not stop
    [[-36, .1], [-35.6, .07], [-29, .05], [-24, .035]].forEach(([n, v], i) => [0, 8, 16].forEach(t => tone({ type: i > 1 ? 'sawtooth' : 'triangle', f: hz(n), at: t0 + t, d: 15, v: v * 1.3, a: 4.5, wob: .7, rate: .3 + i * .13 })));
    for (let t = 0; t < D; t += 1.5) { drum(t0 + t, .3, 62); drum(t0 + t + .3, .19, 56); }
    // a broken music box, sinking out of tune
    (verse % 2 ? [[2, 15], [3, 14], [4, 12], [6, 13], [7.5, 6], [13, 12], [14, 11], [15, 8], [17, 1]] : [[1, 12], [2, 15], [3, 12], [4.5, 18], [6, 17], [12, 12], [13, 15], [14, 13], [16, 6]])
      .forEach(([t, n]) => tone({ f: hz(n + 12) * 1.01, to: hz(n + 11.5), at: t0 + t, d: 2, v: .06, wob: 5, rate: 3.7 }));
    // whispers, nails on glass, and something far away
    [any(1, 4), any(9, 12), any(17, 20)].forEach(t => { breath(t0 + t, 3, .1); for (let i = 0; i < 6; i++) [700, 1250, 2600].forEach((f, k) => hiss({ f: f * any(.8, 1.25), d: .17, v: .085 - k * .02, at: t0 + t + i * .24, a: .05, q: 9 })); });
    [11, 11.7, 12.1].forEach((n, i) => tone({ type: 'sawtooth', f: hz(n + 12), to: hz(n + 14), at: t0 + 8 + i * .1, d: 6, v: .013, a: 3, wob: 12, rate: 7 }));
    tone({ type: 'sawtooth', f: 760, to: 180, at: t0 + any(19, 21), d: 2.8, v: .028, a: .5, wob: 45, rate: 10 });
    drum(t0 + 11.25, .5, 48); bell(hz(-13), .05, t0 + 11.25, 5);
    return D;
  }
  let wanted = null, coda = null, nextAt = 0, verse = 0;
  /** 'light', 'dark' or null. Keeps trying, because the board may still be waiting for its first tap. */
  function ending(side) {
    if (side === wanted) return;
    wanted = side; nextAt = verse = 0;
    if (coda) { const g = coda; coda = null; g.gain.setTargetAtTime(0, ac.currentTime, .5); setTimeout(() => g.disconnect(), 3000); }
    keepPlaying();
  }
  function keepPlaying() {
    if (!wanted || !ready()) return;
    if (!coda) coda = bus(wanted === 'light' ? 1.1 : .85);
    if (ac.currentTime < nextAt - 2.5) return;  // the next verse is written a little early
    const at = Math.max(nextAt, ac.currentTime + .25);
    run(() => { nextAt = at + (wanted === 'light' ? peace : nightmare)(at - ac.currentTime, verse++); }, null, coda);
  }
  setInterval(keepPlaying, 700);

  /* ------------------------------------------------------------- switch */
  function paint() {
    if (!btn) return;
    const asleep = !muted && (!ac || ac.state !== 'running');
    btn.textContent = muted ? '🔇' : asleep && BOARD ? '🔈 Tap for sound' : '🔊';
    btn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    btn.setAttribute('aria-pressed', String(!muted));
  }
  function wake() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    if (!ac) { build(new C()); ac.onstatechange = paint; }
    if (ac.state !== 'running' && !document.hidden) ac.resume().then(paint, () => {});
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(t => addEventListener(t, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume().catch(() => {}); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('button');
    if (!b || b.disabled || b === btn || b.id === 'seal' || b.dataset.do === 'heal') return;  // Lupin's choice stays secret
    ui(b.dataset.do === 'flip' ? 'flip' : b.matches('.pcard, .loc') || b.dataset.do === 'select' ? 'pick' : 'tap');
  });
  document.addEventListener('DOMContentLoaded', () => {
    btn = document.createElement('button');
    btn.id = 'soundbtn'; btn.type = 'button';
    btn.onclick = () => {
      const asleep = BOARD && btn.textContent.includes('Tap');
      if (!asleep) { muted = !muted; localStorage.setItem('hdl-muted', muted ? '1' : '0'); }
      if (ac) master.gain.setTargetAtTime(muted ? 0 : LEVEL, ac.currentTime, .05);
      paint(); if (!muted) ui('turn');
    };
    document.body.appendChild(btn); paint();
  });

  /** Used by the tests: renders one sound without speakers. */
  async function sample(kind, name, arg, secs = 6) {
    const keep = [ac, master, echo, noiseBuf], off = new OfflineAudioContext(1, 44100 * secs, 44100);
    build(off); run(kind === 'music' ? () => { name === 'act2' ? actTwo(0) : name === 'act3' ? actThree(0) : name === 'light' || name === 'dark' ? [0, 1].reduce((t, i) => t + (name === 'light' ? peace : nightmare)(t, i), 0) : WALTZ.forEach((_, i) => playBar(i, i * BEAT * 3)); } : (kind === 'ui' ? UI : SCENES)[name], arg || {}, bus(kind !== 'music' ? 1 : name === 'act2' ? ACT_VOL[2] : name === 'act3' ? ACT_VOL[3] : name === 'light' ? 1.1 : name === 'dark' ? .85 : 1.5));
    const done = off.startRendering();
    [ac, master, echo, noiseBuf] = keep;
    return (await done).getChannelData(0);
  }

  return { ui, scene, endScene, theme, act, hush, ending, get playing() { return wanted && coda ? wanted + ' verse ' + verse : null; }, sample, names: { ui: Object.keys(UI), scene: Object.keys(SCENES), events: Object.keys(EVENTS) } };
})();
