/* The invitation: a Marauder's Map whose ink gathers into a QR code that opens the room. */

/* Small QR encoder: byte mode, error level Q (a quarter may be covered), versions 1-6. */
const QR = (() => {
  const TOTAL = [0, 26, 44, 70, 100, 134, 172], ECC = [0, 13, 22, 18, 26, 18, 24], BLOCKS = [0, 1, 1, 2, 2, 4, 4];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };

  function divisor(deg) {
    const r = Array(deg).fill(0); r[deg - 1] = 1;
    let root = 1;
    for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = mul(root, 2); }
    return r;
  }
  function remainder(data, div) {
    const r = div.map(() => 0);
    for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); }
    return r;
  }

  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2,
    (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

  /** Returns rows of true/false, or null when the text is too long. */
  function encode(text) {
    const bytes = [...new TextEncoder().encode(text)];
    let v = 1;
    while (v <= 6 && TOTAL[v] - ECC[v] * BLOCKS[v] < bytes.length + 2) v++;
    if (v > 6) return null;
    const n = v * 4 + 17, cap = TOTAL[v] - ECC[v] * BLOCKS[v], bits = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    for (let p = 0xec; bits.length < cap * 8; p ^= 0xec ^ 0x11) put(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

    // split into blocks, add error correction, interleave
    const nb = BLOCKS[v], short = cap / nb | 0, longFrom = nb - cap % nb, div = divisor(ECC[v]), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k += short + (i >= longFrom)); blocks.push([d, remainder(d, div)]); }
    const out = [];
    for (let i = 0; i <= short; i++) for (const [d] of blocks) if (i < d.length) out.push(d[i]);
    for (let i = 0; i < ECC[v]; i++) for (const [, e] of blocks) out.push(e[i]);

    const m = Array.from({ length: n }, () => Array(n).fill(false)), fixed = m.map(r => r.slice());
    const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!on; fixed[y][x] = true; } };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
    if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    const format = mask => {
      const d = 3 << 3 | mask; let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const f = (d << 10 | r) ^ 0x5412, b = i => (f >>> i) & 1;
      for (let i = 0; i <= 5; i++) set(8, i, b(i));
      set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, b(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, b(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, b(i));
      set(8, n - 8, 1);
    };
    format(0);
    let i = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - k : k;
        if (!fixed[y][x] && i < out.length * 8) { m[y][x] = !!((out[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
      }
    }
    const flip = mask => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[mask](x, y) === 0) m[y][x] = !m[y][x]; };
    const score = () => {  // fewer long runs and solid squares read more easily
      let s = 0, dark = 0;
      for (let y = 0; y < n; y++) {
        let a = 0, b = 0;
        for (let x = 0; x < n; x++) {
          dark += m[y][x];
          a = x && m[y][x] === m[y][x - 1] ? a + 1 : 1; b = x && m[x][y] === m[x - 1][y] ? b + 1 : 1;
          s += (a === 5 ? 3 : a > 5 ? 1 : 0) + (b === 5 ? 3 : b > 5 ? 1 : 0);
          if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) s += 3;
        }
      }
      return s + Math.abs(dark * 20 - n * n * 10) / (n * n) * 10;
    };
    let best = 0, low = Infinity;
    for (let k = 0; k < 8; k++) { format(k); flip(k); const s = score(); if (s < low) { low = s; best = k; } flip(k); }
    format(best); flip(best);
    return m;
  }
  return { encode };
})();

