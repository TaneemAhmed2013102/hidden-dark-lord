"""Plays thousands of random games through the engine to catch rule bugs.

Run:  python3 tests/simulate.py
"""
import os
import random
import sys
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from bot_players import choose  # noqa: E402
from game import Game, GameError, ELEMENTS, LOCATIONS  # noqa: E402


def run_game(n, seed):
    rng = random.Random(seed)
    queue = []
    g = Game("TEST", schedule=lambda fn, s: queue.append(fn), rng=random.Random(seed))
    ps = [g.add_player(f"P{i}") for i in range(n)]
    for p in rng.sample(ps, n // 2):
        before = p.icon
        g.action(p.id, {"type": "icon"})
        assert p.icon != before
    assert len({p.icon for p in ps}) == n, "two players share a character"
    g.action(ps[0].id, {"type": "start"})
    roles = Counter(p.role for p in ps)
    for special in ("healer", "seer", "turncoat"):
        assert roles[special] == (1 if n >= 6 else 0), f"{n} players: wrong number of {special}"
    bad = roles["darklord"] + roles["follower"] + roles["turncoat"]
    assert bad * 2 <= n, f"{n} players: the bad team could win every vote"
    assert roles["darklord"] == 1 and sum(roles.values()) == n
    steps = 0
    while g.phase != "gameOver":
        steps += 1
        assert steps < 5000, f"stuck in {g.phase}"
        if queue:
            queue.pop(0)()
            continue
        G = g.g
        # each player tries the actions that make sense for them
        moved = False
        for p in g.players:
            v = g.view(p.id)
            me = v["me"]
            ph = g.phase
            try:
                if ph == "reveal" and p.id not in G["ready"]:
                    g.action(p.id, {"type": "ready"}); moved = True
                if ph in ("nominate", "vote") and p.alive and not G["silenced"] and not me["hasCast"] and rng.random() < 0.1:
                    usable = [s for s in p.spells if s in ("echo", "sight") or
                              (s == "silver" and ph == "vote" and not me.get("voted") and not me.get("silverActive"))]
                    if usable and not (rng.choice(usable) == "echo" and not G["last_gov"]):
                        sp = rng.choice(usable)
                        if sp != "echo" or G["last_gov"]:
                            g.action(p.id, {"type": "spell", "spell": sp})
                    me = g.view(p.id)["me"]
                if ph == "reveal":
                    pass
                elif ph == "nominate" and p.id == G["hm"]:
                    g.action(p.id, {"type": "nominate", "target": rng.choice(v["game"]["eligible"])}); moved = True
                elif ph == "vote" and p.alive and not me["voted"]:
                    g.action(p.id, {"type": "vote", "vote": rng.random() < 0.55}); moved = True
                elif ph in ("hmDiscard", "dpEnact") and "hand" in me:
                    t = "discard" if ph == "hmDiscard" else "enact"
                    g.action(p.id, {"type": t, "index": rng.randrange(len(me["hand"]))}); moved = True
                elif ph == "search" and p.id == G["hm"]:
                    locs = [l["id"] for l in LOCATIONS if l["id"] not in G["searched"]]
                    g.action(p.id, {"type": "search", "location": rng.choice(locs)}); moved = True
                elif ph == "peek" and p.id == G["hm"]:
                    g.action(p.id, {"type": "peekDone"}); moved = True
                elif ph in ("truth", "appoint", "banish") and p.id == G["hm"]:
                    opts = [q.id for q in g.alive() if q.id != p.id and
                            (ph != "truth" or q.id not in G["investigated"])]
                    g.action(p.id, {"type": "target", "target": rng.choice(opts)}); moved = True
                elif ph == "reaction" and me.get("reactionOptions"):
                    g.action(p.id, {"type": "react", "choice": rng.choice(me["reactionOptions"])}); moved = True
                elif ph == "truthResult" and p.id == G["hm"]:
                    g.action(p.id, {"type": "truthDone"}); moved = True
                elif ph == "duel" and p.id in (G["duel"]["a"], G["duel"]["b"]) and "duelPick" not in me:
                    g.action(p.id, {"type": "duelPick", "element": rng.choice(ELEMENTS)}); moved = True
                elif ph == "fate" and me.get("canHeal"):
                    g.action(p.id, {"type": "heal", "save": rng.random() < 0.5}); moved = True
            except GameError as e:
                raise AssertionError(f"unexpected refusal in {ph}: {e}")
            # privacy checks: no one sees cards that aren't theirs
            if "hand" in me:
                assert p.id in (G["hm"], G["dp"])
        # board view must never contain roles before game over
        bv = g.view(None)
        assert "me" not in bv and "roles" not in bv["game"]
        if not moved and not queue:
            raise AssertionError(f"no one can act in phase {g.phase}")
    result = g.g["winner"], g.g["win_reason"], g.g["round"]
    after_game(g, rng)
    return result


def after_game(g, rng):
    """Some wizards quit, the rest ask for another game."""
    n, everyone = len(g.players), [p.id for p in g.players]
    quitters = rng.sample(everyone, rng.randrange(n))
    stay = [p for p in everyone if p not in quitters]
    moves = [(p, "leave") for p in quitters] + [(p, "playAgain") for p in stay]
    rng.shuffle(moves)
    for i, (pid, move) in enumerate(moves):
        assert g.phase == "gameOver", "restarted before everyone chose"
        g.action(pid, {"type": move})
        for p in g.players:
            view = g.view(p.id)
            if g.phase == "gameOver":
                assert [f["id"] for f in view["game"]["final"]] == everyone, "a quitter's role disappeared"
    assert [p.id for p in g.players if p.id not in stay] == [] and len(g.players) == len(stay)
    assert g.host_id in stay
    assert g.phase == ("reveal" if len(stay) >= 5 else "lobby")
    assert g.view(None)["phase"] == g.phase
    if g.phase == "lobby":
        while len(g.players) < 5:
            g.add_player(f"New{len(g.players)}")
        g.action(g.host_id, {"type": "start"})
        assert g.phase == "reveal"


def refused(fn):
    try:
        fn()
    except GameError:
        return True
    return False


def joining_late():
    """Nobody can join during a game. Once it ends anyone can, and they play in the next one."""
    g = Game("LATE", rng=random.Random(4))
    for i in range(6):
        g.add_player(f"P{i}")
    g.action(g.host_id, {"type": "start"})
    assert refused(lambda: g.add_player("Early")), "joined a running game"
    g.win("light", "wards")
    old = [p.id for p in g.players]
    new = g.add_player("Late")
    v = g.view(new.id)
    assert v["me"]["role"] is None and new.id not in v["game"]["roles"] and [f["id"] for f in v["game"]["final"]] == old
    assert refused(lambda: g.add_player("late")), "same name twice"
    for pid in old:
        assert g.phase == "gameOver"
        g.action(pid, {"type": "playAgain"})
    assert g.phase == "reveal" and g.g["n"] == 7 and new.role
    for i in range(3):  # the room never holds more than ten
        assert refused(lambda: g.add_player("X"))
    g.win("dark", "curses")
    for i in range(3):
        g.add_player(f"N{i}")
    assert refused(lambda: g.add_player("Eleventh"))
    for p in list(g.players):
        g.action(p.id, {"type": "leave"})
    g.phase, g.g = "gameOver", {**(g.g or {}), "again": []}  # an empty room after a game
    p = g.add_player("Alone")
    assert g.phase == "lobby" and g.host_id == p.id


def host_restart():
    """Only the host can restart, at any moment, and nothing of the old game stays behind."""
    seen = Counter()
    for seed in range(400):
        rng, queue = random.Random(seed), []
        g = Game("AGAIN", schedule=lambda fn, s: queue.append(fn), rng=random.Random(seed))
        host, friend = g.add_player("Host"), g.add_player("Friend")
        host.connected = friend.connected = 1
        g.action(host.id, {"type": "bots", "count": 5})
        assert refused(lambda: g.action(host.id, {"type": "restart"})), "restarted from the lobby"
        g.action(host.id, {"type": "start"})
        for _ in range(rng.randrange(160)):
            if g.phase == "gameOver":
                break
            if queue and rng.random() < 0.5:
                queue.pop(0)()
                continue
            for p in list(g.players):
                a = choose(g.view(p.id))
                if a and not refused(lambda: g.action(p.id, a)):
                    break
        if g.phase == "gameOver":
            assert refused(lambda: g.action(host.id, {"type": "restart"}))
            continue
        seen[g.phase] += 1
        ids = {p.id for p in g.players}
        assert refused(lambda: g.action(friend.id, {"type": "restart"})), "only the host restarts"
        g.action(host.id, {"type": "restart"})
        for old in queue:  # timers of the old game must not touch the new one
            old()
        v = g.view(host.id)
        G = v["game"]
        assert g.phase == "reveal" and {p.id for p in g.players} == ids and g.host_id == host.id
        assert (G["round"], G["wards"], G["curses"], G["ready"], G["searched"], G["act"]) == (0, 0, 0, [], {}, 1)
        assert all(p.alive and p.role and len(p.spells) == 2 and not p.notes for p in g.players)
        assert v["fx"][-1]["type"] == "start" and v["fx"][-1]["again"]
    assert len(seen) >= 8, seen

    # whoever is offline at that moment is out; bots and the host always stay
    for people, offline, bots in ((8, 2, 0), (7, 2, 0), (6, 2, 0), (4, 3, 4), (3, 2, 3)):
        g = Game("GONE", rng=random.Random(people))
        ps = [g.add_player(f"P{i}") for i in range(people)]
        g.action(ps[0].id, {"type": "bots", "count": bots})
        for p in ps[:people - offline]:
            p.connected = 1
        g.action(ps[0].id, {"type": "start"})
        g.action(ps[0].id, {"type": "restart"})
        left = people - offline + bots
        assert {p.id for p in g.players if not p.bot} == {p.id for p in ps[:people - offline]} and len(g.players) == left
        assert g.host_id == ps[0].id and g.phase == ("reveal" if left >= 5 else "lobby")
        assert left < 5 or g.g["n"] == left
        assert refused(lambda: g.action(ps[-1].id, {"type": "ready"}))
        if left < 5:
            assert g.add_player(ps[-1].name)  # back in the lobby they can join again


def public_spells():
    """Everyone learns which spell was cast, but no names; only the caster gets names and the answer."""
    for spell, start in (("sight", "Revelio: "), ("echo", "Legilimens: "), ("silver", "Sonorus: ")):
        g = Game("CAST", rng=random.Random(2))
        for i in range(6):
            g.add_player(f"P{i}")
        g.action(g.host_id, {"type": "start"})
        for p in list(g.players):
            g.action(p.id, {"type": "ready"})
        me, other = g.players[0], g.players[1]
        me.spells = [spell]
        g.g["last_gov"] = {"hm": other.id, "dp": me.id, "hm_discard": "ward", "dp_hand": [], "enacted": "curse"}
        g.action(g.g["hm"], {"type": "nominate", "target": g.eligible_deputies()[0]})
        g.action(me.id, {"type": "spell", "spell": spell})
        for viewer in (None, other.id):
            v = g.view(viewer)
            fx = v["fx"][-1]
            assert (fx["type"], fx["spell"]) == ("spell", spell)
            assert set(fx) == {"id", "type", "spell"}
            assert not any(p.name in v["log"][-1]["text"] for p in g.players) and all("spells" not in p for p in v["players"])
            assert "Patronus" not in v["log"][-1]["text"] and "Dark Mark" not in v["log"][-1]["text"]
            assert not any(n["text"].startswith(start) for n in v.get("me", {}).get("notes", []))
        for p in g.players:
            g.action(p.id, {"type": "vote", "vote": True})
        result = g.view(other.id)["game"]["voteResult"]
        assert result["doubled"] == (spell == "silver") and set(result) == {"votes", "doubled", "yes", "no", "passed"}
        assert g.view(me.id)["me"]["notes"][-1]["text"].startswith(start)
    for kind in ("truth", "banish"):
        g = Game("WARD", rng=random.Random(3))
        for i in range(6):
            g.add_player(f"P{i}")
        g.action(g.host_id, {"type": "start"})
        for p in list(g.players):
            g.action(p.id, {"type": "ready"})
        me = next(p for p in g.players if p.id != g.g["hm"])
        me.spells = ["shield"]
        g.start_reaction(kind, me.id)
        g.action(me.id, {"type": "react", "choice": "shield"})
        for viewer in [None] + [p.id for p in g.players if p is not me]:
            v = g.view(viewer)
            said = v["log"][-1]["text"] + v["game"]["resolution"]["text"]
            assert "Protego" in said and not any(p.name in said for p in g.players)
            assert set(v["fx"][-1]) == {"id", "type", "kind"}
            assert not any(n["text"].startswith("Protego: ") for n in v.get("me", {}).get("notes", []))
        mine = g.view(me.id)["me"]["notes"][-1]["text"]
        assert mine.startswith("Protego: ") and g.name(g.g["hm"]) in mine


def one_spell_per_round():
    """A second spell waits for the next round, and Protego counts as a spell."""
    def table():
        g = Game("ONCE", rng=random.Random(5))
        for i in range(6):
            g.add_player(f"P{i}")
        g.action(g.host_id, {"type": "start"})
        for p in list(g.players):
            g.action(p.id, {"type": "ready"})
        return g, next(p for p in g.players if p.id != g.g["hm"])
    cast = lambda g, p, sp: g.action(p.id, {"type": "spell", "spell": sp})  # noqa: E731
    g, me = table()
    other = next(p for p in g.players if p.id not in (me.id, g.g["hm"]))
    me.spells, other.spells = ["sight", "sight", "shield"], ["sight"]
    assert not g.view(me.id)["me"]["hasCast"]
    cast(g, me, "sight")
    assert g.view(me.id)["me"]["hasCast"] and refused(lambda: cast(g, me, "sight")) and me.spells == ["sight", "shield"]
    cast(g, other, "sight")  # everyone has their own spell
    g.start_reaction("banish", me.id)
    assert "shield" not in g.reaction_options(me), "Protego after another spell"
    g.begin_round()
    cast(g, me, "sight")
    g.begin_round()
    g.start_reaction("truth", me.id)
    g.action(me.id, {"type": "react", "choice": "shield"})
    assert g.view(me.id)["me"]["hasCast"] and not me.spells
    for p in g.players:
        p.connected = 1
    g.action(g.host_id, {"type": "restart"})
    for p in list(g.players):
        g.action(p.id, {"type": "ready"})
    assert not any(g.view(p.id)["me"]["hasCast"] for p in g.players)


def duels():
    """The duel decides only the challenged player's fate: Dumbledore never goes to Azkaban for losing."""
    from game import BEATS
    for dumbledore_wins in (True, False):
        queue = []
        g = Game("DUEL", schedule=lambda fn, s: queue.append(fn), rng=random.Random(3))
        for i in range(8):
            g.add_player(f"P{i}")
        g.action(g.host_id, {"type": "start"})
        hm, target = g.players[0], next(p for p in g.players[1:] if p.role not in ("darklord", "healer"))
        g.g.update(hm=hm.id, act=3, reaction={"kind": "banish", "actor": hm.id, "target": target.id})
        target.spells = []
        g.phase = "reaction"
        g.action(target.id, {"type": "react", "choice": "duel"})
        strong, weak = next((a, b) for a, b in BEATS.items())
        g.action(hm.id, {"type": "duelPick", "element": strong if dumbledore_wins else weak})
        g.action(target.id, {"type": "duelPick", "element": weak if dumbledore_wins else strong})
        while queue and g.phase in ("duelResult", "fate"):
            queue.pop(0)()
            lupin = g.role_holder("healer")
            if g.phase == "fate" and g.g["fate"]["healer_can"] and not g.g["fate"]["decided"]:
                g.action(lupin.id, {"type": "heal", "save": False})
        assert hm.alive, "Dumbledore went to Azkaban after a duel"
        assert target.alive != dumbledore_wins, g.phase


def snape_hints(games=300):
    """Snape sees two 'maybe' names: one Death Eater and one who stays good (never Voldemort or Pettigrew), and nobody else sees them."""
    first = 0
    for seed in range(games):
        n = 6 + seed % 5
        g = Game("SNAP", schedule=lambda fn, s: None, rng=random.Random(seed))
        for i in range(n):
            g.add_player(f"P{i}")
        g.action(g.host_id, {"type": "start"})
        for p in g.players:
            known = g.view(p.id)["me"]["known"]
            if p.role != "seer":
                assert "maybe" not in known.values()
                continue
            assert list(known.values()) == ["maybe", "maybe"] and p.id not in known
            roles = [g.player(i).role for i in known]
            assert roles.count("follower") == 1 and not {"darklord", "turncoat"} & set(roles), roles
            first += roles[0] == "follower"
    assert .35 < first / games < .65, "the order of the names gives the Death Eater away"


def bot_lobby():
    """The host sets how many bots play; people always come before bots."""
    g = Game("BOTS", rng=random.Random(1))
    host, friend = g.add_player("Host"), g.add_player("Friend")
    assert refused(lambda: g.action(friend.id, {"type": "bots", "count": 3})), "only the host adds bots"
    for bad in (None, "3", 2.5, True):
        assert refused(lambda: g.action(host.id, {"type": "bots", "count": bad}))
    for want, got in ((3, 3), (8, 8), (99, 8), (1, 1), (-4, 0), (8, 8)):
        g.action(host.id, {"type": "bots", "count": want})
        assert len(g.bots()) == got and len(g.players) == got + 2
        assert len({p.name for p in g.players}) == len({p.icon for p in g.players}) == len(g.players)
    late = g.add_player(g.bots()[0].name)  # the room is full and a bot has this name
    assert len(g.players) == 10 and len(g.bots()) == 7 and len({p.name for p in g.players}) == 10 and not late.bot
    g.action(host.id, {"type": "leave"})
    assert g.host_id == friend.id, "a bot became the host"
    g.action(late.id, {"type": "leave"})
    g.action(friend.id, {"type": "leave"})
    assert g.players == [] and g.host_id is None, "bots stayed alone"


def bot_games(games=300):
    """One person and bots play whole games. The bots' moves are never refused."""
    for seed in range(games):
        random.seed(seed)
        queue = []
        g = Game("BOTS", schedule=lambda fn, s: queue.append(fn), rng=random.Random(seed))
        host = g.add_player("Host")
        g.action(host.id, {"type": "bots", "count": 4 + seed % 6})
        g.action(host.id, {"type": "start"})
        for _ in range(3000):
            if g.phase == "gameOver":
                break
            moves = [(p.id, a) for p in g.players for a in [choose(g.view(p.id))] if a]
            if moves:
                g.action(*random.choice(moves))
            else:
                assert queue, f"nobody can act in {g.phase}"
                queue.pop(0)()
        assert g.phase == "gameOver"
        g.action(host.id, {"type": "playAgain"})
        assert g.phase == "reveal" and len(g.players) == 5 + seed % 6, "bots hold up the next game"


def balance(games=500):
    """Equally good players on both sides: each team should win about half of the games."""
    for n in range(5, 11):
        good = 0
        for seed in range(games):
            random.seed(seed)
            queue = []
            g = Game("EVEN", schedule=lambda fn, s: queue.append(fn), rng=random.Random(seed * 17 + n))
            for i in range(n):
                g.add_player(f"P{i}")
            g.action(g.host_id, {"type": "start"})
            while g.phase != "gameOver":
                order = g.players[:]
                random.shuffle(order)
                move = next(((p.id, a) for p in order for a in [choose(g.view(p.id))] if a), None)
                if move:
                    g.action(*move)
                else:
                    queue.pop(0)()
            good += g.g["winner"] == "light"
        share = 100 * good / games
        print(f"  {n:2} players: Order of the Phoenix {share:.0f}%, Death Eaters {100 - share:.0f}%")
        assert 40 <= share <= 60, f"{n} players: one team wins too often"


def quitting(games=300):
    """People quit at any moment. A bot plays on in their place and the game always reaches its end."""
    seen = Counter()
    for seed in range(games):
        random.seed(seed)
        queue = []
        g = Game("QUIT", schedule=lambda fn, s: queue.append(fn), rng=random.Random(seed))
        people = [g.add_player(f"P{i}") for i in range(5 + seed % 6)]
        for p in people[2:]:
            p.connected = 1
        g.action(people[0].id, {"type": "start"})
        n, go = len(people), people[:-1]
        for _ in range(3000):
            if g.phase == "gameOver":
                break
            if go and random.random() < 0.1:
                p = go.pop(0)
                role, token, was_host, phase = p.role, p.token, g.host_id == p.id, g.phase
                g.action(p.id, {"type": "leave"})
                seen[phase] += 1
                assert g.phase == phase and len(g.players) == n and p.bot and p.role == role
                assert g.by_token(token) is None, "the old phone still works"
                assert not was_host or g.host_id == next(q.id for q in g.players if not q.bot and (q.connected or not any(
                    x.connected for x in g.players if not x.bot)))
                assert role not in g.log[-1]["text"] and g.view(None)["fx"][-1] == {"id": g.fx_seq, "type": "quit", "player": p.id}
            moves = [(p.id, a) for p in g.players for a in [choose(g.view(p.id))] if a]
            if moves:
                g.action(*random.choice(moves))
            else:
                assert queue, f"nobody can act in {g.phase}"
                queue.pop(0)()
        assert g.phase == "gameOver" and not g.player(g.host_id).bot
    assert len(seen) >= 10, seen

    # the last person quits: the room is empty, old timers do nothing, and the code still works
    queue = []
    g = Game("LAST", schedule=lambda fn, s: queue.append(fn), rng=random.Random(3))
    host = g.add_player("Host")
    g.action(host.id, {"type": "bots", "count": 5})
    g.action(host.id, {"type": "start"})
    for p in list(g.players):
        g.action(p.id, {"type": "ready"})
    g.action(host.id, {"type": "leave"})
    for old in queue:
        old()
    assert g.phase == "lobby" and g.players == [] and g.host_id is None and g.g is None
    assert g.add_player("Host").id == g.host_id


def main():
    joining_late()
    quitting()
    host_restart()
    public_spells()
    one_spell_per_round()
    duels()
    snape_hints()
    bot_lobby()
    bot_games()
    print("Balance (bots against bots)")
    balance()
    results = Counter()
    rounds = []
    games = 0
    for n in range(5, 11):
        for seed in range(400):
            w, reason, r = run_game(n, seed * 31 + n)
            results[(w, reason)] += 1
            rounds.append(r)
            games += 1
    print(f"{games} games OK")
    for k, v in sorted(results.items()):
        print(f"  {k[0]:5} {k[1]:20} {v}")
    print(f"  avg rounds {sum(rounds) / len(rounds):.1f}, max {max(rounds)}")


if __name__ == "__main__":
    main()
