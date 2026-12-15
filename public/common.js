/* Shared rendering helpers + cinematic scenes for each game moment. */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SIGIL = {
  ward: `<svg viewBox="0 0 64 64" class="sigil"><g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M28 31C25 23 14 23 12 10M14 18C9 17 6 13 5 8M19 23C18 17 19 12 22 6M36 31C39 23 50 23 52 10M50 18C55 17 58 13 59 8M45 23C46 17 45 12 42 6"/></g><path fill="currentColor" d="M32 29c-5 0-9 3-9 9 0 7 4 10 5 17 .6 5 7.400 5 8 0 1-7 5-10 5-17 0-6-4-9-9-9zM23 37L12 32c1 7 5 10 11 10zM41 37l11-5c-1 7-5 10-11 10z"/></svg>`,
  curse: `<svg viewBox="0 0 64 64" class="sigil"><path fill="currentColor" fill-rule="evenodd" d="M32 3C20 3 13 11 13 21c0 6 2 9 5 12l1 7h26l1-7c3-3 5-6 5-12C51 11 44 3 32 3zM24.500 16a5 5.500 0 1 0 .01 0zM39.500 16a5 5.500 0 1 0 .01 0zM32 27l-3 6h6z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M32 40c0 7-14 4-13 10s25 1 25 7-13 4-15 2"/><path fill="currentColor" d="M30 55l-9 3 7 5 5-3z"/></svg>`,
  anchor: `<svg viewBox="0 0 64 64" class="sigil"><path d="M18 2q2 12 14 14Q44 14 46 2" fill="none" stroke="currentColor" stroke-width="2.500"/><path d="M32 15l15 8 4 16-19 23-19-23 4-16z" fill="currentColor"/><path d="M38 29c-3-4-12-3-12 2 0 6 12 3 12 9 0 5-9 6-12 2" fill="none" stroke="#0c2a19" stroke-width="3.500" stroke-linecap="round"/></svg>`,
  phoenix: `<svg viewBox="0 0 64 64" class="sigil"><path fill="currentColor" d="M32 12c3 0 5 2 5 5 0 2-1 4-2 6 3-1 6-4 8-8 1 3 1 5 0 8 4-2 7-6 9-11 1 4 1 7-1 11 4-1 7-3 10-8-2 14-12 24-24 25 3 6 4 12 1 21-2-5-3-9-6-13-3 4-4 8-6 13-3-9-2-15 1-21C15 39 5 29 3 15c3 5 6 7 10 8-2-4-2-7-1-11 2 5 5 9 9 11-1-3-1-5 0-8 2 4 5 7 8 8-1-2-2-4-2-6 0-3 2-5 5-5z"/><path fill="currentColor" d="M36 14l7 2-7 3zM30 12l-3-7 4 5 1-8 2 8 4-5-3 7z"/></svg>`,
  crest: `<svg viewBox="0 0 100 116" class="sigil"><defs><clipPath id="shield"><path d="M6 8q22 6 44-5 22 11 44 5v48c0 30-22 46-44 56C28 102 6 86 6 56z"/></clipPath></defs><g clip-path="url(#shield)"><path fill="#7c1420" d="M0 0h50v56H0z"/><path fill="#145138" d="M50 0h50v56H50z"/><path fill="#c9921f" d="M0 56h50v60H0z"/><path fill="#1d3c7a" d="M50 56h50v60H50z"/></g><g font-size="23" text-anchor="middle"><text x="27" y="40">🦁</text><text x="73" y="40">🐍</text><text x="29" y="84">🦡</text><text x="71" y="84">🦅</text></g><path d="M50 3v108M6 56h88" stroke="#e8c275" stroke-width="3"/><path d="M6 8q22 6 44-5 22 11 44 5v48c0 30-22 46-44 56C28 102 6 86 6 56z" fill="none" stroke="#e8c275" stroke-width="4"/><circle cx="50" cy="56" r="13" fill="#2a1530" stroke="#e8c275" stroke-width="3"/><path d="M54 45l-11 13h6l-3 10 11-14h-6z" fill="#ffe39a"/></svg>`,
  logo: `<svg viewBox="0 0 64 64" class="sigil"><path d="M39 3 15 35h14l-6 26 27-36H35z" fill="currentColor"/></svg>`,
};

const POWER = {
  peek: { name: 'Prophecy Orb', icon: '🔮', short: 'Peek' },
  truth: { name: 'Veritaserum', icon: '🧪', short: 'Truth' },
  appoint: { name: 'Sorting Hat', icon: '🎩', short: 'Choose' },
  banish: { name: 'Azkaban', icon: '⛓️', short: 'Azkaban' },
};
const ELEMENT = {
  flame: { icon: '🔥', name: 'Incendio', color: '#ff7a3d' },
  tide: { icon: '🌊', name: 'Aguamenti', color: '#4ab8ff' },
  vine: { icon: '🌿', name: 'Devil\'s Snare', color: '#6ee07a' },
};
const ACT_NAMES = ['', 'Welcome to Hogwarts', 'Dark Times', 'The Battle of Hogwarts'];
const ROMAN = ['', 'I', 'II', 'III'];

function pname(s, id) {
  const p = s.players.find(p => p.id === id);
  return p ? p.name : '?';
}

function cardHTML(card, extra = '') {
  const isWard = card === 'ward';
  return `<div class="decree ${card} ${extra}"><div class="decree-inner">${SIGIL[card]}<span>${isWard ? 'Patronus' : 'Dark Mark'}</span></div></div>`;
}

