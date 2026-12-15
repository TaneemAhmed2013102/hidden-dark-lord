/* Phone client: each player's private view. */

const S = {
  state: null, code: null, token: null, es: null,
  seenFx: 0, first: true, sel: null, selKey: '',
  flipped: false, roleOpen: false, seenNotes: new Set(), readNotes: new Set(), tab: 'players', mode: null, offline: false,
};
const $screen = document.getElementById('screen');
const store = {
  get() { try { return JSON.parse(localStorage.getItem('hdl-session') || 'null'); } catch { return null; } },
  set(v) { localStorage.setItem('hdl-session', JSON.stringify(v)); },
  clear() { localStorage.removeItem('hdl-session'); },
};

FX.init(document.getElementById('fx'), { ambient: 14 });
Cinema.init(document.getElementById('cinema'), { hold: true });
World.init({ mark: SIGIL.curse });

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
      if (r && r.status === 404) {
        const { room } = await r.json().catch(() => ({}));
        leaveToHome(room ? `You are no longer in room ${S.code}. If the game restarted while you were offline, you can join again when it ends.` : 'That room no longer exists.');
        return;
      }
      setTimeout(() => S.es === es && connect(), 2000);
    }
  };
}

function leaveToHome(msg) {
  if (S.es) S.es.close();
  bookButton(null);
  S.es = null; S.state = null; S.code = S.token = null; S.first = true;
  store.clear();
  renderHome(msg);
}

/* ------------------------------------------------------------- state */
/* Cards were dealt again, perhaps in the middle of a game: put away everything that belongs to the old one. */
function newGame() { closeSpell(); S.flipped = false; S.sel = null; S.tab = 'players'; }

