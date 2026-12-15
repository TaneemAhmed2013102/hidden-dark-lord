# The Hidden Dark Lord

A fan-made, Harry Potter themed hidden-role game for **5–10 players**, about 1–2 hours. Everyone plays on their own phone or computer, with an optional shared board on a laptop or TV.

## See it in action

**The shared board** on a laptop or TV: a spell, a vote, the decrees, a Horcrux, growing chaos, a Wizard Duel and the ending.

<img src="docs/demo-board.gif" width="700" alt="Animated demo of the shared board: Sonorus is cast, the votes turn over, a Patronus appears, Hufflepuff's Cup melts, a Dark Mark appears, the school crest cracks, a duel ends in flames, and the Order of the Phoenix wins">

**Your own phone:** join, fill places with bots, see your secret role, vote, cast a spell and read the rules.

<img src="docs/demo-phone.gif" width="300" alt="Animated demo of the phone screens, from the home page to the rule book">

<details>
<summary><b>More pictures</b></summary>

**The waiting room.** Scan the enchanted map to join.

<img src="docs/waiting-room.jpg" width="700" alt="Waiting room with a QR code drawn on a magic map, the room code and the players who have joined">

**The game table.** Everyone sits around it, and footprints wander over the map.

<img src="docs/game-board.jpg" width="700" alt="The shared game board with players around a wooden table, the decree tracks and the Horcrux locations">

**The six Horcruxes.** Each place hides its own object, with its own map and its own ending.

<img src="docs/horcruxes.jpg" width="700" alt="Six scenes: the diadem burns, the diary bleeds ink, the ring cracks in lightning, the cup melts, the locket is split and Nagini falls to the sword">

**On a computer.** Voting, tracks and players on the left; Horcruxes, whispers and news on the right.

<img src="docs/computer.jpg" width="700" alt="The player's page on a computer, in two columns, during a vote">

**The ending.** All secret roles are revealed.

<img src="docs/finale.jpg" width="700" alt="The Order of the Phoenix wins, with every player's secret role shown">

**On the phone.** Home, lobby with the bot dial, secret role and voting.

<img src="docs/phones-1.jpg" width="800" alt="Four phone screens: home, lobby with the bot dial, a secret role card and a vote">

The Spellbook, a spell that everyone sees, and the rule book.

<img src="docs/phones-2.jpg" width="600" alt="Three phone screens: the Spellbook, the Sonorus spell and the rule book">

</details>

## Starting a game

1. On the computer, in this folder, run:
   ```
   python3 server.py
   ```
   No installs are needed; it uses only Python's standard library.
2. The terminal prints an address such as `http://192.168.x.x:8000`. Everyone on the **same Wi-Fi** opens it on their phone.
3. One player taps **Create a New Room** and the others join with the 4-letter code. In the waiting room, **📤 Share room** sends a link with the code to friends, for example by chat. On a phone it opens the share menu; elsewhere it copies the link.
4. Optional: open `http://192.168.x.x:8000/board` on a laptop or TV, enter the code, and put it where everyone can see it.
5. Not enough people? The host turns the **bot dial** in the lobby to fill empty places with computer players. A friend who joins a full room takes a bot's place.
6. The host taps **Begin the Term**.

If a phone locks or reloads, it rejoins automatically. When a game has ended, new players can join with the same code and play in the next game. The host can restart a running game for everyone with the **↻** button at the top: everyone who is online gets a new secret role and new spells. Players who are offline at that moment are removed and can join again when that game ends. If fewer than 5 are left, the room goes back to the lobby.

Anyone can quit a running game with the **⏻** button at the top. A bot takes their place with the same role, so the others can play on. If the host quits, another player becomes the host. If no other people are left, the game ends. **Home** on the shared board always opens the main page; a button there leads back to the same board.

Press `Ctrl+C` in the terminal to stop the server.

Settings (environment variables): `PORT=9000`, `MIN_PLAYERS=3` (for testing with fewer people), and `SPEED=0.5` (shortens the pauses between phases).

## Playing online, from different places