function tracksHTML(s, compact = false) {
  const g = s.game;
  const fresh = s.phase === 'enacted' && g.lastEnacted ? g.lastEnacted.card : null;
  let ward = '', curse = '';
  for (let i = 1; i <= 5; i++) {
    const on = g.wards >= i;
    ward += `<div class="slot ward ${on ? 'on' : ''} ${fresh === 'ward' && g.wards === i ? 'latest' : ''}">${on ? SIGIL.ward : (i === 5 ? '<b>★</b>' : '')}</div>`;
  }
  for (let i = 1; i <= 6; i++) {
    const on = g.curses >= i;
    const pw = g.powers[String(i)];
    const label = i === 6 ? '<b>☠</b>' : pw ? `<i title="${POWER[pw].name}">${POWER[pw].icon}</i>` : '';
    curse += `<div class="slot curse ${on ? 'on' : ''} ${fresh === 'curse' && g.curses === i ? 'latest' : ''} ${i >= 3 ? 'danger' : ''}">${on ? SIGIL.curse : label}</div>`;
  }
  /* every failed vote lights one step; after the third, the top card is passed without a vote */
  const steps = [1, 2, 3].map(i => `<li class="${g.tracker >= i ? 'on' : ''}">Chaos</li>`).join('') + `<li class="end ${g.tracker >= 3 ? 'on' : ''}">Reveal and pass the top card</li>`;
  return `
    <div class="tracks ${compact ? 'compact' : ''}">
      <div class="track ward-track"><div class="track-label">Patronus <em>${g.wards}/5</em></div><div class="slots">${ward}</div></div>
      <div class="track curse-track"><div class="track-label">Dark Marks <em>${g.curses}/6</em></div><div class="slots">${curse}</div></div>
      <ol class="chaos-steps" aria-label="Failed votes in a row: ${g.tracker} of 3" title="Each failed vote lights one step. A successful vote starts again.">${steps}</ol>
      <div class="track-meta">
        <span class="deckinfo" title="Decrees in deck / discard">📜 ${g.deck} · 🗑 ${g.discard}</span>
        <span class="anchorsinfo" title="Horcruxes remaining">${SIGIL.anchor}${g.anchorsLeft}/${g.anchorsTotal}</span>
      </div>
      ${g.curses >= 3 ? `<div class="warning">⚠ 3+ Dark Marks: if Voldemort is elected as Harry, the Death Eaters win</div>` : ''}
    </div>`;
}

function locationsHTML(s, opts = {}) {
  const g = s.game;
  const mine = opts.anchorLocs || [];
  return `<div class="locations">${s.locations.map(l => {
    const searched = l.id in g.searched;
    const destroyed = searched && g.searched[l.id];
    const recent = g.lastSearch && g.lastSearch.location === l.id && (s.phase === 'searchResult');
    const selectable = opts.selectable && !searched;
    const cls = ['loc', searched ? (destroyed ? 'destroyed' : 'empty') : 'unknown', recent ? 'recent' : '',
      selectable ? 'selectable' : '', opts.selected === l.id ? 'selected' : '', mine.includes(l.id) ? 'mine' : ''].join(' ');
    const stateTxt = destroyed ? 'Horcrux destroyed' : searched ? 'Searched · empty' : mine.includes(l.id) ? 'Hidden here' : 'Unsearched';
    return `<button class="${cls}" data-loc="${l.id}" ${selectable ? '' : 'disabled'}>
      <span class="loc-icon">${l.icon}</span><span class="loc-name">${esc(l.name)}</span>
      <span class="loc-state">${destroyed ? SIGIL.anchor : ''}${stateTxt}</span></button>`;
  }).join('')}</div>`;
}

function statusText(s) {
  const g = s.game, n = id => esc(pname(s, id));
  if (!g) return 'Gathering in the lobby…';
  switch (s.phase) {
    case 'reveal': return `Check your secret role. <em>${g.ready.length}/${s.players.length} ready</em>`;
    case 'event': return `An event unfolds: <b>${esc(s.eventInfo[g.event]?.name)}</b>`;
    case 'nominate': return `Dumbledore <b>${n(g.hm)}</b> is choosing Harry…`;
    case 'vote': return `Vote on <b>${n(g.hm)}</b> &amp; <b>${n(g.nominee)}</b> <em>${g.voted.length}/${s.players.filter(p => p.alive).length} voted</em>`;
    case 'voteResult': return g.voteResult.passed ? `<span class="good">Lumos!</span> The government is elected.` : `<span class="bad">Nox.</span> The government is rejected.`;
    case 'hmDiscard': return `<b>${n(g.hm)}</b> studies three decrees in secret…`;
    case 'dpEnact': return `<b>${n(g.dp)}</b> chooses which decree to enact…`;
    case 'enacted': return g.lastEnacted.card === 'ward' ? `<span class="good">A Patronus is enacted.</span>` : `<span class="bad">A Dark Mark is enacted.</span>`;
    case 'search': return `<b>${n(g.hm)}</b> searches for a Horcrux…`;
    case 'searchResult': return g.lastSearch.found ? `<span class="good">A Horcrux is destroyed!</span>` : `Nothing was found.`;
    case 'peek': return `<b>${n(g.hm)}</b> gazes into the Prophecy Orb…`;
    case 'truth': return `<b>${n(g.hm)}</b> prepares Veritaserum…`;
    case 'appoint': return `<b>${n(g.hm)}</b> is choosing the next Dumbledore…`;
    case 'banish': return `<b>${n(g.hm)}</b> must send a wizard to Azkaban…`;
    case 'reaction': return `<b>${n(g.reaction.target)}</b> is responding to ${g.reaction.kind === 'truth' ? 'the Veritaserum' : 'the order to Azkaban'}…`;
    case 'truthResult': return `<b>${n(g.hm)}</b> learns the truth about <b>${n(g.reaction.target)}</b>…`;
    case 'duel': return `Wizard Duel: <b>${n(g.duel.a)}</b> vs <b>${n(g.duel.b)}</b>${g.duel.round > 1 ? ` <em>round ${g.duel.round}</em>` : ''}`;
    case 'duelResult': return g.duel.last.winner ? `<b>${n(g.duel.last.winner)}</b> wins the duel!` : `The spells cancel out!`;
    case 'fate': return `The castle holds its breath for <b>${n(g.fateVictim)}</b>…`;
    case 'resolution': return esc(g.resolution.text);
    case 'gameOver': return g.winner === 'light' ? `<span class="good">The Order of the Phoenix wins!</span>` : `<span class="bad">The Death Eaters win!</span>`;
  }
  return '';
}

/** How the story ends, shown under the winner everywhere. */
const fallen = winner => winner === 'light' ? '⚡ Voldemort has been killed' : '☠ Harry Potter has been killed';

