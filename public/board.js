/* Shared board: public information only, made for a laptop or TV everyone can see. */

const B = { state: null, code: null, es: null, seenFx: 0, first: true, mode: null, lan: null };
const $screen = document.getElementById('screen');

FX.init(document.getElementById('fx'), { ambient: 30 });
Cinema.init(document.getElementById('cinema'), { idle: () => Result.update() });
World.init({ mark: SIGIL.curse, board: true });
fetch('/api/info').then(r => r.json()).then(j => { B.lan = j.lan; render(); }).catch(() => {});

function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.remove(), 3700);
}

/* Home remembers which board was open, so the main page can lead back to it. */
function homeLink(code) { document.getElementById('homebtn').href = code ? `/?home&board=${encodeURIComponent(code)}` : '/?home'; }

function askCode(msg = '') {
  homeLink(null);
  B.mode = 'ask'; Sound.ending(null);
  $screen.innerHTML = `<div class="board-ask"><div class="logo crest">${SIGIL.crest}</div><h1 class="title">The Game Board</h1>
    <div class="parch burnt"><p>Type the room code to watch. You don't need a name, and you won't join the game.</p>
      <input id="code" class="code" placeholder="CODE" maxlength="4" autocapitalize="characters" autocomplete="off" aria-label="Room code">
      <button class="btn block" id="go">Show the Board</button><div class="error" role="alert">${esc(msg)}</div></div>
    <div class="ask-more"><a class="btn ghost" href="/?home">← Home</a>${document.getElementById('fullbtn') ? '<button class="btn ghost" id="askfull" type="button"></button>' : ''}</div></div>`;
  const $full = $screen.querySelector('#askfull'), corner = document.getElementById('fullbtn');
  if ($full) {  // the same button as the one in the corner
    const same = () => { $full.innerHTML = corner.innerHTML; };
    same(); $full.onclick = () => corner.click();
    new MutationObserver(same).observe(corner, { childList: true });
  }
  const $c = $screen.querySelector('#code');
  const go = () => { const c = $c.value.trim().toUpperCase(); if (c.length === 4) { history.replaceState(null, '', `/board?room=${c}`); start(c); } };
  $screen.querySelector('#go').onclick = go;
  $c.addEventListener('keydown', e => e.key === 'Enter' && go());
  $c.focus();
}

function start(code) {
  B.code = code; B.first = true;
  homeLink(code);
  if (B.es) B.es.close();
  const es = new EventSource(`/api/stream?code=${encodeURIComponent(code)}`);
  B.es = es;
  es.onmessage = e => onState(JSON.parse(e.data));
  es.onerror = async () => {
    if (es.readyState === EventSource.CLOSED) {
      const r = await fetch(`/api/check?code=${encodeURIComponent(code)}`).catch(() => null);
      if (r && r.status === 404) { es.close(); askCode('No room with that code.'); return; }
      setTimeout(() => B.es === es && start(code), 2000);
    }
  };
}

function onState(s) {
  if (B.state && B.state.code === s.code && B.state.phase !== 'reveal' && s.phase === 'reveal') Sound.theme();
  if (s.phase === 'lobby' && B.state && B.state.phase !== 'lobby') Cinema.clear();
  B.state = s;
  if (s.phase !== 'gameOver') Sound.ending(null);
  if (B.first) {
    B.first = false;
    B.seenFx = s.fx.length ? s.fx[s.fx.length - 1].id : 0;
    Result.note(s, s.fx);
    if (s.game) document.body.dataset.act = s.game.act;
  } else {
    Result.note(s, s.fx.filter(f => f.id > B.seenFx));
    B.seenFx = playEffects(s, B.seenFx, { toast, playerEl: id => document.querySelector(`[data-pid="${id}"]`) });
  }
  render();
}

function render() {
  const s = B.state;
  if (!s) return;
  if (s.phase === 'lobby') return renderLobby(s);
  renderGame(s);
}

