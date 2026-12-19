import cgi
import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote

ROOT = Path(__file__).resolve().parent
MEDIA_DIR = ROOT / "uploads"
MEDIA_DIR.mkdir(exist_ok=True)
MAX_UPLOAD_SIZE = 500 * 1024 * 1024


class Handler(BaseHTTPRequestHandler):
    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self):
        path = self.path.split("?", 1)[0]
        if path == "/":
            path = "/index.html"
        target = (ROOT / path.lstrip("/")).resolve()
        if ROOT not in target.parents or not target.is_file():
            self.send_error(404)
            return
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(target.stat().st_size))
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/media":
            items = []
            for path in sorted(MEDIA_DIR.iterdir(), key=lambda item: item.stat().st_mtime, reverse=True):
                if not path.is_file():
                    continue
                content_type, _ = mimetypes.guess_type(path.name)
                if not content_type or not (content_type.startswith("audio/") or content_type.startswith("video/")):
                    continue
                items.append({
                    "name": path.name,
                    "type": "audio" if content_type.startswith("audio/") else "video",
                    "url": "/uploads/" + quote(path.name),
                })
            self.send_json(200, items)
            return

        if self.path.startswith("/uploads/"):
            filename = unquote(self.path.removeprefix("/uploads/"))
            path = (MEDIA_DIR / filename).resolve()
            if MEDIA_DIR.resolve() not in path.parents or not path.is_file():
                self.send_error(404)
                return
            content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            range_header = self.headers.get("Range")
            if range_header and range_header.startswith("bytes="):
                try:
                    start_text, end_text = range_header.removeprefix("bytes=").split("-", 1)
                    size = path.stat().st_size
                    start = int(start_text) if start_text else 0
                    end = int(end_text) if end_text else size - 1
                    end = min(end, size - 1)
                    if start >= size:
                        self.send_response(416)
                        self.send_header("Content-Range", f"bytes */{size}")
                        self.end_headers()
                        return
                    length = end - start + 1
                    self.send_response(206)
                    self.send_header("Content-Type", content_type)
                    self.send_header("Accept-Ranges", "bytes")
                    self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                    self.send_header("Content-Length", str(length))
                    self.end_headers()
                    with path.open("rb") as file:
                        file.seek(start)
                        remaining = length
                        while remaining:
                            chunk = file.read(min(1024 * 1024, remaining))
                            if not chunk:
                                break
                            self.wfile.write(chunk)
                            remaining -= len(chunk)
                    return
                except (ValueError, IndexError):
                    pass
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(path.stat().st_size))
            self.end_headers()
            with path.open("rb") as file:
                while chunk := file.read(1024 * 1024):
                    self.wfile.write(chunk)
            return

        path = self.path.split("?", 1)[0]
        if path == "/":
            path = "/index.html"
        target = (ROOT / path.lstrip("/")).resolve()
        if ROOT not in target.parents or not target.is_file():
            self.send_error(404)
            return
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        range_header = self.headers.get("Range")
        if range_header and range_header.startswith("bytes="):
            try:
                start_text, end_text = range_header.removeprefix("bytes=").split("-", 1)
                size = target.stat().st_size
                start = int(start_text) if start_text else 0
                end = int(end_text) if end_text else size - 1
                end = min(end, size - 1)
                if start >= size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.end_headers()
                    return
                length = end - start + 1
                self.send_response(206)
                self.send_header("Content-Type", content_type)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.send_header("Content-Length", str(length))
                self.end_headers()
                with target.open("rb") as file:
                    file.seek(start)
                    remaining = length
                    while remaining:
                        chunk = file.read(min(1024 * 1024, remaining))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
                return
            except (ValueError, IndexError):
                pass
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(target.stat().st_size))
        self.end_headers()
        with target.open("rb") as file:
            while chunk := file.read(1024 * 1024):
                self.wfile.write(chunk)

    def do_POST(self):
        if self.path != "/api/upload":
            self.send_json(404, {"error": "Nicht gefunden."})
            return

        content_length = int(self.headers.get("Content-Length", "0"))
        if content_length <= 0 or content_length > MAX_UPLOAD_SIZE:
            self.send_json(413, {"error": "Die Datei ist zu groß. Maximale Größe: 500 MB."})
            return

        form = cgi.FieldStorage(
            fp=self.rfile,
            headers=self.headers,
            environ={"REQUEST_METHOD": "POST", "CONTENT_TYPE": self.headers["Content-Type"]},
        )
        upload = form["file"] if "file" in form else None
        if upload is None or not upload.filename:
            self.send_json(400, {"error": "Keine Datei ausgewählt."})
            return

        content_type = upload.type or ""
        if not (content_type.startswith("audio/") or content_type.startswith("video/")):
            self.send_json(415, {"error": "Bitte eine Musik- oder Videodatei auswählen."})
            return

        name = Path(upload.filename).name
        destination = MEDIA_DIR / name
        with destination.open("wb") as file:
            while chunk := upload.file.read(1024 * 1024):
                file.write(chunk)

        self.send_json(200, {"name": name})

    def log_message(self, format, *args):
        print("%s - %s" % (self.address_string(), format % args))


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 4173), Handler).serve_forever()