/** People who joined after the game ended. They wait for the next one. */
const newWizards = s => s.game?.final ? s.players.filter(p => !s.game.final.some(f => f.id === p.id)) : [];

/** Everyone who played, with their role, even if they have already quit. */
function finalRoles(s) {
  const g = s.game, jailed = new Set(s.players.filter(p => !p.alive).map(p => p.id));
  return (g.final || s.players.map(p => ({ id: p.id, name: p.name, icon: p.icon, ...g.roles?.[p.id] })))
    .map(p => ({ ...p, side: p.team === 'dark' ? "On Voldemort's side" : "On Harry's side", jailed: jailed.has(p.id) }));
}

function logHTML(s, max = 30) {
  return s.log.slice(-max).reverse().map(l => `<li class="log-${l.kind}">${esc(l.text)}</li>`).join('');
}

/* ---------------------------------------------------------------- scenes */

const SILVER = ['#cfeeff', '#ffffff', '#8fd8ff'], GREEN = ['#63e08f', '#b6ffd0', '#1f9c57'], FIRE = ['#ffd87a', '#ff9a2e', '#ff5a2e', '#fff3c4'];

/** Runs `fn` later, unless the player has already skipped the scene. */
function later(scene, ms, fn) { setTimeout(() => scene.isConnected && !scene.classList.contains('out') && fn(), ms); }
function shake(ms = 450) { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), ms); }

function sceneStart(s, f) {
  Cinema.play(scene => {
    Sound.scene('start');
    scene.innerHTML = `<div class="letter"><div class="env"></div>
      <div class="page"><b>Hogwarts School</b><span>Dear ${s.me ? esc(s.me.name) : 'wizards'},<br>${f.again ? 'the host restarted the game.<br>A new secret role is waiting.' : 'your secret role is waiting.<br>Trust no one.'}</span></div>
      <div class="pocket"></div><div class="flap"></div><div class="wax">${SIGIL.logo}</div></div>`;
    later(scene, 1150, () => { const [x, y] = FX.at(scene.querySelector('.wax')); FX.burst(x, y, { count: 50, speed: 6, colors: ['#e2453c', '#ffd87a', '#fff'] }); });
    return 4300;
  });
}

function sceneAppoint(s, f) {
  Cinema.play(scene => {
    Sound.scene('appoint');
    scene.innerHTML = `<div class="hat">🎩</div><div class="cine-sub">The Sorting Hat chooses…</div><div class="cine-title" style="--d:1.2s">${esc(pname(s, f.target))}</div><div class="cine-sub" style="--d:1.500s">will be the next Dumbledore</div>`;
    later(scene, 1300, () => FX.burst(FX.W / 2, FX.H * .55, { count: 70, speed: 7, colors: FIRE }));
    return 3600;
  });
}

const doubled = r => `🗣️ Sonorus: ${r.doubled === 1 ? 'one vote' : `${r.doubled} votes`} counted twice`;
function sceneVotes(s) {
  const g = s.game, r = g.voteResult;
  const voters = s.players.filter(p => p.id in r.votes);
  Cinema.play(scene => {
    Sound.scene('votes', { n: voters.length, passed: r.passed });
    scene.innerHTML = `
      <div class="cine-title">The votes are cast</div>
      <div class="cine-sub">${esc(pname(s, g.hm))} &amp; ${esc(pname(s, g.nominee))}</div>
      <div class="runes">${voters.map((p, i) => `
        <div class="rune" style="--d:${0.35 + i * 0.14}s">
          <div class="rune-face rune-back"><span>${esc(p.name)}</span></div>
          <div class="rune-face rune-front ${r.votes[p.id] ? 'yes' : 'no'}">
            <b>${r.votes[p.id] ? '☀' : '☾'}</b><span>${esc(p.name)}</span><small>${r.votes[p.id] ? 'Lumos' : 'Nox'}</small>
          </div></div>`).join('')}</div>
      <div class="vote-verdict ${r.passed ? 'yes' : 'no'}" style="--d:${0.6 + voters.length * 0.14}s">
        ${r.passed ? 'LUMOS' : 'NOX'}<small>${r.yes} – ${r.no}</small></div>${r.doubled ? `<div class="cine-sub" style="--d:${0.9 + voters.length * 0.14}s">${doubled(r)}</div>` : ''}`;
    const t = (0.7 + voters.length * 0.14) * 1000;
    setTimeout(() => {
      const v = scene.querySelector('.vote-verdict');
      const [x, y] = FX.at(v);
      FX.burst(x, y, { count: 60, speed: 6, colors: r.passed ? ['#ffe39a', '#fff7d6', '#ffc14d'] : ['#9a6bff', '#5b3aa8', '#d9c2ff'] });
      FX.ring(x, y, r.passed ? '#ffd87a' : '#a47aff', 260, 5);
      scene.insertAdjacentHTML('beforeend', `<div class="wash" style="--c:${r.passed ? 'rgba(255,225,140,.95)' : 'rgba(70,40,150,.9)'}"></div>`);
    }, t);
    return t + 1900;
  });
}