Put the game on [Render](https://render.com) as a website. Then everyone plays from anywhere, with no shared Wi-Fi, and your computer can stay off.

1. Sign in to Render with your GitHub account.
2. Choose **New → Blueprint** and pick this repository. Render reads `render.yaml` and sets everything up.
3. Click **Apply**. After a few minutes the game is at an address like `https://hidden-dark-lord.onrender.com`.
4. Share that address. The QR code and room links in the game use it by themselves.

Good to know:
- On the free plan the site sleeps when nobody uses it. The first visit after that takes about a minute.
- Rooms are kept only in the server's memory. Restarting the site, or a new version going live, ends the games being played.
- Every push to GitHub puts a new version online. Push when nobody is playing.

# Rules

The same rules are in the game: tap **📜 Rules** on any screen, or on the shared board. They open by themselves the first time a player enters a lobby on their phone, and close with **I understood**. When the game begins, a short page also explains what Dumbledore and Harry do and how these jobs move from player to player.

Everyone is a wizard at Hogwarts, but some players secretly work for Voldemort. The good team must find out who they are. The bad team must lie and stay hidden. You may talk, accuse and lie, but **never show your phone**.

## Words to know

| Word | Meaning |
|---|---|
| **Host** | The player who made the room. They start the game, can add bots and can restart the game. |
| **Bot** | A player controlled by the computer. A bot also takes the place of someone who quits during a game. |
| **Role** | Your secret character. It decides your team. |
| **Dumbledore** | This round's leader. The job moves to the next player each round. |
| **Harry** | Dumbledore's helper for the round. Also only a job. |
| **Government** | Dumbledore and Harry together. |
| **Decree** | A card that is a new law for Hogwarts. The deck always has more Dark Marks than Patronuses. |
| **Enact** | To put a decree on the board. |
| **Discard** | To throw a card away in secret. |
| **Patronus** | A good card. |
| **Dark Mark** | A bad card. |
| **Lumos ☀ / Nox ☾** | Vote yes / vote no. |
| **Chaos** | Counts failed votes in a row: Chaos → Chaos → Chaos → reveal and pass the top card. A successful vote sets it back to 0. |
| **Horcrux** | A hidden object that protects Voldemort. There are 3, hidden in 6 places. See the table below. |
| **Azkaban** | The wizard prison. If you go there, you are out of the game. |
| **Act** | One of the 3 parts of the game. Each one is more dangerous. |
| **Event** | A surprise card that changes the round. |
| **Whisper** | A secret message that only you can see. |

**Dumbledore and Harry are jobs, not teams.** A Death Eater can be Dumbledore, and Voldemort can be chosen as Harry.

## Teams and how to win

**🔥 Order of the Phoenix (good team)** wins if:
- 5 Patronuses are enacted, or
- all 3 Horcruxes are destroyed and then Voldemort is sent to Azkaban.

**💀 Death Eaters (bad team, with Voldemort)** win if:
- 6 Dark Marks are enacted, or
- Voldemort is elected as Harry when 3 or more Dark Marks are on the board.

## Characters

| Character | Team | What they know or can do |
|---|---|---|
| **Order member** | Good | Has no secret information. Must watch, listen and think. |
| **Severus Snape** | Good | Sees two names from the start, both marked "maybe a Death Eater". One really is, the other is from the good team. Neither is Voldemort or Pettigrew. |
| **Remus Lupin** | Good | Once per game, can secretly save another player from Azkaban. |
| **Peter Pettigrew** | Good, then bad | Joins the Death Eaters when the 3rd Dark Mark is enacted. From then on, he wins with them. |
| **Death Eater** | Bad | Knows the other Death Eaters, Voldemort and where the Horcruxes are. |
| **Lord Voldemort** | Bad | Knows where the Horcruxes are. Knows his Death Eaters only in games with 5–6 players. |

| Players | Voldemort | Death Eaters | Snape, Lupin, Pettigrew | Order members |
|---|---|---|---|---|
| 5 | 1 | 1 | none | 3 |
| 6 | 1 | 1 | 1 of each | 1 |
| 7 | 1 | 1 | 1 of each | 2 |
| 8 | 1 | 2 | 1 of each | 2 |
| 9 | 1 | 2 | 1 of each | 3 |
| 10 | 1 | 3 | 1 of each | 3 |

## A round

1. **Choose.** Dumbledore picks a player to be Harry. The last elected Harry can't be picked. The last elected Dumbledore can't be picked either, unless only 5 or fewer players are left.
2. **Vote.** Everyone votes Lumos or Nox. A tie means no. If the vote fails, Chaos goes up by 1 and the next player becomes Dumbledore.
3. **Pick a decree.** Dumbledore draws 3 cards, secretly discards 1 and gives 2 to Harry. Harry enacts 1 of them.
4. **See what happens.** After a **Patronus**, Dumbledore searches one place for a Horcrux. If one is there, it is destroyed. After a **Dark Mark**, Dumbledore may get a power.
5. **Next round.** The next player becomes Dumbledore.

**Chaos → Chaos → Chaos → reveal and pass the top card.** Each failed vote is one step, and a successful vote starts again at 0. After the 3rd failed vote, the top card of the deck is put on the board without a vote. A card passed this way gives no search and no power.

The Hogwarts crest shows it too: it cracks a little more at each step and breaks apart at the 3rd.

**What is hidden where.** Only 3 of the 6 places have a Horcrux in each game.

| Place | Horcrux | How it is destroyed |
|---|---|---|
| Great Hall | Ravenclaw's Diadem | Burns in Fiendfyre |
| Restricted Section | Tom Riddle's Diary | Stabbed with a basilisk fang, the ink runs out |
| Astronomy Tower | Marvolo Gaunt's Ring | Cracked by lightning |
| Gringotts Vault | Hufflepuff's Cup | Melts among the cursed gold |
| Forbidden Forest | Slytherin's Locket | Split by the sword of Gryffindor |
| Chamber of Secrets | Nagini | Falls to the sword and turns to dust |

**Cards in the deck**

| Players | Patronuses | Dark Marks |
|---|---|---|
| 5 | 6 | 11 |
| 6 | 7 | 10 |
| 7 | 6 | 10 |
| 8 | 9 | 12 |
| 9 | 8 | 12 |
| 10 | 8 | 9 |

The deck is different for each group size, so both teams have about the same chance to win. After that, only your playing decides.

## Dumbledore's powers

Some Dark Marks give Dumbledore a power, which must be used right away.

| Power | What it does |
|---|---|
| 🔮 **Prophecy Orb** | Secretly see the next 3 cards. |
| 🧪 **Veritaserum** | Secretly learn one player's team. |
| 🎩 **Sorting Hat** | Choose the next Dumbledore. |
| ⛓️ **Azkaban** | Send one player to prison. |

| Dark Mark | 5–6 players | 7–8 players | 9–10 players |
|---|---|---|---|
| 1st | – | – | Veritaserum |
| 2nd | – | Veritaserum | Veritaserum |
| 3rd | Prophecy Orb | Sorting Hat | Sorting Hat |
| 4th and 5th | Azkaban | Azkaban | Azkaban |
| 6th | Death Eaters win | Death Eaters win | Death Eaters win |

**Sending Voldemort to Azkaban:** if any Horcrux is left, the spell bounces back. Voldemort stays in the game, but everyone now knows who they are.

## Spells

Everyone starts with 2 random spells and can hold up to 3. Each spell card works once, and you can cast only **one spell per round**. Protego counts too. Open your **Spellbook** to cast one.

| Spell | What it does | When |
|---|---|---|
| 🛡️ **Protego** | Blocks Veritaserum or Azkaban. | The button appears when someone targets you. |
| 🧠 **Legilimens** | Shows which card the last Dumbledore discarded. | While Harry is being chosen or voted on. |
| 👁️ **Revelio** | Shows the top card of the deck. | While Harry is being chosen or voted on. |
| 🗣️ **Sonorus** | Your vote counts twice. | During a vote, before you vote. |

Everyone sees which spell is cast and what it does, but no names. Only the caster sees the names and the secret answer. Protego is different: the table already knows who was targeted, so you can guess who cast it.

## Acts, events and duels

| Act | Starts | What is new |
|---|---|---|
| **I. Welcome to Hogwarts** | At the beginning | Normal rounds |
| **II. Dark Times** | After 3 decrees | An event every round |
| **III. The Battle of Hogwarts** | After 6 decrees | Wizard Duels, and events continue |

**Events:**
- **A Quiet Night at Hogwarts:** nothing happens.
- **Room of Requirement:** everyone gets a spell.
- **Fiendfyre:** everyone loses a random spell.
- **Dementors Arrive:** Chaos goes up by 1, but never above 2.
- **The Marauder's Map:** Dumbledore searches one place for a Horcrux.
- **Silencio:** no spells this round.

**Wizard Duel:** in Act III, a player being sent to Azkaban can challenge Dumbledore to a duel, once per game. Both secretly pick a spell. If both pick the same spell, they go again.
- **Dumbledore wins:** the player goes to Azkaban.
- **The player wins:** the player is safe. Dumbledore stays in the game too, so nobody goes to Azkaban.

Who beats whom:
- 🔥 **Incendio** (fire) beats Devil's Snare.
- 🌿 **Devil's Snare** (plant) beats Aguamenti.
- 💧 **Aguamenti** (water) beats Incendio.

## Questions

**Is Dumbledore always good? Is Harry?**  
No. They are only jobs for one round, and anybody can get them. A Death Eater can be Dumbledore, and Voldemort can be Harry.

**What if Voldemort becomes Harry early?**  
With fewer than 3 Dark Marks on the board, nothing special happens. With 3 or more, the Death Eaters win at once.

**Does Dumbledore have to destroy a Horcrux after a Patronus?**  
No. Dumbledore has to **search** one place, and only 3 of the 6 places hide a Horcrux. If the place is empty, nothing is destroyed.

**Isn't that search unfair to the Death Eaters?**  
No. They and Voldemort know where the Horcruxes are, so as Dumbledore they can search an empty place. But finding nothing every time looks suspicious, and when all 3 empty places are used up, the next search destroys a Horcrux.

**Who can send a player to Azkaban?**  
The Dumbledore of the round in which the **4th** or **5th Dark Mark** is enacted, good or bad. It is not a Death Eater power. If the card is passed by Chaos, nobody is sent.

**How does the Order send Voldemort to Azkaban?**  
A good Dumbledore with that power picks the player they think is Voldemort. If all 3 Horcruxes are destroyed, the Order wins. If not, the spell bounces back, but everyone learns who Voldemort is.

**Can a player escape Azkaban?**  
Yes: with Protego, by winning a Wizard Duel in Act III, or if Lupin saves them. Lupin can do this once per game, but not for themselves.

**If Dumbledore loses a Wizard Duel, does Dumbledore go to Azkaban?**  
No. The order just fails: the challenged player is safe, and Dumbledore stays in the game.

**Snape is a double agent. When does Snape win?**  
Only with the Order. Snape is always on the good team.

**Does Snape know who is a Death Eater?**  
Not for sure. Snape sees two names marked "maybe a Death Eater". One really is. The other is a good player, never Voldemort or Pettigrew. Snape has to find out which is which.

**Do the Death Eaters and Voldemort know each other?**  
Death Eaters always know Voldemort and each other, so they can help and protect Voldemort. Voldemort knows the Death Eater only with 5–6 players. In bigger games Voldemort has to guess who is helping.

**When does Pettigrew win?**  
With the Order if it wins before the 3rd Dark Mark. After the 3rd Dark Mark Pettigrew is a Death Eater, learns who Voldemort is, and wins only with them.

## Tips

When you turn over your role card, the game also tells you how your team wins, your own duty, what to do as Dumbledore, as Harry and when you vote, and how to act: when to bluff and when to stay calm. You can read it again with **👁 My Role**.

**Good team**
- Ask Dumbledore and Harry which cards they had. If their stories don't match, one of them may be lying.
- After 3 Dark Marks, be very careful who you elect as Harry.
- Snape: give hints, but don't make it obvious that you know something.

**Bad team**
- Enact a Patronus sometimes, so people trust you.
- Blame the cards: "I only got Dark Marks!"
- Voldemort: act helpful and friendly, so people want you as Harry.

# Project layout

- `server.py`: web server. It serves the pages, streams live updates to phones, and accepts actions.
- `game.py`: the rules engine. All game logic and hidden information live on the server.
- `public/`: phone app (`index.html`, `app.js`), shared board (`board.html`, `board.js`), animations (`fx.js`, `common.js`), the Horcrux and chaos scenes (`scenes.js`, `scenes.css`), the moving Hogwarts backdrop (`world.js`), the home screen magic (`home.js`, `home.css`), the room's QR code map (`invite.js`, `invite.css`), sounds made in code (`sound.js`), the magical game table (`table.js`, `board.css`) and styles (`style.css`, `hogwarts.css`, `mobile.css` for phones and tablets, `wide.css` for computers). Devices set to reduce motion get a calmer version.
- `public/rules.js`, `rules.css`: the rule book in the game. If you change a rule, change it there and in this file.
- `bot_players.py`: the computer players. The host adds them with the dial in the lobby (`dial.js`, `dial.css`). A bot only sees what a person in its place would see.
- `docs/`: the pictures and animations in this file. The game doesn't need them.
- `tests/simulate.py`: plays 2,400 random games to check the rules, and 3,000 bot games to check that both teams win about half of the time (`python3 tests/simulate.py`).
- `tests/bots.py`: joins a room with computer players over the web, to test the real connection (`python3 tests/bots.py ROOMCODE`).

# Copyright

© 2026 Taneem Ahmed. All rights reserved.

This covers the original code, artwork, sounds and texts of this project. Please ask before copying, changing or publishing them.

The core idea of this game is based on the board game [Secret Hitler](https://www.secrethitler.com) by Mike Boxleiter, Tommy Maranges and Max Temkin.

Harry Potter names and characters belong to their owners. Unofficial fan project. Not affiliated with or endorsed by J.K. Rowling, Warner Bros. or the makers of Secret Hitler.
