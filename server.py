#!/usr/bin/env python3
"""
The Hidden Dark Lord - game server (Python 3 standard library only).

    python3 server.py            # serves on port 8000
    PORT=9000 python3 server.py  # custom port

Everyone on the same Wi-Fi opens the printed address on their phone.
Open /board on a laptop or TV for the shared game board.

Live updates use Server-Sent Events; actions are plain POST requests.
"""

import json
import os
import queue
import random
import socket
import string
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

from bot_players import choose, think_time
from game import Game, GameError

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
PORT = int(os.environ.get("PORT", "8000"))
MIN_PLAYERS = int(os.environ.get("MIN_PLAYERS", "5"))
SPEED = float(os.environ.get("SPEED", "1.0"))

LOCK = threading.RLock()
ROOMS = {}    # code -> Game
CLIENTS = {}  # code -> list of (queue, player_id or None)

MIME = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
        ".ico": "image/x-icon", ".json": "application/json", ".webmanifest": "application/manifest+json"}


def schedule(fn, seconds):
    def run():
        with LOCK:
            fn()
        broadcast_all()
    t = threading.Timer(seconds, run)
    t.daemon = True
    t.start()


def broadcast(code):
    with LOCK:
        game = ROOMS.get(code)
        clients = list(CLIENTS.get(code, []))
        if not game:
            return
        for q, pid in clients:
            try:
                q.put_nowait(json.dumps(game.view(pid)))
            except queue.Full:
                pass


def broadcast_all():
    # Timers don't know which room they belong to; rooms are few, so refresh
    # any room whose version changed since its last broadcast.
    with LOCK:
        codes = [c for c, g in ROOMS.items() if getattr(g, "_sent", -1) != g.version]
        for c in codes:
            ROOMS[c]._sent = ROOMS[c].version
    for c in codes:
        broadcast(c)


def new_code():
    letters = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    while True:
        code = "".join(random.choice(letters) for _ in range(4))
        if code not in ROOMS:
            return code


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))  # no packet is sent; just picks the LAN interface
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


HOSTED = bool(os.environ.get("RENDER") or os.environ.get("PUBLIC_URL"))


def public_url(headers):
    """The address players should open: the website when hosted, the Wi-Fi address at home."""
    if os.environ.get("PUBLIC_URL"):
        return os.environ["PUBLIC_URL"].rstrip("/")
    if HOSTED and headers.get("Host"):
        proto = headers.get("X-Forwarded-Proto", "https")
        return f"{proto}://{headers['Host']}"
    return f"http://{lan_ip()}:{PORT}"


def play_bots(game, now):
    """Let each bot that has something to do think for a moment and then act. Returns True if one acted."""
    acted = False
    for p in game.bots():
        action = choose(game.view(p.id))
        if not action:
            p.bot_at = None
        elif p.bot_at is None:
            p.bot_at = now + think_time(game.phase) * SPEED
        elif now >= p.bot_at:
            p.bot_at = None
            try:
                game.action(p.id, action)
                acted = True
            except GameError:
                pass  # refused: it thinks again
    return acted


def bot_loop():
    while True:
        time.sleep(min(0.3, 0.3 * SPEED))
        with LOCK:
            now, changed = time.time(), []
            for code, game in ROOMS.items():
                if game.g and CLIENTS.get(code):  # bots wait while nobody is watching
                    try:
                        if play_bots(game, now):
                            game._sent = game.version
                            changed.append(code)
                    except Exception:  # one broken room must not stop the bots everywhere
                        traceback.print_exc()
        for code in changed:
            broadcast(code)


def cleanup_loop():
    while True:
        time.sleep(600)
        with LOCK:
            for code in list(ROOMS):
                g = ROOMS[code]
                if time.time() - g.updated > 6 * 3600 and not CLIENTS.get(code):
                    del ROOMS[code]
                    CLIENTS.pop(code, None)