function sceneEnact(card, chaos) {
  Cinema.play(scene => {
    Sound.scene(card);
    const ward = card === 'ward', colors = ward ? SILVER : GREEN;
    if (!ward) scene.classList.add('avada');
    scene.innerHTML = `
      ${chaos ? '<div class="cine-sub chaos">Chaos! The top card is revealed and passed…</div>' : ''}
      <div class="scroll ${card}">
        <div class="rod top"></div>
        <div class="paper"><div class="paper-inner">
          <div class="decree-kicker">By order of the Ministry of Magic</div>
          <div class="decree-sigil">${SIGIL[card]}</div>
          <div class="decree-title">${ward ? 'Patronus' : 'Dark Mark'}</div>
        </div><div class="seal">${ward ? '✦' : '☠'}</div></div>
        <div class="rod bottom"></div>
      </div>
      <div class="wash" style="--c:${ward ? 'rgba(143,216,255,.8)' : 'rgba(47,191,107,.7)'};--d:2.4s"></div>
      <div class="under"><div class="cine-title ${ward ? '' : 'big'}" style="--d:${ward ? 2.7 : 2.4}s;color:${colors[0]}">${ward ? 'Expecto Patronum!' : 'Avada Kedavra!'}</div></div>`;
    later(scene, 1750, () => {
      const [x, y] = FX.at(scene.querySelector('.seal'));
      FX.burst(x, y, { count: 60, speed: 7, colors }); FX.ring(x, y, colors[0], 300, 6); shake(400);
    });
    later(scene, 2350, () => {
      FX.form(SIGIL[card], FX.W / 2, FX.H * .42, { colors, life: 124, driftX: ward ? FX.W * .7 : 0, driftY: ward ? -60 : -FX.H * .3 });
      if (ward) return;
      // the Killing Curse: a jet of green light from a wand below, then the Dark Mark
      const x = FX.W / 2, y = FX.H * .42;
      for (let i = 0; i < 4; i++) setTimeout(() => scene.isConnected && FX.bolt(FX.W * .96, FX.H, x, y, i % 2 ? '#b6ffd0' : '#39e67f', 30, 6 - i), i * 110);
      FX.burst(x, y, { count: 90, speed: 10, life: 60, gravity: 0, colors }); FX.ring(x, y, '#63e08f', Math.max(FX.W, FX.H) * .6, 10); shake(600);
      FX.smoke(x, FX.H * .72, { count: 26, colors: ['#123d25', '#0a2416', '#1f5a39'] });
    });
    return 4700;
  });
}

function sceneEvent(s, ev) {
  const info = s.eventInfo[ev];
  Cinema.play(scene => {
    Sound.scene('event', { ev });
    scene.innerHTML = `
      <div class="event-card"><div class="ev-inner">
        <div class="ev-face ev-back"><div class="ev-star">✦</div><span>An Event</span></div>
        <div class="ev-face ev-front ev-${ev}"><div class="ev-kicker">Event</div><div class="ev-name">${esc(info.name)}</div><div class="ev-text">${esc(info.text)}</div></div>
      </div></div>`;
    setTimeout(() => {
      const [x, y] = FX.at(scene.querySelector('.event-card'));
      FX.burst(x, y, { count: 50, speed: 5, colors: ['#ffe39a', '#c9a8ff', '#ffffff'] });
    }, 1150);
    return Infinity;  // an event stays until it is pressed away
  });
}

/* A spell explained like an event: what it does, when it works and where to cast it. */
function spellFace(info, kicker) {
  return `<div class="ev-inner"><div class="ev-face ev-back"><div class="ev-star">✦</div><span>A Spell</span></div>
    <div class="ev-face ev-front spell-front"><div class="ev-kicker">${esc(kicker)}</div><div class="spell-icon">${info.icon}</div><div class="ev-name">${esc(info.name)}</div>
      <div class="ev-text">${esc(info.desc)}</div>
      ${info.when ? `<dl><dt>When</dt><dd>${esc(info.when)}</dd><dt>Where</dt><dd>${esc(info.where)}</dd></dl>` : ''}</div></div>`;
}

/* The Wizard Duel, as one more card after the spells: who may duel, who beats whom, and what winning means. */
function duelFace(kicker) {
  const E = ELEMENT, beat = (a, b) => `<li>${E[a].icon} <b>${E[a].name}</b> beats ${E[b].icon} ${E[b].name}</li>`;
  return `<div class="ev-inner"><div class="ev-face ev-back"><div class="ev-star">⚡</div><span>A Duel</span></div>
    <div class="ev-face ev-front spell-front duel-front"><div class="ev-kicker">${esc(kicker)}</div><div class="spell-icon">⚡</div><div class="ev-name">Wizard Duel</div>
      <div class="ev-text">Ordered to Azkaban in Act III? Challenge Dumbledore, once per game. You both secretly pick a spell:</div>
      <ul class="duel-rules">${beat('flame', 'vine')}${beat('vine', 'tide')}${beat('tide', 'flame')}</ul>
      <dl><dt>Same spell</dt><dd>Pick again.</dd><dt>You win</dt><dd>You are safe. Nobody goes to Azkaban.</dd><dt>You lose</dt><dd>You go to Azkaban.</dd></dl></div></div>`;
}

function sceneSpell(info, kicker) {
  Cinema.play(scene => {
    Sound.scene('spellcard');
    scene.innerHTML = `<div class="event-card spell-card">${info === 'duel' ? duelFace(kicker) : spellFace(info, kicker)}</div>`;
    later(scene, 1150, () => { const [x, y] = FX.at(scene.querySelector('.event-card')); FX.burst(x, y, { count: 50, speed: 6, colors: ['#c9a8ff', '#ffe39a', '#fff'] }); });
    return Infinity;
  });
}

/* The secret answer to a spell this player just cast. */
function sceneAnswer(info, text) {
  Cinema.play(scene => {
    Sound.scene('spellcard');
    scene.innerHTML = `<div class="event-card spell-card">${spellFace({ icon: info.icon, name: info.name, desc: text }, 'Only you can see this')}</div>`;
    return Infinity;
  });
}

function sceneAct(act) {
  Cinema.play(scene => {
    Sound.scene('act' + act);
    scene.innerHTML = `${act === 2 ? `<div class="frost"></div><div class="reaper l">${ART.dementor}</div><div class="reaper r">${ART.dementor}</div>` : ''}
      <div class="act-banner act-${act}"><div class="act-num">Act ${ROMAN[act]}</div><div class="act-name">${ACT_NAMES[act]}</div></div>`;
    document.body.dataset.act = act;
    if (act === 1) later(scene, 300, () => FX.fireworks(['#ffd87a', '#ff6b5e', '#8fd8ff', '#63e08f'], 5));
    if (act === 2) later(scene, 500, () => FX.burst(FX.W / 2, -10, { count: 130, speed: 5, life: 150, gravity: .05, jitter: FX.W, colors: ['#e9f7ff', '#bfe3f5'] }));
    if (act === 3) {
      later(scene, 200, () => FX.form(SIGIL.curse, FX.W / 2, FX.H * .22, { size: Math.min(FX.W * .8, FX.H * .36), colors: GREEN, life: 170 }));
      [500, 1300, 2200].forEach((t, i) => later(scene, t, () => { const x = FX.W * [.2, .82, .5][i]; FX.bolt(x, 0, x + (i - 1) * 60, FX.H, '#8dffb5', 30, 4); shake(350); }));
    }
    return 3900;
  });
}

