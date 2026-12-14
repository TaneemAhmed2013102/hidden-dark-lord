/* Two big moments: the search for a Horcrux (each place has its own map, object and ending) and the castle grows restless.
   Everyone sees the same thing. An object is only named after it was found, so nothing is given away. */

/* One map per place. `way` is the road to it; `by` is what travels along it. The name of the place stands in the top right corner. */
const tree = (x, y, k = 1) => `<path class="ink" d="M${x} ${y}l${-11 * k} ${18 * k}h${7 * k}l${-10 * k} ${16 * k}h${28 * k}l${-10 * k} ${-16 * k}h${7 * k}zM${x} ${y + 34 * k}v${8 * k}"/>`;
const star = (x, y, r = 3) => `<path class="dot" d="M${x} ${y - r * 2}L${x + r * .6} ${y - r * .6}L${x + r * 2} ${y}L${x + r * .6} ${y + r * .6}L${x} ${y + r * 2}L${x - r * .6} ${y + r * .6}L${x - r * 2} ${y}L${x - r * .6} ${y - r * .6}Z"/>`;
const PLACE = {
  hall: { lead: 'Footsteps cross the Great Hall…', by: 'feet', way: 'M24 186C60 176 92 176 112 150S128 96 168 92S196 78 204 70',
    art: `<path class="ink" d="M12 14H258V190H150M96 190H12V14M96 190v-10M150 190v-10"/><path class="ink" d="M30 34h14v118H30zM58 34h14v118H58zM86 34h14v96H86z"/>${[0, 1, 2, 3, 4, 5].map(i => `<path class="ink" d="M26 ${44 + i * 18}h-5M48 ${44 + i * 18}h5M76 ${44 + i * 18}h5"/>`).join('')}<path class="ink" d="M166 118h80v14h-80zM176 140v8M196 140v8M216 140v8M236 140v8"/>${[[120, 34], [136, 54], [118, 72], [142, 30]].map(p => star(...p, 2.4)).join('')}` },
  library: { lead: 'Someone creeps between the shelves…', by: 'feet', way: 'M18 180H62V96H106V168H150V92C170 84 190 80 206 72',
    art: `${[30, 74, 118, 162].map((x, k) => `<path class="ink" d="M${x} ${k % 2 ? 84 : 20}h22v${k % 2 ? 84 : 142}h-22z"/>${Array.from({ length: k % 2 ? 8 : 14 }, (_, i) => `<path class="ink thin" d="M${x + 3} ${(k % 2 ? 94 : 30) + i * 10}h${9 + (i * 5) % 8}"/>`).join('')}`).join('')}<path class="ink" d="M196 110q14 14 30 0M226 110q14 14 30 0M196 104v34M226 104v34M256 104v34"/><path class="ink" d="M204 156q12-8 24 0q12-8 24 0v26q-12-8-24 0q-12-8-24 0zM228 156v26"/>` },
  spire: { lead: 'The stars point to the Astronomy Tower…', by: 'feet', way: 'M22 188C70 190 96 176 70 160S40 138 78 132S104 108 72 102S62 74 96 70S160 84 202 72',
    art: `<path class="ink" d="M36 192V58M112 192V58M28 58H120L74 14ZM36 92H112M36 126H112M36 160H112"/><circle class="ink" cx="188" cy="136" r="44"/><circle class="ink thin" cx="188" cy="136" r="30"/><path class="ink thin" d="M144 136H232M188 92V180"/><path class="ink" d="M158 118L176 146L198 122L216 152L206 166"/>${[[158, 118], [176, 146], [198, 122], [216, 152], [206, 166], [142, 30], [156, 62], [250, 98], [130, 176], [248, 184]].map(p => star(...p, 3)).join('')}` },
  vault: { lead: 'A cart races down to the vaults…', by: 'cart', way: 'M8 24C70 20 120 34 96 64S20 88 34 120S120 120 138 146S190 172 206 128S196 90 206 78',
    art: `<path class="ink" d="M0 46L24 60L14 84M60 196L72 168L96 178L108 152M150 10L162 30L152 48M262 110L246 130L258 158L240 190"/><circle class="ink" cx="46" cy="166" r="22"/><circle class="ink" cx="46" cy="166" r="7"/><path class="ink" d="M46 144v15M46 173v15M24 166h15M53 166h15"/>${[[176, 192], [188, 186], [200, 192], [194, 180], [212, 188]].map(([x, y]) => `<circle class="ink" cx="${x}" cy="${y}" r="6"/>`).join('')}` },
  grove: { lead: 'A trail winds into the Forbidden Forest…', by: 'feet', way: 'M14 182C54 184 66 150 46 126S60 84 92 98S110 158 148 150S170 98 206 78',
    art: `${[[24, 20], [62, 12, 1.2], [104, 22], [136, 48, 1.1], [18, 78], [84, 112, .9], [112, 152, .8], [176, 138, 1.1], [214, 118], [246, 138, .9], [154, 8, .9]].map(a => tree(...a)).join('')}<path class="ink thin" d="M60 190q10-8 20 0M190 190q10-8 20 0M226 188q8-8 16 0"/><path class="ink" d="M128 108q-9-9-9-18l5 8 4-7 4 7 5-8q0 9-9 18z"/>` },
  conservatory: { lead: 'A hiss echoes through the pipes…', by: 'snake', way: 'M16 22C16 70 78 34 82 78S18 112 34 150S112 190 126 148S110 100 150 98S190 104 206 80',
    art: `<path class="ink" d="M6 8H30M6 8V196H262V8H108M108 8V24M30 8V18"/><circle class="ink" cx="188" cy="154" r="32"/><circle class="ink thin" cx="188" cy="154" r="24"/>${[0, 60, 120, 180, 240, 300].map(a => `<path class="ink thin" transform="rotate(${a} 188 154)" d="M188 154q8-10 0-20"/>`).join('')}<path class="ink thin" d="M52 40h36M60 52h20M10 100h16M60 124h32M100 66h26M66 178h30M130 188h24"/><path class="ink" d="M128 30q10-8 20 0t20 0M128 42q10-8 20 0t20 0"/>` },
};
function mapHTML(id) {
  const p = PLACE[id];
  return `<div class="mapsheet"><svg viewBox="0 0 270 200" aria-hidden="true">${p.art}${p.by === 'feet' ? '' : `<path class="way ${p.by}" pathLength="1" d="${p.way}"/>`}<path class="way-line" d="${p.way}"/><g class="travel"></g></svg></div>`;
}
/* Footprints, the Gringotts cart or the snake follow the road. */
function walkMap(scene, id) {
  const p = PLACE[id], line = scene.querySelector('.way-line'), g = scene.querySelector('.travel'), len = line.getTotalLength();
  const spot = t => { const a = line.getPointAtLength(len * t), b = line.getPointAtLength(Math.min(len, len * t + 2)), c = line.getPointAtLength(Math.max(0, len * t - 2)); return [a.x, a.y, Math.atan2(b.y - c.y, b.x - c.x) * 57.3]; };
  if (p.by === 'feet') {
    const n = 13;
    g.innerHTML = Array.from({ length: n }, (_, i) => { const [x, y, a] = spot(.03 + i * .9 / n); return `<g class="step" style="--d:${(.6 + i * .1).toFixed(2)}s" transform="translate(${x} ${y}) rotate(${a + 90}) translate(${i % 2 ? 4.5 : -4.5} 0)"><ellipse rx="3.2" ry="5.800"/><circle cy="9" r="2.400"/></g>`; }).join('');
    return;
  }
  if (p.by === 'cart') g.innerHTML = '<g class="cart"><path d="M-13 -12H13L9 2H-9Z" fill="#7a3d12" stroke="#2c1605" stroke-width="2"/><circle cx="-6" cy="4" r="3.600"/><circle cx="6" cy="4" r="3.600"/><circle cx="0" cy="-16" r="4.500" fill="#f2b83a"/></g>';
  else g.innerHTML = '<g class="head"><path d="M-9 -6Q4 -9 11 0Q4 9 -9 6Z"/><circle cx="3" cy="-3" r="1.400" fill="#ffe24a"/><circle cx="3" cy="3" r="1.400" fill="#ffe24a"/></g>';
  const el = g.firstElementChild, t0 = performance.now() + 600;
  const go = now => {
    if (!scene.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - t0) / 1350)), [x, y, a] = spot(t * .97);
    el.setAttribute('transform', `translate(${x} ${y}) rotate(${p.by === 'cart' && Math.abs(a) > 90 ? a + 180 : a})`);
    if (t < 1) requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}

