/* Shared rendering helpers + cinematic scenes for each game moment. */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SIGIL = {
  ward: `<svg viewBox="0 0 64 64" class="sigil"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="32" cy="32" r="11"/><path d="M32 5v10M32 49v10M5 32h10M49 32h10M13 13l7 7M44 44l7 7M13 51l7-7M44 20l7-7"/></g><circle cx="32" cy="32" r="4.5" fill="currentColor"/></svg>`,
  curse: `<svg viewBox="0 0 64 64" class="sigil"><path d="M41 7a25 25 0 1 0 17 41A21 21 0 1 1 41 7z" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M13 19 6 14M9 33H2M13 47l-7 5"/></g><circle cx="44" cy="30" r="3" fill="currentColor"/></svg>`,
  anchor: `<svg viewBox="0 0 64 64" class="sigil"><path d="M32 4 50 26 32 60 14 26z" fill="currentColor"/><path d="M14 26h36M32 4l-7 22 7 34 7-34z" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2"/></svg>`,
  logo: `<svg viewBox="0 0 64 64" class="sigil"><path d="M32 3 38 14H26z" fill="currentColor"/><rect x="20" y="14" width="24" height="5" rx="2" fill="currentColor"/><path d="M22 19h20l-2 30H24z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 26c5 6 5 11 0 16-5-5-5-10 0-16z" fill="currentColor"/><rect x="18" y="49" width="28" height="6" rx="2" fill="currentColor"/></svg>`,
};

const POWER = {
  peek: { name: 'Scrying Orb', icon: '🔮', short: 'Peek' },
  truth: { name: 'Truth Charm', icon: '👁️', short: 'Truth' },
  appoint: { name: 'Appoint Headmaster', icon: '🎓', short: 'Appoint' },
  banish: { name: 'Banishment', icon: '🌀', short: 'Banish' },
};
const ELEMENT = {
  flame: { icon: '🔥', name: 'Flame', color: '#ff7a3d' },
  tide: { icon: '🌊', name: 'Tide', color: '#4ab8ff' },
  vine: { icon: '🌿', name: 'Vine', color: '#6ee07a' },
};
const ACT_NAMES = ['', 'The Term Begins', 'The Darkening', 'The Final Duel'];
const ROMAN = ['', 'I', 'II', 'III'];

function pname(s, id) {
  const p = s.players.find(p => p.id === id);
  return p ? p.name : '?';
}