/* After the welcome to Hogwarts: what Dumbledore and Harry do, and how both jobs move around the table. */
function sceneJobs(s) {
  if (!s.game?.hm) return;
  const at = s.players.findIndex(p => p.id === s.game.hm), seats = [...s.players.slice(at), ...s.players.slice(0, at)].filter(p => p.alive);
  Cinema.play(scene => {
    Sound.scene('appoint');
    scene.classList.add('jobs');
    scene.innerHTML = `<h2>Two jobs, new every round</h2>
      <div class="job-cards">
        <div class="job"><i aria-hidden="true">🧙</i><div><b>Dumbledore</b><p>The leader of the round. Chooses a player to be Harry. Then gets 3 cards, throws 1 away in secret and gives 2 to Harry.</p></div></div>
        <div class="job"><i aria-hidden="true">⚡</i><div><b>Harry</b><p>The helper of the round. Puts 1 of the 2 cards on the board and throws the other away in secret.</p></div></div>
      </div>
      <div class="job-round"><b>🔄 How the jobs move</b><ol class="job-seats">${seats.map(p => `<li>${avatar(p)}<span>${esc(p.name)}</span></li>`).join('')}</ol>
        <p><b>${esc(seats[0].name)}</b> is the first Dumbledore. Each round the next player becomes Dumbledore and chooses a new Harry. Then everyone votes on the two.</p></div>
      <p class="job-note">These are only jobs. Your secret role is something else.</p>`;
    const li = [...scene.querySelectorAll('.job-seats li')];
    let i = 0;
    const move = () => {
      if (!scene.isConnected) return;
      li.forEach((el, n) => { el.classList.toggle('hm', n === i % li.length); el.classList.toggle('dp', n === (i + 2 + i % 2) % li.length); });
      i++; setTimeout(move, 1500);
    };
    move();
    return s.me ? Infinity : 16000;  // a phone waits for its player; the shared board goes on by itself
  });
}

function sceneSearch(s, f) {
  const loc = s.locations.find(l => l.id === f.location);
  Cinema.play(scene => {
    Sound.scene('search', f);
    scene.innerHTML = `
      <div class="${f.found ? 'lead' : ''}"><div class="cine-sub">${PLACE[loc.id].lead}</div></div>
      <div class="hx-stage"><div class="mapwrap map-${loc.id} ${f.found ? 'found' : ''}">${mapHTML(loc.id)}
        <div class="maploc"><span>${loc.icon}</span>${esc(loc.name)}</div></div>${f.found ? horcruxHTML(loc.id) : ''}</div>
      <div class="cine-title result" style="--d:${f.found ? 2.3 : 2.2}s">${f.found ? `${esc(HORCRUX[loc.id].name)}!` : 'Nothing but dust.'}</div>
      ${f.found ? `<div class="cine-sub hx-end" style="--d:3.9s">The Horcrux ${HORCRUX[loc.id].end}.</div>` : ''}`;
    walkMap(scene, loc.id);
    if (f.found) { destroyHorcrux(scene, loc.id); return 7000; }
    later(scene, 2050, () => {
      const [x, y] = FX.at(scene.querySelector('.maploc'));
      FX.smoke(x, y, { count: 20, colors: ['#8a7f6b', '#5d5546'] });
    });
    return 4000;
  });
}

function sceneMortal() {
  Cinema.play(scene => {
    Sound.scene('mortal');
    scene.innerHTML = `<div class="cine-title big">Voldemort is mortal</div><div class="cine-sub">Every Horcrux has been destroyed. Sending Voldemort to Azkaban now ends the war.</div>`;
    setTimeout(() => FX.fireworks(['#ffd87a', '#c58bff', '#fff'], 4), 200);
    return 3800;
  });
}

function sceneTarget(s, f) {
  const truth = f.kind === 'truth';
  Cinema.play(scene => {
    Sound.scene(truth ? 'truthTarget' : 'banishTarget');
    scene.innerHTML = `${truth ? '' : `<div class="frost"></div><div class="reaper l">${ART.dementor}</div>`}
      <div class="target-sigil truth">${truth ? '🧪' : '⛓️'}</div>
      <div class="cine-title">${truth ? 'Veritaserum' : 'To Azkaban!'}</div>
      <div class="cine-sub"><b>${esc(pname(s, f.actor))}</b> points their wand at <b>${esc(pname(s, f.target))}</b></div>`;
    later(scene, 650, () => { const [x, y] = FX.at(scene.querySelector('.target-sigil')); FX.bolt(0, FX.H, x, y, truth ? '#cfeeff' : '#ff7a72', 24, 4); FX.burst(x, y, { count: 50, speed: 6, colors: truth ? SILVER : ['#ff7a72', '#fff'] }); });
    return 2700;
  });
}

function sceneTruth(s, f) {
  Cinema.play(scene => {
    Sound.scene('truth');
    scene.innerHTML = `<div class="vial"><div></div></div>
      <div class="cine-sub"><b>${esc(pname(s, f.target))}</b> drinks the Veritaserum.<br>Only Dumbledore learns the truth.</div>`;
    [500, 1000, 1500, 2000].forEach(t => later(scene, t, () => { const [x, y] = FX.at(scene.querySelector('.vial')); FX.burst(x, y - 90, { count: 14, speed: 2, lift: 1.5, gravity: -.02, life: 60, colors: SILVER }); }));
    return 3000;
  });
}

const shielded = f => f.kind === 'banish' ? 'Nobody goes to <b>Azkaban</b>.' : 'The <b>Veritaserum</b> is blocked.';
function sceneShield(s, f) {
  Cinema.play(scene => {
    Sound.scene('shield');
    scene.innerHTML = `<div class="dome"><span>🛡️</span></div><div class="cine-title">Protego!</div><div class="cine-sub">${shielded(f)}</div>`;
    setTimeout(() => { const [x, y] = FX.at(scene.querySelector('.dome')); FX.ring(x, y, '#9fe3ff', 260, 8); FX.burst(x, y, { count: 50, colors: ['#9fe3ff', '#fff'] }); }, 500);
    return 3200;
  });
}