function onState(s) {
  if (!s.me) { leaveToHome(`You are no longer in room ${s.code}.`); return; }  // the host removed this player
  if (s.me && s.players.find(p => p.id === s.me.id)?.bot) { leaveToHome('You quit the game.'); return; }  // quit in another tab
  const prev = S.state;
  S.state = s;
  if (S.first) {
    S.first = false;
    S.seenFx = s.fx.length ? s.fx[s.fx.length - 1].id : 0;
    (s.me?.notes || []).forEach(n => { S.seenNotes.add(n.id); S.readNotes.add(n.id); });
    if (s.game) document.body.dataset.act = s.game.act;
  } else {
    if (s.fx.some(f => f.type === 'start' && f.id > S.seenFx)) newGame();
    if (s.phase === 'lobby' && prev && prev.phase !== 'lobby') { newGame(); Cinema.clear(); }
    S.seenFx = playEffects(s, S.seenFx, { toast, playerEl: id => document.querySelector(`[data-pid="${id}"]`) });
    const fresh = (s.me?.notes || []).filter(n => !S.seenNotes.has(n.id));
    const spellOf = n => Object.values(s.spellInfo).find(i => n.text.startsWith(i.name + ': '));
    const answers = fresh.filter(spellOf);
    answers.forEach(n => sceneAnswer(spellOf(n), n.text.replace(/^\w+: /, '').replace(/^./, c => c.toUpperCase())));
    if (fresh.length > answers.length) { toast('🤫 A secret whisper arrived for you'); navigator.vibrate?.(60); }
    announceSpells(prev, s);
  }
  // reset selections when the decision changes
  const key = s.phase + ':' + (s.game ? s.game.round + ':' + (s.game.duel?.round || '') : '');
  if (key !== S.selKey) { S.selKey = key; S.sel = null; }
  if (prev && prev.phase === 'lobby' && s.phase === 'reveal') { S.flipped = false; requestWakeLock(); }
  if (s.phase === 'reveal' && prev?.phase === 'gameOver') S.flipped = false;
  if (prev && prev.phase !== 'reveal' && s.phase === 'reveal') { S.tab = 'players'; Sound.theme(); }
  if (prev?.phase === 'gameOver' && s.phase === 'gameOver') newWizards(s).filter(p => !prev.players.some(q => q.id === p.id) && p.id !== s.me.id).forEach(p => toast(`${p.name} joins the next game`));
  // a turn needs this player's attention: buzz
  if (prev && needsMe(s) && !needsMe(prev)) {
    navigator.vibrate?.([80, 60, 80]);
    if (s.phase !== 'fate') Sound.ui('turn');  // a chime there would give Lupin away
  }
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

function renderHome(msg = '') {
  S.mode = 'home';
  const params = new URLSearchParams(location.search);
  const name = localStorage.getItem('hdl-name') || '';
  $screen.innerHTML = `
    ${Home.aurora}
    ${Home.tip()}
    <div class="home magic">
      <div class="home-head">${Home.crest()}
      <div class="spellname" aria-live="polite"></div>
      ${Home.title()}
      <div class="tagline">Find Voldemort before he takes over Hogwarts</div></div>
      <div class="home-form">
      <div id="back"></div>
      <div class="parch burnt">
        <label for="name">Witch or wizard</label>
        <div class="field"><input id="name" placeholder="Your name" maxlength="16" value="${esc(name)}" autocomplete="nickname"><span class="quill" aria-hidden="true">${Home.QUILL}</span></div>
        <label for="code">Room code</label>
        <input id="code" class="code" placeholder="CODE" maxlength="4" value="${esc((params.get('room') || '').toUpperCase())}" autocapitalize="characters" autocomplete="off">
        <button class="btn block" id="join">Join Room</button>
      </div>
      <div class="divider">or</div>
      <div class="home-more"><button class="btn ghost block burnt" id="create">✦ Create a New Room</button>
      <a class="watch burnt" id="watch" href="/board">🔭 Watch the Game Board<small>No name needed. Everyone can look.</small></a></div>
      <div class="error" id="err">${esc(msg)}</div>
      <p class="hint">5–10 players · one phone each · 1–2 hours<br>Tap the crest to cast a spell<small class="copy">© 2026 Taneem Ahmed. All rights reserved.<br>Core idea based on the board game Secret Hitler.</small></p></div>
    </div>`;
  const $name = $screen.querySelector('#name'), $code = $screen.querySelector('#code'), $err = $screen.querySelector('#err');
  const go = async (path, body) => {
    const nm = $name.value.trim();
    if (!nm) { Sound.ui('error'); $err.textContent = 'Enter your name first.'; $name.focus(); return; }
    localStorage.setItem('hdl-name', nm);
    try {
      const r = await api(path, { name: nm, ...body });
      S.code = r.code; S.token = r.token; S.first = true;
      store.set({ code: r.code, token: r.token });
      history.replaceState(null, '', '/');
      Home.floo();
      connect();
    } catch (e) { Sound.ui('error'); $err.textContent = e.message; }
  };
  $screen.querySelector('#create').onclick = () => go('/api/create', {});
  $screen.querySelector('#watch').onclick = e => {
    const code = $code.value.trim().toUpperCase();
    if (code.length === 4) e.currentTarget.href = `/board?room=${encodeURIComponent(code)}`;
  };
  $screen.querySelector('#join').onclick = () => {
    if ($code.value.trim().length !== 4) { $err.textContent = 'Enter the 4-letter room code.'; $code.focus(); return; }
    go('/api/join', { code: $code.value.trim() });
  };
  $code.addEventListener('keydown', e => e.key === 'Enter' && $screen.querySelector('#join').click());
  Home.mount($screen.querySelector('.home'));
  offerReturn();
}

function returnToRoom({ code, token }) {
  S.code = code; S.token = token; S.first = true;
  $screen.innerHTML = `<div class="home"><div class="logo">${SIGIL.logo}</div><div class="waiting">Returning to room ${esc(code)}<span class="dots"></span></div></div>`;
  connect();
}

/* The main page was opened on purpose: keep the way back. From the shared board it leads to that board,
   otherwise to this browser's own place in a room. */
async function offerReturn() {
  const board = new URLSearchParams(location.search).get('board');
  if (board) {
    const r = await fetch(`/api/check?code=${encodeURIComponent(board)}`).catch(() => null), el = document.getElementById('back');
    if (r?.ok && el) el.innerHTML = `<a class="btn block" href="/board?room=${encodeURIComponent(board)}">↩ Return to the board · ${esc(board)}</a>`;
    if (r?.ok) return;
  }
  const mine = store.get();
  if (!mine) return;
  const r = await fetch(`/api/check?code=${encodeURIComponent(mine.code)}&token=${encodeURIComponent(mine.token)}`).catch(() => null);
  if (r?.status === 404) { store.clear(); return; }
  const el = document.getElementById('back');
  if (!r?.ok || !el) return;
  el.innerHTML = `<button class="btn block">↩ Return to my game · ${esc(mine.code)}</button>`;
  el.firstChild.onclick = () => { history.replaceState(null, '', '/'); returnToRoom(mine); };
}

/* ------------------------------------------------------------- lobby */
let lanUrl = null;
fetch('/api/info').then(r => r.json()).then(j => { lanUrl = j.lan; if (S.state?.phase === 'lobby') render(); }).catch(() => {});

function renderLobby(s) {
  if (S.mode !== 'lobby') { S.mode = 'lobby'; S.gathered = 0; $screen.innerHTML = `<div class="lobby"><div class="lobby-invite"><div id="lobby-top"></div><div id="lobby-map" role="button" tabindex="0" aria-label="Make the QR code bigger or smaller"></div></div><div id="lobby"></div></div>`;
    const big = document.getElementById('lobby-map'); big.onclick = () => big.classList.toggle('big'); big.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), big.click()); }
  document.body.dataset.act = 1;
  const me = s.me, isHost = me.isHost;
  const base = lanUrl || location.origin;
  const n = s.players.length;
  patch(document.getElementById('lobby-top'), `<div class="room-code burnt"><small>ROOM CODE</small><b>${esc(s.code)}</b></div><p class="map-tip">Friends can scan the map or type this code.<br>Tap the map to make it bigger.</p><button class="btn ghost share-room" data-do="share">📤 Share room</button>`);
  const map = document.getElementById('lobby-map');  // kept apart so a new player does not redraw it
  Invite.mount(map, `${base}/?room=${s.code}`);
  if (S.gathered && n > S.gathered) Invite.greet(map);
  S.gathered = n;
  if (BotDial.busy) return;  // redrawn when the host lets go of the dial
  const bots = s.players.filter(p => p.bot).length;
  BotDial.keepFocus(() => {
  patch(document.getElementById('lobby'), `
    <div class="panel burnt">
      <h3>Wizards gathered · ${n}/10</h3>
      <ul class="lobby-list">${s.players.map(p => `
        <li>${p.id === me.id && p.icon != null ? `<button class="charm-pick" data-do="icon" aria-label="Change your character: ${charmOf(p).name}">${avatar(p)}<i>↻</i></button>` : avatar(p)}<span>${esc(p.name)}${p.id === me.id ? ' <em>(you)</em>' : ''}</span>
          ${p.id === s.hostId ? '<span class="tag">Host</span>' : p.bot ? '<span class="tag">Bot</span>' : ''}
          ${isHost && p.id !== me.id ? `<button class="x" data-do="kick" data-id="${p.id}" title="Remove">✕</button>` : ''}
        </li>`).join('')}</ul>
      ${s.players[0]?.icon != null ? '<p class="charm-tip">Tap your picture to change it</p>' : ''}
      <div class="bot-slot" id="bot-slot"></div>
    </div>
    ${isHost
      ? `<button class="btn big block" data-do="start" ${n < s.minPlayers ? 'disabled' : ''}>${n < s.minPlayers ? Invite.waiting(s.minPlayers - n) : '✦ Begin the Term'}</button>`
      : `<div class="waiting">Waiting for the host to begin<span class="dots"></span></div>`}
    <div class="lobby-more"><button class="btn ghost" data-do="learn">📖 Learn the spells</button><button class="btn ghost" data-do="leave">Leave room</button></div>
    <p class="hint burnt">No camera? Friends can open <code>${esc(base)}</code> and enter <b>${esc(s.code)}</b>.<br>
      Show the shared board on a laptop or TV: <code>${esc(base)}/board?room=${esc(s.code)}</code></p>`);
  if (isHost && s.players[0].bot !== undefined) BotDial.mount(document.getElementById('bot-slot'), bots, 10 - (n - bots), count => act({ type: 'bots', count }));
  });
}