const FANG = '<g class="hx-fang"><path d="M104 -6Q140 -14 150 12Q152 66 121 118Q124 62 104 34Q94 12 104 -6Z" fill="#f4ead0" stroke="#9c8a5e" stroke-width="3"/><path d="M116 4Q132 40 123 92" fill="none" stroke="#cbbb8d" stroke-width="3"/></g>';
const SWORD = '<g class="hx-sword"><path d="M112 8L120 -8L128 8V150L120 168L112 150Z" fill="#eef6ff" stroke="#8ba3bd" stroke-width="2.500"/><path d="M120 0V158" stroke="#a9bfd6" stroke-width="2"/><path d="M84 4h72v10H84z" transform="translate(0 -14)" fill="#d9ab55" stroke="#7a5418" stroke-width="2"/><path d="M114 -52h12v40h-12z" fill="#7a5418"/><circle cx="120" cy="-60" r="11" fill="#d1182e" stroke="#e8c275" stroke-width="4"/></g>';
const halves = art => `<g class="hx-left" clip-path="url(#hx-l)">${art}</g><g class="hx-right" clip-path="url(#hx-r)">${art}</g>`;

const HORCRUX = {
  hall: { name: 'Ravenclaw\'s Diadem', end: 'burns in Fiendfyre', colors: ['#ff7a2a', '#ffd04a', '#fff0a3'], wash: 'rgba(255, 110, 30, .75)',
    art: `<g class="hx-obj"><path d="M34 158Q120 196 206 158L200 134Q186 112 172 132Q158 70 146 108Q132 30 120 30Q108 30 94 108Q82 70 68 132Q54 112 40 134Z" fill="#dfe9f5" stroke="#7f93ad" stroke-width="4" stroke-linejoin="round"/><path d="M48 148Q120 180 192 148" fill="none" stroke="#8fa6c2" stroke-width="4"/><path d="M120 54L136 88L120 124L104 88Z" fill="#2f6fe0" stroke="#bcd8ff" stroke-width="3"/><circle cx="74" cy="138" r="8" fill="#5b95f2"/><circle cx="166" cy="138" r="8" fill="#5b95f2"/></g>`,
    strike(scene) { scene.insertAdjacentHTML('afterbegin', `<div class="overwhelm flame" style="--c:#ff7a3d">${OVERWHELM.flame.art()}</div>`); } },
  library: { name: 'Tom Riddle\'s Diary', end: 'bleeds its ink away', colors: ['#3d5bff', '#a9c2ff', '#ffffff'], wash: 'rgba(60, 80, 220, .6)',
    art: `<g class="hx-obj"><path d="M14 66Q70 46 120 70Q170 46 226 66V196Q170 178 120 200Q70 178 14 196Z" fill="#2a1a14" stroke="#120a08" stroke-width="5"/><path d="M24 62Q74 44 120 68V188Q74 168 24 184Z" fill="#f3e6c4"/><path d="M216 62Q166 44 120 68V188Q166 168 216 184Z" fill="#eadbb3"/><g stroke="#7a6a4a" stroke-width="3" fill="none" opacity=".7"><path d="M38 84Q74 72 106 88M38 104Q74 92 106 108M38 124Q74 112 106 128M134 88Q170 72 202 84M134 108Q170 92 202 104M134 128Q170 112 202 124"/></g>
      <g fill="#0c1238" class="hx-ink"><path style="--i:0" d="M121 92Q150 84 152 112Q170 130 144 142Q132 168 114 146Q82 148 94 122Q88 94 121 92Z"/><circle style="--i:2" cx="70" cy="104" r="19"/><circle style="--i:3" cx="176" cy="98" r="17"/><path style="--i:4" d="M52 146Q80 132 92 156Q86 182 60 174Q40 166 52 146Z"/><path style="--i:5" d="M160 146Q192 136 200 158Q190 180 168 172Q150 164 160 146Z"/></g>
      <g stroke="#cfe0ff" stroke-width="5" stroke-linecap="round" class="hx-rays"><path d="M120 112L60 10M120 112L180 10M120 112L8 100M120 112L232 100M120 112L120 -10"/></g></g>${FANG}` },
  spire: { name: 'Marvolo Gaunt\'s Ring', end: 'cracks in a bolt of lightning', colors: ['#ffd87a', '#b9d8ff', '#ffffff'], wash: 'rgba(150, 190, 255, .7)',
    art: `<g class="hx-obj"><circle cx="120" cy="156" r="56" fill="none" stroke="#7a5418" stroke-width="24"/><circle cx="120" cy="156" r="56" fill="none" stroke="#e2b04a" stroke-width="17"/><path d="M78 120A56 56 0 0 1 112 101" fill="none" stroke="#fff0b8" stroke-width="6" stroke-linecap="round"/>${halves('<path d="M96 26H144L170 54V84L144 112H96L70 84V54Z" fill="#15151f" stroke="#e2b04a" stroke-width="6"/><path d="M120 40L148 94H92ZM120 40V94" fill="none" stroke="#d9ab55" stroke-width="4"/><circle cx="120" cy="77" r="16" fill="none" stroke="#d9ab55" stroke-width="4"/>')}
      <path class="hx-crack" pathLength="1" d="M124 22L112 48L128 64L114 84L122 116L106 140M112 48L92 60M128 64L152 74" fill="none" stroke="#fff" stroke-width="5"/></g>`,
    strike() { for (let i = 0; i < 5; i++) setTimeout(() => FX.bolt(FX.W * (.3 + Math.random() * .4), 0, FX.W / 2, FX.H * .4, i % 2 ? '#dbe9ff' : '#7fb2ff', 26, 6 - i * .7), i * 120); } },
  vault: { name: 'Hufflepuff\'s Cup', end: 'melts among the cursed gold', colors: ['#ffc83d', '#fff0a3', '#d98b1c'], wash: 'rgba(255, 190, 50, .65)',
    art: `<g class="hx-coins">${Array.from({ length: 16 }, (_, i) => `<g style="--i:${i};--x:${(i * 67) % 250 - 125}px"><circle cx="120" cy="196" r="${9 + i % 3 * 2}" fill="#f2b83a" stroke="#8a5a12" stroke-width="3"/></g>`).join('')}</g><ellipse class="hx-pool" cx="120" cy="206" rx="92" ry="17" fill="#f7bd3c" stroke="#b87514" stroke-width="3"/>
      <g class="hx-obj hx-melt"><path d="M70 66Q20 60 30 104Q40 138 86 134M170 66Q220 60 210 104Q200 138 154 134" fill="none" stroke="#c98a22" stroke-width="11"/><path d="M62 44H178Q180 128 134 148V176Q160 180 164 200H76Q80 180 106 176V148Q60 128 62 44Z" fill="#eeb63c" stroke="#8a5a12" stroke-width="5" stroke-linejoin="round"/><path d="M62 44H178V58H62Z" fill="#ffe08a"/><path d="M80 66Q80 112 102 130" fill="none" stroke="#fff3c4" stroke-width="7" stroke-linecap="round"/><path d="M120 74L140 86V106L120 122L100 106V86Z" fill="#5a3a10"/><path d="M112 88V108M128 88V108M112 98H128" stroke="#ffe08a" stroke-width="4"/></g>${FANG}` },
  grove: { name: 'Slytherin\'s Locket', end: 'is split by the sword of Gryffindor', colors: ['#63e08f', '#d9ffe6', '#e8c275'], wash: 'rgba(40, 190, 100, .65)',
    art: `<g class="hx-obj">${halves('<path d="M62 4Q84 44 120 48Q156 44 178 4" fill="none" stroke="#c99a3e" stroke-width="6" stroke-dasharray="9 5"/><path d="M92 48H148L196 88V152L148 200H92L44 152V88Z" fill="#dba844" stroke="#6f4a12" stroke-width="6" stroke-linejoin="round"/><path d="M98 64H142L178 94V146L142 184H98L62 146V94Z" fill="#0f4a2c" stroke="#f3d48d" stroke-width="4"/><path d="M150 94Q140 76 116 80Q88 86 96 108Q104 122 124 126Q152 132 146 154Q136 174 108 168Q92 164 88 150" fill="none" stroke="#6ff0a0" stroke-width="12" stroke-linecap="round"/>')}</g>${SWORD}`,
    strike() { FX.smoke(FX.W / 2, FX.H * .42, { count: 34, colors: ['#0d2417', '#16402a', '#05100a'] }); } },
  conservatory: { name: 'Nagini', end: 'falls to the sword and turns to dust', colors: ['#9fe08a', '#4a5a3c', '#e6ffd6'], wash: 'rgba(70, 120, 60, .7)',
    art: `<g class="hx-obj hx-snake"><g fill="none" stroke-linecap="round"><path d="M40 204H188Q222 200 208 176Q196 160 92 168Q54 168 62 144Q72 126 150 134Q190 134 178 108Q166 90 120 92Q98 88 106 62" stroke="#1c2a14" stroke-width="32"/><path class="hx-body" pathLength="60" d="M40 204H188Q222 200 208 176Q196 160 92 168Q54 168 62 144Q72 126 150 134Q190 134 178 108Q166 90 120 92Q98 88 106 62" stroke="#6f9a4a" stroke-width="24"/><path d="M40 204H188Q222 200 208 176Q196 160 92 168Q54 168 62 144Q72 126 150 134Q190 134 178 108Q166 90 120 92Q98 88 106 62" stroke="#2c4020" stroke-width="9" stroke-dasharray="3 17"/></g>
      <path d="M84 60Q76 30 106 16Q138 22 134 54Q126 78 106 78Q90 76 84 60Z" fill="#7fae55" stroke="#1c2a14" stroke-width="4"/><path d="M92 44l12 5M126 42l-12 6" stroke="#1c2a14" stroke-width="3"/><circle cx="97" cy="51" r="5" fill="#ffe24a"/><circle cx="121" cy="50" r="5" fill="#ffe24a"/><path class="hx-tongue" d="M108 76V96M108 96l-6 9M108 96l6 9" fill="none" stroke="#e2334a" stroke-width="3.500" stroke-linecap="round"/></g>${SWORD}`,
    strike() { for (let i = 0; i < 3; i++) setTimeout(() => FX.smoke(FX.W * (.42 + i * .08), FX.H * .44, { count: 20, colors: ['#1a2414', '#33402a', '#0a0f08'] }), i * 260); } },
};

