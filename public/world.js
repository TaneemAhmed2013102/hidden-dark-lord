/* The living backdrop: night sky, castle, floating candles, owls and worse things.
   Everything is drawn here in code and sits behind the game. `body[data-act]` sets the mood. */

const ART = {
  owl: `<svg viewBox="0 0 120 70"><g fill="currentColor"><path class="wing" d="M58 34C46 10 22 4 2 10c10 4 12 8 14 12 5 0 8 3 10 7 6-1 9 2 12 6 6-2 12 0 20 4z"/><path class="wing w2" d="M62 34C74 10 98 4 118 10c-10 4-12 8-14 12-5 0-8 3-10 7-6-1-9 2-12 6-6-2-12 0-20 4z"/><path d="M60 24c9 0 12 7 11 15-1 9-6 15-11 18-5-3-10-9-11-18-1-8 2-15 11-15z"/><path d="M51 27l1-9 6 6zM69 27l-1-9-6 6z"/></g><circle cx="56" cy="32" r="2.4" fill="#ffd87a"/><circle cx="64" cy="32" r="2.4" fill="#ffd87a"/><path d="M50 56h20v12H50z" fill="#f1e2bd"/><path d="M50 56l10 7 10-7" fill="none" stroke="#b99b5e"/><circle cx="60" cy="63" r="2.2" fill="#a3151f"/></svg>`,
  broom: `<svg viewBox="0 0 150 70"><g fill="currentColor"><path d="M14 46l112-8 1 4-112 8z"/><path d="M2 38c10 2 18 4 24 8-6 6-14 10-24 13 4-7 4-14 0-21z"/><path d="M60 44c2-12 10-18 20-18l14 10-4 4-12-3-4 7z"/><path d="M74 28C60 22 44 24 28 16c8 14 22 22 40 22z"/><circle cx="92" cy="20" r="7"/><path d="M84 28l20 8 12 2-1 4-14-1-20-8z"/><path d="M70 42l12 14 10 2-1 4-13-2-14-15z"/></g></svg>`,
  dementor: `<svg viewBox="0 0 120 220"><path fill="currentColor" d="M60 4C40 4 32 22 32 42c0 14-14 22-20 44-5 20 2 34-2 58-2 18-8 30-6 46 8-8 12-16 18-18 2 14 2 26 8 40 5-12 8-22 14-26 4 10 6 20 12 28 6-8 8-18 13-27 6 5 8 14 13 25 5-14 5-24 8-38 6 3 10 10 18 16 1-18-6-30-7-48-2-22 5-38 0-58-6-22-21-30-21-44C80 22 80 4 60 4z"/><path fill="#02040a" d="M60 18c-10 0-15 9-14 21 1 11 7 18 14 18s13-7 14-18c1-12-4-21-14-21z"/><path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M28 92C14 100 8 112 4 126M4 126l-3 9M4 126l3 10M4 126l8 7"/></svg>`,
};