function joinUrl() { return B.lan || location.origin; }

function renderLobby(s) {
  if (B.mode !== 'lobby') { B.mode = 'lobby'; B.gathered = 0; $screen.innerHTML = `<div class="board board-lobby"><div id="lobby-top"></div><div class="invite-row"><div id="lobby-map"></div><div id="lobby-code"></div></div><div id="lobby-rest"></div></div>`; }
  document.body.dataset.act = 1;
  const n = s.players.length, map = document.getElementById('lobby-map');  // kept apart so a new player does not redraw it
  Invite.mount(map, `${joinUrl()}/?room=${s.code}`);
  if (B.gathered && n > B.gathered) { Invite.greet(map); World.owl(); }
  B.gathered = n;
  patch(document.getElementById('lobby-top'), `
    ${Home.aurora}${Home.crest(true)}
    <h1 class="title" style="font-size:3em;margin:0;color:var(--gold)">The Hidden Dark Lord</h1>`);
  patch(document.getElementById('lobby-code'), `
    <div class="join-steps burnt">Scan the map, or open<br><code style="--len:${joinUrl().length}">${esc(joinUrl())}</code><br>and enter this code</div>
    <div class="room-code burnt"><b>${esc(s.code)}</b></div>`);
  patch(document.getElementById('lobby-rest'), `
    <ul class="lobby-list">${s.players.map(p => `<li>${avatar(p)}<span>${esc(p.name)}</span>${p.id === s.hostId ? '<span class="tag">Host</span>' : p.bot ? '<span class="tag">Bot</span>' : ''}</li>`).join('')}</ul>
    <div class="join-steps burnt">${n} of 10 wizards are here · ${n < s.minPlayers ? Invite.waiting(s.minPlayers - n) : 'the host may begin'}</div>`);
}

/* Seats go clockwise round the table in playing order, starting at the top left. */
function seatSpots(n) {
  const side = n <= 6 ? 1 : 2, top = Math.ceil((n - side * 2) / 2), bottom = n - side * 2 - top, out = [];
  const row = (k, y, back) => { for (let i = 0; i < k; i++) { const x = 50 + (i - (k - 1) / 2) * (k > 3 ? 21 : 26); out.push([back ? 100 - x : x, y]); } };
  const col = (x, up) => { for (let i = 0; i < side; i++) { const y = side === 1 ? 50 : 32 + i * 36; out.push([x, up ? 100 - y : y]); } };
  row(top, 0); col(100); row(bottom, 100, true); col(0, true);
  return out;
}

/* Who the table is waiting for. */
function thinking(s) {
  const g = s.game;
  switch (s.phase) {
    case 'nominate': case 'hmDiscard': case 'search': case 'peek': case 'truth': case 'appoint': case 'banish': case 'truthResult': return [g.hm];
    case 'dpEnact': return [g.dp];
    case 'vote': return s.players.filter(p => p.alive && !g.voted.includes(p.id)).map(p => p.id);
    case 'reveal': return s.players.filter(p => !g.ready.includes(p.id)).map(p => p.id);
    case 'reaction': return [g.reaction.target];
    case 'duel': return [g.duel.a, g.duel.b].filter(id => !g.duel.picked.includes(id));
  }
  return [];
}

