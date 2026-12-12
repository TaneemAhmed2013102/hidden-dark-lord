/* Particle engine + cinematic scene queue. Shared by the phone and board views. */

/* People who ask their device for less motion get a calm version. */
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FX = (() => {
  let canvas, ctx, W = 0, H = 0, parts = [], motes = [], ambientCount = 0;

  function init(c, opts = {}) {
    canvas = c;
    ctx = c.getContext('2d');
    ambientCount = opts.ambient || 0;
    resize();
    addEventListener('resize', resize);
    requestAnimationFrame(loop);
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const pick = a => a[(Math.random() * a.length) | 0];

  function burst(x, y, o = {}) {
    const n = o.count || 40;
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + (Math.random() - .5) * (o.spread || 1) : Math.random() * Math.PI * 2;
      const s = (o.speed || 4) * (0.25 + Math.random());
      parts.push({
        x: x + (Math.random() - .5) * (o.jitter || 0), y: y + (Math.random() - .5) * (o.jitter || 0),
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.lift || 0),
        life: 0, max: (o.life || 60) * (0.6 + Math.random() * 0.8),
        size: (o.size || 3) * (0.5 + Math.random()), color: pick(o.colors || ['#ffd87a', '#fff3c4']),
        g: o.gravity ?? 0.05, drag: o.drag ?? 0.97, kind: o.kind || 'spark', grow: o.grow || 0,
      });
    }
  }

  function ring(x, y, color = '#ffd87a', r = 200, width = 6) {
    parts.push({ x, y, life: 0, max: 50, kind: 'ring', color, r, width, vx: 0, vy: 0, g: 0, drag: 1 });
  }

  function smoke(x, y, o = {}) {
    burst(x, y, { count: o.count || 30, speed: 1.6, life: 90, size: 18, grow: 0.6, gravity: -0.02,
      colors: o.colors || ['#5b5670', '#3d3950', '#77708f'], kind: 'smoke', drag: 0.96, jitter: 30 });
  }

  function at(el) {
    if (!el) return [W / 2, H / 2];
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  function fireworks(colors, times = 6) {
    for (let i = 0; i < times; i++) {
      setTimeout(() => {
        const x = W * (0.15 + Math.random() * 0.7), y = H * (0.15 + Math.random() * 0.4);
        burst(x, y, { count: 70, speed: 6, colors, life: 80, gravity: 0.06, size: 2.5 });
        ring(x, y, colors[0], 120, 3);
      }, i * 420);
    }
  }

  /** Glowing particles fly in, take the shape of an SVG, then scatter. */
  function form(svg, x, y, o = {}) {
    if (CALM) return;
    const size = o.size || Math.min(W, H) * 0.6, res = 96, img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = res;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, res, res);
      const px = g.getImageData(0, 0, res, res).data, pts = [];
      for (let i = 0; i < res * res; i++) if (px[i * 4 + 3] > 120 && px[i * 4 + 1] > 90) pts.push(i);  // dark details stay empty
      const n = Math.min(pts.length, o.count || (W < 700 ? 650 : 1200));
      for (let k = 0; k < n; k++) {
        const i = pts[Math.floor(k * pts.length / n)], a = Math.random() * 6.283, d = size * (.5 + Math.random() * .7);
        parts.push({ kind: 'form', life: 0, max: (o.life || 130) * (.92 + Math.random() * .16),
          sx: x + Math.cos(a) * d, sy: y + Math.sin(a) * d,
          tx: x + ((i % res) / res - .5 + (Math.random() - .5) / res) * size, ty: y + (Math.floor(i / res) / res - .5 + (Math.random() - .5) / res) * size,
          ox: (o.driftX || 0) + (Math.random() - .5) * size * .7, oy: (o.driftY ?? -size * .3) + (Math.random() - .5) * size * .7,
          ph: Math.random() * 6.283, size: size / res * (.6 + Math.random() * .7), color: pick(o.colors || ['#cfeeff', '#ffffff', '#8fd8ff']) });
      }
    };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${res}" height="${res}" color="#fff"`));
  }

  /** Crackling lightning between two points. */
  function bolt(x1, y1, x2, y2, color = '#9fe3ff', life = 24, width = 3) {
    if (!CALM) parts.push({ kind: 'bolt', x1, y1, x2, y2, color, width, life: 0, max: life });
  }

  function drawForm(p, t) {
    let x, y, a = 1;
    if (t < .32) { const e = easeOut(t / .32); x = p.sx + (p.tx - p.sx) * e; y = p.sy + (p.ty - p.sy) * e; a = e; }
    else if (t < .72) { x = p.tx + Math.sin(p.life * .12 + p.ph) * 1.2; y = p.ty + Math.cos(p.life * .1 + p.ph) * 1.2; a = .75 + .25 * Math.sin(p.life * .2 + p.ph); }
    else { const e = (t - .72) / .28; x = p.tx + p.ox * e * e; y = p.ty + p.oy * e * e; a = 1 - e; }
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = p.color;
    ctx.globalAlpha = a; ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
    ctx.globalAlpha = a * .16; ctx.fillRect(x - p.size * 2, y - p.size * 2, p.size * 4, p.size * 4);
  }

  function drawBolt(p, t) {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1, len = Math.hypot(dx, dy) || 1, steps = Math.max(5, Math.min(26, len / 22 | 0));
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.strokeStyle = p.color;
    ctx.beginPath(); ctx.moveTo(p.x1, p.y1);
    for (let i = 1; i < steps; i++) {
      const k = i / steps, off = (Math.random() - .5) * Math.min(46, len * .16) * Math.sin(k * Math.PI);
      ctx.lineTo(p.x1 + dx * k - dy / len * off, p.y1 + dy * k + dx / len * off);
    }
    ctx.lineTo(p.x2, p.y2);
    ctx.globalAlpha = .22 * (1 - t); ctx.lineWidth = p.width * 6; ctx.stroke();
    ctx.globalAlpha = .8 * (1 - t); ctx.lineWidth = p.width * 1.8; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.globalAlpha = 1 - t; ctx.lineWidth = p.width * .7; ctx.stroke();
  }

  let lastFrame = 0;
  function loop(now = 0) {
    requestAnimationFrame(loop);
    if (now - lastFrame < 14) return;  // same speed on 60 Hz and 120 Hz screens
    lastFrame = now;
    ctx.clearRect(0, 0, W, H);
    // ambient motes drifting upward
    while (motes.length < ambientCount) {
      motes.push({ x: Math.random() * W, y: H + Math.random() * H, s: 0.2 + Math.random() * 0.6,
        r: 0.6 + Math.random() * 1.8, ph: Math.random() * 6.28, hue: Math.random() < 0.7 ? '255,214,140' : '170,140,255' });
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      m.y -= m.s; m.ph += 0.02; m.x += Math.sin(m.ph) * 0.3;
      if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
      const a = 0.25 + 0.25 * Math.sin(m.ph * 1.7);
      ctx.fillStyle = `rgba(${m.hue},${a})`;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life++;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      const t = p.life / p.max;
      if (p.kind === 'form') { drawForm(p, t); continue; }
      if (p.kind === 'bolt') { drawBolt(p, t); continue; }
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
      if (p.kind === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.color; ctx.globalAlpha = 1 - t; ctx.lineWidth = p.width * (1 - t) + 0.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * easeOut(t), 0, 6.283); ctx.stroke();
      } else if (p.kind === 'bubble') {
        const r = p.size * (.6 + .4 * easeOut(Math.min(1, t * 3))), x = p.x + Math.sin(p.life * .11 + p.size) * 4, pop = t > .9 ? (t - .9) * 10 : 0;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = .16 * (1 - pop); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, p.y, r * (1 + pop * .6), 0, 6.283); ctx.fill();
        ctx.globalAlpha = .9 * (1 - pop); ctx.strokeStyle = p.color; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * .38, p.y - r * .4, r * .2, 0, 6.283); ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.globalCompositeOperation = 'source-over';
        p.size += p.grow;
        ctx.globalAlpha = 0.35 * (1 - t);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.283); ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - t * t;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, 6.283); ctx.fill();
        ctx.globalAlpha *= 0.25;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 3, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  const easeOut = t => 1 - Math.pow(1 - t, 3);

  return { init, burst, ring, smoke, form, bolt, at, fireworks, get W() { return W; }, get H() { return H; } };
})();

