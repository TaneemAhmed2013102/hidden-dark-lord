/* Particle engine + cinematic scene queue. Shared by the phone and board views. */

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

  function loop() {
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
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
      if (p.kind === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.color; ctx.globalAlpha = 1 - t; ctx.lineWidth = p.width * (1 - t) + 0.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * easeOut(t), 0, 6.283); ctx.stroke();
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
    requestAnimationFrame(loop);
  }

  const easeOut = t => 1 - Math.pow(1 - t, 3);

  return { init, burst, ring, smoke, at, fireworks, get W() { return W; }, get H() { return H; } };
})();

/* Cinematic scenes play one at a time over the page. */
const Cinema = (() => {
  let root, queue = [], current = null;

  function init(el) {
    root = el;
    root.addEventListener('click', () => current && end());
  }

  function play(build, minQueueDrop = 4) {
    queue.push(build);
    if (queue.length > minQueueDrop) queue.splice(0, queue.length - minQueueDrop);
    if (!current) next();
  }

  function next() {
    const build = queue.shift();
    if (!build) { current = null; root.classList.remove('on'); return; }
    const scene = document.createElement('div');
    scene.className = 'scene';
    root.appendChild(scene);
    root.classList.add('on');
    const dur = build(scene) || 3000;
    current = { scene, timer: setTimeout(end, dur) };
  }

  function end() {
    if (!current) return;
    const { scene, timer } = current;
    clearTimeout(timer);
    current = null;
    scene.classList.add('out');
    setTimeout(() => { scene.remove(); next(); }, 380);
    if (!queue.length) setTimeout(() => { if (!current) root.classList.remove('on'); }, 380);
  }

  return { init, play, get busy() { return !!current; } };
})();
