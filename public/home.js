/* Home screen magic: the title writes itself, the crest casts spells, the Floo opens the room. */

const Home = (() => {
  const RUNES = 'ᚠᚢᚦᚨᚱᚲ✦ᚷᚹᚺᚾᛁᛃ✦ᛇᛈᛉᛊᛏᛒ✦ᛖᛗᛚᛜᛞᛟ✦';
  const HOUSES = ['#ff5b52', '#4fdc8e', '#ffd05a', '#6aa5ff'];
  const QUILL = '<svg viewBox="0 0 40 60"><path d="M4 58L13 38" stroke="#2c1a10" stroke-width="2.4" stroke-linecap="round"/><path d="M12 41C6 22 18 6 37 2c1 19-6 33-25 39z" fill="#f7f1e2" stroke="#8d7448"/><path d="M12 41C18 26 26 14 37 2" fill="none" stroke="#8d7448" stroke-width="1.3"/><path d="M20 34l8-1M23 26l8-2M17 27l0-8M23 18l0-8" stroke="#c6ae7c" stroke-width="1.2"/></svg>';
  let opened = false, lastSpell = -1;

  const line = (text, start) => [...text].map((c, i) => c === ' ' ? ' ' : `<span style="--i:${start + i}">${c}</span>`).join('');
  const title = () => `<h1 class="spelled" aria-label="The Hidden Dark Lord"><small aria-hidden="true">${line('The Hidden', 0)}</small><b aria-hidden="true">${line('Dark Lord', 10)}</b></h1>`;

  /* Turns a ring about its exact middle. Written inside the drawing, because browsers disagree about CSS turning points in a scaled SVG. */
  const spin = secs => CALM ? '' : `<animateTransform attributeName="transform" type="rotate" from="${secs > 0 ? 0 : 360} 150 150" to="${secs > 0 ? 360 : 0} 150 150" dur="${Math.abs(secs)}s" repeatCount="indefinite"/>`;

  const crest = (still = false) => `<${still ? 'div class="crestseal"' : 'button class="crestseal" id="seal" aria-label="Cast a spell"'}>
      <svg class="runering" viewBox="0 0 300 300" aria-hidden="true"><defs><path id="runepath" d="M150 150m-122 0a122 122 0 1 1 244 0a122 122 0 1 1-244 0"/></defs>
        <g class="r1">${spin(60)}<circle cx="150" cy="150" r="140"/><circle cx="150" cy="150" r="112"/><text><textPath href="#runepath" textLength="758">${RUNES}</textPath></text></g>
        <g class="r2">${spin(-44)}<path d="M150 46L240 202H60zM150 254L60 98h180z"/><circle cx="150" cy="150" r="104"/></g></svg>
      ${HOUSES.map((c, i) => `<i class="orbit" style="--c:${c};--o:${i}"></i>`).join('')}
      <span class="logo crest">${SIGIL.crest}</span></${still ? 'div' : 'button'}>`;

  const aurora = '<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>';

  /* Each tap on the crest casts one of these. */
  const SPELLS = [
    { name: 'Expecto Patronum!', sound: 'patronum', cast(x, y) { FX.form(SIGIL.ward, innerWidth / 2, innerHeight * .42, { size: Math.min(innerWidth * .9, innerHeight * .6), life: 170 }); FX.ring(x, y, '#cfeeff', 260, 5); } },
    { name: 'Wingardium Leviosa!', sound: 'leviosa', cast() { glow('levitate', 3400); } },
    { name: 'Lumos Maxima!', sound: 'lumos', cast(x, y) { glow('lumos', 2400); FX.burst(x, y, { count: 90, speed: 9, life: 70, gravity: 0, colors: ['#fff', '#fff3c4', '#ffe39a'] }); FX.ring(x, y, '#fff3c4', 420, 8); } },
    { name: 'Incendio!', sound: 'incendio', cast(x, y) { glow('incendio', 2600); FX.burst(x, y, { count: 120, speed: 7, lift: 4, life: 80, gravity: -.04, size: 4, colors: ['#ff7a3d', '#ffc04d', '#ff4d2e'] }); } },
    { name: 'Avis!', sound: 'avis', cast() { for (let i = 0; i < 5; i++) setTimeout(World.owl, i * 260); } },
    { name: 'Stupefy!', sound: 'stupefy', cast(x, y) { for (let i = 0; i < 6; i++) { const a = i * 1.047 + Math.random(); FX.bolt(x, y, x + Math.cos(a) * 260, y + Math.sin(a) * 260, '#ff6b5e', 30, 3); } FX.ring(x, y, '#ff6b5e', 240, 6); } },
  ];

  function glow(cls, ms) {
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), ms);
  }

  /* A small popup in the top right corner. Closing it, or casting the first spell, puts it away for good. */
  let tipDone = localStorage.getItem('hdl-logo-tip') === '1';
  const tip = () => tipDone ? '' : '<div class="logo-tip" role="note"><span>✨ Click the logo to say some spells</span><button type="button" aria-label="Close this tip">✕</button></div>';
  function closeTip() {
    tipDone = true; localStorage.setItem('hdl-logo-tip', '1');
    document.querySelector('.logo-tip')?.remove();
  }

  function cast(el) {
    closeTip();
    let i; do i = Math.random() * SPELLS.length | 0; while (i === lastSpell);
    const first = lastSpell < 0; lastSpell = first ? 0 : i;  // the first tap is always the Patronus
    const spell = SPELLS[lastSpell], [x, y] = FX.at(el), out = document.querySelector('.home .spellname');
    Sound.ui(spell.sound);
    if (!CALM) spell.cast(x, y);
    out.textContent = spell.name;
    out.classList.remove('said'); void out.offsetWidth; out.classList.add('said');
    navigator.vibrate?.(25);
  }

  /* Letters catch light one after another, with a wand-tip spark on each. */
  function writeTitle(root) {
    if (CALM || opened) return;
    root.classList.add('opening');
    Sound.ui('title');
    setTimeout(() => root.classList.remove('opening'), 3000);  // so spells do not replay the entrance
    root.querySelectorAll('.spelled span').forEach((s, i) => setTimeout(() => {
      if (!s.isConnected || document.hidden) return;
      const r = s.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 9, speed: 2.2, life: 46, size: 2, gravity: .06, colors: ['#fff', '#ffe39a', '#ffc04d'] });
    }, 500 + i * 75));
  }

  function mount(root) {
    const $name = root.querySelector('#name'), $code = root.querySelector('#code'), $quill = root.querySelector('.quill'), $tag = root.querySelector('.tagline');
    const ruler = document.createElement('canvas').getContext('2d'), plain = $tag.textContent;
    const write = e => {
      const cs = getComputedStyle($name), name = $name.value.trim();
      ruler.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const w = Math.min(ruler.measureText($name.value).width, $name.clientWidth - 62);
      $quill.style.transform = `translateX(${name ? w : $name.clientWidth - 62}px)`;
      $tag.textContent = name ? `Welcome to Hogwarts, ${name}` : plain;
      if (!e) return;
      Sound.ui('quill');
      $quill.classList.remove('writing'); void $quill.offsetWidth; $quill.classList.add('writing');
      const r = $quill.getBoundingClientRect();
      FX.burst(r.left + 4, r.bottom - 4, { count: 5, speed: 1.4, life: 30, size: 1.6, colors: ['#ffe39a', '#c98b2e'] });
    };
    const ready = () => {
      const on = $code.value.trim().length === 4, btn = root.querySelector('#join');
      if (on && !btn.classList.contains('ready') && opened) { Sound.ui('ready'); const [x, y] = FX.at($code); FX.burst(x, y, { count: 40, speed: 5, colors: HOUSES, jitter: 120 }); }
      btn.classList.toggle('ready', on);
    };
    $name.addEventListener('input', write);
    $code.addEventListener('input', ready);
    root.querySelector('#seal').onclick = e => cast(e.currentTarget);
    const $tip = document.querySelector('.logo-tip button');
    if ($tip) $tip.onclick = () => { Sound.ui('close'); closeTip(); };
    write(); ready();
    document.fonts?.ready.then(() => $name.isConnected && write());
    writeTitle(root);
    opened = true;
  }

  /* Green Floo flames sweep the screen while the room loads behind them. */
  function floo() {
    Sound.ui('floo');
    if (CALM) return;
    const f = document.createElement('div');
    f.className = 'floo'; f.setAttribute('aria-hidden', 'true');
    f.innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="--i:${i};--r:${Math.random().toFixed(2)}"></i>`).join('');
    document.body.appendChild(f);
    for (let i = 0; i < 6; i++) setTimeout(() => FX.burst(innerWidth * Math.random(), innerHeight, { count: 26, speed: 9, angle: -1.57, spread: 1, life: 70, gravity: -.05, size: 3, colors: ['#63e08f', '#c9ffdc', '#2fbf6b'] }), i * 90);
    setTimeout(() => f.remove(), 1700);
  }

  /* On this screen the golden snitch can be caught. */
  document.addEventListener('pointerdown', e => {
    const s = e.target.closest?.('.snitch');
    if (!s) return;
    const [x, y] = FX.at(s);
    s.remove();
    Sound.ui('caught');
    FX.burst(x, y, { count: 110, speed: 8, life: 80, colors: ['#ffe39a', '#fff', '#e8b32f'] }); FX.ring(x, y, '#ffd24d', 220, 6);
    toast('✨ You caught the Golden Snitch! 150 points!');
    navigator.vibrate?.([30, 40, 90]);
  });

  return { title, crest, tip, aurora, QUILL, mount, floo };
})();