function cardHTML(card, extra = '') {
  const isWard = card === 'ward';
  return `<div class="decree ${card} ${extra}"><div class="decree-inner">${SIGIL[card]}<span>${isWard ? 'Ward' : 'Curse'}</span></div></div>`;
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
  const trk = [0, 1, 2].map(i => `<span class="pip ${g.tracker > i ? 'on' : ''}"></span>`).join('');
  return `
    <div class="tracks ${compact ? 'compact' : ''}">
      <div class="track ward-track"><div class="track-label">Wards <em>${g.wards}/5</em></div><div class="slots">${ward}</div></div>
      <div class="track curse-track"><div class="track-label">Curses <em>${g.curses}/6</em></div><div class="slots">${curse}</div></div>
      <div class="track-meta">
        <span class="tracker" title="Failed elections — at 3, chaos enacts the top decree">Unrest ${trk}</span>
        <span class="deckinfo" title="Decrees in deck / discard">📜 ${g.deck} · 🗑 ${g.discard}</span>
        <span class="anchorsinfo" title="Soul Anchors remaining">${SIGIL.anchor}${g.anchorsLeft}/${g.anchorsTotal}</span>
      </div>
      ${g.curses >= 3 ? `<div class="warning">⚠ 3+ Curses: if the Dark Lord is elected Deputy, the Hollow Circle wins</div>` : ''}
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
    const stateTxt = destroyed ? 'Anchor destroyed' : searched ? 'Searched · empty' : mine.includes(l.id) ? 'Anchor hidden here' : 'Unsearched';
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
    case 'nominate': return `Headmaster <b>${n(g.hm)}</b> is choosing a Deputy…`;
    case 'vote': return `Vote on <b>${n(g.hm)}</b> &amp; <b>${n(g.nominee)}</b> <em>${g.voted.length}/${s.players.filter(p => p.alive).length} voted</em>`;
    case 'voteResult': return g.voteResult.passed ? `<span class="good">Lumos!</span> The government is elected.` : `<span class="bad">Nox.</span> The government is rejected.`;
    case 'hmDiscard': return `<b>${n(g.hm)}</b> studies three decrees in secret…`;
    case 'dpEnact': return `<b>${n(g.dp)}</b> chooses which decree to enact…`;
    case 'enacted': return g.lastEnacted.card === 'ward' ? `<span class="good">A Ward is enacted.</span>` : `<span class="bad">A Curse is enacted.</span>`;
    case 'search': return `<b>${n(g.hm)}</b> searches for a Soul Anchor…`;
    case 'searchResult': return g.lastSearch.found ? `<span class="good">A Soul Anchor is destroyed!</span>` : `Nothing was found.`;
    case 'peek': return `<b>${n(g.hm)}</b> gazes into the Scrying Orb…`;
    case 'truth': return `<b>${n(g.hm)}</b> prepares a Truth Charm…`;
    case 'appoint': return `<b>${n(g.hm)}</b> is appointing the next Headmaster…`;
    case 'banish': return `<b>${n(g.hm)}</b> must banish a wizard…`;
    case 'reaction': return `<b>${n(g.reaction.target)}</b> is responding to the ${g.reaction.kind === 'truth' ? 'Truth Charm' : 'Banishment'}…`;
    case 'truthResult': return `<b>${n(g.hm)}</b> learns the truth about <b>${n(g.reaction.target)}</b>…`;
    case 'duel': return `Wizard Duel: <b>${n(g.duel.a)}</b> vs <b>${n(g.duel.b)}</b>${g.duel.round > 1 ? ` <em>round ${g.duel.round}</em>` : ''}`;
    case 'duelResult': return g.duel.last.winner ? `<b>${n(g.duel.last.winner)}</b> wins the duel!` : `The spells cancel out!`;
    case 'fate': return `The castle holds its breath for <b>${n(g.fateVictim)}</b>…`;
    case 'resolution': return esc(g.resolution.text);
    case 'gameOver': return g.winner === 'light' ? `<span class="good">The Order of the Lantern wins!</span>` : `<span class="bad">The Hollow Circle wins!</span>`;
  }
  return '';
}

function logHTML(s, max = 30) {
  return s.log.slice(-max).reverse().map(l => `<li class="log-${l.kind}">${esc(l.text)}</li>`).join('');
}

/* ---------------------------------------------------------------- scenes */

function sceneVotes(s) {
  const g = s.game, r = g.voteResult;
  const voters = s.players.filter(p => p.id in r.votes);
  Cinema.play(scene => {
    scene.innerHTML = `
      <div class="cine-title">The votes are cast</div>
      <div class="cine-sub">${esc(pname(s, g.hm))} &amp; ${esc(pname(s, g.nominee))}</div>
      <div class="runes">${voters.map((p, i) => `
        <div class="rune" style="--d:${0.35 + i * 0.14}s">
          <div class="rune-face rune-back"><span>${esc(p.name)}</span></div>
          <div class="rune-face rune-front ${r.votes[p.id] ? 'yes' : 'no'}">
            <b>${r.votes[p.id] ? '☀' : '☾'}</b><span>${esc(p.name)}</span><small>${r.votes[p.id] ? 'Lumos' : 'Nox'}${r.silver.includes(p.id) ? ' ×2' : ''}</small>
          </div></div>`).join('')}</div>
      <div class="vote-verdict ${r.passed ? 'yes' : 'no'}" style="--d:${0.6 + voters.length * 0.14}s">
        ${r.passed ? 'LUMOS' : 'NOX'}<small>${r.yes} – ${r.no}</small></div>`;
    const t = (0.7 + voters.length * 0.14) * 1000;
    setTimeout(() => {
      const v = scene.querySelector('.vote-verdict');
      const [x, y] = FX.at(v);
      FX.burst(x, y, { count: 60, speed: 6, colors: r.passed ? ['#ffe39a', '#fff7d6', '#ffc14d'] : ['#9a6bff', '#5b3aa8', '#d9c2ff'] });
      FX.ring(x, y, r.passed ? '#ffd87a' : '#a47aff', 260, 5);
    }, t);
    return t + 1900;
  });
}

function sceneEnact(card, chaos) {
  Cinema.play(scene => {
    const ward = card === 'ward';
    scene.innerHTML = `
      ${chaos ? '<div class="cine-sub chaos">Chaos! The top decree enacts itself…</div>' : ''}
      <div class="scroll ${card}">
        <div class="rod top"></div>
        <div class="paper"><div class="paper-inner">
          <div class="decree-kicker">By order of the Council</div>
          <div class="decree-sigil">${SIGIL[card]}</div>
          <div class="decree-title">${ward ? 'Ward Decree' : 'Curse Decree'}</div>
          <div class="decree-flavor">${ward ? 'Let the lanterns burn bright.' : 'Let the shadows lengthen.'}</div>
        </div><div class="seal">${ward ? '✦' : '☾'}</div></div>
        <div class="rod bottom"></div>
      </div>`;
    setTimeout(() => {
      const seal = scene.querySelector('.seal');
      const [x, y] = FX.at(seal);
      FX.burst(x, y, { count: 80, speed: 7, colors: ward ? ['#9fe3ff', '#ffffff', '#ffe39a'] : ['#ff3d6e', '#9b3cff', '#ff9ab5'] });
      FX.ring(x, y, ward ? '#9fe3ff' : '#ff3d6e', 300, 6);
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 400);
    }, 1750);
    return 3900;
  });
}

function sceneEvent(s, ev) {
  const info = s.eventInfo[ev];
  Cinema.play(scene => {
    scene.innerHTML = `
      <div class="event-card"><div class="ev-inner">
        <div class="ev-face ev-back"><div class="ev-star">✦</div><span>An Event</span></div>
        <div class="ev-face ev-front ev-${ev}"><div class="ev-kicker">Event</div><div class="ev-name">${esc(info.name)}</div><div class="ev-text">${esc(info.text)}</div></div>
      </div></div>`;
    setTimeout(() => {
      const [x, y] = FX.at(scene.querySelector('.event-card'));
      FX.burst(x, y, { count: 50, speed: 5, colors: ['#ffe39a', '#c9a8ff', '#ffffff'] });
    }, 1150);
    return 4900;
  });
}

function sceneAct(act) {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="act-banner act-${act}"><div class="act-num">Act ${ROMAN[act]}</div><div class="act-name">${ACT_NAMES[act]}</div></div>`;
    setTimeout(() => FX.fireworks(act === 1 ? ['#ffd87a', '#fff'] : act === 2 ? ['#a47aff', '#ffd87a'] : ['#ff3d6e', '#ffd87a'], 3), 300);
    document.body.dataset.act = act;
    return 3300;
  });
}