/* Second half of the search: the map fades and the object appears. */
function horcruxHTML(id) {
  return `<svg class="hx hx-${id}" viewBox="0 0 240 240" aria-hidden="true"><defs><clipPath id="hx-l"><path d="M-80 -60H126L112 60L128 100L112 150L122 300H-80Z"/></clipPath><clipPath id="hx-r"><path d="M320 -60H126L112 60L128 100L112 150L122 300H320Z"/></clipPath></defs>${HORCRUX[id].art}</svg>`;
}
const HX_STRIKE = 3300;
function destroyHorcrux(scene, id) {
  const h = HORCRUX[id];
  later(scene, 2150, () => { const [x, y] = FX.at(scene.querySelector('.hx')); FX.smoke(x, y, { count: 16, colors: ['#12301f', '#0a1a11'] }); FX.ring(x, y, '#63e08f', 180, 4); });
  later(scene, HX_STRIKE, () => {
    const [x, y] = FX.at(scene.querySelector('.hx'));
    h.strike?.(scene); shake(600);
    FX.burst(x, y, { count: 90, speed: 8, colors: h.colors }); FX.ring(x, y, h.colors[0], 320, 8);
    scene.insertAdjacentHTML('beforeend', `<div class="wash" style="--c:${h.wash}"></div>`);
  });
  later(scene, HX_STRIKE + 1100, () => { const [x, y] = FX.at(scene.querySelector('.hx')); FX.burst(x, y, { count: 120, speed: 5, life: 90, lift: 1.5, gravity: -.01, colors: h.colors }); });
}

