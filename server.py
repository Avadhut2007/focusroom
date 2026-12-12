"""
FocusRoom Local Python Server
Zero-dependency HTTP + JSON persistence server built with Python's standard library.

Run:
    python server.py
Then open:
    http://127.0.0.1:8000
"""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_FILE = DATA_DIR / "focusroom_data.json"
MAX_BODY_BYTES = 256 * 1024  # 256 KB safety limit


class FocusRoomHandler(SimpleHTTPRequestHandler):
    """Serves FocusRoom static assets and handles /api/state JSON persistence."""

    def _send_json(self, status_code: int, payload: dict) -> None:
        body = json.dumps(payload, indent=2).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path.split("?", 1)[0] == "/api/state":
            if DATA_FILE.exists():
                try:
                    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
                    if isinstance(data, dict):
                        self._send_json(200, data)
                        return
                except (OSError, json.JSONDecodeError):
                    pass
            self._send_json(200, {})
            return

        super().do_GET()

    def do_POST(self) -> None:
        if self.path.split("?", 1)[0] != "/api/state":
            self._send_json(404, {"error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"error": "Invalid Content-Length"})
            return

        if length <= 0 or length > MAX_BODY_BYTES:
            self._send_json(400, {"error": "Invalid payload size"})
            return

        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("Payload must be a JSON object")
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError):
            self._send_json(400, {"error": "Invalid JSON object"})
            return

        DATA_DIR.mkdir(parents=True, exist_ok=True)
        DATA_FILE.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        self._send_json(200, {"ok": True})

    def log_message(self, format: str, *args) -> None:
        # Keep console logs clean and readable
        print(f"[FocusRoom] {self.address_string()} - {format % args}")


def main(host: str = "127.0.0.1", port: int = 8000) -> None:
    handler = partial(FocusRoomHandler, directory=str(BASE_DIR))
    server = ThreadingHTTPServer((host, port), handler)
    print(f"FocusRoom running at http://{host}:{port}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down FocusRoom server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