/* Someone casts a spell from the Spellbook. Everyone sees which spell and what it does.
   No names: those, and what the caster finds out, are only sent to the caster. */
const CAST = {
  sight: { color: '#e8c275', did: () => 'Someone secretly sees the <b>top card</b> of the deck.', art: '<div class="cast-card">⚡</div><div class="eye"><div class="iris"></div></div>' },
  echo: { color: '#8fd8ff', did: () => 'Someone secretly learns which card the <b>last Dumbledore</b> threw away.',
    art: `<div class="cast-mind">🧠</div><svg viewBox="0 0 100 100" aria-hidden="true">${['M-40 20C-5 -8 18 60 46 46', 'M-44 60C-10 90 22 22 47 52', 'M140 16C104 -6 86 62 54 46', 'M146 70C106 96 82 30 53 54'].map((d, i) => `<path pathLength="1" d="${d}" style="--i:${i}"/>`).join('')}</svg>` },
  silver: { color: '#ffc14d', did: () => 'One vote <b>counts twice</b> in this election.', art: '<div class="cast-wave" style="--i:0"></div><div class="cast-wave" style="--i:1"></div><div class="cast-wave" style="--i:2"></div><div class="cast-x2">×2</div>' },
};
function sceneCast(s, f) {
  const c = CAST[f.spell], info = s.spellInfo[f.spell];
  Cinema.play(scene => {
    Sound.scene('cast', f);
    scene.innerHTML = `<div class="cast-who">A spell is cast</div><div class="cast-art" style="--c:${c.color}"><div class="cast-ring"></div>${c.art}</div>
      <div class="cine-title" style="--d:.350s">${info.icon} ${esc(info.name)}!</div><div class="cine-sub" style="--d:.9s">${c.did()}</div>`;
    later(scene, 700, () => { const [x, y] = FX.at(scene.querySelector('.cast-art')); FX.ring(x, y, c.color, 260, 6); FX.burst(x, y, { count: 60, speed: 6, colors: [c.color, '#fff', '#c9a8ff'] }); });
    return 4200;
  });
}

