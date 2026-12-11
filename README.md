# The Hidden Dark Lord

An original hidden-role game for **5–10 players**, about 1–2 hours. Everyone plays on their own phone, with an optional shared board on a laptop or TV.

## Starting a game

1. On the computer, in this folder, run:
   ```
   python3 server.py
   ```
   No installs are needed; it uses only Python's standard library.
2. The terminal prints an address such as `http://192.168.x.x:8000`. Everyone on the **same Wi-Fi** opens it on their phone.
3. One player taps **Create a New Room** and the others join with the 4-letter code.
4. Optional: open `http://192.168.x.x:8000/board` on a laptop or TV, enter the code, and put it where everyone can see it.
5. The host taps **Begin the Term**.

If a phone locks or reloads, it rejoins automatically. Press `Ctrl+C` in the terminal to stop the server.

Settings (environment variables): `PORT=9000`, `MIN_PLAYERS=3` (for testing with fewer people), and `SPEED=0.5` (shortens the pauses between phases).

## Teams

| Team | Who | Knows |
|---|---|---|
| **Order of the Lantern** | the majority | nothing at the start |
| **Hollow Circle** | the followers | each other and the Dark Lord |
| **The Dark Lord** | the Hollow Circle's hidden leader | their followers, but only in 5–6 player games |

Special roles (all on the Order's side):
- **Healer** (6+ players): once per game, can secretly save someone from banishment.
- **Seer** (7+ players): starts the game knowing one Hollow Circle follower.
- **Turncoat** (8+ players): switches to the Hollow Circle when the 3rd Curse is enacted.

## How to win

- **The Order wins** by enacting 5 Ward decrees, or by banishing the Dark Lord after every Soul Anchor is destroyed.
- **The Hollow Circle wins** by enacting 6 Curse decrees, or by getting the Dark Lord elected Deputy once 3 or more Curses are in play.

## A round

1. **Headmaster.** This role rotates around the table. The Headmaster nominates a **Deputy**. The previous government is term-limited.
2. **Vote.** Everyone votes ☀ **Lumos** (yes) or ☾ **Nox** (no). After 3 failed votes in a row, chaos enacts the top decree.
3. **Decrees.** The Headmaster draws 3, secretly discards 1 and passes 2 to the Deputy, who enacts 1. The deck holds 6 Wards and 11 Curses.
4. **Ward enacted:** the Headmaster searches one of 6 locations for a **Soul Anchor**. There are 3 anchors, and the Hollow Circle knows where they are.
5. **Curse enacted:** this may unlock a power for the Headmaster, depending on player count:
   - 🔮 Scrying Orb: peek at the next 3 decrees
   - 👁️ Truth Charm: learn one player's team
   - 🎓 Appoint: choose the next Headmaster
   - 🌀 Banishment: remove a player from the game

**Soul Anchors:** If the Dark Lord is targeted for banishment while any anchor survives, the curse rebounds. The Dark Lord survives, but their identity is revealed to everyone.

## Acts

| Act | Starts | What changes |
|---|---|---|
| I · The Term Begins | game start | Elections and decrees only |
| II · The Darkening | 3 decrees enacted | An **event** is drawn every round: Arcane Surge, The Library Burns, Restless Spirits, Moonlit Search, Silence Charm, or A Calm Night |
| III · The Final Duel | 6 decrees enacted | A player targeted for banishment may challenge the Headmaster to a **Wizard Duel**, once per game. Flame burns Vine, Vine drinks Tide, Tide quenches Flame. The loser is banished. |

## Spells

Every player starts with 2 spells.
- 🛡️ **Aegis Shield:** blocks a Truth Charm or Banishment aimed at you.
- 🔔 **Echo Charm:** secretly learn what the last Headmaster discarded.
- 👁️ **Second Sight:** secretly see the top decree of the deck.
- 🗣️ **Silver Tongue:** your vote counts twice.

## Project layout

- `server.py`: web server. It serves the pages, streams live updates to phones, and accepts actions.
- `game.py`: the rules engine. All game logic and hidden information live on the server.
- `public/`: phone app (`index.html`, `app.js`), shared board (`board.html`, `board.js`), animations (`fx.js`, `common.js`) and styles.
- `tests/simulate.py`: plays 2,400 random games to check the rules (`python3 tests/simulate.py`).