function sceneSearch(s, f) {
  const loc = s.locations.find(l => l.id === f.location);
  Cinema.play(scene => {
    scene.innerHTML = `
      <div class="cine-sub">The ${esc(loc.name)} is searched…</div>
      <div class="search-orb ${f.found ? 'found' : 'empty'}"><span class="loc-big">${loc.icon}</span>
        ${f.found ? `<div class="crystal">${SIGIL.anchor}</div>` : ''}</div>
      <div class="cine-title result" style="--d:1.6s">${f.found ? 'A Soul Anchor shatters!' : 'Nothing but dust.'}</div>`;
    setTimeout(() => {
      const [x, y] = FX.at(scene.querySelector('.search-orb'));
      if (f.found) {
        FX.burst(x, y, { count: 120, speed: 8, colors: ['#c58bff', '#7a3cff', '#ffffff', '#ffd87a'], gravity: 0.12 });
        FX.ring(x, y, '#c58bff', 320, 7);
      } else {
        FX.smoke(x, y, { count: 20, colors: ['#8a7f6b', '#5d5546'] });
      }
    }, 1500);
    return 4000;
  });
}

function sceneMortal() {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="cine-title big">The Dark Lord is mortal</div><div class="cine-sub">Every Soul Anchor has been destroyed. A Banishment can now end the war.</div>`;
    setTimeout(() => FX.fireworks(['#ffd87a', '#c58bff', '#fff'], 4), 200);
    return 3800;
  });
}

function sceneTarget(s, f) {
  const truth = f.kind === 'truth';
  Cinema.play(scene => {
    scene.innerHTML = `<div class="target-sigil ${truth ? 'truth' : 'banish'}">${truth ? '👁️' : '🌀'}</div>
      <div class="cine-title">${truth ? 'Truth Charm' : 'Banishment'}</div>
      <div class="cine-sub"><b>${esc(pname(s, f.actor))}</b> points their wand at <b>${esc(pname(s, f.target))}</b></div>`;
    return 2600;
  });
}

function sceneTruth(s, f) {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="eye"><div class="iris"></div></div>
      <div class="cine-sub">The Headmaster peers into <b>${esc(pname(s, f.target))}</b>'s soul.<br>Only they see the truth.</div>`;
    return 2800;
  });
}

