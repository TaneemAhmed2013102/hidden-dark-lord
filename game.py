"""
The Hidden Dark Lord - game engine.

A fan-made, Harry Potter themed hidden-role game for 5-10 players. The Order of
the Phoenix must protect Hogwarts; the Death Eaters secretly serve Voldemort.

The code keeps short neutral ids; players see the themed names:
  hm = Albus Dumbledore, dp = Harry Potter (jobs that change every round)
  ward = Patronus, curse = Dark Mark, anchor = Horcrux
  banish = sent to Azkaban, truth = Veritaserum, peek = Prophecy Orb

The engine is pure Python with no I/O. Timed transitions go through an
injectable `schedule(fn, seconds)` so the server can use real timers and the
tests can run them instantly.
"""

import random
import secrets
import time

from bot_players import NAMES as BOT_NAMES

# --------------------------------------------------------------------------
# Static content
# --------------------------------------------------------------------------

LOCATIONS = [
    {"id": "hall", "name": "Great Hall", "icon": "🏰"},
    {"id": "library", "name": "Restricted Section", "icon": "📜"},
    {"id": "spire", "name": "Astronomy Tower", "icon": "🔭"},
    {"id": "vault", "name": "Gringotts Vault", "icon": "🗝️"},
    {"id": "grove", "name": "Forbidden Forest", "icon": "🌲"},
    {"id": "conservatory", "name": "Chamber of Secrets", "icon": "🐍"},
]
ANCHOR_COUNT = 3

SPELLS = {
    "shield": {"name": "Protego", "icon": "🛡️",
               "desc": "Blocks Veritaserum or Azkaban when it is used on you.",
               "when": "When someone gives you Veritaserum or orders you to Azkaban.",
               "where": "The Protego button appears on your phone by itself at that moment."},
    "echo": {"name": "Legilimens", "icon": "🧠",
             "desc": "Read minds: secretly learn which decree the last Dumbledore discarded.",
             "when": "While Harry is being chosen or voted on, after a government has passed a decree.",
             "where": "Open your Spellbook, tap this card, then Cast."},
    "sight": {"name": "Revelio", "icon": "👁️",
              "desc": "Secretly see the top decree of the deck.",
              "when": "While Harry is being chosen or voted on.",
              "where": "Open your Spellbook, tap this card, then Cast."},
    "silver": {"name": "Sonorus", "icon": "🗣️",
               "desc": "Make your voice louder: your vote counts twice in this election.",
               "when": "During a vote, before you choose Lumos or Nox.",
               "where": "Open your Spellbook, tap this card, then Cast."},
}
SPELL_POOL = ["shield"] * 3 + ["echo"] * 2 + ["sight"] * 2 + ["silver"] * 2
MAX_SPELLS = 3
ICON_COUNT = 15  # cute characters drawn in public/icons.js

EVENTS = {
    "calm": {"name": "A Quiet Night at Hogwarts", "text": "The castle sleeps. Nothing happens… for now."},
    "surge": {"name": "Room of Requirement", "text": "A secret room opens for training. Every wizard gains a spell."},
    "fire": {"name": "Fiendfyre", "text": "Cursed fire spreads through the castle. Every wizard loses a random spell."},
    "spirits": {"name": "Dementors Arrive", "text": "Fear fills the castle. Chaos goes up by one."},
    "moon": {"name": "The Marauder's Map", "text": "The map shows the way. Dumbledore searches one location for a Horcrux."},
    "silence": {"name": "Silencio", "text": "Everyone falls silent. No spells may be cast this round."},
}
EVENT_DECK = ["calm", "calm", "surge", "surge", "fire", "spirits", "spirits", "moon", "moon", "silence"]

ROLES = {
    "order": {"name": "Order of the Phoenix", "team": "light",
              "desc": "Protect Hogwarts. Pass 5 Patronus decrees, or destroy every Horcrux and send Voldemort to Azkaban."},
    "seer": {"name": "Severus Snape", "team": "light",
             "desc": "You serve the Order. As a double agent, you suspect two wizards, but only one is a Death Eater."},
    "healer": {"name": "Remus Lupin", "team": "light",
               "desc": "You serve the Order. Once per game you may secretly save a wizard from Azkaban."},
    "turncoat": {"name": "Peter Pettigrew", "team": "light",
                 "desc": "You begin with the Order, but your heart is weak. When the 3rd Dark Mark is enacted you will join the Death Eaters."},
    "follower": {"name": "Death Eater", "team": "dark",
                 "desc": "Serve Voldemort in secret. Pass 6 Dark Mark decrees, or get Voldemort elected as Harry once 3 Dark Marks are in play. Guard the Horcruxes."},
    "darklord": {"name": "Lord Voldemort", "team": "dark",
                 "desc": "Hide among the Order. Get elected as Harry once 3 Dark Marks are in play, or let the Dark Marks pile up. While a Horcrux survives, Azkaban cannot hold you."},
}

ELEMENTS = ("flame", "tide", "vine")
ELEMENT_NAMES = {"flame": "Incendio", "tide": "Aguamenti", "vine": "Devil's Snare"}
BEATS = {"flame": "vine", "vine": "tide", "tide": "flame"}

# Seconds for each timed phase (scaled by Game.speed)
T_EVENT = 5.5
T_VOTE = 5.0
T_ENACT = 4.5
T_SEARCH = 4.5
T_HORCRUX = 7.5  # a Horcrux is found and destroyed
T_UNREST = 3.5  # the crest cracks before chaos enacts a decree
T_DUEL = 5.0
T_DUEL_WIN = 8.5  # leaves time for the winner's spell to fill the screen
T_RESOLVE = 4.5
T_FATE_MIN, T_FATE_MAX = 3.5, 6.5