/* The winner's spell takes over the whole screen. */
const OVERWHELM = {
  flame: { does: 'burns', art() {
    const tongue = (x, w, h, c, i) => `<path class="ow-flame" style="--i:${i}" fill="${c}" d="M${x - w} 600C${x - w * 1.1} ${600 - h * .4} ${x - w * .2} ${600 - h * .5} ${x - w * .25} ${600 - h}C${x + w * .35} ${600 - h * .78} ${x + w * .3} ${600 - h * .55} ${x + w * .55} ${600 - h * .62}C${x + w * .6} ${600 - h * .4} ${x + w * 1.1} ${600 - h * .3} ${x + w} 600Z"/>`;
    const row = (n, h, c, o) => Array.from({ length: n }, (_, i) => tongue((i + .5) * 1000 / n + o, 1000 / n * .82, h * (.72 + .28 * Math.abs(Math.sin(i * 2.3 + o))), c, i)).join('');
    return `<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice">${row(7, 560, '#a81c08', 0)}${row(8, 430, '#f2590f', 30)}${row(9, 300, '#ffae2b', -20)}${row(10, 160, '#fff0a3', 15)}</svg>`; } },
  tide: { does: 'puts out', art() {
    const wave = (y, a, c, t) => `<g class="ow-wave" style="--t:${t}s"><path fill="${c}" d="M0 ${y}${[0, 1, 2, 3].map(i => `C${i * 500 + 125} ${y - a} ${i * 500 + 200} ${y - a} ${i * 500 + 250} ${y}S${i * 500 + 400} ${y + a} ${i * 500 + 500} ${y}`).join('')}V700H0Z"/></g>`;
    return `<svg viewBox="0 0 1000 600" preserveAspectRatio="none"><g class="ow-sea">${wave(70, 70, 'rgba(26, 92, 170, .85)', 2.6)}${wave(85, 62, 'rgba(220, 246, 255, .9)', 1.9)}${wave(100, 62, '#2f95dd', 1.9)}${wave(190, 46, 'rgba(120, 210, 255, .55)', 3.1)}${wave(330, 40, 'rgba(14, 62, 130, .7)', 2.3)}</g></svg>`; } },
  vine: { does: 'drinks', art() {
    const paths = ['M-20 620C120 470 10 330 150 250S240 60 110 20', 'M180 640C260 500 400 520 350 380S140 300 260 170', 'M1020 620C880 470 990 330 850 250S760 60 890 20', 'M820 640C740 500 600 520 650 380S860 300 740 170', 'M-30 120C120 60 210 140 330 60S520 40 560 -20', 'M1030 120C880 60 790 140 670 60S480 40 440 -20', 'M400 640C420 560 560 590 600 500', 'M-30 420C90 400 120 500 250 470S380 560 470 520', 'M1030 420C910 400 880 500 750 470S620 560 530 520'];
    const leaves = [[60, 470], [95, 330], [190, 215], [185, 95], [330, 470], [300, 330], [235, 230], [940, 470], [905, 330], [810, 215], [815, 95], [670, 470], [700, 330], [765, 230], [150, 95], [330, 60], [850, 95], [670, 60], [480, 560], [170, 490], [830, 490]];
    return `<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice">${paths.map((d, i) => `<path class="ow-vine" pathLength="1" d="${d}" stroke="#0c3517" stroke-width="27" style="--i:${i}"/><path class="ow-vine" pathLength="1" d="${d}" stroke="#2f9444" stroke-width="18" style="--i:${i}"/><path class="ow-vine" pathLength="1" d="${d}" stroke="#8be88f" stroke-width="4" style="--i:${i}"/>`).join('')}
      ${leaves.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${(i * 67) % 360})"><path class="ow-leaf" style="--i:${i}" fill="${i % 2 ? '#3fae55' : '#62cf6c'}" stroke="#0c3517" stroke-width="3" d="M0 0C14 -30 48 -30 68 0C48 26 14 26 0 0Z"/></g>`).join('')}</svg>`; } },
};
function sceneDuelSpell(s, f) {
  const d = s.game.duel, first = f.winner === d.a, won = first ? f.a : f.b, lost = first ? f.b : f.a, loser = first ? d.b : d.a, W = ELEMENT[won], L = ELEMENT[lost], O = OVERWHELM[won];
  Cinema.play(scene => {
    Sound.scene('duelSpell', { el: won });
    scene.innerHTML = `<div class="overwhelm ${won}" style="--c:${W.color}">${O.art()}</div>
      <div class="duel-say" style="--c:${W.color}"><div class="big-el">${W.icon}</div><div class="cine-title big" style="--d:.3s">${W.name}!</div>
      <div class="cine-sub" style="--d:.9s"><b>${esc(pname(s, f.winner))}</b>'s ${W.name} ${O.does} <b>${esc(pname(s, loser))}</b>'s ${L.name}.</div></div>`;
    [300, 700, 1100, 1500, 1900, 2300].forEach((t, i) => later(scene, t, () => FX.burst(FX.W * (.12 + (i * .31) % .8), FX.H * (won === 'vine' ? .5 : .8), { count: 34, speed: 8, life: 60, gravity: won === 'flame' ? -.06 : .12, colors: [W.color, '#fff', won === 'flame' ? '#ffd87a' : W.color] })));
    later(scene, 450, () => shake());
    return 3800;
  });
}
function sceneDuelStart(s, f) {
  Cinema.play(scene => {
    Sound.scene('duel');
    scene.innerHTML = `<div class="duel-intro"><div class="duelist left">${esc(pname(s, f.a))}</div><div class="vs">⚡</div><div class="duelist right">${esc(pname(s, f.b))}</div></div>
      <div class="cine-title">Wizard Duel!</div><div class="cine-sub">Incendio burns Devil's Snare · Devil's Snare drinks Aguamenti · Aguamenti puts out Incendio</div>`;
    [600, 1100, 1500].forEach(t => later(scene, t, () => {
      const [x, y] = FX.at(scene.querySelector('.vs'));
      FX.bolt(0, y, x, y, '#8fd8ff', 22, 3); FX.bolt(FX.W, y, x, y, '#ff7a72', 22, 3); FX.burst(x, y, { count: 36, speed: 7, colors: ['#fff', '#8fd8ff', '#ff7a72'] });
    }));
    return 3200;
  });
}

function sceneDuelResult(s, f) {
  const d = s.game.duel;
  Cinema.play(scene => {
    Sound.scene('duelResult', f);
    const win = f.winner, side = win === d.a ? 'left' : win === d.b ? 'right' : 'tie', A = ELEMENT[f.a], B = ELEMENT[f.b];
    scene.innerHTML = `
      <div class="duel-arena win-${side}">
        <div class="caster left"><div class="el">${A.icon}</div><div class="who">${esc(pname(s, d.a))}</div></div>
        <div class="wand left"></div><div class="clash"></div><div class="wand right"></div>
        <div class="caster right"><div class="el">${B.icon}</div><div class="who">${esc(pname(s, d.b))}</div></div>
      </div>
      <div class="cine-title result" style="--d:2.600s">${win ? `${esc(pname(s, win))} wins!` : 'The spells cancel out — again!'}</div>`;
    const tip = cls => { const r = scene.querySelector('.wand.' + cls).getBoundingClientRect(); return [cls === 'left' ? r.right : r.left, r.top + r.height / 2]; };
    // Two streams of magic push against each other, then the winner breaks through.
    let t = 0;
    const iv = setInterval(() => {
      if (!scene.isConnected || scene.classList.contains('out') || ++t > 22) { clearInterval(iv); return; }
      const [ax, ay] = tip('left'), [bx, by] = tip('right');
      const push = t < 14 ? Math.sin(t * .9) * .18 : side === 'left' ? (t - 14) / 16 : side === 'right' ? -(t - 14) / 16 : 0;
      const k = Math.max(0, Math.min(1, .5 + push)), x = ax + (bx - ax) * k, y = (ay + by) / 2;
      if (k > 0) FX.bolt(ax, ay, x, y, A.color, 11, 4);
      if (k < 1) FX.bolt(bx, by, x, y, B.color, 11, 4);
      FX.burst(x, y, { count: 10, speed: 5, life: 30, colors: [A.color, B.color, '#fff'] });
    }, 100);
    later(scene, 2500, () => {
      const [x, y] = FX.at(scene.querySelector('.caster.' + (side === 'left' ? 'right' : 'left')));
      const c = win === d.b ? B.color : A.color;
      if (win) { FX.burst(x, y, { count: 120, speed: 9, colors: [c, '#fff'] }); FX.ring(x, y, c, 300, 7); shake(); }
      else FX.smoke(FX.W / 2, y, { count: 30 });
    });
    return 4700;
  });
}

function sceneBanish(s, f) {
  const name = esc(pname(s, f.target));
  Cinema.play(scene => {
    Sound.scene(f.darklord ? 'voldemort' : 'banish');
    if (f.darklord) {
      scene.innerHTML = `<div class="wash" style="--c:rgba(255,200,100,.8);--d:1.800s"></div><div class="under"><div class="cine-title big" style="--d:1.900s">Voldemort is defeated!</div><div class="cine-sub" style="--d:2.1s">${name} was the Dark Lord</div></div>`;
      FX.form(SIGIL.curse, FX.W / 2, FX.H * .4, { colors: GREEN, life: 110, driftY: 80 });
      later(scene, 1300, () => { FX.bolt(0, FX.H * .9, FX.W / 2, FX.H * .4, '#ff5a4d', 34, 6); FX.burst(FX.W / 2, FX.H * .4, { count: 160, speed: 11, colors: FIRE }); shake(600); });
      return 4300;
    }
    scene.innerHTML = `<div class="frost"></div><div class="reaper l">${ART.dementor}</div><div class="reaper r">${ART.dementor}</div>
      <div class="prisoner">${name}</div><div class="bars">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i style="--i:${i}"></i>`).join('')}</div>
      <div class="verdict-plate">Sent to Azkaban</div>`;
    later(scene, 1950, () => { shake(400); FX.smoke(FX.W / 2, FX.H * .95, { count: 40 }); });
    return 3900;
  });
}