/* Send the room to a friend: the phone's share menu, or else the link is copied. The link fills in the room code. */
async function shareRoom(s) {
  const url = `${lanUrl || location.origin}/?room=${s.code}`, text = `Join my game of The Hidden Dark Lord! Room code: ${s.code}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'The Hidden Dark Lord', text, url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }  // closed on purpose; anything else falls back to copying
  }
  let copied = false;
  try { await navigator.clipboard.writeText(`${text}\n${url}`); copied = true; } catch { /* not allowed here: try the old way */ }
  if (!copied) {
    const box = Object.assign(document.createElement('textarea'), { value: `${text}\n${url}` });
    box.style.cssText = 'position:fixed;opacity:0';
    document.body.append(box); box.select();
    try { copied = document.execCommand('copy'); } catch { /* still not allowed */ }
    box.remove();
  }
  toast(copied ? '📋 Link copied. Paste it to your friends.' : `Send your friends this link: ${url}`);
}

/* -------------------------------------------------------------- roles */
const ROLE_SIGIL = { order: SIGIL.phoenix, seer: '⚗️', healer: '✚', turncoat: '🎭', follower: SIGIL.curse, darklord: '♛' };

const KNOWN = { darklord: 'Voldemort', follower: 'Death Eater', maybe: 'Death Eater?' };

function roleCardHTML(s, flipped) {
  const me = s.me, info = s.roleInfo[me.role];
  const team = me.team;
  const known = Object.entries(me.known || {});
  const allies = known.length ? `<div class="allies">${me.role === 'seer' ? 'Maybe a Death Eater:' : 'You know:'}<br>${known.map(([id, lbl]) =>
    `<span class="tag ${lbl === 'darklord' ? 'dl' : 'dark'}">${esc(pname(s, id))}${lbl === 'maybe' ? '' : ` · ${KNOWN[lbl]}`}</span>`).join(' ')}</div>` : '';
  const turned = me.turned ? `<div class="allies"><span class="tag dl">You have joined the Death Eaters</span></div>` : '';
  return `
    <div class="role-stage"><div class="role-card ${flipped ? 'flipped' : ''}" data-do="flip">
      <div class="role-face role-back"><div class="logo crest">${SIGIL.crest}</div><span>TAP TO REVEAL</span></div>
      <div class="role-face role-front ${team} ${me.role === 'darklord' ? 'darklord' : ''}">
        <div class="r-team">${team === 'light' ? 'Order of the Phoenix' : 'The Death Eaters'}</div>
        <div class="r-sigil">${ROLE_SIGIL[me.role]}</div>
        <div class="r-name">${esc(info.name)}</div>
        <div class="r-desc">${esc(info.desc)}</div>
        ${allies}${turned}
      </div>
    </div></div>`;
}

/* For each role: how the team wins, the role's own duty, what to do in each job, and how to behave. */
const GOAL = {
  light: 'Get 5 Patronuses on the board, or destroy all 3 Horcruxes and then send Voldemort to Azkaban.',
  dark: 'Get 6 Dark Marks on the board, or get Voldemort elected as Harry after 3 Dark Marks.',
};
const DUTY = {
  light: {
    hm: 'You get 3 cards. Throw away a Dark Mark and give the other 2 to Harry. After a Patronus, you search one place for a Horcrux.',
    dp: 'You get 2 cards and play 1. Play a Patronus. If both are Dark Marks, tell everyone you had no choice.',
    vote: 'Vote Lumos (yes) if you trust both players, or Nox (no) if you don\'t. After 3 Dark Marks be very careful: if Harry is Voldemort, you lose.',
  },
  dark: {
    hm: 'You get 3 cards. Throw away a Patronus and give the other 2 to Harry. If you have to search for a Horcrux, pick an empty place.',
    dp: 'You get 2 cards and play 1. Play a Dark Mark when you can, and say you had no choice.',
    vote: 'Vote Lumos (yes) for your own team when you can hide it. After 3 Dark Marks, vote Lumos if Voldemort is picked as Harry.',
  },
};
const MISSION = {
  order: ['You have no secret power. Listen, ask questions and find out who is lying.', 'Stay calm, you have nothing to hide. Watch who gets nervous.'],
  seer: ['You see two names, and one of them is a Death Eater. Watch which cards they play and how they talk, and find out who it is.', 'Act like you know nothing and give only small hints, or the Death Eaters will try to get rid of you.'],
  healer: ['When another player is sent to Azkaban, your phone asks if you want to save them. You can do this only once, so save someone you trust.', 'Act like you are nobody special. Don\'t tell anyone about your power.'],
  turncoat: ['You start on the good team. At the 3rd Dark Mark you join the Death Eaters and win with them. Then open your role again to see your new duties.', 'Stay relaxed and friendly with everyone. Don\'t make enemies.'],
  turned: ['You changed sides. Now you know who Voldemort is. Help them get elected as Harry.', 'Bluff! Keep acting like a loyal Order member.'],
  follower: ['Protect Voldemort and help them get elected as Harry after 3 Dark Marks. You know where the Horcruxes are, so lead the others to empty places.', 'Bluff! Act like a loyal Order member, blame the cards, and stay calm when someone accuses you.'],
  darklord: ['Make people trust you, so they elect you as Harry after 3 Dark Marks. Before that, being Harry doesn\'t win the game. While a Horcrux is left, Azkaban can\'t hold you.', 'Bluff! Be calm, helpful and friendly, like a good player.', 'Vote like a good player would. After 3 Dark Marks, vote Lumos (yes) if you are picked as Harry.'],
};
function missionHTML(s) {
  const me = s.me;
  if (!me.alive || s.phase === 'gameOver') return '';
  const [own, manner, vote] = MISSION[me.turned ? 'turned' : me.role], duty = DUTY[me.team];
  const row = (icon, head, text) => `<li><i aria-hidden="true">${icon}</i><div><b>${head}</b>${text}</div></li>`;
  return `<div class="mission" role="note">
    <ul>${row('🏆', 'How your team wins', GOAL[me.team])}${row('⭐', 'Your own duty', own)}</ul>
    <h4>Your duties in a round</h4>
    <ul>${row('🧙', 'If you are Dumbledore', duty.hm)}${row('⚡', 'If you are Harry', duty.dp)}${row('🗳️', 'When everyone votes', vote || duty.vote)}${row('🎭', 'How to act', manner)}</ul>
    <small>⚠️ Keep your role secret. Never show your phone to anyone.</small></div>`;
}

function openRole() {
  closeSpell();
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal" data-close><div class="modal-inner">${roleCardHTML(S.state, true)}${missionHTML(S.state)}<p class="hint">Tap anywhere to hide</p></div></div>`;
  root.querySelector('.modal').onclick = () => { root.innerHTML = ''; };
}