# (Patronuses, Dark Marks) in the deck. Chosen so that both teams win about half of the games
# when equally good players meet; tests/simulate.py checks it. Nothing is adjusted during a game.
DECKS = {5: (6, 11), 6: (7, 10), 7: (6, 10), 8: (9, 12), 9: (8, 12), 10: (8, 9)}


def followers_for(n):
    """Death Eaters besides Voldemort. Kept low enough that the bad team never has
    a majority of all players, even after Peter Pettigrew joins them."""
    return {5: 1, 6: 1, 7: 1, 8: 2, 9: 2, 10: 3}[n]


def power_for(n, curses):
    """Power unlocked when the `curses`-th Curse is enacted."""
    if n <= 6:
        table = {3: "peek", 4: "banish", 5: "banish"}
    elif n <= 8:
        table = {2: "truth", 3: "appoint", 4: "banish", 5: "banish"}
    else:
        table = {1: "truth", 2: "truth", 3: "appoint", 4: "banish", 5: "banish"}
    return table.get(curses)


class GameError(Exception):
    pass


class Player:
    def __init__(self, name):
        self.id = secrets.token_hex(4)
        self.token = secrets.token_urlsafe(16)
        self.name = name
        self.icon = 0
        self.connected = 0
        self.bot = False       # played by the computer (bot_players.py)
        self.bot_at = None     # when this bot will act
        self.reset()

    def reset(self):
        self.role = None
        self.alive = True
        self.spells = []
        self.cast_round = None  # the last round in which this player cast a spell
        self.notes = []
        self.turned = False
        self.duel_used = False

    @property
    def team(self):
        if self.role in ("follower", "darklord"):
            return "dark"
        if self.role == "turncoat" and self.turned:
            return "dark"
        return "light"


