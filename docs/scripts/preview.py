#!/usr/bin/env python3
"""Local preview of the website at http://localhost:3456.

Tells the browser to keep nothing, so a page is always the file as it is on disk, and shows 404.html
for a missing page the way the live site does. It sends the live security headers from vercel.json, so a
script the policy would block is blocked here too.
"""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1]
PORT = 3456


def live_headers() -> list[tuple[str, str]]:
    """Read on every request, so a changed policy never needs a restart."""
    live = json.loads((DOCS.parent / "vercel.json").read_text())["headers"][0]["headers"]
    # The two parts left out force https, which a local server does not have.
    return [(h["key"], h["value"].replace("; upgrade-insecure-requests", "")) for h in live if h["key"] != "Strict-Transport-Security"]


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        for key, value in live_headers():
            self.send_header(key, value)
        super().end_headers()

    def send_head(self):
        # Never answer "not modified": that would let an old copy stand.
        del self.headers["If-Modified-Since"]
        return super().send_head()

    def send_error(self, code, message=None, explain=None) -> None:
        if code != 404:
            return super().send_error(code, message, explain)
        body = (DOCS / "404.html").read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), partial(Preview, directory=str(DOCS))).serve_forever()