/* Who is offline can change while the question is open. */
function paintRestart(s) {
  const el = document.getElementById('ask-text');
  if (!el) return;
  if (!s.game || s.phase === 'gameOver') { closeSpell(); return; }
  const gone = s.players.filter(p => !p.connected && p.id !== s.me.id), left = s.players.length - gone.length;
  patch(el, `<p>This game ends for everyone, with no winner.</p>
    ${gone.length ? `<p class="ask-gone"><b>${gone.map(p => esc(p.name)).join(', ')}</b> ${gone.length > 1 ? 'are' : 'is'} offline and will be removed.</p>` : ''}
    <p>${left < s.minPlayers ? `Only ${left} ${left === 1 ? 'wizard is' : 'wizards are'} left, so you go back to the waiting room. There you can add bots or wait for friends.` : `${gone.length ? `The other ${left} wizards` : 'The same wizards'} start a new game, with new secret roles and new spells.`}</p>`);
}

/* Who is still here can change while this question is open, too. */
function paintQuit(s) {
  const el = document.getElementById('quit-text');
  if (!el) return;
  if (!s.game || s.phase === 'gameOver') { closeSpell(); return; }
  const others = s.players.some(p => !p.bot && p.id !== s.me.id);
  patch(el, others
    ? `<p>A bot takes your place with your role, so the others can play on.</p>${s.me.isHost ? '<p>Another player becomes the host.</p>' : ''}
       <p class="ask-gone">You can't come back into this game. You can join again when it ends.</p>`
    : '<p class="ask-gone">No other people are in this game, so it ends now.</p>');
}

const askRestart = () => ask('Restart the game?', 'ask-text', '↻ Restart', () => act({ type: 'restart' }));  // only for the host
const askQuit = () => ask('Quit the game?', 'quit-text', '⏻ Quit', quit);
function quit() {
  // Go home only when the server knows about it; otherwise the others would wait for this player.
  return api('/api/action', { code: S.code, token: S.token, action: { type: 'leave' } }).then(() => leaveToHome()).catch(e => S.state && toast(e.message));
}