const World = (() => {
  let el, sky, ctx, W, H, stars = [], drops = [], shot = null, flash = 0, nextShot = 200, nextFlash = 400, board = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const act = () => +(document.body.dataset.act || 1);

  /* Castle: [x, width, height, roof height] per tower, drawn back to front. */
  function castle() {
    const base = 400, lit = [];
    const tower = ([x, w, h, rf], windows = true) => {
      const top = base - h, o = w * .16;
      if (windows) for (let y = top + 22; y < base - 46; y += 34) for (let i = 0; i < Math.max(1, w / 26 | 0); i++)
        if (Math.random() < .62) lit.push([x + w * (i + .5) / Math.max(1, w / 26 | 0), y]);
      return `<path d="M${x} ${base}V${top}h${w}V${base}z"/><path d="M${x - o} ${top + 8}h${w + 2 * o}v-8H${x - o}z"/><path d="M${x - o} ${top}Q${x + w * .42} ${top - rf * .35} ${x + w / 2} ${top - rf}Q${x + w * .58} ${top - rf * .35} ${x + w + o} ${top}z"/><path d="M${x + w / 2 - .8} ${top - rf + 2}v-16h1.6v16z"/>`;
    };
    const wall = (x, w, h) => { let d = `M${x} ${base}V${base - h}`; for (let i = 0; i < w / 14; i++) d += `h7v-7h7v7`; return `<path d="${d}V${base}z"/>`; };
    const back = [[300, 44, 200, 80], [420, 34, 250, 90], [690, 40, 235, 95], [800, 50, 180, 80], [905, 34, 150, 70], [215, 32, 130, 66]].map(t => tower(t)).join('') + wall(230, 700, 110);
    const front = [[352, 40, 170, 78], [505, 62, 232, 120], [590, 30, 296, 100], [742, 34, 150, 70], [858, 44, 120, 74], [262, 30, 96, 60], [960, 26, 90, 54]].map(t => tower(t)).join('')
      + wall(270, 238, 74) + wall(560, 60, 92) + wall(760, 230, 66)
      // great hall
      + `<path d="M612 400V300l10-12h112l10 12v100z"/><path d="M604 302l32-46h84l32 46z"/>`;
    const hall = [632, 654, 676, 698, 720].map(x => `<path class="win" style="--d:${rnd(0, 5)}s" d="M${x - 6} 378v-44q6-14 12 0v44z"/>`).join('');
    const arches = Array.from({ length: 30 }, (_, i) => `<path d="M${990 + i * 34} 470v-60h34v60h-5v-30q-12-22-24 0v30z"/>`).join('') + '<path d="M985 402h1040v9H985z"/>';
    return `<svg viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax meet">
      <path class="hills" d="M-1400 400C-1100 330-900 420-600 370S-200 450 0 420C120 330 220 380 330 350s210-10 330 0 190-40 300-10 160 40 240 20 300-60 560 0 500-40 840 20v180H-1400z"/>
      <g class="c-back">${back}</g><g class="c-front">${front}${arches}
        <path d="M150 520c20-60 60-70 90-110 20-18 60-16 100-14h560c50-4 90 0 110 22 30 40 60 60 190 102z"/></g>
      ${lit.map(([x, y]) => `<rect class="win" style="--d:${rnd(0, 6).toFixed(1)}s" x="${x - 2.4}" y="${y}" width="4.8" height="9" rx="2.4"/>`).join('')}${hall}</svg>`;
  }

  /* Great Hall candles in three depths. Near ones keep to the sides on phones, so text stays clear. */
  function candles() {
    const phone = innerWidth < 700, near = phone ? 12 : board ? 24 : 20, mid = phone ? 14 : 26, far = phone ? 22 : 40;
    const side = i => i % 2 ? rnd(86, 97) : rnd(1, 11);
    const row = (n, cls, lo, hi, depth, edges) => Array.from({ length: n }, (_, i) => {
      const x = edges ? side(i) : (i + rnd(.1, .9)) / n * 98, y = edges ? lo + (hi - lo) * (i + Math.random()) / n : rnd(lo, hi);
      return `<div class="candle ${cls}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--s:${rnd(...depth).toFixed(2)};--h:${rnd(24, 46) | 0}px;--t:${rnd(5, 10).toFixed(1)}s;--d:-${rnd(0, 9).toFixed(1)}s"><i></i><b></b></div>`;
    }).join('');
    return row(far, 'far', 1, 40, [.22, .38]) + row(mid, 'mid', 1, 50, [.42, .62], phone) + row(near, '', 2, 56, [.75, 1.15], phone);
  }

  function init(opts = {}) {
    board = !!opts.board;
    el = document.createElement('div');
    el.id = 'world';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<canvas id="sky"></canvas><div class="moon"></div><div class="cloud c1"></div><div class="cloud c2"></div>
      <div class="skymark">${opts.mark || ''}</div><div class="castle">${castle()}</div><div class="lake"></div>
      <div class="dementors">${[0, 1, 2, 3].map(i => `<div class="dementor" style="--i:${i}">${ART.dementor}</div>`).join('')}</div>
      <div class="mist m1"></div><div class="mist m2"></div><div class="candles">${candles()}</div><div class="flyers"></div>`;
    document.body.prepend(el);
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="burn" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="7"/><feDisplacementMap in="SourceGraphic" scale="20" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
    sky = el.querySelector('#sky'); ctx = sky.getContext('2d');
    resize(); addEventListener('resize', resize);
    draw(0);
    wand();
    if (CALM) return;
    setInterval(smoulder, 150); setTimeout(owl, 3500); setTimeout(broom, 12000); setTimeout(snitch, 8000);
    addEventListener('pointerdown', e => FX.burst(e.clientX, e.clientY, { count: 14, speed: 3, life: 34, size: 2, colors: ['#ffe39a', '#fff', '#c9a8ff'] }), { passive: true });
    if (matchMedia('(hover: hover)').matches) {
      let last = 0;
      addEventListener('pointermove', e => {
        if (e.timeStamp - last < 28) return;
        last = e.timeStamp;
        FX.burst(e.clientX, e.clientY, { count: 1, speed: .7, life: 34, size: 1.8, gravity: .04, colors: ['#ffe39a', '#fff3c4', '#c9a8ff'] });
      }, { passive: true });
    }
  }

  /* Embers lift off the edges of burned parchment. */
  function smoulder() {
    if (document.hidden || Cinema.busy) return;
    const all = document.querySelectorAll('.burnt'), b = all[Math.random() * all.length | 0];
    if (!b) return;
    const r = b.getBoundingClientRect(), side = Math.random() * 3 | 0;
    const x = side ? (side === 1 ? r.left : r.right) : rnd(r.left, r.right), y = side ? rnd(r.top, r.bottom) : Math.random() < .5 ? r.top : r.bottom;
    FX.burst(x, y, { count: 1, speed: .7, lift: .9, life: 75, size: 1.7, gravity: -.012, jitter: 8, colors: ['#ff8a2e', '#ffc04d', '#ff5a1e'] });
  }

  /* The mouse pointer is a wand. Its tip is the exact point that clicks, and it lights up over anything you can press.
     Drawn to PNG first, because Safari does not accept SVG pointers. */
  function wand() {
    const art = lit => `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 40 40">
      ${lit ? '<defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe9a0" stop-opacity=".95"/><stop offset="1" stop-color="#ffc04d" stop-opacity="0"/></radialGradient></defs><circle cx="7" cy="7" r="7" fill="url(#g)"/>' : ''}
      <path d="M7 7L34 36" stroke="#fff3d0" stroke-width="5.6" stroke-linecap="round"/><path d="M7 7L24 25.300" stroke="#6b3d1c" stroke-width="2.8" stroke-linecap="round"/><path d="M8 7.400L23 23.500" stroke="#b87a42" stroke-width=".9" stroke-linecap="round"/>
      <path d="M24 25.300L34 36" stroke="#3a1d0c" stroke-width="4.400" stroke-linecap="round"/><path d="M23 27l3.600-3.400M27 31.200l3.600-3.400" stroke="#e2b04a" stroke-width="1.700" stroke-linecap="round"/><circle cx="34" cy="36" r="2.200" fill="#e2b04a"/>
      ${lit ? '<path d="M7 0v4M7 10v4M0 7h4M10 7h4" stroke="#fff" stroke-width="1.300" stroke-linecap="round"/><path d="M19 4l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1zM5 19l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#ffd766"/>' : ''}</svg>`;
    touchWand(art(true));
    if (!matchMedia('(any-hover: hover)').matches) return;
    const png = (lit, size) => new Promise(done => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(img, 0, 0, size, size); done(c.toDataURL()); };
      img.src = 'data:image/svg+xml,' + encodeURIComponent(art(lit));
    });
    Promise.all([png(false, 40), png(false, 80), png(true, 40), png(true, 80)]).then(([a1, a2, b1, b2]) => {
      const rule = (one, two, last) => `cursor: url(${one}) 7 7, ${last} !important; cursor: -webkit-image-set(url(${one}) 1x, url(${two}) 2x) 7 7, ${last} !important; cursor: image-set(url(${one}) 1x, url(${two}) 2x) 7 7, ${last} !important;`;
      const st = document.createElement('style');
      st.textContent = `*, *::before, *::after { ${rule(a1, a2, 'auto')} }
        a, a *, button:not(:disabled), button:not(:disabled) *, summary, [data-do]:not(:disabled), [data-do]:not(:disabled) *, #cinema.on, #cinema.on *, .snitch, .snitch * { ${rule(b1, b2, 'pointer')} }`;
      document.head.appendChild(st);
    });
  }

  /* On a touch screen the wand appears under the finger and blows glowing bubbles while it is held or dragged.
     Touch events are used because pointer events stop as soon as the page scrolls. */
  function touchWand(svg) {
    const el = document.createElement('div');
    el.id = 'touchwand'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = svg.replace('id="g"', 'id="tg"').replace('url(#g)', 'url(#tg)');
    document.body.appendChild(el);
    const GLOW = ['#ffe39a', '#fff', '#c9a8ff'], SOAP = ['#bfe9ff', '#e2ccff', '#ffe9b0', '#c9ffe0'];
    let hide, last = 0, x = 0, y = 0, held = 0;
    const blow = (n, lift) => FX.burst(x, y, { kind: 'bubble', count: n, speed: 1.3, lift, gravity: -.025, drag: .98, life: 70, size: 8, jitter: 14, colors: SOAP });
    const move = e => {
      const t = e.touches[0];
      x = t.clientX - 14; y = t.clientY - 34;  // the tip stays in view above the finger
      el.style.translate = `${x}px ${y}px`;
    };
    const stop = () => { clearInterval(held); held = 0; clearTimeout(hide); hide = setTimeout(() => el.classList.remove('on'), 320); };
    addEventListener('touchstart', e => {
      clearTimeout(hide); move(e); el.classList.add('on');
      if (CALM) return;
      blow(7, 1.4);
      clearInterval(held); held = setInterval(() => blow(2, 1), 130);
    }, { passive: true, capture: true });
    addEventListener('touchmove', e => {
      move(e);
      if (CALM || performance.now() - last < 34) return;
      last = performance.now();
      FX.burst(x, y, { count: 3, speed: .9, life: 40, size: 2.4, gravity: .02, colors: GLOW }); blow(1, .8);
    }, { passive: true, capture: true });
    ['touchend', 'touchcancel'].forEach(n => addEventListener(n, e => { if (!e.touches.length) stop(); }, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', stop);
  }

  function resize() {
    W = sky.width = innerWidth; H = sky.height = innerHeight;
    stars = Array.from({ length: Math.min(240, W * H / 5200 | 0) }, () => ({ x: Math.random() * W, y: Math.random() * H * .75, r: rnd(.4, 1.5), p: rnd(0, 6.3), s: rnd(.01, .05) }));
    drops = Array.from({ length: board ? 120 : 55 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: rnd(.6, 1.4), p: rnd(0, 6.3) }));
    if (CALM) draw(0);
  }

  let last = 0;
  function draw(now) {
    if (!CALM) requestAnimationFrame(draw);
    if (now && now - last < 32) return;  // 30 fps is plenty for a backdrop, and saves battery
    last = now;
    const a = act();
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      s.p += s.s;
      ctx.globalAlpha = (a === 1 ? .9 : .45) * (.45 + .55 * Math.abs(Math.sin(s.p)));
      ctx.fillStyle = '#e9f0ff'; ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    if (a === 1) {  // snow and shooting stars
      ctx.fillStyle = '#fff';
      for (const d of drops) { d.y += d.v * .9; d.p += .02; d.x += Math.sin(d.p) * .4; wrap(d); ctx.globalAlpha = .45; ctx.beginPath(); ctx.arc(d.x, d.y, d.v * 1.3, 0, 6.3); ctx.fill(); }
      if (!shot && --nextShot < 0) { shot = { x: rnd(0, W * .7), y: rnd(0, H * .25), l: 0 }; nextShot = rnd(150, 420); }
      if (shot) {
        shot.l++; const x = shot.x + shot.l * 13, y = shot.y + shot.l * 5, g = ctx.createLinearGradient(x - 110, y - 42, x, y);
        g.addColorStop(0, 'transparent'); g.addColorStop(1, '#fff'); ctx.strokeStyle = g; ctx.globalAlpha = 1 - shot.l / 34; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 110, y - 42); ctx.lineTo(x, y); ctx.stroke();
        if (shot.l > 33) shot = null;
      }
    } else if (a === 2) {  // cold rain
      ctx.strokeStyle = '#a9c4e8'; ctx.lineWidth = 1; ctx.globalAlpha = .28; ctx.beginPath();
      for (const d of drops) { d.y += d.v * 15; d.x -= d.v * 2; wrap(d); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 2.5, d.y - 18); }
      ctx.stroke();
    } else {  // embers and lightning
      for (const d of drops) { d.y -= d.v * 1.7; d.p += .05; d.x += Math.sin(d.p) * .8; wrap(d); ctx.globalAlpha = .4 + .4 * Math.sin(d.p); ctx.fillStyle = d.v > 1 ? '#ff9a4d' : '#63e08f'; ctx.fillRect(d.x, d.y, 2.2, 2.2); }
      if (--nextFlash < 0) { nextFlash = rnd(300, 620); flash = 1; if (!Cinema.busy) Sound.ui('thunder'); if (!Cinema.busy) { const x = rnd(W * .1, W * .9); skyBolt = { x, pts: zig(x) }; } }
      if (flash > .02) {
        ctx.globalAlpha = flash * .16; ctx.fillStyle = '#9dffc4'; ctx.fillRect(0, 0, W, H);
        if (skyBolt) { ctx.globalAlpha = flash; ctx.strokeStyle = '#d9ffe8'; ctx.lineWidth = 2.4; ctx.beginPath(); skyBolt.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
        flash *= .9;
      }
    }
    ctx.globalAlpha = 1;
  }
  let skyBolt = null;
  const zig = x => Array.from({ length: 12 }, (_, i) => [x += rnd(-32, 32), H * .5 * i / 11]);
  const wrap = d => { if (d.y > H + 20) { d.y = -20; d.x = Math.random() * W * 1.1; } if (d.y < -20) { d.y = H + 20; d.x = Math.random() * W; } };

  function fly(cls, art, secs) {
    if (document.hidden) return;
    Sound.ui(cls);
    const f = document.createElement('div'), ltr = Math.random() < .5;
    f.className = `flyer ${cls} ${ltr ? '' : 'rtl'}`;
    f.style.cssText = `--y0:${rnd(8, 42)}vh;--y1:${rnd(4, 38)}vh;animation-duration:${secs}s`;
    f.innerHTML = art;
    el.querySelector('.flyers').appendChild(f);
    f.addEventListener('animationend', e => e.target === f && f.remove());
  }
  const sendOwl = () => fly('owl', ART.owl, rnd(5, 9));
  function owl() { fly('owl', ART.owl, rnd(9, 13)); setTimeout(owl, rnd(14000, 30000)); }
  function broom() { if (act() < 3) fly('broom', ART.broom, rnd(5, 8)); setTimeout(broom, rnd(26000, 48000)); }

  /* A golden snitch darts over the page now and then. */
  function snitch() {
    setTimeout(snitch, rnd(24000, 45000));
    if (document.hidden) return;
    const s = document.createElement('div');
    s.className = 'snitch'; s.innerHTML = '<i></i><b></b><i></i>';
    document.body.appendChild(s);
    Sound.ui('snitch');
    let n = 0;
    const hop = () => {
      if (!s.isConnected) return;  // somebody caught it
      const out = ++n > 7, x = out ? innerWidth + 80 : rnd(20, innerWidth - 60), y = rnd(30, innerHeight * .8);
      s.style.transform = `translate(${x}px,${y}px)`;
      const r = s.getBoundingClientRect();
      FX.burst(r.left + 20, r.top + 8, { count: 8, speed: 1.5, life: 40, size: 2, colors: ['#ffe39a', '#fff'] });
      if (out) setTimeout(() => s.remove(), 900); else setTimeout(hop, rnd(450, 1000));
    };
    s.style.transform = `translate(-60px,${rnd(60, innerHeight * .5)}px)`;
    requestAnimationFrame(() => requestAnimationFrame(hop));
  }

  return { init, owl: sendOwl };
})();
