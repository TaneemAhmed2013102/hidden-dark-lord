/* Shared board: public information only, made for a laptop or TV everyone can see. */

const B = { state: null, code: null, es: null, seenFx: 0, first: true, mode: null, lan: null };
const $screen = document.getElementById('screen');

FX.init(document.getElementById('fx'), { ambient: 60 });
Cinema.init(document.getElementById('cinema'));
fetch('/api/info').then(r => r.json()).then(j => { B.lan = j.lan; render(); }).catch(() => {});

function hue(name) { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function avatar(name) { return `<span class="avatar" style="--h:${hue(name)}">${esc(name[0]?.toUpperCase() || '?')}</span>`; }
function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.remove(), 3700);
}

function askCode(msg = '') {
  B.mode = 'ask';
  $screen.innerHTML = `<div class="home"><div class="logo">${SIGIL.logo}</div><h1>The Hidden Dark Lord</h1>
    <div class="tagline">Shared game board</div>
    <div class="panel"><input id="code" class="code" placeholder="CODE" maxlength="4" autocapitalize="characters">
    <button class="btn block" id="go">Show Board</button></div><div class="error">${esc(msg)}</div>
    <p class="hint">Create a room on a phone first, then enter its code here.</p></div>`;
  const $c = $screen.querySelector('#code');
  const go = () => { const c = $c.value.trim().toUpperCase(); if (c.length === 4) { history.replaceState(null, '', `/board?room=${c}`); start(c); } };
  $screen.querySelector('#go').onclick = go;
  $c.addEventListener('keydown', e => e.key === 'Enter' && go());
  $c.focus();
}

