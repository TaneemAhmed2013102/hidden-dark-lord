/* Magic on the shared board: runes that wake around the rim, a light that finds whose turn it is,
   the Goblet of Fire that swallows votes, and footprints wandering over the map. */

const Table = (() => {
  const RUNES = [...'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'];
  const FOOT = '<svg viewBox="0 0 20 30"><path fill="currentColor" d="M10 1c5 0 7 5 6 10-1 4-2 6-6 6s-5-2-6-6C3 6 5 1 10 1zM6 20h8c0 5-1 8-4 8s-4-3-4-8z"/></svg>';
  const GOBLET = `<svg viewBox="0 0 120 150"><defs><linearGradient id="gob" x1="0" x2="1"><stop offset="0" stop-color="#3d2410"/><stop offset=".35" stop-color="#c08a3e"/><stop offset=".55" stop-color="#f3d58d"/><stop offset="1" stop-color="#4a2c12"/></linearGradient></defs>
    <g class="fire"><path class="f1" d="M60 2c6 20 30 28 26 52-2 14-14 20-26 20S36 68 34 54C30 32 54 24 60 2z"/><path class="f2" d="M62 24c3 13 17 18 15 32-1 10-8 14-17 14s-17-5-17-15c0-14 16-16 19-31z"/><path class="f3" d="M60 44c2 8 9 10 8 17 0 6-4 8-8 8s-9-2-9-8c0-8 8-9 9-17z"/></g>
    <path fill="url(#gob)" d="M26 66h68c2 30-10 46-27 50l3 18 18 8v6H32v-6l18-8 3-18C36 112 24 96 26 66z"/><path fill="none" stroke="#2a1708" stroke-opacity=".6" stroke-width="2" d="M29 80q31 10 62 0M34 96q26 9 52 0M50 134h20"/><circle cx="60" cy="92" r="5" fill="#4fa8ff"/></svg>`;
  let state = null, busy = [], last = {}, box = '', spark = null, size = '';

  const seat = id => document.querySelector(`.seat[data-pid="${id}"]`);
  const $ = id => document.getElementById(id);
  const wide = () => innerWidth > 900;

  /* A stream of light from one thing to another, then `done`. */
  function fly(from, to, colors, done, ms = 900) {
    if (!from || !to || CALM || document.hidden) { done?.(); return; }
    const [x1, y1] = FX.at(from), [x2, y2] = FX.at(to), mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 70, t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), k = t * t * (3 - 2 * t), u = 1 - k;
      FX.burst(u * u * x1 + 2 * u * k * mx + k * k * x2, u * u * y1 + 2 * u * k * my + k * k * y2, { count: 4, speed: 1.1, life: 42, size: 2.6, gravity: .02, colors });
      if (t < 1) requestAnimationFrame(step); else done?.();
    };
    requestAnimationFrame(step);
  }

  /* Runes carved along the rim; their glow runs round the table. */
  function carve() {
    const rim = $('rim'), w = rim.clientWidth, h = rim.clientHeight, key = `${w}x${h}`;
    if (key === box || !w || !wide()) return;
    box = key;
    const r = Math.min(w, h) * .2, p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0z`);
    const len = p.getTotalLength(), n = Math.round(len / 44);
    rim.innerHTML = Array.from({ length: n }, (_, i) => {
      const a = p.getPointAtLength(i / n * len), b = p.getPointAtLength((i / n * len + 2) % len);
      return `<b style="left:${a.x.toFixed(1)}px;top:${a.y.toFixed(1)}px;--a:${(Math.atan2(b.y - a.y, b.x - a.x) * 57.3).toFixed(0)}deg;--d:${(i / n * 8 - 8).toFixed(2)}s">${RUNES[i % RUNES.length]}</b>`;
    }).join('');
  }

  /* A wand light circles the seat of whoever must act. */
  let ang = 0;
  function lead() {
    if (document.hidden || Cinema.busy || !wide() || busy.length !== 1) { spark = null; return; }
    const el = seat(busy[0]);
    if (!el) return;
    const r = el.getBoundingClientRect(), tau = Math.PI * 2;
    ang = (ang + .17) % tau;
    const tx = r.left + r.width / 2 + Math.cos(ang) * (r.width / 2 + 9), ty = r.top + r.height / 2 + Math.sin(ang) * (r.height / 2 + 9);
    spark = spark ? [spark[0] + (tx - spark[0]) * .3, spark[1] + (ty - spark[1]) * .3] : [innerWidth / 2, innerHeight / 2];
    FX.burst(spark[0], spark[1], { count: 2, speed: .5, life: 34, size: 2.4, gravity: .015, colors: ['#fff6d0', '#ffd87a', '#ffb347'] });
  }

  /* The Marauder's Map shows everyone still in the castle. */
  const walkers = new Map();
  function walk() {
    const layer = $('walkers');
    if (!layer || !state?.game || document.hidden || Cinema.busy || !wide()) return;
    const W = layer.clientWidth, H = layer.clientHeight, here = state.players.filter(p => p.alive);
    for (const [id, w] of walkers) if (!here.some(p => p.id === id) || !w.tag.isConnected) { w.tag.remove(); walkers.delete(id); }
    for (const p of here) {
      let w = walkers.get(p.id);
      if (!w) {
        const tag = document.createElement('span'); tag.className = 'walker'; tag.innerHTML = `${avatar(p)}${esc(p.name)}`; layer.appendChild(tag);
        w = { x: Math.random() * W, y: H * (.82 + Math.random() * .13), a: Math.random() * 6.28, s: 0, tag }; walkers.set(p.id, w);
      }
      if (Math.random() < .25) continue;  // they stop and look around
      w.a += (Math.random() - .5) * .7;
      const nx = w.x + Math.cos(w.a) * 17, ny = w.y + Math.sin(w.a) * 17;
      if (nx < 24 || ny < H * .8 || nx > W - 24 || ny > H - 14) { w.a = Math.atan2(H * .89 - w.y, W / 2 - w.x) + (Math.random() - .5); continue; }
      w.x = nx; w.y = ny; w.s ^= 1;
      const f = document.createElement('i'), off = w.s ? 4 : -4;
      f.style.cssText = `left:${w.x - Math.sin(w.a) * off}px;top:${w.y + Math.cos(w.a) * off}px;--a:${w.a * 57.3 + 90}deg`;
      f.innerHTML = FOOT; layer.appendChild(f); setTimeout(() => f.remove(), 4200);
      w.tag.style.transform = `translate(${w.x}px, ${w.y + 10}px) translateX(-50%)`;
    }
  }

  /* Called after every redraw of the board. */
  function update(s, thinking) {
    state = s; busy = thinking;
    const g = s.game, gob = $('goblet'), fresh = last.code !== s.code || last.round > g.round;
    if (!gob.firstChild) { gob.innerHTML = GOBLET; box = ''; }
    carve();
    const r = s.phase === 'voteResult' && g.voteResult;
    gob.className = ['hmDiscard', 'dpEnact', 'enacted', 'reveal', 'gameOver'].includes(s.phase) ? 'away' : s.phase === 'vote' ? 'burning' : r ? (r.passed ? 'lumos' : 'nox') : '';
    if (!fresh) {
      if (g.nominee && g.nominee !== last.nominee) fly(seat(g.hm), seat(g.nominee), ['#8fd8ff', '#fff', '#ffd87a'], () => { const e = seat(g.nominee); if (e) { const [x, y] = FX.at(e); FX.ring(x, y, '#8fd8ff', 130, 4); } });
      // every vote flies in the same way, so nobody can read it early
      if (s.phase === 'vote') for (const id of g.voted) if (!last.voted.includes(id)) fly(seat(id), gob, ['#6fc3ff', '#d6efff', '#3f7dff'], () => { if (!gob.isConnected) return; const [x, y] = FX.at(gob); FX.burst(x, y - 20, { count: 34, speed: 4, lift: 2.5, gravity: -.02, life: 50, colors: ['#6fc3ff', '#fff', '#3f7dff'] }); }, 750);
      if (g.round !== last.round && g.hm) { const e = seat(g.hm); if (e && !Cinema.busy) { const [x, y] = FX.at(e); FX.ring(x, y, '#ffd87a', 170, 5); FX.burst(x, y, { count: 50, speed: 5, colors: ['#ffe39a', '#fff'] }); } }
    }
    last = { code: s.code, round: g.round, nominee: g.nominee, voted: s.phase === 'vote' ? g.voted.slice() : [] };
  }

  if (!CALM) { setInterval(lead, 45); setInterval(walk, 620); }
  addEventListener('resize', () => { if ($('rim')) carve(); });
  return { update };
})();
