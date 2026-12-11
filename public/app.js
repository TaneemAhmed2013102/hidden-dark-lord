/* Phone client: each player's private view. */

const S = {
  state: null, code: null, token: null, es: null,
  seenFx: 0, first: true, sel: null, selKey: '', armed: null,
  flipped: false, roleOpen: false, seenNotes: new Set(), mode: null, offline: false,
};
const $screen = document.getElementById('screen');
const store = {
  get() { try { return JSON.parse(localStorage.getItem('hdl-session') || 'null'); } catch { return null; } },
  set(v) { localStorage.setItem('hdl-session', JSON.stringify(v)); },
  clear() { localStorage.removeItem('hdl-session'); },
};

FX.init(document.getElementById('fx'), { ambient: 26 });
Cinema.init(document.getElementById('cinema'));

/* ------------------------------------------------------------ network */
async function api(path, body) {
  let r;
  try {
    r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('Cannot reach the game server.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}

function act(action) {
  return api('/api/action', { code: S.code, token: S.token, action }).catch(e => toast(e.message));
}

function connect() {
  if (S.es) S.es.close();
  const es = new EventSource(`/api/stream?code=${encodeURIComponent(S.code)}&token=${encodeURIComponent(S.token)}`);
  S.es = es;
  es.onmessage = e => { S.offline = false; onState(JSON.parse(e.data)); };
  es.onerror = async () => {
    S.offline = true; renderOffline();
    if (es.readyState === EventSource.CLOSED) {
      // The server refused the stream: check whether our room still exists.
      const r = await fetch(`/api/check?code=${encodeURIComponent(S.code)}&token=${encodeURIComponent(S.token)}`).catch(() => null);
      if (r && r.status === 404) { leaveToHome('That room no longer exists.'); return; }
      setTimeout(() => S.es === es && connect(), 2000);
    }
  };
}

function leaveToHome(msg) {
  if (S.es) S.es.close();
  S.es = null; S.state = null; S.code = S.token = null; S.first = true;
  store.clear();
  renderHome(msg);
}

/* ------------------------------------------------------------- state */
function onState(s) {
  const prev = S.state;
  S.state = s;
  if (S.first) {
    S.first = false;
    S.seenFx = s.fx.length ? s.fx[s.fx.length - 1].id : 0;
    (s.me?.notes || []).forEach(n => S.seenNotes.add(n.id));
    if (s.game) document.body.dataset.act = s.game.act;
  } else {
    S.seenFx = playEffects(s, S.seenFx, { toast, playerEl: id => document.querySelector(`[data-pid="${id}"]`) });
    const fresh = (s.me?.notes || []).filter(n => !S.seenNotes.has(n.id));
    if (fresh.length) { toast('🤫 A secret whisper arrived for you'); navigator.vibrate?.(60); }
  }
  // reset selections when the decision changes
  const key = s.phase + ':' + (s.game ? s.game.round + ':' + (s.game.duel?.round || '') : '');
  if (key !== S.selKey) { S.selKey = key; S.sel = null; S.armed = null; }
  if (prev && prev.phase === 'lobby' && s.phase === 'reveal') { S.flipped = false; requestWakeLock(); }
  if (s.phase === 'reveal' && prev?.phase === 'gameOver') S.flipped = false;
  // a turn needs this player's attention: buzz
  if (prev && needsMe(s) && !needsMe(prev)) navigator.vibrate?.([80, 60, 80]);
  render();
  (s.me?.notes || []).forEach(n => S.seenNotes.add(n.id));
}

function needsMe(s) {
  const g = s.game, me = s.me;
  if (!g || !me || !me.alive) return false;
  switch (s.phase) {
    case 'nominate': case 'search': case 'peek': case 'truth': case 'appoint': case 'banish': case 'truthResult': return g.hm === me.id;
    case 'vote': return !me.voted;
    case 'hmDiscard': case 'dpEnact': return !!me.hand;
    case 'reaction': return (me.reactionOptions || []).length > 0;
    case 'duel': return g.duel && [g.duel.a, g.duel.b].includes(me.id) && !me.duelPick;
    case 'fate': return !!me.canHeal;
  }
  return false;
}

let wakeLock = null;
async function requestWakeLock() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.state?.game) requestWakeLock(); });

