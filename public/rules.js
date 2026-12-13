/* The rule book: one button on every screen, for phones and the board.
   It shows the same text to everyone, so opening it never gives away a role. README.md holds the same rules. */

const Rules = (() => {
  const table = (head, rows, mark) => `<table><thead><tr>${head.map((h, i) => `<th${mark?.col === i ? ' class="now"' : ''}>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr${mark?.row === r[0] ? ' class="now"' : ''}>${r.map((c, i) => `<td${mark?.col === i ? ' class="now"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const words = list => `<dl>${list.map(([w, m]) => `<div><dt>${w}</dt><dd>${m}</dd></div>`).join('')}</dl>`;
  const cards = list => `<div class="rule-cards">${list.map(([icon, name, text, side, cls]) => `<div class="rule-card ${cls || ''}"><i aria-hidden="true">${icon}</i><div><b>${name}</b>${side ? `<em>${side}</em>` : ''}<p>${text}</p></div></div>`).join('')}</div>`;

  /* n: players in the room, to mark the column that counts for this game (0 = not in a room) */
  const chapters = n => [
    ['goal', 'The game', `
      <p>Everyone is a wizard at Hogwarts, but some players secretly work for Voldemort. The good team must find out who they are. The bad team must lie and stay hidden.</p>
      <p class="rule-note">You may talk, accuse and lie, but <b>never show your phone</b>.</p>`],
    ['words', 'Words', words([
      ['Host', 'The player who made the room. They start the game, can add bots and can restart the game. Whoever is offline when they restart is removed.'],
      ['Bot', 'A player controlled by the computer. A bot also takes the place of someone who quits during a game.'],
      ['Role', 'Your secret character. It decides your team.'],
      ['Dumbledore', 'This round\'s leader. The job moves to the next player each round.'],
      ['Harry', 'Dumbledore\'s helper for the round. Also only a job.'],
      ['Government', 'Dumbledore and Harry together.'],
      ['Decree', 'A card that is a new law for Hogwarts. The deck always has more Dark Marks than Patronuses.'],
      ['Enact', 'To put a decree on the board.'],
      ['Discard', 'To throw a card away in secret.'],
      ['Patronus', 'A good card.'],
      ['Dark Mark', 'A bad card.'],
      ['Lumos / Nox', 'Vote yes / vote no.'],
      ['Unrest', 'Counts failed votes in a row.'],
      ['Chaos', 'After 3 failed votes in a row, the top card is enacted by itself.'],
      ['Horcrux', 'A hidden object that protects Voldemort. There are 3, hidden in 6 places.'],
      ['Azkaban', 'The wizard prison. If you go there, you are out of the game.'],
      ['Act', 'One of the 3 parts of the game. Each one is more dangerous.'],
      ['Event', 'A surprise card that changes the round.'],
      ['Whisper', 'A secret message that only you can see.'],
    ]) + '<p class="rule-note"><b>Dumbledore and Harry are jobs, not teams.</b> A Death Eater can be Dumbledore, and Voldemort can be chosen as Harry!</p>'],
    ['teams', 'Teams', `
      <div class="rule-teams"><div class="light"><h4>🔥 Order of the Phoenix</h4><em>The good team wins if</em><ul><li>5 Patronuses are enacted, <b>or</b></li><li>all 3 Horcruxes are destroyed and then Voldemort is sent to Azkaban.</li></ul></div>
      <div class="dark"><h4>💀 Death Eaters</h4><em>The bad team, with Voldemort, wins if</em><ul><li>6 Dark Marks are enacted, <b>or</b></li><li>Voldemort is elected as Harry when 3 or more Dark Marks are on the board.</li></ul></div></div>`],
    ['roles', 'Characters', cards([
      ['🔥', 'Order member', 'Has no secret information. Must watch, listen and think.', 'Good', 'light'],
      ['⚗️', 'Severus Snape', 'Knows one Death Eater from the start.', 'Good', 'light'],
      ['✚', 'Remus Lupin', 'Once per game, can secretly save another player from Azkaban.', 'Good', 'light'],
      ['🎭', 'Peter Pettigrew', 'Joins the Death Eaters when the 3rd Dark Mark is enacted. From then on, he wins with them.', 'Good, then bad', 'light'],
      ['💀', 'Death Eater', 'Knows the other Death Eaters, Voldemort and where the Horcruxes are.', 'Bad', 'dark'],
      ['♛', 'Lord Voldemort', 'Knows where the Horcruxes are. Knows his Death Eaters only in games with 5–6 players.', 'Bad', 'dark'],
    ]) + '<h4>How many of each</h4>' + table(['Players', 'Voldemort', 'Death Eaters', 'Snape, Lupin, Pettigrew', 'Order'],
      [[5, 1, 1, 'none', 3], [6, 1, 1, '1 of each', 1], [7, 1, 1, '1 of each', 2], [8, 1, 2, '1 of each', 2], [9, 1, 2, '1 of each', 3], [10, 1, 3, '1 of each', 3]], { row: n })],
    ['round', 'A round', `<ol>
      <li><b>Choose.</b> Dumbledore picks a player to be Harry. The last elected Harry can't be picked. The last elected Dumbledore can't be picked either, unless only 5 or fewer players are left.</li>
      <li><b>Vote.</b> Everyone votes Lumos or Nox. A tie means no. If the vote fails, Unrest goes up by 1 and the next player becomes Dumbledore.</li>
      <li><b>Pick a decree.</b> Dumbledore draws 3 cards, secretly discards 1 and gives 2 to Harry. Harry enacts 1 of them.</li>
      <li><b>See what happens.</b> After a <b>Patronus</b>, Dumbledore searches one place for a Horcrux. If one is there, it is destroyed. After a <b>Dark Mark</b>, Dumbledore may get a power.</li>
      <li><b>Next round.</b> The next player becomes Dumbledore.</li></ol>
      <p>A card enacted by chaos gives no search and no power.</p>
      <h4>Cards in the deck</h4>` + table(['Players', 'Patronuses', 'Dark Marks'], [[5, 6, 11], [6, 7, 10], [7, 6, 10], [8, 9, 12], [9, 8, 12], [10, 8, 9]], { row: n })
      + '<p>The deck is different for each group size, so both teams have about the same chance to win. After that, only your playing decides.</p>'],
    ['powers', 'Powers', '<p>Some Dark Marks give Dumbledore a power, which must be used right away.</p>' + cards([
      ['🔮', 'Prophecy Orb', 'Secretly see the next 3 cards.'],
      ['🧪', 'Veritaserum', 'Secretly learn one player\'s team.'],
      ['🎩', 'Sorting Hat', 'Choose the next Dumbledore.'],
      ['⛓️', 'Azkaban', 'Send one player to prison.'],
    ]) + '<h4>Which Dark Mark gives which power</h4>' + table(['Dark Mark', '5–6 players', '7–8 players', '9–10 players'],
      [['1st', '–', '–', 'Veritaserum'], ['2nd', '–', 'Veritaserum', 'Veritaserum'], ['3rd', 'Prophecy Orb', 'Sorting Hat', 'Sorting Hat'], ['4th, 5th', 'Azkaban', 'Azkaban', 'Azkaban'], ['6th', 'Death Eaters win', 'Death Eaters win', 'Death Eaters win']],
      { col: n >= 5 ? (n <= 6 ? 1 : n <= 8 ? 2 : 3) : -1 })
      + '<p class="rule-note"><b>Sending Voldemort to Azkaban:</b> if any Horcrux is left, the spell bounces back. Voldemort stays in the game, but everyone now knows who they are.</p>'],
    ['spells', 'Spells', '<p>Everyone starts with 2 random spells and can hold up to 3. Each spell card works once, and you can cast only <b>one spell per round</b>. Protego counts too. Open your <b>Spellbook</b> to cast one.</p>' + cards([
      ['🛡️', 'Protego', 'Blocks Veritaserum or Azkaban.', 'The button appears when someone targets you'],
      ['🧠', 'Legilimens', 'Shows which card the last Dumbledore discarded.', 'While Harry is being chosen or voted on'],
      ['👁️', 'Revelio', 'Shows the top card of the deck.', 'While Harry is being chosen or voted on'],
      ['🗣️', 'Sonorus', 'Your vote counts twice.', 'During a vote, before you vote'],
    ]) + '<p class="rule-note"><b>Everyone sees</b> which spell is cast and what it does, but no names. Only the caster sees the names and the secret answer. Protego is different: the table already knows who was targeted, so you can guess who cast it.</p>'],
    ['acts', 'Acts', table(['Act', 'Starts', 'What is new'], [
      ['<b>I.</b> Welcome to Hogwarts', 'At the beginning', 'Normal rounds'],
      ['<b>II.</b> Dark Times', 'After 3 decrees', 'An event every round'],
      ['<b>III.</b> The Battle of Hogwarts', 'After 6 decrees', 'Wizard Duels, and events continue'],
    ]) + '<h4>Events</h4>' + words([
      ['A Quiet Night at Hogwarts', 'Nothing happens.'],
      ['Room of Requirement', 'Everyone gets a spell.'],
      ['Fiendfyre', 'Everyone loses a random spell.'],
      ['Dementors Arrive', 'Unrest goes up by 1, but never above 2.'],
      ['The Marauder\'s Map', 'Dumbledore searches one place for a Horcrux.'],
      ['Silencio', 'No spells this round.'],
    ]) + `<h4>Wizard Duel</h4><p>In Act III, a player being sent to Azkaban can challenge Dumbledore to a duel, once per game. Both secretly pick a spell, and the loser faces Azkaban. If both pick the same spell, they go again.</p>
      <ul><li>🔥 <b>Incendio</b> (fire) beats Devil's Snare.</li><li>🌿 <b>Devil's Snare</b> (plant) beats Aguamenti.</li><li>💧 <b>Aguamenti</b> (water) beats Incendio.</li></ul>`],
    ['tips', 'Tips', `<h4>Good team</h4><ul><li>Ask Dumbledore and Harry which cards they had. If their stories don't match, one of them may be lying.</li><li>After 3 Dark Marks, be very careful who you elect as Harry.</li><li>Snape: give hints, but don't make it obvious that you know something.</li></ul>
      <h4>Bad team</h4><ul><li>Enact a Patronus sometimes, so people trust you.</li><li>Blame the cards: "I only got Dark Marks!"</li><li>Voldemort: act helpful and friendly, so people want you as Harry.</li></ul>`],
  ];

  let box, asked = false;
  /* first: opened by itself for a new player, who closes it with "I understood" instead of the cross */
  function open(first = false) {
    if (box?.open) return;
    const s = typeof S !== 'undefined' ? S.state : typeof B !== 'undefined' ? B.state : null;
    const all = chapters(s ? s.game?.n || s.players.length : 0);
    box?.remove();
    box = document.createElement('dialog');
    box.id = 'rules'; box.setAttribute('aria-label', 'Rules of the game');
    box.innerHTML = `<div class="rules-head"><div class="rules-title"><h2>📜 Rules of the Game</h2>${first ? '' : '<button type="button" class="rules-close" aria-label="Close the rules">✕</button>'}</div>
        <nav aria-label="Chapters">${all.map(([id, name]) => `<button type="button" data-go="${id}">${name}</button>`).join('')}</nav></div>
      <div class="rules-page" tabindex="0">${all.map(([id, name, html]) => `<section data-ch="${id}"><h3>${name}</h3>${html}</section>`).join('')}
        <footer>© 2026 Taneem Ahmed. All rights reserved.<br>Unofficial fan project. Not affiliated with or endorsed by J.K. Rowling or Warner Bros.</footer></div>
      ${first ? '<div class="rules-ok"><p>New here? Read how the game works. You can open the rules again at any time with 📜.</p><button type="button" class="btn">✓ I understood</button></div>' : ''}`;
    document.body.append(box);
    const page = box.querySelector('.rules-page'), tabs = [...box.querySelectorAll('[data-go]')], parts = [...box.querySelectorAll('section')];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let now;
    const mark = () => {
      const end = page.scrollTop + page.clientHeight >= page.scrollHeight - 4;
      const at = end ? parts.at(-1) : parts.filter(p => p.offsetTop - page.offsetTop <= page.scrollTop + 60).at(-1) || parts[0];
      if (at === now) return;
      now = at;
      tabs.forEach(t => { const on = t.dataset.go === at.dataset.ch; t.classList.toggle('on', on); if (on) { t.setAttribute('aria-current', 'true'); t.parentNode.scrollTo({ left: t.offsetLeft - t.parentNode.offsetLeft - 60 }); } else t.removeAttribute('aria-current'); });
    };
    page.onscroll = mark;
    box.onclick = e => {
      const go = e.target.closest('[data-go]');
      if (go) { const p = parts.find(x => x.dataset.ch === go.dataset.go); page.scrollTo({ top: p.offsetTop - page.offsetTop - 6, behavior: calm ? 'auto' : 'smooth' }); }
      else if (first ? e.target.closest('.rules-ok .btn') : e.target === box || e.target.closest('.rules-close')) box.close();
    };
    if (first) {
      box.oncancel = e => e.preventDefault();
      box.onclose = () => { try { localStorage.setItem('hdl-rules', '1'); } catch { /* private window: asked again next time */ } };
    }
    box.showModal(); mark();
  }

  /* A player's first lobby on this phone: show the rules once. `still` tells whether they are in the room when the time comes. */
  function welcome(still) {
    let seen = asked;
    try { seen = seen || localStorage.getItem('hdl-rules') === '1'; } catch { /* not available */ }
    if (seen) return;
    asked = true;
    setTimeout(() => {
      if (!still()) { asked = false; return; }
      box?.close(); open(true);
    }, 1200);  // after the green flames of the Floo
  }

  const btn = document.createElement('button');
  btn.id = 'rulesbtn'; btn.type = 'button'; btn.setAttribute('aria-label', 'Rules of the game');
  btn.innerHTML = '<i aria-hidden="true">📜</i><span>Rules</span>';
  btn.onclick = () => open();
  document.body.append(btn);
  return { open, welcome };
})();