function renderGame(s) {
  if (B.mode !== 'game') {
    B.mode = 'game';
    $screen.innerHTML = `
      <div class="table-view">
        <div class="board-head" id="head"></div>
        <div class="table">
          <div class="table-wood"></div><div id="rim" aria-hidden="true"></div>
          <div id="seats"></div>
          <div class="table-map burnt"><div id="walkers" aria-hidden="true"></div>
            <div id="status"></div>
            <div class="table-cols"><div id="tracks"></div><div id="locs"></div></div>
            <div class="table-cols low"><div class="stage-cell"><div id="stage"></div><div id="goblet" aria-hidden="true"></div></div><div class="prophet"><h3>The Daily Prophet</h3><ul class="log" id="log"></ul></div><div id="result"></div></div><div id="finale"></div>
          </div>
        </div>
      </div>`;
  }
  const g = s.game, spots = seatSpots(s.players.length), busy = thinking(s);
  document.body.dataset.act = g.act;
  patch(document.getElementById('head'), `
    <div class="logo">${SIGIL.logo}</div>
    <div><h1>The Hidden Dark Lord</h1><div class="act">Act ${ROMAN[g.act]} · <b>${ACT_NAMES[g.act]}</b>${g.round ? ` · Round ${g.round}` : ''}</div></div>
    <div class="join"><small>Room</small><b>${esc(s.code)}</b></div>`);
  patch(document.getElementById('status'), statusText(s));
  patch(document.getElementById('tracks'), tracksHTML(s) + powersLegend(s));
  patch(document.getElementById('locs'), `<h3>Horcruxes · ${g.anchorsLeft} of ${g.anchorsTotal} remain</h3>` + locationsHTML(s));
  patch(document.getElementById('stage'), stageHTML(s));
  const seats = document.getElementById('seats'), order = s.players.map(p => p.id).join();
  if (seats._order !== order) { seats._order = order; seats.innerHTML = s.players.map(() => '<div class="place"></div>').join(''); }
  s.players.forEach((p, i) => patch(seats.children[i], playerCard(s, p, spots[i], busy.includes(p.id))));  // only changed seats redraw
  patch(document.getElementById('log'), logHTML(s, 12));
  Table.update(s, busy);
  Result.update(s);
}

function powersLegend(s) {
  const seen = new Set(Object.values(s.game.powers).filter(Boolean));
  return `<div class="hint" style="text-align:left;margin-top:10px">${[...seen].map(p => `${POWER[p].icon} ${POWER[p].name}`).join(' · ')} · ☠ Death Eaters win</div>`;
}

function playerCard(s, p, [x, y], busy) {
  const g = s.game, tags = [];
  if (g.hm === p.id) tags.push('<span class="tag hm">Dumbledore</span>');
  if (g.dp === p.id) tags.push('<span class="tag dp">Harry</span>');
  else if (g.nominee === p.id) tags.push('<span class="tag dp">Harry?</span>');
  if (g.dlRevealed === p.id && s.phase !== 'gameOver') tags.push('<span class="tag dl">Voldemort</span>');
  if (s.phase === 'gameOver' && g.roles && !g.roles[p.id]) tags.push('<span class="tag">Next game</span>');
  else if (s.phase === 'gameOver' && g.roles) tags.push(`<span class="tag ${g.roles[p.id].team === 'dark' ? 'dark' : 'ok'}">${esc(s.roleInfo[g.roles[p.id].role].name)}</span>`);
  if (!p.alive) tags.push('<span class="tag">In Azkaban</span>');
  if (s.phase !== 'gameOver' && g.investigated.includes(p.id)) tags.push('<span class="tag">Questioned</span>');
  if (s.phase === 'nominate' && p.alive && p.id !== g.hm && !g.eligible.includes(p.id)) tags.push(`<span class="tag">Can't be Harry</span>`);
  const voted = s.phase === 'vote' && g.voted.includes(p.id), shown = s.phase === 'voteResult' && g.voteResult && p.id in g.voteResult.votes;
  const crown = g.hm === p.id ? '🧙' : g.dp === p.id || g.nominee === p.id ? '⚡' : '';
  const cls = ['pcard seat', busy ? 'busy' : '', p.alive ? '' : 'dead', p.connected ? '' : 'offline', g.hm === p.id ? 'is-hm' : '', g.dp === p.id ? 'is-dp' : ''].join(' ');
  return `<div class="${cls}" data-pid="${p.id}" style="--x:${x}%;--y:${y}%">${crown ? `<b class="crown">${crown}</b>` : ''}<i class="taper" aria-hidden="true"></i>${avatar(p)}<span class="pinfo"><span class="pname">${esc(p.name)}</span><span class="ptags">${tags.join('')}</span></span>${voted ? '<span class="voted-mark">✔</span>' : ''}${shown ? `<span class="ballot ${g.voteResult.votes[p.id] ? 'yes' : 'no'}">${g.voteResult.votes[p.id] ? '☀' : '☾'}</span>` : ''}</div>`;
}