/* ------------------------------------------------------------- toasts */
function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.remove(), 3700);
}

/* -------------------------------------------------------------- home */
function hue(name) { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function avatar(name) { return `<span class="avatar" style="--h:${hue(name)}">${esc(name[0]?.toUpperCase() || '?')}</span>`; }

function renderHome(msg = '') {
  S.mode = 'home';
  const params = new URLSearchParams(location.search);
  const name = localStorage.getItem('hdl-name') || '';
  $screen.innerHTML = `
    <div class="home">
      <div class="logo">${SIGIL.logo}</div>
      <h1>The Hidden Dark Lord</h1>
      <div class="tagline">A game of secret allegiances at the academy of the Lantern</div>
      <div class="panel">
        <input id="name" placeholder="Your name" maxlength="16" value="${esc(name)}" autocomplete="nickname">
      </div>
      <div class="panel">
        <input id="code" class="code" placeholder="CODE" maxlength="4" value="${esc((params.get('room') || '').toUpperCase())}" autocapitalize="characters" autocomplete="off">
        <button class="btn block" id="join">Join Room</button>
      </div>
      <div class="divider">or</div>
      <button class="btn ghost block" id="create">✦ Create a New Room</button>
      <div class="error" id="err">${esc(msg)}</div>
      <p class="hint">5–10 players · every player uses their own phone · about 1–2 hours</p>
    </div>`;
  const $name = $screen.querySelector('#name'), $code = $screen.querySelector('#code'), $err = $screen.querySelector('#err');
  const go = async (path, body) => {
    const nm = $name.value.trim();
    if (!nm) { $err.textContent = 'Enter your name first.'; $name.focus(); return; }
    localStorage.setItem('hdl-name', nm);
    try {
      const r = await api(path, { name: nm, ...body });
      S.code = r.code; S.token = r.token; S.first = true;
      store.set({ code: r.code, token: r.token });
      history.replaceState(null, '', '/');
      connect();
    } catch (e) { $err.textContent = e.message; }
  };
  $screen.querySelector('#create').onclick = () => go('/api/create', {});
  $screen.querySelector('#join').onclick = () => {
    if ($code.value.trim().length !== 4) { $err.textContent = 'Enter the 4-letter room code.'; $code.focus(); return; }
    go('/api/join', { code: $code.value.trim() });
  };
  $code.addEventListener('keydown', e => e.key === 'Enter' && $screen.querySelector('#join').click());
}

/* ------------------------------------------------------------- lobby */
let lanUrl = null;
fetch('/api/info').then(r => r.json()).then(j => { lanUrl = j.lan; if (S.state?.phase === 'lobby') render(); }).catch(() => {});

function renderLobby(s) {
  if (S.mode !== 'lobby') { S.mode = 'lobby'; $screen.innerHTML = `<div class="lobby" id="lobby"></div>`; }
  const me = s.me, isHost = me.isHost;
  const base = lanUrl || location.origin;
  const n = s.players.length;
  patch(document.getElementById('lobby'), `
    <div class="room-code"><small>ROOM CODE</small><b>${esc(s.code)}</b></div>
    <div class="panel">
      <h3>Wizards gathered · ${n}/10</h3>
      <ul class="lobby-list">${s.players.map(p => `
        <li>${avatar(p.name)}<span>${esc(p.name)}${p.id === me.id ? ' <em>(you)</em>' : ''}</span>
          ${p.id === s.hostId ? '<span class="tag">Host</span>' : ''}
          ${isHost && p.id !== me.id ? `<button class="x" data-do="kick" data-id="${p.id}" title="Remove">✕</button>` : ''}
        </li>`).join('')}</ul>
    </div>
    <p class="hint">Friends join at <code>${esc(base)}</code> with code <b>${esc(s.code)}</b>.<br>
      Show the shared board on a laptop or TV: <code>${esc(base)}/board?room=${esc(s.code)}</code></p>
    ${isHost
      ? `<button class="btn big block" data-do="start" ${n < s.minPlayers ? 'disabled' : ''}>${n < s.minPlayers ? `Need ${s.minPlayers - n} more wizard${s.minPlayers - n > 1 ? 's' : ''}` : '✦ Begin the Term'}</button>`
      : `<div class="waiting">Waiting for the host to begin<span class="dots"></span></div>`}
    <p style="text-align:center"><button class="btn ghost" data-do="leave">Leave room</button></p>`);
}

/* -------------------------------------------------------------- roles */
const ROLE_SIGIL = { order: SIGIL.ward, seer: '👁️', healer: '✚', turncoat: '🎭', follower: SIGIL.curse, darklord: '♛' };

function roleCardHTML(s, flipped) {
  const me = s.me, info = s.roleInfo[me.role];
  const team = me.team;
  const known = Object.entries(me.known || {});
  const allies = known.length ? `<div class="allies">${me.role === 'seer' ? 'Your vision revealed:' : 'You know:'}<br>${known.map(([id, lbl]) =>
    `<span class="tag ${lbl === 'darklord' ? 'dl' : 'dark'}">${esc(pname(s, id))} · ${lbl === 'darklord' ? 'Dark Lord' : 'Hollow Circle'}</span>`).join(' ')}</div>` : '';
  const turned = me.turned ? `<div class="allies"><span class="tag dl">You have turned to the Hollow Circle</span></div>` : '';
  return `
    <div class="role-stage"><div class="role-card ${flipped ? 'flipped' : ''}" data-do="flip">
      <div class="role-face role-back"><div class="logo">${SIGIL.logo}</div><span>TAP TO REVEAL</span></div>
      <div class="role-face role-front ${team} ${me.role === 'darklord' ? 'darklord' : ''}">
        <div class="r-team">${team === 'light' ? 'Order of the Lantern' : 'The Hollow Circle'}</div>
        <div class="r-sigil">${ROLE_SIGIL[me.role]}</div>
        <div class="r-name">${esc(info.name)}</div>
        <div class="r-desc">${esc(info.desc)}</div>
        ${allies}${turned}
      </div>
    </div></div>`;
}

function openRole() {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal" data-close><div class="modal-inner">${roleCardHTML(S.state, true)}<p class="hint">Tap anywhere to hide</p></div></div>`;
  root.querySelector('.modal').onclick = () => { root.innerHTML = ''; };
}

/* --------------------------------------------------------------- game */
function renderGame(s) {
  if (S.mode !== 'game') {
    S.mode = 'game';
    $screen.innerHTML = `
      <div class="game">
        <div class="topbar" id="top"></div>
        <div class="status" id="status"></div>
        <div class="section action" id="action"></div>
        <div class="section panel" id="tracks"></div>
        <div class="section panel" id="locs"></div>
        <div class="section panel" id="spells"></div>
        <div class="section panel" id="whispers"></div>
        <div class="section panel" id="players"></div>
        <details class="section panel" id="logbox"><summary>Chronicle</summary><ul class="log" id="log"></ul></details>
      </div>`;
  }
  const g = s.game, me = s.me;
  document.body.dataset.act = g.act;
  patch(document.getElementById('top'), `
    <div class="act-pill">Act ${ROMAN[g.act]}<small>${ACT_NAMES[g.act]}${g.round ? ` · Round ${g.round}` : ''}</small></div>
    <div class="spacer"></div>
    <span class="tag">Room ${esc(s.code)}</span>
    ${s.phase !== 'reveal' ? `<button class="btn ghost role-btn" data-do="role">👁 My Role</button>` : ''}`);
  patch(document.getElementById('status'), (S.offline ? '<span class="bad">Reconnecting…</span> ' : '') + statusText(s));
  patch(document.getElementById('action'), actionHTML(s));
  patch(document.getElementById('tracks'), s.phase === 'reveal' ? '' : tracksHTML(s));
  document.getElementById('tracks').classList.toggle('hidden', s.phase === 'reveal');

  const searching = s.phase === 'search' && g.hm === me.id;
  patch(document.getElementById('locs'), `<h3>Soul Anchor Locations ${me.team === 'dark' ? '<span class="tag dark">you know where they hide</span>' : ''}</h3>` +
    locationsHTML(s, { anchorLocs: me.anchorLocs, selectable: false }));
  document.getElementById('locs').classList.toggle('hidden', s.phase === 'reveal' || searching);

  patch(document.getElementById('spells'), spellsHTML(s));
  document.getElementById('spells').classList.toggle('hidden', s.phase === 'reveal');

  const notes = (me.notes || []).slice().reverse();
  patch(document.getElementById('whispers'), `<h3>Secret Whispers</h3>` + (notes.length
    ? `<ul class="notes">${notes.map(n => `<li class="${n.kind} ${S.seenNotes.has(n.id) ? '' : 'new'}">${esc(n.text)}</li>`).join('')}</ul>`
    : `<div class="hint" style="margin:0">Private information you learn will appear here.</div>`));
  document.getElementById('whispers').classList.toggle('hidden', s.phase === 'reveal');

  patch(document.getElementById('players'), `<h3>Wizards</h3><div class="roster">${s.players.map(p => playerCard(s, p)).join('')}</div>`);
  patch(document.getElementById('log'), logHTML(s));
}

function playerCard(s, p, opts = {}) {
  const g = s.game, me = s.me;
  const tags = [];
  if (p.id === me.id) tags.push('<span class="tag you">You</span>');
  if (g.hm === p.id) tags.push('<span class="tag hm">Headmaster</span>');
  if (g.dp === p.id) tags.push('<span class="tag dp">Deputy</span>');
  else if (g.nominee === p.id && !g.dp) tags.push('<span class="tag dp">Nominee</span>');
  if (g.dlRevealed === p.id) tags.push('<span class="tag dl">Dark Lord</span>');
  else if (me.known?.[p.id]) tags.push(`<span class="tag ${me.known[p.id] === 'darklord' ? 'dl' : 'dark'}">${me.known[p.id] === 'darklord' ? 'Dark Lord' : 'Hollow Circle'}</span>`);
  if (s.phase === 'gameOver' && g.roles) tags.push(`<span class="tag ${g.roles[p.id].team === 'dark' ? 'dark' : 'ok'}">${esc(s.roleInfo[g.roles[p.id].role].name)}</span>`);
  if (!p.alive) tags.push('<span class="tag">Banished</span>');
  if (g.investigated.includes(p.id)) tags.push('<span class="tag">Investigated</span>');
  if (opts.reason) tags.push(`<span class="tag">${opts.reason}</span>`);
  const voted = s.phase === 'vote' && g.voted.includes(p.id);
  const cls = ['pcard', p.alive ? '' : 'dead', p.connected ? '' : 'offline', g.hm === p.id ? 'is-hm' : '', g.dp === p.id ? 'is-dp' : '',
    opts.pick && S.sel === p.id ? 'selected' : ''].join(' ');
  const inner = `${avatar(p.name)}<span class="pinfo"><span class="pname">${esc(p.name)}</span><span class="ptags">${tags.join('')}</span></span>${voted ? '<span class="voted-mark">✔</span>' : ''}`;
  if (opts.pick) return `<button class="${cls}" data-pid="${p.id}" data-do="select" data-val="${p.id}" ${opts.disabled ? 'disabled' : ''}>${inner}</button>`;
  return `<div class="${cls}" data-pid="${p.id}">${inner}</div>`;
}

function picker(s, isOk, reasonFn) {
  return `<div class="roster">${s.players.filter(p => p.id !== s.me.id && p.alive).map(p =>
    playerCard(s, p, { pick: true, disabled: !isOk(p), reason: !isOk(p) && reasonFn ? reasonFn(p) : '' })).join('')}</div>`;
}

function confirmBtn(label, doName, extraCls = '') {
  return `<p><button class="btn big block ${extraCls}" data-do="${doName}" ${S.sel == null ? 'disabled' : ''}>${label}</button></p>`;
}

const wait = text => `<div class="panel waiting">${text}<span class="dots"></span></div>`;

function actionHTML(s) {
  const g = s.game, me = s.me, ph = s.phase;
  const isHm = g.hm === me.id;
  if (ph === 'reveal') {
    const ready = g.ready.includes(me.id);
    return `${roleCardHTML(s, S.flipped)}
      ${!S.flipped ? '<p class="hint">Make sure no one can see your screen, then tap the card.</p>'
        : ready ? wait(`Waiting for the others (${g.ready.length}/${s.players.length})`)
        : `<button class="btn big block" data-do="ready">I understand my role</button>`}`;
  }
  if (ph === 'gameOver') return gameOverHTML(s);
  if (!me.alive) return `<div class="panel waiting">You have been banished. Watch the fate of the academy unfold…</div>`;

  switch (ph) {
    case 'event': return wait('Read the event');
    case 'nominate':
      if (!isHm) return wait(`${esc(pname(s, g.hm))} is choosing a Deputy`);
      return `<div class="panel"><div class="prompt">You are Headmaster. Nominate a Deputy.</div>
        ${picker(s, p => g.eligible.includes(p.id), () => 'Term-limited')}
        ${confirmBtn('Nominate', 'nominate')}</div>`;
    case 'vote':
      if (me.voted) return wait(`Your vote is sealed. ${g.voted.length}/${s.players.filter(p => p.alive).length} have voted`);
      return `<div class="panel"><div class="prompt">Should ${esc(pname(s, g.hm))} &amp; ${esc(pname(s, g.nominee))} govern?</div>
        ${g.curses >= 3 ? `<div class="sub bad">If ${esc(pname(s, g.nominee))} is the Dark Lord, the Hollow Circle wins.</div>` : ''}
        ${me.silverActive ? '<div class="sub">🗣️ Silver Tongue active: your vote counts twice.</div>' : ''}
        <div class="vote-btns">
          <button class="btn lumos" data-do="vote" data-val="1"><b>☀</b>Lumos<small>Yes</small></button>
          <button class="btn nox" data-do="vote" data-val="0"><b>☾</b>Nox<small>No</small></button>
        </div></div>`;
    case 'voteResult': return wait('The votes are revealed');
    case 'hmDiscard':
      if (!me.hand) return wait(`${esc(pname(s, g.hm))} is choosing a decree to discard`);
      return `<div class="panel"><div class="prompt">Discard one decree. The other two go to ${esc(pname(s, g.dp))}.</div>
        ${handHTML(me.hand)}${confirmBtn('Discard selected', 'discard', 'danger')}</div>`;
    case 'dpEnact':
      if (!me.hand) return wait(`${esc(pname(s, g.dp))} is choosing a decree to enact`);
      return `<div class="panel"><div class="prompt">Choose the decree to enact.</div>
        ${handHTML(me.hand)}${confirmBtn('Enact selected', 'enact')}</div>`;
    case 'enacted': return wait('A decree is sealed');
    case 'search':
      if (!isHm) return wait(`${esc(pname(s, g.hm))} is choosing where to search`);
      return `<div class="panel"><div class="prompt">Search a location for a Soul Anchor.</div>
        ${me.team === 'dark' ? '<div class="sub">You know where the anchors hide. Choose wisely.</div>' : ''}
        ${locationsHTML(s, { selectable: true, selected: S.sel, anchorLocs: me.anchorLocs })}
        ${confirmBtn('Search here', 'search')}</div>`;
    case 'searchResult': return wait('The search is complete');
    case 'peek':
      if (!isHm) return wait(`${esc(pname(s, g.hm))} is gazing into the Scrying Orb`);
      return `<div class="panel"><div class="prompt">🔮 The next three decrees are:</div>
        <div class="cards">${me.peek.map(c => cardHTML(c, 'static')).join('')}</div>
        <p class="sub" style="margin-top:12px">Only you see this. Share it or lie, as you see fit.</p>
        <button class="btn block" data-do="peekDone">Close the orb</button></div>`;
    case 'truth': case 'appoint': case 'banish': {
      if (!isHm) return wait(statusText(s).replace(/<[^>]+>/g, ''));
      const label = { truth: 'Investigate', appoint: 'Appoint', banish: 'Banish' }[ph];
      const prompt = { truth: '👁️ Cast a Truth Charm to learn someone\'s allegiance.', appoint: '🎓 Choose who becomes the next Headmaster.', banish: '🌀 Choose a wizard to banish from the academy.' }[ph];
      return `<div class="panel"><div class="prompt">${prompt}</div>
        ${picker(s, p => ph !== 'truth' || !g.investigated.includes(p.id), () => 'Investigated')}
        ${confirmBtn(label, 'target', ph === 'banish' ? 'danger' : '')}</div>`;
    }
    case 'reaction': {
      const opts = me.reactionOptions || [];
      if (!opts.length) return wait(`${esc(pname(s, g.reaction.target))} is responding`);
      const what = g.reaction.kind === 'truth' ? 'a Truth Charm' : 'a Banishment';
      return `<div class="panel"><div class="prompt">${esc(pname(s, g.reaction.actor))} casts ${what} at you!</div>
        <div class="spells">
          ${opts.includes('shield') ? `<button class="spell castable" data-do="react" data-choice="shield"><span class="icon">🛡️</span><span><b>Raise Aegis Shield</b><small>Block it completely (uses your shield).</small></span></button>` : ''}
          ${opts.includes('duel') ? `<button class="spell castable" data-do="react" data-choice="duel"><span class="icon">⚡</span><span><b>Challenge to a Duel</b><small>Win and the Headmaster is banished instead. Once per game.</small></span></button>` : ''}
          <button class="spell" data-do="react" data-choice="accept"><span class="icon">🙇</span><span><b>Accept your fate</b><small>${g.reaction.kind === 'truth' ? 'Let the Headmaster see your allegiance.' : 'Submit to the banishment.'}</small></span></button>
        </div></div>`;
    }
    case 'truthResult': {
      if (!isHm || !me.truthResult) return wait(`${esc(pname(s, g.hm))} learns the truth`);
      const dark = me.truthResult.team === 'dark';
      return `<div class="panel" style="text-align:center"><div class="prompt">The Truth Charm reveals…</div>
        <div class="role-front ${dark ? 'dark' : 'light'}" style="position:relative;transform:none;border-radius:16px;padding:20px;animation:popin .7s both">
          <div class="r-sigil">${dark ? SIGIL.curse : SIGIL.ward}</div>
          <div class="r-name">${esc(pname(s, me.truthResult.target))}</div>
          <div class="r-team">serves the ${dark ? 'Hollow Circle' : 'Order of the Lantern'}</div></div>
        <p class="sub" style="margin-top:12px">Only you know this. Tell the truth… or don't.</p>
        <button class="btn block" data-do="truthDone">Done</button></div>`;
    }
    case 'duel': {
      const d = g.duel;
      if (![d.a, d.b].includes(me.id)) return wait(`${esc(pname(s, d.a))} and ${esc(pname(s, d.b))} are choosing their spells`);
      if (me.duelPick) return wait(`You chose ${ELEMENT[me.duelPick].icon} ${ELEMENT[me.duelPick].name}. Waiting for your opponent`);
      const opp = d.a === me.id ? d.b : d.a;
      return `<div class="panel"><div class="prompt">⚡ Duel against ${esc(pname(s, opp))}! Choose your spell.</div>
        <div class="sub">Flame burns Vine · Vine drinks Tide · Tide quenches Flame</div>
        <div class="duel-picks">${Object.entries(ELEMENT).map(([k, e]) => `<button class="btn" data-do="duel" data-el="${k}"><b>${e.icon}</b>${e.name}</button>`).join('')}</div></div>`;
    }
    case 'duelResult': return wait('The duel is decided');
    case 'fate':
      if (me.canHeal) return `<div class="panel"><div class="prompt">✚ ${esc(pname(s, me.canHeal))} is about to be banished.</div>
        <div class="sub">As the Healer, you may save them. You can do this only once per game, and no one will know it was you.</div>
        <div class="vote-btns"><button class="btn" data-do="heal" data-val="1">✚ Save them</button><button class="btn ghost" data-do="heal" data-val="0">Let fate decide</button></div></div>`;
      return wait('The castle holds its breath');
    case 'resolution': return wait('');
  }
  return '';
}

function handHTML(hand) {
  return `<div class="cards">${hand.map((c, i) => cardHTML(c, S.sel === i ? 'selected' : S.sel != null ? 'dim' : '').replace('class="decree', `data-do="select" data-val="${i}" class="decree`)).join('')}</div><p class="sub" style="margin-top:12px">Tap a card to select it.</p>`;
}

function spellsHTML(s) {
  const me = s.me, g = s.game, ph = s.phase;
  if (!me.spells.length) return `<h3>Spellbook</h3><div class="hint" style="margin:0">No spells. Arcane Surges grant new ones.</div>`;
  const can = sp => {
    if (!me.alive || g.silenced) return false;
    if (sp === 'echo') return ['nominate', 'vote'].includes(ph) && g.hasLastGov;
    if (sp === 'sight') return ['nominate', 'vote'].includes(ph);
    if (sp === 'silver') return ph === 'vote' && !me.voted && !me.silverActive;
    return false;
  };
  return `<h3>Spellbook ${g.silenced ? '<span class="tag dark">silenced this round</span>' : ''}</h3><div class="spells">${me.spells.map((sp, i) => {
    const info = s.spellInfo[sp], c = can(sp), armed = S.armed === i;
    return `<button class="spell ${c ? 'castable' : ''}" ${c ? `data-do="spell" data-i="${i}" data-spell="${sp}"` : 'disabled'}>
      <span class="icon">${info.icon}</span><span><b>${esc(info.name)}${armed ? ' · tap again to cast' : ''}</b><small>${esc(info.desc)}${sp === 'shield' ? ' (offered automatically)' : ''}</small></span></button>`;
  }).join('')}</div>`;
}

function gameOverHTML(s) {
  const g = s.game, light = g.winner === 'light';
  const reasons = {
    wards: 'Five Wards now protect the academy.',
    'darklord-banished': 'The Dark Lord was banished with no Soul Anchors left.',
    curses: 'Six Curses have darkened the academy.',
    'darklord-deputy': 'The Dark Lord was elected Deputy.',
  };
  const mine = s.me.team === g.winner;
  return `<div class="panel">
    <div class="winner-banner ${light ? 'good' : 'bad'}">${light ? 'The Order of the Lantern wins!' : 'The Hollow Circle wins!'}<small>${reasons[g.winReason] || ''}</small></div>
    <p style="text-align:center;font-size:1.3rem">${mine ? '🏆 Your side won!' : '💀 Your side lost.'}</p>
    <div class="final-roles">${s.players.map((p, i) => `<div class="pcard ${g.roles[p.id].team}" style="animation-delay:${i * .08}s">${avatar(p.name)}
      <span class="pinfo"><span class="pname">${esc(p.name)}</span><span class="ptags"><span class="tag ${g.roles[p.id].team === 'dark' ? 'dark' : 'ok'}">${esc(s.roleInfo[g.roles[p.id].role].name)}</span></span></span></div>`).join('')}</div>
    <p>${s.me.isHost ? '<button class="btn big block" data-do="playAgain">✦ Play Again</button>' : '<div class="waiting">The host can start a new game<span class="dots"></span></div>'}</p>
  </div>`;
}

/* ------------------------------------------------------------ render */
function render() {
  const s = S.state;
  if (!s) return;
  if (s.phase === 'lobby') renderLobby(s);
  else renderGame(s);
}
function renderOffline() {
  const st = document.getElementById('status');
  if (st && S.offline) st.innerHTML = '<span class="bad">Reconnecting…</span>';
}

/* ------------------------------------------------------------ inputs */
$screen.addEventListener('click', e => {
  const t = e.target.closest('[data-do], .loc.selectable');
  if (!t || t.disabled) return;
  const s = S.state;
  if (t.classList.contains('loc')) { S.sel = t.dataset.loc; render(); return; }
  const d = t.dataset;
  switch (d.do) {
    case 'select': S.sel = /^\d+$/.test(d.val) && s.me.hand ? +d.val : d.val; render(); break;
    case 'flip':
      if (!S.flipped) {
        S.flipped = true; render();
        setTimeout(() => {
          const [x, y] = FX.at(document.querySelector('.role-card'));
          const dark = s.me.team === 'dark';
          FX.burst(x, y, { count: 90, speed: 7, colors: dark ? ['#ff4d7a', '#9b3cff', '#ffd3de'] : ['#9fe3ff', '#ffe39a', '#fff'] });
          FX.ring(x, y, dark ? '#ff4d7a' : '#9fe3ff', 260, 6);
          navigator.vibrate?.(40);
        }, 450);
      }
      break;
    case 'ready': act({ type: 'ready' }); break;
    case 'role': openRole(); break;
    case 'start': act({ type: 'start' }); break;
    case 'playAgain': act({ type: 'playAgain' }); break;
    case 'kick': act({ type: 'kick', target: d.id }); break;
    case 'leave': act({ type: 'leave' }).then(() => leaveToHome()); break;
    case 'nominate': act({ type: 'nominate', target: S.sel }); break;
    case 'vote': {
      const [x, y] = FX.at(t);
      FX.burst(x, y, { count: 40, speed: 5, colors: d.val === '1' ? ['#ffe39a', '#fff'] : ['#a47aff', '#e3d5ff'] });
      act({ type: 'vote', vote: d.val === '1' });
      break;
    }
    case 'discard': act({ type: 'discard', index: S.sel }); break;
    case 'enact': act({ type: 'enact', index: S.sel }); break;
    case 'search': act({ type: 'search', location: S.sel }); break;
    case 'peekDone': act({ type: 'peekDone' }); break;
    case 'target': act({ type: 'target', target: S.sel }); break;
    case 'react': act({ type: 'react', choice: d.choice }); break;
    case 'truthDone': act({ type: 'truthDone' }); break;
    case 'duel': {
      const [x, y] = FX.at(t);
      FX.burst(x, y, { count: 50, speed: 6, colors: [ELEMENT[d.el].color, '#fff'] });
      act({ type: 'duelPick', element: d.el });
      break;
    }
    case 'heal': act({ type: 'heal', save: d.val === '1' }); break;
    case 'spell': {
      const i = +d.i;
      if (S.armed !== i) { S.armed = i; render(); break; }
      S.armed = null;
      const [x, y] = FX.at(t);
      FX.burst(x, y, { count: 60, speed: 5, colors: ['#c9a8ff', '#ffe39a', '#fff'] });
      act({ type: 'spell', spell: d.spell });
      break;
    }
  }
});

/* -------------------------------------------------------------- boot */
const saved = store.get();
const urlRoom = new URLSearchParams(location.search).get('room');
if (saved && (!urlRoom || urlRoom.toUpperCase() === saved.code)) {
  S.code = saved.code; S.token = saved.token;
  $screen.innerHTML = `<div class="home"><div class="logo">${SIGIL.logo}</div><div class="waiting">Returning to room ${esc(saved.code)}<span class="dots"></span></div></div>`;
  connect();
} else {
  renderHome();
}
