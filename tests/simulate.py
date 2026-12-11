"""Plays thousands of random games through the engine to catch rule bugs.

Run:  python3 tests/simulate.py
"""
import os
import random
import sys
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from game import Game, GameError, ELEMENTS, LOCATIONS  # noqa: E402


def run_game(n, seed):
    rng = random.Random(seed)
    queue = []
    g = Game("TEST", schedule=lambda fn, s: queue.append(fn), rng=random.Random(seed))
    ps = [g.add_player(f"P{i}") for i in range(n)]
    g.action(ps[0].id, {"type": "start"})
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
                if ph in ("nominate", "vote") and p.alive and not G["silenced"] and rng.random() < 0.1:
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
    return g.g["winner"], g.g["win_reason"], g.g["round"]


def main():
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