function sceneDeflect(s, f) {
  Cinema.play(scene => {
    Sound.scene('deflect');
    const name = esc(pname(s, f.target));
    scene.innerHTML = `<div class="wash" style="--c:rgba(47,191,107,.8)"></div><div style="height:34vh"></div><div class="cine-title big bad">The spell rebounds!</div>
      <div class="cine-sub">A Horcrux protects <b>${name}</b>.</div>
      <div class="reveal-dl" style="--d:1.600s">${name} is Voldemort</div>`;
    FX.form(SIGIL.curse, FX.W / 2, FX.H * .27, { size: Math.min(FX.W, FX.H * .5), colors: GREEN, life: 260 });
    [250, 900, 1600].forEach((t, i) => later(scene, t, () => {
      FX.bolt(i % 2 ? FX.W : 0, FX.H * .1 * i, FX.W / 2, FX.H * .3, i ? '#63e08f' : '#ff5a4d', 28, 5); FX.ring(FX.W / 2, FX.H * .3, '#63e08f', 420, 8); shake(400);
    }));
    return 5300;
  });
}

function sceneHeal(s, f) {
  Cinema.play(scene => {
    Sound.scene('heal');
    scene.innerHTML = `<div class="heal-beam"></div><div class="cine-title good">Saved!</div><div class="cine-sub">Remus Lupin secretly helps <b>${esc(pname(s, f.target))}</b>.</div>`;
    FX.form(SIGIL.ward, FX.W / 2, FX.H * .24, { size: Math.min(FX.W, FX.H) * .4, colors: SILVER, life: 150 });
    const iv = setInterval(() => FX.burst(FX.W / 2 + (Math.random() - .5) * 120, FX.H * 0.75, { count: 6, speed: 2, lift: 3, gravity: -0.05, colors: ['#7dffb3', '#d6ffe6', '#fff'], life: 80 }), 60);
    setTimeout(() => clearInterval(iv), 2200);
    return 3400;
  });
}

function sceneGameOver(s, f) {
  Cinema.play(scene => {
    Sound.scene(f.winner === 'light' ? 'win' : 'lose');
    const light = f.winner === 'light';
    const houses = light ? [['#7c1420', '#e8b04a', '🦁'], ['#145138', '#c5ccd3', '🐍'], ['#1d3c7a', '#c08a4a', '🦅'], ['#c9921f', '#1c1712', '🦡']] : [0, 1, 2, 3].map(() => ['#0a0f0c', '#2fbf6b', SIGIL.curse]);
    scene.innerHTML = `<div class="banners">${houses.map(([a, b, c], i) => `<div class="banner" style="--a:${a};--b:${b};--i:${i}">${c}</div>`).join('')}</div>
      <div class="under"><div class="cine-title big ${light ? '' : 'bad'}" style="--d:.8s">${light ? 'The Order of the Phoenix' : 'The Death Eaters'}</div><div class="cine-sub" style="--d:1.2s">${light ? 'is' : 'are'} victorious</div><div class="fallen" style="--d:2s">${fallen(f.winner)}</div></div>`;
    later(scene, 700, () => FX.form(light ? SIGIL.phoenix : SIGIL.curse, FX.W / 2, FX.H * .46, { colors: light ? FIRE : GREEN, life: 200, driftY: -FX.H * .6 }));
    if (light) FX.fireworks(['#ffd87a', '#ff6b5e', '#8fd8ff', '#63e08f'], 9);
    else [900, 1900, 2800].forEach((t, i) => later(scene, t, () => { const x = FX.W * [.25, .75, .5][i]; FX.bolt(x, 0, x, FX.H, '#8dffb5', 28, 4); shake(350); }));
    return 5000;
  });
}

/** Plays every effect the client hasn't seen yet. `opts.toast(text)` for minor moments. */
function playEffects(s, seen, opts = {}) {
  let fresh = (s.fx || []).filter(f => f.id > seen);
  const start = fresh.map(f => f.type).lastIndexOf('start');
  if (start >= 0) { fresh = fresh.slice(start); Cinema.clear(); }  // a new game: nothing from the old one matters
  for (const f of fresh) {
    switch (f.type) {
      case 'start': sceneStart(s, f); break;
      case 'act': sceneAct(f.act); Sound.act(f.act); if (f.act === 1) sceneJobs(s); break;
      case 'event': sceneEvent(s, f.event); break;
      case 'votes': if (s.game.voteResult) sceneVotes(s); break;
      case 'enact': sceneEnact(f.card, f.chaos); break;
      case 'search': sceneSearch(s, f); break;
      case 'unrest': sceneUnrest(f.level); break;
      case 'mortal': sceneMortal(); break;
      case 'target': sceneTarget(s, f); break;
      case 'truth': sceneTruth(s, f); break;
      case 'shield': sceneShield(s, f); break;
      case 'duel': sceneDuelStart(s, f); break;
      case 'duelResult': if (s.game.duel) { sceneDuelResult(s, f); if (f.winner) sceneDuelSpell(s, f); } break;
      case 'banish': sceneBanish(s, f); break;
      case 'deflect': sceneDeflect(s, f); break;
      case 'heal': sceneHeal(s, f); break;
      case 'gameover': Sound.hush(); sceneGameOver(s, f); break;
      case 'nominate': Sound.ui('nominate'); opts.toast?.(`${pname(s, f.hm)} chooses ${pname(s, f.target)} as Harry`); break;
      case 'quit': opts.toast?.(`${pname(s, f.player)} quit. A bot plays on in their place.`); break;
      case 'appoint': sceneAppoint(s, f); break;
      case 'spell': {
        Sound.ui('cast');
        if (CAST[f.spell]) sceneCast(s, f);
        break;
      }
    }
  }
  return fresh.length ? fresh[fresh.length - 1].id : seen;
}

function wireLocations(root, fn) {
  root.querySelectorAll('.loc.selectable').forEach(b => b.addEventListener('click', () => fn(b.dataset.loc)));
}

function patch(el, html) {
  if (el && el._html !== html) { el.innerHTML = html; el._html = html; return true; }
  return false;
}
