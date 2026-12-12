/* The brass dial in the lobby: the host turns it to choose how many bots fill the empty places. */

const BotDial = (() => {
  const TOP = 9, at = k => -135 + 270 * k / TOP;   // degrees, 0 is straight up
  let el, knob, hand, set, count = 0, max = TOP, local = null, dragging = false, sendTimer, waitTimer;
  const value = () => local ?? count;

  function build() {
    el = document.createElement('div');
    el.className = 'bot-box';
    const spot = (k, r) => { const a = at(k) * Math.PI / 180; return [60 + r * Math.sin(a), 60 - r * Math.cos(a)]; };
    const marks = Array.from({ length: TOP + 1 }, (_, k) => { const [x, y] = spot(k, 49); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" data-k="${k}">${k}</text>`; }).join('');
    const ridges = Array.from({ length: 30 }, (_, i) => `<path d="M60 21v5" transform="rotate(${i * 12} 60 60)"/>`).join('');
    el.innerHTML = `
      <div class="dial" role="slider" tabindex="0" aria-label="Number of bots" aria-valuemin="0">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs><radialGradient id="brass" cx="38%" cy="30%"><stop offset="0" stop-color="#fff0bd"/><stop offset=".45" stop-color="#d9ab55"/><stop offset="1" stop-color="#7a4d17"/></radialGradient></defs>
          <circle class="dial-plate" cx="60" cy="60" r="59"/>${marks}
          <g class="dial-hand"><circle cx="60" cy="60" r="39" fill="url(#brass)" stroke="#4a2a0a" stroke-width="1.5"/><g stroke="#5d3810" stroke-width="1.6" opacity=".55">${ridges}</g><path d="M60 22l6 11H54z" fill="#7c1a10" stroke="#ffe9b8" stroke-width="1"/></g>
          <circle cx="60" cy="60" r="23" fill="#2a1408" stroke="#f0cf86" stroke-width="1.5"/><text class="dial-num" x="60" y="61"></text>
        </svg>
      </div>
      <div class="bot-words"><b>Fill places with bots</b><span class="bot-say"></span>
        <div class="bot-btns"><button type="button" data-step="-1" aria-label="One bot less">−</button><button type="button" data-step="1" aria-label="One bot more">+</button><button type="button" data-step="all">Fill all</button></div></div>`;
    knob = el.querySelector('.dial'); hand = el.querySelector('.dial-hand');
    el.querySelectorAll('[data-step]').forEach(b => b.onclick = () => turn(b.dataset.step === 'all' ? max : value() + +b.dataset.step));
    knob.onkeydown = e => {
      const to = { ArrowUp: value() + 1, ArrowRight: value() + 1, ArrowDown: value() - 1, ArrowLeft: value() - 1, Home: 0, End: max }[e.key];
      if (to !== undefined) { e.preventDefault(); turn(to); }
    };
    const follow = (e, first) => {
      const r = knob.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      if (Math.hypot(x, y) < r.width * .12) return;  // too close to the middle to mean a direction
      const k = Math.round((Math.atan2(x, -y) * 180 / Math.PI + 135) / 270 * TOP), to = Math.max(0, Math.min(max, k));
      if (first || Math.abs(to - value()) <= 4) turn(to, true);  // never jumps across the gap between 9 and 0
    };
    knob.onpointerdown = e => {
      if (e.button) return;
      e.preventDefault(); knob.focus({ preventScroll: true }); knob.setPointerCapture(e.pointerId);
      dragging = true; follow(e, true);
    };
    knob.onpointermove = e => dragging && follow(e);
    knob.onpointerup = knob.onpointercancel = () => { if (dragging) { dragging = false; send(); render(); } };
  }

  function turn(to, hold) {
    to = Math.max(0, Math.min(max, to));
    if (to !== value()) { local = to; Sound.ui('tick'); navigator.vibrate?.(8); paint(); }
    if (!hold) send();
  }

  function send() {
    clearTimeout(sendTimer); clearTimeout(waitTimer);
    if (local === null) return;
    sendTimer = setTimeout(() => { if (local !== count) set(local); }, 300);
    waitTimer = setTimeout(() => { if (!dragging) { local = null; paint(); } }, 2500);  // the server had the last word
  }

  function paint() {
    const v = value(), free = max - v;
    hand.style.transform = `rotate(${at(v)}deg)`;
    el.querySelector('.dial-num').textContent = v;
    el.querySelectorAll('[data-k]').forEach(t => { t.classList.toggle('on', +t.dataset.k <= v); t.classList.toggle('off', +t.dataset.k > max); });
    el.querySelector('.bot-say').textContent = `${v === 1 ? '1 bot' : `${v} bots`} · ${free ? `${free} empty ${free === 1 ? 'place' : 'places'}` : 'room full'}`;
    const [less, more, all] = el.querySelectorAll('[data-step]');
    less.disabled = v <= 0; more.disabled = all.disabled = v >= max;
    knob.setAttribute('aria-valuenow', v); knob.setAttribute('aria-valuemax', max);
  }

  return {
    get busy() { return dragging; },
    /* Put the one dial into `slot`. It is moved, not rebuilt, so it survives a redraw of the lobby. */
    mount(slot, now, most, onSet) {
      if (!el) build();
      count = now; max = most; set = onSet;
      if (local !== null) { local = Math.min(local, max); if (local === count && !dragging) local = null; }
      if (el.parentNode !== slot) slot.append(el);
      paint();
    },
    /* Run `redraw`, then give the keyboard focus back to the same control. */
    keepFocus(redraw) {
      const f = el?.contains(document.activeElement) ? document.activeElement : null;
      redraw();
      if (f?.isConnected && f !== document.activeElement) f.focus({ preventScroll: true });
    },
  };
})();