function start(code) {
  B.code = code; B.first = true;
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
  B.state = s;
  if (B.first) {
    B.first = false;
    B.seenFx = s.fx.length ? s.fx[s.fx.length - 1].id : 0;
    if (s.game) document.body.dataset.act = s.game.act;
  } else {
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
  if (B.mode !== 'lobby') { B.mode = 'lobby'; $screen.innerHTML = `<div class="board board-lobby" id="lobby"></div>`; }
  patch(document.getElementById('lobby'), `
    <div class="logo" style="font-size:90px">${SIGIL.logo}</div>
    <h1 class="title" style="font-size:3em;margin:0;color:var(--gold)">The Hidden Dark Lord</h1>
    <div class="join-steps">On your phone, open <code>${esc(joinUrl())}</code> and enter the code</div>
    <div class="room-code"><b>${esc(s.code)}</b></div>
    <ul class="lobby-list">${s.players.map(p => `<li>${avatar(p.name)}<span>${esc(p.name)}</span>${p.id === s.hostId ? '<span class="tag">Host</span>' : ''}</li>`).join('')}</ul>
    <div class="join-steps">${s.players.length} / 10 wizards · ${s.players.length < s.minPlayers ? `need ${s.minPlayers - s.players.length} more` : 'the host may begin'}</div>`);
}

function renderGame(s) {
  if (B.mode !== 'game') {
    B.mode = 'game';
    $screen.innerHTML = `
      <div class="board">
        <div class="board-head" id="head"></div>
        <div class="board-status" id="status"></div>
        <div class="board-main">
          <div style="display:grid;gap:16px"><div class="panel" id="tracks"></div><div class="panel" id="locs"></div></div>
          <div style="display:grid;gap:16px"><div class="panel" id="stage"></div><div class="panel"><h3>Chronicle</h3><ul class="log" id="log"></ul></div></div>
          <div class="panel" id="players"></div>
        </div>
      </div>`;
  }
  const g = s.game;
  document.body.dataset.act = g.act;
  patch(document.getElementById('head'), `
    <div class="logo">${SIGIL.logo}</div>
    <div><h1>The Hidden Dark Lord</h1><div class="act">Act ${ROMAN[g.act]} · <b>${ACT_NAMES[g.act]}</b>${g.round ? ` · Round ${g.round}` : ''}</div></div>
    <div class="join"><small>Room</small><b>${esc(s.code)}</b></div>`);
  patch(document.getElementById('status'), statusText(s));
  patch(document.getElementById('tracks'), `<h3>The Council's Decrees</h3>` + tracksHTML(s) + powersLegend(s));
  patch(document.getElementById('locs'), `<h3>Soul Anchors · ${g.anchorsLeft} of ${g.anchorsTotal} remain</h3>` + locationsHTML(s));
  patch(document.getElementById('stage'), stageHTML(s));
  patch(document.getElementById('players'), `<h3>Wizards</h3><div class="roster">${s.players.map(p => playerCard(s, p)).join('')}</div>`);
  patch(document.getElementById('log'), logHTML(s, 40));
}

function powersLegend(s) {
  const seen = new Set(Object.values(s.game.powers).filter(Boolean));
  return `<div class="hint" style="text-align:left;margin-top:10px">${[...seen].map(p => `${POWER[p].icon} ${POWER[p].name}`).join(' · ')} · ☠ Hollow Circle victory</div>`;
}

function playerCard(s, p) {
  const g = s.game, tags = [];
  if (g.hm === p.id) tags.push('<span class="tag hm">Headmaster</span>');
  if (g.dp === p.id) tags.push('<span class="tag dp">Deputy</span>');
  else if (g.nominee === p.id) tags.push('<span class="tag dp">Nominee</span>');
  if (g.dlRevealed === p.id) tags.push('<span class="tag dl">Dark Lord</span>');
  if (s.phase === 'gameOver' && g.roles) tags.push(`<span class="tag ${g.roles[p.id].team === 'dark' ? 'dark' : 'ok'}">${esc(s.roleInfo[g.roles[p.id].role].name)}</span>`);
  if (!p.alive) tags.push('<span class="tag">Banished</span>');
  if (g.investigated.includes(p.id)) tags.push('<span class="tag">Investigated</span>');
  if (s.phase === 'nominate' && p.alive && p.id !== g.hm && !g.eligible.includes(p.id)) tags.push('<span class="tag">Term-limited</span>');
  if (p.spells) tags.push(`<span class="tag">✦ ${p.spells} spell${p.spells > 1 ? 's' : ''}</span>`);
  const voted = s.phase === 'vote' && g.voted.includes(p.id);
  const cls = ['pcard', p.alive ? '' : 'dead', p.connected ? '' : 'offline', g.hm === p.id ? 'is-hm' : '', g.dp === p.id ? 'is-dp' : ''].join(' ');
  return `<div class="${cls}" data-pid="${p.id}">${avatar(p.name)}<span class="pinfo"><span class="pname">${esc(p.name)}</span><span class="ptags">${tags.join('')}</span></span>${voted ? '<span class="voted-mark">✔</span>' : ''}</div>`;
}

function stageHTML(s) {
  const g = s.game, ph = s.phase, n = id => esc(pname(s, id));
  const seat = (title, icon, id) => `<div class="gov-seat ${id ? 'filled' : ''}"><div class="seat-icon">${icon}</div><div class="role-title">${title}</div><div class="seat-name">${id ? n(id) : '—'}</div></div>`;
  let gov = `<div class="government">${seat('Headmaster', '🎓', g.hm)}${seat(g.dp ? 'Deputy' : 'Nominee', '📜', g.dp || g.nominee)}</div>`;
  let extra = '';
  if (ph === 'reveal') {
    return `<h3>The Term Begins</h3><div class="stage-note" style="font-size:1.3em">Everyone, check your secret role on your phone.<br>${g.ready.length} / ${s.players.length} ready</div>`;
  }
  if (ph === 'gameOver') {
    const light = g.winner === 'light';
    return `<div class="winner-banner ${light ? 'good' : 'bad'}" style="font-size:2em">${light ? 'The Order of the Lantern wins!' : 'The Hollow Circle wins!'}</div>
      <div class="final-roles">${s.players.map((p, i) => `<div class="pcard ${g.roles[p.id].team}" style="animation-delay:${i * .1}s">${avatar(p.name)}<span class="pinfo"><span class="pname">${esc(p.name)}</span><span class="ptags"><span class="tag ${g.roles[p.id].team === 'dark' ? 'dark' : 'ok'}">${esc(s.roleInfo[g.roles[p.id].role].name)}</span></span></span></div>`).join('')}</div>
      <div class="stage-note">The host can start a new game from their phone.</div>`;
  }
  if (ph === 'vote') {
    const alive = s.players.filter(p => p.alive).length;
    extra = `<div class="stage-note" style="font-size:1.3em">☀ Lumos or ☾ Nox? Vote on your phone.<br><b>${g.voted.length}</b> / ${alive} votes cast</div>`;
  } else if (ph === 'hmDiscard') {
    extra = `<div class="cards board-cards">${[0, 1, 2].map(() => `<div class="decree facedown static"><div class="decree-inner">${SIGIL.logo}</div></div>`).join('')}</div><div class="stage-note">The Headmaster discards one decree in secret.</div>`;
  } else if (ph === 'dpEnact') {
    extra = `<div class="cards board-cards">${[0, 1].map(() => `<div class="decree facedown static"><div class="decree-inner">${SIGIL.logo}</div></div>`).join('')}</div><div class="stage-note">The Deputy enacts one of the two remaining decrees.</div>`;
  } else if (ph === 'enacted' && g.lastEnacted) {
    extra = `<div class="cards board-cards">${cardHTML(g.lastEnacted.card, 'static')}</div>`;
  } else if (ph === 'event' && g.event) {
    extra = `<div class="stage-note" style="font-size:1.2em"><b>${esc(s.eventInfo[g.event].name)}</b><br>${esc(s.eventInfo[g.event].text)}</div>`;
  } else if ((ph === 'duel' || ph === 'duelResult') && g.duel) {
    const d = g.duel;
    gov = `<div class="government">${seat('Duelist', '⚡', d.a)}${seat('Duelist', '⚡', d.b)}</div>`;
    extra = `<div class="stage-note">${ph === 'duel' ? `Choosing spells… ${d.picked.length}/2 ready` : ''}<br>Flame burns Vine · Vine drinks Tide · Tide quenches Flame</div>`;
  } else if (ph === 'resolution' && g.resolution) {
    extra = `<div class="stage-note" style="font-size:1.2em">${esc(g.resolution.text)}</div>`;
  } else if (ph === 'search') {
    extra = `<div class="stage-note">The Headmaster chooses a location to search…</div>`;
  } else if (g.event && g.act >= 2 && ph === 'nominate') {
    extra = `<div class="stage-note">This round: <b>${esc(s.eventInfo[g.event].name)}</b></div>`;
  }
  return `<h3>The Government</h3>${gov}${extra}`;
}

const urlCode = new URLSearchParams(location.search).get('room');
if (urlCode) start(urlCode.toUpperCase()); else askCode();