function sceneShield(s, f) {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="dome"><span>🛡️</span></div><div class="cine-title">Aegis Shield!</div><div class="cine-sub"><b>${esc(pname(s, f.target))}</b> blocks the spell.</div>`;
    setTimeout(() => { const [x, y] = FX.at(scene.querySelector('.dome')); FX.ring(x, y, '#9fe3ff', 260, 8); FX.burst(x, y, { count: 50, colors: ['#9fe3ff', '#fff'] }); }, 500);
    return 3200;
  });
}

function sceneDuelStart(s, f) {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="duel-intro"><div class="duelist left">${esc(pname(s, f.a))}</div><div class="vs">⚡</div><div class="duelist right">${esc(pname(s, f.b))}</div></div>
      <div class="cine-title">Wizard Duel!</div><div class="cine-sub">Flame burns Vine · Vine drinks Tide · Tide quenches Flame</div>`;
    setTimeout(() => { const [x, y] = FX.at(scene.querySelector('.vs')); FX.burst(x, y, { count: 70, speed: 7, colors: ['#fff', '#9fe3ff', '#ffd87a'] }); }, 600);
    return 3200;
  });
}

function sceneDuelResult(s, f) {
  const d = s.game.duel;
  Cinema.play(scene => {
    const win = f.winner, side = win === d.a ? 'left' : win === d.b ? 'right' : 'tie';
    scene.innerHTML = `
      <div class="duel-arena win-${side}">
        <div class="caster left"><div class="el">${ELEMENT[f.a].icon}</div><div class="who">${esc(pname(s, d.a))}</div></div>
        <div class="beam left" style="--c:${ELEMENT[f.a].color}"></div>
        <div class="clash"></div>
        <div class="beam right" style="--c:${ELEMENT[f.b].color}"></div>
        <div class="caster right"><div class="el">${ELEMENT[f.b].icon}</div><div class="who">${esc(pname(s, d.b))}</div></div>
      </div>
      <div class="cine-title result" style="--d:2.4s">${win ? `${esc(pname(s, win))} wins!` : 'The spells cancel out — again!'}</div>`;
    const clash = scene.querySelector('.clash');
    const sparks = setInterval(() => { const [x, y] = FX.at(clash); FX.burst(x, y, { count: 12, speed: 5, colors: [ELEMENT[f.a].color, ELEMENT[f.b].color, '#fff'], life: 30 }); }, 90);
    setTimeout(() => {
      clearInterval(sparks);
      const [x, y] = FX.at(clash);
      FX.burst(x, y, { count: 120, speed: 9, colors: [win === d.b ? ELEMENT[f.b].color : ELEMENT[f.a].color, '#fff'] });
      FX.ring(x, y, '#fff', 300, 6);
    }, 2300);
    return 4600;
  });
}