/* The school crest cracks a little more with every failed vote. */
const CRACKS = ['M52 -2L46 14L56 26L48 40L55 50', 'M55 50L42 62L50 76L38 92M48 40L30 34L22 42M56 26L74 22L82 30', 'M38 92L46 102L40 122M55 50L72 60L68 78L84 90M42 62L24 66L12 60'];
function sceneUnrest(level) {
  const chaos = level >= 3, crest = `${SIGIL.crest}<svg class="un-cracks" viewBox="0 0 100 116">${CRACKS.slice(0, level).map((d, i) => `<path pathLength="1" class="${i === level - 1 ? 'new' : ''}" d="${d}"/><path pathLength="1" class="hot ${i === level - 1 ? 'new' : ''}" d="${d}"/>`).join('')}</svg>`;
  Cinema.play(scene => {
    Sound.scene('unrest', { level });
    scene.classList.add('unrest', 'l' + Math.min(level, 3));
    scene.innerHTML = `<div class="un-crest">${chaos ? `<div class="un-half a">${crest}</div><div class="un-half b">${crest}</div>` : crest}</div>
      <div class="un-flames" role="img" aria-label="Chaos ${level} of 3">${[1, 2, 3].map(i => `<i class="${i < level ? 'on' : i === level ? 'on now' : ''}">🔥</i>`).join('')}</div>
      <div class="cine-title bad ${chaos ? 'big' : ''}" style="--d:.9s">${['Chaos 1 of 3', 'Chaos 2 of 3', 'Chaos!'][Math.min(level, 3) - 1]}</div>
      <div class="cine-sub" style="--d:1.3s">${['After 2 more failed votes, the top card is revealed and passed.', 'After 1 more failed vote, the top card is revealed and passed.', '3 failed votes in a row. The top card is revealed and passed.'][Math.min(level, 3) - 1]}</div>
      <div class="wash" style="--c:rgba(190, 30, 50, ${.25 + level * .15});--d:.6s"></div>`;
    later(scene, 650, () => {
      const [x, y] = FX.at(scene.querySelector('.un-crest'));
      shake(300 + level * 250);
      FX.burst(x, y, { count: 24 + level * 26, speed: 4 + level * 1.5, gravity: .16, colors: ['#e8c275', '#8a7f6b', '#ff6b5e'] });
      FX.smoke(x, y + 60, { count: 8 + level * 6, colors: ['#4a4038', '#2b2530'] });
      if (chaos) for (let i = 0; i < 4; i++) setTimeout(() => scene.isConnected && FX.bolt(FX.W * Math.random(), 0, x, y, i % 2 ? '#ff8a8a' : '#ffd0d0', 24, 5), i * 150);
    });
    return chaos ? 3600 : 3300;
  });
}
