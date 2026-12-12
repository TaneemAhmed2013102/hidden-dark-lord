"""Fills a room with computer players from outside, over the web.

To play with bots, use the dial in the lobby instead. This script tests the real
connection: every bot joins and plays like a phone.

Create a room in the browser, then run (4 bots + you = 5 players):

    python3 tests/bots.py ABCD
    python3 tests/bots.py ABCD --count 7
    python3 tests/bots.py ABCD --url https://your-game.onrender.com

Press Ctrl+C to stop the bots.
"""
import argparse
import json
import os
import random
import sys
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlencode

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from bot_players import choose  # noqa: E402

NAMES = ["Bot Ash", "Bot Birch", "Bot Cedar", "Bot Elm", "Bot Fern",
         "Bot Hazel", "Bot Ivy", "Bot Oak", "Bot Rowan"]


def post(url, path, data):
    """Returns (result, error message)."""
    req = urllib.request.Request(url + path, json.dumps(data).encode(),
                                 {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=70) as r:
            return json.load(r), None
    except urllib.error.HTTPError as e:
        try:
            return None, json.load(e).get("error", str(e))
        except ValueError:
            return None, str(e)


class Bot:
    def __init__(self, url, code, token, name, delay=1.5):
        self.url, self.code, self.token = url, code, token
        self.name, self.delay = name, delay
        self.state = None
        self.alive = True
        threading.Thread(target=self.listen, daemon=True).start()
        threading.Thread(target=self.play, daemon=True).start()

    def listen(self):
        qs = urlencode({"code": self.code, "token": self.token})
        while self.alive:
            try:
                with urllib.request.urlopen(f"{self.url}/api/stream?{qs}", timeout=70) as r:
                    for line in r:
                        if line.startswith(b"data: "):
                            self.state = json.loads(line[6:])
            except urllib.error.HTTPError as e:
                if e.code in (403, 404):  # kicked, or the room is gone
                    self.alive = False
                    return
            except (OSError, ValueError):
                pass
            time.sleep(1)

    def play(self):
        done = None  # last state version already handled
        while self.alive:
            time.sleep(self.delay * random.uniform(0.6, 1.4))
            v = self.state
            if not v or v["version"] == done:
                continue
            try:
                action = choose(v)
                if action:
                    # A refusal just means the game moved on; newer state follows.
                    post(self.url, "/api/action",
                         {"code": self.code, "token": self.token, "action": action})
                done = v["version"]
            except OSError:
                pass  # network hiccup: try again


def main():
    ap = argparse.ArgumentParser(description="Fill a room with computer players.")
    ap.add_argument("code", help="the 4-letter room code")
    ap.add_argument("--count", type=int, default=4, choices=range(1, 10), metavar="1-9")
    ap.add_argument("--url", default="http://localhost:8000")
    ap.add_argument("--delay", type=float, default=1.5, help="average seconds a bot thinks")
    args = ap.parse_args()
    url, code = args.url.rstrip("/"), args.code.upper()

    bots = []
    for name in NAMES[:args.count]:
        try:
            joined, error = post(url, "/api/join", {"code": code, "name": name})
        except OSError as e:
            raise SystemExit(f"Can't reach {url}: {e}")
        if error:
            print(f"{name} couldn't join: {error}")
            break
        bots.append(Bot(url, code, joined["token"], name, args.delay))
        print(f"{name} joined {code}")
    if not bots:
        raise SystemExit(1)
    print("Start the game in your browser. Press Ctrl+C to stop the bots.")
    try:
        while any(b.alive for b in bots):
            time.sleep(1)
        print("The room is closed.")
    except KeyboardInterrupt:
        print("\nBots stopped.")


if __name__ == "__main__":
    main()
