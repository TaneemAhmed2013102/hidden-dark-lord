/* Results on the shared board. After its animation ends, every result lands as a wide, living panel
   and stays until the next result. When the game ends, the winner takes over the whole map.
   Only public information is used here: the same things the animations already show. */

const Result = (() => {
  const COLORS = { silver: ['#cfeeff', '#ffffff', '#8fd8ff'], green: ['#63e08f', '#b6ffd0', '#1f9c57'], gold: ['#ffe39a', '#fff7d6', '#ffc14d'], violet: ['#a47aff', '#d9c2ff', '#6b45c9'], frost: ['#bfe3f5', '#e9f7ff', '#7fa6bd'] };
  const WHY = {
    wards: 'Five Patronuses protect Hogwarts.', curses: 'Six Dark Marks burn in the sky.',
    'darklord-deputy': 'Voldemort was elected as Harry Potter.', 'darklord-banished': 'Voldemort was sent to Azkaban.',
  };
  let state = null, latest = null, serial = 0;
  const $ = id => document.getElementById(id);

  /* What one effect leaves behind on the board, or nothing if it is not a result. */
  function describe(s, f) {
    const g = s.game, n = id => `<b>${esc(pname(s, id))}</b>`;
    switch (f.type) {
      case 'votes': {
        const r = g.voteResult;
        if (!r) return null;
        const ballots = s.players.filter(p => p.id in r.votes).map((p, i) => `<span class="res-ballot ${r.votes[p.id] ? 'yes' : 'no'}" style="--i:${i}"><i>${r.votes[p.id] ? '☀' : '☾'}</i>${esc(p.name)}</span>`).join('');
        return { tone: r.passed ? 'gold' : 'violet', art: r.passed ? '☀' : '☾', kicker: 'The vote', title: `${r.passed ? 'Lumos!' : 'Nox!'} <em>${r.yes} – ${r.no}</em>`,
          text: r.passed ? `${n(g.hm)} is Dumbledore and ${n(g.nominee)} is Harry.` : `${n(g.hm)} and ${n(g.nominee)} are rejected.`, more: `<div class="res-ballots">${ballots}${r.doubled ? `<span class="res-doubled">${doubled(r)}</span>` : ''}</div>` };
      }
      case 'enact': return f.card === 'ward'
        ? { tone: 'silver', art: SIGIL.ward, kicker: f.chaos ? 'Chaos! The top decree' : 'The decree', title: 'Expecto Patronum!', text: 'A <b>Patronus</b> joins the board.' }
        : { tone: 'green', art: SIGIL.curse, kicker: f.chaos ? 'Chaos! The top decree' : 'The decree', title: 'Avada Kedavra!', text: 'A <b>Dark Mark</b> joins the board.' };
      case 'search': {
        const loc = s.locations.find(l => l.id === f.location);
        return f.found ? { tone: 'green', art: SIGIL.anchor, kicker: `${esc(loc.name)} · Horcrux destroyed`, title: esc(HORCRUX[loc.id].name), text: `It ${HORCRUX[loc.id].end}. A piece of Voldemort is gone.` }
          : { tone: 'violet', art: loc.icon, kicker: esc(loc.name), title: 'Nothing but dust', text: 'There was no Horcrux here.' };
      }
      case 'mortal': return { tone: 'gold', art: SIGIL.anchor, kicker: 'Every Horcrux is destroyed', title: 'Voldemort is mortal', text: 'Sending Voldemort to Azkaban now ends the war.' };
      case 'truth': return { tone: 'silver', art: '🧪', kicker: 'Veritaserum', title: `${esc(pname(s, f.target))} drank it`, text: 'Only Dumbledore knows the truth.' };
      case 'shield': return { tone: 'silver', art: '🛡️', kicker: 'A spell is blocked', title: 'Protego!', text: shielded(f) };
      case 'spell': return CAST[f.spell] ? { tone: f.spell === 'echo' ? 'silver' : 'gold', art: s.spellInfo[f.spell].icon, kicker: 'A spell is cast', title: `${esc(s.spellInfo[f.spell].name)}!`, text: CAST[f.spell].did() } : null;
      case 'duelResult': {
        const d = g.duel, A = ELEMENT[f.a], B = ELEMENT[f.b];
        if (!d) return null;
        return { tone: f.winner ? 'gold' : 'violet', art: f.winner === d.b ? B.icon : f.winner ? A.icon : '⚡', kicker: 'Wizard duel', title: f.winner ? `${esc(pname(s, f.winner))} wins!` : 'The spells cancel out', text: `${n(d.a)} ${A.icon} ${A.name} against ${n(d.b)} ${B.icon} ${B.name}` };
      }
      case 'banish': return f.darklord ? { tone: 'gold', art: SIGIL.phoenix, kicker: 'Azkaban', title: 'Voldemort is defeated!', text: `${n(f.target)} was the Dark Lord.` }
        : { tone: 'frost', art: '⛓️', bars: true, kicker: 'Sent to Azkaban', title: esc(pname(s, f.target)), text: 'This wizard is out of the game.' };
      case 'deflect': return { tone: 'green', art: SIGIL.curse, kicker: 'The spell rebounds', title: `${esc(pname(s, f.target))} is Voldemort!`, text: 'A Horcrux protected the Dark Lord.' };
      case 'heal': return { tone: 'silver', art: SIGIL.ward, kicker: 'Remus Lupin helps in secret', title: `${esc(pname(s, f.target))} is saved!`, text: 'This wizard stays in the game.' };
      case 'appoint': return { tone: 'gold', art: '🎩', kicker: 'The Sorting Hat has chosen', title: esc(pname(s, f.target)), text: 'will be the next Dumbledore.' };
    }
    return null;
  }

  /* Remember the newest result among these effects. */
  function note(s, effects) {
    for (const f of effects) {
      if (f.type === 'start') latest = null;
      const r = s.game && describe(s, f);
      if (r) latest = { ...r, key: ++serial };
    }
  }

  function panelHTML(s) {
    const r = latest, ev = s.game.event && s.eventInfo[s.game.event];
    return (r ? `<div class="res ${r.tone}" data-key="${r.key}"><div class="res-art"><div class="res-rays"></div><div class="res-halo"></div><div class="res-icon">${r.art}</div>${r.bars ? '<div class="res-bars"></div>' : ''}</div>
        <div class="res-words"><div class="res-kicker">${r.kicker}</div><div class="res-title">${r.title}</div><div class="res-text">${r.text}</div>${r.more || ''}</div></div>` : '')
      + (ev ? `<div class="res-event"><div class="res-kicker">✦ Event this round</div><b>${esc(ev.name)}</b><span>${esc(ev.text)}</span></div>` : '');
  }

  function finaleHTML(s) {
    const g = s.game, light = g.winner === 'light', all = finalRoles(s).sort((a, b) => (b.team === g.winner) - (a.team === g.winner));
    const flag = (a, b, c, i) => `<div class="fin-flag" style="--a:${a};--b:${b};--i:${i}">${c}</div>`;
    const flags = light ? [['#7c1420', '#e8b04a', '🦁'], ['#145138', '#c5ccd3', '🐍'], ['#1d3c7a', '#c08a4a', '🦅'], ['#c9921f', '#1c1712', '🦡']] : [0, 1, 2, 3].map(() => ['#0a0f0c', '#2fbf6b', SIGIL.curse]);
    return `<div class="fin-flags l">${flags.slice(0, 2).map((x, i) => flag(...x, i)).join('')}</div><div class="fin-flags r">${flags.slice(2).map((x, i) => flag(...x, i + 2)).join('')}</div>
      <div class="fin-art"><div class="res-rays"></div><div class="res-halo"></div><div class="res-icon">${light ? SIGIL.phoenix : SIGIL.curse}</div></div>
      <div class="fin-title">${light ? 'The Order of the Phoenix wins!' : 'The Death Eaters win!'}</div><div class="fallen">${fallen(g.winner)}</div><div class="fin-why">${WHY[g.winReason] || ''}</div>
      <div class="fin-roles">${all.map((p, i) => `<div class="fin-card ${p.team} ${p.team === g.winner ? 'won' : ''}" style="--i:${i}">${avatar(p)}<span><b>${esc(p.name)}</b><small>${esc(s.roleInfo[p.role].name)}</small>${p.jailed ? '<u>Azkaban</u>' : ''}</span></div>`).join('')}</div>`;
  }

  /* Draw what should be on the board now. While an animation plays, the old panel waits under it. */
  function update(s = state) {
    state = s;
    if (s?.phase !== 'gameOver') Sound.ending(null);
    const box = $('result'), fin = $('finale');
    if (!s?.game || !box || !Cinema.idle) return;
    const over = s.phase === 'gameOver';
    if (over) Sound.ending(s.game.winner);  // starts once the winner is on show
    patch(fin, over ? finaleHTML(s) : '');
    fin.className = over ? `on ${s.game.winner === 'light' ? 'gold' : 'green'}` : '';
    let again = $('fin-again');
    if (over) {  // counted apart, so a new answer does not restart the finale
      if (!again) { again = document.createElement('div'); again.id = 'fin-again'; fin.appendChild(again); }
      patch(again, `${(s.game.again || []).length} of ${s.players.length} want to play again. Choose on your phone.${s.players.length < 10 ? ` New wizards can join with the code <b>${esc(s.code)}</b>.` : ''}`);
    }
    // voting and duels need the table itself; everything else keeps the last result in view
    const html = ['reveal', 'vote', 'duel', 'gameOver'].includes(s.phase) ? '' : panelHTML(s);
    if (html) patch(box, html); else box._html = null;
    box.classList.toggle('on', !!html);
    box.parentElement.classList.toggle('has-result', !!html);
    // the panel takes the space of the Horcrux map, except while a place is being chosen
    box.closest('.table-map').classList.toggle('roomy', !!html && s.phase !== 'search');
  }

  /* The panel keeps breathing sparks for as long as it stays. */
  let beat = 0;
  function live() {
    if (document.hidden || !Cinema.idle || !state?.game) return;
    beat++;
    const fin = $('finale');
    if (fin?.classList.contains('on')) {
      const light = state.game.winner === 'light', [x, y] = FX.at(fin.querySelector('.fin-art'));
      FX.burst(x, y, { count: 12, speed: 3.5, life: 70, gravity: -.01, colors: COLORS[light ? 'gold' : 'green'] });
      if (light && beat % 4 === 0) FX.fireworks(['#ffd87a', '#ff6b5e', '#8fd8ff', '#63e08f'], 2);
      if (!light && beat % 5 === 0) { const bx = FX.W * (.1 + Math.random() * .8); FX.bolt(bx, 0, bx + 40, FX.H * .9, '#8dffb5', 24, 3); }
      return;
    }
    const art = document.querySelector('#result.on .res-art');
    if (!art) return;
    const [x, y] = FX.at(art), tone = art.parentElement.classList[1];
    FX.burst(x, y, { count: 9, speed: 2.4, life: 70, size: 2.6, lift: .8, gravity: -.01, jitter: 50, colors: COLORS[tone] });
    if (beat % 4 === 0) FX.ring(x, y, COLORS[tone][0], 130, 3);
  }
  if (!CALM) setInterval(live, 900);

  return { note, update };
})();