function stageHTML(s) {
  const g = s.game, ph = s.phase, n = id => esc(pname(s, id));
  const seat = (title, icon, id) => `<div class="gov-seat ${id ? 'filled' : ''}"><div class="seat-icon">${icon}</div><div class="role-title">${title}</div><div class="seat-name">${id ? n(id) : '—'}</div></div>`;
  let gov = `<div class="government">${seat('Albus Dumbledore', '🧙', g.hm)}${seat(g.dp ? 'Harry Potter' : 'Harry Potter?', '⚡', g.dp || g.nominee)}</div>`;
  let extra = '';
  if (ph === 'reveal') {
    return `<h3>Welcome to Hogwarts</h3><div class="stage-note" style="font-size:1.3em">Everyone, check your secret role on your phone.<br>${g.ready.length} / ${s.players.length} ready</div>`;
  }
  if (ph === 'gameOver') return '';  // the finale covers the map
  if (ph === 'vote') {
    const alive = s.players.filter(p => p.alive).length;
    extra = `<div class="stage-note" style="font-size:1.3em">☀ Lumos or ☾ Nox? Vote on your phone.<br><b>${g.voted.length}</b> / ${alive} votes cast</div>`;
  } else if (ph === 'hmDiscard') {
    extra = `<div class="cards board-cards">${[0, 1, 2].map(() => `<div class="decree facedown static"><div class="decree-inner">${SIGIL.logo}</div></div>`).join('')}</div><div class="stage-note">Dumbledore discards one decree in secret.</div>`;
  } else if (ph === 'dpEnact') {
    extra = `<div class="cards board-cards">${[0, 1].map(() => `<div class="decree facedown static"><div class="decree-inner">${SIGIL.logo}</div></div>`).join('')}</div><div class="stage-note">Harry enacts one of the two remaining decrees.</div>`;
  } else if (ph === 'enacted' && g.lastEnacted) {
    extra = `<div class="cards board-cards">${cardHTML(g.lastEnacted.card, 'static')}</div>`;
  } else if (ph === 'event' && g.event) {
    extra = `<div class="stage-note" style="font-size:1.2em"><b>${esc(s.eventInfo[g.event].name)}</b><br>${esc(s.eventInfo[g.event].text)}</div>`;
  } else if ((ph === 'duel' || ph === 'duelResult') && g.duel) {
    const d = g.duel;
    gov = `<div class="government">${seat('Duelist', '⚡', d.a)}${seat('Duelist', '⚡', d.b)}</div>`;
    extra = `<div class="stage-note">${ph === 'duel' ? `Choosing spells… ${d.picked.length}/2 ready` : ''}<br>Incendio burns Devil's Snare · Devil's Snare drinks Aguamenti · Aguamenti puts out Incendio</div>`;
  } else if (ph === 'resolution' && g.resolution) {
    extra = `<div class="stage-note" style="font-size:1.2em">${esc(g.resolution.text)}</div>`;
  } else if (ph === 'search') {
    extra = `<div class="stage-note">Dumbledore chooses a location to search…</div>`;
  } else if (g.event && g.act >= 2 && ph === 'nominate') {
    extra = `<div class="stage-note">This round: <b>${esc(s.eventInfo[g.event].name)}</b></div>`;
  }
  return `${gov}${extra}`;
}

const urlCode = new URLSearchParams(location.search).get('room');
if (urlCode) start(urlCode.toUpperCase()); else askCode();