class Handler(BaseHTTPRequestHandler):
    server_version = "HiddenDarkLord/1.0"

    def log_message(self, fmt, *args):
        pass  # keep the console quiet

    # ------------------------------------------------------------- helpers
    def send_json(self, obj, status=200):
        body = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 10000:
            raise GameError("Request too large.")
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            raise GameError("Bad request.")

    # ---------------------------------------------------------------- GET
    def do_GET(self):
        url = urlparse(self.path)
        path = url.path
        if path == "/api/stream":
            return self.stream(parse_qs(url.query))
        if path == "/api/check":
            q = parse_qs(url.query)
            code = (q.get("code") or [""])[0].upper()
            token = (q.get("token") or [""])[0]
            with LOCK:
                game = ROOMS.get(code)
                if not game or (token and not game.by_token(token)):
                    return self.send_json({"ok": False, "room": bool(game)}, 404)  # room: it exists, but without this player
            return self.send_json({"ok": True})
        if path == "/api/health":
            return self.send_json({"ok": True})
        if path == "/api/info":
            return self.send_json({"lan": public_url(self.headers), "minPlayers": MIN_PLAYERS})
        if path in ("/", ""):
            path = "/index.html"
        elif path in ("/board", "/board/"):
            path = "/board.html"
        file = os.path.normpath(os.path.join(PUBLIC, path.lstrip("/")))
        if not file.startswith(PUBLIC) or not os.path.isfile(file):
            self.send_error(404)
            return
        with open(file, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", MIME.get(os.path.splitext(file)[1], "application/octet-stream"))
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def stream(self, qs):
        code = (qs.get("code") or [""])[0].upper()
        token = (qs.get("token") or [""])[0]
        with LOCK:
            game = ROOMS.get(code)
            if not game:
                return self.send_json({"error": "Room not found."}, 404)
            pid = None
            if token:
                p = game.by_token(token)
                if not p:
                    return self.send_json({"error": "You're not in this room."}, 403)
                pid = p.id
                p.connected += 1
                game.touch()
            q = queue.Queue(maxsize=50)
            entry = (q, pid)
            CLIENTS.setdefault(code, []).append(entry)
            q.put(json.dumps(game.view(pid)))

        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        if pid:
            broadcast(code)  # others see this player come online
        try:
            self.wfile.write(b"retry: 1500\n\n")
            self.wfile.flush()
            while True:
                try:
                    msg = q.get(timeout=15)
                    # drain to the newest state; older ones are obsolete
                    while not q.empty():
                        msg = q.get_nowait()
                    self.wfile.write(b"data: " + msg.encode() + b"\n\n")
                except queue.Empty:
                    self.wfile.write(b": ping\n\n")
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            with LOCK:
                lst = CLIENTS.get(code, [])
                if entry in lst:
                    lst.remove(entry)
                if pid and code in ROOMS:
                    p = ROOMS[code].player(pid)
                    if p:
                        p.connected = max(0, p.connected - 1)
                        ROOMS[code].touch()
            broadcast(code)

    # --------------------------------------------------------------- POST
    def do_POST(self):
        path = urlparse(self.path).path
        try:
            data = self.read_json()
            with LOCK:
                if path == "/api/create":
                    code = new_code()
                    game = Game(code, schedule=schedule, min_players=MIN_PLAYERS, speed=SPEED)
                    p = game.add_player(data.get("name"))
                    ROOMS[code] = game
                    result = {"code": code, "token": p.token, "id": p.id}
                elif path == "/api/join":
                    code = str(data.get("code", "")).strip().upper()
                    game = ROOMS.get(code)
                    if not game:
                        raise GameError("No room with that code.")
                    p = game.add_player(data.get("name"))
                    result = {"code": code, "token": p.token, "id": p.id}
                elif path == "/api/action":
                    code = str(data.get("code", "")).upper()
                    game = ROOMS.get(code)
                    if not game:
                        raise GameError("Room not found.")
                    p = game.by_token(data.get("token", ""))
                    if not p:
                        raise GameError("You're not in this room.")
                    game.action(p.id, data.get("action") or {})
                    result = {"ok": True}
                else:
                    return self.send_json({"error": "Not found."}, 404)
                game._sent = game.version
        except GameError as e:
            return self.send_json({"error": str(e)}, 400)
        self.send_json(result)
        broadcast(code)


def main():
    threading.Thread(target=cleanup_loop, daemon=True).start()
    threading.Thread(target=bot_loop, daemon=True).start()
    ThreadingHTTPServer.request_queue_size = 128  # everyone may scan the QR code at the same moment
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    server.daemon_threads = True
    if HOSTED:
        print(f"The Hidden Dark Lord is running on port {PORT}", flush=True)
        server.serve_forever()
        return
    ip = lan_ip()
    print("\n  ✦ The Hidden Dark Lord ✦\n")
    print(f"  Players, open on your phone:   http://{ip}:{PORT}")
    print(f"  Shared board (laptop / TV):    http://{ip}:{PORT}/board")
    print(f"  On this computer:              http://localhost:{PORT}\n")
    print("  Everyone must be on the same Wi-Fi. Press Ctrl+C to stop.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Server stopped.")


if __name__ == "__main__":
    main()