/* Cinematic scenes play one at a time over the page. */
const Cinema = (() => {
  let root, queue = [], current = null, closing = false, holds = false, onIdle = null;

  /** `hold`: scenes that return Infinity stay until this person closes them (phones). */
  function init(el, opts = {}) {
    root = el; holds = !!opts.hold; onIdle = opts.idle;
    const press = () => current && performance.now() - current.t0 > 500 && (Sound.ui('close'), end());  // ignore a tap meant for the page below
    root.addEventListener('click', press);
    addEventListener('keydown', e => { if (current && ['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); press(); } });
  }

  function play(build, minQueueDrop = 4) {
    queue.push(build);
    if (queue.length > minQueueDrop) queue.splice(0, queue.length - minQueueDrop);
    if (!current && !closing) next();  // while one is closing, end() starts the next
  }

  function next() {
    const build = queue.shift();
    if (!build) { current = null; root.classList.remove('on'); onIdle?.(); return; }
    const scene = document.createElement('div');
    scene.className = 'scene';
    root.appendChild(scene);
    root.classList.add('on');
    let dur = build(scene) || 3000;
    if (dur === Infinity && !holds) dur = 9000;  // nobody is there to press the shared board
    const held = dur === Infinity;
    scene.classList.toggle('held', held);
    if (holds) scene.insertAdjacentHTML('beforeend', `<div class="cine-tip">${held ? 'Tap to close' : 'Tap to skip'}</div>`);
    current = { scene, t0: performance.now(), timer: held ? 0 : setTimeout(end, dur) };
  }

  function end() {
    if (!current) return;
    const { scene, timer } = current;
    clearTimeout(timer);
    current = null;
    closing = true;
    scene.classList.add('out');
    Sound.endScene();
    setTimeout(() => { scene.remove(); closing = false; next(); }, 380);
  }

  /** Drop everything that is playing or waiting. */
  function clear() { queue = []; end(); }

  return { init, play, clear, get busy() { return !!current; }, get idle() { return !current && !closing; } };
})();