const Invite = (() => {
  const INK = '#2a1408', PAPER = '#f6e8c3';
  const FOOT = '<svg viewBox="0 0 20 30"><path fill="currentColor" d="M10 1c5 0 7 5 6 10-1 4-2 6-6 6s-5-2-6-6C3 6 5 1 10 1zM6 20h8c0 5-1 8-4 8s-4-3-4-8z"/></svg>';

  /* Footprints walk round the edge of the map. */
  function steps() {
    const side = 8, out = [];
    for (let s = 0; s < 4; s++) for (let i = 0; i < side; i++) {
      const k = 5 + (i + .5) / side * 90, off = i % 2 ? 2.6 : 5.4;
      const [x, y] = [[k, off], [100 - off, k], [100 - k, 100 - off], [off, 100 - k]][s];
      out.push(`<i style="left:${x}%;top:${y}%;--a:${90 + s * 90}deg;--n:${out.length}">${FOOT}</i>`);
    }
    return out.join('');
  }

  /** Put the map in `el`. Calling again with the same address changes nothing, so the ink is not redrawn. */
  function mount(el, url) {
    if (el._url === url) return;
    el._url = url;
    const m = QR.encode(url);
    if (!m) { el.innerHTML = ''; return; }  // very long address: the written one is still on the page
    el.innerHTML = `<div class="qm"><p class="qm-oath">I solemnly swear that I am up to no good</p>
      <div class="qm-map burnt"><canvas role="img" aria-label="QR code to join this room"></canvas><div class="qm-steps" aria-hidden="true">${steps()}</div><b class="qm-flap l"></b><b class="qm-flap r"></b></div>
      <p class="qm-scan">Scan with your camera to enter the castle</p></div>`;
    Sound.ui('unfold');
    reveal(el.querySelector('canvas'), m);
  }

  function reveal(cv, m) {
    const n = m.length, quiet = 4, all = n + quiet * 2, px = 12, g = cv.getContext('2d'), mid = (n - 1) / 2;
    const hole = n > 30 ? 3 : 2;  // the lightning bolt covers only a few squares, and the code repairs them
    cv.width = cv.height = all * px;
    const dots = [];
    m.forEach((row, y) => row.forEach((on, x) => {
      if (on && (Math.abs(x - mid) > hole || Math.abs(y - mid) > hole)) dots.push({ x: (x + quiet) * px, y: (y + quiet) * px, t: Math.hypot(x - mid, y - mid) / n * 1.5 + Math.random() * .55 });
    }));
    const paint = t => {
      g.fillStyle = PAPER; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = INK;
      for (const d of dots) {
        const k = Math.min(1, (t - d.t) / .35);
        if (k <= 0) continue;
        if (k === 1) { g.fillRect(d.x, d.y, px, px); continue; }
        g.globalAlpha = k; g.beginPath(); g.arc(d.x + px / 2, d.y + px / 2, px * (1.5 - k * .9), 0, 6.3); g.fill(); g.globalAlpha = 1;  // an ink drop that dries to a square
      }
      const c = cv.width / 2, s = px * (hole * 2 + 1) / 64 * .95;
      g.save(); g.translate(c - 32 * s, c - 32 * s); g.scale(s, s); g.fillStyle = '#8f1d1d'; g.fill(new Path2D('M39 3 15 35h14l-6 26 27-36H35z')); g.restore();
    };
    if (CALM) { paint(9); return; }
    paint(0);
    let t0 = 0, glint = 0;
    const tick = now => {
      if (!cv.isConnected) return;
      t0 = t0 || now;
      const t = (now - t0) / 1000 - 1.1;  // wait for the map to unfold
      paint(t);
      if (t > 0 && t < 1.7 && now - glint > 70) {
        glint = now;
        const r = cv.getBoundingClientRect(), a = Math.random() * 6.3, d = t / 1.7 * r.width * .6;
        FX.burst(r.left + r.width / 2 + Math.cos(a) * d, r.top + r.height / 2 + Math.sin(a) * d, { count: 4, speed: 1.6, life: 36, size: 1.8, colors: ['#ffe39a', '#ffc04d', '#fff'] });
      }
      if (t < 2.2) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* A new wizard arrived: the map flashes gold. */
  function greet(el) {
    Sound.ui('join');
    const map = el.querySelector('.qm-map');
    if (!map || CALM) return;
    map.classList.remove('hello'); void map.offsetWidth; map.classList.add('hello');
    const r = map.getBoundingClientRect();
    for (const [x, y] of [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]]) FX.burst(x, y, { count: 18, speed: 4, life: 55, size: 2.2, colors: ['#ffe39a', '#fff', '#c9a8ff'] });
  }

  /** "Waiting for 4 more…" in one place, for the phone and the board. */
  const waiting = k => `Waiting for ${k} more to join the feast`;

  return { mount, greet, waiting };
})();
