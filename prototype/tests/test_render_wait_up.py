"""deploy/render/wait_up.py: start.sh waits with it for a local server."""

from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

_PATH = Path(__file__).resolve().parents[2] / "deploy" / "render" / "wait_up.py"
_spec = importlib.util.spec_from_file_location("render_wait_up", _PATH)
wait_up = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(wait_up)

NOBODY = "http://127.0.0.1:9/"


def test_returns_at_the_first_good_answer():
    answers = [503, 200]

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(answers.pop(0))
            self.end_headers()

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        assert wait_up.wait_up(f"http://127.0.0.1:{server.server_port}/", os.getpid(), timeout=10)
    finally:
        server.shutdown()
        server.server_close()
    assert answers == []


def test_gives_up_when_the_process_has_ended():
    ended = subprocess.Popen([sys.executable, "-c", ""])
    ended.wait()
    assert not wait_up.wait_up(NOBODY, ended.pid, timeout=10)


def test_gives_up_after_the_timeout():
    assert not wait_up.wait_up(NOBODY, os.getpid(), timeout=0.2)
