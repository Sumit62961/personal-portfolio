#!/usr/bin/env python3
"""Serve the portfolio locally with its branded 404 page."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


HERE = Path(__file__).resolve().parent


class PortfolioHandler(SimpleHTTPRequestHandler):
    def send_error(self, code, message=None, explain=None):
        if code != 404:
            return super().send_error(code, message, explain)

        page = HERE / "404.html"
        try:
            body = page.read_bytes()
        except OSError:
            return super().send_error(code, message, explain)

        self.send_response(code, message or "Not Found")
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description="Run the portfolio with a branded 404 page.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=5501)
    args = parser.parse_args()

    handler = partial(PortfolioHandler, directory=str(HERE))
    server = ThreadingHTTPServer((args.host, args.port), handler)
    print(f"Portfolio preview: http://{args.host}:{args.port}/ (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping portfolio preview.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