function sceneBanish(s, f) {
  const name = pname(s, f.target);
  Cinema.play(scene => {
    scene.innerHTML = `<div class="dissolve">${[...name].map((c, i) => `<span style="--i:${i};--x:${(Math.random() - .5) * 300}px;--y:${-80 - Math.random() * 200}px;--r:${(Math.random() - .5) * 180}deg">${esc(c)}</span>`).join('')}</div>
      <div class="cine-sub" style="--d:1.2s">${f.darklord ? 'The Dark Lord is destroyed!' : 'has been banished from the academy.'}</div>`;
    setTimeout(() => { const [x, y] = FX.at(scene.querySelector('.dissolve')); FX.smoke(x, y, { count: 40 }); }, 500);
    return 3600;
  });
}

function sceneDeflect(s, f) {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="deflect"></div><div class="cine-title big bad">The curse rebounds!</div>
      <div class="cine-sub">A Soul Anchor protects <b>${esc(pname(s, f.target))}</b>.</div>
      <div class="reveal-dl" style="--d:1.4s">${esc(pname(s, f.target))} is the Dark Lord</div>`;
    setTimeout(() => {
      const [x, y] = FX.at(scene.querySelector('.deflect'));
      FX.ring(x, y, '#ff3d6e', 500, 10); FX.ring(x, y, '#9b3cff', 380, 6);
      FX.burst(x, y, { count: 140, speed: 10, colors: ['#ff3d6e', '#9b3cff', '#000'] });
      document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 500);
    }, 200);
    return 5200;
  });
}

function sceneHeal(s, f) {
  Cinema.play(scene => {
    scene.innerHTML = `<div class="heal-beam"></div><div class="cine-title good">Saved!</div><div class="cine-sub">A healer's light surrounds <b>${esc(pname(s, f.target))}</b>.</div>`;
    const iv = setInterval(() => FX.burst(FX.W / 2 + (Math.random() - .5) * 120, FX.H * 0.75, { count: 6, speed: 2, lift: 3, gravity: -0.05, colors: ['#7dffb3', '#d6ffe6', '#fff'], life: 80 }), 60);
    setTimeout(() => clearInterval(iv), 2200);
    return 3400;
  });
}

function sceneGameOver(s, f) {
  Cinema.play(scene => {
    const light = f.winner === 'light';
    scene.innerHTML = `<div class="gameover-sigil ${light ? 'light' : 'dark'}">${light ? SIGIL.ward : SIGIL.curse}</div>
      <div class="cine-title big ${light ? 'good' : 'bad'}">${light ? 'The Order of the Lantern' : 'The Hollow Circle'}</div><div class="cine-sub">is victorious</div>`;
    FX.fireworks(light ? ['#ffd87a', '#9fe3ff', '#fff'] : ['#ff3d6e', '#9b3cff', '#ffd87a'], 8);
    return 4500;
  });
}

/** Plays every effect the client hasn't seen yet. `opts.toast(text)` for minor moments. */
function playEffects(s, seen, opts = {}) {
  const fresh = (s.fx || []).filter(f => f.id > seen);
  for (const f of fresh) {
    switch (f.type) {
      case 'act': sceneAct(f.act); break;
      case 'event': sceneEvent(s, f.event); break;
      case 'votes': if (s.game.voteResult) sceneVotes(s); break;
      case 'enact': sceneEnact(f.card, f.chaos); break;
      case 'search': sceneSearch(s, f); break;
      case 'mortal': sceneMortal(); break;
      case 'target': sceneTarget(s, f); break;
      case 'truth': sceneTruth(s, f); break;
      case 'shield': sceneShield(s, f); break;
      case 'duel': sceneDuelStart(s, f); break;
      case 'duelResult': if (s.game.duel) sceneDuelResult(s, f); break;
      case 'banish': sceneBanish(s, f); break;
      case 'deflect': sceneDeflect(s, f); break;
      case 'heal': sceneHeal(s, f); break;
      case 'gameover': sceneGameOver(s, f); break;
      case 'nominate': opts.toast?.(`${pname(s, f.hm)} nominates ${pname(s, f.target)} as Deputy`); break;
      case 'appoint': opts.toast?.(`${pname(s, f.target)} is appointed the next Headmaster`); break;
      case 'spell': {
        const el = opts.playerEl?.(f.who);
        const [x, y] = FX.at(el);
        FX.burst(x, y, { count: 30, speed: 3, colors: ['#c9a8ff', '#ffe39a', '#fff'] });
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
