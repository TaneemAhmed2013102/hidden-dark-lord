"""
Computer players for The Hidden Dark Lord.

`choose(view)` decides what a bot does next. It only gets the same private view
a person would see on their phone, so bots can't cheat. The server runs the bots
added with the dial in the lobby; tests/bots.py uses the same brain over the web.
"""
import random

# Names from the books that are not roles in this game.
NAMES = ["Fred", "Ron", "Luna", "Neville", "Ginny", "Hagrid", "Dobby", "Cho", "Cedric"]
ELEMENTS = ["flame", "vine", "tide"]

# Seconds a bot waits before acting, so people can follow what happens.
THINK = {"reveal": (1.5, 5), "vote": (2, 6), "nominate": (4, 7), "fate": (1, 2.5), "gameOver": (0, 0)}
THINK_DEFAULT = (3, 5.5)


def think_time(phase):
    return random.uniform(*THINK.get(phase, THINK_DEFAULT))


def suspects(v):
    """Players this wizard knows to be on Voldemort's side (for the Order's bots)."""
    g, me = v["game"], v["me"]
    out = {pid for pid, label in me["known"].items() if label != "maybe"}
    if g.get("dlRevealed"):
        out.add(g["dlRevealed"])
    told = {n["text"] for n in me["notes"]}
    out.update(p["id"] for p in v["players"] if f"Veritaserum: {p['name']} serves the Death Eaters." in told)
    # Snape suspects two wizards and only one is a Death Eater: if one is cleared, it is the other.
    maybe = [pid for pid, label in me["known"].items() if label == "maybe"]
    names = {p["id"]: p["name"] for p in v["players"]}
    for pid in maybe:
        if f"Veritaserum: {names.get(pid)} serves the Order of the Phoenix." in told:
            out.update(set(maybe) - {pid})
    return out


def trust(v, enemies):
    """How much a good bot trusts each player, from what everybody has seen. Below 0 is suspicious."""
    g, score = v["game"], {p["id"]: 0.0 for p in v["players"]}
    for gov in g["govs"]:
        # Harry chose the card, so Harry carries a little more of the praise or the blame.
        good = gov["card"] == "ward"
        for who, weight in ((gov["hm"], 0.8), (gov["dp"], 1.0)):
            if who in score:
                score[who] += weight if good else -weight
    maybe = [pid for pid, label in v["me"]["known"].items() if label == "maybe" and pid in score]
    if not enemies & set(maybe):
        for who in maybe:
            score[who] -= 1.2
    for who in enemies:
        score[who] = -9.0
    for n in v["me"]["notes"]:
        for p in v["players"]:
            if n["text"] == f"Veritaserum: {p['name']} serves the Order of the Phoenix.":
                score[p["id"]] = 5.0
    return score


def best(ids, score, sign=1):
    """One of the ids with the highest score (sign=-1: the lowest); ties are drawn at random."""
    top = max(sign * score[i] for i in ids)
    return random.choice([i for i in ids if sign * score[i] > top - 0.3])


def vote_yes(v, dark, friends, enemies):
    """How likely this bot is to vote Lumos."""
    g, mine = v["game"], v["me"]["id"]
    hm, harry = g["hm"], g["nominee"]
    danger = g["curses"] >= 3  # electing Voldemort as Harry now ends the game
    if dark:
        if danger and v["me"]["known"].get(harry) == "darklord":
            return 1.0
        return 0.9 if {hm, harry} & (friends | {mine}) else 0.45
    score = trust(v, enemies)
    if enemies & {hm, harry}:
        return 0.05
    if mine == harry:
        return 0.9
    if danger and harry not in g["cleared"]:
        yes = 0.5 + 0.2 * score[harry] + 0.1 * (score[hm] if hm != mine else 1)
    else:
        yes = 0.72 + 0.15 * (score[hm] if hm != mine else 1) + 0.15 * score[harry]
    if g["tracker"] >= 2:
        yes += 0.2  # one more failed vote lets chaos decide
    return max(0.05, min(0.95, yes))


def choose(v):
    """The action this bot wants to take now, or None."""
    g, me, phase = v.get("game"), v["me"], v["phase"]
    if not g or phase == "lobby" or not me.get("role"):
        return None
    mine = me["id"]
    dark = me["team"] == "dark"
    is_hm = g["hm"] == mine
    friends = set(me["known"]) if dark else set()
    enemies = set() if dark else suspects(v)

    if phase == "gameOver" and mine not in g.get("again", [mine]):
        return {"type": "playAgain"}
    if phase == "reveal" and mine not in g["ready"]:
        return {"type": "ready"}
    if phase == "nominate" and is_hm:
        pool = g["eligible"]
        if dark:
            lord = [p for p in pool if me["known"].get(p) == "darklord"]
            allies = [p for p in pool if p in friends]
            if lord and g["curses"] >= 3:
                pool = lord
            elif allies and random.random() < 0.6:
                pool = allies
        else:
            score = trust(v, enemies)
            if g["curses"] >= 3:
                score.update({p: score[p] + 3 for p in g["cleared"] if p in score and p not in enemies})
            return {"type": "nominate", "target": best(pool, score)}
        return {"type": "nominate", "target": random.choice(pool)}
    if phase == "vote" and me["alive"] and not me["voted"]:
        return {"type": "vote", "vote": random.random() < vote_yes(v, dark, friends, enemies)}
    if phase in ("hmDiscard", "dpEnact") and me.get("hand"):
        # Each side keeps its own decrees in play when it can.
        # Early on, the bad team sometimes plays a Patronus to look innocent.
        bluff = dark and g["curses"] < 3 and g["wards"] < 3 and random.random() < 0.3
        unwanted, wanted = ("ward", "curse") if dark and not bluff else ("curse", "ward")
        pick, hand = unwanted if phase == "hmDiscard" else wanted, me["hand"]
        return {"type": "discard" if phase == "hmDiscard" else "enact",
                "index": hand.index(pick) if pick in hand else 0}
    if phase == "search" and is_hm:
        left = [l["id"] for l in v["locations"] if l["id"] not in g["searched"]]
        safe = [l for l in left if l not in me.get("anchorLocs", [])]
        return {"type": "search", "location": random.choice(safe or left)}
    if phase == "peek" and is_hm:
        return {"type": "peekDone"}
    if phase in ("truth", "appoint", "banish") and is_hm:
        targets = [p["id"] for p in v["players"] if p["alive"] and p["id"] != mine
                   and not (phase == "truth" and p["id"] in g["investigated"])]
        if dark:
            pool = [t for t in targets if (t in friends) == (phase == "appoint")]
            return {"type": "target", "target": random.choice(pool or targets)}
        score = trust(v, enemies)
        if phase == "banish" and g.get("dlRevealed") in targets and g["anchorsLeft"] and len(targets) > 1:
            targets.remove(g["dlRevealed"])  # a Horcrux would only save Voldemort again
        return {"type": "target", "target": best(targets, score, 1 if phase == "appoint" else -1)}
    if phase == "reaction" and me.get("reactionOptions"):
        return {"type": "react", "choice": random.choice(me["reactionOptions"])}
    if phase == "truthResult" and is_hm:
        return {"type": "truthDone"}
    if phase == "duel" and mine in (g["duel"]["a"], g["duel"]["b"]) and "duelPick" not in me:
        return {"type": "duelPick", "element": random.choice(ELEMENTS)}
    if phase == "fate" and me.get("canHeal"):
        return {"type": "heal", "save": me["canHeal"] not in enemies and random.random() < 0.5}
    return None