class Game:
    def __init__(self, code, schedule=None, min_players=5, speed=1.0, rng=None):
        self.code = code
        self.players = []
        self.host_id = None
        self.phase = "lobby"
        self.schedule = schedule or (lambda fn, s: None)
        self.min_players = min_players
        self.speed = speed
        self.rng = rng or random.Random()
        self.log = []
        self.fx = []
        self.fx_seq = 0
        self.version = 0
        self.timer_token = 0
        self.g = None
        self.updated = time.time()

    # ------------------------------------------------------------------ utils
    def player(self, pid):
        for p in self.players:
            if p.id == pid:
                return p
        return None

    def by_token(self, token):
        for p in self.players:
            if p.token == token:
                return p
        return None

    def name(self, pid):
        p = self.player(pid)
        return p.name if p else "?"

    def alive(self):
        return [p for p in self.players if p.alive]

    def add_log(self, text, kind="info"):
        self.log.append({"t": time.time(), "text": text, "kind": kind})
        self.log = self.log[-80:]

    def add_fx(self, fx_type, **data):
        self.fx_seq += 1
        self.fx.append({"id": self.fx_seq, "type": fx_type, **data})
        self.fx = self.fx[-25:]

    def note(self, p, text, kind="info", **extra):
        p.notes.append({"id": secrets.token_hex(3), "t": time.time(), "text": text, "kind": kind, **extra})
        p.notes = p.notes[-30:]

    def wait(self, seconds, fn):
        """Run fn after a delay, unless the phase moved on in the meantime."""
        self.timer_token += 1
        token = self.timer_token

        def run():
            if self.timer_token == token:
                fn()
                self.touch()
        self.schedule(run, seconds * self.speed)

    def touch(self):
        self.version += 1
        self.updated = time.time()

    def set_phase(self, phase):
        self.phase = phase
        self.timer_token += 1  # cancel pending timers of the previous phase

    def act_number(self):
        g = self.g
        total = g["wards"] + g["curses"]
        return 3 if total >= 6 else 2 if total >= 3 else 1

    def ensure_deck(self):
        g = self.g
        if len(g["deck"]) < 3:
            g["deck"] += g["discard"]
            g["discard"] = []
            self.rng.shuffle(g["deck"])
            self.add_log("The decree deck was reshuffled.", "system")

    def anchors_left(self):
        return sum(1 for v in self.g["anchors"].values() if v == "hidden")

    def role_holder(self, role):
        for p in self.players:
            if p.role == role:
                return p
        return None

    def draw_spell(self, p):
        if len(p.spells) < MAX_SPELLS:
            p.spells.append(self.rng.choice(SPELL_POOL))

    # ----------------------------------------------------------------- lobby
    def add_player(self, name):
        name = (name or "").strip()[:16]
        if not name:
            raise GameError("Please enter a name.")
        if self.phase not in ("lobby", "gameOver"):
            raise GameError("This game has already started. You can join when it ends.")
        if any(p.name.lower() == name.lower() and not p.bot for p in self.players):
            raise GameError("That name is taken in this room.")
        if len(self.players) >= 10:
            # People come before bots: a friend takes the place of the last bot.
            bot = next((p for p in reversed(self.players) if p.bot), None)
            if not bot:
                raise GameError("The room is full (10 players max).")
            self.players.remove(bot)  # its id may stay in "again"; the view skips it
        p = Player(name)
        p.icon = self.rng.choice(self.free_icons())
        self.players.append(p)
        for b in self.bots():
            if b.name.lower() == name.lower():
                b.name = self.free_bot_name()
        if not self.host_id:
            self.host_id = p.id
        self.add_log(f"{p.name} joined the room.", "system")
        if self.phase == "gameOver":
            # Joining after a game means joining the next one, so there is nothing left to ask.
            self.g["again"].append(p.id)
            self.try_replay()  # everyone else had left: this opens the lobby again
        self.touch()
        return p

    def bots(self):
        return [p for p in self.players if p.bot]

    def free_bot_name(self):
        taken = {p.name.lower() for p in self.players}
        return next(n for n in BOT_NAMES + [f"Wizard Bot {i}" for i in range(1, 11)] if n.lower() not in taken)

    def set_bots(self, count):
        """Fill empty places with bots, or take bots away, until there are `count`."""
        bots = self.bots()
        count = max(0, min(count, 10 - (len(self.players) - len(bots))))
        for b in bots[count:]:
            self.players.remove(b)
        for _ in range(count - len(bots)):
            b = Player(self.free_bot_name())
            b.bot = True
            b.icon = self.rng.choice(self.free_icons())
            self.players.append(b)

    def free_icons(self):
        """Characters nobody in the room has, so every player looks different."""
        taken = {p.icon for p in self.players}
        return [i for i in range(ICON_COUNT) if i not in taken]

    def remove_player(self, pid):
        p = self.player(pid)
        if not p or self.phase not in ("lobby", "gameOver"):
            return
        self.players.remove(p)
        people = [q for q in self.players if not q.bot]
        if not people:
            self.players = []  # bots don't stay in a room on their own
        self.pass_host(pid)
        self.add_log(f"{p.name} left the room.", "system")
        if self.phase == "gameOver":
            self.try_replay()  # the rest may already have agreed
        self.touch()

    def pass_host(self, pid):
        """When the host goes, another person takes over: if possible one who is online."""
        if self.host_id == pid:
            people = [q for q in self.players if not q.bot]
            self.host_id = next((q.id for q in people if q.connected > 0), people[0].id if people else None)

    def quit_game(self, p):
        """Leave in the middle of a game. A bot plays on with the same role, so the others can finish."""
        p.bot, p.bot_at = True, None
        p.token = secrets.token_urlsafe(16)  # the old phone can no longer act or look
        self.pass_host(p.id)
        if self.host_id:
            self.add_log(f"{p.name} quit the game. A bot plays on in their place.", "system")
            self.add_fx("quit", player=p.id)
            return
        self.players = []  # nobody is left to play with the bots
        self.g = None
        self.set_phase("lobby")

    # ----------------------------------------------------------------- replay
    def try_replay(self):
        """Start again once everyone still in the room has asked for another game."""
        if self.players and all(p.bot or p.id in self.g["again"] for p in self.players):
            self.replay()

    def replay(self):
        if len(self.players) >= self.min_players:
            self.start()
            return
        # Too few stayed: back to the lobby, where more wizards can join.
        for p in self.players:
            p.reset()
        self.g = None
        self.set_phase("lobby")

    # ------------------------------------------------------------------ start
    def start(self):
        n = len(self.players)
        if n < self.min_players:
            raise GameError(f"You need at least {self.min_players} players.")
        rng = self.rng
        rng.shuffle(self.players)  # random seating
        for p in self.players:
            p.reset()

        nn = max(5, n)  # role table (small dev games use the 5-player table)
        roles = ["darklord"] + ["follower"] * followers_for(nn)
        specials = []
        if n >= 6:
            specials += ["healer", "seer", "turncoat"]
        roles += specials
        roles += ["order"] * (n - len(roles))
        roles = roles[:n]
        rng.shuffle(roles)
        for p, r in zip(self.players, roles):
            p.role = r
            p.spells = [rng.choice(SPELL_POOL), rng.choice(SPELL_POOL)]

        wards, curses = DECKS[nn]
        deck = ["ward"] * wards + ["curse"] * curses
        rng.shuffle(deck)
        events = EVENT_DECK[:]
        rng.shuffle(events)
        anchor_locs = rng.sample([l["id"] for l in LOCATIONS], ANCHOR_COUNT)

        # Snape suspects two wizards: a real Death Eater and somebody who stays good, so never Voldemort or Pettigrew.
        seer_hints = []
        followers = [p for p in self.players if p.role == "follower"]
        if any(p.role == "seer" for p in self.players) and followers:
            others = [p for p in self.players if p.team == "light" and p.role not in ("seer", "turncoat")]
            seer_hints = [rng.choice(followers).id, rng.choice(others).id]

        self.g = {
            "n": n, "round": 0,
            "wards": 0, "curses": 0, "tracker": 0,
            "deck": deck, "discard": [], "hand": [],
            "hm": None, "dp": None, "nominee": None,
            "last_hm": None, "last_dp": None,
            "rot_seat": rng.randrange(n) - 1, "appointed": None,
            "votes": {}, "silver": {}, "vote_result": None,
            "gov_draft": None, "last_gov": None, "last_enacted": None,
            "anchors": {loc: "hidden" for loc in anchor_locs},
            "searched": {}, "last_search": None, "search_return": None,
            "investigated": [], "truth_result": None,
            "events": events, "event": None, "silenced": False,
            "reaction": None, "duel": None, "fate": None, "resolution": None,
            "healer_used": False, "dl_revealed": False, "seer_hints": seer_hints,
            "ready": [], "winner": None, "win_reason": "", "pending_win": None,
            "act": 1, "final": [], "again": [],
            "govs": [], "cleared": [],  # public history: who enacted what, and who is surely not Voldemort
        }
        self.log = []
        self.add_log("The term begins at Hogwarts. Roles have been assigned in secret.", "system")
        self.add_fx("start")
        self.set_phase("reveal")
        self.touch()

    # ----------------------------------------------------------------- rounds
    def begin_round(self):
        g = self.g
        if g["winner"]:
            return
        g.update(silenced=False, nominee=None, dp=None, votes={}, silver={}, vote_result=None,
                 event=None, reaction=None, duel=None, fate=None, resolution=None,
                 truth_result=None, last_search=None, hand=[])
        n = len(self.players)
        if g["appointed"]:
            g["hm"] = g["appointed"]
            g["appointed"] = None
        else:
            s = g["rot_seat"]
            for _ in range(n):
                s = (s + 1) % n
                if self.players[s].alive:
                    break
            g["rot_seat"] = s
            g["hm"] = self.players[s].id
        g["round"] += 1

        act = self.act_number()
        if act != g["act"]:
            g["act"] = act
            self.add_fx("act", act=act)
            self.add_log(["", "Act I · Welcome to Hogwarts", "Act II · Dark Times", "Act III · The Battle of Hogwarts"][act], "act")

        if act >= 2:
            self.draw_event()
        else:
            self.set_phase("nominate")
            self.add_log(f"{self.name(g['hm'])} is Albus Dumbledore and must choose who will be Harry Potter.")

    def draw_event(self):
        g = self.g
        if not g["events"]:
            g["events"] = EVENT_DECK[:]
            self.rng.shuffle(g["events"])
        ev = g["events"].pop()
        g["event"] = ev
        self.set_phase("event")
        self.add_fx("event", event=ev)
        self.add_log(f"Event: {EVENTS[ev]['name']}. {EVENTS[ev]['text']}", "event")
        if ev == "surge":
            for p in self.alive():
                self.draw_spell(p)
        elif ev == "fire":
            for p in self.alive():
                if p.spells:
                    p.spells.pop(self.rng.randrange(len(p.spells)))
        elif ev == "spirits":
            if g["tracker"] < 2:
                g["tracker"] += 1
                self.add_fx("unrest", level=g["tracker"])
        elif ev == "silence":
            g["silenced"] = True

        def after():
            if ev == "moon" and self.anchors_left() > 0:
                g["search_return"] = "nominate"
                self.set_phase("search")
                self.add_log(f"{self.name(g['hm'])} searches with the Marauder's Map.")
            else:
                self.to_nominate()
        self.wait(T_EVENT, after)

    def to_nominate(self):
        self.set_phase("nominate")
        self.add_log(f"{self.name(self.g['hm'])} is Albus Dumbledore and must choose who will be Harry Potter.")

    def eligible_deputies(self):
        g = self.g
        alive = self.alive()
        out = []
        for p in alive:
            if p.id == g["hm"]:
                continue
            if p.id == g["last_dp"]:
                continue
            if p.id == g["last_hm"] and len(alive) > 5:
                continue
            out.append(p.id)
        if not out:  # safety net for tiny games
            out = [p.id for p in alive if p.id != g["hm"]]
        return out

    def finish_vote(self):
        g = self.g
        yes = no = 0
        for pid, v in g["votes"].items():
            w = 2 if g["silver"].get(pid) else 1
            if v:
                yes += w
            else:
                no += w
        passed = yes > no
        g["vote_result"] = {"votes": dict(g["votes"]), "doubled": len(g["silver"]),  # how many, never whose
                            "yes": yes, "no": no, "passed": passed}
        self.set_phase("voteResult")
        self.add_fx("votes", passed=passed)
        hm, nom = self.name(g["hm"]), self.name(g["nominee"])
        if passed:
            self.add_log(f"Lumos! {hm} and {nom} are elected ({yes}–{no}).", "good")
        else:
            self.add_log(f"Nox. The government of {hm} and {nom} is rejected ({yes}–{no}).", "bad")
        self.wait(T_VOTE, self.after_vote)

    def after_vote(self):
        g = self.g
        if g["vote_result"]["passed"]:
            g["dp"] = g["nominee"]
            g["tracker"] = 0
            g["last_hm"], g["last_dp"] = g["hm"], g["dp"]
            dp = self.player(g["dp"])
            if g["curses"] >= 3 and dp.role == "darklord":
                self.win("dark", "darklord-deputy")
                return
            if g["curses"] >= 3:
                self.add_log(f"{dp.name} is confirmed not to be Voldemort.", "good")
                g["cleared"].append(dp.id)
            self.ensure_deck()
            g["hand"] = [g["deck"].pop(0) for _ in range(3)]
            self.set_phase("hmDiscard")
        else:
            g["tracker"] += 1
            self.add_fx("unrest", level=g["tracker"])
            if g["tracker"] >= 3:
                self.add_log("Three votes failed in a row. Chaos! The top card is revealed and passed.", "bad")
                self.ensure_deck()
                card = g["deck"].pop(0)
                self.enact(card, chaos=True)
            else:
                self.begin_round()

    def enact(self, card, chaos=False):
        g = self.g
        if card == "ward":
            g["wards"] += 1
        else:
            g["curses"] += 1
        g["last_enacted"] = {"card": card, "chaos": chaos}
        self.add_fx("enact", card=card, chaos=chaos)
        label = "Patronus" if card == "ward" else "Dark Mark"
        self.add_log(f"A {label} decree has been enacted{' by chaos' if chaos else ''}.",
                     "good" if card == "ward" else "bad")
        if chaos:
            g["tracker"] = 0
            g["last_hm"] = g["last_dp"] = None
        if card == "curse" and g["curses"] == 3:
            tc = self.role_holder("turncoat")
            if tc and tc.alive and not tc.turned:
                tc.turned = True
                dark = [p.name for p in self.players if p.team == "dark" and p is not tc]
                self.note(tc, "Fear takes your heart. You now serve Voldemort. "
                              f"Your new allies: {', '.join(dark)}.", "dark")
                for p in self.players:
                    # Voldemort learns it too in small games, where he knows his Death Eaters.
                    if p.role == "follower" or (p.role == "darklord" and g["n"] <= 6):
                        self.note(p, f"{tc.name} is Peter Pettigrew, and has joined the Death Eaters.", "dark")
        self.ensure_deck()
        self.set_phase("enacted")
        self.wait(T_ENACT + (T_UNREST if chaos else 0), lambda: self.after_enact(card, chaos))

    def after_enact(self, card, chaos):
        g = self.g
        if g["wards"] >= 5:
            self.win("light", "wards")
            return
        if g["curses"] >= 6:
            self.win("dark", "curses")
            return
        if chaos:
            self.begin_round()
            return
        if card == "ward":
            if self.anchors_left() > 0:
                g["search_return"] = "round"
                self.set_phase("search")
                self.add_log(f"The Patronus lets {self.name(g['hm'])} search for a Horcrux.")
            else:
                self.begin_round()
            return
        power = power_for(g["n"], g["curses"])
        hm = self.name(g["hm"])
        if power == "peek":
            self.set_phase("peek")
            self.add_log(f"{hm} gazes into the Prophecy Orb.", "power")
        elif power == "truth":
            self.set_phase("truth")
            self.add_log(f"{hm} prepares Veritaserum.", "power")
        elif power == "appoint":
            self.set_phase("appoint")
            self.add_log(f"{hm} puts on the Sorting Hat to choose the next Dumbledore.", "power")
        elif power == "banish":
            self.set_phase("banish")
            self.add_log(f"{hm} must send a wizard to Azkaban.", "power")
        else:
            self.begin_round()

    # ------------------------------------------------------------ reactions
    def start_reaction(self, kind, target_id):
        g = self.g
        g["reaction"] = {"kind": kind, "actor": g["hm"], "target": target_id}
        self.set_phase("reaction")
        self.add_fx("target", kind=kind, actor=g["hm"], target=target_id)
        hm, target = self.name(g["hm"]), self.name(target_id)
        self.add_log(f"{hm} gives Veritaserum to {target}!" if kind == "truth"
                     else f"{hm} orders {target} to Azkaban!", "power")

    def reaction_options(self, p):
        g = self.g
        r = g["reaction"]
        if not r or r["target"] != p.id:
            return []
        opts = ["accept"]
        if "shield" in p.spells and not g["silenced"] and p.cast_round != g["round"]:
            opts.append("shield")
        if r["kind"] == "banish" and g["act"] >= 3 and not p.duel_used:
            opts.append("duel")
        return opts

    def resolve(self, text, kind="info", seconds=T_RESOLVE):
        g = self.g
        g["resolution"] = {"text": text, "kind": kind}
        self.set_phase("resolution")
        self.add_log(text, kind)

        def after():
            if g["pending_win"]:
                team, reason = g["pending_win"]
                self.win(team, reason)
            else:
                self.begin_round()
        self.wait(seconds, after)

    def resolve_truth(self):
        g = self.g
        target = self.player(g["reaction"]["target"])
        hm = self.player(g["hm"])
        g["investigated"].append(target.id)
        team = target.team
        g["truth_result"] = {"target": target.id, "team": team}
        self.note(hm, f"Veritaserum: {target.name} serves the "
                      f"{'Death Eaters' if team == 'dark' else 'Order of the Phoenix'}.",
                  "dark" if team == "dark" else "light")
        self.add_fx("truth", target=target.id)
        self.set_phase("truthResult")

    def banish_victim(self, victim_id):
        g = self.g
        healer = self.role_holder("healer")
        can_heal = bool(healer and healer.alive and not g["healer_used"] and healer.id != victim_id)
        g["fate"] = {"victim": victim_id, "healer_can": can_heal, "decided": not can_heal,
                     "save": False, "min_done": False}
        self.set_phase("fate")
        token = self.timer_token

        def min_done():
            if self.timer_token == token and self.phase == "fate":
                g["fate"]["min_done"] = True
                self.try_finish_fate()
                self.touch()
        self.schedule(min_done, self.rng.uniform(T_FATE_MIN, T_FATE_MAX) * self.speed)

    def try_finish_fate(self):
        g = self.g
        f = g["fate"]
        if f and f["decided"] and f["min_done"]:
            self.finalize_banish(f["victim"], f["save"])

    def finalize_banish(self, victim_id, saved):
        g = self.g
        v = self.player(victim_id)
        if saved:
            g["healer_used"] = True
            self.add_fx("heal", target=v.id)
            self.resolve(f"Remus Lupin secretly helps {v.name}. They are saved!", "good")
        elif v.role == "darklord" and self.anchors_left() > 0:
            g["dl_revealed"] = True
            self.add_fx("deflect", target=v.id)
            self.resolve(f"The spell rebounds! A Horcrux protects {v.name}. "
                         f"{v.name} is Voldemort! Destroy the remaining Horcruxes!", "bad", T_RESOLVE + 1.5)
        elif v.role == "darklord":
            v.alive = False
            self.add_fx("banish", target=v.id, darklord=True)
            g["pending_win"] = ("light", "darklord-banished")
            self.resolve(f"{v.name} was Voldemort! With no Horcruxes left, Voldemort is defeated!", "good")
        else:
            v.alive = False
            self.add_fx("banish", target=v.id)
            self.resolve(f"{v.name} has been sent to Azkaban.", "bad")

    def win(self, team, reason):
        g = self.g
        g["winner"] = team
        g["win_reason"] = reason
        # Kept apart from the player list, so the roles stay visible after someone quits.
        g["again"] = [p.id for p in self.players if p.bot]  # bots always want another game
        g["final"] = [{"id": p.id, "name": p.name, "icon": p.icon, "role": p.role, "team": p.team} for p in self.players]
        self.set_phase("gameOver")
        self.add_fx("gameover", winner=team)
        texts = {
            "wards": "Five Patronuses protect Hogwarts. The Order of the Phoenix wins!",
            "darklord-banished": "Voldemort has been defeated. The Order of the Phoenix wins!",
            "curses": "Six Dark Marks hang over Hogwarts. The Death Eaters win!",
            "darklord-deputy": f"{self.name(g['dp'] or g['nominee'])} was Voldemort, and has taken power as Harry. The Death Eaters win!",
        }
        self.add_log(texts.get(reason, f"{team} wins"), "act")

    # ---------------------------------------------------------------- actions
    def action(self, pid, a):
        p = self.player(pid)
        if not p:
            raise GameError("You're not in this room.")
        t = a.get("type")
        g = self.g
        handler = getattr(self, f"_a_{t}", None)
        if not handler:
            raise GameError("Unknown action.")
        if t not in ("start", "kick", "leave", "playAgain", "icon", "bots") and not g:
            raise GameError("The game hasn't started.")
        handler(p, a)
        self.touch()

    def _need(self, cond, msg="You can't do that right now."):
        if not cond:
            raise GameError(msg)

    def _a_start(self, p, a):
        self._need(self.phase == "lobby", "The game already started.")
        self._need(p.id == self.host_id, "Only the host can start the game.")
        self.start()

    def _a_kick(self, p, a):
        self._need(self.phase == "lobby" and p.id == self.host_id)
        self._need(a.get("target") != p.id)
        self.remove_player(a.get("target"))

    def _a_bots(self, p, a):
        self._need(self.phase == "lobby", "Bots can only be changed before the game.")
        self._need(p.id == self.host_id, "Only the host can add bots.")
        count = a.get("count")
        self._need(type(count) is int, "Choose how many bots you want.")
        self.set_bots(count)

    def _a_leave(self, p, a):
        if self.phase in ("lobby", "gameOver"):
            self.remove_player(p.id)
        else:
            self.quit_game(p)

    def _a_icon(self, p, a):
        """Switch to the next character that is free."""
        self._need(self.phase == "lobby", "Change your character in the lobby.")
        free = self.free_icons()
        p.icon = next((i for i in free if i > p.icon), free[0])

    def _a_playAgain(self, p, a):
        self._need(self.phase == "gameOver")
        if a.get("now"):  # the host need not wait for someone who walked away
            self._need(p.id == self.host_id, "Only the host can start without waiting.")
            self.replay()
            return
        if p.id not in self.g["again"]:
            self.g["again"].append(p.id)
        self.try_replay()

    def _a_restart(self, p, a):
        """The host ends the running game and deals a new one to everybody who is online."""
        self._need(p.id == self.host_id, "Only the host can restart the game.")
        self._need(self.phase != "gameOver", "This game is already over. Tap Play Again.")
        gone = [q for q in self.players if not q.bot and q is not p and q.connected <= 0]
        self.players = [q for q in self.players if q not in gone]
        self.replay()  # back to the lobby when too few are left
        if self.phase == "lobby":
            return
        self.fx[-1]["again"] = True
        self.add_log("The host restarted the game. Everyone has a new secret role.", "system")
        if gone:
            self.add_log(f"Offline and no longer in the game: {', '.join(q.name for q in gone)}.", "system")

    def _a_ready(self, p, a):
        g = self.g
        self._need(self.phase == "reveal")
        if p.id not in g["ready"]:
            g["ready"].append(p.id)
        if len(g["ready"]) >= len(self.players):
            self.add_log("Act I · Welcome to Hogwarts", "act")
            self.add_fx("act", act=1)
            self.begin_round()

    def _a_nominate(self, p, a):
        g = self.g
        self._need(self.phase == "nominate" and p.id == g["hm"])
        target = a.get("target")
        self._need(target in self.eligible_deputies(), "That wizard can't be Harry this round.")
        g["nominee"] = target
        g["votes"] = {}
        self.set_phase("vote")
        self.add_fx("nominate", hm=p.id, target=target)
        self.add_log(f"{p.name} chooses {self.name(target)} as Harry. Everyone vote!")

    def _a_vote(self, p, a):
        g = self.g
        self._need(self.phase == "vote" and p.alive, "You can't vote now.")
        self._need(p.id not in g["votes"], "You already voted.")
        g["votes"][p.id] = bool(a.get("vote"))
        if len(g["votes"]) >= len(self.alive()):
            self.finish_vote()

    def _a_spell(self, p, a):
        g = self.g
        sp = a.get("spell")
        self._need(sp in p.spells, "You don't have that spell.")
        self._need(p.alive, "Wizards in Azkaban can't cast spells.")
        self._need(not g["silenced"], "Silencio prevents spells this round.")
        self._need(p.cast_round != g["round"], "You can cast only one spell per round.")
        if sp == "echo":
            self._need(self.phase in ("nominate", "vote"), "Cast this while Harry is being chosen or voted on.")
            lg = g["last_gov"]
            self._need(lg is not None, "No government has enacted a decree yet.")
            card = "Patronus" if lg["hm_discard"] == "ward" else "Dark Mark"
            self.note(p, f"Legilimens: when {self.name(lg['hm'])} was Dumbledore, they discarded a {card}.",
                      "light" if card == "Patronus" else "dark")
        elif sp == "sight":
            self._need(self.phase in ("nominate", "vote"), "Cast this while Harry is being chosen or voted on.")
            self.ensure_deck()
            card = g["deck"][0]
            self.note(p, f"Revelio: the top decree of the deck is a {'Patronus' if card == 'ward' else 'Dark Mark'}.",
                      "light" if card == "ward" else "dark")
        elif sp == "silver":
            self._need(self.phase == "vote" and p.id not in g["votes"], "Cast this before you vote.")
            self._need(not g["silver"].get(p.id), "Already active.")
            g["silver"][p.id] = True
            self.note(p, "Sonorus: your vote counts twice in this election.", "light")
        else:
            raise GameError("That spell is cast automatically when you're targeted.")
        p.spells.remove(sp)
        p.cast_round = g["round"]
        # Everyone learns which spell was cast and what it does, but no names at all.
        # Names and answers stay in the caster's whispers.
        self.add_fx("spell", spell=sp)
        if sp == "silver":
            self.add_log("Someone casts Sonorus: one vote counts twice in this election.", "power")
        elif sp == "echo":
            self.add_log("Someone casts Legilimens and secretly learns which decree the last Dumbledore discarded.", "power")
        else:
            self.add_log("Someone casts Revelio and secretly sees the top decree of the deck.", "power")

    def _a_discard(self, p, a):
        g = self.g
        self._need(self.phase == "hmDiscard" and p.id == g["hm"])
        i = a.get("index")
        self._need(isinstance(i, int) and 0 <= i < len(g["hand"]))
        card = g["hand"].pop(i)
        g["discard"].append(card)
        g["gov_draft"] = {"hm": g["hm"], "dp": g["dp"], "hm_discard": card, "dp_hand": list(g["hand"])}
        self.set_phase("dpEnact")
        self.add_fx("pass")
        self.add_log(f"{p.name} discards one decree and passes two to {self.name(g['dp'])}.")

    def _a_enact(self, p, a):
        g = self.g
        self._need(self.phase == "dpEnact" and p.id == g["dp"])
        i = a.get("index")
        self._need(isinstance(i, int) and 0 <= i < len(g["hand"]))
        card = g["hand"].pop(i)
        g["discard"] += g["hand"]
        g["hand"] = []
        g["last_gov"] = dict(g["gov_draft"], enacted=card)
        g["govs"].append({"hm": g["hm"], "dp": g["dp"], "card": card})
        self.enact(card)

    def _a_search(self, p, a):
        g = self.g
        self._need(self.phase == "search" and p.id == g["hm"])
        loc = a.get("location")
        self._need(loc in [l["id"] for l in LOCATIONS] and loc not in g["searched"], "Choose an unsearched location.")
        g["searched"][loc] = True
        found = g["anchors"].get(loc) == "hidden"
        if found:
            g["anchors"][loc] = "destroyed"
        g["last_search"] = {"location": loc, "found": found, "by": p.id}
        locname = next(l["name"] for l in LOCATIONS if l["id"] == loc)
        self.add_fx("search", location=loc, found=found)
        if found:
            left = self.anchors_left()
            self.add_log(f"{p.name} searched the {locname} and destroyed a Horcrux! ({left} remain)", "good")
            if left == 0:
                self.add_fx("mortal")
                self.add_log("Every Horcrux is destroyed. Voldemort is now mortal!", "act")
        else:
            self.add_log(f"{p.name} searched the {locname}… nothing there.", "info")
        self.set_phase("searchResult")

        def after():
            if g["search_return"] == "nominate":
                self.to_nominate()
            else:
                self.begin_round()
        self.wait(T_HORCRUX if found else T_SEARCH, after)

    def _a_peekDone(self, p, a):
        g = self.g
        self._need(self.phase == "peek" and p.id == g["hm"])
        cards = ", ".join("Patronus" if c == "ward" else "Dark Mark" for c in g["deck"][:3])
        self.note(p, f"Prophecy Orb: the next three decrees are {cards}.", "info")
        self.begin_round()

    def _a_target(self, p, a):
        g = self.g
        self._need(self.phase in ("truth", "appoint", "banish") and p.id == g["hm"])
        t = self.player(a.get("target"))
        self._need(t and t.alive and t.id != p.id, "Choose another living wizard.")
        if self.phase == "truth":
            self._need(t.id not in g["investigated"], "That wizard was already investigated.")
            self.start_reaction("truth", t.id)
        elif self.phase == "appoint":
            g["appointed"] = t.id
            self.add_fx("appoint", target=t.id)
            self.add_log(f"{p.name} appoints {t.name} as the next Dumbledore.", "power")
            self.begin_round()
        else:
            self.start_reaction("banish", t.id)

    def _a_react(self, p, a):
        g = self.g
        self._need(self.phase == "reaction")
        choice = a.get("choice")
        self._need(choice in self.reaction_options(p), "You can't do that.")
        r = g["reaction"]
        if choice == "shield":
            p.spells.remove("shield")
            p.cast_round = g["round"]
            self.add_fx("shield", kind=r["kind"])
            actor = self.name(r["actor"])
            self.note(p, f"Protego: you blocked the Veritaserum from {actor}." if r["kind"] == "truth"
                      else f"Protego: you blocked the order from {actor}. You do not go to Azkaban.", "light")
            self.resolve("Protego! The Veritaserum is blocked." if r["kind"] == "truth"
                         else "Protego! Nobody goes to Azkaban.", "power")
        elif choice == "duel":
            p.duel_used = True
            g["duel"] = {"a": r["actor"], "b": p.id, "picks": {}, "round": 1, "last": None}
            self.set_phase("duel")
            self.add_fx("duel", a=r["actor"], b=p.id)
            self.add_log(f"{p.name} challenges {self.name(r['actor'])} to a Wizard Duel!", "power")
        elif r["kind"] == "truth":
            self.resolve_truth()
        else:
            self.banish_victim(p.id)

    def _a_truthDone(self, p, a):
        self._need(self.phase == "truthResult" and p.id == self.g["hm"])
        self.begin_round()

    def _a_duelPick(self, p, a):
        g = self.g
        d = g["duel"]
        self._need(self.phase == "duel" and p.id in (d["a"], d["b"]))
        self._need(p.id not in d["picks"], "You already chose.")
        el = a.get("element")
        self._need(el in ELEMENTS)
        d["picks"][p.id] = el
        if len(d["picks"]) == 2:
            pa, pb = d["picks"][d["a"]], d["picks"][d["b"]]
            if pa == pb:
                winner = None
            elif BEATS[pa] == pb:
                winner = d["a"]
            else:
                winner = d["b"]
            d["last"] = {"a": pa, "b": pb, "winner": winner}
            self.set_phase("duelResult")
            self.add_fx("duelResult", a=pa, b=pb, winner=winner)
            if winner:
                loser = d["b"] if winner == d["a"] else d["a"]
                self.add_log(f"{self.name(winner)}'s {ELEMENT_NAMES[pa if winner == d['a'] else pb]} overpowers "
                             f"{self.name(loser)}'s {ELEMENT_NAMES[pb if winner == d['a'] else pa]}!", "power")
            else:
                self.add_log(f"Both duelists cast {ELEMENT_NAMES[pa]}! The spells cancel out — again!", "power")

            def after():
                if winner is None:
                    d["picks"] = {}
                    d["round"] += 1
                    d["last"] = None
                    self.set_phase("duel")
                elif winner == d["b"]:
                    # The order fails, but Dumbledore keeps their place: the power was theirs to use.
                    self.resolve(f"{self.name(winner)} wins the duel and is safe. Nobody goes to Azkaban.", "power")
                else:
                    self.banish_victim(d["b"])
            self.wait(T_DUEL_WIN if winner else T_DUEL, after)

    def _a_heal(self, p, a):
        g = self.g
        f = g["fate"]
        self._need(self.phase == "fate" and f and f["healer_can"] and not f["decided"]
                   and p.role == "healer" and p.alive)
        f["decided"] = True
        f["save"] = bool(a.get("save"))
        self.try_finish_fate()

    # ------------------------------------------------------------------- view
    def known_to(self, me):
        """Which other players' allegiance `me` knows: {pid: label}."""
        g = self.g
        known = {}
        if not g or not me:
            return known
        if me.team == "dark" and me.role != "darklord":
            for p in self.players:
                if p is me:
                    continue
                if p.role == "darklord":
                    known[p.id] = "darklord"
                elif p.team == "dark":
                    known[p.id] = "follower"
        elif me.role == "darklord" and g["n"] <= 6:
            for p in self.players:
                if p is not me and p.team == "dark":
                    known[p.id] = "follower"
        if me.role == "seer":
            # In seat order, so the order says nothing about which one is real.
            known.update({p.id: "maybe" for p in self.players if p.id in g["seer_hints"]})
        return known

    def view(self, pid=None):
        me = self.player(pid) if pid else None
        g = self.g
        v = {
            "code": self.code, "phase": self.phase, "hostId": self.host_id,
            "minPlayers": self.min_players, "version": self.version,
            "players": [{"id": p.id, "name": p.name, "icon": p.icon, "alive": p.alive, "connected": p.bot or p.connected > 0, "bot": p.bot} for p in self.players],
            "log": self.log[-40:], "fx": self.fx,
            "locations": LOCATIONS, "spellInfo": SPELLS, "eventInfo": EVENTS, "roleInfo": ROLES,
        }
        if g:
            phase = self.phase
            gv = {
                "n": g["n"], "round": g["round"], "act": g["act"],
                "wards": g["wards"], "curses": g["curses"], "tracker": g["tracker"],
                "deck": len(g["deck"]), "discard": len(g["discard"]),
                "hm": g["hm"], "dp": g["dp"], "nominee": g["nominee"],
                "govs": g["govs"], "cleared": g["cleared"],
                "lastHm": g["last_hm"], "lastDp": g["last_dp"],
                "powers": {str(i): power_for(g["n"], i) for i in range(1, 6)},
                "anchorsLeft": self.anchors_left(), "anchorsTotal": ANCHOR_COUNT,
                "searched": {loc: (g["anchors"].get(loc) == "destroyed") for loc in g["searched"]},
                "lastSearch": g["last_search"], "event": g["event"], "silenced": g["silenced"],
                "voted": list(g["votes"].keys()) if phase == "vote" else [],
                "voteResult": g["vote_result"], "lastEnacted": g["last_enacted"],
                "reaction": g["reaction"], "investigated": g["investigated"],
                "resolution": g["resolution"], "ready": g["ready"],
                "dlRevealed": None, "winner": g["winner"], "winReason": g["win_reason"],
                "eligible": self.eligible_deputies() if phase == "nominate" else [],
                "handSize": len(g["hand"]),
                "hasLastGov": g["last_gov"] is not None,
                "fateVictim": g["fate"]["victim"] if g["fate"] and phase == "fate" else None,
            }
            if g["dl_revealed"] and self.role_holder("darklord"):
                gv["dlRevealed"] = self.role_holder("darklord").id
            d = g["duel"]
            if d and phase in ("duel", "duelResult"):
                gv["duel"] = {"a": d["a"], "b": d["b"], "round": d["round"],
                              "picked": list(d["picks"].keys()), "last": d["last"]}
            if phase == "gameOver":
                gv["roles"] = {p.id: {"role": p.role, "team": p.team} for p in self.players if p.role}
                gv["anchors"] = g["anchors"]
                gv["final"] = g["final"]
                gv["again"] = [p.id for p in self.players if p.id in g["again"]]
            v["game"] = gv

        if me:
            mv = {"id": me.id, "name": me.name, "isHost": me.id == self.host_id}
            if g:
                mv.update({
                    "role": me.role, "team": me.team, "turned": me.turned, "alive": me.alive,
                    "spells": me.spells, "notes": me.notes[-15:],
                    "known": self.known_to(me), "duelUsed": me.duel_used,
                    "hasCast": me.cast_round == g["round"],  # one spell per round
                })
                if me.team == "dark":
                    mv["anchorLocs"] = [k for k, s in g["anchors"].items() if s == "hidden"]
                phase = self.phase
                if phase == "hmDiscard" and me.id == g["hm"]:
                    mv["hand"] = g["hand"]
                if phase == "dpEnact" and me.id == g["dp"]:
                    mv["hand"] = g["hand"]
                if phase == "peek" and me.id == g["hm"]:
                    mv["peek"] = g["deck"][:3]
                if phase == "truthResult" and me.id == g["hm"]:
                    mv["truthResult"] = g["truth_result"]
                if phase == "reaction":
                    mv["reactionOptions"] = self.reaction_options(me)
                if phase == "fate" and me.role == "healer" and g["fate"]["healer_can"] and not g["fate"]["decided"]:
                    mv["canHeal"] = g["fate"]["victim"]
                if phase == "duel" and g["duel"] and me.id in g["duel"]["picks"]:
                    mv["duelPick"] = g["duel"]["picks"][me.id]
                if phase == "vote":
                    mv["voted"] = me.id in g["votes"]
                    mv["silverActive"] = bool(g["silver"].get(me.id))
            v["me"] = mv
        return v