/* Asks first, because the running game is lost. */
function ask(title, textId, yes, run) {
  closeSpell();
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal"><div class="modal-inner panel ask-restart" role="alertdialog" aria-labelledby="ask-title" aria-describedby="${textId}"><h3 id="ask-title">${title}</h3>
    <div id="${textId}"></div>
    <div class="spell-btns"><button class="btn ghost" data-ask="no">Keep playing</button><button class="btn" data-ask="yes">${yes}</button></div></div></div>`;
  paintRestart(S.state); paintQuit(S.state);
  const modal = root.firstElementChild;
  modal.onclick = e => {
    const answer = e.target.closest('[data-ask]')?.dataset.ask;
    if (!answer && e.target !== modal) return;
    closeSpell();
    if (answer === 'yes') run();
  };
  modal.onkeydown = e => {
    if (e.key === 'Escape') closeSpell();
    if (e.key === 'Tab') { e.preventDefault(); [...modal.querySelectorAll('button')].find(b => b !== document.activeElement).focus(); }
  };
  modal.querySelector('button').focus();
}

/* --------------------------------------------------------------- game */
// A computer shows the wizards in the left column, under the tracks. On a phone they are one of the tabs.
const WIDE = matchMedia('(min-width: 1100px) and (pointer: fine)');
function arrange() {
  const players = document.getElementById('players');
  if (!players) return;
  if (WIDE.matches) document.querySelector('.g-main').append(players); else document.getElementById('tabs').after(players);
  document.getElementById('news').open = true;  // only a computer can fold it away
}
WIDE.addEventListener('change', arrange);

function renderGame(s) {
  if (S.mode !== 'game') {
    S.mode = 'game';
    $screen.innerHTML = `
      <div class="game">
        <div class="topbar" id="top"></div>
        <div class="g-main">
          <div class="status" id="status"></div>
          <div class="section action" id="action"></div>
          <div class="section panel" id="tracks"></div>
        </div>
        <div class="g-side">
          <div class="tabs" id="tabs" role="group" aria-label="Game details"></div>
          <div class="panel tabpane" id="players"></div>
          <div class="panel tabpane" id="locs"></div>
          <div class="panel tabpane" id="whispers"></div>
          <details class="panel tabpane" id="news"><summary class="wide-only">The Daily Prophet</summary><ul class="log" id="log"></ul></details>
        </div>
      </div>`;
    arrange();
  }
  const g = s.game, me = s.me;
  document.body.dataset.act = g.act;
  patch(document.getElementById('top'), `
    <div class="act-pill">Act ${ROMAN[g.act]}${g.round ? ` · Round ${g.round}` : ''}<small>${ACT_NAMES[g.act]}</small></div>
    <div class="spacer"></div>
    <span class="tag room-tag">Room ${esc(s.code)}</span>
    ${me.isHost && s.phase !== 'gameOver' ? '<button class="btn ghost role-btn restart-btn" data-do="restart" aria-label="Restart the game for everyone">↻<span class="wide-only"> Restart</span></button>' : ''}
    ${s.phase !== 'gameOver' ? '<button class="btn ghost role-btn quit-btn" data-do="quit" aria-label="Quit the game">⏻<span class="wide-only"> Quit</span></button>' : ''}
    ${s.phase !== 'reveal' && me.role ? `<button class="btn ghost role-btn" data-do="role" aria-label="My Role">👁<span class="role-word"> My Role</span></button>` : ''}`);
  patch(document.getElementById('status'), (S.offline ? '<span class="bad">Reconnecting…</span> ' : '') + statusText(s));
  patch(document.getElementById('action'), actionHTML(s));
  patch(document.getElementById('tracks'), s.phase === 'reveal' ? '' : tracksHTML(s));
  document.querySelector('.game').dataset.phase = s.phase;  // the role card and the ending have the screen to themselves

  patch(document.getElementById('locs'), `<h3 class="wide-only">Horcrux Locations</h3>${me.team === 'dark' ? '<p class="pane-tip">Only Death Eaters see where the Horcruxes hide.</p>' : ''}` +
    locationsHTML(s, { anchorLocs: me.anchorLocs, selectable: false }));

  const notes = (me.notes || []).slice().reverse();
  patch(document.getElementById('whispers'), '<h3 class="wide-only">Secret Whispers</h3>' + (notes.length
    ? `<ul class="notes">${notes.map(n => `<li class="${n.kind} ${S.seenNotes.has(n.id) ? '' : 'new'}">${esc(n.text)}</li>`).join('')}</ul>`
    : `<div class="hint" style="margin:0">Private information you learn will appear here.</div>`));

  patch(document.getElementById('players'), `<h3 class="wide-only">Wizards</h3><div class="roster">${s.players.map(p => playerCard(s, p)).join('')}</div>`);
  patch(document.getElementById('log'), logHTML(s));
  renderTabs(s);
}

const TABS = [['players', '🧙', 'Wizards'], ['locs', '🗺️', 'Horcruxes'], ['whispers', '🤫', 'Whispers'], ['news', '📰', 'News']];
function renderTabs(s) {
  const notes = s.me.notes || [];
  if (S.tab === 'whispers') notes.forEach(n => S.readNotes.add(n.id));
  const unread = notes.filter(n => !S.readNotes.has(n.id)).length;
  patch(document.getElementById('tabs'), TABS.map(([id, icon, name]) => `<button class="${S.tab === id ? 'on' : ''}" data-do="tab" data-tab="${id}" aria-pressed="${S.tab === id}"><i>${icon}</i>${name}${id === 'whispers' && unread ? `<b aria-label="${unread} new">${unread}</b>` : ''}</button>`).join(''));
  TABS.forEach(([id]) => document.getElementById(id).classList.toggle('hidden', S.tab !== id));
}

function playerCard(s, p, opts = {}) {
  const g = s.game, me = s.me;
  const tags = [];
  if (p.id === me.id) tags.push('<span class="tag you">You</span>');
  if (g.hm === p.id) tags.push('<span class="tag hm">Dumbledore</span>');
  if (g.dp === p.id) tags.push('<span class="tag dp">Harry</span>');
  else if (g.nominee === p.id && !g.dp) tags.push('<span class="tag dp">Harry?</span>');
  const over = s.phase === 'gameOver' && g.roles?.[p.id];  // then the real role replaces what this player knew
  if (over) tags.push(`<span class="tag ${over.team === 'dark' ? 'dark' : 'ok'}">${esc(s.roleInfo[over.role].name)}</span>`);
  else if (g.dlRevealed === p.id) tags.push('<span class="tag dl">Voldemort</span>');
  else if (me.known?.[p.id]) tags.push(`<span class="tag ${me.known[p.id] === 'darklord' ? 'dl' : 'dark'}">${KNOWN[me.known[p.id]]}</span>`);
  if (!p.alive) tags.push('<span class="tag">In Azkaban</span>');
  if (g.investigated.includes(p.id)) tags.push('<span class="tag">Questioned</span>');
  if (opts.reason) tags.push(`<span class="tag">${opts.reason}</span>`);
  const voted = s.phase === 'vote' && g.voted.includes(p.id);
  const cls = ['pcard', p.alive ? '' : 'dead', p.connected ? '' : 'offline', g.hm === p.id ? 'is-hm' : '', g.dp === p.id ? 'is-dp' : '',
    opts.pick && S.sel === p.id ? 'selected' : ''].join(' ');
  const inner = `${avatar(p)}<span class="pinfo"><span class="pname">${esc(p.name)}</span><span class="ptags">${tags.join('')}</span></span>${voted ? '<span class="voted-mark">✔</span>' : ''}`;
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

/* What this player must do now. Empty while waiting: the line above already says who everyone is waiting for. */
function actionHTML(s) {
  const g = s.game, me = s.me, ph = s.phase;
  const isHm = g.hm === me.id;
  if (ph === 'reveal') {
    const ready = g.ready.includes(me.id);
    return `${roleCardHTML(s, S.flipped)}${S.flipped ? missionHTML(s) : ''}
      ${!S.flipped ? '<p class="hint">Make sure no one can see your screen, then tap the card.</p>'
        : ready ? wait(`Waiting for the others (${g.ready.length}/${s.players.length})`)
        : `<button class="btn big block" data-do="ready">I understand my role</button>`}`;
  }
  if (ph === 'gameOver') return gameOverHTML(s);
  if (!me.alive) return `<div class="panel waiting">You are in Azkaban. Watch what happens to Hogwarts…</div>`;

  switch (ph) {
    case 'event': return '';
    case 'nominate':
      if (!isHm) return '';
      return `<div class="panel"><div class="prompt">You are Albus Dumbledore. Choose who will be Harry Potter.</div>
        ${picker(s, p => g.eligible.includes(p.id), () => 'Not allowed this round')}
        ${confirmBtn('Choose as Harry', 'nominate')}</div>`;
    case 'vote':
      if (me.voted) return wait(`Your vote is sealed. ${g.voted.length}/${s.players.filter(p => p.alive).length} have voted`);
      return `<div class="panel"><div class="prompt">Dumbledore (${esc(pname(s, g.hm))}) trusts ${esc(pname(s, g.nominee))} as Harry. Do you agree?</div>
        ${g.curses >= 3 ? `<div class="sub bad">If ${esc(pname(s, g.nominee))} is Voldemort, the Death Eaters win.</div>` : ''}
        ${me.silverActive ? '<div class="sub">🗣️ Sonorus active: your vote counts twice.</div>' : ''}
        ${me.spells.includes('silver') && !spellBlock(s, 'silver') ? '<div class="vote-tip"><span>🗣️ <b>You have Sonorus.</b> Cast it before you vote, and your vote counts twice.</span><button class="btn ghost" data-do="sonorus">✦ Cast</button></div>' : ''}
        <div class="vote-btns">
          <button class="btn lumos" data-do="vote" data-val="1"><b>☀</b>Lumos<small>Yes</small></button>
          <button class="btn nox" data-do="vote" data-val="0"><b>☾</b>Nox<small>No</small></button>
        </div></div>`;
    case 'voteResult': return '';
    case 'hmDiscard':
      if (!me.hand) return '';
      return `<div class="panel"><div class="prompt">Discard one decree. The other two go to ${esc(pname(s, g.dp))}.</div>
        ${handHTML(me.hand)}${confirmBtn('Discard selected', 'discard', 'danger')}</div>`;
    case 'dpEnact':
      if (!me.hand) return '';
      return `<div class="panel"><div class="prompt">Choose the decree to enact.</div>
        ${handHTML(me.hand)}${confirmBtn('Enact selected', 'enact')}</div>`;
    case 'enacted': return '';
    case 'search':
      if (!isHm) return '';
      return `<div class="panel"><div class="prompt">Search a location for a Horcrux.</div>
        ${me.team === 'dark' ? '<div class="sub">You know where the Horcruxes are hidden. Choose wisely.</div>' : ''}
        ${locationsHTML(s, { selectable: true, selected: S.sel, anchorLocs: me.anchorLocs })}
        ${confirmBtn('Search here', 'search')}</div>`;
    case 'searchResult': return '';
    case 'peek':
      if (!isHm) return '';
      return `<div class="panel"><div class="prompt">🔮 The next three decrees are:</div>
        <div class="cards">${me.peek.map(c => cardHTML(c, 'static')).join('')}</div>
        <p class="sub" style="margin-top:12px">Only you see this. Share it or lie, as you see fit.</p>
        <button class="btn block" data-do="peekDone">Close the orb</button></div>`;
    case 'truth': case 'appoint': case 'banish': {
      if (!isHm) return '';
      const label = { truth: 'Give Veritaserum', appoint: 'Choose', banish: 'Send to Azkaban' }[ph];
      const prompt = { truth: '🧪 Give someone Veritaserum to learn which team they are on.', appoint: '🎩 Choose who becomes the next Dumbledore.', banish: '⛓️ Choose a wizard to send to Azkaban.' }[ph];
      return `<div class="panel"><div class="prompt">${prompt}</div>
        ${picker(s, p => ph !== 'truth' || !g.investigated.includes(p.id), () => 'Questioned')}
        ${confirmBtn(label, 'target', ph === 'banish' ? 'danger' : '')}</div>`;
    }
    case 'reaction': {
      const opts = me.reactionOptions || [];
      if (!opts.length) return '';
      const what = g.reaction.kind === 'truth' ? 'gives you Veritaserum' : 'orders you to Azkaban';
      return `<div class="panel"><div class="prompt">${esc(pname(s, g.reaction.actor))} ${what}!</div>
        <div class="spells">
          ${opts.includes('shield') ? `<button class="spell castable" data-do="react" data-choice="shield"><span class="icon">🛡️</span><span><b>Cast Protego</b><small>Block it completely (uses your shield).</small></span></button>` : ''}
          ${opts.includes('duel') ? `<button class="spell castable" data-do="react" data-choice="duel"><span class="icon">⚡</span><span><b>Challenge to a Duel</b><small>Win and you stay safe. Once per game.</small></span></button>` : ''}
          <button class="spell" data-do="react" data-choice="accept"><span class="icon">🙇</span><span><b>Accept your fate</b><small>${g.reaction.kind === 'truth' ? 'Let Dumbledore see which team you are on.' : 'Go to Azkaban.'}</small></span></button>
        </div>${me.hasCast && me.spells.includes('shield') ? '<p class="spell-why">You have already cast a spell this round, so you cannot use Protego now.</p>' : ''}</div>`;
    }
    case 'truthResult': {
      if (!isHm || !me.truthResult) return '';
      const dark = me.truthResult.team === 'dark';
      return `<div class="panel" style="text-align:center"><div class="prompt">The Veritaserum reveals…</div>
        <div class="role-front ${dark ? 'dark' : 'light'}" style="position:relative;transform:none;border-radius:16px;padding:20px;animation:popin .7s both">
          <div class="r-sigil">${dark ? SIGIL.curse : SIGIL.phoenix}</div>
          <div class="r-name">${esc(pname(s, me.truthResult.target))}</div>
          <div class="r-team">serves the ${dark ? 'Death Eaters' : 'Order of the Phoenix'}</div></div>
        <p class="sub" style="margin-top:12px">Only you know this. Tell the truth… or don't.</p>
        <button class="btn block" data-do="truthDone">Done</button></div>`;
    }
    case 'duel': {
      const d = g.duel;
      if (![d.a, d.b].includes(me.id)) return '';
      if (me.duelPick) return wait(`You chose ${ELEMENT[me.duelPick].icon} ${ELEMENT[me.duelPick].name}. Waiting for your opponent`);
      const opp = d.a === me.id ? d.b : d.a;
      return `<div class="panel"><div class="prompt">⚡ Duel against ${esc(pname(s, opp))}! Choose your spell.</div>
        <div class="sub">Incendio burns Devil's Snare · Devil's Snare drinks Aguamenti · Aguamenti puts out Incendio</div>
        <div class="duel-picks">${Object.entries(ELEMENT).map(([k, e]) => `<button class="btn" data-do="duel" data-el="${k}"><b>${e.icon}</b>${e.name}</button>`).join('')}</div></div>`;
    }
    case 'duelResult': return '';
    case 'fate':
      if (me.canHeal) return `<div class="panel"><div class="prompt">✚ ${esc(pname(s, me.canHeal))} is about to be sent to Azkaban.</div>
        <div class="sub">As Remus Lupin, you may save them. You can do this only once per game, and no one will know it was you.</div>
        <div class="vote-btns"><button class="btn" data-do="heal" data-val="1">✚ Save them</button><button class="btn ghost" data-do="heal" data-val="0">Let fate decide</button></div></div>`;
      return '';
    case 'resolution': return '';
  }
  return '';
}

function handHTML(hand) {
  return `<div class="cards">${hand.map((c, i) => cardHTML(c, S.sel === i ? 'selected' : S.sel != null ? 'dim' : '').replace('class="decree', `data-do="select" data-val="${i}" class="decree`)).join('')}</div><p class="sub" style="margin-top:12px">Tap a card to select it.</p>`;
}

/** Why this spell can't be cast right now, or '' when it can. */
function spellBlock(s, sp) {
  const me = s.me, g = s.game, ph = s.phase;
  if (!me.alive) return "Wizards in Azkaban can't cast spells.";
  if (ph === 'gameOver') return 'The game is over.';
  if (g.silenced) return 'Silencio: no spells this round.';
  if (me.hasCast) return 'You have cast a spell this round. Wait for the next round.';
  if (sp === 'shield') return 'Protego waits for you. It is offered when you are targeted.';
  if (sp === 'silver') return ph !== 'vote' ? 'Wait for the next vote.' : me.voted ? 'You have already voted.' : me.silverActive ? 'Sonorus is already active.' : '';
  if (!['nominate', 'vote'].includes(ph)) return 'Wait until Harry is being chosen or voted on.';
  if (sp === 'echo' && !g.hasLastGov) return 'No government has passed a decree yet.';
  return '';
}

/* The Spellbook is one button that stays in the corner of the screen. */
function bookButton(s) {
  const b = document.getElementById('bookbtn'), me = s?.me, show = !!s?.game && !!me?.spells && me.alive && !['lobby', 'reveal', 'gameOver'].includes(s.phase);
  b.classList.toggle('hidden', !show);
  if (!show) { if (S.bookOpen) closeSpell(); return; }
  const ready = me.spells.some(sp => !spellBlock(s, sp));
  b.classList.toggle('castable', ready);
  patch(b, `<i>📖</i><span>${ready ? 'Cast a spell' : 'Spells'}</span><b>${me.spells.length}</b>`);
}

function openBook() {
  const root = document.getElementById('modal-root');
  S.bookOpen = true; S.spellOpen = null;
  root.innerHTML = '<div class="modal book-modal"><div class="book-sheet" role="dialog" aria-label="Spellbook" id="book"></div></div>';
  root.querySelector('.modal').onclick = e => {
    const t = e.target.closest('[data-book]'), sp = t?.dataset.spell;
    if (!t) { if (!e.target.closest('.book-sheet')) closeSpell(); return; }
    if (t.disabled) return;
    if (t.dataset.book === 'cast') {
      const [x, y] = FX.at(t);
      FX.burst(x, y, { count: 60, speed: 5, colors: ['#c9a8ff', '#ffe39a', '#fff'] });
      act({ type: 'spell', spell: sp }); closeSpell();
    } else if (t.dataset.book === 'read') openSpell(sp);
    else if (t.dataset.book === 'learn') { closeSpell(); learnSpells(S.state); }
    else closeSpell();
  };
  paintBook();
}
function paintBook() {
  const s = S.state, el = document.getElementById('book');
  if (!S.bookOpen || !el || !s?.me?.spells) return;
  const mine = s.me.spells;
  patch(el, `<div class="book-head"><h3>📖 Your Spellbook</h3><button class="btn ghost" data-book="close" aria-label="Close">✕</button></div>
    ${[...new Set(mine)].map(sp => {
      const info = s.spellInfo[sp], why = spellBlock(s, sp), k = mine.filter(x => x === sp).length;
      return `<div class="book-row ${why ? '' : 'castable'}"><button class="book-read" data-book="read" data-spell="${sp}"><span class="icon">${info.icon}</span><span><b>${esc(info.name)}${k > 1 ? ` ×${k}` : ''}</b><small>${esc(info.desc)}</small>${why ? `<em>${esc(why)}</em>` : ''}</span></button>
        ${sp === 'shield' ? '' : `<button class="btn" data-book="cast" data-spell="${sp}" ${why ? 'disabled' : ''}>Cast</button>`}</div>`;
    }).join('') || '<p class="hint">No spells left. The Room of Requirement event gives new ones.</p>'}
    <button class="btn ghost block" data-book="learn">What does each spell do?</button>`);
}

function learnSpells(s) {
  const all = [...Object.values(s.spellInfo), 'duel'];  // the duel comes last: a fight, not a spell card
  all.forEach((info, i) => sceneSpell(info, `${info === 'duel' ? 'In Act III' : 'Spell'} · ${i + 1} of ${all.length}`));
}

/* One spell, opened from the Spellbook. The button below the card follows the game while it is open. */
function openSpell(sp) {
  const root = document.getElementById('modal-root');
  S.spellOpen = sp; S.bookOpen = false;
  root.innerHTML = `<div class="modal"><div class="modal-inner"><div class="event-card spell-card">${spellFace(S.state.spellInfo[sp], 'Your spell')}</div><div id="spell-act"></div></div></div>`;
  root.querySelector('.modal').onclick = e => {
    const b = e.target.closest('button');
    if (b?.disabled || (!b && e.target.closest('.event-card'))) return;
    if (b?.id === 'castnow') {
      const [x, y] = FX.at(b);
      FX.burst(x, y, { count: 60, speed: 5, colors: ['#c9a8ff', '#ffe39a', '#fff'] });
      act({ type: 'spell', spell: sp });
    }
    closeSpell();
  };
  paintSpell();
}
function closeSpell() { S.spellOpen = null; S.bookOpen = false; document.getElementById('modal-root').innerHTML = ''; }
function paintSpell() {
  const s = S.state, sp = S.spellOpen;
  if (!sp) return;
  if (!s?.me?.spells?.includes(sp)) { closeSpell(); return; }  // lost it, for example to Fiendfyre
  const why = spellBlock(s, sp);
  patch(document.getElementById('spell-act'), `${why ? `<p class="spell-why">${esc(why)}</p>` : ''}
    <div class="spell-btns">${sp === 'shield' ? '' : `<button class="btn" id="castnow" ${why ? 'disabled' : ''}>✦ Cast now</button>`}<button class="btn ghost">Close</button></div>`);
}

/* Show new spells as cards: the first hand after the roles, and later gains. */
function announceSpells(prev, s) {
  const now = s.me?.spells;
  if (!now || !prev?.game || s.phase === 'reveal') return;
  let fresh = now.slice();
  if (prev.phase !== 'reveal') for (const sp of prev.me.spells) { const i = fresh.indexOf(sp); if (i >= 0) fresh.splice(i, 1); }
  for (const sp of new Set(fresh)) {
    const k = fresh.filter(x => x === sp).length;
    sceneSpell(s.spellInfo[sp], `You have a spell${k > 1 ? ` · ×${k}` : ''}`);
  }
}

function gameOverHTML(s) {
  const g = s.game, light = g.winner === 'light';
  const reasons = {
    wards: 'Five Patronuses now protect Hogwarts.',
    'darklord-banished': 'Voldemort was sent to Azkaban with no Horcruxes left.',
    curses: 'Six Dark Marks hang over Hogwarts.',
    'darklord-deputy': 'Voldemort was elected as Harry.',
  };
  const mine = s.me.team === g.winner, again = g.again || [], newcomer = !s.me.role, fresh = newWizards(s);
  return `<div class="panel">
    <div class="winner-banner ${light ? 'good' : 'bad'}">${light ? 'The Order of the Phoenix wins!' : 'The Death Eaters win!'}<div class="fallen">${fallen(g.winner)}</div><small>${reasons[g.winReason] || ''}</small></div>
    <p class="my-side">${newcomer ? '🪄 Welcome! You are in the next game.' : mine ? '🏆 Your side won!' : '💀 Your side lost.'}</p>
    ${fresh.length ? `<p class="joining">Joining the next game: <b>${fresh.map(p => esc(p.name)).join(', ')}</b></p>` : ''}
    ${again.includes(s.me.id)
      ? `<div class="waiting">${again.length} of ${s.players.length} want to play again<span class="dots"></span></div>
         ${s.me.isHost ? '<p><button class="btn big block" data-do="playNow">Start without waiting</button></p>' : ''}
         <p><button class="btn ghost block" data-do="leave">Quit</button></p>`
      : `<div class="vote-btns"><button class="btn" data-do="playAgain"><b>↻</b>Play Again</button><button class="btn ghost" data-do="leave"><b>⏻</b>Quit</button></div>
         ${again.length ? `<p class="hint">${again.length} of ${s.players.length} want to play again</p>` : ''}`}
    ${s.players.length < 10 || s.players.some(p => p.bot) ? `<p class="hint joining">New wizards can join now with the code <b>${esc(s.code)}</b></p>` : ''}
    <div class="final-roles detailed">${finalRoles(s).map((p, i) => `<div class="pcard ${p.team}" style="animation-delay:${i * .08}s">${avatar(p)}
      <span class="pinfo"><span class="pname">${esc(p.name)}${p.id === s.me.id ? ' <em>(you)</em>' : ''}</span><b class="final-role">${esc(s.roleInfo[p.role].name)}</b><small>${p.side}${p.jailed ? ' · sent to Azkaban' : ''}</small></span></div>`).join('')}</div>
  </div>`;
}

/* ------------------------------------------------------------ render */
function render() {
  const s = S.state;
  if (!s) return;
  if (s.phase === 'lobby') renderLobby(s);
  else renderGame(s);
  bookButton(s);
  if (s.phase === 'lobby' || (s.phase === 'gameOver' && !s.me.role)) Rules.welcome(() => !!S.state);
  paintSpell(); paintBook(); paintRestart(s); paintQuit(s);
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
          FX.burst(x, y, { count: 90, speed: 7, colors: dark ? GREEN : FIRE });
          FX.ring(x, y, dark ? '#63e08f' : '#ffd87a', 260, 6);
          navigator.vibrate?.(40);
        }, 450);
      }
      break;
    case 'ready': act({ type: 'ready' }); break;
    case 'role': openRole(); break;
    case 'restart': askRestart(); break;
    case 'quit': askQuit(); break;
    case 'start': act({ type: 'start' }); break;
    case 'playAgain': act({ type: 'playAgain' }); break;
    case 'playNow': act({ type: 'playAgain', now: true }); break;
    case 'kick': act({ type: 'kick', target: d.id }); break;
    case 'leave': quit(); break;
    case 'nominate': act({ type: 'nominate', target: S.sel }); break;
    case 'vote': {
      const [x, y] = FX.at(t);
      FX.burst(x, y, { count: 40, speed: 5, colors: d.val === '1' ? ['#ffe39a', '#fff'] : ['#a47aff', '#e3d5ff'] });
      act({ type: 'vote', vote: d.val === '1' });
      break;
    }
    case 'sonorus': act({ type: 'spell', spell: 'silver' }); break;
    case 'share': shareRoom(s); break;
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
    case 'learn': learnSpells(s); break;
    case 'tab': S.tab = d.tab; renderTabs(s); break;
    case 'icon': { const [x, y] = FX.at(t); FX.burst(x, y, { count: 30, speed: 4, colors: ['#ffe39a', '#fff', '#c9a8ff'] }); act({ type: 'icon' }); break; }
  }
});

document.getElementById('bookbtn').onclick = openBook;

/* -------------------------------------------------------------- boot */
const saved = store.get();
const urlParams = new URLSearchParams(location.search), urlRoom = urlParams.get('room');
// /?home is the link on the shared board: always the main page, never a player's own screen.
if (saved && !urlParams.has('home') && (!urlRoom || urlRoom.toUpperCase() === saved.code)) returnToRoom(saved);
else renderHome();
